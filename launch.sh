#!/usr/bin/env sh
set -eu
cd "$(dirname "$0")"
command -v node >/dev/null 2>&1 || { echo "Node.js 22.13+ is required: https://nodejs.org"; exit 1; }
exec node launch.mjs "$@"
