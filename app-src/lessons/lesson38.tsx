// Lesson 38 in the code; Notes 17 on screen. Written from notes 5, 9 and 13 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useState, useEffect, useMemo, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useGrow, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { numbers, sha256 } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "David Chaum", known: "American cryptographer. Inventor of blind signatures, published in 1983", here: "Showed how to have something confirmed without showing it" },
  { name: "Silvio Micali", known: "Professor at MIT. Co-inventor of zero-knowledge proofs (1985) and of verifiable random functions (1999)", here: "Defined the lottery number with a proof, with Rabin and Vadhan" },
  { name: "Michael O. Rabin (1931 to 2026)", known: "Israeli-American computer scientist. Shared the 1976 Turing Award. Co-inventor of the Miller-Rabin test for prime numbers", here: "Co-author of the 1999 paper on verifiable random functions" },
  { name: "Salil Vadhan", known: "Professor at Harvard. Works on the theory of computation", here: "Co-author of the 1999 paper on verifiable random functions" },
  { name: "Hugo Krawczyk", known: "Cryptographer at Amazon Web Services. Co-inventor of HMAC and of the OPAQUE login", here: "Co-designed key recovery from a password and several servers in one round trip (2014)" },
  { name: "Ivan Damgård", known: "Professor at Aarhus University. SHA-2 is built on the Merkle-Damgård construction", here: "Proposed the kind of function that note 5 computes" },
];

export const TERMS: Term[] = [
  ["Offline guessing", "Trying passwords against a stolen copy, where nobody can count or stop the tries."],
  ["Blinding", "Mixing a random number into a value, so that somebody can work on it without seeing it."],
  ["Oblivious pseudorandom function (OPRF)", "A server applies its secret key to your input without seeing the input. You get the result and learn nothing about the key."],
  ["Password-protected secret sharing", "Any T of N servers give your key back for the right password. Fewer bad ones can test only one password per online try."],
  ["Threshold", "How many share holders have to take part."],
  ["Round trip", "One message to each server and one answer back."],
  ["Verifiable random function (VRF)", "Gives its owner one number for each input. The owner cannot choose the number, and anyone can check it."],
  ["Beacon", "A public random number that nobody could know in advance."],
  ["Commitment", "A sealed envelope made of numbers: it hides a value, and the value cannot be swapped later."],
  ["Pseudonym", "A stand-in name. Here: always the same on one site, and different on every other."],
];

const hex = (next: () => number) => Math.floor(next() * 2 ** 32).toString(16).padStart(8, "0");

/* ---------- Guessing at home against guessing through a server: real hashes ---------- */
const LIMIT = 10;
const LISTS: { digits: string; label: string; detail: string }[] = [
  { digits: "4", label: "4 digits", detail: "That graphics card has all 10,000 PINs in less than a millionth of a second. Through the server, ten tries find a random PIN once in 1,000 cases." },
  { digits: "5", label: "5 digits", detail: "That graphics card has all 100,000 PINs in about 5 millionths of a second. Through the server, ten tries find a random PIN once in 10,000 cases." },
  { digits: "6", label: "6 digits", detail: "That graphics card has the whole million in about 50 millionths of a second. Through the server, ten tries find a random PIN once in 100,000 cases. The mark on that side is drawn larger than it is." },
];

