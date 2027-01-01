import {describe, expect, it} from 'vitest';
import {DoubleTapDetector} from './doubleTap';
import {MAP_CLICK_DEBOUNCE_MS} from './mapClick';
import {HOLD_MS} from './renderer/markerHold';

function createPointer(timeStamp: number, overrides: Partial<PointerEvent> = {}) {
    return {
        pointerId: 1,
        isPrimary: true,
        button: 0,
        clientX: 100,
        clientY: 100,
        timeStamp,
        ...overrides,
    } as PointerEvent;
}

describe('DoubleTapDetector', () => {
    it('pairs two quick taps on the same spot', () => {
        const detector = new DoubleTapDetector();

        expect(detector.registerPress(createPointer(0))).toBe(false);
        detector.registerRelease(createPointer(80));

        expect(detector.registerPress(createPointer(200, {clientX: 110}))).toBe(true);
    });

    it.each([
        ['a tap the map has already acted on', createPointer(80), 80 + MAP_CLICK_DEBOUNCE_MS, {}],
        ['a quick pan', createPointer(80, {clientX: 160}), 200, {clientX: 160}],
        ['a hold', createPointer(HOLD_MS), HOLD_MS + 100, {}],
        ['a tap elsewhere', createPointer(80), 200, {clientX: 300}],
    ])('does not pair a press with %s', (_, release, nextPressAt, nextPress) => {
        const detector = new DoubleTapDetector();

        detector.registerPress(createPointer(0));
        detector.registerRelease(release);

        expect(detector.registerPress(createPointer(nextPressAt, nextPress))).toBe(false);
    });

    it('does not pair a press with a pan that came back to where it started', () => {
        const detector = new DoubleTapDetector();

        detector.registerPress(createPointer(0));
        detector.registerMove(createPointer(40, {clientX: 160}));
        detector.registerRelease(createPointer(80));

        expect(detector.registerPress(createPointer(200))).toBe(false);
    });

    it('does not pair a press with a finger lifted from a pinch', () => {
        const detector = new DoubleTapDetector();

        detector.registerPress(createPointer(0));
        detector.registerPress(createPointer(20, {pointerId: 2, isPrimary: false}));
        detector.registerRelease(createPointer(80));

        expect(detector.registerPress(createPointer(200))).toBe(false);
    });
});
