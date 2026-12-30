import {getFunctionName} from 'convex/server';
import {Webhook} from 'svix';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {handleClerkWebhook} from './clerkWebhook';

const secret = 'whsec_' + btoa('local webhook test');

async function deliverEvent(type: string, id: string, tamper = false) {
    const now = new Date();
    const body = JSON.stringify({type, data: {id}});
    const request = new Request('https://example.test/clerk-users-webhook', {
        method: 'POST',
        body: tamper ? body + ' ' : body,
        headers: {
            'svix-id': 'msg_test',
            'svix-timestamp': String(Math.floor(now.getTime() / 1000)),
            'svix-signature': new Webhook(secret).sign('msg_test', now, body),
        },
    });
    const runMutation = vi.fn();
    const {status} = await handleClerkWebhook({runMutation}, request);
    const writes = runMutation.mock.calls.map(([fn, args]) => [getFunctionName(fn), args]);
    return {status, writes};
}

describe('Clerk user synchronization', () => {
    beforeEach(() => {
        vi.stubEnv('CLERK_WEBHOOK_SECRET', secret);
        vi.stubEnv('AGENT_SEED_USERS', 'alice,bob');
    });

    afterEach(() => vi.unstubAllEnvs());

    it('syncs changes to an agent account', async () => {
        expect(await deliverEvent('user.updated', 'alice')).toEqual({
            status: 200,
            writes: [['users:upsertFromClerk', {data: {id: 'alice'}}]],
        });
    });

    it('soft-deletes the account named in a deletion event', async () => {
        expect((await deliverEvent('user.deleted', 'bob')).writes).toEqual([
            ['users:deleteFromClerk', {clerkUserId: 'bob'}],
        ]);
    });

    it.each(['user.created', 'user.deleted'])('ignores %s for unrelated accounts', async type => {
        expect(await deliverEvent(type, 'alice-other')).toEqual({status: 200, writes: []});
    });

    it('syncs new accounts outside the agent deployment', async () => {
        vi.stubEnv('AGENT_SEED_USERS', undefined);
        expect((await deliverEvent('user.created', 'other')).writes).toEqual([
            ['users:upsertFromClerk', {data: {id: 'other'}}],
        ]);
    });

    it('rejects tampered payloads before writing', async () => {
        expect(await deliverEvent('user.updated', 'bob', true)).toEqual({status: 400, writes: []});
    });
});
