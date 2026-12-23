/* One command to build the app. It needs Node and Python on the path and runs the same on Windows, macOS and Linux.

     node tooling/build.cjs          the desktop bundle (app/static/app.js) and every check
     node tooling/build.cjs --web    the same, and then the web copy in docs/

   The steps run in this order and the first failure stops the build. Every check comes before the bundle is
   written, so a failed check leaves the old app/static/app.js in place:
     1. tooling/build_search_index.py writes the generated data files in app-src/shell/
     2. TypeScript checks app-src/ (no output; esbuild makes the bundle)
     3. the end-to-end script must at least parse, and the five validators must pass
     4. the text version of the web copy must still build (tooling/build_text.cjs --check)
     5. with --web only: README.md and the top of docs/LESSON-CHANGELOG.md must name the version in app/VERSION,
        and tooling/web/index.html must be a page the build can fill in
     6. esbuild bundles app-src/shell/main.tsx into app/static/app.js, with the version from app/VERSION
   With --web, after the bundle:
     7. app.js, app.css, the icons, the question bank and web.css are copied to docs/ (and docs/.nojekyll is written)
     8. docs/index.html is written from tooling/web/index.html with the version in the addresses of its files, so a
        browser that has an older copy fetches the new one
     9. tooling/build_text.cjs writes docs/text/ and docs/llms.txt

   Generated files, never edited by hand: app/static/app.js, everything this script puts in docs/, and
   app-src/shell/searchdata.ts, lessonmapdata.ts and qidmap.ts. */
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const WEB = process.argv.includes("--web");
const at = (...parts) => path.join(ROOT, ...parts);
const MODULES = at("tooling", "node_modules");

/** Run a program in the repository folder; stop the build if it fails. */
function run(what, program, args) {
  console.log(`\n== ${what}`);
  const r = spawnSync(program, args, { cwd: ROOT, stdio: "inherit" });
  if (r.error) fail(`${what}: could not start ${program} (${r.error.message})`);
  if (r.status !== 0) fail(`${what}: failed with exit code ${r.status}`);
}
function fail(message) {
  console.error(`\nBUILD FAILED. ${message}`);
  process.exit(1);
}
/** Python is "python3" on most systems and "python" on Windows. */
function findPython() {
  for (const name of ["python3", "python"]) {
    const r = spawnSync(name, ["--version"], { stdio: "ignore" });
    if (!r.error && r.status === 0) return name;
  }
  return fail("Python was not found (tried python3 and python).");
}
const node = (what, script, ...args) => run(what, process.execPath, [script, ...args]);
const copy = (from, to) => fs.copyFileSync(at(...from), at(...to));

const python = findPython();
const version = fs.readFileSync(at("app", "VERSION"), "utf8").trim();
if (!/^\d+\.\d+\.\d+$/.test(version)) fail(`app/VERSION holds "${version}", not a version like 1.2.3.`);

run("1. generated data files", python, ["tooling/build_search_index.py"]);
node("2. type check", path.join(MODULES, "typescript", "bin", "tsc"), "-p", "app-src/tsconfig.json");

node("3a. the end-to-end script parses", "--check", "tooling/e2e.mjs");
for (const name of ["validate_questions", "validate_mindmap", "validate_glossary", "validate_data"]) run(`3b. ${name}`, python, [`tooling/${name}.py`]);
node("3b. validate_words", "tooling/validate_words.cjs");
node("4. the text version still builds", "tooling/build_text.cjs", "--check");

if (WEB) {
  console.log("\n== 5. one version everywhere");
  // The web copy is a release. It must not go out while the three places that name the version disagree.
  const said = (file, pattern) => { const m = pattern.exec(fs.readFileSync(at(...file), "utf8")); return m ? m[1] : "none"; };
  const inReadme = said(["README.md"], /^Version: see `app\/VERSION` \((\d+\.\d+\.\d+)\)/m);
  const inLog = said(["docs", "LESSON-CHANGELOG.md"], /^## .*\bversion (\d+\.\d+\.\d+)/m);
  if (inReadme !== version) fail(`app/VERSION is ${version} but the version line in README.md says ${inReadme}.`);
  if (inLog !== version) fail(`app/VERSION is ${version} but the newest entry in docs/LESSON-CHANGELOG.md is for ${inLog}.`);
  console.log(`README.md and docs/LESSON-CHANGELOG.md both name ${version}`);
  // The page of the web copy is written in step 8, after the bundle. What can be wrong with its source is checked here.
  const page = fs.readFileSync(at("tooling", "web", "index.html"), "utf8");
  if (!page.includes("{{version}}")) fail("tooling/web/index.html has no {{version}} to fill in.");
  if (!/^<!doctype html>\n/i.test(page)) fail("tooling/web/index.html must start with the doctype line.");
}

console.log("\n== 6. bundle");
require(path.join(MODULES, "esbuild")).buildSync({
  absWorkingDir: ROOT, entryPoints: ["app-src/shell/main.tsx"], outfile: "app/static/app.js",
  bundle: true, minify: true, format: "iife", target: "es2020", jsx: "automatic", legalComments: "eof", logLevel: "warning",
  define: { "process.env.NODE_ENV": '"production"', __CSLH_VERSION__: JSON.stringify(version) },
  alias: { react: path.join(MODULES, "react"), "react-dom": path.join(MODULES, "react-dom") },
  // the first thing a reader of the generated file sees
  banner: { js: `/* CS Learning Hub ${version}. Generated from app-src/ by tooling/build.cjs. Do not edit: change the sources and build again. */` },
});
console.log(`app/static/app.js: ${fs.statSync(at("app", "static", "app.js")).size} bytes, version ${version}`);

if (WEB) {
  console.log("\n== 7. copies for docs/");
  fs.mkdirSync(at("docs"), { recursive: true });
  copy(["app", "static", "app.js"], ["docs", "app.js"]);
  copy(["app", "static", "app.css"], ["docs", "app.css"]);
  copy(["app", "static", "icon.png"], ["docs", "icon.png"]);
  copy(["app", "static", "icon.ico"], ["docs", "favicon.ico"]);
  copy(["app", "content", "questions.json"], ["docs", "questions.json"]);
  copy(["tooling", "web", "web.css"], ["docs", "web.css"]);
  fs.writeFileSync(at("docs", ".nojekyll"), "");

  console.log("== 8. docs/index.html");
  const shell = fs.readFileSync(at("tooling", "web", "index.html"), "utf8");
  const mark = "<!-- Generated from tooling/web/index.html by tooling/build.cjs --web. Do not edit this copy. -->\n";
  fs.writeFileSync(at("docs", "index.html"), shell.split("{{version}}").join(version).replace(/^<!doctype html>\n/i, line => line + mark));

  node("9. the text version", "tooling/build_text.cjs");
}
console.log(`\nBuilt version ${version}` + (WEB ? ", with the web copy in docs/." : ". Run with --web to refresh docs/ as well."));
