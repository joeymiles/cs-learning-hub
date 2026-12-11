// Leitner schedule for the static site. Same dates as tooling/test_deck.py. Run: node tooling/test_webstore.mjs
import { buildSync } from "esbuild";
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
// fileURLToPath, not URL.pathname: the pathname keeps %20 for a space and has no drive form on Windows.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "cslh-web-")), "webstore.cjs");
buildSync({
  entryPoints: [path.join(root, "app-src/shell/webstore.ts")],
  bundle: true, format: "cjs", platform: "node", outfile: out, logLevel: "error",
  define: { __CSLH_VERSION__: '"1.2.1"' },
});
const W = require(out);
let pass = 0, fail = 0;
const ok = (name, cond, extra = "") => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  · " + extra : ""}`); };
const D = n => { const d = new Date(Date.UTC(2027, 0, 1 + n)); return d.toISOString().slice(0, 10); };

function memoryStore() {
  let raw = null;
  return W.createStore({ load: () => raw, save: s => { raw = s; }, version: "1.2.1", now: () => "2027-01-01T12:00:00" });
}

const deck = []; const grad = [];
function step(qid, correct, dayN, expect, dueN, box) {
  const r = W.applyAnswer(step.deck, step.grad, qid, correct, D(dayN));
  step.deck = r.deck; step.grad = r.graduated;
  const row = step.deck.find(x => x.qid === qid);
  let good = r.outcome === expect;
  if (dueN !== undefined) good = good && !!row && row.due === D(dueN);
  if (box !== undefined) good = good && !!row && row.box === box;
  ok(`${qid} day ${dayN} ${correct ? "right" : "wrong"} -> ${expect}`, good, `got ${r.outcome} ${row ? `box ${row.box} due ${row.due}` : "(out)"}`);
}
step.deck = deck; step.grad = grad;
console.log("Happy path q1:");
step("q1", false, 0, "added", 1, 1);
step("q1", true, 0, "early", 1, 1);
step("q1", true, 1, "box2", 4, 2);
step("q1", true, 3, "early", 4, 2);
step("q1", true, 4, "box3", 11, 3);
step("q1", true, 11, "graduated");
ok("q1 graduated once", step.grad.filter(g => g.qid === "q1").length === 1);
console.log("Reset path q2:");
step("q2", false, 0, "added", 1, 1);
step("q2", true, 1, "box2", 4, 2);
step("q2", false, 2, "reset", 3, 1);
step("q2", true, 5, "box2", 8, 2);
console.log("Correct answer to a question never missed q3:");
step("q3", true, 0, "none");

const view = (() => {
  let raw = null;
  let day = D(0);
  const store2 = W.createStore({ load: () => raw, save: s => { raw = s; }, version: "1.2.1", now: () => day + "T12:00:00" });
  const post = (qid, correct, dayN) => { day = D(dayN); return store2.post("/api/attempts", { mode: "mixed", label: "t", filters: {}, items: [{ qid, correct, given: 0 }] }, day); };
  post("q1", false, 0); post("q1", true, 0); post("q1", true, 1); post("q1", true, 3); post("q1", true, 4); post("q1", true, 11);
  post("q2", false, 0); post("q2", true, 1); post("q2", false, 2); post("q2", true, 5);
  post("q3", true, 0);
  return store2.get("/api/deck", D(8));
})();
ok("deck on day 8 has one due and one mastered", view.dueCount === 1 && view.graduated === 1, JSON.stringify({ due: view.dueCount, graduated: view.graduated, items: view.items }));

const store = memoryStore();
const boot0 = store.get("/api/bootstrap", D(0));
ok("web bootstrap has no desktop paths and is not windows", boot0.windows === false && boot0.dataDir === "" && boot0.dbPath === "" && boot0.rootDir === "" && boot0.version === "1.2.1");
store.post("/api/settings", { theme: "dark", quizLength: "5", shortcutPath: "C:\\hidden", shortcutNotice: "created" }, D(0));
const boot1 = store.get("/api/bootstrap", D(0));
ok("settings keep theme and length only", boot1.settings.theme === "dark" && boot1.settings.quizLength === "5" && !("shortcutPath" in boot1.settings) && !("shortcutNotice" in boot1.settings));

