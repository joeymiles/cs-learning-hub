// Lesson 31 in the code; Notes 10 on screen. Written from notes 104, 110 and 113 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useState, useMemo, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { numbers, sha256 } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Horst Feistel (1915 to 1990)", known: "Cryptographer at IBM. Designed a forerunner of DES, the standard cipher before AES", here: "The split-and-swap design is behind DES and many later ciphers" },
  { name: "Michael Luby", known: "Mathematician and computer scientist. Author, with Rackoff, of the classic proof about Feistel ciphers (1988)", here: "Proved that three or four rounds with secret parts look random" },
  { name: "Charles Rackoff", known: "Professor emeritus at the University of Toronto. Co-inventor of zero-knowledge proofs, and author, with Luby, of the classic proof about Feistel ciphers (1988)", here: "Feistel ciphers are also called Luby-Rackoff ciphers after that proof" },
  { name: "Daniel Simon", known: "Found the quantum trick for spotting a hidden repeat, in 1994. It inspired Shor's algorithm", here: "Simon's trick breaks Feistel ciphers that are one round short, if they answer in superposition" },
  { name: "Joan Daemen", known: "Belgian cryptographer. Co-designer of AES, with Rijmen, and of the hash function behind SHA-3", here: "Designed AES with Rijmen. Note 113 counts its rounds in a model" },
  { name: "Vincent Rijmen", known: "Belgian cryptographer. Co-designer of AES, with Daemen", here: "NIST chose the design of the two in October 2000" },
];

export const TERMS: Term[] = [
  ["Cipher", "A recipe that scrambles a message with a key, and unscrambles it with the same key."],
  ["Round", "One pass of a cipher's stirring step. AES-128 has 10 of them, AES-256 has 14."],
  ["Feistel cipher", "A cipher that splits the block in two and, in each round, mixes a stirred copy of one half into the other. It can always be run backwards."],
  ["Round function", "The stirring recipe inside a Feistel round. It never has to run backwards."],
  ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
  ["Ideal cipher", "An imaginary cipher that is a random scramble for each key. Used in proofs, like the ideal hash."],
  ["Query", "One use of a function as a sealed box: send an input, get the answer."],
  ["Superposition", "A quantum state that holds several values at once. Reading it gives just one of them."],
  ["Simon's algorithm", "A quantum method that finds a hidden repeat in a function after very few queries."],
  ["t-wise independent", "Any t different inputs, encrypted under one random key, give results that look like t random different blocks."],
  ["Key schedule", "The recipe that makes the round keys from the one key you choose."],
];

const hex2 = (x: number) => x.toString(16).padStart(2, "0");
const hex4 = (x: number) => x.toString(16).padStart(4, "0");
/** How many bits of a number are 1. */
const ones = (x: number) => { let n = 0; for (let v = x >>> 0; v; v &= v - 1) n++; return n; };

/* ---------- A small Feistel cipher: 32 bits, the four letters Cert ---------- */
/** Cert in ASCII: Ce is 4365 and rt is 7274 in hexadecimal. */
const CERT: [number, number] = [0x4365, 0x7274];
const ROUNDS = 6;
/** The round function of round i: the first 16 bits of SHA-256 of a secret word, the round number and the half. A hash
    cannot be run backwards, and the cipher never needs it to be. */
const roundFn = (i: number, x: number) => parseInt(sha256(`k31 ${i} ${hex4(x)}`).slice(0, 4), 16);
/** The halves after 0, 1, ..., ROUNDS rounds: (left, right) becomes (right, left XOR roundFn(right)). */
function feistel(start: [number, number]) {
  const rows: [number, number][] = [start];
  for (let i = 1; i <= ROUNDS; i++) { const [l, r] = rows[i - 1]; rows.push([r, l ^ roundFn(i, r)]); }
  return rows;
}
/** Decryption: undo the last round first, with the same round functions. */
function unFeistel(end: [number, number]): [number, number] {
  let [l, r] = end;
  for (let i = ROUNDS; i >= 1; i--) [l, r] = [r ^ roundFn(i, l), l];
  return [l, r];
}
const flipped = (pair: [number, number], bit: number): [number, number] => (bit < 16 ? [pair[0] ^ (0x8000 >> bit), pair[1]] : [pair[0], pair[1] ^ (0x8000 >> (bit - 16))]);
const SPLIT: { label: string; detail: string }[] = [
  { label: "Two plaintexts", detail: "Cert is 32 bits, two halves of 16. The second plaintext differs from it in one bit, which you pick with the slider." },
  { label: "Round 1", detail: "The right half goes through the round function, the result is XORed into the left half, and the halves swap. A bit flipped on the left has only moved across. One flipped on the right has also passed the round function: here 5 to 12 bits differ." },
  { label: "Round 2", detail: "Every flipped bit has now passed a round function. Depending on the bit, 7 to 21 of the 32 bits differ here." },
  { label: "Rounds 3 to 6", detail: "From round 3 on, 9 to 23 bits differ here, whichever bit you flipped, and 16 on average, as between two random blocks." },
  { label: "Run it backwards", detail: "The squares now show Cert's own encryption, read from the bottom up. Each round kept one half, so the same round function can be run on it again and XORed away. Out comes Cert." },
];
/** The last row that each step shows. */
const SHOWN = [0, 1, 2, ROUNDS, ROUNDS];
const ROW_NAMES = ["Start", "Round 1", "Round 2", "Round 3", "Round 4", "Round 5", "Round 6"];

