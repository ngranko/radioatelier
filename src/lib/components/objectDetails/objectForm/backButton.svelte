<script lang="ts">
    import {onMount} from 'svelte';
    import CloseConfirmDialog from '#lib/components/objectDetails/closeConfirmDialog.svelte';
    import {Button} from '#lib/components/ui/button/index.ts';
    import {
        LAST_ACTION_ESCAPE_PRIORITY,
        registerEscapeCloseHandler,
    } from '#lib/utils/escapeClose.ts';

    interface Props {
        isConfirmationRequired?: boolean;
        onClick(): void;
    }

    let {isConfirmationRequired = false, onClick}: Props = $props();

    let isConfirmOpen = $state(false);

    function goBack() {
        if (isConfirmationRequired) {
            isConfirmOpen = true;
            return;
        }
        onClick();
    }

    onMount(() =>
        registerEscapeCloseHandler({
            priority: LAST_ACTION_ESCAPE_PRIORITY,
            isActive: () => true,
            close: goBack,
        }),
    );
</script>

<Button variant="ghost" onclick={goBack}>Назад</Button>
<CloseConfirmDialog bind:open={isConfirmOpen} onConfirmClose={onClick} />
