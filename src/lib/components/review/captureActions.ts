import {goto} from '$app/navigation';
import type {ConvexClient} from 'convex/browser';
import {toast} from 'svelte-sonner';
import {api} from '#convex/_generated/api.js';
import type {Id} from '#convex/_generated/dataModel.js';
import {buildPointUrl} from '#lib/utils/pointRoute.ts';

interface CaptureRef {
    id: Id<'photoCaptures'>;
    latitude: number;
    longitude: number;
}

export function fillCaptureByHand({id, latitude, longitude}: CaptureRef) {
    void goto(buildPointUrl({latitude, longitude, captureId: id}));
}

export async function dismissCapture(client: ConvexClient, id: Id<'photoCaptures'>) {
    try {
        await client.mutation(api.photoCaptures.dismiss, {id});
    } catch (error) {
        console.error('Failed to dismiss the photo capture:', error);
        toast.error('Не удалось удалить фото');
    }
}
