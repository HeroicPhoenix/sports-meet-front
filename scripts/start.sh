#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .local
if [[ ! -d node_modules ]]; then npm ci; fi
exec npm run dev
