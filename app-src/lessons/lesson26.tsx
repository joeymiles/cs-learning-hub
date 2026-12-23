// Lesson 26 in the code; Notes 5 on screen. Written from notes 19, 26 and 46 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, Toggle, BulletList, LinkCards, useGrokTheme, useState, useMemo, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useGrow, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { mixedOrder, numbers } from "../kit/sums";
import { NOTES_COMMIT, NOTES_REPO, noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Whitfield Diffie", known: "Co-inventor of public-key cryptography: the Diffie-Hellman key exchange, published in 1976", here: "Showed, with Hellman, how strangers agree on a key in public" },
  { name: "Martin Hellman", known: "Co-inventor of public-key cryptography: the Diffie-Hellman key exchange, published in 1976", here: "The same paper" },
  { name: "Taher Elgamal", known: "Egyptian-American cryptographer. Published ElGamal encryption in 1985, and was a driving force behind SSL at Netscape", here: "ElGamal encryption is, in note 19's terms, a walk of one step" },
  { name: "Robert McEliece (1942 to 2019)", known: "Professor at Caltech, known for error-correcting codes. Built public-key encryption on codes in 1978", here: "Hid a fast decoder behind a shuffle: a code with a trapdoor" },
  { name: "Russell Impagliazzo", known: "Professor at the University of California, San Diego. Studies which problems are truly hard, and named the five worlds", here: "Named Minicrypt, the world in the title of note 19" },
  { name: "Bowen Alpern", known: "Computer scientist. Doctorate from Cornell in 1986, then a researcher at IBM's Watson Research Center", here: "Proposed in 1983, with Schneider, a key exchange whose secret is who sent what" },
  { name: "Fred B. Schneider", known: "Professor at Cornell University. Works on computer security and on distributed systems that must not fail", here: "The same paper. eKEX borrows its idea" },
];

