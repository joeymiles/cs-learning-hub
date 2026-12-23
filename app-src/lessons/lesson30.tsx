// Lesson 30 in the code; Notes 9 on screen. Written from notes 94 and 95 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, Input, BulletList, NumberedList, LinkCards, useGrokTheme, useState, useMemo, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useGrow, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Joan Daemen", known: "Belgian cryptographer. Co-designer of AES, with Rijmen, and of the hash function behind SHA-3", here: "One of the four designers of the sponge" },
  { name: "Guido Bertoni", known: "Co-founder of the security firm Security Pattern. Co-designer of the hash function behind SHA-3", here: "One of the four designers of the sponge" },
  { name: "Michaël Peeters", known: "Cryptographer at STMicroelectronics. Co-designer of the hash function behind SHA-3", here: "One of the four designers of the sponge" },
  { name: "Gilles Van Assche", known: "Cryptographer at STMicroelectronics. Co-designer of the hash function behind SHA-3", here: "One of the four designers of the sponge" },
  { name: "Gilles Brassard", known: "Professor at the Université de Montréal. Shared the 2025 Turing Award with Charles Bennett for work on quantum information", here: "Found the fast quantum search for collisions in 1997, with Peter Høyer and Alain Tapp" },
  { name: "Daniel J. Bernstein", known: "Professor at the University of Illinois Chicago. Designs ciphers and studies how designs break", here: "Argued in 2009 that this search costs more than it saves" },
  { name: "Scott Aaronson", known: "Professor at the University of Texas at Austin. Studies what quantum computers can and cannot do", here: "Listed the memory question as an open problem in 2021" },
  { name: "Mark Zhandry", known: "Associate professor at Stanford. Works on cryptography and quantum computing", here: "Showed in 2018 how a helper in a proof can keep notes that vanish" },
];

