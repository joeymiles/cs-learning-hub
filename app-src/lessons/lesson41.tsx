// Lesson 41 in the code; Notes 20 on screen. Written from note 15 of crypto-notes (the link is in shell/notelist.ts)
// and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, Input, BulletList, LinkCards, Bars, useGrokTheme, useState, useEffect, useMemo, useRef, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { numbers } from "../kit/sums";
import { NOTES_COMMIT, NOTES_REPO, noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Alan Turing (1912 to 1954)", known: "A founder of computer science. Showed in 1936 that some questions have no program that answers them", here: "Asked in 1949 how to make sure that a program is right" },
  { name: "Robin Milner (1934 to 2010)", known: "British computer scientist. Won the 1991 Turing Award. Created LCF, an early proof checker", here: "Built a checker in which only a small core can declare something proved" },
  { name: "Leonardo de Moura", known: "Creator of Lean. Works at Amazon Web Services and leads the design of Lean at a nonprofit", here: "Made the program that checks the proofs of note 15" },
  { name: "Thomas Hales", known: "Professor emeritus of mathematics at the University of Pittsburgh. Announced in 1998 a proof of the densest way to stack equal balls", here: "Had that proof written out for computers, because its referees could not be sure" },
  { name: "John Harrison", known: "Author of the proof checker HOL Light. Works at Amazon Web Services", here: "Maintains s2n-bignum, a library of machine code that comes with such proofs" },
  { name: "Alastair Reid", known: "Works at Intel on exact descriptions of processors, and did so at Arm until 2019", here: "Worked on Arm's own exact description, from which the public one was made" },
  { name: "Mathy Vanhoef", known: "Professor at KU Leuven. Found the KRACK attack on protected Wi-Fi in 2017", here: "Showed what a correct proof had left out" },
];

export const TERMS: Term[] = [
  ["Formal proof", "A proof written out in such detail that a program can check every step."],
  ["Lean", "A program that checks a mathematical proof line by line."],
  ["Kernel", "The small core of a proof checker. Only what it accepts counts as proved."],
  ["Axiom", "A basic rule that a proof may use without proving it. Lean has three standard ones."],
  ["Statement", "The exact sentence that a proof proves. A program cannot tell whether it is the sentence you wanted."],
  ["Witness", "An example that shows that a claim is not empty: a case in which its conditions hold."],
  ["Machine code", "The bytes that a processor really runs."],
  ["Model of a processor", "An exact list of what every instruction does. A proof about a program is a proof about this list."],
  ["Planted fault", "A mistake put in on purpose, to see whether the tests notice it."],
];

/** A check mark, a cross or an empty ring. The word beside it says the same. */
function Mark({ kind }: { kind: "yes" | "no" | "open" }) {
  const t = useGrokTheme();
  return (
    <svg viewBox="0 0 20 20" width={20} height={20} style={{ flex: "0 0 20px", display: "block" }} aria-hidden="true">
      <circle cx={10} cy={10} r={kind === "open" ? 8.5 : 10} fill={kind === "yes" ? t.text.success : kind === "no" ? t.text.danger : "none"} stroke={kind === "open" ? t.border.strong : "none"} strokeWidth={1.5} />
      {kind !== "open" && <path d={kind === "yes" ? "M5.5,10.5 l3,3 l6,-7" : "M6.5,6.5 l7,7 M13.5,6.5 l-7,7"} fill="none" stroke={t.bg.base} strokeWidth={2.4} strokeLinecap="round" />}
    </svg>
  );
}

/* ---------- A slip in an addition, and how long random tests take to meet it ---------- */
// Every number has two digits here. A digit is kept in two halves, because 64 bits do not fit into one number of JavaScript.
const SIZES: { id: string; label: string; high: number; low: number; odds: string; detail: string }[] = [
  { id: "d1", label: "0 to 9", high: 1, low: 10, odds: "1 in 22", detail: "Of the 10,000 pairs of two-digit numbers, 450 go wrong, about 1 in 22. A hundred random tests will almost surely meet one of them." },
  { id: "d2", label: "0 to 99", high: 1, low: 100, odds: "1 in 202", detail: "The same slip with larger digits. Now about 1 pair in 202 goes wrong. A thousand random tests still find it almost every time." },
  { id: "b16", label: "16 bits", high: 1, low: 2 ** 16, odds: "1 in 131,074", detail: "A digit goes from 0 to 65,535. A thousand random tests nearly always miss the slip, a million nearly always find it. The red line is drawn thicker than it is." },
  { id: "b64", label: "64 bits", high: 2 ** 32, low: 2 ** 32, odds: "1 in 37 billion billion", detail: "The digit of a real processor. At a million random tests a second, you would wait about 1.2 million years on average to meet the slip once. The red line is drawn far thicker than it is." },
];
type Size = (typeof SIZES)[number];
const DRAWN = 1000, RINGS = 60;

/** Adds two numbers, the right digit first. pair: the left and the right digit of each number, in halves. sum: the last
    carry, then the left and the right digit. early is the slip: it decides on the new carry before the old one came in. */
function add(pair: ArrayLike<number>, s: Size, early: boolean, sum: Float64Array) {
  let carry = 0;
  for (let d = 2; d >= 0; d -= 2) {
    const high = pair[d] + pair[d + 4], low = pair[d + 1] + pair[d + 5], all = low + carry, up = all >= s.low ? high + 1 : high;
    sum[d + 2] = all >= s.low ? all - s.low : all;
    sum[d + 1] = up >= s.high ? up - s.high : up;
    carry = (early ? (low >= s.low ? high + 1 : high) : up) >= s.high ? 1 : 0;
  }
  sum[0] = carry;
}
const pair = new Float64Array(8), right = new Float64Array(5), slipped = new Float64Array(5);
type Job = { next: () => number; done: number; wrong: number; at: number; pair: number[]; dots: string; hits: [number, number][] };
/** Before any test: the pair that always shows the slip, the largest number plus 1. */
const fresh = (s: Size): Job => ({ next: numbers(620), done: 0, wrong: 0, at: 0, pair: [s.high - 1, s.low - 1, s.high - 1, s.low - 1, 0, 0, 0, 1], dots: "", hits: [] });

/** One random test: draw a pair, add it both ways, compare all digits. */
function testOnce(j: Job, s: Size) {
  for (let i = 0; i < 8; i++) pair[i] = Math.floor(j.next() * (i % 2 ? s.low : s.high));
  add(pair, s, false, right);
  add(pair, s, true, slipped);
  let differ = false;
  for (let i = 0; i < 5; i++) if (right[i] !== slipped[i]) differ = true;
  j.done++;
  if (!differ && j.done > DRAWN) return;
  const base = s.high * s.low, place = (i: number) => (pair[i] * s.low + pair[i + 1] + (pair[i + 2] * s.low + pair[i + 3] + 0.5) / base) / base, x = place(0), y = 1 - place(4);
  if (j.done <= DRAWN) j.dots += `M${x.toFixed(4)} ${y.toFixed(4)}h.0001`;
  if (differ) { j.wrong++; j.at = j.done; j.pair = Array.from(pair); if (j.hits.length < RINGS) j.hits.push([x, y]); }
}

/** Where the slip strikes, in a square with sides of length 1: exact for small digits, a line once it is too thin to draw. */
function strikes(s: Size) {
  const n = s.high * s.low;
  if (n > 100) return "M0 0L1 1";
  let d = "";
  for (let j = 0; j < n; j++) {
    if (n === 100) { d += `M${j / n} ${j / n}h${1 / n}v${1 / n}z`; continue; }
    for (let a = 1; a < n; a++) d += `M${(j * n + a) / (n * n)} ${j / n}h${1 / (n * n)}v${a / (n * n)}h${-1 / (n * n)}z`;
  }
  return d;
}
const digit = (h: number, l: number, s: Size) => (s.high === 1 ? num(l) : h === s.high - 1 && l === s.low - 1 ? "2⁶⁴ − 1" : (BigInt(h) * BigInt(2 ** 32) + BigInt(l)).toLocaleString("en-US"));

