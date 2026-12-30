/// <reference types="svelte-clerk/env" />

// See https://kit.svelte.dev/docs/types#app
// for information about these interfaces
declare global {
    /** `package.json` version + short commit SHA, baked in at Vite build time. */
    const __APP_SERVICE_VERSION__: string;
    const __AGENT__: boolean;

    namespace App {
        // interface Error {}
        // interface Locals {}
        // interface PageData {}
        // interface PageState {}
        // interface Platform {}
    }
}

export {};
