/* Parts that the Notes lessons (lesson22.tsx to lesson41.tsx) share: the clock and the buttons of a drawing that moves
   in steps, the player for "who sends what to whom", the keys and readings beside a drawing, the table of people and
   the label that says how far to trust a note. The older lessons carry their own copies of some of these.

   Two rules hold for every drawing made with them. It moves only while it is on screen, so a page with six drawings
   does not run six clocks. And a reader whose system asks for less motion gets the drawing still, with Step to go on. */
import { Button, Callout, Marked, StableCaption, Table, useGrokTheme, useEffect, useRef, useState } from "./index";
import type { CSSProperties, ReactNode } from "./index";

const wantsStill = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** 1234567 as 1,234,567. */
export const num = (n: number) => n.toLocaleString("en-US");

/* ---------------- the room a drawing has, and whether it is on screen ---------------- */
type Box = { current: HTMLDivElement | null };

/** The width a drawing is made for before the page has been measured: the reading column of a wide window. */
const WIDE = 1000;

/** box goes on the div around the drawing. w: the width of that div in pixels, from 260 to 1000. Use it as the width of
    the viewBox: one unit of the drawing is then one pixel of the page, and text keeps the size it is given at every
    width. tight: less than 600px (a phone, or the lesson panel of a quiz), so draw fewer columns. */
export function useRoom() {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(() => (typeof innerWidth === "number" && innerWidth < 640 ? Math.max(260, innerWidth - 48) : WIDE));
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const check = () => { if (el.clientWidth > 0) setW(Math.min(WIDE, Math.max(260, Math.floor(el.clientWidth)))); };
    check();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { box, w, tight: w < 600 };
}