export const TERMS: Term[] = [
  ["Sponge", "A way to build a hash: soak up the message block by block, stir after each block, squeeze out the answer."],
  ["State", "The bits that a sponge stirs. SHA-3 has 1,600 of them."],
  ["Outer part (rate)", "The part of the state that takes in the message and gives out the hash."],
  ["Inner part (capacity)", "The part of the state that no block touches and no hash shows. Its size limits the strength."],
  ["Collision", "Two different inputs with the same hash."],
  ["Ideal hash (random oracle)", "An imaginary hash function whose answers are pure chance. Used to prove what a hash can do as a sealed box."],
  ["Indifferentiable", "Cannot be told from an ideal hash, not even by someone who may use the stirring step too."],
  ["Grover's algorithm", "Quantum search: finds one item among n in about √n steps."],
  ["Superposition", "A quantum state that holds several values at once. Reading it gives just one of them."],
  ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
/** 2 to the power n, written with a raised number: 2⁸⁵. */
const pow = (n: number) => "2" + String(Math.round(n)).split("").map(d => SUP[Number(d)]).join("");

/** SHA-3's stirring step, worked out from the rules in FIPS 202: where each of the 25 words goes in a round, how far
    it is turned, and the 24 round constants. A word has 64 bits, kept as two halves of 32, low half first. */
const PLAN = (() => {
  const dist = new Int32Array(25), from = new Int32Array(25), turn = new Int32Array(25), lo = new Int32Array(24), hi = new Int32Array(24);
  for (let t = 0, x = 1, y = 0; t < 24; t++) { dist[x + 5 * y] = (((t + 1) * (t + 2)) / 2) % 64; [x, y] = [y, (2 * x + 3 * y) % 5]; }
  for (let i = 0; i < 25; i++) { const x = i % 5, y = (i - x) / 5; from[i] = ((x + 3 * y) % 5) + 5 * x; turn[i] = dist[from[i]]; }
  for (let i = 0, r = 1; i < 24; i++) for (let j = 0; j < 7; j++) { const bit = (1 << j) - 1; if (r & 1) { if (bit < 32) lo[i] |= 1 << bit; else hi[i] |= 1 << (bit - 32); } r = r & 128 ? (r << 1) ^ 0x171 : r << 1; }
  return { from, turn, lo, hi };
})();
const mix = new Int32Array(10), moved = new Int32Array(50);
/** Stirs a state of 1,600 bits in place. rounds: 24 for the real thing, fewer to look inside. */
function stir(s: Int32Array, rounds = 24) {
  for (let i = 0; i < rounds; i++) {
    for (let x = 0; x < 10; x++) mix[x] = s[x] ^ s[x + 10] ^ s[x + 20] ^ s[x + 30] ^ s[x + 40];
    for (let x = 0; x < 10; x += 2) {
      const p = (x + 8) % 10, n = (x + 2) % 10;
      const a = mix[p] ^ ((mix[n] << 1) | (mix[n + 1] >>> 31)), b = mix[p + 1] ^ ((mix[n + 1] << 1) | (mix[n] >>> 31));
      for (let y = x; y < 50; y += 10) { s[y] ^= a; s[y + 1] ^= b; }
    }
    for (let k = 0; k < 25; k++) {
      const far = PLAN.turn[k] > 31 ? 1 : 0, t = PLAN.turn[k] % 32, a = s[2 * PLAN.from[k] + far], b = s[2 * PLAN.from[k] + 1 - far];
      moved[2 * k] = t ? (a << t) | (b >>> (32 - t)) : a;
      moved[2 * k + 1] = t ? (b << t) | (a >>> (32 - t)) : b;
    }
    for (let y = 0; y < 50; y += 10) for (let x = 0; x < 10; x++) s[y + x] = moved[y + x] ^ (~moved[y + ((x + 2) % 10)] & moved[y + ((x + 4) % 10)]);
    s[0] ^= PLAN.lo[i]; s[1] ^= PLAN.hi[i];
  }
  return s;
}
/** Adds bytes to the outer part, from byte 0 on: this is the XOR of the standard. */
function soak(s: Int32Array, bytes: number[]) { bytes.forEach((b, i) => { s[i >> 2] ^= b << (8 * (i % 4)); }); return s; }
/** The first `count` bytes of a state. */
const front = (s: Int32Array, count: number) => Array.from({ length: count }, (_, i) => (s[i >> 2] >>> (8 * (i % 4))) & 255);
/** The last block: what is left of the message, then SHA-3's end mark, and a 1 in the last place of the outer part. */
function lastBlock(rest: number[], outer: number) { const b = [...rest, 6, ...new Array<number>(outer - rest.length - 1).fill(0)]; b[outer - 1] ^= 128; return b; }
/** A sponge with 32 bytes of hash. outer: the bytes of the outer part, 136 for SHA3-256. */
function sponge(message: number[], outer = 136) {
  const s = new Int32Array(50), whole = message.length - (message.length % outer);
  for (let at = 0; at < whole; at += outer) stir(soak(s, message.slice(at, at + outer)));
  return front(stir(soak(s, lastBlock(message.slice(whole), outer))), 32).map(b => b.toString(16).padStart(2, "0")).join("");
}
/* ---------- end of the SHA-3 code ---------- */

const asBytes = (text: string) => Array.from(new TextEncoder().encode(text));

/** Two of the examples that NIST publishes for SHA3-256, with the right answers. The reader's browser works them out. */
const NIST: { message: string; bytes: number[]; hash: string }[] = [
  { message: "the empty message", bytes: [], hash: "a7ffc6f8bf1ed76651c14756a061d662f580ff4de43b49fa82d80a4b80f8434a" },
  { message: "1,600 bits, two blocks long", bytes: new Array<number>(200).fill(0xa3), hash: "79f38adec5c20307a98ef76e8324afbfd46cfd81b22e3973c65fa1bd9de31787" },
];
function SelfCheck() {
  const right = useMemo(() => NIST.every(e => sponge(e.bytes) === e.hash), []);
  return <Text>NIST publishes examples with the right answers. Your browser has just worked out two of them, {NIST[0].message} and one of {NIST[1].message}. {right ? "Both match." : "One is wrong."}</Text>;
}

/* ---------- The real SHA3-256, drawn bit by bit ---------- */
const SOAK: { label: string; detail: string }[] = [
  { label: "Soak up the message", detail: "Each square is one of the 1,600 bits, and a filled square is a 1. Your message has gone into the outer part, eight squares for each letter. Marks show where it stops, one of them in the last corner of the outer part. The inner part is still all zeros." },
  { label: "One round", detail: "This is the first of the 24 rounds that make up one stir. It already looks mixed, but the count below shows that your last letter has reached only some of the squares. The inner part is filling up too, and only the stirring has put anything there." },
  { label: "All 24 rounds", detail: "Now the stir is complete. About half of the squares are filled, and your message can no longer be made out. Change one letter, and about half of all squares come out different." },
  { label: "Squeeze out", detail: "The first 256 squares are the hash. The other 1,344 are not shown to anyone, and the whole inner part is among them." },
];
/** One block of SHA3-256 holds 136 bytes, and the end mark needs one of them. */
const ROOM = 135;
const fit = (text: string) => { let out = ""; for (const letter of text) { if (asBytes(out + letter).length > ROOM) break; out += letter; } return out; };
/** How many bits of a state are 1, or differ from another state. */
const count = (s: Int32Array, other?: Int32Array) => s.reduce((n, v, i) => { let x = other ? v ^ other[i] : v; while (x) { x &= x - 1; n++; } return n; }, 0);
/** One path with a small square for every bit that is 1, for the bits from `from` up to `to`. */
function squares(s: Int32Array, from: number, to: number, cols: number, c: number, gap: number) {
  const q = (c - gap).toFixed(2);
  let d = "";
  for (let i = from; i < to; i++) if ((s[i >> 5] >>> (i & 31)) & 1) d += `M${(((i - from) % cols) * c + gap / 2).toFixed(2)} ${(Math.floor((i - from) / cols) * c + gap / 2).toFixed(2)}h${q}v${q}h-${q}z`;
  return d;
}

function SpongeLab() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar, show } = useSteps(SOAK.length, 9);
  const [text, setText] = useState("CN=www.example.com");
  const g = useGrow(k, 1800);
  const cat = t.dataviz.categorical, cols = tight ? 32 : 64, c = W / cols, gap = tight ? 1.5 : 2, head = 26;
  const tall = (1088 / cols) * c, low = (512 / cols) * c, y2 = head + tall + 12 + head;
  const rounds = [0, 1, Math.max(1, Math.round(24 * g)), 24][k];
  const at = (message: string) => stir(soak(new Int32Array(50), lastBlock(asBytes(message), 136)), rounds);
  const state = at(text), shorter = at([...text].slice(0, -1).join("")), ones = count(state);
  const title = (y: number, color: string, name: string, note: string) => (
    <>
      <rect x={0} y={y - 11} width={12} height={12} rx={3} fill={color} />
      <text x={19} y={y} fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{name}</text>
      {W >= 310 && <text x={W} y={y} textAnchor="end" fill={t.text.secondary} fontSize={tight ? 12 : 13} fontFamily={t.font.family}>{note}</text>}
    </>
  );
  return (
    <div ref={box}>
      <Input label="Your message, up to 135 letters" value={text} onChange={v => { setText(fit(v)); show(k); }} />
      <svg viewBox={`0 0 ${W} ${y2 + low}`} width="100%" style={{ display: "block", marginTop: 16 }} role="img" aria-label={`The 1,600 bits inside SHA3-256. ${SOAK[k].label}: ${num(ones)} of them are 1.`}>
        <defs><pattern id="sp30-empty" width={c} height={c} patternUnits="userSpaceOnUse"><rect x={gap / 2} y={gap / 2} width={c - gap} height={c - gap} fill={t.fill.secondary} /></pattern></defs>
        {title(14, cat[0], "Outer part: 1,088 bits", "message in, hash out")}
        {title(y2 - 12, cat[1], "Inner part: 512 bits", "only stirring gets here")}
        <g transform={`translate(0 ${head})`}>
          <rect width={W} height={tall} fill="url(#sp30-empty)" />
          <path d={squares(state, 0, 1088, cols, c, gap)} fill={cat[0]} opacity={k === 3 ? 0.22 : 1} />
          {k === 3 && <path d={squares(state, 0, 256, cols, c, gap)} fill={cat[2]} />}
          {k === 3 && <rect x={1} y={1} width={W - 2} height={(256 / cols) * c - 1} fill="none" stroke={t.text.primary} strokeWidth={2} rx={3} />}
        </g>
        <g transform={`translate(0 ${y2})`}>
          <rect width={W} height={low} fill="url(#sp30-empty)" />
          <path d={squares(state, 1088, 1600, cols, c, gap)} fill={cat[1]} opacity={k === 3 ? 0.22 : 1} />
        </g>
      </svg>
      {bar}
      <StableCaption index={k} items={SOAK.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
      <div style={{ display: "flex", gap: "14px 40px", flexWrap: "wrap", marginTop: 14 }}>
        <Reading value={`${num(ones)} of 1,600`} label="Filled squares" />
        <Reading value={num(count(state, shorter))} label="Squares your last letter has changed" />
      </div>
      <div style={{ fontFamily: t.font.mono, fontSize: 13, lineHeight: "20px", minHeight: tight ? 60 : 20, marginTop: 12, color: t.text.secondary, wordBreak: "break-all" }}>
        SHA3-256 = {k === 3 ? <span style={{ color: t.text.primary }}>{sponge(asBytes(text))}</span> : "read off in the last step"}
      </div>
    </div>
  );
}

