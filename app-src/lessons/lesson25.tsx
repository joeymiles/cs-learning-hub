// Lesson 25 in the code; Notes 4 on screen. Written from notes 18 and 33 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, NumberedList, LinkCards, useGrokTheme, useState, useEffect, useMemo, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { mixedOrder, numbers, sha256 } from "../kit/sums";
import { NOTES_COMMIT, NOTES_REPO, noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Oded Goldreich", known: "Professor at the Weizmann Institute in Israel. Wrote the textbook Foundations of Cryptography", here: "Proposed the problem with the random places, in 2000" },
  { name: "Benny Applebaum", known: "Professor at Tel Aviv University. Works on the foundations of cryptography", here: "Asked whether such a problem alone can give public keys" },
  { name: "Whitfield Diffie", known: "Co-inventor of public-key cryptography: the Diffie-Hellman key exchange, published in 1976", here: "Described a public key as a scrambled program, in 1976" },
  { name: "Martin Hellman", known: "Co-inventor of public-key cryptography: the Diffie-Hellman key exchange, published in 1976", here: "The same paper" },
  { name: "Amit Sahai", known: "Professor at UCLA. Works on cryptography, and on scrambling programs so that they keep their secrets", here: "Showed, with Waters, that a scrambled program can serve as a public key" },
  { name: "Brent Waters", known: "Professor at the University of Texas at Austin, also at NTT Research. Works on cryptography", here: "The same paper" },
  { name: "Russell Impagliazzo", known: "Professor at the University of California, San Diego. Studies which problems are truly hard, and named the five worlds", here: "Proved in 1989, with Rudich, what a sealed box cannot do" },
  { name: "Steven Rudich (1961 to 2024)", known: "Professor at Carnegie Mellon. Shared the 2007 Gödel Prize for work on why hardness is so difficult to prove", here: "The same proof" },
];

export const TERMS: Term[] = [
  ["Public-key encryption", "Anyone can lock a message with the public key. Only the matching private key unlocks it."],
  ["One-way function", "Easy to compute, hard to undo."],
  ["Trapdoor", "A piece of secret knowledge that makes a one-way function easy to undo."],
  ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
  ["AND", "Combines two bits: 1 if both are 1, and 0 otherwise."],
  ["Goldreich's function", "Turns a secret row of bits into a longer public one. Each public bit mixes a few secret bits from randomly chosen places."],
  ["Obfuscation", "Scrambling a program so that it gives the same answers but does not show how it works."],
  ["Answer table (truth table)", "The full list of a program's answers, one for each possible input."],
  ["Circuit", "A fixed network of logic gates. Its size is the number of gates."],
  ["Reduction", "A proof of the form: whoever breaks this scheme could also solve that hard problem."],
  ["Assumption", "What a proof takes for granted, such as that a certain problem is hard."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

const INK = "#0D0D0D";                      // text on the three category colors, in both themes
const still = () => typeof matchMedia === "function" && matchMedia(`(prefers-reduced-motion: ${"reduce"})`).matches;

/* ---------- RSA as a shape: 3233 squares fill a rectangle of 61 by 53, and no other ---------- */
const SQUARES = 3233;
const SEARCH: string[] = [
  "Some squares are left over, so this is not the shape. Change the width, or let your browser try every width in turn.",
  "Your browser tries one width after another, starting at 2.",
  "Nothing is left over. The sides are 53 and 61, the two secret primes. Whoever has them can open every message locked with this key.",
  "Found, at the 52nd try. The sides are 53 and 61, the two secret primes. Whoever has them can open every message locked with this key.",
  "The owner never has to search. They picked 61 and 53 first, multiplied them, and published the product. Knowing the two sides is the trapdoor.",
];

function HiddenRectangle() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [wide, setWide] = useState(47);
  const [mode, setMode] = useState<"hand" | "search" | "owner">("hand");
  const rows = Math.floor(SQUARES / wide), rest = SQUARES % wide, cat = t.dataviz.categorical;
  useEffect(() => {
    if (mode !== "search" || rest === 0) return;
    const h = setTimeout(() => setWide(wide + 1), 60);
    return () => clearTimeout(h);
  }, [mode, wide, rest]);
  const go = (to: number, how: "hand" | "search" | "owner") => { setMode(how); setWide(Math.min(80, Math.max(2, to))); };
  const vw = tight ? W : Math.round(W * 0.54), vh = tight ? 310 : 390, left = 30, top = 26;
  const lines = rows + (rest ? 1 : 0), c = Math.min((vw - left - 6) / wide, (vh - top - 6) / lines), gap = c > 4 ? c * 0.13 : 0;
  const x0 = left + (vw - left - 6 - wide * c) / 2, fill = (i: number) => (c > 4 ? `url(#sq25-${i})` : cat[i]);
  const at = mode === "owner" ? 4 : rest ? (mode === "search" ? 1 : 0) : mode === "search" ? 3 : 2;
  const side = { fill: t.text.primary, fontSize: 16, fontWeight: 650, fontFamily: t.font.family };
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: "16px 40px", flexWrap: "wrap", alignItems: "center" }}>
        <svg viewBox={`0 0 ${vw} ${vh}`} style={{ display: "block", width: vw, maxWidth: "100%", flex: "none" }} role="img" aria-label={`3233 squares, ${wide} in each row: ${rows} full rows and ${rest} squares left over`}>
          <defs>{[0, 1].map(i => <pattern key={i} id={`sq25-${i}`} width={c} height={c} patternUnits="userSpaceOnUse"><rect x={gap} y={gap} width={c - 2 * gap} height={c - 2 * gap} rx={gap} fill={cat[i]} /></pattern>)}</defs>
          <g transform={`translate(${x0} ${top})`}>
            <rect width={wide * c} height={rows * c} fill={fill(0)} />
            {rest > 0 && <><rect y={rows * c} width={rest * c} height={Math.max(2, c)} fill={fill(1)} /><rect x={rest * c} y={rows * c + 1} width={(wide - rest) * c} height={Math.max(1, c - 2)} fill="none" stroke={cat[1]} strokeWidth={1.5} strokeDasharray="4 4" /></>}
            {rest === 0 && <rect x={-1.5} y={-1.5} width={wide * c + 3} height={rows * c + 3} fill="none" stroke={t.text.primary} strokeWidth={3} />}
          </g>
          {rest === 0 && <><text x={x0 + (wide * c) / 2} y={top - 9} textAnchor="middle" {...side}>{wide}</text><text x={x0 - 10} y={top + (rows * c) / 2 + 5} textAnchor="end" {...side}>{rows}</text></>}
        </svg>
        <div style={{ display: "flex", flexDirection: tight ? "row" : "column", flexWrap: "wrap", gap: tight ? "10px 28px" : 18, flex: "1 1 220px" }}>
          <Reading value={String(wide)} label="Squares in a row" />
          <Reading value={num(rows)} label="Full rows" color={cat[0]} />
          <Reading value={String(rest)} label="Squares left over" color={cat[1]} />
        </div>
      </div>
      <StableCaption index={at} items={SEARCH} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <Button label="Narrower" disabled={wide <= 2 || (mode === "search" && rest > 0)} onClick={() => go(wide - 1, "hand")} />
        <Button label="Wider" disabled={wide >= 80 || (mode === "search" && rest > 0)} onClick={() => go(wide + 1, "hand")} />
        <Button label="Try every width" variant="primary" onClick={() => go(still() ? 53 : 2, "search")} />
        <Button label="Ask the owner" onClick={() => go(61, "owner")} />
      </div>
    </div>
  );
}

