import {requestCurrentPosition} from '#lib/services/map/geolocation.ts';
import {requestCapturePin} from '#lib/state/photoCapture.svelte.ts';
import {readExifCoordinates} from '#lib/utils/image/exifGps.ts';

export type CaptureLocationSource = 'exif' | 'device' | 'pin';

export interface CaptureLocation {
    latitude: number;
    longitude: number;
    source: CaptureLocationSource;
}

// The chip only opens the camera, so the photo was taken where the phone is now.
export async function resolveCaptureLocation(file: File): Promise<CaptureLocation | null> {
    const exif = await readExifCoordinates(file);
    if (exif) {
        return {...exif, source: 'exif'};
    }
    const device = await requestCurrentPosition();
    if (device) {
        return {latitude: device.lat, longitude: device.lng, source: 'device'};
    }
    const pin = await requestCapturePin();
    return pin && {latitude: pin.lat, longitude: pin.lng, source: 'pin'};
}
