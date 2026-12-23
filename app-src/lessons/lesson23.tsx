// Lesson 23 in the code; Notes 2 on screen. The words that every other Notes lesson uses: key, fingerprint, one-way
// street, trapdoor, and what "hard" means. No note stands behind this lesson; its sources are listed at the end.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, Input, BulletList, LinkCards, Bars, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
import { EvenBars, Legend, People, Reading, num, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { sha256 } from "../kit/sums";

export const PEOPLE: Person[] = [
  { name: "Claude Shannon (1916 to 2001)", known: "Founder of information theory. Proved that a one-time pad cannot be broken, published in 1949", here: "Showed that a lock can be perfect, and what it costs" },
  { name: "Auguste Kerckhoffs (1835 to 1903)", known: "Dutch linguist and cryptographer. Wrote the rule of 1883: a cipher must stay safe when everything but the key is known", here: "Why every recipe in this lesson is public" },
  { name: "Whitfield Diffie", known: "Co-inventor of public-key cryptography: the Diffie-Hellman key exchange, published in 1976", here: "Described locks with two keys and named the trapdoor, both with Hellman" },
  { name: "Martin Hellman", known: "Co-inventor of public-key cryptography: the Diffie-Hellman key exchange, published in 1976", here: "The same idea and the same word, with Diffie" },
  { name: "Ron Rivest", known: "Professor at MIT. The R in RSA, the public-key method of 1977", here: "The lock with two primes that you can try here" },
  { name: "Adi Shamir", known: "Israeli cryptographer. The S in RSA, and the inventor of Shamir's secret sharing (1979)", here: "The same lock" },
  { name: "Leonard Adleman", known: "American computer scientist. The A in RSA, the public-key method of 1977", here: "The same lock" },
  { name: "Joan Daemen", known: "Belgian cryptographer. Co-designer of AES, with Rijmen, and of the hash function behind SHA-3", here: "AES, the cipher that stretches a short key" },
  { name: "Vincent Rijmen", known: "Belgian cryptographer. Co-designer of AES, with Daemen", here: "The same cipher" },
];

export const TERMS: Term[] = [
  ["XOR", "Compares two bits: 0 if they are equal, 1 if they differ. Doing it twice with the same bit changes nothing."],
  ["Cipher", "A recipe that scrambles a message with a key, and unscrambles it with the same key."],
  ["One-time pad", "A random key as long as the message, used once. It cannot be broken, but both sides need the key beforehand."],
  ["Hash function", "A public recipe that turns any input into a short fingerprint. Nobody has published a way to run it backwards."],
  ["One-way function", "Easy to compute, hard to undo."],
  ["128-bit security", "The best attack known takes about 2¹²⁸ steps."],
  ["Public-key encryption", "Anyone can lock a message with the public key. Only the matching private key unlocks it."],
  ["Trapdoor", "A piece of secret knowledge that makes a one-way function easy to undo."],
  ["Digital signature", "Made with a private key. Anyone can check it with the public key."],
  ["Assumption", "What a proof takes for granted, such as that a certain problem is hard."],
  ["Reduction", "A proof of the form: whoever breaks this scheme could also solve that hard problem."],
  ["Logic gate", "The smallest step of a chip: one or two bits in, one bit out."],
  ["Circuit", "A fixed network of logic gates. Its size is the number of gates."],
  ["Query", "One use of a function as a sealed box: send an input, get the answer."],
];

/* ---------- One key for both sides: real bits, really flipped ---------- */
const bytesOf = (word: string) => Array.from(word, ch => ch.charCodeAt(0));
const fourLetters = (s: string) => s.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 4);
const FIRST_KEY = [109, 34, 199, 88];
const PAD: { id: string; label: string; detail: string }[] = [
  { id: "lock", label: "Lock", detail: "Each letter is eight bits. Where the key has a 1, the bit flips. Where it has a 0, the bit stays. What comes out looks like noise." },
  { id: "open", label: "Unlock", detail: "The same key flips the same bits once more, and flipping twice brings every bit back. So both sides need the same key." },
  { id: "eve", label: "Eve guesses", detail: "Eve has only the locked bits. For every word she can think of, there is a key that turns them into exactly that word. All keys are equally likely, so she learns nothing except the length." },
];

function PadLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [view, setView] = useState("lock");
  const [word, setWord] = useState({ typed: "COLD", good: "COLD" });
  const [guess, setGuess] = useState({ typed: "GOLD", good: "GOLD" });
  const [key, setKey] = useState(FIRST_KEY);
  const type = (set: (v: { typed: string; good: string }) => void, was: string) => (s: string) => { const c = fourLetters(s); set({ typed: c, good: c.length === 4 ? c : was }); };
  const cat = t.dataviz.categorical, k = Math.max(0, PAD.findIndex(p => p.id === view));
  const plain = bytesOf(word.good), locked = plain.map((b, i) => b ^ key[i]), other = bytesOf(guess.good), fits = locked.map((b, i) => b ^ other[i]);
  const rows: { name: string; bytes: number[]; letters?: string; color: string }[] =
    view === "lock" ? [{ name: "Your word", bytes: plain, letters: word.good, color: cat[0] }, { name: "The key", bytes: key, color: cat[1] }, { name: "Locked", bytes: locked, color: cat[2] }]
    : view === "open" ? [{ name: "Locked", bytes: locked, color: cat[2] }, { name: "The same key", bytes: key, color: cat[1] }, { name: "Your word again", bytes: plain, letters: word.good, color: cat[0] }]
    : [{ name: "Locked", bytes: locked, color: cat[2] }, { name: "A key that fits", bytes: fits, color: cat[1] }, { name: "Eve's word", bytes: other, letters: guess.good, color: cat[0] }];
  const per = tight ? 2 : 4, nameW = tight ? 0 : 128, gap = tight ? 10 : 16, cell = Math.min(27, (W - nameW - gap * (per - 1)) / (per * 8));
  const rowH = cell + (tight ? 28 : 30), blockH = rows.length * rowH + (tight ? 14 : 0), blocks = 4 / per, H = blocks * blockH - (tight ? 14 : 0);
  return (
    <div ref={box}>
      <Segmented options={PAD.map(p => ({ value: p.id, label: p.label }))} value={view} onChange={setView} />
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", margin: "14px 0" }}>
        <div style={{ flex: "1 1 150px", maxWidth: 260 }}>{view === "eve"
          ? <Input label="Eve's guess, four letters" value={guess.typed} onChange={type(setGuess, guess.good)} placeholder={guess.good} />
          : <Input label="Your word, four letters" value={word.typed} onChange={type(setWord, word.good)} placeholder={word.good} />}</div>
        <Button label="New key" onClick={() => setKey(Array.from(crypto.getRandomValues(new Uint8Array(4))))} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={rows.map(r => `${r.name}: ${r.letters ? r.letters + ", " : ""}${r.bytes.map(b => b.toString(2).padStart(8, "0")).join(" ")}`).join(". ")}>
        {Array.from({ length: blocks }, (_, b) => rows.map((r, j) => {
          const y = b * blockH + j * rowH;
          return (
            <g key={`${b}-${j}`} fontFamily={t.font.family}>
              {tight ? <text x={0} y={y + 16} fontSize={13} fill={t.text.secondary}>{r.name.replace(" again", "")}</text> : <text x={0} y={y + 24 + cell / 2 + 5} fontSize={15} fontWeight={600} fill={t.text.primary}>{r.name}</text>}
              {r.bytes.slice(b * per, (b + 1) * per).map((byte, i) => {
                const x = nameW + i * (8 * cell + gap);
                return (
                  <g key={i}>
                    {r.letters && <text x={x + (tight ? 7.5 : 4) * cell} y={y + 17} textAnchor="middle" fontSize={17} fontWeight={650} fill={t.text.primary}>{r.letters[b * per + i]}</text>}
                    {Array.from({ length: 8 }, (_, n) => {
                      const one = (byte >> (7 - n)) & 1;
                      return <g key={n}><rect x={x + n * cell + 1} y={y + 24} width={cell - 2} height={cell - 2} rx={4} fill={one ? r.color : t.fill.secondary} style={{ transition: "fill .3s" }} /><text x={x + n * cell + cell / 2} y={y + 24 + cell / 2 + 4} textAnchor="middle" fontSize={cell > 22 ? 14 : 12} fontWeight={one ? 650 : 400} fontFamily={t.font.mono} fill={one ? "#0D0D0D" : t.text.secondary}>{one}</text></g>;
                    })}
                  </g>
                );
              })}
            </g>
          );
        }))}
      </svg>
      <StableCaption index={k} items={PAD.map(p => <><b>{p.label}.</b> {p.detail}</>)} />
    </div>
  );
}

/* ---------- Fingerprints: forward is one step, backward is trying ---------- */
const HUNT = [1, 2, 3, 4];

function FingerprintHunt() {
  const t = useGrokTheme();
  const { box, tight } = useRoom();
  const [word, setWord] = useState("coffee");
  const [zeros, setZeros] = useState(2);
  const [now, setNow] = useState({ at: 0, on: false });
  const [found, setFound] = useState<Record<number, number>>({});
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const stop = () => { cancelAnimationFrame(raf.current); setNow({ at: 0, on: false }); };
  const go = () => {
    cancelAnimationFrame(raf.current);
    const want = "0".repeat(zeros), mean = 16 ** zeros, start = performance.now();
    let at = 0;
    const tick = (time: number) => {
      // slow enough to watch when a few tries will do, and as fast as the browser can when there are many
      const due = zeros === 4 ? Infinity : Math.ceil((Math.max(0, time - start) / 1300) * mean), until = performance.now() + 12;
      let hit = false;
      while (!hit && at < due && performance.now() < until) { at++; hit = sha256(`${word} ${at}`).startsWith(want); }
      setNow({ at, on: !hit });
      if (hit) setFound(f => ({ ...f, [zeros]: at })); else raf.current = requestAnimationFrame(tick);
    };
    setNow({ at: 0, on: true });
    raf.current = requestAnimationFrame(tick);
  };
  const at = now.on ? now.at : now.at || found[zeros] || 0, print = sha256(at ? `${word} ${at}` : word), done = !now.on && !!found[zeros];
  const lead = done ? zeros : print.match(/^0*/)![0].length, name = (z: number) => (z === 1 ? "1 zero" : `${z} zeros`);
  return (
    <div ref={box}>
      <Segmented options={HUNT.map(z => ({ value: String(z), label: tight && z > 1 ? String(z) : name(z) }))} value={String(zeros)} onChange={v => { stop(); setZeros(Number(v)); }} />
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginTop: 14 }}>
        <div style={{ flex: "1 1 150px", maxWidth: 260 }}><Input label="Any word" value={word} onChange={v => { stop(); setFound({}); setWord(v.slice(0, 24)); }} placeholder="Type any word" /></div>
        <Button label={now.on ? "Searching" : "Search"} variant="primary" disabled={now.on} onClick={go} />
      </div>
      <div style={{ margin: "14px 0 0", padding: 14, borderRadius: 12, background: t.bg.subtle, fontFamily: t.font.mono, fontSize: tight ? 13 : 15, lineHeight: "24px", overflowWrap: "anywhere" }}>
        <div style={{ color: t.text.secondary }}>in: <span style={{ color: t.text.primary, fontWeight: 650 }}>{at ? `${word} ${at}` : word || "(nothing)"}</span></div>
        <div style={{ color: t.text.secondary }}>out: <span style={{ color: done ? t.text.success : t.text.primary, fontWeight: 700 }}>{print.slice(0, lead)}</span><span style={{ color: t.text.primary }}>{print.slice(lead)}</span></div>
      </div>
      <StableCaption index={now.on ? 1 : done ? 2 : 0} items={[
        <><b>Forward is one step.</b> A word goes in, and its SHA-256 fingerprint comes out. The way back is a hunt: press Search to find any input whose fingerprint starts with {name(zeros)}.</>,
        <><b>Your browser is trying.</b> It puts one number after another behind the word{now.on ? `: ${num(now.at)} so far` : ""}. Nobody has published a better way for today's computers.</>,
        <><b>{found[zeros] ? `Found after ${num(found[zeros])} ${found[zeros] === 1 ? "try" : "tries"}.` : "Found."}</b> The average is {num(16 ** zeros)} tries. Checking the answer takes one step. Finding it takes the whole search.</>,
      ]} />
      <div style={{ marginTop: 12 }}><EvenBars emphasis={zeros - 1} bars={HUNT.map(z => ({ label: `Starts with ${name(z)}`, value: found[z] || 0, display: found[z] ? `${num(found[z])} ${found[z] === 1 ? "try" : "tries"}` : `about ${num(16 ** z)}` }))} /></div>
    </div>
  );
}

