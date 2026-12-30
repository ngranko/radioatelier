import {readFileSync} from 'node:fs';

const dockerfile = readFileSync(new URL('../../docker/agent/Dockerfile', import.meta.url), 'utf8');

export const buildTools = `set -eu
install -m 755 "$(mise which node)" /usr/local/bin/node
npm install --prefix /usr/local --global bun@1.4.2
docker build -t radioatelier-agent:local - <<'DOCKERFILE'
${dockerfile}
DOCKERFILE
`;

export const verifyCheckout = `bun install --frozen-lockfile >/dev/null
    bun run check
    bun run test`;