/* ---------- Goldreich's function on 12 real bits: publish a line, count the secrets that still fit ---------- */
const BITS = 12, LINES = 15, ALL = 4096;
/** One published bit: three places XORed, and the AND of two more XORed on. */
const mixOf = (s: number, at: number[]) => { const b = at.map(i => (s >> i) & 1); return b[0] ^ b[1] ^ b[2] ^ (b[3] & b[4]); };
const up = (a: number, b: number) => a - b;
const dealList = (seed: number) => {
  const next = numbers(seed), secret = Math.floor(next() * ALL);
  const lines = Array.from({ length: LINES }, () => { const p = mixedOrder(BITS, next), at = [...p.slice(0, 3).sort(up), ...p.slice(3, 5).sort(up)]; return { at, out: mixOf(secret, at) }; });
  // for each possible secret, the first line that it does not fit, or LINES when it fits them all
  const gone = Array.from({ length: ALL }, (_, s) => { const k = lines.findIndex(l => mixOf(s, l.at) !== l.out); return k < 0 ? LINES : k; });
  return { secret, lines, gone };
};
const LIST_SAYS: string[] = [
  "The row of bits is the secret. Nothing is published yet, so all 4,096 possible secrets still fit. Each small square is one of them.",
  "A line names five places and tells what their bits mix to. Every secret that would give the other result is crossed out: about half of those that were left.",
  "Only one secret fits all 15 lines. The list gives it away, but your browser found it by testing all 4,096. One more bit in the secret would double that, and so would every bit after it.",
  "A few secrets still fit all 15 lines. One of them is the real one, and a few more lines would show which. Your browser tested all 4,096 to get here.",
];

