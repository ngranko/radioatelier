import {untrack} from 'svelte';
import type {
    LooseObject,
    MapPlaceable,
    Object,
    PointPreviewDetails,
} from '#lib/interfaces/object.ts';
import {usesSidePanelOffset} from '#lib/services/map/detailsFocusOffset.ts';

export type ObjectDetailsOverlayMode = 'objectView' | 'objectEdit' | 'pointPreview' | 'pointCreate';

export type ObjectDetailsOverlayPosition = 'minimized' | 'peek' | 'full';

interface ObjectDetailsOverlay {
    isOpen: boolean;
    position: ObjectDetailsOverlayPosition;
    isLoading: boolean;
    isAddressLoading: boolean;
    detailsId: string;
    mode: ObjectDetailsOverlayMode;
    details?: Partial<LooseObject>;
    pointDetails?: PointPreviewDetails;
    // picked from the empty cover in view mode, uploaded once the edit form mounts
    pendingCoverFile?: File;
}

function defaultState(): ObjectDetailsOverlay {
    return {
        isOpen: false,
        position: 'full',
        isLoading: false,
        isAddressLoading: false,
        detailsId: '',
        mode: 'objectView',
        details: undefined,
        pointDetails: undefined,
        pendingCoverFile: undefined,
    };
}

const overlay = $state<ObjectDetailsOverlay>(defaultState());

let positionBeforeMinimize: ObjectDetailsOverlayPosition | null = null;

// Read-only view of the overlay state: every legal write goes through the
// transition functions below, so the set of reachable states stays enumerable.
export const objectDetailsOverlay = {
    get isOpen() {
        return overlay.isOpen;
    },
    get isMinimized() {
        return overlay.position === 'minimized';
    },
    get position() {
        return overlay.position;
    },
    get isLoading() {
        return overlay.isLoading;
    },
    get isAddressLoading() {
        return overlay.isAddressLoading;
    },
    get detailsId() {
        return overlay.detailsId;
    },
    get mode() {
        return overlay.mode;
    },
    get details() {
        return overlay.details;
    },
    get pointDetails() {
        return overlay.pointDetails;
    },
    get pendingCoverFile() {
        return overlay.pendingCoverFile;
    },
};

function transition(next: Partial<ObjectDetailsOverlay>) {
    const nextState = {...defaultState(), ...next};

    overlay.isOpen = nextState.isOpen;
    overlay.position = nextState.position;
    overlay.isLoading = nextState.isLoading;
    overlay.isAddressLoading = nextState.isAddressLoading;
    overlay.detailsId = nextState.detailsId;
    overlay.mode = nextState.mode;
    overlay.details = nextState.details;
    overlay.pointDetails = nextState.pointDetails;
    overlay.pendingCoverFile = nextState.pendingCoverFile;
}

// Switching cards leaves a peeking sheet in place so the map stays in reach, but
// reopens a minimized one at the opening size, since its header alone would hide
// the new contents.
function resolveSwitchPosition(): ObjectDetailsOverlayPosition {
    return untrack(() =>
        overlay.isOpen && overlay.position !== 'minimized'
            ? overlay.position
            : resolveOpenPosition(),
    );
}

// Phones open at peek so the tapped spot stays visible above the sheet.
function resolveOpenPosition(): ObjectDetailsOverlayPosition {
    return isSidePanelLayout() ? 'full' : 'peek';
}

function resolvePointPosition(id: string): ObjectDetailsOverlayPosition {
    return untrack(() => {
        if (overlay.isOpen && overlay.detailsId === id) {
            return overlay.position;
        }
        return isSidePanelLayout() ? resolveSwitchPosition() : 'peek';
    });
}

function isSidePanelLayout() {
    return typeof document === 'undefined' || usesSidePanelOffset(document.body.clientWidth);
}

export function showLoadingPointOverlay(id: string, position: MapPlaceable) {
    transition({
        isOpen: true,
        isLoading: true,
        detailsId: id,
        details: position,
        position: resolvePointPosition(id),
    });
}

export function showLoadingDetailsOverlay(id: string, position?: MapPlaceable) {
    transition({
        isOpen: true,
        isLoading: true,
        detailsId: id,
        details: position,
        position: resolveSwitchPosition(),
    });
}

export function showObjectDetailsOverlay(id: string, initialValues?: Object) {
    const current = untrack(() => ({
        details: overlay.details,
        isAddressLoading: overlay.isAddressLoading,
        position: overlay.position,
        isOpen: overlay.isOpen,
        mode: overlay.mode,
    }));

    transition({
        isOpen: true,
        detailsId: id,
        mode: current.isOpen ? current.mode : 'objectView',
        position: current.isOpen ? current.position : 'full',
        isAddressLoading: current.isOpen ? current.isAddressLoading : false,
        // Without fresh values the previously shown details stay visible
        // instead of flashing an empty overlay while the query re-runs.
        details: initialValues ?? current.details,
    });
}

export function showPointPreviewOverlay(
    id: string,
    initialValues: Partial<LooseObject>,
    pointDetails: PointPreviewDetails,
) {
    transition({
        isOpen: true,
        detailsId: id,
        mode: 'pointPreview',
        position: resolvePointPosition(id),
        details: initialValues,
        pointDetails,
    });
}

export function showPointCreateOverlay(
    id: string,
    initialValues: Partial<LooseObject>,
    pointDetails?: PointPreviewDetails,
) {
    // Like edit mode, the form opens at full and a restore must not shrink it.
    positionBeforeMinimize = null;
    transition({
        isOpen: true,
        detailsId: id,
        mode: 'pointCreate',
        details: initialValues,
        pointDetails,
    });
}

export function closeDetailsOverlay(options?: {preserveDetails?: boolean}) {
    const details = options?.preserveDetails ? untrack(() => overlay.details) : undefined;

    transition(options?.preserveDetails ? {details} : {});
}

// Editing in a peeking sheet means fighting its height, so the form always gets
// the full one, and a later restorePreviousPosition must not shrink it back.
export function enterEditMode(coverFile?: File) {
    overlay.mode = 'objectEdit';
    overlay.position = 'full';
    positionBeforeMinimize = null;
    overlay.pendingCoverFile = coverFile;
}

export function returnToViewMode() {
    overlay.mode = 'objectView';
}

export function returnToPointPreview() {
    overlay.mode = 'pointPreview';
}

export function setOverlayPosition(position: ObjectDetailsOverlayPosition) {
    overlay.position = position;
}

export function setOverlayAddressLoading(isLoading: boolean) {
    overlay.isAddressLoading = isLoading;
}

// Each minimize saves afresh, so a position left over from an earlier session
// can't come back. An already minimized sheet is skipped: a double tap on the
// panorama button resolves two lookups, and saving the second would restore
// the sheet to minimized.
export function minimizeOverlay() {
    if (overlay.position !== 'minimized') {
        positionBeforeMinimize = overlay.position;
    }
    overlay.position = 'minimized';
}

export function restorePreviousPosition() {
    if (positionBeforeMinimize) {
        overlay.position = positionBeforeMinimize;
    }
    positionBeforeMinimize = null;
}
