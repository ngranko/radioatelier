import assert from 'node:assert/strict';
import {test} from 'node:test';
import {approveIssue, selectWorkerEnv, verifyCurrentIssue} from './policy.mjs';

const env = {
    GITHUB_ACTIONS: 'true',
    GITHUB_RUN_ATTEMPT: '1',
    GITHUB_EVENT_NAME: 'issues',
    GITHUB_ACTOR_ID: '42',
    APPROVERS: '15,42',
};
const event = {
    action: 'labeled',
    repository: {full_name: 'ngranko/radioatelier', default_branch: 'main'},
    sender: {type: 'User', id: 42},
    label: {name: 'agent:ready'},
    issue: {number: 7, state: 'open', title: 'Search', body: 'Steps', user: {id: 77}},
};

test('an approved labeler can start work on a public submission', () => {
    assert.equal(approveIssue(event, env), 'agent/issue-7');
    verifyCurrentIssue(event.issue, {...event.issue, labels: [event.label]});
});

test('rejects other events, forks, closed issues and bots', () => {
    for (const change of [
        {action: 'opened'},
        {repository: {...event.repository, full_name: 'other/radioatelier'}},
        {repository: {...event.repository, default_branch: 'other'}},
        {label: {name: 'agent:ready-later'}},
        {issue: {...event.issue, state: 'closed'}},
        {sender: {id: 42, type: 'Bot'}},
    ]) {
        assert.throws(() => approveIssue({...event, ...change}, env), /Unapproved/);
    }
});

test('requires a first run and an exact match for both the actor and labeler', () => {
    for (const change of [
        {GITHUB_RUN_ATTEMPT: '2'},
        {GITHUB_EVENT_NAME: 'issue_comment'},
        {GITHUB_ACTOR_ID: '15'},
        {APPROVERS: undefined},
        {APPROVERS: '142,420'},
    ]) {
        assert.throws(() => approveIssue(event, {...env, ...change}), /Unapproved/);
    }
});

test('rejects an edited, closed or unlabeled issue before sending it to the provider', () => {
    const current = {...event.issue, labels: [event.label]};
    for (const change of [{title: 'New'}, {body: null}, {state: 'closed'}, {labels: []}]) {
        assert.throws(() => verifyCurrentIssue(event.issue, {...current, ...change}), /changed/);
    }
});

test('keeps GitHub, Railway, host and alternate provider credentials out of the worker', () => {
    const secrets = {
        GH_TOKEN: 'job',
        CLAUDE_CODE_OAUTH_TOKEN: 'subscription',
        ANTHROPIC_API_KEY: 'unused',
        CODEX_API_KEY: 'api',
        RAILWAY_TOKEN: 'coordinator',
        GITHUB_EVENT_PATH: '/private',
    };
    for (const [provider, key] of [
        ['claude', 'CLAUDE_CODE_OAUTH_TOKEN'],
        ['codex', 'CODEX_API_KEY'],
    ]) {
        const input = {...secrets, PROVIDER: provider};
        assert.deepEqual(selectWorkerEnv(input), {
            PROVIDER: provider,
            [key]: secrets[key],
        });
        assert.throws(() => selectWorkerEnv({...input, [key]: ''}), /credential/);
    }
    assert.throws(() => selectWorkerEnv({...secrets, PROVIDER: 'disabled'}), /credential/);
});

test('requires a complete live-test configuration before handing out app credentials', () => {
    const env = {PROVIDER: 'claude', CLAUDE_CODE_OAUTH_TOKEN: 'token'};
    const files = {ISSUE_AGENT_CONVEX_ENV: 'dev', ISSUE_AGENT_CLERK_ENV: 'test'};
    assert.deepEqual(selectWorkerEnv({...env, ...files}), {...env, ...files});
    for (const key of [...Object.keys(files), 'ISSUE_AGENT_MAPS_ENV']) {
        assert.throws(() => selectWorkerEnv({...env, [key]: 'partial'}), /both/);
    }
});
