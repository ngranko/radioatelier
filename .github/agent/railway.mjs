import {readFileSync} from 'node:fs';
import {Sandbox} from 'railway';
import {IssueError, repository, selectWorkerEnv} from './policy.mjs';
import {preparePublication} from './publish.mjs';
import {buildTools, verifyCheckout} from './template.mjs';

const workspace = '/home/ubuntu/workspace';
const environmentId = process.env.RAILWAY_ENVIRONMENT_ID;

async function createSandbox() {
    if (!process.env.RAILWAY_TOKEN) {
        throw new IssueError('Missing issue-agent Railway project token.');
    }
    if (!environmentId) {
        throw new IssueError('Missing issue-agent Railway environment ID.');
    }
    const template = Sandbox.template().run(buildTools.trimEnd());
    return Sandbox.create(template, {
        environmentId,
        resources: {cpu: 4, memoryGB: 8},
        networkIsolation: 'ISOLATED',
        destroyAfterIdleMinutes: 5,
    });
}

async function execute(vm, command, options = {}) {
    const result = await vm.exec(command, {timeoutSec: 180, ephemeral: true, ...options});
    if (result.exitCode !== 0 || result.timedOut || result.truncated) {
        throw new IssueError('Railway sandbox command failed or timed out.');
    }
    return result.stdout;
}

async function prepareWorker(vm, revision) {
    if (
        vm.environmentId !== environmentId ||
        vm.networkIsolation !== 'ISOLATED' ||
        vm.domains.length
    ) {
        throw new IssueError('Unexpected Railway sandbox scope.');
    }
    if (!/^[0-9a-f]{40}$/.test(revision)) {
        throw new IssueError('Expected a full Git commit SHA.');
    }
    await execute(
        vm,
        `set -eu
        mkdir /opt/runner
        docker image inspect radioatelier-agent:local >/dev/null
        chgrp ubuntu /var/run/docker.sock
        chmod 660 /var/run/docker.sock
        runuser -u ubuntu -- git init -q ${workspace}
        cd ${workspace}
        runuser -u ubuntu -- git remote add origin https://github.com/${repository}.git
        runuser -u ubuntu -- git fetch -q --depth=1 origin ${revision}
        runuser -u ubuntu -- git checkout -q --detach FETCH_HEAD`,
    );
    for (const name of ['package.json', 'bun.lock', 'config.json', 'worker.mjs', 'policy.mjs']) {
        await vm.files.write('/opt/runner/' + name, readFileSync(new URL(name, import.meta.url)));
    }
    await execute(vm, 'bun install --cwd /opt/runner --frozen-lockfile --ignore-scripts');
}

async function startWorker(vm, {number, title, body}, env) {
    await vm.files.write('/opt/runner/issue.json', JSON.stringify({number, title, body}));
    await execute(vm, 'runuser -u ubuntu -- node /opt/runner/worker.mjs', {
        env,
        cwd: workspace,
        captureOutput: false,
        timeoutSec: 1800,
    });
}

function readSummary(vm, revision) {
    // GitHub rejects PR bodies over 65,536 characters, which would strand the pushed branch.
    return execute(
        vm,
        `runuser -u ubuntu -- git log --reverse --format=%B ${revision}..HEAD | head -c 20000`,
        {cwd: workspace},
    );
}

async function collectChanges(vm, revision) {
    const git = 'runuser -u ubuntu -- git';
    const tree = (await execute(vm, `${git} rev-parse HEAD^{tree}`, {cwd: workspace})).trim();
    if (!/^[0-9a-f]{40}$/.test(tree)) {
        throw new IssueError('Invalid worker tree.');
    }
    const diff = await execute(
        vm,
        `${git} diff --binary --no-renames ${revision} ${tree} | base64 -w0`,
        {cwd: workspace, maxOutputBytes: 8 * 1024 * 1024},
    );
    if (!diff) {
        throw new IssueError('Agent did not commit any changes.');
    }
    const summary = await readSummary(vm, revision);
    return {tree, patch: Buffer.from(diff, 'base64'), summary};
}

async function verifyChanges(vm, tree) {
    await execute(
        vm,
        `runuser -u ubuntu -- git archive ${tree} | docker run --rm -i --init --cap-drop=ALL \
        --security-opt=no-new-privileges radioatelier-agent:local bash -ec '
        tar -xf -
        ${verifyCheckout}'`,
        {cwd: workspace, captureOutput: false, timeoutSec: 360},
    );
}

export async function runOnRailway(issue, check) {
    const env = selectWorkerEnv(process.env);
    const vm = await createSandbox();
    try {
        await prepareWorker(vm, process.env.GITHUB_SHA);
        // Cold template creation can take minutes. Recheck before sending secrets.
        if (!(await check())) {
            return;
        }
        await startWorker(vm, issue, env);
        const changes = await collectChanges(vm, process.env.GITHUB_SHA);
        const publication = preparePublication(changes, issue);
        await verifyChanges(vm, publication.tree);
        return publication;
    } finally {
        await vm.destroy();
    }
}
