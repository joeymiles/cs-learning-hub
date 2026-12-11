#!/usr/bin/env bash
# The build is tooling/build.cjs, which runs the same on Windows, macOS and Linux. This file is kept for habit.
set -euo pipefail
cd "$(dirname "$0")/.."
node tooling/build.cjs "$@"
