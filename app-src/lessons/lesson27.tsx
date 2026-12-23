// Lesson 27 in the code; Notes 6 on screen. Written from note 20 of crypto-notes, with notes 139 and 88 beside it (the
// links are in shell/notelist.ts), and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useMemo, useState, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useGrow, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { mixedOrder, numbers, sha256 } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Claude Shannon (1916 to 2001)", known: "Founder of information theory. Proved that a one-time pad cannot be broken, published in 1949", here: "The first lock with no guess under it" },
  { name: "Ralph Merkle", known: "Co-inventor of public-key cryptography, and inventor of the hash trees now called Merkle trees", here: "The puzzles of 1974 are the table in this lesson" },
  { name: "Alain Hiltgen", known: "Built functions that provably take almost twice as many gates to undo as to compute, in 1992", here: "An early proof with nothing assumed" },
  { name: "Justin Holmgren", known: "Worked on the theory of cryptography at NTT Research until 2024", here: "Showed, with Rothblum, that a circuit can fetch a small share of a list cheaply" },
  { name: "Ron Rothblum", known: "Associate professor at the Technion in Israel. Works on cryptography and complexity theory", here: "The same result, published in 2024" },
  { name: "Lov Grover", known: "Quantum search, published in 1996", here: "Quantum search is why the note had to change Merkle's puzzles" },
];

export const TERMS: Term[] = [
  ["Assumption", "What a proof takes for granted, such as that a certain problem is hard."],
  ["Unconditional proof", "A proof that rests on no guess about which problems are hard."],
  ["One-time pad", "A random key as long as the message, used once. It cannot be broken, but both sides need the key beforehand."],
  ["Logic gate", "The smallest step of a chip: one or two bits in, one bit out."],
  ["Circuit", "A fixed network of logic gates. Its size is the number of gates."],
  ["Eavesdropper (Eve)", "Someone who hears every message but changes none."],
  ["Merkle's puzzles", "A way to agree on a secret in the open: one side makes many weak puzzles, the other solves one and says the label inside."],
  ["Head start (the gap)", "How much more work it takes to break a scheme than to use it."],
  ["Random-access memory", "Memory in which a computer reaches any word in one step. A circuit has to steer the word there."],
];

/* ---------- Four corners: what holds each lock up ---------- */
const CORNERS: { name: string; guess: boolean; now: string; wrong: string }[] = [
  { name: "AES", guess: true, now: "Holds as long as nobody finds a shortcut through the cipher.", wrong: "Falls. With a shortcut, a listener does not need the key." },
  { name: "Key exchange on the web", guess: true, now: "Holds as long as certain math problems stay hard.", wrong: "Falls. A listener works out the key from what was sent." },
  { name: "One-time pad", guess: false, now: "Holds by a proof from 1949. But someone has to deliver a key as long as the message.", wrong: "Still stands. No guess was holding it up." },
  { name: "The lock of note 20", guess: false, now: "Holds by a proof, the note claims, and needs no courier. It is drawn tiny because it protects next to nothing.", wrong: "Still stands, if the proof is right. It still protects next to nothing." },
];
const GUESSES: { id: string; label: string; detail: string }[] = [
  { id: "now", label: "As things stand", detail: "You use the two upper locks every day, and they have held up well. The pad needs no guess, but it needs a courier. The fourth corner is for strangers who assume nothing. It was almost empty before note 20." },
  { id: "wrong", label: "If the guesses were wrong", detail: "The two upper locks fall, because nothing else was holding them up. The two lower ones do not care." },
];

