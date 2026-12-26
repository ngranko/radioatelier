import {goto} from '$app/navigation';
import {page} from '$app/state';
import type {ConvexClient} from 'convex/browser';
import posthog from 'posthog-js';
import {api} from '#convex/_generated/api.js';
import type {Id} from '#convex/_generated/dataModel.js';
import type {MapPlaceable, SearchItem} from '#lib/interfaces/object.ts';
import {setCreateDraftPosition} from '#lib/state/createDraft.svelte.ts';
import {mapState} from '#lib/state/map.svelte.ts';
import {closeMarkerFilter} from '#lib/state/markerFilter.svelte.ts';
import {
    closeDetailsOverlay,
    objectDetailsOverlay,
    showLoadingDetailsOverlay,
    showLoadingPointOverlay,
    showObjectDetailsOverlay,
} from '#lib/state/objectDetailsOverlay.svelte.ts';
import {getActiveSearchUrl} from '#lib/state/search.svelte.ts';
import {
    clearSelectedSearchPoint,
    removeSearchPoint,
    selectSearchPoint,
} from '#lib/state/searchPointList.svelte.ts';
import {clearSharedMarker, sharedMarker} from '#lib/state/sharedMarker.svelte.ts';
import {requestDetailsSwitch} from '#lib/utils/detailsExit.ts';
import {buildPointUrl} from '#lib/utils/pointRoute.ts';
import {setFocusedTarget} from './map/markerFocus';
import {stopPointingAtAllMarkers} from './map/markerHover';

export function selectObject(id: Id<'objects'>, position: MapPlaceable) {
    requestSelection(id, () => {
        clearSelectedSearchPoint();
        if (page.params.id === id) {
            showObjectDetailsOverlay(id);
        } else {
            showLoadingDetailsOverlay(id, position);
            void goto(`/object/${id}`);
        }
    });
}

export function selectSearchResult(item: SearchItem) {
    if (item.id) {
        selectObject(item.id, item);
        return;
    }
    const id = item.googlePlaceId ?? `${item.latitude},${item.longitude}`;
    requestSelection(id, () => {
        selectSearchPoint({object: item});
        showLoadingPointOverlay(id, item);
        void goto(buildPointUrl({...item, placeId: item.googlePlaceId}));
    });
}

export function selectMapPoint(position: MapPlaceable) {
    const id = `${position.latitude},${position.longitude}`;
    requestSelection(id, () => {
        posthog.capture('map_point_placed', {
            latitude: position.latitude,
            longitude: position.longitude,
        });
        clearSelectedSearchPoint();
        setCreateDraftPosition({lat: position.latitude, lng: position.longitude});
        showLoadingPointOverlay(id, position);
        void goto(buildPointUrl(position));
    });
}

export function closeObjectSelection(preserveDetails = false) {
    setCreateDraftPosition(null);
    clearSelectedSearchPoint();
    closeDetailsOverlay({preserveDetails});
    if (mapState.isReady) {
        mapState.provider?.closeStreetView();
    }
}

export function focusObjectSelection() {
    const {details, detailsId} = objectDetailsOverlay;
    if (!mapState.isReady) {
        return;
    }
    const coordinates =
        details?.latitude !== undefined && details.longitude !== undefined
            ? {lat: details.latitude, lng: details.longitude}
            : undefined;
    setFocusedTarget(detailsId || null, coordinates);
}

export async function closeDeletedObject(id: Id<'objects'>, client: Pick<ConvexClient, 'query'>) {
    // A failed details query can also mean broken relations; verify deletion before closing.
    const object = await client.query(api.objects.resolveShareId, {id});
    if (!object) {
        await dismissDeletedObject(id);
    }
}

export async function dismissDeletedObject(id: Id<'objects'>) {
    removeSearchPoint(id);
    if (sharedMarker.object?.id === id) {
        clearSharedMarker();
    }
    // The viewer may have selected something else while the deletion was in flight.
    if (!isSelected(id)) {
        return;
    }
    closeObjectSelection();
    await goto(getActiveSearchUrl(), {replace: true});
}

function isSelected(id: string) {
    return objectDetailsOverlay.isOpen && objectDetailsOverlay.detailsId === id;
}

function requestSelection(id: string, open: () => void) {
    if (isSelected(id)) {
        return;
    }
    const applySelection = () => {
        stopPointingAtAllMarkers();
        closeMarkerFilter();
        setCreateDraftPosition(null);
        open();
        focusObjectSelection();
    };
    if (objectDetailsOverlay.isOpen) {
        requestDetailsSwitch(applySelection);
    } else {
        applySelection();
    }
}