function GuessRace() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [digits, setDigits] = useState("4");
  const [seed, setSeed] = useState(620);
  const [run, setRun] = useState({ tries: 0, ms: 0, done: false });
  const d = Number(digits), all = 10 ** d, cat = t.dataviz.categorical;
  const { pin, salt } = useMemo(() => { const next = numbers(seed * 10 + d); return { pin: Math.floor(next() * all), salt: hex(next) }; }, [seed, d, all]);
  const show = (x: number) => String(x).padStart(d, "0");
  // the thief: count up from zero until a hash fits. Short pieces of work, so that the page can draw in between.
  useEffect(() => {
    const word = (x: number) => sha256(salt + String(x).padStart(d, "0")), stolen = word(pin), start = performance.now();
    let x = 0, raf = 0;
    const tick = () => {
      const stop = performance.now() + 30;
      do {
        for (let j = 0; j < 40; j++, x++) if (word(x) === stolen) { setRun({ tries: x + 1, ms: performance.now() - start, done: true }); return; }
      } while (performance.now() < stop);
      setRun({ tries: x, ms: performance.now() - start, done: false });
      raf = requestAnimationFrame(tick);
    };
    setRun({ tries: 0, ms: 0, done: false });
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pin, salt, d]);
  const gap = tight ? 16 : 40, half = (W - gap) / 2, sq = Math.min(half, 236), cell = sq / 100;
  const front = Math.min(run.tries, LIMIT), lucky = pin < LIMIT && run.tries > pin, speed = run.ms > 20 ? Math.round(run.tries / run.ms) * 1000 : 0;
  const sides = [
    { title: "At home, with the stolen file", tries: run.tries, hit: run.done, shut: false, last: speed ? `time, at ${num(speed)} tries a second` : "time used", value: `${(run.ms / 1000).toFixed(2)} s` },
    { title: "Through the server", tries: lucky ? pin + 1 : front, hit: lucky, shut: front === LIMIT && !lucky, last: "after ten wrong tries", value: "locked" },
  ];
  const say = run.tries
    ? `At home: ${num(run.tries)} of ${num(all)} PINs tried${run.done ? `, and ${show(pin)} found` : ""}. Through the server: ${sides[1].tries} tries${lucky ? ", PIN found" : front === LIMIT ? ", then locked" : ""}.`
    : `Two squares, each as large as the list of all ${num(all)} PINs. At home, with the stolen file, the thief tries one after the other until the hash fits. Through the server only ten can be tried, and after ten wrong tries the account is locked.`;
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: "8px 12px", flexWrap: "wrap", marginBottom: 14 }}>
        <Segmented options={LISTS.map(l => ({ value: l.digits, label: l.label }))} value={digits} onChange={setDigits} />
        <Button label="Try another PIN" variant="primary" onClick={() => setSeed(seed + 1)} />
      </div>
      <div role="img" aria-label={say}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap }}>
        {sides.map(s => {
          const f = s.tries / all * 100, rows = Math.floor(f), part = f - rows;
          return (
            <div key={s.title} style={{ minWidth: 0 }}>
              <div style={{ ...t.font.label, fontSize: tight ? 13.5 : 15, lineHeight: "20px", fontWeight: 650, color: t.text.primary, minHeight: tight ? 40 : 20, marginBottom: 8 }}>{s.title}</div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 20px" }}>
                <svg viewBox={`0 0 ${sq} ${sq}`} width={sq} height={sq} style={{ display: "block", maxWidth: "100%", flex: "0 0 auto" }} role="img" aria-label={`${s.title}: ${num(s.tries)} of ${num(all)} PINs tried${s.hit ? ", PIN found" : s.shut ? ", then locked" : ""}.`}>
                  <rect x={0.5} y={0.5} width={sq - 1} height={sq - 1} fill={t.fill.secondary} stroke={t.border.strong} />
                  {rows > 0 && <rect width={sq} height={rows * cell} fill={cat[1]} />}
                  {part > 0 && <rect y={rows * cell} width={Math.max(cell, part * sq)} height={cell} fill={cat[1]} />}
                  {s.hit && <circle cx={Math.min(sq - 12, Math.max(12, part * sq))} cy={Math.min(sq - 12, Math.max(12, rows * cell))} r={9} fill={t.bg.base} stroke={t.text.danger} strokeWidth={4} />}
                  {s.shut && <g transform={`translate(${sq / 2} ${sq / 2})`} stroke={t.text.primary}><path d="M-13,-4 V-15 a13,13 0 0 1 26,0 V-4" fill="none" strokeWidth={6} /><rect x={-24} y={-6} width={48} height={36} rx={6} fill={t.text.primary} stroke="none" /></g>}
                </svg>
                <div style={{ display: "grid", gap: 8, alignContent: "start", flex: "1 1 120px" }}>
                  <Reading label="tries" value={num(s.tries)} color={cat[1]} />
                  <Reading label="PIN found" value={s.hit ? show(pin) : s.shut ? "no" : "not yet"} />
                  <Reading label={s.last} value={s.value} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <Legend items={[{ color: t.fill.secondary, text: "all possible PINs" }, { color: cat[1], text: "tried" }]} />
      </div>
      <StableCaption index={LISTS.findIndex(l => l.digits === digits)} items={LISTS.map(l => <><b>{l.label}.</b> {l.detail}</>)} />
    </div>
  );
}

/* ---------- Blind, evaluate, unblind: the real steps with small numbers ---------- */
const P = 2039, Q = 1019, SERVER_KEY = 611;      // both primes, and P = 2 x Q + 1
/** x multiplied by itself e times; what is left after division by m. */
const power = (x: number, e: number, m: number) => { let r = 1; for (let b = x % m; e > 0; e = Math.floor(e / 2)) { if (e % 2) r = (r * b) % m; b = (b * b) % m; } return r; };
/** A password as a number. It is a square, so that every random number from 1 to 1,018 can be undone again. */
const asNumber = (password: string) => { const x = 2 + parseInt(sha256(password).slice(0, 8), 16) % (P - 3); return (x * x) % P; };
const PASSWORDS = ["blue-kite", "rosebud7", "summer26"];
const BLIND: { label: string; card: string; detail: string }[] = [
  { label: "Turn the password into a number", card: "as a number", detail: "A hash of your password gives a number. Here it has at most four digits. In real use it has more than seventy." },
  { label: "Blind it", card: "blinded", detail: "You pick a random number and mix it in: multiply that many copies of the first number, and keep what is left after division by 2,039." },
  { label: "The server uses its key", card: "with the server's key", detail: "The server mixes in its secret key in the same way. The blinded number is all it sees, so it cannot tell a right password from a wrong one. It counts every request." },
  { label: "Take the random number out", card: "blinding taken out", detail: "You undo your own step. What is left is your password mixed with the server's key, as if the random number had never been there." },
  { label: "Make the key", card: "your strong key", detail: "You hash the result together with your password. Such a key can lock what a password alone cannot protect, for example a backup of your messages. Press \"New random number\": the server sees something else, and your key stays the same." },
];

function BlindHelp() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(BLIND.length, 8);
  const [word, setWord] = useState(PASSWORDS[0]);
  const [seed, setSeed] = useState(5);
  const v = useMemo(() => {
    const r = 1 + Math.floor(numbers(seed)() * (Q - 1)), h = asNumber(word), a = power(h, r, P), b = power(a, SERVER_KEY, P), s = power(b, power(r, Q - 2, Q), P);
    return { r, a, values: [num(h), num(a), num(b), num(s), sha256(`${word} ${s}`).slice(0, 8) + "..."] };
  }, [word, seed]);
  const cat = t.dataviz.categorical, cw = tight ? Math.floor(W * 0.46) : Math.min(380, W * 0.4), ch = 56, dy = 72, top = 30;
  const x = (i: number) => (i === 2 ? W - cw : 0), y = (i: number) => top + i * dy, H = y(4) + ch + 3, mid = (i: number) => y(i) + ch / 2;
  const arrow = (from: number, y1: number, y2: number, on: boolean) => {
    const x1 = from === 2 ? W - cw - 3 : cw + 3, x2 = from === 2 ? cw + 5 : W - cw - 5, a = Math.atan2(y2 - y1, x2 - x1), tip = (d: number) => `${x2 - 10 * Math.cos(a + d)},${y2 - 10 * Math.sin(a + d)}`;
    return <path key={from} d={`M${x1},${y1} L${x2},${y2} M${tip(-0.5)} L${x2},${y2} L${tip(0.5)}`} opacity={on ? 1 : 0.18} stroke={cat[0]} strokeWidth={3} strokeLinecap="round" fill="none" style={{ transition: "opacity .4s" }} />;
  };
  const say = `Your password becomes the number ${v.values[0]}. You blind it and send ${v.values[1]}. The server uses its key and answers ${v.values[2]}. You take the blinding out and get ${v.values[3]}. The hash of that and the password is your key: ${v.values[4]}`;
  return (
    <div ref={box}>
      <Text>Password:</Text>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", margin: "8px 0 14px" }}>
        <Segmented options={PASSWORDS.map(p => ({ value: p, label: p }))} value={word} onChange={setWord} />
        <Button label="New random number" onClick={() => setSeed(seed + 1)} />
      </div>
      <div role="img" aria-label={say}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} fontFamily={t.font.family} role="img" aria-label={say}>
        <text x={cw / 2} y={16} textAnchor="middle" fontSize={15} fontWeight={650} fill={t.text.primary}>You</text>
        <text x={W - cw / 2} y={16} textAnchor="middle" fontSize={15} fontWeight={650} fill={t.text.primary}>Key server</text>
        <line x1={W / 2} x2={W / 2} y1={6} y2={H} stroke={t.border.strong} strokeDasharray="4 6" />
        {arrow(1, mid(1), y(2) + 16, k >= 2)}
        {arrow(2, y(2) + ch - 16, mid(3), k >= 3)}
        {BLIND.map((s, i) => {
          const known = i <= k, on = i === k, cx = x(i) + cw / 2;
          return (
            <g key={s.card}>
              <rect x={x(i) + 1.5} y={y(i)} width={cw - 3} height={ch} rx={10} fill={on ? t.fill.accentSubtle : t.fill.secondary} stroke={on ? t.text.accent : known ? cat[i === 2 ? 2 : 0] : t.border.default} strokeWidth={on ? 3 : 1.5} strokeDasharray={known ? undefined : "5 5"} />
              <text x={cx} y={y(i) + 20} textAnchor="middle" fontSize={tight ? 12.5 : 13.5} fill={t.text.secondary}>{s.card}</text>
              <text x={cx} y={y(i) + 43} textAnchor="middle" fontSize={18} fontWeight={650} fill={known ? t.text.primary : t.text.tertiary} fontFamily={i === 4 ? t.font.mono : t.font.family}>{known ? v.values[i] : "?"}</text>
            </g>
          );
        })}
        <text x={W - cw / 2} y={y(2) + ch + 24} textAnchor="middle" fontSize={13} fill={t.text.secondary}>{k >= 2 ? "requests counted: 1" : "requests counted: 0"}</text>
      </svg>
      </div>
      <div style={{ display: "flex", gap: "8px 40px", flexWrap: "wrap", marginTop: 12 }}>
        <Reading label="your random number" value={num(v.r)} />
        <Reading label="what the server saw" value={k >= 2 ? v.values[1] : "nothing yet"} color={cat[2]} />
      </div>
      {bar}
      <StableCaption index={k} items={BLIND.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

/** What the server saw, and for six passwords the random number that would have led to exactly that. Found by trying. */
const GUESSES = ["blue-kite", "rosebud7", "summer26", "letmein", "dragon", "qwerty"];
const SEEN = power(asNumber(GUESSES[0]), 417, P);
const FITS = GUESSES.map(w => { let r = 1; while (r < Q && power(asNumber(w), r, P) !== SEEN) r++; return [w, num(asNumber(w)), num(r)]; });

/* ---------- How many servers, how many bad ones, how many round trips ---------- */
const SERVERS = 7, ANSWERS = 10;
const OUTCOMES: { label: string; cell: string; short: string; detail: string }[] = [
  { label: "One round trip is enough", cell: "1 trip", short: "1", detail: "The servers you need are more than twice as many as the bad ones. Then one message to each server and one answer back will do. Even together, the bad ones can test only one password per online try." },
  { label: "Two round trips", cell: "2 trips", short: "2", detail: "The bad servers are at least half as many as you need. With a hash function and safe connections, note 9 proves, one round trip can then never hold them to one password per try. Its design with two round trips does." },
  { label: "Lost", cell: "lost", short: "x", detail: "There are at least as many bad servers as you need yourself. Together they can do what you do, for any password they like, and nobody counts." },
];
const outcome = (need: number, bad: number) => (bad >= need ? 2 : need > 2 * bad ? 0 : 1);

function ServersMap() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [need, setNeed] = useState(3);
  const [bad, setBad] = useState(2);
  const now = outcome(need, bad), fills = [t.fill.successSubtle, t.fill.warningSubtle, t.fill.dangerSubtle], lines = [t.text.success, t.text.warning, t.text.danger];
  const M = tight ? W : 560, left = tight ? 54 : 84, cw = (M - left) / 6, ch = tight ? 34 : 38, sw = M / SERVERS, top = 92, H = top + 6 * ch + 2;
  const pick = [2, 3, 4, 5, 6, 7].map(x => ({ value: String(x), label: String(x) })), worse = [1, 2, 3, 4, 5, 6].map(x => ({ value: String(x), label: String(x) }));
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: "8px 32px", flexWrap: "wrap" }}>
        <div><Text>Servers you need:</Text><div style={{ marginTop: 6 }}><Segmented options={pick} value={String(need)} onChange={v => setNeed(Number(v))} /></div></div>
        <div><Text>Bad servers:</Text><div style={{ marginTop: 6 }}><Segmented options={worse} value={String(bad)} onChange={v => setBad(Number(v))} /></div></div>
      </div>
      <div style={{ display: "flex", gap: "12px 32px", flexWrap: "wrap", alignItems: "center", marginTop: 14 }}>
        <svg viewBox={`0 0 ${M} ${H}`} style={{ display: "block", flex: `0 1 ${M}px`, width: `min(${M}px, 100%)` }} fontFamily={t.font.family} role="img" aria-label={`Seven servers, ${bad} of them bad. Any ${need} give your key back. Result: ${OUTCOMES[now].label}. Below, a table for every number of needed and bad servers: one round trip where you need more than twice the bad ones, two round trips where you need more than the bad ones but at most twice as many, lost otherwise.`}>
          {Array.from({ length: SERVERS }, (_, i) => {
            const rotten = i >= SERVERS - bad, cx = i * sw + sw / 2;
            return (
              <g key={i}>
                <rect x={cx - 19} y={2} width={38} height={38} rx={8} fill={rotten ? t.fill.dangerSubtle : t.fill.secondary} stroke={rotten ? t.text.danger : t.dataviz.categorical[2]} strokeWidth={2} />
                <text x={cx} y={26} textAnchor="middle" fontSize={13} fontWeight={rotten ? 650 : 450} fill={t.text.primary}>{rotten ? "bad" : "ok"}</text>
              </g>
            );
          })}
          <text x={left} y={66} fontSize={13} fill={t.text.secondary}>bad servers</text>
          <text x={2} y={84} fontSize={13} fill={t.text.secondary}>{tight ? "need" : "you need"}</text>
          {[1, 2, 3, 4, 5, 6].map(f => <text key={f} x={left + (f - 0.5) * cw} y={84} textAnchor="middle" fontSize={14} fontWeight={f === bad ? 650 : 450} fill={f === bad ? t.text.primary : t.text.secondary}>{f}</text>)}
          {[2, 3, 4, 5, 6, 7].map((n, r) => (
            <g key={n}>
              <text x={2} y={top + r * ch + ch / 2 + 5} fontSize={14} fontWeight={n === need ? 650 : 450} fill={n === need ? t.text.primary : t.text.secondary}>{tight ? n : `${n} of 7`}</text>
              {[1, 2, 3, 4, 5, 6].map(f => {
                const o = outcome(n, f), on = n === need && f === bad;
                return (
                  <g key={f} style={{ cursor: "pointer" }} onClick={() => { setNeed(n); setBad(f); }}>
                    <rect x={left + (f - 1) * cw + 2} y={top + r * ch + 2} width={cw - 4} height={ch - 4} rx={6} fill={fills[o]} stroke={on ? t.text.primary : lines[o]} strokeWidth={on ? 3.5 : 1} />
                    <text x={left + (f - 0.5) * cw} y={top + r * ch + ch / 2 + 5} textAnchor="middle" fontSize={13} fontWeight={on ? 650 : 450} fill={t.text.primary}>{tight ? OUTCOMES[o].short : OUTCOMES[o].cell}</text>
                  </g>
                );
              })}
            </g>
          ))}
        </svg>
        <div style={{ flex: "1 1 220px", display: "grid", gap: 12 }}>
          <Reading label="to get your key back" value={OUTCOMES[now].label} />
          <Reading label="guesses the bad servers get" value={now === 2 ? "no limit" : num(Math.floor(ANSWERS * (SERVERS - bad) / (need - bad)))} />
          <Text>{now === 2 ? "They need no honest server, so nobody counts." : `The honest servers give ${ANSWERS * (SERVERS - bad)} answers in all. Each guess uses up ${need - bad} of them.`}</Text>
        </div>
      </div>
      {tight && <Legend items={[{ color: lines[0], text: "1: one round trip" }, { color: lines[1], text: "2: two round trips" }, { color: lines[2], text: "x: lost" }]} />}
      <StableCaption index={now} items={OUTCOMES.map(o => <><b>{o.label}.</b> {o.detail}</>)} />
    </div>
  );
}

