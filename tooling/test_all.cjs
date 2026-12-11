/* Runs the unit tests one after another and prints one PASS or FAIL line for each.

     node tooling/test_all.cjs

   Each test is a script of its own that ends with exit code 0 when all of its checks passed. A test that
   fails prints the end of its own output under its FAIL line. This script ends with exit code 1 when any
   test failed, so it can stand in a chain of commands.

   A new test file (tooling/test_<name>.py or .mjs) goes into TESTS below. One that is in the folder but
   not in the list is reported as NOT RUN and counts as a failure, so it cannot be forgotten.

   Not in this list: tooling/e2e.mjs, the end-to-end script. It drives a browser and holds Linux paths, so it
   is started by hand where those exist. The build (tooling/build.cjs) only checks that it parses. */
"use strict";
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const ROOT = path.resolve(__dirname, "..");
const MINUTES = 2;

/** The tests in the order they run, each with what it covers. */
const TESTS = [
  ["test_deck.py", "when a missed question comes back for review (desktop app)"],
  ["test_migration.py", "saved history after question ids were renumbered"],
  ["test_shortcut.py", "when the Desktop shortcut is made, adopted or left alone"],
  ["test_window.py", "the options the app window is opened with"],
  ["test_server_guards.py", "file names the server refuses, and runs that must not uninstall"],
  ["test_shuffle.mjs", "the order of questions and answers in a quiz"],
  ["test_webstore.mjs", "when a missed question comes back for review (web copy)"],
];

/** Python is "python3" on most systems and "python" on Windows. Null when neither answers. */
function findPython() {
  for (const name of ["python3", "python"]) {
    const r = spawnSync(name, ["--version"], { stdio: "ignore" });
    if (!r.error && r.status === 0) return name;
  }
  return null;
}

/** The last lines of what a test printed, indented, so the reason stands under its FAIL line. */
function tail(text, lines) {
  const all = String(text || "").split(/\r?\n/).filter(line => line.trim() !== "");
  return all.slice(-lines).map(line => "      " + line).join("\n");
}

const python = findPython();
let failed = 0;

for (const [file, covers] of TESTS) {
  const isPython = file.endsWith(".py");
  let why = "";
  let output = "";
  if (!fs.existsSync(path.join(ROOT, "tooling", file))) {
    why = "the file is missing";
  } else if (isPython && !python) {
    why = "Python was not found (tried python3 and python)";
  } else {
    const r = spawnSync(isPython ? python : process.execPath, [path.join("tooling", file)], {
      cwd: ROOT, encoding: "utf8", timeout: MINUTES * 60 * 1000,
      env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" },
    });
    output = (r.stdout || "") + (r.stderr || "");
    if (r.error) why = r.error.code === "ETIMEDOUT" ? `did not finish within ${MINUTES} minutes` : `could not start (${r.error.message})`;
    else if (r.status !== 0) why = `exit code ${r.status}`;
  }
  if (why) {
    failed++;
    console.log(`FAIL  ${file}  ${covers}: ${why}`);
    if (output) console.log(tail(output, 12));
  } else {
    console.log(`PASS  ${file}  ${covers}`);
  }
}

const listed = new Set(TESTS.map(([file]) => file));
const self = path.basename(__filename);
for (const file of fs.readdirSync(path.join(ROOT, "tooling")).sort()) {
  if (!/^test_.+\.(py|mjs|cjs)$/.test(file) || file === self || listed.has(file)) continue;
  failed++;
  console.log(`NOT RUN  ${file}  it is not in the list in tooling/${self}`);
}

console.log(failed ? `\n${failed} problem${failed === 1 ? "" : "s"}: see the FAIL and NOT RUN lines above.` : `\nAll ${TESTS.length} tests passed.`);
process.exit(failed ? 1 : 0);
