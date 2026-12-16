import {sequence, type CaughtError, type Handle, type HandleServerError} from '@sveltejs/kit/hooks';
import {withClerkHandler} from 'svelte-clerk/server';
import {getPostHogClient} from '#lib/server/posthog.ts';

const posthogProxy: Handle = async ({event, resolve}) => {
    const {pathname} = event.url;

    if (pathname.startsWith('/ingest')) {
        const useAssetHost =
            pathname.startsWith('/ingest/static/') || pathname.startsWith('/ingest/array/');
        const hostname = useAssetHost ? 'eu-assets.i.posthog.com' : 'eu.i.posthog.com';

        const url = new URL(event.request.url);
        url.protocol = 'https:';
        url.hostname = hostname;
        url.port = '443';
        url.pathname = pathname.replace(/^\/ingest/, '');

        const headers = new Headers(event.request.headers);
        // `/ingest` is same-origin, so the browser attaches the Clerk session
        // cookie to every analytics request. PostHog has no use for it and it
        // must not cross into a third party.
        headers.delete('cookie');
        headers.delete('authorization');
        headers.set('host', hostname);
        headers.set('accept-encoding', '');

        const clientIp = event.request.headers.get('x-forwarded-for') || event.getClientAddress();
        if (clientIp) {
            headers.set('x-forwarded-for', clientIp);
        }

        return fetch(url.toString(), {
            method: event.request.method,
            headers,
            body: event.request.body,
            // @ts-expect-error - duplex required for streaming request bodies
            duplex: 'half',
        });
    }

    return resolve(event);
};

export const handle = sequence(posthogProxy, withClerkHandler());

export const handleError: HandleServerError = caught => {
    // SvelteKit 3 also routes expected errors like a missing object here; those aren't failures.
    if (caught.kind === 'app' && caught.error.status < 500) {
        return;
    }

    getPostHogClient().capture({
        distinctId: 'server',
        event: 'server_error',
        properties: describeCaughtError(caught),
    });
};

function describeCaughtError(caught: CaughtError) {
    if (caught.kind === 'unknown') {
        const {error} = caught;
        const description = error instanceof Error ? error.message : String(error);
        return {error: description, status: 500, message: 'Internal Error'};
    }

    const {message, status} = caught.error;
    return {error: message, status, message};
}
