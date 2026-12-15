import {tick} from 'svelte';
import {objectDetailsOverlay} from '#lib/state/objectDetailsOverlay.svelte.ts';

const TRANSITION_FLAG = 'detailsModeTransition';

// The cover carries one view-transition-name in view and edit, so the browser slides
// it to its new spot while the rest of the body cross-fades. The page root is left
// out of the transition (see app.css), so the map keeps rendering live underneath.
export function animateModeSwitch(update: () => void) {
    if (!canAnimateModeSwitch()) {
        update();
        return;
    }

    const root = document.documentElement;
    const clearFlag = () => delete root.dataset[TRANSITION_FLAG];
    root.dataset[TRANSITION_FLAG] = '';
    const transition = document.startViewTransition(async () => {
        update();
        await tick();
    });
    transition.finished.then(clearFlag, clearFlag);
}

// From peek the sheet grows to full in the same step, which already carries the
// change, and a snapshot taken mid-resize would land the cover in the wrong place.
function canAnimateModeSwitch() {
    return (
        typeof document.startViewTransition === 'function' &&
        objectDetailsOverlay.position === 'full' &&
        !matchMedia('(prefers-reduced-motion: reduce)').matches
    );
}
