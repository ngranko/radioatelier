<script lang="ts">
    import {goto} from '$app/navigation';
    import posthog from 'posthog-js';
    import {useClerkContext} from 'svelte-clerk';
    import {toast} from 'svelte-sonner';
    import Spinner from '#lib/components/spinner.svelte';
    import {
        Root as AlertDialogRoot,
        Content,
        Header,
        Title,
        Footer,
        Cancel,
        Action,
    } from '#lib/components/ui/alert-dialog/index.ts';
    import {closeDetailsOverlay} from '#lib/state/objectDetailsOverlay.svelte.ts';
    import {clearSearchPointList} from '#lib/state/searchPointList.svelte.ts';
    import {clearSharedMarker} from '#lib/state/sharedMarker.svelte.ts';

    interface Props {
        isOpen: boolean;
    }

    let {isOpen = $bindable()}: Props = $props();

    const ctx = useClerkContext();
    let isLoggingOut = $state(false);

    async function handleClick() {
        if (!ctx.clerk || !ctx.isLoaded) {
            toast.error('Система авторизации загружается...');
            return;
        }

        isLoggingOut = true;

        try {
            // might cause issues if the logout call fails (because we already cleaned everything up)
            // TODO: fix sometime in the future when I have nothing else to do
            closeDetailsOverlay();
            clearSearchPointList();
            clearSharedMarker();

            posthog.capture('user_signed_out');
            await ctx.clerk.signOut(openLoginPage);
        } catch (err) {
            console.error('Failed to logout', err);
            toast.error('Не удалось выйти из аккаунта');
            isLoggingOut = false;
        }
    }

    // The map keeps saving locations until it unmounts, so clearing them before
    // the navigation finishes would let it write them back.
    async function openLoginPage() {
        // When the login route can't be loaded, SvelteKit reloads the page instead
        // and goto never settles, so the unload is the last chance to clear them.
        window.addEventListener('pagehide', clearSavedLocation, {once: true});
        await goto('/login');
        window.removeEventListener('pagehide', clearSavedLocation);
        clearSavedLocation();
    }

    function clearSavedLocation() {
        localStorage.removeItem('lastCenter');
        localStorage.removeItem('lastPosition');
    }

    function getIsOpen() {
        return isOpen;
    }

    function setIsOpen(newOpen: boolean) {
        isOpen = newOpen;
    }
</script>

<!-- prettier-ignore -->
<AlertDialogRoot bind:open={getIsOpen, setIsOpen}>
    <Content>
        <Header>
            <Title>Вы действительно хотите выйти?</Title>
        </Header>
        <Footer>
            <Cancel disabled={isLoggingOut}>Отмена</Cancel>
            <Action onclick={handleClick} disabled={isLoggingOut}>
                {#if isLoggingOut}
                    <Spinner />
                {:else}
                    Выйти
                {/if}
            </Action>
        </Footer>
    </Content>
</AlertDialogRoot>