function RareSlip() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("d1");
  const [goal, setGoal] = useState(0);
  const at = SIZES.findIndex(x => x.id === id), s = SIZES[at], job = useRef<Job>(fresh(s));
  const [seen, setSeen] = useState<Job>(job.current);
  // short pieces of work, so that the page can draw in between
  useEffect(() => {
    const j = job.current;
    if (j.done >= goal) return;
    let raf = 0;
    const work = () => {
      const stop = performance.now() + 25;
      while (j.done < goal && performance.now() < stop) for (let i = 0; i < 400 && j.done < goal; i++) testOnce(j, s);
      setSeen({ ...j, hits: [...j.hits] });
      if (j.done < goal) raf = requestAnimationFrame(work);
    };
    raf = requestAnimationFrame(work);
    return () => cancelAnimationFrame(raf);
  }, [goal, s]);
  const choose = (to: string) => { job.current = fresh(SIZES[SIZES.findIndex(x => x.id === to)]); setSeen(job.current); setGoal(0); setId(to); };
  const sum = (early: boolean) => { const out = new Float64Array(5); add(seen.pair, s, early, out); return [String(out[0]), digit(out[1], out[2], s), digit(out[3], out[4], s)]; };
  const p = seen.pair, first = [digit(p[0], p[1], s), digit(p[2], p[3], s)], second = [digit(p[4], p[5], s), digit(p[6], p[7], s)], good = sum(false), bad = sum(true);
  const cat = t.dataviz.categorical, sq = tight ? Math.min(W - 22, 290) : 290, red = useMemo(() => strikes(s), [s]);
  const example = `First number: digits ${first.join(" and ")}. Second number: digits ${second.join(" and ")}. Right answer: carry ${good[0]}, digits ${good[1]} and ${good[2]}. With the slip: carry ${bad[0]}, digits ${bad[1]} and ${bad[2]}.`;
  const square = seen.done
    ? `The square of all pairs. ${num(seen.done)} random tests were run, and ${num(seen.wrong)} of them gave a wrong answer.`
    : `A square in which every point is one pair of numbers. The pairs that go wrong lie in a red strip along the diagonal, ${s.odds}.`;
  const tile = (text: string, key: string, tone?: "won" | "lost") => (
    <span key={key} style={{ fontFamily: t.font.family, fontVariantNumeric: "tabular-nums", fontSize: text.length > 2 ? 14 : 18, lineHeight: "24px", textAlign: "center", padding: "5px 2px", borderRadius: 7, color: tone === "lost" ? t.text.danger : t.text.primary, fontWeight: tone ? 700 : 500, background: tone === "won" ? t.fill.successSubtle : tone === "lost" ? t.fill.dangerSubtle : t.fill.secondary, border: `1.5px ${tone === "lost" ? "dashed" : "solid"} ${tone === "lost" ? t.text.danger : tone === "won" ? t.text.success : t.border.default}` }}>{text}</span>
  );
  const head = (text: string) => <span key={text} style={{ fontSize: 13, lineHeight: "18px", color: t.text.secondary, textAlign: "center" }}>{text}</span>;
  const name = (text: string) => <span key={text} style={{ fontSize: 14, lineHeight: "20px", color: t.text.secondary }}>{text}</span>;
  return (
    <div ref={box}>
      <Text>One digit holds:</Text>
      <div style={{ margin: "6px 0 16px" }}><Segmented options={SIZES.map(x => ({ value: x.id, label: x.label }))} value={id} onChange={choose} /></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "20px 32px", fontFamily: t.font.family }}>
        <div role="img" aria-label={example} style={{ flex: "1 1 290px", minWidth: "min(280px, 100%)" }}>
          <div style={{ ...t.font.label, fontSize: 15, fontWeight: 650, color: t.text.primary, marginBottom: 8 }}>{seen.at ? `Test ${num(seen.at)} met this pair` : "The largest number plus 1"}</div>
          <div style={{ display: "grid", gridTemplateColumns: "minmax(84px, auto) minmax(40px, .6fr) minmax(0, 1fr) minmax(0, 1fr)", gap: 6, alignItems: "center" }}>
            <span />{head("carry")}{head("left digit")}{head("right digit")}
            {name("first number")}<span />{tile(first[0], "a1")}{tile(first[1], "a0")}
            {name("second number")}<span />{tile(second[0], "b1")}{tile(second[1], "b0")}
            {name("right answer")}{tile(good[0], "c", "won")}{tile(good[1], "s1")}{tile(good[2], "s0")}
            {name("with the slip")}{tile("lost", "x", "lost")}{tile(bad[1], "t1")}{tile(bad[2], "t0")}
          </div>
          <div style={{ marginTop: 10 }}><Text>{`The slip looks at ${first[0]} + ${second[0]} and sees nothing to carry. Then the 1 from the right arrives and fills the digit. Nobody carries it on.`}</Text></div>
        </div>
        <div style={{ flex: "1 1 190px", display: "grid", gap: 12, alignContent: "start", order: tight ? 0 : 2 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Button label="Run 1,000 random tests" variant="primary" disabled={seen.done < goal} onClick={() => setGoal(goal + 1000)} />
            <Button label="Run a million" disabled={seen.done < goal} onClick={() => setGoal(goal + 1000000)} />
          </div>
          <Reading label="random tests run" value={seen.done ? num(seen.done) : "none yet"} color={cat[0]} />
          <Reading label="wrong answers met" value={seen.done ? num(seen.wrong) : "no test yet"} />
          <Reading label="pairs that go wrong" value={s.odds} color={t.text.danger} />
        </div>
        <div role="img" aria-label={square} style={{ flex: `0 1 ${sq + 22}px`, order: 1 }}>
          <svg viewBox={`0 0 ${sq + 22} ${sq + 22}`} width={sq + 22} style={{ display: "block", maxWidth: "100%" }} fontFamily={t.font.family} role="img" aria-label={square}>
            <g transform="translate(21 1)">
              <rect width={sq} height={sq} fill={t.fill.secondary} stroke={t.border.strong} />
              <g transform={`scale(${sq})`}>
                <path d={red} fill={t.text.danger} stroke={t.text.danger} strokeWidth={at > 1 ? 1.5 / sq : 0} />
                <path d={seen.dots} fill="none" stroke={cat[0]} strokeWidth={3 / sq} strokeLinecap="round" />
              </g>
              {seen.hits.map(([x, y], i) => <circle key={i} cx={x * sq} cy={y * sq} r={6} fill="none" stroke={t.text.primary} strokeWidth={2} />)}
            </g>
            <text x={21 + sq / 2} y={sq + 17} textAnchor="middle" fontSize={13} fill={t.text.secondary}>first number</text>
            <text transform={`translate(13 ${sq / 2}) rotate(-90)`} textAnchor="middle" fontSize={13} fill={t.text.secondary}>second number</text>
          </svg>
          <Legend items={[{ color: t.text.danger, text: "red: pairs that go wrong" }, { color: cat[0], text: "blue: the first 1,000 tests" }, { color: t.text.primary, text: "ring: met the slip (first 60)" }]} />
        </div>
      </div>
      <StableCaption index={at} items={SIZES.map(x => <><b>{x.label}.</b> {x.detail}</>)} />
    </div>
  );
}

/* ---------- A small proof checker: it reads each line, multiplies both sides out and compares them ---------- */
type Sum = Record<string, number>;                         // 2m + 1 is { m: 2, "": 1 }
type Part = { sum: Sum; twice: boolean } | null;           // twice: written in the form 2 x something. null: not readable
const plus = (p: Sum, q: Sum, sign: number) => { const r = { ...p }; for (const k in q) r[k] = (r[k] || 0) + sign * q[k]; return r; };
const times = (p: Sum, q: Sum) => { const r: Sum = {}; for (const a in p) for (const b in q) { const k = [...a + b].sort().join(""); r[k] = (r[k] || 0) + p[a] * q[b]; } return r; };

