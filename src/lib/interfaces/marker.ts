import type {Component} from 'svelte';
import type {Id} from '#convex/_generated/dataModel.js';
import type {MarkerIconKey} from '#lib/services/map/markerStyling.data.ts';

export type MarkerIcon = Component<{class?: string; width?: number; height?: number}>;

export interface MarkerOptions {
    icon: MarkerIcon;
    iconKey?: MarkerIconKey;
    iconClassName?: string;
    color: string;
    isDraggable?: boolean;
    source: MarkerSource;
    isVisited?: boolean;
    isRemoved?: boolean;
    isPendingReview?: boolean;
    onClick?: () => void;
    onDragStart?: () => void;
    onDragEnd?: () => void;
}

export type MarkerSource = 'map' | 'list' | 'search' | 'share' | 'draft';

export type MarkerId = string;

export type MarkerStyleUpdate = Pick<MarkerOptions, 'icon' | 'iconKey' | 'iconClassName' | 'color'>;

export interface MarkerStateUpdate {
    isVisited?: boolean;
    isRemoved?: boolean;
    isPendingReview?: boolean;
}

export interface MarkerListItem {
    id: Id<'objects'>;
    latitude: number;
    longitude: number;
    categoryId: Id<'categories'>;
    tagIds: Id<'tags'>[];
    isRemoved: boolean;
    isPublic: boolean;
    isOwner: boolean;
    isPendingReview: boolean;
}
