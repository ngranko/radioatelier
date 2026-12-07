import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {dispatchEscapeClose, registerEscapeCloseHandler} from './escapeClose';

describe('dispatchEscapeClose', () => {
    const unregisters: Array<() => void> = [];

    function register(priority: number) {
        const close = vi.fn();
        unregisters.push(registerEscapeCloseHandler({priority, isActive: () => true, close}));
        return close;
    }

    beforeEach(() => {
        vi.stubGlobal('document', {querySelector: () => null});
    });

    afterEach(() => {
        unregisters.splice(0).forEach(unregister => unregister());
        vi.unstubAllGlobals();
    });

    it('closes the newest of equal-priority handlers', () => {
        const older = register(40);
        const newer = register(40);

        dispatchEscapeClose();

        expect(newer).toHaveBeenCalledOnce();
        expect(older).not.toHaveBeenCalled();
    });

    it('still lets a higher priority win over a newer handler', () => {
        const higher = register(40);
        const newer = register(20);

        dispatchEscapeClose();

        expect(higher).toHaveBeenCalledOnce();
        expect(newer).not.toHaveBeenCalled();
    });
});
