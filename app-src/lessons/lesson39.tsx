// Lesson 39 in the code; Notes 18 on screen. Written from note 139 of crypto-notes (link in shell/notelist.ts) and the
// pages listed under Sources. The circuits below are real: the browser connects them, counts them and searches them.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, NumberedList, LinkCards, useGrokTheme, useState, useMemo, Fold } from "../kit";
import { Legend, People, Trust, num, useGrow, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Claude Shannon (1916 to 2001)", known: "Founder of information theory. Proved that a one-time pad cannot be broken, published in 1949", here: "Counted circuits in 1949: almost every question needs a huge one" },
  { name: "Claus Schnorr (1943 to 2025)", known: "German mathematician and cryptographer. Known for a short signature scheme, the Schnorr signature", here: "Proved in 1974 that some questions take about two gates per input bit" },
  { name: "Norbert Blum", known: "Computer scientist. Became a professor in Bonn in 1988 and wrote three textbooks", here: "Held the record from 1984 to 2016, with three gates per input bit" },
  { name: "Steven Rudich (1961 to 2024)", known: "Professor at Carnegie Mellon. Shared the 2007 Gödel Prize for work on why hardness is so difficult to prove", here: "Showed with Alexander Razborov how good ciphers stand in the way of such proofs" },
  { name: "Andrey Kolmogorov (1903 to 1987)", known: "Soviet mathematician. Laid the foundations of modern probability theory", here: "Is said to have guessed that every fast job gets by with a fixed number of gates per bit" },
  { name: "Ryan Williams", known: "Professor at MIT. Won the 2024 Gödel Prize for proving what one kind of circuit cannot do", here: "Helped to move the record past 4.5, and saw what OpenAI's theorem means" },
  { name: "Or Zamir", known: "Computer scientist at Tel Aviv University. Works on algorithms, data structures and cryptography", here: "One of those who noticed what OpenAI's theorem means" },
  { name: "Daniel Weis", known: "Showed in November 2026 that a preprint from OpenAI gives new limits for logic circuits", here: "Wrote down what OpenAI's theorem means a day after it appeared, and had Lean check it" },
];