/** Reads a text such as "2 × (m + n) + 1". Numbers, letters, brackets, + and - and times; 2m means 2 times m. */
function read(text: string): Part {
  const bare = text.replace(/\s/g, "").replace(/\*/g, "×").replace(/−/g, "-"), parts = bare.match(/\d+|[a-z+×()-]/gi) || [];
  if (!bare || parts.join("") !== bare || bare.length > 60 || (bare.match(/\d/g) || []).length > 9) return null;
  let i = 0;
  const atom = (): Sum | null => {
    const x = parts[i++];
    if (x === "(") { const inner = total(); return inner && parts[i++] === ")" ? inner.sum : null; }
    return !x ? null : /\d/.test(x) ? { "": Number(x) } : /[a-z]/i.test(x) ? { [x]: 1 } : null;
  };
  const product = (): Part => {
    const two = parts[i] === "2";
    let sum = atom(), count = 1;
    while (sum && i < parts.length && !"+-)".includes(parts[i])) {
      if (parts[i] === "×") i++;
      const next = atom();
      sum = next && times(sum, next);
      count++;
    }
    return sum && { sum, twice: two && count > 1 };
  };
  const total = (): Part => {
    let p = product();
    while (p && (parts[i] === "+" || parts[i] === "-")) { const sign = parts[i++] === "+" ? 1 : -1, q = product(); p = q && { sum: plus(p.sum, q.sum, sign), twice: false }; }
    return p;
  };
  const all = total();
  return i === parts.length ? all : null;
}
/** { m: 2, "": 1 } back to "2m + 1". */
const write = (sum: Sum) => Object.keys(sum).filter(k => sum[k]).sort((a, b) => b.length - a.length || (a < b ? -1 : 1))
  .map((k, i) => `${sum[k] < 0 ? (i ? " − " : "−") : i ? " + " : ""}${k && Math.abs(sum[k]) === 1 ? "" : num(Math.abs(sum[k]))}${k}`).join("") || "0";

type Verdict = { state: "yes" | "no" | "skip" | "wait"; why: string };
/** Goes through the proof and stops at the first line that does not follow. odd: what the rule book says about odd numbers. */
function check(lines: string[], odd: number): Verdict[] {
  const known: Record<string, Sum> = {}, letters: string[] = [];
  let last: Part = null, stopped = false;
  const yes = (why: string): Verdict => ({ state: "yes", why }), no = (why: string): Verdict => ({ state: "no", why });
  /** Puts in what the letters a and b stand for. */
  const filled = (sum: Sum) => Object.keys(sum).reduce((r, k) => plus(r, times({ "": sum[k] }, [...k].reduce((q, x) => times(q, known[x] || { [x]: 1 }), { "": 1 } as Sum)), 1), {} as Sum);
  const judge = (text: string, i: number): Verdict => {
    if (i === 5) return last && last.twice ? yes("The last line has the form 2 × a whole number. That is what even means.") : no("Even means 2 × a whole number, and the last line is not written in that form.");
    if (!text.trim() && i > 2) return { state: "skip", why: "Nothing to check." };
    const sides = text.toLowerCase().split("=").map(x => x.trim()), to = read(sides[1] || "");
    if (sides.length !== 2 || !to) return no("This checker cannot read the line. It wants one =, and it knows whole numbers, letters, brackets, +, - and × (or *).");
    if (i < 2) {
      const name = "ab"[i], used = Object.keys(to.sum).filter(k => k && to.sum[k]), x = used[0];
      if (sides[0] !== name) return no(`This line has to say what ${name} is.`);
      if (used.length !== 1 || x.length !== 1 || to.sum[x] !== odd || to.sum[""] !== 1 || x === "a" || x === "b") return no(`The rule for odd wants ${odd} × a new letter, plus 1.`);
      if (letters.includes(x)) return no(`The letter ${x} already belongs to the first number. A new number needs a new letter.`);
      known[name] = to.sum;
      letters.push(x);
      return yes(`Fits the rule for odd, and ${x} is a new letter.`);
    }
    const from = sides[0] ? read(sides[0]) : last, strange = write(filled(to.sum)).match(/[a-z]/gi)?.find(x => !letters.includes(x));
    if (!from || (i === 2 && write(from.sum) !== "a + b")) return no("The claim is about a + b, so this line has to start with it.");
    if (strange) return no(`Nobody has said what ${strange} is.${strange === "x" ? " For times, write *." : ""}`);
    if (i > 2 && last && write(filled(from.sum)) !== write(filled(last.sum))) return no("This line has to go on from the line before it.");
    const here = write(filled(from.sum)), there = write(filled(to.sum));
    if (here !== there) return no(`The left side comes to ${here}, the right side to ${there}.`);
    last = to;
    return yes(`Both sides come to ${there}.`);
  };
  return [...lines, ""].map((text, i) => {
    if (stopped) return { state: "wait", why: "" };
    const v = judge(text, i);
    stopped = v.state === "no";
    return v;
  });
}

const LINE_HEADS = ["Line 1: the first number is odd", "Line 2: the second number is odd", "Line 3: put both into the sum", "Line 4: collect", "Line 5: take out a 2"];
const VERDICTS = { yes: "Follows.", no: "Refused.", skip: "No line.", wait: "Not reached." };
const PROOFS: { id: string; label: string; odd: number; lines: string[]; detail: string }[] = [
  { id: "fine", label: "As it should be", odd: 2, lines: ["a = 2m + 1", "b = 2n + 1", "a + b = (2m + 1) + (2n + 1)", "= 2m + 2n + 2", "= 2 × (m + n + 1)"], detail: "Every line follows from the ones before. So the claim holds for all odd numbers, however large. No number of tests could say that." },
  { id: "same", label: "Same letter twice", odd: 2, lines: ["a = 2m + 1", "b = 2m + 1", "a + b = (2m + 1) + (2m + 1)", "= 4m + 2", "= 2 × (2m + 1)"], detail: "Line 2 uses m again. Then the proof would speak only about two equal numbers. A human reader can miss that. The checker refuses, because a new number needs a new letter." },
  { id: "gap", label: "A step left out", odd: 2, lines: ["a = 2m + 1", "b = 2n + 1", "a + b = (2m + 1) + (2n + 1)", "= 2m + 2n + 2", ""], detail: "You can see that 2m + 2n + 2 is even. The checker still refuses: its rule wants the form 2 × a whole number. Refused does not mean false. It means: not shown." },
  { id: "word", label: "Another meaning of odd", odd: 4, lines: ["a = 4m + 1", "b = 4n + 1", "a + b = (4m + 1) + (4n + 1)", "= 4m + 4n + 2", "= 2 × (2m + 2n + 1)"], detail: "Now the rule book calls a number odd if it is 4 times a whole number, plus 1. The proof is accepted. But 3, 7 and 11 are no longer odd, so it says nothing about them. No checker will warn you." },
  { id: "own", label: "Your own lines", odd: 2, lines: ["a = 2m + 3", "b = 2n + 1", "a + b = (2m + 3) + (2n + 1)", "= 2m + 2n + 4", "= 2 × (m + n + 2)"], detail: "The first line is refused although 2m + 3 is odd: the rule wants plus 1. Change the 3 to a 1, and repair the rest. Write * for ×." },
];

