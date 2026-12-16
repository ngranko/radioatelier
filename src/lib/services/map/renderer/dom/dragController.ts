import type {LatLngLiteral, MapProvider} from '#lib/interfaces/map.ts';
import type {Marker} from '#lib/services/map/marker.ts';
import {MarkerHold} from '#lib/services/map/renderer/markerHold.ts';

export class DragController {
    private skipClick = false;
    private hold = new MarkerHold();

    public constructor(private provider: MapProvider) {}

    public attach(marker: Marker): void {
        const handle = marker.getHandle();
        if (!handle) {
            return;
        }

        this.attachClick(marker);
        this.attachDragIfNeeded(marker);
    }

    public detach(marker: Marker): void {
        marker.unsubClick?.();
        marker.unsubClick = undefined;
        this.removeDomPointerListeners(marker);
        this.removeMapMoveListener(marker);
    }

    private attachClick(marker: Marker): void {
        const handle = marker.getHandle();
        if (!handle) {
            return;
        }

        marker.unsubClick?.();
        marker.unsubClick = handle.addClickListener(this.handleClick(marker));
    }

    private handleClick(marker: Marker) {
        return () => {
            if (this.skipClick) {
                this.skipClick = false;
                return;
            }
            marker.options.onClick?.();
        };
    }

    private attachDragIfNeeded(marker: Marker): void {
        if (!marker.options.isDraggable) {
            return;
        }
        this.attachPointerDown(marker);
        this.attachPointerUp(marker);
    }

    private attachPointerDown(marker: Marker): void {
        const element = marker.getHandle()?.getElement();
        if (!element) {
            return;
        }

        marker.unsubPointerDown?.();
        const handler = this.handlePointerDown(marker);
        element.addEventListener('pointerdown', handler);
        marker.unsubPointerDown = () => element.removeEventListener('pointerdown', handler);
    }

    private handlePointerDown(marker: Marker) {
        return (event: PointerEvent) => this.hold.arm(event, () => this.startDrag(marker));
    }

    public startDrag(marker: Marker) {
        const element = marker.getHandle()?.getElement();
        if (!element) {
            return;
        }
        marker.unsubPointerMove = this.provider.onPointerMove((latLng: LatLngLiteral) => {
            marker.isDragged = true;
            marker.setPosition(latLng);
        });
        this.skipClick = true;
        this.provider.setDraggable(false);
        marker.options.onDragStart?.();
        element.classList.add('marker-dragging');
    }

    private attachPointerUp(marker: Marker): void {
        const element = marker.getHandle()?.getElement();
        if (!element) {
            return;
        }

        marker.unsubPointerUp?.();
        const handler = this.handlePointerUp(marker);
        element.addEventListener('pointerup', handler);
        element.addEventListener('pointercancel', handler);
        marker.unsubPointerUp = () => {
            element.removeEventListener('pointerup', handler);
            element.removeEventListener('pointercancel', handler);
        };
    }

    private handlePointerUp(marker: Marker) {
        return () => this.endDrag(marker);
    }

    /** Safe to call more than once: a release can reach us from the element and from the map. */
    public endDrag(marker: Marker): void {
        this.hold.cancel();
        this.removeMapMoveListener(marker);
        this.provider.setDraggable(true);
        if (marker.isDragged) {
            marker.isDragged = false;
            marker.options.onDragEnd?.();
        }
        marker.getHandle()?.getElement()?.classList.remove('marker-dragging');

        // gmp-click often does not fire after drag release; skipClick would otherwise stay true.
        setTimeout(() => {
            if (this.skipClick) {
                this.skipClick = false;
            }
        }, 0);
    }

    private removeMapMoveListener(marker: Marker) {
        if (marker.unsubPointerMove) {
            marker.unsubPointerMove();
            marker.unsubPointerMove = undefined;
        }
    }

    private removeDomPointerListeners(marker: Marker) {
        marker.unsubPointerDown?.();
        marker.unsubPointerDown = undefined;
        marker.unsubPointerUp?.();
        marker.unsubPointerUp = undefined;
    }
}
