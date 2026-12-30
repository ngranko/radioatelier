import {afterEach, beforeEach, describe, expect, it, type Mock, vi} from 'vitest';
import {cancelActiveMarkerHold, HOLD_MS, MarkerHold} from './markerHold';

function createPointerEvent(type: string, overrides: Partial<PointerEvent> = {}) {
    return Object.assign(
        new Event(type),
        {pointerId: 1, clientX: 100, clientY: 100},
        overrides,
    ) as PointerEvent;
}

describe('MarkerHold', () => {
    let onHold: Mock<() => void>;
    let hold: MarkerHold;

    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('window', Object.assign(new EventTarget(), {setTimeout}));
        onHold = vi.fn();
        hold = new MarkerHold();
    });

    afterEach(() => {
        cancelActiveMarkerHold();
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('fires once the press outlasts a tap', () => {
        hold.arm(createPointerEvent('pointerdown'), onHold);

        vi.advanceTimersByTime(HOLD_MS - 1);
        expect(onHold).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);
        expect(onHold).toHaveBeenCalledOnce();
    });

    it('drops the hold when the press slides away', () => {
        hold.arm(createPointerEvent('pointerdown'), onHold);
        window.dispatchEvent(createPointerEvent('pointermove', {clientX: 120}));
        vi.advanceTimersByTime(HOLD_MS);

        expect(onHold).not.toHaveBeenCalled();
    });

    it('keeps the hold through a slight tremor', () => {
        hold.arm(createPointerEvent('pointerdown'), onHold);
        window.dispatchEvent(createPointerEvent('pointermove', {clientX: 104, clientY: 103}));
        vi.advanceTimersByTime(HOLD_MS);

        expect(onHold).toHaveBeenCalledOnce();
    });

    it('drops the hold when a second finger lands', () => {
        hold.arm(createPointerEvent('pointerdown'), onHold);
        window.dispatchEvent(createPointerEvent('pointerdown', {pointerId: 2}));
        vi.advanceTimersByTime(HOLD_MS);

        expect(onHold).not.toHaveBeenCalled();
    });

    it('drops the hold when the map takes over the gesture', () => {
        hold.arm(createPointerEvent('pointerdown'), onHold);
        cancelActiveMarkerHold();
        vi.advanceTimersByTime(HOLD_MS);

        expect(onHold).not.toHaveBeenCalled();
    });

    it('keeps only the last armed hold', () => {
        const other = new MarkerHold();
        const onOtherHold = vi.fn();

        hold.arm(createPointerEvent('pointerdown'), onHold);
        other.arm(createPointerEvent('pointerdown', {pointerId: 2}), onOtherHold);
        vi.advanceTimersByTime(HOLD_MS);

        expect(onHold).not.toHaveBeenCalled();
        expect(onOtherHold).toHaveBeenCalledOnce();
    });
});