function useOnScreen(box: Box) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") { setOn(true); return; }
    const io = new IntersectionObserver(seen => setOn(seen[seen.length - 1].isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return on;
}

/** The reader has a card open in this part of the page, or the keyboard stands on a marked word there (kit/words.tsx).
    A figure that goes on by itself waits then: the word may be in the text of its step. */
const reading = (box: Box) => !!box.current?.closest(".kit-fold, .kit-section")?.querySelector('.word[aria-expanded="true"], .word:focus-visible');

/** 0 to 1 over ms, once each time key changes: for bars that grow and marks that slide in. Easing: fast, then slow. */
export function useGrow(key: unknown, ms = 900) {
  const [g, setG] = useState(1);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (wantsStill()) { setG(1); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => { const x = Math.min(1, Math.max(0, now - start) / ms); setG(1 - (1 - x) ** 3); if (x < 1) raf = requestAnimationFrame(tick); };
    setG(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, ms]);
  return g;
}

/* ---------------- a drawing that moves in steps ---------------- */
function StepBar({ k, count, playing, toggle, back, step, restart }: { k: number; count: number; playing: boolean; toggle: () => void; back: () => void; step: () => void; restart: () => void }) {
  const t = useGrokTheme();
  return (
    <div data-steps={count} data-step={k + 1} style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
      <Button label={playing ? "Pause" : "Play"} variant="primary" onClick={toggle} />
      <Button label="Back" onClick={back} />
      <Button label="Step" onClick={step} />
      <Button label="Restart" onClick={restart} />
      <span style={{ color: t.text.secondary, fontSize: 14, fontFamily: t.font.family }}>Step {k + 1} of {count}</span>
    </div>
  );
}

/** The clock of a drawing with `count` steps, one every `seconds`. Put box on the div around the drawing, draw step k,
    and place bar (Pause, Back, Step, Restart and the count) under it, then a StableCaption with one text per step.
    show(k) jumps to a step and pauses, for a drawing whose parts can be pressed. */
export function useSteps(count: number, seconds = 5) {
  const { box, w, tight } = useRoom();
  const on = useOnScreen(box);
  const [k, setK] = useState(0);
  const [playing, setPlaying] = useState(() => !wantsStill());
  useEffect(() => {
    if (!playing || !on) return;
    // after a card is closed the step has its full time again
    let left = seconds * 1000;
    const h = setInterval(() => { left = reading(box) ? seconds * 1000 : left - 250; if (left <= 0) setK(x => (x + 1) % count); }, 250);
    return () => clearInterval(h);
  }, [playing, on, k, count, seconds]);
  const show = (to: number) => { setPlaying(false); setK((to + count) % count); };
  const bar = <StepBar k={k} count={count} playing={playing} toggle={() => setPlaying(!playing)} back={() => show(k - 1)} step={() => show(k + 1)} restart={() => { setK(0); setPlaying(true); }} />;
  return { box, w, tight, k, bar, show, playing };
}

/* ---------------- who sends what to whom ---------------- */
/** tone: which of the three category colours the box has; left out, the actors take them in order. */
export type Actor = { id: string; label: string; sub: string; tone?: 0 | 1 | 2 };
/** from and to are actor ids; the same id twice is something that actor does alone. heard: the last actor hears this
    message too, drawn as a dashed line on to it. */
export type FlowStep = { from: string; to: string; label: string; detail: string; heard?: boolean };

/** Actors side by side, one row per step, an arrow that travels. heardText names what the dashed line means. */
export function FlowPlayer({ actors, steps, heardText = "Eve hears it too" }: { actors: Actor[]; steps: FlowStep[]; heardText?: string }) {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const on = useOnScreen(box);
  const [at, setAt] = useState({ i: 0, p: wantsStill() ? 1 : 0 });
  const [playing, setPlaying] = useState(() => !wantsStill());
  const uid = useRef("flow" + Math.random().toString(36).slice(2, 8)).current;
  useEffect(() => {
    if (!playing || !on) return;
    let raf = 0, last = performance.now();
    // an arrow takes 1.6 seconds, and the step then stands long enough to read its text
    const tick = (now: number) => {
      const dt = Math.max(0, now - last), wait = reading(box); last = now;
      setAt(a => { const read = 1.2 + steps[a.i].detail.length / 70, p = a.p + dt / 1600; return wait ? { i: a.i, p: Math.min(p, 1) } : p >= 1 + read ? { i: (a.i + 1) % steps.length, p: 0 } : { i: a.i, p }; });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, on, steps]);
  const { i } = at, prog = Math.min(at.p, 1);
  const top = 8, boxH = tight ? 34 : 54, gap = tight ? 42 : 48, fs = tight ? 12.5 : 13;
  const height = top + boxH + 34 + steps.length * gap;
  const half = Math.min(105, (W / actors.length) / 2 - (tight ? 3 : 8)), edge = half + (tight ? 2 : Math.min(45, W * 0.04));
  const xs = actors.map((_, k) => edge + k * ((W - 2 * edge) / (actors.length - 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical, lastX = xs[xs.length - 1];
  const show = (to: number) => { setPlaying(false); setAt({ i: (to + steps.length) % steps.length, p: 1 }); };
  /** The middle of a label, moved in from the edge when the label is longer than the arrow it stands on. */
  const widthOf = (text: string) => text.length * fs * 0.56;
  const mid = (x: number, text: string) => { const half = widthOf(text) / 2 + 3; return Math.min(W - half, Math.max(half, x)); };
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }} role="img" aria-label={`${actors.map(a => a.label).join(", ")}: ${steps.map((s, k) => `${k + 1}. ${s.label}`).join("; ")}`}>
        <defs><marker id={uid} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
        {actors.map((a, k) => (
          <g key={a.id}>
            <line x1={xs[k]} x2={xs[k]} y1={top + boxH} y2={height - 6} stroke={t.border.default} strokeDasharray="4 5" />
            <rect x={xs[k] - half} y={top} width={half * 2} height={boxH} rx={10} fill={t.fill.secondary} stroke={cat[a.tone ?? k % 3]} strokeWidth={2} />
            <text x={xs[k]} y={top + (tight ? 22 : 24)} textAnchor="middle" fill={t.text.primary} fontSize={tight ? 14 : 15} fontWeight={600} fontFamily={t.font.family}>{a.label}</text>
            {!tight && <text x={xs[k]} y={top + 42} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{a.sub}</text>}
          </g>
        ))}
        {steps.map((s, k) => {
          if (k > i) return null;
          const y = top + boxH + 34 + k * gap, x1 = xOf(s.from), x2 = xOf(s.to), self = x1 === x2, active = k === i;
          const xe = active ? x1 + (x2 - x1) * prog : x2, col = active ? t.text.accent : t.text.secondary, name = `${k + 1}. ${s.label}`;
          // what an actor does alone: a loop, with its text on the side that has room for it, or else above it
          const right = x1 + 34 + widthOf(name) <= W, flip = self && !right, over = flip && x1 - 34 - widthOf(name) < 0, far = Math.max(x1, x2);
          return (
            <g key={k} opacity={active ? 1 : 0.6}>
              {self ? <path d={`M${x1},${y - 9} h${flip ? -20 : 20} v18 h${flip ? 15 : -15}`} fill="none" stroke={col} strokeWidth={active ? 2 : 1.5} strokeLinejoin="round" markerEnd={`url(#${uid})`} />
                : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? `url(#${uid})` : undefined} />}
              {s.heard && (!active || prog >= 0.5) && <line x1={far} y1={y} x2={lastX} y2={y} stroke={cat[1]} strokeWidth={2} strokeDasharray="3 7" strokeLinecap="round" />}
              {s.heard && (!active || prog >= 0.5) && !tight && <text x={(far + lastX) / 2} y={y - 7} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{heardText}</text>}
              {active && !self && prog < 1 && <circle cx={xe} cy={y} r={8} fill={t.text.accent} />}
              <text x={self && !over ? x1 + (flip ? -34 : 34) : mid(over ? x1 : (x1 + x2) / 2, name)} y={self && !over ? y + 5 : y - (over ? 13 : 8)} textAnchor={self && !over ? (flip ? "end" : "start") : "middle"} fill={active ? t.text.primary : t.text.secondary} fontSize={fs} fontWeight={active ? 600 : 400} fontFamily={t.font.family} stroke={t.bg.base} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke">{name}</text>
            </g>
          );
        })}
      </svg>
      <StepBar k={i} count={steps.length} playing={playing} toggle={() => setPlaying(!playing)} back={() => show(i - 1)} step={() => show(i + 1)} restart={() => { setAt({ i: 0, p: 0 }); setPlaying(true); }} />
      <StableCaption index={i} items={steps.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

/* ---------------- beside a drawing ---------------- */
/** The key under a drawing: a small square of each colour and what it stands for. An item with show={false} is faint
    until its colour appears in the drawing. */
/** outline: the square is drawn as the figure draws it, with a line around it and nothing inside. */
export function Legend({ items }: { items: { color: string; text: string; show?: boolean; outline?: "solid" | "dashed" }[] }) {
  const t = useGrokTheme();
  return (
    <div className="kit-legend" role="list" style={{ display: "flex", gap: "6px 18px", flexWrap: "wrap", marginTop: 10, fontFamily: t.font.family, fontSize: 13, lineHeight: "18px", color: t.text.secondary }}>
      {items.map(it => <span key={it.text} role="listitem" style={{ display: "inline-flex", alignItems: "center", gap: 6, opacity: it.show === false ? 0.35 : 1, transition: "opacity .4s" }}><span aria-hidden="true" style={{ width: 12, height: 12, flex: "0 0 12px", boxSizing: "border-box", borderRadius: 3, background: it.outline ? "none" : it.color, border: it.outline ? `2px ${it.outline} ${it.color}` : "none" }} />{it.text}</span>)}
    </div>
  );
}

/** One number read off a drawing, with its colour and what it counts. Digits keep their width, so it does not jitter. */
export function Reading({ value, label, color, style }: { value: string; label: string; color?: string; style?: CSSProperties }) {
  const t = useGrokTheme();
  return (
    <div style={{ fontFamily: t.font.family, minWidth: 0, ...style }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>{color && <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 3, background: color, flex: "0 0 14px" }} />}<span style={{ ...t.font.label, color: t.text.secondary }}>{label}</span></div>
      <div style={{ ...t.font.metric, fontWeight: 620, color: t.text.primary, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" }}>{value}</div>
    </div>
  );
}

/** Bars to compare, drawn like the kit's Bars. Every track is equally long, however long the number beside it is, and in
    a narrow place the name and the number stand above their bar. */
export function EvenBars({ bars, emphasis }: { bars: { label: string; value: number; display: string }[]; emphasis: number }) {
  const t = useGrokTheme(), { box, tight } = useRoom();
  const max = Math.max(...bars.map(b => b.value), 1), room = Math.max(...bars.map(b => b.display.length));
  return (
    <div ref={box} style={{ border: `1px solid ${t.border.default}`, borderRadius: 16, padding: tight ? 16 : 20, display: "flex", flexDirection: "column", gap: tight ? 14 : 10 }}>
      {bars.map((b, i) => {
        const name = <span style={{ ...t.font.label, color: t.text.secondary }}>{b.label}</span>;
        const number = <span style={{ ...t.font.label, color: t.text.primary, fontVariantNumeric: "tabular-nums" }}>{b.display}</span>;
        const bar = (
          <div style={{ height: 14, background: t.fill.secondary, borderRadius: 7, overflow: "hidden" }}>
            <div style={{ width: `${(b.value / max) * 100}%`, height: "100%", borderRadius: 7, background: emphasis === i ? t.dataviz.categorical[0] : t.dataviz.singleSeriesRest, transition: "width .8s cubic-bezier(.2,0,0,1)" }} />
          </div>
        );
        return tight
          ? <div key={i}><div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 6 }}>{name}{" "}{number}</div>{bar}</div>
          : <div key={i} style={{ ...t.font.label, display: "grid", gridTemplateColumns: `minmax(120px, 34%) 1fr ${room}ch`, gap: 12, alignItems: "center" }}>{name}{" "}{bar}{" "}{number}</div>;
      })}
    </div>
  );
}

/* ---------------- people, and how far to trust a note ---------------- */
/** known: what the person is known for, the same words in every lesson that names them, because the page "Who is who"
    lists each person once. here: the part they play in this lesson. */
export type Person = { name: string; known: string; here: string };
/** A word and its meaning: one row of a lesson's Key terms, and one entry of the page "Words to know". */
export type Term = [string, string];
export function People({ people }: { people: Person[] }) {
  return <Table columns={["Person", "Known for", "In this story"]} rows={people.map(p => [p.name, p.known, p.here])} />;
}

/** The label every Notes lesson carries. The first and the last sentences are the same everywhere; the children say what
    the authors of the notes checked, and how. ran: what we ran ourselves, for a lesson where that is more than nothing. */
export function Trust({ one, ran = "We have not run the checks ourselves.", children }: { one?: boolean; ran?: string; children: ReactNode }) {
  return (
    <Callout lead="How far to trust this" tone="warning">
      <span style={{ display: "block" }}>{one ? "This note is new, and its collection calls itself rough. It is signed by Claude, an AI model made by Anthropic." : "These notes are new, and their collection calls itself rough. They are signed by Claude, an AI model made by Anthropic."}</span>{" "}
      <span style={{ display: "block", marginTop: 8 }}><Marked>{children}</Marked></span>{" "}
      <span style={{ display: "block", marginTop: 8 }}>{ran} This lesson was written with Claude too, so it is not a second opinion. Notes 1 explains how to weigh that.</span>
    </Callout>
  );
}
