import type {Id} from '#convex/_generated/dataModel.js';
import type {MarkerListItem} from '#lib/interfaces/marker.ts';

type FilterablePoint = Pick<MarkerListItem, 'id' | 'categoryId' | 'tagIds'>;

export interface MarkerFilterSelection {
    categories: ReadonlySet<Id<'categories'>>;
    tags: ReadonlySet<Id<'tags'>>;
    privateTags: ReadonlySet<Id<'privateTags'>>;
}

export function collectFilteredOutIds(
    points: FilterablePoint[],
    selection: MarkerFilterSelection,
    privateTagIdsByObject: ReadonlyMap<Id<'objects'>, Id<'privateTags'>[]>,
): Set<Id<'objects'>> {
    const filteredOut = points.filter(
        ({id, categoryId, tagIds}) =>
            !matchesAny(selection.categories, [categoryId]) ||
            !matchesAny(selection.tags, tagIds) ||
            !matchesAny(selection.privateTags, privateTagIdsByObject.get(id) ?? []),
    );
    return new Set(filteredOut.map(point => point.id));
}

function matchesAny<T>(selected: ReadonlySet<T>, ids: T[]): boolean {
    return selected.size === 0 || ids.some(id => selected.has(id));
}
