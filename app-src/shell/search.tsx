/* Sidebar topic search: lessons, section headings, glossary entries, mind map keywords, and the pages beyond the
   lessons with what they hold: incident cases, key dates and the Toolbox questions.
   An entry is also found by the name the side menu gives it: a lesson by "lesson 12" or "cs 12" and by its stage, a
   Toolbox question and an incident case by its short name and its group.
   Everything is matched in the browser from data the bundle already holds; nothing is sent anywhere. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { LESSONS, GLOSSARY_N, stageOf } from "./registry";
import { SECTION_INDEX } from "./searchdata";
import { GLOSSARY } from "../lessons/lesson20";
import { BRANCHES, leafHref } from "../lessons/mindmap";
import { go } from "./nav";
import { CASES, areaName } from "./cases";
import { DATE_ITEMS } from "./dates";
import { TOOL_TASKS, TOOL_GROUPS, toolsOf } from "./toolbox";

export type Kind = "Lessons" | "Sections" | "Glossary" | "Mind map" | "Pages" | "Incident cases" | "Toolbox" | "Key dates";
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

function buildIndex(): Indexed[] {
  const short = (n: number) => LESSONS.find(l => l.n === n)?.short || "";
  const items: Item[] = [];
  for (const l of LESSONS) { const st = stageOf(l.n); items.push({ kind: "Lessons", title: l.title, detail: `Lesson ${l.n} · ${l.blurb}`, href: `#/lesson/${l.n}`, more: `${l.short} ${l.blurb} lesson ${l.n} cs ${l.n} ${st ? st.name : ""}` }); }
  for (const r of SECTION_INDEX) items.push({ kind: "Sections", title: r.h, detail: `CS ${r.n} · ${short(r.n)}`, href: `#/lesson/${r.n}?s=${encodeURIComponent(r.s)}`, more: "" });
  for (const e of GLOSSARY) items.push({ kind: "Glossary", title: e.a, detail: e.x, href: `#/lesson/${GLOSSARY_N}?s=search-the-glossary&g=${encodeURIComponent(e.a)}`, more: `${e.x} ${e.m}` });
  for (const b of BRANCHES) {
    const n = lessonOf(b.page);
    if (!n) continue;
    for (const leaf of b.leaves) items.push({ kind: "Mind map", title: leaf.k, detail: `CS ${n} · ${leaf.d}`, href: leafHref(n - 1, leaf), more: `${leaf.d} ${b.name}` });
  }
  items.push({ kind: "Pages", title: "Home", detail: "The study path and your progress", href: "#/home", more: "start overview study path progress stages" });
  items.push({ kind: "Pages", title: "Mind map", detail: "The whole field at a glance: eight stages and their lessons", href: "#/map", more: "mindmap map overview stages lessons keywords" });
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
  // "lesson 12" and "cs 12" are names of that lesson: it comes first, whatever else holds the number. No other score
  // reaches 2, so nothing else moves.
  const named = /^(?:lesson|cs)(\d{1,2})$/.exec(qc);
  const namedHref = named ? `#/lesson/${Number(named[1])}` : "";
  const groups = new Map<Kind, { s: number; it: Item }[]>();
  for (const it of index) {
    let s = score(qt, qc, it);
    if (namedHref && it.kind === "Lessons" && it.href === namedHref) s = Math.max(s, 0) + 2;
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

export function SideSearch() {
  const index = useMemo(buildIndex, []);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const groups = useMemo(() => searchItems(index, q), [index, q]);
  const flat = useMemo(() => groups.flatMap(g => g.items), [groups]);
  const typed = tokens(q).join("").length >= 2;
  const show = open && typed;

  useEffect(() => { setActive(0); }, [q]);
  // "/" jumps to the box from anywhere, unless the reader is typing in another field or the sidebar is closed.
  useEffect(() => {
    const on = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || typingElsewhere(e.target)) return;
      const el = input.current;
      if (!el || el.closest("[inert]")) return;
      e.preventDefault();
      el.focus();
      el.select();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  useEffect(() => {
    if (!show) return;
    document.getElementById(`side-search-opt-${active}`)?.scrollIntoView({ block: "nearest" });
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
    <div className="side-search">
      <input ref={input} id="side-search" className="kit-field side-search-input" type="search" autoComplete="off" spellCheck={false}
        role="combobox" aria-label="Search topics" aria-expanded={show} aria-controls="side-search-list" aria-autocomplete="list"
        aria-activedescendant={show && flat.length ? `side-search-opt-${active}` : undefined}
        placeholder="Search topics" value={q}
        onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKey} />
      {!q && <span className="side-search-key" aria-hidden="true">/</span>}
      {show && (
        <div className="side-search-panel" id="side-search-list" role="listbox" aria-label="Search results" onMouseDown={e => e.preventDefault()}>
          {!flat.length && <div className="side-search-empty">No topic matches "{q.trim()}". Try a shorter word or an acronym.</div>}
          {groups.map(g => (
            <div key={g.kind} role="group" aria-label={g.kind}>
              <div className="side-search-group">{g.kind}</div>
              {g.items.map(it => {
                pos += 1;
                const k = pos;
                return (
                  <div key={it.kind + it.href + it.title} id={`side-search-opt-${k}`} role="option" aria-selected={k === active}
                    className={"side-search-opt" + (k === active ? " on" : "")} onMouseEnter={() => setActive(k)} onClick={() => pick(it)}>
                    <div className="side-search-title">{it.title}</div>
                    <div className="side-search-detail">{it.detail}</div>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
