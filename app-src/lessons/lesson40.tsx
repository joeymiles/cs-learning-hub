// Lesson 40 in the code; Notes 19 on screen. Written from notes 142, 189 and 191 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useState, useEffect, useRef, useMemo, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useGrow, useRoom } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Alan Turing (1912 to 1954)", known: "A founder of computer science. Showed in 1936 that some questions have no program that answers them", here: "Turing's question hides inside all the others" },
  { name: "Pyotr Novikov (1901 to 1975)", known: "Soviet mathematician. Proved in 1955 that for some lists of rules no program can tell which words vanish", here: "The question about rules" },
  { name: "Sergei Novikov (1938 to 2024)", known: "Son of Pyotr. Worked on shapes of many dimensions, and was the first Soviet mathematician with a Fields Medal", here: "No program for spheres with five directions or more" },
  { name: "Mike Paterson", known: "Professor emeritus at the University of Warwick. Works on algorithms", here: "No program for 3 × 3 grids, in 1970" },
  { name: "Hyam Rubinstein", known: "Honorary professor at the University of Melbourne. Works on programs for three-dimensional shapes", here: "Found the program for the 3-sphere" },
  { name: "Abigail Thompson", known: "Professor emeritus at the University of California, Davis. Works on knots and three-dimensional shapes", here: "Gave a simpler proof for the 3-sphere" },
  { name: "Thanin Quartz", known: "Works in applied mathematics at the University of Waterloo", here: "2 × 2 grids, with Shevchenko, De Sterck and Liu" },
  { name: "Joseph MacManus", known: "Mathematician at the University of Bristol", here: "Two rules and the 4-sphere, with Vladimir Vankov" },
];

export const TERMS: Term[] = [
  ["Undecidable", "No program answers the question correctly for every input."],
  ["Halting problem", "Will this program ever stop? No program answers that correctly for every program."],
  ["Mortal set of matrices", "Some product of its matrices, in any order and with repeats, is all zeros."],
  ["Collatz rule", "Halve an even number; triple an odd one and add 1. Nobody has proved that it always ends at 1."],
  ["Presentation of a group", "A list of letters (generators) and of words that may vanish (relators)."],
  ["Word problem", "Can this word be made to vanish by these rules? For some lists of rules no program can always tell."],
  ["Triangulation", "A shape cut into triangles, or into their cousins with more directions, and written down as a list."],
  ["Corners − edges + triangles", "The count that tells a sphere from every other closed surface in one piece, also called the \"Euler characteristic\". A sphere gives 2, a donut 0."],
  ["4-sphere", "The skin of a ball, but with four directions to move in instead of two."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const minus = (n: number | string) => String(n).replace("-", "−");
const says = (list: { label: string; detail: string }[]) => list.map(x => <><b>{x.label}.</b> {x.detail}</>);

/* ---------- The contrary program: it asks, and then does the opposite ---------- */
type P = [number, number];
const curve = (a: P, b: P, c: P, d: P, u: number) => [0, 1].map(k => (1 - u) ** 3 * a[k] + 3 * (1 - u) ** 2 * u * b[k] + 3 * (1 - u) * u * u * c[k] + u ** 3 * d[k]) as P;
const LAP = 2.6;                                       // seconds for one round
const SAID: { label: string; detail: string }[] = [
  { label: "Your turn", detail: "Look at how the tracks are wired, and then answer." },
  { label: "You said it stops, so it never does", detail: "It was built to do the opposite of whatever you say. It goes round and round, and your answer is wrong." },
  { label: "You said it runs forever, so it stops", detail: "Wrong as well. The tracks are crossed, so no answer of yours can come true." },
  { label: "Honest, but not an answer", detail: "A careful checker may say this. The question was whether one can always give the right yes or no." },
];

function Contrary() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W } = useRoom();
  const [said, setSaid] = useState(0);
  const [tries, setTries] = useState(0);
  const [s, setS] = useState(0);                       // seconds since the answer, counted while the drawing is on screen
  useEffect(() => {
    if (!said) return;
    if (still()) { setS(said === 1 ? 3 : 2); return; }
    let raf = 0, last = performance.now(), time = 0, seen = true;
    const io = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; });
    if (io && box.current) io.observe(box.current);
    const tick = (now: number) => {
      if (seen) { time += Math.min(0.1, Math.max(0, now - last) / 1000); setS(time); }
      last = now;
      if (said === 1 || time < 2) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [said, tries]);
  const answer = (k: number) => { setS(0); setSaid(k); setTries(tries + 1); };
  // the start, the switch, the middle of the loop, the point where the track joins it, and the end of the line
  const start: P = [W / 2, 18], fork: P = [W / 2, 84], mid: P = [W * 0.265, 208], rx = W * 0.205, ry = 50, join: P = [W * 0.47, 208], end: P = [W * 0.8, 226];
  const c1: P = [W / 2, 132], c2: P = [W * 0.47, 152], c3: P = [W * 0.8, 142];
  const at = (x: number): P => {
    if (x < 0.7 || !said || said === 3) return [start[0], start[1] + (fork[1] - start[1]) * Math.min(1, x / 0.7)];
    if (said === 2) return curve(fork, c1, c3, end, 1 - (1 - Math.min(1, (x - 0.7) / 1.3)) ** 2);
    if (x < 1.6) return curve(fork, c1, c2, join, (x - 0.7) / 0.9);
    const a = ((x - 1.6) / LAP) * 2 * Math.PI;
    return [mid[0] + rx * Math.cos(a), mid[1] + ry * Math.sin(a)];
  };
  const now = said ? s : 0, here = at(now), next = at(now + 0.03), moves = next[0] !== here[0] || next[1] !== here[1];
  const lean = moves ? (Math.atan2(next[1] - here[1], next[0] - here[0]) * 180) / Math.PI : 90;
  const ring = `M${join} A${rx},${ry} 0 1 1 ${mid[0] - rx},${mid[1]} A${rx},${ry} 0 1 1 ${join}`, toLoop = `M${fork} C${c1} ${c2} ${join}`, toEnd = `M${fork} C${c1} ${c3} ${end} v20`;
  const tracks = [`M${start} L${fork}`, toLoop, ring, toEnd];
  const words = (x: number, y: number, text: string, anchor: "start" | "middle" | "end", bold = false) => <text x={x} y={y} textAnchor={anchor} fontSize={!bold ? 13 : W < 330 ? 14 : 15} fontWeight={bold ? 650 : 400} fill={bold ? t.text.primary : t.text.secondary} fontFamily={t.font.family}>{text}</text>;
  return (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 40px", alignItems: "center" }}>
        <div ref={box} style={{ flex: "1 1 300px", minWidth: "min(260px, 100%)", maxWidth: 520 }}>
          <svg viewBox={`0 0 ${W} 280`} width="100%" style={{ display: "block" }} role="img" aria-label={`The contrary program drawn as a railway. If you say that it stops, the switch leads into an endless loop. If you say that it runs forever, the switch leads to a buffer where it stops. ${SAID[said].label}.`}>
            {tracks.map(d => <path key={d} d={d} fill="none" stroke={t.border.default} strokeWidth={14} strokeDasharray="3 8" />)}
            {tracks.map(d => <path key={d} d={d} fill="none" stroke={t.border.strong} strokeWidth={3} />)}
            {said === 1 && <path d={`${toLoop} ${ring}`} fill="none" stroke={cat[1]} strokeWidth={5} />}
            {said === 2 && <path d={toEnd} fill="none" stroke={cat[2]} strokeWidth={5} />}
            <path d={`M${end[0] - 18},${end[1] + 22} h36`} stroke={t.text.primary} strokeWidth={6} strokeLinecap="round" />
            <circle cx={fork[0]} cy={fork[1]} r={12} fill={t.bg.base} stroke={t.text.primary} strokeWidth={2.5} />
            {words(fork[0] + 24, fork[1] - 22, "\"Will I stop?\"", "start", true)}
            {words(W * 0.47 - 8, fork[1] + 42, "you say: it stops", "end")}
            {words(W * 0.61, fork[1] + 28, "you say: forever", "start")}
            {words(mid[0], mid[1] + 2, "runs forever", "middle", true)}
            {words(mid[0], mid[1] + 21, said === 1 && s > 1.6 ? `lap ${1 + Math.floor((s - 1.6) / LAP)}` : "no way out", "middle")}
            {words(end[0], end[1] + 44, "stops", "middle", true)}
            <g transform={`translate(${here[0].toFixed(1)} ${here[1].toFixed(1)}) rotate(${lean.toFixed(1)})`}>
              <rect x={-17} y={-10} width={34} height={20} rx={7} fill={cat[0]} stroke={t.bg.base} strokeWidth={2.5} />
              <circle cx={-6} cy={0} r={2.6} fill={t.bg.base} /><circle cx={6} cy={0} r={2.6} fill={t.bg.base} />
            </g>
          </svg>
        </div>
        <div style={{ flex: "1 1 260px", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontFamily: t.font.family, fontSize: 17, lineHeight: "24px", fontWeight: 600, color: t.text.primary }}>Before it starts, the program asks you: will I stop?</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button label="It will stop" variant="primary" onClick={() => answer(1)} />
            <Button label="It will run forever" variant="primary" onClick={() => answer(2)} />
            <Button label="I cannot tell" onClick={() => answer(3)} />
          </div>
          <Reading label="your right answers" value={tries ? `0 of ${tries}` : "none yet"} />
        </div>
      </div>
      <StableCaption index={said} items={says(SAID)} />
    </div>
  );
}

