<script lang="ts">
    import {goto} from '$app/navigation';
    import {page} from '$app/state';
    import LockIcon from '@lucide/svelte/icons/lock';
    import {useClerkContext} from 'svelte-clerk';
    import {Button} from '#lib/components/ui/button/index.ts';
    import {normalizeRef} from '#lib/utils.ts';
    import Logo from '../logo.svelte';

    const ctx = useClerkContext();
    let taskContainer: HTMLDivElement | null = $state(null);

    const redirectUrl = $derived(normalizeRef(page.url.searchParams.get('ref'), page.url.href));
    const hasResetTask = $derived(ctx.clerk?.session?.currentTask?.key === 'reset-password');

    $effect(() => {
        if (!ctx.isLoaded || !ctx.clerk || !taskContainer || !hasResetTask) {
            return;
        }

        const clerk = ctx.clerk;
        const container = taskContainer;

        clerk.mountTaskResetPassword(container, {
            redirectUrlComplete: redirectUrl,
        });

        return () => {
            clerk.unmountTaskResetPassword(container);
        };
    });
</script>

<div class="mb-10 text-center">
    <Logo class="mb-4 flex items-center justify-center gap-3 text-3xl" />
    <p class="text-muted-foreground text-sm tracking-wide">Обновление пароля</p>
</div>

<div class="space-y-6">
    <div
        class="bg-warning/10 dark:bg-warning/15 border-warning/30 mx-auto flex size-16 items-center justify-center rounded-2xl border"
    >
        <LockIcon class="text-warning size-6 stroke-2" />
    </div>

    <p class="text-muted-foreground text-center text-sm/relaxed">
        Для защиты аккаунта необходимо обновить пароль перед входом.
    </p>

    <div bind:this={taskContainer}></div>

    {#if ctx.isLoaded && !hasResetTask}
        <div class="space-y-4">
            <p class="text-muted-foreground text-center text-sm">
                Нет активной задачи смены пароля.
            </p>
            <Button type="button" size="lg" class="w-full" onclick={() => goto(redirectUrl)}>
                Вернуться
            </Button>
        </div>
    {/if}
</div>