function ToyChecker() {
  const t = useGrokTheme();
  const { box, tight } = useRoom();
  const [id, setId] = useState("fine");
  const [lines, setLines] = useState(PROOFS[0].lines);
  const at = PROOFS.findIndex(x => x.id === id), odd = PROOFS[at].odd, verdicts = useMemo(() => check(lines, odd), [lines, odd]);
  const stop = verdicts.findIndex(v => v.state === "no");
  const row = (v: Verdict, left: JSX.Element, key: string) => (
    <div key={key} style={{ display: "grid", gridTemplateColumns: tight ? "minmax(0, 1fr)" : "minmax(0, 330px) minmax(0, 1fr)", gap: tight ? 6 : 20, alignItems: key === "end" ? "center" : "end", padding: "8px 0 10px", borderBottom: `1px solid ${t.border.subtle}` }}>
      {left}
      <div style={{ display: "flex", gap: 10, alignItems: tight ? "flex-start" : "center", minHeight: tight ? 0 : 36, fontFamily: t.font.family, fontSize: 15, lineHeight: "20px", color: t.text.secondary }}>
        <Mark kind={v.state === "yes" ? "yes" : v.state === "no" ? "no" : "open"} />
        <span><b style={{ color: v.state === "yes" ? t.text.success : v.state === "no" ? t.text.danger : t.text.tertiary }}>{VERDICTS[v.state]}</b>{" "}{v.why}</span>
      </div>
    </div>
  );
  return (
    <div ref={box}>
      <Segmented options={PROOFS.map(x => ({ value: x.id, label: x.label }))} value={id} onChange={to => { setId(to); setLines(PROOFS[PROOFS.findIndex(x => x.id === to)].lines); }} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: "12px 40px", margin: "14px 0 4px" }}>
        <Reading label="the rule book says" value={`odd = ${odd} × whole number + 1`} color={odd === 2 ? undefined : t.text.danger} style={{ flex: "0 1 auto" }} />
        <Reading label="the checker says" value={stop < 0 ? "proof accepted" : `refused at line ${stop + 1}`} color={stop < 0 ? t.text.success : t.text.danger} />
      </div>
      {lines.map((text, i) => row(verdicts[i], <Input label={LINE_HEADS[i]} value={text} onChange={to => setLines(lines.map((x, j) => (j === i ? to : x)))} />, LINE_HEADS[i]))}
      {row(verdicts[5], <div style={{ fontFamily: t.font.family, fontSize: 15, lineHeight: "20px", color: t.text.primary }}><b>Line 6: so a + b is even</b></div>, "end")}
      <StableCaption index={at} items={PROOFS.map(x => <><b>{x.label}.</b> {x.detail}</>)} />
    </div>
  );
}

/* ---------- Four claims, and for each the laziest program that still fits it: all 100 pairs are really tried ---------- */
type Program = (a: number, b: number) => number;
const PAIRS = Array.from({ length: 100 }, (_, i) => [Math.floor(i / 10), i % 10]);
const CLAIMS: { id: string; label: string; claim: string; lazy: string; detail: string }[] = [
  { id: "all", label: "Every pair", claim: "For every a and b, the program answers a + b.", lazy: "really adds", detail: "This claim says what you want. Only a program that adds can fit it. All 100 answers are right." },
  { id: "some", label: "Some pair", claim: "There are an a and a b for which the program answers a + b.", lazy: "always answers 4", detail: "One lucky pair is enough for this claim. A program that always answers 4 fits it, although 95 of its 100 answers are wrong." },
  { id: "small", label: "Pairs up to 4", claim: "For every a and b up to 4, the program answers a + b.", lazy: "adds up to 4, else answers 0", detail: "The claim stops at 4, and so does the lazy program. For everything else it answers 0. Only 25 of its 100 answers are right." },
  { id: "thirty", label: "Pairs that make 30", claim: "For every a and b with a + b = 30, the program answers a + b.", lazy: "always answers 0", detail: "Two digits never make 30. So the claim asks for nothing, and any program fits it. This one always answers 0 and is right once, for 0 + 0." },
];
const LAZY: Program[] = [(a, b) => a + b, () => 4, (a, b) => (a <= 4 && b <= 4 ? a + b : 0), () => 0];
const FITS: ((run: Program) => boolean)[] = [
  run => PAIRS.every(([a, b]) => run(a, b) === a + b),
  run => PAIRS.some(([a, b]) => run(a, b) === a + b),
  run => PAIRS.every(([a, b]) => a > 4 || b > 4 || run(a, b) === a + b),
  run => PAIRS.every(([a, b]) => a + b !== 30 || run(a, b) === a + b),
];

function LazyProgram() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("some");
  const at = CLAIMS.findIndex(x => x.id === id), run = LAZY[at], hits = PAIRS.filter(([a, b]) => run(a, b) === a + b).length, ok = FITS[at](run);
  const c = Math.floor(Math.min(W, 385) / 11), S = c * 11;
  const say = `What the lazy program answers for each of the 100 pairs of digits. ${hits} answers are right, ${100 - hits} are wrong.`;
  return (
    <div ref={box}>
      <Segmented options={CLAIMS.map(x => ({ value: x.id, label: x.label }))} value={id} onChange={setId} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: "18px 40px", marginTop: 16, alignItems: "center" }}>
        <div style={{ flex: "1 1 280px", display: "grid", gap: 14, order: tight ? 0 : 1 }}>
          <div style={{ border: `1.5px solid ${t.border.strong}`, borderRadius: 12, padding: "12px 16px" }}>
            <div style={{ ...t.font.label, color: t.text.secondary }}>the claim</div>
            <div style={{ fontFamily: t.font.family, fontSize: 17, lineHeight: "25px", fontWeight: 600, color: t.text.primary }}>{CLAIMS[at].claim}</div>
          </div>
          <Reading label="the laziest program that fits" value={CLAIMS[at].lazy} />
          <Reading label="the checker says" value={ok ? "accepted" : "refused"} color={ok ? t.text.success : t.text.danger} />
          <Reading label="right answers" value={`${hits} of 100`} />
        </div>
        <div role="img" aria-label={say} style={{ flex: `0 1 ${S}px` }}>
          <svg viewBox={`0 0 ${S} ${S}`} width={S} style={{ display: "block", maxWidth: "100%" }} fontFamily={t.font.family} role="img" aria-label={say}>
            <text x={c / 2} y={c / 2 + 4} textAnchor="middle" fontSize={12} fill={t.text.secondary}>a+b</text>
            {Array.from({ length: 10 }, (_, i) => (
              <g key={i} fontSize={tight ? 13 : 15} fontWeight={650} fill={t.text.secondary} textAnchor="middle">
                <text x={(i + 1.5) * c} y={c / 2 + 5}>{i}</text>
                <text x={c / 2} y={(i + 1.5) * c + 5}>{i}</text>
              </g>
            ))}
            {PAIRS.map(([a, b]) => {
              const x = (b + 1) * c, y = (a + 1) * c, good = run(a, b) === a + b;
              return (
                <g key={`${a} ${b}`}>
                  <rect x={x + 1.5} y={y + 1.5} width={c - 3} height={c - 3} rx={4} fill={good ? t.fill.successSubtle : t.fill.secondary} stroke={good ? t.text.success : "none"} strokeWidth={1.5} />
                  <text x={x + c / 2} y={y + c / 2 + 5} textAnchor="middle" fontSize={tight ? 13 : 14} fontWeight={good ? 700 : 400} fill={good ? t.text.primary : t.text.tertiary}>{run(a, b)}</text>
                  {!good && <line x1={x + 6} x2={x + c - 6} y1={y + c - 7} y2={y + 7} stroke={t.text.danger} strokeWidth={1.3} opacity={0.7} />}
                </g>
              );
            })}
          </svg>
          <Legend items={[{ color: t.text.success, text: "green: right" }, { color: t.text.danger, text: "crossed out: wrong" }]} />
        </div>
      </div>
      <StableCaption index={at} items={CLAIMS.map(x => <><b>{x.label}.</b> {x.detail}</>)} />
    </div>
  );
}

/* ---------- One instruction on its way from the claim to the chip, and what holds each link ---------- */
const HOLDS = ["read by a person", "proved", "tested", "taken for granted"];
const STATIONS: { name: string; hold: 0 | 1 | 2 | 3; held?: string; label: string; detail: string }[] = [
  { name: "The claim", hold: 0, label: "The claim", detail: "It says: for every secret number, this routine finds the right point on the curve P-384. It says nothing about the program around the routine. A person has to read that and decide whether it is what they want." },
  { name: "The program", hold: 1, label: "From the claim to the program", detail: "This is one of its instructions. It adds the waiting carry to rdx, a register: a place inside the processor that holds one number. Lean checks a proof that the routine does what the claim says." },
  { name: "The bytes", hold: 1, label: "From the program to the bytes", detail: "A processor does not read text. It reads these four bytes. A second proof ties the bytes to the text, so a mistake in the translation would come out." },
  { name: "Public description", hold: 1, held: "proved to match", label: "From the bytes to a public description", detail: "Other people have written down what processors do. Note 15 proves that, for these bytes, their description and its own say the same, after a short list of corrections." },
  { name: "The chip", hold: 2, label: "From the description to the chip", detail: "Here the proofs end. You can prove things about a text, and a chip is not a text. The note tested its own description, which matches the public one: about 47,000 single lines of program text, on twelve processors. It found no difference. It did not run the public one itself, so it says that you have to trust this link." },
  { name: "The clock", hold: 3, label: "From the chip to the clock", detail: "The public descriptions do not say how long the instruction takes. If that depended on the key, a stopwatch could give the key away. Proofs show that the program's steps, the memory that it touches and some other listed things do not depend on the key. That time depends on nothing else is taken for granted." },
];

