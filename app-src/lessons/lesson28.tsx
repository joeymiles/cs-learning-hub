// Lesson 28 in the code; Notes 7 on screen. Written from notes 21 and 55 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useMemo, useState, Fold } from "../kit";
import { FlowPlayer, Legend, People, Reading, Trust, num, useGrow, useRoom } from "../kit/figures";
import type { Actor, FlowStep, Person, Term } from "../kit/figures";
import { numbers } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Eugene Prange (1917 to 2006)", known: "American coding theorist at an Air Force research laboratory. The first to study cyclic codes, in 1957", here: "The guess-and-check of 1962, still the yardstick for note 21" },
  { name: "Michael Alekhnovich", known: "Built public-key encryption from random codes, in 2003", here: "ShannonKEM is that design, built at full size" },
  { name: "Claude Shannon (1916 to 2001)", known: "Founder of information theory. Proved that a one-time pad cannot be broken, published in 1949", here: "The shared bits form a noisy channel, the subject of a famous theorem of Shannon's from 1948" },
  { name: "Oded Regev", known: "Professor at New York University. Introduced learning with errors in 2005", here: "Note 55 measures its bridge against Regev's encryption" },
];

export const TERMS: Term[] = [
  ["Learning parity with noise (LPN)", "Equations on bits, a few of them wrong. Finding the bits behind them is believed to be hard."],
  ["Learning with errors (LWE)", "Linear equations, most of them slightly off. Finding the numbers behind them is believed to be hard."],
  ["Decoding a random code", "Finding which few columns of a public table of random bits were added up, given only their sum."],
  ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
  ["Elimination", "The school method for equations: combine them until each unknown stands alone."],
  ["Clock arithmetic", "Counting that starts again at 0 after the top number. On a 17-hour clock, 15 + 4 is 2."],
  ["ML-KEM", "The NIST standard (FIPS 203) for agreeing on a key that a quantum computer should not find."],
  ["HQC", "NIST's backup for ML-KEM, chosen in March 2025. It rests on codes with a public pattern."],
  ["Ideal hash (random oracle)", "An imaginary hash function whose answers are pure chance. Used to prove what a hash can do as a sealed box."],
  ["Assumption", "What a proof takes for granted, such as that a certain problem is hard."],
];

/* ---------- Eight secret bits and sixteen clues: elimination, then guess and check. Everything is computed. ---------- */
const BITS = 8, CLUES = 16, MOST = 3;
const POP = new Uint8Array(1 << CLUES);
for (let x = 1; x < POP.length; x++) POP[x] = POP[x >> 1] + (x & 1);
/** The clues a puzzle may use: two to five of the eight bits, so that each clue is short enough to read. */
const MASKS = Array.from({ length: 256 }, (_, m) => m).filter(m => POP[m] >= 2 && POP[m] <= 5);
const BASE = new Uint16Array(BITS), ORDER = new Uint8Array(CLUES), TRY_MASKS = new Uint8Array(CLUES), TRY_WORDS = new Uint16Array(256);
const ROW_M = new Uint8Array(BITS), ROW_V = new Uint8Array(BITS);
/** order: the clues in the order in which they turn wrong. words[s]: bit i is what clue i would say if the secret were s. */
type Puzzle = { secret: number; masks: number[]; order: number[]; words: Uint16Array };
/** off: bit i is set when clue i does not fit the answer. */
type Guess = { used: number[]; answer: number; off: number };

/** Puts the clue numbers 0 to 15 into ORDER, in a mixed order. */
function shuffle(next: () => number) {
  for (let i = 0; i < CLUES; i++) ORDER[i] = i;
  for (let i = CLUES - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)), x = ORDER[i]; ORDER[i] = ORDER[j]; ORDER[j] = x; }
}
/** A clue is a sum of bits, so the answers for the secret s are the answers for its single bits, added up. */
function fillWords(masks: ArrayLike<number>, words: Uint16Array) {
  BASE.fill(0);
  for (let i = 0; i < CLUES; i++) for (let b = 0; b < BITS; b++) if ((masks[i] >> b) & 1) BASE[b] |= 1 << i;
  for (let s = 1; s < 256; s++) { const low = s & -s; words[s] = words[s ^ low] ^ BASE[31 - Math.clz32(low)]; }
}
/** Drawn again until, even with three wrong clues, no other bits fit all but three. Then fewer wrong ones leave no doubt either. */
function makePuzzle(seed: number): Puzzle {
  const next = numbers(seed);
  for (;;) {
    const secret = Math.floor(next() * 256);
    for (let i = 0; i < CLUES; i++) TRY_MASKS[i] = MASKS[Math.floor(next() * MASKS.length)];
    shuffle(next);
    fillWords(TRY_MASKS, TRY_WORDS);
    let says = TRY_WORDS[secret], alone = true;
    for (let i = 0; i < MOST; i++) says ^= 1 << ORDER[i];
    for (let s = 0; s < 256 && alone; s++) if (s !== secret && POP[TRY_WORDS[s] ^ says] <= MOST) alone = false;
    if (alone) return { secret, masks: Array.from(TRY_MASKS), order: Array.from(ORDER), words: TRY_WORDS.slice() };
  }
}
/** What the clues say when the first t clues of the order are wrong: bit i for clue i. */
const saysOf = (p: Puzzle, t: number) => p.order.slice(0, t).reduce((w, i) => w ^ (1 << i), p.words[p.secret]);
/** One guess: the clues in a mixed order, each kept if it adds something new, until eight pin the bits down.
    Elimination keeps one row for each leading bit; the bits are then read off from the lowest up. */
