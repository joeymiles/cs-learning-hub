/* The topic search: lessons, section headings, glossary entries, mind map keywords, and the pages beyond the
   lessons with what they hold: incident cases, key dates and the Toolbox questions.
   There are two boxes with the same answers: one at the head of the side menu, and one in the top bar, which is in view
   on every page, also on a phone, where the menu is shut most of the time.
   An entry is also found by the name the side menu gives it: a lesson by "lesson 12" or "cs 12" and by its stage, a
   Toolbox question and an incident case by its short name and its group. A Notes lesson is also found by the number,
   the folder or the title of a note behind it ("note 139", "000139").
   Everything is matched in the browser from data the bundle already holds; nothing is sent anywhere. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { LESSONS, GLOSSARY_N, NOTES_FROM, NOTE_ORDER, stageOf, noteStageOf, isNote, noteNo, lessonTag } from "./registry";
import { NOTE_PEOPLE, NOTE_TERMS } from "./notedata";
import { NOTES, NOTES_BEHIND } from "./notelist";
import { SECTION_INDEX } from "./searchdata";
import { GLOSSARY } from "../lessons/lesson20";
import { BRANCHES, leafHref } from "../lessons/mindmap";
import { go } from "./nav";
import { CASES, areaName } from "./cases";
import { DATE_ITEMS } from "./dates";
import { TOOL_TASKS, TOOL_GROUPS, toolsOf } from "./toolbox";

export type Kind = "Lessons" | "Sections" | "Glossary" | "Mind map" | "Pages" | "Incident cases" | "Toolbox" | "Key dates" | "Notes lessons" | "Notes sections" | "Notes words" | "People";
export type Item = { kind: Kind; title: string; detail: string; href: string; more: string };
type Indexed = Item & { pt: string[]; pc: string; st: string[] };

const PER_GROUP = 5;

export function tokens(s: string): string[] {
  return s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
}

/* Edit distance that counts a swap of two neighbouring letters as one step ("merkel" -> "merkle"). */
export function distance(a: string, b: string): number {
  const rows = a.length + 1, cols = b.length + 1;
  const d: number[][] = [];
  for (let i = 0; i < rows; i++) { d.push(new Array(cols).fill(0)); d[i][0] = i; }
  for (let j = 0; j < cols; j++) d[0][j] = j;
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/* How well one typed word matches the best of an entry's words: 1 exact, lower for a word start,
   a part of a word, or a near miss (typo). 0 means no match. */
function wordScore(q: string, words: string[]): number {
  let best = 0;
  const allowed = q.length < 5 ? 0 : q.length <= 7 ? 1 : 2;
  for (const w of words) {
    let s = 0;
    if (w === q) s = 1;
    else if (w.startsWith(q)) s = 0.85;
    else if (q.length >= 3 && w.includes(q)) s = 0.6;
    else if (allowed && w[0] === q[0]) {
      const dist = Math.min(distance(q, w), distance(q, w.slice(0, q.length)));
      if (dist <= allowed) s = 0.5 - 0.1 * dist;
    }
    if (s > best) best = s;
    if (best === 1) break;
  }
  return best;
}

function score(qt: string[], qc: string, it: Indexed): number {
  let sum = 0;
  let missed = false;
  for (const q of qt) {
    const s = Math.max(wordScore(q, it.pt), 0.5 * wordScore(q, it.st));
    if (!s) { missed = true; break; }
    sum += s;
  }
  let total = missed ? 0 : sum / qt.length;
  // "fips140" typed as one word still finds "FIPS 140-3".
  if (missed && qc.length >= 3 && it.pc.includes(qc)) total = 0.7;
  if (!total) return 0;
  if (it.pc === qc) total += 0.5;
  else if (it.pc.startsWith(qc)) total += 0.3;
  return total - Math.min(it.pc.length, 80) / 4000;
}

function lessonOf(page: string): number {
  const m = /(\d+)/.exec(page);
  return m ? Number(m[1]) : 0;
}

/** Built once, when the first box is drawn; both boxes read it. */
let INDEX: Indexed[] | null = null;
const theIndex = () => INDEX || (INDEX = buildIndex());

function buildIndex(): Indexed[] {
  const short = (n: number) => LESSONS.find(l => l.n === n)?.short || "";
  const items: Item[] = [];
  // The Notes lessons have groups of their own in the results: a group shows its best few, and twenty more lessons in
  // the same groups would push the study lessons out of them.
  for (const l of LESSONS) {
    const st = stageOf(l.n) || noteStageOf(l.n), own = isNote(l.n) ? `notes ${noteNo(l.n)}` : `lesson ${l.n} cs ${l.n}`;
    const behind = (NOTES_BEHIND[l.n] || []).map(k => ` note ${k} ${NOTES[k].folder} ${NOTES[k].title}`).join("");
    items.push({ kind: isNote(l.n) ? "Notes lessons" : "Lessons", title: l.title, detail: `${isNote(l.n) ? lessonTag(l.n) : `Lesson ${l.n}`} · ${l.blurb}`, href: `#/lesson/${l.n}`, more: `${l.short} ${l.blurb} ${own} ${st ? st.name : ""}${behind}` });
  }
  for (const r of SECTION_INDEX) items.push({ kind: isNote(r.n) ? "Notes sections" : "Sections", title: r.h, detail: `${lessonTag(r.n)} · ${short(r.n)}`, href: `#/lesson/${r.n}?s=${encodeURIComponent(r.s)}`, more: "" });
  for (const e of GLOSSARY) items.push({ kind: "Glossary", title: e.a, detail: e.x, href: `#/lesson/${GLOSSARY_N}?s=search-the-glossary&g=${encodeURIComponent(e.a)}`, more: `${e.x} ${e.m}` });
  for (const b of BRANCHES) {
    const n = lessonOf(b.page);
    if (!n) continue;
    for (const leaf of b.leaves) items.push({ kind: isNote(n) ? "Notes sections" : "Mind map", title: leaf.k, detail: `${lessonTag(n)} · ${leaf.d}`, href: leafHref(n - 1, leaf), more: `${leaf.d} ${b.name}` });
  }
  items.push({ kind: "Pages", title: "Home", detail: "The study path and your progress", href: "#/home", more: "start overview study path progress stages" });
  items.push({ kind: "Pages", title: "Mind map", detail: "The whole field at a glance: eight stages and their lessons", href: "#/map", more: "mindmap map overview stages lessons keywords" });
  for (const p of NOTE_PEOPLE) items.push({ kind: "People", title: p.name, detail: `${p.lessons.map(lessonTag).join(", ")} · ${p.text}`, href: `#/lesson/${p.lessons[0]}?s=who-is-who`, more: p.text });
  for (const w of NOTE_TERMS) items.push({ kind: "Notes words", title: w.name, detail: `${lessonTag(w.lessons[0])} · ${w.text}`, href: `#/lesson/${w.lessons[0]}?s=key-terms`, more: w.text });
  items.push({ kind: "Pages", title: "Notes map", detail: "New cryptography research in plain language: twenty lessons", href: "#/notes", more: "crypto-notes research notes map anthropic claude papers github repository source" });
  items.push({ kind: "Pages", title: "Who is who", detail: "The people from the Notes lessons", href: "#/notes/people", more: "people names researchers inventors authors" });
  items.push({ kind: "Pages", title: "Words to know", detail: "The key terms of the Notes lessons in one list", href: "#/notes/words", more: "words terms glossary meaning definition vocabulary" });
  items.push({ kind: "Pages", title: "About and settings", detail: "Version, theme and quiz history", href: "#/about", more: "about settings version theme dark light" });
  items.push({ kind: "Pages", title: "Decode a certificate", detail: "Paste a real certificate and read every field", href: "#/cert", more: "decode decoder explain explained paste your own certificate X.509 PEM fields chain" });
  items.push({ kind: "Pages", title: "Incident cases", detail: "Diagnose a failure from what the client sees", href: "#/cases", more: "troubleshooting diagnose outage practice broken" });
  items.push({ kind: "Pages", title: "Key dates", detail: "The main dated rules in the lessons on one line", href: "#/dates", more: "calendar timeline deadlines dates schedule" });
  items.push({ kind: "Pages", title: "PKI puns", detail: "Dry lines from the field, to flip through", href: "#/puns", more: "puns jokes humour humor funny sayings quotes dry lines one-liners" });
  items.push({ kind: "Pages", title: "Practice map", detail: "Quiz, missed questions and incident cases on one map", href: "#/practice", more: "practice quiz missed cases map overview" });
  items.push({ kind: "Pages", title: "Tool map", detail: "The Toolbox: commands with simulated runs, and public sites", href: "#/toolbox", more: "toolbox commands tools openssl curl dig nslookup keytool certutil ssh-keygen whois rdap crt.sh terminal lookup" });
  items.push({ kind: "Pages", title: "Read your own output", detail: "Paste what a command printed and read it line by line", href: "#/toolbox/read", more: "paste output explain openssl curl dig keytool certutil error" });
  items.push({ kind: "Pages", title: "Quiz", detail: "Pick lessons and a difficulty, then answer", href: "#/quiz", more: "questions test practice mixed quiz one lesson missed only" });
  items.push({ kind: "Pages", title: "Missed questions", detail: "The questions you got wrong, on a review schedule", href: "#/missed", more: "missed deck review spaced repetition due" });
  items.push({ kind: "Pages", title: "Quiz history", detail: "Every attempt, in About and settings", href: "#/history", more: "history attempts past results scores retake" });
  const groupName = (id: string) => (TOOL_GROUPS.find(g => g.id === id) || { name: "" }).name;
  for (const t of TOOL_TASKS) items.push({ kind: "Toolbox", title: t.question, detail: toolsOf(t), href: `#/toolbox/${t.id}`, more: `${t.short} ${groupName(t.group)} ${t.why} ${t.commands.map(c => c.cmd).join(" ")} ${t.runs.map(r => r.label).join(" ")}` });
  // A case is found by its headline, the short name and area the menu prints, and its error text. None of them names
  // the cause, so the search never gives it away.
  for (const c of CASES) items.push({ kind: "Incident cases", title: c.title, detail: c.symptom.text.split("\n")[0].slice(0, 90), href: `#/cases/${c.id}`, more: `${c.short} ${areaName(c.area)} ${c.symptom.text}` });
  for (const d of DATE_ITEMS) items.push({ kind: "Key dates", title: d.title, detail: `${d.shown} · ${d.who}`, href: `#/dates?d=${d.id}`, more: `${d.what} ${d.shown}` });
  return items.map(it => { const pt = tokens(it.title); return { ...it, pt, pc: pt.join(""), st: tokens(it.more) }; });
}

export function searchItems(index: Indexed[], query: string): { kind: Kind; items: Item[] }[] {
  const qt = tokens(query);
  const qc = qt.join("");
  if (qc.length < 2) return [];
  // "lesson 12", "cs 12" and "notes 12" are names of that lesson: it comes first, whatever else holds the number. No other score
  // reaches 2, so nothing else moves.
  const named = /^(lesson|cs|notes?)(\d{1,2})$/.exec(qc), no = named ? Number(named[2]) : 0;
  const namedN = !named ? 0 : named[1].startsWith("note") ? no + NOTES_FROM - 1 : no < NOTES_FROM ? no : 0;
  const namedHref = namedN && (!isNote(namedN) || NOTE_ORDER.includes(namedN)) ? `#/lesson/${namedN}` : "";
  const groups = new Map<Kind, { s: number; it: Item }[]>();
  for (const it of index) {
    let s = score(qt, qc, it);
    if (namedHref && (it.kind === "Lessons" || it.kind === "Notes lessons") && it.href === namedHref) s = Math.max(s, 0) + 2;
    if (!s) continue;
    const g = groups.get(it.kind) || [];
    g.push({ s, it });
    groups.set(it.kind, g);
  }
  return Array.from(groups.entries())
    .map(([kind, g]) => ({ kind, g: g.sort((a, b) => b.s - a.s).slice(0, PER_GROUP) }))
    .sort((a, b) => b.g[0].s - a.g[0].s)
    .map(({ kind, g }) => ({ kind, items: g.map(x => x.it) }));
}

function typingElsewhere(el: EventTarget | null): boolean {
  const n = el as HTMLElement | null;
  return !!n && (n.tagName === "INPUT" || n.tagName === "TEXTAREA" || n.tagName === "SELECT" || n.isContentEditable);
}

/** at: where the box stands. The box in the top bar gets narrower with the bar (.search-top in app.css). On a phone it
    grows over the whole bar while it is in use, and shows its Close button then (tooling/web/web.css). The press on
    Close leaves the focus where it is: Safari gives a button none, and the box would be small again, its button gone,
    before the click. */
export function SearchBox({ at }: { at: "side" | "top" }) {
  const index = theIndex();
  const id = `${at}-search`;
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => searchItems(index, q), [index, q]);
  const flat = useMemo(() => groups.flatMap(g => g.items), [groups]);
  const typed = tokens(q).join("").length >= 2;
  const show = open && typed;

  useEffect(() => { setActive(0); }, [q]);
  // "/" jumps to the box in the top bar from anywhere, unless the reader is typing in another field, or a dialog lies
  // over the bar (the quiz's lesson panel is one). While the menu of a phone covers the page, that box cannot be
  // reached and the menu's own box takes the key.
  useEffect(() => {
    const on = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || typingElsewhere(e.target) || document.querySelector('[aria-modal="true"]')) return;
      const el = input.current;
      if (!el || el.closest("[inert]") || (at === "side" && !document.querySelector("[inert] #top-search"))) return;
      e.preventDefault();
      el.focus();
      el.select();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  useEffect(() => {
    if (!show) return;
    document.getElementById(`${id}-opt-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, show]);

  // after a pick the keyboard goes to the page area, also when the result is a part of the page already on screen
  const pick = (it: Item) => { setQ(""); setOpen(false); input.current?.blur(); go(it.href); document.querySelector<HTMLElement>(".main")?.focus({ preventScroll: true }); };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") { if (q) setQ(""); else input.current?.blur(); setOpen(false); return; }
    if (!show || !flat.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive(a => (a + 1) % flat.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(a => (a - 1 + flat.length) % flat.length); }
    else if (e.key === "Enter") { e.preventDefault(); pick(flat[Math.min(active, flat.length - 1)]); }
  };
  let pos = -1;
  return (
    <div className={"search-box search-" + at} role="search" aria-label={at === "side" ? "In the menu" : "In the top bar"}><div className="search-in">
      <input ref={input} id={id} className="kit-field search-input" type="search" autoComplete="off" spellCheck={false}
        role="combobox" aria-label="Search topics" aria-expanded={show} aria-controls={`${id}-list`} aria-autocomplete="list"
        aria-activedescendant={show && flat.length ? `${id}-opt-${active}` : undefined}
        placeholder={at === "side" ? "Search topics" : "Search"} value={q}
        onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKey} />
      {at === "top" && !q && <span className="search-key" aria-hidden="true">/</span>}
      {at === "top" && <button type="button" className="topbar-text search-close" onMouseDown={e => e.preventDefault()} onClick={() => { setQ(""); setOpen(false); (document.activeElement as HTMLElement | null)?.blur(); }}>Close</button>}
      {show && (
        <div className="search-panel" id={`${id}-list`} role="listbox" aria-label="Search results" onMouseDown={e => e.preventDefault()}>
          {!flat.length && <div className="search-empty">No topic matches "{q.trim()}". Try a shorter word or an acronym.</div>}
          {groups.map(g => (
            <div key={g.kind} role="group" aria-label={g.kind}>
              <div className="search-group">{g.kind}</div>
              {g.items.map(it => {
                pos += 1;
                const k = pos;
                return (
                  <div key={it.kind + it.href + it.title} id={`${id}-opt-${k}`} role="option" aria-selected={k === active}
                    className={"search-opt" + (k === active ? " on" : "")} onMouseEnter={() => setActive(k)} onClick={() => pick(it)}>
                    <div className="search-title">{it.title}</div>
                    <div className="search-detail">{it.detail}</div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div></div>
  );
}
