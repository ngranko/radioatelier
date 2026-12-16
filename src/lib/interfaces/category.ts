import type {Id} from '#convex/_generated/dataModel.js';
import type {MarkerColor, MarkerIconKey} from '#lib/services/map/markerStyling.data.ts';

export interface Category {
    id: Id<'categories'>;
    name: string;
    markerColor: MarkerColor;
    markerIcon: MarkerIconKey;
    isHidden: boolean;
    isDeleting?: boolean;
}