/* ---------- What two to the power of n means ---------- */
const UP = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => String(n).split("").map(d => UP[Number(d)]).join("");
const YEAR = 31557600;
/** A count in words: exact while it is short enough to read, then as a power of ten. */
const count = (x: number) => { if (x < 2 ** 41) return num(x); const e = Math.floor(Math.log10(x)); return `${(x / 10 ** e).toFixed(1)} × 10${sup(e)}`; };
const round = (x: number) => (x < 10 && x % 1 ? x.toFixed(1).replace(/\.0$/, "") : num(Math.round(x)));
function time(s: number): string {
  if (s < 1e-6) return "under a millionth of a second";
  const parts = (x: number, name: string) => `${round(x)} ${name}${round(x) === "1" ? "" : "s"} of a second`;
  if (s < 1e-3) return parts(s * 1e6, "millionth");
  if (s < 1) return parts(s * 1e3, "thousandth");
  if (s < 100) return `${round(s)} seconds`;
  if (s < 6000) return `${round(s / 60)} minutes`;
  if (s < 172800) return `${round(s / 3600)} hours`;
  if (s < YEAR) return `${round(s / 86400)} days`;
  let y = s / YEAR, words = "years";
  if (y >= 1e30) return `a ${Math.floor(Math.log10(y)) + 1}-digit number of years`;
  while (y >= 1e12) { y /= 1e12; words = `trillion ${words}`; }
  for (const [size, name] of [[1e9, "billion"], [1e6, "million"], [1e4, "thousand"]] as [number, string][]) if (y >= size) { y /= size === 1e4 ? 1e3 : size; words = `${name} ${words}`; }
  return `${round(y)} ${words}`;
}
const LENGTHS: { n: number; label: string; detail: string }[] = [
  { n: 4, label: "4 bits", detail: "Each square is one key, and one of them is the right one. Four bits make 16 keys. Press One bit more and watch the squares double." },
  { n: 10, label: "10 bits", detail: "Ten doublings make 1,024 keys. A computer tries them before you have let go of the button." },
  { n: 40, label: "40 bits", detail: "Every square now stands for about a billion keys. One computer still gets through all of them in a coffee break." },
  { n: 56, label: "56 bits", detail: "This was the key length of DES, the standard cipher from 1977. In 1998 a machine built for the job found such a key in 56 hours." },
  { n: 64, label: "64 bits", detail: "One computer would need centuries. A million computers would need an afternoon. That is not enough to feel safe." },
  { n: 128, label: "128 bits", detail: "This is AES-128. The universe is about 14 billion years old, so even a million computers would not get anywhere." },
  { n: 256, label: "256 bits", detail: "This is AES-256. It is not twice as much work as 128 bits. It is that work again for every single one of the 2¹²⁸ keys." },
];

