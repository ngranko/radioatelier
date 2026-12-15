<script lang="ts">
    import {Show} from 'svelte-clerk';
    import LoggedInMenu from '#lib/components/userMenu/loggedInMenu.svelte';
    import LoggedOutMenu from '#lib/components/userMenu/loggedOutMenu.svelte';
</script>

<!-- TODO: add a case for clerk loading -->
<Show when="signed-in">
    <LoggedInMenu />
</Show>
<Show when="signed-out">
    <LoggedOutMenu />
</Show>
