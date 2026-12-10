/* A still map in the style of the mind map (lessons/mindmap.tsx): a centre, numbered branches read clockwise from the
   top right, and one pill per item. It uses the mind map's own measures and theme colours, so every map in the app
   looks like one family. The mind map itself has a moving camera and three zoom steps; a page with a few dozen items
   needs neither, so this one is a plain drawing whose pills are links.
   Used by the Tool map and the Practice map. The branches are drawn in number order, so Tab and a
   screen reader follow the numbers. In a medium window the map keeps a readable size and scrolls sideways
   (.buzan-wrap); where the map gets less than 600px it is drawn as one column that fits the width (see the two
   layouts below). */
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { useGrokTheme } from "../kit";
import { go } from "./nav";

export type BuzanItem = { id: string; label: string; color: string; href: string; aria: string };
export type BuzanBranch = { id: string; name: string; ask: string; items: BuzanItem[] };

/** The fill of a pill that has no single level (a quiz draws on every lesson): the four level colours, blended from
    left to right.
    The gradient is defined once inside every map below; app.css gives the legend chip [data-level="all"] the same look. */
export const EVERY_LEVEL_FILL = "url(#buzan-every-level)";
const LEVEL_STOPS = ["var(--lv-entry)", "var(--lv-beginner)", "var(--lv-intermediate)", "var(--lv-advanced)"];

const W = 2400, CX = 1200, TOP = 60, BW = 700, PILL_H = 108, L_H = 78, L_GAP = 26, B_GAP = 64;
type Block = { n: number; b: BuzanBranch; x: number; y: number; dir: 1 | -1 };

/** A page that belongs to the map but to no branch, drawn as one pill under the centre on a dashed line, the way the
    mind map draws the Glossary. */
export type BuzanBelow = { id: string; label: string; href: string; aria: string };

/* Two layouts of the same drawing. Wide: the centre in the middle, `rightN` branches down the right side and the rest
   up the left, so the numbers read clockwise. Tall (a phone, or a narrow window beside the side menu): the centre on
   top and every branch under it in number order, hung on one rail down the left side, so the map fits the width at a
   readable size and scrolls with the page. The blocks themselves (head, stem, pills) are drawn by the same code in
   both. The tall drawing is only 800 units wide and its small lines are set larger, so that on a 320px phone no text
   falls under 11px. */
const TALL_W = 800, TALL_CX = 400, TALL_X = 84, RAIL = 40, STEP = 96;
// The map is drawn tall when the room it gets is narrower than this many px. The room, not the window: the desktop
// app keeps its side menu on screen, so its page area is much narrower than its window.
const TALL_BELOW = 600;
// Before the room has been measured: a guess from the window, so a phone does not show the wide map for a moment.
const FIRST_GUESS = "(max-width: 760px)";
const blockH = (n: number) => PILL_H + L_GAP + (n - 1) * STEP + L_H;
type Geo = { w: number; h: number; cx: number; cy: number; list: Block[]; link: (blk: Block) => string; trunk?: string; belowTop: number };

function wideGeo(branches: BuzanBranch[], rightN: number, below: boolean): Geo {
  const right = branches.slice(0, rightN).map((_, k) => k);
  const left = branches.slice(rightN).map((_, k) => branches.length - 1 - k);
  const colH = (ids: number[]) => ids.reduce((s, a) => s + blockH(branches[a].items.length), 0) + Math.max(0, ids.length - 1) * B_GAP;
  const hMax = Math.max(colH(right), colH(left));
  const place = (ids: number[], x: number, dir: 1 | -1): Block[] => {
    let y = TOP + (hMax - colH(ids)) / 2;
    return ids.map(a => { const blk: Block = { n: a + 1, b: branches[a], x, y, dir }; y += blockH(branches[a].items.length) + B_GAP; return blk; });
  };
  const list = [...place(right, CX + 370, 1), ...place(left, CX - 370 - BW, -1)].sort((a, b) => a.n - b.n);
  const cy = TOP + hMax / 2;
  const link = (blk: Block) => {
    const sx = CX + blk.dir * 190, ex = blk.dir > 0 ? blk.x : blk.x + BW, py = blk.y + PILL_H / 2;
    return `M${sx},${cy} C${sx + blk.dir * 150},${cy} ${ex - blk.dir * 150},${py} ${ex},${py}`;
  };
  return { w: W, h: Math.max(TOP + hMax + 40, below ? cy + 300 + 76 + 40 : 0), cx: CX, cy, list, link, belowTop: cy + 300 };
}

