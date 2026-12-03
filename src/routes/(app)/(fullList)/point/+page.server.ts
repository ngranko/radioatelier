import {api} from '$convex/_generated/api.js';
import type {Id} from '$convex/_generated/dataModel';
import type {LooseObject, ObjectImage, PointPreviewDetails} from '$lib/interfaces/object.ts';
import {schema, toFormDefaults} from '$lib/schema/objectSchema.ts';
import {getConvexClient} from '$lib/server/convexClient';
import {getPostHogClient} from '$lib/server/posthog';
import {normalizeLatitude, normalizeLongitude} from '$lib/utils/coordinates.ts';
import {type Actions, error, fail, redirect} from '@sveltejs/kit';
import type {ConvexHttpClient} from 'convex/browser';
import {superValidate} from 'sveltekit-superforms';
import {zod4} from 'sveltekit-superforms/adapters';

export const load = async ({url, locals, isDataRequest}) => {
    const {client} = await getConvexClient(locals);

    const latitude = normalizeLatitude(url.searchParams.get('lat'));
    const longitude = normalizeLongitude(url.searchParams.get('lng'));
    if (latitude === null || longitude === null) {
        redirect(307, '/');
    }

    const placeId = url.searchParams.get('placeId')?.trim() || null;
    const captureId = url.searchParams.get('capture') as Id<'photoCaptures'> | null;
    const capture = captureId
        ? await client.query(api.photoCaptures.getManualDraft, {id: captureId}).catch(() => null)
        : null;

    const addressResult =
        capture?.location ?? (await lookUpAddress(client, placeId, {latitude, longitude}));

    const placeResult = placeId
        ? await client.action(api.search.googlePlaceDetails, {placeId}).catch(() => null)
        : null;

    const preview = composePointPreview({
        latitude,
        longitude,
        placeId,
        addressResult,
        placeResult,
    });
    const draft = composePointDraft(preview, capture?.image ?? null);
    const form = await superValidate(toFormDefaults(draft), zod4(schema), {errors: false});

    return {
        form,
        isServerRequest: !isDataRequest,
        activePoint: {
            id: buildPointDetailsId(preview),
            draft,
            preview,
            opensForm: capture !== null,
        },
    };
};

export const actions: Actions = {
    save: async ({request, url, locals}) => {
        const {client, token} = await getConvexClient(locals);
        if (!token) {
            const ref = `${url.pathname}${url.search}`;
            redirect(307, `/login?ref=${encodeURIComponent(ref)}`);
        }

        const form = await superValidate(request, zod4(schema));
        if (!form.valid) {
            return fail(400, {form});
        }

        const d = form.data;
        try {
            const id = await client.mutation(api.objects.create, {
                data: {
                    latitude: d.latitude,
                    longitude: d.longitude,
                    address: d.address,
                    city: d.city,
                    country: d.country,
                    name: d.name,
                    description: d.description ?? null,
                    installedPeriod: d.installedPeriod ?? null,
                    removalPeriod: d.removalPeriod ?? null,
                    source: d.source ?? null,
                    imageIds: d.images,
                    categoryId: d.category,
                    tagIds: d.tags,
                    isPublic: d.isPublic,
                    isRemoved: d.isRemoved,
                    privateTags: d.privateTags,
                    isVisited: d.isVisited,
                },
            });

            const distinctId = locals.auth().userId ?? 'anonymous';
            const posthog = getPostHogClient();
            posthog.capture({
                distinctId,
                event: 'object_created',
                properties: {
                    object_id: id,
                    is_public: d.isPublic,
                    is_visited: d.isVisited,
                },
            });

            return {form, id};
        } catch (err) {
            console.error('Failed to create object:', err);
            throw error(500, 'Не удалось сохранить точку');
        }
    },
};

// A Google place brings its own address with the place details.
async function lookUpAddress(
    client: ConvexHttpClient,
    placeId: string | null,
    position: {latitude: number; longitude: number},
) {
    if (placeId) {
        return null;
    }
    return client.action(api.locations.getAddress, position).catch(() => null);
}

function composePointPreview({
    latitude,
    longitude,
    placeId,
    addressResult,
    placeResult,
}: {
    latitude: number;
    longitude: number;
    placeId: string | null;
    addressResult: {
        address?: string | null;
        city?: string | null;
        country?: string | null;
    } | null;
    placeResult: {
        name: string;
        categoryName: string;
        address: string | null;
        city: string | null;
        country: string | null;
    } | null;
}): PointPreviewDetails {
    return {
        latitude,
        longitude,
        name: placeResult?.name ?? '',
        categoryName: placeResult?.categoryName ?? '',
        address: placeResult?.address || addressResult?.address || null,
        city: placeResult?.city || addressResult?.city || null,
        country: placeResult?.country || addressResult?.country || null,
        type: placeId ? 'google' : 'map',
        googlePlaceId: placeId,
    };
}

function composePointDraft(
    preview: PointPreviewDetails,
    image: ObjectImage | null,
): Partial<LooseObject> {
    return {
        id: null,
        latitude: preview.latitude,
        longitude: preview.longitude,
        name: preview.name,
        address: preview.address,
        city: preview.city,
        country: preview.country,
        isVisited: false,
        isRemoved: false,
        isOwner: true,
        isPublic: false,
        // A photo taken on the spot means the owner was there.
        ...(image && {isVisited: true, images: [image], cover: image}),
    };
}

function buildPointDetailsId(preview: PointPreviewDetails): string {
    return preview.googlePlaceId ?? `${preview.latitude},${preview.longitude}`;
}
