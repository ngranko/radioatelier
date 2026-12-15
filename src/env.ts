import {defineEnvVars} from '@sveltejs/kit/env';
import {clerkEnvVars} from 'svelte-clerk/env';

export const variables = defineEnvVars({
    ...clerkEnvVars(),
    PUBLIC_POSTHOG_HOST: {public: true, static: true},
    PUBLIC_POSTHOG_PROJECT_TOKEN: {public: true, static: true},
    PUBLIC_CONVEX_URL: {public: true, static: true},
    PUBLIC_GOOGLE_MAPS_API_KEY: {public: true, static: true},
    PUBLIC_GOOGLE_MAPS_MAP_ID: {public: true, static: true},
});
