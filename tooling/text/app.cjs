/* Loads the app's own modules in Node, for the scripts that need what the lessons hold: the text version
   (tooling/build_text.cjs) and the check of the marked words (tooling/validate_words.cjs). */
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const MODULES = path.join(ROOT, "tooling", "node_modules");

/** Bundle these lines of TypeScript (paths start at app-src/) for Node into a temporary file, load it, and return what
    they export. The lesson code expects a browser in two places (an address to read, a page to query); the banner
    gives it empty ones. */
function loadApp(lines) {
  const esbuild = require(path.join(MODULES, "esbuild"));
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cslh-app-"));
  const outfile = path.join(dir, "app.cjs");
  const browser = 'globalThis.location ??= { hash: "", search: "", href: "" };'
    + ' globalThis.document ??= { querySelector: () => null, documentElement: { dataset: {} } };';
  // The lessons and the shell import each other, so the order in which the files run matters. The app's own entry
  // (shell/main.tsx) loads shell/nav before the list of lessons; the same is done here. Without it a lesson that
  // imports shell/nav makes the mind map lay itself out before the study stages exist, and the load fails.
  const first = 'import "./shell/nav";\n' + lines;
  try {
    esbuild.buildSync({
      stdin: { contents: first, resolveDir: path.join(ROOT, "app-src"), sourcefile: "app-first.ts", loader: "ts" },
      outfile, bundle: true, platform: "node", format: "cjs",
      jsx: "automatic", nodePaths: [MODULES], logLevel: "warning", banner: { js: browser },
      define: { "process.env.NODE_ENV": '"production"' },
    });
    return require(outfile);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
module.exports = { loadApp };
