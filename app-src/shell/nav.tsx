import { useEffect, useMemo, useState } from "react";
import { NavCtx, WordsCtx, useGrokTheme, Page, Text, Button } from "../kit";
import type { NavApi } from "../kit";
import { LESSONS, HUB_LESSONS, STUDY_ORDER, NOTE_ORDER, GLOSSARY_N, isNote, noteNo, lessonByPageId, MINDMAP_PAGE_ID, HUB_PAGE_ID } from "./registry";
import { LessonMap, hasLessonMap } from "./lessonmap";
import { LESSON_MAP, LESSON_TAIL } from "./lessonmapdata";
import { lessonWords } from "./words";
import { isWebPage } from "./api";

/** One part of the address, decoded. A broken escape (%E0%A4%A) stays as it was typed, so such an address is treated
    like any other address the app does not have (the page says it was not found) and not as an error. */
const part = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };
function parseHash(): { path: string[]; q: URLSearchParams } {
  const h = location.hash.replace(/^#\/?/, "");
  const [p, qs] = h.split("?");
  return { path: p ? p.split("/").map(part) : [], q: new URLSearchParams(qs || "") };
}
/** The address on screen. stamp is the number of its history entry (entryStamp, below). The shell makes it the key of
    the frame around the page (main.tsx): a page is then drawn anew for every entry and reads the note of the entry
    it is on. The stamp is read here, with the address, and not while a page is drawn: between a new address and its
    hashchange the entry has no stamp yet. */
export function useRoute() {
  const read = () => ({ ...parseHash(), stamp: entryStamp() });
  const [r, setR] = useState(read);
  const [nonce, setNonce] = useState(0);
  // arrived (below) was added as a listener before this one, so the entry has its stamp when this one runs
  useEffect(() => { const on = () => { setR(read()); setNonce(n => n + 1); }; window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
  return { ...r, nonce };
}
/* Back and Forward. Every entry this app has shown is stamped in history.state: a move through history lands on a
   stamped entry, and a new entry arrives with no stamp. Today's browsers fire popstate for a click on a link as
   well, so popstate cannot tell a real Back from a menu click. The answer is taken from the hashchange event: the
   browser's own event (isTrusted) on a stamped entry is a move through history. The event this file sends for a
   change the app makes itself (the same address again, or swapTo) is not one, and neither is any event on a new
   entry. The answer holds until the next change of address. It needs no clock and no pairing of two events, so a
   click made straight after a Back is not taken for one, and two Backs in a row are each seen.
   In two cases the browser sends no hashchange, because the address stays the same, and the popstate listener
   handles them: a move between two entries of one address (the page is drawn again, for the entry reached), and a
   click on a link to the address on screen (the browser puts a new, empty entry in place of this one, so its stamp
   and its notes are put back).
   The stamp is one number per entry. It starts from the clock so that entries stamped before a reload never share a
   number with entries stamped after it. */
const STAMP = "cslh";
type EntryState = Record<string, unknown>;
let stamps = Date.now();
let traversed = false;
let sameAddress = false;               // true only while the hashchange that moved() sends is being handled
let shownHash = "";                    // the address, the entry and the entry's state that the app drew last
let shownStamp = 0;
let shownState: EntryState | null = null;
const stamped = (st: unknown) => !!st && typeof (st as EntryState)[STAMP] === "number";
/** history.replaceState. A browser refuses it after too many calls in a short time (Safari: 100 in 30 seconds). A
    refused write is skipped: what is written is a convenience, and the next write is made again. */
function writeState(state: unknown, url?: string): boolean {
  try { if (url === undefined) history.replaceState(state, ""); else history.replaceState(state, "", url); return true; }
  catch { return false; }
}
function drawn() { shownHash = location.hash; shownStamp = entryStamp(); shownState = history.state as EntryState | null; }
/** hashchange: say whether this entry was reached through history, and stamp a new entry. */
function arrived(e: Event) {
  const known = stamped(history.state);
  traversed = known && (e.isTrusted || sameAddress);
  if (!known) writeState({ ...(history.state || {}), [STAMP]: ++stamps });
  drawn();
}
/** True when the entry on screen is the one the app drew last. When the browser has put an empty entry in its place
    (a link to the address on screen), the stamp and the notes are put back first. Only an entry that had its stamp
    is put back: one whose stamp the browser refused has none to restore, and writing its state again on every call
    (every scroll event) would use up the very allowance that ran out. */
function onShownEntry(): boolean {
  if (shownStamp && !stamped(history.state) && shownState && location.hash === shownHash) writeState(shownState);
  return entryStamp() === shownStamp;
}
/** popstate. With the address unchanged no hashchange follows, so the two cases named above are handled here. */
function moved(e: PopStateEvent) {
  if (location.hash !== shownHash) return;               // the address changed: its hashchange decides
  if (onShownEntry() || !stamped(e.state)) return;
  sameAddress = true;
  try { window.dispatchEvent(new HashChangeEvent("hashchange")); } finally { sameAddress = false; }
}
/** At load: the browser rebuilt this page for a step through history (Back from the text version, a restored tab). */
function loadedByHistory(): boolean {
  try { return (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "back_forward"; }
  catch { return false; }
}
if (typeof window !== "undefined") {
  // A stamped entry at load is one this app has shown before. Reached by Back or Forward it is an arrival through
  // history like any other; after a reload the page starts from its top.
  if (stamped(history.state)) traversed = loadedByHistory();
  else writeState({ ...(history.state || {}), [STAMP]: ++stamps });
  drawn();
  window.addEventListener("popstate", moved);
  window.addEventListener("hashchange", arrived);
}
/** True when the entry on screen was reached with Back or Forward (and not by a link, a button or a typed address). */
export function cameByHistory(): boolean { return traversed; }
/** The number of the entry on screen: the same again after Back or Forward, another for every new entry. */
export function entryStamp(): number {
  const st = history.state as Record<string, unknown> | null;
  return st && typeof st[STAMP] === "number" ? (st[STAMP] as number) : 0;
}
/** A small value kept with the history entry on screen, so Back and Forward find it again on that entry and on no
    other. A map keeps the branch and the item that are open this way. */
export function entryNote(key: string): unknown {
  const st = history.state as Record<string, unknown> | null;
  return st ? st[key] : undefined;
}
/** Write such a value. It is written only while the entry on screen is the one the app has drawn: between a step
    through history and its hashchange the page on screen still belongs to the entry before, and its note must not
    land on the new one. Returns false when nothing was written. */
export function noteOnEntry(key: string, value: unknown): boolean {
  if (!onShownEntry() || !writeState({ ...(history.state || {}), [key]: value })) return false;
  shownState = history.state as EntryState | null;
  return true;
}

/* The reader's place on a page: how far the page area is scrolled and which folds and folded sections are open. It
   is kept with the history entry, so Back and Forward return to it. A link, a menu click or a typed address makes a
   new entry and starts the page from its top with its folds shut.
   The note is written a moment after the last scroll or fold (a browser refuses many history writes in a row), and
   at once when a click may be about to leave the page. It is written only to the entry it was made for. */
export type Place = { y: number; open: string[] };
let openNow = new Set<string>();       // the folds and sections that are open on the page on screen
let placeOf = 0;                       // the entry openNow belongs to
let saveTimer = 0;
let saveFor = 0;
let savedFor = 0;                      // the entry and the scroll position of the note written last
let savedY = -1;
let held = false;                      // true while a step on a map scrolls the page (holdPlace)
const pageArea = () => document.querySelector<HTMLElement>(".main");
function savePlace() {
  saveTimer = 0;
  const m = pageArea();
  if (!m || held || entryStamp() !== saveFor) return;
  const y = Math.round(m.scrollTop);
  if (!noteOnEntry("place", { y, open: Array.from(openNow) })) return;
  savedFor = saveFor;
  savedY = y;
}
/** The page was scrolled, or a fold opened or shut: note the place soon. */
export function placeChanged() {
  if (held) return;
  onShownEntry();
  saveFor = entryStamp();
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(savePlace, 250);
}
/** A click may be about to leave the page: write the note now when one is waiting, or when the page has moved
    since the last one (a browser reports a scroll only with its next frame, which a quick click can beat). */
export function flushPlace() {
  if (held) return;
  onShownEntry();
  const m = pageArea();
  const here = entryStamp();
  if (!saveTimer && !(m && here && (here !== savedFor || Math.round(m.scrollTop) !== savedY))) return;
  window.clearTimeout(saveTimer);
  saveFor = here;
  savePlace();
}
/** A step on a map scrolls the page as it runs (buzan.tsx), and a spot halfway makes no sense afterwards. So until the
    step has ended the note says the top of the page, where the map is: a reader who leaves in the middle and comes
    back finds the map there. */
export function holdPlace(on: boolean) {
  if (!on) { if (held) { held = false; placeChanged(); } return; }
  held = true;
  window.clearTimeout(saveTimer);
  saveTimer = 0;
  if (noteOnEntry("place", { y: 0, open: Array.from(openNow) })) { savedFor = entryStamp(); savedY = 0; }
}
/** A fold (its path) or a folded section ("section:" and its id) opened or shut. Shutting one also forgets the folds
    inside it, so that a later visit does not open it again for their sake. */
export function foldChanged(key: string, open: boolean) {
  if (open === openNow.has(key)) return;
  if (open) openNow.add(key);
  else {
    const inside = (key.startsWith("section:") ? key.slice(8) : key) + "/";
    for (const k of Array.from(openNow)) if (k === key || k.startsWith(inside)) openNow.delete(k);
  }
  placeChanged();
}
/** Call once for each change of address, before the page is drawn. It gives the place to return to when the entry
    was reached with Back or Forward, else null, and starts the record of open folds for a new entry. */
export function arrivedPlace(): Place | null {
  const raw = cameByHistory() ? (entryNote("place") as { y?: unknown; open?: unknown } | null | undefined) : null;
  const place: Place | null = raw && typeof raw.y === "number" && Array.isArray(raw.open)
    ? { y: raw.y, open: raw.open.filter((x): x is string => typeof x === "string").slice(0, 400) } : null;
  const here = entryStamp();
  // an entry whose stamp was refused has the number 0, as every such entry has: its record starts anew each time
  if (here !== placeOf || !here) { placeOf = here; openNow = new Set(place ? place.open : []); }
  return place;
}

/** The lessons still link to each other by the page ids they had before they were numbered (#/page/<id>). This gives
    the address such a link means today: a lesson, the mind map or Home. Any other address comes back as it is. */
export function currentAddress(href: string): string {
  const m = /^#\/page\/([^/?]*)/.exec(href);
  if (!m) return href;
  const l = lessonByPageId(m[1]);
  return l ? `#/lesson/${l.n}` : m[1] === MINDMAP_PAGE_ID ? "#/map" : m[1] === HUB_PAGE_ID ? "#/home" : href;
}

/** Sent when the page on screen is asked for once more, by its name in the side menu or in the search. A map with
    something open goes back to the full map and takes the event (buzan.tsx); at the full map it leaves it alone. */
export const MAP_HOME = "cslh-map-home";
export function go(href: string) {
  const h = currentAddress(href.startsWith("#") ? href : "#" + href);
  if (location.hash !== h) { location.hash = h; return; }
  window.dispatchEvent(new Event(MAP_HOME, { cancelable: true }));
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** Change the address without adding a step to Back: for a switch inside one page that the address should still show. */
export function swapTo(href: string) {
  const h = href.startsWith("#") ? href : "#" + href;
  if (location.hash === h) return;
  // keeps the entry's stamp and notes (see above). If the browser refuses the write, let it replace the entry itself.
  if (!writeState(history.state, h)) { location.replace(h); return; }
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/** open: the folds of the reader's place, when the lesson was reached with Back or Forward. restore: the shell puts
    the page back where it was. The lesson then does no scrolling of its own, and the place alone says which folds
    are open: the folds an address names were noted with the place when they opened, unless the reader shut them.
    openAll: the address asked for every fold open (#/lesson/N?open=all), which hands a reader, a printer or an
    assistant the whole lesson at once. */
export function LessonView({ n, s = "", f = [], map = false, nonce, scroller = ".main", inDrawer = false, open, restore = false, openAll = false }: { n: number; s?: string; f?: string[]; map?: boolean; nonce: number; scroller?: string; inDrawer?: boolean; open?: string[]; restore?: boolean; openAll?: boolean }) {
  const t = useGrokTheme();
  const lesson = LESSONS.find(l => l.n === n);
  // Expand/Collapse all counters belong to one lesson visit: navigating (new lesson or deep link)
  // resets them, so folds on the next page start closed except the ones the link asks for.
  // The two buttons share one running number: the higher of the two is the button pressed last, so a fold that is
  // drawn later (inside a fold the reader opens) still knows which one to obey.
  const visit = `${n}|${nonce}`;
  const [ea, setEa] = useState({ visit: "", c: 0 });
  const [ca, setCa] = useState({ visit: "", c: 0 });
  const expandAll = ea.visit === visit ? ea.c : openAll && !restore ? 1 : 0;
  const collapseAll = ca.visit === visit ? ca.c : 0;
  const pressed = Math.max(expandAll, collapseAll) + 1;
  // anchor folds are a nested chain under section s: [f1, f2] -> "s/f1/f2"
  const foldPath = s && f.length ? s + "/" + f.join("/") : "";
  const kept = (open || []).join("|");
  const openFolds = useMemo(() => (restore ? open || [] : [...(foldPath ? [foldPath] : []), ...(s ? ["section:" + s] : [])]), [s, f.join(","), nonce, kept, restore]);
  const nav: NavApi = { go, openFolds, expandAll, collapseAll, onFold: inDrawer ? undefined : foldChanged, restored: restore };
  // The lesson map panel. Its open state belongs to the reader, not to one lesson: once opened it stays open while they
  // move between lessons, until they hide it. A link with map=1 (from the Mind map or the Notes map) opens it. The panel stands
  // above the text and is as tall as a screen, so it is part of the reader's place: each visit notes on its history
  // entry whether the panel was open, and Back and Forward draw the lesson with the panel as it was then, before the
  // shell returns to the place. The note is read on every arrival through history, also on an entry that has no
  // place noted (one the reader neither scrolled nor clicked on).
  const byHistory = !inDrawer && cameByHistory();
  const keptMap = () => { const v = entryNote("lmap"); return typeof v === "boolean" ? v : map; };
  const [mapOpen, setMapOpen] = useState(() => (byHistory ? keptMap() : map));
  const [mapFor, setMapFor] = useState(visit);
  if (mapFor !== visit) {                // another visit while the lesson view stays on screen
    setMapFor(visit);
    if (byHistory) setMapOpen(keptMap());
    else if (map) setMapOpen(true);
  }
  useEffect(() => { if (!inDrawer) noteOnEntry("lmap", mapOpen); }, [mapOpen, visit]);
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
    if (restore) return;                 // reached with Back or Forward: the shell returns to the reader's place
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
  // Previous and next follow the study path (stage by stage, glossary last), not the lesson numbers. The Notes lessons
  // are a path of their own: it starts at the Notes map and ends at a quiz on the Notes lessons.
  const note = isNote(n);
  const order = note ? NOTE_ORDER : [...STUDY_ORDER, GLOSSARY_N];
  const no = (l: number) => (note ? noteNo(l) : l);
  const at = order.indexOf(n);
  const prev = at > 0 ? LESSONS[order[at - 1] - 1] : undefined, next = at >= 0 && at < order.length - 1 ? LESSONS[order[at + 1] - 1] : undefined;
  return (
    <NavCtx.Provider value={nav}>
      <div className="lesson-bar">
        {/* web copy only: the same lesson as a plain page (tooling/build_text.cjs), which the desktop app does not
            carry. It stands beside the count as a link. Where the bar has no room for both beside the buttons, the
            link goes under the count (tooling/web/web.css), so it costs the bar no row. */}
        <span style={{ ...t.font.label, color: t.text.secondary }}><span className="lesson-count">{note ? `Notes ${noteNo(n)} of ${NOTE_ORDER.length}` : `Lesson ${n} of ${HUB_LESSONS}`}</span>{!inDrawer && isWebPage() && <> · <a id="lesson-text-link" className="linkish" href={`text/lesson-${String(n).padStart(2, "0")}.html`}>Text version</a></>}</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button label="Expand all" onClick={() => setEa({ visit, c: pressed })} />
          <Button label="Collapse all" onClick={() => setCa({ visit, c: pressed })} />
          {canMap && <button type="button" id="lesson-map-toggle" className="kit-btn kit-btn-quiet" aria-expanded={mapOpen} aria-controls="lesson-map" onClick={toggleMap}>{mapOpen ? "Hide lesson map" : "Lesson map"}</button>}
          {!inDrawer && <Button label={note ? `Quiz on Notes ${noteNo(n)}` : `Quiz on lesson ${n}`} variant="primary" onClick={() => go(`#/quiz?topic=${n}`)} />}
        </div>
      </div>
      {canMap && mapOpen && <div className="lmap-wrap" id="lesson-map"><LessonMap n={n} go={go} /></div>}
      {drawerSections.length > 1 && <nav className="drawer-sections" aria-label="Sections of this lesson"><span>Sections:</span>{drawerSections.map(x => <button key={x.s} type="button" className="linkish" onClick={() => jumpInDrawer(x.s)}>{x.h}</button>)}</nav>}
      <WordsCtx.Provider value={lessonWords(n, !inDrawer)}><C key={visit} /></WordsCtx.Provider>
      {!inDrawer && <div className="lesson-nav">
        {prev ? <Button label={`← ${no(prev.n)}. ${prev.short}`} onClick={() => go(`#/lesson/${prev.n}`)} /> : note ? <Button label="← Notes map" onClick={() => go("#/notes")} /> : <span />}
        {next ? <Button label={`${no(next.n)}. ${next.short} →`} variant="primary" onClick={() => go(`#/lesson/${next.n}`)} /> : <Button label="Take a mixed quiz →" variant="primary" onClick={() => go(note ? "#/quiz?from=notes" : "#/quiz")} />}
      </div>}
    </NavCtx.Provider>
  );
}

