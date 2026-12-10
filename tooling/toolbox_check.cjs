// Checks the line rules of app-src/content/toolbox.json the way the app uses them (JavaScript regular expressions,
// first match wins, tried on one trimmed line). tooling/validate_data.py runs this and reads the JSON it prints:
//   errors:   a pattern that does not compile, is empty or could run slowly, a meaning or date that names a group
//             the pattern does not have, a "look" line without a rule
//   unread:   per run, the output lines that no rule explains (reported, not an error)
const fs = require("fs");
const path = require("path");
const box = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "app-src", "content", "toolbox.json"), "utf8"));
const errors = [], unread = {}, used = new Set();
const rules = [];
box.rules.forEach((r, i) => {
  const where = `rule ${i + 1} (${r.tool}: ${r.re})`;
  let rx = null;
  try { rx = new RegExp(r.re); } catch (e) { errors.push(`${where}: not a valid pattern: ${e.message}`); }
  if (!r.re) errors.push(`${where}: empty pattern`);
  if (r.re.length > 200) errors.push(`${where}: longer than 200 characters`);
  // a repeated group that itself holds an open-ended repeat, a group or a choice can take very long on a crafted line
  const flat = r.re.replace(/\\./g, "x").replace(/\[[^\]]*\]/g, "c");
  if (/\([^()]*[+*][^()]*\)[+*{]/.test(flat)) errors.push(`${where}: a repeat inside a repeated group`);
  if (/\((?:[^()]*\([^()]*\))+[^()]*\)[+*{]/.test(flat)) errors.push(`${where}: a group inside a repeated group`);
  if (/\([^()]*\|[^()]*\)[+*{]/.test(flat)) errors.push(`${where}: a choice inside a repeated group`);
  if (/\(\?<[=!]/.test(r.re)) errors.push(`${where}: look-behind is not allowed`);
  if (r.date && !(Number.isInteger(r.date.g) && r.date.g > 0)) errors.push(`${where}: date.g must be a group number`);
  // a $n in the meaning, or a date group, that the pattern does not have adds nothing in the app, without a word
  const groups = rx ? new RegExp(r.re + "|").exec("").length - 1 : 0;
  const refs = [...String(r.mean).matchAll(/\$(\d)/g)].map(m => +m[1]).concat(r.date ? [r.date.g, r.date.from || 1] : []);
  if (rx && refs.some(n => !(n >= 1 && n <= groups))) errors.push(`${where}: the meaning or the date names a group the pattern does not have`);
  rules.push({ ...r, rx, at: i });
});
const find = (tool, line) => rules.find(r => r.tool === tool && r.rx && r.rx.test(line)) || rules.find(r => r.tool === "any" && r.rx && r.rx.test(line));
for (const t of box.tasks) for (const run of t.runs) {
  const key = `${t.id}/${run.id}`;
  const lines = run.output.split("\n");
  for (const s of run.look) {
    const hit = lines.filter(l => l.includes(s));
    if (!hit.length) { errors.push(`${key}: look text is not in the output: ${s}`); continue; }
    if (!hit.some(l => find(run.tool, l.trim()))) errors.push(`${key}: the line that carries the answer has no rule: ${hit[0].trim()}`);
  }
  for (const l of lines) {
    const line = l.trim();
    if (!line || /^-+$/.test(line)) continue;
    const r = find(run.tool, line);
    if (r) used.add(r.at); else (unread[key] = unread[key] || []).push(line);
  }
}
// A pasted line of 600 characters is the longest the app matches: every pattern must stay fast on the worst ones.
// Each try starts the way the rule's own lines start (its literal start, and up to three simulated lines it matches),
// then goes on with a filler. The length grows step by step and a rule stops at its first slow try, so a pattern
// that takes exponential time is reported at a short length and does not hang the build.
const sims = [];
for (const t of box.tasks) for (const run of t.runs) for (const l of run.output.split("\n")) if (l.trim()) sims.push([run.tool, l.trim()]);
const pads = [" ", "a", "1", "a ", "1 ", "a.", "a:", ", ", "\"", "-", "\t1\t", "=", "0:"];
const sizes = [16, 20, 24, 28, 32, 36, 40, 44, 48, 56, 64, 80, 100, 140, 200, 300, 450, 600];
const timed = (rx, w) => { const t0 = process.hrtime.bigint(); rx.test(w); return Number(process.hrtime.bigint() - t0) / 1e6; };
function slow(r) {
  const lit = r.re.replace(/^\^/, "").match(/^(?:[A-Za-z0-9 :=,;'"<>_-]|\\[^A-Za-z0-9])*/)[0].replace(/\\(.)/g, "$1");
  const seeds = [...new Set([lit, ...sims.filter(([tool, s]) => (r.tool === "any" || tool === r.tool) && r.rx.test(s)).slice(0, 3).map(x => x[1])])];
  for (const seed of seeds) for (const size of sizes) for (let p = 0; p <= seed.length; p++) for (const pad of pads) for (const tail of ["", "\u0001"]) {
    const w = seed.slice(0, p) + pad.repeat(size).slice(0, size - tail.length) + tail;
    if (timed(r.rx, w) > 20 && Math.min(timed(r.rx, w), timed(r.rx, w)) > 20) return size;     // slow three times: not a hiccup of the machine
  }
  return 0;
}
for (const r of rules) {
  if (!r.rx) continue;
  const size = slow(r);
  if (size) errors.push(`rule ${r.at + 1} (${r.tool}: ${r.re}): over 20 ms on a line of about ${size} characters`);
}
const idle = rules.filter(r => !used.has(r.at)).map(r => `${r.tool}: ${r.re}`);
console.log(JSON.stringify({ errors, unread, idle, rules: rules.length }));
