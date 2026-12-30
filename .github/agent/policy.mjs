export const repository = 'ngranko/radioatelier';
const label = 'agent:ready';
const botEmail = '41898282+github-actions[bot]@users.noreply.github.com';
export const botIdentity = {
    GIT_AUTHOR_NAME: 'github-actions[bot]',
    GIT_AUTHOR_EMAIL: botEmail,
    GIT_COMMITTER_NAME: 'github-actions[bot]',
    GIT_COMMITTER_EMAIL: botEmail,
};

export class IssueError extends Error {}

export function approveIssue(event, env) {
    const {sender, issue} = event;
    if (
        env.GITHUB_ACTIONS !== 'true' ||
        env.GITHUB_RUN_ATTEMPT !== '1' ||
        env.GITHUB_EVENT_NAME !== 'issues' ||
        event.action !== 'labeled' ||
        event.repository.full_name !== repository ||
        event.repository.default_branch !== 'main' ||
        event.label.name !== label ||
        issue.state !== 'open' ||
        !Number.isSafeInteger(issue.number) ||
        sender.type !== 'User' ||
        String(sender.id) !== env.GITHUB_ACTOR_ID ||
        !env.APPROVERS?.split(',').includes(String(sender.id))
    ) {
        throw new IssueError('Unapproved issue event');
    }
    return `agent/issue-${issue.number}`;
}

export function verifyCurrentIssue(approved, current) {
    if (
        current.state !== 'open' ||
        current.title !== approved.title ||
        current.body !== approved.body ||
        !current.labels.some(entry => entry.name === label)
    ) {
        throw new IssueError('Issue changed after approval. Review and reapply the label.');
    }
}

export function selectWorkerEnv(env) {
    const {PROVIDER} = env;
    const token = PROVIDER === 'codex' ? 'CODEX_API_KEY' : 'CLAUDE_CODE_OAUTH_TOKEN';
    if (!['codex', 'claude'].includes(PROVIDER) || !env[token]) {
        throw new IssueError('Missing selected agent credential.');
    }
    const result = {PROVIDER, [token]: env[token]};
    const {
        ISSUE_AGENT_CONVEX_ENV: convex,
        ISSUE_AGENT_CLERK_ENV: clerk,
        ISSUE_AGENT_MAPS_ENV: maps,
    } = env;
    const wantsLiveTests = convex || clerk || maps;
    const canRunLiveTests = convex && clerk;
    if (wantsLiveTests && !canRunLiveTests) {
        throw new IssueError('Live tests require both Convex and Clerk settings.');
    }
    for (const key of ['ISSUE_AGENT_CONVEX_ENV', 'ISSUE_AGENT_CLERK_ENV', 'ISSUE_AGENT_MAPS_ENV']) {
        if (env[key]) {
            result[key] = env[key];
        }
    }
    return result;
}
