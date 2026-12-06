import type {Attachment} from 'svelte/attachments';

// Below this a touch is still a tap that wobbled, not a swipe.
const SWIPE_THRESHOLD_PX = 8;

// Sheet bodies stop scrolling while the sheet peeks (group-data-[position=peek]),
// so the first upward swipe or wheel turn expands the sheet instead. Listeners
// stay passive: with nothing to scroll there is no native gesture to cancel, and
// the cover carousel keeps its horizontal swipe.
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

        function handleWheel(evt: WheelEvent) {
            if (isActive() && evt.deltaY > 0) {
                expand();
            }
        }

        node.addEventListener('touchstart', handleTouchStart, {passive: true});
        node.addEventListener('touchmove', handleTouchMove, {passive: true});
        node.addEventListener('wheel', handleWheel, {passive: true});

        return () => {
            node.removeEventListener('touchstart', handleTouchStart);
            node.removeEventListener('touchmove', handleTouchMove);
            node.removeEventListener('wheel', handleWheel);
        };
    };
}
