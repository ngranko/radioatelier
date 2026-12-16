<script lang="ts">
    import type {HTMLAttributes} from 'svelte/elements';
    import {cn} from '#lib/utils.ts';

    interface Props extends HTMLAttributes<HTMLDivElement> {
        class?: string;
    }

    let {class: className, ...restProps}: Props = $props();
</script>

<div class={cn('bg-muted animate-pulse rounded-md', className)} {...restProps}></div>
