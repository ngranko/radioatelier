import {v} from 'convex/values';
import {query, type QueryCtx} from './_generated/server';
import {getCurrentUserOrThrow} from './users';

export const list = query({
    args: {authUserId: v.string()},
    handler: async (ctx, {authUserId}) => {
        const user = await requireMatchingUser(ctx, authUserId);

        const userMarkers = await ctx.db
            .query('markers')
            .withIndex('byCreatedByIdAndIsPublic', q =>
                q.eq('createdById', user._id).eq('isPublic', false),
            )
            .collect();

        const publicMarkers = await ctx.db
            .query('markers')
            .withIndex('byIsPublic', q => q.eq('isPublic', true))
            .collect();

        return [...userMarkers, ...publicMarkers].map(item => ({
            id: item.objectId,
            latitude: item.latitude,
            longitude: item.longitude,
            isRemoved: item.isRemoved,
            categoryId: item.categoryId,
            tagIds: item.tagIds,
            isPublic: item.isPublic,
            isOwner: item.createdById === user._id,
            isPendingReview: item.createdById === user._id && item.isPendingReview,
        }));
    },
});

export const listVisitedIds = query({
    args: {authUserId: v.string()},
    handler: async (ctx, {authUserId}) => {
        const user = await requireMatchingUser(ctx, authUserId);

        const visitedData = await ctx.db
            .query('userVisitedChunks')
            .withIndex('byUserIdAndChunkId', q => q.eq('userId', user._id))
            .collect();

        return visitedData.flatMap(item => item.visitedObjectIds);
    },
});

export const listPrivateTags = query({
    args: {authUserId: v.string()},
    handler: async (ctx, {authUserId}) => {
        const user = await requireMatchingUser(ctx, authUserId);

        const rows = await ctx.db
            .query('objectPrivateTags')
            .withIndex('byUserId', q => q.eq('userId', user._id))
            .collect();

        return rows
            .filter(row => row.privateTagIds.length > 0)
            .map(row => ({objectId: row.objectId, privateTagIds: row.privateTagIds}));
    },
});

async function requireMatchingUser(ctx: QueryCtx, authUserId: string) {
    const user = await getCurrentUserOrThrow(ctx);
    if (user.externalId !== authUserId) {
        throw new Error('Marker query user does not match the authenticated user');
    }
    return user;
}
