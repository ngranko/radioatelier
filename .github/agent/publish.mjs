import {execFileSync} from 'node:child_process';
import {createDisclosureCheck} from './disclosure.mjs';
import {botIdentity, IssueError} from './policy.mjs';

const restricted = [
    '.github',
    '.claude',
    '.codex',
    'docker',
    'scripts/agent',
    'AGENTS.md',
    'CLAUDE.md',
    'tests/e2e/environment.ts',
    'tests/e2e/fixtures.ts',
];

function isRestricted(file, status) {
    const name = file.split('/').at(-1);
    return (
        restricted.some(path => file === path || file.startsWith(path + '/')) ||
        /(^|\/)(node_modules|\.svelte-kit)(\/|$)/.test(file) ||
        /^(\.gitmodules|\.gitattributes|\.env(\..*)?|.*\.env)$/.test(name) ||
        /^(package(-lock)?\.json|bun\.lockb?|bunfig\.toml|\.npmrc|yarn\.lock|pnpm-lock\.yaml)$/.test(
            name,
        ) ||
        /^(vite|vitest|svelte|playwright)\.config\./.test(name) ||
        /^(ts|js)config(\..*)?\.json$/.test(name) ||
        (status !== 'A' && /\.(test|spec)\.[^.]+$/.test(name))
    );
}

function checkStagedFiles(git, check) {
    const files = git('diff', '--cached', '--no-renames', '--name-status', '-z').split('\0');
    if (!files[0]) {
        throw new IssueError('Empty patch.');
    }
    for (let i = 0; i < files.length - 1; i += 2) {
        const status = files[i];
        const file = files[i + 1];
        if (isRestricted(file, status)) {
            throw new IssueError('Changes to restricted files.');
        }
        check(file);
        if (status !== 'D') {
            // Binary patches and deltas can hide the actual bytes that would become public.
            check(git('cat-file', 'blob', ':0:' + file));
        }
    }
}

function stagePatch({patch, tree}, cwd, check) {
    // Keep untrusted files out of the coordinator's working tree, including its loaded scripts.
    const options = {cwd, stdio: 'pipe', encoding: 'utf8', maxBuffer: 8 * 1024 * 1024};
    const git = (...args) => execFileSync('git', args, options);
    execFileSync('git', ['apply', '--cached'], {...options, input: patch});
    if (git('write-tree').trim() !== tree) {
        throw new IssueError('Patch does not match the worker tree.');
    }
    checkStagedFiles(git, check);
}

function disableReferences(summary) {
    // The agent's text must not notify people or close other issues when the PR merges.
    return summary.trim().replace(/@|(?:#|\bGH-|\/issues\/)(?=\d)/gi, '$&\u200b');
}

export function composeCommitMessage(summary, number) {
    const [subject] = disableReferences(summary).split('\n');
    return `${subject}\n\nAddresses issue #${number}`;
}

export function composeDescription(summary, number) {
    return `Closes #${number}

${disableReferences(summary)}

---
Passed in a clean container: \`bun run check\` and \`bun run test\`.`;
}

export function preparePublication(changes, issue, cwd = process.cwd(), env = process.env) {
    const check = createDisclosureCheck(env);
    const {summary, tree} = changes;
    const message = composeCommitMessage(summary, issue.number);
    const title = `Address #${issue.number} – ${issue.title}`.slice(0, 250);
    const body = composeDescription(summary, issue.number);
    [summary, message, title, body].forEach(check);
    stagePatch(changes, cwd, check);
    return {tree, message, title, body};
}

export function pushChanges({tree, message}, branch) {
    const options = {encoding: 'utf8', stdio: 'pipe', env: {...process.env, ...botIdentity}};
    const args = ['commit-tree', tree, '-p', 'HEAD', '-m', message];
    const commit = execFileSync('git', args, options).trim();
    const ref = `${commit}:refs/heads/${branch}`;
    const helper = 'credential.helper=!gh auth git-credential';
    execFileSync('git', ['-c', helper, 'push', 'origin', ref], options);
}
