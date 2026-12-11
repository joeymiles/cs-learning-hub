#!/usr/bin/env bash
# Rebuild the app and the web copy in docs/ (GitHub Pages publishes the committed docs/ folder; no GitHub Actions).
# The build is tooling/build.cjs --web. This file is kept for habit.
set -euo pipefail
cd "$(dirname "$0")/.."
node tooling/build.cjs --web