/* ---------- A lottery among eight people: real hashes, a real check, and two ways to cheat ---------- */
const PLAYERS = ["Ana", "Ben", "Cleo", "Dev", "Eli", "Fay", "Gus", "Hua"], TOP = 2 ** 20;
const sealOf = (secret: string) => sha256(`seal ${secret}`), short = (seal: string) => seal.slice(0, 8);
const ticket = (open: number, name: string, secret: string) => parseInt(sha256(`${open} ${name} ${secret}`).slice(0, 5), 16);
const DRAWS: { id: string; label: string; detail: string }[] = [
  { id: "fair", label: "Fair draw", detail: "Here the lowest number wins, and the winner shows the secret. Everyone can hash it, compare the result with the seal, and work out the number again. In a real draw the secrets are too long to guess from a seal, you see only your own number, and any number below an agreed limit wins." },
  { id: "swap", label: "Swap the secret", detail: "The player with the worst number tries other secrets until one wins. This page really does that search. But the seal on the list was made from the old secret, so the first check fails." },
  { id: "late", label: "Sign up late", detail: "Now the same player may hand in a seal after the public number is known. Both checks pass, and the draw is rigged all the same. So the list has to close before the number is drawn." },
];

/** One draw: secrets, seals, the public number, everybody's ticket, and a second secret with which the unluckiest would win. */
function drawLots(seed: number) {
  for (let s = seed; ; s += 1000) {
    const next = numbers(s), secrets = PLAYERS.map(() => hex(next)), open = 100000 + Math.floor(next() * 900000), got = secrets.map((x, i) => ticket(open, PLAYERS[i], x));
    const win = got.indexOf(Math.min(...got)), last = got.indexOf(Math.max(...got));
    if (got[win] === 0) continue;                // nobody could beat a zero: take another draw
    let other = "", tries = 0;
    do { other = hex(next); tries++; } while (ticket(open, PLAYERS[last], other) >= got[win]);
    return { secrets, open, got, win, last, other, tries };
  }
}
/** A check mark or a cross, with its meaning for a screen reader. */
function Mark({ ok }: { ok: boolean }) {
  const t = useGrokTheme();
  return <svg viewBox="0 0 20 20" width={20} height={20} style={{ flex: "0 0 20px" }} role="img" aria-label={ok ? "yes" : "no"}><circle cx={10} cy={10} r={10} fill={ok ? t.text.success : t.text.danger} /><path d={ok ? "M5.5,10.5 l3,3 l6,-7" : "M6.5,6.5 l7,7 M13.5,6.5 l-7,7"} fill="none" stroke={t.bg.base} strokeWidth={2.4} strokeLinecap="round" /></svg>;
}

