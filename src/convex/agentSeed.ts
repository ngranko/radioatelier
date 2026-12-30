import {v} from 'convex/values';
import type {Id} from './_generated/dataModel';
import {internalMutation, type MutationCtx} from './_generated/server';
import {
    requireDevelopmentDeployment,
    samples,
    styles,
    selectSampleTargets,
    type Owners,
    type Sample,
    type Target,
} from './helpers/agentSamples';
import {ensurePrivateTags, ensureTags, findCategoryByName} from './helpers/importHelpers';
import {updateIsVisited} from './helpers/objectHelpers';
import {listObjectImages, replaceObjectImages} from './helpers/objectImages';
import {
    createObjectRecords,
    loadObjectTarget,
    patchObjectRecords,
    upsertPrivateTags,
} from './helpers/objectWriter';
import {getUserByExternalId} from './users';

async function loadOwners(ctx: MutationCtx) {
    const ids = process.env.AGENT_SEED_USERS?.split(',');
    if (ids?.length !== 2 || ids[0] === ids[1]) {
        throw new Error('Configure AGENT_SEED_USERS on the dedicated agent deployment');
    }
    const [alice, bob] = await Promise.all(ids.map(id => getUserByExternalId(ctx, id)));
    if (
        !alice?.email.endsWith('+clerk_test@example.com') ||
        !bob?.email.endsWith('+clerk_test@example.com')
    ) {
        throw new Error('Both active Clerk test users are required');
    }
    return {alice: alice._id, bob: bob._id};
}

async function addPersonalState(
    ctx: MutationCtx,
    objectId: Id<'objects'>,
    userId: Id<'users'>,
    visited: boolean,
) {
    const tags = await ensurePrivateTags(ctx, [visited ? 'снято' : 'в планах'], userId);
    await upsertPrivateTags(ctx, objectId, userId, tags);
    await updateIsVisited(ctx, objectId, userId, visited);
}

async function prepareSample(ctx: MutationCtx, sample: Sample) {
    const {name, category, tag, address, latitude, longitude, isPublic} = sample;
    const existing = await findCategoryByName(ctx, category);
    const categoryId =
        existing?._id ?? (await ctx.db.insert('categories', {name: category, ...styles[category]}));
    return {
        name,
        categoryId,
        tagIds: await ensureTags(ctx, [tag]),
        address,
        latitude,
        longitude,
        isPublic,
        city: 'Мадрид',
        country: 'Испания',
        description: 'Учебный пример Radioatelier',
        source: null,
        installedPeriod: '1970-е',
        removalPeriod: sample.removed ? '2005' : null,
        isRemoved: !!sample.removed,
        isPendingReview: !!sample.review,
    };
}

async function writeSample(ctx: MutationCtx, {sample, id}: Target, owner: Id<'users'>) {
    const data = await prepareSample(ctx, sample);
    const indexForSearch = !!(process.env.TYPESENSE_URL && process.env.TYPESENSE_SYNC_KEY);
    if (id) {
        await patchObjectRecords(ctx, await loadObjectTarget(ctx, id), data, {indexForSearch});
        return id;
    }
    const {objectId} = await createObjectRecords(ctx, owner, data, {indexForSearch});
    await ctx.db.patch('objects', objectId, {mysqlId: sample.alias});
    return objectId;
}

async function clearPersonalState(ctx: MutationCtx, objectId: Id<'objects'>, userId: Id<'users'>) {
    const tags = await ctx.db
        .query('objectPrivateTags')
        .withIndex('byObjectIdUserId', q => q.eq('objectId', objectId).eq('userId', userId))
        .unique();
    if (tags) {
        await ctx.db.delete('objectPrivateTags', tags._id);
    }
    await updateIsVisited(ctx, objectId, userId, false);
}

async function restoreSample(
    ctx: MutationCtx,
    target: Target,
    owners: Owners,
    storageId?: Id<'_storage'>,
) {
    const {sample} = target;
    const owner = owners[sample.owner];
    const other = sample.owner === 'alice' ? owners.bob : owners.alice;
    const id = await writeSample(ctx, target, owner);
    await addPersonalState(ctx, id, owner, sample.isPublic || !!sample.review);
    if (sample.isPublic) {
        await addPersonalState(ctx, id, other, false);
    } else if (target.id) {
        await clearPersonalState(ctx, id, other);
    }
    if (sample.review && storageId) {
        await attachSampleImage(ctx, id, owner, storageId);
    } else if (!sample.review && target.id) {
        await replaceObjectImages(ctx, id, owner, []);
    }
}

async function attachSampleImage(
    ctx: MutationCtx,
    id: Id<'objects'>,
    owner: Id<'users'>,
    storageId: Id<'_storage'>,
) {
    const image = await ctx.db.insert('images', {originalStorageId: storageId, createdById: owner});
    await replaceObjectImages(ctx, id, owner, [image]);
}

async function needsSampleImage(ctx: MutationCtx, targets: Target[], hash?: string) {
    const review = targets.find(target => target.sample.review);
    if (!review?.id) {
        return !!review;
    }
    const images = await listObjectImages(ctx, review.id);
    if (images.length !== 1 || images[0].previewStorageId) {
        return true;
    }
    const original = await ctx.db.system.get('_storage', images[0].originalStorageId);
    return original?.sha256 !== hash;
}

export const run = internalMutation({
    args: {
        storageId: v.optional(v.id('_storage')),
        reset: v.optional(v.object({imageHash: v.string()})),
    },
    returns: v.union(
        v.object({uploadUrl: v.string()}),
        v.object({created: v.number(), existing: v.number()}),
    ),
    handler: async (ctx, {storageId, reset}) => {
        requireDevelopmentDeployment();
        const owners = await loadOwners(ctx);
        const targets = await selectSampleTargets(ctx, owners, !!reset);
        // Wait for the upload before writing any sample so the entire reset commits together.
        if (!storageId && (await needsSampleImage(ctx, targets, reset?.imageHash))) {
            return {uploadUrl: await ctx.storage.generateUploadUrl()};
        }
        for (const target of targets) {
            await restoreSample(ctx, target, owners, storageId);
        }
        const created = targets.filter(target => !target.id).length;
        return {created, existing: samples.length - created};
    },
});
