<script lang="ts">
    import MapPinIcon from '@lucide/svelte/icons/map-pin';
    import MapHint from '#lib/components/map/mapHint.svelte';
    import {resolveCapturePin} from '#lib/state/photoCapture.svelte.ts';
</script>

<MapHint
    icon={MapPinIcon}
    text="Нажмите на карту, где сделано фото"
    dismissLabel="Отменить отправку фото"
    onDismiss={() => resolveCapturePin(null)}
/>