/* ---------- Two messages with the same inner part: the real stirring step, a tiny inner part ---------- */
const SIZES: { value: string; label: string; detail: string }[] = [
  { value: "8", label: "8 bits", detail: "There are 256 possible inner parts, drawn as a field of 16 by 16 spots. It takes about 20 messages on average until two of them land on the same spot." },
  { value: "16", label: "16 bits", detail: "There are 65,536 possible inner parts, a field of 256 by 256 spots. It takes about 320 messages on average." },
  { value: "24", label: "24 bits", detail: "There are almost 17 million possible inner parts, a field of 4,096 by 4,096 spots. It takes about 5,100 messages on average." },
];
const opening = (round: number, i: number) => `message ${i} of set ${round}`;
/** Stirs message after message until two of them leave the same inner part. bits: the size of the small inner part. */
function findTwins(bits: number, round: number) {
  const outer = 200 - bits / 8, seen = new Map<number, number>(), spots: number[] = [];
  const after = (i: number) => stir(soak(new Int32Array(50), asBytes(opening(round, i))));
  for (let i = 1; ; i++) {
    const inner = after(i)[49] >>> (32 - bits), first = seen.get(inner);      // the last bits of the state
    spots.push(inner);
    if (first !== undefined) {
      // the second block: zeros for one, and for the other whatever the two outer parts differ in
      const one = front(after(first), outer), other = front(after(i), outer);
      const full = (j: number, second: number[]) => { const text = asBytes(opening(round, j)); return [...text, ...new Array<number>(outer - text.length).fill(0), ...second]; };
      return { spots, first, second: i, outer, a: full(first, new Array<number>(outer).fill(0)), b: full(i, one.map((v, j) => v ^ other[j])) };
    }
    seen.set(inner, i);
  }
}

function InnerLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [bits, setBits] = useState("8");
  const [round, setRound] = useState(1);
  const [ending, setEnding] = useState("and so on");
  const n = Number(bits), side = 2 ** (n / 2), size = tight ? W : 400, spot = size / side;
  const twins = useMemo(() => findTwins(n, round), [n, round]);
  const hashes = useMemo(() => { const e = asBytes(ending); return [twins.outer, 136].map(outer => [twins.a, twins.b].map(m => sponge([...m, ...e], outer))); }, [twins, ending]);
  const g = useGrow(`${bits} ${round}`, 1600), cat = t.dataviz.categorical;
  const shown = Math.max(1, Math.round(g * twins.spots.length)), done = shown === twins.spots.length;
  const dot = n === 8 ? spot - 3 : n === 16 ? 4 : 2.2;
  const where = (v: number) => [((v % side) + 0.5) * spot, (Math.floor(v / side) + 0.5) * spot];
  const dots = twins.spots.slice(0, shown).map(v => { const [x, y] = where(v); return `M${(x - dot / 2).toFixed(1)} ${(y - dot / 2).toFixed(1)}h${dot.toFixed(1)}v${dot.toFixed(1)}h-${dot.toFixed(1)}z`; }).join("");
  const [hx, hy] = where(twins.spots[twins.spots.length - 1]), ring = Math.max(11, spot * 0.72);
  const pair = (title: string, [a, b]: string[]) => (
    <div style={{ flex: "1 1 280px", minWidth: "min(280px, 100%)", boxSizing: "border-box", border: `1px solid ${t.border.default}`, borderRadius: 12, padding: "12px 14px", fontFamily: t.font.family }}>
      <div style={{ ...t.font.label, color: t.text.secondary }}>{title}</div>
      <div style={{ fontFamily: t.font.mono, fontSize: 13, lineHeight: "22px", margin: "6px 0", color: t.text.primary, overflowWrap: "anywhere" }}>
        <div>A = {a.slice(0, 24)}...</div>
        <div>B = {b.slice(0, 24)}...</div>
      </div>
      <div style={{ ...t.font.body2, fontWeight: 600, color: a === b ? t.text.danger : t.text.success }}>{a === b ? "The same hash" : "Two different hashes"}</div>
    </div>
  );
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <Segmented options={SIZES.map(s => ({ value: s.value, label: s.label }))} value={bits} onChange={setBits} />
        <Button label="New messages" onClick={() => setRound(round + 1)} />
      </div>
      <div style={{ display: "flex", gap: "16px 32px", flexWrap: "wrap", alignItems: "center", marginTop: 16 }}>
        <svg viewBox={`0 0 ${size} ${size}`} style={{ display: "block", overflow: "visible", flex: `0 1 ${size}px`, width: `min(${size}px, 100%)` }} role="img" aria-label={`A field of ${num(side)} by ${num(side)} spots, one for each possible inner part. After ${num(twins.spots.length)} messages two have landed on the same spot.`}>
          <defs><pattern id="sp30-field" width={spot} height={spot} patternUnits="userSpaceOnUse"><rect x={1.5} y={1.5} width={Math.max(0, spot - 3)} height={Math.max(0, spot - 3)} rx={2} fill={t.fill.secondary} /></pattern></defs>
          <rect x={0.5} y={0.5} width={size - 1} height={size - 1} rx={6} fill={n === 8 ? "none" : t.fill.secondary} stroke={t.border.default} />
          {n === 8 && <rect width={size} height={size} fill="url(#sp30-field)" />}
          <path d={dots} fill={cat[1]} />
          {done && <circle cx={hx} cy={hy} r={ring} fill="none" stroke={t.text.danger} strokeWidth={3} />}
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 16, flex: "1 1 240px" }}>
          <Reading value={num(shown)} label={done ? "Messages tried until two landed on one spot (ringed)" : "Messages tried"} color={cat[1]} />
          <Reading value={num(side)} label="Width of the field, in spots" />
          <div style={{ ...t.font.body2, fontFamily: t.font.family, color: t.text.secondary }}>The two are message {num(twins.first)}, now called A, and message {num(twins.second)}, now called B. A goes on with a block of zeros, and B with a block that evens out the rest.</div>
        </div>
      </div>
      <StableCaption index={SIZES.findIndex(s => s.value === bits)} items={SIZES.map(s => <><b>An inner part of {s.label}.</b> {s.detail}</>)} />
      <div style={{ margin: "14px 0 12px" }}><Input label="Now add any ending to both messages" value={ending} onChange={v => setEnding(fit(v))} /></div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        {pair(`The sponge with ${bits} inner bits`, hashes[0])}
        {pair("The real SHA3-256, with 512", hashes[1])}
      </div>
    </div>
  );
}

/* ---------- Memory against hashes ---------- */
const MEMORY: { label: string; detail: string }[] = [
  { label: "No table", detail: "With room for a single value, the quantum computer needs about 2¹²⁸ hashes. An ordinary computer needs no more than that, and almost no memory either." },
  { label: "A table", detail: "Each time the table gets four times as big, the number of hashes is cut in half. That is a slow bargain." },
  { label: "A gigantic table", detail: "From about 2⁶⁴ stored values on, the table takes more than half a billion one-terabyte drives. The work is still about 2⁹⁶ hashes at that point." },
  { label: "The famous 2⁸⁵", detail: "To get by with 2⁸⁵ hashes, the machine has to store 2⁸⁵ of them. That is about 150,000 one-terabyte drives for every person alive." },
];
/** From the note's Table 3, for a 256-bit hash: with this many bits of memory (as a power of two), at least this many
    hashes are needed to find a collision half the time. We count 256 bits for each value in the table. */
