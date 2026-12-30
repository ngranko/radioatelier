import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {composeCommitMessage, composeDescription, preparePublication} from './publish.mjs';

const issue = {number: 7, title: 'Search'};

function prepareCheckout(t) {
    const cwd = mkdtempSync(join(tmpdir(), 'issue-patch-'));
    t.after(() => rmSync(cwd, {force: true, recursive: true}));
    const git = (...args) => execFileSync('git', args, {cwd});
    git('init', '-q');
    mkdirSync(join(cwd, '.github'));
    writeFileSync(join(cwd, '.github/policy'), 'original');
    writeFileSync(join(cwd, 'search.test.ts'), 'original test');
    git('add', '.');
    git('-c', 'user.name=Test', '-c', 'user.email=test@example.com', 'commit', '-qm', 'base');
    return {cwd, git};
}

function collectChanges({git}) {
    git('add', '-A');
    const tree = git('write-tree').toString().trim();
    const patch = git('diff', '--binary', '--cached');
    git('restore', '--staged', '--worktree', '.');
    return {tree, patch, summary: 'Improve search'};
}

test('accepts a new test and binary without writing agent code to the checkout', t => {
    const repo = prepareCheckout(t);
    writeFileSync(join(repo.cwd, 'image.png'), Buffer.from([0, 255, 254]));
    writeFileSync(join(repo.cwd, 'new.test.ts'), 'new regression test');
    const changes = collectChanges(repo);
    preparePublication(changes, issue, repo.cwd, {});
    assert.deepEqual(repo.git('show', ':image.png'), Buffer.from([0, 255, 254]));
    assert.equal(existsSync(join(repo.cwd, 'image.png')), false);
});

test('rejects a patch that differs from the worker tree', t => {
    const repo = prepareCheckout(t);
    writeFileSync(join(repo.cwd, 'app.ts'), 'change');
    const changes = collectChanges(repo);
    assert.throws(
        () => preparePublication({...changes, tree: 'different'}, issue, repo.cwd, {}),
        /worker tree/,
    );
});

test('cannot bypass protected paths by moving a file', t => {
    const repo = prepareCheckout(t);
    repo.git('mv', '.github/policy', 'app.ts');
    assert.throws(
        () => preparePublication(collectChanges(repo), issue, repo.cwd, {}),
        /restricted/,
    );
});

test('protects the verification commands, dependency inputs and existing tests', t => {
    const repo = prepareCheckout(t);
    for (const file of [
        'package.json',
        'bun.lock',
        'bunfig.toml',
        'vite.config.js',
        'tsconfig.json',
        'search.test.ts',
    ]) {
        writeFileSync(join(repo.cwd, file), 'changed');
        const changes = collectChanges(repo);
        assert.throws(() => preparePublication(changes, issue, repo.cwd, {}), /restricted/, file);
        repo.git('reset', '-q', 'HEAD');
    }
});

test('checks the actual staged binary for individual credentials from mounted files', t => {
    const repo = prepareCheckout(t);
    const env = {
        ISSUE_AGENT_CLERK_ENV:
            'CLERK_ALICE_PASSWORD="sensitive #value"\nCLERK_BOB_PASSWORD=another',
    };
    writeFileSync(join(repo.cwd, 'image.png'), '\0sensitive #value');
    const changes = collectChanges(repo);
    assert.throws(() => preparePublication(changes, issue, repo.cwd, env), /credential/);
});

test('blocks credentials in public text and filenames without disclosing the match', t => {
    const repo = prepareCheckout(t);
    const env = {CODEX_API_KEY: 'opaque-provider-credential'};
    writeFileSync(join(repo.cwd, 'app.ts'), 'change');
    const changes = collectChanges(repo);
    const reject = (candidate, target = issue) => {
        assert.throws(() => preparePublication(candidate, target, repo.cwd, env), {
            message: 'Possible credential in agent output. Publication blocked.',
        });
        repo.git('reset', '-q', 'HEAD');
    };
    reject({...changes, summary: 'Fix search\n\n' + env.CODEX_API_KEY});
    reject({...changes, summary: Buffer.from(env.CODEX_API_KEY).toString('base64')});
    reject({...changes, summary: '-----BEGIN PRIVATE KEY-----'});
    reject(changes, {...issue, title: env.CODEX_API_KEY});
    writeFileSync(join(repo.cwd, env.CODEX_API_KEY), 'change');
    reject(collectChanges(repo));
});

test('describes the work without letting it ping people or close other issues', () => {
    const summary =
        'Fix search\n\nFixes #8, closes GH-9 and https://github.com/o/r/issues/10. cc @someone';
    const body = composeDescription(summary, 7);
    assert.match(body, /^Closes #7\n\nFix search\n/);
    assert.doesNotMatch(body, /#8|GH-9|issues\/10|@someone/);
});

test('keeps only the one-line summary in the git history', () => {
    const message = composeCommitMessage('Fix search, closes #8\n\nLong explanation', 7);
    assert.match(message, /^Fix search, closes #\u200b8\n\nAddresses issue #7$/);
});