function guess(p: Puzzle, says: number, next: () => number): Guess {
  ROW_M.fill(0); ROW_V.fill(0);
  const used: number[] = [];
  shuffle(next);
  for (let k = 0; k < CLUES && used.length < BITS; k++) {
    const i = ORDER[k];
    let m = p.masks[i], v = (says >> i) & 1;
    for (let b = BITS - 1; b >= 0 && m; b--) {
      if (!((m >> b) & 1)) continue;
      if (!ROW_M[b]) { ROW_M[b] = m; ROW_V[b] = v; used.push(i); break; }
      m ^= ROW_M[b]; v ^= ROW_V[b];
    }
  }
  let s = 0;
  for (let b = 0; b < BITS; b++) s |= (ROW_V[b] ^ (POP[ROW_M[b] & s] & 1)) << b;
  return { used: used.sort((a, b) => a - b), answer: s, off: p.words[s] ^ says };
}
const guessSeed = (round: number, t: number, tries: number) => round * 1000 + t * 100 + tries;
/** Guesses until one fits all but t clues. */
function triesFor(p: Puzzle, round: number, t: number) {
  const says = saysOf(p, t);
  let k = 0;
  while (POP[guess(p, says, numbers(guessSeed(round, t, k))).off] > t) k++;
  return k + 1;
}
/** The average number of guesses until an answer fits, over `count` puzzles, for 0 to 3 wrong clues. */
function averages(count: number) {
  const sum = [0, 0, 0, 0];
  for (let r = 1001; r <= 1000 + count; r++) { const p = makePuzzle(r * 97); for (let t = 0; t <= MOST; t++) sum[t] += triesFor(p, r, t); }
  return sum.map(x => x / count);
}
const PUZZLES = 150;
const bitsOf = (s: number) => Array.from({ length: BITS }, (_, b) => (s >> b) & 1).join(" ");
const listOf = (xs: number[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

const WRONG = [
  { id: "0", label: "No wrong clue" },
  { id: "1", label: "1 wrong" },
  { id: "2", label: "2 wrong" },
  { id: "3", label: "3 wrong" },
];
const HUNT: string[] = [
  "All sixteen clues are right. Press Guess: your browser picks eight clues that pin the bits down, solves them by elimination, and checks the answer against all sixteen.",
  "Now some clues are wrong, and nobody says which, only how many. Press Guess and see whether the answer fits the other clues.",
  "Elimination finds the bits at once, and they fit all sixteen clues. Now make some wrong.",
  "This answer misses more clues than are wrong, so the guess used a wrong clue. The method that worked before gives a wrong answer. Guess again.",
  "This answer misses no more clues than are wrong, so it is the secret, and the clues it misses are the wrong ones.",
];
const COUNTS = ["no wrong clue", "one wrong", "two wrong", "three wrong"];

function ClueHunt() {
  const t = useGrokTheme();
  const { box, w, tight } = useRoom();
  const [round, setRound] = useState(6), [wrong, setWrong] = useState(0), [tries, setTries] = useState(0), [last, setLast] = useState<Guess | null>(null);
  const p = useMemo(() => makePuzzle(round * 97), [round]), says = saysOf(p, wrong), avg = useMemo(() => averages(PUZZLES), []);
  const misses = last ? POP[last.off] : 0, fits = !!last && misses <= wrong, k = !last ? (wrong ? 1 : 0) : !fits ? 3 : wrong ? 4 : 2;
  const reset = () => { setTries(0); setLast(null); };
  const once = () => { setLast(guess(p, says, numbers(guessSeed(round, wrong, tries)))); setTries(tries + 1); };
  const untilFits = () => {
    let n = tries, g = guess(p, says, numbers(guessSeed(round, wrong, n)));
    while (POP[g.off] > wrong && n < tries + 500) { n++; g = guess(p, says, numbers(guessSeed(round, wrong, n))); }
    setLast(g); setTries(n + 1);
  };
  const cat = t.dataviz.categorical, font = { fontFamily: t.font.family } as const, small = { ...font, fontSize: 12.5, fill: t.text.secondary } as const;
  const W = tight ? w : Math.min(470, w - 300), numW = tight ? 24 : 34, cell = tight ? Math.min(19, Math.floor((W - numW - 104) / BITS)) : 24, saysW = tight ? 44 : 58;
  const x1 = numW, x2 = x1 + BITS * cell + 10, x3 = x2 + saysW, rowH = tight ? 21 : 24, top = 66, H = top + CLUES * rowH + 6;
  const mark = (i: number) => (!last ? "" : last.used.includes(i) ? "used" : (last.off >> i) & 1 ? (fits ? "wrong" : "misses") : "fits");
  const CW = tight ? w : 290, base = 128, unit = 118 / 9;
  return (
    <div ref={box}>
      <Segmented options={WRONG.map(x => ({ value: x.id, label: x.label }))} value={String(wrong)} onChange={v => { setWrong(Number(v)); reset(); }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: tight ? 14 : 30, alignItems: "flex-start", marginTop: 14 }}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} style={{ display: "block", flex: "0 0 auto", maxWidth: "100%" }} role="img" aria-label={`Sixteen clues about eight secret bits, ${wrong ? `${wrong} of them wrong` : `all ${CLUES} right`}.${last ? ` The last guess used clues ${listOf(last.used.map(i => i + 1))}, and its answer misses ${misses}.` : ""}`}>
          <text x={0} y={14} {...small}>{last ? (fits ? "the secret" : "this guess") : "the secret"}</text>
          {Array.from({ length: BITS }, (_, b) => {
            const bit = last ? (last.answer >> b) & 1 : -1;
            return (
              <g key={b}>
                <rect x={x1 + b * cell + 1.5} y={20} width={cell - 3} height={cell - 3} rx={4} fill={bit < 0 ? "none" : fits ? t.fill.successSubtle : t.fill.dangerSubtle} stroke={bit < 0 ? t.border.strong : fits ? t.text.success : t.text.danger} strokeWidth={1.5} />
                <text x={x1 + (b + 0.5) * cell} y={20 + cell / 2 + 3} textAnchor="middle" fontSize={13} fontWeight={650} fontFamily={t.font.mono} fill={bit < 0 ? t.text.tertiary : t.text.primary}>{bit < 0 ? "?" : bit}</text>
                <text x={x1 + (b + 0.5) * cell} y={top - 4} textAnchor="middle" {...small}>{b + 1}</text>
              </g>
            );
          })}
          <text x={x2} y={top - 4} {...small}>says</text>
          <text x={x3} y={top - 4} {...small}>{tight ? "check" : "checked"}</text>
          {p.masks.map((m, i) => {
            const y = top + i * rowH, what = mark(i), bad = what === "misses" || what === "wrong";
            return (
              <g key={i}>
                {what && <rect x={0} y={y + 1} width={W} height={rowH - 2} rx={5} fill={what === "used" ? t.fill.accentSubtle : bad ? t.fill.dangerSubtle : "none"} />}
                <text x={numW - 8} y={y + rowH / 2 + 4.5} textAnchor="end" {...small}>{i + 1}</text>
                {Array.from({ length: BITS }, (_, b) => <rect key={b} x={x1 + b * cell + 3} y={y + (rowH - cell + 6) / 2} width={cell - 6} height={cell - 6} rx={3} fill={(m >> b) & 1 ? cat[0] : "none"} stroke={(m >> b) & 1 ? "none" : t.border.default} strokeWidth={1} />)}
                <text x={x2} y={y + rowH / 2 + 4.5} fontSize={13} fill={t.text.primary} {...font}>{(says >> i) & 1 ? "odd" : "even"}</text>
                <text x={x3} y={y + rowH / 2 + 4.5} fontSize={13} fontWeight={what === "used" || bad ? 650 : 400} fill={what === "used" ? t.text.accent : bad ? t.text.danger : t.text.secondary} {...font}>{what}</text>
              </g>
            );
          })}
        </svg>
        <div style={{ flex: "1 1 240px", minWidth: "min(240px, 100%)", display: "flex", flexDirection: "column", gap: 16 }}>
          <div role="img" aria-label={last ? `Guesses so far: ${tries}. The last answer misses ${misses} clues, and ${wrong} are wrong.` : "No guess yet."} style={{ display: "flex", flexWrap: "wrap", gap: "12px 28px" }}>
            <Reading value={last ? String(tries) : "none yet"} label="Guesses" />
            <Reading value={last ? String(misses) : "none yet"} label="Clues the answer misses" color={last ? (fits ? t.text.success : t.text.danger) : undefined} />
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Button label="Guess" variant="primary" onClick={once} />
            <Button label="Guess until it fits" onClick={untilFits} />
            <Button label="New clues" onClick={() => { setRound(round + 1); reset(); }} />
          </div>
          <svg viewBox={`0 0 ${CW} ${base + 30}`} width={CW} style={{ display: "block", maxWidth: "100%" }} role="img" aria-label={`Average guesses until an answer fits, over ${PUZZLES} puzzles each: ${avg.map((a, i) => `${COUNTS[i]} ${a.toFixed(1)}`).join(", ")}.`}>
            <text x={0} y={13} {...small}>{`guesses on average, ${PUZZLES} puzzles each`}</text>
            {avg.map((a, i) => {
              const bw = (CW - 20) / 4, x = 10 + i * bw, h = a * unit;
              return (
                <g key={i}>
                  <rect x={x + bw * 0.2} y={base - h} width={bw * 0.6} height={h} rx={3} fill={i === wrong ? cat[1] : t.fill.secondary} stroke={cat[1]} strokeWidth={1.5} />
                  <text x={x + bw / 2} y={base - h - 6} textAnchor="middle" fontSize={13} fontWeight={650} fill={t.text.primary} {...font}>{a.toFixed(1)}</text>
                  <text x={x + bw / 2} y={base + 18} textAnchor="middle" {...small}>{`${i} wrong`}</text>
                </g>
              );
            })}
            <line x1={0} x2={CW} y1={base} y2={base} stroke={t.border.strong} />
          </svg>
        </div>
      </div>
      <Legend items={[{ color: cat[0], text: "a bit the clue counts" }, { color: t.fill.accentSubtle, text: "a clue this guess used" }, { color: t.fill.dangerSubtle, text: "a clue the answer does not fit", show: !!last && misses > 0 }]} />
      <StableCaption index={k} items={HUNT} />
    </div>
  );
}

