#!/usr/bin/env bash
# Rebuild the static site in docs/ from the same lesson sources and question bank as the desktop app.
# Run locally. GitHub Pages can publish the committed docs/ folder; this does not use GitHub Actions.
set -euo pipefail
cd "$(dirname "$0")/.."
bash tooling/build.sh
mkdir -p docs
cp app/static/app.js docs/app.js
cp app/static/app.css docs/app.css
cp app/static/icon.png docs/icon.png
cp app/static/icon.ico docs/favicon.ico
cp app/content/questions.json docs/questions.json
cp tooling/web/index.html docs/index.html
cp tooling/web/web.css docs/web.css
: > docs/.nojekyll
echo "built docs/ (app.js $(wc -c < docs/app.js) bytes, questions.json $(wc -c < docs/questions.json) bytes)"
