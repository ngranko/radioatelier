#!/bin/sh
set -eu
# The non-root agent needs to read owner-only development files mounted from the host.
docker build --build-arg AGENT_UID="$(id -u)" --build-arg AGENT_GID="$(id -g)" \
    --tag radioatelier-agent:local docker/agent
