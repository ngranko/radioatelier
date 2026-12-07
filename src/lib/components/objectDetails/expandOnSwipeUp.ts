import type {Attachment} from 'svelte/attachments';

// Below this a touch is still a tap that wobbled, not a swipe.
const SWIPE_THRESHOLD_PX = 8;

// Every sheet body scroll container takes this class, so a peeking body doesn't
// scroll under a finger and the first upward swipe expands the sheet instead. A
// mouse wheel keeps scrolling: desktop opens the sheet at full, so a peeking sheet
// there is one the user chose. touch-pan-x alone would also spare the wheel on
// touchscreen laptops, but Chrome lets a vertical swipe that starts on the cover
// carousel (a nested scroller) through, so phones also get overflow-y-hidden.
export const PEEK_SCROLL_LOCK =
    'group-data-[position=peek]/sheet:touch-pan-x group-data-[position=peek]/sheet:pointer-coarse:overflow-y-hidden';

// Listeners stay passive: with nothing to scroll there is no native gesture to
// cancel, and the cover carousel keeps its horizontal swipe.
export function expandOnSwipeUp(
    isActive: () => boolean,
    expand: () => void,
): Attachment<HTMLElement> {
    return node => {
        let start: {x: number; y: number} | null = null;

        function handleTouchStart(evt: TouchEvent) {
            const touch = evt.touches[0];
            start =
                isActive() && evt.touches.length === 1
                    ? {x: touch.clientX, y: touch.clientY}
                    : null;
        }

        function handleTouchMove(evt: TouchEvent) {
            if (!start) {
                return;
            }

            const touch = evt.touches[0];
            const rise = start.y - touch.clientY;
            const drift = Math.abs(touch.clientX - start.x);
            if (Math.max(Math.abs(rise), drift) < SWIPE_THRESHOLD_PX) {
                return;
            }

            start = null;
            if (rise > drift) {
                expand();
            }
        }

        node.addEventListener('touchstart', handleTouchStart, {passive: true});
        node.addEventListener('touchmove', handleTouchMove, {passive: true});

        return () => {
            node.removeEventListener('touchstart', handleTouchStart);
            node.removeEventListener('touchmove', handleTouchMove);
        };
    };
}
