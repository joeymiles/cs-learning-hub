// Lesson 33 in the code; Notes 12 on screen. Written from notes 111 and 140 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useState, useRef, useMemo, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useGrow, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { mixedOrder, numbers } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Lov Grover", known: "Quantum search, published in 1996", here: "The search you can run above" },
  { name: "Peter Shor", known: "Professor at MIT. Found the quantum algorithm of 1994 that would break RSA and elliptic-curve keys", here: "Found how to bring out the hidden repeat behind real keys" },
  { name: "Daniel Simon", known: "Found the quantum trick for spotting a hidden repeat, in 1994. It inspired Shor's algorithm", here: "The same trick breaks a cipher with a single public round" },
  { name: "Scott Aaronson", known: "Professor at the University of Texas at Austin. Studies what quantum computers can and cannot do", here: "Half of the guess of 2009" },
  { name: "Andris Ambainis", known: "Professor at the University of Latvia. Works on quantum algorithms", here: "The other half" },
  { name: "David Turturean", known: "Researcher at the company Physical Superintelligence. Led the first proof of the Aaronson-Ambainis conjecture, in 2026", here: "Answered the question of note 140 first" },
  { name: "Shimon Even (1935 to 2004)", known: "Israeli computer scientist at the Technion. Worked on algorithms, graph theory and cryptography", here: "With Mansour, proposed the one-round cipher that note 111 repeats" },
  { name: "Yishay Mansour", known: "Professor at Tel Aviv University. Teaches and writes about machine learning", here: "The other author of that cipher, proposed in 1991" },
];

export const TERMS: Term[] = [
  ["Superposition", "A quantum state that holds several values at once. Reading it gives just one of them."],
  ["Query", "One use of a function as a sealed box: send an input, get the answer."],
  ["Grover's algorithm", "Quantum search: finds one item among n in about √n steps."],
  ["Shor's algorithm", "A quantum method that works out the private key behind an RSA or elliptic-curve public key."],
  ["Simon's algorithm", "A quantum method that finds a hidden repeat in a function after very few queries."],
  ["Aaronson-Ambainis conjecture", "A guess of 2009: on yes-or-no questions about typical data, no quantum computer gets by with enormously fewer look-ups. First proved in November 2026."],
  ["Cipher", "A recipe that scrambles a message with a key, and unscrambles it with the same key."],
  ["128-bit security", "The best attack known takes about 2¹²⁸ steps."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

/* ---------- Grover's search, worked out look-up by look-up: one weight for each box ---------- */
const PRIZE: Record<number, number> = { 16: 10, 32: 21, 64: 41 };
/** One look-up: the weight of the prize changes its sign, then every weight is mirrored around the average of them all. */
const lookOnce = (row: number[], prize: number) => {
  const a = row.map((v, i) => (i === prize ? -v : v)), mean = a.reduce((s, v) => s + v, 0) / a.length;
  return a.map(v => 2 * mean - v);
};
/** A rim in the background color keeps a label readable where it crosses a line or a bar. */
const rim = (color: string) => ({ stroke: color, strokeWidth: 5, paintOrder: "stroke", strokeLinejoin: "round" }) as const;
const pct = (x: number) => (x < 0.001 ? "under 0.1%" : `${(100 * x).toFixed(1)}%`);

function GroverLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [n, setN] = useState(64);
  const [k, setK] = useState(0);
  const [got, setGot] = useState(-1);
  const [tally, setTally] = useState({ runs: 0, hits: 0 });
  const dice = useRef(numbers(12));
  const prize = PRIZE[n], cat = t.dataviz.categorical;
  const rows = useMemo(() => {
    const steps = 2 * Math.floor((Math.PI / 4) * Math.sqrt(n)), out = [Array.from({ length: n }, () => 1 / Math.sqrt(n))];
    while (out.length <= steps) out.push(lookOnce(out[out.length - 1], prize));
    return out.map(r => r.map(v => v * v));   // the square of a weight is the chance of reading that box
  }, [n, prize]);
  const last = rows.length - 1, win = rows.map(r => r[prize]), top = win.indexOf(Math.max(...win)), now = rows[k];
  const again = (size: number) => { if (size !== n) setTally({ runs: 0, hits: 0 }); setN(size); setK(0); setGot(-1); };
  const read = () => {
    let r = dice.current(), i = 0;
    while (i < n - 1 && r >= now[i]) r -= now[i++];
    setGot(i);
    setTally({ runs: tally.runs + 1, hits: tally.hits + (i === prize ? 1 : 0) });
  };
  const phase = got >= 0 ? (got === prize ? 4 : 5) : k === 0 ? 0 : k < top ? 1 : k === top ? 2 : 3;
  const times = (a: number) => `${a} ${a === 1 ? "look-up" : "look-ups"}`, looks = times(k);
  const tried = tally.runs ? ` So far: ${tally.runs} ${tally.runs === 1 ? "reading" : "readings"}, ${tally.hits} with the prize.` : "";
  // two drawings: all the boxes, and the prize alone over time; side by side, or on a phone one above the other
  const y0 = 44, ah = tight ? 120 : 200, base = y0 + ah, aw = tight ? W : W * 0.6, cw = aw / n, gap = cw > 20 ? 3 : cw > 8 ? 1.5 : 0.6;
  const bx = tight ? 42 : aw + 88, bw = W - bx - 12, by = tight ? base + 78 : y0, bh = tight ? 110 : ah, H = by + bh + 30;
  const px = (i: number) => bx + (i / last) * bw, py = (p: number) => by + bh * (1 - p);
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary };
  return (
    <div ref={box}>
      <Segmented options={[16, 32, 64].map(s => ({ value: String(s), label: tight ? `${s}` : `${s} boxes` }))} value={String(n)} onChange={v => again(Number(v))} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`${n} boxes after ${looks}. Reading gives the prize with a chance of ${pct(now[prize])}, and each of the other boxes with a chance of ${pct(now[0])}.`}>
        <text x={0} y={16} {...word}>Chance of reading each box</text>
        {now.map((p, i) => {
          const h = Math.max(1.5, p * ah);
          return <rect key={i} x={i * cw + gap} y={base - h} width={cw - 2 * gap} height={h} rx={Math.min(3, cw / 4)} fill={i === prize ? cat[1] : cat[0]} opacity={got < 0 || got === i ? 1 : 0.25} style={{ transition: "y .35s, height .35s, opacity .35s" }} />;
        })}
        {got >= 0 && <rect x={got * cw - 1.5} y={y0} width={cw + 3} height={ah + 3} rx={3} fill="none" stroke={t.text.primary} strokeWidth={2} />}
        <line x1={0} x2={aw} y1={base + 1} y2={base + 1} stroke={t.border.strong} />
        <text x={(prize + 0.5) * cw} y={base - Math.max(1.5, now[prize] * ah) - 8} textAnchor="middle" {...word} fontSize={15} fontWeight={650} fill={t.text.primary}>{pct(now[prize])}</text>
        <text x={(prize + 0.5) * cw} y={base + 20} textAnchor="middle" {...word} fill={t.text.primary}>the prize</text>
        <text x={0} y={base + 20} {...word}>{tight ? "others" : "every other box"}: {pct(now[0])}</text>
        <text x={tight ? 0 : bx - 40} y={by - 28} {...word}>The prize after each look-up</text>
        {[0, 0.5, 1].map(p => <g key={p}><line x1={px(0)} x2={px(last)} y1={py(p)} y2={py(p)} stroke={t.border.default} /><text x={bx - 10} y={py(p) + 4} textAnchor="end" {...word} fontSize={12}>{p * 100}%</text></g>)}
        <line x1={px(0)} y1={py(0)} x2={px(last)} y2={py(last / n)} stroke={t.text.secondary} strokeWidth={2} strokeDasharray="5 5" />
        <polyline points={win.map((p, i) => `${px(i)},${py(p)}`).join(" ")} fill="none" stroke={cat[1]} strokeWidth={2} opacity={0.55} />
        {win.map((p, i) => <circle key={i} cx={px(i)} cy={py(p)} r={i === k ? 7 : 4} fill={i <= k ? cat[1] : t.bg.base} stroke={cat[1]} strokeWidth={2} />)}
        {[0, top].map(i => <text key={i} x={px(i)} y={by + bh + 22} textAnchor="middle" {...word} fontSize={12}>{i}</text>)}
        <text x={px(last) + 8} y={by + bh + 22} textAnchor="end" {...word} fontSize={12}>{last} look-ups</text>
      </svg>
      <Legend items={[{ color: cat[1], text: "the prize" }, { color: cat[0], text: "the empty boxes" }, { color: t.text.secondary, text: "dashed: an ordinary computer that opens one box after another" }]} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0 0" }}>
        <Button label="Look once more" variant={k < top && got < 0 ? "primary" : undefined} disabled={got >= 0 || k === last} onClick={() => setK(k + 1)} />
        <Button label="Read it now" variant={k >= top && got < 0 ? "primary" : undefined} disabled={got >= 0} onClick={read} />
        <Button label="Start again" variant={got >= 0 ? "primary" : undefined} onClick={() => again(n)} />
      </div>
      <StableCaption index={phase} items={[
        <><b>All boxes are equally likely.</b> {`The superposition holds all ${n} of them. Read it now, and the prize has 1 chance in ${n}. Or look first, and watch the prize grow.`}</>,
        <><b>The prize grows.</b> {`Each look-up moves some chance from the empty boxes to the prize.${k ? ` After ${looks} it stands at ${pct(now[prize])}.` : ""}`}</>,
        <><b>This is the moment to read.</b> {`After ${times(top)} the prize stands at ${pct(win[top])}. An ordinary computer that has opened ${top} of the ${n} boxes has found it with a chance of ${pct(top / n)}.`}</>,
        <><b>Too late.</b> {`The same step now takes chance away from the prize.${k > top ? ` After ${looks} it is down to ${pct(now[prize])}.` : ""} You have to stop at the right moment.`}</>,
        <><b>{got < 0 ? "You read the box with the prize." : `You read box ${got + 1}: the prize.`}</b> {`Reading ends the superposition, so the next try starts from the beginning.${tried}`}</>,
        <><b>{got < 0 ? "You read an empty box." : `You read box ${got + 1}: empty.`}</b> {`You get this one box and nothing else. The superposition is gone, so the next try starts from the beginning.${tried}`}</>,
      ]} />
    </div>
  );
}

