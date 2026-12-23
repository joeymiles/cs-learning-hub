// Lesson 36 in the code; Notes 15 on screen. Written from note 12 of crypto-notes (the link is in shell/notelist.ts) and
// the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useState, useMemo, Fold } from "../kit";
import { FlowPlayer, Legend, People, Reading, Trust, num, useGrow, useRoom } from "../kit/figures";
import type { FlowStep, Person, Term } from "../kit/figures";
import { numbers, sha256 } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Shafi Goldwasser", known: "Professor at MIT. Co-inventor of zero-knowledge proofs (1985)", here: "One of the three who showed that a proof can keep its secret" },
  { name: "Silvio Micali", known: "Professor at MIT. Co-inventor of zero-knowledge proofs (1985) and of verifiable random functions (1999)", here: "The second of the three" },
  { name: "Charles Rackoff", known: "Professor emeritus at the University of Toronto. Co-inventor of zero-knowledge proofs, and author, with Luby, of the classic proof about Feistel ciphers (1988)", here: "The third" },
  { name: "Torben Pedersen", known: "Cryptographer. Doctorate at Aarhus University in 1992, with a thesis on secret sharing", here: "The envelope that adds is called a Pedersen commitment" },
  { name: "Ian Miers", known: "Assistant professor at the University of Maryland. Co-author of Zerocash, the design of 2014 behind Zcash", here: "Showed with Sean Bowe how validators could forget old marks" },
  { name: "Sean Bowe", known: "Cryptographic engineer. Co-author of Halo, a way to make proofs about proofs without a trusted setup", here: "Proposed Tachyon in April 2025, the protocol that the note studies" },
  { name: "Taylor Hornby", known: "Independent security researcher, and co-author of the Zcash specification", here: "Found a hole in the program behind Zcash's proofs, in May 2026" },
  { name: "Peter Shor", known: "Professor at MIT. Found the quantum algorithm of 1994 that would break RSA and elliptic-curve keys", here: "The reason to look for something other than curves" },
];

