import {mapsKey} from './environment';
import {expect, test} from './fixtures';

test('Google Maps opens a point with a reverse-geocoded address', async ({page, signIn}) => {
    test.skip(!mapsKey, 'Configure the agent browser key in maps.env');

    await page.addInitScript(() => {
        localStorage.removeItem('lastCenter');
        localStorage.setItem(
            'lastPosition',
            JSON.stringify({lat: 40.4168, lng: -3.7038, zoom: 16}),
        );
    });
    await signIn('Alice');

    await page.waitForFunction(() => localStorage.getItem('lastCenter'));
    await page.mouse.click(450, 310);
    await expect(page).toHaveURL(/\/point\?lat=/);
    await expect(page.locator('p').filter({hasText: /Мадрид|Madrid/})).toBeVisible();
});
