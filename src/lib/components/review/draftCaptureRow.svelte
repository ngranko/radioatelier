<script lang="ts">
    import XIcon from '@lucide/svelte/icons/x';
    import {useConvexClient} from 'convex-svelte';
    import type {Id} from '#convex/_generated/dataModel.js';
    import {Button} from '#lib/components/ui/button/index.ts';
    import {dismissCapture, fillCaptureByHand} from './captureActions';
    import {formatSentTime} from './captureFailures';
    import DiscardPhotoDialog from './discardPhotoDialog.svelte';
    import ReviewThumbnail from './reviewThumbnail.svelte';

    interface Props {
        capture: {
            id: Id<'photoCaptures'>;
            imageUrl: string | null;
            address: string | null;
            latitude: number;
            longitude: number;
            createdAt: number;
        };
    }

    let {capture}: Props = $props();

    const client = useConvexClient();
    let isDiscardConfirmOpen = $state(false);
</script>

<div class="flex items-start gap-3 rounded-lg py-2 pr-1 pl-3">
    <ReviewThumbnail url={capture.imageUrl} />
    <div class="min-w-0 flex-1 pt-0.5">
        <p class="text-sm font-medium">Черновик</p>
        <p class="text-muted-foreground mt-0.5 truncate text-xs">
            {capture.address || 'Адрес не найден'}
        </p>
        <p class="text-muted-foreground text-xs">
            Сохранено в {formatSentTime(capture.createdAt)}
        </p>
        <div class="mt-2 flex flex-wrap gap-2">
            <Button
                size="sm"
                variant="outline"
                class="text-sm"
                onclick={() => fillCaptureByHand(capture)}
            >
                Заполнить
            </Button>
        </div>
    </div>
    <Button
        variant="ghost"
        size="icon"
        class="text-muted-foreground size-8"
        onclick={() => (isDiscardConfirmOpen = true)}
        aria-label="Удалить фото"
        title="Удалить фото"
    >
        <XIcon />
    </Button>
</div>
<DiscardPhotoDialog
    bind:open={isDiscardConfirmOpen}
    onConfirm={() => dismissCapture(client, capture.id)}
/>
