import type {WebhookEvent} from '@clerk/backend';
import {Webhook} from 'svix';
import {internal} from '../_generated/api';
import type {ActionCtx} from '../_generated/server';

async function verifyClerkEvent(request: Request): Promise<WebhookEvent | null> {
    const secret = process.env.CLERK_WEBHOOK_SECRET;
    if (!secret) {
        console.error('Missing CLERK_WEBHOOK_SECRET environment variable');
        return null;
    }
    const body = await request.text();
    try {
        // Svix verifies the exact request bytes and returns void in v2.
        new Webhook(secret).verify(body, {
            'svix-id': request.headers.get('svix-id') ?? '',
            'svix-timestamp': request.headers.get('svix-timestamp') ?? '',
            'svix-signature': request.headers.get('svix-signature') ?? '',
        });
        return JSON.parse(body);
    } catch {
        return null;
    }
}

export async function handleClerkWebhook(ctx: Pick<ActionCtx, 'runMutation'>, request: Request) {
    const event = await verifyClerkEvent(request);
    if (!event) {
        return new Response('Invalid Clerk webhook', {status: 400});
    }
    if (
        event.type !== 'user.created' &&
        event.type !== 'user.updated' &&
        event.type !== 'user.deleted'
    ) {
        return new Response(null);
    }
    const clerkUserId = event.data?.id;
    if (!clerkUserId) {
        return new Response('Missing Clerk user ID', {status: 400});
    }
    // The agent shares a Clerk instance with personal development.
    const allowed = process.env.AGENT_SEED_USERS?.split(',');
    if (allowed && !allowed.includes(clerkUserId)) {
        return new Response(null);
    }
    if (event.type === 'user.deleted') {
        await ctx.runMutation(internal.users.deleteFromClerk, {clerkUserId});
    } else {
        await ctx.runMutation(internal.users.upsertFromClerk, {data: event.data});
    }
    return new Response(null);
}
