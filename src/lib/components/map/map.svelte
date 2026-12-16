<script lang="ts">
    import {onMount, onDestroy} from 'svelte';
    import StreetView from '#lib/components/map/streetView.svelte';
    import type {Location} from '#lib/interfaces/location.ts';
    import type {MapProvider} from '#lib/interfaces/map.ts';
    import {
        getInitialCenter,
        startWatchingPosition,
        stopWatchingPosition,
    } from '#lib/services/map/geolocation.ts';
    import {
        MAP_CLICK_DEBOUNCE_MS,
        MapClickTimeout,
        takePairedRendererClick,
    } from '#lib/services/map/mapClick.ts';
    import {notifyFocusableMarkerShown} from '#lib/services/map/markerFocus.ts';
    import {MarkerManager} from '#lib/services/map/markerManager.ts';
    import {PointerDragZoomController} from '#lib/services/map/pointerDragZoom.ts';
    import {GpuHybridRenderer} from '#lib/services/map/providers/google/gpuHybridRenderer.ts';
    import {GoogleMapsProvider} from '#lib/services/map/providers/google/provider.ts';
    import {cancelActiveMarkerHold} from '#lib/services/map/renderer/markerHold.ts';
    import {focusObjectSelection} from '#lib/services/objectSelection.ts';
    import {mapState} from '#lib/state/map.svelte.ts';
    import {objectDetailsOverlay} from '#lib/state/objectDetailsOverlay.svelte.ts';

    interface Props {
        onClick?(location: Location): void;
    }

    let {onClick}: Props = $props();

    let container: HTMLDivElement | undefined = $state();
    const mapClickTimeout = new MapClickTimeout();
    let positionWatch: number | undefined;
    let isInZoomMode = false;
    let lastRendererInteraction: number | undefined;

    let unsubIdle: (() => void) | undefined;
    let unsubClick: (() => void) | undefined;
    let unsubDragStart: (() => void) | undefined;
    let disposeDoubleTapDragZoom: (() => void) | undefined;

    async function setupProviderAndMarkers() {
        const provider = new GoogleMapsProvider();
        const center = await getInitialCenter();
        await provider.initialize(container!, center);
        mapState.provider = provider;
        mapState.markerManager = await initMarkerManager(provider);
        mapState.isReady = true;
        mapState.markerManager.scheduleViewportUpdate();
    }

    function setupListenersAndGestures() {
        initListeners();

        disposeDoubleTapDragZoom = new PointerDragZoomController({
            getZoom: () => mapState.provider!.getZoom(),
            setZoom: zoom => mapState.provider!.setZoom(zoom),
            getMinZoom: () => mapState.provider!.getMinZoom(),
            getMaxZoom: () => mapState.provider!.getMaxZoom(),
            onStart: () => {
                // The second tap of a double-tap zoom can land on a marker and arm a hold.
                cancelActiveMarkerHold();
                mapClickTimeout.clear();
                isInZoomMode = true;
                mapState.provider?.setDraggable(false);
            },
            onEnd: () => {
                isInZoomMode = false;
                mapState.provider?.setDraggable(true);
            },
        }).attachDoubleTapDragZoom(container!);
    }

    onMount(async () => {
        positionWatch = startWatchingPosition();

        try {
            await setupProviderAndMarkers();
        } catch (e) {
            console.error('error instantiating map');
            console.error(e);
        }

        try {
            setupListenersAndGestures();
        } catch (e) {
            console.error('error initialising map event listeners');
            console.error(e);
        }
    });

    // Without a registered marker or coordinates, focusing never reads the sheet position,
    // so read it here to keep this effect subscribed to later sheet snaps.
    $effect(() => {
        void objectDetailsOverlay.position;
        focusObjectSelection();
    });

    async function initMarkerManager(provider: MapProvider): Promise<MarkerManager> {
        const manager = new MarkerManager(
            provider,
            new GpuHybridRenderer(provider, markRendererInteraction),
            {onMarkerShown: notifyFocusableMarkerShown},
        );
        await manager.initialize();
        return manager;
    }

    function initListeners() {
        unsubIdle = mapState.provider!.onIdle(handleIdle);
        unsubClick = mapState.provider!.onClick(handleClick);
        unsubDragStart = mapState.provider!.onDragStart(handleMapDragStart);
    }

    function handleMapDragStart() {
        cancelActiveMarkerHold();
        mapClickTimeout.clear();
    }

    function handleIdle() {
        cancelActiveMarkerHold();
        persistMapView();
        mapState.markerManager?.syncRendererWithViewport();
    }

    function handleClick(latLng: {lat: number; lng: number}) {
        if (shouldIgnoreMapClick()) {
            return;
        }

        mapClickTimeout.replace(() => {
            // GPU picking is forwarded after this Maps click listener, so re-check.
            if (!shouldIgnoreMapClick() && onClick) {
                onClick(latLng);
            }
        }, MAP_CLICK_DEBOUNCE_MS);
    }

    function shouldIgnoreMapClick(): boolean {
        if (isInZoomMode) {
            return true;
        }
        return consumeRendererInteraction();
    }

    function consumeRendererInteraction(): boolean {
        const paired = takePairedRendererClick(lastRendererInteraction, performance.now());
        lastRendererInteraction = undefined;
        return paired;
    }

    function markRendererInteraction() {
        lastRendererInteraction = performance.now();
        if (mapClickTimeout.clear()) {
            lastRendererInteraction = undefined;
        }
    }

    function persistMapView() {
        const center = mapState.provider?.getCenter();
        if (!center) {
            return;
        }
        localStorage.setItem(
            'lastCenter',
            JSON.stringify({
                lat: center.lat,
                lng: center.lng,
                zoom: mapState.provider?.getZoom() ?? 15,
            }),
        );
    }

    onDestroy(() => {
        stopWatchingPosition(positionWatch);

        unsubIdle?.();
        unsubClick?.();
        unsubDragStart?.();
        disposeDoubleTapDragZoom?.();
        mapClickTimeout.clear();
        mapState.markerManager?.destroy();
        mapState.provider?.destroy();
        mapState.provider = null;
        mapState.isReady = false;
    });
</script>

<div class="h-dvh w-full touch-none" bind:this={container}></div>
<StreetView />
