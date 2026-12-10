#!/usr/bin/env bash
# Rebuild app/static/app.js from app-src (type-check first). Dev-only; the shipped app needs no Node.
set -euo pipefail
cd "$(dirname "$0")/.."
python3 tooling/build_search_index.py
( cd app-src && ../tooling/node_modules/.bin/tsc -p tsconfig.json )
tooling/node_modules/.bin/esbuild app-src/shell/main.tsx --bundle --minify --format=iife --target=es2020 \
  --jsx=automatic --define:process.env.NODE_ENV='"production"' --define:__CSLH_VERSION__="\"$(tr -d '[:space:]' < app/VERSION)\"" --legal-comments=eof \
  --alias:react=./tooling/node_modules/react --alias:react-dom=./tooling/node_modules/react-dom \
  --outfile=app/static/app.js --log-level=warning
echo "built app/static/app.js ($(wc -c < app/static/app.js) bytes)"
node --check tooling/e2e.mjs      # the end-to-end suite must at least parse
python3 tooling/validate_questions.py
python3 tooling/validate_mindmap.py
python3 tooling/validate_glossary.py
python3 tooling/validate_data.py