const RULED_OUT: [number, number][] = [[10, 93.5], [20, 91.1], [30, 89.2], [40, 87.3], [50, 85.7], [53, 85.33]];
/** What 2^s stored values of 32 bytes take. */
function storage(s: number) {
  const bytes = 32 * 2 ** s, short = (v: number) => num(Number(v.toPrecision(2)));
  const small = [[1e12, "terabytes"], [1e9, "gigabytes"], [1e6, "megabytes"], [1e3, "kilobytes"], [1, "bytes"]] as const, big = [[1e12, " trillion"], [1e9, " billion"], [1e6, " million"], [1, ""]] as const;
  if (bytes < 1e15) { const [size, name] = small.find(u => bytes >= u[0])!; return `${short(bytes / size)} ${name}`; }
  const drives = bytes / 1e12, [size, name] = big.find(u => drives >= u[0])!;
  return `${short(drives / size)}${name} one-terabyte drives`;
}

function MemoryLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [v, setV] = useState(40);
  const s = v > 84 ? 256 / 3 : v, q = 128 - s / 2;                         // hashes needed: the square root of 2^256 / 2^s
  const cat = t.dataviz.categorical, x0 = tight ? 40 : 52, H = tight ? 300 : 380, top = 30, bottom = H - 46;
  const X = (e: number) => x0 + (e / 100) * (W - x0 - 10), Y = (e: number) => bottom - ((e - 68) / 66) * (bottom - top);
  const wedge = `M${X(0)} ${Y(93.5)}` + RULED_OUT.map(([bits, h]) => `L${X(bits - 8)} ${Y(h)}`).join("") + `L${X(0)} ${Y(85.33)}Z`;
  // a word in the drawing has a rim in the color of the page, so that a line behind it does not cross it out
  const say = (x: number, y: number, text: string, more: object = {}) => <text x={x} y={y} fill={t.text.secondary} stroke={t.bg.base} strokeWidth={5} strokeLinejoin="round" paintOrder="stroke" fontSize={tight ? 12 : 13} fontFamily={t.font.family} {...more}>{text}</text>;
  const at = v === 0 ? 0 : v > 84 ? 3 : v >= 64 ? 2 : 1;
  return (
    <div ref={box}>
      <label style={{ display: "block", ...t.font.label, color: t.text.secondary, fontFamily: t.font.family }}>
        Size of the table, as a power of two: slide to change it
        <input type="range" min={0} max={86} step={2} value={v} onChange={e => setV(Number(e.target.value))} aria-valuetext={`${pow(s)} values`} style={{ display: "block", width: "100%", margin: "8px 0 0", accentColor: t.fill.accent }} />
      </label>
      <div style={{ display: "flex", gap: "14px 48px", flexWrap: "wrap", margin: "14px 0 8px" }}>
        <Reading value={v ? `${pow(s)} values` : "1 value"} label={`Kept in the table: ${storage(Math.round(s))}`} style={{ flex: "1 1 260px" }} />
        <Reading value={`about ${pow(q)}`} label="Hashes the quantum computer has to work out" color={cat[0]} style={{ flex: "1 1 260px" }} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`Memory against work for a collision in a 256-bit hash. With ${pow(s)} stored values the method of 1997 needs about ${pow(q)} hashes.`}>
        <rect x={X(0)} y={Y(85.33)} width={X(100) - X(0)} height={bottom - Y(85.33)} fill={t.fill.secondary} />
        <path d={wedge} fill={cat[1]} />
        <path d={`M${X(s)} ${Y(q)}V${bottom}M${X(s)} ${Y(q)}H${X(0)}`} stroke={cat[0]} strokeWidth={1.5} strokeDasharray="4 4" fill="none" />
        {!tight && say(X(1.2), Y(88.6), "ruled out by note 95", { fill: "#0D0D0D", fontWeight: 600, stroke: "none" })}
        {say(X(98), (Y(85.33) + bottom) / 2 + 5, "ruled out before, whatever the memory", { textAnchor: "end" })}
        {say(X(2.5), Y(tight ? 99 : 98.5), tight ? "nobody knows a way" : "nobody knows a way, and nobody has ruled it out")}
        {[85.33, 100, 115, 128].map(e => <g key={e}><line x1={X(0) - 5} x2={X(0)} y1={Y(e)} y2={Y(e)} stroke={t.border.strong} />{say(X(0) - 8, Y(e) + 4, pow(e), { textAnchor: "end" })}</g>)}
        {[0, 20, 40, 60, 80].map(e => <g key={e}><line x1={X(e)} x2={X(e)} y1={bottom} y2={bottom + 5} stroke={t.border.strong} />{say(X(e), bottom + 20, e ? pow(e) : "1", { textAnchor: "middle" })}</g>)}
        <path d={`M${X(0)} ${top - 6}V${bottom}H${X(100)}`} fill="none" stroke={t.border.strong} />
        {say(2, 14, "hashes to work out", { fill: t.text.primary })}
        {say(W - 4, H - 4, "values in the table", { textAnchor: "end", fill: t.text.primary })}
        <path d={`M${X(0)} ${Y(128)}L${X(256 / 3)} ${Y(256 / 3)}H${X(100)}`} stroke={cat[0]} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={X(s)} cy={Y(q)} r={9} fill={cat[0]} stroke={t.bg.base} strokeWidth={3} />
      </svg>
      <Legend items={[{ color: cat[0], text: "the quantum method of 1997" }, { color: cat[1], text: "what note 95 rules out for a 256-bit hash" }]} />
      <StableCaption index={at} items={MEMORY.map(m => <><b>{m.label}.</b> {m.detail}</>)} />
    </div>
  );
}