/* ---------- Real grids, really multiplied ---------- */
type Four = number[];                                  // top left, top right, bottom left, bottom right
const times = (a: Four, b: Four): Four => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3]];
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const LONGEST = 16, ROOM = 12;                         // how far the search goes, and how many presses fit by hand
const SETS: { id: string; label: string; grids: Four[]; does: string[][] }[] = [     // does: what a press does to the number, line by line
  { id: "can", label: "A set that can", grids: [[1, 0, 0, 2], [3, 1, 0, 2], [3, -3, 1, -1]], does: [["half of it"], ["× 3, + 1,", "then half"], ["all zeros,", "only from 1"]] },
  { id: "cannot", label: "A set that cannot", grids: [[2, 0, 0, 1], [1, -3, 0, 1], [3, -3, 1, -1]], does: [["doubled"], ["3 less"], ["all zeros,", "only from 1"]] },
];
const PLAY: { id: string; label: string; detail: string }[] = [
  { id: "ready", label: "Your turn", detail: "The display starts as grid C. Read its left column as a fraction: 3/1, so the number is 3. Press A and B until the number is 1. Then press C." },
  { id: "good", label: "So far, so good", detail: "The number is whole, so you are on the right track. You need a 1, and then C." },
  { id: "one", label: "The number is 1", detail: "Now press C." },
  { id: "zero", label: "All zeros", detail: "You found an order that works. Anyone can check it by multiplying, so this yes is safe for good." },
  { id: "early", label: "Not from there", detail: "C gives zeros only when the number is exactly 1. Otherwise it puts the number back to 3." },
  { id: "wrong", label: "A wrong press", detail: "The number is no longer whole, and no order of A and B repairs that. Undo, or press C to go back to 3." },
  { id: "three", label: "Still a multiple of 3", detail: "Double a multiple of 3, or take 3 away, and you have a multiple of 3 again. You need a 1." },
  { id: "full", label: "The display is full", detail: "There is room for twelve presses. Undo some, or start again." },
  { id: "hunt", label: "Trying every order", detail: "Your browser multiplies them all, short ones first: every order of A and B, with a C at the end." },
  { id: "found", label: "Found", detail: "This is the shortest order that ends in zeros." },
  { id: "none", label: "Nothing up to 16 presses", detail: "Is the answer no, or did the search stop too soon? Searching alone can never tell you. Here a reason can: the number is always a multiple of 3, so it never becomes 1." },
];

/** Four numbers between brackets, with x and y in the middle. */
function Grid4({ g, x, y, size, ink }: { g: Four; x: number; y: number; size: number; ink: string }) {
  const t = useGrokTheme(), cell = Math.max(...g.map(n => String(n).length)) * size * 0.6, dx = cell / 2 + size * 0.32, hw = cell + size * 0.75, hh = size * 1.42;
  return (
    <g>
      {[-1, 1].map(k => <path key={k} d={`M${x + k * (hw - 7)},${y - hh} h${7 * k} v${2 * hh} h${-7 * k}`} fill="none" stroke={ink} strokeWidth={2} />)}
      {g.map((n, i) => <text key={i} x={x + (i % 2 ? dx : -dx)} y={y + (i > 1 ? 1.07 : -0.37) * size} textAnchor="middle" fontSize={size} fontWeight={600} fontFamily={t.font.mono} fill={ink}>{minus(n)}</text>)}
    </g>
  );
}

