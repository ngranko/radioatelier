import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {Marker} from './marker';
import {MarkerRepository} from './markerRepository';
import type {MarkerRenderer} from './renderer/markerRenderer';
import {VisibilityEngine} from './visibilityEngine';

let frames: FrameRequestCallback[] = [];

function flushFrame() {
    const callbacks = frames;
    frames = [];
    for (const callback of callbacks) {
        callback(0);
    }
}

function flushAllFrames() {
    while (frames.length > 0) {
        flushFrame();
    }
}

// Pins the clock so every batch fits its budget; tests that need the engine to yield
// install a clock that advances past the budget instead.
function stubClock(advanceMsPerCall = 0) {
    let now = 0;
    vi.stubGlobal('performance', {
        now: () => {
            now += advanceMsPerCall;
            return now;
        },
    });
}

function makeMarker(): Marker {
    return {getPosition: () => ({lat: 0, lng: 0})} as unknown as Marker;
}

function makeRepo(ids: string[], initiallyVisible: string[] = []) {
    const repo = new MarkerRepository();
    for (const id of ids) {
        repo.upsertWithPolicy(id, makeMarker, 'map');
    }
    for (const id of initiallyVisible) {
        repo.markVisible(id);
    }
    return repo;
}

function makeRenderer() {
    const shown: Marker[] = [];
    const hidden: Marker[] = [];
    const renderer: MarkerRenderer = {
        ensureCreated: () => {},
        syncAll: () => {},
        show: marker => void shown.push(marker),
        hide: marker => void hidden.push(marker),
        remove: () => {},
        applyState: () => {},
        destroy: () => {},
    };
    return {renderer, shown, hidden};
}

describe('VisibilityEngine', () => {
    beforeEach(() => {
        frames = [];
        vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
            frames.push(callback);
            return frames.length;
        });
        vi.stubGlobal('cancelAnimationFrame', () => {});
        stubClock();
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('shows and hides only markers whose visibility changed', () => {
        const repo = makeRepo(['a', 'b', 'c'], ['b', 'c']);
        const {renderer, shown, hidden} = makeRenderer();
        const onShown = vi.fn();
        const onComplete = vi.fn();
        const engine = new VisibilityEngine(repo, {frameBudgetMs: 8, onShown}, renderer);

        engine.updateVisibility(new Set(['a', 'b']), onComplete);

        expect(shown).toEqual([repo.get('a')]);
        expect(hidden).toEqual([repo.get('c')]);
        expect(repo.visibleIds()).toEqual(new Set(['a', 'b']));
        expect(onShown).toHaveBeenCalledExactlyOnceWith(repo.get('a'));
        expect(onComplete).toHaveBeenCalledOnce();
    });

    it('spreads work across frames once the time budget is spent', () => {
        stubClock(10);
        const repo = makeRepo(['a', 'b', 'c']);
        const {renderer, shown} = makeRenderer();
        const engine = new VisibilityEngine(repo, {frameBudgetMs: 5}, renderer);
        const onComplete = vi.fn();

        engine.updateVisibility(new Set(['a', 'b', 'c']), onComplete);
        expect(shown).toHaveLength(1);
        expect(onComplete).not.toHaveBeenCalled();

        flushFrame();
        expect(shown).toHaveLength(2);

        flushAllFrames();
        expect(shown).toHaveLength(3);
        expect(onComplete).toHaveBeenCalledTimes(1);
    });

    it('cancels a queued batch so it cannot resume', () => {
        stubClock(10);
        const repo = makeRepo(['a', 'b', 'c', 'd']);
        const {renderer, shown} = makeRenderer();
        const engine = new VisibilityEngine(repo, {frameBudgetMs: 5}, renderer);
        const onComplete = vi.fn();

        engine.updateVisibility(new Set(['a', 'b', 'c', 'd']), onComplete);
        expect(shown).toHaveLength(1);

        engine.cancelPending();
        expect(onComplete).toHaveBeenCalledTimes(1);

        flushAllFrames();

        expect(shown).toHaveLength(1);
        expect(onComplete).toHaveBeenCalledTimes(1);
    });
});
