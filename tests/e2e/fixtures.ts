import {clerk, clerkSetup, setupClerkTestingToken} from '@clerk/testing/playwright';
import {expect, test as base, type Page} from '@playwright/test';
import {agentOrigin} from '../../scripts/agent/environment';
import {convexUrl, getAccount, publishableKey, secretKey, type Account} from './environment';

async function signIn(page: Page, name: Account, destination = '/') {
    const {email, password, id} = getAccount(name);
    await clerkSetup({publishableKey, secretKey, dotenv: false});
    await setupClerkTestingToken({page});
    await page.goto(destination === '/' ? '/login' : destination);
    // The development handshake can replace the document while Clerk is loading.
    await page.waitForFunction(() => window.Clerk?.loaded);
    expect(new URL(page.url())).toMatchObject({origin: agentOrigin, pathname: '/login'});
    await page.getByLabel('Email', {exact: true}).fill(email);
    await page.getByLabel('Пароль', {exact: true}).fill(password);
    await page.getByRole('button', {name: 'Войти', exact: true}).click();
    await expect(page).toHaveURL(destination);
    await page.waitForFunction(expected => window.Clerk?.user?.id === expected, id);
}

export const test = base.extend<{signIn: (name: Account, destination?: string) => Promise<void>}>({
    page: async ({page, request, baseURL}, use) => {
        expect(baseURL).toBe(agentOrigin);
        const server = await request.get('/__agent.json', {maxRedirects: 0});
        expect(server.status()).toBe(200);
        expect(await server.json()).toEqual({convexUrl, clerkPublishableKey: publishableKey});
        await use(page);
    },
    signIn: async ({page}, use) => {
        try {
            await use((name, destination) => signIn(page, name, destination));
        } finally {
            if (!page.isClosed() && (await page.evaluate(() => !!window.Clerk?.session))) {
                await clerk.signOut({page});
            }
        }
    },
});

export {expect};
