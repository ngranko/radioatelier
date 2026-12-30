FROM node:26.5-bookworm-slim

ENV PLAYWRIGHT_BROWSERS_PATH=/opt/browsers
RUN apt-get update && apt-get install -y --no-install-recommends git gh ripgrep ca-certificates \
    && npm install -g bun@1.4.2 @openai/codex@0.179.0 @anthropic-ai/claude-code@2.1.355 \
    && npx --yes playwright@1.66.1 install --with-deps chromium --no-shell \
    && rm -rf /var/lib/apt/lists/* /root/.npm

ARG AGENT_UID=1000
ARG AGENT_GID=1000
RUN userdel -r node && groupadd -o -g "$AGENT_GID" agent \
    && useradd --create-home --uid "$AGENT_UID" --gid "$AGENT_GID" --shell /bin/bash agent
USER agent
RUN mkdir -p /home/agent/.config/radioatelier/agent
WORKDIR /home/agent/workspace
CMD ["sleep", "infinity"]
