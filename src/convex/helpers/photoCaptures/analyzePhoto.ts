import {
    type AnalysisContext,
    buildResponseSchema,
    buildUserPrompt,
    InvalidAnalysisError,
    type PhotoAnalysis,
    resolveAnalysis,
    SYSTEM_PROMPT,
} from './analysisPrompt';
import {fetchImageDataUrl, OpenRouterError, requestStructuredAnswer} from './openRouter';

// One deadline for the download and the model call together. Without it a hung
// fetch runs into Convex's 10-minute action limit, the action dies before it can
// mark the capture failed, and the capture stays processing for good.
const ANALYSIS_TIMEOUT_MS = 5 * 60_000;

export class MissingKeyError extends Error {}

export interface AnalysisInput {
    apiKey: string;
    imageUrl: string | null;
    context: AnalysisContext;
}

export async function analyzePhoto(input: AnalysisInput): Promise<PhotoAnalysis> {
    if (!input.imageUrl) {
        throw new Error('The photo is gone');
    }
    const signal = AbortSignal.timeout(ANALYSIS_TIMEOUT_MS);
    const answer = await requestStructuredAnswer({
        apiKey: input.apiKey,
        systemPrompt: SYSTEM_PROMPT,
        userPrompt: buildUserPrompt(input.context),
        imageDataUrl: await fetchImageDataUrl(input.imageUrl, signal),
        schema: buildResponseSchema(input.context),
        signal,
    });
    return resolveAnalysis(answer, input.context);
}

// Short codes for the review list and analytics; the full error goes to the logs.
export function classifyAnalysisFailure(error: unknown): string {
    if (error instanceof MissingKeyError) {
        return 'key_missing';
    }
    if (error instanceof OpenRouterError) {
        if (error.status === 401 || error.status === 403) {
            return 'key_rejected';
        }
        return error.status === 402 ? 'no_credits' : 'model_failed';
    }
    if (error instanceof InvalidAnalysisError || error instanceof SyntaxError) {
        return 'invalid_response';
    }
    return 'unexpected';
}
