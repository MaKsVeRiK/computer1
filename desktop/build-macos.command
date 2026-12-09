#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
if ! command -v node >/dev/null || ! command -v npx >/dev/null; then
  echo 'Install Node.js 24 with npm first: https://nodejs.org/'
  read -r -p 'Press Enter to close.'
  exit 1
fi
export ELECTRON_CACHE="$PWD/.build-cache/electron"
export electron_config_cache="$ELECTRON_CACHE"
export ELECTRON_BUILDER_CACHE="$PWD/.build-cache/electron-builder"
export CSC_IDENTITY_AUTO_DISCOVERY=false
npx --yes pnpm@11.25.0 install --frozen-lockfile
npx --yes pnpm@11.25.0 run prepare:desktop
npx --yes pnpm@11.25.0 test
npx --yes pnpm@11.25.0 run build:mac
echo 'Build complete: Intel and Apple Silicon DMG/ZIP files are in release/.'
read -r -p 'Press Enter to close.'
