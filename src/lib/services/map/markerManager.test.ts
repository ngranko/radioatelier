import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import type {MapProvider} from '#lib/interfaces/map.ts';
import type {MarkerIcon, MarkerOptions} from '#lib/interfaces/marker.ts';
import type {Marker} from '#lib/services/map/marker.ts';
import type {MarkerRenderer} from '#lib/services/map/renderer/markerRenderer.ts';
import {MarkerManager} from './markerManager';

const markerOptions: MarkerOptions = {
    icon: (() => {}) as unknown as MarkerIcon,
    color: '#000000',
    source: 'list',
};

function makeProvider() {
    return {
        preloadMarkerLibrary: async () => {},
        getBounds: () => undefined,
    } as unknown as MapProvider;
}

function makeRenderer() {
    const removed: Marker[] = [];
    const applyState = vi.fn();
    const syncAll = vi.fn();
    const renderer: MarkerRenderer = {
        ensureCreated: () => {},
        syncAll,
        show: () => {},
        hide: () => {},
        remove: marker => void removed.push(marker),
        applyState,
        destroy: vi.fn(),
    };
    return {renderer, removed, applyState, syncAll};
}

describe('MarkerManager', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('removes the marker instance before allowing the id to be re-added', () => {
        const {renderer, removed} = makeRenderer();
        const manager = new MarkerManager(makeProvider(), renderer);
        const first = manager.addMarker('marker', {lat: 1, lng: 2}, markerOptions);

        manager.removeMarker('marker', first as Marker);
        expect(manager.getMarker('marker')).toBeUndefined();
        expect(removed).toEqual([first]);

        const replacement = manager.addMarker('marker', {lat: 1, lng: 2}, markerOptions);

        expect(replacement).not.toBe(first);
        expect(manager.getMarker('marker')).toBe(replacement);
    });

    it('syncs every marker into the renderer when the viewport settles', () => {
        const {renderer, syncAll} = makeRenderer();
        const manager = new MarkerManager(makeProvider(), renderer);
        const marker = manager.addMarker('marker', {lat: 1, lng: 2}, markerOptions);

        manager.syncRendererWithViewport();

        expect([...syncAll.mock.calls[0][0]]).toEqual([marker]);
    });

    it('filters the archive marker rather than the search pin that borrowed its id', () => {
        const {renderer, syncAll} = makeRenderer();
        const manager = new MarkerManager(makeProvider(), renderer);
        const position = {lat: 1, lng: 2};
        const archived = manager.addMarker('marker', position, markerOptions) as Marker;
        const pin = manager.addMarker('marker', position, {...markerOptions, source: 'search'});

        manager.setFilteredOut(archived, true);
        expect(pin?.isFilteredOut).toBe(false);

        manager.removeMarker('marker', pin as Marker);
        manager.syncRendererWithViewport();

        expect([...syncAll.mock.calls[0][0]]).toEqual([archived]);
        expect(archived.isFilteredOut).toBe(true);
    });

    it('repaints a marker whose category style changed and skips an unchanged one', () => {
        const {renderer, applyState} = makeRenderer();
        const manager = new MarkerManager(makeProvider(), renderer);
        const marker = manager.addMarker('marker', {lat: 1, lng: 2}, markerOptions) as Marker;
        applyState.mockClear();

        manager.updateMarkerStyle('marker', {icon: markerOptions.icon, color: '#ff0000'});

        expect(marker.options.color).toBe('#ff0000');
        expect(applyState).toHaveBeenCalledWith(marker);

        applyState.mockClear();
        manager.updateMarkerStyle('marker', {icon: markerOptions.icon, color: '#ff0000'});

        expect(applyState).not.toHaveBeenCalled();
    });
});
