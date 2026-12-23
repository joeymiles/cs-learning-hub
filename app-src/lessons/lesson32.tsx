// Lesson 32 in the code; Notes 11 on screen. Written from notes 96 and 118 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, Select, BulletList, LinkCards, useGrokTheme, useState, useEffect, useRef, useMemo, Fold } from "../kit";
import type { GrokTheme, KeyboardEvent } from "../kit";
import { Legend, People, Reading, Trust, num, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { numbers } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Adi Shamir", known: "Israeli cryptographer. The S in RSA, and the inventor of Shamir's secret sharing (1979)", here: "Hid a secret at the edge of a curve" },
  { name: "George Blakley (1932 to 2018)", known: "American cryptographer. Professor of mathematics at Texas A&M University from 1970 to 2014", here: "Published another way to share a secret in the same year" },
  { name: "Fabrice Benhamouda", known: "Cryptographer. Senior applied scientist at Amazon Web Services", here: "One of four who asked in 2018 what happens when every share leaks" },
  { name: "Akshay Degwekar", known: "Cryptographer. Co-author of the 2018 paper on secret shares that leak", here: "One of the four" },
  { name: "Yuval Ishai", known: "Professor of computer science at the Technion in Israel. Works on cryptography", here: "One of the four" },
  { name: "Tal Rabin", known: "Professor at the University of Pennsylvania, also at Amazon Web Services. Works on cryptography", here: "One of the four" },
  { name: "Mary Wootters", known: "Associate professor at Stanford University. Works on error-correcting codes", here: "Showed with Guruswami how much small answers can reveal. With Sun, in 2026, brought the proof of fading below one half" },
  { name: "László Csirmaz", known: "Mathematician. Names cryptography, and secret sharing above all, as a favorite subject", here: "Showed in 1994 how far the usual method of proof can reach" },
];