/* ---------- The hidden repeat: real lists, and a real search for their rhythm ---------- */
const COUNT = 60;
/** Start at 1 and keep doubling. Whenever the result reaches the number n or passes it, take n off. */
const doubling = (n: number) => { const out = [1]; while (out.length < COUNT) { const d = 2 * out[out.length - 1]; out.push(d >= n ? d - n : d); } return out; };
/** The smallest step r after which the whole list is the same again, or 0 if there is none. */
const repeatOf = (list: number[]) => { for (let r = 1; r <= COUNT / 2; r++) if (list.every((v, i) => i < r || v === list[i - r])) return r; return 0; };
/** The largest number that divides both, by Euclid's method. */
const shared = (a: number, b: number): number => (b ? shared(b, a % b) : a);
const LISTS: { id: string; label: string; n: number; detail: string }[] = [
  { id: "15", label: "Number 15", n: 15, detail: "The list goes 1, 2, 4, 8, and then 16, which is 1 once 15 is subtracted. Halfway through the repeat stands 4. One less is 3 and one more is 5: the secret primes." },
  { id: "35", label: "Number 35", n: 35, detail: "The list goes 1, 2, 4, 8, 16, 32, and then 64, which is 29 once 35 is subtracted. That 29 stands halfway. One less is 28, which shares the 7 with 35. One more is 30, which shares the 5." },
  { id: "77", label: "Number 77", n: 77, detail: "A larger number, and a longer list before it repeats. Halfway stands 43. One less is 42, which shares the 7 with 77. One more is 44, which shares the 11." },
  { id: "none", label: "No pattern", n: 0, detail: "These numbers were drawn by chance. Nothing repeats, so there is no rhythm to bring out, and Shor's method has nothing to work with." },
];

function RepeatLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("35");
  const at = LISTS.findIndex(l => l.id === id), n = LISTS[at].n, cat = t.dataviz.categorical;
  const list = useMemo(() => { if (n) return doubling(n); const next = numbers(5); return Array.from({ length: COUNT }, () => 1 + Math.floor(next() * 76)); }, [n]);
  const r = repeatOf(list), half = r ? list[r / 2] : 0, p = r ? shared(half - 1, n) : 0, q = r ? shared(half + 1, n) : 0;
  const cw = W / COUNT, ph = tight ? 120 : 170, y0 = 26, base = y0 + ph, gap = tight ? 0.7 : 2, H = base + 44, most = n || 77;
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary };
  return (
    <div ref={box}>
      <Segmented options={LISTS.map(l => ({ value: l.id, label: tight && l.n ? String(l.n) : l.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={r ? `The first ${COUNT} numbers of the list for ${n}, drawn as bars. The same ${r} bars come again and again.` : `${COUNT} numbers drawn by chance, as bars. Nothing repeats.`}>
        {list.map((v, i) => {
          const h = (v / most) * ph, mid = r > 0 && i === r / 2, turn = r ? Math.floor(i / r) % 2 : 0;
          return (
            <g key={i}>
              <rect x={i * cw + gap} y={base - h} width={cw - 2 * gap} height={h} rx={tight ? 1 : 3} fill={!r ? t.text.tertiary : mid ? cat[1] : cat[turn ? 2 : 0]} />
              {mid && <text x={(i + 0.5) * cw} y={base - h - 7} textAnchor="middle" {...word} {...rim(t.bg.base)} fontSize={14} fontWeight={650} fill={t.text.primary}>{v}</text>}
            </g>
          );
        })}
        {r > 0 && Array.from({ length: Math.floor(COUNT / r) }, (_, b) => <path key={b} d={`M${b * r * cw + 2},${base + 6} v5 H${(b + 1) * r * cw - 2} v-5`} fill="none" stroke={cat[b % 2 ? 2 : 0]} strokeWidth={2} />)}
        <text x={2} y={base + 32} {...word} fontSize={14} fill={t.text.primary}>{r ? `${r} steps, and then the same again` : "No repeat in these 60 numbers."}</text>
      </svg>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 40px", margin: "12px 0 4px" }}>
        <Reading value={r ? `every ${r} steps` : "never"} label="The list repeats" color={r ? cat[0] : t.text.tertiary} />
        <Reading value={r ? String(half) : "nothing"} label="Halfway stands" color={r ? cat[1] : t.text.tertiary} />
        <Reading value={r ? `${n} = ${Math.min(p, q)} × ${Math.max(p, q)}` : "nothing"} label="That gives away" />
      </div>
      <StableCaption index={at} items={LISTS.map(l => <><b>{l.label}.</b> {l.detail}</>)} />
    </div>
  );
}

/* ---------- What becomes of today's keys ---------- */
const TOOLS = [
  { name: "RSA-2048", job: "signs certificates", now: 112, then: 0 },
  { name: "Elliptic curve P-256", job: "signs, agrees on keys", now: 128, then: 0 },
  { name: "AES-128", job: "encrypts", now: 128, then: 64 },
  { name: "AES-256", job: "encrypts", now: 256, then: 128 },
  { name: "SHA-256", job: "match a fingerprint", now: 256, then: 128 },
];
const VIEWS = [
  { id: "now", label: "Ordinary computer", detail: "Each bar shows how many steps an attacker needs with the best published method. The scale counts doublings, so a bar twice as long means far more than twice the work. All five are out of reach." },
  { id: "then", label: "Large quantum computer", detail: "RSA and the elliptic curve are gone, because the hidden repeat gives the private key away. The other three keep at least half of their bar. AES-256 and SHA-256 still need 2¹²⁸ steps, which is out of reach. AES-128 looks weak here, but its 2⁶⁴ look-ups have to come one after another, and NIST still approves it." },
];
const twoTo = (n: number) => "2" + String(n).replace(/\d/g, d => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]);

function KeysFigure() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [view, setView] = useState("now");
  const g = useGrow(view, 900), quantum = view === "then", cat = t.dataviz.categorical;
  const x0 = tight ? 0 : 190, unit = (W - x0 - 86) / 256, step = tight ? 56 : 50, bar = tight ? 22 : 28, down = tight ? 22 : 6, H = TOOLS.length * step + 26;
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary };
  return (
    <div ref={box}>
      <Segmented options={VIEWS.map(v => ({ value: v.id, label: tight ? v.label.replace(" computer", "") : v.label }))} value={view} onChange={setView} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Steps an attacker needs. ${TOOLS.map(x => `${x.name}: ${quantum ? (x.then ? twoTo(x.then) : "broken") : twoTo(x.now)}`).join(", ")}.`}>
        {[64, 128, 192, 256].map(b => <g key={b}><line x1={x0 + b * unit} x2={x0 + b * unit} y1={0} y2={H - 22} stroke={t.border.default} strokeDasharray="3 5" /><text x={x0 + b * unit} y={H - 6} textAnchor="middle" {...word} fontSize={12}>{twoTo(b)}</text></g>)}
        <text x={x0} y={H - 6} {...word} fontSize={12}>steps</text>
        {TOOLS.map((x, i) => {
          const y = i * step, from = quantum ? x.now : x.then, to = quantum ? x.then : x.now, len = (from + (to - from) * g) * unit;
          return (
            <g key={x.name}>
              <text x={0} y={y + (tight ? 14 : 19)} {...word} {...rim(t.bg.base)} fontSize={tight ? 13 : 15} fontWeight={600} fill={t.text.primary}>{x.name}{tight && <tspan fontWeight={400} fill={t.text.secondary}>, {x.job}</tspan>}</text>
              {!tight && <text x={0} y={y + 36} {...word}>{x.job}</text>}
              {quantum && <rect x={x0 + 0.75} y={y + down} width={x.now * unit} height={bar} rx={5} fill={t.bg.base} stroke={x.then ? t.border.strong : t.text.danger} strokeWidth={1.5} strokeDasharray="5 4" />}
              {len > 1 && <rect x={x0} y={y + down} width={len} height={bar} rx={5} fill={quantum ? cat[1] : cat[0]} />}
              {(to > 0 || !quantum) && <text x={x0 + to * unit + 8} y={y + down + bar / 2 + 5} {...word} fontSize={14} fontWeight={600} fill={t.text.primary}>{twoTo(to)}</text>}
              {quantum && !to && <text x={x0 + 10} y={y + down + bar / 2 + 5} {...word} fontSize={14} fontWeight={650} fill={t.text.danger} opacity={g > 0.9 ? 1 : 0}>broken</text>}
            </g>
          );
        })}
      </svg>
      <StableCaption index={VIEWS.findIndex(v => v.id === view)} items={VIEWS.map(v => <><b>{v.label}.</b> {v.detail}</>)} />
    </div>
  );
}

/* ---------- The ceiling for typical data ---------- */
/** FACTOR: what note 140 proves, 2^26 x 9^3 x 10^6, for an answer that is right to within 1% on 99% of all data. */
const MOST = 120, FACTOR = 2 ** 26 * 9 ** 3 * 1e6;
const ceilingAt = (n: number) => FACTOR * n ** 5;
const UNITS: [number, string][] = [[1e36, "trillion trillion trillion"], [1e33, "billion trillion trillion"], [1e30, "million trillion trillion"], [1e24, "trillion trillion"], [1e21, "billion trillion"], [1e18, "million trillion"], [1e12, "trillion"], [1e9, "billion"], [1e6, "million"]];
const spoken = (x: number) => { const u = UNITS.find(([least]) => x >= least), n = u ? x / u[0] : x; return `${num(n < 1000 ? +n.toPrecision(3) : Math.round(n))}${u ? ` ${u[1]}` : ""}`; };

function CeilingChart() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [T, setT] = useState(100);
  const cat = t.dataviz.categorical, x0 = tight ? 40 : 48, x1 = W - 10, y0 = 30, ph = tight ? 230 : 290, base = y0 + ph, H = base + 26;
  const px = (n: number) => x0 + ((n - 1) / (MOST - 1)) * (x1 - x0), py = (steps: number) => base - (Math.log10(steps) / 36.6) * ph;
  const curve = (f: (n: number) => number) => Array.from({ length: MOST }, (_, i) => `${px(i + 1).toFixed(1)},${py(f(i + 1)).toFixed(1)}`).join(" ");
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary }, strong = { ...word, ...rim(t.bg.base), fontWeight: 600, fill: t.text.primary }, high = ceilingAt(T), twice = 2 ** T;
  const ticks = [[0, "1"], [12, "10¹²"], [24, "10²⁴"], [36, "10³⁶"]] as const;
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`Look-ups of an ordinary computer against those of a quantum computer. At ${T} quantum look-ups the ceiling is about ${spoken(high)}; a gap that doubles every time would be ${spoken(twice)}.`}>
        <text x={0} y={14} {...word} fontSize={12.5}>look-ups needed (10¹² is a trillion)</text>
        <polygon points={`${curve(ceilingAt)} ${x1},${y0} ${x0},${y0}`} fill={t.fill.secondary} />
        {ticks.map(([p, name]) => <g key={p}><line x1={x0} x2={x1} y1={py(10 ** p)} y2={py(10 ** p)} stroke={t.border.default} /><text x={x0 - 8} y={py(10 ** p) + 4} textAnchor="end" {...word} fontSize={12}>{name}</text></g>)}
        <polyline points={curve(n => 2 ** n)} fill="none" stroke={t.text.danger} strokeWidth={2.5} strokeDasharray="7 5" />
        <polyline points={curve(ceilingAt)} fill="none" stroke={cat[0]} strokeWidth={3.5} />
        <polyline points={curve(n => n)} fill="none" stroke={cat[1]} strokeWidth={3.5} />
        <text x={x0 + 10} y={py(10 ** 31.5)} {...word} fontSize={tight ? 13 : 15} fontWeight={600} fill={t.text.primary}>ruled out for typical data</text>
        <line x1={px(T)} x2={px(T)} y1={py(Math.max(twice, high))} y2={base} stroke={t.text.primary} strokeWidth={1.5} />
        <text x={px(12)} y={py(ceilingAt(12)) + (tight ? 26 : 30)} {...strong}>the ceiling</text>
        <text x={px(56)} y={py(2 ** 46)} {...strong}>{tight ? "doubling" : "doubling every time"}</text>
        <text x={px(MOST) - 12} y={py(MOST) - 10} textAnchor="end" {...strong}>{tight ? "quantum, T" : "quantum computer, T"}</text>
        <circle cx={px(T)} cy={py(twice)} r={6} fill={t.bg.base} stroke={t.text.danger} strokeWidth={3} />
        <circle cx={px(T)} cy={py(high)} r={7} fill={cat[0]} stroke={t.bg.base} strokeWidth={2} />
        <circle cx={px(T)} cy={py(T)} r={7} fill={cat[1]} stroke={t.bg.base} strokeWidth={2} />
        <text x={Math.min(W - 48, Math.max(x0 + 40, px(T)))} y={base + 20} textAnchor="middle" {...word} fontWeight={600} fill={t.text.primary}>T = {T}</text>
      </svg>
      <label style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px", margin: "10px 0 14px", fontFamily: t.font.family, fontSize: 14, color: t.text.secondary }}>
        Look-ups of the quantum computer
        <input type="range" min={2} max={MOST} value={T} aria-label="Look-ups of the quantum computer" onChange={e => setT(Number(e.target.value))} style={{ flex: "1 1 200px", maxWidth: 420, minWidth: 0, accentColor: t.text.primary }} />
      </label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 40px" }}>
        <Reading value={num(T)} label="Quantum computer" color={cat[1]} />
        <Reading value={spoken(high)} label="Ordinary computer, ceiling" color={cat[0]} />
        <Reading value={spoken(twice)} label="If the gap doubled every time" color={t.text.danger} />
      </div>
      <StableCaption index={twice > high ? 1 : 0} items={[
        <><b>Too early to tell.</b> With so few look-ups the ceiling is far above the dashed line, so it rules nothing out yet. Slide further to the right.</>,
        <><b>Now the ceiling matters.</b> The dashed line is a huge gap, one that doubles with every extra look-up. On typical data that cannot go on past 87 look-ups, because an ordinary computer gets by with no more than the blue line.</>,
      ]} />
    </div>
  );
}

/* ---------- Making a lie come true: a toy cipher with 16 possible messages and three public rounds ---------- */
const KEY = 6, PAIR = [3, 9];
const SHUFFLES = (() => { const next = numbers(5); return [0, 1, 2].map(() => mixedOrder(16, next)); })();
/** Encrypt both messages. cross: the round in which the two paths change places (-1: none). */
const encrypt = (cross: number) => SHUFFLES.reduce((v, table, c) => { const out = v.map(x => table[x] ^ KEY); return c === cross ? [out[1], out[0]] : out; }, PAIR.map(x => x ^ KEY));
const LIE: { label: string; detail: string }[] = [
  { label: "Two messages, three rounds", detail: "Both messages pass the same three rounds. Everyone knows the rounds. Only the key, mixed in between them, is secret." },
  { label: "Tell a lie", detail: "Now give the attacker a false cipher, in which the two results have changed places. That is a lie, and nobody has noticed yet." },
  { label: "Make it true", detail: "Cross the two paths in round 1. From there on, each message follows the path of the other, so the results change places. The lie has come true." },
  { label: "Any round will do", detail: "Cross them in round 1, in round 2 or in round 3. The results are the same every time." },
  { label: "Where nobody has looked", detail: "Say that an ordinary attacker has looked at these two paths in round 1. Then cross them in another round. Everything the attacker has seen still fits." },
  { label: "The rounds vote", detail: "A quantum attacker looks at every round at once, each part of its superposition at a different one. One quantum step, called a vote, puts the crossing, in every part, in a round that this part has not seen. So nobody notices the lie. Only guessing the key would help, and that is Grover's search again." },
];

function CrossingPaths() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(LIE.length, 7);
  const cat = t.dataviz.categorical, H = 282, edge = tight ? 30 : 64, xs = [0.27, 0.5, 0.73].map(f => f * W), bw = Math.min(150, W * 0.19), lanes = [cat[0], cat[2]];
  const told = encrypt(0), real = encrypt(k < 2 ? -1 : 0), says = (v: number[]) => `${PAIR[0]} becomes ${v[0]}, ${PAIR[1]} becomes ${v[1]}`;
  // one row of the drawing: the two paths through the rounds, crossing in one of them; seen: the round the attacker has looked at
  const row = (y: number, gap: number, cross: number, seen: number, big: boolean) => {
    const pad = big ? 34 : 23, up = y - gap / 2, low = y + gap / 2, ends = encrypt(cross);
    return (
      <g key={y}>
        {xs.map((x, c) => (
          <g key={c}>
            <rect x={x - bw / 2} y={up - pad} width={bw} height={gap + pad + 12} rx={10} fill={seen === c ? t.fill.warningSubtle : t.fill.secondary} stroke={seen === c ? cat[1] : t.border.default} strokeWidth={seen === c ? 2.5 : 1.5} />
            <text x={x} y={up - pad + (big ? 19 : 15)} textAnchor="middle" fontFamily={t.font.family} fontSize={big && !tight ? 14 : 12} fontWeight={seen === c ? 650 : 400} fill={seen === c ? t.text.primary : t.text.secondary}>{seen !== c ? `round ${c + 1}` : tight ? `${c + 1}: seen` : `round ${c + 1}, looked at`}</text>
          </g>
        ))}
        {PAIR.map((m, i) => {
          const a = i ? low : up, b = i ? up : low, x = xs[cross];
          return (
            <g key={m}>
              <path d={cross < 0 ? `M${edge},${a} H${W - edge}` : `M${edge},${a} H${x - bw / 2 + 4} C${x},${a} ${x},${b} ${x + bw / 2 - 4},${b} H${W - edge}`} fill="none" stroke={lanes[i]} strokeWidth={big ? 5 : 3.5} />
              <text x={edge - 8} y={a + 5} textAnchor="end" fontFamily={t.font.mono} fontSize={tight ? 14 : 16} fontWeight={650} fill={t.text.primary}>{m}</text>
              <text x={W - edge + 8} y={(cross < 0 ? a : b) + 5} fontFamily={t.font.mono} fontSize={tight ? 14 : 16} fontWeight={650} fill={t.text.primary}>{ends[i]}</text>
            </g>
          );
        })}
      </g>
    );
  };
  const line = (what: string, value: string) => <div>{what}: <span style={{ color: t.text.primary }}>{value}</span></div>;
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`Two messages pass three public rounds of a toy cipher. ${LIE[k].detail}`}>
        {k === 3 ? [0, 1, 2].map(c => row(52 + c * 94, 34, c, -1, false)) : k === 5 ? [0, 1, 2].map(c => row(52 + c * 94, 34, (c + 1) % 3, c, false)) : row(152, 168, k < 2 ? -1 : k === 4 ? 1 : 0, k === 4 ? 0 : -1, true)}
      </svg>
      <div style={{ fontFamily: t.font.mono, fontSize: 13, lineHeight: "20px", color: t.text.secondary, marginTop: 6, overflowWrap: "anywhere" }}>
        {line("The rounds give", says(real))}
        {line("The attacker was told", k < 1 ? "nothing yet" : `${says(told)}${k < 2 ? " (a lie)" : " (true now)"}`)}
      </div>
      <Legend items={[{ color: lanes[0], text: `the path of message ${PAIR[0]}` }, { color: lanes[1], text: `the path of message ${PAIR[1]}` }, { color: cat[1], text: "a round where the attacker has looked at these paths", show: k >= 4 }]} />
      {bar}
      <StableCaption index={k} items={LIE.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

const P = "#/page/";

export default function WhatQuantumCanDo() {
  return (
    <Page title="Notes 12 · What a quantum computer can and cannot speed up" width="wide" summary="Why it does not try every answer at once, where the huge gains come from, and what that means for RSA, AES and SHA-256. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>You may have heard that a quantum computer tries every answer at once. If it did, hardly any key would be safe. What it really does is stranger, and more limited. Where a question hides a repeating pattern, it can be enormously faster. Where there is nothing to do but search, it needs about the square root of the steps: a thousand instead of a million.</Text>
        <Text>That is why RSA and elliptic-curve keys have to be replaced, while AES and SHA-256 can stay. Below, you run a simulated quantum search and take numbers apart by their hidden repeat. Then come two notes that ask how far the gains can go.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Superposition", "A quantum state that holds several values at once. Reading it gives just one of them."],
            ["Look-up (or query)", "One use of a function as a sealed box: send an input, get the answer. We count look-ups to compare computers."],
            ["Hidden repeat", "A list that starts all over again after a fixed number of steps, although you would not notice by looking at a part of it."],
            ["Square root", "The number that gives n when you multiply it by itself. The square root of a million is a thousand."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "What a quantum computer would break, and what takes over: CS 2 and CS 18.",
              "AES, SHA-256 and RSA next to each other: CS 1.",
              "What 2¹²⁸ steps means, and why nobody can do that many: Notes 2.",
            ]} />
            <Fold title="Edge case: does such a machine exist?" level={3}>
              <Text>Small ones do. One that could break a real RSA or elliptic-curve key has not been shown in public. Estimates of when that might happen differ widely (CS 2 lists some), so this lesson names no date.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="It does not try every answer at once">
        <Text>Picture 64 closed boxes with a prize in one of them. A quantum computer can hold all 64 in a superposition, and one look-up touches them all. That sounds like trying every answer at once. But reading the result gives you one box, picked by chance. So the art is to make the right box likelier before you read. That is what Lov Grover's search does.</Text>
        <GroverLab />
        <Fold title="How it works" hint="what one look-up does to the chances">
          <BulletList items={[
            "Your browser keeps one number for each box, its weight, and does the real sums. The square of a weight is the chance of reading that box.",
            "A look-up turns the weight of the prize from plus to minus. That changes no chance yet.",
            "Then every weight is mirrored around the average of them all. The prize is far from the average, so it grows. The others shrink a little.",
            "Once the average falls below zero, the same step works against you, and the prize shrinks.",
          ]} />
          <Fold title="Technical detail" level={2} hint="why it is a square root">
            <Text>The best moment comes after about 0.79 times the square root of the number of boxes. That is 3 look-ups for 16 boxes, 6 for 64 and 785 for a million. For the million, an ordinary computer has to open half a million boxes on average.</Text>
            <Text>Nobody will find a better quantum search. In 1997 Charles Bennett, Ethan Bernstein, Gilles Brassard and Umesh Vazirani published the proof: if the boxes give nothing else away, every quantum search needs roughly that many look-ups.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Several prizes: the best moment comes sooner. You have to know roughly how many there are, or try several moments.",
                "Many machines: a million of them make an ordinary search a million times faster, but Grover's only a thousand times. Its look-ups have to come one after another.",
                "A real key: to search for an AES key, every look-up has to run the whole cipher inside the quantum computer. The drawing leaves that out, and also the errors that real machines make.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Where the gain is huge: a hidden repeat">
        <Text>An RSA public key contains a large number, made by multiplying two secret primes. (A prime can be divided only by 1 and by itself.) Now make a list. Start at 1 and keep doubling. Whenever you reach the large number or pass it, subtract it. The list looks wild, but sooner or later it starts again from 1, and that repeat gives the two primes away. Try it with small numbers.</Text>
        <RepeatLab />
        <Text>For a key of 2,048 bits (RSA-2048) the number has 617 digits. No ordinary computer could write that list down as far as the first repeat. In 1994 Peter Shor found a way for a quantum computer to bring out the rhythm without writing the list down. That is the huge gain, and it works because the list has a pattern.</Text>
        <Fold title="How it works" hint="from the repeat to the two primes">
          <Text>Take 35. Six doublings turn 1 into 29, so six doublings do the same as multiplying by 29. Six more bring you back to 1. So 29 × 29 must also be 1 once the 35s are subtracted. It is: 841 is 24 × 35, and 1 left over. One less is 840, which is 24 × 35 but also 28 × 30. So the 5 and the 7 must be hiding in 28 and 30.</Text>
          <Text>Finding out what two numbers share is easy, even with 617 digits. The only hard part is the length of the repeat.</Text>
          <Fold title="Technical detail" level={2} hint="how the rhythm is brought out">
            <Text>The quantum computer holds a huge number of steps of the list in one superposition. One more operation makes them act together like waves. Waves that fit the rhythm of the list add up, and the others cancel. A reading then gives a hint about the length of the repeat, and a few hints are enough. The mathematics of that operation is left out here.</Text>
            <Text>Elliptic-curve keys and Diffie-Hellman hide a repeat of the same kind, so they fall to the same method. A longer key makes the work grow only moderately, so it is no way out (CS 2).</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Sometimes the halfway number says nothing. For 33 it is 32, and neither 31 nor 33 helps. Then you make another list, for example by multiplying by 5 instead of 2.",
                "How large would the machine have to be? One estimate of May 2025 says fewer than a million quantum bits, running for less than a week, for RSA-2048 (CS 2).",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What that means for your keys">
        <Text>RSA and elliptic-curve keys hide a repeat, so a large quantum computer would break them whatever their size. No such machine has been shown in public. But traffic recorded today could be opened by a later one, so key exchange has to change first. For AES and SHA-256, no such repeat has been published. Against them only searching is left, and searching saves a square root at most.</Text>
        <KeysFigure />
        <Fold title="How it works" hint="half a bar is not half the work">
          <Text>The scale counts doublings. So half a bar is not half the work but its square root. The 2¹²⁸ keys of AES-128 would take about 2⁶⁴ look-ups, one after another. At a billion a second, that is 585 years.</Text>
          <Fold title="Technical detail" level={2} hint="why AES-128 is still approved">
            <Text>NIST, the US standards institute, thinks it quite likely that Grover's search will bring little or no advantage against AES. Sharing the look-ups out among many machines helps little, and quantum hardware will probably cost more than ordinary chips. So AES-128 stays approved. Rules for US national security systems ask for AES-256, and for SHA-384 or SHA-512 (CS 1).</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "SHA-256 has a second enemy: finding any two inputs with the same fingerprint. That takes about 2¹²⁸ steps today. On paper a quantum computer could do it in about 2⁸⁵, but it would have to store about 2⁸⁵ values. Notes 9 looks at that.",
                "Someone can record encrypted traffic now and open it later. That is why key exchange had to change first (CS 18).",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="On typical data the gain has a ceiling">
        <Text>Shor's list repeats. Most lists do not: of all strings of 64 zeros and ones, only about 1 in 4 billion is the same half written twice. Without such a pattern, can a quantum computer get by with enormously fewer look-ups?</Text>
        <Text>In 2009 Scott Aaronson and Andris Ambainis guessed that it cannot, if the data is typical and the answer is yes or no. The first proof came from David Turturean, on 6 November 2026.</Text>
        <CeilingChart />
        <Text>T is the number of look-ups the quantum computer makes. By note 140 the ceiling is T⁵, which is five T's multiplied together, times a fixed factor of about 50 million billion. So it starts very high. But it climbs slowly, and a gap that keeps doubling must run into it. Turturean's first proof gave about T⁸, and two later ones about T⁶.</Text>
        <Text>Mind what is counted: look-ups, not running time. A large random number is typical data too, and Shor's method would find its primes enormously faster than any published ordinary method. But the look-ups are not the trouble there. Any computer reads all the digits in an instant, and the hard part is what comes after.</Text>
        <Fold title="How it works" hint="read the bits that matter most">
          <Text>The proof gives an ordinary computer a way to imitate the quantum one. It reads the bit of the data that matters most for the answer, then the next one, and so on. After a limited number of bits, nothing is left that matters much. What the quantum computer would say is then almost settled.</Text>
          <Fold title="Technical detail" level={2} hint="who proved what">
            <Table columns={["When", "Who", "What"]} rows={[
              ["2009", "Scott Aaronson and Andris Ambainis", "Make the guess, and show what would follow from it"],
              ["6 Nov 2026", "David Turturean", "First proof, with about T⁸ look-ups, found with an AI system and checked in Lean"],
              ["9 Nov 2026", "Thomas Huffstutler, David Miloschewsky, Supartha Podder", "A short proof, building on Turturean's, with about T⁶"],
              ["7 Dec 2026", "Nikhil Bansal, Shachar Lovett, Makrand Sinha", "Another proof, also building on it, with about T⁶"],
              ["Dec 2026", "Note 140", "Claims about T⁵, by a proof it says was found independently"],
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The ordinary computer in the proof saves look-ups, not time. Between two of them it may have to compute for very long.",
                "It holds for 99% of all possible data, not for all. Data with a hidden repeat is so rare that it fits into the rest.",
                "It is about yes-or-no answers. Some specially built puzzles that ask for a whole list of values allow a huge gain even on random data, as Takashi Yamakawa and Mark Zhandry showed in 2022. Plain searching, as with the boxes above, is not one of them.",
                "The fixed factor holds if the ordinary computer has to be right to within 1% on 99% of all data. Other demands change it.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Note 140 claims the lower ceiling you have just seen.</Text>
        <Text>Note 111 asks about ciphers. A cipher stirs the message in rounds that are public and the same for every key. So one look at a round tells an attacker something about all keys at once. Can a quantum computer use that to beat Grover's search?</Text>
        <Text>Hardly, says the note, if there are enough rounds and each is a random shuffle of its own. The rounds of AES are not, so it says nothing about AES. Its proof shows that an attacker could be handed a false cipher and never notice. And whoever cannot tell the true cipher from a false one has not found the key.</Text>
        <CrossingPaths />
        <Trust>Both proofs were checked by Lean, a program that goes through mathematics line by line. That shows that the proofs hold together, not that the Lean statements say the same as the text. For note 111, Lean uses far larger constants than the paper. An outsider ran the checks again, with the same result. An outside audit, made with AI help, also compared the Lean statements of note 140 with its text, and found only a slip of wording in a side result. We found no review of either note by other experts up to 23 December 2026. David Turturean answered the question of note 140 first.</Trust>
        <Fold title="On a textbook cipher, Grover's search is nearly the best attack" hint="note 111, about ciphers">
          <Text>The note uses the textbook model of a cipher, named after Shimon Even and Yishay Mansour. Mix in the key, stir with a public shuffle, mix in the key again, stir with a new shuffle, and so on. With one round there is a hidden repeat. If the cipher itself can be asked in superposition, Simon's method, the forerunner of Shor's, finds the key after very few look-ups.</Text>
          <Text>With eleven rounds, the note proves, no quantum attack can save much over Grover's search. The saving may grow with the size of the cipher, but far more slowly than the search itself.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>The drawing uses real numbers from a toy cipher. Many such exchanges, one after another, would turn a cipher into pure chance. An attacker who notices none of them cannot tell the two apart. The vote is a quantum step that crosses the paths in all three rounds at once, mixed in such a way that the round already seen drops out.</Text>
            <Text>The vote goes wrong only when the attacker has found the same two paths in several rounds. For that it has to guess the key, and guessing keys is Grover's search again. The real proof cuts the cipher into two parts with a vote in each, and so gets to eleven rounds.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It says nothing about AES itself. The rounds in the proof are random shuffles, and those of AES are not.",
                "It gives no number for ciphers in use. The note calls its constants too large for that, except in a variant where every round has its own key.",
                "Eleven is what the proof needs. For all the note knows, two rounds are enough.",
                "Real systems do not answer questions in superposition. If the cipher itself is only asked in the ordinary way, five rounds are enough for the proof.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(111)]} />
        </Fold>
        <Fold title="A lower ceiling for typical data" hint="note 140, answered first by David Turturean">
          <Text>The note proves the guess of Aaronson and Ambainis, and brings the number of look-ups down from about T⁶ to about T⁵. Turturean's proof of the guess came first, in November. The note points to it and says that both take the same main steps.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>At its heart is a fact about strings of bits: a club that is hard to get into is easy to fall out of. Take all strings that begin with 100 ones. A random string needs about 50 changes to get in. A member is out after one change, and there are 100 ways to do it.</Text>
            <Text>Now let the club be all strings to which the quantum computer says yes. With few look-ups, it cannot react to so many single bits. So once no unread bit matters much, its answer must be nearly the same for almost all strings.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "Nothing changes for RSA, elliptic curves or their replacements. Shor's list has a pattern, and the ceiling says nothing about running time.",
                "It does not make quantum computers useless. It rules out one kind of gain, which most experts had not expected anyway.",
                "That the proof was found independently is the note's own word. Both proofs were found with AI models made by Anthropic: Claude for the note, and one that is not public for Turturean's.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(140)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The methods and guesses of this lesson carry the names of the people who found them.</Text>
        <People people={PEOPLE} />
        <Fold title="The paper that was turned down" hint="as Peter Shor tells it">
          <Text>Shor sat on the committee of a leading computer science conference in 1994. One of the papers came from Daniel Simon: a way for a quantum computer to find a hidden repeat. The committee rejected it, although Shor argued for it. But the idea stayed with Shor. By April 1994 it had grown into a way to solve the problem behind Diffie-Hellman keys.</Text>
          <Fold title="And then the phone rang" level={2}>
            <Text>Shor gave a talk about it on a Tuesday. That weekend Umesh Vazirani called, having heard that Shor could take large numbers apart into primes. The talk had been about the other problem, so the rumor had changed on its way. By then Shor had solved that one as well.</Text>
          </Fold>
        </Fold>
        <Fold title="A guess with a long life" hint="2009 to 2026">
          <Text>Aaronson and Ambainis made their guess in 2009. In 2019 Aaronson wrote about a proof that turned out to be wrong. When the right one came, some took it for the end of quantum supremacy, which means doing what no ordinary computer can. Aaronson disagreed: "No, this doesn't kill quantum supremacy, or change how we build quantum computers".</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "A quantum computer does not try every answer at once. Reading gives you one answer, so it has to make the right one likelier first.",
          "For plain searching it needs about the square root of the steps, and it is proved that no quantum computer can do better.",
          "RSA and elliptic-curve keys fall because they hide a repeat, and quantum computers are very good at finding repeats.",
          "AES and SHA-256 can stay. No pattern in them that a quantum computer could use has been published.",
          "On typical data, a yes-or-no question cannot save an enormous number of look-ups. That was guessed in 2009 and first proved in November 2026.",
          "A new note says something similar about ciphers. In the textbook model with enough rounds, hardly anything beats plain quantum search.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 2 · What quantum computers threaten (RSA, elliptic curves, AES)", href: "#/lesson/2?s=what-quantum-computers-threaten" },
          { title: "CS 1 · AES-256, SHA-256 and RSA-2048 side by side", href: "#/lesson/1?s=aes-256-vs-sha-256-vs-rsa-2048" },
          { title: "CS 18 · Post-quantum cryptography (what takes over, and when)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "Notes 10 · How many times should a cipher stir?", href: "#/lesson/31" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers and the people">
          <LinkCards links={[
            noteCard(111), noteCard(140),
            { title: "A fast quantum mechanical algorithm for database search (Grover, 1996)", site: "arXiv", href: "https://arxiv.org/abs/quant-ph/9605043" },
            { title: "Strengths and Weaknesses of Quantum Computing (Bennett and others, 1997)", site: "arXiv", href: "https://arxiv.org/abs/quant-ph/9701001" },
            { title: "Grover's quantum searching algorithm is optimal (Zalka)", site: "arXiv", href: "https://arxiv.org/abs/quant-ph/9711070" },
            { title: "Grover's algorithm", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Grover%27s_algorithm" },
            { title: "Polynomial-Time Algorithms for Prime Factorization (Shor)", site: "arXiv", href: "https://arxiv.org/abs/quant-ph/9508027" },
            { title: "The Early Days of Quantum Computation (Shor's own account)", site: "arXiv", href: "https://arxiv.org/abs/2208.09964" },
            { title: "Shor's algorithm", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Shor%27s_algorithm" },
            { title: "Simon's problem", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Simon%27s_problem" },
            { title: "Post-quantum cryptography FAQs: Grover's search and AES", site: "NIST", href: "https://csrc.nist.gov/projects/post-quantum-cryptography/faqs" },
            { title: "How to factor 2048 bit RSA integers (Gidney, 2025)", site: "arXiv", href: "https://arxiv.org/abs/2505.15917" },
            { title: "The Need for Structure in Quantum Speedups (Aaronson and Ambainis)", site: "arXiv", href: "https://arxiv.org/abs/0911.0996" },
            { title: "A proof of the Aaronson-Ambainis conjecture (Turturean)", site: "arXiv", href: "https://arxiv.org/abs/2611.09773" },
            { title: "The same proof, explained by the company behind it", site: "Physical Superintelligence", href: "https://psi.inc/research/aaronson-ambainis/" },
            { title: "What the proof means, and what it does not", site: "Scott Aaronson's blog", href: "https://scottaaronson.blog/?p=10295" },
            { title: "The short proof (Huffstutler, Miloschewsky, Podder)", site: "arXiv", href: "https://arxiv.org/abs/2611.12795" },
            { title: "Another proof (Bansal, Lovett, Sinha)", site: "arXiv", href: "https://arxiv.org/abs/2612.10644" },
            { title: "Verifiable Quantum Advantage without Structure (Yamakawa and Zhandry)", site: "arXiv", href: "https://arxiv.org/abs/2204.02063" },
            { title: "Outside re-run of the Lean checks", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Outside audit of the notes, made with AI help", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit" },
            { title: "Lov Grover", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Lov_Grover" },
            { title: "Peter Shor", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Peter_Shor" },
            { title: "Scott Aaronson", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Scott_Aaronson" },
            { title: "Andris Ambainis", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Andris_Ambainis" },
            { title: "Shimon Even", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Shimon_Even" },
            { title: "Yishay Mansour", site: "Tel Aviv University", href: "https://www.tau.ac.il/~mansour/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