/* ---------- Two kinds of mistakes, and what combining does to them. Both sides are computed exactly. ---------- */
const HOURS = 17;
const NUDGE = [1, 4, 6, 4, 1].map(x => x / 16);           // a nudge of -2, -1, 0, 1 or 2 hours
/** The chance that the sum of k nudges lands on each hour of the clock, with the true answer at hour 0. */
function spread(k: number) {
  let p = Array<number>(HOURS).fill(0);
  p[0] = 1;
  for (let j = 0; j < k; j++) {
    const q = Array<number>(HOURS).fill(0);
    p.forEach((x, h) => NUDGE.forEach((y, d) => { q[(h + d - 2 + HOURS) % HOURS] += x * y; }));
    p = q;
  }
  return p;
}
const wrongBit = (k: number) => (1 - (3 / 4) ** k) / 2;   // one clue in eight is wrong
const COMBINE: { k: number; label: string; detail: string }[] = [
  { k: 1, label: "1 equation", detail: "One equation as given. The bit is wrong one time in eight, and the number is at most two hours off." },
  { k: 2, label: "2", detail: "Two added together. The bit is now wrong when exactly one of the two was, and the nudges add up." },
  { k: 4, label: "4", detail: "Four added. Both kinds of mistakes spread." },
  { k: 8, label: "8", detail: "Eight added. The bit is close to a coin toss, and the number is spread over much of the clock." },
  { k: 16, label: "16", detail: "Sixteen added. The number could be almost anywhere on the clock." },
  { k: 32, label: "32", detail: "Thirty-two added. Neither says much any more. A real system has hundreds of unknowns, and elimination combines many more equations than this." },
];
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

function MistakesSpread() {
  const t = useGrokTheme();
  const { box, w, tight } = useRoom();
  const [k, setK] = useState(1);
  const at = Math.max(0, COMBINE.findIndex(c => c.k === k)), dist = useMemo(() => spread(k), [k]), bad = wrongBit(k), near = dist[0] + dist[1] + dist[HOURS - 1];
  const cat = t.dataviz.categorical, font = { fontFamily: t.font.family } as const, small = { ...font, fontSize: 12.5, fill: t.text.secondary } as const, move = `transform .7s ${t.motion.easing}`;
  const half = tight ? w : Math.floor((w - 40) / 2), bar = half - 20, R = Math.min(tight ? 104 : 116, half / 2 - 34), cx = half / 2, cy = R + 44, inner = R * 0.34;
  return (
    <div ref={box}>
      <div style={{ ...t.font.label, ...font, color: t.text.secondary, marginBottom: 6 }}>Equations combined</div>
      <Segmented options={COMBINE.map(c => ({ value: String(c.k), label: c.label }))} value={String(k)} onChange={v => setK(Number(v))} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 40, marginTop: 16, alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 280px", minWidth: "min(280px, 100%)" }}>
          <div style={{ ...font, fontSize: 15, fontWeight: 620, color: t.text.primary }}>Bits: one clue in eight is wrong</div>
          <svg viewBox={`0 0 ${half} 96`} width="100%" style={{ display: "block", marginTop: 8 }} role="img" aria-label={`After combining ${k} clues, the combined clue is wrong with chance ${pct(bad)}.`}>
            <rect x={10} y={30} width={bar} height={30} rx={6} fill={cat[0]} />
            <rect x={10} y={30} width={bar} height={30} rx={6} fill={cat[1]} style={{ transformBox: "fill-box", transformOrigin: "right", transform: `scaleX(${bad})`, transition: move }} />
            <line x1={10 + bar / 2} x2={10 + bar / 2} y1={22} y2={68} stroke={t.text.primary} strokeWidth={2} strokeDasharray="4 3" />
            <text x={10 + bar / 2} y={16} textAnchor="middle" {...small}>coin toss</text>
            <text x={14} y={84} fontSize={13} fill={t.text.primary} {...font}>{`right ${pct(1 - bad)}`}</text>
            <text x={10 + bar - 4} y={84} textAnchor="end" fontSize={13} fill={t.text.primary} {...font}>{`wrong ${pct(bad)}`}</text>
          </svg>
          <div role="img" aria-label={`The combined clue is wrong with chance ${pct(bad)}; a coin toss would be 50%.`} style={{ marginTop: 10 }}>
            <Reading value={pct(bad)} label="Chance the combined clue is wrong" color={cat[1]} />
          </div>
        </div>
        <div style={{ flex: "1 1 280px", minWidth: "min(280px, 100%)" }}>
          <div style={{ ...font, fontSize: 15, fontWeight: 620, color: t.text.primary }}>Numbers: small nudges on a 17-hour clock</div>
          <svg viewBox={`0 0 ${half} ${cy + R + 24}`} width="100%" style={{ display: "block", marginTop: 8 }} role="img" aria-label={`After combining ${k} equations, the combined answer lands within one hour of the truth with chance ${pct(near)}, and on the true hour with chance ${pct(dist[0])}.`}>
            <circle cx={cx} cy={cy} r={inner} fill="none" stroke={t.border.default} />
            {dist.map((q, h) => {
              const bw = Math.max(6, (2 * Math.PI * inner) / HOURS - 3), close = h === 0 || h === 1 || h === HOURS - 1;
              return (
                <g key={h} transform={`rotate(${(360 * h) / HOURS} ${cx} ${cy})`}>
                  <rect x={cx - bw / 2} y={cy - R} width={bw} height={R - inner} rx={2} fill={t.fill.secondary} />
                  <rect x={cx - bw / 2} y={cy - R} width={bw} height={R - inner} rx={2} fill={close ? cat[0] : cat[2]} style={{ transformBox: "fill-box", transformOrigin: "bottom", transform: `scaleY(${Math.min(1, q / 0.375)})`, transition: move }} />
                </g>
              );
            })}
            <text x={cx} y={cy - R - 10} textAnchor="middle" fontSize={13} fontWeight={620} fill={t.text.primary} {...font}>the true hour</text>
            <text x={cx} y={cy + 5} textAnchor="middle" {...small}>{`${HOURS} hours`}</text>
          </svg>
          <div role="img" aria-label={`Within one hour of the truth: ${pct(near)}. A blind guess would manage ${pct(3 / HOURS)}.`} style={{ display: "flex", flexWrap: "wrap", gap: "12px 28px", marginTop: 4 }}>
            <Reading value={pct(near)} label="Within one hour of the truth" color={cat[0]} />
            <Reading value={pct(3 / HOURS)} label="A blind guess" />
          </div>
          <Legend items={[{ color: cat[0], text: "within one hour of the truth" }, { color: cat[2], text: "further off" }]} />
        </div>
      </div>
      <StableCaption index={at} items={COMBINE.map(c => c.detail)} />
    </div>
  );
}

