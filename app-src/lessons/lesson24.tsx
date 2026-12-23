// Lesson 24 in the code; Notes 3 on screen. Written from notes 81, 82, 83, 84 and 88 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, Bars, useGrokTheme, useState, useEffect, useRef, useMemo, Fold } from "../kit";
import { EvenBars, FlowPlayer, Legend, People, Reading, Trust, num, useGrow, useRoom, useSteps } from "../kit/figures";
import type { FlowStep, Person, Term } from "../kit/figures";
import { mixedOrder, sha256 } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Ralph Merkle", known: "Co-inventor of public-key cryptography, and inventor of the hash trees now called Merkle trees", here: "Invented the puzzles as a student in 1974" },
  { name: "Whitfield Diffie", known: "Co-inventor of public-key cryptography: the Diffie-Hellman key exchange, published in 1976", here: "The method of Diffie and Hellman is what the web uses instead" },
  { name: "Martin Hellman", known: "Co-inventor of public-key cryptography: the Diffie-Hellman key exchange, published in 1976", here: "Suggested in 2002 that Merkle's name be added to it" },
  { name: "Russell Impagliazzo", known: "Professor at the University of California, San Diego. Studies which problems are truly hard, and named the five worlds", here: "Proved in 1989, with Rudich, that there is a ceiling" },
  { name: "Steven Rudich (1961 to 2024)", known: "Professor at Carnegie Mellon. Shared the 2007 Gödel Prize for work on why hardness is so difficult to prove", here: "The same proof" },
  { name: "Boaz Barak", known: "Professor at Harvard, also at OpenAI. Known for work on cryptography and on how hard problems are", here: "Found, with Mahmoody, that the ceiling is the square" },
  { name: "Mohammad Mahmoody", known: "Associate professor at the University of Virginia. Works on the theory of cryptography", here: "The same proof" },
  { name: "Lov Grover", known: "Quantum search, published in 1996", here: "Grover's search wipes out the head start of Merkle's own puzzles" },
];

