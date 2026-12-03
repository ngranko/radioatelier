import {v} from 'convex/values';
import {internal} from './_generated/api';
import {internalAction, internalMutation, internalQuery} from './_generated/server';
import {loadAnalysisContext} from './helpers/photoCaptures/analysisContext';
import {
    analyzePhoto,
    classifyAnalysisFailure,
    MissingKeyError,
} from './helpers/photoCaptures/analyzePhoto';
import {createCapturedObject} from './helpers/photoCaptures/captureObject';

export const analyze = internalAction({
    args: {captureId: v.id('photoCaptures')},
    handler: async (ctx, {captureId}) => {
        try {
            const input = await ctx.runQuery(internal.photoCaptureAnalysis.loadAnalysisInput, {
                captureId,
            });
            if (!input) {
                return;
            }
            const {isUserFunded, userApiKey, ...photo} = input;
            const analysis = await analyzePhoto({
                ...photo,
                apiKey: isUserFunded ? requireUserKey(userApiKey) : requireArchiveKey(),
            });
            await ctx.runMutation(internal.photoCaptureAnalysis.complete, {captureId, ...analysis});
        } catch (error) {
            console.error('Photo capture analysis failed:', error);
            await ctx.runMutation(internal.photoCaptureAnalysis.fail, {
                captureId,
                reason: classifyAnalysisFailure(error),
            });
        }
    },
});

export const loadAnalysisInput = internalQuery({
    args: {captureId: v.id('photoCaptures')},
    handler: async (ctx, {captureId}) => {
        const capture = await ctx.db.get('photoCaptures', captureId);
        if (capture?.status !== 'processing') {
            return null;
        }
        const [image, billingKey] = await Promise.all([
            ctx.db.get('images', capture.imageId),
            capture.billingKeyId ? ctx.db.get('userOpenRouterKeys', capture.billingKeyId) : null,
        ]);
        return {
            imageUrl: image ? await ctx.storage.getUrl(image.originalStorageId) : null,
            context: await loadAnalysisContext(ctx, capture),
            isUserFunded: capture.billingKeyId !== undefined,
            userApiKey: billingKey?.apiKey ?? null,
        };
    },
});

export const complete = internalMutation({
    args: {
        captureId: v.id('photoCaptures'),
        name: v.string(),
        categoryId: v.id('categories'),
        tagIds: v.array(v.id('tags')),
    },
    handler: async (ctx, {captureId, ...analysis}) => {
        const capture = await ctx.db.get('photoCaptures', captureId);
        if (capture?.status !== 'processing') {
            return;
        }
        await createCapturedObject(ctx, capture, analysis);
        await ctx.db.delete('photoCaptures', captureId);
    },
});

export const fail = internalMutation({
    args: {captureId: v.id('photoCaptures'), reason: v.string()},
    handler: async (ctx, {captureId, reason}) => {
        const capture = await ctx.db.get('photoCaptures', captureId);
        if (capture?.status === 'processing') {
            await ctx.db.patch('photoCaptures', captureId, {
                status: 'failed',
                failureReason: reason,
            });
        }
    },
});

// A capture created on the owner's key skipped the hourly bucket, so a key
// disconnected since then must not hand its analysis to the archive's key.
function requireUserKey(key: string | null) {
    if (!key) {
        throw new MissingKeyError('The OpenRouter key funding this capture was disconnected');
    }
    return key;
}

function requireArchiveKey() {
    const key = process.env.OPENROUTER_API_KEY?.trim();
    if (!key) {
        throw new MissingKeyError('Missing OPENROUTER_API_KEY environment variable');
    }
    return key;
}
