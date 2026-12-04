<script lang="ts">
    import {api} from '$convex/_generated/api';
    import Spinner from '$lib/components/spinner.svelte';
    import {submitPhotoCapture} from '$lib/services/photoCapture/submitCapture';
    import {photoCaptureState, resolveCapturePin} from '$lib/state/photoCapture.svelte';
    import CameraIcon from '@lucide/svelte/icons/camera';
    import PlusIcon from '@lucide/svelte/icons/plus';
    import {useConvexClient, useQuery} from 'convex-svelte';
    import {onMount} from 'svelte';

    const client = useConvexClient();
    const keyStatus = useQuery(api.openRouterKeys.getStatus, {});
    let input: HTMLInputElement | undefined = $state();

    // The chip unmounts on sign-out. A pin request left pending would let the next map tap
    // send this photo under whoever signs in next.
    onMount(() => () => resolveCapturePin(null));

    async function handleChange() {
        const file = input?.files?.[0];
        if (input) {
            input.value = '';
        }
        if (file) {
            await submitPhotoCapture(client, file);
        }
    }
</script>

<!-- Mobile only: the feature is for adding things on the go, where the camera is.
     Analyses run only on the user's own OpenRouter key, so without one there is no chip. -->
{#if keyStatus.data?.isConnected}
    <button
        type="button"
        class="glass text-foreground absolute bottom-6 left-2.5 z-1 hidden size-11 place-items-center rounded-full bg-white/90 shadow-sm transition-all active:scale-[0.97] disabled:active:scale-100 dark:bg-white/10 pointer-coarse:grid"
        disabled={photoCaptureState.isSending}
        onclick={() => input?.click()}
        aria-label="Добавить точку по фото"
        title="Добавить точку по фото"
    >
        {#if photoCaptureState.isSending}
            <Spinner class="text-primary size-5" />
        {:else}
            <CameraIcon class="size-5" />
            <span
                class="bg-primary text-primary-foreground absolute right-1.5 bottom-1.5 grid size-3.5 place-items-center rounded-full ring-2 ring-white dark:ring-neutral-700"
            >
                <PlusIcon class="size-2.5" strokeWidth={4} />
            </span>
        {/if}
    </button>
{/if}
<!-- Kept outside the chip's #if: a key disconnected while the camera is open
     must not unmount the input and drop the photo it is about to deliver. -->
<input
    bind:this={input}
    type="file"
    accept="image/*"
    capture="environment"
    class="hidden"
    onchange={handleChange}
/>
