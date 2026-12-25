/* The maps of the app. The Mind map, the Tool map, the Practice map and the Notes map are this one drawing with other
   contents, so they look alike, work alike and have one size. A page hands over its center, its numbered branches, the
   items on each branch and the keywords of each item. The controls above the drawing, the colors and the steps are here.

   Three steps, one picture. The full map shows every branch with its items. A click on a branch opens it: its items
   spread apart and their keywords come out. A click on an item spreads its keywords and explains each one, and from
   there a keyword or the item's name leads to a page. Nothing is swapped for another drawing: a camera (the SVG
   viewBox) glides over one picture, so nothing jumps or changes sides. The full map stands there at once when the page
   opens; only a step the reader takes is animated, and not even that when the system asks for reduced motion.

   Two layouts of the picture. Wide: the center in the middle, the first branches down the right side and the rest up
   the left, so the numbers read clockwise, and the keywords beside their item. Tall (a phone, or a narrow window beside
   the side menu): the center on top and every branch under it in number order, hung on one rail down the left side,
   with the keywords under their item. Small lines are set larger there, so that no text falls under 11px on a 320px
   phone. The branches are drawn in number order in both, so Tab and a screen reader follow the numbers. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, MouseEvent, RefObject } from "react";
import { flushSync } from "react-dom";
import { useGrokTheme, Button, Segmented, Text } from "../kit";
import { LEVEL_INFO, LEVEL_KEYS } from "./registry";
import type { LevelKey } from "./registry";
import { KNOW_INFO, KNOW_ORDER, gapIds, knowText, summarise } from "./know";
import type { Know, KnowState } from "./know";
import { shuffle, runOrder } from "./shuffle";
import { apiPost } from "./api";
import { go, cameByHistory, entryNote, holdPlace, noteOnEntry, MAP_HOME } from "./nav";
import type { Boot } from "./main";
import type { QBank, QuizConfig } from "./quiz";

/** One keyword. know: the reader's result on exactly this keyword, when there is one; else it takes its item's color. */
export type MapWord = { label: string; text: string; href: string; know?: Know };
/** One pill. label is what the pill says and name says it in full. hint is the line above the map while the item is
    open, open the button to its page and enter the line under its pill that says the same. "all": not tied to one level.
    know and says: the reader's result on this item and that result in words. quiz: the questions a quiz on this item's
    gaps may take, when those are not the ones the result counts. later: while the item keeps its questions back, what
    the button for that quiz says instead, and why. */
export type MapItem = {
  id: string; label: string; name: string; hint: string; level: LevelKey | "all"; href: string; open: string; enter: string;
  more?: { label: string; href: string }; words: MapWord[]; know?: Know; says?: string; quiz?: string[]; later?: { label: string; why: string };
};
/** One numbered branch. title names it with its number, holds says what is on it and back is the button that returns to it. */
export type MapBranch = { id: string; name: string; ask: string; title: string; holds: string; back: string; hint: string; items: MapItem[] };
/** A page that belongs to the map but to no branch: one pill under the center, on a dashed line. */
type MapBelow = { id: string; label: string; href: string; aria: string };

/* ---------------- what the colors mean: one choice for every map ---------------- */
type MapMode = "level" | "know";
type MapColors = { mode: MapMode; setMode: (m: MapMode) => void };
// The choice the reader made last in this run of the app. A map is built again on every visit, and the saved setting it
// starts from is only read again after a restart or a finished quiz, so the choice is kept here as well.
let LAST_MODE: MapMode | null = null;
/** Colors by lesson level, or by the reader's own quiz results. The choice holds for every map and is saved. Nothing
    else is stored for it: the results come from the quiz statistics and the missed deck the app already keeps. */
export function useMapColors(boot: Boot): MapColors {
  const [mode, set] = useState<MapMode>(LAST_MODE || (boot.settings.mapMode === "know" ? "know" : "level"));
  return { mode, setMode: m => { LAST_MODE = m; set(m); apiPost("/api/settings", { mapMode: m }).catch(() => {}); } };
}
/** What the legend says about an item that is not tied to one level. */
const EVERY_LEVEL = { name: "Every level", blurb: "A quiz is not tied to one level." };
// The fill of such a pill: the four level colors, blended from left to right. app.css gives the legend's chip the same look.
const EVERY_LEVEL_FILL = "url(#buzan-every-level)";
const LEVEL_STOPS = ["var(--lv-entry)", "var(--lv-beginner)", "var(--lv-intermediate)", "var(--lv-advanced)"];
const KNOW_TEXT: Record<KnowState, "success" | "accent" | "danger" | "secondary"> = { known: "success", partly: "accent", missed: "danger", new: "secondary", none: "secondary" };
const GAP_QUIZ = 10;   // questions in one quiz on the reader's gaps
/** Under "What I know" while there is nothing to color by: the map then keeps its level colors. */
const NO_BANK = "The quiz questions have not loaded, so the map shows the lesson levels.";
/** What I know needs the quiz questions, and after a reload they come a moment later than the page. The map waits for them out
    of sight, this many milliseconds after the start of the app at most: it would change its colors and move down otherwise. */
const PATIENCE = 1500, STARTED = performance.now();

// The branch and the item that are open are kept with the history entry of this visit (noteOnEntry in nav.tsx).
// Following a keyword and pressing Back returns to that view, on that entry and on no other; cameByHistory tells a real
// Back from a click. A map opened from the menu starts at the full map, and so does one that was reloaded. The name of
// the map on screen, picked in the menu or in the search, sends MAP_HOME: with something open the map goes back to the
// full map and takes the event. At the full map it leaves the event alone, and the menu then folds its own list.
type Spot = { b: number | null; i: number | null };
const FULL: Spot = { b: null, i: null };
function spotOfEntry(id: string, branches: MapBranch[]): Spot {
  const m = entryNote("map") as { map?: unknown; branch?: unknown; item?: unknown } | null | undefined;
  const b = m && m.map === id ? branches.findIndex(x => x.id === m.branch) : -1;
  if (b < 0) return FULL;
  const i = branches[b].items.findIndex(x => x.id === m!.item);
  return { b, i: i < 0 ? null : i };
}

/** The line above the full map of a map whose branches are groups, in the wide layout and in the column. */
export const GROUP_START = {
  wide: "Start at the center and follow the group numbers clockwise from the top right. Click a group to open it.",
  tall: "Follow the group numbers down. Click a group to open it.",
};

