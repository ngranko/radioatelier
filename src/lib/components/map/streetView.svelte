<script lang="ts">
    import {onDestroy} from 'svelte';
    import StreetViewOverlay from '#lib/components/map/streetViewOverlay.svelte';
    import {GoogleMapsProvider} from '#lib/services/map/providers/google/provider.ts';
    import {mapState} from '#lib/state/map.svelte.ts';
    import {restorePreviousPosition} from '#lib/state/objectDetailsOverlay.svelte.ts';
    import {cn} from '#lib/utils.ts';
    import {
        LAST_ACTION_ESCAPE_PRIORITY,
        registerEscapeCloseHandler,
    } from '#lib/utils/escapeClose.ts';

    let streetViewContainer: HTMLDivElement | undefined = $state();
    let panorama: google.maps.StreetViewPanorama | null = $state(null);
    let isStreetViewVisible = $state(false);

    let listeners: google.maps.MapsEventListener[] = [];

    let instantiated = false;
    $effect(() => {
        if (mapState.isReady && !instantiated) {
            createStreetView()
                .then(() => (instantiated = true))
                .catch(error => console.error(error));
        }
    });

    async function createStreetView() {
        if (!mapState.isReady || !streetViewContainer) {
            throw new Error('Prerequisites for Street View instantiation are not met');
        }

        const provider = mapState.provider;
        if (!(provider instanceof GoogleMapsProvider)) {
            return;
        }

        const {StreetViewPanorama} = await provider.importLibrary('streetView');

        const googleMap = provider.getGoogleMap();
        if (!googleMap) {
            throw new Error('Google Maps instance not available for Street View');
        }

        panorama = new StreetViewPanorama(streetViewContainer, {
            visible: false,
            addressControl: false,
            fullscreenControl: false,
            motionTracking: false,
            panControl: false,
            linksControl: true,
            enableCloseButton: false,
            zoomControl: false,
        });

        googleMap.setStreetView(panorama);
        addListeners();
    }

    function cleanupListeners() {
        for (const l of listeners) {
            l.remove();
        }
        listeners = [];
    }

    function addListeners() {
        if (!panorama) {
            return;
        }

        cleanupListeners();

        listeners.push(
            panorama.addListener('visible_changed', () => {
                isStreetViewVisible = panorama!.getVisible();
                mapState.streetViewVisible = isStreetViewVisible;
                if (!isStreetViewVisible) {
                    panorama!.setZoom(1);
                    restorePreviousPosition();
                }
            }),
        );
    }

    onDestroy(() => {
        cleanupListeners();
        mapState.streetViewVisible = false;
        restorePreviousPosition();
        panorama = null;
    });

    // Registered on open rather than on mount, so Escape weighs it against a form
    // opened before or after it.
    $effect(() => {
        if (!isStreetViewVisible) {
            return;
        }

        return registerEscapeCloseHandler({
            priority: LAST_ACTION_ESCAPE_PRIORITY,
            isActive: () => mapState.streetViewVisible,
            close: () => mapState.provider?.closeStreetView(),
        });
    });
</script>

<div class="pointer-events-none fixed inset-0 z-35">
    <div
        class={cn({
            'absolute inset-0 transition-opacity duration-150': true,
            'pointer-events-auto opacity-100': isStreetViewVisible,
            'pointer-events-none opacity-0': !isStreetViewVisible,
        })}
        bind:this={streetViewContainer}
    ></div>
    <StreetViewOverlay {panorama} />
</div>
