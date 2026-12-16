import {
    type ExifBlock,
    findTagValueOffset,
    hasBytes,
    locateExifBlock,
    readFirstIfdOffset,
} from '#lib/utils/image/exif.ts';

const GPS_IFD_POINTER_TAG = 0x8825;
const GPS_LATITUDE_REF_TAG = 0x0001;
const GPS_LATITUDE_TAG = 0x0002;
const GPS_LONGITUDE_REF_TAG = 0x0003;
const GPS_LONGITUDE_TAG = 0x0004;
const RATIONAL_SIZE = 8;

export interface ExifCoordinates {
    latitude: number;
    longitude: number;
}

export async function readExifCoordinates(file: File): Promise<ExifCoordinates | null> {
    const exif = await locateExifBlock(file);
    const pointer = exif && findTagValueOffset(exif, readFirstIfdOffset(exif), GPS_IFD_POINTER_TAG);
    if (!exif || pointer === null) {
        return null;
    }
    const gpsIfd = exif.start + exif.data.getUint32(pointer, exif.littleEndian);
    const latitude = readSignedDegrees(exif, gpsIfd, GPS_LATITUDE_TAG, GPS_LATITUDE_REF_TAG, 'S');
    const longitude = readSignedDegrees(
        exif,
        gpsIfd,
        GPS_LONGITUDE_TAG,
        GPS_LONGITUDE_REF_TAG,
        'W',
    );
    // Cameras without a fix write zeros rather than leaving the tags out.
    if (latitude === null || longitude === null || (latitude === 0 && longitude === 0)) {
        return null;
    }
    return {latitude, longitude};
}

function readSignedDegrees(
    exif: ExifBlock,
    gpsIfd: number,
    valueTag: number,
    refTag: number,
    negativeRef: string,
): number | null {
    const valuePointer = findTagValueOffset(exif, gpsIfd, valueTag);
    const refOffset = findTagValueOffset(exif, gpsIfd, refTag);
    if (valuePointer === null || refOffset === null) {
        return null;
    }
    const valueOffset = exif.start + exif.data.getUint32(valuePointer, exif.littleEndian);
    const parts = readRationals(exif, valueOffset, 3);
    if (!parts) {
        return null;
    }
    const [degrees, minutes, seconds] = parts;
    const value = degrees + minutes / 60 + seconds / 3600;
    return String.fromCharCode(exif.data.getUint8(refOffset)) === negativeRef ? -value : value;
}

function readRationals(exif: ExifBlock, offset: number, count: number): number[] | null {
    if (!hasBytes(exif.data, offset, count * RATIONAL_SIZE, exif.end)) {
        return null;
    }
    const values: number[] = [];
    for (let index = 0; index < count; index += 1) {
        const numerator = exif.data.getUint32(offset + index * RATIONAL_SIZE, exif.littleEndian);
        const denominator = exif.data.getUint32(
            offset + index * RATIONAL_SIZE + 4,
            exif.littleEndian,
        );
        if (denominator === 0) {
            return null;
        }
        values.push(numerator / denominator);
    }
    return values;
}
