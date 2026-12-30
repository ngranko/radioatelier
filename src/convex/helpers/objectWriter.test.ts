import {getFunctionName, type FunctionReference} from 'convex/server';
import {describe, expect, it, vi} from 'vitest';
import type {Id} from '../_generated/dataModel';
import type {MutationCtx} from '../_generated/server';
import {
    createObjectRecords,
    type ObjectRecordData,
    type ObjectTarget,
    patchObjectRecords,
    upsertPrivateTags,
} from './objectWriter';

vi.mock('./objectHelpers', () => ({
    getNextInternalId: async () => 'RA-7',
}));

const ownerId = 'user-1' as Id<'users'>;
const categoryId = 'category-1' as Id<'categories'>;
const otherCategoryId = 'category-2' as Id<'categories'>;

function createMockCtx() {
    const ids = {mapPoints: 'map-point-1', objects: 'object-1', markers: 'marker-1'};
    const db = {
        insert: vi.fn(async (table: keyof typeof ids) => ids[table]),
        get: vi.fn().mockResolvedValue({_id: categoryId, name: 'mosaics'}),
        patch: vi.fn(),
    };
    const index = vi.fn();
    const scheduler = {
        runAfter: (_delay: number, fn: FunctionReference<'action', 'internal'>, args: unknown) =>
            index(getFunctionName(fn), args),
    };
    return {ctx: {db, scheduler} as unknown as MutationCtx, db, index};
}

const createData: ObjectRecordData = {
    name: 'Mosaic',
    description: null,
    installedPeriod: null,
    removalPeriod: null,
    source: null,
    categoryId,
    tagIds: [],
    isPublic: true,
    isRemoved: false,
    isPendingReview: false,
    latitude: 55.75,
    longitude: 37.61,
    address: 'Tverskaya 1',
    city: 'Moscow',
    country: 'Russia',
};

function createTarget(): ObjectTarget {
    const {latitude, longitude, address, city, country, ...object} = createData;
    const mapPoint = {_id: 'map-point-1', latitude, longitude, address, city, country};
    return {
        object: {...object, _id: 'object-1', mapPointId: mapPoint._id, createdById: ownerId},
        mapPoint,
        category: {_id: categoryId, name: 'mosaics'},
        tags: [],
        marker: {
            _id: 'marker-1',
            latitude,
            longitude,
            categoryId,
            tagIds: [],
            isPublic: true,
            isRemoved: false,
        },
    } as unknown as ObjectTarget;
}

describe('createObjectRecords', () => {
    it('schedules search indexing derived from the written records', async () => {
        const {ctx, index} = createMockCtx();

        const {objectId} = await createObjectRecords(ctx, ownerId, createData);

        expect(objectId).toBe('object-1');
        expect(index).toHaveBeenCalledExactlyOnceWith('typesense:createInTypesense', {
            object: {
                id: 'object-1',
                name: 'Mosaic',
                address: 'Tverskaya 1',
                city: 'Moscow',
                country: 'Russia',
                categoryName: 'mosaics',
                location: [55.75, 37.61],
                createdBy: ownerId,
                isPublic: true,
            },
        });
    });

    it('can seed a complete object without a Typesense deployment', async () => {
        const {ctx, db, index} = createMockCtx();
        await createObjectRecords(ctx, ownerId, createData, {indexForSearch: false});
        expect(db.insert).toHaveBeenCalledWith(
            'objects',
            expect.objectContaining({mapPointId: 'map-point-1'}),
        );
        expect(db.insert).toHaveBeenCalledWith(
            'markers',
            expect.objectContaining({objectId: 'object-1'}),
        );
        expect(index).not.toHaveBeenCalled();
    });

    it('rejects unknown categories before writing anything', async () => {
        const {ctx, db, index} = createMockCtx();
        db.get.mockResolvedValue(null);

        await expect(createObjectRecords(ctx, ownerId, createData)).rejects.toMatchObject({
            data: {code: 'notFound'},
        });
        expect(db.insert).not.toHaveBeenCalled();
        expect(index).not.toHaveBeenCalled();
    });
});