export const TERMS: Term[] = [
  ["Logic gate", "The smallest step of a chip: one or two bits in, one bit out."],
  ["Circuit", "A fixed network of logic gates. Its size is the number of gates."],
  ["Lower bound", "A proof that a job takes at least so much work, whatever method is used."],
  ["P", "The problems that some program solves fast: double the input, and the work grows by at most a fixed factor."],
  ["P against NP", "The open question whether everything that is quick to check is also quick to find. Often written P versus NP or P vs NP."],
  ["Gate elimination", "Setting input bits to fixed values, one after another, and counting the gates that drop out."],
  ["Natural proof", "A hardness proof that also gives a fast test for hard questions. Good ciphers block such proofs."],
  ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

/* ---------- Real circuits. A wire is a row of eight bits: what it carries in the eight cases of a, b and c. ---------- */
const CASES = [0, 1, 2, 3, 4, 5, 6, 7];
const rowOf = (f: (a: number, b: number, c: number) => number) => CASES.reduce((r, k) => r | (f(k >> 2, (k >> 1) & 1, k & 1) << k), 0);
const INPUTS = [rowOf(a => a), rowOf((_a, b) => b), rowOf((_a, _b, c) => c)];
/** The question of the first drawing: are at least two of the three bits 1? */
const WANTED = rowOf((a, b, c) => (a + b + c > 1 ? 1 : 0));
const flip = (row: number) => 255 - row;
/** The ten kinds of gate that use both of their bits. The first three are the ones the reader can place. */
const KINDS: ((x: number, y: number) => number)[] = [
  (x, y) => x & y, (x, y) => x | y, (x, y) => x ^ y,
  (x, y) => flip(x & y), (x, y) => flip(x | y), (x, y) => flip(x ^ y),
  (x, y) => x & flip(y), (x, y) => flip(x) & y, (x, y) => x | flip(y), (x, y) => flip(x) | y,
];
const KIND_NAMES = ["AND", "OR", "XOR"];
/** p and q are the two wires it reads: 0, 1 and 2 for a, b and c, then the gates in the order they were placed. */
type Gate = { p: number; q: number; kind: number };
/** Connects this many gates in every possible way, with the first `kinds` kinds, and shows see() the last row of each
    circuit. If see() returns true, the search ends and that circuit is the result. */
function everyWay(count: number, kinds: number, see: (row: number) => boolean): Gate[] | null {
  const wires = [...INPUTS], circuit: Gate[] = [];
  const connect = (left: number): boolean => {
    const n = wires.length;
    for (let q = 1; q < n; q++) for (let p = 0; p < q; p++) for (let kind = 0; kind < kinds; kind++) {
      const row = KINDS[kind](wires[p], wires[q]);
      circuit.push({ p, q, kind });
      wires.push(row);
      if (left === 1 ? see(row) : connect(left - 1)) return true;
      wires.pop();
      circuit.pop();
    }
    return false;
  };
  return connect(count) ? circuit : null;
}
/** What the browser does when it is asked to look: every way to connect one, two and three gates, then four until one fits. */
function lookForFewer() {
  let fits = 0;
  const ways = [1, 2, 3].map(count => { let n = 0; everyWay(count, KINDS.length, row => { n++; if (row === WANTED) fits++; return false; }); return n; });
  return { ways, fits, circuit: everyWay(4, KIND_NAMES.length, row => row === WANTED) ?? [] };
}

const MOST_GATES = 6;
const COUNTED = ["No", "One", "Two", "Three", "Four", "Five", "Six"];
/** The circuit that asks about every pair: a and b, a and c, b and c, and then collects. */
const EVERY_PAIR: Gate[] = [{ p: 0, q: 1, kind: 0 }, { p: 0, q: 2, kind: 0 }, { p: 1, q: 2, kind: 0 }, { p: 3, q: 4, kind: 1 }, { p: 5, q: 6, kind: 1 }];

function GateBench() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [gates, setGates] = useState(EVERY_PAIR);
  const [picked, setPicked] = useState<number[]>([]);
  const [seen, setSeen] = useState<{ ways: number[]; fits: number } | null>(null);
  const rows = gates.reduce((r, g) => [...r, KINDS[g.kind](r[g.p], r[g.q])], INPUTS), full = gates.length === MOST_GATES;
  const wrong = gates.length ? CASES.filter(k => ((rows[rows.length - 1] ^ WANTED) >> k) & 1) : [];
  const change = (next: Gate[]) => { setGates(next); setPicked([]); setSeen(null); };
  const pick = (r: number) => setPicked(p => (p.includes(r) ? p.filter(x => x !== r) : [...p.slice(-1), r]));
  const letItLook = () => { const { ways, fits, circuit } = lookForFewer(); change(circuit); setSeen({ ways, fits }); };
  // the drawing: a line for each wire, a column for each gate, and on the right the eight cases
  const cat = t.dataviz.categorical, sq = tight ? Math.max(14, Math.min(22, Math.floor(W * 0.052))) : 30, high = tight ? 32 : 34;
  const chip = tight ? 28 : 66, right = W - 8 * sq, step = (right - 14 - chip - 8) / MOST_GATES, half = Math.min(tight ? 17 : 27, step * 0.78), feed = tight ? 3 : 8;
  const x = (i: number) => chip + 8 + (i + 0.5) * step, y = (r: number) => 24 + (r + 0.5) * high, goal = y(3 + MOST_GATES) + 8, H = goal + high / 2 + 2;
  const small = { fontSize: 12, fill: t.text.secondary, fontFamily: t.font.family }, label = { fontSize: tight ? 12 : 13, fontWeight: 600, fill: t.text.primary, fontFamily: t.font.family };
  const cells = (row: number, cy: number, bad: number[]) => CASES.map(k => {
    const on = (row >> k) & 1;
    return (
      <g key={k}>
        <rect x={right + k * sq + 1} y={cy - sq / 2 + 1} width={sq - 2} height={sq - 2} rx={tight ? 3 : 5} fill={on ? cat[0] : t.fill.secondary} stroke={bad.includes(k) ? t.dataviz.negative : "none"} strokeWidth={2.5} />
        <text x={right + (k + 0.5) * sq} y={cy + 4.5} textAnchor="middle" fontSize={tight ? 12 : 13} fontWeight={on ? 650 : 400} fill={on ? "#0D0D0D" : t.text.secondary} fontFamily={t.font.family}>{on}</text>
      </g>
    );
  });
  const captions = [
    <><b>{`${COUNTED[gates.length]} gates, and right in all eight cases.`}</b> Each column on the right is one case: the three votes on top, and below them what every gate makes of them. Could it be done with fewer gates?</>,
    <><b>Build your own.</b> Press two wires on the left, then AND, OR or XOR. Each gate adds a row with its answers in the eight cases.</>,
    <><b>Not there yet.</b> {wrong.length ? `The last row is still wrong in ${wrong.length} of 8 cases, each with a red frame.` : "Cases in which the last row is still wrong get a red frame."} The bench has room for six gates.</>,
    <><b>Four gates are enough.</b> Is there a way with three? Let the browser look.</>,
    <><b>Four is the least.</b> {seen ? `Your browser tried every way to connect one gate (${num(seen.ways[0])}), two gates (${num(seen.ways[1])}) and three gates (${num(seen.ways[2])}). ${seen.fits || "None"} of them is right in all eight cases. The circuit above takes four.` : "The browser tries every way to connect one, two and three gates. None of them is right in all eight cases, and four gates are enough."}</>,
  ];
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`A circuit of ${gates.length} gates that reads three bits a, b and c. Its last row of answers is right in ${gates.length ? 8 - wrong.length : 0} of 8 cases.`}>
        <text x={1} y={14} {...small}>wires</text>
        <text x={right + 4 * sq} y={14} textAnchor="middle" {...small}>the eight cases</text>
        {rows.map((_, r) => <line key={r} x1={r < 3 ? chip : x(r - 3) + half} x2={right - 8} y1={y(r)} y2={y(r)} stroke={picked.includes(r) ? cat[1] : t.border.strong} strokeWidth={picked.includes(r) ? 3.5 : 1.5} />)}
        {gates.map((g, i) => (
          <g key={i}>
            <line x1={chip} x2={x(i) - half} y1={y(i + 3)} y2={y(i + 3)} stroke={t.border.default} strokeDasharray="2 5" />
            {[g.p, g.q].map((from, side) => (
              <g key={side}>
                <line x1={x(i) + (side ? feed : -feed)} x2={x(i) + (side ? feed : -feed)} y1={y(from)} y2={y(i + 3) - 12} stroke={t.text.secondary} strokeWidth={1.5} />
                <circle cx={x(i) + (side ? feed : -feed)} cy={y(from)} r={tight ? 3 : 4} fill={t.text.secondary} />
              </g>
            ))}
            <rect x={x(i) - half} y={y(i + 3) - 12} width={2 * half} height={24} rx={7} fill={t.bg.base} stroke={cat[2]} strokeWidth={2} />
            <text x={x(i)} y={y(i + 3) + 4.5} textAnchor="middle" {...label} fontSize={12}>{KIND_NAMES[g.kind]}</text>
          </g>
        ))}
        {rows.map((_, r) => (
          <g key={r} role="button" tabIndex={0} aria-label={r < 3 ? `Wire ${"abc"[r]}` : `Wire from gate ${r - 2}`} style={{ cursor: "pointer" }} onClick={() => pick(r)} onKeyDown={ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(r); } }}>
            <rect x={0} y={y(r) - high / 2} width={chip + 6} height={high} fill="transparent" />
            <rect x={1} y={y(r) - 12} width={chip - 2} height={24} rx={7} fill={picked.includes(r) ? t.fill.warningSubtle : t.fill.secondary} stroke={picked.includes(r) ? cat[1] : t.border.strong} strokeWidth={picked.includes(r) ? 2.5 : 1} />
            <text x={chip / 2} y={y(r) + 4.5} textAnchor="middle" {...label}>{r < 3 ? "abc"[r] : tight ? `g${r - 2}` : `gate ${r - 2}`}</text>
          </g>
        ))}
        {rows.map((row, r) => <g key={r}>{cells(row, y(r), r === rows.length - 1 ? wrong : [])}</g>)}
        <line x1={0} x2={W} y1={goal - high / 2 - 4} y2={goal - high / 2 - 4} stroke={t.border.default} />
        <text x={1} y={goal + 4.5} {...label}>wanted</text>
        {!tight && <text x={chip + 8} y={goal + 4.5} {...small}>1 if at least two of a, b and c are 1</text>}
        {cells(WANTED, goal, [])}
      </svg>
      <StableCaption index={seen ? 4 : !gates.length ? 1 : wrong.length ? 2 : gates.length > 4 ? 0 : 3} items={captions} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        {KIND_NAMES.map((name, kind) => <Button key={name} label={name} disabled={picked.length < 2 || full} onClick={() => change([...gates, { p: picked[0], q: picked[1], kind }])} />)}
        <Button label="Take one away" disabled={!gates.length} onClick={() => change(gates.slice(0, -1))} />
        <Button label="Clear" disabled={!gates.length} onClick={() => change([])} />
        <Button label="Let the browser look" variant="primary" onClick={letItLook} />
      </div>
    </div>
  );
}

/* ---------- All questions about three, four and five bits, in piles by the gates they need ---------- */
/** The least number of gates for each of the 256 questions about three bits. Every way to connect up to three gates is
    tried. Whatever is left needs more, and one gate that joins two smaller circuits shows that four are enough. */
function leastGates() {
  const least = new Array<number>(256).fill(9);
  for (const row of [0, ...INPUTS]) least[row] = least[flip(row)] = 0;
  for (const count of [1, 2, 3]) everyWay(count, KINDS.length, row => { if (least[row] > count) least[row] = count; return false; });
  const small = [0, 1, 2, 3].map(n => least.flatMap((x, row) => (x === n ? [row] : [])));
  for (const [m, n] of [[0, 3], [1, 2]]) for (const p of small[m]) for (const q of small[n]) for (const kind of KINDS) least[kind(p, q)] = Math.min(4, least[kind(p, q)]);
  return least;
}
/** counts: how many questions need 0, 1, 2, ... gates. For four and five bits they are Donald Knuth's, from tables I and II
    of "Classifying functions with exact synthesis" (2017). For three bits the browser counts them itself. */
