<script lang="ts">
    import DotIcon from '@lucide/svelte/icons/dot';
    import {onMount, onDestroy} from 'svelte';
    import {mount, unmount} from 'svelte';
    import MarkerIcon from '#lib/components/map/markerIcon.svelte';
    import type {MarkerHandle} from '#lib/interfaces/map.ts';
    import {mapState} from '#lib/state/map.svelte.ts';

    interface Props {
        orientationEnabled: boolean;
    }

    interface DeviceOrientationEventExtended extends DeviceOrientationEvent {
        webkitCompassHeading?: number;
    }

    let {orientationEnabled}: Props = $props();

    let handle: MarkerHandle | undefined = $state();
    let markerIcon: ReturnType<typeof mount> | undefined;
    let updateLocationInterval: ReturnType<typeof setInterval> | undefined;
    let isDestroyed = false;

    onMount(async () => {
        const icon = document.createElement('div');
        icon.className = 'nav-marker';
        markerIcon = mount(MarkerIcon, {
            target: icon,
            props: {
                icon: DotIcon,
                className: 'stroke-3',
            },
        });

        await mapState.provider!.preloadMarkerLibrary();
        // onDestroy may have run during the await; creating the marker now
        // would leave it and the interval with nothing to clean them up.
        if (isDestroyed) {
            return;
        }

        handle = mapState.provider!.createMarkerHandle({lat: 0, lng: 0}, icon, {
            zIndex: 10,
            clickable: false,
        });
        handle.show();

        updateCurrentPosition(true);
        updateLocationInterval = setInterval(updateCurrentPosition, 1000);
    });

    onDestroy(() => {
        isDestroyed = true;
        if (updateLocationInterval) {
            clearInterval(updateLocationInterval);
        }
        if (markerIcon) {
            unmount(markerIcon);
        }
        handle?.remove();
    });

    function handleOrientation(event: DeviceOrientationEventExtended) {
        const element = handle?.getElement();
        if (!element) {
            return;
        }

        const degrees = event.webkitCompassHeading ? event.webkitCompassHeading : event.alpha;
        element.style.rotate = `${degrees}deg`;
    }

    function updateCurrentPosition(forceStale = false) {
        if (!handle) {
            return;
        }

        let position = {lat: 0, lng: 0, isCurrent: false};
        if (localStorage.getItem('lastPosition')) {
            position = JSON.parse(localStorage.getItem('lastPosition') as string);
        }

        handle.setPosition({lat: position.lat, lng: position.lng});
        const element = handle.getElement();
        if (!position.isCurrent || forceStale) {
            element?.classList.add('nav-marker-stale');
            element?.classList.add('nav-marker-oriented-stale');
        } else {
            element?.classList.remove('nav-marker-stale');
            element?.classList.remove('nav-marker-oriented-stale');
        }
    }

    $effect(() => {
        const element = handle?.getElement();
        if (!orientationEnabled) {
            element?.classList.remove('nav-marker-oriented');
            return;
        }

        element?.classList.add('nav-marker-oriented');
        window.addEventListener('deviceorientation', handleOrientation, true);
        return () => window.removeEventListener('deviceorientation', handleOrientation, true);
    });
</script>
