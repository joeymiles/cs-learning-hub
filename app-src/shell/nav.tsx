import { useEffect, useMemo, useState } from "react";
import { NavCtx, useGrokTheme, Page, Text, Button } from "../kit";
import type { NavApi } from "../kit";
import { LESSONS, STUDY_ORDER, GLOSSARY_N } from "./registry";
import { LessonMap, hasLessonMap } from "./lessonmap";
import { LESSON_MAP, LESSON_TAIL } from "./lessonmapdata";

function parseHash(): { path: string[]; q: URLSearchParams } {
  const h = location.hash.replace(/^#\/?/, "");
  const [p, qs] = h.split("?");
  return { path: p ? p.split("/").map(decodeURIComponent) : [], q: new URLSearchParams(qs || "") };
}
export function useRoute() {
  const [r, setR] = useState(parseHash());
  const [nonce, setNonce] = useState(0);
  useEffect(() => { const on = () => { setR(parseHash()); setNonce(n => n + 1); }; window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
  return { ...r, nonce };
}
/* Back and Forward. Today's browsers fire popstate for a click on a link as well, so popstate alone cannot tell a real
   Back from a menu click. Every entry this app has shown is stamped in history.state: a move through history lands on
   a stamped entry, a new entry arrives with no stamp. The answer holds until the next new entry, with no clock, so a
   click made straight after a Back is not taken for one. */
const STAMP = "cslh";
let stamps = 0;
let traversed = false;
const stamped = (st: unknown) => !!st && typeof (st as Record<string, unknown>)[STAMP] === "number";
function stampEntry() {
  if (stamped(history.state)) return;
  traversed = false;                                   // an entry with no stamp is a new one
  history.replaceState({ ...(history.state || {}), [STAMP]: ++stamps }, "");
}
if (typeof window !== "undefined") {
  stampEntry();
  window.addEventListener("popstate", e => { traversed = stamped(e.state); });
  window.addEventListener("hashchange", stampEntry);
}
/** True when the entry on screen was reached with Back or Forward (and not by a link, a button or a typed address). */
export function cameByHistory(): boolean { return traversed; }
/** A small value kept with the history entry on screen, so Back and Forward find it again on that entry and on no
    other. The mind map keeps the stage and lesson that are open this way. */
export function entryNote(key: string): unknown {
  const st = history.state as Record<string, unknown> | null;
  return st ? st[key] : undefined;
}
export function noteOnEntry(key: string, value: unknown) {
  history.replaceState({ ...(history.state || {}), [key]: value }, "");
}

export function go(href: string) {
  const h = href.startsWith("#") ? href : "#" + href;
  if (location.hash === h) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h;
}

/** Change the address without adding a step to Back: for a switch inside one page that the address should still show. */
export function swapTo(href: string) {
  const h = href.startsWith("#") ? href : "#" + href;
  if (location.hash === h) return;
  history.replaceState(history.state, "", h);      // keeps the entry's stamp (see above)
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

export function LessonView({ n, s = "", f = [], map = false, nonce, scroller = ".main", inDrawer = false }: { n: number; s?: string; f?: string[]; map?: boolean; nonce: number; scroller?: string; inDrawer?: boolean }) {
  const t = useGrokTheme();
  const lesson = LESSONS.find(l => l.n === n);
  // Expand/Collapse all counters belong to one lesson visit: navigating (new lesson or deep link)
  // resets them, so folds on the next page start closed except the ones the link asks for.
  const visit = `${n}|${nonce}`;
  const [ea, setEa] = useState({ visit, c: 0 });
  const [ca, setCa] = useState({ visit, c: 0 });
  const expandAll = ea.visit === visit ? ea.c : 0;
  const collapseAll = ca.visit === visit ? ca.c : 0;
  const setExpandAll = (fn: (x: number) => number) => setEa({ visit, c: fn(expandAll) });
  const setCollapseAll = (fn: (x: number) => number) => setCa({ visit, c: fn(collapseAll) });
  // anchor folds are a nested chain under section s: [f1, f2] -> "s/f1/f2"
  const foldPath = s && f.length ? s + "/" + f.join("/") : "";
  const openFolds = useMemo(() => [...(foldPath ? [foldPath] : []), ...(s ? ["section:" + s] : [])], [s, f.join(","), nonce]);
  const nav: NavApi = { go, openFolds, expandAll, collapseAll };
  // The lesson map panel. Its open state belongs to the reader, not to one lesson: once opened it stays open while they
  // move between lessons, until they hide it. A link with map=1 (from the main mind map) opens it.
  const [mapOpen, setMapOpen] = useState(false);
  useEffect(() => { if (map) setMapOpen(true); }, [map, n, nonce]);
  const canMap = !inDrawer && hasLessonMap(n);
  const toggleMap = () => {
    const sc = document.querySelector(scroller);
    if (mapOpen) {
      // The panel sits above the reader. Taking it away would pull the text up by its height, so scroll back by the same amount.
      const h = document.getElementById("lesson-map")?.offsetHeight || 0;
      if (sc && h) sc.scrollTop = Math.max(0, sc.scrollTop - h);
      setMapOpen(false);
    } else {
      setMapOpen(true);
      sc?.scrollTo({ top: 0, behavior: "smooth" });
    }
  };
  useEffect(() => {
    const main = document.querySelector(scroller);
    if (!s && !f.length) { main?.scrollTo({ top: 0 }); return; }
    const id = setTimeout(() => {
      let el: Element | null = null;
      if (foldPath) el = Array.from(document.querySelectorAll(scroller + " [data-fold]")).find(x => x.getAttribute("data-fold") === foldPath) || null;
      if (!el && s) el = document.querySelector(scroller + " #" + CSS.escape(s));
      if (el) {
        // The lesson bar sticks to the top of the page. Scrolling the target to the very top would hide its heading
        // behind that bar, so stop just below it. In the quiz drawer the bar does not stick and covers nothing.
        const sc = document.querySelector(scroller);
        const bar = sc?.querySelector(".lesson-bar");
        const cover = bar && getComputedStyle(bar).position === "sticky" ? bar.getBoundingClientRect().height : 0;
        if (sc) sc.scrollTo({ top: Math.max(0, sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - cover - 12), behavior: "smooth" });
        else el.scrollIntoView({ behavior: "smooth", block: "start" });
        el.classList.add("flash"); setTimeout(() => el && el.classList.remove("flash"), 2200);
      }
    }, 180);
    return () => clearTimeout(id);
  }, [n, nonce]);
  if (!lesson) return <Page title="Lesson not found"><Text>That lesson does not exist.</Text></Page>;
  // In the quiz drawer a link must not change the page route (that would leave the quiz), so the sections are plain
  // buttons that scroll inside the drawer.
  const drawerSections = inDrawer ? [...(LESSON_MAP[n] || []), ...(LESSON_TAIL[n] || [])] : [];
  const jumpInDrawer = (sid: string) => {
    const sc = document.querySelector(scroller);
    const el = sc ? sc.querySelector("#" + CSS.escape(sid)) : null;
    if (sc && el) sc.scrollTo({ top: Math.max(0, sc.scrollTop + el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12), behavior: "smooth" });
  };
  const C = lesson.C;
  // Previous and next follow the study path (stage by stage, glossary last), not the lesson numbers.
  const order = [...STUDY_ORDER, GLOSSARY_N];
  const at = order.indexOf(n);
  const prev = at > 0 ? LESSONS[order[at - 1] - 1] : undefined, next = at >= 0 && at < order.length - 1 ? LESSONS[order[at + 1] - 1] : undefined;
  return (
    <NavCtx.Provider value={nav}>
      <div className="lesson-bar">
        <span style={{ ...t.font.label, color: t.text.secondary }}>Lesson {n} of {LESSONS.length}</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button label="Expand all" onClick={() => setExpandAll(x => x + 1)} />
          <Button label="Collapse all" onClick={() => setCollapseAll(x => x + 1)} />
          {canMap && <button type="button" id="lesson-map-toggle" className="kit-btn kit-btn-quiet" aria-expanded={mapOpen} aria-controls="lesson-map" onClick={toggleMap}>{mapOpen ? "Hide lesson map" : "Lesson map"}</button>}
          {!inDrawer && <Button label={`Quiz on lesson ${n}`} variant="primary" onClick={() => go(`#/quiz?topic=${n}`)} />}
        </div>
      </div>
      {canMap && mapOpen && <div className="lmap-wrap" id="lesson-map"><LessonMap n={n} go={go} /></div>}
      {drawerSections.length > 1 && <nav className="drawer-sections" aria-label="Sections of this lesson"><span>Sections:</span>{drawerSections.map(x => <button key={x.s} type="button" className="linkish" onClick={() => jumpInDrawer(x.s)}>{x.h}</button>)}</nav>}
      <C key={visit} />
      {!inDrawer && <div className="lesson-nav">
        {prev ? <Button label={`← ${prev.n}. ${prev.short}`} onClick={() => go(`#/lesson/${prev.n}`)} /> : <span />}
        {next ? <Button label={`${next.n}. ${next.short} →`} variant="primary" onClick={() => go(`#/lesson/${next.n}`)} /> : <Button label="Take a mixed quiz →" variant="primary" onClick={() => go("#/quiz")} />}
      </div>}
    </NavCtx.Provider>
  );
}

