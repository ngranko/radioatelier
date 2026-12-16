<script lang="ts">
    import XIcon from '@lucide/svelte/icons/x';
    import type {Id} from '#convex/_generated/dataModel.js';
    import CategoryBadge from '#lib/components/categoryBadge.svelte';
    import TagChip from '#lib/components/tagChip.svelte';
    import {Badge} from '#lib/components/ui/badge/index.ts';
    import {toggleFilterSelection, type TrayItem} from '#lib/state/markerFilter.svelte.ts';

    let {items}: {items: TrayItem[]} = $props();
</script>

{#if items.length > 0}
    <div
        class="flex max-h-[30dvh] shrink-0 flex-wrap gap-1.5 overflow-y-auto overscroll-contain border-b px-3 py-2.5 pointer-coarse:gap-y-4"
    >
        {#each items as item (item.kind + item.id)}
            {#if item.kind === 'categories'}
                <Badge variant="secondary" title={item.name} class="max-w-full min-w-0 pr-1">
                    <CategoryBadge
                        name={item.name}
                        categoryId={item.id as Id<'categories'>}
                        showName={false}
                        size="sm"
                    />
                    <span class="truncate">{item.name}</span>
                    <button
                        type="button"
                        onclick={() => toggleFilterSelection(item.kind, item.id)}
                        aria-label="Убрать {item.name}"
                        class="shrink-0 rounded-sm p-1 hover:bg-current/10"
                    >
                        <XIcon class="size-3.5" />
                    </button>
                </Badge>
            {:else}
                <TagChip
                    name={item.name}
                    isPrivate={item.kind === 'privateTags'}
                    onRemove={() => toggleFilterSelection(item.kind, item.id)}
                />
            {/if}
        {/each}
    </div>
{/if}
