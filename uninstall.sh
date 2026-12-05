#!/usr/bin/env sh
set -e
DIR="$(cd "$(dirname "$0")" && pwd)"
node "$DIR/scripts/uninstall.mjs" "$@"