const SIZES: { id: string; label: string; counts?: number[]; lead: string; detail: string }[] = [
  { id: "3", label: "3 bits", lead: "256 questions about three bits.", detail: "Every square is one of them. Eight need no gate at all: they ask for one bit or its opposite, or the answer is always the same. None needs more than four." },
  { id: "4", label: "4 bits", counts: [10, 60, 456, 2474, 10624, 24184, 25008, 2720], lead: "65,536 questions about four bits.", detail: "Every square now stands for 256 of them. Three out of four need five or six gates, and none needs more than seven." },
  { id: "5", label: "5 bits", counts: [12, 100, 1140, 11570, 109826, 995240, 8430800, 63401728, 383877392, 1519125536, 2123645248, 195366784, 1920], lead: "4,294,967,296 questions about five bits.", detail: "Every square stands for 16.8 million. Almost nine out of ten need nine gates or more, and none needs more than twelve. The easy ones have become too rare to get a square." },
];
const PILES = 13;
/** 256 squares shared out among the piles as the questions are, the leftover squares to the largest remainders. */
function shareOut(counts: number[]) {
  const all = counts.reduce((s, c) => s + c, 0), exact = counts.map(c => (256 * c) / all), out = exact.map(Math.floor), left = 256 - out.reduce((s, c) => s + c, 0);
  for (const i of [...exact.keys()].sort((a, b) => (exact[b] % 1) - (exact[a] % 1)).slice(0, left)) out[i]++;
  return out;
}

