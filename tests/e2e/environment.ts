import {loadAgentApp} from '../../scripts/agent/environment';

export {getAccount, type Account} from '../../scripts/agent/environment';
const app = loadAgentApp();
export const mapsKey = app.PUBLIC_GOOGLE_MAPS_API_KEY;
export const publishableKey = app.PUBLIC_CLERK_PUBLISHABLE_KEY;
export const secretKey = app.CLERK_SECRET_KEY;
export const convexUrl = app.PUBLIC_CONVEX_URL;
