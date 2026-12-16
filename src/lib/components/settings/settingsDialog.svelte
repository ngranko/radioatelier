<script lang="ts">
    import PaletteIcon from '@lucide/svelte/icons/palette';
    import SearchIcon from '@lucide/svelte/icons/search';
    import {useConvexClient} from 'convex-svelte';
    import {toast} from 'svelte-sonner';
    import {api} from '#convex/_generated/api.js';
    import type {Id} from '#convex/_generated/dataModel.js';
    import DialogHeading from '#lib/components/dialogHeading.svelte';
    import RoutedDialog from '#lib/components/routedDialog.svelte';
    import {Button, buttonVariants} from '#lib/components/ui/button/index.ts';
    import {DialogClose} from '#lib/components/ui/dialog/index.js';
    import {Content, Footer} from '#lib/components/ui/dialog/index.ts';
    import {Input} from '#lib/components/ui/input/index.ts';
    import type {Category} from '#lib/interfaces/category.ts';
    import {MARKER_ICON_KEYS, markerColorMap} from '#lib/services/map/markerStyling.ts';
    import {categoriesState} from '#lib/state/categories.svelte.ts';
    import CategoryStyleEditor from './categoryStyleEditor.svelte';

    interface Props {
        isOpen: boolean;
    }

    type StyleState = Pick<Category, 'markerColor' | 'markerIcon' | 'isHidden'>;

    interface EditEntry {
        original: StyleState;
        current: StyleState;
    }

    let {isOpen = $bindable()}: Props = $props();

    const client = useConvexClient();

    let edits: Record<string, EditEntry> = $state({});
    let isSaving = $state(false);
    let searchQuery = $state('');

    const categoryList = $derived(
        Object.values(categoriesState.categories).sort((a, b) => a.name.localeCompare(b.name)) ??
            [],
    );
    const filteredCategories = $derived(
        searchQuery.trim()
            ? categoryList.filter(c =>
                  c.name.toLowerCase().includes(searchQuery.trim().toLowerCase()),
              )
            : categoryList,
    );

    function getDisplayStyle(id: Id<'categories'>): StyleState {
        if (edits[id]) {
            return edits[id].current;
        }

        const category = categoriesState.categories[id];
        if (!category) {
            return {
                markerColor: markerColorMap[0],
                markerIcon: MARKER_ICON_KEYS[0],
                isHidden: false,
            };
        }

        return {
            markerColor: category.markerColor,
            markerIcon: category.markerIcon,
            isHidden: category.isHidden,
        };
    }

    function isEdited(id: Id<'categories'>): boolean {
        const entry = edits[id];
        if (!entry) {
            return false;
        }
        const {original: o, current: c} = entry;
        return (
            o.markerColor !== c.markerColor ||
            o.markerIcon !== c.markerIcon ||
            o.isHidden !== c.isHidden
        );
    }

    function handleUpdate(id: Id<'categories'>, patch: Partial<StyleState>) {
        const category = categoriesState.categories[id];
        if (!category) {
            return;
        }

        const current = edits[id]?.current ?? {
            markerColor: category.markerColor,
            markerIcon: category.markerIcon,
            isHidden: category.isHidden,
        };
        const updated = {...current, ...patch};

        if (!edits[id]) {
            edits[id] = {
                original: {
                    markerColor: category.markerColor,
                    markerIcon: category.markerIcon,
                    isHidden: category.isHidden,
                },
                current: updated,
            };
        } else {
            edits[id].current = updated;
        }
    }

    const changedEntries = $derived.by(() => {
        return Object.entries(edits)
            .filter(([id]) => isEdited(id as Id<'categories'>))
            .map(([id, entry]) => ({categoryId: id as Id<'categories'>, ...entry.current}));
    });
    const hasChanges = $derived(changedEntries.length > 0);

    async function handleSave() {
        if (!hasChanges) {
            return;
        }
        isSaving = true;

        try {
            await client.mutation(api.categories.updateStyles, {styles: changedEntries});
            edits = {};
            toast.success('Настройки маркеров сохранены');
            isOpen = false;
        } catch {
            toast.error('Не удалось сохранить настройки');
        } finally {
            isSaving = false;
        }
    }

    function preventCloseWhileSaving(event: Event) {
        if (isSaving) {
            event.preventDefault();
        }
    }
</script>

<RoutedDialog bind:isOpen hasUnsavedChanges={hasChanges}>
    <Content
        class="flex max-h-[85vh] flex-col overflow-hidden border-t-0 p-0 max-sm:gap-0 sm:max-w-lg"
        onEscapeKeydown={preventCloseWhileSaving}
        onInteractOutside={preventCloseWhileSaving}
    >
        <DialogHeading
            icon={PaletteIcon}
            title="Настройки категорий"
            hint="Настройте цвет, иконку и доступность категорий"
        />

        <div class="shrink-0 px-6 pb-3 max-sm:pt-4">
            <div class="relative">
                <SearchIcon
                    class="text-muted-foreground/50 pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2"
                />
                <Input
                    type="text"
                    placeholder="Поиск категорий..."
                    class="pl-10"
                    bind:value={searchQuery}
                />
            </div>
            <p class="text-muted-foreground mt-2 text-sm/snug">
                Скрытые категории не видны в списках
            </p>
        </div>

        <div class="min-h-0 grow overflow-y-auto px-6">
            <div class="space-y-2.5 pb-4">
                {#each filteredCategories as category (category.id)}
                    <CategoryStyleEditor
                        name={category.name}
                        style={getDisplayStyle(category.id)}
                        isChanged={isEdited(category.id)}
                        onupdate={patch => handleUpdate(category.id, patch)}
                    />
                {/each}

                {#if filteredCategories.length === 0}
                    <div class="text-muted-foreground py-8 text-center text-sm">
                        Ничего не найдено
                    </div>
                {/if}
            </div>
        </div>

        <Footer
            class="border-border/50 bg-muted/20 shrink-0 gap-3 border-t px-6 py-3 max-sm:grid max-sm:auto-cols-fr max-sm:grid-flow-col max-sm:*:h-11 sm:py-4"
        >
            <DialogClose disabled={isSaving} class={buttonVariants({variant: 'outline'})}>
                Закрыть
            </DialogClose>
            <Button disabled={!hasChanges} loading={isSaving} onclick={handleSave}>
                Сохранить
            </Button>
        </Footer>
    </Content>
</RoutedDialog>
