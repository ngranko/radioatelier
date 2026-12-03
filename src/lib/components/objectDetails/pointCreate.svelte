<script lang="ts">
    import Form from '$lib/components/objectDetails/objectForm/form.svelte';
    import type {LooseObject} from '$lib/interfaces/object.ts';

    interface Props {
        initialValues: Partial<LooseObject>;
        registerCloseConfirmationCheck?: (check: () => boolean) => () => void;
    }

    let {initialValues, registerCloseConfirmationCheck}: Props = $props();
</script>

<!-- The form reads its values once. A plain point keeps what was typed when the
pin moves, but another capture's photo has to replace the previous one. -->
{#key initialValues.images?.[0]?.id}
    <Form {initialValues} {registerCloseConfirmationCheck} />
{/key}
