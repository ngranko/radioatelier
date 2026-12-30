import {waitForTypesense} from '../../scripts/agent/convex';
import {expect, test} from './fixtures';

test.beforeEach(async ({page}) => {
    // Authentication should work even when the map SDK hasn't loaded yet.
    await page.route('https://maps.googleapis.com/maps/api/js**', route =>
        route.fulfill({contentType: 'application/javascript', body: ''}),
    );
    await page.route('https://www.googleapis.com/geolocation/**', route =>
        route.fulfill({json: {location: {lat: 40.4168, lng: -3.7038}}}),
    );
});

test('Alice can reload a saved search for her private object without retrying', async ({
    page,
    signIn,
}) => {
    await waitForTypesense();
    await signIn('Alice', '/?lat=40.4168&lng=-3.7038&q=Taller');
    const result = page.getByRole('tabpanel', {name: 'В архиве'}).getByText('Taller de radios');
    await expect(result).toBeVisible();
    await page.reload();
    await expect(result).toBeVisible();
});

test('the account menu opens category settings', async ({page, signIn}) => {
    await signIn('Alice');
    await page.getByRole('button', {name: 'Показать меню'}).click();
    await page.getByRole('menuitem', {name: 'Настройки категорий'}).click();
    await expect(page.getByRole('dialog', {name: 'Настройки категорий'})).toBeVisible();
});

test('Bob returns to category settings after signing in', async ({page, signIn}) => {
    await signIn('Bob', '/settings');
    await expect(page.getByRole('dialog', {name: 'Настройки категорий'})).toBeVisible();
});