function GoldreichMachine() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [seed, setSeed] = useState(6);
  const [k, setK] = useState(0);
  const [auto, setAuto] = useState(false);
  const { secret, lines, gone } = useMemo(() => dealList(seed), [seed]);
  useEffect(() => {
    if (!auto || k >= LINES) return;
    const h = setTimeout(() => setK(k + 1), 420);
    return () => clearTimeout(h);
  }, [auto, k]);
  const cat = t.dataviz.categorical, F = tight ? W : Math.min(336, Math.round(W * 0.36)), c = F / 64;
  const path = (test: (g: number) => boolean) => { const a = (c * 0.8).toFixed(2); let d = ""; for (let s = 0; s < ALL; s++) if (test(gone[s])) d += `M${((s % 64) * c + c * 0.1).toFixed(1)},${(Math.floor(s / 64) * c + c * 0.1).toFixed(1)}h${a}v${a}h-${a}z`; return d; };
  const fits = useMemo(() => path(g => g >= k), [gone, k, c]);
  const fresh = useMemo(() => (k ? path(g => g === k - 1) : ""), [gone, k, c]);
  const left = gone.filter(g => g >= k).length, line = k ? lines[k - 1] : null, bit = (i: number) => (secret >> i) & 1;
  const at = !k ? 0 : k < LINES ? 1 : left === 1 ? 2 : 3;
  const mono = { fontFamily: t.font.mono, fontSize: tight ? 12 : 13, whiteSpace: "nowrap" as const };
  const label = { fontFamily: t.font.family, ...t.font.label, color: t.text.secondary };
  const list = (
    <div>
      <div style={{ ...label, marginBottom: 6 }}>Published for everyone: three places, two more in brackets, and the result</div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${W < 780 ? 2 : 3}, minmax(0, 1fr))`, gap: tight ? 4 : 6, ...mono }}>
        {lines.map((l, i) => <div key={i} style={{ height: 26, lineHeight: "26px", padding: tight ? "0 4px" : "0 10px", borderRadius: 6, background: i === k - 1 ? t.fill.accentSubtle : t.fill.secondary, color: t.text.primary, fontWeight: i === k - 1 ? 700 : 400 }}>{i < k ? `${l.at.slice(0, 3).map(p => p + 1).join(" ")} (${l.at.slice(3).map(p => p + 1).join(" ")}) → ${l.out}` : ""}</div>)}
      </div>
    </div>
  );
  const count = <Reading value={`${num(left)} of 4,096`} label={k ? `Secrets that fit ${k === 1 ? "the line" : `all ${k} lines`} published` : "Secrets that are possible"} color={cat[0]} />;
  return (
    <div ref={box}>
      <div style={{ display: "flex", flexDirection: tight ? "column" : "row", gap: tight ? 14 : 32, alignItems: tight ? "stretch" : "flex-start" }}>
        <div style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: 14 }}>
          <div>
            <div style={{ ...label, marginBottom: 6 }}>The secret row of 12 bits (only you can see it)</div>
            <div role="img" aria-label={`The secret row of 12 bits, from place 1 to place 12: ${Array.from({ length: BITS }, (_, i) => bit(i)).join(" ")}.${line ? ` The line just published mixes the bits at places ${line.at.map(p => p + 1).join(", ")}.` : ""}`} style={{ display: "grid", gridTemplateColumns: `repeat(${BITS}, minmax(0, 1fr))`, gap: tight ? 3 : 6 }}>
              {Array.from({ length: BITS }, (_, i) => {
                const use = line ? line.at.indexOf(i) : -1, on = use >= 0, both = use > 2;
                return (
                  <div key={i} style={{ textAlign: "center", fontFamily: t.font.family }}>
                    <div style={{ borderRadius: both ? 14 : 6, padding: tight ? "5px 0" : "7px 0", fontSize: 18, fontWeight: 650, fontFamily: t.font.mono, background: on ? cat[both ? 2 : 0] : t.fill.secondary, color: on ? INK : t.text.primary }}>{bit(i)}</div>
                    <div style={{ fontSize: 12, color: on ? t.text.primary : t.text.tertiary, fontWeight: on ? 650 : 400, marginTop: 2 }}>{i + 1}</div>
                  </div>
                );
              })}
            </div>
            <div style={{ minHeight: 24, marginTop: 6, color: t.text.primary, ...(line ? { ...mono, fontSize: tight ? 13 : 15, lineHeight: "24px" } : { ...label, lineHeight: "24px" }) }}>
              {line ? `${line.at.slice(0, 3).map(bit).join(" xor ")} xor (${line.at.slice(3).map(bit).join(" and ")}) = ${line.out}` : "Publish a line to see five of them mixed."}
            </div>
          </div>
          {!tight && list}
          {!tight && count}
        </div>
        <div style={{ flex: "none", width: F, maxWidth: "100%" }}>
          <svg viewBox={`0 0 ${F} ${F}`} width="100%" style={{ display: "block" }} role="img" aria-label={k ? `4,096 small squares, one for each possible secret. ${num(left)} of them fit ${k === 1 ? "the line" : `all ${k} lines`} published so far.` : "4,096 small squares, one for each possible secret. Nothing is published yet, so all of them fit."}>
            <defs><pattern id="gold25" width={c} height={c} patternUnits="userSpaceOnUse"><rect x={c * 0.1} y={c * 0.1} width={c * 0.8} height={c * 0.8} fill={t.fill.secondary} /></pattern></defs>
            <rect width={F} height={F} fill="url(#gold25)" />
            {fresh && <path d={fresh} fill={cat[1]} opacity={0.75} />}
            <path d={fits} fill={cat[0]} />
            {left <= 8 && gone.map((g, s) => g >= k ? <circle key={s} cx={(s % 64) * c + c / 2} cy={Math.floor(s / 64) * c + c / 2} r={c * 1.9} fill="none" stroke={t.text.primary} strokeWidth={2} /> : null)}
          </svg>
          <Legend items={[{ color: cat[0], text: "still fits" }, { color: cat[1], text: "crossed out just now", show: k > 0 }, { color: t.fill.secondaryHover, text: "crossed out before", show: k > 1 }]} />
          {tight && <div style={{ marginTop: 10 }}>{count}</div>}
        </div>
      </div>
      <StableCaption index={at} items={LIST_SAYS} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <Button label="Publish a line" variant={k < LINES ? "primary" : undefined} disabled={k >= LINES} onClick={() => { setAuto(false); setK(Math.min(LINES, k + 1)); }} />
        <Button label="Publish all 15" disabled={k >= LINES} onClick={() => { if (still()) setK(LINES); else setAuto(true); }} />
        <Button label="New secret" variant={k >= LINES ? "primary" : undefined} onClick={() => { setAuto(false); setK(0); setSeed(s => s + 1 + Math.floor(Math.random() * 9999)); }} />
      </div>
      {tight && list}
    </div>
  );
}

/* ---------- The key inside a public program. y and both session keys are computed; the scrambling is drawn. ---------- */
const KEY_STEPS: { label: string; detail: string }[] = [
  { label: "An ordinary secret key", detail: "The receiver picks a random key. There is nothing special about it, and nobody else has it." },
  { label: "A small program around it", detail: "The program takes any number x and stretches it into a longer number y. Then it mixes y with the key. It hands out y and the result, a session key." },
  { label: "Scramble it and publish it", detail: "Left as it is, the program would show the key to everyone. The scrambled version gives the same answers and does not show the key. This program is the receiver's public key." },
  { label: "A stranger runs it", detail: "The sender picks a random x and runs the public program. They lock their message with the session key and send it off, together with y." },
  { label: "The receiver mixes y with the key", detail: "The receiver has the key, so they can do that step themselves. Out comes the same session key. Nothing had to be undone." },
  { label: "Eve is stuck", detail: "Eve has y and the public program. But the program asks for an x, and y does not show which x it came from. Nor can she read the key in the program." },
];
const PROGRAM = ["y = stretch(x)", "session = " + "mix(key, y)", "output y, session"];
const hex = (text: string, digits: number) => sha256(text).slice(0, digits);
const stretch = (x: string) => hex(`stretch|${x}`, 12);
const mixIn = (key: string, y: string) => hex(`mix|${key}|${y}`, 8);
const SIGNS = "abcdefghijkmnpqrstuvwxyz0123456789#%*+=<>/?";
const scrambled = (text: string) => Array.from({ length: 22 }, (_, i) => SIGNS[parseInt(sha256(text + (i >> 4)).slice((i % 16) * 4, (i % 16) * 4 + 4), 16) % SIGNS.length]).join("");

type Row = { name: string; value?: string; same?: boolean };
function Party({ x, y, w, h, title, color, rows, on, seen, small }: { x: number; y: number; w: number; h: number; title: string; color: string; rows: Row[]; on: boolean; seen: boolean; small: boolean }) {
  const t = useGrokTheme(), fs = small ? 12 : 14;
  return (
    <g opacity={seen ? 1 : 0.4} style={{ transition: "opacity .5s" }}>
      <rect x={x + 1.5} y={y + 1.5} width={w - 3} height={h - 3} rx={12} fill={t.fill.secondary} stroke={color} strokeWidth={on ? 3 : 1.5} />
      <text x={x + 12} y={y + 23} fill={t.text.primary} fontSize={15} fontWeight={650} fontFamily={t.font.family}>{title}</text>
      {seen && rows.map((r, i) => (
        <g key={r.name}>
          {r.same && <rect x={x + 6} y={y + 33 + i * 24} width={w - 12} height={22} rx={5} fill={t.fill.successSubtle} />}
          <text x={x + 12} y={y + 49 + i * 24} fill={t.text.secondary} fontSize={small ? 12 : 13} fontFamily={t.font.family}>{r.name}</text>
          {r.value && <text x={x + w - 12} y={y + 49 + i * 24} textAnchor="end" fill={t.text.primary} fontSize={fs} fontWeight={r.same ? 700 : 500} fontFamily={t.font.mono}>{r.value}</text>}
        </g>
      ))}
    </g>
  );
}

function KeyInside() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(KEY_STEPS.length, 7);
  const [round, setRound] = useState(1);
  const v = useMemo(() => {
    const key = hex(`key|${round}`, 8), x = hex(`x|${round}`, 6), y = stretch(x);
    return { key, x, y, fromProgram: mixIn(key, y), fromReceiver: mixIn(key, y), noise: [1, 2, 3, 4].map(i => scrambled(`${round}|${i}|${key}`)) };
  }, [round]);
  const cat = t.dataviz.categorical, small = W < 780;
  const gx = Math.round(W * 0.08), sw = Math.round((W - 2 * gx) * 0.29), mw = W - 2 * gx - 2 * sw, bw = W - 26;
  const R = tight ? { x: 0, y: 2, w: bw, h: 108 } : { x: 0, y: 2, w: sw, h: 132 };
  const G = tight ? { x: 0, y: 144, w: bw, h: 132 } : { x: sw + gx, y: 2, w: mw, h: 132 };
  const S = tight ? { x: 0, y: 310, w: bw, h: 108 } : { x: W - sw, y: 2, w: sw, h: 132 };
  const E = tight ? { x: 0, y: 444, w: bw, h: 108 } : { x: sw + gx, y: 194, w: mw, h: 108 };
  const H = E.y + E.h + 2, code = [`key = ${v.key}`, ...PROGRAM];
  const arrow = (d: string, show: boolean, color: string, dash = "") => <path d={d} fill="none" stroke={color} strokeWidth={2.5} strokeDasharray={dash} strokeLinejoin="round" opacity={show ? 1 : 0} style={{ transition: "opacity .5s" }} markerEnd="url(#tip25)" />;
  const word = (x: number, y: number, text: string, show: boolean, anchor: "start" | "middle" = "middle") => show && <text x={x} y={y} textAnchor={anchor} fill={t.text.primary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>{text}</text>;
  const line = t.text.secondary, a1 = R.x + R.w, b1 = S.x, mid = W / 2;
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label="A receiver with a secret key, a public program that contains the key, a sender who runs the program, and Eve, who sees the program and y">
        <defs><marker id="tip25" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={line} /></marker></defs>
        <Party {...R} title="Receiver" color={cat[0]} on={k === 0 || k === 4} seen small={small} rows={[{ name: "secret key", value: v.key }, ...(k >= 3 ? [{ name: "y", value: v.y }] : []), ...(k >= 4 ? [{ name: "session key", value: v.fromReceiver, same: true }] : [])]} />
        <Party {...S} title="Sender" color={cat[2]} on={k === 3} seen={k >= 3} small={small} rows={[{ name: "x, random", value: v.x }, { name: "y", value: v.y }, { name: "session key", value: v.fromProgram, same: k >= 4 }]} />
        <Party {...E} title="Eve" color={cat[1]} on={k === 5} seen={k >= 5} small={small} rows={[{ name: "the public program" }, { name: "y", value: v.y }, { name: "session key", value: "?" }]} />
        <g opacity={k >= 1 ? 1 : 0.4}>
          <rect x={G.x + 1.5} y={G.y + 1.5} width={G.w - 3} height={G.h - 3} rx={12} fill={t.bg.base} stroke={t.border.strong} strokeWidth={k === 1 || k === 2 ? 3 : 1.5} strokeDasharray={k ? "" : "5 5"} />
          <text x={G.x + 14} y={G.y + 23} fill={t.text.primary} fontSize={15} fontWeight={650} fontFamily={t.font.family}>{k >= 2 ? "Public program" : "Program"}</text>
          {k === 1 && <rect x={G.x + 8} y={G.y + 33} width={small ? 126 : 146} height={22} rx={5} fill={cat[1]} />}
          {k >= 1 && (k === 1 ? code : v.noise).map((c, i) => <text key={i} x={G.x + 14} y={G.y + 49 + i * 23} fill={k === 1 && !i ? INK : k === 1 ? t.text.primary : t.text.tertiary} fontSize={small ? 12.5 : 14.5} fontWeight={k === 1 && !i ? 700 : 400} fontFamily={t.font.mono}>{c}</text>)}
        </g>
        {tight ? <>
          {arrow(`M${bw * 0.3},${R.y + R.h} V${G.y - 2}`, k === 1, line)}{word(bw * 0.3 + 10, R.y + R.h + 22, "key goes in", k === 1, "start")}
          {arrow(`M${bw * 0.18},${S.y} V${G.y + G.h + 3}`, k === 3, line)}{word(bw * 0.18 + 10, S.y - 12, "x", k === 3, "start")}
          {arrow(`M${bw * 0.42},${G.y + G.h} V${S.y - 3}`, k === 3, line)}{word(bw * 0.42 + 10, S.y - 12, "y, session key", k === 3, "start")}
          {arrow(`M${bw},${S.y + 54} H${W - 8} V${R.y + 54} H${bw + 3}`, k >= 3, line)}
          {arrow(`M${W - 8},${S.y + 54} V${E.y + 54} H${bw + 3}`, k >= 5, cat[1], "4 5")}
        </> : <>
          {arrow(`M${a1},62 H${G.x - 3}`, k === 1, line)}{word((a1 + G.x) / 2, 54, "key", k === 1)}
          {arrow(`M${b1},52 H${G.x + G.w + 3}`, k === 3, line)}{word((G.x + G.w + b1) / 2, 44, "x", k === 3)}
          {arrow(`M${G.x + G.w},98 H${b1 - 3}`, k === 3, line)}{word((G.x + G.w + b1) / 2, 90, "out", k === 3)}
          {arrow(`M${b1 + sw / 2},134 V166 H${sw / 2} V137`, k >= 3, line)}{word((b1 + G.x + G.w) / 2, 158, "y", k >= 3)}
          {arrow(`M${mid},168 V${E.y - 3}`, k >= 5, cat[1], "4 5")}
        </>}
      </svg>
      {bar}
      <StableCaption index={k} items={KEY_STEPS.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
      <div style={{ marginTop: 10 }}><Button label="New numbers" onClick={() => setRound(r => r + 1)} /></div>
    </div>
  );
}

/* ---------- How much better than the answer table? Three squares, drawn to scale ---------- */
const TABLES = [{ value: "3", label: "1 thousand answers" }, { value: "6", label: "1 million" }, { value: "9", label: "1 billion" }, { value: "12", label: "1 trillion" }];
const WORK: { power: number; name: string; detail: string }[] = [
  { power: 1.01, name: "A little more work than the table", detail: "Easy, and nothing new follows. There is time to write the whole table out." },
  { power: 1, name: "The table itself", detail: "Perfect scrambling: it shows every answer and nothing else. For a long input it is far too long." },
  { power: 0.99, name: "A little less work", detail: "The claim of note 33: with a one-way function, this is already enough for public-key encryption. The next section shows why so little is enough." },
];
const inWords = (x: number) => { const [n, unit] = x > 0.9999e12 ? [1e12, " trillion"] : x > 0.9999e9 ? [1e9, " billion"] : x > 0.9999e6 ? [1e6, " million"] : x > 9999 ? [1e3, " thousand"] : [1, ""]; return n === 1 ? num(Math.round(x)) : `${Number((x / n).toPrecision(3))}${unit}`; };

function ThreeSquares() {
  const t = useGrokTheme();
  const { box, tight } = useRoom();
  const [size, setSize] = useState("6");
  const T = 10 ** Number(size), cat = t.dataviz.categorical, B = tight ? 84 : 168, room = Math.ceil(B * 1.16) + 4;
  const fills = [cat[1], t.dataviz.other, cat[0]];
  return (
    <div ref={box}>
      <Segmented options={TABLES.map(o => ({ value: o.value, label: tight ? o.label.replace(" answers", "") : o.label }))} value={size} onChange={setSize} />
      <div style={{ display: "grid", gridTemplateColumns: tight ? "minmax(0, 1fr)" : `repeat(${WORK.length}, minmax(0, 1fr))`, gap: tight ? 14 : 24, marginTop: 16 }}>
        {WORK.map((o, i) => {
          const work = T ** o.power, a = B * Math.sqrt(work / T);
          return (
            <div key={o.name} style={{ display: "flex", flexDirection: tight ? "row" : "column", gap: 12, minWidth: 0, alignItems: tight ? "center" : "flex-start" }}>
              <svg viewBox={`0 0 ${room} ${room}`} style={{ display: "block", width: room, flex: "none", maxWidth: "100%" }} role="img" aria-label={`${o.name}: ${i === 1 ? "at least" : "about"} ${inWords(work)} steps for a table with ${inWords(T)} answers`}>
                <rect x={2} y={2} width={a} height={a} fill={fills[i]} style={{ transition: "all .6s" }} />
                <rect x={2} y={2} width={B} height={B} fill="none" stroke={t.text.primary} strokeWidth={2} strokeDasharray="5 4" />
              </svg>
              <div style={{ minWidth: 0, fontFamily: t.font.family }}>
                <div style={{ ...t.font.body2, fontWeight: 650, color: t.text.primary }}>{o.name}</div>
                <div style={{ ...t.font.heading2, fontWeight: 620, color: t.text.primary }}>{`${i === 1 ? "at least" : "about"} ${inWords(work)} steps`}</div>
                <div style={{ ...t.font.label, color: t.text.secondary, marginTop: 2 }}>{o.detail}</div>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 12, fontFamily: t.font.family, ...t.font.label, color: t.text.secondary }}>
        <svg viewBox="0 0 20 20" width="20" height="20" style={{ flex: "none" }} role="img" aria-label="A dashed square"><rect x="1" y="1" width="18" height="18" fill="none" stroke={t.text.primary} strokeWidth="2" strokeDasharray="4 3" /></svg>
        Dashed line: the answer table, the same in all three.
      </div>
    </div>
  );
}

/* ---------- A tree of real keys: hide one path, give everything else away ---------- */
const TREE: { value: string; label: string; detail: string }[] = [
  { value: "all", label: "The whole tree", detail: "One key at the top, and below every key two new ones, made with a hash function. Whoever has the top key can compute all the others. Press an ending at the bottom to pick another path." },
  { value: "side", label: "Give away the side keys", detail: "The keys on the path to your ending stay hidden. On every level there is one key right beside the path. The proof can afford to give that one to everybody, so here we do." },
  { value: "rebuild", label: "Rebuild the rest", detail: "Your browser now works from the side keys alone. It finds every ending except the one you picked. That one needs a key from the path, and nobody can climb up the tree to get it." },
];
const childOf = (key: string, bit: number) => sha256(`${key}|${bit}`);

function KeyTree() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const deep = tight ? 3 : 4, ends = 2 ** deep;
  const [pick, setPick] = useState(10);
  const [view, setView] = useState("all");
  const leaf = pick % ends, cat = t.dataviz.categorical;
  const keys = useMemo(() => { const all = [[sha256("top key 25")]]; for (let d = 1; d <= 4; d++) all.push(Array.from({ length: 2 ** d }, (_, i) => childOf(all[d - 1][i >> 1], i & 1))); return all; }, []);
  const onPath = (d: number, i: number) => leaf >> (deep - d) === i, beside = (d: number, i: number) => d > 0 && !onPath(d, i) && onPath(d - 1, i >> 1);
  // what anyone can work out from the side keys, without looking at the rest of the tree
  const found = useMemo(() => {
    const got: Record<string, string> = {};
    for (let d = 1; d <= deep; d++) for (let i = 0; i < 2 ** d; i++) { const from = got[`${d - 1}-${i >> 1}`]; if (beside(d, i)) got[`${d}-${i}`] = keys[d][i]; else if (from) got[`${d}-${i}`] = childOf(from, i & 1); }
    return got;
  }, [leaf, deep]);
  const right = keys[deep].filter((key, i) => found[`${deep}-${i}`] === key).length;
  const gy = tight ? 66 : 72, H = 26 + deep * gy + 22, xOf = (d: number, i: number) => ((i + 0.5) * W) / 2 ** d, yOf = (d: number) => 20 + d * gy;
  const nw = Math.min(62, W / ends - 4), digits = nw < 33 ? 3 : 4, k = TREE.findIndex(v => v.value === view);
  return (
    <div ref={box}>
      <Segmented options={TREE.map(v => ({ value: v.value, label: v.label }))} value={view} onChange={setView} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={view === "all" ? `A tree of keys with ${ends} endings, and the path to ending ${leaf + 1} marked.` : `A tree of keys with ${ends} endings. The keys on the path to ending ${leaf + 1} are hidden.`}>
        <title>Each box shows the first hex digits of its key</title>
        {keys.slice(1, deep + 1).map((row, d) => row.slice(0, 2 ** (d + 1)).map((_, i) => { const path = onPath(d + 1, i); return <line key={`${d}-${i}`} x1={xOf(d, i >> 1)} y1={yOf(d) + 13} x2={xOf(d + 1, i)} y2={yOf(d + 1) - 13} stroke={path ? t.text.danger : t.border.strong} strokeWidth={path ? 3 : 1.5} strokeDasharray={path ? "" : ""} />; }))}
        {keys.slice(0, deep + 1).map((row, d) => row.map((key, i) => {
          const path = onPath(d, i), side = beside(d, i), blank = view !== "all" && (path || (view === "side" && !side)), end = d === deep;
          const fill = blank ? t.bg.base : view === "all" ? t.fill.accentSubtle : side ? cat[1] : cat[0];
          const act = end ? { role: "button", tabIndex: 0, "aria-label": `Ending ${i + 1}`, style: { cursor: "pointer" }, onClick: () => setPick(i), onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPick(i); } } } : {};
          return (
            <g key={`${d}-${i}`} {...act}>
              <rect x={xOf(d, i) - nw / 2} y={yOf(d) - 14} width={nw} height={28} rx={7} fill={t.bg.base} />
              <rect x={xOf(d, i) - nw / 2} y={yOf(d) - 14} width={nw} height={28} rx={7} fill={fill} stroke={path ? t.text.danger : blank ? t.border.strong : view === "all" ? cat[0] : "none"} strokeWidth={path ? (end ? 3.5 : 2.5) : 1.5} />
              <text x={xOf(d, i)} y={yOf(d) + 4.5} textAnchor="middle" fontSize={nw < 40 ? 12 : 13.5} fontWeight={600} fontFamily={t.font.mono} fill={blank || view === "all" ? t.text.primary : INK}>{blank ? "?" : key.slice(0, digits)}</text>
            </g>
          );
        }))}
      </svg>
      <Legend items={[{ color: t.text.danger, text: "the path to your ending" }, { color: cat[1], text: "side key, given away", show: view !== "all" }, { color: cat[0], text: "rebuilt from the side keys", show: view === "rebuild" }]} />
      <StableCaption index={k} items={TREE.map(v => v.detail)} />
      <div style={{ display: "flex", gap: "12px 36px", flexWrap: "wrap", marginTop: 12, alignItems: "center" }}>
        <Reading value={view === "all" ? "none" : String(deep)} label="Keys given away" color={cat[1]} />
        <Reading value={view === "rebuild" ? `${right} of ${ends}` : view === "side" ? `1 of ${ends}` : "none yet"} label="Endings that everybody knows" color={cat[0]} />
        <Button label="Another ending" onClick={() => setPick(p => (p + 5) % 16)} />
      </div>
    </div>
  );
}

const P = "#/page/";

export default function WhereTheTrapdoorComesFrom() {
  return (
    <Page title="Notes 4 · Where does the trapdoor come from?" width="wide" summary="How a stranger can lock a message that only you can open, and why that seemed to need a problem with something special built in, like a secret shortcut. Two of the crypto-notes claim that it works without one, at least on paper. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>With public-key encryption, a stranger can lock a message that only you can open. Encrypted email works like this. In RSA, your way back in is part of the hard problem itself: a secret shortcut, there from the start. The other methods in use also need problems with a special structure. Only a few such problems are known, and what helps you can also help an attacker.</Text>
        <Text>Two notes claim that the problem needs no shortcut at all. They take a problem in which nobody has found one, and hide an ordinary secret key in a scrambled public program instead. The keys would be far too long for any computer to use, and nothing changes for your certificates. But if the notes are right, public keys do not have to rest on a handful of special problems.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["One-way function", "Something that is easy to compute and hard to undo."],
            ["Trapdoor", "A secret shortcut. It makes the undoing easy for whoever knows it."],
            ["XOR and AND", "Two ways to combine two bits. XOR gives 1 if they differ. AND gives 1 only if both are 1."],
            ["Public and private key", "The public key only locks, and everybody may have it. The private key opens, and only you have it."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "One-way functions, trapdoors, and proofs that lean on a hard problem: Notes 2.",
              "What public and private keys do in practice: CS 1. How RSA works: CS 2.",
              "Why hash functions alone cannot give two strangers a strong secret: Notes 3.",
            ]} />
            <Fold title="Edge case: a trapdoor is not a backdoor" level={3}>
              <Text>A backdoor is a way in that somebody keeps quiet about. A trapdoor is your own way in, and everybody knows that you have one. It is what makes you the owner of the key.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="RSA is built around its shortcut">
        <Text>RSA starts with two secret prime numbers. Their product is published, and with it anyone can lock a message for you. Nobody has published a quick way to open it on an ordinary computer without the two primes. That secret shortcut is the trapdoor.</Text>
        <Text>Here is the public number of the toy key from Notes 2, 3233, drawn as that many squares. They fill a rectangle exactly, and its sides are the secret primes. Can you find the right width?</Text>
        <HiddenRectangle />
        <Fold title="How it works" hint="easy one way, slow the other">
          <Text>Multiplying 61 by 53 takes a moment. Going back means looking for a width that leaves nothing over. Apart from one long row, there is only this one rectangle, and your browser needs 52 tries to find it. From the two primes, one short calculation gives the private key.</Text>
          <Fold title="Technical detail" level={2} hint="at real size">
            <Text>A real public number has 617 digits or more. There are better methods than trying every width, but the public record is RSA-896, a number of 270 digits, factored in September 2026. Real RSA also adds padding, which toy keys leave out.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Diffie-Hellman has no trapdoor. It uses another special property: two secrets that can be applied in either order. Notes 5 tells that story.",
                "Structure cuts both ways: it lets you back in, and it helps attackers. A large quantum computer could use it to break RSA and elliptic curves (CS 2).",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A problem with no shortcut inside">
        <Text>Note 18 starts from the opposite kind of problem. Oded Goldreich proposed it in 2000. Take a secret row of bits. Pick five places at random, mix the five bits into one, and publish the places with the result. Do this a little more often than the secret has bits.</Text>
        <Text>Nobody designed the places, so nothing is hidden in them. A stranger could lock a secret into such a list. But nobody knows a quick way to get it out again, not even whoever picked the places. Publish a few lines and see how many secrets still fit.</Text>
        <GoldreichMachine />
        <Fold title="How it works" hint="the mixing rule">
          <Text>Three of the five bits are combined with XOR. The other two go through an AND first, and the result is XORed on. That makes three XORs and one AND, four of the smallest steps a chip can take. This mix comes from a paper by Elchanan Mossel, Amir Shpilka and Luca Trevisan, from 2003.</Text>
          <Text>So writing the list is quick. Going back means finding a row of bits that fits every line.</Text>
          <Fold title="Technical detail" level={2} hint="the best attack known">
            <Text>Attackers can do better than test everything. The AND gives 1 only one time in four, so the best methods known ignore it and live with the mistakes. By the note's account, for n bits their work still outgrows n × n, n × n × n and every longer such product, as long as the list is short.</Text>
            <Text>The note uses about n to the power 1.1 lines for n bits. That is 15 lines for 12 bits, and about 2,000 lines for 1,000 bits.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Publish too much and the secret is lost. From a large multiple of n × √n lines, a fast method finds it.",
                "Leave out the AND, and every line becomes a plain equation. A computer solves thousands of those in moments.",
                "Nobody has proved that this problem is hard. Nobody has proved it for RSA either.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Put the shortcut into a program">
        <Text>If the problem offers no way back, the way back has to come from somewhere else. Take an ordinary secret key, build it into a small program, and scramble the program. It still runs, but nobody can read the key in it. That program is your public key. In the notes the hard problem has one job left: it is the reason why nobody can see through the scrambling.</Text>
        <Text>This is the idea in its simplest form, as Amit Sahai and Brent Waters described it in 2013. Your browser computes the numbers with SHA-256. The scrambling is only drawn.</Text>
        <KeyInside />
        <Fold title="How it works" hint="why Eve cannot use the program">
          <Text>The program gives a session key to anyone, but only for a y that they made themselves. It never says which session key belongs to somebody else's y. Only the secret key can do that.</Text>
          <Text>So the receiver never undoes anything. They go forward, by the same step as the program. That is why no part of the scheme needs a problem with a shortcut inside.</Text>
          <Fold title="Technical detail" level={2} hint="what scrambled means">
            <Text>The technical word is obfuscation. Take two programs of the same size that give the same answer to every question. A good scrambler turns them into two programs that nobody can tell apart. That sounds like a modest promise. Sahai and Waters showed that, with a one-way function, it is enough for public-key encryption.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "This is not the obfuscation that software vendors use. Renaming variables only slows a reader down. Here, telling two scrambled programs apart must be as hard as a hard problem.",
                "x must be long, or Eve can try every x. The toy's x has only 24 bits.",
                "The stretching must be one-way. If y showed x, Eve could run the program herself.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The scrambler may be very weak">
        <Text>For a tiny program there is a perfect scrambler: publish the table of all its answers. The table shows what the program says and nothing about how it is written. But the table doubles with every bit of input, so for a long input nobody could write it down.</Text>
        <Text>How much better than the table does a scrambler have to be? Hardly at all, says note 33. The colored squares are the work, drawn to scale.</Text>
        <ThreeSquares />
        <Fold title="How it works" hint="two programs, one table">
          <Text>Program one asks whether at least two of three bits are 1. Program two puts each pair of bits through an AND and XORs the three results. They are written differently, but both give the same eight answers: 0 0 0 1 0 1 1 1. Whoever sees only the answers cannot tell which program made them.</Text>
          <Fold title="Technical detail" level={2} hint="what counts as work">
            <Text>Work means logic gates, the smallest steps of a chip. If the table has T answers, a scrambler with T to the power 0.99 gates is enough, and so is any other power below 1. For a million answers that saves about 13%. It has to work for every large table, not only for one. With a power just above 1, such a scrambler exists with nothing assumed.</Text>
            <Fold title="Edge case: short is not the same as quick" level={3}>
              <Text>The saving has to be in work. The proof does not cover a scrambler that writes something short but takes longer over it than the table would.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Hide one path at a time">
        <Text>How can such a weak scrambler guard a program with a long input? The note cuts the program into a tree. It reads its input one bit at a time, left for 0 and right for 1.</Text>
        <Text>Each small piece, when you run it, hands you the next piece, already scrambled. To do that, its table of answers spells out the whole recipe for scrambling the next piece. The recipe fits only because the scrambler takes a little less work than there are answers in the table.</Text>
        <Text>The proof then hides one path through the tree, the one that your message takes. Any path will do, so this covers every message. Even if everybody knew all that lies beside it, your message would stay hidden. For this, the secret key in the program grows into a tree of keys. Pick an ending, give away all the keys beside its path, and see what can be rebuilt.</Text>
        <KeyTree />
        <Fold title="How it works" hint="down is easy, up is not">
          <Text>Every key here is the SHA-256 hash of the key above it and a 0 or a 1. So whoever has a key can compute everything below it, and nothing above it. The side keys lead to every ending but one.</Text>
          <Fold title="Technical detail" level={2} hint="why one path is enough">
            <Text>One message takes one path through each program. So the proof looks at one message at a time and hides its few paths. Earlier proofs went through all the endings, one after another. Their number doubles with every level, and those proofs had to assume much more to make up for it.</Text>
            <Fold title="Edge case: a very tall tree" level={3}>
              <Text>With 128 levels, a tree has 2¹²⁸ endings. Give away 128 side keys, and anyone can compute any ending they like, except one.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Together the two notes claim this chain. The problem with the random places does not appear in the finished scheme at all. It appears only in the proof.</Text>
        <NumberedList items={[
          "The problem with the random places is hard. This is assumed, not proved.",
          "Then a certain weak scrambler keeps its secrets. Whoever sees through it could also solve the problem (note 18).",
          "Then a secret key inside a public program stays hidden (note 33).",
          "Then strangers can lock messages that only you can open.",
        ]} />
        <Trust>Both main results have proofs that Lean accepts, and an outsider who ran the checks again reports that they pass. Each result is an "if": note 18 needs the problem to be hard, and note 33 needs such a scrambler and a one-way function. How long the keys would be comes from the paper, not from the checked proof. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="Public keys from three XORs and an AND" hint="note 18">
          <Text>The note claims that public-key encryption exists if no circuit of reasonable size can solve Goldreich's problem. Earlier schemes of this kind planted a secret pattern among the places, and had to assume that nobody finds it. Here nothing is planted.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>The scrambler publishes the answer table in disguise: many copies, each only slightly more often right than wrong. The majority gives the true answer. A copy costs little, because a small part of it determines the rest.</Text>
            <Text>Noise hides how the copies were made. The proof shows that such noise could secretly contain a whole computation. So whoever can tell it from pure noise can be used, bit by bit, to solve the hard problem.</Text>
            <Text>The scrambler does use algebra, as today's methods do. But by the note's account nobody has to believe that this algebra is hard to break. That follows from the problem with the random places, which has no such structure.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "Nobody could run it. The length of a key is a number raised to a power, and by the paper's count that power is above 2^2^2^2^42000. The top of this tower alone, 2⁴²⁰⁰⁰, is a number with about 12,600 digits.",
                "It breaks nothing and protects nothing in use. Nothing changes for certificates.",
                "It is about this kind of problem, not about every one-way function.",
                "\"Hard\" here means hard even for a circuit built specially for one length of the secret. That assumes a little more than hard for every ordinary program. Note 34 deals with programs.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(18)]} />
        </Fold>
        <Fold title="A scrambler that barely beats the table" hint="note 33">
          <Text>The note claims that such a scrambler and any one-way function together give public-key encryption. Ordinary security of both is enough, where earlier proofs had to assume more. With this it answers a question that Qipeng Liu and Mark Zhandry asked in 2017.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>The single program from the picture does not fit into the tree: it would need the whole secret key in every piece. So here the public key is a chain of programs. The sender starts with a secret word. Each program lets them drop one bit at the front and add a random-looking block at the end, until nothing of the secret is left. What remains is sent.</Text>
            <Text>In the proof, the first program lies: it hands the sender a random value. The note shows that nobody can notice this. With the lie in place, what is sent says nothing at all about the secret word.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It is not a design to build. The note itself calls the public key enormous.",
                "It covers messages of one bit, and with a tiny share of the keys, opening may go wrong.",
                "It does not provide the scrambler. Note 18 builds one, on paper.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(33)]} />
        </Fold>
        <Fold title="Was this not proved impossible?" hint="the rule of 1989">
          <Text>Only for sealed boxes. In 1989 Russell Impagliazzo and Steven Rudich proved that a one-way function used as a sealed box cannot give strangers a strong secret (Notes 3). A sealed box takes questions and gives answers, and nobody looks inside.</Text>
          <Text>The proof of note 18 does look inside. It uses the fact that each published bit depends on only five secret bits. That lets it rewrite many of them together as a short sum of products, which cannot be done for a box full of pure chance.</Text>
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people whose questions and ideas the two notes build on.</Text>
        <People people={PEOPLE} />
        <Fold title="As old as public keys" hint="a wish from 1976">
          <Text>The paper that introduced public-key cryptography already describes this route. Write a program that locks messages, make it so confusing that nobody can work out how to unlock them, and publish it. "Essentially what is required is a one-way compiler", Whitfield Diffie and Martin Hellman wrote. They did not have one.</Text>
          <Fold title="What happened next" level={2}>
            <Text>In 2013 Amit Sahai and five co-authors proposed a scrambler for programs of every kind. Within a few years its building blocks were shown to be unsafe, and later attempts were broken too. In 2020 Aayush Jain, Huijia Lin and Amit Sahai found one that rests on four well-studied hard problems. It too is a result on paper.</Text>
          </Fold>
        </Fold>
        <Fold title="A problem put up for testing" hint="2000">
          <Text>Oded Goldreich believed that the problem is hard, but did not claim to know it. The paper offers it as an open problem for others to study. Note 18 says that people have been at it for more than twenty years.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Public-key encryption needs a way back in that only the owner has.",
          "In RSA, that way back is part of the hard problem: two secret primes, there from the start.",
          "The notes take a problem with no way back, and hide an ordinary key in a scrambled public program instead.",
          "The scrambler may be very weak. It only has to beat writing out all the answers by a little.",
          "All of it rests on the starting problem being hard, and nobody has proved that.",
          "It is far too big to run. It is about what is possible, not about what to install.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 2 · RSA in 60 seconds (with the same toy primes)", href: "#/lesson/2?s=" + "rsa-in-60-seconds" },
          { title: "Notes 2 · Keys, hashes and one-way streets: lock and open with a toy key", href: "#/lesson/23" },
          { title: "Notes 3 · Two strangers, one secret: the ceiling for sealed boxes", href: "#/lesson/24?s=" + "could-anyone-do-better" },
          { title: "Notes 7 · Equations with mistakes in them", href: "#/lesson/28" },
          { title: "CS 18 · Post-quantum cryptography (the problems behind the new standards)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers and the people">
          <LinkCards links={[
            noteCard(18), noteCard(33),
            { title: "Note 34 · Three XORs without advice", site: "GitHub", href: `${NOTES_REPO}/blob/${NOTES_COMMIT}/notes/000034-pke-from-three-xors-uniform/README.md` },
            { title: "New Directions in Cryptography (Diffie and Hellman, 1976)", site: "Stanford University", href: "https://www-ee.stanford.edu/~hellman/publications/24.pdf" },
            { title: "Candidate One-Way Functions Based on Expander Graphs (Goldreich, 2000)", site: "IACR ePrint", href: "https://eprint.iacr.org/2000/063" },
            { title: "On epsilon-Biased Generators in NC0 (Mossel, Shpilka and Trevisan, 2003)", site: "UC Berkeley", href: "https://www.stat.berkeley.edu/~mossel/publications/prginnc0.pdf" },
            { title: "How to Use Indistinguishability Obfuscation (Sahai and Waters, 2013)", site: "IACR ePrint", href: "https://eprint.iacr.org/2013/454" },
            { title: "The Cryptographic Hardness of Random Local Functions: survey (Applebaum, 2015)", site: "IACR ePrint", href: "https://eprint.iacr.org/2015/165" },
            { title: "Exploding Obfuscation (Liu and Zhandry, 2017)", site: "IACR ePrint", href: "https://eprint.iacr.org/2017/209" },
            { title: "Indistinguishability Obfuscation from Well-Founded Assumptions (Jain, Lin and Sahai, 2020)", site: "IACR ePrint", href: "https://eprint.iacr.org/2020/1003" },
            { title: "Computer Scientists Achieve 'Crown Jewel' of Cryptography (2020)", site: "Quanta Magazine", href: "https://www.quantamagazine.org/computer-scientists-achieve-crown-jewel-of-cryptography-20201110/" },
            { title: "Public Key Cryptography from Different Assumptions (Barak and Wigderson, 2008)", site: "IACR ePrint", href: "https://eprint.iacr.org/2008/335" },
            { title: "Limits on the Provable Consequences of One-way Functions (Rudich, 1988)", site: "UC Berkeley", href: "https://www2.eecs.berkeley.edu/Pubs/TechRpts/1988/6060.html" },
            { title: "RSA numbers and the factoring records", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/RSA_numbers" },
            { title: "The outside run of the Lean checks", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Oded Goldreich", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Oded_Goldreich" },
            { title: "Benny Applebaum", site: "Tel Aviv University", href: "https://www.bennyapplebaum.sites.tau.ac.il/" },
            { title: "Amit Sahai", site: "UCLA", href: "https://web.cs.ucla.edu/~sahai/" },
            { title: "Brent Waters", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Brent_Waters" },
            { title: "Russell Impagliazzo", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Russell_Impagliazzo" },
            { title: "Steven Rudich", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Steven_Rudich" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
