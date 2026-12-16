import {cssColorToRgb} from '#lib/services/colorConverter.ts';
import type {Marker} from '#lib/services/map/marker.ts';
import type {MarkerIconKey} from '#lib/services/map/markerStyling.data.ts';
import {PENDING_REVIEW_COLOR} from '#lib/services/map/pendingReviewMark.ts';
import {GLYPH_VIEWBOX_SIZE, MARKER_GLYPHS} from '#lib/services/map/renderer/gpu/markerIcons.ts';

// Every measure below mirrors the DOM marker in renderer/dom/markerAppearance: a 24px disk (w-6 h-6)
// wearing box-shadow rings, so a promoted DOM marker is indistinguishable from its sprite.
export const MARKER_SPRITE_SIZE = 40;

const DISK_RADIUS = 12;
const RING_RADIUS = 15;
const HALO_RADIUS = 17;
const VISITED_EDGE_RADIUS = 13;
const VISITED_EDGE_OPACITY = 0.3;
const GLYPH_SIZE = 14;
const HALO_OPACITY = 0.4;
const REMOVED_OPACITY = 0.5;
const VISITED_RING = '#39ff14';
const PLAIN_RING = '#ffffff';
const SHADOW_OFFSET = 2;
const SHADOW_DEVIATION = 2;
const SHADOW_OPACITY = 0.2;
// The DOM dot is a size-2 span with a ring-2 white edge, sitting on the ring at 45°.
const PENDING_DOT_OFFSET = 9;
const PENDING_DOT_RADIUS = 4;
const PENDING_DOT_EDGE_RADIUS = 6;
// Sprites are rasterised at twice their on-screen size so the atlas stays sharp on retina displays.
const RASTER_SCALE = 2;

export interface SpriteStyle {
    color: string;
    iconKey: MarkerIconKey;
    isVisited: boolean;
    isRemoved: boolean;
    isPendingReview: boolean;
    withHalo: boolean;
}

export interface MarkerSprite {
    id: string;
    url: string;
    width: number;
    height: number;
    mask: false;
}

const sprites = new Map<string, MarkerSprite>();

export function markerSpriteFor(marker: Marker, withHalo = true): MarkerSprite {
    const {isVisited, isRemoved, isPendingReview} = marker.getState();
    return markerSprite({
        color: marker.options.color,
        iconKey: marker.options.iconKey ?? 'landmark',
        isVisited,
        isRemoved,
        isPendingReview,
        withHalo,
    });
}

/**
 * Halo, disk, ring and glyph baked into one image. Drawing a marker as a single sprite is what
 * keeps overlapping markers from bleeding: separate layers stack per layer, so every glyph ended
 * up painted over every disk, while one sprite occludes its neighbours whole.
 *
 * The halo-less variant exists for crossfades: stacking it over a full sprite swaps the disk
 * without compositing two translucent halos into a darker ring. Every state lives in the sprite,
 * including removal, so the layer needs no per-instance colour and cannot mis-tween on reorder.
 */
export function markerSprite(style: SpriteStyle): MarkerSprite {
    const id = spriteId(style);
    const cached = sprites.get(id);
    if (cached) {
        return cached;
    }

    const size = MARKER_SPRITE_SIZE * RASTER_SCALE;
    const sprite: MarkerSprite = {
        id,
        url: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(spriteSvg(style))}`,
        width: size,
        height: size,
        mask: false,
    };
    sprites.set(id, sprite);
    return sprite;
}

function spriteId(style: SpriteStyle): string {
    const {color, iconKey, isVisited, isRemoved, isPendingReview, withHalo} = style;
    const state = [
        isVisited ? 'visited' : 'plain',
        isRemoved ? 'removed' : 'present',
        isPendingReview ? 'pending' : 'reviewed',
    ];
    return [iconKey, color, ...state, withHalo ? 'halo' : 'core'].join(':');
}

function spriteSvg(style: SpriteStyle): string {
    const {color, iconKey, isVisited, isRemoved, isPendingReview, withHalo} = style;
    const center = MARKER_SPRITE_SIZE / 2;
    const fill = sRgbCss(color);
    const glyphOffset = center - GLYPH_SIZE / 2;
    const glyphScale = GLYPH_SIZE / GLYPH_VIEWBOX_SIZE;

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${MARKER_SPRITE_SIZE * RASTER_SCALE}" height="${MARKER_SPRITE_SIZE * RASTER_SCALE}" viewBox="0 0 ${MARKER_SPRITE_SIZE} ${MARKER_SPRITE_SIZE}">`,
        `<g opacity="${isRemoved ? REMOVED_OPACITY : 1}">`,
        withHalo ? shadowSvg(center) : '',
        withHalo ? circle(center, HALO_RADIUS, fill, HALO_OPACITY) : '',
        circle(center, RING_RADIUS, isVisited ? VISITED_RING : PLAIN_RING),
        isVisited ? circle(center, VISITED_EDGE_RADIUS, '#000000', VISITED_EDGE_OPACITY) : '',
        circle(center, DISK_RADIUS, fill),
        `<g transform="translate(${glyphOffset} ${glyphOffset}) scale(${glyphScale})">${MARKER_GLYPHS[iconKey]}</g>`,
        isPendingReview ? pendingDotSvg(center) : '',
        '</g></svg>',
    ].join('');
}

// SVG's y axis points down, so the DOM dot's top-right corner is +x, −y from the centre.
function pendingDotSvg(center: number): string {
    const x = center + PENDING_DOT_OFFSET;
    const y = center - PENDING_DOT_OFFSET;
    return [
        `<circle cx="${x}" cy="${y}" r="${PENDING_DOT_EDGE_RADIUS}" fill="${PLAIN_RING}"/>`,
        `<circle cx="${x}" cy="${y}" r="${PENDING_DOT_RADIUS}" fill="${sRgbCss(PENDING_REVIEW_COLOR)}"/>`,
    ].join('');
}

function circle(center: number, radius: number, fill: string, opacity = 1): string {
    return `<circle cx="${center}" cy="${center}" r="${radius}" fill="${fill}" fill-opacity="${opacity}"/>`;
}

// The DOM marker's `0 2px 4px rgba(0,0,0,0.2)` shadow: a CSS blur radius is twice the deviation.
function shadowSvg(center: number): string {
    return [
        `<filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">`,
        `<feGaussianBlur stdDeviation="${SHADOW_DEVIATION}"/></filter>`,
        `<circle cx="${center}" cy="${center + SHADOW_OFFSET}" r="${DISK_RADIUS}" fill="#000000"`,
        ` fill-opacity="${SHADOW_OPACITY}" filter="url(#shadow)"/>`,
    ].join('');
}

// Marker colours are authored in oklch, which not every SVG rasteriser accepts; resolve to sRGB first.
function sRgbCss(color: string): string {
    const {r, g, b} = cssColorToRgb(color);
    return `rgb(${r},${g},${b})`;
}
