import {readFileSync} from 'node:fs';
import {approveIssue, IssueError, repository, verifyCurrentIssue} from './policy.mjs';
import {pushChanges} from './publish.mjs';
import {runOnRailway} from './railway.mjs';

async function github(path, body) {
    const response = await fetch(`https://api.github.com/repos/${repository}/${path}`, {
        method: body ? 'POST' : 'GET',
        headers: {
            authorization: `Bearer ${process.env.GH_TOKEN}`,
            'content-type': 'application/json',
        },
        body: JSON.stringify(body),
        redirect: 'error',
    });
    if (!response.ok) {
        throw new IssueError(`GitHub returned ${response.status} for ${path}`);
    }
    return response.json();
}

async function needsWork(issue, branch) {
    if ((await github(`pulls?state=all&head=ngranko:${branch}&base=main`)).length) {
        return false;
    }
    const rules = await github('rules/branches/main');
    if (!rules.some(rule => rule.type === 'update' && rule.ruleset_id === 30241981)) {
        throw new IssueError('Missing admin-only rule on main');
    }
    verifyCurrentIssue(issue, await github(`issues/${issue.number}`));
    return true;
}

async function main() {
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
    const branch = approveIssue(event, process.env);
    const {issue} = event;
    const check = () => needsWork(issue, branch);
    if (!(await check())) {
        return;
    }
    const publication = await runOnRailway(issue, check);
    if (!publication || !(await check())) {
        return;
    }

    pushChanges(publication, branch);
    console.log(`Pushed ${branch}. Opening a draft PR.`);
    const pr = await github('pulls', {
        title: publication.title,
        head: branch,
        base: 'main',
        draft: true,
        body: publication.body,
    });
    console.log(`Draft PR #${pr.number} is ready for human review.`);
}

main().catch(error => {
    // Raw SDK errors may contain model output or credentials in public Actions logs.
    console.error(
        error instanceof IssueError ? error.message : 'Issue agent failed during execution.',
    );
    process.exitCode = 1;
});