const WAY = "One instruction on its way from the claim to the chip. The claim, read by a person: right point on curve P-384. The program, proved: adcq $0, %rdx. The bytes, proved: 48 83 D2 00. The public description, proved to match: rdx = rdx + 0 + carry. The chip: tested. The clock: taken for granted.";

/** What a station shows: the same instruction as a claim, as text, as bytes, as a description, as a chip, on a clock. */
function Sight({ i, x, y }: { i: number; x: number; y: number }) {
  const t = useGrokTheme(), mono = { fontFamily: t.font.mono, fontSize: 13, fill: t.text.primary, textAnchor: "middle" as const }, line = { stroke: t.text.primary, strokeWidth: 2, fill: "none" };
  if (i === 0) return <g fontSize={13} fill={t.text.primary} textAnchor="middle"><text x={x} y={y - 4}>right point on</text><text x={x} y={y + 14}>curve P-384</text></g>;
  if (i === 1) return <text x={x} y={y + 5} {...mono}>adcq $0, %rdx</text>;
  if (i === 2) return <g>{["48", "83", "D2", "00"].map((b, k) => <g key={k}><rect x={x - 56 + k * 28.5} y={y - 13} width={26} height={26} rx={5} fill={t.bg.base} stroke={t.border.strong} /><text x={x - 43 + k * 28.5} y={y + 5} {...mono}>{b}</text></g>)}</g>;
  if (i === 3) return <g><text x={x} y={y - 4} {...mono}>rdx = rdx + 0</text><text x={x} y={y + 14} {...mono}>+ carry</text></g>;
  if (i === 4) return <g {...line}><rect x={x - 17} y={y - 17} width={34} height={34} rx={4} /><rect x={x - 8} y={y - 8} width={16} height={16} rx={2} />{[-10, 0, 10].map(d => <path key={d} d={`M${x + d},${y - 17} v-6 M${x + d},${y + 17} v6 M${x - 17},${y + d} h-6 M${x + 17},${y + d} h6`} />)}</g>;
  return <g {...line}><circle cx={x} cy={y} r={20} /><path d={`M${x},${y - 12} V${y} L${x + 9},${y + 6}`} strokeLinecap="round" /></g>;
}

function Journey() {
  const t = useGrokTheme();
  const { box, w: W, k, bar } = useSteps(STATIONS.length, 9);
  // six boxes side by side need room for their words; with less room they stand below each other
  const up = W < 940, n = STATIONS.length, gap = up ? 26 : Math.min(34, W * 0.032), cw = up ? Math.min(W - 4, 440) : (W - 4 - (n - 1) * gap) / n, ch = up ? 74 : 142, H = up ? n * ch + (n - 1) * gap + 4 : ch + 4;
  const ink = [t.text.accent, t.text.success, t.text.warning, t.text.danger], wash = [t.fill.accentSubtle, t.fill.successSubtle, t.fill.warningSubtle, t.fill.dangerSubtle];
  /** The link in front of a station: two lines for a proof, dashes for tests, dots for what is taken for granted. */
  const link = (i: number) => {
    const h = STATIONS[i].hold, at = 2 + i * ((up ? ch : cw) + gap) - gap, d = (o: number) => (up ? `M${2 + cw / 2 + o},${at + 2} V${at + gap - 2}` : `M${at + 2},${2 + ch / 2 + o} H${at + gap - 2}`);
    return <path key={i} d={h === 1 ? d(-3) + d(3) : d(0)} stroke={ink[h]} strokeWidth={h === 1 ? 3 : 4} strokeDasharray={h === 2 ? "7 5" : h === 3 ? "1 7" : undefined} strokeLinecap={h === 3 ? "round" : "butt"} opacity={i <= k ? 1 : 0.35} fill="none" />;
  };
  return (
    <div ref={box}>
      <div role="img" aria-label={WAY}><svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} fontFamily={t.font.family} role="img" aria-label={WAY}>
        {STATIONS.map((s, i) => i > 0 && link(i))}
        {STATIONS.map((s, i) => {
          const x = up ? 2 : 2 + i * (cw + gap), y = up ? 2 + i * (ch + gap) : 2, on = i === k, c = ink[s.hold], left = { x: up ? x + 14 : x + cw / 2, textAnchor: up ? "start" as const : "middle" as const, fontWeight: 650 };
          return (
            <g key={s.name} opacity={i <= k ? 1 : 0.5} style={{ transition: "opacity .4s" }}>
              <rect x={x} y={y} width={cw} height={ch} rx={10} fill={on ? wash[s.hold] : t.fill.secondary} stroke={on ? c : t.border.default} strokeWidth={on ? 3 : 1.5} />
              <text {...left} y={y + (up ? 28 : 22)} fontSize={up ? 15 : 14} fill={t.text.primary}>{s.name}</text>
              <Sight i={i} x={up ? x + cw - 76 : x + cw / 2} y={up ? y + ch / 2 : y + 70} />
              <text {...left} y={up ? y + 50 : y + ch - 13} fontSize={13} fill={c}>{s.held ?? HOLDS[s.hold]}</text>
            </g>
          );
        })}
      </svg></div>
      {bar}
      <StableCaption index={k} items={STATIONS.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

/* ---------- Testing the tests: a chip played by the browser, a description with a planted mistake, three kinds of input ---------- */
const WORD = BigInt(2) ** BigInt(64), ONE = BigInt(1), MEMORY = 2 ** 20;
type Trial = { a: bigint; m: bigint; carry: bigint; at: number };
/** "Add 8 bytes from memory, with carry": the sum and the new carry, or a stop where the memory ends. fault: the planted mistake. */
function perform({ a, m, carry, at }: Trial, fault: string) {
  if (at + (fault === "far" ? 16 : 8) > MEMORY) return "stop";
  const sum = a + m + (fault === "forgot" ? BigInt(0) : carry);
  return `${sum % WORD} ${(fault === "early" ? a + m : sum) >= WORD}`;
}
const anyWord = (next: () => number) => BigInt(Math.floor(next() * 2 ** 32)) * BigInt(2 ** 32) + BigInt(Math.floor(next() * 2 ** 32));
/** A value from the edge, drawn as note 15 does it: 0, all ones, a single bit, and the neighbors of a single bit. */
const edgeWord = (next: () => number) => {
  const b = ONE << BigInt(Math.floor(next() * 64));
  return [BigInt(0), WORD - ONE, b, b - ONE, WORD - b, WORD - ONE - b, b + ONE, ONE << BigInt(next() < 0.5 ? 63 : 31)][Math.floor(next() * 8)];
};
const anywhere = (next: () => number) => Math.floor(next() * (MEMORY - 7));
const KINDS: { label: string; draw: (next: () => number) => Trial }[] = [
  { label: "Random numbers", draw: next => ({ a: anyWord(next), m: anyWord(next), carry: BigInt(Math.floor(next() * 2)), at: anywhere(next) }) },
  { label: "Numbers from the edge", draw: next => ({ a: edgeWord(next), m: edgeWord(next), carry: BigInt(Math.floor(next() * 2)), at: anywhere(next) }) },
  { label: "Addresses near the end", draw: next => ({ a: anyWord(next), m: anyWord(next), carry: BigInt(Math.floor(next() * 2)), at: MEMORY - 2 ** Math.floor(next() * 7) + Math.floor(next() * 2) }) },
];
const FAULTS: { id: string; label: string; detail: string }[] = [
  { id: "early", label: "Decides too early", detail: "The slip from the first figure, now in the description of an instruction. Random numbers do not meet it. Numbers from the edge, such as 0 and all ones, meet it about 17 times in 1,000 on average." },
  { id: "forgot", label: "Forgets the carry", detail: "The description ignores the carry that comes in. Every kind of test notices that at once, because about half of them start with a carry waiting. The third strip has fewer red marks: half of its tests reach past the end of the memory, so nothing is added." },
  { id: "far", label: "Reads too far", detail: "The description reads 16 bytes where the chip reads 8. The sum stays right, so most tests see nothing. It shows only close to the end of the memory, where the extra bytes do not exist." },
  { id: "none", label: "No mistake", detail: "The description is right, and all 3,000 tests agree. That is good evidence, and it is what note 15 saw on twelve real processors. It is still not a proof." },
];

function TestTheTests() {
  const t = useGrokTheme();
  const { box, w: W } = useRoom();
  const [id, setId] = useState("early");
  const [seed, setSeed] = useState(41);
  const at = FAULTS.findIndex(x => x.id === id);
  const lanes = useMemo(() => KINDS.map((kind, i) => {
    const next = numbers(seed * 10 + i);
    return Array.from({ length: 1000 }, () => kind.draw(next)).flatMap((x, k) => (perform(x, "none") !== perform(x, id) ? [k] : []));
  }), [seed, id]);
  const lane = 82, H = KINDS.length * lane - 8, say = `Three rows of 1,000 tests. ${KINDS.map((x, i) => `${x.label}: ${lanes[i].length} tests notice the mistake`).join(". ")}.`;
  return (
    <div ref={box}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "8px 12px", marginBottom: 16 }}>
        <Segmented options={FAULTS.map(x => ({ value: x.id, label: x.label }))} value={id} onChange={setId} />
        <Button label="Draw new tests" onClick={() => setSeed(seed + 1)} />
      </div>
      <div role="img" aria-label={say}>
        <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} fontFamily={t.font.family} role="img" aria-label={say}>
          {KINDS.map((kind, i) => {
            const y = i * lane, found = lanes[i].length;
            return (
              <g key={kind.label}>
                <text x={0} y={y + 15} fontSize={15} fontWeight={650} fill={t.text.primary}>{kind.label}</text>
                <text x={W} y={y + 15} textAnchor="end" fontSize={14} fontWeight={650} fill={found ? t.text.danger : t.text.secondary}>{`${found} of 1,000`}</text>
                <rect x={0} y={y + 26} width={W} height={42} rx={6} fill={t.fill.secondary} />
                <path d={lanes[i].map(k => `M${((k % 250 + 0.5) * W / 250).toFixed(2)},${y + 26 + Math.floor(k / 250) * 10.5}v10`).join("")} stroke={t.text.danger} strokeWidth={W / 250} />
              </g>
            );
          })}
        </svg>
        <Legend items={[{ color: t.text.danger, text: "red: the test noticed the mistake" }]} />
      </div>
      <StableCaption index={at} items={FAULTS.map(x => <><b>{x.label}.</b> {x.detail}</>)} />
    </div>
  );
}

