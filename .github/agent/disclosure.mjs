import {parseEnv} from 'node:util';
import {IssueError} from './policy.mjs';

const credentialPatterns = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
    /\b(?:sk-|sk_live_|sk_test_|gh[pousr]_|github_pat_|AIza|whsec_)[a-zA-Z0-9_-]{20,}/,
    /(?:dev|prod|preview):[\w-]+\|[\w-]{20,}/,
    /(?:api[_-]?key|password|token|secret)["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i,
];

function collectCredentials(env) {
    const values = [
        env.GH_TOKEN,
        env.RAILWAY_TOKEN,
        env.RAILWAY_ENVIRONMENT_ID,
        env.CODEX_API_KEY,
        env.CLAUDE_CODE_OAUTH_TOKEN,
    ];
    for (const name of [
        'ISSUE_AGENT_CONVEX_ENV',
        'ISSUE_AGENT_CLERK_ENV',
        'ISSUE_AGENT_MAPS_ENV',
    ]) {
        const file = parseEnv(env[name] ?? '');
        values.push(env[name], ...Object.values(file), file.CONVEX_DEPLOY_KEY?.split('|')[1]);
    }
    return values.filter(Boolean);
}

function encodeCredential(value) {
    const bytes = Buffer.from(value);
    return [
        value,
        encodeURIComponent(value),
        bytes.toString('base64'),
        bytes.toString('base64url'),
        bytes.toString('hex'),
    ];
}

export function createDisclosureCheck(env) {
    const credentials = new Set(collectCredentials(env).flatMap(encodeCredential));
    return content => {
        if (
            credentialPatterns.some(pattern => pattern.test(content)) ||
            credentials.values().some(value => content.includes(value))
        ) {
            throw new IssueError('Possible credential in agent output. Publication blocked.');
        }
    };
}
