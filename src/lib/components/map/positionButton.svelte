<script lang="ts">
    import NavigationIcon from '@lucide/svelte/icons/navigation';
    import {toast} from 'svelte-sonner';
    import {mapState} from '#lib/state/map.svelte.ts';

    function goToLastPosition() {
        let position = {lat: 0, lng: 0};
        if (localStorage.getItem('lastPosition')) {
            position = JSON.parse(localStorage.getItem('lastPosition') as string);
        }

        if (position.lat === 0 && position.lng === 0) {
            toast.info('Последняя позиция ещё не сохранена');
            return;
        }

        if (mapState.isReady) {
            mapState.provider!.setZoom(15);
            mapState.provider!.setCenter(position.lat, position.lng);
        }
    }
</script>

<button
    class="bg-map-control text-primary absolute right-2.5 bottom-18 z-1 flex w-10 items-center justify-center rounded-xs border-0 p-2.5 shadow-md"
    onclick={goToLastPosition}
    aria-label="Перейти к последней позиции"
>
    <NavigationIcon class="text-primary size-5 fill-current" />
</button>