export const TERMS: Term[] = [
  ["Secret sharing", "Cutting a secret into shares so that enough of them rebuild it and fewer say nothing."],
  ["Share", "One piece of a split secret. On its own it looks like a random number."],
  ["Threshold", "How many share holders have to take part."],
  ["Threshold signing", "Several people sign together, each with a share of a key that is never put together."],
  ["Prime field", "Arithmetic that goes round like a clock with a prime number of hours."],
  ["Binary field", "Arithmetic on strings of bits, such as bytes, where adding is XOR."],
  ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
  ["Local leakage", "A little information about every share, each share taken on its own."],
  ["Access structure", "The list of all groups that may open the secret."],
  ["One-time pad", "A random key as long as the message, used once. It cannot be broken, but both sides need the key beforehand."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

/* ---------- Helpers for things that move or can be pressed ---------- */
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** 0 to 1 over ms each time key changes. A new key starts at 0 at once, so nothing shows before its time. */
function useRise(key: string, ms = 1100) {
  const [at, setAt] = useState({ key, g: 1 });
  useEffect(() => {
    if (at.key === key) return;
    if (still()) { setAt({ key, g: 1 }); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => { const x = Math.min(1, Math.max(0, now - start) / ms); setAt({ key, g: 1 - (1 - x) ** 3 }); if (x < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, ms]);
  return at.key === key ? at.g : 0;
}
/** Numbers that glide to their new values, so that the eye can follow every line. */
function useGlide(to: number[], ms = 800) {
  const [now, setNow] = useState(to);
  const last = useRef(to), key = to.join(" ");
  useEffect(() => {
    const from = last.current;
    if (from.join(" ") === key) return;
    if (still()) { last.current = to; setNow(to); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (at: number) => {
      const x = Math.min(1, Math.max(0, at - start) / ms), e = 1 - (1 - x) ** 3;
      last.current = x < 1 ? to.map((v, i) => from[i] + (v - from[i]) * e) : to;
      setNow(last.current);
      if (x < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, ms]);
  return now;
}
/** Makes a part of a drawing a button, for the mouse and for the keyboard. */
const pressable = (label: string, on: boolean, act: () => void) => ({
  role: "button", tabIndex: 0, "aria-label": label, "aria-pressed": on, onClick: act, style: { cursor: "pointer" },
  onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } },
});

/* ---------- Shamir's scheme on a clock with 17 hours, with every curve really counted ---------- */
const HOURS = 17;
const FRIENDS = ["Ann", "Bo", "Cy", "Di", "Ed", "Flo"];
/** How high a curve stands above place x: c[0] + c[1] times x + c[2] times x times x, and so on, round the clock. */
const heightAt = (c: number[], x: number) => c.reduceRight((y, a) => (y * x + a) % HOURS, 0);
/** Goes through every curve there is and keeps those that meet all the points. fits: how many there are for each
    secret. drawn: one of them for each secret, always the same one, for the picture. */
function tryEveryCurve(need: number, points: number[][], seed: number) {
  const total = HOURS ** need, fits = new Array<number>(HOURS).fill(0), rank = new Array<number>(HOURS).fill(Infinity);
  const drawn = new Array<number[] | null>(HOURS).fill(null), c = new Array<number>(need).fill(0);
  for (let n = 0; n < total; n++) {
    for (let i = 0, m = n; i < need; i++) { c[i] = m % HOURS; m = Math.floor(m / HOURS); }
    if (!points.every(([x, y]) => heightAt(c, x) === y)) continue;
    const s = c[0], r = ((n + 1) * 48271 + seed * 7919) % 65537;
    fits[s]++;
    if (r < rank[s]) { rank[s] = r; drawn[s] = c.slice(); }
  }
  return { total, fits, drawn };
}
const ONE_SHORT: Record<number, number[]> = { 2: [3], 3: [1, 4], 4: [1, 3, 6] };

function CurveLab() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [need, setNeed] = useState(3);
  const [secret, setSecret] = useState(11);
  const [round, setRound] = useState(1);
  const [here, setHere] = useState(ONE_SHORT[3]);
  // The dealer's curve meets the left edge at the secret. Everything else about it is chance.
  const curve = useMemo(() => { const next = numbers(round * 97 + need); return [secret, ...Array.from({ length: need - 1 }, () => Math.floor(next() * HOURS))]; }, [need, secret, round]);
  const { total, fits, drawn } = useMemo(() => tryEveryCurve(need, here.map(x => [x, heightAt(curve, x)]), round), [need, here, curve, round]);
  const left = fits.reduce((a, b) => a + b, 0), possible = fits.filter(Boolean).length, each = left / possible, k = here.length, solved = k >= need;
  const ys = useGlide(Array.from({ length: HOURS }, (_, s) => Array.from({ length: 7 }, (_, x) => heightAt(drawn[s] || curve, x))).flat());
  const toggle = (x: number) => setHere(h => (h.includes(x) ? h.filter(v => v !== x) : [...h, x]));
  const next = FRIENDS.findIndex((_, i) => !here.includes(i + 1)) + 1;

  const sw = tight ? 44 : 92, head = tight ? 32 : 46, top = head + (tight ? 14 : 18), rh = tight ? 17 : 20, H = top + HOURS * rh + 4;
  const x0 = sw / 2 + 2, step = (W - x0 - (tight ? 24 : 60)) / 6, bw = Math.min(step - 5, 104), r = tight ? 10 : 13;
  const px = (x: number) => x0 + x * step, py = (v: number) => top + (HOURS - 0.5 - v) * rh;
  // Every caption keeps the numbers of its own state, also while another one is shown: the text version prints all four.
  const state = k === 0 ? 0 : solved ? 3 : k === need - 1 ? 2 : 1, few = state === 1 ? k : Math.max(need - 2, 1);
  const captions = [
    <><b>Nobody has come yet.</b> All {num(total)} curves are possible, {num(HOURS ** (need - 1))} for each secret. Press a friend to bring a share.</>,
    <><b>{few} of the {need} shares needed.</b> {num(state === 1 ? left : HOURS ** (need - few))} curves are left, {num(state === 1 ? each : HOURS ** (need - 1 - few))} for each secret. Not one secret has been ruled out.</>,
    <><b>One share short.</b> There is exactly one curve left for each of the 17 secrets, so nothing points to one secret more than to another. No computer can help, because there is nothing left to work out. Press one more friend.</>,
    <><b>{solved ? k : need} shares, and one curve is left.</b> It meets the edge at {secret}, so that is the secret. The small rings are the shares of the others: whoever has the curve has those too.</>,
  ];
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: "12px 20px", flexWrap: "wrap", alignItems: "flex-end" }}>
        <Segmented options={[{ value: "2", label: "any 2 of 6" }, { value: "3", label: "any 3 of 6" }, { value: "4", label: "any 4 of 6" }]} value={String(need)} onChange={v => { setNeed(Number(v)); setHere(ONE_SHORT[Number(v)]); }} />
        <Select label="The secret (a number from 0 to 16)" options={Array.from({ length: HOURS }, (_, s) => String(s))} value={String(secret)} onChange={v => setSecret(Number(v))} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Six friends and the secret column. ${k} shares brought, ${need} needed. ${possible} of 17 secrets still fit.`}>
        {FRIENDS.map((_, i) => <line key={i} x1={px(i + 1)} x2={px(i + 1)} y1={top - 4} y2={H - 4} stroke={t.border.default} />)}
        {Array.from({ length: HOURS }, (_, s) => (
          <polyline key={s} fill="none" stroke={cat[0]} strokeWidth={solved && s === secret ? 4 : 1.6} strokeLinejoin="round" style={{ opacity: solved ? (s === secret ? 1 : 0) : 0.55, transition: "opacity .7s" }}
            points={Array.from({ length: 7 }, (_, x) => `${(x ? px(x) : x0 + sw / 2).toFixed(1)},${py(ys[s * 7 + x]).toFixed(1)}`).join(" ")} />
        ))}
        <text x={x0} y={head / 2 + 5} textAnchor="middle" fontSize={tight ? 12.5 : 14} fontWeight={650} fill={t.text.primary} fontFamily={t.font.family}>Secret</text>
        {fits.map((f, s) => (
          <g key={s}>
            <rect x={x0 - sw / 2} y={py(s) - rh / 2 + 1} width={sw} height={rh - 2} rx={4} fill={f ? cat[1] : t.fill.secondary} stroke={solved && f ? t.text.primary : "none"} strokeWidth={2.5} />
            <text x={x0} y={py(s) + 4.5} textAnchor="middle" fontSize={12.5} fontWeight={f ? 650 : 400} fill={f ? "#0D0D0D" : t.text.secondary} fontFamily={t.font.family}>{s}</text>
          </g>
        ))}
        {FRIENDS.map((name, i) => {
          const x = i + 1, on = here.includes(x), y = heightAt(curve, x);
          return (
            <g key={name} {...pressable(on ? `${name} shows ${y}. Take this share back` : `Ask ${name} for the share`, on, () => toggle(x))}>
              <rect x={px(x) - bw / 2} y={1} width={bw} height={head - 2} rx={9} fill={on ? cat[2] : t.bg.base} stroke={on ? cat[2] : t.border.strong} strokeWidth={1.5} strokeDasharray={on ? undefined : "4 4"} />
              <text x={px(x)} y={tight ? head / 2 + 4.5 : 20} textAnchor="middle" fontSize={tight ? 13 : 15} fontWeight={650} fill={on ? "#0D0D0D" : t.text.primary} fontFamily={t.font.family}>{name}</text>
              {!tight && <text x={px(x)} y={37} textAnchor="middle" fontSize={12} fill={on ? "#0D0D0D" : t.text.secondary} fontFamily={t.font.family}>place {x}</text>}
              {on && <><circle cx={px(x)} cy={py(y)} r={r} fill={cat[2]} stroke={t.bg.base} strokeWidth={2} /><text x={px(x)} y={py(y) + 4.5} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="#0D0D0D" fontFamily={t.font.family}>{y}</text></>}
              {!on && solved && <circle cx={px(x)} cy={py(y)} r={6} fill={t.bg.base} stroke={cat[0]} strokeWidth={2.5} />}
              <rect x={px(x) - step / 2} y={0} width={step} height={H} fill="transparent" />
            </g>
          );
        })}
      </svg>
      <Legend items={[{ color: cat[1], text: "a secret that still fits" }, { color: cat[0], text: `a curve that fits (${solved ? "the only one" : "one is drawn for each secret"}; between the places the line only guides the eye)` }, { color: cat[2], text: "a share on the table" }]} />
      <StableCaption index={state} items={captions} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0 16px" }}>
        <Button label="Bring one more share" variant="primary" disabled={!next} onClick={() => setHere(h => [...h, next])} />
        <Button label="Send everyone home" disabled={!k} onClick={() => setHere([])} />
        <Button label="New curve" onClick={() => { setRound(n => n + 1); setHere(ONE_SHORT[need]); }} />
      </div>
      <div style={{ display: "flex", gap: "14px 40px", flexWrap: "wrap" }}>
        <Reading value={`${possible} of ${HOURS}`} label="Secrets that still fit" color={cat[1]} />
        <Reading value={`${num(left)} of ${num(total)}`} label="Curves that still fit, all counted" color={cat[0]} />
      </div>
    </div>
  );
}

/* ---------- Three things that look alike ---------- */
const WAYS: { title: string; where: string[] }[] = [
  { title: "Cards for an HSM", where: ["In the box.", "In the box.", "In the box.", "In the box."] },
  { title: "Secret sharing", where: ["Nowhere.", "Nowhere yet.", "On this computer.", "Gone, if wiped."] },
  { title: "Threshold signing", where: ["Nowhere.", "Nowhere.", "Nowhere.", "Nowhere."] },
];
const WAY_STEPS: { label: string; detail: string }[] = [
  { label: "A document waits", detail: "The HSM holds the whole key, and the people hold cards that only unlock it. In the other two, no whole key exists. Each person holds a share." },
  { label: "Enough people agree", detail: "The cards go into the box and unlock it. With secret sharing, the shares travel to one computer. With threshold signing the shares stay where they are, and the document goes to each person." },
  { label: "The key does its work", detail: "The HSM signs without letting the key out. With secret sharing the key is whole again, on that computer, in reach of anyone who has broken into it. With threshold signing each person makes a part of the signature, and the parts are joined." },
  { label: "Afterwards", detail: "The box locks again, with the whole key still inside. The computer has to forget the key it rebuilt. With threshold signing there is nothing to forget." },
];
const KEY = "M-22,0 a9,9 0 1 0 18,0 a9,9 0 1 0 -18,0 M-17,0 a4,4 0 1 1 8,0 a4,4 0 1 1 -8,0 M-5,-3 H22 V9 H16 V3 H11 V7 H6 V3 H-5 Z";
const SQUIGGLE = "M-10,4 q3,-9 6,0 q3,7 6,-2 q2,-5 8,1";

function WayPanel({ way, k, w, h, tight, t }: { way: number; k: number; w: number; h: number; tight: boolean; t: GrokTheme }) {
  const cat = t.dataviz.categorical, ease = "transform .9s cubic-bezier(.2,0,0,1), opacity .5s", box = way < 2;
  const mw = tight ? 92 : Math.min(128, w * 0.5), mh = tight ? 66 : 88, my = tight ? 78 : 98;
  const mx = tight ? w - 58 : w / 2 - 24, paper = tight ? (box ? w - 130 : w - 58) : box ? mx + mw / 2 + 30 : w / 2;
  const gap = tight ? Math.min(44, (w - 180) / 2.6) : w * 0.31, people = [0, 1, 2].map(i => (tight ? 26 + i * gap : w / 2 + (i - 1) * gap));
  const hand = tight ? 80 : 176, head = tight ? 108 : 214, above = hand - (tight ? 28 : 32), inBox = box && (k === 1 || (way === 0 && k === 2)), gone = way === 1 && k === 3;
  const place = (x: number, y: number, show = 1) => ({ transform: `translate(${x}px, ${y}px)`, opacity: show, transition: ease });
  return (
    <>
      <rect x={1} y={1} width={w - 2} height={h - 2} rx={14} fill="none" stroke={t.border.default} strokeWidth={1.5} />
      <text x={tight ? 14 : w / 2} y={tight ? 24 : 28} textAnchor={tight ? "start" : "middle"} fontSize={15} fontWeight={650} fill={t.text.primary} fontFamily={t.font.family}>{WAYS[way].title}</text>
      {box && <>
        <rect x={mx - mw / 2} y={my - mh / 2} width={mw} height={mh} rx={way === 0 ? 12 : 5} fill={t.bg.subtle} stroke={way === 0 && inBox ? t.text.accent : t.text.secondary} strokeWidth={way === 0 ? 5 : 2} />
        {way === 1 && <path d={`M${mx - mw / 2 - 7},${my + mh / 2 + 5} h${mw + 14}`} stroke={t.text.secondary} strokeWidth={6} strokeLinecap="round" />}
        <text x={mx} y={my - mh / 2 + (tight ? 17 : 21)} textAnchor="middle" fontSize={12.5} fill={t.text.secondary} fontFamily={t.font.family}>{way === 0 ? "HSM" : "a computer"}</text>
        {/* the whole key: always in the HSM, on the computer only while it is used */}
        <path d={KEY} fill={gone ? "none" : cat[1]} fillRule="evenodd" stroke={gone ? t.text.secondary : "#0D0D0D"} strokeWidth={1} strokeDasharray={gone ? "3 3" : undefined} style={place(mx, my + (tight ? 2 : 0), way === 0 || k >= 2 ? 1 : 0)} />
      </>}
      {/* threshold signing: where the parts of the signature travel */}
      {way === 2 && people.map((x, i) => (tight && i < 2 ? null : <path key={i} d={tight ? `M${x + 16},${above} L${paper - 24},${my - 8}` : `M${x},${above - 12} L${paper + (i - 1) * 12},${my + 30}`} stroke={t.text.accent} strokeWidth={1.5} strokeDasharray="4 4" style={{ opacity: k === 2 ? 1 : 0, transition: "opacity .5s" }} />))}
      <g transform={`translate(${paper} ${my})`}>
        <path d="M-17,-23 H9 L17,-15 V23 H-17 Z" fill={t.bg.base} stroke={t.text.secondary} strokeWidth={1.5} />
        <path d="M-10,-12 H6 M-10,-5 H10 M-10,2 H10" stroke={t.border.strong} strokeWidth={2} />
        <path d={SQUIGGLE} transform="translate(0 10)" fill="none" stroke={t.text.accent} strokeWidth={2.5} strokeLinecap="round" style={{ opacity: k >= 2 ? 1 : 0, transition: "opacity .8s .5s" }} />
      </g>
      {people.map((x, i) => (
        <g key={i}>
          <circle cx={x} cy={head} r={tight ? 8 : 11} fill={t.text.secondary} />
          <path d={tight ? `M${x - 13},${head + 22} a13,12 0 0 1 26,0 Z` : `M${x - 19},${head + 32} a19,18 0 0 1 38,0 Z`} fill={t.text.secondary} />
          {/* threshold signing: first the document comes to everyone, then everyone makes a part of the signature */}
          {way === 2 && <g style={k === 0 ? place(paper, my, 0) : place(x, above, k === 1 ? 1 : 0)}><path d="M-9,-11 H9 V11 H-9 Z" fill={t.bg.base} stroke={t.text.secondary} strokeWidth={1.5} /><path d="M-5,-5 H5 M-5,0 H5" stroke={t.border.strong} strokeWidth={1.5} /></g>}
          {way === 2 && <path d={SQUIGGLE} fill="none" stroke={t.text.accent} strokeWidth={2.5} strokeLinecap="round" style={place(x, above, k === 2 ? 1 : 0)} />}
          {/* a card (with a chip) or a share */}
          <g style={inBox ? place(mx + (i - 1) * (tight ? 28 : Math.min(38, mw * 0.3)), my + mh / 2 - (tight ? 10 : 14)) : way === 1 && k === 2 ? place(mx, my, 0) : place(x, hand)}>
            <rect x={-15} y={-10} width={30} height={20} rx={4} fill={way === 0 ? cat[0] : cat[2]} stroke={t.bg.base} strokeWidth={1.5} />
            {way === 0 ? <rect x={-10} y={-4} width={8} height={8} rx={1.5} fill="#FFFFFF" /> : <path d="M-9,3 V-2 M-4,3 V-5 M1,3 V-1 M6,3 V-4" stroke="#0D0D0D" strokeWidth={2.5} strokeLinecap="round" />}
          </g>
        </g>
      ))}
      <rect x={10} y={h - 52} width={w - 20} height={42} rx={8} fill={way === 1 && k === 2 ? t.fill.dangerSubtle : way === 0 ? t.fill.secondary : gone ? t.fill.warningSubtle : t.fill.successSubtle} />
      <text x={w / 2} y={h - 35} textAnchor="middle" fontSize={12} fill={t.text.secondary} fontFamily={t.font.family}>Where is the whole key?</text>
      <text x={w / 2} y={h - 18} textAnchor="middle" fontSize={14} fontWeight={650} fill={t.text.primary} fontFamily={t.font.family}>{WAYS[way].where[k]}</text>
    </>
  );
}
function ThreeWays() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight, k, bar } = useSteps(WAY_STEPS.length, 9);
  const gap = tight ? 10 : 16, w = tight ? W : (W - 2 * gap) / 3, h = tight ? 190 : 314;
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${tight ? 3 * h + 2 * gap : h}`} width="100%" style={{ display: "block" }} role="img" aria-label={`${WAY_STEPS[k].label}. Where is the whole key? ${WAYS.map(way => `${way.title}: ${way.where[k]}`).join(" ")}`}>
        {WAYS.map((way, i) => <g key={way.title} transform={tight ? `translate(0 ${i * (h + gap)})` : `translate(${i * (w + gap)} 0)`}><WayPanel way={i} k={k} w={w} h={h} tight={tight} t={t} /></g>)}
      </svg>
      <Legend items={[{ color: cat[1], text: "the whole key" }, { color: cat[0], text: "a card" }, { color: cat[2], text: "a share of the key" }]} />
      {bar}
      <StableCaption index={k} items={WAY_STEPS.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

/* ---------- One leaked bit from every share: the same attack in two kinds of arithmetic ---------- */
type Maths = { size: number; plus: (a: number, b: number) => number; minus: (a: number, b: number) => number; times: (a: number, b: number) => number; ask: (v: number) => number };
/** Multiplying two bytes the way AES and most byte-based sharing tools do. */
const timesByte = (a: number, b: number) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = a & 128 ? (a << 1) ^ 0x11b : a << 1; } return r; };
const BYTES: Maths = { size: 256, plus: (a, b) => a ^ b, minus: (a, b) => a ^ b, times: timesByte, ask: v => (v >= 128 ? 1 : 0) };
const CLOCK: Maths = { size: 257, plus: (a, b) => (a + b) % 257, minus: (a, b) => (a - b + 257) % 257, times: (a, b) => (a * b) % 257, ask: v => (v > 64 && v < 193 ? 1 : 0) };
/** The number that gives 1 when it is multiplied with a, found by trying. */
const inverse = (m: Maths, a: number) => { let b = 1; while (m.times(a, b) !== 1) b++; return b; };
/** The public weights: every share times its weight, all added up, is the secret. */
const weightsOf = (m: Maths, need: number) => Array.from({ length: need }, (_, i) => { let w = 1; for (let j = 1; j <= need; j++) if (j !== i + 1) w = m.times(w, m.times(j, inverse(m, m.minus(j, i + 1)))); return w; });
/** Shares one of two secrets, 0 or 128, takes one yes-or-no answer about each share, and guesses which it was. */
function attack(m: Maths, need: number, w: number[], next: () => number) {
  const secret = next() < 0.5 ? 0 : 128, c = [secret, ...Array.from({ length: need - 1 }, () => Math.floor(next() * m.size))], answers: number[] = [];
  for (let x = 1; x <= need; x++) {
    let share = 0;
    for (let i = need - 1; i >= 0; i--) share = m.plus(m.times(share, x), c[i]);
    answers.push(m.ask(m.times(w[x - 1], share)));
  }
  const odd = answers.reduce((a, b) => a ^ b, 0) === 1;
  return { answers, odd, right: odd === (secret === 128) };
}
const LEAKS: { need: number; detail: string }[] = [
  { need: 3, detail: "In bytes Eve is right every time. On the clock she is right about 750 times in 1,000, where luck alone gives 500." },
  { need: 4, detail: "Nothing changes in bytes. On the clock one more share costs her a third of her lead over luck: about 667 times in 1,000." },
  { need: 6, detail: "In bytes Eve is still right every time. On the clock she is down to about 567 times in 1,000." },
  { need: 10, detail: "In bytes nothing has changed. On the clock Eve should be right about 511 times in 1,000, so close to luck that a thousand attacks no longer show it for sure." },
];
const FIELDS: { title: string; short: string; sub: string }[] = [
  { title: "Bytes: every bit is added on its own (XOR)", short: "Bytes: adding is XOR", sub: "Eve asks: is this part 128 or more?" },
  { title: "A clock with 257 hours, a prime number", short: "A clock with 257 hours", sub: "Eve asks: is this part in the half around 128?" },
];

function LeakLab() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [need, setNeed] = useState(3);
  const [round, setRound] = useState(1);
  const runs = useMemo(() => [BYTES, CLOCK].map(m => { const next = numbers(round * 1009 + need), w = weightsOf(m, need); return Array.from({ length: 1000 }, () => attack(m, need, w, next)); }), [need, round]);
  const g = useRise(`${need} ${round}`), done = Math.round(g * 1000);
  const gap = 40, w = tight ? W : (W - gap) / 2, c = w / 50, top = 150, h = top + 20 * c + 6, tile = Math.min(34, (w + 4) / need - 4);
  const cells = (from: number, to: number) => { let d = ""; const s = (c - 1.4).toFixed(2); for (let i = from; i < to; i++) d += `M${((i % 50) * c + 0.7).toFixed(1)} ${(top + Math.floor(i / 50) * c + 0.7).toFixed(1)}h${s}v${s}h-${s}z`; return d; };
  return (
    <div ref={box}>
      <Segmented options={LEAKS.map(l => ({ value: String(l.need), label: tight ? `${l.need} shares` : `${l.need} shares needed` }))} value={String(need)} onChange={v => setNeed(Number(v))} />
      <svg viewBox={`0 0 ${W} ${tight ? 2 * h + 26 : h}`} width="100%" style={{ display: "block", marginTop: 16 }} role="img" aria-label={`A thousand attacks when ${need} shares are needed. Right guesses in bytes: ${runs[0].filter(r => r.right).length}. On the clock: ${runs[1].filter(r => r.right).length}.`}>
        {runs.map((all, f) => {
          const one = all[0], right = all.slice(0, done).filter(r => r.right).length, wrong = done - right;
          return (
            <g key={f} transform={tight ? `translate(0 ${f * (h + 26)})` : `translate(${f * (w + gap)} 0)`} fontFamily={t.font.family}>
              <text x={0} y={16} fontSize={tight ? 15 : 16} fontWeight={650} fill={t.text.primary}>{tight ? FIELDS[f].short : FIELDS[f].title}</text>
              <text x={0} y={36} fontSize={13} fill={t.text.secondary}>{FIELDS[f].sub}</text>
              {one.answers.map((a, i) => (
                <g key={i}>
                  <rect x={i * (tile + 4)} y={48} width={tile} height={28} rx={6} fill={a ? cat[1] : t.fill.secondary} />
                  <text x={i * (tile + 4) + tile / 2} y={67} textAnchor="middle" fontSize={15} fontWeight={650} fill={a ? "#0D0D0D" : t.text.primary}>{a}</text>
                </g>
              ))}
              <text x={0} y={98} fontSize={13} fill={t.text.secondary}>An {one.odd ? "odd" : "even"} number of 1s: she guesses {one.odd ? 128 : 0}. <tspan fontWeight={650} fill={one.right ? t.text.success : t.text.danger}>{one.right ? "Right." : "Wrong."}</tspan></text>
              <text x={0} y={136} fontSize={tight ? 16 : 18} fontWeight={650} fill={t.text.primary} style={{ fontVariantNumeric: "tabular-nums" }}>{num(right)} of {num(done)} attacks right</text>
              <path d={cells(0, right)} fill={cat[0]} />
              <path d={cells(1000 - wrong, 1000)} fill={t.border.strong} />
              <line x1={0} x2={w} y1={top + 10 * c} y2={top + 10 * c} stroke={t.text.primary} strokeWidth={2} strokeDasharray="7 5" />
            </g>
          );
        })}
      </svg>
      <Legend items={[{ color: cat[1], text: "1 means yes (the first attack, answer by answer)" }, { color: cat[0], text: "a right guess" }, { color: t.border.strong, text: "a wrong guess" }, { color: t.text.primary, text: "the dashed line: 500, by luck alone" }]} />
      <StableCaption index={LEAKS.findIndex(l => l.need === need)} items={LEAKS.map(l => <><b>{l.need} shares needed.</b> {l.detail}</>)} />
      <div style={{ marginTop: 12 }}><Button label="Another 1,000 attacks" variant="primary" onClick={() => setRound(n => n + 1)} /></div>
    </div>
  );
}

/* ---------- Why it fades: a sum of numbers, each known only to lie on the right half of a ring ---------- */
const SPOTS = 360;
/** The chance of each spot for a sum of two numbers whose chances are a and b, round the ring. */
const addUp = (a: number[], b: number[]) => { const out = new Array<number>(SPOTS).fill(0); for (let i = 0; i < SPOTS; i++) if (a[i]) for (let j = 0; j < SPOTS; j++) out[(i + j) % SPOTS] += a[i] * b[j]; return out; };
const HINTS: { id: string; label: string; detail: string }[] = [
  { id: "1", label: "1 hint", detail: "One part, and all Eve knows is that it lies somewhere on the right half. The lean is 64%." },
  { id: "2", label: "2 hints", detail: "Two such parts added. Spots near the right are likely, spots on the left are rare, and the lean is 41%." },
  { id: "4", label: "4 hints", detail: "Four parts added. The sum can now be anywhere, and the right is only somewhat likelier than the left. The lean is 16%." },
  { id: "8", label: "8 hints", detail: "Eight parts added. The ring is almost even, and the lean is 3%. With 31 hints it would be less than one in a million." },
];

function Rings() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("1");
  const spreads = useMemo(() => {
    const one = Array.from({ length: SPOTS }, (_, i) => { const far = Math.min(i, SPOTS - i); return far < 90 ? 1 / 180 : far === 90 ? 1 / 360 : 0; });
    const two = addUp(one, one), four = addUp(two, two);
    return [one, two, four, addUp(four, four)];
  }, []);
  const cols = tight ? 2 : 4, cell = W / cols, R = Math.min(cell / 2 - 12, 112), rise = R * 0.24, r0 = R - 2 * rise, h = 2 * R + (tight ? 46 : 58);
  const spot = (r: number, i: number) => { const a = (i / SPOTS) * 2 * Math.PI; return `${(r * Math.cos(a)).toFixed(1)},${(-r * Math.sin(a)).toFixed(1)}`; };
  return (
    <div ref={box}>
      <Segmented options={HINTS.map(s => ({ value: s.id, label: s.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${h * (4 / cols)}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label="Four rings. The band is thick where the sum is likely to be. With one hint it covers the right half, with eight it is almost even all round.">
        {spreads.map((s, k) => {
          const lean = s.reduce((sum, p, i) => sum + p * Math.cos((i / SPOTS) * 2 * Math.PI), 0), on = HINTS[k].id === id, x = (k % cols) * cell, y = Math.floor(k / cols) * h;
          const rim = s.map((p, i) => spot(r0 + rise * p * SPOTS, i)), hole = s.map((_, i) => spot(r0, i));
          return (
            <g key={k} transform={`translate(${x} ${y})`} style={{ cursor: "pointer" }} onClick={() => setId(HINTS[k].id)}>
              <rect x={4} y={2} width={cell - 8} height={h - 4} rx={14} fill={on ? t.fill.accentSubtle : "transparent"} stroke={on ? t.text.accent : "transparent"} strokeWidth={1.5} />
              <g transform={`translate(${cell / 2} ${R + 10})`} fontFamily={t.font.family} textAnchor="middle">
                <path d={`M${rim.join("L")}ZM${hole.join("L")}Z`} fill={cat[0]} fillRule="evenodd" />
                <circle r={r0} fill="none" stroke={t.border.strong} strokeWidth={1.5} />
                <text y={tight ? 2 : 4} fontSize={tight ? 18 : 26} fontWeight={650} fill={t.text.primary}>{Math.round(lean * 100)}%</text>
                <text y={tight ? 18 : 24} fontSize={12.5} fill={t.text.secondary}>lean</text>
                <text y={R + (tight ? 24 : 30)} fontSize={15} fontWeight={650} fill={t.text.primary}>{HINTS[k].label}</text>
              </g>
            </g>
          );
        })}
      </svg>
      <StableCaption index={HINTS.findIndex(s => s.id === id)} items={HINTS.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

/* ---------- A list of who may open it: squares and lines of a tic-tac-toe board ---------- */
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const LINE_NAMES = ["top row", "middle row", "bottom row", "left column", "middle column", "right column", "falling diagonal", "rising diagonal"];
const SQUARE_NAMES = ["top left square", "top middle square", "top right square", "left middle square", "center square", "right middle square", "bottom left square", "bottom middle square", "bottom right square"];
const BOARD_TEXT: string[] = [
  "The square has a bit for this line: the secret XOR the line's coin. XOR it with the coin once more and the coin cancels. Of the 256 ways the eight coins could have fallen, not one fits the other secret.",
  "None of the square's bits was made with this line's coin. Your browser has tried all 256 ways the eight coins could have fallen, and as many of them fit the secret 0 as the secret 1. The two know nothing.",
];

function Board() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [secret, setSecret] = useState(1);
  const [round, setRound] = useState(3);
  const [line, setLine] = useState(7);
  const [square, setSquare] = useState(4);
  const coins = useMemo(() => { const next = numbers(round); return LINES.map(() => (next() < 0.5 ? 0 : 1)); }, [round]);
  const mine = LINES.map((_, l) => l).filter(l => LINES[l].includes(square)), meets = LINES[line].includes(square);
  const held = (s: number, c: number[]) => mine.map(l => s ^ c[l]).join("") + c[line];
  const fit = useMemo(() => [0, 1].map(s => Array.from({ length: 256 }, (_, n) => LINES.map((_, l) => (n >> l) & 1)).filter(c => held(s, c) === held(secret, coins)).length), [secret, coins, line, square]);
  const m = tight ? 38 : 46, sq = tight ? Math.min(76, (W - 2 * m) / 3) : 92, B = 3 * sq + 2 * m, mid = (i: number) => m + (i + 0.5) * sq, end = m + 3 * sq + 8;
  const from = (l: number) => (l < 3 ? [m / 2, mid(l)] : l < 6 ? [mid(l - 3), m / 2] : l === 6 ? [m / 2, m / 2] : [B - m / 2, m / 2]);
  const to = (l: number) => (l < 3 ? [end, mid(l)] : l < 6 ? [mid(l - 3), end] : l === 6 ? [end, end] : [m - 8, end]);
  const chip = (label: string, bit: number, hot: boolean, color: string) => (
    <span key={label} style={{ display: "inline-flex", flexDirection: "column", alignItems: "center", gap: 2, minWidth: 64, padding: "6px 8px", borderRadius: 10, background: hot ? color : t.fill.secondary, color: hot ? "#0D0D0D" : t.text.primary, fontFamily: t.font.family }}>
      <span style={{ fontSize: 20, lineHeight: "24px", fontWeight: 700 }}>{bit}</span><span style={{ fontSize: 12, lineHeight: "15px" }}>{label}</span>
    </span>
  );
  const row = { display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 } as const, says = { ...t.font.label, fontFamily: t.font.family, color: t.text.secondary };
  const nextPair = () => { const p = (line * 9 + square + 13) % 72; setLine(Math.floor(p / 9)); setSquare(p % 9); };
  return (
    <div ref={box}>
      <Segmented options={[{ value: "1", label: "The secret is 1" }, { value: "0", label: "The secret is 0" }]} value={String(secret)} onChange={v => setSecret(Number(v))} />
      <div style={{ display: "flex", gap: tight ? 16 : 44, flexWrap: "wrap", alignItems: "center", marginTop: 14 }}>
        <svg viewBox={`0 0 ${B} ${B}`} style={{ display: "block", flex: "0 1 auto", width: `min(${B}px, 100%)`, margin: tight ? "0 auto" : 0 }} role="img" aria-label={`A tic-tac-toe board with its eight lines. Chosen: the ${LINE_NAMES[line]} and the ${SQUARE_NAMES[square]}, which ${meets ? "lies" : "does not lie"} on it.`}>
          {SQUARE_NAMES.map((name, q) => <rect key={name} x={m + (q % 3) * sq + 3} y={m + Math.floor(q / 3) * sq + 3} width={sq - 6} height={sq - 6} rx={10} fill={t.fill.secondary} stroke={q === square ? cat[2] : "none"} strokeWidth={4} />)}
          {LINES.map((_, l) => l).sort((a, b) => Number(a === line) - Number(b === line)).map(l => <line key={l} x1={from(l)[0]} y1={from(l)[1]} x2={to(l)[0]} y2={to(l)[1]} stroke={l === line ? cat[1] : t.border.strong} strokeWidth={l === line ? 7 : 2} strokeLinecap="round" />)}
          {SQUARE_NAMES.map((name, q) => {
            const x = mid(q % 3), y = mid(Math.floor(q / 3)), n = LINES.filter(l => l.includes(q)).length, on = q === square;
            return (
              <g key={name} {...pressable(`Choose the ${name}`, on, () => setSquare(q))}>
                <rect x={x - sq / 2} y={y - sq / 2} width={sq} height={sq} fill="transparent" />
                <rect x={x - 25} y={y - 13} width={50} height={26} rx={13} fill={on ? cat[2] : t.bg.base} stroke={on ? cat[2] : t.border.strong} strokeWidth={1.5} />
                <text x={x} y={y + 4.5} textAnchor="middle" fontSize={13} fontWeight={600} fill={on ? "#0D0D0D" : t.text.primary} fontFamily={t.font.family}>{n} bits</text>
              </g>
            );
          })}
          {LINE_NAMES.map((name, l) => {
            const [x, y] = from(l), on = l === line;
            return (
              <g key={name} {...pressable(`Choose the ${name}`, on, () => setLine(l))}>
                <circle cx={x} cy={y} r={m / 2 - 1} fill="transparent" />
                <circle cx={x} cy={y} r={15} fill={on ? cat[1] : t.bg.base} stroke={on ? cat[1] : t.border.strong} strokeWidth={1.5} />
                <text x={x} y={y + 5} textAnchor="middle" fontSize={14} fontWeight={650} fill={on ? "#0D0D0D" : t.text.secondary} fontFamily={t.font.family}>{on ? coins[l] : "?"}</text>
              </g>
            );
          })}
        </svg>
        <div style={{ flex: "1 1 260px", minWidth: "min(260px, 100%)", display: "flex", flexDirection: "column", gap: 14 }}>
          <div><div style={says}>The {LINE_NAMES[line]} holds one bit, its coin</div><div role="img" aria-label={`The bit of the ${LINE_NAMES[line]} is ${coins[line]}.`} style={row}>{chip(LINE_NAMES[line], coins[line], true, cat[1])}</div></div>
          <div><div style={says}>The {SQUARE_NAMES[square]} holds {mine.length} bits, one for each line through it</div><div role="img" aria-label={`The bits of the ${SQUARE_NAMES[square]}: ${mine.map(l => `${secret ^ coins[l]} for the ${LINE_NAMES[l]}`).join(", ")}.`} style={{ ...row, minHeight: tight ? 98 : 45 }}>{mine.map(l => chip(LINE_NAMES[l], secret ^ coins[l], l === line, cat[2]))}</div></div>
          <div style={{ ...t.font.heading3, fontFamily: t.font.family, fontWeight: 650, color: t.text.primary }}>{meets ? `${secret ^ coins[line]} XOR ${coins[line]} = ${secret}, the secret` : "No two of these bits belong together."}</div>
          <div style={{ display: "flex", gap: "10px 28px", flexWrap: "wrap" }}>
            <Reading value={`${fit[0]} of 256`} label="Tosses that fit the secret 0" />
            <Reading value={`${fit[1]} of 256`} label="Tosses that fit the secret 1" />
          </div>
        </div>
      </div>
      <StableCaption index={meets ? 0 : 1} items={[<><b>The line runs through the square.</b> {BOARD_TEXT[0]}</>, <><b>The line misses the square.</b> {BOARD_TEXT[1]}</>]} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <Button label="Another pair" variant="primary" onClick={nextPair} />
        <Button label="Toss the coins again" onClick={() => setRound(n => n + 1)} />
      </div>
    </div>
  );
}

export default function SecretSharing() {
  return (
    <Page title="Notes 11 · Splitting a secret between friends" width="wide" summary="How to cut a secret into shares so that any three friends can rebuild it and two learn nothing, and how that differs from the cards of an HSM. Two notes ask what happens when every share leaks, and when the rule is a list. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>Some secrets must not get lost, and must not be in one person's hands either. The key to a backup is like that. If you hand out copies, any copy can be stolen. If you cut the key into pieces, one lost piece loses it, and every piece gives some of it away.</Text>
        <Text>Since 1979 there has been a better way: six shares, of which any three rebuild the secret and any two say nothing about it. The notes ask what happens when every share leaks a little, and when the rule is a list of names instead of a number.</Text>
        <Text>Their claims: in very large groups such leaks fade, if the sums are done on a clock with a prime number of hours. And some lists need longer shares than anyone could prove before.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Share", "One piece of a split secret. On its own it looks like a random number."],
            ["Threshold", "How many share holders have to take part."],
            ["Dealer", "Whoever splits the secret and hands out the shares. It can be a person or a program."],
            ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <Text>CS 9 has HSMs, key ceremonies and the rule that M of N people must be present. Notes 2 has XOR and one-time pads.</Text>
            <Fold title="Edge case: splitting is not encrypting" level={3}>
              <Text>A file encrypted with AES still contains the message, and in theory someone could try every key. One share too few contains nothing to find. That is why faster computers, quantum ones included, change nothing here.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A curve that hides a number">
        <Text>Two points fix a straight line, and three points fix a curve with one bend. In 1979 Adi Shamir turned that into a way to share a secret. Draw a random curve that meets the left edge at the secret, and give each friend one point of it. Enough friends can draw the curve again and read the secret off the edge.</Text>
        <Text>With one friend too few, there is a curve for every possible secret. See for yourself: the numbers here go round like a clock with 17 hours, which is why the curves jump, and your browser really tries every curve there is.</Text>
        <CurveLab />
        <Fold title="How it works" hint="what the dealer does">
          <Text>The dealer picks one curve by chance from all those that meet the edge at the secret. The places of the friends are public. The height of the curve above a friend's place is that friend's share, and it is secret.</Text>
          <Text>This is how many curves the dealer can pick from for each secret, on this clock with 17 hours.</Text>
          <Table columns={["Needed", "Kind of curve", "Curves to pick from"]} rows={[
            ["2 friends", "A straight line", "17"],
            ["3 friends", "Up to one bend", "17 × 17 = 289"],
            ["4 friends", "Up to two bends", "17 × 17 × 17 = 4,913"],
          ]} />
          <Fold title="Technical detail" level={2} hint="why a clock, and how the secret is rebuilt">
            <Text>With ordinary numbers a share can give something away. When three friends are needed, the share at place 2 is the secret, plus 2 times one random number, plus 4 times another. Those extras are always even. So an even share means an even secret. On a clock with a prime number of hours, nothing like that is left.</Text>
            <Text>Nobody draws anything to rebuild a secret. Each share is multiplied by a public number, its weight, and the sum of the results is the secret. The weights depend only on which friends have come.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "If one friend lies, or mistypes a digit, a wrong secret comes out without a warning.",
                "Two parties see the secret whole: the dealer at the start, and whoever rebuilds it at the end.",
                "The dealer can hand out new shares of the same secret. Old and new shares do not fit together, but enough old ones still open it. So the old ones have to be destroyed.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Three things that look alike">
        <Text>"Any three of seven" can mean three different things, and what tells them apart is where the whole key is. An HSM, the locked box from CS 9, always holds the key whole, and cards unlock the box. Secret sharing cuts the key itself up, and to use it someone has to put it back together. With threshold signing nobody ever puts it together (Notes 16).</Text>
        <ThreeWays />
        <Fold title="How it works" hint="side by side">
          <Table columns={["Way", "People hold", "Whole key", "A thief needs"]} rows={[
            ["Cards for an HSM", "Cards that unlock the box, or a say in what it does", "Only inside the box. Any copy outside it is encrypted", "The box or its backup, and enough cards"],
            ["Secret sharing", "Shares of the key", "With the dealer at the start, and on the computer that rebuilds it", "Enough shares, or that computer at the right moment"],
            ["Threshold signing", "Shares of the key", "Nowhere, if it was made in shares from the start", "Enough of the signers"],
          ]} />
          <Text>Cards for an HSM are good for signing every day. Secret sharing is good for backups, and for the day after a disaster. Threshold signing is for signing without one box that holds everything.</Text>
          <Fold title="Technical detail" level={2} hint="there can be shares inside the cards">
            <Text>With nShield HSMs from Entrust the cards carry shares too, and so do the USB keys of Luna HSMs from Thales. But they are shares of a different secret, one that protects the keys or logs people in. With AWS CloudHSM, enough users have to sign an approval instead. In all three, the signing key itself is not cut up.</Text>
            <Fold title="Edge case: the root of the DNS uses two at once" level={3}>
              <Text>The HSM that signs the root of the domain name system wakes up when three of seven officers bring their cards. The backup of its key is encrypted. Seven other people hold shares of the key to that backup, and any five of them could rebuild it (CS 9).</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What if every share leaks a little?">
        <Text>Shamir's promise is about shares that are missing. What about a thief, call her Eve, who learns a little of every share, for example from the power a chip draws while it works? Say she gets one yes-or-no answer about each share, to a question of her own choice.</Text>
        <Text>How much that gives away depends on the arithmetic. To rebuild the secret, each share is multiplied by a fixed public number, and the results are added up. So Eve asks one thing about each of these parts.</Text>
        <Text>To keep score, we make it a game: the secret is either 0 or 128, and Eve has to say which. Luck alone makes her right half of the time. Your browser plays it a thousand times.</Text>
        <LeakLab />
        <Fold title="How it works" hint="one answer about each part of the sum">
          <Text>In bytes, adding is XOR: every bit is added on its own. So Eve asks for the first bit of every part and XORs the answers. That gives her the first bit of the secret, every time.</Text>
          <Text>On a clock, no bit stands alone, because adding carries over from one to the next. About the best she can do with this sum is to ask in which half of the clock each part lies. Those answers are vague, and the vagueness piles up.</Text>
          <Fold title="Technical detail" level={2} hint="what this toy leaves out">
            <BulletList items={[
              "It plays one attack. Eve may ask other questions, and may use more shares than the threshold. To say that nothing works much better takes a proof.",
              "The secrets 0 and 128 stand opposite each other on the clock, the easiest pair for her.",
            ]} />
            <Fold title="Edge case: tools that count in bytes" level={3}>
              <Text>HashiCorp Vault and SLIP-39, a standard for backups, both share a secret byte by byte. That alone is no hole. Eve needs an exact answer about as many shares as the threshold asks for, and a share on paper in a safe does not answer questions.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Why the leak fades on a clock">
        <Text>One answer is a hint: it tells Eve in which half of the clock a part lies, here the right half. But the secret is the sum of all parts, and with each part she adds, the sum can lie in more places. The blue band is thick where the sum is likely to be. The lean says how strongly it favors the right: 100% would be one known spot, 0% an even ring.</Text>
        <Rings />
        <Fold title="How it works" hint="64% of 64% of 64%">
          <Text>Each hint multiplies the lean by 2 divided by pi, which is just under 64%. After ten hints about 1% is left. The experiment above follows the same rule: 50% from luck, plus about what is left of the lean.</Text>
          <Fold title="Technical detail" level={2} hint="why this needed years of work">
            <Text>Every group that reaches the threshold has such a sum, and with many friends that is a huge number of sums. If one set of questions served many of them at once, tiny gains could pile up. The table shows how low the threshold could be, in large groups on a prime clock, with a proof that the leak still fades.</Text>
            <Table columns={["When", "Who", "Threshold"]} rows={[
              ["2018 to 2019", "Benhamouda, Degwekar, Ishai and Rabin", "About 90% of the group"],
              ["2024", "Kasser", "66.8%"],
              ["October 2026", "Sun and Wootters; Nguyen", "A little under 50%"],
              ["November 2026", "Zhang, Wang and Kong", "48.9%"],
              ["2026, manuscript", "Hwang, Maji, Shkredov and Ye", "Any fixed fraction, for nearly all choices of places on very long clocks"],
              ["2026, manuscripts", "Zhang, Wang and Kong; separately, note 96", "Any fixed fraction"],
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "If only two shares are needed, Eve still tells 0 from 128 almost every time.",
                "In bytes it can get worse. For some choices of group and threshold, Guruswami and Wootters showed that such answers reveal the whole secret.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="When the rule is a list">
        <Text>Real rules are often messier than a number. The director may open the safe alone, or two managers from different departments. That is a list of groups. Every such list can be turned into shares, but how long the shares must be is one of the open questions of this field.</Text>
        <Text>Here is a small one to take apart. Nine friends each stand for a square of a tic-tac-toe board, and eight friends for a line. A square and a line through it open the secret together, and a group without such a pair learns nothing. The secret is a single bit, and the shares are made with coin tosses. Press a line and a square.</Text>
        <Board />
        <Fold title="How it works" hint="a pad for every line">
          <Text>The dealer tosses a coin for every line and gives it to that line. A square gets one bit for every line through it: the secret XOR that line's coin. That is a one-time pad, a fresh one for each line (Notes 2). The squares hold 24 bits and the lines 8, which makes 32 bits to share a single one.</Text>
          <Fold title="Technical detail" level={2} hint="how long can shares get?">
            <Text>Say that 99 people share a secret of a single bit. The rule decides how long the shares get.</Text>
            <Table columns={["Rule", "Bits in a share"]} rows={[
              ["Any three of them", "7, with Shamir's curve on a clock with 101 hours"],
              ["Any list at all, with a recipe from 2026", "At most 2⁴⁹ + 1, about 70 terabytes"],
              ["One list from 2026, whatever the recipe", "At least 17, for someone in the group"],
            ]} />
            <Text>The recipe is by Oded Nir, the stubborn list by Christopher Williamson. What the worst list for 99 people needs lies somewhere between the two, and nobody knows where.</Text>
            <Fold title="Edge cases" level={3}>
              <Text>A list has to make sense: if a group may open the secret, any larger group that contains it may too.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Two of the crypto-notes, both from December 2026, take up these questions. Note 96 claims that on a prime clock the leak fades for every threshold that is a fixed part of the group, if the group is large enough. Note 118 claims that some lists need longer shares than the usual method of proof could ever show.</Text>
        <Trust>The theorems of both have proofs that were checked by Lean, a program that goes through mathematics line by line, with nothing assumed. An outsider ran the checker on both again, and they passed; that does not show whether the statements say what the text says. We found no review of either by other experts up to 23 Dec 2026.</Trust>
        <Fold title="A leak from every share" hint="note 96">
          <Text>Pick a fraction, say one third of the group, as the threshold. If the group is large enough, one answer from every share helps Eve almost nothing. The note bounds her lead by 64% of 64% of 64% and so on, once for every friend in the threshold. Zhang, Wang and Kong have a manuscript with the same main result. The note says that its own proof was found independently.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>All the sums that rebuild the secret follow one strict pattern, known as a Reed-Solomon code. Results of 2026 show that one set of questions can serve only a few of them. The note then shows that only their relatives could help Eve further: sums of squares, of cubes and so on. The same count limits those too.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It says nothing about a real system, and the note says so itself. Its proof needs more friends than 2 raised to the power 2⁴⁵⁰, a number with about 10¹³⁵ digits.",
                "For a threshold of one third and a few thousand friends, the note calls the question open.",
                "It covers Shamir's scheme. For some similar schemes, the note says, the claim is false.",
                "It does not say that tools which share bytes are broken, or that a prime clock makes a leaking chip safe.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(96)]} />
        </Fold>
        <Fold title="Lists that need long shares" hint="note 118">
          <Text>The usual method of proof adds up simple laws about information. In 1994 László Csirmaz showed that it can never prove a need for more than n bits in a share, when n people share one bit. Note 118 claims lists for which the average share must be longer than that. So it had to find another method.</Text>
          <Text>For lists like the board it claims that all shares together need at least one secret's length for every pair of a point and a line through it. That makes 24 bits here, and the recipe above uses 32.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Coin tosses decide which groups are on the list, so the list is one long random table. Shares that are too short could be used to write that table down in less space than it takes. A random table cannot be shortened like that.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "For lists in general the gain is tiny. By the note's own count it shows only when the number of people has millions of digits. For lists made of pairs, like the board, the note claims a bigger step.",
                "It gives no better recipe, and the length that is really needed may still be far greater.",
                "It does not touch rules like any three of six. Shamir's shares stay short.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(118)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people behind the curve, the leaks and the lists.</Text>
        <People people={PEOPLE} />
        <Fold title="Eleven scientists and a cabinet" hint="the puzzle that opens Shamir's paper">
          <Text>Shamir's paper starts with a puzzle from a textbook of 1968. Eleven scientists want to lock up their documents so that the cabinet opens only when six or more of them are there. With ordinary padlocks they need 462 locks, and each scientist has to carry 252 keys. With a curve, each of them carries one number.</Text>
          <Fold title="Where 462 and 252 come from" level={2}>
            <Text>Any five scientists must be stopped by at least one lock that none of them can open. There are 462 ways to choose five out of eleven. Two different groups of five are at least six people together, and six must be able to open everything. So no two groups can share a lock. Each scientist needs the keys to the locks made against five others, and there are 252 of those.</Text>
          </Fold>
        </Fold>
        <Fold title="Three magnetic cards" hint="what Shamir had in mind in 1979">
          <Text>The same paper describes a company that signs its checks digitally. Each executive has a magnetic card with a share of the signing key. A device takes any three cards, puts the key together, signs and destroys its copy. Under "Three things that look alike" that is the one in the middle: for a moment, the key is whole.</Text>
        </Fold>
        <Fold title="Two answers in one year" hint="curves and planes">
          <Text>Shamir's paper came out in November 1979. George Blakley had presented another scheme that June, and hid the secret in a point of space, with flat planes through it as shares. Think of a corner of a room: two walls and the floor meet in one point, while two walls alone leave a whole line.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "You can split a secret so that any three of six people rebuild it and any two know nothing, however fast their computers are.",
          "The cards of an HSM are something else: there the key stays whole in the box, and people unlock it.",
          "One well-chosen bit from enough shares can give away part of the secret if the shares are bytes. On a clock with a prime number of hours such a leak gets weaker with every share that is needed.",
          "Note 96 claims that this works for any threshold that is a fixed part of the group, but only in groups far larger than anything real.",
          "If the rule is a list, shares can get long. Note 118 claims that some lists need more than anyone could prove before.",
          "Nothing here changes what you do with certificates or HSMs.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 9 · HSMs (backup, quorum, high availability and the cloud)", href: "#/lesson/9?s=backup-quorum-high-availability-and-the-cloud" },
          { title: "CS 9 · HSMs (offline roots and key ceremonies)", href: "#/lesson/9?s=protecting-ca-keys-offline-roots-and-key-ceremonies" },
          { title: "Notes 2 · Keys, hashes and one-way streets", href: "#/lesson/23" },
          { title: "Notes 16 · One signature, many signers", href: "#/lesson/37" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers, the products and the people">
          <LinkCards links={[
            noteCard(96), noteCard(118),
            { title: "How to Share a Secret (Shamir, 1979)", site: "MIT", href: "https://web.mit.edu/6.857/OldStuff/Fall03/ref/Shamir-HowToShareASecret.pdf" },
            { title: "Shamir's secret sharing", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Shamir%27s_secret_sharing" },
            { title: "Secret shares that leak (Benhamouda, Degwekar, Ishai and Rabin)", site: "IACR ePrint", href: "https://eprint.iacr.org/2019/653" },
            { title: "Repairing Reed-Solomon Codes (Guruswami and Wootters)", site: "arXiv", href: "https://arxiv.org/abs/1509.04764" },
            { title: "The threshold at 66.8% (Kasser, TCC 2024), as cited by Nguyen", site: "arXiv", href: "https://arxiv.org/abs/2610.17711" },
            { title: "Just under one half (Sun and Wootters)", site: "arXiv", href: "https://arxiv.org/abs/2610.12357" },
            { title: "Just under one half (Nguyen)", site: "arXiv", href: "https://arxiv.org/abs/2610.17711" },
            { title: "The threshold at 48.9% (Zhang, Wang and Kong)", site: "arXiv", href: "https://arxiv.org/abs/2611.12325" },
            { title: "Nearly all places, very long clocks (Hwang, Maji, Shkredov and Ye)", site: "Purdue University", href: "https://www.cs.purdue.edu/homes/hmaji/papers/HMSY26.pdf" },
            { title: "The Size of a Share Must Be Large (Csirmaz)", site: "University of Maryland", href: "https://www.cs.umd.edu/users/gasarch/TOPICS/secretsharing/sizelarge.pdf" },
            { title: "Secret Sharing at the Shannon Ceiling (Williamson)", site: "arXiv", href: "https://arxiv.org/abs/2608.17047" },
            { title: "The best recipe for any list (Nir)", site: "IACR ePrint", href: "https://eprint.iacr.org/2026/1667" },
            { title: "The Lean checks of the notes, run again by an outsider", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Luna HSMs: M of N secret sharing", site: "Thales", href: "https://thalesdocs.com/gphsm/luna/7/docs/network/Content/sdk/extensions/mofn_secret_sharing.htm" },
            { title: "nShield HSMs: access control", site: "Entrust", href: "https://nshielddocs.entrust.com/security-world-docs/v13.3/security-manual/access-control.html" },
            { title: "AWS CloudHSM: quorum authentication", site: "AWS", href: "https://docs.aws.amazon.com/cloudhsm/latest/userguide/key-quorum-auth-chsm-cli.html" },
            { title: "How the root of the DNS is signed, 9th edition", site: "IANA", href: "https://www.iana.org/dnssec/procedures/ksk-operator/ksk-dps-20261007.html" },
            { title: "HashiCorp Vault: seal and unseal", site: "HashiCorp", href: "https://developer.hashicorp.com/vault/docs/concepts/seal" },
            { title: "SLIP-39: Shamir's secret sharing for backups", site: "GitHub", href: "https://github.com/satoshilabs/slips/blob/master/slip-0039.md" },
            { title: "George Blakley", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/George_Blakley" },
            { title: "Fabrice Benhamouda", site: "own page", href: "https://www.normalesup.org/~fbenhamo/" },
            { title: "Yuval Ishai", site: "Simons Institute", href: "https://simons.berkeley.edu/people/yuval-ishai" },
            { title: "Tal Rabin", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Tal_Rabin" },
            { title: "Mary Wootters", site: "own page", href: "https://sites.google.com/site/marywootters/" },
            { title: "László Csirmaz", site: "Rényi Institute", href: "https://www.renyi.hu/~csirmaz/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
