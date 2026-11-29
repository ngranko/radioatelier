import type {Doc} from '../../_generated/dataModel';
import type {QueryCtx} from '../../_generated/server';
import type {AnalysisContext} from './analysisPrompt';

export async function loadAnalysisContext(
    ctx: QueryCtx,
    capture: Doc<'photoCaptures'>,
): Promise<AnalysisContext> {
    const [categories, tags] = await Promise.all([
        ctx.db.query('categories').collect(),
        ctx.db.query('tags').collect(),
    ]);
    return {
        categories: categories
            .filter(category => !category.isDeleting)
            .map(category => ({id: category._id, name: category.name})),
        tags: tags.filter(tag => !tag.isDeleting).map(tag => ({id: tag._id, name: tag.name})),
        address:
            [capture.address, capture.city, capture.country].filter(Boolean).join(', ') || null,
    };
}