export const TERMS: Term[] = [
  ["Merkle's puzzles", "A way to agree on a secret in the open: one side makes many weak puzzles, the other solves one and says the label inside."],
  ["Key agreement", "Two parties end up with the same secret after talking in public. Also called key exchange."],
  ["Eavesdropper (Eve)", "Someone who hears every message but changes none."],
  ["Quadratic gap", "The attacker's work is the square of the honest users' work: n against n × n."],
  ["Ideal hash (random oracle)", "An imaginary hash function whose answers are pure chance. Used to prove what a hash can do as a sealed box."],
  ["Ideal cipher", "An imaginary cipher that is a random scramble for each key. Used in proofs, like the ideal hash."],
  ["Grover's algorithm", "Quantum search: finds one item among n in about √n steps."],
  ["Minicrypt", "Impagliazzo's name for a world with one-way functions but no public-key cryptography."],
  ["128-bit security", "The best attack known takes about 2¹²⁸ steps."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

const TRICK: FlowStep[] = [
  { from: "a", to: "a", label: "Make the puzzles", detail: "Each puzzle is a short message locked with a weak key. Inside are a label and a secret. Alice keeps a list of which label goes with which secret." },
  { from: "a", to: "b", label: "Send them all", detail: "They travel in the open, so Eve has a copy of every one. Nothing on the outside of a puzzle says what is inside.", heard: true },
  { from: "b", to: "b", label: "Pick one and solve it", detail: "The lock is weak on purpose. Trying every key takes Bob a moment, not a lifetime. Now he has one label and one secret." },
  { from: "b", to: "a", label: "Say its label out loud", detail: "Only the label, and Eve hears it. The secret stays with Bob.", heard: true },
  { from: "a", to: "a", label: "Look the label up", detail: "Alice wrote the list, so she finds the secret at once. Both now hold the same secret, and nobody said it." },
  { from: "e", to: "e", label: "Solve until she finds it", detail: "Eve heard the label too. But the labels are inside the puzzles, so she has to solve one after another until that label turns up." },
];

/* ---------- Real puzzles. The outside of a puzzle is a fingerprint of its weak key; the inside comes from a second hash. ---------- */
const outsideOf = (round: number, i: number, key: number) => sha256(`lock|${round}|${i}|${key}`).slice(0, 8);
const insideOf = (round: number, i: number, key: number) => { const h = sha256(`open|${round}|${i}|${key}`); return { label: h.slice(0, 6), secret: h.slice(6, 14) }; };
/** The only way in: try 0, 1, 2 and so on until the fingerprint matches. */
const solve = (round: number, i: number, outside: string) => { let key = 0; while (outsideOf(round, i, key) !== outside) key++; return key; };
function PuzzleLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [n, setN] = useState(64);
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<"pick" | "bob" | "told" | "eve" | "done">("pick");
  const [pick, setPick] = useState(-1);
  const [tries, setTries] = useState(0);
  const [eve, setEve] = useState<{ labels: Record<number, string>; solved: number; hashes: number }>({ labels: {}, solved: 0, hashes: 0 });
  const raf = useRef(0);
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  // Alice's side: a weak key for each puzzle, and what its outside shows.
  const puzzles = useMemo(() => Array.from({ length: n }, (_, i) => { const key = parseInt(sha256(`alice|${round}|${i}`).slice(0, 8), 16) % n; return { key, outside: outsideOf(round, i, key) }; }), [n, round]);
  const deal = (size: number) => { cancelAnimationFrame(raf.current); setN(size); setRound(r => r + 1); setPhase("pick"); setPick(-1); setTries(0); setEve({ labels: {}, solved: 0, hashes: 0 }); };
  const bob = (i: number) => {
    if (phase !== "pick") return;
    const total = solve(round, i, puzzles[i].outside) + 1;
    setPick(i); setPhase("bob"); setTries(1);
    const start = performance.now();
    const tick = (now: number) => { const p = Math.min(1, Math.max(0, now - start) / 1100); setTries(Math.max(1, Math.round(p * total))); if (p < 1) raf.current = requestAnimationFrame(tick); else setPhase("told"); };
    raf.current = requestAnimationFrame(tick);
  };
  const runEve = () => {
    if (phase !== "told") return;
    const wanted = insideOf(round, pick, puzzles[pick].key).label;
    const order = mixedOrder(n, Math.random), labels: Record<number, string> = {};
    let at = 0, hashes = 0;
    setPhase("eve");
    const start = performance.now();
    const tick = (now: number) => {
      const due = Math.min(n, Math.ceil((Math.max(0, now - start) / 3600) * n)), until = performance.now() + 12;
      let found = false;
      while (at < due && !found && performance.now() < until) {
        const i = order[at++], key = solve(round, i, puzzles[i].outside), inside = insideOf(round, i, key);
        hashes += key + 2;                 // one hash for each guess, and one to open the puzzle
        labels[i] = inside.label;
        found = inside.label === wanted;
      }
      setEve({ labels: { ...labels }, solved: at, hashes });
      if (found) setPhase("done"); else raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
  };
  const open = phase !== "pick" && phase !== "bob";
  const mine = open ? insideOf(round, pick, puzzles[pick].key) : null;
  const cat = t.dataviz.categorical;
  const cols = tight ? Math.sqrt(n) : n === 16 ? 8 : n === 64 ? 16 : 32;
  const cell = W / cols, H = cell * (n / cols), gap = cell > 34 ? 3 : 1.5, small = cell < 26;
  const fs = Math.min(19, (cell - 2 * gap - 4) / 3.7);   // six letters of a label fit in a puzzle, or no label is drawn
  const bobHashes = open ? tries + 1 : tries;
  const steps = [
    <><b>Your turn.</b> Alice has sent {n} puzzles. All you see is the outside: a fingerprint made with a weak key. Press any puzzle to solve it as Bob.</>,
    // each caption stands on its own before it has numbers, too: the text version and the room for the longest one use it
    pick < 0 ? <><b>Bob solves one puzzle.</b> He tries key after key until the fingerprint matches, and counts his tries.</>
      : <><b>Solving puzzle {pick + 1}.</b> {`Bob tries key after key until the fingerprint matches. ${num(tries)} so far.`}</>,
    !mine ? <><b>Solved.</b> Bob says the label out loud. Alice finds it in her list, so both now have the same secret, and nobody has said it. Eve heard the label too.</>
      : <><b>Solved in {num(tries)} {tries === 1 ? "try" : "tries"}.</b> {`Bob says the label out loud: ${mine.label}. Alice finds it in her list, so both now have the secret ${mine.secret}. Eve heard the label too.`}</>,
    !mine || !eve.solved ? <><b>Eve is looking.</b> She does not know which puzzle holds that label, so she solves one after another, and every try is counted.</>
      : <><b>Eve is looking.</b> {`She does not know which puzzle holds ${mine.label}, so she solves one after another. ${num(eve.solved)} so far.`}</>,
    !eve.solved ? <><b>Eve found it.</b> Now compare her hashes with Bob's. On average she has to solve half of all the puzzles, and Bob only one.</>
      : <><b>{`Eve found it after ${num(eve.solved)} ${eve.solved === 1 ? "puzzle" : "puzzles"}.`}</b> {`That took her ${num(eve.hashes)} hashes. Bob needed ${num(bobHashes)}.`}{eve.solved <= n / 5 ? " She was lucky this time: on average she has to solve half of them." : ""}</>,
  ];
  const line = (who: string, what: string) => <div>{who} = <span style={{ color: t.text.primary }}>{what}</span></div>;
  return (
    <div ref={box}>
      <Segmented options={[{ value: "16", label: "16 puzzles" }, { value: "64", label: "64 puzzles" }, { value: "256", label: "256 puzzles" }]} value={String(n)} onChange={v => deal(Number(v))} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`${n} locked puzzles from Alice`}>
        {puzzles.map((p, i) => {
          const x = (i % cols) * cell, y = Math.floor(i / cols) * cell, cx = x + cell / 2, cy = y + cell / 2;
          const hit = phase === "done" && i === pick, bobs = i === pick && phase !== "pick", solved = i in eve.labels;
          const fill = hit ? cat[1] : bobs ? cat[2] : solved ? t.fill.warningSubtle : t.fill.secondary;
          const text = hit || (bobs && open) ? mine!.label : solved ? eve.labels[i] : "";
          return (
            <g key={i} style={{ cursor: phase === "pick" ? "pointer" : "default" }} onClick={() => bob(i)}>
              <rect x={x + gap} y={y + gap} width={cell - 2 * gap} height={cell - 2 * gap} rx={small ? 4 : 8} fill={fill} stroke={hit ? t.text.danger : solved ? cat[1] : bobs ? cat[2] : t.border.default} strokeWidth={hit ? (small ? 3 : 4) : 1.5} />
              {!small && !(text && fs >= 11) && <path fill={bobs ? "#0D0D0D" : t.text.tertiary} d={`M${cx - cell * 0.045},${cy + cell * 0.008} A${cell * 0.09},${cell * 0.09} 0 1 1 ${cx + cell * 0.045},${cy + cell * 0.008} L${cx + cell * 0.07},${cy + cell * 0.16} H${cx - cell * 0.07} Z`} />}
              {text && fs >= 11 && <text x={cx} y={cy + fs * 0.35} textAnchor="middle" fontSize={fs} fontWeight={600} fontFamily={t.font.mono} fill={hit || bobs ? "#0D0D0D" : t.text.primary}>{text}</text>}
            </g>
          );
        })}
      </svg>
      <div style={{ fontFamily: t.font.mono, fontSize: 13, color: t.text.secondary, marginTop: 12, wordBreak: "break-word", lineHeight: "20px" }}>
        {line(pick < 0 ? "Outside" : `Outside of puzzle ${pick + 1}`, pick < 0 ? "start of SHA-256(puzzle number, weak key)" : puzzles[pick].outside)}
        {line(tight ? "Bob" : "Bob, from inside it", mine ? `label ${mine.label}, secret ${mine.secret}` : "not solved yet")}
        {line(tight ? "Alice" : "Alice, from her list", mine ? `label ${mine.label}, secret ${mine.secret}` : "waiting for a label")}
      </div>
      <StableCaption index={["pick", "bob", "told", "eve", "done"].indexOf(phase)} items={steps} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <Button label="Let Bob pick one" variant={phase === "pick" ? "primary" : undefined} disabled={phase !== "pick"} onClick={() => bob(Math.floor(Math.random() * n))} />
        <Button label="Let Eve try" variant={phase === "told" ? "primary" : undefined} disabled={phase !== "told"} onClick={runEve} />
        <Button label="New puzzles" variant={phase === "done" ? "primary" : undefined} onClick={() => deal(n)} />
      </div>
      <EvenBars emphasis={2} bars={[
        { label: "Alice: makes every puzzle", value: 2 * n, display: `${num(2 * n)} hashes` },
        { label: "Bob: solves one", value: bobHashes, display: `${num(bobHashes)} hashes` },
        { label: "Eve: solves until she finds it", value: eve.hashes, display: `${num(eve.hashes)} hashes` },
      ]} />
    </div>
  );
}

/* ---------- The square ---------- */
function SquareWork() {
  const t = useGrokTheme();
  const { box, tight } = useRoom();
  const [n, setN] = useState(16);
  const g = useGrow(n, 1100);
  const sizes = [4, 8, 16, 32], c = 10, cat = t.dataviz.categorical;
  const rows = Math.max(1, Math.ceil(g * n));
  return (
    <div ref={box}>
      <Segmented options={sizes.map(s => ({ value: String(s), label: tight && s < 32 ? String(s) : `${s} puzzles` }))} value={String(n)} onChange={v => setN(Number(v))} />
      <div style={{ display: "flex", gap: 32, flexWrap: "wrap", alignItems: "center", marginTop: 16 }}>
        <svg viewBox="0 0 324 324" style={{ display: "block", flex: "0 1 340px", width: "min(340px, 100%)" }} role="img" aria-label={`A square of ${n} by ${n} steps. The top row is the work of Alice or Bob; the whole square is Eve's.`}>
          <defs>
            <pattern id="sq24-eve" width={c} height={c} patternUnits="userSpaceOnUse"><rect x={1} y={1} width={c - 2} height={c - 2} rx={1.5} fill={cat[1]} /></pattern>
            <pattern id="sq24-us" width={c} height={c} patternUnits="userSpaceOnUse"><rect x={1} y={1} width={c - 2} height={c - 2} rx={1.5} fill={cat[0]} /></pattern>
          </defs>
          <g transform="translate(2 2)">
            {sizes.filter(s => s > n).map(s => <rect key={s} x={0} y={0} width={s * c} height={s * c} fill="none" stroke={t.border.strong} strokeDasharray="4 5" />)}
            <rect width={n * c} height={rows * c} fill="url(#sq24-eve)" />
            <rect width={n * c} height={c} fill={t.bg.base} /><rect width={n * c} height={c} fill="url(#sq24-us)" />
          </g>
        </svg>
        <div style={{ display: "flex", flexDirection: "column", gap: 14, flex: "1 1 220px" }}>
          <Reading value={`${n} steps`} label="Alice and Bob, each: the top row" color={cat[0]} />
          <Reading value={`up to ${num(n * n)} steps`} label="Eve: the whole square" color={cat[1]} />
          <div style={{ ...t.font.body2, fontFamily: t.font.family, color: t.text.secondary }}>Eve does up to {n} times as much as you. {n < 32 ? "The dashed outlines are the larger squares, drawn to the same scale." : "Go back to a smaller number to see how fast the square grew."}</div>
        </div>
      </div>
    </div>
  );
}

/* ---------- How Eve catches up: the hash function as a big public table ---------- */
/** The same picture every time: which entries Alice, Bob and Eve look up. */
const LOOKUPS = (() => {
  let s = 41;
  const next = () => { s = (s * 75 + 74) % 65537; return s % 400; };
  const used = new Set<number>();
  const take = (count: number) => { const out: number[] = []; while (out.length < count) { const v = next(); if (!used.has(v)) { used.add(v); out.push(v); } } return out; };
  const shared = take(1)[0], alice = take(14), bob = take(14), other = take(24);
  return { shared, alice: new Set(alice), bob: new Set(bob), likely: new Set([shared, ...alice.slice(0, 9), ...bob.slice(0, 8), ...other]) };
})();
const CATCH: { label: string; detail: string }[] = [
  { label: "A big public table", detail: "Think of the hash function as a huge table of random entries. Anyone may look up any entry, and each look-up costs one step." },
  { label: "Alice and Bob look things up", detail: "Alice looks up a few entries and Bob looks up a few. They can only share a secret if there is an entry that both of them looked at." },
  { label: "The messages give hints", detail: "Eve cannot see their look-ups, but she hears every message. Each message makes some entries likelier than others." },
  { label: "Eve looks up everything likely", detail: "After each message she looks up every entry with more than a tiny chance of being one that Alice or Bob looked up. The proof shows that this never takes more than about n × n look-ups." },
  { label: "She has it too", detail: "She misses some entries, but the one they share is almost certainly on her list. However long Alice and Bob talk, and however cleverly, there is no way around this." },
];

function CatchUp() {
  const t = useGrokTheme();
  const { box, tight, k, bar } = useSteps(CATCH.length);
  const cols = tight ? 20 : 40, c = 24, cat = t.dataviz.categorical;
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${cols * c} ${(400 / cols) * c}`} width="100%" style={{ display: "block" }} role="img" aria-label="The hash function drawn as a table of 400 entries, with the ones Alice, Bob and Eve look up">
        {Array.from({ length: 400 }, (_, i) => {
          const x = (i % cols) * c, y = Math.floor(i / cols) * c, both = i === LOOKUPS.shared;
          const a = k >= 1 && LOOKUPS.alice.has(i), b = k >= 1 && LOOKUPS.bob.has(i), likely = LOOKUPS.likely.has(i);
          const eve = k >= 3 && likely, hint = k === 2 && likely;
          return (
            <g key={i}>
              <rect x={x + 2} y={y + 2} width={c - 4} height={c - 4} rx={4} fill={eve ? cat[1] : a ? cat[0] : b ? cat[2] : t.fill.secondary} stroke={hint ? cat[1] : "none"} strokeWidth={3} style={{ transition: "fill .5s" }} />
              {eve && (a || b) && <circle cx={x + c / 2} cy={y + c / 2} r={5} fill={a ? cat[0] : cat[2]} />}
              {both && k >= 1 && !eve && <><path d={`M${x + 6},${y + 2} h${c / 2 - 6} v${c - 4} h${-(c / 2 - 6)} a4,4 0 0 1 -4,-4 v${-(c - 12)} a4,4 0 0 1 4,-4 z`} fill={cat[0]} /><path d={`M${x + c / 2},${y + 2} h${c / 2 - 6} a4,4 0 0 1 4,4 v${c - 12} a4,4 0 0 1 -4,4 h${-(c / 2 - 6)} z`} fill={cat[2]} /></>}
              {both && k >= 1 && <rect x={x - 3} y={y - 3} width={c + 6} height={c + 6} rx={8} fill="none" stroke={k === 4 ? t.text.danger : t.text.primary} strokeWidth={k === 4 ? 4 : 2.5} />}
            </g>
          );
        })}
      </svg>
      <Legend items={[{ color: cat[0], text: "Alice looked here", show: k >= 1 }, { color: cat[2], text: "Bob looked here", show: k >= 1 }, { color: cat[1], text: "likely enough, so Eve looks (the ringed entry is the one they share)", show: k >= 2 }]} />
      {bar}
      <StableCaption index={k} items={CATCH.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

/* ---------- What each note does to Eve's work ---------- */
/** at: the place on the line. upTo: that is only the most she could need, so the drawing marks a stretch and no point. */
const RULES: { id: string; label: string; at: number; upTo?: boolean; detail: string }[] = [
  { id: "merkle", label: "Merkle, 1974", at: 2, detail: "Alice and Bob each do n steps, and Eve does about n × n. Each note changes one rule and asks where she ends up." },
  { id: "cipher", label: "A cipher", at: 2, detail: "They use a cipher instead of a hash function (note 83). Nothing moves: Eve still never needs more than about n × n." },
  { id: "fewer", label: "Fewer puzzles", at: 1.5, upTo: true, detail: "Alice sends a much smaller pile (note 84), and Eve's work shrinks with it. When almost nothing is left of the pile, Eve never needs more than about n × √n, and perhaps far less." },
  { id: "quantum", label: "Quantum Eve", at: 1, detail: "Eve has a large quantum computer, and the puzzles are Merkle's own. Her search takes about n steps, the same as Alice and Bob. The head start is gone." },
  { id: "answer", label: "Quantum Eve, new puzzle", at: 2, detail: "Eve has a quantum computer, but the puzzles are the new ones of note 81. She is back at about n × n, and Alice and Bob still use ordinary computers." },
  { id: "memory", label: "Forgetful Eve", at: 2.42, detail: "Eve has little memory and has to keep rereading (note 82). As the sizes grow, her work outgrows every power of n. The proof beats the square only at sizes far beyond anything that could be built." },
  { id: "nothing", label: "Nothing assumed", at: 1.05, detail: "Nobody assumes anything, not even a good hash function (note 88). Counted in logic gates, Eve provably needs 7% more steps than Alice and Bob together, and 25% more at far larger sizes. Sending is not counted." },
];

function RuleChange() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("merkle");
  const k = Math.max(0, RULES.findIndex(r => r.id === id)), cat = t.dataviz.categorical;
  const x0 = tight ? 40 : 70, unit = (W - x0 - (tight ? 34 : 60)) / 1.42, y = tight ? 66 : 84, H = tight ? 104 : 150, r = tight ? 9 : 13;
  const px = (at: number) => x0 + (at - 1) * unit, ex = px(RULES[k].at), ease = "transform .8s cubic-bezier(.2,0,0,1)";
  const ticks = [{ at: 1, a: "n", b: "no head start" }, { at: 1.5, a: "n × √n", b: "" }, { at: 2, a: "n × n", b: "Merkle's square" }, { at: 2.42, a: "beyond", b: "any power of n" }];
  return (
    <div ref={box}>
      <Segmented options={RULES.map(r => ({ value: r.id, label: r.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 12 }} role="img" aria-label={`Eve's work compared with that of Alice and Bob. ${RULES[k].detail}`}>
        <line x1={x0 - 24} y1={y} x2={W - 24} y2={y} stroke={t.border.strong} strokeWidth={3} strokeLinecap="round" />
        {ticks.map(m => (
          <g key={m.at}>
            <line x1={px(m.at)} y1={y - 9} x2={px(m.at)} y2={y + 9} stroke={t.border.strong} strokeWidth={3} />
            <text x={px(m.at)} y={y + (tight ? 28 : 34)} textAnchor="middle" fill={t.text.primary} fontSize={tight ? 13 : 16} fontWeight={600} fontFamily={t.font.family}>{m.a}</text>
            {!tight && m.b && <text x={px(m.at)} y={y + 54} textAnchor="middle" fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>{m.b}</text>}
          </g>
        ))}
        <rect x={0} y={y - 7} width={1} height={14} fill={cat[1]} opacity={RULES[k].upTo ? 0 : 0.55} style={{ transform: `translateX(${x0}px) scaleX(${Math.max(0.01, ex - x0)})`, transition: ease }} />
        {RULES[k].upTo && <line x1={x0 + r + 6} y1={y} x2={ex} y2={y} stroke={cat[1]} strokeWidth={10} strokeDasharray="9 7" />}
        <circle cx={x0} cy={y} r={r} fill={cat[0]} />
        <g style={{ transform: `translateX(${ex}px)`, transition: ease }}>
          {!RULES[k].upTo && <circle cx={0} cy={y} r={r} fill={cat[1]} stroke={t.bg.base} strokeWidth={3} />}
          <text x={RULES[k].upTo ? (x0 - ex) / 2 : 0} y={y - (tight ? 16 : 24)} textAnchor="middle" fill={t.text.primary} fontSize={tight ? 14 : 16} fontWeight={650} fontFamily={t.font.family}>{RULES[k].upTo ? "Eve, somewhere here" : "Eve"}</text>
        </g>
        <text x={x0} y={y - (tight ? 38 : 48)} textAnchor="middle" fill={t.text.secondary} fontSize={tight ? 12 : 14} fontFamily={t.font.family}>Alice, Bob</text>
      </svg>
      <StableCaption index={k} style={{ marginTop: 4 }} items={RULES.map(r => <><b>{r.label}.</b> {r.detail}</>)} />
    </div>
  );
}

