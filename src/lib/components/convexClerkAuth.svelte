<script lang="ts">
    import {setupAuth, type FetchAccessToken} from 'convex-svelte';
    import posthog from 'posthog-js';
    import {untrack, type Snippet} from 'svelte';
    import {useClerkContext} from 'svelte-clerk';

    interface Props {
        children?: Snippet;
    }

    let {children}: Props = $props();

    const clerkCtx = useClerkContext();
    const userId = $derived(clerkCtx.isLoaded ? (clerkCtx.auth.userId ?? null) : undefined);

    const fetchAccessToken: FetchAccessToken = async ({forceRefreshToken}) => {
        // Token refreshes can update Clerk resources without changing the signed-in user.
        const session = untrack(() => clerkCtx.session);
        if (!session) {
            return null;
        }
        try {
            return await session.getToken({template: 'convex', skipCache: forceRefreshToken});
        } catch (err) {
            console.error('Failed to fetch Clerk token for Convex', err);
            return null;
        }
    };

    setupAuth(() => ({
        isLoading: userId === undefined,
        isAuthenticated: Boolean(userId),
        fetchAccessToken,
    }));

    $effect(() => {
        if (__AGENT__) {
            return;
        }
        if (userId) {
            posthog.identify(userId, {
                email: untrack(() => clerkCtx.user?.primaryEmailAddress?.emailAddress ?? ''),
            });
        } else if (userId === null) {
            posthog.reset();
        }
    });
</script>

{@render children?.()}