/* ---------- Proof against attack ---------- */
/** Powers of two. c: the inner part. before, note: how far the proofs reach (note 94, Table 1). attack: c / 3. */
const FAMILY: { value: string; c: number; before: number; note: number; detail: string }[] = [
  { value: "SHA3-256", c: 512, before: 56.9, note: 167.3, detail: "The inner part has 512 bits. The first full proof against quantum attackers, with stirring that also runs backwards, stopped at about 2⁵⁷ stirs. The note's proof goes on to about 2¹⁶⁷, and at about 2¹⁷¹ the best attack begins to work." },
  { value: "SHA3-512", c: 1024, before: 64, note: 338, detail: "The inner part has 1,024 bits, twice as many. The note's proof reaches about 2³³⁸ stirs, and the attack begins to work at about 2³⁴¹." },
  { value: "SHAKE128", c: 256, before: 28.4, note: 82, detail: "The inner part has only 256 bits. The note's proof reaches about 2⁸² stirs, and the attack begins to work at about 2⁸⁵." },
];
const ROOMS: { name: string; machines: { it: string; does: string; tone: number }[] }[] = [
  { name: "Room 1", machines: [{ it: "a sponge", does: "answers your questions", tone: 0 }, { it: "its stirring machine", does: "is free for you to use", tone: 0 }] },
  { name: "Room 2", machines: [{ it: "a perfect hash", does: "answers your questions", tone: 2 }, { it: "a helper", does: "pretends to be the stirring machine", tone: 1 }] },
];
function ProofBars() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("SHA3-256");
  const k = Math.max(0, FAMILY.findIndex(f => f.value === id)), f = FAMILY[k], cat = t.dataviz.categorical;
  const rows = [
    { name: tight ? "Ordinary computer, 2008" : "Ordinary computer, proof of 2008", proof: f.c / 2, attack: f.c / 2 },
    { name: tight ? "Quantum computer, 2025" : "Quantum computer, first full proof, 2025", proof: f.before, attack: f.c / 3 },
    { name: "Quantum computer, note 94", proof: f.note, attack: f.c / 3 },
  ];
  const X = (e: number) => 1 + (e / 512) * (W - 2), step = tight ? 78 : 82, bh = tight ? 24 : 28, H = rows.length * step + 40;
  const say = (x: number, y: number, text: string, more: object = {}) => <text x={x} y={y} fill={t.text.secondary} fontSize={tight ? 12.5 : 13} fontFamily={t.font.family} {...more}>{text}</text>;
  const strip = (from: number, to: number, y: number, fill: string) => <rect width={1} height={bh} fill={fill} style={{ transform: `translate(${X(from)}px, ${y}px) scaleX(${Math.max(0.001, X(to) - X(from))})`, transition: "transform .8s" }} />;
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginBottom: 18 }}>
        {ROOMS.map(room => (
          <div key={room.name} style={{ flex: "1 1 280px", minWidth: "min(280px, 100%)", boxSizing: "border-box", border: `2px solid ${t.border.default}`, borderRadius: 14, padding: "12px 16px", background: t.bg.subtle, ...t.font.body2, fontFamily: t.font.family }}>
            <div style={{ fontWeight: 650 }}>{room.name}</div>
            {room.machines.map(m => (
              <div key={m.it} style={{ display: "flex", gap: "2px 10px", flexWrap: "wrap", alignItems: "center", marginTop: 8, color: t.text.secondary }}>
                <span style={{ padding: "1px 10px", borderRadius: 7, background: cat[m.tone], color: "#0D0D0D", fontWeight: 650 }}>{m.it}</span>{" "}{m.does}
              </div>
            ))}
          </div>
        ))}
      </div>
      <Segmented options={FAMILY.map(o => ({ value: o.value, label: o.value }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`${f.value}: how many stirs the proofs cover and where the best attack begins. ${f.detail}`}>
        {rows.map((r, i) => (
          <g key={r.name} transform={`translate(0 ${i * step})`}>
            {say(0, 14, r.name, { fill: t.text.primary, fontWeight: 600, fontSize: tight ? 13 : 15 })}
            {strip(0, r.proof, 22, cat[0])}
            {strip(r.proof, r.attack, 22, cat[1])}
            {strip(r.attack, 512, 22, t.fill.dangerSubtle)}
            {say(0, 22 + bh + 16, r.proof === r.attack ? `proof up to ${pow(r.proof)}, attack from there on` : `proof up to ${pow(r.proof)}, attack from ${pow(r.attack)}`)}
          </g>
        ))}
        {[0, 128, 256, 384, 512].map(e => <g key={e}><line x1={X(e)} x2={X(e)} y1={H - 32} y2={H - 26} stroke={t.border.strong} />{say(X(e), H - 10, e ? pow(e) : "1", { textAnchor: e === 0 ? "start" : e === 512 ? "end" : "middle" })}</g>)}
        <line x1={X(0)} x2={X(512)} y1={H - 32} y2={H - 32} stroke={t.border.strong} />
      </svg>
      <Legend items={[{ color: cat[0], text: "proved: nobody can tell the rooms apart" }, { color: cat[1], text: "out of reach of this proof" }, { color: t.fill.dangerSubtle, text: "the best attack works" }]} />
      <StableCaption index={k} items={FAMILY.map(o => <><b>{o.value}.</b> {o.detail}</>)} />
    </div>
  );
}

/* ---------- The helper's notes, filed in two ways ---------- */
const FORGET: { label: string; detail: string }[] = [
  { label: "The first question", detail: "You add block 1 to the start and ask for a stir. The answer is a new state, which we call 7c. The helper has to write it down." },
  { label: "The second question", detail: "You add block 2 to 7c and ask for another stir. The helper must recognize 7c, or the answer will not fit the hash. You keep the hash." },
  { label: "Take the first question back", detail: "On a quantum computer a second answer cancels the first. So you ask once more, and 7c is gone from your own memory. Filed by question, 7c still stands in the second line of the helper's notes, so the first line cannot vanish either. Filed by message, it was written once, and now it is gone." },
  { label: "Look for traces", detail: "In the real room nothing remembers 7c now. The notes filed by question still do, and a quantum test can show it. The notes filed by message hold one line, a message and its hash, and the perfect hash keeps that line anyway." },
];
function ForgetFiles() {
  const t = useGrokTheme();
  const { box, k, bar } = useSteps(FORGET.length, 11);
  const cat = t.dataviz.categorical;
  const chip = (text: string, color: string) => <span style={{ display: "inline-block", padding: "0 9px", borderRadius: 7, background: color, color: "#0D0D0D", fontWeight: 650 }}>{text}</span>;
  const s = chip("7c", cat[1]), hash = chip("hash", cat[2]);
  const line = (seen: boolean, left: ReactLine, right: ReactLine, empty: string) => (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, minHeight: 40, borderTop: `1px solid ${t.border.subtle}`, color: seen ? t.text.primary : t.text.tertiary }}>
      {seen ? <><span>{left}</span>{" "}<span>{right}</span></> : <span>{empty}</span>}
    </div>
  );
  const card = (title: string, columns: [string, string], lines: ReactLine, verdict: string, bad: boolean, rows: [boolean, string, string][]) => (
    <div role="img" aria-label={`${title}. ${rows.filter(r => r[0]).map(r => `${r[1]}: ${r[2]}`).join("; ")}.${k === 3 ? ` ${verdict}.` : ""}`} style={{ flex: "1 1 280px", minWidth: "min(280px, 100%)", boxSizing: "border-box", border: `2px solid ${k === 3 ? (bad ? t.text.danger : t.text.success) : t.border.default}`, borderRadius: 14, padding: "12px 16px", background: t.bg.subtle, ...t.font.body2, fontFamily: t.font.family }}>
      <div style={{ fontWeight: 650, color: t.text.primary }}>{title}</div>
      <div style={{ display: "flex", justifyContent: "space-between", ...t.font.label, color: t.text.secondary, margin: "8px 0 4px" }}><span>{columns[0]}</span>{" "}<span>{columns[1]}</span></div>
      {lines}
      <div style={{ minHeight: 32, paddingTop: 8, borderTop: `1px solid ${t.border.subtle}`, fontWeight: 600, color: bad ? t.text.danger : t.text.success }}>{k === 3 ? verdict : ""}</div>
    </div>
  );
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", minHeight: 34, ...t.font.body2, fontFamily: t.font.family, color: t.text.secondary }}>In your own memory: {k < 2 && s} {k > 0 && hash}</div>
      <div style={{ display: "flex", gap: 14, flexWrap: "wrap", marginTop: 8 }}>
        {card("Helper's notes, filed by question", ["what was asked", "answer"], <>{line(true, "start + block 1", s, "")}{line(k > 0, <>{s} + block 2</>, hash, "nothing yet")}</>, "Found out", true, [[true, "start + block 1", "7c"], [k > 0, "7c + block 2", "hash"]])}
        {card("Helper's notes, filed by message", ["message so far", "answer"], <>{line(k < 2, "block 1", s, "gone")}{line(k > 0, "blocks 1 + 2", hash, "nothing yet")}</>, "No trace left", false, [[k < 2, "block 1", "7c"], [k > 0, "blocks 1 + 2", "hash"]])}
      </div>
      {bar}
      <StableCaption index={k} items={FORGET.map(f => <><b>{f.label}.</b> {f.detail}</>)} />
    </div>
  );
}
type ReactLine = Parameters<typeof Text>[0]["children"];

