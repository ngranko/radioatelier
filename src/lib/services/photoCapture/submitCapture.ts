import type {ConvexClient} from 'convex/browser';
import posthog from 'posthog-js';
import {toast} from 'svelte-sonner';
import {photoCaptureState, storeUnsentCapture} from '#lib/state/photoCapture.svelte.ts';
import {resizeImage} from '#lib/utils/imageResizer.ts';
import {resolveCaptureLocation} from './captureLocation';
import {sendCapture} from './sendCapture';
import type {CaptureDraft} from './unsentCaptures';

export async function submitPhotoCapture(client: ConvexClient, file: File) {
    photoCaptureState.isSending = true;
    try {
        // Resizing first means a failed resize ends the capture before the map can ask for a pin.
        const image = await resizeImage(file);
        const location = await resolveCaptureLocation(file);
        if (!location) {
            return;
        }
        posthog.capture('photo_captured', {location_source: location.source});
        await deliverCapture(client, {
            image,
            latitude: location.latitude,
            longitude: location.longitude,
        });
    } catch (error) {
        console.error('Failed to prepare the photo capture:', error);
        toast.error('Не удалось обработать фото');
    } finally {
        photoCaptureState.isSending = false;
    }
}

async function deliverCapture(client: ConvexClient, draft: CaptureDraft) {
    try {
        await sendCapture(client, draft);
        toast.info('Фото отправлено на разбор');
    } catch (error) {
        console.error('Failed to send the photo capture:', error);
        await storeUnsentCapture(draft);
        toast.error('Не удалось отправить фото. Оно сохранено в «На проверке»');
    }
}