function KeyCount() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [n, setN] = useState(4);
  const cat = t.dataviz.categorical, cols = tight ? 32 : 64, c = W / cols, rowsN = 1024 / cols, keys = 2 ** n, shown = Math.min(1024, keys), right = Math.floor(shown * 0.618);
  const at = LENGTHS.findIndex(l => l.n === n);
  return (
    <div ref={box}>
      <Segmented options={LENGTHS.map(l => ({ value: String(l.n), label: tight ? String(l.n) : l.label }))} value={String(n)} onChange={v => setN(Number(v))} />
      <svg viewBox={`0 0 ${W} ${rowsN * c}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`${num(shown)} squares for ${count(keys)} keys. One of them is the right key.`}>
        {Array.from({ length: 1024 }, (_, i) => <rect key={i} x={(i % cols) * c + 1} y={Math.floor(i / cols) * c + 1} width={c - 2} height={c - 2} rx={2} fill={i === right ? cat[1] : i < shown ? cat[0] : t.fill.secondary} style={{ transition: "fill .4s" }} />)}
      </svg>
      <Legend items={[{ color: cat[0], text: n <= 10 ? "one square is one key" : `one square stands for 2${sup(n - 10)} keys` }, { color: cat[1], text: n <= 10 ? "the right key" : "the right key is somewhere in here" }]} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0 16px" }}>
        <Button label="One bit more" variant="primary" disabled={n >= 256} onClick={() => setN(n + 1)} />
        <Button label="One bit less" disabled={n <= 1} onClick={() => setN(n - 1)} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(250px, 100%), 1fr))", gap: 16 }}>
        <Reading label={`Keys of ${n} ${n === 1 ? "bit" : "bits"}: 2${sup(n)}`} value={count(keys)} style={{ minHeight: 62 }} />
        <Reading label="One computer, a billion tries a second" value={time(keys / 1e9)} style={{ minHeight: tight ? 88 : 62 }} />
        <Reading label="A million such computers" value={time(keys / 1e15)} style={{ minHeight: tight ? 88 : 62 }} />
      </div>
      <StableCaption index={at < 0 ? LENGTHS.length : at} items={[
        ...LENGTHS.map(l => <><b>{l.label}.</b> {l.detail}</>),
        <><b>{n} {n === 1 ? "bit" : "bits"}.</b> Every bit you add doubles the number of keys, and so the time to try them all. Every bit you take away halves it.</>,
      ]} />
    </div>
  );
}

/* ---------- A lock with a trapdoor: RSA with very small numbers ---------- */
/** The worked example of the encyclopedia page on RSA: 53 × 61 = 3233. */
const RSA = { n: 3233, e: 17, d: 413 };
/** b multiplied by itself e times, keeping only the remainder; and the number of multiplications that took. */
function power(b: number, e: number) {
  const bits = e.toString(2);
  let v = b % RSA.n, steps = 0;
  for (const bit of bits.slice(1)) { v = (v * v) % RSA.n; steps++; if (bit === "1") { v = (v * b) % RSA.n; steps++; } }
  return { v, steps };
}
const LOCK_STEPS = power(2, RSA.e).steps, OPEN_STEPS = power(2, RSA.d).steps;

function TrapdoorLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [typed, setTyped] = useState("1234");
  const [way, setWay] = useState<"" | "try" | "key" | "split">("");
  const [p, setP] = useState(0);
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  const m = Math.min(RSA.n - 1, Number(typed.replace(/\D/g, "")) || 0), locked = power(m, RSA.e).v;
  // the honest way back without a key: lock 0, 1, 2 and so on until the locked number turns up
  let tries = 1; while (power(tries - 1, RSA.e).v !== locked) tries++;
  let split = 2; while (RSA.n % split) split++;
  const go = (w: "try" | "key" | "split") => {
    cancelAnimationFrame(raf.current); setWay(w); setP(0);
    const start = performance.now(), ms = w === "key" ? 700 : 1900;
    const tick = (now: number) => { const x = Math.min(1, Math.max(0, now - start) / ms); setP(x); if (x < 1) raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
  };
  const reset = (v: string) => { cancelAnimationFrame(raf.current); setWay(""); setP(0); setTyped(v); };
  const cat = t.dataviz.categorical, done = p >= 1, bw = tight ? 84 : 190, H = tight ? 196 : 214, xl = bw + 8, xr = W - bw - 8, mid = W / 2, lanes = [tight ? 44 : 50, tight ? 106 : 116, tight ? 168 : 182];
  const doneBy = (w: string) => way === w && done, open = way !== "" && way !== "split" && done;
  const dot = way === "try" ? lanes[1] : lanes[2];
  const words = tight ? ["lock: easy", "undo: try them all", "trapdoor: easy"] : [`lock with the public key: ${LOCK_STEPS} multiplications`, "undo without a key: try them all", `through the trapdoor: ${OPEN_STEPS} multiplications`];
  const arrow = (y: number, right: boolean, color: string, wide: number, dash?: string) => <g stroke={color} strokeWidth={wide} strokeLinecap="round" strokeLinejoin="round" fill="none" style={{ transition: "stroke .3s" }}><line x1={xl + 4} x2={xr - 4} y1={y} y2={y} strokeDasharray={dash} /><path d={right ? `M${xr - 14},${y - 8} L${xr - 4},${y} L${xr - 14},${y + 8}` : `M${xl + 14},${y - 8} L${xl + 4},${y} L${xl + 14},${y + 8}`} /></g>;
  return (
    <div ref={box}>
      <div style={{ maxWidth: 260 }}><Input label="Your secret number, 0 to 3232" value={typed} onChange={reset} placeholder="1234" /></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Your number ${m} becomes ${locked} with the public key. Back again leads a slow way, trying every number, and a quick one, through the trapdoor.`}>
        {[{ x: 2, a: tight ? "Secret" : "Your number", v: m, on: way === "" || open }, { x: W - bw - 2, a: "Locked", v: locked, on: true }].map((b, i) => (
          <g key={b.a} fontFamily={t.font.family}>
            <rect x={b.x} y={4} width={bw} height={H - 8} rx={14} fill={i === 0 && open ? t.fill.successSubtle : t.fill.secondary} stroke={i === 0 ? cat[0] : cat[2]} strokeWidth={2} />
            <text x={b.x + bw / 2} y={H / 2 - 14} textAnchor="middle" fontSize={tight ? 13 : 15} fill={t.text.secondary}>{b.a}</text>
            <text x={b.x + bw / 2} y={H / 2 + 18} textAnchor="middle" fontSize={tight ? 24 : 34} fontWeight={650} fill={t.text.primary}>{b.v}</text>
          </g>
        ))}
        {arrow(lanes[0], true, cat[0], tight ? 4 : 6)}
        {arrow(lanes[1], false, way === "try" ? t.text.danger : t.border.strong, tight ? 2.5 : 3, "3 9")}
        {arrow(lanes[2], false, way === "key" ? t.text.success : t.border.strong, tight ? 4 : 6)}
        {words.map((s, i) => <text key={i} x={mid} y={lanes[i] - (tight ? 13 : 15)} textAnchor="middle" fontSize={tight ? 13 : 15} fontWeight={(i === 1 && way === "try") || (i === 2 && way === "key") ? 650 : 450} fill={t.text.primary} fontFamily={t.font.family}>{s}</text>)}
        {(way === "try" || way === "key") && !done && <circle cx={xr - 12 - p * (xr - xl - 24)} cy={dot} r={tight ? 7 : 9} fill={way === "try" ? t.text.danger : t.text.success} />}
      </svg>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0 0" }}>
        <Button label="Try every number" variant={way === "" ? "primary" : undefined} onClick={() => go("try")} />
        <Button label="Use the private key" variant={way === "try" ? "primary" : undefined} onClick={() => go("key")} />
        <Button label="Look for the trapdoor" variant={way === "key" ? "primary" : undefined} onClick={() => go("split")} />
      </div>
      <StableCaption index={way === "" ? 0 : way === "try" ? (done ? 2 : 1) : way === "key" ? 3 : done ? 5 : 4} items={[
        <><b>Locked as you type.</b> The public key is the pair 17 and 3233, and anyone may use it. Now go back from {locked} to your number, without peeking.</>,
        <><b>Trying.</b> Eve locks 0, 1, 2 and so on until one of them gives {locked}. She is at {num(Math.max(1, Math.round(p * tries)) - 1)}.</>,
        <><b>Found after {num(tries)} {tries === 1 ? "try" : "tries"}.</b> That works because the numbers are tiny. With a real key there are more numbers to try than there are atoms in the visible universe.</>,
        <><b>Open.</b> The private key is 413. The same kind of sum turns {locked} back into {m} at once, whatever the number was.</>,
        <><b>Splitting 3233.</b> The trapdoor is hidden in the public key. Eve divides by 2, 3, 4 and so on until nothing is left over. She is at {num(2 + Math.round(p * (split - 2)))}.</>,
        <><b>There it is: 3233 = {split} × {RSA.n / split}.</b> It took {split - 1} divisions. Whoever has the two primes can work out the private key. Real keys are attacked by splitting the number too, with far better methods than this. On today's computers even the best one published is far too slow.</>,
      ]} />
      <div style={{ marginTop: 12 }}><EvenBars emphasis={2} bars={[
        { label: "Lock with the public key", value: LOCK_STEPS, display: `${LOCK_STEPS} multiplications` },
        { label: "Open with the private key", value: OPEN_STEPS, display: `${OPEN_STEPS} multiplications` },
        { label: "Open by trying", value: doneBy("try") ? tries * LOCK_STEPS : 0, display: doneBy("try") ? `${num(tries * LOCK_STEPS)} multiplications` : "press Try every number" },
      ]} /></div>
    </div>
  );
}