function FeistelLab() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(SPLIT.length, 8);
  const [bit, setBit] = useState(0);
  const cat = t.dataviz.categorical;
  const base = useMemo(() => feistel(CERT), []);
  const other = useMemo(() => feistel(flipped(CERT, bit)), [bit]);
  const back = useMemo(() => unFeistel(base[ROUNDS]), [base]);
  const last = SHOWN[k], own = k === SPLIT.length - 1;
  const differ = (r: number) => ones(base[r][0] ^ other[r][0]) + ones(base[r][1] ^ other[r][1]);
  const gap = 12, lab = tight ? 0 : 84, side = tight ? 0 : 140;
  const c = tight ? Math.min(17, W / 16) : Math.min(22, (W - lab - side - gap) / 32);
  const rowH = tight ? 2 * c + 28 : c + 14, top = tight ? 30 : 26;
  const H = top + (ROUNDS + 1) * rowH - 8;
  const x = (j: number) => (tight ? (j % 16) * c : lab + j * c + (j >= 16 ? gap : 0));
  const below = (j: number) => (tight && j >= 16 ? c + 3 : 0);
  const say = (sx: number, sy: number, text: string, more: object = {}) => <text x={sx} y={sy} fill={t.text.secondary} fontSize={13} fontFamily={t.font.family} {...more}>{text}</text>;
  const [c0, c1] = base[ROUNDS];
  return (
    <div ref={box}>
      <label style={{ display: "block", ...t.font.label, color: t.text.secondary, fontFamily: t.font.family }}>
        Bit to flip: slide to pick one of the 32
        <input type="range" min={1} max={32} step={1} value={bit + 1} onChange={e => setBit(Number(e.target.value) - 1)} aria-valuetext={`bit ${bit + 1}, in the ${bit < 16 ? "left" : "right"} half`} style={{ display: "block", width: "100%", margin: "8px 0 0", accentColor: t.fill.accent }} />
      </label>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={own ? "Cert's own encryption, row by row. Decryption reads it from the bottom up and ends at Cert." : `${SPLIT[k].label}: in the last row shown, ${differ(last)} of the 32 bits differ between the two encryptions.`}>
        {tight ? say(0, 15, "In each row, the left half is on top.") : <>{say(x(0), 15, "left half")}{say(x(16), 15, "right half")}</>}
        {base.map((row, r) => {
          const y = top + r * rowH, sy = tight ? y + 18 : y, mid = tight ? y + 12 : y + c / 2 + 5, seen = r <= last;
          const shown = own ? row : [row[0] ^ other[r][0], row[1] ^ other[r][1]];
          const n = differ(r);
          return (
            <g key={r} opacity={seen ? 1 : 0.35}>
              {seen && say(0, mid, ROW_NAMES[r], { fill: t.text.primary, fontWeight: 600 })}
              {Array.from({ length: 32 }, (_, j) => {
                const on = seen && ((j < 16 ? shown[0] >> (15 - j) : shown[1] >> (31 - j)) & 1) === 1;
                return <rect key={j} x={x(j) + 1} y={sy + 1 + below(j)} width={c - 2} height={c - 2} rx={2} fill={on ? (own ? cat[1] : cat[0]) : t.fill.secondary} />;
              })}
              {seen && say(tight ? 16 * c : x(31) + c + 14, mid, own ? `${hex4(row[0])} ${hex4(row[1])}` : `${n} ${n === 1 ? "bit differs" : "bits differ"}`, tight ? { textAnchor: "end" } : {})}
            </g>
          );
        })}
      </svg>
      <Legend items={[{ color: cat[0], text: "a bit in which the two encryptions differ" }, { color: cat[1], text: "in the last step, a bit that is 1 in Cert's own encryption" }]} />
      {bar}
      <StableCaption index={k} items={SPLIT.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
      <div style={{ display: "flex", gap: "14px 40px", flexWrap: "wrap", marginTop: 14 }}>
        <Reading value={own ? "none" : `${differ(last)} of 32`} label="Bits that differ in the last row shown" />
      </div>
      <div style={{ fontFamily: t.font.mono, fontSize: 13, lineHeight: "20px", marginTop: 12, color: t.text.secondary }}>
        {own ? `Undo round 6, then 5, 4, 3, 2 and 1: ${hex4(c0)} ${hex4(c1)} becomes ${hex4(back[0])} ${hex4(back[1])} again, the letters Cert.` : `Cert is ${hex4(CERT[0])} ${hex4(CERT[1])} in hexadecimal. Six rounds turn it into ${hex4(c0)} ${hex4(c1)}.`}
      </div>
    </div>
  );
}

/* ---------- Public round functions: four encryptions started in the middle ---------- */
/** Public round function i: the first 16 bits of SHA-256 of its name and the input. Anyone can work it out. */
const pub = (i: number, x: number) => parseInt(sha256(`F${i} ${hex4(x)}`).slice(0, 4), 16);
/** Two inputs for round 3 and a value z, drawn from the seed. The two inputs differ, and so do their round-3 outputs. */
function middle(seed: number) {
  const next = numbers(seed), draw = () => Math.floor(next() * 65536);
  const y = draw();
  let y2 = draw();
  while (y2 === y || pub(3, y) === pub(3, y2)) y2 = draw();
  return { y, y2, z: draw() };
}
/** Round 2 gets x or x2, which differ by pub(3, y) XOR pub(3, y2); round 3 gets y or y2. Working backwards through
    rounds 2 and 1 gives four plaintexts (left half, right half). */
