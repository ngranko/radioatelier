<script lang="ts">
    import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
    import {useConvexClient} from 'convex-svelte';
    import {tick} from 'svelte';
    import {api} from '#convex/_generated/api.js';
    import type {Id} from '#convex/_generated/dataModel.js';
    import CategoryBadge from '#lib/components/categoryBadge.svelte';
    import TaxonomySheet from '#lib/components/objectDetails/objectForm/taxonomySheet.svelte';
    import TagChip from '#lib/components/tagChip.svelte';
    import {categoriesState} from '#lib/state/categories.svelte.ts';
    import {privateTagsState} from '#lib/state/privateTags.svelte.ts';
    import {tagsState} from '#lib/state/tags.svelte.ts';
    import {cn} from '#lib/utils.js';

    type Section = 'category' | 'tags' | 'privateTags';

    interface Props {
        category: string | undefined;
        tags: string[];
        privateTags: string[];
        error?: boolean;
        disabled?: boolean;
        [key: string]: unknown;
    }

    const client = useConvexClient();

    let {
        category = $bindable(),
        tags = $bindable([]),
        privateTags = $bindable([]),
        error = false,
        disabled = false,
        ...controlProps
    }: Props = $props();

    let isOpen = $state(false);
    let opener = $state<HTMLButtonElement>();

    const categories = $derived(
        Object.values(categoriesState.categories)
            .filter(item => !item.isHidden)
            .map(item => ({id: item.id, name: item.name})),
    );
    const tagOptions = $derived(tagsState.tags);
    const privateTagOptions = $derived(
        privateTagsState.privateTags.map(tag => ({id: tag.id, name: tag.name})),
    );

    const selectedCategory = $derived(
        category ? categoriesState.categories[category as Id<'categories'>] : undefined,
    );
    const selectedTags = $derived(tagOptions.filter(item => tags.includes(item.id)));
    const selectedPrivateTags = $derived(
        privateTagOptions.filter(item => privateTags.includes(item.id)),
    );
    const isEmpty = $derived(
        !selectedCategory && selectedTags.length === 0 && selectedPrivateTags.length === 0,
    );

    const creators: Record<Section, (name: string) => Promise<string>> = {
        category: name => client.mutation(api.categories.create, {name}),
        tags: name => client.mutation(api.tags.create, {name}),
        privateTags: name => client.mutation(api.privateTags.create, {name}),
    };

    async function closeSheet() {
        isOpen = false;
        await tick();
        opener?.focus();
    }

    function removeTag(id: string) {
        tags = tags.filter(item => item !== id);
    }

    function removePrivateTag(id: string) {
        privateTags = privateTags.filter(item => item !== id);
    }
</script>

<div
    class={cn(
        'border-input bg-background/50 dark:bg-background/30 relative flex min-h-12 w-full items-start gap-2 rounded-xl border px-3 py-2.25 text-left',
        'focus-within:border-primary focus-within:ring-primary/30 focus-within:ring-4 dark:focus-within:ring-2',
        error && 'border-destructive',
    )}
>
    <!-- The opener sits under the chips so that a tap anywhere but a chip's cross
         still opens the sheet, which a <button> wrapping them could not do. -->
    <button
        {...controlProps}
        bind:this={opener}
        type="button"
        {disabled}
        onclick={() => (isOpen = true)}
        aria-label="Выбрать категорию и теги"
        class="absolute inset-0 rounded-xl"
    ></button>
    <span
        class={cn(
            'pointer-events-none relative flex min-h-7 min-w-0 flex-1 flex-wrap items-center gap-2 pointer-coarse:gap-y-4',
            !disabled && '[&_button]:pointer-events-auto',
        )}
    >
        {#if selectedCategory}
            <CategoryBadge
                name={selectedCategory.name}
                categoryId={selectedCategory.id as Id<'categories'>}
                nameClass="text-foreground text-base"
            />
        {/if}
        {#each selectedTags as tag (tag.id)}
            <TagChip name={tag.name} {disabled} onRemove={() => removeTag(tag.id)} />
        {/each}
        {#each selectedPrivateTags as tag (tag.id)}
            <TagChip
                name={tag.name}
                isPrivate
                {disabled}
                onRemove={() => removePrivateTag(tag.id)}
            />
        {/each}
        {#if isEmpty}
            <span class="text-muted-foreground text-base">Выберите категорию</span>
        {/if}
    </span>
    <span class="pointer-events-none relative flex h-7 shrink-0 items-center">
        <ChevronDownIcon class="size-4 opacity-50" />
    </span>
</div>

<input type="hidden" name="category" value={category ?? ''} />
{#each tags as tag (tag)}
    <input type="hidden" name="tags" value={tag} />
{/each}
{#each privateTags as tag (tag)}
    <input type="hidden" name="privateTags" value={tag} />
{/each}

{#if isOpen}
    <TaxonomySheet
        categories={categories.filter(
            item => !categoriesState.categories[item.id as Id<'categories'>]?.isDeleting,
        )}
        tagOptions={tagOptions
            .filter(item => !item.isDeleting)
            .map(item => ({id: item.id, name: item.name}))}
        {privateTagOptions}
        bind:category
        bind:tags
        bind:privateTags
        onCreate={(section, name) => creators[section](name)}
        onClose={closeSheet}
    />
{/if}
