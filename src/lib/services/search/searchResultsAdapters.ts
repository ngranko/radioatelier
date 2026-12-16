import type {ConvexClient} from 'convex/browser';
import {api} from '#convex/_generated/api.js';
import {fitMarkerList} from '#lib/services/map/map.svelte.ts';
import {objectDetailsOverlay} from '#lib/state/objectDetailsOverlay.svelte.ts';
import {forgetSearchedArea, rememberSearchedArea} from '#lib/state/searchArea.svelte.ts';
import {clearSearchPointList, replaceSearchPointList} from '#lib/state/searchPointList.svelte.ts';
import type {SearchRequest, SearchResultsMap, SearchSources} from './searchResults.svelte';

export function createSearchSources(
    client: Pick<ConvexClient, 'action'>,
    request: SearchRequest,
): SearchSources {
    return {
        local: async cursor => {
            const page = await client.action(api.search.local, {
                ...request,
                offset: cursor ? Number(cursor) : 0,
            });
            return {items: page.items, hasMore: page.hasMore, nextCursor: String(page.offset)};
        },
        google: async cursor => {
            const page = await client.action(api.search.google, {...request, pageToken: cursor});
            return {items: page.items, hasMore: page.hasMore, nextCursor: page.nextPageToken};
        },
    };
}

export const searchResultsMap: SearchResultsMap = {
    clear() {
        clearSearchPointList();
        forgetSearchedArea();
    },
    publishPins(items) {
        replaceSearchPointList(items.map(object => ({object})));
    },
    fit(items, center) {
        if (!objectDetailsOverlay.isOpen) {
            fitMarkerList(items, center);
        }
    },
    rememberArea() {
        if (!objectDetailsOverlay.isOpen) {
            rememberSearchedArea();
        }
    },
};
