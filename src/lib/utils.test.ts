import {describe, expect, it} from 'vitest';
import {normalizeRef} from './utils';

describe('normalizeRef', () => {
    const login = 'https://archive.example/login';

    it('keeps the query and coordinates of a saved search after login', () => {
        const search = '/?q=Sol+%26+Luna&lat=40.4168&lng=-3.7038';
        expect(normalizeRef(search, login)).toBe(search);
    });

    it.each(['https://other.example/settings', '//other.example', '/a/..//other.example'])(
        'falls back to the home page for an unsafe destination %s',
        ref => {
            expect(normalizeRef(ref, login)).toBe('/');
        },
    );
});