const saved = store.post("/api/attempts", { mode: "mixed", label: "Mixed", filters: { topic: null }, startedAt: "2027-01-01T12:00:00", items: [{ qid: "p01-01", correct: false, given: 1 }, { qid: "p01-02", correct: true, given: true }] }, D(0));
ok("first attempt scores the first answers", saved.id === 1 && saved.correct === 1 && saved.total === 2 && saved.deck["p01-01"] === "added" && saved.deck["p01-02"] === "none");
const list = store.get("/api/attempts", D(0));
ok("history lists newest first without embedding items", list.attempts.length === 1 && list.attempts[0].correct === 1 && list.attempts[0].items === undefined);
const detail = store.get("/api/attempts/1", D(0));
ok("history detail keeps the given answer", detail.items[0].qid === "p01-01" && detail.items[0].correct === 0 && JSON.parse(detail.items[0].given) === 1);
let missing = false; try { store.get("/api/attempts/99", D(0)); } catch { missing = true; }
ok("unknown attempt is an error", missing);
store.post("/api/history/clear", { confirm: "RESET" }, D(0));
const boot2 = store.get("/api/bootstrap", D(0));
ok("reset clears attempts and the deck and keeps the theme", boot2.deck.items.length === 0 && boot2.deck.graduated === 0 && boot2.stats && Object.keys(boot2.stats).length === 0 && boot2.settings.theme === "dark" && store.get("/api/attempts", D(0)).attempts.length === 0);
let refused = false; try { store.post("/api/uninstall", { confirm: "UNINSTALL" }, D(0)); } catch (e) { refused = /web version/.test(String(e)); }
ok("uninstall is refused", refused);
ok("month rollover", W.addDays("2027-01-31", 1) === "2027-02-01");
let bad = false; try { store.post("/api/attempts", { items: [] }, D(0)); } catch { bad = true; }
ok("empty attempt is rejected", bad);
ok("junk storage starts empty", W.loadState("not-json").attempts.length === 0 && W.loadState(null).nextId === 1);

console.log("Question-id rename (1.6.0: lesson 18 questions that moved to lesson 21):");
const oldState = JSON.stringify({ v: 1, settings: { theme: "dark" }, nextId: 2,
  attempts: [{ id: 1, started_at: "2026-12-08T10:00:00", finished_at: "2026-12-08T10:05:00", mode: "topic", label: "Lesson 18 · PQC & MTC", filters: "{}", total: 3, correct: 1, retake_of: null,
    items: [{ pos: 0, qid: "p18-05", correct: 0, given: "1" }, { pos: 1, qid: "p18-03", correct: 1, given: "0" }, { pos: 2, qid: "p18-12", correct: 0, given: "2" }] }],
  deck: [{ qid: "p18-07", box: 1, due: "2026-12-10", added_at: "2026-12-08", last_seen: "2026-12-08", misses: 1 }, { qid: "p18-03", box: 2, due: "2026-12-11", added_at: "2026-12-08", last_seen: "2026-12-08", misses: 1 },
    { qid: "p18-12", box: 1, due: "2026-12-10", added_at: "2026-12-08", last_seen: "2026-12-08", misses: 2 }, { qid: "p21-08", box: 3, due: "2026-12-12", added_at: "2026-12-09", last_seen: "2026-12-09", misses: 1 }],
  graduated: [{ qid: "p18-06", at: "2026-12-08" }] });
const M = { "p18-05": "p21-01", "p18-06": "p21-02", "p18-07": "p21-03", "p18-12": "p21-08" };
const renamed = JSON.parse(W.renameQids(oldState, M));
ok("history ids are renamed and other ids are left alone", renamed.attempts[0].items.map(i => i.qid).join() === "p21-01,p18-03,p21-08" && renamed.attempts[0].label === "Lesson 18 · PQC & MTC" && renamed.settings.theme === "dark");
ok("deck rows are renamed; a row that already has the new id wins over the renamed one", renamed.deck.map(r => r.qid).join() === "p21-03,p18-03,p21-08" && renamed.deck.find(r => r.qid === "p21-08").box === 3);
ok("mastered list is renamed", renamed.graduated.map(r => r.qid).join() === "p21-02");
ok("text that is not a saved state is returned unchanged", W.renameQids("not-json", M) === "not-json" && W.renameQids("{}", M) === "{}");
const fake = (init) => { const m = new Map(Object.entries(init)); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => { m.set(k, v); }, m }; };
const s3 = fake({ [W.STORAGE_KEY]: oldState });
ok("a browser saved before 1.6.0 is renamed once and marked", W.upgradeSavedIds(s3) === "renamed" && s3.m.get(W.QID_KEY) === "4" && JSON.parse(s3.m.get(W.STORAGE_KEY)).deck.some(r => r.qid === "p21-03") && W.upgradeSavedIds(s3) === "current");
const s0 = fake({});
ok("a new browser is only marked", W.upgradeSavedIds(s0) === "marked" && s0.m.get(W.QID_KEY) === "4" && !s0.m.has(W.STORAGE_KEY));

console.log(fail ? `${fail} FAILED, ${pass} passed` : `ALL WEB STORE TESTS PASSED (${pass})`);
process.exit(fail ? 1 : 0);