const P = "#/page/";

export default function MerklePuzzles() {
  return (
    <Page title="Notes 3 · Two strangers, one secret: Merkle's puzzles" width="wide" summary="How two people who have never met can agree on a secret while someone listens to every word. You see the trick, why it works, how far it can go, the people behind it, and what five of the crypto-notes add. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>You and a stranger need a secret that only the two of you know, such as a key to lock your messages with. But you can only talk in the open, and someone is listening to every word. It sounds impossible. In 1974 Ralph Merkle, then an undergraduate at Berkeley, found a way to do it. It is known as Merkle's puzzles, because all it takes is a pile of small puzzles.</Text>
        <Text>The trick is unequal work: each of you does a little, and the listener has to do a lot. This lesson shows the trick, measures how much "a lot" is, and explains why puzzles alone can never do better.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Key", "A secret number that locks and unlocks messages. Whoever has it can read them."],
            ["Hash function", "A public recipe that turns any input into a short fingerprint. The same input always gives the same fingerprint, and nobody has published a way to run it backwards."],
            ["Cipher", "A recipe that scrambles a message with a key, and unscrambles it with the same key."],
            ["Eavesdropper", "Someone who hears everything but changes nothing. In this lesson, Eve."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Keys, ciphers, hash functions and the modern way to agree on a key (Diffie-Hellman): CS 1.",
              "Merkle trees, the other famous idea of the same Merkle: CS 21.",
            ]} />
            <Fold title="Edge case: this is not about coins" level={3}>
              <Text>The "crypto" in crypto-notes means cryptography. Some of the notes are about Bitcoin and Zcash, but this lesson needs no coins at all.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The puzzle trick">
        <Text>Alice makes many small puzzles, hides a label and a secret in each, and sends them all. Bob solves one, picked at random, and says its label out loud. Eve hears the label too, but she cannot see which puzzle it is in. So she has to solve puzzle after puzzle until she finds it.</Text>
        <FlowPlayer actors={[{ id: "a", label: "Alice", sub: "makes the puzzles" }, { id: "b", label: "Bob", sub: "solves one", tone: 2 }, { id: "e", label: "Eve", sub: "hears everything", tone: 1 }]} steps={TRICK} />
        <Fold title="How it works" hint="who does what, and how much">
          <Table columns={["Who", "What they do", "Work for n puzzles"]} rows={[
            ["Alice", "Makes every puzzle and keeps a list: this label goes with that secret", "About n steps"],
            ["Bob", "Solves one puzzle by trying one weak key after another", "Up to n tries"],
            ["Eve", "Solves puzzles until she finds the label Bob said", "Up to about n × n tries"],
          ]} />
          <Fold title="Technical detail" level={2} hint="what a puzzle is made of">
            <Text>A puzzle can be built from a cipher or from a hash function. In the hash version of note 81 there is a table of n hash values. The maker picks one entry, publishes half of it and keeps the other half as the key. Making it costs one hash. Finding it takes up to n.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Bob must pick at random. If Eve can guess which puzzle he takes, she only has to solve that one.",
                "The label and the secret must have nothing to do with each other, because the label is public.",
                "Nothing here proves who Bob is. Someone who can change messages, and not only listen, could run one exchange with each side. Real systems add signatures for this (CS 1).",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Try it with real hashes">
        <Text>These puzzles are real. Each one is locked with SHA-256, the hash function from CS 1, and your browser really tries the keys. Solve one as Bob, then see what Eve has to do to find the same secret.</Text>
        <PuzzleLab />
        <Fold title="How it works" hint="what your browser computes">
          <BulletList items={[
            "Each puzzle has a weak key: a number below the number of puzzles. Its outside shows the start of a SHA-256 hash of the puzzle's number and that key. So a guess can be checked, but only for that one puzzle.",
            "To solve it, try 0, 1, 2 and so on until the fingerprint matches. A second hash with the right key gives the label and the secret.",
            "The bars count hashes really computed: two for each puzzle Alice makes, one for each guess Bob or Eve tries, and one more for each puzzle they open.",
          ]} />
          <Fold title="Why Eve is sometimes lucky" level={2}>
            <Text>She may happen to start with the right puzzle. On average she solves half of them, and each one takes half of the guesses, so her work comes to about a quarter of n × n. With 256 puzzles that is about 16,000 hashes, against about 130 for Bob.</Text>
            <Fold title="Edge case: many machines at once" level={3}>
              <Text>Eve could solve many puzzles at the same time on many machines. That saves her time, not work. The number of hashes stays the same.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="How big is the head start?">
        <Text>Eve's work is the square of yours. If you double the number of puzzles, you and your partner each work twice as long, and Eve works four times as long.</Text>
        <SquareWork />
        <Text>That is a real head start, but not enough for real life. To match the strength expected of modern encryption, each of you would have to work for about 585 years at a billion guesses a second. Eve would never get in. For the first 585 years, neither would you.</Text>
        <Fold title="What that means in time" hint="at a billion guesses a second">
          <Table columns={["Puzzles", "Alice and Bob, each", "Eve, at most"]} emphasis={3} rows={[
            ["1 thousand", "a millionth of a second", "a thousandth of a second"],
            ["1 million", "a thousandth of a second", "17 minutes"],
            ["1 billion", "1 second", "32 years"],
            ["18 billion billion", "585 years", "11 billion trillion years"],
          ]} />
          <Fold title="Where would you keep the puzzles?" level={2}>
            <Text>At that size the puzzles alone would take up more than 10²⁰ bytes, by the count in note 84. That is a hundred million one-terabyte drives.</Text>
            <Fold title="Edge case: how the sums are done" level={3}>
              <Text>The last row is 2⁶⁴ puzzles. The square of 2⁶⁴ is 2¹²⁸, the number of possible keys of AES-128, which is where "128-bit security" comes from. Note 81 names the same 2⁶⁴ hashes for each side, as the least that a perfect square would take.</Text>
            </Fold>
          </Fold>
        </Fold>
        <Fold title="What is used instead" hint="Diffie-Hellman">
          <Text>In 1976 Whitfield Diffie and Martin Hellman published a method based on number theory. With the best attacks published, ordinary computers need far more work to break it than the square. A large quantum computer would break it. Web connections still use versions of it (CS 1), and many now add a quantum-safe method beside it (CS 18).</Text>
        </Fold>
      </Section>

      <Section heading="Could anyone do better?">
        <Text>Not with a hash function alone. In 1989 Russell Impagliazzo and Steven Rudich proved that there is a ceiling on the listener's work, whatever the two strangers do. In 2009 Boaz Barak and Mohammad Mahmoody found out where it is: at the square. Merkle's first idea was already as good as this kind of idea can get.</Text>
        <CatchUp />
        <Fold title="How it works" hint="who proved what, and when">
          <Table columns={["Year", "Who", "What happened"]} rows={[
            ["1974", "Ralph Merkle", "Proposes the idea as a class project at Berkeley: both sides guess until two guesses match. Eve has to do about n × n steps. The puzzles come in the paper that follows."],
            ["1978", "Ralph Merkle", "The idea is published, after almost three years with the journal."],
            ["1989", "Impagliazzo and Rudich", "There is a ceiling: with a hash function alone, about n⁶ steps are always enough for Eve."],
            ["2009", "Barak and Mahmoody", "The ceiling is about n × n, which is what the puzzles already cost her."],
          ]} />
          <Fold title="Technical detail" level={2} hint="why her list stays short">
            <Text>An entry goes on Eve's list as soon as the chance that Alice or Bob has looked it up is above a small limit, about 1 divided by 100n. Between them they look up only so many entries, so only so many can be that likely, and the list cannot grow past about n × n. Whatever the two of them share is almost certainly on it.</Text>
            <Fold title="Edge cases: where the ceiling does not apply" level={3}>
              <BulletList items={[
                "It is about a hash function used as a sealed box. A method that uses how the hash is built inside is not covered.",
                "It counts look-ups, not time. Between look-ups Eve may compute for as long as she likes.",
                "It says nothing about methods that rest on another hard problem, such as Diffie-Hellman.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="Minicrypt and Cryptomania" hint="five worlds we might live in">
          <Text>In 1995 Impagliazzo described five worlds that all fit what we can prove today. In Minicrypt some things are easy to do and hard to undo, but strangers get no more out of that than a small head start, like Merkle's square. In Cryptomania they can share a secret that is truly hard to get at. Most of today's security counts on Cryptomania. Nobody has proved which world is ours.</Text>
          <Fold title="Why the notes care" level={2}>
            <Text>Note 19 is called "Walking Out of Minicrypt". It takes a problem that is believed to be hard, but was not known to give strangers a shared secret, and builds a key exchange from it. Notes 5 tells that story.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>In December 2026 a public collection of research notes, called crypto-notes, took up Merkle's puzzles again. Five of the notes each change one rule and ask how much work Eve has left. Pick a rule.</Text>
        <RuleChange />
        <Trust>Each comes with a proof checked by Lean, a program that goes through mathematics line by line. For note 88 the proof covers a close variant. An outsider ran the checks again, and they passed. That is strong evidence that the reasoning holds. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="A cipher instead of a hash" hint="note 83">
          <Text>The ceiling was proved for hash functions. A cipher is a different tool, because it can be run in both directions. Does that help Alice and Bob? No. The note proves that the square is the limit for ciphers too.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>With a hash function, Eve only has to worry about entries that both sides looked up. With a cipher, different entries give each other away a little: two blocks never get the same answer under one key, so every answer rules out one for all the others.</Text>
            <Text>The note counts such a pair as a fraction of a shared look-up: a half if a block has only two possible values, and less the more values it can have. It shows that the fractions never add up to much.</Text>
            <Fold title="What it does not say" level={3}>
              <Text>It does not say that ciphers are weak. It says that a cipher used as a sealed box cannot give two strangers more than Merkle's square.</Text>
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(83)]} />
        </Fold>
        <Fold title="Fewer puzzles" hint="note 84">
          <Text>The pile of puzzles is Alice's public key, and it is enormous. Merkle's other invention, the hash tree, once shrank huge signature keys to a single fingerprint. Could something like it shrink the pile? Not with a hash function alone. The smaller the pile, the less work Eve has left.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Eve does not hunt for Alice's private key. She forges one. She makes a key of her own and pretends that a few of the hash function's answers were different, so that it fits what Alice published. If Bob never looks at those few places, he behaves exactly as he would in Eve's pretend world, where her key is a real one. So it opens his message.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It breaks nothing in use. Where strangers agree on a key today, the method never rests on a hash function alone. Some signatures do (CS 21), but this note is not about them.",
                "It covers one message each way, not longer conversations, and only a hash function used as a sealed box. The note names another method that looks inside a function and does get a short key.",
                "At 128-bit strength, no design made from a hash function alone, as quick and as reliable as Merkle's, gets below 10¹⁶ bytes. That is ten thousand one-terabyte drives. Merkle's own takes over 10²⁰.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(84)]} />
        </Fold>
        <Fold title="Eve with a quantum computer" hint="note 81">
          <Text>A large quantum computer would be good at searching. It could find one item among a million in about a thousand steps, which wipes out Merkle's head start completely. The note designs a different puzzle that wins the whole square back, and Alice and Bob keep their ordinary computers. Others had won back a part before. In November 2026 Samuel Bouaziz-Ermann won back all of it, at the price of much more work for Alice and Bob. The note claims to do without that price.</Text>
          <Fold title="How the new puzzle works" level={2}>
            <Text>Each puzzle still has about n possible answers, but now they are cheap only in bulk. Producing one of them costs about as much as producing all of them, so a clever search through them saves nothing.</Text>
            <Fold title="What it does not say" level={3}>
              <Text>It is not practical, and the note says so. With a perfect square each side would compute 2⁶⁴ hashes for 128-bit security. The overhead of the proof makes that 2⁹¹, over a hundred million times more.</Text>
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(81)]} />
        </Fold>
        <Fold title="Eve with a small memory" hint="note 82">
          <Text>Eve's best attack keeps a long list. The note takes most of her memory away and designs a conversation that makes her start again and again. At large enough sizes her work grows faster than any power of theirs.</Text>
          <Fold title="How the layers work" level={2}>
            <Text>Alice can use whatever piece she happens to find. Eve needs particular pieces, so she must either sort everything, which takes memory, or read it all again. The note stacks this in layers. In its example Eve has room for a thousandth of a table. With the best method known for an ordinary computer, every layer then multiplies her work by 4,000 and Bob's by 4. What the note can prove is less.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "Someone else has to keep the recording for Eve. With room to store it herself, she would also have room to sort it.",
                "The proof beats Merkle's square only at absurd sizes. By the note's own count, Alice and Bob would each have to do at least 2¹⁴⁰⁰ steps first.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(82)]} />
        </Fold>
        <Fold title="Nothing assumed at all" hint="note 88">
          <Text>Everything so far imagines a perfect hash function or cipher. Take that away too, and very little can be proved. The note still manages something: counted in logic gates, Eve provably needs 7% more steps than Alice and Bob together, and 25% more at far larger sizes.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Alice publishes a huge random string, 253 gigabytes long. The note counts logic gates, the smallest steps a chip can take. A circuit cannot jump to an address. To look something up it has to run over the whole string, which the note calls a pass. Alice and Bob need one pass each. Eve seems to need twenty, because each one only shows her where to look next. The note can prove a small part of that: 7%.</Text>
            <Fold title="What it does not say" level={3}>
              <Text>Seven percent is worthless as protection, and the note says so. It is gone as soon as sending a bit counts as a step too. An ordinary computer can jump straight to an address, so it avoids the passes entirely. The Lean proof covers a close variant of the protocol.</Text>
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(88)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The notes mostly give surnames. These are the people behind the names.</Text>
        <People people={PEOPLE} />
        <Fold title="The class project" hint="as Merkle tells it">
          <Text>In the fall of 1974 Merkle took a computer security course at Berkeley, taught by Lance Hoffman. Students had to hand in two project proposals. By Merkle's own account the idea was rejected. A second, shorter version did not help either, so Merkle dropped the course and kept working on the idea.</Text>
          <Fold title="And then the journal" level={2}>
            <Text>Another Berkeley teacher, Bob Fabry, read a draft and advised publishing it. In August 1975 Merkle sent it to the Communications of the ACM. An expert reviewer called it "not in the main stream of present cryptography thinking". It came out in 1978.</Text>
          </Fold>
        </Fold>
        <Fold title="And Alice, Bob and Eve?" hint="not real people">
          <Text>Cryptographers use these names to tell a story. Alice and Bob want to share something, and Eve is the eavesdropper. Alice and Bob first appeared in a 1978 paper by Ron Rivest, Adi Shamir and Leonard Adleman.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Two strangers can agree on a secret in the open: one makes many small puzzles, the other solves one and says the label inside.",
          "The listener has to solve puzzle after puzzle, so her work is about the square of theirs.",
          "The square is not enough for real life, so the web uses Diffie-Hellman and its successors instead.",
          "With a hash function alone there is a ceiling. In 1989 it was proved to exist, and in 2009 it turned out to be the square.",
          "The notes add that a cipher does not help, and that with a hash function alone the pile of puzzles cannot shrink without helping Eve.",
          "They also add a new kind of puzzle that keeps the head start even against a quantum computer.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (key exchange, Diffie-Hellman and ECDHE)", href: "#/lesson/1?s=key-exchange-diffie-hellman-and-ecdhe" },
          { title: "CS 18 · Post-quantum cryptography (the threat and the new algorithms)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "CS 21 · Merkle Tree Certificates (Merkle's other idea at work)", href: "#/lesson/21?s=merkle-tree-certificates-mtc" },
          { title: "Notes 5 · Passing a scrambled code back and forth", href: "#/lesson/26" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers and the people">
          <LinkCards links={[
            noteCard(81), noteCard(82), noteCard(83), noteCard(84), noteCard(88),
            { title: "1974: Merkle's own account, with scans of both class proposals", site: "Ralph Merkle", href: "https://www.ralphmerkle.com/1974/" },
            { title: "Merkle's Key Agreement Protocol is Optimal (Barak and Mahmoody)", site: "arXiv", href: "https://arxiv.org/abs/0801.3669v4" },
            { title: "Classical Key Agreement with Near-Quadratic Quantum Security (Bouaziz-Ermann, 2026)", site: "arXiv", href: "https://arxiv.org/abs/2611.35583" },
            { title: "Outside re-run of the Lean checks", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Limits on the Provable Consequences of One-way Functions (Rudich, 1988)", site: "UC Berkeley", href: "https://www2.eecs.berkeley.edu/Pubs/TechRpts/1988/6060.html" },
            { title: "Impagliazzo's five worlds", site: "Computational Complexity", href: "https://blog.computationalcomplexity.org/2004/06/impagliazzos-five-worlds.html" },
            { title: "Ralph Merkle, 2011 Fellow", site: "Computer History Museum", href: "https://computerhistory.org/profile/ralph-merkle/" },
            { title: "Diffie-Hellman key exchange", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Diffie%E2%80%93Hellman_key_exchange" },
            { title: "Russell Impagliazzo", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Russell_Impagliazzo" },
            { title: "Steven Rudich", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Steven_Rudich" },
            { title: "Boaz Barak", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Boaz_Barak" },
            { title: "Mohammad Mahmoody", site: "University of Virginia", href: "https://www.cs.virginia.edu/~mohammad/" },
            { title: "Lov Grover", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Lov_Grover" },
            { title: "Alice and Bob", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Alice_and_Bob" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