describe('patchObjectRecords', () => {
    it('skips writes and search indexing when nothing changed', async () => {
        const {ctx, db, index} = createMockCtx();

        await patchObjectRecords(ctx, createTarget(), {
            name: 'Mosaic',
            latitude: 55.75,
        });

        expect(db.patch).not.toHaveBeenCalled();
        expect(index).not.toHaveBeenCalled();
    });

    it('restores a sample without scheduling search when indexing is disabled', async () => {
        const {ctx, db, index} = createMockCtx();
        await patchObjectRecords(ctx, createTarget(), {name: 'Restored'}, {indexForSearch: false});
        expect(db.patch).toHaveBeenCalledWith('objects', 'object-1', {name: 'Restored'});
        expect(index).not.toHaveBeenCalled();
    });

    it('indexes the post-write state across object and map point changes', async () => {
        const {ctx, db, index} = createMockCtx();
        db.get.mockResolvedValue({_id: otherCategoryId, name: 'signs'});

        const position = {latitude: 59.94, longitude: 30.31};
        const edits = {name: 'Plaque', categoryId: otherCategoryId};
        await patchObjectRecords(ctx, createTarget(), {...edits, ...position});

        expect(db.patch).toHaveBeenCalledWith('objects', 'object-1', edits);
        expect(db.patch).toHaveBeenCalledWith('mapPoints', 'map-point-1', position);
        expect(db.patch).toHaveBeenCalledWith('markers', 'marker-1', {
            ...position,
            categoryId: otherCategoryId,
        });
        expect(index).toHaveBeenCalledExactlyOnceWith('typesense:updateInTypesense', {
            object: {
                id: 'object-1',
                name: 'Plaque',
                address: 'Tverskaya 1',
                city: 'Moscow',
                country: 'Russia',
                categoryName: 'signs',
                location: [59.94, 30.31],
                createdBy: ownerId,
                isPublic: true,
            },
        });
    });
});

describe('approving a pending review', () => {
    it('clears the flag on the object and its marker together', async () => {
        const {ctx, db} = createMockCtx();
        const target = createTarget();
        target.object.isPendingReview = true;
        target.marker.isPendingReview = true;

        await patchObjectRecords(ctx, target, {isPendingReview: false});

        expect(db.patch).toHaveBeenCalledWith('objects', 'object-1', {isPendingReview: false});
        expect(db.patch).toHaveBeenCalledWith('markers', 'marker-1', {isPendingReview: false});
    });
});

describe('assigning taxonomies during deletion', () => {
    it.each(['categories', 'tags'] as const)(
        'blocks reassigning objects to deleting %s',
        async table => {
            const {ctx, db, index} = createMockCtx();
            db.get.mockResolvedValue({_id: otherCategoryId, name: 'old', isDeleting: true});
            const patch =
                table === 'categories'
                    ? {categoryId: otherCategoryId}
                    : {tagIds: ['tag-1' as Id<'tags'>]};
            await expect(patchObjectRecords(ctx, createTarget(), patch)).rejects.toMatchObject({
                data: {code: 'deletionInProgress'},
            });
            expect(db.patch).not.toHaveBeenCalled();
            expect(index).not.toHaveBeenCalled();
        },
    );

    it('allows unrelated edits while the current taxonomy is being deleted', async () => {
        const {ctx, db} = createMockCtx();
        db.get.mockResolvedValue({_id: categoryId, name: 'old', isDeleting: true});
        await patchObjectRecords(ctx, createTarget(), {name: 'Updated'});
        expect(db.patch).toHaveBeenCalledWith('objects', 'object-1', {name: 'Updated'});
    });
});

describe('assigning private tags after deletion', () => {
    it.each([null, {_id: 'private-1', createdById: 'another-user'}])(
        'rejects missing or foreign private tags before writing associations',
        async tag => {
            const db = {get: vi.fn().mockResolvedValue(tag), insert: vi.fn(), patch: vi.fn()};
            const ctx = {db} as unknown as MutationCtx;
            await expect(
                upsertPrivateTags(ctx, 'object-1' as Id<'objects'>, ownerId, [
                    'private-1' as Id<'privateTags'>,
                ]),
            ).rejects.toMatchObject({data: {code: 'notFound'}});
            expect(db.insert).not.toHaveBeenCalled();
            expect(db.patch).not.toHaveBeenCalled();
        },
    );
});
