import {existsSync, readFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {parseEnv} from 'node:util';

export const agentDir = join(homedir(), '.config/radioatelier/agent');
export const agentOrigin = 'http://localhost:5174';

export function readAgentFile(name: string) {
    return parseEnv(readFileSync(join(agentDir, name), 'utf8'));
}

export function loadAgentDeployment() {
    const {PUBLIC_CONVEX_URL: url, CONVEX_DEPLOY_KEY: key} = readAgentFile('convex.env');
    const deployment = /^https:\/\/([\w-]+)(?:\.[\w-]+)?\.convex\.cloud$/.exec(url ?? '')?.[1];
    const local = existsSync('.env.local') ? parseEnv(readFileSync('.env.local', 'utf8')) : {};
    if (
        !url ||
        !deployment ||
        url === local.PUBLIC_CONVEX_URL ||
        local.CONVEX_DEPLOYMENT === `dev:${deployment}` ||
        !key?.startsWith(`dev:${deployment}|`)
    ) {
        throw new Error('Expected a separate agent Convex development deployment');
    }
    return {url, key};
}

export function loadAgentApp() {
    const {PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY} = readAgentFile('clerk.env');
    if (
        !PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith('pk_test_') ||
        !CLERK_SECRET_KEY?.startsWith('sk_test_')
    ) {
        throw new Error('Expected development Clerk keys in the agent clerk.env');
    }
    const maps = existsSync(join(agentDir, 'maps.env')) ? readAgentFile('maps.env') : null;
    if (maps && (!maps.PUBLIC_GOOGLE_MAPS_API_KEY || !maps.PUBLIC_GOOGLE_MAPS_MAP_ID)) {
        throw new Error('Missing agent browser key or Map ID in maps.env');
    }
    return {
        PUBLIC_CONVEX_URL: loadAgentDeployment().url,
        PUBLIC_CLERK_PUBLISHABLE_KEY,
        CLERK_SECRET_KEY,
        PUBLIC_GOOGLE_MAPS_API_KEY: maps?.PUBLIC_GOOGLE_MAPS_API_KEY ?? '',
        PUBLIC_GOOGLE_MAPS_MAP_ID: maps?.PUBLIC_GOOGLE_MAPS_MAP_ID ?? '',
        PUBLIC_POSTHOG_PROJECT_TOKEN: 'agent',
        PUBLIC_POSTHOG_HOST: 'http://127.0.0.1:1',
    };
}

export type Account = 'Alice' | 'Bob';

export function getAccount(name: Account) {
    const clerk = readAgentFile('clerk.env');
    const prefix = 'CLERK_' + name.toUpperCase();
    const email = clerk[prefix + '_EMAIL'];
    const password = clerk[prefix + '_PASSWORD'];
    const id = clerk[prefix + '_USER_ID'];
    if (!email?.endsWith('+clerk_test@example.com') || !password || !id) {
        throw new Error(`Check the ${name} test account in clerk.env`);
    }
    return {email, password, id};
}
