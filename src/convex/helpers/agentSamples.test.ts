import {afterEach, describe, expect, it, vi} from 'vitest';
import type {QueryCtx} from '../_generated/server';
import {requireDevelopmentDeployment, selectSampleTargets, type Owners} from './agentSamples';

const owners = {alice: 'alice', bob: 'bob'} as Owners;

function createContext(owner = 'alice') {
    const existing = {_id: 'sol', createdById: owner};
    const db = {
        query: () => ({
            withIndex: (_index: string, match: (q: unknown) => string) => {
                const alias = match({eq: (_field: string, value: string) => value});
                return {unique: () => (alias === 'seed-sol' ? existing : null)};
            },
        }),
    };
    return {db} as unknown as QueryCtx;
}

describe('agent sample selection', () => {
    it('reuses the existing object ID on reset', async () => {
        const targets = await selectSampleTargets(createContext(), owners, true);
        expect(targets.find(({sample}) => sample.alias === 'seed-sol')?.id).toBe('sol');
    });

    it('seeds only missing objects by default', async () => {
        const targets = await selectSampleTargets(createContext(), owners, false);
        const aliases = targets.map(({sample}) => sample.alias);
        expect(aliases).toContain('seed-plaza');
        expect(aliases).not.toContain('seed-sol');
    });

    it('refuses to reset an alias claimed by another user', async () => {
        await expect(selectSampleTargets(createContext('bob'), owners, true)).rejects.toThrow(
            'Unexpected owner for seed-sol',
        );
    });
});

describe('seeding environment', () => {
    afterEach(() => vi.unstubAllEnvs());

    it('allows a development Clerk issuer', () => {
        vi.stubEnv('CLERK_JWT_ISSUER_DOMAIN', 'https://example-1.clerk.accounts.dev');
        expect(requireDevelopmentDeployment).not.toThrow();
    });

    it.each(['https://clerk.example.com', undefined])('refuses issuer %s', issuer => {
        vi.stubEnv('CLERK_JWT_ISSUER_DOMAIN', issuer);
        expect(requireDevelopmentDeployment).toThrow('development deployment');
    });
});
