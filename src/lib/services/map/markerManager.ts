import type {LatLngLiteral, MapProvider} from '#lib/interfaces/map.ts';
import type {
    MarkerId,
    MarkerOptions,
    MarkerStateUpdate,
    MarkerStyleUpdate,
} from '#lib/interfaces/marker.ts';
import {Marker} from '#lib/services/map/marker.ts';
import {MarkerRepository} from '#lib/services/map/markerRepository.ts';
import type {MarkerRenderer} from '#lib/services/map/renderer/markerRenderer.ts';
import {UpdateScheduler} from '#lib/services/map/updateScheduler.ts';
import {selectVisibleMarkerIds} from '#lib/services/map/viewportSelection.ts';
import {VisibilityEngine} from '#lib/services/map/visibilityEngine.ts';

export interface MarkerManagerOptions {
    frameBudgetMs: number;
    maxVisibleMarkers: number;
    onMarkerShown?: (marker: Marker) => void;
}

export class MarkerManager {
    private options: MarkerManagerOptions;
    private repo = new MarkerRepository();

    private scheduler = new UpdateScheduler(() => this.updateMarkersInViewport());
    private visibilityEngine: VisibilityEngine;

    public constructor(
        private provider: MapProvider,
        private renderer: MarkerRenderer,
        options: Partial<MarkerManagerOptions> = {},
    ) {
        this.options = {
            frameBudgetMs: 8,
            maxVisibleMarkers: 1000,
            ...options,
        };

        this.visibilityEngine = new VisibilityEngine(
            this.repo,
            {frameBudgetMs: this.options.frameBudgetMs, onShown: this.options.onMarkerShown},
            this.renderer,
        );
    }

    public async initialize() {
        try {
            await this.provider.preloadMarkerLibrary();
        } catch (error: unknown) {
            console.error('Failed to pre-load marker library:', error);
            throw error;
        }
    }

    public addMarker(id: MarkerId, position: LatLngLiteral, options: MarkerOptions): Marker | null {
        const upsert = this.repo.upsertWithPolicy(
            id,
            () => new Marker(position, options),
            options.source,
        );

        if (upsert.action === 'ignored') {
            return upsert.marker;
        }

        this.renderer.ensureCreated(upsert.marker);
        this.scheduleViewportUpdateFor(upsert.marker);

        return upsert.marker;
    }

    private scheduleViewportUpdateFor(marker: Marker) {
        if (!marker.isViewportManaged()) {
            return;
        }

        this.scheduleViewportUpdate();
    }

    public getMarker(id: MarkerId): Marker | undefined {
        return this.repo.get(id);
    }

    public scheduleViewportUpdate() {
        this.scheduler.schedule();
    }

    public syncRendererWithViewport(): void {
        this.renderer.syncAll(this.repo.values());
        this.scheduleViewportUpdate();
    }

    public removeMarker(id: MarkerId, marker: Marker) {
        if (this.repo.get(id) === marker) {
            this.repo.remove(id);
            const restored = this.repo.maybeRestoreReplaced(id);
            if (restored) {
                this.scheduleViewportUpdate();
            }
        }

        this.renderer.remove(marker);
    }

    public updateMarkerState(id: MarkerId, update: MarkerStateUpdate) {
        const marker = this.repo.get(id);
        if (!marker) {
            return;
        }

        marker.setState(update);
        this.renderer.applyState(marker);
    }

    /** Takes the marker itself: while a search pin borrows the id, an id lookup would find the pin. */
    public setFilteredOut(marker: Marker, isFilteredOut: boolean) {
        if (marker.isFilteredOut === isFilteredOut) {
            return;
        }

        marker.isFilteredOut = isFilteredOut;
        this.renderer.applyState(marker);
    }

    /** Sprites read their coordinates at render time, so a moved marker needs a re-render too. */
    public moveMarker(id: MarkerId, position: LatLngLiteral) {
        const marker = this.repo.get(id);
        if (!marker) {
            return;
        }

        marker.setPosition(position);
        this.renderer.applyState(marker);
    }

    public updateMarkerStyle(id: MarkerId, style: MarkerStyleUpdate) {
        const marker = this.repo.get(id);
        if (!marker?.setStyle(style)) {
            return;
        }

        this.renderer.applyState(marker);
    }

    private updateMarkersInViewport() {
        const bounds = this.provider.getBounds();
        if (!bounds) {
            this.scheduler.complete();
            return;
        }

        const visibleIds = selectVisibleMarkerIds(
            bounds,
            this.repo,
            this.options.maxVisibleMarkers,
        );

        this.visibilityEngine.updateVisibility(visibleIds, () => this.scheduler.complete());
    }

    public destroy() {
        this.renderer.destroy();
        this.repo.clear();
    }
}
