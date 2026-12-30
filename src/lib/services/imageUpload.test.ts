import {getFunctionName} from 'convex/server';
import {afterEach, expect, it, vi} from 'vitest';
import type {Id} from '#convex/_generated/dataModel.js';
import {uploadImage, uploadImagePreview} from './imageUpload';

type UploadClient = Parameters<typeof uploadImage>[0];
const imageId = 'image-1' as Id<'images'>;
const storageId = 'storage-1';
const uploadUrl = 'https://storage.test/upload';
const image = new Blob(['image bytes'], {type: 'image/png'});

const operations = [
    {
        name: 'uploadImage',
        upload: uploadImage,
        action: 'images:create',
        args: {storageId},
        result: {id: imageId, url: 'https://storage.test/original', previewUrl: ''},
    },
    {
        name: 'uploadImagePreview',
        upload: (client: UploadClient, image: Blob) => uploadImagePreview(client, imageId, image),
        action: 'images:updatePreview',
        args: {id: imageId, storageId},
        result: {id: imageId, previewUrl: 'https://storage.test/preview'},
    },
];

function prepareUpload(response = Response.json({storageId})) {
    const commit = vi.fn();
    const client: UploadClient = {
        async mutation(fn, ...args) {
            const name = getFunctionName(fn);
            return name === 'images:generateUploadUrl' ? uploadUrl : commit(name, ...args);
        },
    };
    const post = vi.fn<typeof fetch>().mockResolvedValue(response);
    vi.stubGlobal('fetch', post);
    return {client, commit, post};
}

afterEach(() => vi.unstubAllGlobals());

it.each(operations)('$name commits the uploaded image', async ({upload, action, args, result}) => {
    const {client, commit, post} = prepareUpload();
    commit.mockResolvedValue(result);

    await expect(upload(client, image)).resolves.toEqual(result);

    expect(post).toHaveBeenCalledExactlyOnceWith(uploadUrl, {
        method: 'POST',
        headers: {'Content-Type': image.type},
        body: image,
    });
    expect(commit).toHaveBeenCalledExactlyOnceWith(action, args);
});

it.each([
    {status: 500, body: {storageId}},
    {status: 200, body: null},
    {status: 200, body: {storageId: '   '}},
])('rejects HTTP $status with $body without committing', async ({status, body}) => {
    const {client, commit} = prepareUpload(Response.json(body, {status}));

    await expect(uploadImage(client, image)).rejects.toThrow();
    expect(commit).not.toHaveBeenCalled();
});
