import {redirect} from '@sveltejs/kit';
import {api} from '#convex/_generated/api.js';
import {getConvexClient} from '#lib/server/convexClient.ts';
import {allowsAnonymousViewer, buildLoginUrl} from '#lib/utils/loginRoute.ts';

export const load = async ({locals, url}) => {
    const {client, token} = await getConvexClient(locals);
    if (!token && allowsAnonymousViewer(url.pathname)) {
        return {categories: [], tags: [], privateTags: []};
    }
    if (!token) {
        redirect(307, buildLoginUrl(url));
    }

    const [categories, tags, privateTags] = await Promise.all([
        client.query(api.categories.list, {}),
        client.query(api.tags.list, {}),
        client.query(api.privateTags.list, {}),
    ]);
    return {categories, tags, privateTags};
};