function SealedLottery() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [mode, setMode] = useState("fair");
  const [seed, setSeed] = useState(12);
  const d = useMemo(() => drawLots(seed), [seed]), g = useGrow(`${seed} ${mode}`, 500), at = DRAWS.findIndex(x => x.id === mode), cat = t.dataviz.categorical;
  const cheat = mode !== "fair", who = cheat ? d.last : d.win, secret = cheat ? d.other : d.secrets[who], number = ticket(d.open, PLAYERS[who], secret);
  const listed = sealOf(mode === "late" ? secret : d.secrets[who]), fits = sealOf(secret) === listed;
  const xSeal = tight ? 8 : 84, xNum = tight ? 140 : 270, x0 = xNum + 12, room = W - x0 - (tight ? 62 : 90), rh = tight ? 46 : 30, top = 24, H = top + PLAYERS.length * rh;
  const place = (i: number) => (i === who ? (fits ? "wins" : "refused") : cheat && i === d.win ? (fits ? "second" : "wins") : "");
  const say = `Eight players and their numbers; the shortest bar wins. ${PLAYERS.map((name, i) => `${name}: ${num(i === who ? number : d.got[i])}`).join(", ")}. ${PLAYERS[fits ? who : d.win]} wins with the lowest number${fits ? "" : ` that holds. The one that ${PLAYERS[who]} claims is refused`}.`;
  return (
    <div ref={box}>
      <Segmented options={DRAWS.map(x => ({ value: x.id, label: x.label }))} value={mode} onChange={setMode} />
      <div style={{ display: "flex", gap: "8px 24px", flexWrap: "wrap", alignItems: "center", margin: "12px 0" }}>
        <Button label="Draw again" variant="primary" onClick={() => setSeed(seed + 1)} />
        <Reading label={mode === "late" ? "This public number came before the last seal" : "This public number came after all seals"} value={num(d.open)} />
      </div>
      <div role="img" aria-label={say}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} fontFamily={t.font.family} role="img" aria-label={say}>
        <g fontSize={13} fill={t.text.secondary}>
          <text x={xSeal} y={14}>{tight ? "name, seal" : "seal on the list"}</text>
          <text x={xNum} y={14} textAnchor="end">number</text>
          <text x={x0} y={14}>the shortest bar wins</text>
        </g>
        {PLAYERS.map((name, i) => {
          const y = top + i * rh, claim = i === who, n = claim ? number : d.got[i], word = place(i), good = word === "wins", wrong = claim && cheat;
          return (
            <g key={name}>
              {(good || wrong) && <rect x={0} y={y} width={W} height={rh - 2} rx={6} fill={wrong ? t.fill.dangerSubtle : t.fill.successSubtle} />}
              <text x={8} y={y + 19} fontSize={14} fontWeight={good || wrong ? 650 : 450} fill={t.text.primary}>{name}</text>
              <text x={xSeal} y={y + (tight ? 36 : 19)} fontSize={13} fontFamily={t.font.mono} fill={wrong && mode === "late" ? t.text.danger : t.text.secondary}>{short(claim ? listed : sealOf(d.secrets[i]))}</text>
              <text x={xNum} y={y + 19} textAnchor="end" fontSize={14} fontWeight={good || wrong ? 650 : 450} fill={t.text.primary}>{num(n)}</text>
              <rect x={x0} y={y + 7} width={Math.max(2, room * n / TOP * g)} height={14} rx={3} fill={wrong ? t.text.danger : cat[0]} opacity={good || wrong ? 1 : 0.55} />
              {word && <text x={W - 6} y={y + 19} textAnchor="end" fontSize={13} fontWeight={650} fill={wrong ? t.text.danger : t.text.primary}>{word}</text>}
            </g>
          );
        })}
      </svg>
      </div>
      <div style={{ display: "grid", gap: 8, marginTop: 14, padding: "12px 14px", border: `1px solid ${t.border.strong}`, borderRadius: 10, fontFamily: t.font.family, fontSize: 14, lineHeight: "20px", color: t.text.primary }}>
        <div style={{ fontWeight: 650 }}>{PLAYERS[who]} shows the secret {secret}{cheat ? ` (found after ${num(d.tries)} ${d.tries === 1 ? "try" : "tries"})` : ""}</div>
        <div style={{ display: "flex", gap: 10 }}><Mark ok={fits} /><span>Does it fit the seal? The list says {short(listed)}, the hash of the secret starts with {short(sealOf(secret))}.</span></div>
        <div style={{ display: "flex", gap: 10 }}><Mark ok /><span>Does the number follow? Name, secret and public number hash to {num(number)}.</span></div>
      </div>
      <StableCaption index={at} items={DRAWS.map(x => <><b>{x.label}.</b> {x.detail}</>)} />
    </div>
  );
}

