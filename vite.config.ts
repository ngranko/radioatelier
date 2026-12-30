import adapter from '@sveltejs/adapter-node';
import {sveltekit} from '@sveltejs/kit/vite';
import {vitePreprocess} from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import {cjsInterop} from 'vite-plugin-cjs-interop';
import {defineConfig} from 'vitest/config';
import packageJson from './package.json' with {type: 'json'};

const commitSha = process.env.GIT_COMMIT_SHA?.trim().slice(0, 7) || 'local';

export default defineConfig({
    define: {
        __AGENT__: Boolean(process.env.RADIOATELIER_AGENT_DIR),
        __APP_SERVICE_VERSION__: JSON.stringify(`${packageJson.version}+${commitSha}`),
    },
    plugins: [
        tailwindcss(),
        sveltekit({
            env: {dir: process.env.RADIOATELIER_AGENT_DIR ?? '.'},
            preprocess: vitePreprocess(),
            adapter: adapter(),
            // Required for PostHog session replay to work correctly with SSR
            paths: {relative: false},
            version: {name: packageJson.version},
        }),
        cjsInterop({
            // Add broken npm packages here
            dependencies: ['@googlemaps/js-api-loader', '@mapbox/tiny-sdf'],
        }),
    ],
    test: {
        include: ['src/**/*.{test,spec}.{js,ts}'],
    },
    server: {
        host: true,
        allowedHosts: true,
        port: 5173,
        strictPort: true,
    },
});
