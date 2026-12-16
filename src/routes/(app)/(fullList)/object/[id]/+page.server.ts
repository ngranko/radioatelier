import {type Actions, error, fail, redirect} from '@sveltejs/kit';
import {superValidate} from 'sveltekit-superforms';
import {zod4} from 'sveltekit-superforms/adapters';
import {api} from '#convex/_generated/api.js';
import type {Id} from '#convex/_generated/dataModel.js';
import {objectPersonalSchema} from '#lib/schema/objectPersonalSchema.ts';
import {schema} from '#lib/schema/objectSchema.ts';
import {getConvexClient} from '#lib/server/convexClient.ts';
import {getPostHogClient} from '#lib/server/posthog.ts';

export const load = async ({params, locals, isDataRequest, url}) => {
    const {client} = await getConvexClient(locals);
    const resolvedShareId = await client.query(api.objects.resolveShareId, {id: params.id});

    if (!resolvedShareId) {
        error(404, 'Object not found');
    }

    if (resolvedShareId.shouldRedirect) {
        redirect(307, `/object/${resolvedShareId.canonicalId}${url.search}`);
    }

    return {
        isServerRequest: !isDataRequest,
        activeObject: isDataRequest
            ? undefined
            : await client.query(api.objects.getDetails, {
                  id: resolvedShareId.canonicalId as Id<'objects'>,
              }),
    };
};

export const actions: Actions = {
    savePersonal: async ({request, params, url, locals}) => {
        const {client, token} = await getConvexClient(locals);
        if (!token) {
            redirect(307, `/login?ref=${encodeURIComponent(url.pathname)}`);
        }
        const form = await superValidate(request, zod4(objectPersonalSchema));
        if (!form.valid) {
            return fail(400, {form});
        }
        const id = params.id as Id<'objects'>;
        try {
            await client.mutation(api.objectPersonal.update, {id, data: form.data});
            getPostHogClient().capture({
                distinctId: locals.auth().userId ?? 'anonymous',
                event: 'object_updated',
                properties: {object_id: id, is_visited: form.data.isVisited},
            });
            return {form, id};
        } catch (err) {
            console.error('Failed to update personal object state:', err);
            throw error(500, 'Не удалось сохранить точку');
        }
    },
    save: async ({request, params, url, locals}) => {
        const {client, token} = await getConvexClient(locals);
        if (!token) {
            redirect(307, `/login?ref=${encodeURIComponent(url.pathname)}`);
        }

        const form = await superValidate(request, zod4(schema));
        if (!form.valid) {
            return fail(400, {form});
        }

        const id = params.id as Id<'objects'>;
        const d = form.data;

        try {
            const {wasApproved} = await client.mutation(api.objects.update, {
                id,
                data: {
                    name: d.name,
                    description: d.description,
                    imageIds: d.images,
                    categoryId: d.category,
                    tagIds: d.tags,
                    privateTags: d.privateTags,
                    isPublic: d.isPublic,
                    isVisited: d.isVisited,
                    isRemoved: d.isRemoved,
                    address: d.address,
                    city: d.city,
                    country: d.country,
                    installedPeriod: d.installedPeriod,
                    removalPeriod: d.removalPeriod,
                    source: d.source,
                },
            });

            const distinctId = locals.auth().userId ?? 'anonymous';
            const posthog = getPostHogClient();
            posthog.capture({
                distinctId,
                event: 'object_updated',
                properties: {
                    object_id: id,
                    is_public: d.isPublic,
                    is_visited: d.isVisited,
                    is_removed: d.isRemoved,
                },
            });
            if (wasApproved) {
                posthog.capture({
                    distinctId,
                    event: 'object_approved',
                    properties: {object_id: id, source: 'edit'},
                });
            }

            return {form, id};
        } catch (err) {
            console.error('Failed to update object:', err);
            throw error(500, 'Не удалось сохранить точку');
        }
    },
    delete: async ({request, params, url, locals}) => {
        const {client, token} = await getConvexClient(locals);
        if (!token) {
            redirect(307, `/login?ref=${encodeURIComponent(url.pathname)}`);
        }

        const form = await superValidate(request, zod4(schema));

        const id = params.id as Id<'objects'>;
        try {
            await client.mutation(api.objects.remove, {id});

            const distinctId = locals.auth().userId ?? 'anonymous';
            const posthog = getPostHogClient();
            posthog.capture({
                distinctId,
                event: 'object_deleted',
                properties: {object_id: id},
            });

            return {form, id};
        } catch (err) {
            console.error('Failed to delete object:', err);
            throw error(500, 'Не удалось удалить точку');
        }
    },
};
