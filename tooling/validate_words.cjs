/* Check the rules by which the pages mark the words of the glossary (app-src/shell/words.ts).

   The words and their meanings come from the glossary (app-src/lessons/lesson20.tsx) and from the key terms of the
   Notes lessons. words.ts adds only the other ways a text writes them, and names each entry by its name. This check
   fails when
     - a line there names an entry that does not exist (it was renamed, removed or misspelled),
     - a name, or another form of it, is not found as that word: two entries claim one form, or a rule hides it,
     - a form is marked inside a longer word or name (SHA in SHA-999, CA in example.CA),
     - a text listed in NOT is marked all the same, or holds no word of the list,
     - ONLY names a lesson or a page that does not exist.
   It cannot judge whether a marked word means in its sentence what its card says; that still needs a reader.

   Usage: node tooling/validate_words.cjs
   Exit 0 when every rule holds, 1 when one does not, 2 when the app's modules could not be loaded. */
"use strict";
const { loadApp } = require("./text/app.cjs");

let app;
try {
  app = loadApp(`
    export { FORMS, NOT, ONLY, NOTE_WIDE, NOTE_FORMS, wordsOf, pageWords } from "./shell/words";
    export { GLOSSARY } from "./lessons/lesson20";
    export { NOTE_TERMS } from "./shell/notedata";
    export { LESSONS, GLOSSARY_N, isNote } from "./shell/registry";
  `);
} catch (err) {
  console.error(`validate_words: the app's modules could not be loaded: ${err.message}`);
  process.exit(2);
}
const { FORMS, NOT, ONLY, NOTE_WIDE, NOTE_FORMS, wordsOf, pageWords, GLOSSARY, NOTE_TERMS, LESSONS, GLOSSARY_N, isNote } = app;
const bad = [];

// 1. every line names an entry
const names = new Set(GLOSSARY.map(e => e.a)), terms = new Map(NOTE_TERMS.map(w => [w.name, w]));
for (const a of Object.keys(FORMS)) if (!names.has(a)) bad.push(`FORMS: the glossary has no entry "${a}"`);
for (const a of Object.keys(ONLY)) if (!names.has(a)) bad.push(`ONLY: the glossary has no entry "${a}"`);
for (const w of NOTE_WIDE) if (!terms.has(w)) bad.push(`NOTE_WIDE: no Notes lesson has the key term "${w}"`);
for (const w of Object.keys(NOTE_FORMS)) if (!terms.has(w)) bad.push(`NOTE_FORMS: no Notes lesson has the key term "${w}"`);
const lessons = LESSONS.map(l => l.n).filter(n => n !== GLOSSARY_N);
for (const [a, pages] of Object.entries(ONLY)) for (const p of pages) {
  if (typeof p === "number" ? !lessons.includes(p) : !pageWords([p, "x"])) bad.push(`ONLY: "${a}" names the ${typeof p === "number" ? "lesson" : "page"} ${p}, which does not exist or has no marks`);
}

// 2. every form is found as its own word, but not inside a longer one, and nothing in NOT is found
let forms = 0;
const written = new Set();
const check = (page, form, id) => {
  forms++;
  written.add(form.toLowerCase());
  const cut = wordsOf(page).cut(form), found = cut.length === 1 && typeof cut[0] !== "string" ? cut[0].word.id : "";
  if (found !== id) bad.push(`"${form}" is ${found ? `marked as "${found}"` : "not marked"} on page ${page}, but words.ts gives it to "${id}"`);
  for (const longer of [`x${form}`, `X-${form}`, `x.${form}`, `_${form}`, `${form}x9`, `${form}-9Z`, `${form}.x`, `${form}_x`]) {
    if (wordsOf(page).cut(longer).some(p => typeof p !== "string" && p.text === form)) bad.push(`"${form}" is marked inside "${longer}" on page ${page}`);
  }
};
for (const e of GLOSSARY) {
  const page = (ONLY[e.a] || [lessons.find(n => !isNote(n))])[0];
  for (const f of [...(e.a.includes(" / ") ? [] : [e.a]), ...(FORMS[e.a] || [])]) check(page, f, e.a);
  if (e.a.includes(" / ") && !FORMS[e.a]) bad.push(`"${e.a}" holds several names, so it needs a line in FORMS with each of them`);
}
for (const n of lessons.filter(isNote)) for (const w of NOTE_TERMS) {
  if (w.lessons.includes(n) || NOTE_WIDE.includes(w.name)) for (const f of NOTE_FORMS[w.name] || [w.name.replace(/ \(.+\)$/, "")]) check(n, f, w.name);
}
const known = t => [t, t.replace(/s$/, ""), t.replace(/ies$/, "y")].some(x => written.has(x));
for (const f of NOT) {
  const w = f.toLowerCase().split(" "), parts = w.flatMap((_, i) => w.slice(i).map((__, k) => w.slice(i, i + k + 1).join(" ")));
  if (!parts.some(known)) bad.push(`NOT: "${f}" holds no word of the list, so the line does nothing`);
}
for (const n of lessons) for (const f of NOT) {
  const mark = wordsOf(n).cut(f).find(x => typeof x !== "string");
  if (mark) bad.push(`"${f}" is listed in NOT, but its "${mark.text}" is marked in lesson ${n}`);
}

if (bad.length) {
  console.error(`validate_words: ${bad.length} rule(s) do not hold`);
  for (const b of bad) console.error("  " + b);
  process.exit(1);
}
console.log(`validate_words: ${GLOSSARY.length} glossary entries and ${NOTE_TERMS.length} Notes terms, every one of ${forms} written forms is found as its own word`);
