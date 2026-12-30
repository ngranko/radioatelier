import {execFileSync} from 'node:child_process';
import {repository} from './policy.mjs';
import {buildTools, verifyCheckout} from './template.mjs';

const {RAILWAY_PROJECT_ID: projectId, RAILWAY_ENVIRONMENT_ID: environmentId} = process.env;
if (!projectId || !environmentId) {
    throw new Error('Set RAILWAY_PROJECT_ID and RAILWAY_ENVIRONMENT_ID in .env.local.');
}

function railway(args, json = false) {
    const target = ['--project', projectId, '--environment', environmentId];
    const command = ['sandbox', ...target, ...args];
    if (json) {
        return JSON.parse(execFileSync('railway', [...command, '--json'], {encoding: 'utf8'}));
    }
    execFileSync('railway', command, {stdio: 'inherit'});
}

const verify = `set -eu
docker run --rm --init --cap-drop=ALL --security-opt=no-new-privileges radioatelier-agent:local bash -ec '
    test "$(id -u)" != 0
    test ! -e /var/run/docker.sock
    test -z "$RAILWAY_TOKEN$GH_TOKEN$CLAUDE_CODE_OAUTH_TOKEN$CODEX_API_KEY"
    git clone --quiet --depth=1 --branch main https://github.com/${repository}.git .
    git log -1 --format=%h
    claude --version
    codex --version
    ${verifyCheckout}'`;

console.log('Preparing the Railway sandbox template...');
const template = railway(
    ['template', 'build', '--name', 'radioatelier', '--command', buildTools.trimEnd(), '--wait'],
    true,
);
const vm = railway(['create', '--template', template.id, '--idle-timeout-minutes', '5'], true);
try {
    railway(['exec', '--id', vm.id, '--timeout', '360', '--', 'bash', '-ec', verify]);
} finally {
    railway(['destroy', '--id', vm.id]);
}