/** A padlock on a pillar. fall: 0 while the pillar stands, 1 when it has broken. */
function LockArt({ w, guess, tiny, fall }: { w: number; guess: boolean; tiny: boolean; fall: number }) {
  const t = useGrokTheme(), c = w / 2, ink = guess ? t.text.warning : t.text.success, body = tiny ? t.text.primary : t.text.secondary;
  const crack = `L${c - 7},77 L${c + 7},92 L${c - 3},108`;
  const half = (side: number) => (
    <g key={side} transform={`translate(${6 * side * fall} 0) rotate(${15 * side * fall} ${c + 50 * side} 108)`}>
      <path d={`M${c + 50 * side},62 H${c + 6} ${crack} H${c + 50 * side} Z`} fill={t.fill.warningSubtle} />
      <path d={`M${c + 6},62 H${c + 50 * side} V108 H${c - 3}`} fill="none" stroke={ink} strokeWidth={1.8} strokeDasharray="6 4" />
      <path d={`M${c + 6},62 ${crack}`} fill="none" stroke={ink} strokeWidth={1.8} opacity={fall} />
    </g>
  );
  return (
    <svg viewBox={`0 0 ${w} 112`} width={w} height={112} style={{ display: "block", flex: "0 0 auto", maxWidth: "100%" }} role="img" aria-label={`A ${tiny ? "tiny " : ""}padlock on a pillar marked ${guess ? "a guess" : "a proof"}${fall > 0.5 ? ", fallen" : ""}`}>
      <line x1={4} x2={w - 4} y1={109} y2={109} stroke={t.border.strong} strokeWidth={2} strokeLinecap="round" />
      {guess ? [-1, 1].map(half) : <rect x={c - 50} y={62} width={100} height={46} rx={3} fill={t.fill.successSubtle} stroke={ink} strokeWidth={2.2} />}
      <text x={c} y={90} textAnchor="middle" fontSize={15} fontWeight={650} fontFamily={t.font.family} fill={ink} opacity={1 - fall}>{guess ? "a guess" : "a proof"}</text>
      <g transform={`translate(${c} ${61 + 44 * fall}) rotate(${-17 * fall}) scale(${tiny ? 0.28 : 1})`}>
        <path d="M-12,-26 V-36 A12,12 0 0 1 12,-36 V-26" fill="none" stroke={body} strokeWidth={5} strokeLinecap="round" transform={`rotate(${38 * fall} 12 -26)`} />
        <rect x={-21} y={-28} width={42} height={28} rx={5} fill={body} /><path d="M0,-19 a4,4 0 0 1 2,7 l1.6,6 h-7.2 l1.6,-6 a4,4 0 0 1 2,-7 z" fill={t.bg.base} />
      </g>
      {tiny && <><path d={`M${c + 9},52 L${c + 20},36`} stroke={t.text.secondary} strokeWidth={1.2} /><text x={c + 14} y={30} fontSize={13} fontFamily={t.font.family} fill={t.text.secondary}>the lock</text></>}
    </svg>
  );
}
function FourCorners() {
  const t = useGrokTheme();
  const { box, w, tight } = useRoom();
  const [id, setId] = useState("now");
  const k = Math.max(0, GUESSES.findIndex(g => g.id === id)), g = useGrow(id, 800), broken = k === 1 ? g : 1 - g;
  const gap = tight ? 8 : 14, pad = tight ? 10 : 16, art = Math.min(150, Math.floor((w - gap) / 2 - 2 * pad - 2));
  const head = { fontFamily: t.font.family, fontSize: tight ? 13 : 15, lineHeight: "19px", fontWeight: 620, color: t.text.primary } as const, wide = { ...head, gridColumn: "1 / -1", color: t.text.secondary, marginTop: 4 } as const;
  const card = (i: number) => {
    const c = CORNERS[i];
    return (
      <div key={c.name} style={{ display: "flex", flexDirection: tight ? "column" : "row", alignItems: "center", gap: tight ? 6 : 18, padding: pad, borderRadius: 14, border: `1px solid ${t.border.default}`, background: k === 0 ? t.bg.base : c.guess ? t.fill.dangerSubtle : t.fill.successSubtle, minWidth: 0, transition: "background .5s" }}>
        <LockArt w={art} guess={c.guess} tiny={i === 3} fall={c.guess ? broken : 0} />
        <div style={{ minWidth: 0, width: "100%" }}>
          <div style={{ ...head, fontSize: tight ? 14 : 16 }}>{c.name}</div>
          <StableCaption index={k} items={[c.now, c.wrong]} style={{ marginTop: 4, padding: 0, background: "none", fontSize: 14, lineHeight: "20px", color: t.text.secondary }} />
        </div>
      </div>
    );
  };
  return (
    <div ref={box}>
      <Segmented options={GUESSES.map(x => ({ value: x.id, label: x.label }))} value={id} onChange={setId} />
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${2}, minmax(0, 1fr))`, gap, marginTop: 16 }}>
        <div style={head}>Both sides need a shared key first</div><div style={head}>Strangers can start right away</div>
        <div style={wide}>Rests on a guess</div>{card(0)}{card(1)}
        <div style={wide}>Nothing assumed</div>{card(2)}{card(3)}
      </div>
      <StableCaption index={k} items={GUESSES.map(x => <><b>{x.label}.</b> {x.detail}</>)} />
    </div>
  );
}

/* ---------- Merkle's puzzles as a table. Every cell is a real SHA-256 hash. ---------- */
const SIDE = 8;
type HashTable = { round: number; cells: string[][]; list: string[]; alice: number[]; row: number; answer: string; order: number[]; tries: number };
/** One table, the secret choices of Alice and Bob, and Eve's search: she really compares cell after cell. */
function makeTable(round: number): HashTable {
  const next = numbers(round * 7919), cells = Array.from({ length: SIDE }, (_, r) => Array.from({ length: SIDE }, (_, c) => sha256(`table|${round}|${r}|${c}`)));
  const alice = cells.map(() => Math.floor(next() * SIDE)), row = Math.floor(next() * SIDE), order = mixedOrder(SIDE * SIDE, next);
  const list = cells.map((x, r) => x[alice[r]].slice(0, 3)), answer = cells[row][cells[row].findIndex(h => h.startsWith(list[row]))].slice(3, 6);   // what Bob finds in his row
  // if two cells begin alike, or the answer fits two of Alice's cells, take another table
  if (cells.some((x, r) => x.filter(h => h.startsWith(list[r])).length > 1) || cells.filter((x, r) => x[alice[r]].slice(3, 6) === answer).length > 1) return makeTable(round + 1000);
  const tries = order.findIndex(at => { const r = Math.floor(at / SIDE), h = cells[r][at % SIDE]; return h.startsWith(list[r]) && h.slice(3, 6) === answer; }) + 1;
  return { round, cells, list, alice, row, answer, order, tries };
}
const TABLE_STEPS: { label: string; detail: string }[] = [
  { label: "Alice computes one cell in each row", detail: "Each cell holds a hash of its row and column, and costs one step. She picks her 8 cells in secret. Then she publishes the first piece of each, so Bob knows how her cells begin, and so does Eve." },
  { label: "Bob computes one whole row", detail: "He picks the row in secret. That is 8 steps too. One of his cells begins with the piece that Alice published for that row, so he has found one of her cells." },
  { label: "Bob answers", detail: "He publishes the second piece of that cell. He does not say which row it came from." },
  { label: "Alice finds it", detail: "She looks for that piece in her own 8 cells. Now both know which cell they share. The rest of it was never said out loud, so that is their key." },
  { label: "Eve searches", detail: "Eve has heard every piece, but not the row. She computes cell after cell until both pieces fit. On average that takes her about half of the table." },
];

function MerkleTable() {
  const t = useGrokTheme();
  const { box, w, tight, k: at, bar } = useSteps(TABLE_STEPS.length, 7), k = at + 1;
  const [round, setRound] = useState(9);
  const m = useMemo(() => makeTable(round), [round]);
  const g = useGrow(k === 5 ? m.round : 0, 1800), tried = k === 5 ? Math.max(1, Math.round(g * m.tries)) : 0;
  const seen = useMemo(() => new Set(m.order.slice(0, tried)), [m, tried]);
  const cat = t.dataviz.categorical, W = tight ? w : Math.min(500, Math.floor(w * 0.52)), x0 = tight ? 16 : 20, side = tight ? 46 : 84, c = (W - x0 - side) / SIDE, y0 = 26, H = y0 + SIDE * c + 34;
  const fs = tight ? 12 : 13.5, col = m.alice[m.row], shared = m.cells[m.row][col], found = k === 5 && tried === m.tries, small = { fontSize: 12.5, fontFamily: t.font.family, fill: t.text.secondary } as const;
  const piece = (text: string, note: string, on: boolean, color: string) => (
    <div key={note} style={{ flex: "0 1 auto", minWidth: 0 }}>
      <div style={{ fontFamily: t.font.mono, fontSize: 17, lineHeight: "26px", fontWeight: 600, padding: "3px 9px", borderRadius: 7, border: `2px solid ${on ? color : t.border.default}`, color: on ? t.text.primary : t.text.tertiary }}>{on ? text : "?".repeat(text.length)}</div>
      <div style={{ fontFamily: t.font.family, fontSize: 13, lineHeight: "18px", marginTop: 3, color: t.text.secondary }}>{note}</div>
    </div>
  );
  return (
    <div ref={box}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: tight ? 16 : 36, alignItems: "center" }}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} style={{ display: "block", flex: "0 0 auto", maxWidth: "100%" }} role="img" aria-label={`A table of ${SIDE} by ${SIDE} cells. ${TABLE_STEPS[at].label}.`}>
          <text x={x0 + 1} y={16} {...small}>the table</text>
          <text x={W} y={16} textAnchor="end" {...small}>{tight ? "public" : "said in public"}</text>
          {m.cells.map((line, r) => (
            <g key={r}>
              <text x={x0 / 2 - 2} y={y0 + (r + 0.5) * c + 4} textAnchor="middle" {...small}>{r + 1}</text>
              {line.map((h, i) => {
                const a = m.alice[r] === i, b = k >= 2 && r === m.row, eve = seen.has(r * SIDE + i), both = r === m.row && i === col, x = x0 + i * c, y = y0 + r * c;
                return (
                  <g key={i}>
                    <rect x={x + 1.5} y={y + 1.5} width={c - 3} height={c - 3} rx={5} fill={eve ? cat[1] : a ? cat[0] : b ? cat[2] : t.fill.secondary} />
                    {(a || b) && (k < 5 || both) && <text x={x + c / 2} y={y + c / 2 + fs * 0.35} textAnchor="middle" fontSize={fs} fontWeight={600} fontFamily={t.font.mono} fill="#0D0D0D">{h.slice(0, 3)}</text>}
                    {(a || b) && k === 5 && !both && <circle cx={x + c / 2} cy={y + c / 2} r={4} fill={eve ? "#0D0D0D" : t.bg.base} />}
                    {both && k >= 2 && <rect x={x - 1} y={y - 1} width={c + 2} height={c + 2} rx={7} fill="none" stroke={found ? t.text.danger : t.text.primary} strokeWidth={3} />}
                  </g>
                );
              })}
              <text x={W - 4} y={y0 + (r + 0.5) * c + 5} textAnchor="end" fontSize={tight ? 13 : 14.5} fontWeight={k === 2 && r === m.row ? 700 : 500} fontFamily={t.font.mono} fill={k === 2 && r === m.row ? t.text.accent : t.text.primary}>{m.list[r]}</text>
            </g>
          ))}
          {k >= 3 && <text x={W - 4} y={H - 10} textAnchor="end" fontSize={tight ? 13 : 14.5} fontFamily={t.font.family} fill={t.text.primary}>Bob answers <tspan fontFamily={t.font.mono} fontWeight={600}>{m.answer}</tspan></text>}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 18, flex: "1 1 240px", minWidth: 0 }}>
          <div>
            <div style={{ ...t.font.label, fontFamily: t.font.family, color: t.text.secondary, marginBottom: 6 }}>The cell they share, in three pieces</div>
            <div role="img" aria-label={`The cell they share has three pieces. ${k >= 2 ? `Alice said ${m.list[m.row]}` : "Alice says the first"}, ${k >= 3 ? `Bob said ${m.answer}` : "Bob says the second"}, and ${k >= 4 ? `the key ${shared.slice(6, 14)} was never said` : "the third is never said: it is the key"}.`} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {piece(m.list[m.row], "Alice said it", k >= 2, cat[0])}{piece(m.answer, "Bob said it", k >= 3, cat[2])}{piece(shared.slice(6, 14), "secret: the key", k >= 4, t.text.primary)}
            </div>
          </div>
          <div role="img" aria-label={`Cells computed at this step: Alice 8, Bob ${k >= 2 ? 8 : 0}, Eve ${num(tried)}.`} style={{ display: "flex", flexWrap: "wrap", gap: "10px 26px" }}>
            <Reading value="8" label="Alice, cells" color={cat[0]} /><Reading value={k >= 2 ? "8" : "0"} label="Bob, cells" color={cat[2]} /><Reading value={num(tried)} label="Eve, cells" color={cat[1]} />
          </div>
        </div>
      </div>
      <Legend items={[{ color: cat[0], text: "computed by Alice" }, { color: cat[2], text: "computed by Bob", show: k >= 2 }, { color: cat[1], text: "computed by Eve (the dots mark what Alice and Bob did)", show: k === 5 }]} />
      {bar}
      <StableCaption index={at} items={TABLE_STEPS.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
      <div style={{ marginTop: 12 }}><Button label="New table" onClick={() => setRound(round + 1)} /></div>
    </div>
  );
}

/* ---------- Steering words through switches ---------- */
/** want[y] is the word that must leave on line y. The result has one list for each column of switches; entry i is true
    when the switch on lines 2i and 2i + 1 is crossed. The network is named after Václav Beneš. */
function settings(want: number[]): boolean[][] {
  const m = want.length, cols = 2 * Math.log2(m) - 1, out = Array.from({ length: cols }, () => Array<boolean>(m / 2).fill(false));
  const solve = (w: number[], depth: number, top: number) => {
    const n = w.length;
    if (n === 2) { out[depth][top / 2] = w[0] === 1; return; }
    const from: number[] = [], upper: (boolean | null)[] = Array(n).fill(null), up: number[] = [], down: number[] = [];
    w.forEach((x, y) => { from[x] = y; });
    for (let start = 0; start < n; start++) {               // two words that share a switch must take different halves
      let y = start;
      while (upper[y] === null) { upper[y] = true; const other = from[w[y] ^ 1]; upper[other] = false; y = other ^ 1; }
    }
    for (let y = 0; y < n; y++) (upper[y] ? up : down)[y >> 1] = w[y] >> 1;
    for (let i = 0; i < n / 2; i++) { out[depth][top / 2 + i] = !upper[from[2 * i]]; out[cols - 1 - depth][top / 2 + i] = !upper[2 * i]; }
    solve(up, depth + 1, top); solve(down, depth + 1, top + n / 2);
  };
  solve(want, 0, 0);
  return out;
}
/** The line a word goes to after column col, on the wires to the next column. */
function wireTo(line: number, col: number, m: number) {
  const cols = 2 * Math.log2(m) - 1, half = Math.log2(m) - 1;
  if (col >= cols - 1) return line;
  const size = col < half ? m >> col : m >> (cols - 2 - col), at = line % size, top = line - at;
  return top + (col < half ? (at % 2 ? size / 2 : 0) + (at >> 1) : at < size / 2 ? 2 * at : 2 * (at - size / 2) + 1);
}
const FETCH: { id: string; label: string; detail: string }[] = [
  { id: "one", label: "Fetch one word", detail: "Each switch lets one of two words through and drops the other. The list halves in every column, so the total stays below one switch for each word, however long the list is." },
  { id: "all", label: "Fetch every word", detail: "Now nothing may be dropped. A switch lets two words pass straight on, or swaps them. Your browser has set all the switches so that the words come out in the order asked for. Each time the list doubles, every word needs one more switch on average." },
];
const LETTERS = "ABCDEFGHIJKLMNOP", SIZES = Array.from({ length: 19 }, (_, i) => i + 2);
const line = (p: number[][]) => "M" + p.map(q => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" L");

function SteerWords() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [mode, setMode] = useState("one"), [m, setM] = useState(8), [round, setRound] = useState(22), [pick, setPick] = useState(-1);
  const all = mode === "all", depth = Math.log2(m), cols = all ? 2 * depth - 1 : depth, cat = t.dataviz.categorical, words = Array.from({ length: m }, (_, x) => x);
  const { want, set, target } = useMemo(() => { const next = numbers(round * 131 + m), mixed = mixedOrder(m, next), order = mixed.every((x, y) => x === y) ? mixed.reverse() : mixed; return { want: order, set: settings(order), target: Math.floor(next() * m) }; }, [m, round]);
  const word = !all ? target : pick >= 0 ? pick : want[Math.floor(m * 0.7)];
  const edge = tight ? 24 : 76, row = tight ? (m === 16 ? 19 : m === 8 ? 30 : 44) : m === 16 ? 21 : m === 8 ? 34 : 50, H = m * row + 26, dx = (W - 2 * edge) / cols, sw = Math.min(tight ? 8 : 18, dx * 0.24);
  const Y = (at: number) => 26 + (at + 0.5) * row, X = (c: number) => edge + (c + 0.5) * dx, mid = (x: number, c: number) => Y((x >> c) * (1 << c) + ((1 << c) - 1) / 2);
  /** The corners of a word's way through the switches, three for each column of the tree and two for each of the network. */
  const wayOf = (x: number) => {
    const p = [[edge, Y(x)]]; let at = x;
    for (let c = 0; c < cols; c++) {
      if (all) { p.push([X(c) - sw, Y(at)]); if (set[c][at >> 1]) at ^= 1; p.push([X(c) + sw, Y(at)]); at = wireTo(at, c, m); }
      else { const y = mid(x, c), z = mid(x, c + 1); p.push([X(c) - sw, y], [X(c) - sw, z + (y < z ? -5 : 5)], [X(c) + sw, z]); }
    }
    return [...p, [W - edge, p[p.length - 1][1]]];
  };
  const wires = all ? words.map(wayOf) : words.flatMap(x => words.slice(0, cols).filter(c => x % (1 << c) === 0).map(c => wayOf(x).slice(3 * c, 3 * c + 3)));
  const way = wayOf(word), g = useGrow(`${mode}${m}${round}${word}`, 1300), long = way.slice(1).map((q, i) => Math.hypot(q[0] - way[i][0], q[1] - way[i][1]));
  let left = g * long.reduce((a, b) => a + b, 0), at = 0; while (at < long.length - 1 && left > long[at]) left -= long[at++];
  const f = Math.min(1, left / Math.max(long[at], 0.01)), dot = [0, 1].map(i => way[at][i] + f * (way[at + 1][i] - way[at][i]));
  const count = all ? (m / 2) * cols : m - 1, each = (count / m).toFixed(2).replace(/0$/, ""), name = { fontSize: tight ? 13 : 15, fontWeight: 600, fontFamily: t.font.family } as const, small = { fontSize: 12.5, fontFamily: t.font.family, fill: t.text.secondary } as const;
  const CW = tight ? W : 400, bw = (CW - 34) / SIZES.length, base = 116;
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <Segmented options={FETCH.map(x => ({ value: x.id, label: x.label }))} value={mode} onChange={v => { setMode(v); setPick(-1); }} />
        <Segmented options={[4, 8, 16].map(x => ({ value: String(x), label: `${x} words` }))} value={String(m)} onChange={v => { setM(Number(v)); setPick(-1); }} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={all ? `${m} words pass through ${count} switches and leave in the order ${want.map(x => LETTERS[x]).join(", ")}` : `${count} switches bring word ${LETTERS[target]} out of a list of ${m}`}>
        <text x={0} y={14} {...small}>{tight ? "the list" : "the list, as stored"}</text>
        <text x={W} y={14} textAnchor="end" {...small}>{all ? (tight ? "as asked" : "in the order asked for") : tight ? "asked for" : "the word asked for"}</text>
        {wires.map((p, i) => <path key={i} d={line(p)} fill="none" stroke={t.border.strong} strokeWidth={1.3} />)}
        {Array.from({ length: cols }, (_, c) => words.slice(0, all ? m / 2 : m >> (c + 1)).map(i => {
          const y1 = all ? Y(2 * i) - Math.min(8, row * 0.34) : mid(i << (c + 1), c + 1) - Math.min(13, row * 0.5), y2 = all ? Y(2 * i + 1) + Math.min(8, row * 0.34) : y1 + 2 * Math.min(13, row * 0.5);
          return <rect key={`${c}.${i}`} x={X(c) - sw} y={y1} width={2 * sw} height={y2 - y1} rx={Math.min(6, sw)} fill={t.fill.secondary} stroke={t.border.strong} strokeWidth={1.3} />;
        }))}
        <path d={line(way)} fill="none" stroke={cat[0]} strokeWidth={tight ? 3.5 : 4.5} strokeLinejoin="round" strokeLinecap="round" opacity={0.85} />
        {words.map(x => (
          <g key={x} onClick={() => all && setPick(x)} style={{ cursor: all ? "pointer" : "default" }}>
            <rect x={0} y={Y(x) - row / 2} width={edge} height={row} fill="transparent" />
            <text x={edge - (tight ? 7 : 12)} y={Y(x) + 5} textAnchor="end" {...name} fill={x === word ? t.text.accent : t.text.primary}>{LETTERS[x]}</text>
          </g>
        ))}
        {(all ? want : [target]).map((x, y) => <text key={y} x={W - edge + (tight ? 7 : 12)} y={(all ? Y(y) : way[way.length - 1][1]) + 5} {...name} fill={x === word ? t.text.accent : t.text.primary}>{LETTERS[x]}</text>)}
        <circle cx={dot[0]} cy={dot[1]} r={tight ? 6 : 9} fill={cat[0]} stroke={t.bg.base} strokeWidth={2} />
      </svg>
      <div style={{ display: "flex", flexWrap: "wrap", gap: tight ? 14 : 36, alignItems: "center", marginTop: 14 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 28px", flex: "1 1 220px", alignItems: "center" }}>
          <div role="img" aria-label={`${count} switches for a list of ${m} words, which is ${each} for each word.`} style={{ display: "flex", flexWrap: "wrap", gap: "12px 28px" }}>
            <Reading value={String(count)} label="Switches" /><Reading value={each} label="For each word in the list" color={all ? cat[1] : cat[2]} />
          </div>
          <Button label={all ? "New order" : "Ask for another word"} onClick={() => { setRound(round + 1); setPick(-1); }} />
        </div>
        <svg viewBox={`0 0 ${CW} ${base + 24}`} width={CW} style={{ display: "block", flex: "0 1 auto", maxWidth: "100%" }} role="img" aria-label="Switches for each word in the list, for lists from 4 words to a million. Fetching one word stays below one. Fetching every word climbs from 1.5 to 19.5.">
          <text x={0} y={12} {...small}>switches for each word in the list, as the list grows</text>
          {[0, 10, 20].map(v => <g key={v}><line x1={26} x2={CW} y1={base - v * 4.5} y2={base - v * 4.5} stroke={t.border.weak} /><text x={20} y={base + 4 - v * 4.5} textAnchor="end" {...small}>{v}</text></g>)}
          {SIZES.map((s, i) => <g key={s} opacity={2 ** s === m ? 1 : 0.55}>{[s - 0.5, 1 - 2 ** -s].map((v, j) => <rect key={j} x={30 + (i + 0.46 * j) * bw} y={base - v * 4.5} width={bw * 0.44} height={v * 4.5} fill={cat[1 + j]} />)}</g>)}
          {[{ s: 2, x: "4" }, { s: 10, x: "a thousand" }, { s: 20, x: "a million words" }].map(a => <text key={a.s} x={a.s === 20 ? CW : 30 + (a.s - 1.55) * bw} y={base + 18} textAnchor={a.s === 20 ? "end" : "middle"} {...small}>{a.x}</text>)}
        </svg>
      </div>
      <Legend items={[{ color: cat[1], text: "every word fetched" }, { color: cat[2], text: "one word fetched" }]} />
      <StableCaption index={all ? 1 : 0} items={FETCH.map(x => <><b>{x.label}.</b> {x.detail}</>)} />
    </div>
  );
}

/* ---------- Beat 6 of 8: the note's small example, with every case counted ---------- */
const CASES = Array.from({ length: 8 }, (_, i) => [(i >> 2) & 1, (i >> 1) & 1, i & 1]);
const majority = (b: number[]) => (b[0] + b[1] + b[2] >= 2 ? 1 : 0), odd = (b: number[]) => (b[0] + b[1] + b[2]) % 2;
const TRY: string[] = [
  "You see the first bit. Press a button to change what you say when it is 0, or when it is 1.",
  "6 of 8. That is the best there is with one bit. Now look at two.",
  "You see two bits, so your rule has four answers. Can you get past 6?",
  "6 of 8 again. The second bit did not help, and no other rule does better. The lower number never moved from 4.",
  "All three bits, and you are right every time. In the note, this is the big fetch that a small circuit cannot do.",
];

function BeatSix() {
  const t = useGrokTheme();
  const { box, tight } = useRoom();
  const [seen, setSeen] = useState(1), [say, setSay] = useState<Record<string, number>>({});
  const views = seen === 1 ? ["0", "1"] : seen === 2 ? ["00", "01", "10", "11"] : [], answer = (b: number[]) => (seen === 3 ? majority(b) : say[b.slice(0, seen).join("")] ?? 0);
  const right = CASES.filter(b => answer(b) === majority(b)).length, flipped = CASES.filter(b => 1 - answer(b) === odd(b)).length, k = seen === 3 ? 4 : (seen - 1) * 2 + (right >= 6 ? 1 : 0);
  const cell = { padding: tight ? "3px 4px" : "4px 10px", textAlign: "center" } as const;
  return (
    <div ref={box}>
      <Segmented options={[{ value: "1", label: "See one bit" }, { value: "2", label: "Two" }, { value: "3", label: "All three" }]} value={String(seen)} onChange={v => setSeen(Number(v))} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: tight ? 12 : 40, alignItems: "center", marginTop: 12 }}>
        <div style={{ flex: "1 1 260px", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", minHeight: 38 }}>
            {views.map(v => <Button key={v} label={`See ${v.split("").join(" ")}: say ${say[v] ?? 0}`} onClick={() => setSay({ ...say, [v]: 1 - (say[v] ?? 0) })} />)}
          </div>
          <div role="img" aria-label={`With these answers you are right about the majority in ${right} of 8 cases. Flip them, and you are right about odd or even in ${flipped} of 8.`} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <Reading value={`${right} of 8`} label="You are right about the majority" color={right >= 6 ? t.text.success : t.text.danger} />
            <Reading value={`${flipped} of 8`} label="Flip your answers: right about odd or even" color={t.dataviz.categorical[1]} />
          </div>
        </div>
        <table style={{ flex: "1 1 280px", minWidth: 0, maxWidth: 520, borderCollapse: "separate", borderSpacing: "0 4px", fontFamily: t.font.family, fontSize: 14, lineHeight: "18px", color: t.text.primary, display: "table" }}>
          <thead><tr>{["the bits", "majority", "odd?", "you say", "result"].map((h, i) => <th key={i} style={{ ...cell, textAlign: i ? "center" : "left", fontWeight: 560, fontSize: 13, color: t.text.secondary }}>{h}</th>)}</tr></thead>
          <tbody>
            {CASES.map((b, i) => {
              const hit = answer(b) === majority(b);
              return (
                <tr key={i} style={{ background: hit ? t.fill.successSubtle : t.fill.dangerSubtle }}>
                  <td style={{ ...cell, textAlign: "left", borderTopLeftRadius: 8, borderBottomLeftRadius: 8 }}>
                    <span role="img" aria-label={b.join(" ") + (seen < 3 ? `, you see ${b.slice(0, seen).join(" ")}` : "")}><svg viewBox="0 0 80 26" width={80} height={26} style={{ display: "block" }} aria-hidden="true">
                      {b.map((bit, j) => (
                        <g key={j}>
                          <rect x={j * 27 + 1} y={1} width={24} height={24} rx={5} fill={j < seen ? t.dataviz.categorical[0] : "none"} stroke={j < seen ? "none" : t.border.strong} strokeWidth={1.5} strokeDasharray="3 3" />
                          <text x={j * 27 + 13} y={18} textAnchor="middle" fontSize={14} fontWeight={650} fontFamily={t.font.mono} fill={j < seen ? "#0D0D0D" : t.text.tertiary}>{bit}</text>
                        </g>
                      ))}
                    </svg></span>
                  </td>
                  <td style={cell}>{majority(b)}</td><td style={cell}>{odd(b)}</td><td style={{ ...cell, fontWeight: 650 }}>{answer(b)}</td>
                  <td style={{ ...cell, borderTopRightRadius: 8, borderBottomRightRadius: 8, fontWeight: 650, color: hit ? t.text.success : t.text.danger }}>{hit ? "right" : "wrong"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <StableCaption index={k} items={TRY} />
    </div>
  );
}

/* ---------- How far does Eve have to walk? ---------- */
const WALK: { id: string; label: string; doublings: number; far: string; detail: string }[] = [
  { id: "n20", label: "Note 20", doublings: 0, far: "1 cm", detail: "She stands where you stand. The proof promises nothing at this size. It starts only at sizes that nobody could build, and the head start is tiny even there." },
  { id: "n88", label: "Note 88", doublings: Math.log2(1.07), far: "1.07 cm", detail: "This sister note assumes nothing either, and it is made for this size. Eve needs 7% more gates, if the bits that Alice and Bob send are not counted. The note calls that worthless as protection." },
  { id: "merkle", label: "Merkle's table", doublings: 41, far: "22 million km", detail: "Up to 57 times as far as the Moon, with a hash as one step. This is the square: 2⁴² steps each against 2⁸⁴. It needs a hash function without a shortcut, and that is a guess." },
  { id: "useful", label: "A useful lock", doublings: 85, far: "41 million light-years", detail: "Sixteen times as far as the Andromeda galaxy. That is 2¹²⁸ steps, the strength of a 128-bit key. Against today's computers, AES and the usual elliptic curves are believed to get about this far, but nobody has proved it." },
];
const MARKS = [
  { cm: 0, name: "you: 1 cm", short: "you: 1 cm" }, { cm: 6.625, name: "a marathon", short: "marathon" }, { cm: 10.585, name: "the Moon", short: "Moon" },
  { cm: 13.175, name: "the Sun", short: "Sun" }, { cm: 18.604, name: "the nearest star", short: "star" }, { cm: 24.374, name: "the Andromeda galaxy", short: "Andromeda" },
];

function EveWalk() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("n20");
  const k = Math.max(0, WALK.findIndex(x => x.id === id)), cat = t.dataviz.categorical, y = 78, x0 = tight ? 16 : 44, unit = (W - x0 - (tight ? 14 : 44)) / 26.5;
  const ex = x0 + WALK[k].doublings * Math.log10(2) * unit, move = `transform .9s ${t.motion.easing}`, late = ex > W * 0.6;
  return (
    <div ref={box}>
      <Segmented options={WALK.map(x => ({ value: x.id, label: x.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${tight ? 128 : 112}`} width="100%" style={{ display: "block", marginTop: 12 }} role="img" aria-label={`If the work of Alice and Bob is one centimeter, Eve's is ${WALK[k].far}`}>
        <line x1={x0} x2={W - 6} y1={y} y2={y} stroke={t.border.strong} strokeWidth={3} strokeLinecap="round" />
        {Array.from({ length: 27 }, (_, i) => <line key={i} x1={x0 + i * unit} x2={x0 + i * unit} y1={y} y2={y + 6} stroke={t.border.strong} strokeWidth={1.5} />)}
        <rect x={0} y={y - 3} width={1} height={6} fill={cat[1]} style={{ transform: `translateX(${x0}px) scaleX(${Math.max(0.01, ex - x0)})`, transition: move }} />
        {MARKS.map((a, i) => {
          const x = x0 + a.cm * unit, low = tight && i % 2 ? 42 : 24, last = i === 5 && tight;
          return <g key={a.name}><line x1={x} x2={x} y1={y - 5} y2={y + low - 12} stroke={t.text.secondary} strokeWidth={2} /><text x={i === 0 ? Math.max(0, x - (tight ? 14 : 30)) : last ? W : x} y={y + low + 1} textAnchor={i === 0 ? "start" : last ? "end" : "middle"} fontSize={tight ? 12 : 13.5} fontFamily={t.font.family} fill={t.text.primary}>{tight ? a.short : a.name}</text></g>;
        })}
        <circle cx={x0} cy={y} r={7} fill={cat[0]} stroke={t.bg.base} strokeWidth={2} />
        <g style={{ transform: `translateX(${ex}px)`, transition: move }}>
          <line x1={0} x2={0} y1={y - 4} y2={y - 32} stroke={t.text.primary} strokeWidth={2} /><circle cx={0} cy={y - 42} r={12} fill={cat[1]} stroke={t.bg.base} strokeWidth={2} />
          <text x={late ? -18 : 18} y={y - 37} textAnchor={late ? "end" : "start"} fontSize={tight ? 14 : 17} fontWeight={650} fontFamily={t.font.family} fill={t.text.primary}>Eve: {WALK[k].far}</text>
        </g>
      </svg>
      <div style={{ fontFamily: t.font.family, fontSize: 13, lineHeight: "18px", color: t.text.secondary, marginTop: 4 }}>Each tick is ten times as far as the one before it.</div>
      <StableCaption index={k} items={WALK.map(x => <><b>{x.label}: {x.far}.</b> {x.detail}</>)} />
    </div>
  );
}

