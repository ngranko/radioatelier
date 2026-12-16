<script lang="ts">
    import XMarkIcon from '@lucide/svelte/icons/x';
    import {Button} from '#lib/components/ui/button/index.ts';

    let {onClick} = $props();
</script>

<Button
    variant="ghost"
    size="icon"
    class="text-muted-foreground hover:text-foreground size-8 rounded-full transition-colors"
    aria-label="Очистить"
    onclick={onClick}
>
    <XMarkIcon class="stroke-3" />
</Button>