function fromMiddle(seed: number) {
  const { y, y2, z } = middle(seed), x = z ^ pub(3, y), x2 = z ^ pub(3, y2);
  const out: [number, number][] = [];
  for (const a of [x, x2]) for (const b of [y, y2]) { const x1 = b ^ pub(2, a); out.push([a ^ pub(1, x1), x1]); }
  return out;
}
/** The two halves after the given number of rounds. */
function encrypt([x0, x1]: [number, number], rounds: number): [number, number] {
  const xs = [x0, x1];
  for (let i = 1; i <= rounds; i++) xs.push(xs[i - 1] ^ pub(i, xs[i]));
  return [xs[rounds], xs[rounds + 1]];
}
const MIDDLE: { value: string; label: string; detail: string }[] = [
  { value: "5", label: "Five rounds", detail: "The right halves of the four plaintexts XOR to 0000, because they were built that way. So do the left halves of the four ciphertexts, on every try. An ideal cipher would do that about once in 65,536 tries." },
  { value: "6", label: "Six rounds", detail: "The plaintexts are built the same way, but after a sixth round the ciphertexts no longer show the pattern. The left halves XOR to a value that looks random." },
];
function MiddleLab() {
  const t = useGrokTheme();
  const { box } = useRoom();
  const [id, setId] = useState("5");
  const [seeds, setSeeds] = useState([31]);
  const k = id === "6" ? 1 : 0, rounds = k ? 6 : 5, cat = t.dataviz.categorical;
  const runs = useMemo(() => seeds.map(s => fromMiddle(s).map(p => ({ p, c: encrypt(p, rounds) }))), [seeds, rounds]);
  const now = runs[runs.length - 1];
  const xorIn = now.reduce((a, e) => a ^ e.p[1], 0), xorOut = now.reduce((a, e) => a ^ e.c[0], 0);
  const zeros = runs.filter(run => run.reduce((a, e) => a ^ e.c[0], 0) === 0).length;
  const chip = (v: number | null, color?: string) => (
    <span style={{ display: "inline-block", boxSizing: "border-box", minWidth: "calc(4ch + 12px)", padding: "1px 6px", borderRadius: 6, textAlign: "center", background: color ?? "transparent", color: color ? "#0D0D0D" : t.text.secondary, fontWeight: color ? 650 : 400 }}>{v === null ? "" : hex4(v)}</span>
  );
  const cell = { padding: "4px 6px", whiteSpace: "nowrap" as const };
  const line = { ...cell, borderTop: `2px solid ${t.border.strong}`, alignSelf: "stretch" };
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <Segmented options={MIDDLE.map(o => ({ value: o.value, label: o.label }))} value={id} onChange={setId} />
        <Button label="New numbers" onClick={() => setSeeds(s => [...s.slice(-199), s[s.length - 1] + 1])} />
      </div>
      <div role="img" aria-label={`Four encryptions with ${rounds} rounds. The right halves of the plaintexts XOR to ${hex4(xorIn)}, and the left halves of the ciphertexts XOR to ${hex4(xorOut)}.`} style={{ display: "grid", gridTemplateColumns: "repeat(4, auto)", justifyContent: "start", alignItems: "center", marginTop: 16, fontFamily: t.font.mono, fontSize: 14, color: t.text.primary, overflowX: "auto" }}>
        <span style={cell} />
        <span style={{ ...cell, fontFamily: t.font.family, color: t.text.secondary }}>plaintext</span>
        <span style={cell} />
        <span style={{ ...cell, fontFamily: t.font.family, color: t.text.secondary }}>ciphertext</span>
        {now.map((e, i) => [
          <span key={`n${i}`} style={{ ...cell, color: t.text.secondary }}>{i + 1}</span>,
          <span key={`p${i}`} style={cell}>{chip(e.p[0])}{" "}{chip(e.p[1], cat[0])}</span>,
          <span key={`a${i}`} style={{ ...cell, color: t.text.secondary }}>to</span>,
          <span key={`c${i}`} style={cell}>{chip(e.c[0], cat[1])}{" "}{chip(e.c[1])}</span>,
        ])}
        <span style={{ ...line, fontFamily: t.font.family, fontWeight: 650 }}>XOR</span>
        <span style={line}>{chip(null)}{" "}{chip(xorIn, cat[0])}</span>
        <span style={line} />
        <span style={line}>{chip(xorOut, cat[1])}{" "}{chip(null)}</span>
      </div>
      <div style={{ display: "flex", gap: "14px 40px", flexWrap: "wrap", marginTop: 14 }}>
        <Reading value={`${zeros} of ${runs.length}`} label="Tries with the left halves out at 0000" color={cat[1]} />
      </div>
      <StableCaption index={k} items={MIDDLE.map(m => <><b>{m.label}.</b> {m.detail}</>)} />
    </div>
  );
}

/* ---------- Broken and proved: one row for each kind of attacker ---------- */
/** For each kind of attacker: the most rounds that a known attack breaks, and the fewest rounds with a proof before
    notes 104 and 110 and with them. The sentences below say the same in words. */
const LADDER: [number, number, number][] = [[2, 3, 3], [3, 4, 4], [3, 7, 4], [4, 7, 5], [5, 7, 6]];
const ROWS_BEFORE = [
  "Ordinary questions, encryptions only: broken up to 2 rounds, proved from 3.",
  "Ordinary questions, decryptions too: broken up to 3 rounds, proved from 4.",
  "Quantum questions, encryptions only: broken up to 3 rounds, open from 4 to 6 unless the questions are fixed in advance, proved from 7.",
  "Quantum questions, decryptions too: broken up to 4 rounds, open at 5 and 6, proved from 7.",
  "Ordinary questions, decryptions too, public functions: broken up to 5 rounds, 6 only announced, proved from 7.",
];
const ROWS_WITH = [
  ROWS_BEFORE[0],
  ROWS_BEFORE[1],
  "Quantum questions, encryptions only: broken up to 3 rounds, claimed from 4.",
  "Quantum questions, decryptions too: broken up to 4 rounds, claimed from 5.",
  "Ordinary questions, decryptions too, public functions: broken up to 5 rounds, claimed from 6.",
];
const ERAS: { value: string; label: string; detail: string }[] = [
  { value: "before", label: "Before these notes", detail: "A published proof for four rounds against quantum questions had a gap, and its repair covers only questions fixed in advance. Full proofs began at seven. For public round functions, six had only been announced in talks." },
  { value: "after", label: "With these notes", detail: "Every row now has a proof just one round above the last broken one. In the last three rows that is what the notes claim: note 110 in the two quantum rows, note 104 in the last one. Each proof holds only up to a certain number of questions." },
];
function LadderLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [era, setEra] = useState("before");
  const k = era === "after" ? 1 : 0, cat = t.dataviz.categorical;
  const cw = tight ? Math.min(40, (W - 28) / 8) : 44, ch = tight ? 28 : 32, step = cw + 4;
  return (
    <div ref={box}>
      <Segmented options={ERAS.map(o => ({ value: o.value, label: o.label }))} value={era} onChange={setEra} />
      {LADDER.map(([broken, before, after], i) => {
        const proved = k ? after : before, words = (k ? ROWS_WITH : ROWS_BEFORE)[i];
        return (
          <div key={i} style={{ marginTop: 14 }}>
            {(i === 0 || i === 4) && <div style={{ ...t.font.body2, fontFamily: t.font.family, fontWeight: 650, color: t.text.primary, margin: i ? "24px 0 6px" : "0 0 6px" }}>{i ? "With public round functions" : "With secret round functions"}</div>}
            <div style={{ ...t.font.body2, fontFamily: t.font.family, color: t.text.primary }}>{words}</div>
            <svg viewBox={`0 0 ${8 * step} ${ch}`} width={8 * step} height={ch} style={{ display: "block", maxWidth: "100%", marginTop: 6 }} role="img" aria-label={words}>
              <defs>
                <pattern id={`ld31-hatch-${i}`} width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width={7} height={7} fill={t.fill.secondary} />
                  <line x1={0} y1={0} x2={0} y2={7} stroke={t.border.strong} strokeWidth={2.5} />
                </pattern>
              </defs>
              {Array.from({ length: 8 }, (_, j) => {
                const r = j + 1, kind = r <= broken ? 0 : r >= proved ? 2 : 1;
                return (
                  <g key={r}>
                    <rect x={j * step} y={0} width={cw} height={ch} rx={5} fill={kind === 0 ? `url(#ld31-hatch-${i})` : kind === 1 ? cat[1] : cat[0]} />
                    <text x={j * step + cw / 2} y={ch / 2 + 5} textAnchor="middle" fill={kind === 0 ? t.text.secondary : "#0D0D0D"} fontSize={13} fontWeight={650} fontFamily={t.font.family}>{r}</text>
                  </g>
                );
              })}
            </svg>
          </div>
        );
      })}
      <div style={{ marginTop: 12 }}>
        <Legend items={[{ color: t.border.strong, text: "broken (gray, striped)" }, { color: cat[1], text: "open, or only announced" }, { color: cat[0], text: k ? "proved, or claimed by the notes" : "proved" }]} />
      </div>
      <StableCaption index={k} items={ERAS.map(e => <><b>{e.label}.</b> {e.detail}</>)} />
    </div>
  );
}

