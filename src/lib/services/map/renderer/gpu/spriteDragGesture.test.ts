import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {Marker} from '#lib/services/map/marker.ts';
import type {DeckOverlayHost} from '#lib/services/map/providers/google/deckOverlayHost.ts';
import {cancelActiveMarkerHold, HOLD_MS} from '../markerHold';
import {SpriteDragGesture} from './spriteDragGesture';

function attachGesture(isDraggable = true) {
    const marker = {options: {isDraggable}} as Marker;
    const overlay = {pickAt: () => ({marker})} as unknown as DeckOverlayHost;
    const container = Object.assign(new EventTarget(), {
        getBoundingClientRect: () => ({left: 0, top: 0}),
    }) as HTMLElement;
    vi.stubGlobal('window', Object.assign(new EventTarget(), {setTimeout}));
    const onHold = vi.fn();
    const onRelease = vi.fn();
    new SpriteDragGesture(container, overlay, {onHold, onRelease}).attach();

    function press(pointerId = 1) {
        const event = Object.assign(new Event('pointerdown'), {
            pointerId,
            clientX: 5,
            clientY: 7,
            isPrimary: true,
            button: 0,
        });
        container.dispatchEvent(event);
    }
    const release = (pointerId = 1) =>
        window.dispatchEvent(Object.assign(new Event('pointerup'), {pointerId}));
    return {marker, press, release, onHold, onRelease};
}

describe('SpriteDragGesture', () => {
    beforeEach(() => vi.useFakeTimers());

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    it('hands off the next marker drag after the map cancels a hold', () => {
        const {marker, press, release, onHold, onRelease} = attachGesture();

        press();
        cancelActiveMarkerHold();
        press(2);
        vi.advanceTimersByTime(HOLD_MS);
        expect(onHold).toHaveBeenCalledExactlyOnceWith(marker);

        release(1);
        expect(onRelease).not.toHaveBeenCalled();
        release(2);
        expect(onRelease).toHaveBeenCalledOnce();
    });

    it('leaves a short press to the click handler', () => {
        const {press, release, onHold} = attachGesture();

        press();
        release();
        vi.advanceTimersByTime(HOLD_MS);

        expect(onHold).not.toHaveBeenCalled();
    });

    it('ignores markers that cannot be moved', () => {
        const notOwned = attachGesture(false);
        notOwned.press();

        vi.advanceTimersByTime(HOLD_MS);

        expect(notOwned.onHold).not.toHaveBeenCalled();
    });
});
