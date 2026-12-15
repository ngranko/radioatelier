<script lang="ts">
    import XMarkIcon from '@lucide/svelte/icons/x';
    import {Button} from '#lib/components/ui/button/index.ts';

    interface Props {
        onRequestClose(): void;
    }

    let {onRequestClose}: Props = $props();
</script>

<Button
    variant="ghost"
    size="icon"
    class="size-8 pointer-coarse:size-11"
    onclick={onRequestClose}
    aria-label="Закрыть карточку точки"
    title="Закрыть карточку точки"
>
    <XMarkIcon class="stroke-3" />
</Button>
