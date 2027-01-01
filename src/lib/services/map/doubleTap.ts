import {MAP_CLICK_DEBOUNCE_MS} from '#lib/services/map/mapClick.ts';
import {HOLD_MS} from '#lib/services/map/renderer/markerHold.ts';

// The map acts on a single tap once its click debounce runs out. A press after that has to start
// over, or a tap that already closed a card would also count as half of a double tap.
const MAX_GAP_MS = MAP_CLICK_DEBOUNCE_MS;
const MAX_TAP_TRAVEL_PX = 8;
const MAX_TAP_DISTANCE_PX = 40;

/** Tells a double tap from quick pans, pinches, holds and unrelated taps in a row. */
export class DoubleTapDetector {
    private press?: PointerEvent;
    private lastTap?: PointerEvent;

    /** Returns true when the press is the second one of a double tap. */
    public registerPress(event: PointerEvent): boolean {
        const previousTap = this.lastTap;
        this.reset();
        // A non-primary pointer is another finger joining in, which makes it a pinch.
        if (!event.isPrimary || event.button !== 0) {
            return false;
        }
        if (
            previousTap &&
            event.timeStamp - previousTap.timeStamp < MAX_GAP_MS &&
            measureDistance(previousTap, event) <= MAX_TAP_DISTANCE_PX
        ) {
            return true;
        }
        this.press = event;
        return false;
    }

    /** Drops a press that has turned into a pan, even if it later returns to where it started. */
    public registerMove(event: PointerEvent): void {
        if (
            this.press?.pointerId === event.pointerId &&
            measureDistance(this.press, event) > MAX_TAP_TRAVEL_PX
        ) {
            this.press = undefined;
        }
    }

    public registerRelease(event: PointerEvent): void {
        const press = this.press;
        this.reset();
        if (
            press?.pointerId === event.pointerId &&
            event.timeStamp - press.timeStamp < HOLD_MS &&
            measureDistance(press, event) <= MAX_TAP_TRAVEL_PX
        ) {
            this.lastTap = event;
        }
    }

    public reset(): void {
        this.press = undefined;
        this.lastTap = undefined;
    }
}

function measureDistance(from: PointerEvent, to: PointerEvent): number {
    return Math.hypot(to.clientX - from.clientX, to.clientY - from.clientY);
}
