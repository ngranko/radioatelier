import {internal} from '../_generated/api';
import type {Doc, Id} from '../_generated/dataModel';
import type {MutationCtx} from '../_generated/server';
import {buildObjectSearchRecord} from './objectAggregate';
import {getNextInternalId} from './objectHelpers';
import {loadObjectAggregate, type ObjectAggregate} from './objectReader';
import {
    dropUnsafeSource,
    filterChangedPatch,
    hasKeys,
    type ObjectRecordData,
    type ObjectRecordPatch,
    type ObjectRecordReplace,
    splitObjectRecordPatch,
} from './objectRecordPatch';
import {
    assertTagsAvailable,
    assertTaxonomyAvailable,
    loadAvailableTaxonomy,
} from './taxonomyGuards';

export type {ObjectRecordData, ObjectRecordPatch, ObjectRecordReplace} from './objectRecordPatch';

export type ObjectTarget = ObjectAggregate & {
    marker: Doc<'markers'>;
};

export async function createObjectRecords(
    ctx: MutationCtx,
    ownerId: Id<'users'>,
    rawData: ObjectRecordData,
    {indexForSearch = true} = {},
) {
    const data = dropUnsafeSource(rawData);
    const category = await requireCategory(ctx, data.categoryId);
    await assertTagsAvailable(ctx, data.tagIds);
    const {latitude, longitude, address, city, country, ...object} = data;
    const mapPointId = await ctx.db.insert('mapPoints', {
        latitude,
        longitude,
        address,
        city,
        country,
    });
    const objectId = await ctx.db.insert('objects', {
        ...object,
        mapPointId,
        createdById: ownerId,
        internalId: await getNextInternalId(ctx),
    });
    await ctx.db.insert('markers', {
        objectId,
        latitude,
        longitude,
        createdById: ownerId,
        categoryId: object.categoryId,
        tagIds: object.tagIds,
        isRemoved: object.isRemoved,
        isPublic: object.isPublic,
        isPendingReview: object.isPendingReview,
    });
    if (!indexForSearch) {
        return {objectId, mapPointId};
    }
    await ctx.scheduler.runAfter(0, internal.typesense.createInTypesense, {
        object: buildObjectSearchRecord({
            id: objectId,
            name: data.name,
            mapPoint: {latitude, longitude, address, city, country},
            categoryName: category.name,
            createdBy: ownerId,
            isPublic: data.isPublic,
        }),
    });
    return {objectId, mapPointId};
}

export async function replaceObjectRecords(
    ctx: MutationCtx,
    target: ObjectTarget,
    data: ObjectRecordReplace,
) {
    await patchObjectRecords(ctx, target, data);
}

export async function patchObjectRecords(
    ctx: MutationCtx,
    target: ObjectTarget,
    patch: ObjectRecordPatch,
    {indexForSearch = true} = {},
) {
    const patches = splitObjectRecordPatch(dropUnsafeSource(patch));
    const objectPatch = filterChangedPatch(target.object, patches.objectPatch);
    await validateTaxonomyPatch(ctx, objectPatch);
    const mapPointPatch = filterChangedPatch(target.mapPoint, patches.mapPointPatch);
    const markerPatch = filterChangedPatch(target.marker, patches.markerPatch);
    if (!hasKeys(objectPatch) && !hasKeys(mapPointPatch) && !hasKeys(markerPatch)) {
        return;
    }
    if (hasKeys(objectPatch)) {
        await ctx.db.patch('objects', target.object._id, objectPatch);
    }
    if (hasKeys(mapPointPatch)) {
        await ctx.db.patch('mapPoints', target.object.mapPointId, mapPointPatch);
    }
    if (hasKeys(markerPatch)) {
        await ctx.db.patch('markers', target.marker._id, markerPatch);
    }
    if (indexForSearch) {
        await scheduleSearchUpdate(ctx, target, objectPatch, mapPointPatch);
    }
}

// The search record mirrors post-write state, so it merges the applied
// patches over the loaded target instead of trusting caller-held copies —
// callers each hold different (sometimes stale) slices of the Object.
async function scheduleSearchUpdate(
    ctx: MutationCtx,
    target: ObjectTarget,
    objectPatch: ObjectRecordPatch,
    mapPointPatch: ObjectRecordPatch,
) {
    const nextObject = {...target.object, ...objectPatch};
    const nextMapPoint = {...target.mapPoint, ...mapPointPatch};
    const category =
        nextObject.categoryId !== target.category._id
            ? await requireCategory(ctx, nextObject.categoryId)
            : target.category;
    await ctx.scheduler.runAfter(0, internal.typesense.updateInTypesense, {
        object: buildObjectSearchRecord({
            id: target.object._id,
            name: nextObject.name,
            mapPoint: nextMapPoint,
            categoryName: category.name,
            createdBy: target.object.createdById,
            isPublic: nextObject.isPublic,
        }),
    });
}

async function requireCategory(ctx: MutationCtx, categoryId: Id<'categories'>) {
    return await loadAvailableTaxonomy(ctx, 'categories', categoryId);
}

async function validateTaxonomyPatch(ctx: MutationCtx, patch: ObjectRecordPatch) {
    if (patch.categoryId !== undefined) {
        await requireCategory(ctx, patch.categoryId);
    }
    if (patch.tagIds !== undefined) {
        await assertTagsAvailable(ctx, patch.tagIds);
    }
}

export async function loadObjectTarget(
    ctx: MutationCtx,
    objectId: Id<'objects'>,
): Promise<ObjectTarget> {
    const object = await ctx.db.get('objects', objectId);
    if (!object) {
        throw new Error('Object not found');
    }
    const [aggregate, marker] = await Promise.all([
        loadObjectAggregate(ctx, object),
        ctx.db
            .query('markers')
            .withIndex('byObjectId', q => q.eq('objectId', objectId))
            .unique(),
    ]);
    if (!aggregate || !marker) {
        throw new Error('Object relations not found');
    }
    return {...aggregate, marker};
}

export async function upsertPrivateTags(
    ctx: MutationCtx,
    objectId: Id<'objects'>,
    userId: Id<'users'>,
    privateTagIds: Id<'privateTags'>[],
) {
    await validatePrivateTags(ctx, userId, privateTagIds);
    const existing = await ctx.db
        .query('objectPrivateTags')
        .withIndex('byObjectIdUserId', q => q.eq('objectId', objectId).eq('userId', userId))
        .unique();
    if (existing) {
        await ctx.db.patch('objectPrivateTags', existing._id, {privateTagIds});
    } else {
        await ctx.db.insert('objectPrivateTags', {objectId, userId, privateTagIds});
    }
}

async function validatePrivateTags(
    ctx: MutationCtx,
    userId: Id<'users'>,
    tagIds: Id<'privateTags'>[],
) {
    for (const id of new Set(tagIds)) {
        const tag = await ctx.db.get('privateTags', id);
        assertTaxonomyAvailable(tag?.createdById === userId ? tag : null);
    }
}
