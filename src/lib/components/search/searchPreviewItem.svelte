<script lang="ts">
    import SearchItemCard from '#lib/components/search/searchItemCard.svelte';
    import type {SearchItem} from '#lib/interfaces/object.ts';
    import {selectSearchResult} from '#lib/services/objectSelection.ts';

    interface Props {
        object: SearchItem;
    }

    let {object}: Props = $props();
</script>

<SearchItemCard {object} onClick={() => selectSearchResult(object)} />