/* ---------- The real AES-128, worked out from the rules in FIPS 197 ---------- */
/** Multiplication by 2 in the field of 256 elements that AES uses. */
const dbl = (a: number) => (a & 128 ? (a << 1) ^ 0x11b : a << 1) & 255;
/** The S-box from its definition in FIPS 197: the inverse in that field, then a fixed affine map. */
const SBOX = (() => {
  const mul = (a: number, b: number) => { let r = 0; for (; b; b >>= 1, a = dbl(a)) if (b & 1) r ^= a; return r; };
  const s = new Array<number>(256).fill(0);
  for (let v = 0; v < 256; v++) {
    let inv = 0;
    for (let u = 1; v && u < 256; u++) if (mul(v, u) === 1) { inv = u; break; }
    let out = inv;
    for (let i = 1; i < 5; i++) out ^= ((inv << i) | (inv >> (8 - i))) & 255;
    s[v] = out ^ 0x63;
  }
  return s;
})();
/** The 11 round keys of AES-128, made from one key by the key schedule (FIPS 197, section 5.2). */
function roundKeys(key: number[]) {
  const w: number[][] = [0, 1, 2, 3].map(i => key.slice(4 * i, 4 * i + 4));
  for (let i = 4, rc = 1; i < 44; i++) {
    let v = w[i - 1];
    if (i % 4 === 0) { v = [SBOX[v[1]] ^ rc, SBOX[v[2]], SBOX[v[3]], SBOX[v[0]]]; rc = dbl(rc); }
    w.push(w[i - 4].map((b, j) => b ^ v[j]));
  }
  return Array.from({ length: 11 }, (_, r) => w.slice(4 * r, 4 * r + 4).reduce((all, word) => all.concat(word), [] as number[]));
}
/** The state before round 1 (plaintext plus the first round key) and after each of the 10 rounds. Byte i of the state
    sits in row i % 4 and column i / 4, as in the standard. */
function aesStates(plain: number[], key: number[]) {
  const ks = roundKeys(key);
  let s = plain.map((v, i) => v ^ ks[0][i]);
  const out = [s];
  for (let r = 1; r <= 10; r++) {
    const b = s.map(v => SBOX[v]);
    let m = b.map((_, i) => b[(i + 4 * (i & 3)) & 15]);
    if (r < 10) m = m.map((_, i) => { const col = i & 12, row = i & 3, a = (n: number) => m[col + ((row + n) & 3)]; return dbl(a(0)) ^ dbl(a(1)) ^ a(1) ^ a(2) ^ a(3); });
    s = m.map((v, i) => v ^ ks[r][i]);
    out.push(s);
  }
  return out;
}
const bytes = (printed: string) => printed.split(" ").map(x => parseInt(x, 16));
const hexOf = (b: number[]) => b.map(hex2).join("");
/** Two worked examples that NIST publishes for AES-128, with the right answers, byte by byte as Appendix B prints them. The reader's browser works them out. */
const NIST: { where: string; key: string; plain: string; out: string }[] = [
  { where: "Appendix B of the standard", key: "2b 7e 15 16 28 ae d2 a6 ab f7 15 88 09 cf 4f 3c", plain: "32 43 f6 a8 88 5a 30 8d 31 31 98 a2 e0 37 07 34", out: "39 25 84 1d 02 dc 09 fb dc 11 85 97 19 6a 0b 32" },
  { where: "Appendix C.1 of its first edition", key: "00 01 02 03 04 05 06 07 08 09 0a 0b 0c 0d 0e 0f", plain: "00 11 22 33 44 55 66 77 88 99 aa bb cc dd ee ff", out: "69 c4 e0 d8 6a 7b 04 30 d8 cd b7 80 70 b4 c5 5a" },
];
function AesCheck() {
  const right = useMemo(() => NIST.every(e => hexOf(aesStates(bytes(e.plain), bytes(e.key))[10]) === hexOf(bytes(e.out))), []);
  return <Text>{`NIST publishes worked examples for AES. Your browser has just worked out two of them, from ${NIST[0].where} and from ${NIST[1].where}. ${right ? "Both match." : "One is wrong."}`}</Text>;
}
const SPREAD: { label: string; detail: string }[] = [
  { label: "Before round 1", detail: "The first round key is added to both plaintexts. They still differ in one bit, in one byte." },
  { label: "Round 1", detail: "The S-box swaps the changed byte for another, and the column mixing spreads the change over its column. Four bytes differ, whichever bit you flipped." },
  { label: "Round 2", detail: "Shifting the rows sent the four changed bytes into four columns, and each column spread its change again. All 16 bytes differ, whichever bit you flipped." },
  { label: "Rounds 3 to 9", detail: "About half of the 128 bits differ: 49 to 81 here, whichever bit you flipped. Now and then a byte or two agree by chance." },
  { label: "Round 10", detail: "The last round leaves out the column mixing. The two ciphertexts differ in 47 to 79 of their 128 bits here, whichever bit you flipped." },
];
const stage = (k: number) => (k < 3 ? k : k < 10 ? 3 : 4);

