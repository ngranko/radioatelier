import {describe, expect, it} from 'vitest';
import type {Id} from '#convex/_generated/dataModel.js';
import {collectFilteredOutIds, type MarkerFilterSelection} from './markerFilter';

const points = [
    {id: 'sign', categoryId: 'signs', tagIds: ['neon', 'ussr']},
    {id: 'plainSign', categoryId: 'signs', tagIds: []},
    {id: 'mosaic', categoryId: 'mosaics', tagIds: ['ussr']},
] as unknown as Parameters<typeof collectFilteredOutIds>[0];

const privateTags = new Map([['mosaic', ['favourite']]]) as unknown as Map<
    Id<'objects'>,
    Id<'privateTags'>[]
>;

function collect(selection: Partial<Record<keyof MarkerFilterSelection, string[]>>) {
    const selected = {
        categories: new Set(selection.categories),
        tags: new Set(selection.tags),
        privateTags: new Set(selection.privateTags),
    } as unknown as MarkerFilterSelection;
    return [...collectFilteredOutIds(points, selected, privateTags)];
}

describe('collectFilteredOutIds', () => {
    it('keeps everything while nothing is selected', () => {
        expect(collect({})).toEqual([]);
    });

    it('accepts any of the options selected within one kind', () => {
        expect(collect({categories: ['signs', 'mosaics']})).toEqual([]);
        expect(collect({tags: ['neon', 'ussr']})).toEqual(['plainSign']);
    });

    it('requires a match in every kind that has a selection', () => {
        expect(collect({categories: ['signs'], tags: ['ussr']})).toEqual(['plainSign', 'mosaic']);
    });

    it('matches private tags through the per-viewer map', () => {
        expect(collect({privateTags: ['favourite']})).toEqual(['sign', 'plainSign']);
    });

    it('ignores private tags until their assignments load', () => {
        const selected = {
            categories: new Set(['signs']),
            tags: new Set(),
            privateTags: new Set(['favourite']),
        } as unknown as MarkerFilterSelection;

        expect([...collectFilteredOutIds(points, selected, undefined)]).toEqual(['mosaic']);
    });
});
