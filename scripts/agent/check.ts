import {samples} from '../../src/convex/helpers/agentSamples';
import {runConvex, verifyAgentTarget, waitForTypesense} from './convex';
import {loadAgentApp, getAccount} from './environment';

function checkBackendSettings() {
    verifyAgentTarget();
    const names = new Set(runConvex('env', 'list', '--names-only').split(/\s+/));
    const required = [
        'CLERK_JWT_ISSUER_DOMAIN',
        'CLERK_WEBHOOK_SECRET',
        'GOOGLE_API_KEY',
        'TYPESENSE_URL',
        'TYPESENSE_COLLECTION',
        'TYPESENSE_SEARCH_KEY',
        'TYPESENSE_SYNC_KEY',
    ];
    const missing = required.filter(name => !names.has(name));
    if (missing.length) {
        throw new Error(`Missing Convex settings: ${missing.join(', ')}`);
    }
    console.log('Agent deployment reachable, seed users match and backend settings present');
}

function checkSyncedUsers() {
    const accounts = [getAccount('Alice'), getAccount('Bob')];
    const ids = accounts.map(account => account.id);
    const query = `return await Promise.all(${JSON.stringify(ids)}.map(async id => {
        const user = await ctx.db.query("users")
            .withIndex("byExternalIdIsDeleted", q => q.eq("externalId", id).eq("isDeleted", false))
            .unique();
        return user?.email ?? null;
    }))`;
    const emails: (string | null)[] = JSON.parse(runConvex('run', '--inline-query', query));
    if (accounts.some((account, i) => account.email !== emails[i])) {
        throw new Error('Check Clerk webhook deliveries and the two agent user records');
    }
    console.log('Alice and Bob have matching active Convex records');
}

function checkSamples() {
    const aliases = samples.map(sample => sample.alias);
    const query = `return await Promise.all(${JSON.stringify(aliases)}.map(async alias =>
        !!(await ctx.db.query("objects").withIndex("byMysqlId", q => q.eq("mysqlId", alias)).unique())))`;
    const present: boolean[] = JSON.parse(runConvex('run', '--inline-query', query));
    const missing = aliases.filter((_, i) => !present[i]);
    if (missing.length) {
        throw new Error(`Missing samples: ${missing.join(', ')}. Run bun run agent:seed`);
    }
    console.log('All six archive samples present');
}

const app = loadAgentApp();
console.log(app.PUBLIC_GOOGLE_MAPS_API_KEY ? 'Live Maps configured' : 'Skipping live Maps');
checkBackendSettings();
checkSyncedUsers();
checkSamples();
await waitForTypesense();
console.log('Typesense ready');