function AesLab() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(11, 4);
  const [bit, setBit] = useState(0);
  const cat = t.dataviz.categorical;
  const key = useMemo(() => bytes(NIST[1].key), []), plain = useMemo(() => bytes(NIST[1].plain), []);
  const base = useMemo(() => aesStates(plain, key), [plain, key]);
  const other = useMemo(() => aesStates(plain.map((v, i) => (i === bit >> 3 ? v ^ (128 >> (bit & 7)) : v)), key), [plain, key, bit]);
  const a = base[k], b = other[k], diff = a.map((v, i) => v !== b[i]);
  const nBytes = diff.filter(Boolean).length, nBits = a.reduce((n, v, i) => n + ones(v ^ b[i]), 0);
  const gap = tight ? 16 : 40, cell = Math.min(64, (W - gap) / 8), grid = 4 * cell, D = 2 * grid + gap, head = 24, H = head + grid;
  const when = k ? `After round ${k}` : "Before round 1";
  const square = (state: number[], x0: number) => state.map((v, i) => {
    const cx = x0 + (i >> 2) * cell, cy = head + (i & 3) * cell;
    return (
      <g key={i}>
        <rect x={cx + 2} y={cy + 2} width={cell - 4} height={cell - 4} rx={6} fill={diff[i] ? cat[0] : t.fill.secondary} style={{ transition: "fill .4s" }} />
        <text x={cx + cell / 2} y={cy + cell / 2 + 5} textAnchor="middle" fill={diff[i] ? "#0D0D0D" : t.text.primary} fontSize={tight ? 13 : 16} fontWeight={diff[i] ? 700 : 400} fontFamily={t.font.mono}>{hex2(v)}</text>
      </g>
    );
  });
  return (
    <div ref={box}>
      <label style={{ display: "block", ...t.font.label, color: t.text.secondary, fontFamily: t.font.family }}>
        Bit to flip: slide to pick one of the 128
        <input type="range" min={1} max={128} step={1} value={bit + 1} onChange={e => setBit(Number(e.target.value) - 1)} aria-valuetext={`bit ${bit + 1}, in byte ${(bit >> 3) + 1}`} style={{ display: "block", width: "100%", margin: "8px 0 0", accentColor: t.fill.accent }} />
      </label>
      <svg viewBox={`0 0 ${D} ${H}`} width={D} height={H} style={{ display: "block", marginTop: 14, maxWidth: "100%", height: "auto" }} role="img" aria-label={`${when}: ${nBytes} of 16 bytes and ${nBits} of 128 bits differ between the two states.`}>
        <text x={0} y={15} fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>The example</text>
        <text x={grid + gap} y={15} fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>One bit flipped</text>
        {square(a, 0)}
        {square(b, grid + gap)}
      </svg>
      <Legend items={[{ color: cat[0], text: "a byte in which the two states differ" }]} />
      {bar}
      <StableCaption index={stage(k)} items={SPREAD.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
      <div style={{ display: "flex", gap: "14px 40px", flexWrap: "wrap", marginTop: 14 }}>
        <Reading value={`${nBytes} of 16`} label="Bytes that differ" />
        <Reading value={`${nBits} of 128`} label="Bits that differ" />
      </div>
      <div style={{ fontFamily: t.font.mono, fontSize: 13, lineHeight: "20px", marginTop: 12, color: t.text.secondary, wordBreak: "break-all" }}>
        <div>{`${when}: ${hexOf(a)}`}</div>
        <div>{`With bit ${bit + 1} flipped: ${hexOf(b)}`}</div>
      </div>
    </div>
  );
}

/* ---------- How many rounds the proofs need, against the rounds of real AES ---------- */
const COUNTS: { text: string; rounds: number }[] = [
  { text: "2 inputs, in 2021: about 9,000 rounds", rounds: 9000 },
  { text: "2 inputs, in 2026: 10 rounds", rounds: 10 },
  { text: "3 inputs: 1,401 rounds", rounds: 1401 },
  { text: "4 inputs: 3,587 rounds", rounds: 3587 },
  { text: "16 inputs: 26,627 rounds", rounds: 26627 },
  { text: "1,000 inputs: 6,016,003 rounds", rounds: 6016003 },
];
function CountsChart() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const cat = t.dataviz.categorical;
  const X = (v: number) => 1 + (Math.log10(v) / 7) * (W - 12), step = tight ? 50 : 48, bh = tight ? 16 : 18, top = 30;
  const H = top + COUNTS.length * step + 30;
  const say = (sx: number, sy: number, text: string, more: object = {}) => <text x={sx} y={sy} fill={t.text.secondary} fontSize={13} fontFamily={t.font.family} {...more}>{text}</text>;
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label="Rounds that the proofs needed for 2 inputs in 2021, and need in 2026 for 2, 3, 4, 16 and 1,000 inputs, on a scale that grows tenfold at each mark, against the 10 to 14 rounds of real AES.">
        <rect x={X(10)} y={top - 8} width={X(14) - X(10)} height={COUNTS.length * step} fill={cat[1]} />
        {say(X(10), 14, "real AES: 10 to 14 rounds", { fill: t.text.primary })}
        {COUNTS.map((c, i) => {
          const y = top + i * step;
          return (
            <g key={c.text}>
              {say(X(14) + 8, y + 14, c.text, { fill: t.text.primary })}
              <rect x={X(1)} y={y + 21} width={Math.max(2, X(c.rounds) - X(1))} height={bh} rx={3} fill={cat[0]} />
            </g>
          );
        })}
        <line x1={X(1)} x2={X(1e7)} y1={H - 26} y2={H - 26} stroke={t.border.strong} />
        {[0, 1, 2, 3, 4, 5, 6, 7].filter(e => !tight || e % 2 === 0).map(e => (
          <g key={e}>
            <line x1={X(10 ** e)} x2={X(10 ** e)} y1={H - 26} y2={H - 21} stroke={t.border.strong} />
            {say(X(10 ** e), H - 6, num(10 ** e), { textAnchor: e === 0 ? "start" : e === 7 ? "end" : "middle" })}
          </g>
        ))}
      </svg>
      <Legend items={[{ color: cat[0], text: "rounds that a proof needs, with a fresh key in every round" }, { color: cat[1], text: "the rounds of real AES" }]} />
    </div>
  );
}

const P = "#/page/";
const at = (lesson: number, section: string) => `#/lesson/${lesson}?s=${section}`;

