import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent } from "react";
import { LESSON_MAP, LESSON_TAIL } from "./lessonmapdata";
import type { MapFold, MapSection } from "./lessonmapdata";
import { BRANCHES, leafHref } from "../lessons/mindmap";
import type { Leaf } from "../lessons/mindmap";
import { LESSONS, LEVEL_INFO, stageOf, noteStageOf, lessonTag } from "./registry";

// The lesson map: one lesson drawn as a small mind map. The lesson sits in the middle and each teaching section is a card
// that holds the section's opening text, the main mind map's keywords for that section, and its top-level folds. Every
// card, keyword and fold is a link to that exact part of the lesson. Nothing here is written by hand: sections, opening
// text and folds come from the lesson source at build time (lessonmapdata.ts), and keywords from BRANCHES in mindmap.tsx.
// It is the only list of a lesson's sections: the "On this page" list each lesson used to carry did the same job and was
// removed in 1.7.0. The closing sections that list had (recap, key terms, related pages) are one line under the cards.

/** Fold titles that many sections share; they say something only together with their hint. */
const GENERIC = /^(how it works|technical detail|edge cases?|details|details and dates|go deeper|why and what to do)$/i;
const MAX_ITEMS = 6;
const NARROW_BELOW = 760;

type Item = { key: string; href: string; strong: string; rest: string; fold: boolean };

export function hasLessonMap(n: number): boolean { return (LESSON_MAP[n] || []).length >= 2; }

function itemsOf(n: number, sec: MapSection, leaves: Leaf[]): Item[] {
  const base = `#/lesson/${n}?s=${sec.s}`;
  const out: Item[] = leaves.filter(l => l.s === sec.s).map(l => ({ key: "k:" + l.k, href: leafHref(n - 1, l), strong: l.k, rest: l.d, fold: false }));
  for (const f of sec.folds as MapFold[]) {
    if (GENERIC.test(f.t) && !f.hint) continue;
    out.push({ key: "f:" + f.f, href: `${base}&f=${f.f}`, strong: GENERIC.test(f.t) ? "" : f.t, rest: GENERIC.test(f.t) ? `${f.t}: ${f.hint}` : (f.hint || ""), fold: true });
  }
  return out.slice(0, MAX_ITEMS);
}

export function LessonMap({ n, go }: { n: number; go: (href: string) => void }) {
  const lesson = LESSONS.find(l => l.n === n);
  const sections = LESSON_MAP[n] || [];
  const leaves = BRANCHES[n - 1] ? BRANCHES[n - 1].leaves : [];
  const grid = useRef<HTMLDivElement>(null);
  const hub = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  const [lines, setLines] = useState<{ w: number; h: number; d: string[] }>({ w: 0, h: 0, d: [] });

  // Connectors run from the side of the hub to the inner edge of each card. They are measured from the real layout, so
  // they follow cards of any height, and measured again whenever the panel changes size.
  const measure = () => {
    const g = grid.current, hb = hub.current;
    if (!g || !hb) return;
    const gr = g.getBoundingClientRect();
    const isNarrow = gr.width < NARROW_BELOW;
    setNarrow(isNarrow);
    if (isNarrow) { setLines({ w: 0, h: 0, d: [] }); return; }
    const hr = hb.getBoundingClientRect();
    const d: string[] = [];
    g.querySelectorAll<HTMLElement>("[data-side]").forEach(card => {
      const cr = card.getBoundingClientRect();
      const left = card.getAttribute("data-side") === "left";
      const x1 = (left ? hr.left : hr.right) - gr.left, y1 = hr.top + hr.height / 2 - gr.top;
      const x2 = (left ? cr.right : cr.left) - gr.left, y2 = cr.top + Math.min(24, cr.height / 2) - gr.top;
      const bend = (x2 - x1) * 0.5;
      d.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${(x1 + bend).toFixed(1)} ${y1.toFixed(1)}, ${(x2 - bend).toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    });
    setLines({ w: gr.width, h: gr.height, d });
  };
  useLayoutEffect(measure, [n, sections.length]);
  useEffect(() => {
    const g = grid.current;
    if (!g || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(g);
    return () => ro.disconnect();
  }, [n]);

  if (!lesson || sections.length < 2) return null;
  const st = stageOf(n) || noteStageOf(n);
  const half = Math.ceil(sections.length / 2);
  // a plain click moves inside the app; Ctrl, Shift, Alt or middle click is left to the browser (open in a new tab)
  const follow = (href: string) => (e: MouseEvent) => { if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(href); };
  const card = (sec: MapSection, i: number, side: "left" | "right") => {
    const href = `#/lesson/${n}?s=${sec.s}`;
    const items = itemsOf(n, sec, leaves);
    return (
      <li key={sec.s} className="lmap-card" data-side={side}>
        <a className="lmap-h" href={href} onClick={follow(href)}><span className="lmap-num" aria-hidden="true">{i + 1}</span><span>{sec.h}</span></a>
        {sec.lead && <p className="lmap-lead">{sec.lead}</p>}
        {items.length > 0 && (
          <ul className="lmap-items">
            {items.map(it => (
              <li key={it.key}>
                <a className={"lmap-item" + (it.fold ? " fold" : "")} href={it.href} onClick={follow(it.href)}>
                  {it.strong && <b>{it.strong}</b>}{it.strong && it.rest ? " " : ""}{it.rest && <span>{it.rest}</span>}
                </a>
              </li>
            ))}
          </ul>
        )}
      </li>
    );
  };
  const kw = leaves.filter(l => sections.some(s => s.s === l.s)).length;
  const tail = LESSON_TAIL[n] || [];
  return (
    <nav className={"lmap" + (narrow ? " narrow" : "")} aria-label={`Map of lesson ${n}: ${lesson.short}`} data-level={lesson.level || undefined}>
      <div className="lmap-grid" ref={grid}>
        <svg className="lmap-lines" aria-hidden="true" width={lines.w} height={lines.h} viewBox={`0 0 ${lines.w || 1} ${lines.h || 1}`}>
          {lines.d.map((p, i) => <path key={i} d={p} />)}
        </svg>
        <ol className="lmap-col">{sections.slice(0, half).map((s, i) => card(s, i, "left"))}</ol>
        <div className="lmap-hub" ref={hub}>
          <div className="lmap-hub-n">{lessonTag(n)}</div>
          <div className="lmap-hub-t">{lesson.short}</div>
          <div className="lmap-hub-s">{lesson.level ? `${LEVEL_INFO[lesson.level].name} level` : ""}{st ? ` · stage ${st.n}` : ""}</div>
          <div className="lmap-hub-s">{`${sections.length} sections · ${kw} keywords`}</div>
        </div>
        <ol className="lmap-col" start={half + 1}>{sections.slice(half).map((s, i) => card(s, half + i, "right"))}</ol>
      </div>
      {tail.length > 0 && (
        <p className="lmap-tail"><span>Also on this page:</span>{tail.map(x => { const href = `#/lesson/${n}?s=${x.s}`; return <a key={x.s} href={href} onClick={follow(href)}>{x.h}</a>; })}</p>
      )}
      <p className="lmap-note">Read the cards in number order{narrow ? "" : ": down the left side, then down the right"}. Click a card's heading to jump to that section. Each line under it opens that exact part of the lesson.</p>
    </nav>
  );
}
