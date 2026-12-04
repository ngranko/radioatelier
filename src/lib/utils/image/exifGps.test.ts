import {describe, expect, it} from 'vitest';
import {readExifCoordinates} from './exifGps';

const BLOCK_SIZE = 128;

// A big-endian EXIF block whose IFD0 points at a GPS IFD with 55°45'36" N, 37°37'0" W.
function buildJpegWithGps(): File {
    const block = new DataView(new ArrayBuffer(BLOCK_SIZE));
    block.setUint16(0, 0x4d4d);
    block.setUint16(2, 0x002a);
    block.setUint32(4, 8);
    block.setUint16(8, 1);
    writeEntry(block, 10, 0x8825, 4, 1, 26);
    block.setUint16(26, 4);
    writeEntry(block, 28, 0x0001, 2, 2, 0x4e000000);
    writeEntry(block, 40, 0x0002, 5, 3, 80);
    writeEntry(block, 52, 0x0003, 2, 2, 0x57000000);
    writeEntry(block, 64, 0x0004, 5, 3, 104);
    [55, 45, 36, 37, 37, 0].forEach((value, index) => {
        block.setUint32(80 + index * 8, value);
        block.setUint32(84 + index * 8, 1);
    });

    const header = [0xff, 0xd8, 0xff, 0xe1, 0x00, 2 + 6 + BLOCK_SIZE, 0x45, 0x78, 0x69, 0x66, 0, 0];
    const bytes = [...header, ...new Uint8Array(block.buffer), 0xff, 0xd9];
    return new File([new Uint8Array(bytes)], 'photo.jpg', {type: 'image/jpeg'});
}

function writeEntry(
    view: DataView,
    offset: number,
    tag: number,
    type: number,
    count: number,
    value: number,
) {
    view.setUint16(offset, tag);
    view.setUint16(offset + 2, type);
    view.setUint32(offset + 4, count);
    view.setUint32(offset + 8, value);
}

describe('readExifCoordinates', () => {
    it('converts the GPS rationals to signed decimal degrees', async () => {
        const coordinates = await readExifCoordinates(buildJpegWithGps());

        expect(coordinates?.latitude).toBeCloseTo(55.76, 5);
        expect(coordinates?.longitude).toBeCloseTo(-37.616667, 5);
    });
});
