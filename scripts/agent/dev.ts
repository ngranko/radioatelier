import {createServer} from 'vite';
import {agentDir, agentOrigin, loadAgentApp} from './environment.ts';

const app = loadAgentApp();
const {hostname, port} = new URL(agentOrigin);
Object.assign(process.env, app, {RADIOATELIER_AGENT_DIR: agentDir});
console.log(`Agent frontend → ${app.PUBLIC_CONVEX_URL}`);

const vite = await createServer({
    envDir: agentDir,
    server: {
        host: process.env.AGENT_CONTAINER === '1' ? '0.0.0.0' : hostname,
        port: Number(port),
        strictPort: true,
        allowedHosts: [],
    },
    plugins: [
        {
            name: 'agent-server',
            configureServer(server) {
                // The app normally proxies browser analytics to a fixed external host.
                server.middlewares.use('/ingest', (_req, res) => res.end('{}'));
                server.middlewares.use('/__agent.json', (_req, res) => {
                    res.setHeader('Content-Type', 'application/json');
                    res.setHeader('Cache-Control', 'no-store');
                    res.end(
                        JSON.stringify({
                            convexUrl: app.PUBLIC_CONVEX_URL,
                            clerkPublishableKey: app.PUBLIC_CLERK_PUBLISHABLE_KEY,
                        }),
                    );
                });
            },
        },
    ],
});
await vite.listen();
vite.printUrls();