export const TERMS: Term[] = [
  ["Commitment", "A sealed envelope made of numbers: it hides a value, and the value cannot be swapped later."],
  ["Pedersen commitment", "An envelope made from points of an elliptic curve. Add two of them, and you have an envelope for the sum."],
  ["Hiding and binding", "The two promises of an envelope. Hiding: nobody can tell what is inside. Binding: its maker cannot open it as something else."],
  ["Nullifier", "The mark that a hidden coin leaves when it is spent. The same coin always gives the same mark, so it cannot be spent twice."],
  ["Zero-knowledge proof", "Shows that something is true and gives nothing else away."],
  ["Range proof", "Shows that a hidden amount is neither below zero nor too large."],
  ["Turnstile", "A public count of what goes into a pool of hidden coins and what comes out. No more can come out than went in."],
  ["Shor's algorithm", "A quantum method that works out the private key behind an RSA or elliptic-curve public key."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

/* ---------- One page of the ledger, and three readers. The prints are real SHA-256 values of made-up coins. ---------- */
const READERS: { id: string; label: string; detail: string }[] = [
  { id: "all", label: "Everyone", detail: "Three payments were made. Each one spent a coin and made two new ones. Which coin, for whom and how much, the page does not say." },
  { id: "alice", label: "Alice", detail: "Alice got a coin of 5 in payment 1. She knows that the mark in payment 3 belongs to it, because her own wallet made that mark. The new coins are 3 for Bob and 2 back to her." },
  { id: "bob", label: "Bob", detail: "Bob knows what is in one envelope, the coin of 3 that is his. A locked message in the payment tells him. The page does not say which coin paid for it, or how much Alice kept." },
];
const print = (...parts: (string | number)[]) => { const h = sha256(parts.join("|")); return `${h.slice(0, 4)} ${h.slice(4, 8)}`; };
type Coin = { print: string; amount?: number; owner?: string };
const LINES: { mark: string; coins: Coin[] }[] = [
  { mark: print("mark", 1), coins: [{ print: print("coin", 5, "Alice", 1), amount: 5, owner: "Alice" }, { print: print("coin", 2) }] },
  { mark: print("mark", 3), coins: [{ print: print("coin", 4) }, { print: print("coin", 5) }] },
  { mark: print("mark", "coin", 5, "Alice", 1), coins: [{ print: print("coin", 3, "Bob", 6), amount: 3, owner: "Bob" }, { print: print("coin", 2, "Alice", 7), amount: 2, owner: "Alice" }] },
];

/** An envelope, its middle at x and y. With a color it is open, and the amount can be read. */
function Envelope({ x, y, w, color, ink, text }: { x: number; y: number; w: number; color?: string; ink?: string; text?: string }) {
  const t = useGrokTheme(), h = w * 0.62;
  return (
    <g transform={`translate(${x - w / 2} ${y - h / 2})`}>
      {color && <polygon points={`2,4 ${w / 2},${-h * 0.5} ${w - 2},4`} fill={color} fillOpacity={0.3} stroke={color} strokeWidth={2} strokeLinejoin="round" />}
      <rect width={w} height={h} rx={5} fill={color ?? t.bg.base} stroke={color ?? t.border.strong} strokeWidth={2} />
      {color ? <text x={w / 2} y={h / 2 + 7} textAnchor="middle" fontSize={20} fontWeight={700} fill={ink} fontFamily={t.font.family}>{text}</text>
        : <path d={`M2,3 L${w / 2},${h * 0.58} L${w - 2},3`} fill="none" stroke={t.border.strong} strokeWidth={2} strokeLinejoin="round" />}
    </g>
  );
}

function LedgerPage() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [who, setWho] = useState("all");
  const k = Math.max(0, READERS.findIndex(r => r.id === who)), cat = t.dataviz.categorical, sans = { fontFamily: t.font.family }, mono = { fontFamily: t.font.mono };
  const hue = (owner?: string) => (owner === "Bob" ? cat[2] : cat[0]), alice = who === "alice", reads = (c: Coin) => alice ? !!c.owner : who === "bob" && c.owner === "Bob";
  const top = tight ? 6 : 42, rowH = tight ? 142 : 116, H = top + 3 * rowH + 4, ew = tight ? 58 : 68, sw = tight ? 72 : 82;
  const xs = tight ? [W * 0.17, W * 0.5, W * 0.83] : [W * 0.27, W * 0.52, W * 0.72], mid = (i: number) => top + i * rowH + (tight ? 66 : 46);
  // the line from Alice's old coin to its mark, and the words beside it where there is room for them
  const from = xs[0] + sw / 2, to = xs[1] - ew / 2, lane = tight ? (from + to) / 2 : from + 26, room = to - lane - 18;
  const words = tight || room < 60 ? [] : room > 90 ? ["the same coin"] : ["the same", "coin"];
  return (
    <div ref={box}>
      <Segmented options={READERS.map(r => ({ value: r.id, label: r.label }))} value={who} onChange={setWho} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Three payments on the ledger, each with a mark, two envelopes and a proof. ${READERS[k].detail}`}>
        <rect x={1} y={1} width={W - 2} height={H - 2} rx={14} fill={t.fill.secondary} stroke={t.border.default} strokeWidth={1.5} />
        {!tight && [["Coin spent", xs[0]], ["New coins", (xs[1] + xs[2]) / 2], ["Proof", W * 0.905]].map(([text, x]) => <text key={String(text)} x={Number(x)} y={29} textAnchor="middle" fontSize={14} fontWeight={600} fill={t.text.secondary} {...sans}>{text}</text>)}
        {LINES.map((line, i) => {
          const y = mid(i), mine = alice && i === 2;
          return (
            <g key={line.mark}>
              {(i > 0 || !tight) && <line x1={14} x2={W - 14} y1={top + i * rowH} y2={top + i * rowH} stroke={t.border.default} />}
              <text x={tight ? 14 : 22} y={tight ? top + i * rowH + 24 : y + 5} fontSize={14} fontWeight={650} fill={t.text.primary} {...sans}>{`Payment ${i + 1}`}</text>
              <g transform={`translate(${xs[0]} ${y}) rotate(-5)`}>
                <rect x={-sw / 2} y={-16} width={sw} height={32} rx={6} fill={mine ? cat[0] : t.bg.base} stroke={mine ? cat[0] : t.border.strong} strokeWidth={2.5} />
                <text y={5} textAnchor="middle" fontSize={14} fontWeight={700} fill={mine ? "#FFFFFF" : t.text.secondary} {...sans}>spent</text>
              </g>
              <text x={xs[0]} y={y + 43} textAnchor="middle" fontSize={tight ? 12 : 13} fill={t.text.secondary} {...mono}>{line.mark}</text>
              {line.coins.map((c, j) => (
                <g key={c.print}>
                  <Envelope x={xs[j + 1]} y={y} w={ew} color={reads(c) ? hue(c.owner) : undefined} ink={c.owner === "Bob" ? "#0D0D0D" : "#FFFFFF"} text={String(c.amount)} />
                  <text x={xs[j + 1]} y={y + 43} textAnchor="middle" fontSize={tight ? 12 : 13} fill={t.text.secondary} {...mono}>{c.print}</text>
                  {reads(c) && <text x={xs[j + 1]} y={y + (tight ? 61 : 62)} textAnchor="middle" fontSize={13} fontWeight={650} fill={t.text.primary} {...sans}>{`for ${c.owner}`}</text>}
                </g>
              ))}
              <text x={tight ? W - 14 : W * 0.905} y={tight ? top + i * rowH + 24 : y + 5} textAnchor={tight ? "end" : "middle"} fontSize={14} fontWeight={600} fill={t.text.success} {...sans}>{tight ? "proof valid" : "valid"}</text>
            </g>
          );
        })}
        {alice && <path d={`M${to - 2},${mid(0)} H${lane + 8} Q${lane},${mid(0)} ${lane},${mid(0) + 8} V${mid(2) - 8} Q${lane},${mid(2)} ${lane - 6},${mid(2)} H${from + 2}`} fill="none" stroke={cat[0]} strokeWidth={3} />}
        {alice && words.map((word, i) => <text key={word} x={lane + 10} y={mid(1) + 5 + (i - (words.length - 1) / 2) * 17} fontSize={13} fontWeight={650} fill={t.text.primary} {...sans}>{word}</text>)}
      </svg>
      <StableCaption index={k} items={READERS.map(r => <><b>{r.label}.</b> {r.detail}</>)} />
    </div>
  );
}

/* ---------- A real elliptic curve, only tiny: y² = x³ + 5 on a clock with 103 hours ---------- */
type Point = readonly [number, number] | null;      // null: the zero point, which has no place in the picture
const HOURS = 103, COUNT = 97;                      // the curve has 97 points, the zero point among them
const wrap = (n: number, m: number) => ((n % m) + m) % m;
const inverse = (n: number, m: number) => { let i = 1; while ((i * wrap(n, m)) % m !== 1) i++; return i; };
const minus = (a: Point): Point => a && [a[0], wrap(-a[1], HOURS)];
function plus(a: Point, b: Point): Point {
  if (!a || !b) return a || b;
  if (a[0] === b[0] && (a[1] + b[1]) % HOURS === 0) return null;
  const slope = wrap(a[0] === b[0] ? 3 * a[0] * a[0] * inverse(2 * a[1], HOURS) : (b[1] - a[1]) * inverse(b[0] - a[0], HOURS), HOURS);
  const x = wrap(slope * slope - a[0] - b[0], HOURS);
  return [x, wrap(slope * (a[0] - x) - a[1], HOURS)];
}
/** a added to itself, k times in all. */
function times(k: number, a: Point): Point {
  let out: Point = null;
  for (let n = wrap(k, COUNT), p = a; n > 0; n >>= 1, p = plus(p, p)) if (n & 1) out = plus(out, p);
  return out;
}
const same = (a: Point, b: Point) => (a && b ? a[0] === b[0] && a[1] === b[1] : a === b);
const SPOTS = Array.from({ length: HOURS * HOURS }, (_, i): [number, number] => [Math.floor(i / HOURS), i % HOURS]).filter(([x, y]) => (y * y - x * x * x - 5) % HOURS === 0);
// Two fixed points that everyone knows. The second comes out of a hash, so nobody chose how it hangs together with the first.
const FIRST: Point = SPOTS[0], SECOND: Point = SPOTS[parseInt(sha256("second point").slice(0, 8), 16) % SPOTS.length];
const seal = (amount: number, mask: number) => plus(times(amount, FIRST), times(mask, SECOND));
const place = (p: Point) => (p ? `(${p[0]}, ${p[1]})` : "zero");
const plain = (n: number) => String(n).replace("-", "−");

/** Three random numbers with which no envelope of the next figure is the zero point, so that each one can be drawn. */
function masks(round: number): number[] {
  const next = numbers(round * 31), amounts = Array.from({ length: 21 }, (_, i) => i - 10);
  for (;;) {
    const r = [0, 1, 2].map(() => 1 + Math.floor(next() * (COUNT - 1)));
    if ([...r, r[0] - r[1] - r[2]].every(m => amounts.every(v => seal(v, m)))) return r;
  }
}
const SUMS: { label: string; detail: string }[] = [
  { label: "The books balance", detail: "The amounts have canceled out, and what is left is made of Alice's random numbers alone. So the number that she shows gives the same point. No amount had to be named." },
  { label: "Something is left over", detail: "The amounts do not cancel, so the number that Alice shows gives another point. Everyone refuses the payment." },
  { label: "Accepted, and still wrong", detail: "One new coin is worth more than the old one, and an amount below zero evens it out. The sum cannot see that. The next section deals with it." },
];
const ROWS = ["Amount spent", "For Bob", "Back to Alice", "What is left"];

function AddingUp() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [bob, setBob] = useState(3);
  const [back, setBack] = useState(2);
  const [round, setRound] = useState(8);
  const r = useMemo(() => masks(round), [round]);
  const total = wrap(r[0] - r[1] - r[2], COUNT), amounts = [5, bob, back, 5 - bob - back], mask = [...r, total];
  const sealed = [5, bob, back].map((v, i) => seal(v, r[i])), left = plus(plus(sealed[0], minus(sealed[1])), minus(sealed[2])), shown = times(total, SECOND);
  const ok = same(left, shown), below = Math.min(bob, back) < 0, k = !ok ? 1 : below ? 2 : 0;
  const cat = t.dataviz.categorical, tone = [cat[0], cat[2], cat[1]], ink = ["#FFFFFF", "#0D0D0D", "#0D0D0D"], sans = { fontFamily: t.font.family }, mono = { fontFamily: t.font.mono };
  const g = tight ? Math.min(W, 300) : Math.min(360, Math.round(W * 0.36)), L = tight ? W : W - g - 30, pitch = tight ? 38 : 45, head = tight ? 44 : 52;
  const at = tight ? { amount: L * 0.385, mask: L * 0.555, wall: L * 0.655, dot: L * 0.705, text: L * 0.745 } : { amount: L * 0.4, mask: L * 0.54, wall: L * 0.63, dot: L * 0.69, text: L * 0.73 }, rowY = (i: number) => head + i * pitch + pitch / 2 + (i > 2 ? 6 : 0), end = rowY(4) + pitch / 2 + 6;
  const gx = tight ? (W - g) / 2 : W - g, gy = tight ? end + 58 : 1, H = tight ? gy + g + 2 : Math.max(g + 2, end + 42), rim = 12, cell = (g - 2 * rim) / HOURS;
  const X = (p: Point) => gx + rim + ((p ? p[0] : 0) + 0.5) * cell, Y = (p: Point) => gy + g - rim - ((p ? p[1] : 0) + 0.5) * cell;
  const dot = (x: number, y: number, i: number) => <g key={i}><circle cx={x} cy={y} r={9} fill={tone[i]} stroke={t.bg.base} strokeWidth={1.5} /><text x={x} y={y + 4.5} textAnchor="middle" fontSize={12} fontWeight={700} fill={ink[i]} {...sans}>{i + 1}</text></g>;
  const ring = (x: number, y: number) => <circle cx={x} cy={y} r={8} fill="none" stroke={t.text.primary} strokeWidth={3} />;
  const mark = (x: number, y: number) => <circle cx={x} cy={y} r={4.5} fill={ok ? t.text.success : t.text.danger} />;
  const slider = (label: string, value: number, set: (v: number) => void, min: number, max: number) => (
    <label style={{ flex: "1 1 260px", minWidth: 0, ...t.font.label, color: t.text.primary, fontFamily: t.font.family }}>
      {`${label}: ${plain(value)}`}
      <input type="range" min={min} max={max} value={value} onChange={e => set(Number(e.target.value))} style={{ display: "block", width: "100%", margin: "6px 0 0", accentColor: t.fill.accent }} />
    </label>
  );
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: "12px 32px", flexWrap: "wrap" }}>{slider("New coin for Bob", bob, setBob, 0, 9)}{slider("New coin back to Alice", back, setBack, -4, 5)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 16 }} role="img" aria-label={`Alice seals ${amounts.slice(0, 3).map(plain).join(", ")}. The first envelope minus the other two is ${place(left)}. The number that she shows, ${total}, gives ${place(shown)}, ${ok ? "the same point" : "another point"}.`}>
        <rect x={L * 0.31} y={1} width={at.wall - L * 0.31 - 3} height={rowY(3) + pitch / 2} rx={12} fill={t.fill.secondary} />
        <rect x={at.wall + 3} y={1} width={L - at.wall - 4} height={end - 2} rx={12} fill="none" stroke={t.border.default} strokeWidth={1.5} />
        <text x={(L * 0.31 + at.wall) / 2} y={18} textAnchor="middle" fontSize={13} fontWeight={600} fill={t.text.primary} {...sans}>{tight ? "Alice knows" : "Only Alice knows"}</text>
        <text x={(at.wall + L) / 2} y={18} textAnchor="middle" fontSize={13} fontWeight={600} fill={t.text.primary} {...sans}>Everyone sees</text>
        {([[at.amount, "amount"], [at.mask, "random"], [(at.wall + L) / 2, "envelope"]] as const).map(([x, text]) => <text key={text} x={x} y={37} textAnchor="middle" fontSize={12} fill={t.text.secondary} {...sans}>{text}</text>)}
        <line x1={0} x2={L - 8} y1={rowY(3) - pitch / 2 - 3} y2={rowY(3) - pitch / 2 - 3} stroke={t.border.strong} />
        {ROWS.map((name, i) => (
          <g key={name}>
            <text x={0} y={rowY(i) + 5} fontSize={tight ? 13 : 15} fontWeight={600} fill={t.text.primary} {...sans}>{name}</text>
            <text x={at.amount} y={rowY(i) + 6} textAnchor="middle" fontSize={tight ? 16 : 19} fontWeight={650} fill={amounts[i] < 0 || (i === 3 && amounts[3]) ? t.text.danger : t.text.primary} {...sans}>{plain(amounts[i])}</text>
            <text x={at.mask} y={rowY(i) + 5} textAnchor="middle" fontSize={tight ? 13 : 15} fill={t.text.secondary} {...mono}>{mask[i]}</text>
            {i < 3 ? dot(at.dot, rowY(i), i) : ring(at.dot, rowY(i))}
            <text x={at.text + 6} y={rowY(i) + 5} fontSize={tight ? 12 : 15} fill={t.text.primary} {...mono}>{place(i < 3 ? sealed[i] : left)}</text>
          </g>
        ))}
        <text x={0} y={rowY(4) + 5} fontSize={tight ? 13 : 14} fill={t.text.primary} {...sans}>{tight ? `Alice shows ${total}. It gives:` : `Alice shows ${total}. The second point, ${total} times:`}</text>
        {mark(at.dot, rowY(4))}
        <text x={at.text + 6} y={rowY(4) + 5} fontSize={tight ? 12 : 15} fill={t.text.primary} {...mono}>{place(shown)}</text>
        <rect x={1} y={end + 6} width={L - 2} height={33} rx={8} fill={k === 1 ? t.fill.dangerSubtle : k === 2 ? t.fill.warningSubtle : t.fill.successSubtle} />
        <text x={L / 2} y={end + 27.5} textAnchor="middle" fontSize={14} fontWeight={650} fill={k === 1 ? t.text.danger : k === 2 ? t.text.warning : t.text.success} {...sans}>{ok ? "The same point: accepted" : "Another point: refused"}</text>
        <rect x={gx + 1} y={gy} width={g - 2} height={g} rx={10} fill={t.bg.base} stroke={t.border.default} strokeWidth={1.5} />
        {SPOTS.map(p => <circle key={place(p)} cx={X(p)} cy={Y(p)} r={tight ? 1.7 : 2.1} fill={t.text.tertiary} />)}
        {sealed.map((p, i) => dot(X(p), Y(p), i))}
        {ring(X(left), Y(left))}
        {mark(X(shown), Y(shown))}
      </svg>
      <div style={{ ...t.font.label, fontFamily: t.font.family, color: t.text.secondary, marginTop: 8 }}>{`The square shows the points of this tiny curve, from 0 to 102 both ways. Of the random numbers, ${r[0]} − ${r[1]} − ${r[2]} = ${total} is left, on a clock with 97 hours.`}</div>
      <StableCaption index={k} items={SUMS.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
      <div style={{ marginTop: 10 }}><Button label="New random numbers" onClick={() => setRound(n => n + 1)} /></div>
    </div>
  );
}

/* ---------- One hidden payment, from start to end ---------- */
const PAYERS = [
  { id: "bob", label: "Bob", sub: "his wallet", tone: 2 as const },
  { id: "alice", label: "Alice", sub: "her wallet", tone: 0 as const },
  { id: "all", label: "Validators", sub: "check every payment", tone: 1 as const },
];
const PAYMENT: FlowStep[] = [
  { from: "bob", to: "alice", label: "an address", detail: "Bob tells Alice where to pay. That happens outside the ledger, in a chat for example." },
  { from: "alice", to: "alice", label: "seal", detail: "Alice's wallet seals the two new coins and the three amounts. It also works out the mark of the coin that she spends." },
  { from: "alice", to: "alice", label: "prove", detail: "The proof shows that the old coin is on the ledger, that its mark and the envelopes are right, and that every amount is in the allowed range. It gives none of the amounts away." },
  { from: "alice", to: "all", label: "mark, envelopes, proof", detail: "All of it goes out with a locked message for Bob. It is signed with a key that looks new in every payment, so the signature does not point to Alice." },
  { from: "all", to: "all", label: "three checks", detail: "Is the proof valid? Is the mark new? Do the envelopes add up? The payment goes on the ledger only if all three hold." },
  { from: "all", to: "bob", label: "the locked message", detail: "Bob's wallet tries its key on the message of every new payment. This one opens, and it tells him about his coin of 3." },
];

/* ---------- One envelope, and all the ways to open it. The link between the two fixed points is really searched for. ---------- */
const TRUE_AMOUNT = 5, TRUE_MASK = 61, ENVELOPE = seal(TRUE_AMOUNT, TRUE_MASK);
const OPENINGS: { label: string; detail: string }[] = [
  { label: "One known way to open it", detail: "Alice opens the envelope as 5, with her random number. For every other amount there is a random number that fits as well. But to find one of those is as hard as to find the link." },
  { label: "Every amount fits", detail: "With the link, the envelope opens as any amount you like. That is bad for the books, because Alice can change her story. But the envelope itself still gives nothing away, because it fits every amount." },
];
function OpenItAsAnything() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [link, setLink] = useState(0);
  const [as, setAs] = useState(TRUE_AMOUNT);
  const grow = useGrow(link, 1200), found = link > 0, cat = t.dataviz.categorical, sans = { fontFamily: t.font.family };
  const search = () => { let tries = 1, p = FIRST; while (!same(p, SECOND)) { p = plus(p, FIRST); tries++; } setLink(tries); };
  const drop = found ? inverse(link, COUNT) : 0;                          // raise the amount by 1, lower the random number by this
  const maskFor = (amount: number) => wrap(TRUE_MASK - (amount - TRUE_AMOUNT) * drop, COUNT), mask = maskFor(as);
  const g = tight ? W - 2 : Math.min(440, Math.round(W * 0.46)), x0 = tight ? 26 : 34, y0 = tight ? 22 : 24, side = g - x0 - 6, cell = side / COUNT, H = y0 + side + 40;
  const X = (a: number) => x0 + (a + 0.5) * cell, Y = (m: number) => y0 + side - (m + 0.5) * cell, small = { fontSize: 12, fill: t.text.secondary, ...sans };
  return (
    <div ref={box} style={{ display: "flex", gap: "16px 36px", flexWrap: "wrap", alignItems: "center" }}>
      <svg viewBox={`0 0 ${g} ${H}`} width={g} style={{ display: "block", flex: `0 0 ${g}px`, maxWidth: "100%" }} role="img" aria-label={found ? `All 97 ways to open the envelope ${place(ENVELOPE)}, one for each amount from 0 to 96. Now it is opened as ${as} with ${mask}.` : `One envelope, ${place(ENVELOPE)}, and the one way that Alice knows to open it: 5 with ${TRUE_MASK}.`}>
        <text x={x0} y={14} {...small}>random number, 0 to 96</text>
        <rect x={x0} y={y0} width={side} height={side} rx={8} fill={t.fill.secondary} stroke={t.border.default} strokeWidth={1.5} />
        {found && Array.from({ length: COUNT }, (_, a) => <circle key={a} cx={X(a)} cy={Y(maskFor(a))} r={a / COUNT <= grow ? (tight ? 3 : 4) : 0} fill={cat[0]} fillOpacity={0.75} />)}
        <path d={`M${X(as)},${y0 + side} V${Y(mask)} H${x0}`} fill="none" stroke={t.text.primary} strokeWidth={1.5} strokeDasharray="4 4" />
        <circle cx={X(as)} cy={Y(mask)} r={8} fill={cat[1]} stroke={t.text.primary} strokeWidth={2} />
        <text x={Math.min(x0 + side - 8, X(as))} y={y0 + side + 17} textAnchor="middle" fontSize={14} fontWeight={650} fill={t.text.primary} {...sans}>{as}</text>
        <text x={x0 - 5} y={Math.max(y0 + 10, Y(mask) + 5)} textAnchor="end" fontSize={14} fontWeight={650} fill={t.text.primary} {...sans}>{mask}</text>
        <text x={x0 + side} y={y0 + side + 35} textAnchor="end" {...small}>amount, 0 to 96</text>
      </svg>
      <div style={{ flex: "1 1 280px", minWidth: "min(280px, 100%)", display: "flex", flexDirection: "column", gap: 16 }}>
        <div style={{ display: "flex", gap: "12px 36px", flexWrap: "wrap" }}>
          <Reading label="The envelope on the ledger" value={place(ENVELOPE)} />
          <Reading label="Opened as" value={String(as)} color={cat[1]} />
        </div>
        <div style={{ ...t.font.body2, fontFamily: t.font.family, color: t.text.primary }}>{`${as} times the first point plus ${mask} times the second is ${place(seal(as, mask))}. The envelope fits.`}</div>
        <div><Button label="Find the link" variant="primary" disabled={found} onClick={search} /></div>
        <div style={{ ...t.font.body2, fontFamily: t.font.family, color: t.text.secondary }}>{found ? `Found after ${link} tries: the second point is ${link} times the first.` : "The browser takes the first point once, twice, three times and so on, until it lands on the second."}</div>
        <label style={{ ...t.font.label, fontFamily: t.font.family, color: found ? t.text.primary : t.text.tertiary }}>
          Open the envelope as
          <input type="range" min={0} max={COUNT - 1} value={as} disabled={!found} onChange={e => setAs(Number(e.target.value))} style={{ display: "block", width: "100%", margin: "6px 0 0", accentColor: t.fill.accent }} />
        </label>
      </div>
      <div style={{ flex: "1 1 100%" }}><StableCaption index={found ? 1 : 0} items={OPENINGS.map(s => <><b>{s.label}.</b> {s.detail}</>)} /></div>
    </div>
  );
}

/* ---------- Rows of random bits that are really added up ---------- */
const PLACES = 16, MOST = 15;
const GROWTH: { label: string; detail: string }[] = [
  { label: "One envelope", detail: "Its row holds only zeros and ones, and everyone can insist on that." },
  { label: "Up to seven", detail: "The entries have grown, and an honest row must not be refused. The note sizes its smaller envelope for sums of seven: 594 bytes. On a curve, 32 bytes do for any number." },
  { label: "Up to fifteen", detail: "Now too many rows pass for the smaller envelope. The note has a larger one for sums of fifteen: 882 bytes. Longer payments are added up in groups, and each total gets a new envelope." },
];
const NAMES: [number, string][] = [[1e18, " quintillion"], [1e15, " quadrillion"], [1e12, " trillion"], [1e9, " billion"], [1e6, " million"]];
const roughly = (n: number) => { const u = NAMES.find(([size]) => n >= size); return u ? `about ${Number((n / u[0]).toPrecision(2))}${u[1]}` : num(n); };
function GrowingRows() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [n, setN] = useState(3);
  const [round, setRound] = useState(1);
  const bits = useMemo(() => { const next = numbers(round * 17); return Array.from({ length: MOST }, () => Array.from({ length: PLACES }, () => (next() < 0.5 ? 0 : 1))); }, [round]);
  const row = bits[0].map((_, c) => bits.slice(0, n).reduce((sum, b) => sum + b[c], 0)), cat = t.dataviz.categorical, sans = { fontFamily: t.font.family };
  const w = tight ? W : Math.min(620, W - 330), cw = w / PLACES, ch = tight ? 14 : 16, top = 22, bottom = top + MOST * ch, H = bottom + 28, line = bottom - n * ch;
  return (
    <div ref={box}>
      <label style={{ display: "block", ...t.font.label, color: t.text.primary, fontFamily: t.font.family }}>
        {`Envelopes added: ${n}`}
        <input type="range" min={1} max={MOST} value={n} onChange={e => setN(Number(e.target.value))} style={{ display: "block", width: "100%", margin: "6px 0 0", accentColor: t.fill.accent }} />
      </label>
      <div style={{ display: "flex", gap: "14px 40px", flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
        <svg viewBox={`0 0 ${w} ${H}`} width={w} style={{ display: "block", flex: `0 0 ${w}px`, maxWidth: "100%" }} role="img" aria-label={`The row after adding ${n} of the envelopes: ${row.join(", ")}. Everyone has to accept entries up to ${n}.`}>
          {row.map((sum, c) => (
            <g key={c}>
              {Array.from({ length: sum }, (_, j) => <rect key={j} x={c * cw + 2} y={bottom - (j + 1) * ch + 1} width={cw - 4} height={ch - 2} rx={2} fill={bits[n - 1][c] && j === sum - 1 ? cat[0] : t.text.tertiary} />)}
              <text x={c * cw + cw / 2} y={bottom + 19} textAnchor="middle" fontSize={13} fontWeight={600} fill={t.text.primary} {...sans}>{sum}</text>
            </g>
          ))}
          <line x1={0} x2={w} y1={bottom} y2={bottom} stroke={t.border.strong} strokeWidth={1.5} />
          <line x1={0} x2={w} y1={line} y2={line} stroke={t.text.danger} strokeWidth={2} strokeDasharray="6 5" />
          <text x={w} y={line - 7} textAnchor="end" fontSize={13} fontWeight={600} fill={t.text.danger} stroke={t.bg.base} strokeWidth={5} paintOrder="stroke" {...sans}>{`entries up to ${n} are accepted`}</text>
        </svg>
        <div style={{ flex: "1 1 240px", minWidth: "min(240px, 100%)", display: "flex", flexDirection: "column", gap: 14 }}>
          <Reading label="Rows that are accepted" value={roughly((n + 1) ** PLACES)} />
          <div style={{ ...t.font.body2, fontFamily: t.font.family, color: t.text.secondary }}>In this toy a row has 16 places. In the note it has 11,072, or 16,704 in the larger envelope. A cheat can look among all rows that pass for a second one that fits the same envelope.</div>
          <div><Button label="New random rows" onClick={() => setRound(x => x + 1)} /></div>
        </div>
      </div>
      <Legend items={[{ color: cat[0], text: "ones from the newest envelope" }, { color: t.text.tertiary, text: "ones from the envelopes before it", show: n > 1 }]} />
      <StableCaption index={n === 1 ? 0 : n <= 7 ? 1 : 2} items={GROWTH.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

const P = "#/page/";

export default function ZcashPrivacy() {
  return (
    <Page title="Notes 15 · Zcash: paying without showing the amount" width="wide" summary="How everyone can check a payment that no outsider can read, which part of that a large quantum computer would break, and what could take its place. The note is an exploration, and nothing in it is in use. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>Zcash is a payment network with a public ledger. Payments there can be public, as in Bitcoin, or hidden. Of a hidden one, outsiders see no payer, no payee and no amount. Still, anyone can check that no money came from nothing.</Text>
        <Text>The amounts sit in sealed envelopes that can be added up unopened. These envelopes are made from elliptic curves, like many of your keys. With a large quantum computer, a cheat could make one say any amount.</Text>
        <Text>Note 12 asks whether something like this can be rebuilt from hashes and lattices, the materials of the new standards. By its own account, a good deal of it can. It argues that a short envelope that adds without limit cannot be safe from a quantum computer, but that a proof can check the sum instead.</Text>
        <Text>The note is an exploration. Zcash uses curves for hidden payments today, and nothing from the note is in use.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Hidden coin", "An amount with one owner, kept on the ledger as a sealed envelope. Zcash's own word for it is note. This section has enough notes, so here it is a hidden coin."],
            ["Envelope (commitment)", "A number that stands for a value and hides it. Whoever made it can open it later, but cannot swap the value."],
            ["Zero-knowledge proof", "A piece of data that shows that something is true and gives nothing else away."],
            ["Validator", "A computer that checks every payment before it counts. Anyone may run one."],
          ]} />
          <Fold title="Where to read more" level={2}>
            <BulletList items={[
              "Hash functions, key pairs and signatures: CS 1.",
              "What a quantum computer threatens, and the new standards: CS 18.",
              "How a quantum computer finds a hidden repeat: Notes 12.",
            ]} />
            <Fold title="Edge case: what this page leaves out" level={3}>
              <Text>Prices, markets and advice. The question here is how a system can check what it cannot read.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A ledger that everyone checks and no outsider can read">
        <Text>Picture the ledger as a page that hangs in public, with one line for each payment. In Bitcoin (Notes 14) everyone can read which coin is spent and what it is worth. A hidden payment shows a mark (some coin is now spent), two envelopes (the new coins) and a proof (all is in order). Who can read what? Here is the same page for three readers.</Text>
        <LedgerPage />
        <Fold title="How it works" hint="envelopes, marks and proofs">
          <BulletList items={[
            "Each new coin goes on the ledger as an envelope, which hides its amount and its owner.",
            "The mark says that some coin is now spent. The owner's wallet works it out from the coin and a secret key. The same coin always gives the same mark, and a mark that turns up twice is refused.",
            "The proof shows that the spent coin is somewhere on the ledger, but not where.",
            "The prints in this toy are the first digits of real SHA-256 values. The proofs are only drawn.",
          ]} />
          <Fold title="Technical detail" level={2} hint="the names, and a second envelope">
            <Text>Zcash calls the envelope of a coin a note commitment, and its mark a nullifier. A wallet can throw in blank coins, so a real page does not even show how many coins were spent. A hidden payment also has a second kind of envelope, for the amounts alone. The next section is about those.</Text>
            <Fold title="Edge cases" level={3} hint="what is not hidden, and marks that pile up">
              <BulletList items={[
                "Not every payment is hidden. Zcash also has public addresses, and payments between those are as open as in Bitcoin. When money goes into or out of a pool of hidden coins, everyone can read how much. The time and the fee of a payment are open too.",
                "Validators have to keep every mark forever, or an old coin could be spent again. Tachyon, the proposed next protocol of Zcash, would have the payer prove that the coin is unspent.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Envelopes that add up">
        <Text>Alice spends a coin of 5 and makes two new ones, for Bob and for herself. For the check she seals all three amounts in fresh envelopes of a second kind. The one for the 5 does not say which old coin it belongs to.</Text>
        <Text>Each is a point on an elliptic curve, made from two fixed points that everyone knows. For an amount of 5, take the first one 5 times. Take the second as often as a random number says, and add it all up.</Text>
        <Text>Points are added by a rule of their own, not number by number. Add two envelopes, and you get an envelope for the sum. Paper cannot do that.</Text>
        <Text>So everyone takes the first envelope, for what is spent, and subtracts the other two. If the books balance, the amounts cancel, and only Alice's random numbers are left. She can show that without naming an amount. Move the sliders: are 3 and 2 the only way to pass?</Text>
        <AddingUp />
        <Fold title="How it works" hint="two public keys, added">
          <BulletList items={[
            "An ECDSA public key is one fixed point, taken as often as the private key says. An envelope is two such points, added.",
            "The random number makes an envelope look like any other point. Press the button: the amounts stay, and the envelopes jump.",
            "Your browser does the real sums, on a curve with only 97 points. One of them, the zero point, has no place in the square.",
          ]} />
          <Fold title="Technical detail" level={2} hint="the real envelope">
            <Text>This is a Pedersen commitment. It takes 32 bytes, and so does the sum, however many you add. Zcash's present curve has the same formula as this toy, y² = x³ + 5, but the number of its points has 77 digits.</Text>
            <Text>On the real network Alice does not show her number. What is left is a public key, and her number is its private key. She signs the payment with it, and everyone checks that signature of 64 bytes.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "A fee is paid in the open. Validators take it off the sum before they check.",
                "Several people can pay together. In the planned Tachyon each of them seals and proves alone, and they only have to meet for that last signature. In today's newest pools one proof covers the whole payment.",
                "Zcash today seals the difference between an old coin and a new one in a single envelope. The sum works in the same way.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The sum is not enough">
        <Text>You may have found the gap. A coin of 8 for Bob and one of −3 for Alice also make 5. Alice throws hers away. Bob's coin of 8 would count, and 3 of it came from nowhere.</Text>
        <Text>So the proof that travels with the payment has to show more: every amount must lie in an allowed range. Follow one payment from start to end.</Text>
        <FlowPlayer actors={PAYERS} steps={PAYMENT} />
        <Fold title="How it works" hint="why the range matters">
          <Text>On a clock with 97 hours, −3 and 94 are the same number. So the toy would have to allow small amounts only, say 0 to 15. Two of those make at most 30, too little to go around the clock and look like 5. Zcash's proof allows 0 to 2⁶⁴ − 1, and the number of hours on its clock has 77 digits.</Text>
          <Fold title="A hole in the proof, found in 2026" level={2} hint="a cheat would have left no trace">
            <Text>In May 2026 Taylor Hornby was checking Orchard, Zcash's newest protocol for hidden payments, with help from AI. The program behind the proof had a hole: one value was never tied to the rest. A cheat could have spent the same coin again and again, each time with a new mark that looked right.</Text>
            <Text>Within five days Orchard was switched off, repaired and switched on again. The hole had been there for four years. There is no sign that anyone used it, but the ledger would not show it. So in July 2026 a new pool of hidden coins opened, Ironwood. Orchard takes no new coins, and what leaves it is counted in public.</Text>
            <Fold title="Edge cases" level={3} hint="what the hole was not">
              <BulletList items={[
                "It had nothing to do with quantum computers, nor with amounts below zero. The design was right, but the program left a step out.",
                "Zcash counts in public what goes into a pool of hidden coins and what comes out. More can never come out than went in. This turnstile protected the total supply, but it cannot tell a real coin from a forged one inside the pool.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What a quantum computer could open">
        <Text>The envelopes rest on a number that nobody knows: how often you must take the first fixed point to land on the second. Call it the link. In your words, the second point is a public key, and the link is its private key.</Text>
        <Text>The point came out of a hash, so nobody ever had that key. Whoever did could let one envelope count as 5 in the sum and as 90 in Bob's coin. On the tiny curve your browser can find the link by trying. Press the button, then open the envelope as something else.</Text>
        <OpenItAsAnything />
        <Text>On the real curve, no published method finds the link with today's computers. A large quantum computer could. With the link you can change the amount and the random number in step, and the envelope stays the same. That is a hidden repeat, and finding those is what such a computer is good at (Notes 12). The signatures and proofs of hidden payments rest on curves as well, so they could be forged too.</Text>
        <Text>The amounts are not safe either. Whoever kept a copy of the locked message and knows Bob's address could then read it: harvest now, decrypt later (CS 18).</Text>
        <Fold title="How it works" hint="openings that march in step">
          <BulletList items={[
            "An envelope in the toy has 97 openings, one for each amount. Once you have the link, which is 53, the dots show them all.",
            "They march in step. Raise the amount by 1, lower the random number by 11, and you are back at the same envelope: 11 × 53 is 583, which is 1 on a clock with 97 hours. That step is the hidden repeat. On a large enough quantum computer, Shor's algorithm would find it on real curves too.",
            "With the link, Alice can also work out a number that passes the check of the sum, whatever the amounts are.",
          ]} />
          <Fold title="What would fall, and what would stay" level={2}>
            <Table columns={["Part", "Without safe curves", "Why"]} rows={[
              ["The books", "Fall", "Envelopes open as anything, and signatures and proofs can be forged. Money could be made from nothing."],
              ["The amount in an envelope", "Stays secret", "Every amount fits, so the envelope itself gives nothing away."],
              ["The locked message to Bob", "Can be opened", "Its key comes from a key agreement on a curve. Whoever keeps a copy and knows Bob's address could read it later, the amount included."],
            ]} />
            <Text>Nobody knows when there will be a quantum computer that large (CS 18).</Text>
            <Fold title="Edge case: what Zcash has done so far" level={3}>
              <BulletList items={[
                "Ironwood, the new pool of July 2026, opened because of a hole in the proof of Orchard, the pool before it. It uses the same protocol and the same curves. But its coins are made so that their owners could get them back one day, even after curves have failed. The developers add that this alone does not protect the system from quantum computers.",
                "On 17 December 2026 an upgrade added a new kind of public address, with signatures made from hashes. Coins get that protection only once they are moved there. The Zcash Foundation calls it a first step, and says that hidden payments work as before. Those are next: on 22 December the teams behind Zcash named January 2027 as the target. So far that is a plan.",
                "Attacks with ordinary computers got better too. Late in 2026 stronger ones were found against the special kind of curve behind the proofs of Sapling, an older pool. By the teams' own account they are still out of reach, at a cost of many trillions of dollars. Since 17 December no new money can enter Sapling. To be safe, the teams propose to pause it on 12 January 2027.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Lattices add a few times, hashes not at all">
        <Text>The new standards (CS 18) are made from hashes and from lattices, which are regular grids of points in very many dimensions. Can these make an envelope that adds? A lattice can, for a while. In such an envelope the random number is a long row of zeros and ones. When envelopes are added, so are their rows, and the entries grow.</Text>
        <Text>Everyone then has to accept larger entries, so more and more rows pass. That makes it easier for a cheat to find two that fit the same envelope. So a designer must fix in advance how many envelopes may be added. The new standards ML-KEM and ML-DSA do not add envelopes, so this limit does not touch them.</Text>
        <GrowingRows />
        <Text>A hash cannot do even that. Add two fingerprints, and the result means nothing. So the note gives up the envelope that adds, and hands its job to the proof. Alice sends one anyway, and proofs can be made from hashes instead of curves. Such a proof can also show that 5 = 3 + 2.</Text>
        <Text>In Tachyon, the proposed next protocol of Zcash, curves do seven jobs by the note's count. Here are two more of them. They make Alice's key look new in every payment, so that nobody can tell that two payments came from her. And they let many payments share one proof.</Text>
        <Text>In the table, the curve column is Tachyon as its code stood on 1 December 2026, not Zcash as it runs today. A day later Sean Bowe, who leads the project, wrote that the parts a quantum computer could break have to be replaced, ideally with hashes. The lattice and hash columns are the note's own counts.</Text>
        <Table columns={["Job", "Curve", "Lattice", "Hash"]} rows={[
          ["Seal an amount", "32 bytes, adds without limit", "594 bytes, for sums of seven", "32 bytes for a whole payment, does not add"],
          ["Show that the sum is right", "64 bytes", "38,000 bytes", "the proof does it"],
          ["Sign with a key that looks new", "96 bytes", "2,900 to 3,400 bytes, each key twice at most", "the proof does it"],
          ["One proof for many payments", "17,700 bytes", "84,000 bytes", "60,000 bytes"],
        ]} />
        <Text>Hundreds of payments can share the last row. In a full block, by the note's count, a payment then takes no more room than in Tachyon, apart from the message to Bob.</Text>
        <Fold title="How it works" hint="an old idea comes back">
          <Text>The idea is not new. Zerocash, the design of 2014 that Zcash grew out of, already checked the sum inside the proof. All twelve ledgers that the note builds do it in some such way.</Text>
          <Text>The rows in the figure come from a simple random-number program, and they are really added up. In the lattice column of the table, too, the last proof is made with hashes.</Text>
          <Fold title="What it costs" level={2}>
            <BulletList items={[
              "Trust. Today everyone can add up the envelopes for themselves. In these ledgers the sum, too, rests on the proof and on the program behind it. The hole of 2026 was in just such a program.",
              "Size. Payments go on the ledger in batches, called blocks. With hashes, the last proof of a block grows from 17,700 to 60,000 bytes. Shared by 500 payments, that is 120 bytes each.",
              "Order. The proof now checks Alice's signature too, so her wallet cannot finish it before she says yes.",
              "Meeting first. The shortest way with hashes asks people who pay together to agree on a secret number before they prove. With curves they can prove first and meet later. The note can win that back, for some thousands of bytes more.",
              "The message to Bob. With ML-KEM, the new standard for agreeing on a key, it takes about 2,000 bytes. In a full block that is more than the rest of the payment.",
            ]} />
            <Fold title="Edge case: paying together without curves" level={3}>
              <Text>Say Alice brings 7 to a shared payment, Bob takes 6 out, and the fee is 1. On a clock with 101 hours they agree on a secret number, 40. Alice publishes 7 + 40 = 47. Bob publishes −6 − 40 = −46, which is 55 on the clock. Alone, neither number says anything. Together they make 102, and that is 1: the fee. A proof shows that both used the same 40.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the note adds">
        <Text>First, a limit. The note proves, on paper, that an envelope cannot have it all. If it adds without limit and is short, with a single way to write it, it falls to a large quantum computer. Similar limits were known for encryption.</Text>
        <Text>Second, a way on. The note builds twelve experimental ledgers, each from an empty page, in which hashes and lattices do the jobs of curves. A good deal of Tachyon, the proposed next protocol of Zcash, survives. Many payments can still share one proof, for example.</Text>
        <Trust one>Lean, a program that goes through mathematics line by line, has checked many of the proofs, and they are about models of these ledgers. Most of the proofs are about attackers without a quantum computer. The limit on adding, and the security of the lattice envelope as a whole, are proved on paper only. Two of the three main ledgers take for granted that a proof about other proofs can be relied on, and the programs were tested, not proved. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="Ledgers without curves" hint="note 12">
          <Text>In this comparison, curves still give the shortest proofs. The one that a wallet sends takes 6,200 bytes in Tachyon, 81,000 with hashes and 286,000 with lattices. In a full block that hardly matters. The wallets' proofs do not stay on the ledger: they are merged into the last one, which hundreds of payments share.</Text>
          <Text>By the note's count, a payment there leaves about 470 bytes with hashes and 770 in Tachyon. The message to Bob turns that around: it adds about 2,000 bytes with hashes, and Tachyon sends a long one only at first contact.</Text>
          <Fold title="How the proof works" level={2} hint="why no envelope has it all">
            <Text>Suppose that an envelope adds without limit, and that there is a single, short way to write it. Its openings can be as large as you like, so there are more of them than there are envelopes. Then two openings share one envelope, and the difference between them is a hidden repeat. A quantum computer finds all such repeats.</Text>
            <Text>If one of them changes the amount, the envelope can be opened as something else. If none does, the same method can tell which amount is inside. Either way a promise is broken: that the amount stays fixed, or that it stays secret. Lattices escape because everyone refuses large openings, and that sets their limit.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It gives Zcash no advice. In its own words: \"This note is not a proposal for Zcash.\"",
                "It does not say that hidden payments are broken today. Nor does it cover Zcash's own upgrades of 2026.",
                "No design in it has a proved level of security against quantum attackers as a whole. Full privacy is an open question too.",
                "An outside audit, made with AI help, found no false theorem in this note. But it ran only 257 of the 9,659 Lean files again, and it could not match the note's saved record of a full run to the present files.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(12)]} />
        </Fold>
        <Text>The note is about one payment network, not about certificates. What quantum computers mean for those is in CS 18.</Text>
      </Section>

      <Section heading="Who is who">
        <Text>People behind the hidden ledger, and behind the ideas that it stands on.</Text>
        <People people={PEOPLE} />
        <Fold title="A key ceremony where nobody keeps the key" hint="2016">
          <Text>Zcash's first proofs needed a set of public numbers that grew out of a secret. Whoever knew the secret could have forged proofs, and with them coins. In 2016 six people made the numbers together. Each was to destroy one part of the secret, and one honest person among the six was enough. One of them took part as John Dobbertin. In 2022 it came out that this was Edward Snowden.</Text>
          <Fold title="How that differs from your key ceremony" level={2}>
            <Text>At a certificate authority the ceremony makes a key that has to be kept, and several people guard it together (CS 9). Here the aim was that nobody could keep it. A second ceremony, two years later, had about 90 participants in each round. The newer hidden payments need no such secret at all.</Text>
          </Fold>
        </Fold>
        <Fold title="The night before the talk" hint="2018">
          <Text>In March 2018 Ariel Gabizon, a cryptographer at the Zcash Company, was at a conference to give a talk. The night before, Gabizon found a flaw in the paper behind Zcash's proofs. With it, someone could have made coins from nothing, unseen. Four people knew. The flaw was closed that October, and the full story came out in February 2019. The company saw no sign that anyone had used it.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Zcash can hide a payment, and still everyone can check that no money was made from nothing, as long as the proof has no hole.",
          "The amounts sit in sealed envelopes that can be added without being opened. A proof rules out tricks, such as an amount below zero.",
          "The envelopes are made from elliptic curves. With a large quantum computer a cheat could open one as any amount. The envelope itself would still not tell which amount was meant, but the locked message to Bob could.",
          "By the note's proof, no envelope that is safe from quantum computers can fully replace them. Lattice envelopes add only a few times, and hashes do not add at all.",
          "So the note lets the proof check the sum, and builds twelve experimental ledgers that way.",
          "It is an exploration. At the end of 2026 Zcash still uses curves for hidden payments. What quantum computers mean for your certificates is in CS 18.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (signatures against encryption)", href: "#/lesson/1?s=signatures-vs-encryption" },
          { title: "CS 18 · Post-quantum cryptography (the threat and the new algorithms)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "CS 9 · HSMs (offline roots and key ceremonies)", href: "#/lesson/9?s=protecting-ca-keys-offline-roots-and-key-ceremonies" },
          { title: "Notes 7 · Equations with mistakes in them", href: "#/lesson/28" },
        ]} />
        <Fold title="Sources" hint="the note, Zcash's own documents and the people">
          <LinkCards links={[
            noteCard(12),
            { title: "Zcash protocol specification (the sum: sections 4.13 and 4.14)", site: "Zcash", href: "https://zips.z.cash/protocol/protocol.pdf" },
            { title: "NU8 is live: the upgrade of 17 December 2026", site: "Zcash Foundation", href: "https://zfnd.org/nu8-is-live-post-quantum-signatures-arrive-on-zcash-mainnet/" },
            { title: "Post-Quantum Zcash: designs under discussion", site: "GitHub", href: "https://github.com/zcash/pqzcash" },
            { title: "The plan for January 2027: joint post of 22 December 2026", site: "Zcash Community Forum", href: "https://forum.zcashcommunity.com/t/proposal-to-disable-sapling-withdrawals-on-jan-12th-until-quantum-recovery-goes-live/60414" },
            { title: "ZIP 258: the Ironwood pool, July 2026", site: "Zcash", href: "https://zips.z.cash/zip-0258" },
            { title: "ZIP 2005: getting Ironwood coins back after curves have failed", site: "Zcash", href: "https://zips.z.cash/zip-2005" },
            { title: "Tachyon: the overview", site: "Project Tachyon", href: "https://tachyon.z.cash/overview/" },
            { title: "Tachyon: the first proposal, April 2025", site: "Sean Bowe", href: "https://seanbowe.com/blog/tachyon-scaling-zcash-oblivious-synchronization/" },
            { title: "Tachyon without curves: what Sean Bowe wrote on 2 December 2026", site: "crypto.news", href: "https://crypto.news/zcash-bonsai-quantum-resistant-signature-upgrade/" },
            { title: "How validators could forget old marks (Bowe and Miers, 2025)", site: "IACR ePrint", href: "https://eprint.iacr.org/2025/2031" },
            { title: "The hole in Orchard: the security advisory", site: "GitHub", href: "https://github.com/advisories/GHSA-ww9q-8r59-xv46" },
            { title: "ZIP 257: how the hole was found and closed", site: "Zcash", href: "https://zips.z.cash/zip-0257" },
            { title: "The hole in Orchard: what happened, June 2026", site: "Zcash Foundation", href: "https://zfnd.org/zebra-4-5-3-and-5-0-0-emergency-soft-fork-and-nu6-2-activation/" },
            { title: "ZIP 224: Orchard, and the end of the secret setup", site: "Zcash", href: "https://zips.z.cash/zip-0224" },
            { title: "The flaw of 2018, as told in 2019", site: "Zcash Open Development Lab", href: "https://zodl.com/zcash-counterfeiting-vulnerability-successfully-remediated/" },
            { title: "The ceremony of 2016 and Edward Snowden", site: "Fortune", href: "https://fortune.com/crypto/2022/04/28/edward-snowden-crypto-zcash/" },
            { title: "Zerocash (2014)", site: "IACR ePrint", href: "https://eprint.iacr.org/2014/349" },
            { title: "Halo: proofs about proofs (Bowe, Grigg and Hopwood, 2019)", site: "IACR ePrint", href: "https://eprint.iacr.org/2019/1021" },
            { title: "An outside audit of the notes, made with AI help", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit" },
            { title: "Torben Pedersen's thesis, in the list of the Aarhus cryptography group", site: "Aarhus University", href: "https://users-cs.au.dk/orlandi/cryptogroup/" },
            { title: "Ian Miers", site: "University of Maryland", href: "https://www.cs.umd.edu/~imiers/" },
            { title: "Sean Bowe", site: "own page", href: "https://seanbowe.com/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
