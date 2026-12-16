import type {Layer} from '@deck.gl/core';
import {IconLayer} from '@deck.gl/layers';
import type {Marker} from '#lib/services/map/marker.ts';
import type {MarkerPoint} from '#lib/services/map/renderer/gpu/markerPoints.ts';
import {MARKER_SPRITE_SIZE, markerSpriteFor} from '#lib/services/map/renderer/gpu/markerSprites.ts';
import {handleSpritePickingClick} from '#lib/services/map/renderer/gpu/pickingClick.ts';
import {findLatestExitTime, type SpriteExit} from '#lib/services/map/renderer/gpu/spriteExits.ts';
import {SPRITE_FADE_MS, type SpriteFade} from '#lib/services/map/renderer/gpu/spriteFades.ts';
import {
    SPRITE_POP_OUT_MS,
    SpritePopExtension,
    type SpritePopProps,
} from '#lib/services/map/renderer/gpu/spritePopExtension.ts';
import {findLatestPop, readPopTime} from '#lib/services/map/renderer/gpu/spritePopTimes.ts';

// Browsers disagree on whether an SVG ImageBitmap or <img> reaches WebGL premultiplied, and when it
// does the icon shader reads it as straight alpha, darkening every translucent part of a sprite
// twice: a removed marker's disk and every halo. ImageData is straight alpha by spec and uploads
// verbatim everywhere. loaders.gl builds it from an ImageBitmap, and deck's default
// `premultiplyAlpha: 'none'` for that bitmap is what Firefox mangles, so it is reset here.
const SPRITE_LOAD_OPTIONS = {
    image: {type: 'data'},
    imagebitmap: {premultiplyAlpha: 'default'},
} as const;

const WHITE: [number, number, number] = [255, 255, 255];
const OPAQUE = 255;
const SPRITE_POP_IN = new SpritePopExtension();
const SPRITE_POP_OUT = new SpritePopExtension({reverse: true, durationMs: SPRITE_POP_OUT_MS});

interface LayerHandlers {
    onMarkerClick(marker: Marker): void;
}

export interface SpriteAnimations {
    fades: SpriteFade[];
    exits: SpriteExit[];
}

export function buildMarkerLayers(
    points: MarkerPoint[],
    animations: SpriteAnimations,
    handlers: LayerHandlers,
): Layer[] {
    const markers = [...points].sort(compareNorthToSouth);
    const latestPop = findLatestPop(markers);

    return [
        buildMarkerLayer(markers, latestPop, handlers),
        buildExitingMarkerLayer(animations.exits),
        buildFadingMarkerLayer(animations.fades),
    ];
}

/** Sprites occlude by draw order, so a stable geographic order beats the incoming index order. */
function compareNorthToSouth(a: MarkerPoint, b: MarkerPoint): number {
    return b.position[1] - a.position[1];
}

function buildMarkerLayer(data: MarkerPoint[], latestPop: number, handlers: LayerHandlers) {
    return new IconLayer<MarkerPoint, SpritePopProps<MarkerPoint>>({
        id: 'gpu-marker',
        data,
        loadOptions: SPRITE_LOAD_OPTIONS,
        getPosition: point => point.position,
        getIcon: point => markerSpriteFor(point.marker),
        getSize: MARKER_SPRITE_SIZE,
        getPopTime: point => readPopTime(point.marker),
        latestPop,
        extensions: [SPRITE_POP_IN],
        sizeUnits: 'pixels',
        billboard: true,
        pickable: true,
        onClick: (info, event) =>
            handleSpritePickingClick(info, event, point => handlers.onMarkerClick(point.marker)),
    });
}

/** A removed marker shrinks away here, drawn from the copy its tracker kept. */
function buildExitingMarkerLayer(data: SpriteExit[]) {
    return new IconLayer<SpriteExit, SpritePopProps<SpriteExit>>({
        id: 'gpu-marker-exit',
        data,
        loadOptions: SPRITE_LOAD_OPTIONS,
        getPosition: exit => exit.position,
        getIcon: exit => exit.sprite,
        getSize: MARKER_SPRITE_SIZE,
        sizeUnits: 'pixels',
        billboard: true,
        pickable: false,
        getPopTime: exit => exit.leftAt,
        latestPop: findLatestExitTime(data),
        extensions: [SPRITE_POP_OUT],
    });
}

/** Drawn above the live sprites: the outgoing sprite eases to nothing, revealing the new one under it. */
function buildFadingMarkerLayer(data: SpriteFade[]) {
    return new IconLayer<SpriteFade>({
        id: 'gpu-marker-fade',
        data,
        loadOptions: SPRITE_LOAD_OPTIONS,
        getPosition: fade => fade.point.position,
        getIcon: fade => fade.sprite,
        getColor: fade => [...WHITE, fade.fresh ? OPAQUE : 0],
        getSize: MARKER_SPRITE_SIZE,
        sizeUnits: 'pixels',
        billboard: true,
        pickable: false,
        transitions: {getColor: SPRITE_FADE_MS},
    });
}
