import {defineConfig} from '@playwright/test';
import {agentOrigin as baseURL} from './scripts/agent/environment';

export default defineConfig({
    testDir: './tests/e2e',
    workers: 1,
    timeout: 60_000,
    expect: {timeout: 15_000},
    use: {
        baseURL,
        channel: 'chromium',
        permissions: ['geolocation'],
        geolocation: {latitude: 40.4168, longitude: -3.7038},
    },
    webServer: {
        command: 'bun run agent:dev',
        url: baseURL + '/__agent.json',
        reuseExistingServer: true,
    },
});