const L = "#/lesson/", P = "#/page/";

export default function NothingAssumed() {
  return (
    <Page title="Notes 6 · Security with nothing assumed" width="wide" summary="Almost all encryption rests on an educated guess that some problem is hard. What can two strangers still prove without guessing, and how much is it worth? Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>When your browser locks a connection, the lock holds because certain math problems seem to be hard. Nobody has proved that they are. It is an educated guess, backed by many years of failed attacks. This lesson asks what is left when you may not guess at all.</Text>
        <Text>The old answer is the one-time pad: a random key as long as the message, used once. But both sides need that key beforehand. Note 20 of the crypto-notes claims an answer for strangers: encryption that provably costs more to break than to use. The extra is far too small to protect anything, and nothing changes for your certificates. What makes it interesting is that it can be proved at all.</Text>
        <Fold title="New to this? Four words you need" hint="the ones this lesson leans on">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Assumption", "Something a proof takes for granted, such as that a certain problem is hard. This lesson also calls it a guess."],
            ["Gate and circuit", "A gate is the smallest step of a chip: one or two bits in, one bit out. A circuit is a fixed network of gates. Its size is the number of gates."],
            ["Hash function", "A public recipe that turns any input into a short fingerprint. SHA-256 is one."],
            ["Head start", "How much more work it takes to break a lock than to use it. The note calls it the gap."],
          ]} />
          <Fold title="Where to read more first" level={2}>
            <BulletList items={[
              "Keys, ciphers, hash functions and the key exchange of the web: CS 1.",
              "Assumptions, with pictures: Notes 2. Gates and circuits, with pictures: Notes 18.",
              "Merkle's puzzles, which this lesson builds on: Notes 3.",
            ]} />
            <Fold title="Edge case: what these proofs cannot promise" level={3}>
              <Text>The proofs in this lesson are about a scheme on paper and a listener who only listens. They say nothing about a stolen key, a bug in the software, or someone who reads over your shoulder.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Almost every lock rests on a guess">
        <Text>Sort locks by two questions. Do both sides need a shared key first? Does the lock rest on a guess about what is hard? That makes four corners. Now suppose that the guesses turn out to be wrong, and see which locks are left.</Text>
        <FourCorners />
        <Fold title="How it works" hint="why nobody proves that the problems are hard">
          <Text>Such a proof would settle a famous open question, called P against NP. Is everything that is quick to check also quick to find? You can check a guess at a private key quickly against the public key. So if the answer were yes, no private key would be safe. Whoever proves that public keys withstand every fast attacker has answered the question. The Clay Mathematics Institute still lists it as unsolved.</Text>
          <Fold title="Technical detail" level={2} hint="proofs without a guess before note 20">
            <Text>The lower row is older than note 20. Some earlier proofs hold only against a listener with little memory, or one whose circuit has few layers. Others set no such limit, but the extra work stays below a small fixed factor, however large you make the scheme. The note lists them.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Nothing assumed does not mean no limits. The pad holds against any amount of computing. Note 20 holds only against someone with too few gates.",
                "A one-time pad hides a message. It does not show whether someone changed it on the way.",
                "Quantum key distribution takes another road, with physics and special equipment. But each side still has to know who is at the other end, and that takes a key in place or signatures.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="A one-time pad at work" hint="the hotline of 1963">
          <Text>In June 1963 the United States and the Soviet Union agreed on a direct line for emergencies. It was never a red telephone. Teleprinters sent the messages, protected with one-time key tapes. Each side made the tapes for its own messages, and its embassy delivered them at the other end. That is the price of this corner: somebody has to carry the key.</Text>
        </Fold>
      </Section>

      <Section heading="Merkle's table: you need a little, Eve a lot">
        <Text>How can strangers get ahead of a listener at all? In 1974 Ralph Merkle found a way (Notes 3). You can draw it as a table that anyone may compute, one cell for each step.</Text>
        <Text>Each row is one puzzle. The strangers, Alice and Bob, need a few cells each. Eve, who listens, does not know which ones, so she has to search. The cells here are real SHA-256 hashes, and your browser really runs the search.</Text>
        <MerkleTable />
        <Text>With a million rows and columns, Alice and Bob would each compute a million cells, and Eve up to a trillion. But these cells are hashes, and nobody has proved that a hash function has no shortcut. That is a guess once more. To assume nothing, you need cells that cost something for a reason you can prove.</Text>
        <Fold title="How it works" hint="what your browser computes">
          <Text>Each cell is the SHA-256 hash of a table number, a row and a column. Its first three digits are the first piece, and the next three are the second. Eight more are the key. Eve takes the cells in a mixed order and stops at the first one where both pieces fit.</Text>
          <Fold title="Technical detail" level={2} hint="can anyone do better?">
            <Text>Not with a hash function alone, as long as it is used as a sealed box. If Alice and Bob do twice the work, Eve's goes up four times, and that square is the ceiling. Notes 3 tells who proved it.</Text>
            <Fold title="Edge case: two cells that begin alike" level={3}>
              <Text>Then Bob or Alice could pick the wrong one. The toy skips such tables. In the scheme of note 20, whoever notices a clash says so.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A chip has to steer every word">
        <Text>In note 20, computing a cell means a plain chore instead: fetching words, which are small blocks of data, from a long list. A computer jumps to any word in one step. A circuit is a fixed network of gates, and it cannot jump. Its wires are laid before anyone asks, so every word has to be steered through switches. What does that cost for one word, and what for all of them?</Text>
        <SteerWords />
        <Text>In a list of a million words, fetching one word takes about a million switches, because the whole list has to pass by. Fetching them all in a random order takes about 20 million. Alice and Bob fetch a few words. Eve in effect has to fetch a large share of them all, and that is her only trouble.</Text>
        <Fold title="How it works" hint="a few words against all of them">
          <Table columns={["Words fetched", "Gates for each bit of the list"]} rows={[
            ["One", "A fixed number, however long the list"],
            ["A small share, say 130 words out of a million", "Still a fixed number, by a circuit of Holmgren and Rothblum"],
            ["All of them, in a random order", "More than any fixed number, note 139 claims, at least for certain lengths that turn up again and again"],
          ]} />
          <Fold title="Technical detail" level={2} hint="could a cleverer circuit do better?">
            <Text>Only a little better, with switches alone. Eight words can stand in 40,320 different orders, and 15 switches with two positions each have only 32,768 settings. So you need at least 16, and the picture uses 20. The same count shows that the price for each word has to grow with the list.</Text>
            <Text>A circuit can also mix words together and take them apart again. That does save a little, as a recent construction shows. But note 139 claims that no trick gets the price down to a fixed number of gates for each bit. Notes 18 tells that story.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Is a computer not made of chips? It is, and its memory has gates for every stored bit. The note would count all of them at every visit. A computer counts one step. Count its way, and Eve's trouble is gone.",
                "The picture counts switches only. Working out how to set them costs gates too.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Why Eve finds no shortcut">
        <Text>Eve does not have to play along. Maybe a clever circuit finds the key without computing many cells. The note rules that out without looking inside her circuit. Here is a small example of how. The key is the majority of three secret bits: 1 if at least two of them are 1. You are Eve. Can you be right in more than 6 of the 8 cases without paying for the last bit?</Text>
        <BeatSix />
        <Text>You cannot, and here is why. Flip your answers, and you are guessing at another question: is the number of ones odd? Without the last bit, any guess at that is a coin toss, 4 of 8.</Text>
        <Text>But the majority and that question have opposite answers in 6 of the 8 cases, so flipping costs you at most 2 hits. With 7 hits on the majority you would keep at least 5 on odd or even, and that cannot be.</Text>
        <Fold title="How it works" hint="the same idea, much larger">
          <Text>In the note Eve may look at every bit of the lists. But bringing all those bits together costs her too much. To tell odd from even over a large share of the cells, she would need the big fetch that a small circuit cannot do. So every small circuit is as good as blind to questions that involve many cells at once.</Text>
          <Text>What is left are sums of small questions. The puzzles are built so that no such sum gives the key away.</Text>
          <Fold title="Technical detail" level={2} hint="why Merkle's puzzles had to change">
            <Text>A quantum search is such a sum of small questions, and it finds the key of Merkle's own table quickly. So that table fails the test, even if Eve has no quantum computer. The note changes the puzzles. Alice takes a group of cells in each row, picked from a public list of overlapping groups. Bob picks a group of rows in the same way.</Text>
            <Fold title="Edge case: a quantum Eve" level={3}>
              <Text>The effort pays off. The same argument covers both kinds of Eve, so the note proves its head start against ordinary and quantum circuits alike.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="How big is the head start?">
        <Text>Say that Alice and Bob together spend about 9 trillion steps, which is a size that hardware can handle. Draw that work as a walk of one centimeter. How far does Eve have to walk?</Text>
        <EveWalk />
        <Text>So do not read "nothing assumed" as "safe to use". It means one thing only: there is no guess that could turn out to be wrong.</Text>
        <Fold title="How it works" hint="how the head start grows">
          <Text>The scheme takes n gates to use. Breaking it takes n times a factor that grows with log n. Here log n is how often you have to double 1 to reach n: for 9 trillion, 43 times. The factor is log n raised to a tiny power. So it never stops growing, but it grows at a crawl.</Text>
          <Fold title="Technical detail" level={2} hint="how slow is a crawl?">
            <Text>The note also breaks its own scheme, by sorting the lists. That attack caps the factor at about the 400th root of log n, leaving fixed multiples aside. For the cap to double, log n has to become 2⁴⁰⁰ times as large, and 2⁴⁰⁰ is a number with 121 digits. What the note proves lies far below the cap.</Text>
            <Fold title="Edge case: where the proof begins" level={3}>
              <Text>The note cannot say how large n has to be. But with its settings, log n has to be at least 2⁵²⁰⁰, a number with 1,566 digits. Give every atom in the observable universe one digit of n to hold, and you would hardly have started.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the note adds">
        <Text>Put the pieces together and you have the scheme of note 20. Each cell of its table answers an odd-or-even question about words in public lists. Alice and Bob fetch a few of the words, and Eve would need a large share of them. Many small tables together yield a one-time pad for the message. The lists are public, so no courier is needed.</Text>
        <Trust one>Lean, a program that checks mathematics line by line, accepts the proofs of the main theorem, of the lower bound under it and of the attacks. They rest on nothing but Lean's three basic rules of logic. Three outside projects ran that check again, and it passed. We found no review of the note by an expert.</Trust>
        <Fold title="Encryption with nothing assumed" hint="note 20">
          <Text>The note proves that some public-key encryption scheme takes more gates to break than to use. The head start is small, but it grows without end as the scheme grows. It holds for every circuit that Eve might build, ordinary or quantum.</Text>
          <Fold title="How the proof works" level={2}>
            <BulletList items={[
              "Fetching a few words is cheap for a circuit. Fetching a large share of them, in a random order, is not. That comes from note 139.",
              "So a small circuit can say almost nothing about odd-or-even questions that involve many cells.",
              "The puzzles are built so that sums of small questions say almost nothing about the key.",
              "One table hides its key bit only weakly. The scheme uses many small tables and mixes their key bits into the pad.",
            ]} />
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It does not say that the scheme is safe. The note says that it would keep no data safe.",
                "It does not cover ordinary computers. One that jumps to any word breaks the scheme in about as many steps as it takes to use it.",
                "It covers one message for each key. Eve has to fetch the words only once, so with many messages to one key her extra work melts away.",
                "It does not settle P against NP, and it does not touch any key or certificate in use.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(20)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>Proofs without a guess are rare, so the list is short.</Text>
        <People people={PEOPLE} />
        <Fold title="A proof that was itself a secret" hint="Shannon, 1949">
          <Text>Shannon first wrote up this work in a confidential report. The famous paper came out in 1949, with a footnote saying that the report had been declassified. It also shows the catch: for a cipher this strong, the key has to be at least as long as the message.</Text>
        </Fold>
        <Fold title="Almost twice" hint="Hiltgen, 1992">
          <Text>In 1992 Alain Hiltgen built functions that take almost twice as many gates to undo as to compute, and proved it with nothing assumed. The proof stops at a factor of two, and it does not give strangers a way to share a secret.</Text>
          <Fold title="Why so little?" level={2}>
            <Text>Proving that something takes many gates is very hard. For decades the best proofs of this kind stopped at a few gates for each bit of the input. In November 2026 a preprint from OpenAI on multiplying matrices went further, as outsiders noticed within a day. Note 139 claims a proof of its own, and Notes 18 has the whole story.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Almost every lock we use rests on a guess that some problem is hard.",
          "A one-time pad needs no guess, but somebody has to deliver the key first.",
          "Note 20 claims a lock for strangers with nothing assumed: breaking it provably takes more gates than using it.",
          "It works because a circuit has to steer data through switches. Fetching a few words is cheap, and fetching them all is not.",
          "The head start is far too small to protect anything, and an ordinary computer gets around it.",
          "What counts is the proof. Nobody should use the scheme, and nothing changes for certificates.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (key exchange, Diffie-Hellman and ECDHE)", href: `${L}1?s=key-exchange-diffie-hellman-and-ecdhe` },
          { title: "CS 18 · Post-quantum cryptography (the guesses behind the new algorithms)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "Notes 3 · Merkle's puzzles and the square", href: L + "24" },
          { title: "Notes 18 · Why “hard” is so hard to prove", href: L + "39" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers and the people">
          <LinkCards links={[
            noteCard(20), noteCard(139), noteCard(88),
            { title: "Communication Theory of Secrecy Systems (Shannon, 1949)", site: "University of Wisconsin", href: "https://pages.cs.wisc.edu/~rist/642-spring-2014/shannon-secrecy.pdf" },
            { title: "One-time pad", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/One-time_pad" },
            { title: "The hotline agreement of June 20, 1963", site: "Yale Law School", href: "https://avalon.law.yale.edu/20th_century/sov003.asp" },
            { title: "Washington-Moscow hotline: the machines and the key tapes", site: "Crypto Museum", href: "https://www.cryptomuseum.com/crypto/hotline/index.htm" },
            { title: "P vs NP", site: "Clay Mathematics Institute", href: "https://www.claymath.org/millennium/p-vs-np/" },
            { title: "Quantum key distribution: what it does and does not solve", site: "NSA", href: "https://www.nsa.gov/Cybersecurity/Quantum-Key-Distribution-QKD-and-Quantum-Cryptography-QC/" },
            { title: "1974: Merkle's own account of the puzzles", site: "Ralph Merkle", href: "https://www.ralphmerkle.com/1974/" },
            { title: "Linear-Size Boolean Circuits for Multiselection (Holmgren and Rothblum, 2024)", site: "Dagstuhl", href: "https://drops.dagstuhl.de/entities/document/10.4230/LIPIcs.CCC.2024.11" },
            { title: "Clos network, with the Beneš network of the drawing", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Clos_network" },
            { title: "Provably Secure Cryptographic Constructions, with Hiltgen's functions (Nikolenko)", site: "HSE University", href: "https://publications.hse.ru/pubs/share/folder/ssojsrycsp/74034871.pdf" },
            { title: "The list-distinctness theorem and lower bounds for circuits (Weis, 2026)", site: "GitHub", href: "https://github.com/danielweis/list-distinctness-circuits" },
            { title: "Outside re-run of the Lean proofs", site: "jasonphillip on GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Outside audit of the notes, done with AI", site: "rpinho on GitHub", href: "https://github.com/rpinho/crypto-notes-audit" },
            { title: "A third outside re-run, of eight notes", site: "tonerio on GitHub", href: "https://github.com/tonerio/cryptonotes_kernel_audit" },
            { title: "Justin Holmgren, own page, a copy of August 2026", site: "Internet Archive", href: "https://web.archive.org/web/20260818133300/https://justinholmgren.com/academic.html" },
            { title: "Ron Rothblum", site: "Technion", href: "https://www.cs.technion.ac.il/~rothblum/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
