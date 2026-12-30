#!/bin/bash
set -euo pipefail

image=radioatelier-agent:local
home=/home/agent
config=.config/radioatelier/agent
volume=${AGENT_VOLUME:-radioatelier-workspace}
docker image inspect "$image" >/dev/null 2>&1 || sh scripts/agent/image.sh
options=(--rm --init --cap-drop=ALL --security-opt=no-new-privileges --pids-limit=512
    --mount "type=volume,source=$volume,target=$home/workspace")

# Keep the clone and its Git metadata off the host filesystem.
if ! docker run "${options[@]}" "$image" test -d .git; then
    git bundle create - HEAD | docker run -i "${options[@]}" "$image" bash -ec '
        cat >/tmp/project.bundle
        git clone -q /tmp/project.bundle .
        git remote set-url origin https://github.com/ngranko/radioatelier.git
        git switch -c agent/local'
fi
if ! docker run "${options[@]}" "$image" test -x node_modules/.bin/vite; then
    docker run "${options[@]}" "$image" bun install --frozen-lockfile >&2
fi

if [[ -f "$HOME/$config/clerk.env" || -f "$HOME/$config/convex.env" ]]; then
    for name in clerk convex maps; do
        file="$HOME/$config/$name.env"
        if [[ "$name" == maps && ! -f "$file" ]]; then continue; fi
        [[ -f "$file" && ! -L "$file" ]] || { echo "Check $name.env" >&2; exit 1; }
        options+=(--mount "type=bind,source=$file,target=$home/$config/$name.env,readonly")
    done
fi
if [[ -t 0 && -t 1 ]]; then options+=(-it); fi
if [[ $# == 0 ]]; then set -- bash; fi
exec docker run "${options[@]}" -p 127.0.0.1:5174:5174 -e AGENT_CONTAINER=1 "$image" "$@"