export default function CipherRounds() {
  return (
    <Page title="Notes 10 · How many times should a cipher stir?" width="wide" summary="A cipher stirs your data many times over. This lesson shows the classic trick behind many ciphers, and what three new notes claim about how many rounds are enough, even for an attacker who may ask quantum questions. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>A block cipher such as AES scrambles data with a key, one block at a time. It repeats a simple stirring step, called a round: AES-128 has 10 of them. With too few rounds, patterns survive that an attacker can use. Each extra round costs time.</Text>
        <Text>So how many are enough? For the classic Feistel design, which AES does not use, the answer has been known since 1988. It holds as long as a secret key goes into every round.</Text>
        <Text>Three research notes from December 2026 look at harder cases. One claims that six rounds are enough even when anyone can compute them. Another claims that it takes exactly one round more when the attacker may ask quantum questions. The third counts rounds for AES, but only in a model. Nothing changes for AES or for your certificates.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Round", "One pass of a cipher's stirring step. AES-128 has 10 of them, AES-256 has 14."],
            ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
            ["2ⁿ", "2 multiplied by itself n times. 2¹⁰ is about a thousand, 2²⁰ about a million, and one step up always doubles it."],
            ["Superposition", "A quantum state that holds several values at once. Reading it gives just one of them."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "AES, and how a shared key differs from a key pair: CS 1.",
              "Why AES survives a quantum computer: CS 2 and CS 18.",
              "The quantum trick for spotting a hidden repeat: Notes 12.",
              "Two rooms you cannot tell apart, the test behind note 104: Notes 9.",
            ]} />
            <Fold title="Edge case: AES is no Feistel cipher" level={3}>
              <Text>DES, the US standard before AES, is a Feistel cipher with 16 rounds. AES works on the whole block in every round instead. So note 104 and note 110 are about the Feistel design, and only note 113 is about AES.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Split, stir, swap">
        <Text>In the early 1970s Horst Feistel and colleagues at IBM used a trick that many ciphers still follow. Split the block into two halves. Each round puts the right half and a secret key through a scrambling recipe, the round function, and XORs the result into the left half. Then the halves swap.</Text>
        <Text>Below is a small working cipher of this kind. It is a toy with a 32-bit block: the four letters Cert. AES uses blocks of 128 bits. The round functions come from SHA-256 and a fixed key word. Flip one bit and watch the change spread.</Text>
        <FeistelLab />
        <Fold title="How it works" hint="why it can always run backwards">
          <Text>To undo a round, you need the half that went into the round function. It is still there, because the round only moved it. Run the function on it again and XOR the result away. So the round function never has to run backwards. Here it could not: it is cut from SHA-256, and many of its outputs come from more than one input.</Text>
          <Fold title="Technical detail" level={2} hint="three or four rounds with secret parts">
            <Text>In 1988 Michael Luby and Charles Rackoff took round functions that are secret and as good as random. Three rounds then cannot be told from a random scramble by anyone who only gets encryptions, unless they ask a huge number of questions. Four rounds hold even if the attacker may also ask for decryptions.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Two rounds give themselves away. Encrypt two blocks with the same right half: the left halves out differ exactly as the left halves in did.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Public parts: five rounds give themselves away">
        <Text>In 1988 Michael Luby and Charles Rackoff proved that three rounds are enough, or four if the attacker may also decrypt. Their proof counts on round functions that outsiders cannot compute. That is the normal case, because a secret key goes into each of them.</Text>
        <Text>This section drops the secret. Some proofs need an ideal cipher: a random scramble for every key that anyone may use. Can you build one from a public hash function? With a public hash function inside, anyone can compute every round, start an encryption in the middle and work outwards.</Text>
        <Text>In 2008 Coron, Patarin and Seurin showed what that does to five rounds. Below, your browser picks inputs for the middle rounds and works out four plaintexts.</Text>
        <MiddleLab />
        <Fold title="How it works" hint="why the XOR is zero">
          <Text>Take two inputs for round 3. Give round 2 two inputs that differ by the XOR of the two round-3 outputs. Then round 4 gets only two different inputs, each used twice. Each left half of a ciphertext is a round-3 input XORed with a round-4 output. Both come in pairs, so they cancel.</Text>
          <Text>After a sixth round this half is no longer in the ciphertext. You could undo round 6 and find it. But in the test below a helper invents all the rounds, and with six of them note 104 claims that it can make everything fit.</Text>
          <Fold title="Technical detail" level={2} hint="the test, and how the count came down">
            <Text>The test is the two rooms of Notes 9, now for a cipher. In one room the cipher is built from public round functions. In the other an ideal cipher answers, and a helper invents round functions that must fit it. With five rounds, the trick above catches any helper.</Text>
            <Text>Coron, Patarin and Seurin also offered a proof for six rounds, but Holenstein, Künzler and Tessaro found a hole in it. The repaired proofs needed 14 rounds, then 10, then 8 in 2016, and 7 in a thesis of 2025.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "In January 2024 Nandi, Bhaumik, Saha and Paul announced a proof for six rounds in a seminar talk, and Nandi presented it again in 2025. We found no paper. The note says that it found its proof on its own.",
                "The six-round proof covers few questions: for a 256-bit block, about 2,048 (2¹¹). One block each, that is 64 kilobytes of data. A second proof in the note, for ten rounds, covers about 2⁵⁵ questions, or a million terabytes.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Quantum questions need one round more">
        <Text>Now the round functions are secret again. A quantum attacker might send the cipher a question in superposition: many inputs in one query, with an answer that holds all the outputs. Real systems do not answer such questions, but proofs use them as a hard test.</Text>
        <Text>With Daniel Simon's quantum trick for spotting a hidden repeat, such questions break three rounds instead of two. If the attacker may also decrypt, they break four instead of three.</Text>
        <Text>Note 110 claims that one more round repairs each case. Before it, full proofs for Feistel ciphers began at seven rounds.</Text>
        <LadderLab />
        <Fold title="How it works" hint="how the hidden repeat shows up">
          <Text>Take three rounds. The attacker fixes two right halves and lets the left half run through all values at once. A function made from the answers then repeats when the left half is shifted by a secret amount, set by the first round function. Simon's trick finds that shift with about n questions, for halves of n bits. A random scramble has no such shift.</Text>
          <Fold title="Technical detail" level={2} hint="who broke what, and what was proved">
            <Text>Kuwakado and Morii broke three rounds this way in 2010, and Ito and four colleagues broke four rounds with decryptions in 2019. A 2019 proof for four rounds against encryptions, by Hosoyamada and Iwata, was found in 2024 to have a gap. The paper that found it proved four rounds only for questions fixed in advance. In 2025 Joseph Carolan proved seven rounds safe even against attackers who decrypt. Note 110 starts from his method.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Asking in superposition is a strong model: in it, common ways of authenticating messages break too (Kaplan and others, 2016). NIST has said that it is mainly concerned with attacks that use ordinary questions.",
                "Each round needs its own independent part. Even-Mansour, the simplest cipher, adds a key, applies a public shuffle and adds a key again. Two such rounds are broken again if they share both key and shuffle.",
                "Five rounds on a 128-bit block promise nothing beyond about half a million questions (2¹⁹). That is 8 megabytes of data.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="AES reaches every byte in two rounds">
        <Text>AES is not a Feistel cipher. Each of its rounds works on the whole block, 16 bytes in a square of 4 by 4, not on one half. A fixed table, the S-box, replaces each byte. Then the rows are shifted, each column of four bytes is mixed, and a round key is added.</Text>
        <Text>Here is the real AES-128, with the example from the standard, running in your browser. Flip one bit and step through the rounds.</Text>
        <AesLab />
        <Fold title="How it works" hint="why two rounds reach every byte, and a test">
          <Text>The S-box spreads a change over its byte, and the column mixing over its column. Shifting the rows sends those four bytes into four different columns, so the next round reaches all 16.</Text>
          <AesCheck />
          <Fold title="Technical detail" level={2} hint="the names in the standard">
            <Table columns={["Here", "In the standard, FIPS 197"]} rows={[
              ["The S-box", "SubBytes"],
              ["Shifting the rows", "ShiftRows"],
              ["Mixing a column", "MixColumns"],
              ["Adding a round key", "AddRoundKey"],
            ]} />
            <Text>The last round leaves out MixColumns. The round keys come from the one key you choose, by a recipe called the key schedule.</Text>
            <Fold title="Edge case: spreading is not enough" level={3}>
              <Text>Reaching every bit is necessary, not sufficient. Attacks look for patterns over many inputs, such as how a difference travels through the rounds. On today's computers, the best attack published on the full AES-128 needs about 2¹²⁶ steps, barely fewer than trying all 2¹²⁸ keys.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Looking random, three inputs at a time">
        <Text>Note 113 asks for more than spreading. Encrypt any three different blocks under the same random key. Do the results look like three different random blocks, even to someone with unlimited computing power? A cipher that passes this test for any t blocks is called t-wise independent.</Text>
        <Text>It is one of the few things about the rounds of a real cipher that can be proved without believing that some problem is hard. The proof uses a model of AES: each round has a random key of its own, not one made from yours. How many rounds does the proof need?</Text>
        <CountsChart />
        <Text>Each mark on the scale stands for ten times as many rounds as the one before. For two inputs, the best proof in this model needed about 9,000 rounds in 2021 and 10 in 2026. AES was the same all along. The proofs got better. They measure closeness to random more loosely than the note does for three inputs and up, so the bars do not compare exactly.</Text>
        <Text>For three or more inputs, nobody had published a count for AES itself before this note. So the bars show how far the proofs have come, not how many rounds AES needs. What speaks for AES is 25 years of attacks: on today's computers, the best published one on AES-128 is barely faster than trying every key.</Text>
        <Fold title="How it works" hint="every key takes some of the pattern away">
          <Text>Picture how far the t results are from random as an arrow. A round without its key only turns the arrow. Adding a random key averages over all keys, which can only shorten it. The S-boxes and the mixing turn the arrow so that the next key can shorten it again.</Text>
          <Text>On average the arrow halves at least once every 47 rounds. Each input needs 128 halvings, and 128 × 47 = 6,016. For a few inputs the proof does better than this rule: 1,401 rounds for three, not 18,000.</Text>
          <Fold title="Technical detail" level={2} hint="why the speed does not depend on t">
            <Text>A larger t gives a far larger space, where a slowly shrinking arrow could hide. The note shows a minimum speed that holds for every t, with a method from group theory. The count must still grow with t: t random outputs need that much randomness, and only the round keys supply it. What is large is the number of rounds for each input, because each step of the method uses just one byte's worth of mixing.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Between 9,000 and 10, the count for pairs stood at 40 and then at 20, both in 2025. The note names three inputs in tens of rounds as the natural next aim.",
                "Real AES makes its round keys from one key, and the model does not cover that. Nor does it cover an attacker who sees more than t results.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Three notes stand behind this lesson. Two claim to settle how many Feistel rounds are needed, with public parts and against quantum questions. The third counts rounds for AES in a model.</Text>
        <Trust>Lean, a program that checks proofs line by line, confirmed the main theorems of all three, some steps in a simpler form, and, for the two Feistel notes, the attacks on one round fewer. An outsider reran the checks, and they passed. That shows that the proofs hold together, not that their statements match the text. We found no expert review up to 23 Dec 2026.</Trust>
        <Fold title="Six rounds make an ideal cipher" hint="note 104">
          <Text>The note proves that six Feistel rounds with public random round functions can stand in for an ideal cipher, and that five cannot. A second proof shows that ten rounds hold for far more questions.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>The helper in the ideal room writes each new value as an unknown and collects the equations that the cipher imposes. Barring a rare coincidence, some chain of values can always wait to the end, so the helper can solve them one at a time.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It assumes ideal round functions. The note says that a designer cannot read from it how many rounds a real cipher needs.",
                "All questions are ordinary ones. Another note, 109, treats quantum questions with more rounds.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(104)]} />
        </Fold>
        <Fold title="One more round against quantum questions" hint="note 110">
          <Text>The note proves three cases safe against quantum questions, each one round above a known attack: four Feistel rounds if the attacker may only encrypt, five if they may also decrypt, and two rounds of Even-Mansour, the simplest cipher (add a key, shuffle, add a key). Alagic, Carolan, Majenz and Tokat had already proved the Even-Mansour case in September 2026, for independent keys. The note's proof also covers keys that depend on each other.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>A quantum proof can keep a small record of the values looked up, a method of Mark Zhandry's from 2018. Two branches of the attacker's computation interfere only if they leave the same record. In the broken ciphers the record does not show who made which entry. In most cases one more round links the cipher's entries through a hidden word, so the record shows what was asked. For four rounds against encryptions, the unwanted interference averages out instead.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "What it proves stops well short of the known attacks. Five rounds are proved up to about the cube root of 2ⁿ questions, and the best attack needs about the square of that.",
                "Real systems answer only ordinary questions, and for those the old counts stand.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(110)]} />
        </Fold>
        <Fold title="Round counts for AES, from three inputs up" hint="note 113">
          <Text>The note proves round counts for AES with a fresh random key in every round. 6,016 t + 3 rounds are enough for any t up to 2¹²⁸ − 2. With few inputs the proof gets by with fewer: 1,401 for three and 3,587 for four. Earlier counts for AES itself covered only pairs.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Replace the round keys by steps that add a random multiple of one byte to another. Then a weighted sum of the t inputs behaves exactly like a single input: it is either almost fully mixed or left alone. A sum that is only a little disturbed never arises, however large t is. The note finds steps like these inside AES.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "In the note's own words, \"these numbers offer no assurance about real AES\", with its key schedule and 10 to 14 rounds.",
                "It does not say that AES needs more rounds. The counts show what this method can prove.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(113)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>Of the six people below, three built the designs, two proved the classic result, and one found the quantum trick.</Text>
        <People people={PEOPLE} />
        <Fold title="From Demonstration to DES" hint="IBM in the 1970s">
          <Text>Feistel joined IBM's research center in 1968 and worked on a privacy system called Demonstration. The computer could not take so long a name, so it became Demon and then, it seems as a pun, Lucifer. A version of Lucifer, changed by the US National Security Agency, became DES in 1977, with 16 Feistel rounds and a 56-bit key.</Text>
        </Fold>
        <Fold title="An open contest for AES" hint="1997 to 2001">
          <Text>Fifteen designs came from several countries. In October 2000 NIST chose Rijndael, by Joan Daemen and Vincent Rijmen, and in November 2001 it became AES. Daemen later co-designed the hash function behind SHA-3, the sponge of Notes 9.</Text>
          <Fold title="Simon's trick and Shor" level={2}>
            <Text>Daniel Simon's trick of 1994 inspired Peter Shor's algorithm, the one that would break RSA keys. Notes 12 tells how it happened.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "A block cipher repeats one stirring step, a round. The question is how many rounds are enough.",
          "Feistel's design splits the block in two and can always be run backwards. With secret round functions, three or four rounds have been known to be enough since 1988.",
          "Note 104 claims that with public round functions six rounds are enough and five are not.",
          "Note 110 claims that against questions in superposition each classic design needs exactly one round more.",
          "Note 113 claims round counts for AES with a fresh key in every round: 1,401 for three inputs. That is what its proof needs, not what AES needs.",
          "None of these proofs says how many rounds a real cipher needs. Nothing changes for AES or for your certificates.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (a shared key or a key pair)", href: at(1, "symmetric-vs-asymmetric") },
          { title: "CS 2 · RSA vs ECC (what quantum computers threaten)", href: at(2, "what-quantum-computers-threaten") },
          { title: "CS 18 · Post-quantum cryptography (the threat and the new algorithms)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "Notes 9 · Two rooms you cannot tell apart", href: at(30, "two-rooms-you-cannot-tell-apart") },
          { title: "Notes 12 · The quantum trick for a hidden repeat", href: at(33, "where-the-gain-is-huge-a-hidden-repeat") },
        ]} />
        <Fold title="Sources" hint="the notes, the standard, the papers and the people">
          <LinkCards links={[
            noteCard(104), noteCard(110), noteCard(113),
            { title: "FIPS 197: the AES standard, 2023 update", site: "NIST", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.197-upd1.pdf" },
            { title: "FIPS 197 of 2001, with the example in C.1", site: "NIST", href: "https://csrc.nist.gov/files/pubs/fips/197/final/docs/fips-197.pdf" },
            { title: "The classic proof, 1988", site: "Luby and Rackoff", href: "https://doi.org/10.1137/0217022" },
            { title: "Five rounds are too few, 2008", site: "Coron, Patarin and Seurin", href: "https://eprint.iacr.org/2008/246" },
            { title: "A hole in the six-round proof, 2011", site: "Holenstein, Künzler and Tessaro", href: "https://arxiv.org/abs/1011.1264" },
            { title: "Eight rounds, 2016", site: "Dai and Steinberger", href: "https://eprint.iacr.org/2015/1069" },
            { title: "Six rounds announced, January 2024, section 3.13", site: "Dagstuhl Reports", href: "https://drops.dagstuhl.de/storage/04dagstuhl-reports/volume14/issue01/24041/html/DagRep.14.1.72/DagRep.14.1.72.html" },
            { title: "Simon's problem", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Simon%27s_problem" },
            { title: "Four rounds with decryptions broken, 2019", site: "Ito and others", href: "https://eprint.iacr.org/2018/1193" },
            { title: "A proof for four rounds, 2019", site: "Hosoyamada and Iwata", href: "https://eprint.iacr.org/2019/243" },
            { title: "The gap in that proof, 2024", site: "Bhaumik, Cogliati, Ethan and Jha", href: "https://eprint.iacr.org/2024/1478" },
            { title: "Seven rounds, 2025", site: "Joseph Carolan", href: "https://eprint.iacr.org/2025/1734" },
            { title: "Two Even-Mansour rounds, 2026", site: "Alagic, Carolan, Majenz and Tokat", href: "https://arxiv.org/abs/2609.40350" },
            { title: "How strong the quantum model is, 2016", site: "Kaplan and others", href: "https://arxiv.org/abs/1602.05973" },
            { title: "The call for post-quantum algorithms, section 4.A", site: "NIST", href: "https://csrc.nist.gov/csrc/media/projects/post-quantum-cryptography/documents/call-for-proposals-final-dec-2016.pdf" },
            { title: "The question of t inputs, 2021", site: "Liu, Tessaro and Vaikuntanathan", href: "https://eprint.iacr.org/2021/507" },
            { title: "Twenty rounds for pairs", site: "Beyne, Leander and Schütt", href: "https://eprint.iacr.org/2025/1495" },
            { title: "Ten rounds for pairs", site: "Niu and Hu", href: "https://eprint.iacr.org/2026/2608" },
            { title: "Ten rounds for pairs, another proof", site: "Ren and Yu", href: "https://eprint.iacr.org/2026/2304" },
            { title: "A rerun of the Lean checks", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Feistel cipher", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Feistel_cipher" },
            { title: "Horst Feistel", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Horst_Feistel" },
            { title: "Lucifer, and its name", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Lucifer_(cipher)" },
            { title: "Data Encryption Standard", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Data_Encryption_Standard" },
            { title: "Advanced Encryption Standard", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Advanced_Encryption_Standard" },
            { title: "The contest that chose AES", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Advanced_Encryption_Standard_process" },
            { title: "Even-Mansour, the simplest cipher", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Xor%E2%80%93encrypt%E2%80%93xor" },
            { title: "Vincent Rijmen", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Vincent_Rijmen" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