/* ---------------- measures, in units of the drawing ---------------- */
// The wide drawing is W wide, with an empty margin on either side. In a room that would bring its scale under K_FULL
// pixels per unit the margins give way first, down to W_LEAST.
const W = 2400, W_LEAST = 2172, K_FULL = 0.375, TOP = 60, BW = 700, PILL_H = 108, L_H = 78, STEP = 96, L_GAP = 26, B_GAP = 64;
const TALL_W = 800, TALL_CX = 400, TALL_X = 84, RAIL = 40;
const EDGE = 50;                                   // what an open view leaves free on both sides
// Wide: how far apart the keywords of an open branch stand, what a row of them needs at least, how far they stand from
// the pill, and how long a line of explanation may get.
const KS = 38, ROW_PAD = 36, ROW_MIN = 136, KGAP = 120, TEXT_W = 860, NAME_W = 470;
const WORD_TOP = 34, WORD_GAP = 30;
// Tall: the keywords hang on a line of their own under the pill.
const T_LINE = 34, T_DOT = 62, T_TEXT = 82, T_W = TALL_W - 16 - (TALL_X + 56 + T_TEXT);
const FACE = {
  wide: { ask: 31, sub: 31, below: 31, small: 26, name: 28, grow: 2, text: 26, line: 32, know: 26, knowLine: 32 },
  tall: { ask: 31, sub: 31, below: 32, small: 31, name: 31, grow: 0, text: 31, line: 38, know: 31, knowLine: 38 },
};
/* ---------------- measures, in pixels ---------------- */
// The room the map gets decides, not the window: the desktop app keeps its side menu on screen.
const WIDE_FROM = 772, MAX_WIDE = 1180, MAX_TALL = 430, MIN_TALL = 288;
// Before the room has been measured: a guess from the window. The first picture is drawn after the measuring.
const FIRST_GUESS = "(max-width: 760px)";
const BAR_GAP = 14;                                // under the buttons of an open view
// An open view is at least this many units wide, so that a short branch is not blown up. Its frame fits the window
// together with the controls above it, as long as that leaves it LEAST_H pixels and a scale (pixels per unit) of K_GOOD;
// else it takes the whole window. The scale never goes under K_LOW: in a very low window the frame passes the lower edge.
const VIEW_W = 1700, LEAST_H = 480, K_GOOD = 0.48, K_LOW = 0.45;
const UNDER = 28;                                  // left free under the frame when the controls are in view with it

/* ---------------- text: how wide it is, and where a long line breaks ---------------- */
let pen: CanvasRenderingContext2D | null | undefined;
const WIDTHS = new Map<string, number>();
/** The width of one word at size 1. Kept, because the same words come back in every layout. */
function wordW(word: string, weight: number, family: string): number {
  const key = weight + "|" + word;
  let w = WIDTHS.get(key);
  if (w === undefined) {
    if (pen === undefined) pen = typeof document === "undefined" ? null : document.createElement("canvas").getContext("2d");
    if (pen) { pen.font = `${weight} 100px ${family}`; w = pen.measureText(word).width / 100; } else w = word.length * 0.54;
    WIDTHS.set(key, w);
  }
  return w;
}
function textW(s: string, size: number, weight: number, family: string): number {
  const words = s.split(" ");
  return size * (words.reduce((n, x) => n + wordW(x, weight, family), 0) + (words.length - 1) * wordW("\u00a0", weight, family));
}
/** The lines of a text that may be `max` wide. When it needs more than one, they are made about equally long. */
function wrap(s: string, size: number, weight: number, max: number, family: string): string[] {
  const words = s.split(" "), wide = words.map(x => size * wordW(x, weight, family)), gap = size * wordW("\u00a0", weight, family);
  const fill = (limit: number) => {
    const out: string[] = []; let line = "", at = 0;
    words.forEach((x, k) => {
      if (line && at + gap + wide[k] > limit) { out.push(line); line = x; at = wide[k]; }
      else { line = line ? line + " " + x : x; at += (at ? gap : 0) + wide[k]; }
    });
    out.push(line);
    return out;
  };
  let best = fill(max);
  if (best.length < 2) return best;
  for (let lo = max / 2, hi = max, k = 0; k < 6; k++) {
    const mid = (lo + hi) / 2, tried = fill(mid);
    if (tried.length <= best.length) { best = tried; hi = mid; } else lo = mid;
  }
  return best;
}

/* ---------------- the layout ----------------
   Every place has two values: where a thing stands on the full map and where it stands once its branch is open; a
   keyword has one for the open branch and one for the open item. The picture in between is a mix of the two. */