function QuestionPiles() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("3");
  const three = useMemo(() => { const least = leastGates(); return [0, 1, 2, 3, 4].map(n => least.filter(x => x === n).length); }, []);
  const k = Math.max(0, SIZES.findIndex(z => z.id === id)), counts = SIZES[k].counts ?? three, all = counts.reduce((s, c) => s + c, 0), piles = shareOut(counts);
  const wide = W / PILES, per = W < 420 ? 3 : W < 700 ? 4 : 6, s = Math.min(11.5, (wide - (tight ? 1 : 6)) / per), base = 24 + Math.ceil(127 / per) * s;
  const spots = piles.flatMap((n, pile) => Array.from({ length: n }, (_, j) => ({ x: (pile + 0.5) * wide - (per * s) / 2 + (j % per) * s, y: base - (Math.floor(j / per) + 1) * s })));
  const part = (c: number) => { const p = (100 * c) / all; return `${p < 1 ? "<1" : Math.round(p)}${W < 420 ? "" : "%"}`; };
  const small = { fontSize: 12, fill: t.text.secondary, fontFamily: t.font.family };
  return (
    <div ref={box}>
      <Segmented options={SIZES.map(z => ({ value: z.id, label: z.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${base + 43}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`All questions about ${id} bits in piles by the gates they need: ${counts.map((c, n) => `${n} gates ${c / all < 0.01 ? "under 1%" : `${Math.round((100 * c) / all)}%`}`).join(", ")}.`}>
        <line x1={0} x2={W} y1={base + 1} y2={base + 1} stroke={t.border.strong} />
        {Array.from({ length: PILES }, (_, n) => <text key={n} x={(n + 0.5) * wide} y={base + 17} textAnchor="middle" fontSize={13} fontWeight={600} fill={n < counts.length ? t.text.primary : t.text.tertiary} fontFamily={t.font.family}>{n}</text>)}
        <text x={0} y={base + 37} {...small}>gates needed</text>
        <text x={W} y={base + 37} textAnchor="end" {...small}>on top: % of all questions</text>
        {spots.map((p, i) => <rect key={i} width={s - 1.2} height={s - 1.2} rx={s * 0.2} fill={t.dataviz.categorical[0]} style={{ transform: `translate(${p.x}px, ${p.y}px)`, transition: "transform .9s ease" }} />)}
        {counts.map((c, n) => <text key={n} textAnchor="middle" {...small} style={{ transform: `translate(${(n + 0.5) * wide}px, ${base - Math.ceil(piles[n] / per) * s - 7}px)`, transition: "transform .9s ease" }}>{part(c)}</text>)}
      </svg>
      <StableCaption index={k} items={SIZES.map(z => <><b>{z.lead}</b> {z.detail}</>)} />
    </div>
  );
}

/* ---------- The record book ---------- */
/** rate: gates per input bit; none for "more than any fixed number". tag: the words beside the mark in the drawing. */
const RECORDS: { year: number; rate?: number; tag: string; lead: string; detail: string }[] = [
  { year: 1974, rate: 2, tag: "1974: 2", lead: "1974: two gates per input bit.", detail: "Claus Schnorr proves that some questions take about that many. Fifteen years later the same person presents the Schnorr signature." },
  { year: 1977, rate: 2.5, tag: "1977: 2.5", lead: "1977: two and a half.", detail: "Two papers of that year, one by W. J. Paul and one by L. J. Stockmeyer, get half a gate further. Paul's had been presented at a conference in 1975." },
  { year: 1984, rate: 3, tag: "1984: 3", lead: "1984: three.", detail: "Norbert Blum proves that a certain question takes about three gates per input bit. It will be 32 years before anyone does better." },
  { year: 2016, rate: 3 + 1 / 86, tag: "2016: 3.01", lead: "2016: 3.01.", detail: "Four researchers get a little further: one extra gate for every 86 input bits." },
  { year: 2022, rate: 3.1, tag: "2022: 3.1", lead: "2022: 3.1.", detail: "Jiatu Li and Tianqi Yang get as far as 3.1, after 48 years of work by many people." },
  { year: 2026.8, rate: 4.5, tag: "Nov 2026: over 4.5", lead: "October and November 2026: 3.5, then 4, then more than 4.5.", detail: "Two teams move the record three times in two months. In December their papers are still waiting for review." },
  { year: 2026.8, tag: "24 Nov 2026: do all words differ?", lead: "24 November 2026: more than any fixed number.", detail: "A paper from OpenAI on multiplying matrices proves a theorem on the way. A day later, outsiders write down what it means. To check that all words in a list are different, the gates needed per bit grow with the list, without end." },
  { year: 2026.8, tag: "22 Dec 2026: rearrange a list", lead: "22 December 2026: note 139.", detail: "The note claims the same for another job: rearranging a list, where every word comes with its new place." },
];

function RecordSteps() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(RECORDS.length, 7);
  const g = useGrow(k, 1100), cat = t.dataviz.categorical, unit = tight ? 50 : 52, left = 26, base = 6 * unit + 8, H = base + 26;
  const x = (year: number) => left + ((year - 1970) / 58) * (W - left - 12), y = (rate: number) => base - rate * unit;
  // the line so far: flat until the next record, then up. The newest piece is drawn as far as g has come.
  const height = (i: number) => RECORDS[i].rate ?? 5.6, points = RECORDS.slice(0, k).flatMap((r, i) => [`${x(r.year)},${y(height(i))}`, ...(i + 1 < k ? [`${x(RECORDS[i + 1].year)},${y(height(i))}`] : [])]);
  const from = Math.max(0, k - 1), across = x(RECORDS[k].year) - x(RECORDS[from].year), up = y(height(from)) - y(height(k)), way = g * (across + up);
  const tip = [x(RECORDS[from].year) + Math.min(way, across), y(height(from)) - Math.max(0, way - across)], past = k > 5;
  const path = k ? `M${points.join(" L")} L${Math.min(tip[0], x(RECORDS[k].year))},${y(height(from))} L${tip[0]},${tip[1]}` : "";
  const small = { fontSize: 12, fill: t.text.secondary, fontFamily: t.font.family };
  // the words beside a mark: left of the climb for 2026, above the line for 2016, else below it and to the right
  const spot = ({ year, rate }: { year: number; rate?: number }, i: number): [number, number, "start" | "end"] =>
    rate === undefined ? [x(year) - 14, y(5.98) + (i - 4) * 16 + 1, "end"] : rate > 4 ? [x(year) - 11, y(rate) + 4, "end"]
      : year === 2016 ? [x(year) + 2, y(rate) - 10, "end"] : [Math.min(x(year) + 6, W - 54), y(rate) + 17, "start"];
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label="The best proven number of gates per input bit against the year: 2 in 1974, 2.5 in 1977, 3 in 1984, 3.01 in 2016, 3.1 in 2022, 4.5 in November 2026, and then more than any fixed number.">
        <rect x={left} y={y(5.98)} width={W - left} height={1.13 * unit} rx={8} fill={past ? t.fill.warningSubtle : t.fill.secondary} style={{ transition: "fill .5s" }} />
        <text x={x(2026.8) - 14} y={y(5.98) + 17} textAnchor="end" {...small} fontWeight={600} fill={t.text.primary}>more than any fixed number</text>
        {[0, 1, 2, 3, 4].map(v => <g key={v}><line x1={left} x2={W} y1={y(v)} y2={y(v)} stroke={v ? t.border.subtle : t.border.strong} /><text x={left - 8} y={y(v) + 4} textAnchor="end" {...small}>{v}</text></g>)}
        <text x={left + 4} y={y(4) - 6} {...small}>gates per input bit</text>
        {(tight ? [1980, 2000, 2020] : [1970, 1980, 1990, 2000, 2010, 2020]).map(v => <text key={v} x={x(v)} y={base + 18} textAnchor={v === 1970 ? "start" : "middle"} {...small}>{v}</text>)}
        {k > 2 && <text x={x(1996)} y={y(3) - 9} textAnchor="middle" {...small}>32 years</text>}
        {[[3.5, "Oct 2026: 3.5"], [4, "Nov 2026: 4"]].map(([v, name]) => <text key={v} x={x(2026.8) - 11} y={y(Number(v)) + (v === 4 ? 4 : -3)} textAnchor="end" {...small} opacity={k > 4 ? 1 : 0}>{name}</text>)}
        {k > 0 && <path d={path} fill="none" stroke={cat[0]} strokeWidth={3} strokeLinejoin="round" />}
        {RECORDS.slice(0, k + 1).map((r, i) => r.rate !== undefined && (i < k || g === 1) && <circle key={i} cx={x(r.year)} cy={y(r.rate)} r={i === k ? 7 : 4.5} fill={cat[0]} stroke={t.bg.base} strokeWidth={2} />)}
        {past && g === 1 && <path d={`M${x(2026.8) - 7},${y(5.5)} L${x(2026.8)},${y(5.75)} L${x(2026.8) + 7},${y(5.5)}`} fill="none" stroke={cat[0]} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
        {RECORDS.map((r, i) => {
          const [tx, ty, anchor] = spot(r, i);
          return <text key={i} x={tx} y={ty} textAnchor={anchor} {...small} fontWeight={i === k ? 700 : 400} fill={i === k ? t.text.primary : t.text.secondary} opacity={i > k ? 0 : 1}>{r.tag}</text>;
        })}
      </svg>
      {bar}
      <StableCaption index={k} items={RECORDS.map(r => <><b>{r.lead}</b> {r.detail}</>)} />
    </div>
  );
}

/* ---------- Two pictures, one narrow wire ---------- */
const bitsOf = (rows: string[]) => rows.join("").split("").map(c => (c === "#" ? 1 : 0));
const KEY = bitsOf(["............", "............", "..####......", ".######.....", "##....##....", "##....######", "##....######", "##....##.#.#", ".######..#.#", "..####......", "............", "............"]);
const LOCK = bitsOf(["....####....", "...##..##...", "...#....#...", "...#....#...", "..########..", "..########..", "..###..###..", "..###..###..", "..########..", "..########..", "..########..", "............"]);
const mixed = (p: number[], q: number[]) => p.map((v, i) => v ^ q[i]);
const LOADS: { id: string; label: string; lead: string; detail: string }[] = [
  { id: "key", label: "Send the key", lead: "The key goes through.", detail: "The right side gets the key it wants. The left side gets a picture that it already has, and nobody has sent it the lock." },
  { id: "lock", label: "Send the lock", lead: "The lock goes through.", detail: "Now the left side is happy, and the right side has only the lock that it had before. Forwarding serves one side at a time." },
  { id: "mix", label: "Send a mix", lead: "The XOR of both goes through.", detail: "It has a square wherever the two pictures differ. Each side compares it with its own picture, and out comes the other one. Both sides have what they want." },
];
/** A picture of 12 by 12 bits, 12 * s wide. frame: the look of the box around it, if it has one. */
const PAD = 6;
function Pixels({ bits, x, y, s, color, frame, opacity = 1 }: { bits: number[]; x: number; y: number; s: number; color: string; frame?: { fill: string; stroke?: string; strokeDasharray?: string }; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y})`} opacity={opacity}>
      {frame && <rect x={-PAD} y={-PAD} width={12 * s + 2 * PAD} height={12 * s + 2 * PAD} rx={9} strokeWidth={2} {...frame} />}
      {bits.map((v, i) => (v ? <rect key={i} x={(i % 12) * s + 0.3} y={Math.floor(i / 12) * s + 0.3} width={s - 0.6} height={s - 0.6} rx={s * 0.15} fill={color} /> : null))}
    </g>
  );
}
function NarrowWire() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("key");
  const k = Math.max(0, LOADS.findIndex(l => l.id === id)), g = useGrow(id, 1800), cat = t.dataviz.categorical;
  const s = tight ? 6 : 8, side = 12 * s, gap = tight ? 38 : 42, mid = W / 2 - side / 2, L = tight ? 12 : W * 0.17, R = W - L - side, top = 28, low = top + side + gap, end = low + side + gap + 18, H = end + side + PAD + 22;
  const load = id === "key" ? KEY : id === "lock" ? LOCK : mixed(KEY, LOCK), color = id === "key" ? cat[0] : id === "lock" ? cat[2] : cat[1];
  const inn = Math.min(1, g / 0.5), out = Math.max(0, (g - 0.5) / 0.5), done = g === 1, glide = (p: number, q: number, f: number) => p + (q - p) * f;
  // what each side can work out: the picture that arrived, or the mix taken apart with the picture it already has
  const ends = [
    { x: L, wants: "lock", got: id === "mix" ? mixed(load, KEY) : id === "lock" ? load : null, color: cat[2] },
    { x: R, wants: "key", got: id === "mix" ? mixed(load, LOCK) : id === "key" ? load : null, color: cat[0] },
  ];
  const back = t.fill.secondary, small = { fontSize: 12, fill: t.text.secondary, fontFamily: t.font.family }, strong = { fontSize: 13, fontWeight: 600, fill: t.text.primary, fontFamily: t.font.family };
  const wire = { stroke: t.border.strong, strokeWidth: 2, fill: "none" };
  return (
    <div ref={box}>
      <Segmented options={LOADS.map(l => ({ value: l.id, label: l.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Two sides with one narrow wire between them. ${LOADS[k].lead} ${LOADS[k].detail}`}>
        {[L, R].map((px, i) => {
          const c = px + side / 2, near = c + (i ? -1 : 1) * side * 0.3, door = mid + side * (i ? 0.8 : 0.2), leave = top + side + PAD, reach = end - PAD - 18;
          return (
            <g key={i}>
              <path d={`M${c},${leave} V${reach}`} {...wire} strokeDasharray="3 6" />
              <path d={`M${near},${leave} L${door},${low - PAD}`} {...wire} />
              <path d={`M${door},${low + side + PAD} L${near},${reach}`} {...wire} />
              {tight
                ? ["keeps", "its own"].map((word, j) => <text key={word} x={c + (i ? -8 : 8)} y={low + side / 2 - 3 + j * 15} textAnchor={i ? "end" : "start"} {...small}>{word}</text>)
                : <text x={c + (i ? 12 : -12)} y={low + side / 2 + 4} textAnchor={i ? "start" : "end"} {...small}>keeps its own</text>}
            </g>
          );
        })}
        <text x={L + side / 2} y={14} textAnchor="middle" {...strong}>{tight ? "left has" : "the left side has"}</text>
        <text x={R + side / 2} y={14} textAnchor="middle" {...strong}>{tight ? "right has" : "the right side has"}</text>
        <Pixels bits={KEY} x={L} y={top} s={s} color={cat[0]} frame={{ fill: back }} />
        <Pixels bits={LOCK} x={R} y={top} s={s} color={cat[2]} frame={{ fill: back }} />
        <text x={W / 2} y={low - PAD - (tight ? 34 : 14)} textAnchor="middle" {...small}>one narrow wire</text>
        <Pixels bits={inn === 1 ? load : []} x={mid} y={low} s={s} color={color} frame={{ fill: back, stroke: t.border.strong }} />
        {inn < 1 && id !== "lock" && <Pixels bits={KEY} x={glide(L, mid, inn)} y={glide(top, low, inn)} s={s} color={cat[0]} />}
        {inn < 1 && id !== "key" && <Pixels bits={LOCK} x={glide(R, mid, inn)} y={glide(top, low, inn)} s={s} color={cat[2]} />}
        {ends.map(e => (
          <g key={e.wants}>
            <text x={e.x + side / 2} y={end - PAD - 6} textAnchor="middle" {...strong}>{`wants the ${e.wants}`}</text>
            <Pixels bits={done && e.got ? e.got : []} x={e.x} y={end} s={s} color={e.color} frame={{ fill: back, stroke: done && e.got ? e.color : t.border.strong, strokeDasharray: done && e.got ? undefined : "4 5" }} />
            {out > 0 && !done && <Pixels bits={load} x={glide(mid, e.x, out)} y={glide(low, end, out)} s={s} color={color} opacity={0.75} />}
            <text x={e.x + side / 2} y={end + side + PAD + 17} textAnchor="middle" {...small} fontWeight={600} fill={done && e.got ? t.text.success : t.text.secondary}>{!done ? "" : e.got ? "arrived" : "missing"}</text>
          </g>
        ))}
      </svg>
      <StableCaption index={k} items={LOADS.map(l => <><b>{l.lead}</b> {l.detail}</>)} />
    </div>
  );
}

