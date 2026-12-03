const DEFAULT_ORIENTATION = 1;

const MARKER_SIZE = 2;
const SEGMENT_LENGTH_SIZE = 2;
const IFD_ENTRY_SIZE = 12;
const IFD_ENTRY_VALUE_OFFSET = 8;
const BYTE_ORDER_HEADER_SIZE = 8;
const EXIF_IDENTIFIER_SIZE = 6;

const JPEG_SOI_MARKER = 0xffd8;
const EXIF_APP1_MARKER = 0xffe1;
const MARKER_PREFIX_MASK = 0xff00;
const MARKER_PREFIX = 0xff00;
const LITTLE_ENDIAN_MARKER = 0x4949;
const EXIF_HEADER_MAGIC = 0x45786966;
const ORIENTATION_TAG = 0x0112;

export interface ExifBlock {
    data: DataView;
    start: number;
    end: number;
    littleEndian: boolean;
}

export async function readExifOrientation(file: File): Promise<number> {
    const exif = await locateExifBlock(file);
    if (!exif) {
        return DEFAULT_ORIENTATION;
    }
    const value = findTagValueOffset(exif, readFirstIfdOffset(exif), ORIENTATION_TAG);
    return value === null ? DEFAULT_ORIENTATION : exif.data.getUint16(value, exif.littleEndian);
}

export async function locateExifBlock(file: File): Promise<ExifBlock | null> {
    const data = new DataView(await file.arrayBuffer());
    if (!isJpeg(data)) {
        return null;
    }
    const exifSegmentOffset = findExifSegmentOffset(data);
    return exifSegmentOffset === null ? null : readExifBlock(data, exifSegmentOffset);
}

export function readFirstIfdOffset(exif: ExifBlock): number {
    return exif.start + exif.data.getUint32(exif.start + 4, exif.littleEndian);
}

/**
 * Finds the value field of the entry carrying `tag` in the IFD at `ifdOffset`. The field holds a
 * value of up to four bytes itself; a longer one sits elsewhere, at the offset the field holds.
 */
export function findTagValueOffset(exif: ExifBlock, ifdOffset: number, tag: number): number | null {
    const {data, end, littleEndian} = exif;
    if (!hasBytes(data, ifdOffset, 2, end)) {
        return null;
    }

    const entryCount = data.getUint16(ifdOffset, littleEndian);
    for (let index = 0; index < entryCount; index += 1) {
        const entryOffset = ifdOffset + 2 + index * IFD_ENTRY_SIZE;
        if (!hasBytes(data, entryOffset, IFD_ENTRY_SIZE, end)) {
            return null;
        }
        if (data.getUint16(entryOffset, littleEndian) === tag) {
            return entryOffset + IFD_ENTRY_VALUE_OFFSET;
        }
    }

    return null;
}

function isJpeg(data: DataView): boolean {
    return hasBytes(data, 0, MARKER_SIZE) && data.getUint16(0, false) === JPEG_SOI_MARKER;
}

function findExifSegmentOffset(data: DataView): number | null {
    let offset = MARKER_SIZE;

    while (hasBytes(data, offset, MARKER_SIZE)) {
        const marker = data.getUint16(offset, false);
        offset += MARKER_SIZE;

        if (
            (marker & MARKER_PREFIX_MASK) !== MARKER_PREFIX ||
            !hasBytes(data, offset, SEGMENT_LENGTH_SIZE)
        ) {
            return null;
        }

        const segmentLength = data.getUint16(offset, false);
        if (segmentLength < SEGMENT_LENGTH_SIZE) {
            return null;
        }

        if (marker === EXIF_APP1_MARKER && hasExifHeader(data, offset + SEGMENT_LENGTH_SIZE)) {
            return offset;
        }

        offset += segmentLength;
    }

    return null;
}

function hasExifHeader(data: DataView, offset: number): boolean {
    return (
        hasBytes(data, offset, EXIF_IDENTIFIER_SIZE) &&
        data.getUint32(offset, false) === EXIF_HEADER_MAGIC
    );
}

function readExifBlock(data: DataView, segmentOffset: number): ExifBlock | null {
    if (!hasBytes(data, segmentOffset, SEGMENT_LENGTH_SIZE + EXIF_IDENTIFIER_SIZE)) {
        return null;
    }

    const segmentLength = data.getUint16(segmentOffset, false);
    const segmentEnd = segmentOffset + segmentLength;
    if (segmentEnd > data.byteLength) {
        return null;
    }

    const exifHeaderOffset = segmentOffset + SEGMENT_LENGTH_SIZE;
    if (!hasBytes(data, exifHeaderOffset, 4, segmentEnd)) {
        return null;
    }
    if (data.getUint32(exifHeaderOffset, false) !== EXIF_HEADER_MAGIC) {
        return null;
    }

    const start = exifHeaderOffset + EXIF_IDENTIFIER_SIZE;
    if (!hasBytes(data, start, BYTE_ORDER_HEADER_SIZE, segmentEnd)) {
        return null;
    }

    return {
        data,
        start,
        end: segmentEnd,
        littleEndian: data.getUint16(start, false) === LITTLE_ENDIAN_MARKER,
    };
}

export function hasBytes(
    data: DataView,
    offset: number,
    length: number,
    limit = data.byteLength,
): boolean {
    return offset >= 0 && length >= 0 && offset + length <= limit;
}
