import type {ConvexClient} from 'convex/browser';
import {api} from '#convex/_generated/api.js';
import {uploadImage} from '#lib/services/imageUpload.ts';
import type {CaptureDraft} from './unsentCaptures';

type CaptureClient = Pick<ConvexClient, 'mutation' | 'action'>;

export async function sendCapture(
    client: CaptureClient,
    {image, latitude, longitude}: CaptureDraft,
) {
    const [uploaded, place] = await Promise.all([
        uploadImage(client, image),
        describeCapturePlace(client, {latitude, longitude}),
    ]);
    await client.mutation(api.photoCaptures.create, {
        imageId: uploaded.id,
        latitude,
        longitude,
        ...place,
    });
}

// The address only helps the analysis and the review, so a failed lookup costs
// the capture nothing.
async function describeCapturePlace(
    client: CaptureClient,
    coordinates: {latitude: number; longitude: number},
) {
    try {
        return await client.action(api.locations.getAddress, coordinates);
    } catch (error) {
        console.error('Failed to look up the capture address:', error);
        return {address: null, city: null, country: null};
    }
}
