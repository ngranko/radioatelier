import type {Id} from '../../_generated/dataModel';
import type {MutationCtx} from '../../_generated/server';

// objects.create calls this with the new Object's photos. A photo that belongs
// to a capture means the owner filed that capture by hand ("Заполнить вручную"),
// so the capture is deleted. A failed one would otherwise stay on the review
// page, and one sent back to analysis would add a second Object for the photo.
export async function releaseCapturesHolding(
    ctx: MutationCtx,
    userId: Id<'users'>,
    imageIds: Id<'images'>[],
) {
    for (const imageId of imageIds) {
        const capture = await ctx.db
            .query('photoCaptures')
            .withIndex('byImageId', q => q.eq('imageId', imageId))
            .first();
        if (capture?.createdById === userId) {
            await ctx.db.delete('photoCaptures', capture._id);
        }
    }
}
