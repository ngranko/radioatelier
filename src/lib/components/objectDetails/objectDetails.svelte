<script lang="ts">
    import {goto} from '$app/navigation';
    import {onMount} from 'svelte';
    import {useClerkContext} from 'svelte-clerk';
    import CloseConfirmDialog from '#lib/components/objectDetails/closeConfirmDialog.svelte';
    import DetailsContent from '#lib/components/objectDetails/detailsContent.svelte';
    import DetailsHeader from '#lib/components/objectDetails/detailsHeader.svelte';
    import DetailsSheet from '#lib/components/objectDetails/detailsSheet.svelte';
    import type {LooseObject, PointPreviewDetails} from '#lib/interfaces/object.ts';
    import type {Permissions} from '#lib/interfaces/permissions.ts';
    import {closeObjectSelection} from '#lib/services/objectSelection.ts';
    import {
        objectDetailsOverlay,
        setOverlayPosition,
    } from '#lib/state/objectDetailsOverlay.svelte.ts';
    import type {ObjectDetailsOverlayMode} from '#lib/state/objectDetailsOverlay.svelte.ts';
    import {getActiveSearchUrl} from '#lib/state/search.svelte.ts';
    import {registerDetailsExitGuard} from '#lib/utils/detailsExit.ts';
    import {registerEscapeCloseHandler} from '#lib/utils/escapeClose.ts';

    interface Props {
        initialValues?: Partial<LooseObject>;
        pointDetails?: PointPreviewDetails | null;
        mode?: ObjectDetailsOverlayMode;
        permissions?: Permissions;
    }

    const ctx = useClerkContext();

    let {
        initialValues = $bindable(),
        pointDetails = null,
        mode = 'objectView',
        permissions = {canEditAll: true, canEditPersonal: true},
    }: Props = $props();

    let isCloseConfirmOpen = $state(false);
    let closeConfirmationCheck = $state<(() => boolean) | null>(null);
    let pendingExit: () => void = handleClose;

    const resolvedInitialValues = $derived(initialValues ?? {});
    const resolvedMode = $derived(objectDetailsOverlay.isOpen ? objectDetailsOverlay.mode : mode);
    const resolvedPointDetails = $derived(
        objectDetailsOverlay.isOpen
            ? (objectDetailsOverlay.pointDetails ?? pointDetails)
            : pointDetails,
    );

    function handleMinimizeClick() {
        setOverlayPosition(objectDetailsOverlay.position === 'full' ? 'minimized' : 'full');
    }

    function handleClose() {
        isCloseConfirmOpen = false;
        closeObjectSelection(!ctx.auth.userId);
        if (ctx.auth.userId) {
            goto(getActiveSearchUrl());
        }
    }

    function registerCloseConfirmationCheck(check: () => boolean) {
        closeConfirmationCheck = check;

        return () => {
            if (closeConfirmationCheck === check) {
                closeConfirmationCheck = null;
            }
        };
    }

    function isCloseConfirmationRequired() {
        return closeConfirmationCheck?.() === true;
    }

    function requestExit(proceed: () => void = handleClose) {
        if (isCloseConfirmationRequired()) {
            pendingExit = proceed;
            isCloseConfirmOpen = true;
            return;
        }

        proceed();
    }

    // Click handlers pass their event along, which requestExit would take for `proceed`.
    function requestClose() {
        requestExit();
    }

    function confirmExit() {
        isCloseConfirmOpen = false;
        pendingExit();
    }

    onMount(() => {
        const unregisterEscape = registerEscapeCloseHandler({
            priority: 20,
            isActive: () => objectDetailsOverlay.isOpen,
            close: requestClose,
        });
        const unregisterExitGuard = registerDetailsExitGuard(requestExit);

        return () => {
            unregisterEscape();
            unregisterExitGuard();
        };
    });
</script>

<CloseConfirmDialog bind:open={isCloseConfirmOpen} onConfirmClose={confirmExit} />
<DetailsSheet>
    {#snippet header(sheet)}
        <DetailsHeader
            initialValues={resolvedInitialValues}
            isDragging={sheet.isDragging}
            isMinimized={objectDetailsOverlay.isMinimized}
            position={objectDetailsOverlay.position}
            onDragCancel={sheet.onDragCancel}
            onDragEnd={sheet.onDragEnd}
            onDragMove={sheet.onDragMove}
            onDragStart={sheet.onDragStart}
            onRequestClose={requestClose}
            onTogglePosition={handleMinimizeClick}
        />
    {/snippet}
    <DetailsContent
        initialValues={resolvedInitialValues}
        isLoading={objectDetailsOverlay.isLoading}
        mode={resolvedMode}
        {permissions}
        pointDetails={resolvedPointDetails}
        {registerCloseConfirmationCheck}
    />
</DetailsSheet>
