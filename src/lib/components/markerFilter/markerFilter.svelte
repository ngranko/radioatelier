<script lang="ts">
    import {categoriesState} from '#lib/state/categories.svelte.ts';
    import {pruneFilterSelection, type FilterOption} from '#lib/state/markerFilter.svelte.ts';
    import {privateTagsState} from '#lib/state/privateTags.svelte.ts';
    import {tagsState} from '#lib/state/tags.svelte.ts';
    import MarkerFilterPanel from './markerFilterPanel.svelte';

    interface Props {
        total: number;
        shown: number;
    }

    let {total, shown}: Props = $props();

    const categories = $derived<FilterOption[]>(
        Object.values(categoriesState.categories)
            .filter(category => !category.isHidden)
            .map(category => ({id: category.id, name: category.name}))
            .sort((a, b) => a.name.localeCompare(b.name)),
    );

    const tags = $derived<FilterOption[]>(tagsState.tags);

    const privateTags = $derived<FilterOption[]>(privateTagsState.privateTags);

    // options are live: hiding a category or deleting a tag must not leave
    // an invisible selection behind that still counts toward the filter
    $effect(() => {
        pruneFilterSelection('categories', categories);
        pruneFilterSelection('tags', tags);
        pruneFilterSelection('privateTags', privateTags);
    });
</script>

<MarkerFilterPanel {categories} {tags} {privateTags} {total} {shown} />
