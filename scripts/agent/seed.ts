import {hash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {runConvex, verifyAgentTarget, waitForTypesense} from './convex';

const url = verifyAgentTarget();

const image = readFileSync('static/meta_img.jpg');
const reset = process.argv.includes('--reset')
    ? {imageHash: hash('sha256', image, 'base64')}
    : undefined;
if (runConvex('env', 'list', '--names-only').split(/\s+/).includes('TYPESENSE_URL')) {
    await waitForTypesense();
}

type SeedResult = {uploadUrl: string} | {created: number; existing: number};

function seedArchive(storageId?: string): SeedResult {
    return JSON.parse(runConvex('run', 'agentSeed:run', JSON.stringify({storageId, reset})));
}

async function uploadSampleImage(uploadUrl: string) {
    if (new URL(uploadUrl).origin !== url) {
        throw new Error('Unexpected image upload destination');
    }
    const response = await fetch(uploadUrl, {
        method: 'POST',
        headers: {'Content-Type': 'image/jpeg'},
        body: image,
        redirect: 'error',
    });
    if (!response.ok) {
        throw new Error(`Sample image upload failed (${response.status})`);
    }
    const {storageId} = await response.json();
    return storageId;
}

let result = seedArchive();
if ('uploadUrl' in result) {
    result = seedArchive(await uploadSampleImage(result.uploadUrl));
}
if ('uploadUrl' in result) {
    throw new Error('Could not attach the sample image');
}
const status = reset ? 'restored' : 'already present';
console.log(`${result.created} objects created, ${result.existing} ${status}`);