function GridGame() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [set, setSet] = useState(0);
  const [log, setLog] = useState<number[]>([]);
  const [hunt, setHunt] = useState<{ len: number; tried: number; end: "" | "found" | "none" } | null>(null);
  const level = useRef(new Float64Array(0));          // every product of the present length, four numbers each
  const { grids, does } = SETS[set];
  const steps = useMemo(() => { const out = [grids[2]]; for (const k of log) out.push(times(grids[k], out[out.length - 1])); return out; }, [grids, log]);
  const now = steps[steps.length - 1], zero = now.every(n => n === 0);
  const ratio = (g: Four) => { if (g.every(n => n === 0)) return "zeros"; const f = gcd(g[0], g[2]) * (g[2] < 0 ? -1 : 1), b = g[2] / f; return minus(g[0] / f || 0) + (b === 1 ? "" : `/${b}`); };
  useEffect(() => {
    if (!hunt || hunt.end) return;
    const h = setTimeout(() => {
      const from = level.current, to = new Float64Array(from.length * 2), len = hunt.len + 1;
      for (let i = 0; i < from.length / 4; i++) for (const k of [0, 1]) {
        const m = times(grids[k], [from[4 * i], from[4 * i + 1], from[4 * i + 2], from[4 * i + 3]]), at = 2 * i + k;
        if (times(grids[2], m).every(n => n === 0)) {
          setLog([...Array.from({ length: len }, (_, j) => (at >> (len - 1 - j)) & 1), 2]);
          setHunt({ len, tried: hunt.tried + at + 1, end: "found" });
          return;
        }
        to.set(m, 4 * at);
      }
      level.current = to;
      setHunt({ len, tried: hunt.tried + to.length / 4, end: len === LONGEST ? "none" : "" });
    }, 200);
    return () => clearTimeout(h);
  }, [hunt, grids]);
  const clear = (next: number[]) => { setHunt(null); setLog(next); };
  const press = (k: number) => { if (!zero && log.length < ROOM) clear([...log, k]); };
  const search = () => { level.current = Float64Array.from(grids[2]); setLog([]); setHunt({ len: 0, tried: 0, end: "" }); };
  const value = ratio(now), last = log[log.length - 1], order = log.map(k => "ABC"[k]).join(" ");
  const state = hunt ? hunt.end || "hunt" : zero ? "zero" : !log.length ? "ready" : log.length >= ROOM ? "full" : last === 2 ? "early" : set ? "three" : value.includes("/") ? "wrong" : value === "1" ? "one" : "good";
  const dw = tight ? W : W * 0.4, dh = tight ? 118 : 172, kx = tight ? 0 : dw + 14, ky = tight ? dh + 12 : 0, kw = (W - kx - 16) / 3, kh = tight ? 128 : 172;
  const longest = Math.max(...now.map(n => String(n).length)), size = Math.min(tight ? 24 : 30, (dw * 0.6) / (longest * 1.2 + 1.5));
  const ink = zero ? t.text.success : t.text.primary, small = { fontSize: 13, fill: t.text.secondary, fontFamily: t.font.family };
  return (
    <div ref={box}>
      <Segmented options={SETS.map(x => ({ value: x.id, label: x.label }))} value={SETS[set].id} onChange={v => { clear([]); setSet(SETS.findIndex(x => x.id === v)); }} />
      <svg viewBox={`0 0 ${W} ${ky + kh}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`The display shows the grid ${now.join(", ")}; its number is ${value}. Next to it are the grids A, B and C.`}>
        <rect x={1} y={1} width={dw - 2} height={dh - 2} rx={14} fill={zero ? t.fill.successSubtle : t.fill.secondary} stroke={zero ? t.text.success : t.border.strong} strokeWidth={zero ? 3 : 1.5} />
        <text x={14} y={22} {...small}>on the display</text>
        <Grid4 g={now} x={dw * 0.34} y={dh / 2 + 12} size={size} ink={ink} />
        <text x={dw * 0.82} y={dh / 2 - 12} textAnchor="middle" {...small}>the number</text>
        <text x={dw * 0.82} y={dh / 2 + 24} textAnchor="middle" fontSize={value.length > 6 ? 14 : value.length > 3 ? 20 : 34} fontWeight={650} fill={ink} fontFamily={t.font.family}>{zero ? "none" : value}</text>
        {grids.map((g, k) => {
          const x = kx + k * (kw + 8), used = !hunt && last === k;
          return (
            <g key={k} style={{ cursor: "pointer" }} onClick={() => press(k)}>
              <rect x={x + 1.5} y={ky + 1.5} width={kw - 3} height={kh - 3} rx={14} fill={used ? t.fill.accentSubtle : t.bg.elevated} stroke={[cat[0], cat[2], cat[1]][k]} strokeWidth={used ? 4 : 2} />
              <text x={x + 12} y={ky + 24} fontSize={16} fontWeight={700} fill={t.text.primary} fontFamily={t.font.family}>{"ABC"[k]}</text>
              <Grid4 g={g} x={x + kw / 2} y={ky + (tight ? 56 : 76)} size={tight ? 16 : 22} ink={t.text.primary} />
              <text textAnchor="middle" {...small}>{does[k].map((line, i) => <tspan key={line} x={x + kw / 2} y={ky + kh - 26 + 16 * i - (does[k].length > 1 ? 4 : -4)}>{line + (i < does[k].length - 1 ? " " : "")}</tspan>)}</text>
            </g>
          );
        })}
      </svg>
      <div role="img" aria-label={hunt ? `${num(hunt.tried)} orders tried.` : `The number so far: ${steps.map(ratio).join(", ")}.`} style={{ display: "flex", flexWrap: "wrap", gap: "2px 8px", alignItems: "baseline", minHeight: 52, alignContent: "flex-start", marginTop: 10, fontFamily: t.font.family, fontSize: 15, lineHeight: "24px", color: t.text.secondary, fontVariantNumeric: "tabular-nums" }}>
        {hunt ? <span><b style={{ color: t.text.primary }}>{num(hunt.tried)}</b>{` orders tried, up to ${hunt.len} presses and a C${hunt.end === "found" ? `: ${order}` : ""}`}</span>
          : <><span>The number so far:</span>{steps.map((g, i) => <span key={i} style={{ whiteSpace: "nowrap" }}>{i > 0 && <span style={{ fontSize: 13 }}>{"ABC"[log[i - 1]]} → </span>}<b style={{ color: i === log.length ? ink : t.text.primary }}>{ratio(g)}</b></span>)}</>}
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
        {[0, 1, 2].map(k => <Button key={k} label={`Press ${"ABC"[k]}`} variant="primary" disabled={zero || (!hunt && log.length >= ROOM)} onClick={() => press(k)} />)}
        <Button label="Undo" disabled={!log.length} onClick={() => clear(log.slice(0, -1))} />
        <Button label="Start again" onClick={() => clear([])} />
        <Button label="Try every order" onClick={search} />
      </div>
      <StableCaption index={PLAY.findIndex(p => p.id === state)} items={says(PLAY)} />
    </div>
  );
}

/* ---------- Rules for an alphabet of one letter ---------- */
/** The shortest way from one letter to none, found by trying everything: 3 puts three in, -3 takes three out. */
const wayOut = (p: number, q: number): number[] | null => {
  const from = new Map<number, [number, number] | null>([[1, null]]), line = [1];
  for (const n of line) {
    if (!n) { const out: number[] = []; for (let s = from.get(0); s; s = from.get(s[0])) out.unshift(s[1]); return out; }
    for (const d of [p, q, -p, -q]) if (n + d >= 0 && n + d <= 24 && !from.has(n + d)) { from.set(n + d, [n, d]); line.push(n + d); }
  }
  return null;
};
const LEFT: { label: string; detail: string }[] = [
  { label: "Everything vanishes", detail: "If one letter can be made to vanish, every text can. Your browser searched for the shortest way and drew it." },
  { label: "One is always left over", detail: "The two numbers share a factor, so every step adds or removes whole blocks of that size. The first letter never finds enough company to leave." },
];
const SIZES = ["2", "3", "4", "5", "6"];

function OneLetter() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [p, setP] = useState(3);
  const [q, setQ] = useState(5);
  const way = useMemo(() => wayOut(p, q), [p, q]), f = gcd(p, q), g = useGrow(`${p} ${q}`, 1500);
  let n = 1;
  // a row: how many letters were there, how many are put in, how many have just gone
  const rows: { text: string; old: number; put: number; gone: number }[] = way
    ? [{ text: "start", old: 1, put: 0, gone: 0 }, ...way.map(d => { const was = n; n += d; return d > 0 ? { text: `put in ${d}`, old: was, put: d, gone: 0 } : { text: `take out ${-d}`, old: n, put: 0, gone: -d }; })]
    : [0, 1, 2, 3].slice(0, tight ? 3 : 4).map(k => ({ text: k ? `${1 + k * f} letters` : "1 letter", old: 1 + k * f, put: 0, gone: 0 }));
  const x0 = tight ? 76 : 120, most = Math.max(...rows.map(r => r.old + r.put + r.gone)), c = Math.min(tight ? 32 : 44, (W - x0 - (way ? 42 : 4)) / (most * (way ? 1 : 1 + 0.25 / f)));
  const rule = (label: string, value: number, set: (n: number) => void) => <div><div style={{ ...t.font.label, fontFamily: t.font.family, color: t.text.secondary, marginBottom: 6 }}>{label}</div><Segmented options={SIZES} value={String(value)} onChange={v => set(Number(v))} /></div>;
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: "12px 32px", flexWrap: "wrap" }}>{rule("First rule: this many in a row may come or go", p, setP)}{" "}{rule("Second rule: this many", q, setQ)}</div>
      <svg viewBox={`0 0 ${W} ${tight ? 172 : 206}`} width="100%" style={{ display: "block", marginTop: 16 }} role="img" aria-label={way ? `One letter vanishes: ${rows.map(r => r.text).join(", ")}.` : `The text can have ${rows.map(r => r.old).join(", ")} letters and so on, never 0.`}>
        {rows.map((r, i) => {
          const y = (tight ? 43 : 52) * i + (tight ? 20 : 25), size = tight ? 13 : 15;
          return (
            <g key={i} opacity={Math.min(1, Math.max(0, g * rows.length - i))}>
              <text x={0} y={y + 5} fontSize={size} fontWeight={600} fill={t.text.secondary} fontFamily={t.font.family}>{r.text}</text>
              {Array.from({ length: r.old + r.put + r.gone }, (_, j) => {
                const gone = j >= r.old + r.put, put = !gone && j >= r.old, lone = !way && j === r.old - 1, x = x0 + (j + 0.5) * c + (way ? 0 : Math.floor(j / f) * c * 0.25);
                return (
                  <g key={j}>
                    <circle cx={x} cy={y} r={c / 2 - 2} fill={gone ? "none" : lone ? cat[1] : put ? cat[2] : way ? cat[0] : t.fill.secondary} stroke={gone ? t.border.strong : lone ? t.text.danger : "none"} strokeWidth={lone ? 2.5 : 1.5} strokeDasharray={gone ? "3 4" : undefined} />
                    {c > 24 && <text x={x} y={y + 5} textAnchor="middle" fontSize={15} fontWeight={650} fill={gone ? t.text.tertiary : lone || put ? "#0D0D0D" : way ? "#FFFFFF" : t.text.primary} fontFamily={t.font.mono}>a</text>}
                  </g>
                );
              })}
              {way && i === rows.length - 1 && <text x={x0 + r.gone * c + 6} y={y + 5} fontSize={size} fontWeight={650} fill={t.text.success} fontFamily={t.font.family}>{tight ? "gone" : "nothing left"}</text>}
            </g>
          );
        })}
      </svg>
      <Legend items={way ? [{ color: cat[0], text: "was there" }, { color: cat[2], text: "put in by a rule" }, { color: t.border.strong, text: "dashed: just vanished" }] : [{ color: t.border.strong, text: `blocks of ${f}` }, { color: cat[1], text: "left over" }]} />
      <StableCaption index={way ? 0 : 1} items={says(LEFT)} />
    </div>
  );
}

/* ---------- Surfaces made of triangles ---------- */
type V = [number, number, number];
type Mesh = { at: V[]; tri: number[][] };
const unit = (p: number[]) => p.map(x => x / Math.hypot(...p)) as V;
/** Twenty triangles around a ball, each cut into four and four again; then the ball gets its dents. */
const ball = (): Mesh => {
  const f = (1 + Math.sqrt(5)) / 2, at = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]].map(unit);
  let tri = "0 11 5,0 5 1,0 1 7,0 7 10,0 10 11,1 5 9,5 11 4,11 10 2,10 7 6,7 1 8,3 9 4,3 4 2,3 2 6,3 6 8,3 8 9,4 9 5,2 4 11,6 2 10,8 6 7,9 8 1".split(",").map(s => s.split(" ").map(Number));
  for (let k = 0; k < 2; k++) {
    const mid = new Map<string, number>();
    const half = (a: number, b: number) => { const id = `${Math.min(a, b)} ${Math.max(a, b)}`; if (!mid.has(id)) { mid.set(id, at.length); at.push(unit([0, 1, 2].map(i => at[a][i] + at[b][i]))); } return mid.get(id)!; };
    tri = tri.flatMap(([a, b, c]) => { const x = half(a, b), y = half(b, c), z = half(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; });
  }
  return { at: at.map(([x, y, z]) => { const s = 1.3 * (1 + 0.2 * Math.sin(2.4 * x + 1) * Math.cos(2.8 * y) + 0.13 * Math.sin(3.4 * z + 2 * x)); return [x * s, y * s, z * s]; }), tri };
};
/** m by n four-sided tiles around a donut, each cut into two triangles. */
const donut = (m: number, n: number, R: number, r: number): Mesh => {
  const at: V[] = [], tri: number[][] = [], id = (i: number, j: number) => (i % m) * n + (j % n);
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) {
    const u = ((i + 0.5) / m) * 2 * Math.PI, v = ((j + 0.5) / n) * 2 * Math.PI, d = R + r * Math.cos(v);
    at.push([d * Math.cos(u), r * Math.sin(v), d * Math.sin(u)]);
    tri.push([id(i, j), id(i, j + 1), id(i + 1, j + 1)], [id(i, j), id(i + 1, j + 1), id(i + 1, j)]);
  }
  return { at, tri };
};
/** Two donuts, each with one tile taken out, joined along the four corners of the opening. */
const twoHoles = (m: number, n: number, R: number, r: number): Mesh => {
  const one = donut(m, n, R, r), seam = [0, n - 1, (m - 1) * n, m * n - 1], c = one.at[0][0], at = one.at.map(([x, y, z]) => [x - c, y, z] as V), half = one.tri.slice(0, -2);
  const twin = one.at.map(([x, y, z], i) => (seam.includes(i) ? i : at.push([c - x, y, z]) - 1));
  return { at, tri: [...half, ...half.map(([a, b, d]) => [twin[a], twin[d], twin[b]])] };
};
const SHAPES: { id: string; name: string; zoom: number; mesh: Mesh; label: string; detail: string }[] = [
  { id: "ball", name: "A dented ball", zoom: 84, mesh: ball(), label: "The dented ball gives 2: a sphere", detail: "The dents do not matter. Push and pull the ball as you like: as long as nothing tears, the sum stays 2." },
  { id: "donut", name: "A donut", zoom: 88, mesh: donut(18, 9, 1, 0.45), label: "The donut gives 0: no sphere", detail: "No amount of bending turns a donut into a ball, and the count proves it without looking." },
  { id: "two", name: "Two holes", zoom: 76, mesh: twoHoles(12, 9, 0.74, 0.34), label: "Two holes give −2: no sphere", detail: "Every further hole takes another 2 away. The computer never sees the holes. It only counts." },
];
const mix = (a: string, b: string, f: number) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");

function CountIt() {
  const t = useGrokTheme();
  const [id, setId] = useState("ball");
  const [turns, setTurns] = useState(0);
  const g = useGrow(`${id} ${turns}`, 1300), shape = SHAPES.find(x => x.id === id)!, { at, tri } = shape.mesh;
  const edges = useMemo(() => new Set(tri.flatMap(([a, b, c]) => [[a, b], [b, c], [c, a]].map(e => `${Math.min(...e)} ${Math.max(...e)}`))).size, [tri]);
  const a = 0.5 + (turns + g) * 1.1, tilt = 0.62, dark = t.kind === "dark", seq = t.dataviz.sequential;
  const spun = at.map(([x, y, z]): V => { const u = x * Math.cos(a) + z * Math.sin(a), w = z * Math.cos(a) - x * Math.sin(a); return [u, y * Math.cos(tilt) - w * Math.sin(tilt), y * Math.sin(tilt) + w * Math.cos(tilt)]; });
  const faces = tri.map(c => {
    const [p, q, r] = c.map(i => spun[i]), [ax, ay, az] = [0, 1, 2].map(i => q[i] - p[i]), [bx, by, bz] = [0, 1, 2].map(i => r[i] - p[i]), n = unit([ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]);
    return { d: [p, q, r].map(v => `${(180 + v[0] * shape.zoom).toFixed(1)},${(125 - v[1] * shape.zoom).toFixed(1)}`).join(" "), z: p[2] + q[2] + r[2], facing: n[2], light: Math.min(1, Math.max(0, -0.35 * n[0] + 0.7 * n[1] + 0.62 * n[2])) };
  }).filter(x => x.facing > 0).sort((x, y) => x.z - y.z);
  return (
    <div>
      <Segmented options={SHAPES.map(x => ({ value: x.id, label: x.name }))} value={id} onChange={setId} />
      <div style={{ display: "flex", gap: "12px 28px", flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <svg viewBox="0 0 360 250" style={{ display: "block", flex: "1 1 300px", minWidth: "min(260px, 100%)", maxWidth: 520 }} role="img" aria-label={`${shape.name}, built from ${tri.length} triangles.`}>
          {faces.map((x, i) => <polygon key={i} points={x.d} fill={mix(dark ? seq[1] : seq[4], dark ? seq[4] : seq[1], x.light)} stroke={t.bg.base} strokeWidth={0.8} strokeLinejoin="round" />)}
        </svg>
        <div style={{ flex: "1 1 270px", minWidth: "min(260px, 100%)", display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ fontFamily: t.font.mono, fontSize: 13, lineHeight: "20px", color: t.text.secondary, background: t.fill.secondary, borderRadius: 12, padding: "10px 14px" }}>
            <div style={{ fontFamily: t.font.family, color: t.text.primary, fontWeight: 600 }}>All that the computer gets:</div>
            {tri.slice(0, 4).map((c, i) => <div key={i}>{`triangle ${i + 1}: corners ${c.map(n => n + 1).join(", ")}`}</div>)}
            <div>{`and ${tri.length - 4} more like these`}</div>
          </div>
          <Reading label="corners − edges + triangles" value={`${at.length} − ${edges} + ${tri.length} = ${minus(at.length - edges + tri.length)}`} />
          <div><Button label="Turn it" onClick={() => setTurns(turns + 1)} /></div>
        </div>
      </div>
      <StableCaption index={SHAPES.indexOf(shape)} items={says(SHAPES)} />
    </div>
  );
}

/* ---------- Where the border runs ---------- */
/** was, now: 0 there is a program, 1 open, 2 there is none, 3 there is none if a new proof holds. span: how many of the four columns a field takes. */
const FIELDS: { row: number; name: string; short?: string; span?: number; was: number; now: number; year: string; label: string; detail: string }[] = [
  { row: 0, name: "1 × 1", was: 0, now: 0, year: "", label: "Grids of 1 × 1", detail: "Such a grid is a plain number. A product is zero only if one of the numbers is zero, so one look is enough." },
  { row: 0, name: "2 × 2", was: 1, now: 3, year: "2026", label: "Grids of 2 × 2", detail: "Open since the 1970s. On 4 November 2026 Quartz, Shevchenko, De Sterck and Liu posted a proof that no program can always tell. Note 191 has another." },
  { row: 0, name: "3 × 3 and up", span: 2, was: 2, now: 2, year: "1970", label: "Grids of 3 × 3 and up", detail: "Mike Paterson proved in 1970 that no program can always tell. The trick needs room for two texts in one grid, and a 2 × 2 grid is too small for that." },
  { row: 1, name: "1 rule", was: 0, now: 0, year: "1932", label: "One rule", detail: "There is always a program that tells which words vanish. Wilhelm Magnus showed it in 1932." },
  { row: 1, name: "2 rules", was: 1, now: 3, year: "2026", label: "Two rules", detail: "On 14 December 2026 MacManus and Vankov posted a proof that two rules are enough to defeat every program. Note 189 has another." },
  { row: 1, name: "3 to 11 rules", short: "3 to 11", was: 1, now: 3, year: "2026", label: "Three to eleven rules", detail: "This gap closed during 2026, if the new proofs hold. Kegel, Li and Ren came down to nine rules, and then Ren came down to three." },
  { row: 1, name: "12 and up", short: "12+", was: 2, now: 2, year: "1969", label: "Twelve rules and up", detail: "Pyotr Novikov and William Boone found the first lists without a program in the 1950s. By 1969 Borisov needed only 12 rules." },
  { row: 2, name: "2-sphere", was: 0, now: 0, year: "1860s", label: "The 2-sphere, the skin of a ball", detail: "Count corners, edges and triangles, as in the figure above. The sorting of closed surfaces goes back to the 1860s." },
  { row: 2, name: "3-sphere", was: 0, now: 0, year: "1990s", label: "The 3-sphere", detail: "Hyam Rubinstein found a program in the 1990s, and Abigail Thompson gave a simpler proof. A program called Regina carries it out." },
  { row: 2, name: "4-sphere", was: 1, now: 3, year: "2026", label: "The 4-sphere", detail: "On 14 December 2026 MacManus and Vankov posted a proof for shapes that may be bent in any way. Note 142 claims it for smooth bending too." },
  { row: 2, name: "5 and up", short: "5+", was: 2, now: 2, year: "1974", label: "Spheres with five directions and up", detail: "Sergei Novikov proved that there is no program. The proof was printed in 1974." },
];
const ASKS = ["Can these grids reach zero? It depends on the size of the grids.", "Does this word vanish? With two letters, the number of rules matters.", "Is this shape a sphere? It depends on the number of directions."];
const STATES = ["program", "open", "none", "none?"];

function Border() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [when, setWhen] = useState("before");
  const [pick, setPick] = useState(1);
  const gap = tight ? 6 : 10, cw = (W - 3 * gap) / 4, ch = tight ? 62 : 66, rh = ch + (tight ? 50 : 42);
  return (
    <div ref={box}>
      <Segmented options={[{ value: "before", label: "Before 2026" }, { value: "after", label: "End of 2026" }]} value={when} onChange={setWhen} />
      <svg viewBox={`0 0 ${W} ${3 * rh - 8}`} width="100%" style={{ display: "block", marginTop: 14 }} role="group" aria-label="Three rows of fields, one row for each question. Each field says whether there is a program that is always right.">
        {ASKS.map((line, r) => (
          <g key={line}>
            <text x={0} y={r * rh + 15} fontSize={tight ? 14 : 16} fontWeight={650} fill={t.text.primary} fontFamily={t.font.family}>{line.split("? ")[0]}?</text>
            <text x={tight ? 0 : W} y={r * rh + (tight ? 32 : 15)} textAnchor={tight ? "start" : "end"} fontSize={tight ? 12.5 : 14} fill={t.text.secondary} fontFamily={t.font.family}>{line.split("? ")[1]}</text>
            {FIELDS.map((f, i) => {
              if (f.row !== r) return null;
              const wide = (f.span || 1) * (cw + gap) - gap, x = (i - FIELDS.findIndex(o => o.row === r)) * (cw + gap), y = r * rh + (tight ? 40 : 26);
              const s = when === "before" ? f.was : f.now, ink = s % 2 ? t.text.primary : "#0D0D0D", mine = i === pick;
              return (
                <g key={i} role="button" tabIndex={0} aria-label={`${f.label}: ${STATES[s]}`} style={{ cursor: "pointer" }} onClick={() => setPick(i)} onKeyDown={k => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); setPick(i); } }}>
                  {mine && <rect x={x + 1.5} y={y + 1.5} width={wide - 3} height={ch - 3} rx={12} fill="none" stroke={t.text.primary} strokeWidth={3} />}
                  <rect x={x + (mine ? 6 : 2)} y={y + (mine ? 6 : 2)} width={wide - (mine ? 12 : 4)} height={ch - (mine ? 12 : 4)} rx={mine ? 7 : 10} fill={[cat[2], t.fill.secondary, cat[1], t.bg.base][s]} stroke={["none", t.border.strong, "none", cat[1]][s]} strokeWidth={s === 3 ? 3 : 1.5} strokeDasharray={s === 1 ? "5 5" : undefined} />
                  <text x={x + wide / 2} y={y + 25} textAnchor="middle" fontSize={tight ? 13 : 16} fontWeight={650} fill={ink} fontFamily={t.font.family}>
                    {`${(tight && f.short) || f.name} `}<tspan x={x + wide / 2} y={y + (tight ? 44 : 47)} fontSize={tight ? 12 : 14} fontWeight={400}>{STATES[s] + (s !== 1 && !tight && f.year ? `, ${f.year}` : "")}</tspan>
                  </text>
                </g>
              );
            })}
          </g>
        ))}
      </svg>
      <Legend items={[{ color: cat[2], text: "program: there is one that is always right" }, { color: t.border.strong, text: "open: nobody knew", outline: "dashed" }, { color: cat[1], text: "none: there can be no such program" }, { color: cat[1], text: "none?: so say new proofs from 2026", outline: "solid" }]} />
      <StableCaption index={pick} items={says(FIELDS)} />
    </div>
  );
}

const card = (title: string, site: string, href: string) => ({ title, site, href });
const wiki = (title: string, page = title.replace(/ /g, "_").replace("'", "%27")) => card(title, "Wikipedia", `https://en.wikipedia.org/wiki/${page}`);

export default function NoProgram() {
  return (
    <Page title="Notes 19 · Questions no program can answer" width="wide" summary="Some questions have no program that always gets them right, because a whole computer can hide inside a multiplication, a list of rules or a shape. For decades some sizes stayed open, and three of the crypto-notes claim to settle them. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>Some questions take a computer a very long time. Others are worse: no program, however clever or patient, can always give the right answer. This lesson looks at three. Can these grids of numbers be multiplied to zero? Do these rules make everything vanish? Is this shape a sphere?</Text>
        <Text>They come from different fields, and the reason is the same each time. A whole computer program can be hidden inside the question, and Alan Turing showed in 1936 that no program can foresee what every other program will do.</Text>
        <Text>For small cases a program can always answer, for large ones none can, and a gap in between stayed open for decades. At the end of 2026 new proofs claimed to close it in all three fields, and three of the notes are among them. None of this touches your keys or certificates.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Program", "A list of exact steps. In this lesson it may run for as long as it likes and use as much memory as it likes."],
            ["Undecidable", "No program answers the question correctly for every input."],
            ["Grid of numbers (matrix)", "Numbers in rows and columns. Two grids can be multiplied into a new one, and the order matters."],
            ["Sphere", "The skin of a ball, not the inside. A dented or stretched one still counts."],
          ]} />
          <Fold title="Where the hub explains the rest" level={2}>
            <BulletList items={[
              "Locks that rest on hard questions, such as RSA and elliptic curves: CS 1.",
              "What a proof checked by a computer tells you, and what it does not: Notes 1.",
            ]} />
            <Fold title="Edge case: hard is not impossible" level={3}>
              <Text>Hard means that every published method takes too long. A faster machine or a better idea can change that. Undecidable means that no program is right every time, on any machine. A quantum computer does not help either.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="One program beats every checker">
        <Text>Some programs finish and others run forever. It would be handy to have a checker that reads any program and tells you which. In 1936 Alan Turing showed why a perfect one cannot exist. Be the checker yourself: this program asks for your answer first, and then does the opposite.</Text>
        <Contrary />
        <Text>A computer cannot win this game either. A checker is a program too, so anyone can build a copy of it into a contrary program and let the copy answer. The checker may be right about a million other programs. About this one it is wrong, or it never answers.</Text>
        <Fold title="How it works" hint="the argument in three steps">
          <BulletList items={[
            "Suppose someone hands you a perfect checker. Build a copy of it into a new program.",
            "The new program asks the copy about itself. If it hears \"you will stop\", it goes round in circles. If it hears \"you will run forever\", it stops.",
            "So the checker was not perfect after all. A better one gets a contrary program of its own.",
          ]} />
          <Fold title="Technical detail" level={2} hint="what Turing really asked">
            <Text>Turing's own question was whether a machine goes on printing 0s and 1s forever. The word "halting" does not appear in the paper. It is credited to Martin Davis, who used it in lectures in 1952.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "A yes can be found by waiting: run the program, and if it stops, you know. A no may never come.",
                "With limited memory a program either stops or comes back to a state it was in before. There a perfect checker is possible in principle, but it has far too many states to watch.",
                "The word \"undecidable\" is about endlessly many questions at once. For a single one, either \"always say yes\" or \"always say no\" is a program that gets it right.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="Where you have met this" hint="virus scanners">
          <Text>In 1984 Fred Cohen used the same trick on computer viruses. Cohen's contrary virus asks the scanner about itself, and spreads only if the scanner calls it clean. So no scanner can be right about every program. Imperfect checkers are still useful: one called T2 could prove that certain driver routines in Windows always finish.</Text>
        </Fold>
      </Section>

      <Section heading="A program can hide in a multiplication">
        <Text>Here is a question that does not mention programs at all. Two grids of numbers can be multiplied into a new grid. You get a few grids, and may use them in any order and as often as you like. Can you reach all zeros? The first set can, the second cannot. Your browser really multiplies them.</Text>
        <GridGame />
        <Text>What you steered is a small machine: the display holds its number, each grid is one step, and zeros say that it has stopped. More grids can hold any program at all.</Text>
        <Text>So a checker that always knew whether grids reach zero would also know whether any program stops, and Turing ruled that out. Mike Paterson showed this for 3 × 3 grids in 1970, and the 2 × 2 case stayed open until the new proofs of 2026.</Text>
        <Fold title="How it works" hint="why a wrong press always shows">
          <Text>In the first set, A halves the number, and B triples it, adds 1 and halves the result. Nothing stops you from pressing the wrong one. But a wrong press leaves an odd number over an even one, and no order of A and B repairs that. So zeros prove that every press was right, at least since the last time C put the number back to 3.</Text>
          <Fold title="Technical detail" level={2} hint="a famous rule, and how to multiply">
            <Text>This is the Collatz rule in its short form: halve an even number; triple an odd one, add 1 and halve. Every start tried so far ends at 1, all of them up to 2⁷¹, but nobody has proved that every start does. The paper of note 191 uses the same example. With 27 in place of 3 in grid C, the way to zero takes 70 presses of A and B.</Text>
            <Text>To multiply, take a row of the grid you press and a column of the display, multiply in pairs and add. For B on the first display, the new left column is 3 × 3 + 1 × 1 = 10 and 0 × 3 + 2 × 1 = 2. That is 10 over 2, or 5.</Text>
            <Fold title="Edge case: why every order starts and ends with C" level={3}>
              <Text>A and B alone never give zeros, and neither does any order with a single C. So C has to come in at least twice, and what you press before the first C or after the last one makes no difference. Another C in the middle only puts the number back to 3. That is why "Try every order" can leave such orders out and miss nothing.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Rules that wipe out everything">
        <Text>The second question is about rules. Each rule names a word that may appear from nothing or vanish, anywhere in a text. Do the rules wipe out everything, so that any text can be made to vanish? Start with an alphabet of one letter, and pick how many in a row each rule adds or removes.</Text>
        <OneLetter />
        <Text>With one letter a program can always tell: it checks whether the two numbers share a factor. With two letters or more, the order of the letters can hold information, and rules can work like the steps of a program.</Text>
        <Text>In the 1950s it was proved that no program can always tell, neither whether the rules wipe out everything nor whether one given word vanishes. That left a matter of size: how short can a list of rules be and still defeat every program?</Text>
        <Fold title="How it works" hint="a cube as an example">
          <Text>Think of a Rubik's Cube. The letters are the turns of its sides. Four equal quarter turns change nothing, so that is a word that may vanish. With a full list of such rules, a long text of turns vanishes exactly when it leaves the cube as it was.</Text>
          <Text>On a real cube you can look and see. Other lists of rules have no cube to look at, and what they describe can be endless. Then the rules are all you have.</Text>
          <Fold title="Technical detail" level={2} hint="the words the notes use">
            <Text>The letters are called generators, the rules relators, and the whole list a presentation. It describes a group. "Does this word vanish?" is the word problem of that group. Pyotr Novikov proved in 1955 that some groups have no program for it, and William Boone proved it independently.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Every letter also has an opposite that cancels it. With one letter and these rules you can do without, so the figure leaves it out.",
                "If a word can vanish, a patient search finds the way in the end. If it cannot, the search may go on forever.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Is this shape a sphere?">
        <Text>The third question sounds like child's play. But a computer does not see a shape. It gets a list of triangles that says which corners belong together. For a closed surface, in one piece and without a rim, that is enough: take the number of corners, subtract the edges and add the triangles. If the sum is 2, the surface is a sphere.</Text>
        <CountIt />
        <Text>An ant on a ball can walk in two directions, north-south and east-west, so the skin of a ball is called a 2-sphere. A 3-sphere and a 4-sphere are the same idea with three and four directions. They are hard to picture, but a list of building blocks describes them just as well.</Text>
        <Text>From four directions on, any list of rules can be built into a shape of its own. So the question about rules hides inside the question about shapes. With three directions there is a program, with five or more there is none, and four was the gap.</Text>
        <Fold title="How it works" hint="loops of string">
          <Text>With more directions the count no longer settles it, and loops do most of the work. On a ball, every loop of string can be pulled together to a point. On a donut, a loop through the hole cannot.</Text>
          <Text>From four directions on, any list of rules can be built into a shape. Each letter becomes a loop, and each rule a patch that lets one loop be pulled together. With the right list, the shape is a sphere exactly when the rules wipe out everything.</Text>
          <Fold title="Technical detail" level={2} hint="why four was the last gap">
            <Text>With four directions there is a limit. If the rules outnumber the letters, a count like the one above shows that the result is no sphere, even if every loop can be pulled together. But the older proofs needed more rules than letters. So one long rule had to do the work of many. MacManus and Vankov found one way to do that, and note 142 and note 189 describe others.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The count works for one closed piece. A ball and a donut side by side also give 2, so a program first checks that the list hangs together.",
                "With four directions, \"the same shape\" has two meanings: equal after any bending that does not tear, however crumpled, or equal after smooth bending. MacManus and Vankov settle the first. Note 142 claims both.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Where the border runs">
        <Text>Is there a program that is always right? In each of the three fields there is one for small cases and none for large ones, and a gap in between stayed open for decades. Switch between the two dates to see what closed, and press a box for its story.</Text>
        <Border />
        <Text>These proofs change nothing for keys and certificates. A lock needs a question that is hard, not one without a program. That a question is undecidable says nothing about how hard the one case in front of an attacker is. And for your private key a program does exist: it tries every possible key, and it needs far too long.</Text>
        <Fold title="How it works" hint="what the gaps had in common">
          <Text>Each gap was a matter of room. A 2 × 2 grid holds one fraction, where a 3 × 3 grid holds two texts. Two rules have to do what twelve did. With four directions, more rules than letters never give a sphere. The way out was always the same: one thing does the work of many.</Text>
          <Fold title="Technical detail" level={2} hint="another way to measure">
            <Text>You can also count the grids. With only two grids of 2 × 2, a program can always tell. Note 191 needs about 1,500. It links to another construction that needs only nine, and that page now claims four. If that holds, only the case of three is still open.</Text>
            <Fold title="Edge case: none does not mean never" level={3}>
              <Text>"None" is said about all cases of a size together. Many single cases are easy. Both sets of grids above are 2 × 2, and we know the answer for both.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Note 191, note 189 and note 142 each take on one of the gaps. Others had already posted the main results of the first two, and the notes say so. On the sphere question MacManus and Vankov allow any bending that does not tear the shape, however crumpled. Note 142 claims the result for smooth bending too, and adds one about knots.</Text>
        <Trust>Each of the three comes with a Lean proof that assumes nothing beyond Lean's own basic rules. For smooth shapes and smooth knots, note 142 also leans on older theorems that Lean did not check. Someone outside re-ran the checks of all 204 theory notes, and every one passed. Do the checked statements say the same as the text? An outside audit, made with AI help, compared a selection. For these three it lists one edge case, in note 142, about shapes that are only points. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="Grids of 2 × 2" hint="note 191">
          <Text>The note proves that no program can tell, for every set of 2 × 2 grids, whether some product is all zeros. Thanin Quartz and three colleagues at the University of Waterloo came first. They posted a proof on 4 November 2026, also checked with Lean. The note says that its own was found independently, and the idea is a different one.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>One number has to remember a whole computation, so the note lets it record the steps of a walker. Multiplying by 2 is a step east, multiplying by 3 a step north, and adding 1 leaves a mark. The walker goes back and forth between two edges it cannot see, and leaves a mark at every turn.</Text>
            <Text>A final sweep along the edges wipes the marks away. The grids reach zero only if the marks add up to nothing. If a turn was guessed wrong, its mark lies off the edge, and the sweep misses it. Leftover marks could still add up to nothing by accident, as in 1/2 − 1/3 − 1/6 = 0. Four large primes in place of 2 and 3 rule that out.</Text>
            <Fold title="What it does not say" level={3}>
              <Text>It does not say that the set in front of you is hopeless. The sets in the proof are built for the purpose.</Text>
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(191)]} />
        </Fold>
        <Fold title="Two rules are enough" hint="note 189">
          <Text>The note proves two things about lists with two letters and two rules. For some of them, no program can tell which words vanish. And no program can tell which of the lists wipe out everything.</Text>
          <Text>MacManus and Vankov posted both results on 14 December 2026, eight days before the notes appeared. The note says that its own proofs were found independently. The outline is the same, but the way to pack many rules into one is different.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>The first rule is short. The second is very long and built like an onion. In the note's example with small numbers, one end of the word shows that the outer layer, written twice, vanishes. The other end shows the same for the layer written three times.</Text>
            <Text>Take two from three, and the layer itself vanishes, like the letter under the rules 2 and 3 above. That exposes the next layer, and so on.</Text>
            <Fold title="What it does not say" level={3}>
              <Text>It does not say that two rules are usually trouble. The lists in the proof are built for the purpose, and the long rule has hundreds of layers at the least.</Text>
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(189)]} />
        </Fold>
        <Fold title="Spheres with four directions" hint="note 142">
          <Text>The note proves that no program can tell, for every shape with four directions, whether it can be bent into a sphere. MacManus and Vankov got there eight days earlier by another route, for any bending that does not tear the shape, however crumpled. A third text, posted on the same day as theirs, claims the same. An AI model wrote it, and its page says that no human has checked it.</Text>
          <Text>The note adds smooth bending. It also shows that no program can always tell whether an ordinary sphere placed inside a 4-sphere is knotted.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Picture two dials that turn together, one with 3 positions and one with 5. After ten clicks the second is back where it was, and the first has moved on by one. Take a rule about both dials that holds at every click, and compare it now and ten clicks later. Only the first dial points somewhere new, so you learn something about that dial alone.</Text>
            <Text>After six clicks it is the other way round. With more dials, one rule comes apart into as many as the proof needs.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It says nothing about whether there are shapes that are spheres in one meaning and not in the other. Every shape it builds is a sphere in both meanings or in neither.",
                "The Lean proof works with shapes and knots built from flat pieces. For the smooth versions, of the sphere and of the knots, the note leans on older theorems that Lean did not check.",
                "The edge case from the audit: one test in the Lean files goes wrong for shapes that are only points. The comment above it leaves those out, and the note uses the test only with four directions.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(142)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>Eight of the people behind the three questions, from 1936 to 2026.</Text>
        <People people={PEOPLE} />
        <Fold title="Turing came second too" hint="Church was first in print">
          <Text>In 1936 Alonzo Church published a proof of a similar result by a very different route, before Turing's paper was out. Max Newman had to argue the case for printing it, and Turing added a reference to Church. That same year Turing went to Princeton and worked under Church. Coming second is not wasted: two proofs by different routes are better evidence than one.</Text>
          <Fold title="The same thing in 2026" level={2}>
            <Text>The notes came second as well: 48 days after the paper on 2 × 2 grids, and eight days after the one on two rules. How much a second proof adds depends on how independent it is. That is hard to judge here: both teams worked with AI models too, and say so in their papers.</Text>
          </Fold>
        </Fold>
        <Fold title="Father and son" hint="the two Novikovs">
          <Text>Pyotr Novikov proved that some lists of rules have no program, and received the Lenin Prize for it in 1957. Sergei, the son, used results of that kind to show that there is no program for spheres with five or more directions. In 1970 Sergei Novikov won the Fields Medal. The Soviet government did not allow the trip to the ceremony in Nice.</Text>
        </Fold>
        <Fold title="A pencil game" hint="Paterson and Conway">
          <Text>In the 1960s Mike Paterson and John Conway invented Sprouts, a game for two players, a pencil and a sheet of paper. Later each of them proved that a question has no program: Paterson in 1970 for 3 × 3 grids, Conway in 1972 for a family of rules like the Collatz rule.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "No checker is right about every program. Someone can always write a program that does the opposite of what the checker says.",
          "Questions about grids, rules and shapes can have a whole program hidden inside. Then no program can always answer them either.",
          "A search can find a yes. To be sure of a no you need a reason, and no program can always find one.",
          "Small cases have a program and large ones do not. The last gaps closed at the end of 2026, if the new proofs hold.",
          "Others published two of the three main results first, and one version of the third. Note 142 adds the smooth 4-sphere and knotted spheres.",
          "These proofs change nothing for keys and certificates. Keys rest on questions that take too long, not on questions without a program.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (AES-256, SHA-256 and RSA-2048, where time is the protection)", href: "#/lesson/1?s=aes-256-vs-sha-256-vs-rsa-2048" },
          { title: "CS 18 · The headlines of December 2026, and what is established", href: "#/lesson/18?s=december-2026-headlines-what-is-actually-established" },
          { title: "Notes 1 · What these notes are, with a time line of who got there first", href: "#/lesson/22" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers and the people">
          <LinkCards links={[
            noteCard(142), noteCard(189), noteCard(191),
            card("Mortality Is Undecidable for 2 × 2 Integer Matrices (Quartz, Shevchenko, De Sterck and Liu)", "arXiv", "https://arxiv.org/abs/2611.06562"),
            card("Undecidability in two-relator presentations and four-manifolds (MacManus and Vankov)", "arXiv", "https://arxiv.org/abs/2612.23192"),
            card("Small undecidable groups and unrecognizable 4-manifolds (Kegel, Li and Ren)", "arXiv", "https://arxiv.org/abs/2609.10461"),
            card("Three-relator universal group, four-relator Adian-Rabin family (Ren)", "Hexagon", "https://hexagonmath.org/2611.00112v1"),
            card("Topological unrecognizability of the four-sphere (posted by Xuyang Peng, written by an AI model, not checked by a human)", "Hexagon", "https://hexagonmath.org/2612.02090v1"),
            card("Four planar matrices: the page that note 191 links to", "GitHub", "https://github.com/forever-and-ever/math/blob/HEAD/planar/README.md"),
            card("An outside re-run of the checks", "GitHub", "https://github.com/jasonphillip/crypto-notes-reproduction"),
            card("An outside audit of the statements, made with AI help", "GitHub", "https://github.com/Deicyde/crypto-notes-audit"),
            card("On Computable Numbers (Turing, 1936)", "University of Virginia", "https://www.cs.virginia.edu/~robins/Turing_Paper_1936.pdf"),
            card("Undecidable problems: a sampler (Poonen)", "arXiv", "https://arxiv.org/abs/1204.0299"),
            card("On the mortality problem for matrices of low dimensions (Bournez and Branicky)", "École polytechnique", "https://www.lix.polytechnique.fr/~bournez/load/Papier-TOCS-2002.pdf"),
            card("Computer Viruses (Cohen, 1984)", "all.net", "https://all.net/books/virus/part4.html"),
            card("Alan Turing", "MacTutor", "https://mathshistory.st-andrews.ac.uk/Biographies/Turing/"),
            wiki("Halting problem"), wiki("Collatz conjecture"), wiki("Surface (topology)"), wiki("4-manifold"), wiki("Rubik's Cube group"), wiki("Quantum computing"),
            wiki("Pyotr Novikov"), wiki("Sergei Novikov", "Sergei_Novikov_(mathematician)"), wiki("Mike Paterson"), wiki("Sprouts (game)"), wiki("Hyam Rubinstein", "J._Hyam_Rubinstein"), wiki("Abigail Thompson"),
          ]} />
        </Fold>
      </Section>

    </Page>
  );
}