/* ---------- A bound that climbs past every fixed number, against the ones that do not ---------- */
const ROOTS: { id: string; label: string; power: number; lead: string; detail: string }[] = [
  { id: "proof", label: "As in the proof", power: 1e-14, lead: "As deep as in the note's proof.", detail: "That root is deeper than the 100-trillionth: on a calculator, the square root key at least 47 times in a row. Here it is a flat line at one gate per input bit. The proof itself only starts far beyond the right edge." },
  { id: "fourth", label: "Fourth root", power: 1 / 4, lead: "If it were the fourth root.", detail: "That is the square root of the square root, and it climbs slowly. At one bit for every atom, after 266 doublings, it stands at about four gates per input bit, still under 4.5. The note does not prove this much." },
  { id: "square", label: "Square root", power: 1 / 2, lead: "If it were the square root.", detail: "The curve would pass 4.5 gates per input bit after about 20 doublings, at an input of 156 kilobytes. The note does not prove this much either." },
];
const RIGHT_END = 300;
function SlowClimb() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("proof");
  const k = Math.max(0, ROOTS.findIndex(r => r.id === id)), { power } = ROOTS[k], g = useGrow(id, 1400), cat = t.dataviz.categorical;
  const left = 22, unit = tight ? 40 : 42, base = 7 * unit + 22, H = base + 40, x = (doublings: number) => left + (doublings / RIGHT_END) * (W - left - 6), y = (gates: number) => base - gates * unit;
  // the curve from the first doubling on, cut off where it leaves the top of the chart; the line of the deepest root is straight
  const last = Math.min(RIGHT_END, 7 ** (1 / power)), shown = 1 + (last - 1) * g, bends = power < 0.01 ? 1 : 120, curve = Array.from({ length: bends + 1 }, (_, i) => 1 + (shown - 1) * (i / bends) ** 2).map(d => `${x(d).toFixed(2)},${y(d ** power).toFixed(2)}`).join(" L");
  const cross = 4.5 ** (1 / power), small = { fontSize: 12, fill: t.text.secondary, fontFamily: t.font.family };
  // the arrow head: two short lines back from the end of the curve, on both sides of the way it came
  const before = last * 0.97, back = Math.atan2(y(before ** power) - y(last ** power), x(before) - x(last)), barbs = [back - 0.5, back + 0.5].map(a => `${x(last) + 13 * Math.cos(a)},${y(last ** power) + 13 * Math.sin(a)}`);
  return (
    <div ref={box}>
      <Segmented options={ROOTS.map(r => ({ value: r.id, label: r.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Gates per input bit against the number of doublings of the input, with flat lines at 3, 3.1 and 4.5. ${ROOTS[k].lead} ${ROOTS[k].detail}`}>
        {[1, 2, 3, 4, 5, 6, 7].map(v => <g key={v}><line x1={left} x2={W} y1={y(v)} y2={y(v)} stroke={t.border.subtle} /><text x={left - 7} y={y(v) + 4} textAnchor="end" {...small}>{v}</text></g>)}
        <line x1={left} x2={W} y1={base} y2={base} stroke={t.border.strong} />
        <text x={0} y={12} {...small}>gates per input bit</text>
        {[[43, "a terabyte"], [266, "a bit for every atom"]].map(([d, name]) => (
          <g key={d}>
            <line x1={x(Number(d))} x2={x(Number(d))} y1={y(7)} y2={base} stroke={t.border.strong} strokeDasharray="3 5" />
            <text x={x(Number(d)) + (d === 43 ? 6 : -6)} y={y(0.36)} textAnchor={d === 43 ? "start" : "end"} {...small}>{name}</text>
          </g>
        ))}
        {[[3, 15, "3 (1984)"], [3.1, -6, "3.1 (2022)"], [4.5, -6, "4.5 (2026)"]].map(([v, dy, name]) => (
          <g key={v}>
            <line x1={left} x2={W} y1={y(Number(v))} y2={y(Number(v))} stroke={t.text.secondary} strokeWidth={2} strokeDasharray="7 4" />
            <text x={x(178)} y={y(Number(v)) + Number(dy)} {...small} fill={t.text.primary} stroke={t.bg.base} strokeWidth={4} strokeLinejoin="round" paintOrder="stroke">{name}</text>
          </g>
        ))}
        <path d={`M${curve}`} fill="none" stroke={cat[0]} strokeWidth={3.5} strokeLinejoin="round" />
        {g === 1 && last < RIGHT_END && <path d={`M${barbs[0]} L${x(last)},${y(last ** power)} L${barbs[1]}`} fill="none" stroke={cat[0]} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />}
        {g === 1 && cross < RIGHT_END && <circle cx={x(cross)} cy={y(4.5)} r={6} fill={cat[1]} stroke={t.bg.base} strokeWidth={2} />}
        {[0, 100, 200, 300].map(d => <text key={d} x={x(d)} y={base + 17} textAnchor={d === 300 ? "end" : "middle"} {...small}>{d}</text>)}
        <text x={(left + W) / 2} y={base + 34} textAnchor="middle" {...small}>{tight ? "how often the input has doubled" : "how often the input has doubled, starting from one bit"}</text>
      </svg>
      <Legend items={[{ color: cat[0], text: "at least this many gates per input bit, if the bound were this root" }, { color: t.text.secondary, text: "the old kind of record: a fixed number" }]} />
      <StableCaption index={k} items={ROOTS.map(r => <><b>{r.lead}</b> {r.detail}</>)} />
    </div>
  );
}

export default function WhyHardIsHard() {
  return (
    <Page title="Notes 18 · Why “hard” is so hard to prove" width="wide" summary="Almost every lock rests on problems that are believed to be hard. This lesson tells why that is so difficult to prove, and what a new proof about rearranging a list adds. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>The safety of your certificates rests on problems that are believed to be hard. No way to solve them fast on an ordinary computer has been published. But nobody has proved that there is none, either. One good method shows that a job can be done fast. To show that it cannot, you need a proof about every method that anyone could ever think of.</Text>
        <Text>Hardness can be counted in logic gates, the smallest steps of a chip. Almost every question about long inputs takes a huge number of them. But for those that a computer answers quickly, nobody could prove more than about three gates per input bit for forty years.</Text>
        <Text>In November 2026 a theorem from OpenAI changed that: for one such question, no fixed number is enough. Note 139 claims the same for rearranging a list, where every word comes with its new place. No lock gets safer or weaker by it.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Logic gate", "The smallest step of a chip: one or two bits in, one bit out. AND gives 1 if both bits are 1, OR if at least one is, and XOR if they differ."],
            ["Circuit", "A fixed network of logic gates. The input arrives on some wires, and the answer leaves on another. Its size is the number of gates."],
            ["Lower bound", "A proof that a job takes at least so many gates, whatever circuit you build."],
            ["P", "The problems that some program solves fast. Double the input, and the work grows by at most a fixed factor, such as 4 or 8."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Why a lock is only as safe as its problem is hard: Notes 2.",
              "How a chip steers the words of a list: Notes 6.",
              "What was established about P against NP in December 2026: CS 18.",
            ]} />
            <Fold title="Edge case: one circuit for each length" level={3}>
              <Text>A circuit has a fixed number of input wires, so every input length needs a circuit of its own. That is why this lesson counts gates per input bit, and asks how that number behaves as the input gets longer.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="How few gates are enough?">
        <Text>Say that two of three key holders must agree before a key may be used, a small version of the quorums in CS 9. Each of them votes 1 or 0. That makes a question about three bits: are at least two of them 1? The circuit below asks about every pair, and then collects the answers. That takes five gates.</Text>
        <Text>Can it be done with fewer? Clear the bench and build your own: press two wires, then a kind of gate. When you have had enough, let your browser look.</Text>
        <GateBench />
        <Text>There are two very different jobs here. To show that four gates are enough, you hold up one circuit. To show that three are not, the browser has to go through all 180,000 ways to connect them. A proof that fewer will not do is called a lower bound.</Text>
        <Fold title="How it works" hint="what the browser tries">
          <Text>A gate takes two wires and gives one bit. Ten kinds of gate use both of their bits, and AND, OR and XOR are three of them. The first gate can choose among three pairs of wires. It adds a wire, so the second has six pairs, and the third has ten. With ten kinds each time, that makes 30 × 60 × 100 = 180,000 ways.</Text>
          <Fold title="Technical detail" level={2} hint="why looking is not enough">
            <Text>Four gates can be connected in 27 million ways, and five in 5.7 billion. With 64 input bits, there are more than 10⁴³ ways to connect just ten gates. And a search settles only one input length at a time. A proof has to cover every length at once.</Text>
            <Fold title="Edge case: what counts as a gate" level={3}>
              <Text>Here every kind of gate with two inputs costs the same. With fewer kinds, the numbers change. To check whether the number of ones is odd takes about one gate per bit with XOR gates, and three without them. So the count is a yardstick for proofs. It does not measure how large or how fast a real chip is.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Almost every question is hard">
        <Text>A question about three bits is a row of eight answers, like the wanted row in the drawing above. Such a row can be filled in 256 ways, so there are 256 questions. Your browser has worked out how many gates each of them needs. What happens when the questions are about four bits, or five?</Text>
        <QuestionPiles />
        <Text>The piles move to the right, because there are far more questions than small circuits. Claude Shannon made this kind of count in 1949. For questions about 64 bits, it shows that most need about 300 million billion gates, or more. But the count does not name a single one of them. The haystack is nearly all hay, and nobody can hold up a straw.</Text>
        <Fold title="How it works" hint="five of the 256">
          <Table columns={["Question about a, b and c", "Gates it needs"]} rows={[
            ["Is a equal to 1?", "0"],
            ["Are a and b both 1?", "1"],
            ["Is the number of ones odd?", "2"],
            ["Are all three the same?", "3"],
            ["Are at least two of them 1?", "4"],
          ]} />
          <Text>Flipping a bit is free in these counts, because the next gate can do it along the way. The counts for three bits are your browser's own. Those for four and five bits come from a complete search by Donald Knuth.</Text>
          <Fold title="Technical detail" level={2} hint="how the count goes">
            <Text>A circuit can be written down as a list: for every gate, its kind and its two wires. There are only so many short lists, and the questions soon outnumber them. There are about 10⁷⁷ questions about 8 bits, and circuits of up to 20 gates can answer at most 10⁵⁴ of them.</Text>
            <Table columns={["Input bits", "Most questions need more than"]} rows={[
              ["8", "27 gates"],
              ["16", "4,149 gates"],
              ["32", "139 million gates"],
              ["64", "298 million billion gates"],
            ]} />
            <Fold title="Edge case: a hard question you can describe" level={3}>
              <Text>Line up all questions about 64 bits, and take the first one that needs the most gates. That describes one. But nobody knows how to answer it without a hopelessly long search. The next section asks for more: a question that a computer answers quickly.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Half a century for one more gate">
        <Text>So pick one question, and prove that it is hard. The rules: a computer must be able to answer it quickly, every kind of gate is allowed, and the proof must hold for all long inputs.</Text>
        <Text>"Quickly" sounds odd for a hard question. But even for the kind behind your locks, where only checking an answer is surely quick, nobody had a better proof. The score is the number of gates per input bit. Step through the record book.</Text>
        <RecordSteps />
        <Text>The long flat stretch was not for want of trying. Nearly all of these proofs set the input bits to fixed values, one after another, and count the gates that drop out. A paper of 2016 showed that such steps never get past a certain fixed number per bit.</Text>
        <Text>The other obstacle comes from cryptography itself. The most natural proof names a mark that hard questions carry and easy ones lack, and that a fast program can look for.</Text>
        <Text>Questions with random answers are almost surely hard, as the piles show, so they tend to carry the mark. A good cipher is a small circuit whose answers only look random, so it lacks the mark. Looking for it would expose the cipher. So if good ciphers exist, that kind of proof cannot get far.</Text>
        <Fold title="How it works" hint="one bit at a time">
          <Text>Take any circuit for the question, and set one input bit to 0. An AND gate that reads this bit now always gives 0, so it can go. The gates that read its output get simpler, and some of them go too. What remains is a circuit for a smaller question of the same kind. If every bit takes three gates with it, a question about n bits needs about 3 × n gates.</Text>
          <Fold title="Technical detail" level={2} hint="why it ends">
            <Text>There is always a ceiling, and its height depends only on how many bits are set in one step. The records up to 4 came this way. The one past 4.5 took another road.</Text>
            <Fold title="Edge cases: other scores" level={3}>
              <BulletList items={[
                "Without XOR gates, the record is higher: near five gates per bit.",
                "For far harder questions, more than any fixed number was proved as early as 1982. But nobody knows how to answer those quickly.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="Good ciphers stand in the way" hint="natural proofs">
          <Text>Alexander Razborov and Steven Rudich showed this in 1994. They call a proof natural if it points to a feature that many questions have, that a fast program can test for, and that no question with a small circuit has. Such a test would expose every good cipher.</Text>
          <Fold title="Technical detail" level={2} hint="RSA and Diffie-Hellman">
            <Text>For the problems behind RSA and Diffie-Hellman, no "if" is needed: no natural proof can show that they are as hard as people believe. If they are easier, there is nothing to prove. If they are that hard, good ciphers can be built from them, and those block the proof.</Text>
            <Fold title="Edge case: how the note gets around it" level={3}>
              <Text>Its proof looks for no such feature. It assumes a small circuit for one job, and builds something impossible from it. That says nothing about other questions, so it gives no test that could expose a cipher.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Steer the words, or mix them?">
        <Text>Take one of the oldest jobs in computing: every word of a list comes with its new place, and has to be brought there. A computer does it in one pass, because it can jump to any place in its memory.</Text>
        <Text>A circuit, as meant here, has no memory and uses every gate only once. Its wires are laid before it sees the new places. The usual way is a network of switches that steers every word, as in Notes 6. The longer the list, the more switches each word has to pass.</Text>
        <Text>Is steering the best a circuit can do? It does not have to keep the words apart. Below, two pictures of 144 bits must change sides. Both run into one wire in the middle, and it has room for only one. What should it carry?</Text>
        <NarrowWire />
        <Text>The mix gets both pictures across. For decades nobody could rule out that a trick like this rearranges a whole list with a fixed number of gates per bit. Note 139 claims to rule it out, for all tricks at once.</Text>
        <Fold title="How it works" hint="XOR, twice">
          <Text>XOR gives 1 where two bits differ. Do it twice with the same bit, and nothing has changed. So when a side takes the XOR of the mix and its own picture, its own picture cancels, and the other one is left. The one-time pad in Notes 2 is undone in the same way.</Text>
          <Fold title="Technical detail" level={2} hint="what steering costs">
            <Text>A switch sends two words straight on, or swaps them. So one more switch can at most double the number of orders that a network can reach. A million words can stand in so many orders that at least 18 million switches are needed.</Text>
            <Text>A finished list has many bits, and the circuits of this lesson answer with one. So the note uses a yes-or-no version: the input marks some bits of the finished list, and the question is whether an odd number of them are 1.</Text>
            <Fold title="Edge case: mixing does help a little" level={3}>
              <Text>Two papers of October 2026 showed that mixing can beat forwarding even where every wire runs both ways. A conjecture of 2004 had said that it never does. And by the note's account, Yann Tal has found circuits that rearrange a list with slightly fewer gates than switches need. How much can be saved is open.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="More than any fixed number">
        <Text>Count how often one bit must double to reach the length of your input. A million bits take about 20 doublings, a terabyte takes 43, and one bit for every atom in the visible universe takes 266.</Text>
        <Text>Now take a root of that number. The note says that rearranging lists takes more gates per input bit than that, for every input that is long enough. Any root climbs past every fixed number in the end, but a deeper root takes longer. So which root is it? You see the one from the proof. Try two others to see a line climb.</Text>
        <SlowClimb />
        <Text>For any list that will ever exist, the note says nothing at all, because its proof only starts at far longer inputs. Even if it started at the first bit, it would promise about one gate per bit, and that was known long ago. What is new is that the line never stops climbing. Before November 2026, nobody had shown that for a question that a computer answers quickly.</Text>
        <Text>So "hard" is a modest word here: what is proved is a hair more than easy. The best circuits known need far more than that, and more with every doubling. How much is really needed is open. A lock needs a problem that takes an attacker about 2¹²⁸ steps, and no proof comes anywhere near that.</Text>
        <Text>A proof that such a lock holds against every fast attack would also settle P against NP. That is the famous question whether everything that is quick to check is also quick to find.</Text>
        <Fold title="What about P against NP?" hint="the famous question">
          <Text>The question is often written P versus NP. To show with circuits that the answer is no, you take a problem that is quick to check. Then you prove that n × n gates are not enough, nor n × n × n, nor any power like that. The new bounds are a hair above n. And this job can never lead there, because switches need far fewer than n × n.</Text>
          <Fold title="Why no lock has such a proof" level={2} hint="hashes, ciphers, RSA">
            <Text>Run a hash function backward: here is a fingerprint, find an input that fits. A right answer is quick to check. If you could prove that finding one is slow, P and NP would be different. The same goes for ciphers with a short key and for public-key locks. So a proof that one of them holds against every fast attack would settle the famous question on the way.</Text>
            <Fold title="Edge case: where the note's proof begins" level={3}>
              <Text>It only applies to inputs beyond a certain length, and no effort went into making that small. Write the length down and count its digits. Count the digits of the result, and then the digits of that number. You get more than 100 trillion.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the note adds">
        <Text>Note 139 was not first. On 24 November 2026 OpenAI published a paper on multiplying matrices. A day later, Gal Arnon and Daniel Weis had each worked out what follows from one of its theorems.</Text>
        <Text>To check that all words in a list are different, no fixed number of gates per bit is enough. Weis then showed the same for sorting numbers by size, and others for checking whether one list is a reordering of another.</Text>
        <Text>Note 139, of 22 December, is about another job: rearranging a list, where every word comes with its new place. It says that its proof was found independently. It also covers quantum circuits, and circuits that only guess.</Text>
        <Trust one ran="We have not run the Lean check. The searches for circuits and the sums on this page are our own.">Lean, a program that checks proofs, has confirmed the main theorems, for ordinary and for quantum circuits, and they assume nothing beyond its basic rules. Three outsiders ran the check again, and it passed. Two of them, at least one with AI help, also read the checked statements and found no hidden gap in them. How deep the root is, and where the bound begins, are the note's own estimates. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="The result" hint="note 139">
          <Text>The title, "P does not have circuits of linear size", means: for some job that a computer does fast, no fixed number of gates per bit is enough.</Text>
          <Text>At every input length that is large enough, rearranging takes more gates per input bit than a certain root of the number of doublings. To cover every length, the input may hold a whole batch of lists, and it also says how long their words are. For a single list, the note proves the bound only at certain lengths, which turn up again and again.</Text>
          <Text>At those lengths even guessing is hard: a circuit with a fixed number of gates per bit does almost no better than a coin. Another note builds encryption on that, with a margin far too small to protect anything: see Notes 6. There is a third result, too: some systems of equations take a hair more gates to solve than to check.</Text>
          <Fold title="How the proof works" level={2} hint="by contradiction">
            <NumberedList items={[
              "Suppose that cheap circuits could rearrange lists.",
              "Write a big computation as a sum. Guess the bit on every wire, count 1 if all gates agree with the guess and 0 if not, and add up over all guesses. Only the true guess counts.",
              "Where two wires cross, a trick with a minus sign covers four cases with two. That saves wires, but it leaves huge boxes, and taking them apart means moving a lot of data.",
              "With switches, moving the data costs more than was saved. With the supposed cheap circuits it costs less. So every sum of a certain repetitive kind could be cut in half.",
              "Now take a sum that reads descriptions of other sums, and gives their total plus one half. Halve it until its own pieces are small enough for it to handle. Fed with those, it would equal itself plus one half. That is impossible, so there are no such cheap circuits.",
            ]} />
            <Text>Alan Turing used an argument of this family in 1936: see Notes 19.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "That P and NP are different. This job is an easy one: a computer does it in one pass.",
                "That a cipher, a hash or a signature is safe. None of them gains or loses anything by it.",
                "Which root it is. The note leaves that open, and says that its proof gives none better than the 100-trillionth.",
                "That mixing never helps. It says that no trick gets the cost down to a fixed number of gates per bit.",
                "Anything about chips or lists of a real size.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(139)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>People who asked what cannot be done with few gates, from 1949 to 2026.</Text>
        <People people={PEOPLE} />
        <Fold title="The result nobody announced" hint="November 2026">
          <Text>OpenAI's paper, generated by an AI model, was about multiplying matrices. It drew little attention to what its theorem means for circuits. Outsiders noticed within a day, and Lean has confirmed the step to circuits. Such questions were considered "essentially a black hole for research since the early 70s," Ryan Williams told New Scientist. After the story appeared, a scientist at OpenAI wrote that they had known.</Text>
        </Fold>
        <Fold title="Nineteen days in August" hint="Norbert Blum, 2017">
          <Text>Blum set the record of 1984. In August 2017 came a paper that claimed much more: a proof that P and NP are different. After nineteen days Blum withdrew it, because the proof was wrong, and in October explained the mistake in public. A new proof needs critical readers, whoever wrote it.</Text>
        </Fold>
        <Fold title="Kolmogorov's guess" hint="passed on by word of mouth">
          <Text>Andrey Kolmogorov is said to have believed that a fixed number of gates per bit is enough for every job that a computer does fast. We have only the word of a student, Leonid Levin, passed on by Richard Lipton. Had the guess been right, P and NP would have to be different. If the new proofs hold, it was wrong, and the famous question stays open.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Almost every lock rests on problems that are believed to be hard. Nobody has proved it for any of them.",
          "To prove that a job needs many gates, you have to rule out every circuit, including tricks that nobody has thought of yet.",
          "Counting shows that almost every question is hard, but it does not name one.",
          "For questions that a computer answers quickly, it took from 1974 to 2022 to get the best proof from two gates per input bit to 3.1.",
          "In November 2026 a theorem from OpenAI led past every fixed number. Note 139 claims the same for rearranging a list, with a proof of its own.",
          "That is new, and tiny. It does not settle P against NP, and no lock gets safer or weaker.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 9 · HSMs (quorums, where some of the key holders must agree)", href: "#/lesson/9?s=backup-quorum-high-availability-and-the-cloud" },
          { title: "CS 18 · Post-quantum cryptography (the headlines of December 2026)", href: "#/lesson/18?s=december-2026-headlines-what-is-actually-established" },
          { title: "Notes 6 · Security with nothing assumed", href: "#/lesson/27" },
        ]} />
        <Fold title="Sources" hint="the note, the papers and the people">
          <LinkCards links={[
            noteCard(139),
            { title: "The matrix multiplication exponent is nine fourths (OpenAI, 2026)", site: "GitHub", href: "https://github.com/openai/math/tree/main/preprints/The-matrix-multiplication-exponent-is-nine-fourths-November-24-2026" },
            { title: "What that theorem means for circuits (Weis, 2026)", site: "GitHub", href: "https://github.com/danielweis/list-distinctness-circuits" },
            { title: "The same step, credited to Gal Arnon (2026)", site: "GitHub", href: "https://github.com/Layr-Labs/circuitbreaker-llm-verifier/pull/942" },
            { title: "OpenAI solved a huge problem in computer science and didn't say anything (2026)", site: "New Scientist", href: "https://www.newscientist.com/article/2602472-openai-solved-a-huge-problem-in-computer-science-and-didnt-even-notice/" },
            { title: "The history of the records, with a simpler proof for a harder question (Williams, 2026)", site: "MIT", href: "https://people.csail.mit.edu/rrw/ai-findings/superlinear-circuits-simpler.pdf" },
            { title: "The synthesis of two-terminal switching circuits (Shannon, 1949)", site: "Bell System Technical Journal", href: "https://doi.org/10.1002/j.1538-7305.1949.tb03624.x" },
            { title: "Two linear lower bounds on the complexity of Boolean functions (Schnorr, 1974, in German)", site: "Computing", href: "https://doi.org/10.1007/BF02246615" },
            { title: "A Boolean function requiring 3n network size (Blum, 1984)", site: "Theoretical Computer Science", href: "https://doi.org/10.1016/0304-3975(83)90029-4" },
            { title: "A better-than-3n lower bound for the circuit complexity of an explicit function (2016)", site: "IEEE", href: "https://doi.org/10.1109/FOCS.2016.19" },
            { title: "3.1n - o(n) circuit lower bounds for explicit functions (Li and Yang, 2022)", site: "Jiatu Li", href: "https://ljt12138.github.io/publication/stoc22-clb" },
            { title: "On the limits of gate elimination (2016)", site: "Dagstuhl", href: "https://drops.dagstuhl.de/entities/document/10.4230/LIPIcs.MFCS.2016.46" },
            { title: "Gate elimination: lecture notes (Williams, 2018)", site: "MIT", href: "https://people.csail.mit.edu/rrw/cs294-2018/gate-elimination.pdf" },
            { title: "Classifying functions with exact synthesis, with Knuth's counts (2017)", site: "Mathias Soeken", href: "https://msoeken.github.io/papers/2017_ismvl.pdf" },
            { title: "The 2007 Gödel Prize, for Natural proofs (Razborov and Rudich, 1997)", site: "sigact.org", href: "https://sigact.org/prizes/g%C3%B6del/2007.html" },
            { title: "Circuit complexity", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Circuit_complexity" },
            { title: "The multiple unicast conjecture is false (Braverman and He, 2026)", site: "arXiv", href: "https://arxiv.org/abs/2610.10108" },
            { title: "Network coding can beat routing (Zhang, Li and Li, 2026)", site: "arXiv", href: "https://arxiv.org/abs/2610.09367" },
            { title: "Kolmogorov's guess, told by Richard Lipton (2009)", site: "Gödel's Lost Letter", href: "https://rjlipton.com/2009/02/12/is-np-too-big-or-p-too-small/" },
            { title: "A solution of the P versus NP problem, withdrawn (Blum, 2017)", site: "arXiv", href: "https://arxiv.org/abs/1708.03486v2" },
            { title: "Norbert Blum (in German)", site: "Wikipedia", href: "https://de.wikipedia.org/wiki/Norbert_Blum_(Informatiker)" },
            { title: "Claus Schnorr (in German)", site: "Wikipedia", href: "https://de.wikipedia.org/wiki/Claus_Peter_Schnorr" },
            { title: "Ryan Williams", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Ryan_Williams_(computer_scientist)" },
            { title: "Or Zamir", site: "Tel Aviv University", href: "https://zamir.prof/" },
            { title: "Atoms in the visible universe", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Observable_universe" },
            { title: "A second run of the Lean checks", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "A third run, of eight notes", site: "GitHub", href: "https://github.com/tonerio/cryptonotes_kernel_audit" },
            { title: "An audit of this note, made with AI help (2026)", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit/tree/main/audits/000139-p-needs-superlinear-circuits" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