function tallGeo(branches: BuzanBranch[], below: boolean): Geo {
  const cy = TOP + 104;
  const belowTop = cy + 104 + 60;
  let y = (below ? belowTop + 76 : cy + 104) + 70;
  const list = branches.map((b, a) => { const blk: Block = { n: a + 1, b, x: TALL_X, y, dir: 1 }; y += blockH(b.items.length) + B_GAP; return blk; });
  const lastPy = list.length ? list[list.length - 1].y + PILL_H / 2 : cy + 220;
  // one thick rail from the centre down the left side, and a curved arm from it into each branch head
  const trunk = `M${TALL_CX - 190},${cy} C${RAIL + 60},${cy} ${RAIL},${cy + 50} ${RAIL},${cy + 150} V${Math.max(cy + 150, lastPy - 70)}`;
  const link = (blk: Block) => { const py = blk.y + PILL_H / 2; return `M${RAIL},${py - 70} Q${RAIL},${py} ${blk.x},${py}`; };
  return { w: TALL_W, h: y - B_GAP + 40, cx: TALL_CX, cy, list, link, trunk, belowTop };
}

/** rightN: how many branches go down the right side in a wide window; the rest go up the left.
    below: one more page, under the centre. */
export function BuzanMap({ id, label, centre, sub, branches, rightN, below }: { id: string; label: string; centre: string; sub?: string; branches: BuzanBranch[]; rightN: number; below?: BuzanBelow }) {
  const t = useGrokTheme();
  const wrap = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(() => typeof matchMedia === "function" && matchMedia(FIRST_GUESS).matches);
  // In a medium window the wide map keeps a readable size and scrolls sideways, and so does the tall one in a very
  // narrow window. Nothing on screen shows that, so a line says it.
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const check = () => { setTall(el.clientWidth < TALL_BELOW); setScrolls(el.scrollWidth > el.clientWidth + 1); };
    check();
    if (typeof ResizeObserver === "undefined") { window.addEventListener("resize", check); return () => window.removeEventListener("resize", check); }
    // the room changes with the window; the drawing changes size when the layout does
    const ro = new ResizeObserver(check);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, []);
  const geo = tall ? tallGeo(branches, !!below) : wideGeo(branches, rightN, !!below);
  const openBelow = () => { if (below) go(below.href); };
  const onKey = (act: () => void) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } };
  // small lines are set larger in the tall drawing, which a phone shows at well under half its size
  const askSize = tall ? 31 : 28, subSize = tall ? 31 : 21, belowSize = tall ? 32 : 30;
  // In the column the page pill sits above branch 1, so it comes first in the page and for Tab; in the wide drawing it
  // hangs below the centre and comes last, as before.
  const belowPill = below && (
    <g className="buzan-node" data-node={below.id} role="link" tabIndex={0} style={{ cursor: "pointer" }} aria-label={below.aria} onClick={openBelow} onKeyDown={onKey(openBelow)}>
          <path d={`M${geo.cx},${geo.cy + 104} V${geo.belowTop}`} fill="none" stroke={t.dataviz.other} strokeWidth={4} strokeDasharray="6 14" strokeLinecap="round" />
          <rect className="buzan-ring" x={geo.cx - 229} y={geo.belowTop - 9} width={458} height={94} rx={47} fill="none" stroke="transparent" strokeWidth={6} />
          <rect className="buzan-pill" x={geo.cx - 220} y={geo.belowTop} width={440} height={76} rx={38} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
          <text x={geo.cx} y={geo.belowTop + 49} textAnchor="middle" fill={t.text.primary} fontSize={belowSize} fontWeight={600} fontFamily={t.font.family}>{below.label}</text>
        </g>
  );
  return (
    <>
    {scrolls && <p className="buzan-hint">The map is wider than this window. Scroll it sideways to see the rest.</p>}
    <div className="buzan-wrap" ref={wrap}>
    <svg className={"buzan-map" + (tall ? " buzan-tall" : "")} id={id} data-layout={tall ? "tall" : "wide"} viewBox={`0 0 ${geo.w} ${geo.h}`} width="100%" role="group" aria-label={label}>
      <defs>
        <linearGradient id="buzan-every-level" x1="0" y1="0" x2="1" y2="0">
          {LEVEL_STOPS.map((c, k) => <stop key={c} offset={k / (LEVEL_STOPS.length - 1)} style={{ stopColor: c }} />)}
        </linearGradient>
      </defs>
      {tall && belowPill}
      {geo.trunk && <path d={geo.trunk} fill="none" stroke={t.dataviz.other} strokeWidth={22} strokeLinecap="round" />}
      {geo.list.map(blk => {
        const py = blk.y + PILL_H / 2;
        const stemX = blk.dir > 0 ? blk.x + 28 : blk.x + BW - 28;
        const lx = blk.dir > 0 ? blk.x + 56 : blk.x, lw = BW - 56;
        const pillY = (j: number) => blk.y + PILL_H + L_GAP + j * STEP;
        return (
          <g key={blk.b.id} data-branch={blk.b.id}>
            <path d={geo.link(blk)} fill="none" stroke={t.dataviz.other} strokeWidth={22} strokeLinecap="round" />
            {blk.b.items.length > 0 && <path d={`M${stemX},${blk.y + PILL_H} V${pillY(blk.b.items.length - 1) + L_H / 2}`} fill="none" stroke={t.dataviz.other} strokeWidth={5} strokeLinecap="round" />}
            <rect x={blk.x} y={blk.y} width={BW} height={PILL_H} rx={PILL_H / 2} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
            <circle cx={blk.x + 58} cy={py} r={34} fill={t.fill.primary} />
            <text x={blk.x + 58} y={py + 13} textAnchor="middle" fill={t.text.onPrimary} fontSize={38} fontWeight={700} fontFamily={t.font.family}>{blk.n}</text>
            <text x={blk.x + 112} y={blk.y + 49} fill={t.text.primary} fontSize={38} fontWeight={600} fontFamily={t.font.family}>{blk.b.name}</text>
            <text x={blk.x + 112} y={blk.y + 87} fill={t.text.secondary} fontSize={askSize} fontFamily={t.font.family}>{blk.b.ask}</text>
            {blk.b.items.map((it, j) => {
              const y = pillY(j), cy = y + L_H / 2;
              const open = () => go(it.href);
              return (
                <g key={it.id} className="buzan-node" data-node={it.id} role="link" tabIndex={0} style={{ cursor: "pointer" }} aria-label={it.aria} onClick={open} onKeyDown={onKey(open)}>
                  <path d={`M${stemX},${cy} H${blk.dir > 0 ? lx : lx + lw}`} fill="none" stroke={t.dataviz.other} strokeWidth={5} strokeLinecap="round" />
                  <rect className="buzan-ring" x={lx - 9} y={y - 9} width={lw + 18} height={L_H + 18} rx={L_H / 2 + 9} fill="none" stroke="transparent" strokeWidth={6} />
                  <rect className="buzan-pill" x={lx} y={y} width={lw} height={L_H} rx={L_H / 2} style={{ fill: it.color }} />
                  <text x={lx + lw / 2} y={cy + 11} textAnchor="middle" fontSize={32} fontWeight={600} fontFamily={t.font.family} style={{ fill: "var(--lv-on)" }}>{it.label}</text>
                </g>
              );
            })}
          </g>
        );
      })}
      {!tall && belowPill}
      <ellipse cx={geo.cx} cy={geo.cy} rx={200} ry={104} fill={t.fill.accent} />
      <text x={geo.cx} y={sub ? geo.cy - 8 : geo.cy + 12} textAnchor="middle" fill={t.text.onColor} fontSize={36} fontWeight={600} fontFamily={t.font.family}>{centre}</text>
      {sub && <text x={geo.cx} y={geo.cy + (tall ? 38 : 30)} textAnchor="middle" fill={t.text.onColor} fontSize={subSize} fontFamily={t.font.family}>{sub}</text>}
    </svg>
    </div>
    </>
  );
}
