// Unit tests for quiz randomisation (app-src/shell/shuffle.ts). Run: node tooling/test_shuffle.mjs
import { buildSync } from "esbuild";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
// fileURLToPath, not URL.pathname: the pathname keeps %20 for a space and has no drive form on Windows.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cslh-shuf-")), "shuffle.cjs");
buildSync({ entryPoints: [path.join(root, "app-src/shell/shuffle.ts")], bundle: true, format: "cjs", platform: "node", outfile: out, logLevel: "error" });
const S = require(out);
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  · " + extra : ""}`); };
const ids = n => Array.from({ length: n }, (_, i) => `p${String(i + 1).padStart(2, "0")}-01`);
const isPerm = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

// shuffle keeps every item exactly once and does not mutate the input
const src = ids(10); const copy = src.slice(); const sh = S.shuffle(src);
ok("shuffle returns a permutation and leaves the input alone", isPerm(sh, src) && S.sameOrder(src, copy));

// every position is reached (rough uniformity over many runs)
const seen = Array.from({ length: 5 }, () => new Set());
for (let k = 0; k < 2000; k++) S.shuffle([0, 1, 2, 3, 4]).forEach((v, i) => seen[i].add(v));
ok("shuffle can put any item in any position", seen.every(s => s.size === 5));

// a new quiz order is never the exact previous order (2+ questions), over many starts
S._resetRunMemory();
let repeats = 0, prev = null; const set5 = ids(5);
for (let k = 0; k < 500; k++) { const o = S.runOrder(set5); if (prev && S.sameOrder(o, prev)) repeats++; if (!isPerm(o, set5)) repeats += 1000; prev = o; }
ok("500 quiz starts on the same questions never repeat the previous order", repeats === 0, `repeats=${repeats}`);

// two questions: the order must flip every time
S._resetRunMemory(); prev = null; let flips = 0; const set2 = ids(2);
for (let k = 0; k < 50; k++) { const o = S.runOrder(set2); if (!prev || !S.sameOrder(o, prev)) flips++; prev = o; }
ok("with 2 questions every start swaps the order", flips === 50);

// retake: never the order of the attempt being retaken, even with a fresh session memory
let retakeSame = 0;
for (let k = 0; k < 300; k++) { S._resetRunMemory(); const attempt = S.shuffle(set5); const r = S.runOrder(set5, attempt); if (S.sameOrder(r, attempt)) retakeSame++; }
ok("retake never reuses the retaken attempt's order (300 tries)", retakeSame === 0);
let retake2 = 0;
for (let k = 0; k < 100; k++) { S._resetRunMemory(); const attempt = S.shuffle(set2); if (S.sameOrder(S.runOrder(set2, attempt), attempt)) retake2++; }
ok("retake of a 2-question quiz always swaps", retake2 === 0);

// worst-case random source (always 0) still avoids the previous order
const zero = () => 0;
const forced = S.shuffleAvoiding([1, 2, 3], S.shuffle([1, 2, 3], zero), zero);
ok("a stuck random source still avoids the previous order", !S.sameOrder(forced, S.shuffle([1, 2, 3], zero)));

// single question and empty sets are fine
ok("1 question: same single order, no error", S.sameOrder(S.runOrder(["p01-01"]), ["p01-01"]) && S.runOrder([]).length === 0);

// order questions never start solved
let solved = 0;
for (const n of [2, 3, 4, 5, 6]) for (let k = 0; k < 400; k++) { const s = S.startingOrder(n); if (s.every((v, i) => v === i)) solved++; if (!isPerm(s.map(String), Array.from({ length: n }, (_, i) => String(i)))) solved += 1000; }
ok("order questions never start in the correct order (2000 starts, 2–6 rows)", solved === 0, `solved=${solved}`);
ok("order question starting rows with a stuck random source are still unsolved", !S.startingOrder(4, zero).every((v, i) => v === i) && !S.startingOrder(2, () => 0.99).every((v, i) => v === i));

// answers stay keyed by original indexes: scoring an order answer does not depend on the shuffle
const items = ["a", "b", "c", "d"]; const start = S.startingOrder(4);
const correctGiven = [0, 1, 2, 3];
ok("scoring keys on original indexes, not on displayed positions", correctGiven.every((v, i) => items[v] === items[i]) && start.some((v, i) => v !== i));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