/* ---------- Name tags: one secret for each person, another name on every site ---------- */
const MEMBERS = ["Ana", "Ben", "Cleo"];
const TAGS = [["chess.example", "chess.example"], ["the same site, next visit", "chess.example"], ["recipes.example", "recipes.example"], ["forum.example", "forum.example"]]
  .map(([label, site]) => [label, ...MEMBERS.map(who => sha256(`${sha256(`the secret of ${who}`)} ${site}`).slice(0, 6))]);

/* ---------- What it costs: areas drawn to scale ---------- */
const COSTS: { id: string; label: string; detail: string; items: { name: string; sub: string; size: string; curve?: boolean }[] }[] = [
  { id: "help", label: "One helper", detail: "With an elliptic curve, a request and its answer take about 190 bytes. In note 5 they take about 62,500, more than 300 times as much. The public key grows from 49 bytes to 415,000, but you fetch and check it only once.", items: [
    { name: "Elliptic curve", sub: "request and answer", size: "190 bytes", curve: true }, { name: "Elliptic curve", sub: "public key", size: "49 bytes", curve: true },
    { name: "Note 5", sub: "request and answer", size: "62,500 bytes" }, { name: "Note 5", sub: "public key", size: "415,000 bytes" }] },
  { id: "servers", label: "Several servers", detail: "Here the messages hardly grow: 102 bytes per server against 98. But note 9 needs a safe connection to each server, and the elliptic-curve design does not. A connection built from ML-KEM brings it to about 1,300 bytes.", items: [
    { name: "Elliptic curve", sub: "per server", size: "98 bytes", curve: true }, { name: "Note 9, two trips", sub: "per server", size: "102 bytes" }, { name: "Note 9", sub: "with the connection", size: "1,300 bytes" }] },
  { id: "draws", label: "Lottery numbers", detail: "It depends on the job. A lottery with numbered draws can do with 32 bytes, fewer than the 80 of an elliptic curve. For any input at all, note 13 needs 886 bytes and a very large public key, or a few thousand bytes and a tiny key.", items: [
    { name: "Elliptic curve", sub: "any input", size: "80 bytes", curve: true }, { name: "Lottery ticket", sub: "numbered draws", size: "32 bytes" }, { name: "Sealed table", sub: "numbered draws", size: "656 bytes" },
    { name: "Lattice", sub: "323,000-byte key", size: "886 bytes" }, { name: "Ascon cipher", sub: "any input", size: "3,464 bytes" }, { name: "AES cipher", sub: "any input", size: "4,962 bytes" }] },
];

const bytesOf = (size: string) => Number(size.replace(/\D/g, ""));

function CostSquares() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("help");
  const at = COSTS.findIndex(c => c.id === id), { items } = COSTS[at], cat = t.dataviz.categorical, max = Math.max(...items.map(x => bytesOf(x.size)));
  const slot = W / items.length, big = tight ? 130 : Math.min(220, slot - 16), g = useGrow(id, 700);
  const side = (b: number) => big * Math.sqrt(b / max);
  let y = 2;
  const rows = items.map(x => { const h = Math.max(side(bytesOf(x.size)), 58), from = y; y += h + 8; return { ...x, h, from }; }), H = tight ? y : big + 66;
  const say = `Squares whose areas are to scale. ${items.map(x => `${x.name}, ${x.sub}: ${x.size}`).join(". ")}.`;
  return (
    <div ref={box}>
      <Segmented options={COSTS.map(c => ({ value: c.id, label: c.label }))} value={id} onChange={setId} />
      <div role="img" aria-label={say}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} fontFamily={t.font.family} role="img" aria-label={say}>
        {rows.map((x, i) => {
          const s = side(bytesOf(x.size)), z = s * (0.4 + 0.6 * g), cx = tight ? big / 2 : slot * (i + 0.5), base = tight ? x.from + x.h / 2 + z / 2 : big, tx = tight ? big + 16 : cx, ty = tight ? x.from + x.h / 2 - 13 : big + 20;
          return (
            <g key={x.name + x.sub} textAnchor={tight ? "start" : "middle"}>
              <rect x={cx - z / 2} y={base - z} width={z} height={z} rx={Math.min(4, z / 5)} fill={cat[x.curve ? 1 : 0]} />
              <text x={tx} y={ty} fontSize={14} fontWeight={600} fill={t.text.primary}>{x.name}</text>
              <text x={tx} y={ty + 18} fontSize={13} fill={t.text.secondary}>{x.sub}</text>
              <text x={tx} y={ty + 37} fontSize={14.5} fontWeight={650} fill={t.text.primary}>{x.size}</text>
            </g>
          );
        })}
      </svg>
      <Legend items={[{ color: cat[1], text: "with elliptic curves" }, { color: cat[0], text: "from the notes" }]} />
      </div>
      <StableCaption index={at} items={COSTS.map(c => <><b>{c.label}.</b> {c.detail}</>)} />
    </div>
  );
}

