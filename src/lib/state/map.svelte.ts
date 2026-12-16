import type {MapProvider} from '#lib/interfaces/map.ts';
import type {MarkerManager} from '#lib/services/map/markerManager.ts';

interface MapState {
    provider: MapProvider | null;
    isReady: boolean;
    markerManager?: MarkerManager;
    streetViewVisible: boolean;
}

export const mapState = $state<MapState>({
    provider: null,
    isReady: false,
    markerManager: undefined,
    streetViewVisible: false,
});
