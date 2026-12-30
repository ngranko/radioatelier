import {execFileSync} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {loadAgentDeployment, readAgentFile} from './environment';

const {url, key} = loadAgentDeployment();

export function runConvex(...args: string[]) {
    return execFileSync('node_modules/.bin/convex', args, {
        env: {...process.env, CONVEX_DEPLOY_KEY: key},
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'inherit'],
    }).trim();
}

export function verifyAgentTarget() {
    console.log(`Agent backend → ${url}`);
    const {CLERK_ALICE_USER_ID: alice, CLERK_BOB_USER_ID: bob} = readAgentFile('clerk.env');
    if (
        !alice ||
        !bob ||
        alice === bob ||
        runConvex('env', 'get', 'AGENT_SEED_USERS') !== `${alice},${bob}`
    ) {
        throw new Error('Expected AGENT_SEED_USERS to match Alice and Bob on the agent deployment');
    }
    return url;
}

export async function waitForTypesense() {
    if (runConvex('env', 'get', 'TYPESENSE_COLLECTION') !== 'radioatelier_agent') {
        throw new Error('Expected the dedicated radioatelier_agent Typesense collection');
    }
    const health = new URL('/health', runConvex('env', 'get', 'TYPESENSE_URL'));
    // The development service can briefly return 502 or 503 while waking up.
    const signal = AbortSignal.timeout(15000);
    while (!signal.aborted) {
        const response = await fetch(health, {signal, redirect: 'error'});
        if (response.ok && (await response.json()).ok) {
            return;
        }
        if (![502, 503].includes(response.status)) {
            break;
        }
        await delay(1000);
    }
    throw new Error('Agent Typesense service is not ready');
}
