<script lang="ts">
    import {goto} from '$app/navigation';
    import {navigating, page} from '$app/state';
    import SearchIcon from '@lucide/svelte/icons/search';
    import SproutIcon from '@lucide/svelte/icons/sprout';
    import StarIcon from '@lucide/svelte/icons/star';
    import {webgl2Adapter} from '@luma.gl/webgl';
    import {useQuery} from 'convex-svelte';
    import {onMount} from 'svelte';
    import {useClerkContext} from 'svelte-clerk';
    import {api} from '#convex/_generated/api.js';
    import GoogleLogo from '#lib/components/branding/googleLogo.svelte';
    import EscapeCloseHandler from '#lib/components/escapeCloseHandler.svelte';
    import LocationMarker from '#lib/components/map/locationMarker.svelte';
    import Map from '#lib/components/map/map.svelte';
    import Marker from '#lib/components/map/marker.svelte';
    import OrientationButton from '#lib/components/map/orientationButton.svelte';
    import PositionButton from '#lib/components/map/positionButton.svelte';
    import MarkerFilter from '#lib/components/markerFilter/markerFilter.svelte';
    import CapturePinHint from '#lib/components/photoCapture/capturePinHint.svelte';
    import PhotoCaptureButton from '#lib/components/photoCapture/photoCaptureButton.svelte';
    import PhotoCaptureFeedback from '#lib/components/photoCapture/photoCaptureFeedback.svelte';
    import Search from '#lib/components/search/search.svelte';
    import UserMenu from '#lib/components/userMenu/userMenu.svelte';
    import type {Location} from '#lib/interfaces/location.ts';
    import {selectMapPoint} from '#lib/services/objectSelection.ts';
    import {setCategories} from '#lib/state/categories.svelte.ts';
    import {createDraftState} from '#lib/state/createDraft.svelte.ts';
    import {mapState} from '#lib/state/map.svelte.ts';
    import {
        closeMarkerFilter,
        markerFilterState,
        watchMarkerFilterFlag,
    } from '#lib/state/markerFilter.svelte.ts';
    import {
        objectDetailsOverlay,
        setOverlayAddressLoading,
    } from '#lib/state/objectDetailsOverlay.svelte.ts';
    import {photoCaptureState, resolveCapturePin} from '#lib/state/photoCapture.svelte.ts';
    import {setPrivateTags} from '#lib/state/privateTags.svelte.ts';
    import {hasSearchPointAt, searchPointList} from '#lib/state/searchPointList.svelte.ts';
    import {sharedMarker} from '#lib/state/sharedMarker.svelte.ts';
    import {setTags} from '#lib/state/tags.svelte.ts';
    import {requestDetailsClose} from '#lib/utils/detailsExit.ts';
    import {allowsAnonymousViewer, buildLoginUrl} from '#lib/utils/loginRoute.ts';
    import type {LayoutProps} from './$types';

    // this is needed to avoid deck.gl error
    // oxlint-disable-next-line no-unused-expressions
    webgl2Adapter;

    let {children, data}: LayoutProps = $props();

    let consoleElement: HTMLElement | undefined = $state();
    let orientationEnabled = $state(false);
    const clerkCtx = useClerkContext();

    const categories = useQuery(api.categories.list, {}, () => ({initialData: data.categories}));
    const tags = useQuery(api.tags.list, {}, () => ({initialData: data.tags}));
    const privateTags = useQuery(api.privateTags.list, {}, () => ({initialData: data.privateTags}));

    // A point picked from search is already pinned by its own search marker, so
    // the draft marker would only stack a second pin on the same spot.
    const draftMarkerPosition = $derived.by(() => {
        const position = createDraftState.position;
        return position && !hasSearchPointAt(position) ? position : null;
    });

    function handleMapClick(location: Location) {
        if (photoCaptureState.isPinRequested) {
            resolveCapturePin(location);
            return;
        }
        // A tap that dismisses the card must not also place a point behind it.
        if (objectDetailsOverlay.isOpen) {
            requestDetailsClose();
            return;
        }
        if (!clerkCtx.auth.userId) {
            return;
        }

        selectMapPoint({latitude: location.lat, longitude: location.lng});
    }

    onMount(watchMarkerFilterFlag);

    $effect(() => {
        if (objectDetailsOverlay.isOpen) {
            closeMarkerFilter();
        }
    });

    $effect(() => {
        setCategories(categories.data ?? data.categories);
        setTags(tags.data ?? data.tags);
        setPrivateTags(privateTags.data ?? data.privateTags);
    });

    // The /point load geocodes the address server-side, so while that
    // navigation is pending the open overlay shows stale address fields —
    // surface it via the address spinners.
    $effect(() => {
        setOverlayAddressLoading(navigating.to?.url.pathname === '/point');
    });

    $effect(() => {
        if (!clerkCtx.isLoaded) {
            return;
        }
        if (clerkCtx.session?.currentTask?.key === 'reset-password') {
            const ref = `${page.url.pathname}${page.url.search}`;
            goto(`/login/reset-password?ref=${encodeURIComponent(ref)}`);
            return;
        }
        // The server gate only judges the request that rendered this page. A page restored
        // from the back-forward cache, or a session ended in another tab, leaves the map up
        // for a signed-out viewer unless the browser-side session is followed too.
        if (clerkCtx.auth.userId === null && !allowsAnonymousViewer(page.url.pathname)) {
            goto(buildLoginUrl(page.url), {replace: true});
        }
    });
</script>

<div bind:this={consoleElement}></div>

<div class="absolute top-2 right-4 left-2 z-20 flex items-center justify-between gap-4">
    {#if clerkCtx.auth.userId}
        <Search />
    {:else}
        <div></div>
    {/if}
    <UserMenu />
</div>

{#if markerFilterState.isEnabled && mapState.isReady && clerkCtx.auth.userId && !objectDetailsOverlay.isOpen}
    <MarkerFilter />
{/if}

<Map onClick={handleMapClick} />

<EscapeCloseHandler />

<OrientationButton bind:isEnabled={orientationEnabled} />
<PositionButton />

{#if clerkCtx.auth.userId}
    <PhotoCaptureButton />
    <PhotoCaptureFeedback />
    {#if photoCaptureState.isPinRequested}
        <CapturePinHint />
    {/if}
{/if}

{@render children?.()}

{#if mapState.isReady}
    <LocationMarker {orientationEnabled} />

    {#each Object.keys(searchPointList) as searchPointId (searchPointId)}
        {@const searchPoint = searchPointList[searchPointId]}
        {#if searchPoint?.object}
            <Marker
                id={searchPoint.object.id}
                {searchPointId}
                lat={searchPoint.object.latitude}
                lng={searchPoint.object.longitude}
                icon={searchPoint.object.type === 'local' ? SearchIcon : GoogleLogo}
                iconClassName="stroke-3"
                color="#e11d48"
                source="search"
            />
        {/if}
    {/each}

    {#if sharedMarker.object}
        {#key sharedMarker.object.id}
            <Marker
                id={sharedMarker.object.id}
                lat={sharedMarker.object.latitude}
                lng={sharedMarker.object.longitude}
                icon={StarIcon}
                iconClassName="fill-current"
                color="#d97706"
                source="share"
            />
        {/key}
    {/if}

    {#if draftMarkerPosition}
        {#key `${draftMarkerPosition.lat},${draftMarkerPosition.lng}`}
            <Marker
                lat={draftMarkerPosition.lat}
                lng={draftMarkerPosition.lng}
                icon={SproutIcon}
                iconClassName="fill-current"
                color="#16a34a"
                source="draft"
            />
        {/key}
    {/if}
{/if}