/* ---------- Alekhnovich's exchange at the sizes of ShannonKEM-1 ---------- */
const ACTORS: Actor[] = [
  { id: "a", label: "Alice", sub: "makes the key pair", tone: 0 },
  { id: "b", label: "Bob", sub: "locks a message", tone: 2 },
  { id: "e", label: "Eve", sub: "hears everything", tone: 1 },
];
const EXCHANGE: FlowStep[] = [
  { from: "a", to: "b", label: "Alice publishes 84 scrambled sums", heard: true, detail: "Each is like the odd-or-even column of the first puzzle: a few secret columns of a public random table, added up, with a few entries flipped. The 84 sums of 8 kB are her public key, 669 kB." },
  { from: "b", to: "b", label: "Bob makes 6,552 pad bits", detail: "He makes 78 secret sets of rows of the same table. Each set reads a few bits of each of her 84 sums, and odd or even gives one pad bit." },
  { from: "b", to: "b", label: "Bob locks a short message", detail: "He spreads a random 144-bit message out with plenty of redundancy and adds the pad bits, as with a one-time pad. The key is the message's hash." },
  { from: "b", to: "a", label: "Bob sends his sums and the locked message", heard: true, detail: "Each of his 78 sums adds up one set of rows, with a few flips. Together with the locked message they are the ciphertext, 623 kB." },
  { from: "a", to: "a", label: "Alice makes her own pad and unlocks", detail: "Her secret columns read his sums the same way. Both count the ones where his rows cross her columns, so without the flips the pads would agree. The flips spoil almost a third of the bits, and the redundancy repairs those. She hashes the message, and now both have the key." },
  { from: "e", to: "e", label: "Eve has everything that was sent", detail: "To get the key she must find the secrets behind the sums, or guess the message. If its assumptions hold, the note proves that this is about as hard as a search for an AES-128 key, or harder." },
];

/* ---------- Bytes for one exchange, drawn to scale ---------- */
const SIZES: { name: string; key: number; ct: number; what: string }[] = [
  { name: "ML-KEM-512", key: 800, ct: 768, what: "numbers, with a pattern" },
  { name: "HQC-1", key: 2241, ct: 4433, what: "bits, with a pattern" },
  { name: "FrodoKEM-640", key: 9616, ct: 9752, what: "numbers, plain" },
  { name: "ShannonKEM-1", key: 669352, ct: 622587, what: "bits, plain" },
];
const ZOOM: { id: string; label: string; max: number; step: number; unit: string; detail: string }[] = [
  { id: "all", label: "Drawn to scale", max: 1300000, step: 250000, unit: "kB", detail: "Drawn to scale, ShannonKEM's 1.29 MB fills the width. The other three are thin slivers at the left edge: together they send less than 28 kB." },
  { id: "near", label: "60 times closer", max: 1300000 / 60, step: 5000, unit: "kB", detail: "Sixty times closer, FrodoKEM's 19 kB fits and ML-KEM's 1.6 kB shows. ShannonKEM's bar would run on for about 60 widths of this view." },
];
const tick = (bytes: number) => (bytes >= 1000000 ? `${bytes / 1000000} MB` : `${bytes / 1000} kB`);
const kB = (bytes: number) => (bytes >= 1000000 ? `${(bytes / 1000000).toFixed(2)} MB` : `${(bytes / 1000).toFixed(1)} kB`);

