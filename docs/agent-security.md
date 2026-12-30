# Agent workspaces

## Interactive work

Run `bun run agent:sandbox` from a trusted checkout with Docker running. Type checks and unit tests need no app credentials. Configure the [agent files](testing.md#agent-development) for live development and browser tests. This opens a shell in a separate clone. Start `codex` or `claude` there and authenticate inside the container. You can also run one command directly, for example `bun run agent:sandbox bun run agent:check`.

- The first launch copies committed `HEAD` into the Docker volume `radioatelier-workspace` on branch `agent/local`. Later launches reuse that clone. Fetch and merge changes inside it, then run `bun install --frozen-lockfile` after dependency changes. Set `AGENT_VOLUME` to another Docker volume name for an independent clone. Host edits and container edits stay separate.
- Run `bun run agent:dev` inside the shell and open [localhost:5174](http://localhost:5174) in a separate browser profile. Only one sandbox can publish that port at a time. Run `bun run test:e2e` to use the included Chromium.
- Only the workspace persists. To export work without GitHub credentials, stage the intended files inside the clone and exit. On the host, run `bash scripts/agent/sandbox.sh git diff --cached --binary HEAD > /tmp/agent.patch`. Review the patch before applying it.
- Rebuild the tools image with `sh scripts/agent/image.sh` after Dockerfile or Playwright version changes. This preserves the volume.

The interactive launcher uses Docker directly. If you already run an agent through Sandcastle, use the same `radioatelier-agent:local` image and run the checks inside its checkout. For live checks, mount the agent files read-only under `/home/agent/.config/radioatelier/agent/`. A T3 Code session opened on the Mac retains its host permissions. Keep personal GitHub admin credentials, provider profiles and the Docker socket outside the container.

The container runs as a non-root user with outbound network access. It can read the mounted development files and use their credentials. Read-only mounts protect the files against edits. The Clerk secret can administer **all users in the shared development instance**. The Convex key gives full access to the agent deployment, including its environment variables. Keep production credentials and private data out of both services.

## Railway sandboxes

Set `RAILWAY_PROJECT_ID` and `RAILWAY_ENVIRONMENT_ID` in `.env.local`, then run `bun run agent:railway` with the signed-in Railway CLI to test the public `main` branch in a disposable VM. The command prepares a cached template from the agent Dockerfile, checks the tool versions, runs type checks and unit tests, then destroys the VM. Local changes, GitHub credentials and model credentials stay out of this check. Railway bills for template creation and VM usage.

After a change to the Dockerfile or template, run this command before labeling an issue. The first preparation can take longer than the Railway SDK's five-minute wait. Later runs reuse the cached template.

The `issue-agent` Railway environment is empty apart from sandbox resources. Keep its network isolated. Store its ID as the `RAILWAY_ENVIRONMENT_ID` secret in the GitHub environment. To rotate the automation credential, create a Railway project token scoped to this environment and update `RAILWAY_TOKEN` in the [GitHub environment](https://github.com/ngranko/radioatelier/settings/environments). Revoke the old project token after replacing it. The CLI smoke test uses your local Railway login independently.

## Unattended GitHub issues

[Issue agent](../.github/workflows/issue-agent.yml) uses GitHub Actions to coordinate Railway sandboxes once the workflow is on `main`. Store the provider credential in the [`issue-agent` environment](https://github.com/ngranko/radioatelier/settings/environments), restricted to the `main` branch. Choose the provider using the [repository variable](https://github.com/ngranko/radioatelier/settings/variables/actions) `ISSUE_AGENT_PROVIDER`.

| Provider    | Actions secret            | `ISSUE_AGENT_PROVIDER` |
| ----------- | ------------------------- | ---------------------- |
| Codex       | `ISSUE_AGENT_CODEX_KEY`   | `codex`                |
| Claude Code | `CLAUDE_CODE_OAUTH_TOKEN` | `claude`               |

Set each provider's model and reasoning effort in [config.json](../.github/agent/config.json). Claude Code shares the subscription allowance with interactive sessions. To renew the [one-year OAuth token](https://code.claude.com/docs/en/authentication), run `claude setup-token` locally and replace the environment secret. Review paid usage credit settings if you want runs to stop at the plan limit. The runner requires OAuth for Claude and never falls back to an Anthropic API key.

Codex uses separate API billing. Only the selected credential goes to the sandbox. To pause new jobs, set the variable to `disabled`. Cancel running jobs separately in Actions.

1. Review the public issue title and body, including any instructions or links. Apply `agent:ready`. Only accounts whose numeric GitHub IDs appear in `ISSUE_AGENT_APPROVERS` (comma-separated, no spaces) can trigger the agent. The initial allowlist is `20342241`. Include the acceptance criteria in the issue body. The worker receives only the approved title and body.
2. The workflow rechecks the approved text, open state, label and active `main` update rule before starting Sandcastle. It skips existing PRs for `agent/issue-N`. To retry before a branch was pushed, review the issue and remove and reapply the label. If the branch was pushed but PR creation failed, inspect that branch and open the draft manually. Actions reruns are ignored.
3. Actions starts an isolated Railway VM with up to 4 vCPUs and 8 GB RAM and checks out the event commit. It rechecks approval before passing the job credentials. Sandcastle runs the agent inside a non-root Docker container with its own clone, without GitHub or Railway credentials or the Docker socket. The job allows 30 minutes for the worker and destroys the VM on exit. A five-minute idle timeout covers abandoned VMs.
4. The worker commits locally. Actions applies the patch to its Git index and checks that it matches the worker’s tree. It rejects oversized patches (about 6 MiB) and changes to [restricted paths](../.github/agent/publish.mjs), including dependency manifests, lockfiles, verification settings and existing tests. The agent can add new test files. Handle changes to protected files in a separate human-reviewed PR.
5. Before verification, Actions [checks for credentials](../.github/agent/disclosure.mjs) in changed filenames, complete staged files (including binaries), commit messages and PR text. A match stops the run before any push, without logging the match. The check covers configured values, common encodings and recognizable credential formats. It can miss disguised secrets and cannot prevent disclosure over the network.
6. A fresh container runs `bun run check` and `bun run test` on that tree without credentials. Actions rechecks the issue, pushes one commit to `agent/issue-N` and opens a draft against `main`. Only Actions holds the repository write token. The PR description comes from the agent's commit message and the pushed commit keeps its first line, both with mentions and issue references disabled. Review the diff and the tests before approving [GitHub's pending PR workflows](https://docs.github.com/en/actions/concepts/security/github_token). An administrator reviews and merges the PR.

Enable **Allow GitHub Actions to create and approve pull requests** in the repository's Actions settings. The [admin-only update rule](https://github.com/ngranko/radioatelier/settings/rules/30241981) protects `main`. Keep that rule active and update the ID in [the runner](../.github/agent/run.mjs) if replacing it.

By default, unattended work has no app credentials. To opt in to live tests, configure `ISSUE_AGENT_CONVEX_ENV` and `ISSUE_AGENT_CLERK_ENV` as `issue-agent` environment secrets with the corresponding development file contents. Optionally add `ISSUE_AGENT_MAPS_ENV` for live Maps. This grants the same service access described above to code running in the job. These tests use the already deployed backend. Changes to Convex functions need separate verification on a development deployment. Never supply a personal `.env.local`.

## One-time service review

When first configuring or replacing credentials, confirm that Clerk uses test keys, Convex targets the dedicated development deployment, and both Typesense keys are restricted to `radioatelier_agent`. Check Maps referrers, API restrictions and quotas for the browser and server keys. Keep Railway account credentials, Notion tokens and live PostHog settings out of the workspace. These checks are separate from routine `agent:check` and deployment.
