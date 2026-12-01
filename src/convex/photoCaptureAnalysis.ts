import {v} from 'convex/values';
import {internal} from './_generated/api';
import {internalAction} from './_generated/server';
import {
    analyzePhoto,
    classifyAnalysisFailure,
    MissingKeyError,
} from './helpers/photoCaptures/analyzePhoto';

export const analyze = internalAction({
    args: {captureId: v.id('photoCaptures')},
    handler: async (ctx, {captureId}) => {
        try {
            const input = await ctx.runQuery(internal.photoCaptures.loadAnalysisInput, {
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
            await ctx.runMutation(internal.photoCaptures.complete, {captureId, ...analysis});
        } catch (error) {
            console.error('Photo capture analysis failed:', error);
            await ctx.runMutation(internal.photoCaptures.fail, {
                captureId,
                reason: classifyAnalysisFailure(error),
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