/* ---------- What a proof of safety looks like: a breaker inside a solver ---------- */
const REDUCE: { label: string; detail: string }[] = [
  { label: "The claim", detail: "Somebody has built a new lock. They say: it is safe, as long as a certain well-known problem is hard. How can they prove that?" },
  { label: "Imagine a breaker", detail: "Suppose there were a machine that opens the lock without the key. Nobody has to know how it works. A locked message goes in, and the message comes out." },
  { label: "Build a solver around it", detail: "Take the hard problem and dress it up as a locked message. The machine cannot tell the difference and opens it. From what comes out, read off the answer to the hard problem." },
  { label: "So there is no such machine", detail: "With the breaker, the hard problem would be easy. If the problem really is hard, the breaker cannot exist. This detour is called a reduction, and most proofs in the notes that begin with an 'if' are of this kind." },
];

function ReductionSteps() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(REDUCE.length, 9);
  const names = k === 0 ? ["", "", "The new lock", "", ""] : k === 1 ? ["", "locked message", "The breaker", "the message", ""] : ["hard problem", "dress it up", "The breaker", "read it off", "its solution"];
  const H = tight ? 324 : 190, gap = (W - 152) / 4, big = tight ? { w: 170, h: 62 } : { w: Math.min(190, gap * 0.84), h: 84 }, small = tight ? { w: 150, h: 40 } : { w: Math.min(138, gap * 0.74), h: 50 };
  const at = (i: number) => (tight ? { x: W / 2, y: [16, 96, 168, 240, 308][i] } : { x: 76 + i * gap, y: 100 });
  const cat = t.dataviz.categorical, ease = "opacity .5s";
  const a1 = at(1), a3 = at(3), frame = tight ? { x: W / 2 - 124, y: a1.y - 48, w: 248, h: a3.y - a1.y + 80 } : { x: a1.x - small.w / 2 - 18, y: 22, w: a3.x - a1.x + small.w + 36, h: 154 };
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label="A machine that breaks the new lock, placed inside a larger machine that would solve a hard problem">
        <g opacity={k >= 2 ? 1 : 0} style={{ transition: ease }}>
          <rect x={frame.x} y={frame.y} width={frame.w} height={frame.h} rx={18} fill={k === 3 ? t.fill.dangerSubtle : t.fill.accentSubtle} stroke={k === 3 ? t.text.danger : t.text.accent} strokeWidth={2} strokeDasharray={k === 3 ? "7 6" : undefined} />
          <text x={frame.x + 16} y={frame.y + 20} fontSize={tight ? 13 : 14} fontWeight={650} fill={k === 3 ? t.text.danger : t.text.accent} fontFamily={t.font.family}>{k < 3 ? "The solver" : tight ? "No such solver" : "A solver nobody can build"}</text>
        </g>
        {[0, 1, 2, 3].map(i => {
          const p = at(i), q = at(i + 1), on = k >= 2 || (k === 1 && (i === 1 || i === 2));
          const half = (j: number) => (tight ? (j === 2 ? big.h : small.h) / 2 : (j === 2 ? big.w : small.w) / 2);
          const s = tight ? { x1: p.x, y1: p.y + (i === 0 ? 10 : half(i)), x2: p.x, y2: q.y - (i === 3 ? 14 : half(i + 1)) - 3 } : { x1: p.x + (i === 0 ? 52 : half(i)), y1: p.y, x2: q.x - (i === 3 ? 48 : half(i + 1)) - 4, y2: p.y };
          return <g key={i} opacity={on ? 1 : 0} style={{ transition: ease }} stroke={t.text.secondary} strokeWidth={2} fill="none" strokeLinecap="round" strokeLinejoin="round"><line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} /><path d={tight ? `M${s.x2 - 5},${s.y2 - 6} L${s.x2},${s.y2} L${s.x2 + 5},${s.y2 - 6}` : `M${s.x2 - 7},${s.y2 - 5} L${s.x2},${s.y2} L${s.x2 - 7},${s.y2 + 5}`} /></g>;
        })}
        {names.map((name, i) => {
          const p = at(i), main = i === 2, s = main ? big : small, boxed = main || (k >= 2 && (i === 1 || i === 3));
          return (
            <g key={i} opacity={name ? 1 : 0} style={{ transition: ease }} fontFamily={t.font.family}>
              {boxed && <rect x={p.x - s.w / 2} y={p.y - s.h / 2} width={s.w} height={s.h} rx={12} fill={main ? (k === 0 ? cat[2] : cat[1]) : t.bg.base} stroke={main ? "none" : t.border.strong} strokeWidth={1.5} />}
              <text x={p.x} y={p.y + 5} textAnchor="middle" fontSize={main ? (s.w < 172 ? 16 : 18) : tight ? 14 : 15} fontWeight={main ? 650 : 450} fill={main ? "#0D0D0D" : t.text.primary}>{name}</text>
              {k === 3 && main && <g transform={`translate(${p.x + s.w / 2 - 4} ${p.y - s.h / 2 + 4})`}><circle r={15} fill={t.text.danger} stroke={t.bg.base} strokeWidth={3} /><path d="M-5,-5 L5,5 M5,-5 L-5,5" stroke={t.bg.base} strokeWidth={3} strokeLinecap="round" /></g>}
            </g>
          );
        })}
      </svg>
      {bar}
      <StableCaption index={k} items={REDUCE.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

export default function KeysHashesOneWay() {
  return (
    <Page title="Notes 2 · Keys, hashes and one-way streets" width="wide" summary="The few ideas that every other Notes lesson builds on: a key, a fingerprint, a lock with a trapdoor, and what it means when people say that something is hard. Most of this page can be tried with real numbers. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>Almost every lock in cryptography rests on one idea: some things are easy to do and hard to undo. Dropping a glass is easy. Putting it back together is not.</Text>
        <Text>This lesson shows the few ideas that all the other Notes lessons use. You can lock a word, hunt for a fingerprint, count keys and go through a trapdoor. Your browser does the sums for real.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Bit", "A 0 or a 1. Everything in a computer is a long row of them."],
            ["Key", "A secret number that locks and unlocks messages. Whoever has it can read them."],
            ["Eve", "The usual name for someone who listens in. She hears everything and changes nothing."],
            ["2ⁿ", "As many twos as n says, multiplied together. So 2³ is 2 × 2 × 2, which is 8."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "How the same tools protect a real web connection, with hashes and key exchange to play with: CS 1.",
              "How a certificate ties a public key to a name: CS 3.",
              "What quantum computers change: CS 18, and Notes 12.",
            ]} />
            <Fold title="Edge case: hard is a technical word" level={3}>
              <Text>In daily life, hard means difficult for a person. Here it means that nobody has published a method that would finish in any useful time, not even with all the computers there are today.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="One key for both sides">
        <Text>The oldest kind of lock uses the same key on both sides. Type a word of four letters. Your browser turns it into bits and locks it with a random key.</Text>
        <PadLab />
        <Text>A random key that is as long as the message and is used only once is called a one-time pad. Claude Shannon proved that nobody can break it, not even with all the computers in the world.</Text>
        <Fold title="How it works" hint="the flipping rule">
          <Table columns={["Bit of the word", "Bit of the key", "Locked bit"]} rows={[
            ["0", "0", "0: it stays"],
            ["1", "0", "1: it stays"],
            ["0", "1", "1: it flips"],
            ["1", "1", "0: it flips"],
          ]} />
          <Text>This rule is called XOR. It gives 1 when the two bits differ and 0 when they are equal. You will meet it in many of the notes, because it is cheap and undoes itself.</Text>
          <Fold title="Technical detail" level={2} hint="why the web does not use pads">
            <Text>A pad needs as much key as there is message, and you have to bring all of it to the other side beforehand. So ciphers such as AES take a short key of 128 to 256 bits and stretch it over a great deal of data. The price is that nobody has proved them safe. They have survived every attack that was published, and that is all we can say.</Text>
            <Text>The recipe of a good cipher is public, and only the key is secret. Auguste Kerckhoffs asked for that in 1883. A secret recipe cannot be tested by others, and once it leaks you cannot change it as easily as a key.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Use a pad twice, and the two locked messages mixed together show how the two messages differ. The key drops out.",
                "A pad hides the message but does not protect it from changes. Whoever flips a locked bit flips the same bit in your message, and you would not notice.",
                "The length of the message is not hidden. A locked yes is one letter longer than a locked no.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Fingerprints">
        <Text>A hash function turns any input into a short fingerprint: here 64 digits, each from 0 to f. Going forward takes one step. Nobody has published a method for the way back: you can only try. Choose how many zeros the fingerprint should start with, and let your browser look for an input that fits.</Text>
        <FingerprintHunt />
        <Fold title="How it works" hint="what fingerprints are for">
          <BulletList items={[
            "The same input always gives the same fingerprint. So you can check that a download is the right one without comparing all of it.",
            "Change one letter, and the fingerprint looks completely different. CS 1 lets you try that.",
            "Two inputs with the same fingerprint must exist, because there are more inputs than fingerprints. With a good hash function nobody can find such a pair.",
            "A fingerprint does not hide an input that is easy to guess. Whoever tries all PINs finds yours.",
          ]} />
          <Fold title="Technical detail" level={2} hint="why each zero costs 16 times as much">
            <Text>A SHA-256 fingerprint has 256 bits, written as 64 digits from 0 to f. Each digit has 16 possible values, and a good hash function behaves like a fair die with 16 sides. One zero turns up in 1 of 16 tries, two in 1 of 256, three in 1 of 4,096. All 64 would take about 2²⁵⁶ tries. Bitcoin miners run the same kind of search with a much harder target.</Text>
            <Fold title="Edge case: is there really no way back?" level={3}>
              <Text>Nobody has proved it. SHA-256 has been public since 2001, and no shortcut has been published. In fact nobody has proved that any one-way function exists. Such a proof would also settle P against NP, one of the most famous open questions there are. Notes 18 explains why it is so difficult.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Counting the tries">
        <Text>If trying every key is the only attack, a lock is as good as the number of its keys. One bit gives two keys, and every further bit doubles them. That is what 2ⁿ stands for all over the notes: n doublings.</Text>
        <KeyCount />
        <Text>When somebody says "128-bit security", they mean that the best attack known takes about as much work as trying 2¹²⁸ keys.</Text>
        <Fold title="How it works" hint="why the defender wins">
          <Text>A computer that is a thousand times faster makes up for ten bits, because ten doublings are 1,024. So you add ten bits to the key and are back where you were. Your key is now little more than one letter longer. The work of the attacker is a thousand times larger.</Text>
          <Fold title="Technical detail" level={2} hint="with a quantum computer">
            <Text>A large quantum computer could search faster: about 2⁶⁴ steps for 2¹²⁸ keys, the square root. This is known as Grover's algorithm. Those steps would be slow, and spreading them over many machines helps little. So AES-128 stays approved, and AES-256 leaves a wide margin even then. Notes 12 has the details.</Text>
            <Fold title="Edge case: half of it" level={3}>
              <Text>On average the right key turns up halfway through, so an attacker needs half as many tries. That is one bit less. Nobody loses sleep over one bit.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Anyone can lock, one can open">
        <Text>A shared key leaves a question open. How do you agree on it with somebody you have never met? In 1976 Whitfield Diffie and Martin Hellman published a way. They also described locks with two keys: one is public and only locks, the other is private and opens. A year later Ron Rivest, Adi Shamir and Leonard Adleman had a lock of that kind that works.</Text>
        <TrapdoorLab />
        <Text>This is a one-way street with a secret side door. The two primes behind 3233 are the trapdoor: with them the way back is easy, and without them it is hard.</Text>
        <Fold title="How it works" hint="the same lock at full size">
          <Table columns={["", "Here", "A real key (RSA-2048)"]} rows={[
            ["The public number", "3233, four digits", "617 digits"],
            ["Lock with the public key", "5 multiplications", "17 multiplications"],
            ["Open with the private key", "13 multiplications", "about 3,000 multiplications"],
            ["Open by splitting the number", "52 divisions", "about 2¹¹² steps with the best method published for today's computers"],
          ]} />
          <Text>To lock a number, multiply 17 copies of it together and keep the remainder after dividing by 3233. To open it, do the same with 413 copies. Squaring along the way saves most of the multiplications. CS 2 opens the same lock with 2753. Both numbers do the job.</Text>
          <Fold title="Technical detail" level={2} hint="three jobs for a key pair">
            <BulletList items={[
              "Encryption: anyone locks a message with your public key, and only you can open it.",
              "Signatures: you sign with your private key, and anyone checks with the public one. Certificates are signed this way.",
              "Key agreement: each side publishes one half, and both arrive at the same shared key. This is what Diffie and Hellman's own method does.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The lock on this page is not safe even with large numbers, because the same number always gives the same result. Real systems mix in something random.",
                "A large quantum computer could find the two primes with Shor's algorithm. Notes 13 is about the locks that replace this one.",
                "Clifford Cocks had found a similar system in 1973, at the British agency GCHQ. It stayed secret until 1997.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What hard means">
        <Text>Nobody has proved that splitting a large number into its primes is hard. Many people have looked for a fast way for a long time, and on today's computers the best one published is hopelessly slow. That is all. So how can anybody prove that a whole system is safe? By a detour.</Text>
        <ReductionSteps />
        <Text>Such a proof does not say "this is safe". It says "this is as safe as that problem is hard". The belief that the problem is hard is called the assumption, and it is always worth asking what it is.</Text>
        <Fold title="How it works" hint="words for counting work">
          <Table columns={["Word", "What is counted"]} rows={[
            ["Step", "One small operation of a computer. Which one exactly rarely matters."],
            ["Logic gate", "The smallest step of a chip: one or two bits in, one bit out."],
            ["Circuit", "A fixed network of logic gates. Its size is the number of gates."],
            ["Query", "One use of a function as a sealed box: send an input, get the answer. Only the uses are counted, not the thinking in between."],
          ]} />
          <Fold title="Technical detail" level={2} hint="slow growth and fast growth">
            <Table columns={["n", "n × n", "2ⁿ"]} align={["start", "end", "end"]} rows={[
              ["10", "100", "1,024"],
              ["20", "400", "1,048,576"],
              ["50", "2,500", "about 1,100 trillion"],
              ["100", "10,000", "a number with 31 digits"],
            ]} />
            <Text>A method whose work grows like n × n or n × n × n is called fast, because a bigger computer keeps up with it. A method whose work doubles each time n grows by one is called hopeless, because no computer does. When the notes ask whether a problem is hard, they mostly ask which of the two it is.</Text>
            <Fold title="Edge case: RSA has no such proof" level={3}>
              <Text>Whoever can split the number can open the lock. Is it also true the other way round, that whoever opens the lock could split the number? That is an open question. So even for the most famous public-key lock, the detour on this page is missing a piece.</Text>
            </Fold>
          </Fold>
        </Fold>
        <Fold title="Where these ideas come back" hint="a guide to the other lessons">
          <Table columns={["Idea", "Where it returns"]} rows={[
            ["A shared key, and XOR", "Notes 6, Notes 10 and Notes 11"],
            ["Fingerprints", "Notes 3, Notes 9 and Notes 14"],
            ["Trapdoors, and where they come from", "Notes 4, Notes 5 and Notes 8"],
            ["Signatures", "Notes 13, Notes 14 and Notes 16"],
            ["Queries, and quantum search", "Notes 12"],
            ["Reductions and assumptions", "Notes 4 to Notes 7"],
            ["Gates and circuits", "Notes 6 and Notes 18"],
          ]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people whose ideas you have just tried.</Text>
        <People people={PEOPLE} />
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Cryptography lives on things that are easy to do and hard to undo.",
          "A one-time pad is perfect, but it needs as much key as there is message. Real ciphers stretch a short key instead.",
          "A fingerprint is quick to make, and nobody has published a way back other than trying.",
          "Every extra bit doubles the work of whoever has to try all keys. With 128 bits it is out of reach.",
          "A public key locks and a private key opens. The secret behind it is called a trapdoor.",
          "Most proofs of safety say: if somebody breaks this, a famous hard problem falls too.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (the same tools in real connections)", href: "#/lesson/1" },
          { title: "CS 1 · Hashes (change one letter and compare)", href: "#/lesson/1?s=hashes-fingerprints-for-data" },
          { title: "CS 1 · Key exchange: Diffie-Hellman and ECDHE", href: "#/lesson/1?s=key-exchange-diffie-hellman-and-ecdhe" },
        ]} />
        <Fold title="Sources" hint="encyclopedia pages for most facts on this page">
          <LinkCards links={[
            { title: "One-time pad", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/One-time_pad" },
            { title: "Kerckhoffs's principle", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle" },
            { title: "Advanced Encryption Standard", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Advanced_Encryption_Standard" },
            { title: "SHA-2, the family of SHA-256", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/SHA-2" },
            { title: "One-way function", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/One-way_function" },
            { title: "EFF DES cracker: the machine of 1998", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/EFF_DES_cracker" },
            { title: "Age of the universe", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Age_of_the_universe" },
            { title: "Grover's algorithm", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Grover%27s_algorithm" },
            { title: "RSA cryptosystem, with the worked example used here", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/RSA_cryptosystem" },
            { title: "RSA problem: is it as hard as splitting the number?", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/RSA_problem" },
            { title: "Recommendation for Key Management, Table 2: RSA-2048 and 112 bits", site: "NIST", href: "https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-57pt1r5.pdf" },
            { title: "Trapdoor function", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Trapdoor_function" },
            { title: "Diffie-Hellman key exchange", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Diffie%E2%80%93Hellman_key_exchange" },
            { title: "Claude Shannon", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Claude_Shannon" },
            { title: "Auguste Kerckhoffs", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Auguste_Kerckhoffs" },
            { title: "Joan Daemen", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Joan_Daemen" },
            { title: "Vincent Rijmen", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Vincent_Rijmen" },
          ]} />
        </Fold>
      </Section>

    </Page>
  );
}