const P = "#/page/";
const at = (lesson: number, section: string) => `#/lesson/${lesson}?s=${section}`;

export default function InsideSha3() {
  return (
    <Page title="Notes 9 · Inside SHA-3: the sponge" width="wide" summary="SHA-3 soaks up a message and squeezes out a fingerprint. This lesson looks inside, shows the one attack that every sponge has to fear, and explains how close a new proof comes to it. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>SHA-3 is the official backup for SHA-2, the hash functions behind today's certificates. It works like a sponge: it soaks up your message, stirs, and squeezes out a short fingerprint. One part of what it stirs is never touched directly by your message and never shown in the fingerprint. The size of that part puts a ceiling on the strength of the whole.</Text>
        <Text>How strong is that, even against a quantum computer? Two research notes from December 2026 look into it. One claims a proof about the design: as long as the stirring is as good as random, the best attack known on it can hardly be improved.</Text>
        <Text>The other is about finding two messages with the same fingerprint. It claims that a quantum computer is much faster at that only with a gigantic memory. For the hashes in use, nothing changes.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Hash function", "A public recipe that turns any input into a short fingerprint. Nobody has published a way to run it backwards."],
            ["Collision", "Two different inputs with the same fingerprint. There must be some, because there are more inputs than fingerprints. Nobody should be able to find one."],
            ["2ⁿ", "2 multiplied by itself n times. 2¹⁰ is about a thousand, 2²⁰ about a million, and one step up always doubles it."],
            ["Quantum computer", "A machine that computes with quantum states. It is not faster at everything, but it can search in fewer steps."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Hash functions, SHA-2 and SHA-3, and why a collision would let someone forge a certificate: CS 1.",
              "What quantum computers threaten and what they do not: CS 2 and CS 18.",
              "How a quantum computer searches, and why the gain is limited: Notes 12.",
            ]} />
            <Fold title="Edge case: SHA-2 is no sponge" level={3}>
              <Text>SHA-2 is a chain of a different, older design, called Merkle-Damgård. That difference is the point of having SHA-3. A trick that breaks one of them would most likely not work on the other.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Soak, stir, squeeze">
        <Text>SHA-3 works on 1,600 bits, called the state. At first they are all zero. Your message is added to the first part, then all 1,600 bits are stirred together, and the hash is read off the beginning. This is the real SHA3-256, running in your browser. Type a message and step through it.</Text>
        <SpongeLab />
        <Fold title="How it works" hint="longer messages, and a test">
          <BulletList items={[
            "The outer part has room for 136 plain letters, less one for the end mark. A longer message is cut into blocks.",
            "Adding a block flips a bit wherever the block has a 1. After every block the whole state is stirred again.",
            "Stirring is a public recipe of 24 rounds with five small steps each. There is no key in it.",
          ]} />
          <SelfCheck />
          <Fold title="Technical detail" level={2} hint="the names in the standard">
            <Table columns={["Here", "In FIPS 202", "For SHA3-256"]} rows={[
              ["Outer part", "Rate", "1,088 bits"],
              ["Inner part", "Capacity", "512 bits"],
              ["Stirring", "The permutation Keccak-p[1600, 24]", "24 rounds"],
              ["Adding a block", "XOR", "Two equal bits give 0, two different bits give 1"],
            ]} />
            <Text>The whole SHA-3 family shares one way of stirring. SHA3-512 has an inner part of 1,024 bits, so there is less room for the message and a long file takes almost twice as many stirs. SHAKE128 has an inner part of 256 bits. It can go on squeezing for as long as you like, with one more stir after each block.</Text>
            <Fold title="Edge case: stirring backwards" level={3}>
              <Text>Anyone can run the stirring backwards. That still does not turn a hash into its message. To go back you would need all 1,600 bits, and the hash shows you 256 of them.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The part no one can reach">
        <Text>You control the outer part: the next block can flip any bit you like. The inner part you cannot steer. So the attack to fear, on top of those that hit every hash, is a lucky match. If two messages happen to end up with the same inner part, one more block can even out the rest. From then on the two are twins, and any ending gives both the same hash.</Text>
        <Text>For the real SHA3-256 an ordinary computer needs about 2²⁵⁶ messages for that, a number with 78 digits. Two messages that merely share a hash turn up long before, after about 2¹²⁸, as with any hash of 256 bits. No browser can try that many, so here the stirring is the real one, but the inner part is cut down to a few bits. Your browser tries message after message until two of them land on the same spot.</Text>
        <InnerLab />
        <Fold title="How it works" hint="why so few messages are enough">
          <Text>With 8 bits there are 256 possible inner parts, and yet about 20 messages are enough. What counts is pairs. Twenty messages make 190 pairs, and each pair has a chance of 1 in 256. This is called the birthday effect: among 23 people it is more likely than not that two share a birthday. The number you need grows with the width of the field, not with its area.</Text>
          <Fold title="Technical detail" level={2} hint="how the next block makes twins">
            <NumberedList items={[
              "After the first block the two states agree in the inner part. They differ in the outer part.",
              "One message goes on with a block of zeros. The other goes on with the difference between the two outer parts.",
              "Now all 1,600 bits are the same. Stirring is a fixed recipe, so equal states stay equal.",
              "The messages are different, but whatever you add to both, the hashes match.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The inner part is not a secret. You can work out the one that your own message leads to, because the recipe is public. You cannot choose it.",
                "A perfect hash, one whose answers are pure chance, has no inner part. There, two messages with the same hash go separate ways again as soon as you add an ending.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Quantum speed costs memory">
        <Text>Leave the sponge for a moment and take any hash of 256 bits. An ordinary computer finds two inputs with the same hash after about 2¹²⁸ tries. In 1997 Gilles Brassard, Peter Høyer and Alain Tapp found a quantum method that gets by with about 2⁸⁵. That is why people say that such a hash has only 85 bits of safety left. The small print is a table that the machine has to store.</Text>
        <MemoryLab />
        <Text>Could there be a method that is just as fast without the table? Note 95 claims a proof that there is not: for very large hashes, nothing gets below the blue line by more than a small margin. For a real 256-bit hash the proof is weaker: it rules out the yellow region. The empty space between yellow and blue is still open.</Text>
        <Fold title="How it works" hint="a table and a search">
          <Text>First the machine works out many hashes and keeps them in the table. Then it uses quantum search to look for one more input whose hash is already there. The bigger the table, the easier it is to hit. Quantum search, known as Grover's algorithm, finds one item among n in about √n steps. So a table four times as big cuts the search in half.</Text>
          <Fold title="Technical detail" level={2} hint="what such a machine would cost">
            <Text>In 2009 Daniel J. Bernstein compared the price of the machines. If you can build a table of that size, you can also fill the space with ordinary processors, and together they find the collision sooner. By this count the quantum method does not pay.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The table can hold ordinary bits, but the method of 1997 has to look things up in many places at once. A method of 2017 manages without that, and it lies on the same blue line. The note counts ordinary bits and quantum bits together.",
                "The edge of the yellow region joins the note's figures for 2¹⁰ to 2⁵⁰ bits of memory. We count 256 bits for each stored value.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Two rooms you cannot tell apart">
        <Text>How would you prove that a sponge is as good as a perfect hash, one whose answers are pure chance? (The key terms call it an ideal hash.) Imagine that you are led into one of two rooms and may ask whatever you like. If you cannot tell which room you are in, the sponge is as good as the perfect hash. How many stirs until you can?</Text>
        <ProofBars />
        <Text>Two things this does not say. It is not the price of a collision: in a hash of 256 bits a collision costs far less, but a perfect hash of that length has the same problem. And it is about a sponge whose stirring recipe was drawn by chance, once and for all. SHA-3's recipe was designed by people, and the note makes no claim about it.</Text>
        <Fold title="How it works" hint="what the answer is good for">
          <Text>New post-quantum methods such as ML-KEM and ML-DSA run on SHA-3 inside. Safety proofs for methods of this kind usually put a perfect hash in its place. If nobody can tell the two rooms apart, such a proof still holds when a sponge with random stirring moves back in.</Text>
          <Fold title="Technical detail" level={2} hint="how sure is sure">
            <Text>The note's figures mark the point up to which you would name the right room at most three times out of four. Guessing gives you two out of four. The figures for the first proof and for the attack are rougher and leave such factors out. With fewer stirs your edge gets smaller. At 2⁶⁴ stirs it is at most about 1 in 2¹⁵⁶ for SHA3-256, but for SHAKE128 the proof only says 1 in 2²⁸.</Text>
            <Text>The best attack is the quantum method from the last section, aimed at the inner part. Its exponent is a third of the inner bits: 512 / 3 is about 171. It needs a table with about 2¹⁷¹ entries, too.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The proof is about a single attacker who starts without any prepared advice.",
                "If a design uses several members of the family, the smallest inner part sets the limit. With SHAKE128 in the mix that means 2⁸², not 2¹⁶⁷.",
                "Some safety proofs have to run the helper, and the helper is slow: the work grows with the square of the number of stirs. A bigger inner part does not cure that.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The helper has to forget">
        <Text>The hard part of such a proof is the helper in the second room. To give answers that fit together, the helper needs notes. An ordinary visitor never sees them. But a quantum visitor can take a question back, and then test whether anyone still remembers it. Note 94's idea is to file the notes in another way. This is a drawing of that idea, not a computation.</Text>
        <ForgetFiles />
        <Fold title="How it works" hint="how to take a question back">
          <Text>A quantum computer adds each answer to what it already holds, by XOR. Ask the same question twice, and the second answer cancels the first. After that, nothing in the real room remembers the question. In the other room the helper's note is left over, unless it vanishes as well.</Text>
          <Fold title="Technical detail" level={2} hint="the test, and notes that vanish">
            <Text>The visitor goes two ways at once, in superposition: a quantum state that holds several values. One way asks for the hash of both blocks directly. The other goes there stir by stir and wipes its steps. In the real room both ways end in the same place, and a test can confirm that. If someone's notes show which way was taken, the test fails.</Text>
            <Text>In 2018 Mark Zhandry showed how to keep notes that vanish by themselves when a question is taken back. The method needs every value to be written down in one place only.</Text>
            <Fold title="Edge case: the value written twice" level={3}>
              <Text>Two researchers named Guo had met this trap before, in the older chain design. Note 94 also finds it in one step of the first proof for the sponge. The result of that proof still stands, the note says, because it follows from the new one.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Two notes stand behind this lesson. One asks how far you can trust the sponge as a design. The other asks what a quantum attack on a hash really costs.</Text>
        <Trust>The main results of both were checked by Lean, a program that goes through proofs line by line; for note 95 it checked a variant of the printed proof. An outsider ran the checks again, and they passed. That shows that the proofs hold together, not that the Lean statements say the same as the text. We found no review by an expert up to 23 Dec 2026.</Trust>
        <Fold title="As good as a perfect hash, almost to the end" hint="note 94">
          <Text>The note proves that a sponge with random stirring cannot be told from a perfect hash before about 2¹⁶⁷ stirs, at the size of SHA3-256. The first proof for the whole sponge with stirring that also runs backwards, by Alagic, Carolan, Majenz and Tokat in 2025, reached 2⁵⁷ at best. For plain collisions with a short hash, two other papers of 2026 had already come this close.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>The helper files each state under the message that leads to it. A list that leads from messages to random answers is just what a perfect hash is, so the two rooms turn into each other. What can still go wrong is that two inner parts match by accident. The note adds up those chances, and the sum stays small until close to 2¹⁷¹.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It says nothing about SHA-3's own stirring, a fixed recipe that is not random.",
                "It does not make SHA-3 stronger. It shows that the design holds almost as long as the best attack allows.",
                "It does not cover SHA-2 as it is used. The note does treat two variants of that older chain design, again with random parts inside.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(94)]} />
        </Fold>
        <Fold title="No fast quantum search for collisions without a big memory" hint="note 95">
          <Text>The note claims a law for a perfect hash, one that can only be used as a sealed box. Multiply the memory by the square of the number of hashes worked out. The result cannot fall much below the number of possible hash values. So whoever saves memory pays with more hashes. Magniez and Zur had proved a sharper form of it in September 2026, for a narrower class of methods.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Imagine a dial that makes collisions a little more common. A good attack must react strongly to a small turn, and the proof limits how strongly a machine with a small memory can react. The usual method adds up everything the memory might contain, which is an astronomical number. The note found a way in which only the length of that number counts.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "At real sizes the law is much weaker. For a 256-bit hash and about a million bits of memory, it rules out anything below 2⁹¹ hashes. The best method known needs about 2¹²².",
                "It does not say that 256-bit hashes were in danger before. The fast method always needed the table.",
                "It treats the hash as a sealed box. SHA-2 and SHA-3 are made of parts that an attacker can run one by one, and the note says that its theorem does not cover this.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(95)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>Four people designed the sponge together. The others asked what a quantum computer could do to it, or to any hash.</Text>
        <People people={PEOPLE} />
        <Fold title="The sponge began as a measuring stick" hint="as the designers tell it">
          <Text>The four had made an earlier hash, called RadioGatún, and had to say how strong it was. To claim that it was as good as a perfect hash would have been too much, because anything with limited memory must repeat itself at some point. So they described an imaginary hash that is perfect apart from that one flaw. Then they noticed that such a thing could also be built.</Text>
          <Fold title="And then it won a contest" level={2}>
            <Text>In 2004 and 2005 several older hash functions fell to new attacks. NIST opened a public contest in 2007 and received 64 entries. In October 2012 it chose Keccak, the sponge of the four. SHA-2 has held up well since, and NIST says that SHA-3 does not replace it but offers a backup.</Text>
          </Fold>
        </Fold>
        <Fold title="The quarrel over the hidden part" hint="2013">
          <Text>After the contest NIST planned to cut the inner part of SHA3-256 from 512 bits to 256, to make it faster. The plan came out of talks with the designers. Critics objected, at a time when trust in NIST was low. The designers then proposed 512 bits after all, and the final standard of 2015 has 512.</Text>
          <Fold title="What the new numbers say about it" level={2}>
            <Text>An inner part of 256 bits is what SHAKE128 has. By the note's formula that means about 2⁸² stirs against a quantum computer, where 512 bits give 2¹⁶⁷. The designers had argued that 256 inner bits are enough for 128 bits of safety against ordinary computers. That still stands.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "SHA-3 is a sponge: it soaks up a message block by block, stirs after each block, and squeezes out the fingerprint.",
          "One part of what it stirs is never touched directly and never shown. The bigger that part, the stronger the design.",
          "With any hash of 256 bits, two equal hashes turn up after about 2¹²⁸ tries. A sponge has one more attack to fear: two messages that reach the same hidden part. For SHA3-256 that takes about 2²⁵⁶ tries, or about 2¹⁷¹ on a quantum computer.",
          "A new note claims a proof that, with random stirring, nobody can tell the sponge from a perfect hash much sooner than that.",
          "A second note claims that a quantum computer finds two messages with the same hash much faster only with a gigantic table. So \"85 bits\" is not the whole story.",
          "None of this changes anything for SHA-2 or SHA-3 today.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (hashes, SHA-2 and SHA-3)", href: at(1, "hashes-fingerprints-for-data") },
          { title: "CS 2 · RSA vs ECC (what quantum computers threaten)", href: at(2, "what-quantum-computers-threaten") },
          { title: "CS 18 · Post-quantum cryptography (the threat and the new algorithms)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "Notes 12 · What a quantum computer can and cannot speed up", href: "#/lesson/33" },
        ]} />
        <Fold title="Sources" hint="the notes, the standards, the papers and the people">
          <LinkCards links={[
            noteCard(94), noteCard(95),
            { title: "FIPS 202: the SHA-3 standard, 2015", site: "NIST", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.202.pdf" },
            { title: "SHA3-256 worked out by NIST: the empty message", site: "NIST", href: "https://csrc.nist.gov/CSRC/media/Projects/Cryptographic-Standards-and-Guidelines/documents/examples/SHA3-256_Msg0.pdf" },
            { title: "SHA3-256 worked out by NIST: a message of 1,600 bits", site: "NIST", href: "https://csrc.nist.gov/CSRC/media/Projects/Cryptographic-Standards-and-Guidelines/documents/examples/SHA3-256_1600.pdf" },
            { title: "FIPS 203: ML-KEM, which uses SHA-3 inside", site: "NIST", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf" },
            { title: "FIPS 204: ML-DSA, which uses SHA-3 inside", site: "NIST", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf" },
            { title: "The winner of the SHA-3 contest, 2012", site: "NIST", href: "https://www.nist.gov/news-events/news/2012/10/nist-selects-winner-secure-hash-algorithm-sha-3-competition" },
            { title: "The SHA-3 standard is released, 2015", site: "NIST", href: "https://www.nist.gov/news-events/news/2015/08/nist-releases-sha-3-cryptographic-hash-standard" },
            { title: "The SHA-3 project and its history", site: "NIST", href: "https://csrc.nist.gov/projects/hash-functions/sha-3-project" },
            { title: "The sponge and where it came from, by its designers", site: "Keccak Team", href: "https://keccak.team/sponge_duplex.html" },
            { title: "The designers on the quarrel of 2013", site: "Keccak Team", href: "https://keccak.team/2013/yes_this_is_keccak.html" },
            { title: "The team behind Keccak", site: "Keccak Team", href: "https://keccak.team/team.html" },
            { title: "A critic in October 2013: Will Keccak = SHA-3?", site: "Bruce Schneier", href: "https://www.schneier.com/blog/archives/2013/10/will_keccak_sha-3.html" },
            { title: "The proof against ordinary computers, 2008", site: "Bertoni, Daemen, Peeters and Van Assche", href: "https://keccak.team/files/SpongeIndifferentiability.pdf" },
            { title: "The first quantum proof for the sponge of SHA-3, 2025", site: "Alagic, Carolan, Majenz and Tokat", href: "https://eprint.iacr.org/2025/731" },
            { title: "Tight limits for collisions in a sponge, 2026", site: "Sunyeop Kim", href: "https://eprint.iacr.org/2026/2135" },
            { title: "Tight limits by another road, 2026", site: "Carolan and Majenz", href: "https://arxiv.org/abs/2609.28469" },
            { title: "How to record quantum queries, 2018", site: "Mark Zhandry", href: "https://eprint.iacr.org/2018/276" },
            { title: "The quantum method for collisions, 1997", site: "Brassard, Høyer and Tapp", href: "https://arxiv.org/abs/quant-ph/9705002" },
            { title: "What such an attack would cost, 2009", site: "Daniel J. Bernstein", href: "https://cr.yp.to/hash/collisioncost-20090823.pdf" },
            { title: "Open problems about quantum queries, 2021", site: "Scott Aaronson", href: "https://arxiv.org/abs/2109.06917" },
            { title: "The memory law for a narrower class of methods, 2026", site: "Magniez and Zur", href: "https://arxiv.org/abs/2609.10808" },
            { title: "A rerun of the Lean checks by an outsider", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Guido Bertoni, speaker page", site: "ICMC", href: "https://icmconference.org/speaker/guido-bertoni/" },
            { title: "Gilles Brassard", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Gilles_Brassard" },
            { title: "Mark Zhandry", site: "Stanford University", href: "https://profiles.stanford.edu/mark-zhandry" },
            { title: "World population, for the sum about drives", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/World_population" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