function SizesToScale() {
  const t = useGrokTheme();
  const { box, w, tight } = useRoom();
  const [id, setId] = useState("all");
  const z = ZOOM[Math.max(0, ZOOM.findIndex(x => x.id === id))], step = tight ? 2 * z.step : z.step, cat = t.dataviz.categorical, move = `transform .9s ${t.motion.easing}`;
  const font = { fontFamily: t.font.family } as const, small = { ...font, fontSize: 12.5, fill: t.text.secondary } as const;
  const x0 = tight ? 4 : 178, right = tight ? 8 : 24, plot = w - x0 - right, row = tight ? 58 : 46, top = 8, H = top + SIZES.length * row + 34;
  return (
    <div ref={box}>
      <Segmented options={ZOOM.map(x => ({ value: x.id, label: x.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${w} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Bytes for a public key and a ciphertext: ${SIZES.map(s => `${s.name} ${num(s.key + s.ct)}`).join(", ")}. ${z.label}.`}>
        {Array.from({ length: Math.floor(z.max / step) + 1 }, (_, i) => {
          const x = x0 + ((i * step) / z.max) * plot;
          const label = i === 0 ? "0" : tick(i * step), anchor = i === 0 ? "start" : x + label.length * 3.6 > w ? "end" : "middle";
          return <g key={i}><line x1={x} x2={x} y1={top} y2={H - 26} stroke={t.border.weak} /><text x={x} y={H - 10} textAnchor={anchor} {...small}>{label}</text></g>;
        })}
        {SIZES.map((s, i) => {
          const y = top + i * row + (tight ? 22 : 8), total = s.key + s.ct, f = Math.min(1, total / z.max), fk = Math.min(1, s.key / z.max), cut = total > z.max, end = x0 + f * plot;
          const label = `${kB(total)}`, inside = end + 8 + label.length * 7.5 > w;
          return (
            <g key={s.name}>
              <text x={tight ? x0 : x0 - 12} y={tight ? y - 7 : y + 12} textAnchor={tight ? "start" : "end"} fontSize={tight ? 13 : 14} fontWeight={620} fill={t.text.primary} {...font}>{tight ? `${s.name}: ${s.what}` : s.name}</text>
              {!tight && <text x={x0 - 12} y={y + 27} textAnchor="end" {...small}>{s.what}</text>}
              <rect x={x0} y={y} width={plot} height={22} rx={3} fill={cat[2]} style={{ transformBox: "fill-box", transformOrigin: "left", transform: `scaleX(${Math.max(0.002, f)})`, transition: move }} />
              <rect x={x0} y={y} width={plot} height={22} rx={3} fill={cat[0]} style={{ transformBox: "fill-box", transformOrigin: "left", transform: `scaleX(${Math.max(0.001, fk)})`, transition: move }} />
              {cut && <path d={`M${x0 + plot - 6},${y - 3} l8,7 l-8,7 l8,7 l-8,7`} fill="none" stroke={t.bg.base} strokeWidth={4} />}
              <text x={cut ? x0 + plot - 14 : inside ? end - 8 : end + 8} y={y + 16} textAnchor={cut || inside ? "end" : "start"} fontSize={13} fontWeight={650} fill={cut || inside ? "#0D0D0D" : t.text.primary} {...font}>{cut ? `${label}, runs on` : label}</text>
            </g>
          );
        })}
      </svg>
      <Legend items={[{ color: cat[0], text: "public key" }, { color: cat[2], text: "ciphertext" }]} />
      <StableCaption index={ZOOM.indexOf(z)} items={ZOOM.map(x => x.detail)} />
    </div>
  );
}

/* ---------- Big coefficients, small value: the XOR of three bits as a sum ---------- */
const TERM_NAMES = ["a", "b", "c", "\u22122ab", "\u22122ac", "\u22122bc", "+4abc"];
const XOR_STEPS: string[] = [
  "No bit is 1, so every term is 0 and the sum is 0: the XOR of three zeros.",
  "One bit is 1. No product of bits is 1, so the big terms stay out, and the sum is 1.",
  "Two bits are 1, and so is their product. Its minus 2 cancels the 2, and the sum is 0.",
  "All three bits are 1. The sum climbs to 3, falls by 6 and gets 4 back. It lands on 1, the XOR of three ones.",
];
const termsOf = (a: number, b: number, c: number) => [a, b, c, -2 * a * b, -2 * a * c, -2 * b * c, 4 * a * b * c];

function XorTrick() {
  const t = useGrokTheme();
  const { box, w, tight } = useRoom();
  const [bits, setBits] = useState([1, 1, 1]);
  const [a, b, c] = bits, terms = termsOf(a, b, c), sum = terms.reduce((x, y) => x + y, 0), ones = a + b + c, g = useGrow(bits.join(""), 2200);
  const cat = t.dataviz.categorical, font = { fontFamily: t.font.family } as const, small = { ...font, fontSize: 12.5, fill: t.text.secondary } as const;
  const y = 84, H = y + 84, edge = tight ? 18 : 40, X = (v: number) => edge + ((v + 4) / 8) * (w - 2 * edge);
  const hops: { from: number; to: number; name: string; value: number }[] = [];
  terms.reduce((run, v, i) => { if (v) hops.push({ from: run, to: run + v, name: TERM_NAMES[i], value: v }); return run + v; }, 0);
  const done = g * hops.length, at = Math.min(hops.length - 1, Math.floor(done)), f = done - at;
  const dot = hops.length === 0 ? 0 : g >= 1 ? sum : hops[at].from + f * (hops[at].to - hops[at].from);
  /** How far an arc bends: up for a term that adds, down for one that takes away, more for a bigger term. */
  const lift = (h: { from: number; to: number }) => (h.to > h.from ? -1 : 1) * (14 + 10 * Math.abs(h.to - h.from));
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {["a", "b", "c"].map((name, i) => <Button key={name} label={`${name} = ${bits[i]}`} variant={bits[i] ? "primary" : undefined} onClick={() => setBits(bits.map((x, j) => (j === i ? 1 - x : x)))} />)}
      </div>
      <svg viewBox={`0 0 ${w} ${H}`} width="100%" style={{ display: "block", marginTop: 10 }} role="img" aria-label={`With a = ${a}, b = ${b} and c = ${c}, the terms are ${terms.join(", ")}. The running total swings between ${Math.min(0, ...hops.map(h => h.to))} and ${Math.max(0, ...hops.map(h => h.to))} and lands on ${sum}, the XOR of the three bits.`}>
        <line x1={X(-4)} x2={X(4)} y1={y} y2={y} stroke={t.border.strong} strokeWidth={2} />
        <line x1={X(0)} x2={X(1)} y1={y} y2={y} stroke={cat[0]} strokeWidth={12} strokeLinecap="round" opacity={0.3} />
        {Array.from({ length: 9 }, (_, i) => i - 4).map(v => {
          const end = v === 0 || v === 1;
          return <g key={v}><line x1={X(v)} x2={X(v)} y1={y - 5} y2={y + 5} stroke={t.border.strong} strokeWidth={1.5} /><text x={X(v)} y={y + 22} textAnchor="middle" fontSize={end ? 14 : 12.5} fontWeight={end ? 650 : 400} fill={end ? t.text.primary : t.text.secondary} {...font}>{v < 0 ? `\u2212${-v}` : v}</text></g>;
        })}
        {hops.map((h, i) => {
          const xa = X(h.from), xb = X(h.to), up = lift(h), on = i < done;
          return (
            <g key={i} opacity={on ? 1 : 0.25}>
              <path d={`M${xa},${y} Q${(xa + xb) / 2},${y + 2 * up} ${xb},${y}`} fill="none" stroke={h.value > 0 ? cat[0] : cat[1]} strokeWidth={2.5} />
              <text x={(xa + xb) / 2} y={y + up + (up < 0 ? -6 : 16)} textAnchor="middle" fontSize={13} fontWeight={620} fill={t.text.primary} {...font} stroke={t.bg.base} strokeWidth={4} paintOrder="stroke">{h.name}</text>
            </g>
          );
        })}
        <circle cx={X(dot)} cy={y} r={9} fill={cat[2]} stroke={t.bg.base} strokeWidth={2} />
        <text x={X(0.5)} y={H - 6} textAnchor="middle" {...small}>always lands on 0 or 1</text>
      </svg>
      <div style={{ fontFamily: t.font.mono, fontSize: tight ? 14 : 16, lineHeight: "24px", color: t.text.primary, overflowWrap: "anywhere" }}>{`${a} + ${b} + ${c} \u2212 2\u00d7(${a * b} + ${a * c} + ${b * c}) + 4\u00d7${a * b * c} = ${sum}`}</div>
      <div style={{ ...font, fontSize: 14, color: t.text.secondary, marginTop: 4 }}>{`XOR of the three bits: ${(a ^ b) ^ c}, because ${ones === 1 ? "one bit is" : `${ones} bits are`} 1.`}</div>
      <Legend items={[{ color: cat[0], text: "a term that adds" }, { color: cat[1], text: "a term that takes away", show: hops.some(h => h.value < 0) }, { color: cat[2], text: "the running total" }]} />
      <StableCaption index={ones} items={XOR_STEPS} />
    </div>
  );
}

const L = "#/lesson/", P = "#/page/";

export default function EquationsWithMistakes() {
  return (
    <Page title="Notes 7 · Equations with mistakes in them" width="wide" summary="Equations are easy to solve until some of them are wrong. One note works out what a key exchange built on that costs. The other links two kinds of mistakes. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>Solving a list of equations is school work. A computer does it with ease, even for thousands of unknowns. But make a few of the equations wrong, without saying which, and at real sizes the best methods known need more steps than anyone could ever take. A large quantum computer could break the old key exchange, so browsers now add a second one, ML-KEM. It rests on equations like these.</Text>
        <Text>Note 21 of the crypto-notes builds a key exchange on the plain problem, without the patterns that keep ML-KEM and HQC small. It costs 1.29 MB per exchange, about 190 times as much as HQC, NIST's backup for ML-KEM. Note 55 claims a link in theory between two kinds of mistakes: a few wrong answers, as in HQC, and many slightly wrong ones, as in ML-KEM. Neither note changes anything for your certificates.</Text>
        <Fold title="New to this? Four words you need" hint="the ones this lesson leans on">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Equation", "Here, a clue about secret numbers, such as: these three bits hold an odd number of ones. The unknowns are only added up."],
            ["Clock arithmetic", "Counting that starts again at 0 after the top number, as on a clock. On a 17-hour clock, 15 + 4 is 2."],
            ["Error", "A mistake put in on purpose: a bit flipped, or a number nudged by a step or two."],
            ["Pattern", "A rule in the public table, such as rows that repeat in shifted form. It makes keys small, and attackers can study it too."],
          ]} />
          <Fold title="Where to read more first" level={2}>
            <BulletList items={[
              "Keys, key exchange and ciphertexts: CS 1.",
              "ML-KEM, HQC and the status of the new standards: CS 18.",
              "XOR, assumptions and reductions, with pictures: Notes 2.",
              "Why designs that hide a pattern break more often: Notes 8. ML-KEM counts as plain there, because its pattern is public.",
            ]} />
            <Fold title="Edge case: what hard means here" level={3}>
              <Text>Hard means that no known method finishes in any time that matters. Nobody has proved that no fast method exists. It is an assumption, and Notes 6 shows what is left when you assume nothing.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A few wrong clues make an easy puzzle hard">
        <Text>Here are eight secret bits and sixteen clues. Each row of the table is one clue: it names a few of the bits and says whether they hold an odd or an even number of ones. Everybody may see the table, and only the bits are secret. Your browser really solves them with elimination, the school method of combining equations. Start with every clue right.</Text>
        <ClueHunt />
        <Text>A guess uses half of the clues. So each wrong clue roughly halves the chance that the guess is clean, and the guesses about double. Note 21's puzzle has about 64,000 secret bits, twice as many clues, and 248 wrong ones. By the note's count that takes about 2²⁴⁶ guesses, and 2¹²⁸ is already out of reach (Notes 2). No method it knows for ordinary computers needs fewer steps.</Text>
        <Fold title="How it works" hint="elimination on bits">
          <Text>Two clues combine into a third. Say bits 1 and 2 hold an odd number of ones, and so do bits 2 and 3. Then bits 1 and 3 hold an even number, because bit 2 counts twice and drops out: that is XOR, from Notes 2. Elimination combines clues like this until each bit stands alone.</Text>
          <Fold title="Technical detail" level={2} hint="Prange's method and the note's count">
            <Text>This guess and check is the method Eugene Prange published in 1962. Sixty years of refinements have cut the cost of each elimination. But with errors this few, the note says, every method it knows for ordinary computers takes at least as many steps as Prange's takes guesses.</Text>
            <Text>The note states the puzzle the other way around: a table of about 64,000 rows and twice as many columns, with 248 columns added up. Which ones? Each column stands for one clue, and the 248 are the wrong ones. This is called decoding a random code.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "With only sixteen clues, three wrong ones nearly always let a second answer fit just as well. The toy shows only puzzles where that cannot happen, about 1 in 16. In the note's puzzle the clues leave no such doubt.",
                "The toy's clues name two to five bits each, so that you can read them. Real clues involve about half of the bits.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Rare mistakes and small mistakes">
        <Text>Mistakes come in two kinds. In learning parity with noise (LPN), the clues are about bits, and a few of them are wrong. In learning with errors (LWE), the clues are sums of numbers on a clock, and most answers are off by a step or two. Both defeat elimination the same way: combining equations also combines their mistakes.</Text>
        <MistakesSpread />
        <Text>This shows why the school method fails. It does not show that every method fails: that is the assumption. ML-KEM rests on a form of LWE with a public pattern: rows of its table repeat in shifted form. HQC rests on decoding, the puzzle of the first section, with a pattern of the same kind (CS 18).</Text>
        <Fold title="How it works" hint="the patterns that keep keys small">
          <Text>HQC's table is made of blocks in which each row is the row above, shifted by one place. So every shifted copy of a published sum is a valid sum too, and nobody has to send it. One pair of secrets then shares thousands of bits instead of one. ML-KEM uses a similar trick with numbers. Schemes built on LWE are called lattice-based, after the geometry behind the problem.</Text>
          <Text>FrodoKEM uses LWE without the pattern and sends 12 to 14 times as many bytes as ML-KEM, depending on the size. NIST did not pick it, but ISO, the international standards body, made it a standard in 2026.</Text>
          <Fold title="Technical detail" level={2} hint="where the names come from">
            <Text>The names come from machine learning: learn a rule from examples whose labels are sometimes wrong. Blum, Furst, Kearns and Lipton proposed LPN for cryptography in 1993. Oded Regev introduced LWE in 2005, and the work won the Gödel Prize in 2018.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Real elimination also multiplies equations by numbers, and that multiplies the nudges too. The picture shows the kindest case, plain adding.",
                "A pattern can help attackers as well as designers. In November 2026 Anthropic reported a theoretical quantum attack that uses the pattern behind ML-KEM. Cloudflare and Britain's NCSC say it is far beyond any computer in sight and does not threaten the standard in use (CS 18).",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="How mistakes become a shared key">
        <Text>How do you lock anything with such a puzzle? Michael Alekhnovich found a way in 2003, and note 21 builds on it. As in the key exchange of the web (CS 1), both sides publish something scrambled and end up with the same secret. Here it is at the real sizes of ShannonKEM, from note 21.</Text>
        <FlowPlayer actors={ACTORS} steps={EXCHANGE} />
        <Text>What the note proves comes with an if. Suppose the hash is ideal, and finding the secrets behind such a sum takes at least 2¹⁶⁷ steps. Suppose too that having a ciphertext unlocked costs an attacker as much work as locking one. Then breaking one exchange with an ordinary computer is about as hard as trying every AES-128 key, or harder.</Text>
        <Text>The best methods the note knows need more than 2²⁴⁶ steps, so there is room to spare. The proof covers quantum computers too, but less firmly.</Text>
        <Fold title="How it works" hint="why both sides get the same bit">
          <Text>Alice's sum adds up some columns of the table, and Bob's some rows. Where his rows cross her columns, both count the same cells from two sides. So without the flips they would get the same bit, as in Diffie and Hellman's exchange. The flips get in the way only where secret picks touch them, and in note 21 almost a third of the bits differ.</Text>
          <Fold title="Technical detail" level={2} hint="the message, the hash and the checks">
            <Text>Bob never sends the key itself: it is the hash of his message. His secrets come from a hash of the message too, so Alice can lock the message again herself and check that every byte matches. That stops an attacker who sends doctored ciphertexts. A chain of 4,096 hash steps also makes every guess at the message slow.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "In related schemes, enough failed unlockings give the key away. Key generation redraws the few keys that fail a check, and for every key it keeps, note 21 proves that unlocking fails with chance at most 2⁻¹²⁸.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The price of the plain problem">
        <Text>ML-KEM and HQC stay small thanks to their patterns. Note 21 asks what it costs to drop the pattern, and to pick sizes for which its proof really applies. The answer is ShannonKEM, at 1.29 MB for a public key and a ciphertext.</Text>
        <Text>Here it stands next to three others, each in the size meant to match AES-128. Your browser uses ML-KEM one size up. HQC's standard is not finished. FrodoKEM, an ISO standard, has no pattern either.</Text>
        <SizesToScale />
        <Text>ShannonKEM's 1.29 MB is about 190 times HQC, or some 860 network packets of 1,500 bytes, where ML-KEM-512 needs about one. The table is not in there: both sides rebuild it from a short seed. What takes the space is 162 sums. Without a pattern, one of hers and one of his give a single shared bit.</Text>
        <Text>A generous safety margin doubles the size. The note suggests ShannonKEM for an archive, or for a fixed link between two sites, that should not depend on any pattern. It is not a standard.</Text>
        <Fold title="How it works" hint="why plain means big">
          <Text>Without a pattern, one secret of Alice's and one of Bob's give a single shared bit. A bit that is wrong almost a third of the time carries only about a tenth of a bit of news. So the sides need thousands of shared bits, and that takes 84 and 78 sums of 8 kB each.</Text>
          <Text>With HQC's pattern, one pair of secrets yields thousands of shared bits. FrodoKEM is plain too, but each value it shares carries two bits, so eight secrets on each side are enough.</Text>
          <Fold title="Technical detail" level={2} hint="speed, and where the sizes come from">
            <Text>The note's code runs on one processor core with AVX-512, a set of fast vector instructions. It takes 473 ms to make a key, 39 ms to lock and 48 ms to unlock, mostly to rebuild the big table from a short seed. By the note's table, the three steps together take about 20,000 times as many processor cycles as ML-KEM's, which were measured on another processor.</Text>
            <Text>The size grows with the square of the number of errors, 248 here. Each error adds about a bit to the cost of decoding. The note needs 143 bits for the security level, 24 more that the proof loses, and a margin of 79: 246 in all.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The note advises at most about a million ciphertexts for one key. The margin shrinks by about a bit each time that number doubles.",
                "HQC's sizes come from the best attacks known, as usual. ShannonKEM's come from its proof, so the two are measured differently.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A bridge from bits to numbers">
        <Text>The bit problem and the clock problem are usually separate bets: if one falls, the other may stand. Note 55 claims a link. If the first is hard, a form of the second is hard too.</Text>
        <Text>To turn bits into a number on a clock, give them weights: 1, 2, 4 and so on. But the weights multiply the mistakes too. The sum below is the way out. It has big weights in it, yet its answer, the number of times a mistake counts, is always 0 or 1. Press a, b or c to try it.</Text>
        <XorTrick />
        <Text>In the note, a, b and c are bits of the secret, and the big weights stand in the public table. The answer says how often a mistake is counted: once or not at all. So the mistakes stay small. But the bridge stops short of practice. The note says its results have no consequences at the sizes in use, and even its best case falls short of what encryption needs.</Text>
        <Fold title="How it works" hint="why the big numbers are needed">
          <Text>In 2024 Liu, Wang, Yang and Yu stacked bit problems, one for each binary digit, with weights 1, 2, 4 and so on. The result looks random on a clock. But a wrong bit in the top digit becomes a mistake of half the clock, far too big for LWE.</Text>
          <Text>Note 55 moves the weights into the table and picks its secret so that they meet the mistakes only through sums like the one above. That secret is the record of a whole computation on the secret of the bit problem.</Text>
          <Fold title="Technical detail" level={2} hint="how far each result reaches">
            <Table columns={["What the note assumes", "LWE is then hard on clocks up to"]} rows={[
              ["The bit problem alone", "A size that grows faster than any power of log n, but slower than any power of n"],
              ["The bit problem, and a one-way function that is hard enough", "n to some tiny power"],
              ["Stronger forms of both", "Almost √n"],
            ]} />
            <Text>Here n is the number of unknowns, and log n says how often you double 1 to reach n. The clock sizes are powers of two, and the nudges are about one step. Regev's encryption needs a clock at least about √n times larger than the nudges. No row reaches that.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The results hold only for enormous sizes. The proof of the first takes n to be the size of the bit problem raised to a power of more than a million.",
                "The theorems are about LWE without a pattern, not about the patterned form in ML-KEM.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Note 21 asks what a key exchange costs if it rests on the plain puzzle instead of a patterned one. Its answer is ShannonKEM, with a proof that fits its real sizes. Note 55 links the two kinds of mistakes in theory. Both are proofs about assumptions, and neither breaks or fixes anything in use.</Text>
        <Trust>Lean, a program that checks proofs line by line, accepts the main theorems of both notes from their stated assumptions, such as a hard decoding problem and an ideal hash. It checks note 21's quantum theorem in a weaker form, and the attack costs are only estimates. An outsider's rerun of the checks passed, but we found no expert review.</Trust>
        <Fold title="ShannonKEM: the plain problem" hint="note 21">
          <Text>This is the "proved, if" of the section on shared keys. Suppose decoding is as hard as assumed and the hash is ideal. Then ordinary attackers, even ones who send doctored ciphertexts, do no better than a search for an AES-128 key with a head start of about 2⁵⁰ steps. That is next to nothing: the search takes 2¹⁴³ steps, some 33,000 for each of the 2¹²⁸ keys.</Text>
          <Text>With a quantum computer, a complete break still costs as much as a quantum search for such a key, if decoding is hard for quantum computers too. Cheaper attacks are ruled out less firmly.</Text>
          <Fold title="How the proof works" level={2}>
            <BulletList items={[
              "The proof turns any attacker into a way to find the errors. It swaps a block of columns for fresh random ones: if the block held no error, the sum still works, and if it held one, the sum turns into noise.",
              "Run the attacker and watch whether she hashes the hidden message. Such hits come now and then on real sums, and almost never on noise.",
              "If she succeeds one time in a million, counting hits takes about a million runs, where measuring her edge would take a trillion. A loss of 24 bits is left.",
              "A pattern in the table would rule out swapping columns. So having none helps twice: the attacker has less to use, and the proof has more.",
            ]} />
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It does not prove that decoding is hard. That is the assumption, backed by sixty years of attacks.",
                "The 2¹⁶⁷ steps go with a way of counting: for every ciphertext the attacker gets unlocked, she pays the work of locking one. If she pays a single step instead, decoding has to take 2²⁰² steps. The best methods the note knows need more than that too.",
                "It treats the hash as ideal. The theorems are about the scheme on paper, and none of them ties it to the bytes that are sent or to the code.",
                "Against cheap quantum attacks it is weaker. Where a key search would succeed one time in a trillion, it only proves that an attack succeeds at most one time in a million.",
                "It does not say that HQC or ML-KEM is weak. It measures what dropping the pattern costs.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(21)]} />
        </Fold>
        <Fold title="From bits to numbers" hint="note 55">
          <Text>The note proves that a hard bit problem makes LWE hard on clocks up to a certain size, with nudges of about one step. Its bit problem has mistakes that grow slightly rarer as it grows.</Text>
          <Fold title="How the proof works" level={2}>
            <BulletList items={[
              "Bit problems are stacked digit by digit into numbers that look random on a clock. Their mistakes could be half the clock, but sums like the XOR sum keep only small values in the mistakes.",
              "The secret is the record of a computation on the bit problem's secret, so whoever solves the clock problem learns that secret. Extra noise makes the leftover mistakes look like ordinary LWE nudges.",
            ]} />
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "Nothing about the sizes in use. The note says so itself, and its proofs need enormous sizes.",
                "Not that ML-KEM now rests on codes. Its pattern and its sizes are outside the theorems. So HQC is still a separate bet from ML-KEM.",
                "Nothing about quantum attackers. The theorems are stated for ordinary circuits.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(55)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people behind the problems and the methods.</Text>
        <People people={PEOPLE} />
        <Fold title="One name on both sides" hint="Prange, 1957 and 1962">
          <Text>Eugene Prange worked at an Air Force research laboratory in Massachusetts. In 1957 Prange was the first to study cyclic codes, in which a codeword shifted by one place is again a codeword: a cousin of HQC's pattern. In 1962 came the paper on decoding cyclic codes by guess and check, the method of this lesson's first picture.</Text>
        </Fold>
        <Fold title="Codes in the title" hint="Regev, 2005">
          <Text>Regev's paper on LWE has lattices, learning with errors, random linear codes and cryptography in its title. LWE grew out of the bit problem, as a version with numbers. Note 55 asks how far the bit problem's hardness carries over.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Equations are easy until some are wrong. Each wrong one roughly doubles the guessing.",
          "There are two kinds: bits with a few wrong (LPN) and numbers on a clock, most of them nudged a little (LWE).",
          "ML-KEM rests on a patterned form of the clock problem, and HQC on a patterned form of the bit problem.",
          "Note 21 drops the pattern and keeps a proof that fits its real sizes, at 1.29 MB per exchange, about 190 times HQC.",
          "Note 55 claims that a hard bit problem makes a clock problem hard too, but not at sizes anyone uses.",
          "Nothing changes for your certificates, for ML-KEM, or for HQC as its backup. These are proofs about assumptions, not new standards.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 18 · Post-quantum cryptography (ML-KEM, HQC and the status of the standards)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "CS 1 · Crypto basics (key exchange, Diffie-Hellman and ECDHE)", href: `${L}1?s=key-exchange-diffie-hellman-and-ecdhe` },
          { title: "Notes 2 · Keys, hashes and one-way streets", href: L + "23" },
          { title: "Notes 6 · Security with nothing assumed", href: L + "27" },
          { title: "Notes 13 · The replacements: ML-KEM, ML-DSA and FrodoKEM", href: L + "34" },
        ]} />
        <Fold title="Sources" hint="the notes, the standards and the people">
          <LinkCards links={[
            noteCard(21), noteCard(55),
            { title: "NIST selects HQC as a backup for ML-KEM (March 2025)", site: "NIST", href: "https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption" },
            { title: "HQC: sizes and speed", site: "HQC team", href: "https://pqc-hqc.org/" },
            { title: "HQC specification, version 5.1", site: "HQC team", href: "https://pqc-hqc.org/doc/hqc_specifications_v5.1.pdf" },
            { title: "FrodoKEM internet draft (sizes in table 6)", site: "IETF", href: "https://datatracker.ietf.org/doc/draft-longa-cfrg-frodokem/" },
            { title: "FrodoKEM: its standard and its status at NIST", site: "frodokem.org", href: "https://frodokem.org/" },
            { title: "Learning with errors", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Learning_with_errors" },
            { title: "Parity learning, and its noisy version", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Parity_learning" },
            { title: "ML-KEM", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/ML-KEM" },
            { title: "Circulant matrix: each row shifted by one place", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Circulant_matrix" },
            { title: "Noisy-channel coding theorem (Shannon, 1948)", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Noisy-channel_coding_theorem" },
            { title: "Maximum transmission unit: 1,500 bytes on Ethernet", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Maximum_transmission_unit" },
            { title: "Eugene Prange", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Eugene_Prange" },
            { title: "Oded Regev", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Oded_Regev_(computer_scientist)" },
            { title: "Gödel Prize", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/G%C3%B6del_Prize" },
            { title: "Outside re-run of the Lean proofs", site: "jasonphillip on GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