/** at / to: the keyword's line, below the top of its pill, with the branch open and with the item open. */
type Word = { at: number; to: number; high: number; name: string[]; text: string[]; know: string[] };
/** closed / open: the top of the pill. top, end and reach: what the open item needs. */
type Row = { closed: number; open: number; words: Word[]; top: number; end: number; reach: number };
type Block = { n: number; b: MapBranch; x: number; y: number; dir: 1 | -1; rows: Row[]; end: number; openEnd: number; reach: number };
type Geo = { tall: boolean; w: number; h: number; cx: number; cy: number; blocks: Block[]; trunk: string; belowTop: number };
const blockH = (n: number) => PILL_H + L_GAP + Math.max(0, n - 1) * STEP + L_H;
const plain = (s: string) => s.replace(/`/g, "");
/** With a full stop, unless it ends in a mark of its own. For the names a screen reader says. */
const stop = (s: string) => (/[.?!]$/.test(s) ? s : s + ".");

function block(n: number, b: MapBranch, x: number, y: number, dir: 1 | -1, tall: boolean, knowing: boolean, family: string): Block {
  const f = tall ? FACE.tall : FACE.wide, first = y + PILL_H + L_GAP;
  const rows: Row[] = [];
  let top = first, reach = NAME_W;
  b.items.forEach((it, j) => {
    const closed = first + j * STEP;
    const words: Word[] = it.words.map(w => ({
      at: 0, to: 0, high: 0,
      name: tall ? wrap(plain(w.label), f.name, 600, T_W, family) : [plain(w.label)],
      text: wrap(plain(w.text), f.text, 400, tall ? T_W : TEXT_W, family),
      know: knowing && w.know ? wrap(knowText(w.know), f.know, 600, tall ? T_W : TEXT_W, family) : [],
    }));
    if (tall) {
      // the pill, a small line under it, then one keyword under the other
      let at = L_H + 86, to = L_H + 132;
      for (const w of words) {
        w.at = at; w.to = to;
        w.high = (w.name.length + w.text.length) * f.line + w.know.length * f.knowLine;
        at += w.name.length * f.line + 10; to += w.high + 26;
      }
      const lastA = words.length ? at - 10 - f.line / 2 : L_H + 46, lastB = words.length ? to - 26 - f.line / 2 : L_H + 86;
      rows.push({ closed, open: top, words, top: top - 20, end: top + lastB + 14, reach: T_W });
      top += lastA + 46;
    } else {
      // the pill stands in the middle of its row and the keywords spread around that middle
      const h = Math.max(ROW_MIN, words.length * KS + ROW_PAD), open = top + (h - L_H) / 2, mid = L_H / 2;
      for (const w of words) w.high = WORD_TOP + f.line + (w.text.length - 1) * f.line + 10 + w.know.length * f.knowLine;
      const total = words.reduce((s, w) => s + w.high + WORD_GAP, -WORD_GAP);
      let to = mid - total / 2;
      words.forEach((w, k) => { w.at = mid + (k - (words.length - 1) / 2) * KS; w.to = to + WORD_TOP; to += w.high + WORD_GAP; });
      const widest = Math.max(NAME_W, ...words.flatMap(w => [textW(w.name[0], f.name + f.grow, 600, family), ...w.text.map(s => textW(s, f.text, 400, family)), ...w.know.map(s => textW(s, f.know, 600, family))]));
      reach = Math.max(reach, ...words.map(w => textW(w.name[0], f.name, 600, family)));
      rows.push({ closed, open, words, top: open + Math.min(-16, mid - total / 2), end: open + Math.max(L_H + 84, mid + total / 2), reach: widest });
      top += h;
    }
  });
  return { n, b, x, y, dir, rows, end: y + blockH(b.items.length), openEnd: tall ? top - 22 : top + 6, reach };
}

/** wide: the width of the drawing. The column has one width only. */
function layout(branches: MapBranch[], rightN: number, below: boolean, tall: boolean, wide: number, knowing: boolean, family: string): Geo {
  const size = (a: number) => blockH(branches[a].items.length);
  if (tall) {
    const cy = TOP + 104, belowTop = cy + 112 + 56;
    let y = (below ? belowTop + 76 : cy + 112) + 66;
    const blocks = branches.map((b, a) => { const blk = block(a + 1, b, TALL_X, y, 1, true, knowing, family); y += size(a) + B_GAP; return blk; });
    const lastPy = blocks[blocks.length - 1].y + PILL_H / 2;
    // one thick rail from the center down the left side; a curved arm leads from it into each branch
    const trunk = `M${TALL_CX - 190},${cy} C${RAIL + 60},${cy} ${RAIL},${cy + 50} ${RAIL},${cy + 150} V${Math.max(cy + 150, lastPy - 70)}`;
    return { tall, w: TALL_W, h: y - B_GAP + 40, cx: TALL_CX, cy, blocks, trunk, belowTop };
  }
  const right = branches.slice(0, rightN).map((_, k) => k), left = branches.slice(rightN).map((_, k) => branches.length - 1 - k);
  const colH = (ids: number[]) => ids.reduce((s, a) => s + size(a), 0) + Math.max(0, ids.length - 1) * B_GAP;
  const hMax = Math.max(colH(right), colH(left)), cx = wide / 2, cy = TOP + hMax / 2;
  const place = (ids: number[], x: number, dir: 1 | -1) => {
    let y = TOP + (hMax - colH(ids)) / 2;
    return ids.map(a => { const blk = block(a + 1, branches[a], x, y, dir, false, knowing, family); y += size(a) + B_GAP; return blk; });
  };
  const blocks = [...place(right, cx + 370, 1), ...place(left, cx - 370 - BW, -1)].sort((a, b) => a.n - b.n);
  return { tall, w: wide, h: Math.max(TOP + hMax + 40, below ? cy + 300 + 76 + 40 : 0), cx, cy, blocks, trunk: "", belowTop: cy + 300 };
}

/* ---------------- motion ---------------- */
/** Where the camera stands: the corner of the drawing it shows, its units per pixel, and the height of the frame in pixels. */
type Cam = { x: number; y: number; s: number; h: number };
const mixCam = (p: Cam, q: Cam, k: number): Cam => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k, s: p.s + (q.s - p.s) * k, h: p.h + (q.h - p.h) * k });
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const remap = (x: number, lo: number, hi: number) => clamp01((x - lo) / (hi - lo));
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const ease = (x: number) => { const k = clamp01(x); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const lessMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** One leg of a move. top and cam: where the frame and the camera were at its start. goal: where the frame's top should
    end in the window, worked out as soon as the line above the map has its new text. at: how far the page was scrolled
    when the leg last set it, and own: what the reader has scrolled since the leg began. */
type Leg = { top: number; cam: Cam; from: Spot; to: Spot; a0: number; a1: number; f0: number; f1: number; goal: number | null; at: number; own: number };
// a key held down is one press: it must not run through the steps and on to a page
const onKey = (act: () => void) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) act(); } };
const onClick = (act: () => void) => (e: MouseEvent) => { e.stopPropagation(); act(); };

/** rightN: how many branches go down the right side of the wide layout. start: the line above the full map, per layout.
    everywhere: what a gaps quiz over the whole map is about. levelTip and knowTip: what the legend says about a level
    and about a result. */
export function BuzanMap({ id, label, center, sub, branches, rightN, below, start, colors, knowNote, everywhere, levelTip, knowTip, boot, questions, startQuiz }: {
  id: string; label: string; center: string[]; sub: string; branches: MapBranch[]; rightN: number; below?: MapBelow; start: { wide: string; tall: string };
  colors: MapColors; knowNote: string; everywhere: string; levelTip?: (k: LevelKey) => string; knowTip?: (k: KnowState) => string;
  boot: Boot; questions: QBank | null; startQuiz: (c: QuizConfig) => void;
}) {
  const t = useGrokTheme(), font = t.font.family;
  const knowing = colors.mode === "know" && !!questions;
  const [patient, setPatient] = useState(() => colors.mode === "know" && !questions && performance.now() < STARTED + PATIENCE);
  useEffect(() => {
    if (!patient) return;
    const h = setTimeout(() => setPatient(false), STARTED + PATIENCE - performance.now());
    return () => clearTimeout(h);
  }, []);
  // What is open. a: how far the branch is open, f: how far the item is, both as plain time from 0 to 1; what is drawn
  // applies its own easing. dest: where the move in flight is heading, which the line above the map and the buttons follow.
  const back = useRef(cameByHistory() ? spotOfEntry(id, branches) : FULL).current;
  const view = useRef({ ...back, a: back.b !== null ? 1 : 0, f: back.i !== null ? 1 : 0 });
  const dest = useRef<Spot>(back);
  const [, repaint] = useState(0);
  const token = useRef(0);                          // a newer move ends the one in flight
  const leg = useRef<Leg | null>(null);
  const camera = useRef<Cam>({ x: 0, y: 0, s: 1, h: 1 });
  const controls = useRef<HTMLDivElement>(null), room = useRef<HTMLDivElement>(null), frame = useRef<HTMLDivElement>(null);
  const sizeB = useRef<HTMLDivElement>(null), sizeI = useRef<HTMLDivElement>(null), barWide = useRef(0);
  const v = view.current, d = dest.current;
  // after a reload the note still names what was open before it, and a later Back would open that
  useEffect(() => { if (back.b === null && entryNote("map")) noteOnEntry("map", null); }, []);

  /* ---- the room on the page ---- */
  const scroller = () => frame.current?.closest<HTMLElement>(".main, .drawer-body") || (document.scrollingElement as HTMLElement);
  const areaOf = (sc: HTMLElement) => (sc === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : sc.getBoundingClientRect());
  const [size, setSize] = useState({ room: 0, area: 0, above: 0, barB: 36, barI: 36 });
  /** True when the room has changed: the map is then drawn once more before anything of it is shown. */
  const measure = (): boolean => {
    const el = room.current, top = controls.current, fr = frame.current;
    if (!el || !top || !fr || el.clientWidth < 10 || (typeof matchMedia === "function" && matchMedia("print").matches)) return false;   // on paper the picture of the screen is only scaled (app.css)
    const sc = scroller(), area = areaOf(sc), scrollBar = sc.offsetWidth - sc.clientWidth;
    // A view so short that the page needs no scroll bar would get more room, grow, need the bar again, and so on. So the
    // room is always the one beside a scroll bar, once this page has had one.
    barWide.current = Math.max(barWide.current, scrollBar);
    const next = { room: el.clientWidth - (barWide.current - scrollBar), area: Math.round(area.bottom - area.top), above: Math.round(el.getBoundingClientRect().top - top.getBoundingClientRect().top), barB: sizeB.current!.offsetHeight, barI: sizeI.current!.offsetHeight };
    if ((Object.keys(next) as (keyof typeof next)[]).every(k => Math.abs(size[k] - next[k]) < 1)) return false;
    setSize(next);
    return true;
  };
  const measureNow = useRef(measure);
  measureNow.current = measure;
  useEffect(() => {
    const on = () => { measureNow.current(); };
    window.addEventListener("resize", on);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(on);
    if (ro && room.current) ro.observe(room.current);
    return () => { window.removeEventListener("resize", on); if (ro) ro.disconnect(); };
  }, []);
  const tall = size.room ? size.room < WIDE_FROM : typeof matchMedia === "function" && matchMedia(FIRST_GUESS).matches;
  const w = !size.room ? (tall ? 340 : 1000) : tall ? Math.max(MIN_TALL, Math.min(size.room, MAX_TALL)) : Math.min(size.room, MAX_WIDE);
  const wide = tall ? TALL_W : Math.round(Math.max(W_LEAST, Math.min(W, w / K_FULL)));
  const geo = useMemo(() => layout(branches, rightN, !!below, tall, wide, knowing, font), [branches, rightN, !!below, tall, wide, knowing, font]);
  const face = tall ? FACE.tall : FACE.wide;

  /* ---- the three views ---- */
  const viewOf = ({ b, i }: Spot): Cam => {
    if (b === null) return { x: 0, y: 0, s: geo.w / w, h: geo.h * w / geo.w };
    const blk = geo.blocks[b], r = i !== null ? blk.rows[i] : null;
    const y0 = r ? r.top : blk.y - 14, y1 = r ? r.end : blk.openEnd, high = y1 - y0;
    const bar = (r ? size.barI : size.barB) + BAR_GAP;      // the buttons stand in the frame, above what is open
    if (tall) { const s = geo.w / w; return { x: 0, y: y0 - bar * s, s, h: high / s + bar }; }
    const reach = r ? r.reach : blk.reach;
    const x0 = blk.dir > 0 ? blk.x - EDGE : blk.x - KGAP - reach - EDGE, x1 = blk.dir > 0 ? blk.x + BW + KGAP + reach + EDGE : blk.x + BW + EDGE;
    const most = w / Math.max(VIEW_W, x1 - x0);
    let h = size.area - UNDER - size.above, k = Math.min(most, (h - bar) / high);
    if (h < LEAST_H || k < Math.min(most, K_GOOD)) { h = size.area - 8; k = Math.min(most, (h - bar) / high); }
    if (k < Math.min(most, K_LOW)) { k = Math.min(most, K_LOW); h = high * k + bar; }
    const s = 1 / k;
    // what is left over goes above and below, a little more of it below
    return { x: (x0 + x1 - w * s) / 2, y: y0 - bar * s - ((h - bar) * s - high) * 0.4, s, h };
  };
  let cam = viewOf(FULL);
  if (v.b !== null) {
    cam = mixCam(cam, viewOf({ b: v.b, i: null }), ease(v.a));
    if (v.i !== null) cam = mixCam(cam, viewOf({ b: v.b, i: v.i }), ease(v.f));
  }
  camera.current = cam;

  /* ---- where the page is scrolled while the map moves ----
     The frame changes its height with the view, and the line above it its length. So the page does not scroll by itself:
     each leg of a move has a place in the window for the top of the frame to go to, on the camera's own clock. What the
     reader scrolls meanwhile is added to that way. (Giving up the way instead would leave the branch out of view: the
     frame goes on changing its height under the reader's hand.) It is read before the frame changes: a page that has
     become shorter is moved by the browser as well. */
  const going = leg.current;
  if (going && going.goal !== null) { const at = scroller().scrollTop; going.own += going.at - at; going.at = at; }
  const goalOf = (p: Leg, now: number, sc: HTMLElement): number => {
    const area = areaOf(sc), to = viewOf(p.to), px = (y: number) => (y - to.y) / to.s;
    let top = p.top;
    // Opening: the controls and the frame are shown together when both fit, else the frame alone. Nothing scrolls when
    // that is so already; in the tall layout it is enough that the frame is in view.
    if (p.to.b !== null) {
      const above = now - controls.current!.getBoundingClientRect().top, both = above + to.h + UNDER <= area.bottom - area.top + 2;
      const inView = both && !tall ? top - above >= area.top + 8 : top >= area.top - 1;
      if (!inView || top + to.h > area.bottom + 4) top = both ? area.top + 16 + above : area.top + 4;
    }
    // going back: what was open stays in view, and in the tall layout it stays where it is
    if (p.from.b !== null) {
      const blk = geo.blocks[p.from.b], r = p.from.i !== null ? blk.rows[p.from.i] : null;
      let span: [number, number] | null = null;
      if (p.to.b === null) {
        const was = r ? r.open : blk.y, is = r ? r.closed : blk.y;
        if (tall) top = p.top + (was - p.cam.y) / p.cam.s - px(is);
        span = tall ? [is, is + PILL_H] : [blk.y, blk.end];
      } else if (r && p.to.i === null) span = [r.open, r.open + L_H + 60];
      if (span) top = Math.max(Math.min(top, area.bottom - 12 - px(span[1])), area.top + 12 - px(span[0]));
    }
    // as far as the page can scroll once the frame has its new height
    const at = sc.scrollTop, most = Math.max(0, sc.scrollHeight - sc.clientHeight - frame.current!.offsetHeight + to.h);
    return now + at - Math.max(0, Math.min(most, at + now - top));
  };
  useLayoutEffect(() => {
    if (measure()) return;                          // the place to scroll to depends on the new room
    const p = leg.current, fr = frame.current;
    if (!p || !fr) return;
    const sc = scroller(), now = fr.getBoundingClientRect().top;
    if (p.goal === null) p.goal = goalOf(p, now, sc);
    const [k0, k1, k] = p.a1 !== p.a0 ? [ease(p.a0), ease(p.a1), ease(v.a)] : [ease(p.f0), ease(p.f1), ease(v.f)];
    const want = p.top + p.own + (p.goal - p.top) * (k1 === k0 ? 1 : (k - k0) / (k1 - k0));
    if (Math.abs(now - want) > 0.4) sc.scrollTop += now - want;
    p.at = sc.scrollTop;
  });
  useEffect(() => () => { token.current++; holdPlace(false); }, []);    // the page is left: a move in flight ends here

  /* ---- moving ---- */
  /** Draws the map as the clock stands, now and not when React gets to it: the effect above scrolls the page for the leg
      under way, so the last picture of a leg has to be there before the leg ends. After a stutter it may hold half the way. */
  const draw = () => flushSync(() => repaint(n => n + 1));
  const run = (to: Spot, a1: number, f1: number, ms: number, my: number) => new Promise<boolean>(done => {
    const a0 = v.a, f0 = v.f, time = lessMotion() ? 0 : ms * Math.max(Math.abs(a1 - a0), Math.abs(f1 - f0));
    leg.current = { top: frame.current!.getBoundingClientRect().top, cam: camera.current, from: { b: v.b, i: v.i }, to, a0, a1, f0, f1, goal: null, at: 0, own: 0 };
    if (time <= 0) { v.a = a1; v.f = f1; draw(); requestAnimationFrame(() => done(token.current === my)); return; }
    repaint(n => n + 1);
    let s = -1;
    const tick = (n: number) => {
      if (token.current !== my) { done(false); return; }
      if (s < 0) s = n;
      const p = Math.min(1, (n - s) / time);
      v.a = a0 + (a1 - a0) * p; v.f = f0 + (f1 - f0) * p;
      draw();
      if (p < 1) requestAnimationFrame(tick); else done(true);
    };
    requestAnimationFrame(tick);
  });
  /** To the full map (null, null), a branch (b, null) or an item (b, i). What is open and not on the way closes first. */
  const goTo = async (b: number | null, i: number | null) => {
    const my = ++token.current, from = { b: v.b, i: v.i };
    dest.current = { b, i };
    noteOnEntry("map", b === null ? null : { map: id, branch: branches[b].id, item: i === null ? null : branches[b].items[i].id });
    holdPlace(true);
    // A move started inside the map takes away the thing that had the keyboard. The matching thing in the new view gets
    // it when the move ends: the open item, the item or the branch the reader came from, or the first item.
    const ae = document.activeElement, keep = !!ae && !!frame.current?.contains(ae);
    if (v.b !== null && v.b !== b) {
      if (!(await run(FULL, 0, 0, v.i !== null ? 800 : 750, my))) return;
      v.b = null; v.i = null;
    } else if (v.b !== null && v.i !== null && v.i !== i) {
      if (!(await run({ b: v.b, i: null }, 1, 0, 600, my))) return;
      v.i = null;
    }
    if (b !== null) {
      if (v.b === null) { v.b = b; v.a = 0; v.f = 0; }
      if (v.a < 1 && !(await run({ b, i: null }, 1, 0, 850, my))) return;
      if (i !== null) { v.i = i; if (!(await run({ b, i }, 1, 1, 700, my))) return; }
    }
    leg.current = null;
    holdPlace(false);
    repaint(n => n + 1);
    if (!keep) return;
    requestAnimationFrame(() => {
      if (token.current !== my) return;
      const node = b === null ? null : branches[b].items[i !== null ? i : from.b === b && from.i !== null ? from.i : 0].id;
      const el = node ? frame.current?.querySelector<SVGGElement>(`[data-node="${node}"]`) : from.b !== null ? frame.current?.querySelector<SVGGElement>(`[data-branch="${branches[from.b].id}"]`) : null;
      if (el) el.focus({ preventScroll: true });
    });
  };
  const goToNow = useRef(goTo);
  goToNow.current = goTo;
  useEffect(() => {
    const home = (e: Event) => { if (dest.current.b === null) return; e.preventDefault(); void goToNow.current(null, null); };
    window.addEventListener(MAP_HOME, home);
    return () => window.removeEventListener(MAP_HOME, home);
  }, []);

  /* ---- what the reader knows ---- */
  const items = branches.flatMap(b => b.items);
  const tally: Record<KnowState, number> = { known: 0, partly: 0, missed: 0, new: 0, none: 0 };
  // counted per keyword on a map whose keywords have results of their own, else per pill
  for (const it of items) for (const k of it.words.some(x => x.know) ? it.words.map(x => x.know) : [it.know]) if (k) tally[k.state]++;
  const openB = d.b !== null ? branches[d.b] : null, openI = openB && d.i !== null ? openB.items[d.i] : null;
  const scope = openI ? [openI] : openB ? openB.items : items, scopeName = openI ? openI.name : openB ? openB.title : everywhere;
  const deck = useMemo(() => new Set((boot.deck?.items || []).map(x => x.qid)), [boot]);
  const stats = boot.stats || {};
  const gaps = gapIds(summarise([...new Set(scope.flatMap(it => it.quiz || (it.know ? it.know.qids : [])))], stats, deck), stats, deck);
  const later = !gaps.length && openB ? scope.map(it => it.later).find(Boolean) : undefined;
  const gapsName = later ? later.label : !gaps.length ? "No gaps here" : gaps.length > GAP_QUIZ ? `Quiz ${GAP_QUIZ} of my ${gaps.length} gaps` : gaps.length > 1 ? `Quiz my ${gaps.length} gaps` : "Quiz my one gap";
  const quizGaps = () => {
    if (!gaps.length) return;
    const picked = [...shuffle(gaps.filter(q => deck.has(q))), ...shuffle(gaps.filter(q => !deck.has(q)))].slice(0, GAP_QUIZ);
    startQuiz({ runId: Date.now(), label: `Gaps · ${scopeName}`, mode: "gaps", filters: { scope: scopeName }, qids: runOrder(picked) });
  };
  const said = (it: MapItem) => it.says || (!it.know ? "" : !it.know.total ? "No question yet" : `${it.know.right} of ${it.know.total} questions right${it.know.missed ? `, ${it.know.missed} missed` : ""}`);
  const levelSaid = (it: MapItem) => (it.level === "all" ? EVERY_LEVEL.name : `${LEVEL_INFO[it.level].name} level`);

  /* ---- the drawing ---- */
  const others = v.b === null ? 1 : 1 - smooth(remap(v.a, 0, 0.45));       // everything but the open branch fades early
  const ring = (x: number, y: number, wide: number, high: number) => <rect className="buzan-ring" x={x - 9} y={y - 9} width={wide + 18} height={high + 18} rx={Math.min(high, 108) / 2 + 9} fill="none" stroke="transparent" strokeWidth={6} />;
  const lines = (list: string[], x: number, step: number) => list.map((s, k) => <tspan key={k} x={x} dy={k ? step : 0}>{s}</tspan>);

  const drawBranch = (blk: Block) => {
    const { b, dir } = blk, n = blk.n - 1, mine = v.b === n, shown = mine ? 1 : others;
    if (shown <= 0) return null;
    const closed = v.b === null || v.a < 0.45;                              // a branch takes a click whenever it can be seen
    const o = mine ? ease(remap(v.a, 0.1, 1)) : 0;                          // how far this branch has unfolded
    const head = mine ? 1 - smooth(remap(v.f, 0, 0.5)) : 1;                 // its name steps back while one of its items is open
    const py = blk.y + PILL_H / 2, stemX = dir > 0 ? blk.x + 28 : blk.x + BW - 28, lx = dir > 0 ? blk.x + 56 : blk.x, lw = BW - 56;
    const outerX = dir > 0 ? lx + lw : lx, kx = tall ? lx + T_TEXT : outerX + dir * KGAP, anchor = dir > 0 ? "start" : "end";
    const pillY = (r: Row) => r.closed + (r.open - r.closed) * o;
    const sx = geo.cx + dir * 190, ex = dir > 0 ? blk.x : blk.x + BW;
    const arm = tall ? `M${RAIL},${py - 70} Q${RAIL},${py} ${blk.x},${py}` : `M${sx},${geo.cy} C${sx + dir * 150},${geo.cy} ${ex - dir * 150},${py} ${ex},${py}`;
    const open = () => void goTo(n, null), home = () => void goTo(null, null);
    const headLive = mine && v.a > 0.6 && v.i === null;                     // the name of the open branch is a way back
    return (
      <g key={b.id} data-branch={b.id} className={closed ? "buzan-node" : undefined} opacity={shown} aria-hidden={shown < 0.05 ? true : undefined} style={{ pointerEvents: closed || mine ? "auto" : "none" }}
        {...(closed ? { role: "button", tabIndex: 0, "aria-label": `${stop(b.title)} ${stop(b.ask)} ${stop(b.holds)} Open it.`, onClick: onClick(open), onKeyDown: onKey(open) } : {})}>
        {closed && ring(blk.x, blk.y, BW, PILL_H)}
        {/* the arm fades with the rest of the map: in an open branch it would run behind the buttons */}
        <path d={arm} fill="none" stroke={t.dataviz.other} strokeWidth={22} strokeLinecap="round" opacity={others} />
        {head > 0 && (
          <g className={"map-head" + (headLive ? " buzan-node" : "")} opacity={head} {...(headLive ? { role: "button", tabIndex: 0, "aria-label": `${b.title}. Back to the full map`, onClick: onClick(home), onKeyDown: onKey(home) } : {})}>
            {headLive && ring(blk.x, blk.y, BW, PILL_H)}
            {blk.rows.length > 0 && <path d={`M${stemX},${blk.y + PILL_H} V${pillY(blk.rows[blk.rows.length - 1]) + L_H / 2}`} fill="none" stroke={t.dataviz.other} strokeWidth={5} strokeLinecap="round" />}
            <rect className="buzan-pill" x={blk.x} y={blk.y} width={BW} height={PILL_H} rx={PILL_H / 2} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
            <circle cx={blk.x + 58} cy={py} r={34} fill={t.fill.primary} />
            <text data-in-pill="" x={blk.x + 58} y={py + 13} textAnchor="middle" fill={t.text.onPrimary} fontSize={38} fontWeight={700} fontFamily={font}>{blk.n}</text>
            <text data-in-pill="" x={blk.x + 112} y={blk.y + 49} fill={t.text.primary} fontSize={38} fontWeight={600} fontFamily={font}>{b.name}</text>
            <text data-in-pill="" x={blk.x + 112} y={blk.y + 87} fill={t.text.secondary} fontSize={face.ask} fontFamily={font}>{b.ask}</text>
          </g>
        )}
        {blk.rows.map((r, j) => {
          const it = b.items[j], y = pillY(r), cy = y + L_H / 2;
          const focus = mine && v.i === j, f = focus ? ease(v.f) : 0;       // this item is open, and how far its keywords have spread
          const seen = mine && v.i !== null && !focus ? 1 - smooth(remap(v.f, 0, 0.5)) : 1;    // its neighbors fade
          if (seen <= 0) return null;
          const live = mine && v.a > 0.6 && seen > 0.5;
          const act = () => { if (focus && view.current.f > 0.9) go(it.href); else void goTo(n, j); };
          const levelColor = it.level === "all" ? t.dataviz.other : LEVEL_INFO[it.level].color;
          const words = mine && o > 0 ? r.words : [];
          const wordY = (q: Word) => y + q.at + (q.to - q.at) * f;
          const wordIn = (k: number) => smooth(remap(v.a, 0.45 + k * 0.015, 0.86 + k * 0.015));
          const more = smooth(remap(focus ? v.f : 0, 0.4, 0.9));            // the explanations come in once the keywords have spread
          const state = (k: number) => (knowing ? it.words[k].know || it.know : undefined);
          const color = (k: number) => { const s = state(k); return knowing ? (s ? KNOW_INFO[s.state].color : t.dataviz.other) : levelColor; };
          return (
            <g key={it.id} opacity={seen} aria-hidden={seen < 0.05 ? true : undefined} style={{ pointerEvents: mine && !live ? "none" : undefined }}>
              <path d={`M${stemX},${cy} H${dir > 0 ? lx : lx + lw}`} fill="none" stroke={t.dataviz.other} strokeWidth={5} strokeLinecap="round" opacity={head} />
              {tall && words.length > 0 && <path d={`M${lx + T_LINE},${y + L_H} V${wordY(words[words.length - 1])}`} fill="none" stroke={t.dataviz.other} strokeWidth={4} strokeLinecap="round" opacity={wordIn(0)} />}
              {words.map((q, k) => {
                const ky = wordY(q), s = state(k), hollow = !!s && (s.state === "new" || s.state === "none"), c = color(k);
                const way = tall ? `M${lx + T_LINE},${ky} H${lx + T_DOT}` : `M${outerX},${cy} C${outerX + dir * 50},${cy} ${kx - dir * 66},${ky} ${kx - dir * 16},${ky}`;
                return (
                  <g key={k} opacity={wordIn(k)}>
                    <path d={way} fill="none" style={{ stroke: c }} strokeWidth={tall ? 4 : 4 + 2 * f} strokeLinecap="round" strokeDasharray={tall || !s ? undefined : s.state === "new" ? "12 12" : s.state === "none" ? "2 12" : undefined} />
                    {(tall || f > 0) && <circle cx={tall ? lx + T_DOT : kx - dir * 16} cy={ky} r={tall ? 8 : 8 * f} style={{ fill: hollow ? t.bg.base : c, stroke: c }} strokeWidth={hollow ? 3 : 0} />}
                  </g>
                );
              })}
              <g data-node={it.id} className={live ? "buzan-node" : undefined} {...(live ? { role: focus ? "link" : "button", tabIndex: 0, "aria-label": focus ? it.open.replace(/\s*→$/, "") : `${stop(it.name)} ${stop(knowing ? said(it) : levelSaid(it))} Show its details.`, onClick: onClick(act), onKeyDown: onKey(act) } : {})}>
                {live && ring(lx, y, lw, L_H)}
                <rect className="buzan-pill" x={lx} y={y} width={lw} height={L_H} rx={L_H / 2} {...(knowing ? { fill: t.bg.elevated, stroke: t.border.strong, strokeWidth: 3 } : { style: { fill: it.level === "all" ? EVERY_LEVEL_FILL : levelColor } })} />
                <text data-in-pill="" x={lx + lw / 2} y={cy + (knowing ? 3 : 11)} textAnchor="middle" fontSize={32} fontWeight={600} fontFamily={font} style={{ fill: knowing ? t.text.primary : "var(--lv-on)" }}>{it.label}</text>
                {/* What I know: a bar on the pill, right answers first, then missed ones, the rest not tried */}
                {knowing && it.know && it.know.total > 0 && (() => {
                  const x0 = lx + 52, wide = lw - 104, yb = y + L_H - 14, right = wide * it.know.right / it.know.total, miss = wide * it.know.missed / it.know.total;
                  return (
                    <g data-know-bar={`${it.know.right}/${it.know.missed}/${it.know.total}`} fill="none" strokeWidth={8} strokeLinecap="round">
                      <path d={`M${x0},${yb} h${wide}`} stroke={t.border.default} />
                      {right > 0 && <path d={`M${x0},${yb} h${right}`} style={{ stroke: KNOW_INFO.known.color }} />}
                      {miss > 0 && <path d={`M${x0 + right},${yb} h${miss}`} style={{ stroke: KNOW_INFO.missed.color }} />}
                    </g>
                  );
                })()}
                {mine && <text x={lx + lw / 2} y={y + L_H + (tall ? 38 : 34)} textAnchor="middle" fill={t.text.secondary} fontSize={face.small} fontFamily={font} opacity={smooth(remap(v.a, 0.6, 0.95))}>{knowing ? said(it) : levelSaid(it)}</text>}
                {focus && <text x={lx + lw / 2} y={y + L_H + (tall ? 80 : 70)} textAnchor="middle" fill={t.text.accent} fontSize={face.small} fontWeight={600} fontFamily={font} opacity={smooth(remap(v.f, 0.5, 1))}>{it.enter}</text>}
              </g>
              {words.map((q, k) => {
                const x = it.words[k], ky = wordY(q), s = state(k), wLive = focus && v.f > 0.9, there = () => go(x.href);
                const first = tall ? ky + 11 : ky + 10 - 16 * f, second = tall ? first + q.name.length * face.line : ky + 28, third = second + q.text.length * face.line - (tall ? 0 : face.line - face.knowLine);
                const x0 = tall ? lx + T_DOT - 14 : dir > 0 ? kx - 34 : kx - r.reach - 14, wide = tall ? TALL_W - 10 - x0 : r.reach + 48, y0 = tall ? ky - 25 : ky - WORD_TOP, high = q.high + (tall ? 10 : 4);
                return (
                  <g key={k} data-word={k} className={live || wLive ? "buzan-node" : undefined} opacity={wordIn(k)}
                    {...(wLive ? { role: "link", tabIndex: 0, "aria-label": `${plain(x.label)}: ${plain(x.text)}${x.know && knowing ? ` ${knowText(x.know)}.` : ""}`, onClick: onClick(there), onKeyDown: onKey(there) } : live ? { onClick: onClick(act) } : {})}>
                    {wLive && <rect className="buzan-ring" x={x0} y={y0} width={wide} height={high} rx={16} fill="transparent" stroke="transparent" strokeWidth={5} />}
                    <text x={kx} y={first} textAnchor={anchor} fill={t.text.primary} fontSize={face.name + face.grow * f} fontWeight={600} fontFamily={font}>{lines(q.name, kx, face.line)}</text>
                    {f > 0 && <text x={kx} y={second} textAnchor={anchor} fill={t.text.secondary} fontSize={face.text} fontFamily={font} opacity={more}>{lines(q.text, kx, face.line)}</text>}
                    {f > 0 && q.know.length > 0 && s && <text x={kx} y={third} textAnchor={anchor} fill={t.text[KNOW_TEXT[s.state]]} fontSize={face.know} fontWeight={600} fontFamily={font} opacity={more}>{lines(q.know, kx, face.knowLine)}</text>}
                  </g>
                );
              })}
            </g>
          );
        })}
      </g>
    );
  };
  const toBelow = () => { if (below) go(below.href); };
  const belowPill = below && others > 0 && (
    <g className="buzan-node" data-node={below.id} opacity={others} role="link" tabIndex={v.b === null ? 0 : -1} aria-hidden={others < 0.05 ? true : undefined} aria-label={below.aria} style={{ pointerEvents: v.b === null ? "auto" : "none" }} onClick={onClick(toBelow)} onKeyDown={onKey(toBelow)}>
      <path d={`M${geo.cx},${geo.cy + 112} V${geo.belowTop}`} fill="none" stroke={t.dataviz.other} strokeWidth={4} strokeDasharray="6 14" strokeLinecap="round" />
      {ring(geo.cx - 220, geo.belowTop, 440, 76)}
      <rect className="buzan-pill" x={geo.cx - 220} y={geo.belowTop} width={440} height={76} rx={38} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
      <text data-in-pill="" x={geo.cx} y={geo.belowTop + 49} textAnchor="middle" fill={t.text.primary} fontSize={face.below} fontWeight={600} fontFamily={font}>{below.label}</text>
    </g>
  );

  /* ---- the controls ---- */
  const levels = LEVEL_KEYS.filter(k => items.some(it => it.level === k));
  // The buttons of an open view stand in the frame. The camera has to know their height before they are there, so the
  // same labels are laid out once more, unseen, for the view the map is heading to.
  const longest = items.reduce((a, it) => (it.open.length > a.open.length ? it : a), items[0]), sample = openI || longest;
  // In the narrowest window the frame is wider than its room. The buttons keep to the part that is in view.
  const barRoom = { right: size.room ? Math.max(0, w - size.room) : 0 };
  const barFor = (list: string[], ref: RefObject<HTMLDivElement>) => <div className="map-bar map-bar-size" ref={ref} style={barRoom} aria-hidden="true">{list.map(x => <span key={x} className="kit-btn">{x}</span>)}</div>;
  const nowB = v.b !== null ? branches[v.b] : null, nowI = nowB && v.i !== null ? nowB.items[v.i] : null;
  const ctl = (p: number) => { const k = smooth(remap(p, 0.5, 1)); return { className: "map-ctl", style: { opacity: k, pointerEvents: k > 0.5 ? undefined : ("none" as const) } }; };
  const box = `${cam.x.toFixed(2)} ${cam.y.toFixed(2)} ${(w * cam.s).toFixed(2)} ${(cam.h * cam.s).toFixed(2)}`;
  return (
    <div className="buzan" style={patient && !questions ? { visibility: "hidden" } : undefined}>
      <div className="map-mode" ref={controls}>
        <span className="map-mode-pick" role="group" aria-labelledby="map-mode-label"><span id="map-mode-label">Color by</span><Segmented<MapMode> options={[{ value: "level", label: "Lesson level" }, { value: "know", label: "What I know" }]} value={colors.mode} onChange={colors.setMode} /></span>
        {knowing
          ? <div className="lv-legend know-legend" id="know-legend">{KNOW_ORDER.map(k => <span key={k} className="know-chip" data-know={k} title={knowTip ? knowTip(k) : KNOW_INFO[k].blurb}><span className="know-dot" aria-hidden="true" />{`${KNOW_INFO[k].name} ${tally[k]}`}</span>)}</div>
          : <div className="lv-legend" id="level-legend"><span>Lesson level:</span>{levels.map(k => <span key={k} className="lv-chip" data-level={k} title={levelTip ? levelTip(k) : LEVEL_INFO[k].blurb}>{LEVEL_INFO[k].name}</span>)}{items.some(it => it.level === "all") && <span className="lv-chip" data-level="all" title={EVERY_LEVEL.blurb}>{EVERY_LEVEL.name}</span>}</div>}
        {knowing && <button type="button" className="kit-btn kit-btn-quiet" id="btn-quiz-gaps" disabled={!gaps.length} onClick={quizGaps} title={later ? later.why : `Questions you missed or have not tried, from ${scopeName}`}>{gapsName}</button>}
      </div>
      {colors.mode === "know" && <p className="know-note">{questions ? knowNote : NO_BANK}</p>}
      {/* In a medium room the longer lines break. Two lines are then kept free in every view, so that the map stands still. */}
      <div className="map-caption" aria-live="polite" style={!tall && wide < W ? { minHeight: 48 } : undefined}><Text>{openI ? openI.hint : openB ? openB.hint : tall ? start.tall : start.wide}</Text></div>
      {size.room > 0 && w > size.room + 1 && <p className="buzan-hint">The map is wider than this window. Scroll it sideways to see the rest.</p>}
      <div className="buzan-wrap" ref={room}>
        <div className="buzan-frame" ref={frame} style={{ width: w, height: cam.h }}>
          {barFor(["Back to full map"], sizeB)}
          {barFor(["Back to full map", (openB || branches[branches.length - 1]).back, sample.open, ...(sample.more ? [sample.more.label] : [])], sizeI)}
          {nowB && (
            <div className="map-bar" style={barRoom}>
              <span {...ctl(v.a)}><Button label="Back to full map" variant="quiet" onClick={() => void goTo(null, null)} /></span>
              {nowI && <span {...ctl(v.f)}><Button label={nowB.back} variant="quiet" onClick={() => void goTo(view.current.b, null)} /></span>}
              {nowI && <span {...ctl(v.f)}><Button label={nowI.open} variant="primary" onClick={() => go(nowI.href)} /></span>}
              {nowI && nowI.more && <span {...ctl(v.f)}><Button label={nowI.more.label} variant="quiet" onClick={() => go(nowI.more!.href)} /></span>}
            </div>
          )}
          <svg className="buzan-map" id={id} data-layout={tall ? "tall" : "wide"} data-open={openB ? openB.id + (openI ? "/" + openI.id : "") : "all"} viewBox={box} role="group" aria-label={label}>
            <defs>
              <linearGradient id="buzan-every-level" x1="0" y1="0" x2="1" y2="0">
                {LEVEL_STOPS.map((c, k) => <stop key={c} offset={k / (LEVEL_STOPS.length - 1)} style={{ stopColor: c }} />)}
              </linearGradient>
            </defs>
            {/* In the column the page pill stands above branch 1, so it comes first for Tab as well; in the wide drawing it hangs under the center and comes last. */}
            {tall && belowPill}
            {geo.trunk && others > 0 && <path d={geo.trunk} fill="none" stroke={t.dataviz.other} strokeWidth={22} strokeLinecap="round" opacity={others} />}
            {geo.blocks.map(drawBranch)}
            {!tall && belowPill}
            {others > 0 && (
              <g opacity={others} aria-hidden={others < 0.05 ? true : undefined} style={{ pointerEvents: "none" }} textAnchor="middle" fill={t.text.onColor} fontFamily={font}>
                <ellipse cx={geo.cx} cy={geo.cy} rx={214} ry={112} fill={t.fill.accent} />
                {center.map((s, k) => <text key={s} x={geo.cx} y={geo.cy - 6 + (k - (center.length - 1) / 2) * 38 - (center.length > 1 ? 2 : 0)} fontSize={36} fontWeight={600}>{s}</text>)}
                <text x={geo.cx} y={geo.cy + (center.length > 1 ? 54 : 38)} fontSize={face.sub}>{sub}</text>
              </g>
            )}
          </svg>
        </div>
      </div>
    </div>
  );
}
