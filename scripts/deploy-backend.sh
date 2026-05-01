#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend/"
REMOTE_HOST="${REMOTE_HOST:-casagrandchennai-api}"
REMOTE_DIR="${REMOTE_DIR:-/var/www/casagrandchennai-api}"

if ! command -v rsync >/dev/null 2>&1; then
  echo "rsync is required but not installed."
  exit 1
fi

echo "Deploying backend to ${REMOTE_HOST}:${REMOTE_DIR}"

ssh "$REMOTE_HOST" "mkdir -p '$REMOTE_DIR'"

rsync -avz --delete \
  --exclude 'node_modules' \
  --exclude '.env' \
  --exclude '.env.*' \
  --exclude '.DS_Store' \
  "$BACKEND_DIR" "${REMOTE_HOST}:${REMOTE_DIR}/"

echo "Backend deploy completed."
