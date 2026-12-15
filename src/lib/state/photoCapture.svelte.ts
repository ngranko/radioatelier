import type {Location} from '#lib/interfaces/location.ts';
import {
    type CaptureDraft,
    forgetUnsentCapture,
    keepUnsentCapture,
    listUnsentCaptures,
    type UnsentCapture,
} from '#lib/services/photoCapture/unsentCaptures.ts';

export const photoCaptureState = $state({
    isSending: false,
    isPinRequested: false,
    unsent: [] as UnsentCapture[],
});

// The store is read in full once per app load; later writes go through the two
// functions below, which keep the list in step without reading every photo back.
export async function loadUnsentCaptures() {
    try {
        photoCaptureState.unsent = await listUnsentCaptures();
    } catch (error) {
        console.error('Failed to read unsent photo captures:', error);
    }
}

export async function storeUnsentCapture(draft: CaptureDraft) {
    const capture = await keepUnsentCapture(draft);
    photoCaptureState.unsent = [capture, ...photoCaptureState.unsent];
}

export async function discardUnsentCapture(id: string) {
    await forgetUnsentCapture(id);
    photoCaptureState.unsent = photoCaptureState.unsent.filter(capture => capture.id !== id);
}

let resolvePin: ((location: Location | null) => void) | null = null;

/** Waits for the next map tap, or null when the owner gives up on placing the photo. */
export function requestCapturePin(): Promise<Location | null> {
    resolvePin?.(null);
    photoCaptureState.isPinRequested = true;
    return new Promise(resolve => {
        resolvePin = resolve;
    });
}

export function resolveCapturePin(location: Location | null) {
    photoCaptureState.isPinRequested = false;
    resolvePin?.(location);
    resolvePin = null;
}
