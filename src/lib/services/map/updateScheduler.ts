import {markerLifecycle} from '#lib/services/map/markerLifecycle.ts';

export class UpdateScheduler {
    private updateInProgress = false;
    private shouldUpdate = false;
    private pendingViewportUpdate = false;

    public constructor(private triggerFn: () => void) {
        //
    }

    public schedule() {
        if (this.pendingViewportUpdate) {
            return;
        }
        this.pendingViewportUpdate = true;
        markerLifecycle.begin();
        setTimeout(() => {
            this.pendingViewportUpdate = false;
            this.trigger();
        }, 0);
    }

    private trigger() {
        if (this.updateInProgress) {
            this.shouldUpdate = true;
            markerLifecycle.end();
            return;
        }

        this.updateInProgress = true;
        try {
            this.shouldUpdate = false;
            this.triggerFn();
        } catch (e) {
            console.error('error updating viewport');
            console.error(e);
            this.abortInFlight();
        }
    }

    public complete() {
        this.updateInProgress = false;
        markerLifecycle.end();
        if (this.shouldUpdate) {
            this.schedule();
        }
    }

    private abortInFlight() {
        if (!this.updateInProgress) {
            return;
        }
        this.updateInProgress = false;
        markerLifecycle.end();
    }
}