const HERE = `${NOTES_REPO}/blob/${NOTES_COMMIT}`;

export default function WhenAComputerChecksTheProof() {
  return (
    <Page title="Notes 20 · When a computer checks the proof" width="wide" summary="How a small program checks a proof, what a person still has to read, and why a proof about a program ends at a chip that can only be tested. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>Programs that handle your keys are often tuned by hand, so that they run fast. A slip in such a program can stay hidden for a long time, because tests try only some of the inputs. A proof can cover all of them. But a proof can have mistakes too. So who checks the proof?</Text>
        <Text>A small program can. It goes through every step and takes nobody's word. But a person still has to read what was proved. And a proof about a program needs an exact description of the chip that runs it. Note 15 writes such a description. Proofs tie it to two public ones, and tests tie it to twelve real processors.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Instruction", "One small order to a processor, such as: add these two numbers."],
            ["Carry", "What goes over to the next digit when a digit is full. In 7 + 5 you write 2 and carry 1."],
            ["Proof", "A chain of steps, each following from the ones before, that leaves no doubt about the end."],
            ["Model", "An exact description that you can calculate with. Here it describes a processor."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "What a checked proof tells you, next to a chain of certificates: Notes 1.",
              "Programs that are proved down to their instructions: Notes 13.",
              "Keys, hashes and signatures: CS 1.",
            ]} />
            <Fold title="Edge case: is a tested program a bad program?" level={3}>
              <Text>No. Nearly all software is only tested, and much of it works well. A proof is a lot of work. It pays off where one rare slip can do great harm, as in code that handles keys.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Some mistakes hide from a million tests">
        <Text>A computer adds long numbers as you learned it at school: digit by digit from the right, with a carry. Only its digits are larger, with 64 bits each. The addition below has one slip: each digit decides too early whether to pass on a carry. The carry from the right has not come in yet. Your browser really adds random pairs both ways and compares the answers. How soon does it notice?</Text>
        <RareSlip />
        <Fold title="How it works" hint="why the slip gets so rare">
          <Text>Two things must come together. The left digits add up to the largest digit exactly, as 9 + 0 or 4 + 5 do. And the right digits send a carry over. With ten different digits, the first happens for one pair in ten. With 64 bits it is one pair in 2⁶⁴. The second happens about every other time. Together that makes one in 2⁶⁵, which is about 37 billion billion.</Text>
          <Text>One well-chosen test finds the slip at once: the largest number plus 1. Good testers try such edges first. But somebody has to think of the right edge. A proof does not depend on that.</Text>
          <Fold title="Technical detail" level={2} hint="three wrong carries in OpenSSL">
            <Text>OpenSSL is the program library behind most HTTPS sites. Between December 2015 and November 2017 it reported and repaired three carry mistakes in its code for squaring large numbers on Intel and AMD processors. Using them to find a key would be very difficult, its makers judged.</Text>
            <Text>Two of the three were found by OSS-Fuzz, a service that feeds programs odd inputs around the clock. So tests can find such slips, if they run long enough or look in the right place.</Text>
            <Fold title="Edge cases" level={3} hint="what the toy leaves out">
              <BulletList items={[
                "Real numbers have more digits. A number for the curve P-256 has four of 64 bits, so the slip has three places to strike. Random tests will still not meet it.",
                "This slip was made for the lesson. But note 15 planted the same kind in its description of one instruction, and its tests noticed it.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="A rare slip that gave a server's key away" hint="OpenSSL, 2011">
          <Text>In 2011 four researchers looked at an older version of OpenSSL that Debian and Ubuntu had shipped. On 32-bit systems it got the arithmetic for the curves P-256 and P-384 wrong, in extremely rare cases. The researchers built messages that hit such a case on purpose, and watched whether each handshake worked. After 633 tries they had the server's private key. Newer versions had already repaired the slip.</Text>
          <Text>With the ECDH ciphers, that was the long-term key behind the certificate. With the ECDHE ciphers, it was a key that the server kept as long as it ran. Rare is not the same as safe. An attacker does not wait for an accident, but steers toward the slip.</Text>
        </Fold>
      </Section>

      <Section heading="A checker that trusts nobody">
        <Text>A proof covers all numbers at once, because it argues with letters and not with examples. A program can check it step by step, with a few rules, and it does not care who wrote it.</Text>
        <Text>Here is a very small checker that really works: it multiplies out both sides of every line. Type into any line, and it checks again. An odd number is 2 times a whole number, plus 1. Why is the sum of two odd numbers always even?</Text>
        <ToyChecker />
        <Fold title="How it works" hint="what the core of Lean does">
          <Text>Lean has such a checker at its center: a small core, also called the kernel. To Lean, a claim is a form to fill in. For "this and that" the form has two boxes, one for each proof. For "if this, then that" it wants a recipe that turns any proof of the first into a proof of the second. The proof is the filled-in form, and the core checks every box.</Text>
          <Text>Clever programs help people to fill in these forms. None of them has to be trusted. If one makes a mistake, the core refuses the form, and only time is lost.</Text>
          <Fold title="Technical detail" level={2} hint="three rules taken on trust">
            <Text>Every proof starts from some basic rules, called axioms. The proofs of note 15 use Lean's three standard ones and no others:</Text>
            <Table columns={["Axiom", "In plain words"]} rows={[
              ["propext", "Two claims that follow from each other count as the same claim."],
              ["Quot.sound", "Things that you have lumped together count as equal, as 1 and 13 do on a clock."],
              ["Classical.choice", "If something of a kind exists, you may pick one, even if nobody says which."],
            ]} />
            <Text>There is also a word for leaving a gap on purpose: sorry. It fills a box with "believe me". Lean can tell whether a theorem rests on it, and the notes' own checks refuse it.</Text>
            <Fold title="Edge cases" level={3} hint="can the core be wrong, or be tricked?">
              <BulletList items={[
                "The core is a program and can have a mistake of its own. So there are other cores, written independently. One is by an outsider. Another is by Lean's own makers, who had Claude write it. By the note's own records, both accepted its claims, except those about the public descriptions. The proofs of those have passed only Lean's own core.",
                "Lean's manual counts proofs that an AI wrote and nobody reviewed among those that might trick you. For them it recommends a stricter check: the claim is written down apart from the proof, and several cores look at it.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What a person still has to read">
        <Text>The checker tells you that a proof fits its claim, which Notes 1 calls the statement. It does not tell you whether the claim is worth anything. Say you want a program that adds two digits. Here are four claims about it, and for each the laziest program that still fits. Your browser tries all 100 pairs of digits. With so few, trying them all is a proof.</Text>
        <LazyProgram />
        <Fold title="How it works" hint="how to catch an empty claim">
          <Text>The claim about pairs that make 30 says nothing, yet every step of its proof is right. The cure is to ask for an example. If a claim starts with "if", show one case in which the "if" holds. If it says "secure", show something that is not. The notes call such an example a witness, and list it next to the claim.</Text>
          <Fold title="Technical detail" level={2} hint="how much there is to read">
            <Bars bars={[{ label: "All lines of Lean", value: 2058827, display: "2,058,827" }, { label: "Lines for a person to read", value: 85876, display: "85,876" }]} emphasis={1} />
            <Text>You know these numbers from Notes 1. An outsider, working with Claude Code, counted them for the 204 theory notes. About 1 line in 24 is for a person to read, and that still fills some 1,700 pages. Note 15 is not among them. By its own list, it asks you to trust at least 2,900 lines of its own, and the two public descriptions on top.</Text>
            <Fold title="Edge case: the words inside the claim" level={3}>
              <Text>A claim is made of words, and every word has a definition somewhere. The small checker above accepted a meaning of odd that left out 3 and 7. So the definitions belong to what has to be read.</Text>
            </Fold>
          </Fold>
        </Fold>
        <Fold title="A proof that was right, and an attack that worked" hint="Wi-Fi, 2017">
          <Text>In 2017 Mathy Vanhoef found a way to read traffic on Wi-Fi networks protected with WPA2. The step in which a device and the router agree on a key had been proved secure, and that proof was right. It said that the key stays secret. It did not say that the key is installed only once.</Text>
          <Text>The attack made devices install the same key again. That set their counters back to the start, and the same key bits locked two messages. Notes 2 shows what that gives away.</Text>
          <Text>Nobody had made a mistake in a step. The claim had left something out. So the first question of Notes 1 fits here too: what exactly is claimed, and what is left out?</Text>
        </Fold>
      </Section>

      <Section heading="From the program text to the chip">
        <Text>A proof about a real program needs one thing more: an exact description of what every instruction does. It is called a model of the processor. Follow one instruction on its way from the claim to the chip. It comes from note 2, from a routine that computes a point on the curve P-384 from a secret number. It means "add the waiting carry". What holds each link?</Text>
        <Journey />
        <Fold title="How it works" hint="what such a description looks like">
          <Text>For this instruction, the description of note 15 says: add the 0 and the waiting carry to the number in rdx, and keep the last 64 bits. Set a new carry if the sum did not fit. Every instruction that the note knows has such an entry. Any other has no meaning, so nothing can be proved about a program that uses it.</Text>
          <Text>It can read 417 patterns of instructions for Intel and AMD processors from their bytes, and 322 for 64-bit Arm processors. One pattern stands for many lines of text, with other registers and other numbers. These patterns are enough for the machine code of the notes that use them, and far from everything a processor can do.</Text>
          <Fold title="Technical detail" level={2} hint="where the public descriptions come from">
            <Text>Both are written in Sail, a language for describing processors. The one for Arm was translated automatically from Arm's own reference. The one for Intel and AMD was written by outsiders, from Intel's manual and from what real processors do.</Text>
            <Text>Proving machine code in this way is older than the note. Amazon's library s2n-bignum has such proofs, checked by another program, HOL Light. Amazon's own cryptographic library uses code from it.</Text>
            <Fold title="Edge cases" level={3} hint="what the proofs leave out">
              <BulletList items={[
                "Most arithmetic with fractions, a few single bits that the processor sets, and the longest registers of Arm processors are outside the proofs. Some of that is tested, some is missing.",
                "The proofs take for granted that nothing interrupts the program, and that nobody else writes to its memory.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Where only tests can help">
        <Text>The link from the description to the chip can only be tested. How good are the tests? Put a mistake into the description on purpose, and see whether they notice.</Text>
        <Text>Here a few lines of code in your browser play the chip, and the instruction is "add a number from memory, with carry". Each strip holds 1,000 tests in four rows, and a red mark is a test that noticed. The three kinds of input are the ones that note 15 names.</Text>
        <TestTheTests />
        <Fold title="How it works" hint="what the note really ran">
          <Text>The note ran about 47,000 lines of program text, one at a time, on eight Intel and AMD processors and four Arm ones. Each line got at least 24 inputs, most of them awkward on purpose. Each processor ran the lines that it knows, and seven of the twelve did more than a million tests that way. Wherever the description gave a result, the processors gave the same.</Text>
          <Text>Then it tested its tests. It planted 360 mistakes in its own files, one at a time, and the tests noticed all of them.</Text>
          <Fold title="Technical detail" level={2} hint="when the public text was wrong">
            <Text>"Reads too far" is taken from life. For some instructions, the public description for Intel and AMD always read 32 bytes, or always 16, even where the instruction needs fewer. Real processors read only what they need. So the note corrects this in its own copy, and it lists every such change with the reason.</Text>
            <Fold title="Edge cases" level={3} hint="what such tests cannot see">
              <BulletList items={[
                "Time. These tests compare results, and not how long an instruction takes.",
                "The next chip. A processor that comes out next year was not among the twelve.",
                "A mistake that nobody planted and no input happened to meet, like the slip in the first figure.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the note adds">
        <Text>Note 15 describes what the instructions of two processor families do, as far as cryptographic code needs them. Six other notes prove things about their programs on top of it, among them three of those in Notes 13.</Text>
        <Text>Note 15 ties its short description to the large public ones by proof. And it says openly which links are proved, which are tested and which are taken for granted. The note changes nothing for your certificates.</Text>
        <Trust one>By its own records, Lean accepts the proofs that tie the note's description to the public ones. An outside audit, made with AI help, had Lean check the note's other proofs again, and they passed. It also found two places where the note's guide promises more than the theorems say. A second audit, made with AI help too, found flaws in how some of the tests were counted, but no wrong result. Neither repeated the tests on processors or rebuilt the proofs that tie the note's description to the public ones. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="Note 15: one description, held from two sides" hint="x86-64 and AArch64">
          <Text>For every pattern of instruction that it reads from bytes, the note proves the same thing. Where its own description takes a step, the public one takes the same step, with the same results at the same addresses. So what is proved about a program with the short description also holds for the long one, with the listed corrections.</Text>
          <Fold title="How the proof works" level={2} hint="short enough to calculate with">
            <Text>The public descriptions cover far more, down to the tables that manage the memory. That makes them too heavy for Lean's core to run a long program on. The note's version turns every instruction into one small step, with at most one access to memory. Lean then compares both versions pattern by pattern, for all values at once.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "Nothing about a chip is proved. If a processor has a design fault, the proofs still stand, and the program can still go wrong.",
                "Nothing about the clock itself is proved. Proofs can show that a program's steps and the memory that it touches do not depend on a secret. That its time then does not either is taken for granted.",
                "The programs on your computer are not proved by this. Only parts of the programs in a few notes are.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(15)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people behind checkers, checked proofs and descriptions of processors, and one who found the gap in a claim.</Text>
        <People people={PEOPLE} />
        <Fold title="A proof that tired its referees" hint="oranges, 1611 to 2014">
          <Text>How do you stack balls so that they fill the most space? In 1611 Johannes Kepler guessed: the way a grocer stacks oranges. In 1998 Thomas Hales announced a proof: 250 pages, and 3 gigabytes of programs and data. Twelve referees worked on it for years. In 2003 their head reported that they were "99% certain", but could not check all of the computing.</Text>
          <Text>That was not enough for Hales. With a large team, John Harrison among them, Hales had the whole proof written out for two proof checkers. In August 2014 it was done. Somebody still has to read the claim and see that it says what Kepler meant. But that is far less than 3 gigabytes.</Text>
        </Fold>
        <Fold title="Turing's question of 1949" hint="a talk in Cambridge">
          <Text>On 24 June 1949 Alan Turing gave a talk in Cambridge, where one of the first computers had run its first programs seven weeks before. How can you make sure that a program is right? Turing's answer: the programmer writes down definite claims for certain places in it. Each can be checked on its own, and together they show that the whole is right. The idea is still in use.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Tests try some inputs, a proof covers all of them. That matters when the one bad case is too rare to meet by chance.",
          "A small program can check a proof step by step. It does not care who wrote it.",
          "It cannot say whether the claim is the one you wanted. A person has to read that.",
          "A proof about a program is a proof about a description of the processor. The chip itself can only be tested.",
          "Note 15 writes such a description, ties it to public ones by proof, and tests it on twelve processors.",
          "When something is called \"formally verified\", ask: What exactly is claimed? How far down does the proof go: to the text, to the bytes, to a description of the chip? And what was only tested or taken for granted?",
        ]} />
        <Text>Notes 1 began with a question: why believe any of it? A chain of certificates ends in a root that you trust, because others have audited it. A proof about a program ends in a few basic rules and in a description of the chip. You trust the description because others have tested it.</Text>
        <Text>There the comparison stops: a root has an owner who can misuse it, a description can only be wrong. The question is the same for both: what exactly was checked, and what was not?</Text>
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "Notes 1 · What a checked proof tells you", href: "#/lesson/22?s=what-a-checked-proof-tells-you" },
          { title: "Notes 13 · Programs that are proved down to their instructions", href: "#/lesson/34" },
          { title: "CS 3 · The chain of trust (how a certificate chain is checked)", href: "#/lesson/3?s=the-chain-of-trust-animated-validation" },
        ]} />
        <Fold title="Sources" hint="the note, Lean's manual, advisories, people">
          <LinkCards links={[
            noteCard(15),
            { title: "Note 15: what has to be trusted", site: "GitHub", href: `${HERE}/notes/000015-processor-model/SOUNDNESS.md` },
            { title: "Note 15: the tests", site: "GitHub", href: `${HERE}/notes/000015-processor-model/test/README.md` },
            { title: "Note 15: forms that it tested, with the instruction from the figure in line 1", site: "GitHub", href: `${HERE}/notes/000015-processor-model/test/x86/used.txt` },
            { title: "Note 15: the proofs against the public descriptions", site: "GitHub", href: `${HERE}/notes/000015-processor-model/lean/sail/README.md` },
            { title: "Note 2: what is proved about its program", site: "GitHub", href: `${HERE}/notes/000002-fast-p521-p384/SOUNDNESS.md` },
            { title: "Note 2: from the text to the bytes and the public descriptions", site: "GitHub", href: `${HERE}/notes/000002-fast-p521-p384/proofs/sail/README.md` },
            { title: "Note 2: the program itself, a very large file", site: "GitHub", href: `${HERE}/notes/000002-fast-p521-p384/code/small/asm/machine_x86_64.S` },
            { title: "How the notes check their Lean proofs", site: "GitHub", href: `${HERE}/tools/lean/README.md` },
            { title: "An outside audit of note 15, made with AI help", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit/tree/main/audits/000015-processor-model" },
            { title: "A second outside audit: what the processor tests counted", site: "GitHub", href: "https://github.com/Deicyde/crypto-notes-audit/blob/main/note-015/Processor-review.md" },
            { title: "Re-checking the Lean proofs: the outside run", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "Lean's manual: validating a proof", site: "Lean", href: "https://lean-lang.org/doc/reference/latest/ValidatingProofs/" },
            { title: "Lean's manual: other cores", site: "Lean", href: "https://lean-lang.org/doc/reference/latest/External-Kernels/" },
            { title: "Lean's manual: axioms", site: "Lean", href: "https://lean-lang.org/doc/reference/latest/Axioms/" },
            { title: "Lean's manual: elaboration and the kernel", site: "Lean", href: "https://lean-lang.org/doc/reference/latest/Elaboration-and-Compilation/" },
            { title: "Theorem Proving in Lean 4: propositions and proofs", site: "Lean", href: "https://lean-lang.org/theorem_proving_in_lean4/Propositions-and-Proofs/" },
            { title: "OpenSSL security advisory, 3 December 2015", site: "OpenSSL", href: "https://openssl-library.org/news/secadv/20151203.txt" },
            { title: "OpenSSL security advisory, 26 January 2017", site: "OpenSSL", href: "https://openssl-library.org/news/secadv/20170126.txt" },
            { title: "OpenSSL security advisory, 2 November 2017", site: "OpenSSL", href: "https://openssl-library.org/news/secadv/20171102.txt" },
            { title: "OSS-Fuzz", site: "GitHub", href: "https://github.com/google/oss-fuzz" },
            { title: "OpenSSL", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/OpenSSL" },
            { title: "The server key that leaked through a rare slip: the report", site: "Openwall", href: "https://openwall.com/lists/oss-security/2011/12/01/6" },
            { title: "The server key that leaked through a rare slip: the paper", site: "IACR", href: "https://eprint.iacr.org/2011/633" },
            { title: "KRACK: breaking WPA2", site: "Mathy Vanhoef", href: "https://www.krackattacks.com/" },
            { title: "Mathy Vanhoef", site: "Own page", href: "https://www.mathyvanhoef.com/" },
            { title: "Sail, a language for describing processors", site: "GitHub", href: "https://github.com/rems-project/sail" },
            { title: "The public description of Intel and AMD processors", site: "GitHub", href: "https://github.com/shina-lab/sail-x86" },
            { title: "s2n-bignum: machine code with proofs", site: "GitHub", href: "https://github.com/awslabs/s2n-bignum" },
            { title: "Proved code in Amazon's cryptographic library", site: "Amazon Science", href: "https://www.amazon.science/blog/formal-verification-makes-rsa-faster-and-faster-to-deploy" },
            { title: "John Harrison", site: "Amazon Science", href: "https://www.amazon.science/author/john-harrison" },
            { title: "Alastair Reid", site: "Own page", href: "https://alastairreid.github.io/about/" },
            { title: "Thomas Hales", site: "University of Pittsburgh", href: "https://www.mathematics.pitt.edu/people/thomas-hales" },
            { title: "Kepler conjecture", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Kepler_conjecture" },
            { title: "Proof confirmed of 400-year-old fruit-stacking problem", site: "New Scientist", href: "https://www.newscientist.com/article/2007097-proof-confirmed-of-400-year-old-fruit-stacking-problem/" },
            { title: "A formal proof of the Kepler conjecture", site: "arXiv", href: "https://arxiv.org/abs/1501.02155" },
            { title: "Checking a large routine, 1949", site: "Turing Digital Archive", href: "https://turingarchive.kings.cam.ac.uk/publications-lectures-and-talks-amtb/amt-b-8" },
            { title: "Fifty years of Hoare's logic (with Turing's talk)", site: "arXiv", href: "https://arxiv.org/abs/1904.03917" },
            { title: "EDSAC, the Cambridge computer", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/EDSAC" },
            { title: "Robin Milner", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Robin_Milner" },
            { title: "Logic for Computable Functions", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Logic_for_Computable_Functions" },
          ]} />
        </Fold>
      </Section>

    </Page>
  );
}
