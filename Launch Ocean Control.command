#!/bin/zsh
set -e
cd "$(dirname "$0")"
NODE=$(command -v node || true)
[[ -n "$NODE" ]] || NODE=/opt/homebrew/bin/node
if [[ ! -x "$NODE" ]]; then echo 'Install Node.js 22.13+ from https://nodejs.org'; read -k 1; exit 1; fi
exec "$NODE" launch.mjs "$@"