export const TERMS: Term[] = [
  ["Key agreement", "Two parties end up with the same secret after talking in public. Also called key exchange."],
  ["Eavesdropper (Eve)", "Someone who hears every message but changes none."],
  ["Error-correcting code", "A table of numbers, together with every row that can be built from its rows. It lets damaged data be repaired."],
  ["Code equivalence", "Given a code and a copy whose columns were shuffled, and perhaps multiplied, find the shuffle. Believed hard for long codes with multipliers, and for special codes without."],
  ["Commute", "Two steps commute if doing them in either order gives the same result. Adding does; shuffling usually does not."],
  ["Staircase", "Note 19's chain of codes: random at the top, one small change per step, a column of zeros at the bottom."],
  ["Relay", "Sending the other side's answer back, shuffled again, instead of a code of your own."],
  ["eKEX", "Note 26's key exchange from shuffled codes. Its secret is which side chose the last number."],
  ["Minicrypt", "Impagliazzo's name for a world with one-way functions but no public-key cryptography."],
  ["ML-KEM", "The NIST standard (FIPS 203) for agreeing on a key that a quantum computer should not find."],
  ["Reduction", "A proof of the form: whoever breaks this scheme could also solve that hard problem."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

const INK = "#0D0D0D";                      // text on the three category colors, in both themes
/** Every order of the numbers 0 to n - 1. */
const orders = (n: number) => { const out: number[][] = []; const go = (p: number[], rest: number[]) => { if (!rest.length) { out.push(p); return; } rest.forEach((x, i) => go([...p, x], [...rest.slice(0, i), ...rest.slice(i + 1)])); }; go([], Array.from({ length: n }, (_, i) => i)); return out; };

/* ---------- Does the order matter? Two real shuffles of five cards, applied both ways, beside two additions ---------- */
const CARDS = ["A", "B", "C", "D", "E"];
const ALL5 = orders(5);
const ORDER_KINDS = [{ value: "shuffle", label: "Shuffling cards" }, { value: "add", label: "Adding numbers" }];
const ORDER_SAYS: string[] = [
  "Adding gives the same result in either order. Diffie-Hellman needs steps like that, only far harder to undo.",
  "The two orders give different rows. If each side applied its own shuffle last, Alice and Bob would not share a key.",
  "This pair happens to agree in both orders. That is rare: 840 of the 14,400 pairs of shuffles of five cards do.",
];
const ORDER_TITLES = ["Alice first, then Bob", "Bob first, then Alice"];
/** The row after a shuffle: place i takes the card that was at place s[i]. */
const shuffled = (s: number[], row: number[]) => s.map(j => row[j]);
const dealPair = (seed: number) => { const next = numbers(seed); return { a: mixedOrder(5, next), b: mixedOrder(5, next), x: 2 + Math.floor(next() * 18), y: 2 + Math.floor(next() * 18) }; };
const countAgree = () => { let n = 0; for (const a of ALL5) for (const b of ALL5) { let same = true; for (let i = 0; i < 5; i++) if (a[b[i]] !== b[a[i]]) { same = false; break; } if (same) n++; } return n; };
const cardRow = (row: number[]) => row.map(i => CARDS[i]).join(" ");

type Order = { t: ReturnType<typeof useGrokTheme>; x0: number; pw: number; title: string; rows: number[][]; moves: number[][]; who: string[]; colors: string[]; differ: boolean[]; kind: string; sums: number[]; adds: number[] };
function OrderColumn({ t, x0, pw, title, rows, moves, who, colors, differ, kind, sums, adds }: Order) {
  const cw = Math.min(46, (pw - 96) / 5.6), gap = cw * 0.15, left = (pw - (5 * cw + 4 * gap)) / 2 + 22;
  const ys = [34, 124, 214], h = 40, cx = (i: number) => x0 + left + i * (cw + gap) + cw / 2;
  const label = { fontFamily: t.font.family, fontSize: 13, fontWeight: 650 };
  return (
    <g>
      <text x={x0 + pw / 2} y={18} textAnchor="middle" fill={t.text.primary} style={{ ...label, fontSize: 14 }}>{title}</text>
      {[0, 1].map(r => <text key={r} x={kind === "shuffle" ? x0 + left - 12 : x0 + pw / 2 - 16} y={(ys[r] + h + ys[r + 1]) / 2 + 4} textAnchor="end" fill={colors[r]} style={label}>{who[r]}</text>)}
      {kind === "shuffle" ? (
        <>
          {[0, 1].map(r => moves[r].map((from, i) => <line key={`${r}-${i}`} x1={cx(from)} y1={ys[r] + h + 2} x2={cx(i)} y2={ys[r + 1] - 2} stroke={colors[r]} strokeWidth={2.5} />))}
          {rows.map((row, r) => row.map((c, i) => {
            const bad = r === 2 && differ[i];
            return (
              <g key={`${r}-${i}`}>
                <rect x={cx(i) - cw / 2} y={ys[r]} width={cw} height={h} rx={6} fill={r === 0 ? t.fill.secondary : t.bg.base} stroke={bad ? t.text.danger : t.border.strong} strokeWidth={bad ? 3 : 1.5} />
                <text x={cx(i)} y={ys[r] + 26} textAnchor="middle" fill={t.text.primary} style={{ fontFamily: t.font.mono, fontSize: 17, fontWeight: 650 }}>{CARDS[c]}</text>
              </g>
            );
          }))}
        </>
      ) : (
        <>
          {[0, 1].map(r => <g key={r}><line x1={x0 + pw / 2} y1={ys[r] + h + 4} x2={x0 + pw / 2} y2={ys[r + 1] - 8} stroke={colors[r]} strokeWidth={2.5} /><path d={`M${x0 + pw / 2 - 6},${ys[r + 1] - 12} l6,8 l6,-8`} fill="none" stroke={colors[r]} strokeWidth={2.5} /><text x={x0 + pw / 2 + 14} y={(ys[r] + h + ys[r + 1]) / 2 + 4} fill={t.text.primary} style={{ ...label, fontWeight: 400 }}>{`adds ${adds[r]}`}</text></g>)}
          {sums.map((s, r) => <g key={r}><rect x={x0 + pw / 2 - 40} y={ys[r]} width={80} height={h} rx={6} fill={r === 0 ? t.fill.secondary : t.bg.base} stroke={t.border.strong} strokeWidth={1.5} /><text x={x0 + pw / 2} y={ys[r] + 26} textAnchor="middle" fill={t.text.primary} style={{ fontFamily: t.font.mono, fontSize: 17, fontWeight: 650 }}>{s}</text></g>)}
        </>
      )}
    </g>
  );
}

function OrderMatters() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [kind, setKind] = useState("shuffle");
  const [seed, setSeed] = useState(1);
  const [agree, setAgree] = useState<number | null>(null);
  const { a, b, x, y } = useMemo(() => dealPair(seed), [seed]);
  const cat = t.dataviz.categorical, start = [0, 1, 2, 3, 4];
  const ab = [start, shuffled(a, start), shuffled(b, shuffled(a, start))], ba = [start, shuffled(b, start), shuffled(a, shuffled(b, start))];
  const differ = ab[2].map((c, i) => c !== ba[2][i]), same = differ.every(d => !d);
  const at = kind === "add" ? 0 : same ? 2 : 1;
  const pw = tight ? W : (W - 40) / 2, H = 262, vh = tight ? 2 * H + 16 : H;
  const both = [
    { x0: 0, title: ORDER_TITLES[0], rows: ab, moves: [a, b], who: ["Alice", "Bob"], colors: [cat[0], cat[1]], sums: [10, 10 + x, 10 + x + y], adds: [x, y] },
    { x0: tight ? 0 : pw + 40, title: ORDER_TITLES[1], rows: ba, moves: [b, a], who: ["Bob", "Alice"], colors: [cat[1], cat[0]], sums: [10, 10 + y, 10 + x + y], adds: [y, x] },
  ];
  const said = kind === "add" ? `Starting from 10, Alice adds ${x} and Bob adds ${y}. In both orders the result is ${10 + x + y}.` : `Five cards, A to E. Alice's shuffle and then Bob's gives ${cardRow(ab[2])}. Bob's and then Alice's gives ${cardRow(ba[2])}.`;
  return (
    <div ref={box}>
      <Segmented options={ORDER_KINDS} value={kind} onChange={setKind} />
      <svg viewBox={`0 0 ${W} ${vh}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={said}>
        {both.map((o, i) => <g key={i} transform={tight && i === 1 ? `translate(0 ${H + 16})` : undefined}><OrderColumn t={t} pw={pw} kind={kind} differ={differ} {...o} /></g>)}
      </svg>
      <Legend items={[{ color: cat[0], text: "Alice's step" }, { color: cat[1], text: "Bob's step" }, { color: t.text.danger, text: "differs from the other order", show: kind === "shuffle" && !same }]} />
      <StableCaption index={at} items={ORDER_SAYS} />
      <div style={{ display: "flex", gap: "12px 36px", flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <Reading value={kind === "add" || same ? "yes" : "no"} label="Same result in both orders?" />
        <Reading value={agree === null ? "not counted yet" : `${num(agree)} of 14,400`} label="Pairs of five-card shuffles that agree" />
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <Button label="New secret steps" variant="primary" onClick={() => setSeed(s => s + 1)} />
        <Button label="Count all pairs" disabled={agree !== null} onClick={() => setAgree(countAgree())} />
      </div>
    </div>
  );
}

/* ---------- A real code over the numbers 0 to 4, its shuffled copy and the tidy form. The example of note 19. ---------- */
const X0 = [[1, 0, 2, 3], [0, 1, 4, 2]];
const FIRST_MASK = { pi: [2, 0, 3, 1], beta: [2, 1, 3, 4] };      // the shuffle of Example 7.3 in the paper of note 19
const m5 = (v: number) => ((v % 5) + 5) % 5;
const INV5 = [0, 1, 3, 2, 4];
/** The tidy form (reduced row echelon form): the same table for every way of writing one code. */
const tidy = (rows: number[][]) => {
  const m = rows.map(r => r.map(m5));
  let r = 0;
  for (let c = 0; c < m[0].length && r < m.length; c++) {
    const p = m.findIndex((row, i) => i >= r && row[c] !== 0);
    if (p < 0) continue;
    [m[r], m[p]] = [m[p], m[r]];
    const iv = INV5[m[r][c]];
    m[r] = m[r].map(v => m5(v * iv));
    for (let i = 0; i < m.length; i++) if (i !== r && m[i][c]) { const f = m[i][c]; m[i] = m[i].map((v, j) => m5(v - f * m[r][j])); }
    r++;
  }
  return m;
};
/** New column j is old column pi[j], multiplied by beta[j]. */
const shuffleCode = (rows: number[][], pi: number[], beta: number[]) => rows.map(row => pi.map((pj, j) => m5(beta[j] * row[pj])));
const MASKS = orders(4).flatMap(pi => Array.from({ length: 256 }, (_, k) => ({ pi, beta: [0, 2, 4, 6].map(s => 1 + ((k >> s) & 3)) })));
const dealMask = (seed: number) => { if (!seed) return FIRST_MASK; const next = numbers(seed * 7 + 3); return { pi: mixedOrder(4, next), beta: [0, 1, 2, 3].map(() => 1 + Math.floor(next() * 4)) }; };
const flat = (m: number[][]) => m.map(r => r.join(" ")).join(" and ");
const CODE_SAYS: string[] = [
  "Top: a code with 2 rows and 4 columns, written with the numbers 0 to 4. Middle: the columns moved and multiplied. Bottom: the tidy form, which is what gets published.",
  "The lines show where each column went and what it was multiplied by. The tidy form at the bottom no longer shows it.",
  "Your browser tried all 6,144 shuffles: 32 of them work, because a code this small has symmetries. For long codes nobody knows a quick way.",
];
const TABLE_NAMES = ["The code", "Shuffled", "Tidied up"];

function ShuffledCode() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [seed, setSeed] = useState(0);
  const [lines, setLines] = useState(false);
  const [tried, setTried] = useState<number | null>(null);
  const { pi, beta } = useMemo(() => dealMask(seed), [seed]);
  const raw = shuffleCode(X0, pi, beta), tidied = tidy(raw), cat = t.dataviz.categorical;
  const tryAll = () => { const goal = flat(tidied); setTried(MASKS.filter(m => flat(tidy(shuffleCode(X0, m.pi, m.beta))) === goal).length); };
  const vw = tight ? W : Math.min(520, Math.round(W * 0.56)), lw = tight ? 78 : 120, cw = Math.min(56, (vw - lw - 16) / 4), ch = 34;
  const x0 = lw + (vw - lw - 4 * cw) / 2, ys = [24, 166, 300], vh = 376, cx = (j: number) => x0 + j * cw + cw / 2;
  const at = tried !== null ? 2 : lines ? 1 : 0;
  const label = { fontFamily: t.font.family, fontSize: 13, fontWeight: 650 };
  const table = (m: number[][], y: number, fill: string) => m.map((row, r) => row.map((v, j) => (
    <g key={`${y}-${r}-${j}`}>
      <rect x={x0 + j * cw + 2} y={y + r * ch + 2} width={cw - 4} height={ch - 4} rx={5} fill={fill} />
      <text x={cx(j)} y={y + r * ch + 23} textAnchor="middle" fill={t.text.primary} style={{ fontFamily: t.font.mono, fontSize: 17, fontWeight: 650 }}>{v}</text>
    </g>
  )));
  const arrow = (y1: number, y2: number, text: string) => (
    <g>
      <line x1={x0 + 2 * cw} y1={y1 + 6} x2={x0 + 2 * cw} y2={y2 - 10} stroke={t.text.secondary} strokeWidth={2} />
      <path d={`M${x0 + 2 * cw - 6},${y2 - 14} l6,8 l6,-8`} fill="none" stroke={t.text.secondary} strokeWidth={2} />
      <text x={x0 + 2 * cw + 12} y={(y1 + y2) / 2 + 4} fill={t.text.secondary} style={{ ...label, fontWeight: 400 }}>{text}</text>
    </g>
  );
  return (
    <div ref={box}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 36px", alignItems: "flex-start" }}>
        <svg viewBox={`0 0 ${vw} ${vh}`} style={{ display: "block", width: vw, maxWidth: "100%", flex: "none" }} role="img" aria-label={`A code with the rows ${flat(X0)}. Shuffled, its rows become ${flat(raw)}, and in tidy form ${flat(tidied)}.`}>
          {TABLE_NAMES.map((name, i) => <text key={name} x={0} y={ys[i] + ch + 5} fill={t.text.primary} style={label}>{tight ? name.replace(" up", "") : name}</text>)}
          {[0, 1, 2, 3].map(j => <text key={j} x={cx(j)} y={ys[0] - 8} textAnchor="middle" fill={t.text.tertiary} style={{ fontFamily: t.font.family, fontSize: 12 }}>{j + 1}</text>)}
          {table(X0, ys[0], t.fill.secondary)}
          {lines ? pi.map((from, j) => (
            <g key={j}>
              <line x1={cx(from)} y1={ys[0] + 2 * ch + 2} x2={cx(j)} y2={ys[1] - 22} stroke={cat[2]} strokeWidth={2.5} />
              <text x={cx(j)} y={ys[1] - 8} textAnchor="middle" fill={t.text.primary} style={{ ...label, fontSize: 12 }}>{`×${beta[j]}`}</text>
            </g>
          )) : arrow(ys[0] + 2 * ch, ys[1], tight ? "shuffle" : "shuffle and multiply")}
          {table(raw, ys[1], t.fill.accentSubtle)}
          {arrow(ys[1] + 2 * ch, ys[2], "tidy up")}
          {table(tidied, ys[2], t.fill.secondary)}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: "1 1 220px", minWidth: "min(280px, 100%)" }}>
          <Reading value="6,144" label="Possible shuffles of 4 columns" />
          <Reading value={tried === null ? "not tried yet" : num(tried)} label="Shuffles that give this copy" />
          <Reading value="1,027 digits long" label="Shuffles of 252 columns, as in the LESS signatures" />
        </div>
      </div>
      <StableCaption index={at} items={CODE_SAYS} />
      <div style={{ display: "flex", gap: "8px 16px", flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <Button label="Try every shuffle" variant={tried === null ? "primary" : undefined} disabled={tried !== null} onClick={tryAll} />
        <Button label="New shuffle" variant={tried === null ? undefined : "primary"} onClick={() => { setSeed(s => s + 1); setTried(null); }} />
        <Toggle label="Show where each column went" value={lines} onChange={setLines} />
      </div>
    </div>
  );
}

/* ---------- Bob's plans on a staircase, counted from the rules of note 19 ---------- */
type Mark = { g: number; kind: "stop" | "relay" | "look" };
/** Where each plan of weight one ends, and its guess, when Alice's bit is a. Weights as in the paper's Figure 3. */
const planCells = (L: number, a: number) => {
  const cells: Mark[][] = Array.from({ length: L + 1 }, () => []);
  for (let j = 0; j <= L; j++) for (let i = 0; i < (j === 0 || j === L ? 1 : 2); i++) cells[j].push({ g: 1, kind: "stop" });
  for (let j = 1; j <= L; j++) { const end = a ? j : j - 1; cells[end].push({ g: 0, kind: "relay" }, { g: 0, kind: "relay" }); }
  cells[L].push({ g: a, kind: "look" });
  return cells;
};
const STEP_CHOICES = [{ value: "2", label: "2 steps" }, { value: "3", label: "3 steps" }, { value: "4", label: "4 steps" }];
const PLAN_VIEWS: { value: string; label: string; say: string }[] = [
  { value: "eve", label: "What Eve sees", say: "Below the top Eve may know Alice's bit, but there Bob is right only half the time, so it does not help her. At the top he is right 3 times in 4. There only Alice knows the bit, and half of his guesses are 1s." },
  { value: "stop", label: "Stops", say: "Bob sends his own stairs down to some level, then only copies of the top, and guesses 1. Where such a run ends does not depend on Alice's bit." },
  { value: "relay", label: "Relays", say: "Bob sends Alice's last answer back, shuffled again, and guesses 0. If her bit is 1, the run ends one step lower and he is wrong. If it is 0, the run ends higher and he is right." },
  { value: "look", label: "Looks", say: "Bob goes all the way down and reads the zeros there, so he is always right. Eve reads them too, but the wrong guesses of other runs down there balance his right ones." },
];
const levelName = (j: number, L: number) => (j === 0 ? "top" : j === L ? "bottom" : `${j} down`);
const GUESS = 38;                           // room for one circle

function NinePlans() {
  const t = useGrokTheme();
  const { box, w, tight } = useRoom();
  const [steps, setSteps] = useState("2");
  const [view, setView] = useState("eve");
  const L = Number(steps), cells = [planCells(L, 1), planCells(L, 0)], bits = [1, 0], eve = view === "eve", color = t.dataviz.categorical[2];
  // a row for each level, with the top of the stairs at the top; a column for each value of Alice's bit
  const W = Math.min(w, 600), head = tight ? 60 : 84, gap = 8, top = 30, cw = (W - head - 2 * gap) / 2;
  const across = Math.min(4, Math.max(1, Math.floor((cw - 6) / GUESS))), room = Math.ceil(4 / across) * GUESS, chh = room + 34, H = top + (L + 1) * (chh + gap);
  const cellAt = (c: number, j: number) => ({ x: head + gap + c * (cw + gap), y: top + j * (chh + gap) });
  const label = { fontFamily: t.font.family, fontSize: 13, fontWeight: 650 };
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: "10px 18px", flexWrap: "wrap" }}>
        <Segmented options={PLAN_VIEWS.map(v => ({ value: v.value, label: v.label }))} value={view} onChange={setView} />
        <Segmented options={STEP_CHOICES} value={steps} onChange={setSteps} />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 40px", alignItems: "center", marginTop: 14 }}>
        <svg viewBox={`0 0 ${W} ${H}`} style={{ display: "block", width: W, maxWidth: "100%", flex: "none" }} role="img" aria-label={`Bob's plans on a staircase of ${L} steps, sorted by where each run ends and by Alice's bit. For either value of her bit, ${2 * L + 1} of the ${4 * L + 1} guesses are right.`}>
          {bits.map((bit, c) => <text key={bit} x={cellAt(c, 0).x + cw / 2} y={18} textAnchor="middle" fill={t.text.primary} style={label}>{tight ? `Alice's bit ${bit}` : `Alice's bit is ${bit}`}</text>)}
          {Array.from({ length: L + 1 }, (_, j) => <text key={`l${j}`} x={0} y={cellAt(0, j).y + chh / 2 + 5} fill={t.text.primary} style={label}>{levelName(j, L)}</text>)}
          {cells.map((levels, c) => levels.map((marks, j) => {
            const at = cellAt(c, j), lines = Math.ceil(marks.length / across), right = marks.filter(m => m.g === bits[c]).length;
            return (
              <g key={`${c}-${j}`}>
                <rect x={at.x} y={at.y} width={cw} height={chh} rx={10} fill={t.fill.secondary} />
                {marks.map((m, i) => {
                  const line = Math.floor(i / across), inLine = Math.min(across, marks.length - line * across), ok = m.g === bits[c];
                  const x = at.x + cw / 2 + (i % across - (inLine - 1) / 2) * GUESS, y = at.y + 8 + room / 2 + (line - (lines - 1) / 2) * GUESS;
                  return <g key={i} opacity={eve || m.kind === view ? 1 : 0.2} style={{ transition: "opacity .4s" }}><circle cx={x} cy={y} r={15} fill={ok ? color : t.bg.base} stroke={ok ? color : t.text.secondary} strokeWidth={2} /><text x={x} y={y + 5} textAnchor="middle" fill={ok ? INK : t.text.primary} style={{ fontFamily: t.font.mono, fontSize: 15, fontWeight: 700 }}>{m.g}</text></g>;
                })}
                {eve && <text x={at.x + cw / 2} y={at.y + chh - 9} textAnchor="middle" fill={t.text.primary} style={{ ...label, fontSize: 12, fontWeight: 500 }}>{`${right} of ${marks.length} right`}</text>}
              </g>
            );
          }))}
          {eve && <rect x={cellAt(0, 0).x - 4} y={cellAt(0, 0).y - 4} width={2 * cw + gap + 7} height={chh + 8} rx={13} fill="none" stroke={t.text.danger} strokeWidth={2} strokeDasharray="7 5" />}
        </svg>
        <div style={{ display: "flex", flexDirection: tight ? "row" : "column", flexWrap: "wrap", gap: tight ? "10px 28px" : 16, flex: "1 1 200px" }}>
          <Reading value="3 of 4" label="Right guesses at the top" />
          <Reading value="half" label="Right guesses below the top" />
          <Reading value={`${2 * L + 1} of ${4 * L + 1}`} label="Right guesses in all, for either bit" color={color} />
        </div>
      </div>
      <Legend items={[{ color, text: "Bob guesses right" }, { color: t.text.secondary, text: "Bob guesses wrong", outline: "solid" }, { color: t.text.danger, text: "Eve cannot tell these two boxes apart", outline: "dashed", show: eve }]} />
      <StableCaption index={PLAN_VIEWS.findIndex(v => v.value === view)} items={PLAN_VIEWS.map(v => v.say)} />
    </div>
  );
}

/* ---------- Two stories with the same numbers. Numbers wrap around at 37, as in note 26. ---------- */
const m37 = (v: number) => ((v % 37) + 37) % 37;
const half = (v: number) => m37(v * 19);                      // 2 x 19 = 38, one more than 37
const fromAlice = (first: number, add: number, last: number) => [first, m37(first + add), m37(add - half(last)), m37(add + half(last)), last];
const fromBob = (c: number, mine: number, last: number) => { const v = half(m37(c - mine - half(last))); return [v, m37(c - v), mine, m37(mine + last), last]; };
/** What each party does in each story, read back from the five numbers alone. */
const aliceStory = (n: number[]) => { const add = m37(n[1] - n[0]); return [`new box with ${n[0]}`, `adds ${add}`, `takes away ${m37(n[0] + half(n[4]))}`, `flips sign, adds ${m37(2 * add)}`, `new box with ${n[4]}`]; };
const bobStory = (n: number[]) => [`a blank box`, `flips sign, adds ${m37(n[1] + n[0])}`, `new box with ${n[2]}`, `adds ${n[4]}`, `takes away ${n[2]}`];
const tale = (k: number) => {
  const next = numbers(2600 + k * 13), truth = next() < 0.5 ? "alice" : "bob";
  if (k === 0) return { truth, n: [7, 12, 2, 8, 6] };            // the example in the paper of note 26
  const r = () => Math.floor(next() * 37);
  return { truth, n: truth === "alice" ? fromAlice(r(), r(), r()) : fromBob(r(), r(), r()) };
};
const SENDERS = ["Alice", "Bob", "Alice", "Bob", "Alice"];
const TALE_SAYS: string[] = [
  "Eve sees every number, but not where each box came from. Who chose the last number? Make a guess.",
  "Right this time. But both stories fit these numbers exactly, so it was a coin toss. (A blank box holds nothing and passes for any number.)",
  "Wrong this time. Both stories fit these numbers exactly, so nothing could have told you. (A blank box holds nothing and passes for any number.)",
];
const STORY_HEADS = ["In Alice's story", "In Bob's story"];

function TwoStories() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [k, setK] = useState(0);
  const [guess, setGuess] = useState<string | null>(null);
  const [score, setScore] = useState({ right: 0, tries: 0 });
  const { truth, n } = useMemo(() => tale(k), [k]);
  const cat = t.dataviz.categorical, says = [aliceStory(n), bobStory(n)], shown = guess !== null;
  const pick = (who: string) => { setGuess(who); setScore(s => ({ right: s.right + (who === truth ? 1 : 0), tries: s.tries + 1 })); };
  const rowH = tight ? 58 : 50, top = tight ? 58 : 44, bw = 56, sx = tight ? 112 : 150, H = top + 5 * rowH + 8;
  const colW = tight ? W - sx : (W - sx) / 2;
  const label = { fontFamily: t.font.family, fontSize: 13, fontWeight: 650 };
  const real = truth === "alice" ? 0 : 1;
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`Five boxes, sent in turn by Alice and Bob, holding ${n.join(", ")}.${shown ? ` Both stories fit these numbers. This time it was ${truth === "alice" ? "Alice's" : "Bob's"} story.` : ""}`}>
        {STORY_HEADS.map((h, s) => {
          const x = tight ? sx : sx + s * colW, y = tight ? 18 + s * 20 : 22;
          return <g key={h}><rect x={x} y={y - 11} width={12} height={12} rx={3} fill={cat[s]} /><text x={x + 18} y={y} fill={t.text.primary} style={label}>{shown && s === real ? `${h}${tight ? " (true)" : ": what happened"}` : h}</text></g>;
        })}
        {n.map((v, i) => {
          const y = top + i * rowH;
          return (
            <g key={i}>
              <text x={0} y={y + rowH / 2 + 4} fill={cat[SENDERS[i] === "Alice" ? 0 : 1]} style={label}>{SENDERS[i]}</text>
              <rect x={tight ? 44 : 60} y={y + 6} width={bw} height={rowH - 12} rx={8} fill={t.fill.secondary} stroke={i === 4 ? t.text.primary : t.border.strong} strokeWidth={i === 4 ? 2.5 : 1.5} />
              <text x={(tight ? 44 : 60) + bw / 2} y={y + rowH / 2 + 6} textAnchor="middle" fill={t.text.primary} style={{ fontFamily: t.font.mono, fontSize: 18, fontWeight: 700 }}>{v}</text>
              {[0, 1].map(s => {
                const x = tight ? sx : sx + s * colW, ty = tight ? y + 22 + s * 20 : y + rowH / 2 + 5;
                return <text key={s} x={x + (tight ? 0 : 18)} y={ty} fill={shown ? t.text.primary : t.text.tertiary} opacity={shown && s !== real ? 0.75 : 1} style={{ fontFamily: t.font.family, fontSize: tight ? 12 : 14, fontWeight: shown && s === real ? 650 : 400 }}>{shown ? says[s][i] : "?"}</text>;
              })}
            </g>
          );
        })}
      </svg>
      <StableCaption index={!shown ? 0 : guess === truth ? 1 : 2} items={TALE_SAYS} />
      <div style={{ display: "flex", gap: "8px 28px", flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button label="Alice chose it" variant={shown ? undefined : "primary"} disabled={shown} onClick={() => pick("alice")} />
          <Button label="Bob chose it" variant={shown ? undefined : "primary"} disabled={shown} onClick={() => pick("bob")} />
          <Button label="Another conversation" variant={shown ? "primary" : undefined} disabled={!shown} onClick={() => { setK(k + 1); setGuess(null); }} />
        </div>
        <Reading value={score.tries ? `${score.right} of ${score.tries}` : "none yet"} label="Your right guesses" />
      </div>
    </div>
  );
}

/* ---------- 321 GB against about 2 kB, drawn to scale one zoom at a time ---------- */
const ZOOM: { tiles: number; whole: string; tile: string; say: string }[] = [
  { tiles: 1, whole: "2,272 bytes", tile: "one ML-KEM exchange", say: "One square: what ML-KEM-768 sends to agree on a key, as browsers do today. 2,272 bytes, about 2 kB." },
  { tiles: 949, whole: "about 2.2 MB", tile: "2,272 bytes", say: "Zoom out: the colored square is now that whole exchange. An average eKEX message, about 2.2 MB, holds 949 of them." },
  { tiles: 244, whole: "about 526 MB", tile: "about 2.2 MB", say: "Zoom out again: each square is one message. A conversation sends 244 of them, about 526 MB, for at most one key bit." },
  { tiles: 608, whole: "319.7 GB", tile: "about 526 MB", say: "Once more: each square is a whole conversation. A session runs 608 side by side, 319.7 GB in the note's run: about 141 million ML-KEM exchanges." },
];

const ZOOM_INSIDE = ["one ML-KEM exchange", "2,272 bytes"];

function Zoom() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(ZOOM.length, 6);
  const g = useGrow(k, 1100), cat = t.dataviz.categorical, z = ZOOM[k];
  const side = tight ? W - 56 : Math.min(360, Math.round(W * 0.42)), cols = Math.ceil(Math.sqrt(z.tiles)), full = Math.floor(z.tiles / cols), rest = z.tiles % cols;
  const c = side / cols, inset = c > 5 ? c * 0.12 : 0, first = side + (c - side) * g, pad = 24, ring = Math.min(30, Math.max(c * 1.6, 12));
  return (
    <div ref={box}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px 40px", alignItems: "center" }}>
        <svg viewBox={`${-pad} ${-pad} ${side + 2 * pad} ${side + 2 * pad}`} style={{ display: "block", width: side + 2 * pad, maxWidth: "100%", flex: "none" }} role="img" aria-label={`${z.whole}, drawn as ${z.tiles === 1 ? "one square" : `${num(z.tiles)} squares of ${z.tile} each`}.`}>
          <defs><pattern id="zoom26" width={c} height={c} patternUnits="userSpaceOnUse"><rect x={inset} y={inset} width={c - 2 * inset} height={c - 2 * inset} rx={inset} fill={cat[1]} /></pattern></defs>
          {z.tiles > 1 && <g opacity={g}>
            <rect width={cols * c} height={full * c} fill="url(#zoom26)" />
            {rest > 0 && <rect y={full * c} width={rest * c} height={c} fill="url(#zoom26)" />}
          </g>}
          <rect x={z.tiles > 1 ? inset : 0} y={z.tiles > 1 ? inset : 0} width={Math.max(2, (z.tiles > 1 ? first : side) - (z.tiles > 1 ? 2 * inset : 0))} height={Math.max(2, (z.tiles > 1 ? first : side) - (z.tiles > 1 ? 2 * inset : 0))} rx={z.tiles > 1 ? inset : 10} fill={cat[0]} />
          {z.tiles === 1 && ZOOM_INSIDE.map((line, i) => <text key={line} x={side / 2} y={side / 2 + (i ? 22 : -6)} textAnchor="middle" fill={INK} style={{ fontFamily: t.font.family, fontSize: i ? 15 : 18, fontWeight: 650 }}>{line}</text>)}
          {z.tiles > 1 && <circle cx={c / 2} cy={c / 2} r={ring} fill="none" stroke={t.text.primary} strokeWidth={2.5} opacity={g} />}
        </svg>
        <div style={{ display: "flex", flexDirection: tight ? "row" : "column", flexWrap: "wrap", gap: tight ? "10px 28px" : 18, flex: "1 1 200px" }}>
          <Reading value={z.whole} label="The whole picture" />
          <Reading value={z.tiles === 1 ? "1" : num(z.tiles)} label="Squares in it" color={cat[1]} />
          <Reading value={z.tile} label="The colored square" color={cat[0]} />
        </div>
      </div>
      {bar}
      <StableCaption index={k} items={ZOOM.map(s => s.say)} />
    </div>
  );
}

const P = "#/page/";
const NOTE = (folder: string) => `${NOTES_REPO}/blob/${NOTES_COMMIT}/notes/${folder}/README.md`;

export default function PassingAScrambledCode() {
  return (
    <Page title="Notes 5 · Passing a scrambled code back and forth" width="wide" summary="Diffie-Hellman needs two secret steps that give the same result in either order. Three of the crypto-notes claim that strangers can agree on a key without that, from shuffled codes and a long conversation. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>When your browser opens a secure connection, it agrees on a fresh key with the server while anyone may listen. Diffie-Hellman, the classic way, works because two secret steps give the same result in either order. Only some problems offer steps like that, and a large quantum computer would break the ones in use today (CS 2).</Text>
        <Text>Between them, three notes claim a key exchange built on a plainer problem: given a table of numbers and a copy with shuffled columns, find the shuffle. It is appealing because it gives an attacker so little to work with.</Text>
        <Text>But two shuffles usually give another result in the other order, so the notes use a long conversation instead. One version has run, at about 321 GB per key against about 2 kB for ML-KEM. The notes change nothing for your certificates.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Key exchange", "Two strangers agree on a secret key while everybody listens."],
            ["Code", "Here an error-correcting code: a table of numbers, and every row that can be built from its rows. Not program code."],
            ["Shuffle", "Moving the columns of a table to new places. Here each column is also multiplied by a number."],
            ["In either order", "Two steps give the same result, whichever comes first. Adding numbers works like this."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Diffie-Hellman, ECDHE and the paint picture: CS 1.",
              "ML-KEM, and HQC, a standard in the making that is also built on codes: CS 18.",
              "Hard problems and reductions: Notes 2. Minicrypt and sealed boxes: Notes 3. Trapdoors: Notes 4.",
            ]} />
            <Fold title="Edge case: two names that mislead" level={3}>
              <Text>SPECK here is a signature design built on shuffled codes, not Speck, the block cipher that the NSA published in 2013. LESS is a signature design too. Neither is a standard.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Diffie-Hellman needs steps that can swap places">
        <Text>In Diffie-Hellman, Alice and Bob each apply a secret step to a public starting value and send the result. Then each applies their own step to what the other sent. They meet at the same value because the two steps give the same result in either order. Does every kind of step do that?</Text>
        <OrderMatters />
        <Fold title="How it works" hint="why adding is not enough">
          <Text>Adding is a poor secret step, because anyone can subtract. Diffie-Hellman raises a number to a secret power and keeps the remainder. Nobody has published a quick way to undo that on an ordinary computer. Your browser really shuffles the cards, and counts all 14,400 pairs on request.</Text>
          <Fold title="Technical detail" level={2} hint="steps as a group">
            <Text>Steps that can be combined and undone form a group, and a group working on objects is a group action. Diffie-Hellman needs an action whose steps commute: their order never matters. The shuffles of a code's columns form an action too, but almost no two of them commute.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Shuffles that move different columns do commute. A key exchange of 2021 gave each side half of the columns; the untouched half was soon shown to leak the secret.",
                "Duong, Qiao and Zhang replace the swapping by a longer rule that shuffles obey often enough. They need an assumption about the whole conversation, which note 19 avoids.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Shuffle a code, then try to find the shuffle">
        <Text>An error-correcting code is a table of numbers with a rule: every row that can be built from its rows, by adding and multiplying them, belongs to the code. Codes like this protect the data on DVDs and in QR codes.</Text>
        <Text>Shuffle the columns, multiply each by a number, and write both codes in the same tidy form. Finding the shuffle from the two tables is the code equivalence problem, studied since 1982. Can you still see the shuffle in this tiny code?</Text>
        <ShuffledCode />
        <Fold title="How it works" hint="the tidy form">
          <Text>Adding or multiplying rows changes how the table looks, not which rows belong to the code. The tidy form uses that freedom to start with 1 0 and 0 1. It comes out the same however the code was made, so it shows nothing of the shuffle. The numbers wrap around at 5: only the remainder after dividing by 5 is kept.</Text>
          <Fold title="Technical detail" level={2} hint="why it is believed hard">
            <Text>When the numbers wrap around at 5 or more and each column has a multiplier, every method known takes exponential time: each extra column multiplies the work. The best attacks hunt for rare rows with many zeros in both codes and match them up. By note 46's count, a recent attack on the smallest LESS keys, with 252 columns, takes about 2¹²⁰ steps.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Without the multipliers, most codes are easy: Nicolas Sendrier's method of 2000 finds the shuffle. The eKEX design uses plain shuffles only on a special kind of code with no fast method known.",
                "LESS was built on this problem in 2020. NIST passed it over in May 2026: its public keys are large, and an attack of 2025 cut the cost of breaking it by 12 to 24 bits.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Pass the code back and forth">
        <Text>Note 19 uses a conversation instead. Bob publishes a staircase of codes: random at the top, one small change per step, and a column of zeros at the bottom. A shuffle disguises the top, but no shuffle can hide a column of zeros.</Text>
        <Text>For each run Alice picks a new secret bit. If it is 1, she takes each shuffled code from Bob one step down, by trying every small change. If it is 0, she sends back shuffled copies of the top. Up there the two answers look alike. At the bottom the zeros give her bit away, to Bob and to Eve alike.</Text>
        <Text>So her bit cannot be the secret, but Bob's guess at it can. He never knows more about the bit than Eve does. Still, he is right a little more often than wrong, so Alice can predict his guess a little, and Eve cannot. In the drawing, each circle is one of his plans. It sits where the run ends, with his guess inside.</Text>
        <NinePlans />
        <Fold title="How it works" hint="stop, relay, look">
          <Text>In each run Bob picks one of his plans by chance, and nobody can see which. In a stop he sends his own stairs and guesses 1. In a relay he sends Alice's last answer back and guesses 0. If her bit is 1, that ends the run one step lower, with a wrong guess. If it is 0, the run ends higher, with a right one.</Text>
          <Text>So wrong guesses sink and right ones rise, although Bob guesses blind. Now and then he takes a look at the bottom, and is right for certain.</Text>
          <Text>One run says little, so they do a great many. Bob picks one key bit and announces for every run whether his guess equals it. Alice can predict his guesses a little, so the majority shows her the key bit. To Eve the announcements are coin tosses.</Text>
          <Fold title="Technical detail" level={2} hint="how Alice steps down blind">
            <Text>A small change takes a multiple of one column away from another. Alice cannot see where the columns went, so she makes every such change, shuffles each result and sends them all in a fixed order. That is 81 codes in the paper's toy, and about 46 million at its example size. Bob knows his shuffle, so he knows which place in the list holds the next stair. A code shuffled twice looks exactly like one shuffled once, so a relay leaves no trace.</Text>
            <Text>The drawing counts Bob's plans from the note's rules. It leaves out the codes, and a plan that the paper adds, in which he just tosses a coin.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "It is not public-key encryption, since Bob cannot send all his codes at once. Whether a few messages could do is open.",
                "Bob's lead is tiny. On 300 steps his guess matches Alice's bit about 50.04% of the time, so a session needs a great many runs.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Who chose the number?">
        <Text>eKEX, the design of note 26, keeps a different secret. Picture boxes, each holding a number. Whoever holds a box can add to its number or flip its sign without opening it. Eve is even told every number, but cannot tell a new box from one sent back.</Text>
        <Text>Alice and Bob make the same numbers fit two stories. In Alice's story she chose the last number, in Bob's story he did. Which story is true is one secret bit. Play Eve.</Text>
        <TwoStories />
        <Fold title="How it works" hint="two stories, one set of numbers">
          <Text>In every conversation the last number is the difference of the two before it. In the first one that is 8 minus 2. In Bob's story this comes by itself: he adds 6, Alice takes her own 2 away, and his 6 is left. In Alice's story the last box is new, so she has to arrange it. She takes away 10 beforehand, so that Bob's next step moves the box by exactly 6.</Text>
          <Text>The numbers wrap around at 37, like the hours on a clock. In both stories Alice's three numbers are random and Bob's two follow from them the same way, so no guess beats a coin toss. Your browser computes both stories, with ideal boxes.</Text>
          <Text>A real run lasts 121 rounds. Since the story is the secret, each side picks one by a coin toss, and a private test at the end drops the runs whose coins differ. A session runs 608 at once and hashes the bits of the rest into the key.</Text>
          <Fold title="Technical detail" level={2} hint="a box is a code">
            <Text>A real box is a random code plus one number for each of its rows. These come from a secret row of plus and minus ones, whose first few places carry the number. Before sending, a party shuffles the other columns and flips their signs at random.</Text>
            <Text>The codes are self-orthogonal: multiply any two rows place by place, add up, and you get zero. Later in a run this holds for their partner codes, the duals, instead. It keeps the problem hard without multipliers.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Bob's story starts with a blank box: a fake that holds nothing and passes for any number. Fakes pass only at the start, while the code has few rows for its length.",
                "Opening a box is much like learning with errors (Notes 7). The proof assumes nothing about it, but the note warns that a breakthrough in decoding could break the shuffle problem too.",
                "Eve only listens here. Like Diffie-Hellman, eKEX needs signed messages against someone who changes them.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="321 gigabytes for one key">
        <Text>eKEX has concrete parameters, and the note reports a whole session on one computer: 319.7 GB in 96 minutes, with 62 minutes of processor time for each side. The average is 321 GB, because now and then a session needs a second try.</Text>
        <Text>The proof sets the size. It lets each round add or remove only a few dozen columns, so a conversation takes 121 rounds of large messages. How big is that next to ML-KEM?</Text>
        <Zoom />
        <Fold title="How it works" hint="why the proof sets the size">
          <Text>The proof turns an Eve who can tell the stories apart into a program that finds the shuffle. For that it has to guess part of the secret shuffle: one guess for each column that a party leaves in place, and each guess multiplies the work. Meanwhile the code must change shape, so thousands of columns are added and removed, a few dozen per round.</Text>
          <Fold title="Technical detail" level={2} hint="how secure, and against whom">
            <Text>The note proves 128-bit security against a quantum eavesdropper who only listens, with the hash function treated as ideal. It assumes that finding the shuffle costs 2²⁹⁶ to 2⁶⁵⁹ steps, depending on the code size. The best attacks known cost more: where the gap is narrowest, a generously discounted estimate of the note's own attack is 2⁴⁰¹.</Text>
            <Text>For attackers with ordinary computer memory the proof covers less: 62 bits if quantum, 67 if not. That is a gap in the proof, and the note knows of no attack that uses it. Note 27 closes it, at 402 GB and by assuming that longer codes are harder still.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Merkle's puzzles (Notes 3), with as much data, would give about 71 bits against ordinary computers and 40 against quantum ones, by the note's count.",
                "Note 19's walk is far larger: 2⁷⁹ bytes for one key bit at its example size, about 600 billion one-terabyte drives.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Together the three notes claim this. If finding the shuffle of a random code is hard, strangers can agree on a key in public, with no trapdoor and no steps that work in either order. Earlier routes needed a stronger assumption, or messages made of quantum states.</Text>
        <Trust>All three main results have proofs that Lean accepts, and an outsider who ran the checks again reports that they pass. Note 19 and note 26 assume that the shuffle is hard to find, which nobody has proved. Note 26 also treats its hash function as ideal. The attack costs, the size estimates of note 19 and note 46 and the measured run are not part of the checked proofs. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="Key agreement from shuffled codes" hint="note 19">
          <Text>The note claims this, for numbers that wrap around at a fixed prime from 5 up. Suppose every circuit of reasonable size fails to find the shuffle of a random code at least once in 100 tries. Then two parties can agree on a key bit that no eavesdropper of reasonable size can guess, with no long-term secret.</Text>
          <Text>Its title, Walking Out of Minicrypt, uses a name that Notes 3 explains: if the note is right and the shuffle is hard to find, ours is not that world.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>A standard proof changes what Eve sees in small steps that nobody can notice, and adds them up. Here the parties play that sum out themselves, and the note calls this a walk. All levels below the top cancel, and at the top the shuffles hide Alice's bit. The same method gives Diffie-Hellman as the case of one step.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It is far too big to use, and it covers eavesdroppers with ordinary computers. Against quantum ones it needs a stronger assumption (note 48).",
                "It does not show that the shuffle is hard to find. A fast way to find it would break the walk, and LESS with it.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(19)]} />
        </Fold>
        <Fold title="eKEX: a key exchange with real sizes" hint="note 26">
          <Text>The note claims 128-bit security against a quantum eavesdropper who only listens, from the plain shuffle problem alone, for self-orthogonal codes over 37 numbers. The hash function counts as ideal here, and an attacker with ordinary computer memory is covered less well. The note also gives exact parameters, a program in Rust, an independent program that checks it, and a measured session.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>From one pair of codes the proof makes many with the same secret. It guesses where a few columns go, then changes those columns the same way in both codes, keeping every product of two rows. Averaged over these pairs, Eve's small edge reveals the shuffle column by column. Each further run then roughly halves her chances.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It is not meant for your browser, and its attack costs are heuristic estimates.",
                "Lean checks the proof and the size for an encoding of its own, not the Rust program, the run or the attacks.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(26)]} />
        </Fold>
        <Fold title="Telling is as hard as finding" hint="note 46">
          <Text>Note 19 needs a shuffled copy to look like an unrelated code, which sounds much bolder than a hard search. Note 46 claims it is not. Take a test of reasonable size that tells shuffled copies from unrelated codes slightly better than chance, for numbers that wrap around at a fixed prime from 5 up. It gives a program of reasonable size that finds the shuffle 99 times in 100, for codes longer by a fixed number of columns. Fixed, but above 10²⁸.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>To check whether two columns belong together, the proof deletes both and asks the test whether the rest still look related. The test works only on average, so the proof needs many codes with one secret. It guesses where two columns go and sorts the rows by their entries there into a small grid. Each line through the center gives a smaller pair of codes with the same secret.</Text>
            <Text>Earlier reductions, by Mazumder and by Biasse, Micheli, Prada and Waitkevich, needed a test that is always right.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "Nothing follows at practical sizes: at the smallest LESS keys the short proof makes at least 2¹⁷⁹ guesses, while a known attack takes about 2¹²⁰.",
                "It covers ordinary computers, not quantum ones.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(46)]} />
        </Fold>
        <Fold title="Was this not proved impossible?" hint="the rule of 1989">
          <Text>Only for the sealed boxes of Notes 3, which have nothing to do with the boxes of eKEX. Here a code shuffled by Bob, changed and shuffled by Alice, and shuffled again by Bob looks exactly like one that Bob shuffled alone. The answers of a sealed box cannot be moved and reshuffled like that.</Text>
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people whose ideas the three notes build on.</Text>
        <People people={PEOPLE} />
        <Fold title="Notes on an anonymous blackboard" hint="1983">
          <Text>Bowen Alpern and Fred Schneider, then both at Cornell, imagined a blackboard that anyone can read, but where nobody can see who posted what. Alice and Bob each post one random bit for every place of a future key. Where their bits are equal, the place is dropped. Where they differ, an eavesdropper sees a 0 and a 1 but not whose is whose.</Text>
          <Text>The authors doubted that it was practical. eKEX keeps their idea and lets shuffled codes play the blackboard.</Text>
        </Fold>
        <Fold title="A trapdoor hidden in a code" hint="1978">
          <Text>Robert McEliece took a code with a fast way to correct errors and disguised it, among other things by shuffling its columns. The disguised code is the public key. A sender adds deliberate errors, and only the owner, who knows the disguise, can take them out. A random code, as in these notes, has no such decoder to hide.</Text>
        </Fold>
        <Fold title="Where the name LESS comes from" hint="2020">
          <Text>LESS stands for Linear Equivalence Signature Scheme. Its first paper, by Jean-François Biasse, Giacomo Micheli, Edoardo Persichetti and Paolo Santini in 2020, was called LESS is More. NIST later found its signatures small, but its public keys large and the scheme slow.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Diffie-Hellman works because two secret steps give the same result in either order.",
          "Shuffling the columns of a code does not, and finding the shuffle is believed to be hard.",
          "Note 19 makes up for the order with a long conversation. The secret is Bob's guess at Alice's bit: Alice can predict it a little, and Eve cannot.",
          "eKEX, note 26, goes another way, and it has really run. The secret is who chose the last number, and one key costs about 321 GB.",
          "Note 46 claims that telling a shuffled copy from an unrelated code is as hard as finding the shuffle.",
          "All of it is about what is possible. The notes change nothing for your certificates.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Key exchange: Diffie-Hellman and ECDHE (with paint)", href: "#/lesson/1?s=" + "key-exchange-diffie-hellman-and-ecdhe" },
          { title: "CS 18 · Post-quantum cryptography (ML-KEM, and HQC built on codes)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "Notes 3 · Two strangers, one secret: Minicrypt and sealed boxes", href: "#/lesson/24?s=" + "could-anyone-do-better" },
          { title: "Notes 4 · Where does the trapdoor come from?", href: "#/lesson/25" },
          { title: "Notes 7 · Equations with mistakes in them", href: "#/lesson/28" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers and the people">
          <LinkCards links={[
            noteCard(19), noteCard(26), noteCard(46),
            { title: "Note 27 · eKEX against attackers with memory", site: "GitHub", href: NOTE("000027-ekex-against-memory-attackers") },
            { title: "Note 48 · Key agreement from tensor isomorphism", site: "GitHub", href: NOTE("000048-key-agreement-from-tensor-isomorphism") },
            { title: "Keyless cryptography (Alpern and Schneider, 1983)", site: "Cornell University", href: "https://www.cs.cornell.edu/fbs/publications/KeyExcKeylessOnLine.pdf" },
            { title: "LESS is More (2020)", site: "IACR ePrint", href: "https://eprint.iacr.org/2020/594" },
            { title: "SPECK, the signature design (2025)", site: "IACR ePrint", href: "https://eprint.iacr.org/2025/923" },
            { title: "Two Is All It Takes, the attack of 2025", site: "IACR ePrint", href: "https://eprint.iacr.org/2025/227" },
            { title: "Half of the columns give it away (2021)", site: "IACR ePrint", href: "https://eprint.iacr.org/2021/1653" },
            { title: "Diffie-Hellman from group laws (2025)", site: "IACR ePrint", href: "https://eprint.iacr.org/2025/1677" },
            { title: "Nine signatures advance to round 3 (May 2026)", site: "NIST", href: "https://www.nist.gov/news-events/news/2026/05/nine-candidates-advance-third-round-additional-digital-signatures-pqc" },
            { title: "NIST IR 8610, with the reasons for LESS", site: "NIST", href: "https://doi.org/10.6028/NIST.IR.8610" },
            { title: "Reed-Solomon codes on DVDs and in QR codes", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Reed%E2%80%93Solomon_error_correction" },
            { title: "McEliece cryptosystem", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/McEliece_cryptosystem" },
            { title: "ElGamal encryption", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/ElGamal_encryption" },
            { title: "Speck, the block cipher", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Speck_(cipher)" },
            { title: "The outside run of the Lean checks", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Taher Elgamal", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Taher_Elgamal" },
            { title: "Robert McEliece", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Robert_McEliece" },
            { title: "Russell Impagliazzo", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Russell_Impagliazzo" },
            { title: "Bowen Alpern", site: "UC San Diego", href: "https://cseweb.ucsd.edu/~carter/Micro/bowen.html" },
            { title: "Fred B. Schneider", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Fred_B._Schneider" },
          ]} />
        </Fold>
      </Section>

    </Page>
  );
}