export default function PasswordsAndLotteries() {
  return (
    <Page title="Notes 17 · Passwords, lotteries and pseudonyms" width="wide" summary="How a server can turn your password into a strong key without seeing it, and how the same kind of tool makes lottery numbers that everyone can check. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>A password is a bad key. People pick from a small set, and a computer can run through that set in no time. A good key is long and random, and hard to remember. So how can a password protect anything worth stealing?</Text>
        <Text>With a recipe that has a secret key inside. If a server keeps the key, it has to take part in every guess, so it can count. It still never sees your password.</Text>
        <Text>If you keep the key, the recipe gives you a lottery number that you cannot choose and that everyone can check. Today's versions mostly rest on elliptic curves, which a large quantum computer would break. Three notes rebuild them from other material.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Offline guessing", "A thief has a copy of the data and tries passwords at home. Nobody can count the tries or stop them."],
            ["Online guessing", "Every try has to go through a server. The server can count, and say no."],
            ["Blinding", "Mixing a random number into a value before you hand it over. You can take it out again later, and nobody else can."],
            ["Keyed function", "A recipe with a secret key inside. Without the key, nobody can work out the result. HMAC is one."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Hashes, HMAC, and why passwords need slow, salted hashes: CS 1.",
              "Keys in hardware, and quorums of several people: CS 9.",
              "Quantum computers and elliptic curves: CS 18.",
              "How a few of many shares give a secret back: Notes 11.",
            ]} />
            <Fold title="Edge case: what if the password is good?" level={3}>
              <Text>If a password manager made your password long and random, guessing at home gets nowhere. All of this is for secrets that a person has to remember: a PIN, or the one password that opens the password manager.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A stolen password file has no counter">
        <Text>A website should keep only a salted hash of your password: a fingerprint with a random extra mixed in. Suppose a thief copies that file, and your password is a short PIN. On the left, your browser does the thief's work for real: one SHA-256 for each try, counting up from zero. A graphics card can do about 20 billion a second.</Text>
        <GuessRace />
        <Fold title="How it works" hint="why slow hashes help, and where they stop">
          <Text>That is why passwords get slow hashes: bcrypt, scrypt, Argon2 or PBKDF2. In one public test, a graphics card managed over 100,000 times fewer tries against bcrypt than against SHA-256. That helps a good password a lot. It cannot save a six-digit PIN. Even if each try took a hundred times longer than that, the card would be through all million PINs in nine minutes.</Text>
          <Fold title="Technical detail" level={2} hint="a limit, and a key kept elsewhere">
            <Text>NIST's guidelines for logins ask for both: a slow, salted hash in the file, and a login that stops after at most 100 wrong tries in a row. They also recommend a second, keyed hash, with the key kept somewhere else, for example in an HSM. Then whoever steals only the file can test nothing at home.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "A limit per account does not stop somebody who tries one popular password on a million accounts. So sites should refuse popular passwords.",
                "A limit can be turned against you. A stranger types wrong passwords on purpose, and you are locked out.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A server can help without learning the password">
        <Text>So put a secret key into another server, away from the file, and let every guess pass through it. That server should count the requests, yet never see what you ask. A random number makes that possible: you blind the password, the server uses its key, and you take the blinding out again. The numbers below are real, only far too small to be safe.</Text>
        <BlindHelp />
        <Fold title="How it works" hint="what did the server learn?">
          <Text>Nothing about the password. Say the server saw the number {num(SEEN)}. Here are six passwords, and for each one the random number that would have led to exactly that. All six fit equally well, and so does every other password.</Text>
          <Table columns={["Password", "As a number", "Random number"]} rows={FITS} />
          <Fold title="Technical detail" level={2} hint="its name, and where it is used">
            <Text>The tool is called an oblivious pseudorandom function, or OPRF. Oblivious, because the server does not see what it works on. Pseudorandom, because without the key the results look like pure chance. RFC 9497 describes it for elliptic curves.</Text>
            <Text>OPAQUE (RFC 9807) is a login built on it, in which the server never sees your password, not even when you sign up. Privacy Pass (RFC 9576) can use it for tokens that show you passed a check, without showing who you are.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The server still sees that you asked, and when.",
                "If a thief gets both the password file and the server's key, guessing at home is back. So keep the slow hash as well.",
                "A server could use a special key for you alone, and recognize you by it later. So there is a version in which you can check that it used its published key.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Several servers, and no single one has to be trusted">
        <Text>One helper is one thing to steal and one thing to lose. So share the job. Say that any three of seven servers give you your key back (three is the threshold), and that two bad ones together learn nothing that helps them guess at home. How often must messages go back and forth? Press a square. In this example each honest server answers ten requests and then stops.</Text>
        <ServersMap />
        <Text>Several servers can allow more guesses than the ten of a single helper. But if a single helper turns bad, there is no limit at all.</Text>
        <Fold title="How it works" hint="why one round trip can fail">
          <Text>Take two servers. You need both, and one of them is bad. In a single round trip you must send everything before you hear anything. Look at your message to the first server. There are two cases:</Text>
          <BulletList items={[
            "It fits only your password. Then the first server, if it is the bad one, can test passwords against it at home.",
            "It fits a second password as well. Then the second server, if it is the bad one, can make such a message itself, send it to the first, and test two passwords with one answer.",
          ]} />
          <Text>A second round trip is the way out. First the servers send you pieces of a random number. You hash them together with your password and send back the result. A bad server does not know the honest one's piece, so it has nothing to test against.</Text>
          <Fold title="Technical detail" level={2} hint="tickets, and what is not ruled out">
            <Text>The field calls this password-protected secret sharing. In note 9 the pieces belong to one-time tickets, which you hand out when you set the key up. If the servers disagree about which ticket is next, a third round trip sorts it out.</Text>
            <Text>The proof about one round trip covers designs made from hash functions. A design with an OPRF is not ruled out, and it manages with one. A blinded message fits every password, but each time with another random number. At real sizes, nobody has published a way to work out a second one with today's computers.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Each recovery uses up a ticket. When they are gone, so is the key. A stranger who knows your user name can use them up, and a bad server can refuse or lie, so that your try fails.",
                "A server restored from an old backup forgets which tickets were used. After that, bad servers may be able to guess at home.",
                "This is not the quorum of an HSM (CS 9). There, several people must agree. Here one person with one password needs several machines.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A lottery number that nobody can choose">
        <Text>Some blockchains draw lots, again and again and without a referee, to decide who writes the next block. If everyone draws their own number, what stops a cheat? Each of these eight players has sealed a secret: its hash, called a commitment, is on a public list. Then a public random number is drawn, called a beacon, and everyone's own number follows from it. Try to cheat.</Text>
        <SealedLottery />
        <Fold title="How it works" hint="one number, and no choice">
          <Text>Nobody can choose a number, because the secrets were sealed before the public number was known. Nobody can foresee yours, because only you know your secret. And everyone can check it afterwards. A recipe that does all three, draw after draw, is called a verifiable random function, or VRF.</Text>
          <Fold title="Technical detail" level={2} hint="why an ML-DSA signature will not do">
            <Text>RFC 9381 describes a VRF you almost own already: sign the input with RSA, without any random number, and hash the signature. A properly made RSA key has only one such signature for each message. With ECDSA or ML-DSA the signer can make many valid signatures for one message, and keep the lucky one.</Text>
            <Text>In a lottery the players make their own keys, and a cheat could make a bad RSA key on purpose. There the elliptic-curve version is the better choice, with a proof of about 80 bytes. It computes the same thing as the blind helper above. Only this time the owner of the key sees the input, and has to prove the result.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The picture seals one secret for one draw. Note 13 seals about a million at once in a hash tree (CS 21). A winner then shows one secret and 20 hashes: 16 + 20 × 32 = 656 bytes.",
                "A winner who does not like the result can keep quiet. The rules have to say what happens then.",
                "Whoever signs up a thousand times has a thousand tickets. This tool does not count heads.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The same tool gives out pseudonyms">
        <Text>Now feed the tool the name of a website instead of a draw. Out comes a name tag that only you can make: the same on every visit, and different on every other site. A site can recognize you without knowing who you are. From the tags alone, two sites cannot tell that they have the same visitor. Here your browser has made name tags for three people:</Text>
        <Table columns={["Website", ...MEMBERS]} rows={TAGS} />
        <Fold title="How it works" hint="the proof, and names in a public log">
          <Text>A real name tag comes with a proof, which the table leaves out. An ordinary proof would give you away: it is checked with your public key, and that is the same at both sites. So you prove only that the tag belongs to somebody on a list. The next fold shows what that costs.</Text>
          <Text>The same tool also hides names in public logs. Anyone can read the host names in the logs of public certificates (CS 7). For a log of people and their keys that would be a leak: anyone could copy the list of users.</Text>
          <Text>The current internet draft for such logs therefore files each person under the output of a VRF. The log can prove that it used the right label. An outsider cannot get from the label back to the name.</Text>
          <Fold title="Technical detail" level={2} hint="one of a thousand members">
            <Text>Note 13 builds such a proof: one of 1,024 listed members made this name tag, and it does not say which one. By the note's count it takes 4,428 bytes, and only 31 more for a million members. The price: whoever checks it has to read the whole list, 42 million bytes for a million members.</Text>
            <Fold title="Edge cases" level={3}>
              <Text>A name tag hides the link between two sites. It does not hide you. If you give both sites the same e-mail address, they can still connect the two.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What it costs to leave elliptic curves">
        <Text>A large quantum computer would break elliptic curves, and with them most tools of this kind in use today. No such computer has been shown in public (CS 2). The three notes ask what a replacement would cost. The areas are drawn to scale, by the notes' own counts.</Text>
        <CostSquares />
        <Fold title="How it works" hint="where the bytes go">
          <Text>In note 5, 44,000 of the 62,500 bytes prove that the request is well made. Without that proof, a cheat could work out the server's key from the answers to broken requests. By the note's count, about 2.2 million of them are enough for its smallest version. Time matters less: the note measured 30 thousandths of a second for you and 4 for the server.</Text>
          <Fold title="Technical detail" level={2} hint="not all equally strong">
            <Text>The squares do not all promise the same strength. By its own estimates, note 5 reaches category 3, the level of AES-192, against two kinds of attack. It claims that level for nothing else. Note 13 aims at category 1, the level of AES-128. So do the 102 bytes of note 9, at best.</Text>
            <Fold title="Edge case: safe from quantum computers?" level={3}>
              <Text>The notes leave out the one part that a quantum computer is known to break. That is no promise that the replacements hold. The notes say so themselves: the old function in note 5 has had little study, and the designs of note 13 are new. So far only their own author has tried to break those.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Each note rebuilds one of these tools without elliptic curves. Note 5 does the single helper, note 9 the several servers, note 13 the lottery and the name tags. None of them is a standard or a product. The notes change nothing for your certificates, and stored passwords still need slow, salted hashes.</Text>
        <Trust>By the notes' own records, Lean accepts the proofs of their main results, which treat hash functions as ideal and in places assume that a problem is hard. Sizes, speeds and attack costs are their own measurements and estimates. An outside audit, made with AI help, rebuilt the proofs of note 9 and found no gap. It did not rebuild those of note 5 and note 13, and it reports that note 5's stored check results do not match the published files. So for those two you have only the notes' own word so far. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="Note 5: a blind helper without elliptic curves" hint="Sylvanite, an OPRF">
          <Text>Like the version in RFC 9497, it needs one request and one answer. It is built from lattices, the material behind ML-KEM, and from an old function of number theory. Once you have checked the server's public key, your privacy against that server rests on no hard problem, only on an ideal hash function.</Text>
          <Fold title="How the proof works" level={2} hint="working on a locked key">
            <Text>The server publishes its key in encrypted form. You can work on it without opening it: you mix in your password and a random number. The server opens the result, sees only a random-looking number, does its fixed step and sends that back.</Text>
            <Text>Each request also carries 39 hidden tests. A coin flip decides whether a test is a copy of your question or a dummy whose answer you know. To change your answer unnoticed, a server would have to guess all 39 flips. That works about once in 550 billion tries.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "The hidden tests convince only you. And the small chance adds up. Say a server cheats a million users for a year, as often as the note's software lets it. The chance that one of them accepts a wrong answer is then at most about 1 in 190.",
                "The old function has not been tied to a well-known hard problem. The note has to assume that it is hard.",
                "The server's key is hidden by a lattice problem. By the note's own account, its numbers meet the conditions of a theorem behind the quantum attack that Anthropic published in November 2026 (CS 18), and ML-KEM's do not. As published, the attack costs far more than any computer can do, and the note does not rule out cheaper forms.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(5)]} />
        </Fold>
        <Fold title="Note 9: a hash function and safe connections are enough" hint="password-protected secret sharing">
          <Text>With a hash function and safe connections, one round trip works exactly when the servers you need are more than twice as many as those that may be bad. Two round trips work whenever at least one of the servers you use is honest.</Text>
          <Fold title="How the proof works" level={2} hint="an attacker for every design">
            <Text>The hard part is to show that one round trip fails for every design, not for one in particular. The note's attacker first learns which inputs the honest side has probably hashed, a method you may know from Notes 3. After that, one of the two cases above must apply.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "The design with two round trips is not the first of its kind. It closely resembles BeaverDam, published by four other authors in 2026, and the note says so.",
                "It is no product for everyday logins. The number of recoveries is fixed when you set the key up, and a new password needs a new user name.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(9)]} />
        </Fold>
        <Fold title="Note 13: lottery numbers and name tags" hint="verifiable random functions">
          <Text>There is no single winner here, but a design for each job. Numbered draws can use tickets of 32 bytes or a table of sealed numbers. For any other input there are two designs made from a cipher, and one with small proofs under a very large key.</Text>
          <Fold title="How the proof works" level={2} hint="two different ideas">
            <Text>The first idea is the one in the picture: seal all future secrets before the public number is known, and a hash is all you need. The second idea keeps the key of a cipher secret, and proves that the number came out of that cipher. The proof gives nothing else away. It is a zero-knowledge proof.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "The cipher designs have no safety margin at their level, and the note says that they cannot reach a higher one.",
                "How well the cipher designs hide a number from somebody with a quantum computer is proved only weakly, or not at all.",
                "The note proposes none of its designs to the systems that use such numbers today.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(13)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people behind the tools, and one whose old idea came back in note 5.</Text>
        <People people={PEOPLE} />
        <Fold title="An envelope lined with carbon paper" hint="where blinding comes from">
          <Text>David Chaum introduced blind signatures in the early 1980s. The usual picture is a ballot in an envelope lined with carbon paper. An official signs the outside without seeing the vote, and the signature presses through. The random number in this lesson plays the part of the envelope.</Text>
          <Fold title="Where the picture stops" level={2}>
            <Text>Everyone can check a signature, at any time. A result from the blind helper is not signed. Whoever sees it later needs the server's secret key, or has to ask the server again.</Text>
          </Fold>
        </Fold>
        <Fold title="A blind helper you may already use" hint="in a browser">
          <Text>Microsoft Edge can warn you when a saved password turns up in a list of stolen ones. By Microsoft's own account, the browser gets a keyed fingerprint of the login through an OPRF, so that the server does not learn the password.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "A password is too weak to be a key, because a thief with a copy can try them all at home.",
          "The cure is a server that takes part in every guess and counts. Thanks to blinding it never learns the password.",
          "Several servers can share the job, so that a few bad ones still cannot guess at home.",
          "A verifiable random function gives you one number per draw. You cannot choose it, and everyone can check it.",
          "Today's versions mostly rest on elliptic curves. The notes show other ways. Some are small, some are large, and all are new.",
          "The notes change nothing for certificates, and passwords still need slow, salted hashes.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Hashes, and why passwords need slow ones", href: "#/lesson/1?s=hashes-fingerprints-for-data" },
          { title: "CS 9 · Quorums (when several people must agree)", href: "#/lesson/9?s=backup-quorum-high-availability-and-the-cloud" },
          { title: "CS 7 · Public certificates and their logs", href: "#/lesson/7?s=from-request-to-padlock-animated-with-certificate-transparency" },
          { title: "CS 21 · Hash trees in Merkle Tree Certificates", href: "#/lesson/21?s=merkle-tree-certificates-mtc" },
          { title: "CS 18 · What quantum computers would break", href: "#/lesson/18?s=in-plain-english" },
          { title: "Notes 11 · Splitting a secret between friends", href: "#/lesson/32" },
        ]} />
        <Fold title="Sources" hint="notes, standards, papers, people">
          <LinkCards links={[
            noteCard(5), noteCard(9), noteCard(13),
            { title: "RFC 9497: oblivious pseudorandom functions", site: "RFC Editor", href: "https://www.rfc-editor.org/rfc/rfc9497" },
            { title: "RFC 9381: verifiable random functions", site: "RFC Editor", href: "https://www.rfc-editor.org/rfc/rfc9381" },
            { title: "RFC 9807: the OPAQUE login", site: "RFC Editor", href: "https://www.rfc-editor.org/rfc/rfc9807" },
            { title: "RFC 9576: Privacy Pass, the architecture", site: "RFC Editor", href: "https://www.rfc-editor.org/rfc/rfc9576" },
            { title: "RFC 9578: Privacy Pass, issuing tokens", site: "RFC Editor", href: "https://www.rfc-editor.org/rfc/rfc9578" },
            { title: "SP 800-63B-4: guidelines for logins", site: "NIST", href: "https://pages.nist.gov/800-63-4/sp800-63b.html" },
            { title: "Key Transparency Architecture, draft", site: "IETF", href: "https://datatracker.ietf.org/doc/draft-ietf-keytrans-architecture/" },
            { title: "Hashcat speeds on one graphics card, 2022", site: "GitHub", href: "https://gist.github.com/Chick3nman/32e662a5bb63bc4f51b847bb422222fd" },
            { title: "Verifiable random functions, 1999", site: "MIT", href: "https://people.csail.mit.edu/silvio/Selected%20Scientific%20Papers/Pseudo%20Randomness/Verifiable_Random_Functions.pdf" },
            { title: "Password-protected secret sharing, 2010", site: "IACR", href: "https://eprint.iacr.org/2010/561" },
            { title: "Password-protected secret sharing in one round trip, 2014", site: "IACR", href: "https://eprint.iacr.org/2014/650" },
            { title: "BeaverDam, 2026", site: "IACR", href: "https://eprint.iacr.org/2026/2794" },
            { title: "Password Monitor in Microsoft Edge", site: "Microsoft Research", href: "https://www.microsoft.com/en-us/research/blog/password-monitor-safeguarding-passwords-in-microsoft-edge/" },
            { title: "An outside audit of the collection, made with AI help", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit" },
            { title: "Blind signature", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Blind_signature" },
            { title: "David Chaum", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/David_Chaum" },
            { title: "Silvio Micali", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Silvio_Micali" },
            { title: "Michael O. Rabin", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Michael_O._Rabin" },
            { title: "Salil Vadhan", site: "Harvard", href: "https://salil.seas.harvard.edu/" },
            { title: "Miller-Rabin primality test", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Miller-Rabin_primality_test" },
            { title: "Hugo Krawczyk", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Hugo_Krawczyk" },
            { title: "Ivan Damgård", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Ivan_Damg%C3%A5rd" },
            { title: "Merkle-Damgård construction", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Merkle-Damg%C3%A5rd_construction" },
          ]} />
        </Fold>
      </Section>

    </Page>
  );
}
