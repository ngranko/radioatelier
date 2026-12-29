<script lang="ts">
    import {useConvexClient} from 'convex-svelte';
    import {onMount, onDestroy} from 'svelte';
    import {api} from '#convex/_generated/api.js';
    import type {Id} from '#convex/_generated/dataModel.js';
    import type {LatLngLiteral} from '#lib/interfaces/map.ts';
    import type {MarkerIcon, MarkerSource} from '#lib/interfaces/marker.ts';
    import {Marker as MarkerObject} from '#lib/services/map/marker.ts';
    import {registerFocusableMarker} from '#lib/services/map/markerFocus.ts';
    import {saveReposition} from '#lib/services/map/markerReposition.ts';
    import type {MarkerIconKey} from '#lib/services/map/markerStyling.data.ts';
    import {selectObject, selectSearchResult} from '#lib/services/objectSelection.ts';
    import {mapState} from '#lib/state/map.svelte.ts';
    import {searchPointList} from '#lib/state/searchPointList.svelte.ts';

    interface Props {
        id?: Id<'objects'> | null;
        searchPointId?: string | null;
        lat: number;
        lng: number;
        isRemoved?: boolean;
        isVisited?: boolean;
        isPendingReview?: boolean;
        isFilteredOut?: boolean;
        icon: MarkerIcon;
        iconKey?: MarkerIconKey;
        iconClassName?: string;
        color: string;
        isDraggable?: boolean;
        source: MarkerSource;
        instanceId?: string | null;
    }

    let {
        id = null,
        searchPointId = null,
        lat,
        lng,
        isRemoved = false,
        isVisited = false,
        isPendingReview = false,
        isFilteredOut = false,
        icon,
        iconKey,
        iconClassName = '',
        color,
        isDraggable = false,
        source,
        instanceId = null,
    }: Props = $props();

    const fallbackMarkerId = `map-${Date.now()}-${Math.random()}`;
    const markerId = $derived.by(() => {
        if (instanceId) {
            return instanceId;
        }

        if (source === 'share' && id) {
            return `share-${id}`;
        }

        return searchPointId ?? id ?? fallbackMarkerId;
    });
    let marker: MarkerObject | null = $state(null);
    let positionBeforeDrag: LatLngLiteral | undefined;

    const client = useConvexClient();
    const activeTargetId = $derived(resolveDetailsTargetId());

    $effect(() => {
        if (!marker || !markerId || !mapState.markerManager) {
            return;
        }
        mapState.markerManager.updateMarkerState(markerId, {isVisited, isRemoved, isPendingReview});
    });

    // Re-categorising a point, or restyling its category, only changes these props on a marker that
    // was already created, so the map needs the new look pushed to it.
    $effect(() => {
        if (!marker || !markerId || !mapState.markerManager) {
            return;
        }
        mapState.markerManager.updateMarkerStyle(markerId, {icon, iconKey, iconClassName, color});
    });

    $effect(() => {
        if (marker) {
            mapState.markerManager?.setFilteredOut(marker, isFilteredOut);
        }
    });

    $effect(() => {
        if (!marker || !activeTargetId) {
            return;
        }
        return registerFocusableMarker(activeTargetId, marker);
    });

    onMount(() => {
        createMarker();
    });

    function resolveDetailsTargetId() {
        const searchPoint = searchPointId ? searchPointList[searchPointId] : null;
        return searchPoint?.object.id ?? id ?? searchPointId ?? null;
    }

    function createMarker() {
        if (!mapState.markerManager) {
            console.error(
                'marker manager not instantiated when trying to create a marker; this is a noop',
            );
            return;
        }

        const position = {lat: Number(lat), lng: Number(lng)};

        marker = mapState.markerManager.addMarker(markerId, position, {
            icon,
            iconKey,
            iconClassName,
            color,
            isDraggable,
            source,
            isVisited,
            isRemoved,
            isPendingReview,
            onClick: handleMarkerClick,
            onDragStart: rememberPositionBeforeDrag,
            onDragEnd: handleDragEnd,
        });
    }

    function rememberPositionBeforeDrag() {
        positionBeforeDrag = marker?.getPosition();
    }

    async function handleDragEnd() {
        if (!marker || !id) {
            return;
        }

        await saveReposition({
            position: marker.getPosition(),
            origin: positionBeforeDrag,
            save: persistPosition,
            moveTo: moveMarker,
        });
    }

    onDestroy(() => {
        if (mapState.markerManager && marker) {
            mapState.markerManager.removeMarker(markerId!, marker);
        }
    });

    async function persistPosition(position: LatLngLiteral) {
        await client.mutation(api.objects.reposition, {
            id: id!,
            data: {latitude: position.lat, longitude: position.lng},
        });
    }

    function moveMarker(position: LatLngLiteral) {
        mapState.markerManager?.moveMarker(markerId, position);
    }

    function handleMarkerClick() {
        const searchPoint = searchPointId ? searchPointList[searchPointId] : null;
        if (searchPoint) {
            selectSearchResult(searchPoint.object);
        } else if (id) {
            selectObject(id, {latitude: lat, longitude: lng});
        }
    }
</script>
