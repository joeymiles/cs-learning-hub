/* A still map in the style of the mind map (lessons/mindmap.tsx): a centre, numbered branches read clockwise from the
   top right, and one pill per item. It uses the mind map's own measures and theme colours, so every map in the app
   looks like one family. The mind map itself has a moving camera and three zoom steps; a page with a few dozen items
   needs neither, so this one is a plain drawing whose pills are links.
   Used by the Tool map and the Practice map. The branches are drawn in number order, so Tab and a
   screen reader follow the numbers. In a medium window the map keeps a readable size and scrolls sideways
   (.buzan-wrap); at 760px and below CSS hides it and shows the note, and each page keeps a list or a line of links
   underneath. */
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

/** rightN: how many branches go down the right side; the rest go up the left, so the numbers read clockwise.
    below: one more page, under the centre. note: what the narrow window says in place of the map. */
export function BuzanMap({ id, label, centre, sub, branches, rightN, below, note }: { id: string; label: string; centre: string; sub?: string; branches: BuzanBranch[]; rightN: number; below?: BuzanBelow; note?: string }) {
  const t = useGrokTheme();
  // In a medium window the map keeps a readable size and scrolls sideways. Nothing on screen shows that, so a line says it.
  const wrap = useRef<HTMLDivElement>(null);
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const check = () => setScrolls(el.scrollWidth > el.clientWidth + 1);
    check();
    if (typeof ResizeObserver === "undefined") { window.addEventListener("resize", check); return () => window.removeEventListener("resize", check); }
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const step = 96;
  const blockH = (n: number) => PILL_H + L_GAP + (n - 1) * step + L_H;
  const right = branches.slice(0, rightN).map((_, k) => k);
  const left = branches.slice(rightN).map((_, k) => branches.length - 1 - k);
  const colH = (ids: number[]) => ids.reduce((s, a) => s + blockH(branches[a].items.length), 0) + Math.max(0, ids.length - 1) * B_GAP;
  const hMax = Math.max(colH(right), colH(left));
  const place = (ids: number[], x: number, dir: 1 | -1): Block[] => {
    let y = TOP + (hMax - colH(ids)) / 2;
    return ids.map(a => { const blk: Block = { n: a + 1, b: branches[a], x, y, dir }; y += blockH(branches[a].items.length) + B_GAP; return blk; });
  };
  const list = [...place(right, CX + 370, 1), ...place(left, CX - 370 - BW, -1)].sort((a, b) => a.n - b.n);
  const CY = TOP + hMax / 2, H = Math.max(TOP + hMax + 40, below ? CY + 300 + 76 + 40 : 0);
  const openBelow = () => { if (below) go(below.href); };
  const onKey = (act: () => void) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } };
  return (
    <>
    {scrolls && <p className="buzan-hint">The map is wider than this window. Scroll it sideways to see the rest.</p>}
    <div className="buzan-wrap" ref={wrap}>
    <svg className="buzan-map" id={id} viewBox={`0 0 ${W} ${H}`} width="100%" role="group" aria-label={label}>
      <defs>
        <linearGradient id="buzan-every-level" x1="0" y1="0" x2="1" y2="0">
          {LEVEL_STOPS.map((c, k) => <stop key={c} offset={k / (LEVEL_STOPS.length - 1)} style={{ stopColor: c }} />)}
        </linearGradient>
      </defs>
      {list.map(blk => {
        const sx = CX + blk.dir * 190, ex = blk.dir > 0 ? blk.x : blk.x + BW, py = blk.y + PILL_H / 2;
        const stemX = blk.dir > 0 ? blk.x + 28 : blk.x + BW - 28;
        const lx = blk.dir > 0 ? blk.x + 56 : blk.x, lw = BW - 56;
        const pillY = (j: number) => blk.y + PILL_H + L_GAP + j * step;
        return (
          <g key={blk.b.id} data-branch={blk.b.id}>
            <path d={`M${sx},${CY} C${sx + blk.dir * 150},${CY} ${ex - blk.dir * 150},${py} ${ex},${py}`} fill="none" stroke={t.dataviz.other} strokeWidth={22} strokeLinecap="round" />
            {blk.b.items.length > 0 && <path d={`M${stemX},${blk.y + PILL_H} V${pillY(blk.b.items.length - 1) + L_H / 2}`} fill="none" stroke={t.dataviz.other} strokeWidth={5} strokeLinecap="round" />}
            <rect x={blk.x} y={blk.y} width={BW} height={PILL_H} rx={PILL_H / 2} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
            <circle cx={blk.x + 58} cy={py} r={34} fill={t.fill.primary} />
            <text x={blk.x + 58} y={py + 13} textAnchor="middle" fill={t.text.onPrimary} fontSize={38} fontWeight={700} fontFamily={t.font.family}>{blk.n}</text>
            <text x={blk.x + 112} y={blk.y + 49} fill={t.text.primary} fontSize={38} fontWeight={600} fontFamily={t.font.family}>{blk.b.name}</text>
            <text x={blk.x + 112} y={blk.y + 87} fill={t.text.secondary} fontSize={28} fontFamily={t.font.family}>{blk.b.ask}</text>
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
      {below && (
        <g className="buzan-node" data-node={below.id} role="link" tabIndex={0} style={{ cursor: "pointer" }} aria-label={below.aria} onClick={openBelow} onKeyDown={onKey(openBelow)}>
          <path d={`M${CX},${CY + 104} V${CY + 300}`} fill="none" stroke={t.dataviz.other} strokeWidth={4} strokeDasharray="6 14" strokeLinecap="round" />
          <rect className="buzan-ring" x={CX - 229} y={CY + 291} width={458} height={94} rx={47} fill="none" stroke="transparent" strokeWidth={6} />
          <rect className="buzan-pill" x={CX - 220} y={CY + 300} width={440} height={76} rx={38} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
          <text x={CX} y={CY + 349} textAnchor="middle" fill={t.text.primary} fontSize={30} fontWeight={600} fontFamily={t.font.family}>{below.label}</text>
        </g>
      )}
      <ellipse cx={CX} cy={CY} rx={200} ry={104} fill={t.fill.accent} />
      <text x={CX} y={sub ? CY - 8 : CY + 12} textAnchor="middle" fill={t.text.onColor} fontSize={36} fontWeight={600} fontFamily={t.font.family}>{centre}</text>
      {sub && <text x={CX} y={CY + 30} textAnchor="middle" fill={t.text.onColor} fontSize={21} fontFamily={t.font.family}>{sub}</text>}
    </svg>
    </div>
    <p className="buzan-note">{note || "The map needs a wider window. The same is in the list below."}</p>
    </>
  );
}
