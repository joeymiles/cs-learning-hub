// Lesson 29 in the code; Notes 8 on screen. Written from notes 90 and 92 of crypto-notes (links in shell/notelist.ts)
// and the pages listed under Sources. The 125 entries come from note 90's own data file.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, Select, BulletList, NumberedList, LinkCards, useGrokTheme, useNav, useState, useMemo, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useGrow, useRoom } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { mixedOrder, numbers } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Ward Beullens", known: "Cryptographer. Works on signatures made from quadratic equations; on the teams behind UOV and MAYO", here: "Broke Rainbow in 2022, in a weekend on a laptop" },
  { name: "Jintai Ding", known: "Mathematician at Xi'an Jiaotong-Liverpool University. Designed Rainbow in 2004, with Dieter Schmidt", here: "Rainbow is the famous fallen design of this lesson" },
  { name: "Jacques Patarin", known: "Cryptographer. Invented oil and vinegar signatures in 1997", here: "The empty corner in our toy is the idea of that first design" },
  { name: "Wouter Castryck", known: "Mathematician at KU Leuven in Belgium. Works on the geometry and number theory behind encryption", here: "Broke SIKE in 2022, with Decru" },
  { name: "Thomas Decru", known: "Researcher at KU Leuven in Belgium. Works on encryption built from maps between elliptic curves", here: "Had the idea that led to that attack" },
  { name: "Daniel J. Bernstein", known: "Professor at the University of Illinois Chicago. Designs ciphers and studies how designs break", here: "Counted the broken entries of 2017 before, with another rule" },
  { name: "Michael Alekhnovich", known: "Built public-key encryption from random codes, in 2003", here: "Note 92 asks how small that design can get" },
];

export const TERMS: Term[] = [
  ["Generic design", "Gives the attacker an ordinary case of a general problem, with nothing hidden and no hint."],
  ["Special design", "Hides something easy in the problem, publishes a hint beside it, or rests on a problem made up for it."],
  ["Trapdoor", "A piece of secret knowledge that makes a one-way function easy to undo."],
  ["Quadratic equations", "Equations in which unknowns are multiplied in pairs. Large random sets of them are hard to solve."],
  ["Broken (in this count)", "An attack was run, or could be, against at least one proposed size, or larger sizes hardly help."],
  ["Random code", "A public table of random bits. A secret row times the table gives a summary that does not reveal the row."],
  ["Birthday effect", "Coincidences come early: among 23 people, two share a birthday about half of the time."],
  ["128-bit security", "The best attack known takes about 2¹²⁸ steps."],
  ["ML-KEM", "The NIST standard (FIPS 203) for agreeing on a key that a quantum computer should not find."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

/** n small squares, cols in a row, each s wide, drawn as one pattern. A part of a square is cut off at the right. */
function Squares({ id, n, cols, s, x = 0, y = 0, color }: { id: string; n: number; cols: number; s: number; x?: number; y?: number; color: string }) {
  const full = Math.floor(n / cols), rest = n - full * cols, fill = `url(#sq29-${id})`;
  return (
    <g transform={`translate(${x} ${y})`}>
      <defs><pattern id={`sq29-${id}`} width={s} height={s} patternUnits="userSpaceOnUse"><rect x={s * 0.08} y={s * 0.08} width={s * 0.84} height={s * 0.84} rx={s * 0.18} fill={color} /></pattern></defs>
      {full > 0 && <rect width={cols * s} height={full * s} fill={fill} />}
      {rest > 0.02 && <rect y={full * s} width={rest * s} height={s} fill={fill} />}
    </g>
  );
}

/* ---------- Real equations on six bits. The weak spot is a corner: three unknowns that never meet. ---------- */
type Cells = number[][];                 // cells[i][j] is 1 when unknowns i and j (i before j) are multiplied in this equation
const SIX = [0, 1, 2, 3, 4, 5];
/** What the products of an equation add up to for each of the 64 ways to fill in six bits. (A bit times itself is that bit, so it is no product.) */
const answers = (c: Cells) => Array.from({ length: 64 }, (_, v) => { let p = 0; for (const i of SIX) for (let j = i + 1; j < 6; j++) p ^= c[i][j] & (v >> i) & (v >> j) & 1; return p; });
/** Are the new unknowns a and b, each a mix of the old ones, multiplied in this equation? */
const meet = (e: number[], a: number, b: number) => e[a ^ b] ^ e[a] ^ e[b];
/** The same equation written in six new unknowns. */
const rewrite = (e: number[], mix: number[]): Cells => SIX.map(i => SIX.map(j => (j > i ? meet(e, mix[i], mix[j]) : 0)));
const top = (v: number) => 31 - Math.clz32(v);
/** Every place where three unknowns that never meet can hide among six. There are 1,395. */
const PLACES = (() => {
  const out: number[][] = [];
  for (let a = 1; a < 64; a++) for (let b = 1; b < a; b++) {
    if (top(b) === top(a) || (a >> top(b)) & 1) continue;
    for (let c = 1; c < b; c++) if (top(c) < top(b) && !(((a | b) >> top(c)) & 1)) out.push([a, b, c]);
  }
  return out;
})();
/** Is this corner empty in all the equations? */
const empty = (eqs: number[][], [a, b, c]: number[]) => eqs.every(e => !meet(e, a, b) && !meet(e, a, c) && !meet(e, b, c));
/** Adds unknowns until six of them can stand for all the old ones; null when some of the given ones repeat each other. */
const fill = (p: number[]) => {
  let span = [0];
  const add = (v: number) => { if (span.includes(v)) return false; span = [...span, ...span.map(s => s ^ v)]; return true; };
  return p.every(add) ? [...SIX.map(i => 1 << i).filter(add), ...p] : null;
};
/** All sets of three plain unknowns. In the disguised equations none of them may leave an empty corner in plain view. */
const PLAIN = SIX.flatMap(i => SIX.flatMap(j => SIX.filter(k => i < j && j < k).map(k => [1 << i, 1 << j, 1 << k])));
function dealEquations(seed: number) {
  const next = numbers(seed), draw = (corner: boolean) => SIX.map((): Cells => SIX.map(i => SIX.map(j => (j <= i || (corner && i > 2) || next() < 0.5 ? 0 : 1))));
  const easy = draw(true), random = draw(false);
  let mix: number[] = [], hidden = easy;
  do { mix = SIX.map(() => 1 + Math.floor(next() * 63)); hidden = easy.map(e => rewrite(answers(e), mix)); } while (!fill(mix) || PLAIN.some(three => empty(hidden.map(answers), three)));
  return { easy, hidden, random };
}
type SetName = "easy" | "hidden" | "random";
const DISGUISE: { id: SetName; label: string; lead: string; detail: string }[] = [
  { id: "easy", label: "Easy set", lead: "The owner's view.", detail: "A blue square means that the equation multiplies those two unknowns. The last three, x, y and z, never meet, so one corner is empty in all six equations. Guess u, v and w, and the rest is school algebra. The diagonal is blank because a bit times itself is the same bit." },
  { id: "hidden", label: "In disguise", lead: "What everyone else sees.", detail: "The same six equations, but each unknown is now a secret mix of several. The empty corner is gone. Or is it? Each small square below stands for three mixes that might never meet. Let your browser try them all." },
  { id: "random", label: "Random set", lead: "Nothing hidden.", detail: "These six equations were drawn by chance, like those of MQDSS, only far smaller. Let your browser look for an empty corner anyway." },
];

function EquationGrid({ cells, x, y0, c, names, title, corner, wide }: { cells: Cells; x: number; y0: number; c: number; names: string; title: string; corner: boolean; wide: boolean }) {
  const t = useGrokTheme(), y = y0 + 40, gap = wide ? 1.5 : 1, cat = t.dataviz.categorical;
  return (
    <g fontFamily={t.font.family}>
      <text x={x + 3 * c} y={y0 + 13} textAnchor="middle" fontSize={13} fontWeight={600} fill={t.text.primary}>{title}</text>
      {SIX.map(i => <text key={i} x={x + (i + 0.5) * c} y={y - 7} textAnchor="middle" fontSize={12} fill={t.text.secondary}>{names[i]}</text>)}
      {wide && SIX.map(i => <text key={i} x={x - 10} y={y + (i + 0.5) * c + 4} textAnchor="middle" fontSize={12} fill={t.text.secondary}>{names[i]}</text>)}
      {SIX.flatMap(r => SIX.map(k => r !== k && (
        <rect key={r * 6 + k} x={x + k * c + gap} y={y + r * c + gap} width={c - 2 * gap} height={c - 2 * gap} rx={wide ? 4 : 3} style={{ transition: "fill .5s" }}
          fill={cells[Math.min(r, k)][Math.max(r, k)] ? cat[0] : corner && r > 2 && k > 2 ? t.fill.warningSubtle : t.fill.secondary} />
      )))}
      {corner && <rect x={x + 3 * c} y={y + 3 * c} width={3 * c} height={3 * c} rx={6} fill="none" stroke={cat[1]} strokeWidth={3} />}
    </g>
  );
}

function DisguiseLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [seed, setSeed] = useState(8);
  const [name, setName] = useState<SetName>("easy");
  const [run, setRun] = useState(0);
  const sets = useMemo(() => dealEquations(seed), [seed]);
  const eqs = useMemo(() => sets[name].map(answers), [sets, name]);
  // the whole search happens here, at once; the drawing only plays it back slowly enough to watch
  const hit = useMemo(() => PLACES.findIndex(p => empty(eqs, p)), [eqs]);
  const all = PLACES.length, goal = hit < 0 ? all : hit + 1, g = useGrow(run, 600 + goal * 1.8);
  const tried = run ? Math.max(1, Math.round(g * goal)) : 0, done = run > 0 && g === 1, found = done && hit >= 0, corner = name === "easy" || found;
  const shown = found ? eqs.map(e => rewrite(e, fill(PLACES[hit])!)) : sets[name];
  const cat = t.dataviz.categorical, per = W < 800 ? 3 : 6, side = tight ? 0 : 18, between = tight ? 12 : W * 0.027, c = Math.min(26, Math.floor((W - 6 - per * side - (per - 1) * between) / (6 * per)));
  const step = 6 * c + side + between, left = (W - per * step + between) / 2 + side, high = 40 + 6 * c + (tight ? 12 : 18);
  const cols = tight ? 62 : 124, s = W / cols, y0 = (6 / per) * high + 24, H = y0 + Math.ceil(all / cols) * s + 4;
  const captions = [
    ...DISGUISE.map(d => <><b>{d.lead}</b> {d.detail}</>),
    <><b>Looking.</b> {run ? `Your browser goes through the places where an empty corner could hide: ${num(tried)} of ${num(all)} so far.` : "Your browser goes through all the places where an empty corner could hide."}</>,
    <><b>{run ? `Found after ${num(goal)} ${goal === 1 ? "try" : "tries"}.` : "Found, in the disguised set."}</b> {name === "random" ? "Now and then a random set has such a corner by accident: about one in 190 does. Try new equations." : "Written in the right mix of unknowns, one corner is empty in all six equations. Whoever finds it can do what only the owner should be able to do."}</>,
    <><b>{run ? "Nothing." : "Nothing, in the random set."}</b> {`Your browser ${run ? "has tried" : "tries"} all ${num(all)} places, and in none of them is the corner empty in all six equations. There is no such weak spot to find.`}</>,
  ];
  return (
    <div ref={box}>
      <Segmented<SetName> options={DISGUISE.map(d => ({ value: d.id, label: d.label }))} value={name} onChange={v => { setRun(0); setName(v); }} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 16 }} role="img" aria-label={`Six equations drawn as grids of six by six squares, and below them ${num(all)} small squares, one for each place where an empty corner could hide`}>
        {shown.map((cells, i) => <EquationGrid key={i} cells={cells} x={left + (i % per) * step} y0={Math.floor(i / per) * high} c={c} names={corner ? "uvwxyz" : "abcdef"} title={tight ? `No. ${i + 1}` : `Equation ${i + 1}`} corner={corner} wide={!tight} />)}
        <text x={0} y={y0 - 10} fontSize={13} fill={t.text.secondary} fontFamily={t.font.family}>{`${num(all)} places to look: each is three mixes`}</text>
        <Squares id="places" n={all} cols={cols} s={s} y={y0} color={t.border.default} />
        <Squares id="tried" n={tried} cols={cols} s={s} y={y0} color={cat[2]} />
        {found && <rect x={(hit % cols) * s - 3} y={y0 + Math.floor(hit / cols) * s - 3} width={s + 6} height={s + 6} rx={4} fill={cat[1]} stroke={t.text.primary} strokeWidth={2} />}
      </svg>
      <Legend items={[{ color: cat[2], text: "tried, not empty", show: tried > 0 }, { color: cat[1], text: "the empty corner", show: corner }]} />
      <StableCaption index={run && !done ? 3 : done ? (found ? 4 : 5) : DISGUISE.findIndex(d => d.id === name)} items={captions} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <Button label="Look for a hidden corner" variant="primary" disabled={name === "easy" || run > 0} onClick={() => setRun(1)} />
        <Button label="New equations" onClick={() => { setRun(0); setSeed(x => x + 1); }} />
      </div>
    </div>
  );
}

/* ---------- The 125 entries, from note 90's data file. A key such as sb22 stands for all its names: s or g for special
   or generic; b, w or n for broken, weakened or neither, with the year of the attack; d when the judges also saw something
   hidden or a hint in a generic design; f for a mistake in the steps around the problem that can be repaired. ---------- */
const LISTS: Record<string, Record<string, string[]>> = {
  "NIST 2017": { gb17: ["Lepton"], gb20: ["Ouroboros-R", "RQC"], gn: ["CRYSTALS-Dilithium", "CRYSTALS-Kyber", "EMBLEM and R.EMBLEM", "Gravity-SPHINCS", "KCL (OKCN/AKCN/CNKE)", "KINDI", "LIMA", "Lizard / RLizard", "LOTUS", "NewHope", "Post-quantum RSA-Encryption", "Post-quantum RSA-Signature", "qTESLA", "SABER", "ThreeBears", "Titanium"], gnd: ["BIKE", "Ding Key Exchange", "Falcon", "NTRU Prime", "NTRU-HRSS-KEM", "pqNTRUSign", "QC-MDPC KEM"], gndf: ["HILA5"], gnf: ["FrodoKEM", "HQC", "MQDSS", "Round2"], gw19: ["LAC"], gw19d: ["NTRUEncrypt"], gw22: ["SPHINCS+"], sb17: ["Guess Again", "HK17", "McNie", "RaCoSS", "RVB"], sb18: ["CFPKM", "Compact LWE", "Edon-K", "Giophantus", "pqsigRM", "RankSign", "RLCE-KEM", "SRTPI", "WalnutDSA"], sb18f: ["DAGS"], sb20: ["LAKE", "LUOV"], sb21: ["GeMSS"], sb22: ["Rainbow", "SIKE"], sn: ["DualModeMS", "Gui", "HiMQ-3", "Mersenne-756839", "Odd Manhattan"], snf: ["BIG QUAKE", "Picnic"], sw18: ["DME", "DRS"], sw20: ["LEDAkem", "LEDApkc", "LOCKER", "Ramstake"], sw26: ["Classic McEliece"], sw26f: ["NTS-KEM"] },
  "Korea 2022": { gb22: ["GCKSign"], gn: ["FIBS", "HAETAE", "NCC-Sign", "TiGER"], gnd: ["SOLMAE"], gndf: ["NTRU+"], gw24: ["SMAUG"], sb22: ["IPCC"], sb23: ["Enhanced pqsigRM", "Layered ROLLO-I", "MQ-Sign", "Peregrine"], sn: ["AIMer"], sw23: ["REDOG"], sw26f: ["PALOMA"] },
  "NIST 2023": { gn: ["FAEST", "MIRA", "MiRitH", "MQOM", "Preon", "RYDE", "SDitH", "SPHINCS-alpha"], gnd: ["LESS", "PERK", "Raccoon", "SQIsign"], gndf: ["HuFu"], gnf: ["HAETAE"], gw23: ["Ascon-Sign"], gw23df: ["ALTEQ"], gw24d: ["MEDS"], gw24f: ["CROSS"], sb23: ["3WISE", "DME-Sign", "EagleSign", "EHTv3 / EHTv4", "eMLE-Sig 2.0", "Enhanced pqsigRM", "FuLeeca", "HPPC", "KAZ-SIGN", "VOX", "Xifrat1-Sign.I"], sb24: ["PROV"], sn: ["AIMer", "QR-UOV", "SQUIRRELS", "TUOV", "Wave"], sw23: ["Biscuit"], sw24: ["SNOVA"], sw25: ["MAYO"], sw26: ["UOV"], sw26f: ["HAWK"] },
};
type Entry = { name: string; contest: string; special: boolean; fate: number; year: string; doubt: boolean; flaw: boolean };
const ENTRIES: Entry[] = Object.entries(LISTS).flatMap(([contest, groups]) => Object.entries(groups).flatMap(([key, names]) => names.map(name => ({
  name, contest, special: key[0] === "s", fate: "bwn".indexOf(key[1]), year: key.slice(2, 4), doubt: key.slice(2).includes("d"), flaw: key.endsWith("f"),
}))));
const ABOUT: { name: string; more: string }[] = [
  { name: "CRYSTALS-Kyber", more: "It became the standard ML-KEM." },
  { name: "CRYSTALS-Dilithium", more: "It became the standard ML-DSA." },
  { name: "SPHINCS+", more: "An attack on paper, against its largest sizes. The standard SLH-DSA uses a longer hash there." },
  { name: "Falcon", more: "NIST has chosen it. Its standard is still being written. Both judges saw something hidden in it, so it is one of the 18 in doubt." },
  { name: "HQC", more: "NIST has chosen it. Its standard is still being written." },
  { name: "Classic McEliece", more: "That attack is nowhere near practical." },
  { name: "Rainbow", more: "It took a weekend on a laptop." },
  { name: "SIKE", more: "Undone by the hint it published." },
  { name: "SQIsign", more: "It rests on the problem behind SIKE, without the hint." },
  { name: "MQDSS", more: "Its equations are random, and they held." },
  { name: "UOV", more: "That attack is far from practical." },
  { name: "HAWK", more: "Its designers have withdrawn it." },
  ...["Encryption", "Signature"].map(use => ({ name: `Post-quantum RSA-${use}`, more: "This is RSA with giant keys, made to hold off quantum computers. The RSA you use has far smaller keys, and a large quantum computer would break it." })),
];
const SORTS: { id: string; label: string; detail: string }[] = [
  { id: "all", label: "All 125", detail: "Each dot is one entry. The 41 with a cross are broken. Can you tell what they have in common? Sort them and see." },
  { id: "kind", label: "By kind", detail: "Of the 65 special designs, 37 are broken. That is 57%. Of the 60 generic ones it is 4, or 7%. Count the weakened ones too and it is 80% against 20%." },
  { id: "contest", label: "By competition", detail: "The gap shows up in all three. NIST 2017: 20 of 35 against 3 of 34. Korea 2022: 5 of 8 against 1 of 8. NIST 2023: 12 of 22 against none of 18." },
  { id: "doubt", label: "In doubt: special", detail: "In 18 of the generic designs the judges had also noticed something hidden or a hint. Call all 18 special, and it is 45% against 10%." },
];
const MIXED = mixedOrder(ENTRIES.length, numbers(3));
type Block = { name: string; who: number[] };
function blocksOf(sort: string): Block[] {
  const pick = (test: (e: Entry) => boolean) => [0, 1, 2].flatMap(f => MIXED.filter(i => ENTRIES[i].fate === f && test(ENTRIES[i])));
  if (sort === "all") return [{ name: "Every entry", who: MIXED }];
  if (sort === "contest") return Object.keys(LISTS).flatMap(c => [{ name: `Special, ${c}`, who: pick(e => e.contest === c && e.special) }, { name: `Generic, ${c}`, who: pick(e => e.contest === c && !e.special) }]);
  const left = (e: Entry) => e.special || (sort === "doubt" && e.doubt);
  return [{ name: "Special", who: pick(left) }, { name: "Generic", who: pick(e => !left(e)) }];
}
/** Where every dot stands: the largest dots for which all blocks fit into the height H. */
function placeDots(blocks: Block[], W: number, H: number, tight: boolean) {
  const per = blocks.length > 1 ? 2 : 1, gap = tight ? 14 : 40, wide = per === 2 ? (W - gap) / 2 : W, head = tight ? 40 : 28;
  for (let d = 46; ; d--) {
    const cols = Math.floor(wide / d), at: { x: number; y: number }[] = [], heads: { x: number; y: number; block: Block }[] = [];
    let y = 0;
    for (let b = 0; b < blocks.length; b += per) {
      const row = blocks.slice(b, b + per);
      for (const [side, block] of row.entries()) {
        const x = side * (wide + gap);
        heads.push({ x, y, block });
        block.who.forEach((i, k) => { at[i] = { x: x + ((k % cols) + 0.5) * d, y: y + head + (Math.floor(k / cols) + 0.5) * d }; });
      }
      y += head + Math.ceil(Math.max(...row.map(r => r.who.length)) / cols) * d + (b + per < blocks.length ? 10 : 0);
    }
    if (y <= H || d <= 14) return { d, at, heads };
  }
}
const NAMES = ENTRIES.map((e, i) => ({ value: String(i), label: ENTRIES.filter(x => x.name === e.name).length > 1 ? `${e.name} (${e.contest})` : e.name })).sort((a, b) => a.label.localeCompare(b.label, "en"));

function EntryDots() {
  const t = useGrokTheme(), { printAll } = useNav();   // printAll: the text version, which needs no list of hover names
  const { box, w: W, tight } = useRoom();
  const [sort, setSort] = useState("all");
  const [pick, setPick] = useState("");
  const H = tight ? 344 : 300;
  const { d, at, heads } = useMemo(() => placeDots(blocksOf(sort), W, H, tight), [sort, W, H, tight]);
  const red = t.dataviz.negative, amber = t.dataviz.categorical[1], font = { fontFamily: t.font.family };
  const e = pick === "" ? null : ENTRIES[Number(pick)], more = e && ABOUT.find(a => a.name === e.name);
  const says = (b: Block) => `${b.who.filter(i => ENTRIES[i].fate === 0).length || "none"} of ${b.who.length} broken`;
  return (
    <div ref={box}>
      <Segmented options={SORTS.map(s => ({ value: s.id, label: s.label }))} value={sort} onChange={setSort} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`The 125 entries as dots. ${heads.map(h => `${h.block.name}: ${says(h.block)}`).join("; ")}`}>
        {heads.map(h => (
          <text key={h.block.name} x={h.x} y={h.y + 14} fontSize={tight ? 13 : 14} fontWeight={650} fill={t.text.primary} {...font}>
            {h.block.name}{" "}<tspan fontWeight={400} fill={t.text.secondary} {...(tight ? { x: h.x, dy: 17 } : { dx: 4 })}>{says(h.block)}</tspan>
          </text>
        ))}
        {ENTRIES.map((x, i) => (
          <g key={i} aria-label={x.name} onClick={() => setPick(String(i))} style={{ cursor: "pointer", transform: `translate(${at[i].x}px, ${at[i].y}px) scale(${d / 46})`, transition: "transform .9s ease" }}>
            {!printAll && <title>{x.name}</title>}
            <circle r={18.5} fill={x.fate === 0 ? red : x.fate === 1 ? amber : t.fill.secondaryHover} />
            {x.fate < 2 && <path d={x.fate ? "M-7,7 L7,-7" : "M-7,-7 L7,7 M7,-7 L-7,7"} stroke={x.fate ? "#0D0D0D" : t.text.onPrimary} strokeWidth={4.5} strokeLinecap="round" />}
            {pick === String(i) && <circle r={21} fill="none" stroke={t.text.primary} strokeWidth={4} />}
          </g>
        ))}
      </svg>
      <Legend items={[{ color: red, text: "broken (cross)" }, { color: amber, text: "weakened (slash)" }, { color: t.border.strong, text: "neither" }]} />
      <StableCaption index={Math.max(0, SORTS.findIndex(s => s.id === sort))} items={SORTS.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
      <div style={{ display: "flex", gap: "8px 20px", flexWrap: "wrap", alignItems: "end", marginTop: 14 }}>
        <div style={{ flex: "0 1 260px", minWidth: "min(220px, 100%)" }}><Select label="Find an entry" placeholder="Choose a name" options={NAMES} value={pick} onChange={setPick} /></div>
        <div aria-live="polite" style={{ flex: "1 1 300px", minHeight: tight ? 88 : 44, ...t.font.body2, ...font, color: t.text.secondary }}>
          {e ? <><b style={{ color: t.text.primary }}>{e.name}</b>, {e.contest}, {e.special ? "special" : "generic"}. {e.fate < 2 ? `${e.fate ? "Weakened" : "Broken"} by an attack of 20${e.year}.` : `The note found no attack that breaks or weakens ${e.name}.`} {more && more.more}{e.flaw && ` A mistake in the steps around the problem was found ${e.fate < 2 ? "as well" : "too"}.`}</> : "Press a dot to see which design it is, or choose a name."}
        </div>
      </div>
    </div>
  );
}

/* ---------- How many wrong labels would hide the gap? ---------- */
type Counts = { gap: number; sb: number; s: number; gb: number; g: number };
/** For 0 to 30 wrong records: the four counts that make the gap smallest. Every way to change that many is tried. */
function worstMistakes(): Counts[] {
  const best: Counts[] = [];
  for (let sb = 0; sb <= 67; sb++) for (let sn = 0; sn <= 58; sn++) for (let gb = 0; gb <= 34; gb++) {
    const gn = 125 - sb - sn - gb;
    if (gn < 0 || sb + sn < 1 || gb + gn < 1) continue;
    const changed = Math.max(0, sb - 37) + Math.max(0, sn - 28) + Math.max(0, gb - 4) + Math.max(0, gn - 56);
    const gap = sb / (sb + sn) - gb / (gb + gn);
    if (changed <= 30 && (!best[changed] || gap < best[changed].gap)) best[changed] = { gap, sb, s: sb + sn, gb, g: gb + gn };
  }
  return best;
}
const MISTAKES = ["0", "6", "12", "18", "23", "24"];
function MistakeLines() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [k, setK] = useState(0);
  const worst = useMemo(worstMistakes, []);
  const cat = t.dataviz.categorical, x0 = 44, x1 = W - (tight ? 14 : 150), y0 = 14, H = tight ? 250 : 300, y1 = H - 46;
  const x = (n: number) => x0 + (n / 30) * (x1 - x0), y = (share: number) => y1 - (share / 0.6) * (y1 - y0);
  const special = (n: number) => worst[n].sb / worst[n].s, generic = (n: number) => worst[n].gb / worst[n].g;
  const line = (f: (n: number) => number, to: number) => Array.from({ length: to + 1 }, (_, n) => `${x(n).toFixed(1)},${y(f(n)).toFixed(1)}`);
  const pc = (v: number, digits = 0) => `${(100 * v).toFixed(digits)}%`, small = { fontFamily: t.font.family, fontSize: 12, fill: t.text.secondary };
  const lead = (n: number) => <b>{n} wrong {n === 1 ? "label" : "labels"}, all of them the worst possible.</b>, mid = k > 0 && k < 24 ? k : 12;
  const captions = [
    <><b>As the note has it.</b> No label is wrong: 57% of the special designs are broken, and 7% of the generic ones.</>,
    <>{lead(mid)} The gap has shrunk to {pc(special(mid), mid === 23 ? 1 : 0)} against {pc(generic(mid), mid === 23 ? 1 : 0)}, but it is still there.</>,
    <>{lead(Math.max(24, k))} Now the generic designs have done worse. With fewer than 24 mistakes, no choice of them can turn the result around.</>,
  ];
  return (
    <div ref={box}>
      <div style={{ ...t.font.label, fontFamily: t.font.family, color: t.text.secondary, marginBottom: 6 }}>Number of wrong labels</div>
      <Segmented options={MISTAKES} value={String(k)} onChange={v => setK(Number(v))} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 12, cursor: "pointer" }} role="img" aria-label={`Share of designs broken, for 0 to 30 wrong labels in the worst direction. The two lines cross between 23 and 24. At ${k} wrong labels: special ${pc(special(k))}, generic ${pc(generic(k))}.`}
        onClick={ev => { const r = ev.currentTarget.getBoundingClientRect(), at = ((ev.clientX - r.left) / r.width) * W; setK(Math.min(30, Math.max(0, Math.round(((at - x0) / (x1 - x0)) * 30)))); }}>
        {[0, 0.2, 0.4, 0.6].map(v => <g key={v}><line x1={x0} x2={x1} y1={y(v)} y2={y(v)} stroke={v ? t.border.subtle : t.border.strong} strokeWidth={1.5} /><text x={x0 - 8} y={y(v) + 4} textAnchor="end" {...small}>{pc(v)}</text></g>)}
        {[0, 6, 12, 18, 24, 30].map(n => <text key={n} x={x(n)} y={y1 + 18} textAnchor="middle" {...small}>{n}</text>)}
        <text x={(x0 + x1) / 2} y={H - 8} textAnchor="middle" {...small} fontSize={13}>{tight ? "wrong labels" : "wrong labels, all in the worst direction"}</text>
        <polygon points={[...line(special, 23), ...line(generic, 23).reverse()].join(" ")} fill={t.fill.accentSubtle} />
        <polyline points={line(special, 30).join(" ")} fill="none" stroke={cat[0]} strokeWidth={3.5} strokeLinejoin="round" />
        <polyline points={line(generic, 30).join(" ")} fill="none" stroke={cat[1]} strokeWidth={3.5} strokeLinejoin="round" strokeDasharray="8 5" />
        <text x={x(9)} y={y(0.33)} textAnchor="middle" {...small} fontSize={tight ? 12 : 13} fontWeight={600} style={{ fill: t.text.accent }}>the gap</text>
        <line x1={x(k)} x2={x(k)} y1={y0} y2={y1} stroke={t.text.primary} strokeWidth={1.5} strokeDasharray="3 4" />
        {[special, generic].map((f, i) => <circle key={i} cx={x(k)} cy={y(f(k))} r={8} fill={cat[i]} stroke={t.bg.base} strokeWidth={2.5} />)}
        {!tight && [special, generic].map((f, i) => <text key={i} x={x1 + 14} y={y(f(30)) + 5} {...small} fontSize={13}>{i ? "generic designs" : "special designs"}</text>)}
      </svg>
      <div style={{ display: "flex", gap: "10px 40px", flexWrap: "wrap", marginTop: 10 }}>
        <Reading value={`${worst[k].sb} of ${worst[k].s}`} label="special designs broken" color={cat[0]} />
        <Reading value={`${worst[k].gb} of ${worst[k].g}`} label="generic designs broken (dashed)" color={cat[1]} />
      </div>
      <StableCaption index={k === 0 ? 0 : k > 23 ? 2 : 1} items={captions} />
    </div>
  );
}

/* ---------- Two handfuls of errors: do they miss each other? ---------- */
const HANDFULS = [8, 16, 32, 64], ROOMS = [128, 512, 2048, 8192];
/** The exact chance that two handfuls of k, thrown into n places, have no place in common. */
const missChance = (k: number, n: number) => { let p = 1; for (let i = 0; i < k; i++) p *= Math.max(0, n - k - i) / (n - i); return p; };
const handful = (k: number, n: number, next: () => number) => { const s = new Set<number>(); while (s.size < k) s.add(Math.floor(next() * n)); return s; };
function MissLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [ki, setKi] = useState(1);
  const [ni, setNi] = useState(1);
  const [seed, setSeed] = useState(6);
  const [tally, setTally] = useState<number | null>(null);
  const k = HANDFULS[ki], n = ROOMS[ni], chance = 100 * missChance(k, n);
  const { mine, theirs } = useMemo(() => { const next = numbers(seed * 100 + ki * 10 + ni); return { mine: handful(k, n, next), theirs: handful(k, n, next) }; }, [seed, ki, ni, k, n]);
  const both = [...mine].filter(i => theirs.has(i)), meet = both.length;
  const many = () => { let missed = 0; const next = numbers(seed * 7919 + ki * 10 + ni); for (let r = 0; r < 1000; r++) { const a = handful(k, n, next); if ([...handful(k, n, next)].every(i => !a.has(i))) missed++; } setTally(missed); setSeed(s => s + 1); };
  const choose = (a: number, b: number) => { setKi(a); setNi(b); setTally(null); };
  const cat = t.dataviz.categorical, fw = tight ? W : Math.min(560, W * 0.56), fh = fw / 2, cols = 16 * 2 ** ni, c = fw / cols, mark = Math.max(tight ? 5 : 6, c * 0.84);
  const tx = tight ? 0 : fw + 40, ty = tight ? fh + 28 : 0, head = tight ? 74 : 82, cw = (W - tx - head) / 4, ch = tight ? 36 : (fh - 48) / 4, H = (tight ? ty + 44 + 4 * ch : fh) + 3;
  const dot = (i: number, color: string, big = 0) => <rect key={i} x={((i % cols) + 0.5) * c - mark / 2 - big} y={(Math.floor(i / cols) + 0.5) * c - mark / 2 - big + 1} width={mark + 2 * big} height={mark + 2 * big} rx={Math.min(4, mark / 3)} fill={color} stroke={big ? t.text.primary : "none"} strokeWidth={big ? 2 : 0} />;
  const small = { fontFamily: t.font.family, fontSize: 12, fill: t.text.secondary };
  const captions = [
    <><b>{`${k} errors each, ${num(n)} places.`}</b> {`This time they ${meet ? `meet in ${meet} ${meet === 1 ? "place" : "places"}` : "miss each other"}. The chance that they miss each other is ${chance < 0.5 ? "under 1" : Math.round(chance)}%.`}</>,
    ...(tally === null ? [] : [<><b>1,000 throws.</b> {`The two handfuls missed each other ${num(tally)} times. The exact chance is ${chance.toFixed(1)}%.`}</>]),
  ];
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`Two handfuls of ${k} errors in ${num(n)} places, and a table with the chance that they miss each other`}>
        <Squares id="room" n={n} cols={cols} s={c} y={1} color={t.fill.secondary} />
        {[...mine].map(i => dot(i, cat[0]))}
        {[...theirs].map(i => dot(i, cat[2]))}
        {both.map(i => dot(i, cat[1], 2))}
        <text x={tx} y={ty + 13} {...small} fontSize={13} fontWeight={600} style={{ fill: t.text.primary }}>Chance that they miss each other</text>
        {tight && <text x={tx} y={ty + 36} {...small}>places</text>}
        {ROOMS.map((m, b) => <text key={m} x={tx + head + (b + 0.5) * cw} y={ty + 36} textAnchor="middle" {...small}>{num(m)}{!tight && b === 0 ? " places" : ""}</text>)}
        {HANDFULS.map((m, a) => <text key={m} x={tx} y={ty + 48 + (a + 0.5) * ch} {...small}>{m} errors</text>)}
        {HANDFULS.flatMap((m, a) => ROOMS.map((r, b) => {
          const on = a === ki && b === ni, x = tx + head + b * cw, y = ty + 44 + a * ch;
          return (
            <g key={`${m}-${r}`} role="button" tabIndex={0} aria-label={`${m} errors, ${r} places`} style={{ cursor: "pointer" }} onClick={() => choose(a, b)} onKeyDown={ev => { if (ev.key === "Enter") choose(a, b); }}>
              <rect x={x + 2} y={y + 2} width={cw - 4} height={ch - 4} rx={8} fill={a === b ? t.fill.warningSubtle : t.fill.secondary} stroke={on ? t.text.primary : a === b ? cat[1] : "none"} strokeWidth={on ? 3 : 1.5} />
              <text x={x + cw / 2} y={y + ch / 2 + 5} textAnchor="middle" fontSize={14} fontWeight={on || a === b ? 650 : 400} fill={t.text.primary} fontFamily={t.font.family}>{Math.round(100 * missChance(m, r))}%</text>
            </g>
          );
        }))}
      </svg>
      <Legend items={[{ color: cat[0], text: "your errors" }, { color: cat[2], text: "the other side's errors" }, { color: cat[1], text: "in the same place", show: meet > 0 }]} />
      <StableCaption index={tally === null ? 0 : 1} items={captions} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <Button label="Throw again" variant="primary" onClick={() => { setTally(null); setSeed(s => s + 1); }} />
        <Button label="Throw 1,000 times" onClick={many} />
      </div>
    </div>
  );
}

/* ---------- Size against security level ---------- */
const LEVELS: { id: string; label: string; detail: string }[] = [
  { id: "128", label: "128-bit", detail: "ML-KEM and HQC fit into a handful of packets, and FrodoKEM takes thirteen. The design from a random code alone takes about a hundred." },
  { id: "192", label: "192-bit", detail: "One and a half times the level, almost three times the size: about 400 kB for the design from a random code." },
  { id: "256", label: "256-bit", detail: "Twice the level, almost six times the size: about 830 kB for the design from a random code. ML-KEM has only doubled." },
];
/** Public key plus ciphertext in bytes. The last line is note 92's count: 6.32 times the level to the power 5/2, in bits. */
const SIZES = [
  { name: "ML-KEM", bytes: [800 + 768, 1184 + 1088, 1568 + 1568] },
  { name: "HQC", bytes: [2241 + 4433, 4514 + 8978, 7237 + 14421] },
  { name: "FrodoKEM", bytes: [9616 + 9752, 15632 + 15792, 21520 + 21696] },
  { name: "Random code alone", bytes: [128, 192, 256].map(level => (6.32 * level ** 2.5) / 8) },
];
function SizeSquares() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("128");
  const k = Math.max(0, LEVELS.findIndex(l => l.id === id)), g = useGrow(id, 900), cat = t.dataviz.categorical;
  const x = tight ? 0 : 200, s = tight ? W / 30 : 13, cols = Math.floor((W - x) / s + 0.01), head = tight ? 24 : 0;
  let y = 4;
  const rows = SIZES.map(z => { const at = y, most = z.bytes[2] / 1500; y += head + Math.max(Math.ceil(most / cols) * s, tight ? 0 : 36) + (tight ? 12 : 8); return { ...z, at, most, now: (z.bytes[k] / 1500) * g }; });
  return (
    <div ref={box}>
      <Segmented options={LEVELS.map(l => ({ value: l.id, label: l.label }))} value={id} onChange={setId} />
      <svg viewBox={`0 0 ${W} ${y}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Bytes sent at ${id}-bit security: ${SIZES.map(z => `${z.name} ${num(Math.round(z.bytes[k]))}`).join(", ")}`}>
        {rows.map((r, i) => (
          <g key={r.name}>
            <text x={0} y={r.at + 14} fontSize={14} fontWeight={600} fill={t.text.primary} fontFamily={t.font.family}>
              {r.name}{" "}<tspan fontSize={13} fontWeight={400} fill={t.text.secondary} {...(tight ? { dx: 4 } : { x: 0, dy: 18 })}>{i === 3 ? `about ${Number((r.bytes[k] / 1000).toPrecision(2))} kB` : `${num(r.bytes[k])} bytes`}</tspan>
            </text>
            <Squares id={`most${i}`} n={r.most} cols={cols} s={s} x={x} y={r.at + head} color={t.fill.secondary} />
            <Squares id={`now${i}`} n={r.now} cols={cols} s={s} x={x} y={r.at + head} color={cat[i === 3 ? 1 : 0]} />
          </g>
        ))}
      </svg>
      <Legend items={[{ color: cat[0], text: "public key and ciphertext, one square for 1,500 bytes, about one network packet" }, { color: cat[1], text: "the same, estimated with the note's formula" }, { color: t.border.default, text: "what 256-bit security takes" }]} />
      <StableCaption index={k} items={LEVELS.map(l => <><b>{l.label} security.</b> {l.detail}</>)} />
    </div>
  );
}

export default function WhichDesignsBreak() {
  return (
    <Page title="Notes 8 · Which designs get broken" width="wide" summary="Some designs take a hard problem as it is, and others bend it to fit. One note counts which kind gets broken, and another shows what the plain kind can cost. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>Almost every lock in cryptography rests on a problem for which nobody has published a method that is fast on today's computers. Some designers take such a problem as it is. Others bend it a little, often because that makes a key or a signature smaller. An old rule of thumb says that bending is dangerous. But a rule like that is easy to believe and hard to check.</Text>
        <Text>Note 90 went and counted. In three public competitions, 37 of the 65 bent designs have been broken, against 4 of the 60 plain ones.</Text>
        <Text>Note 92 looks at the price of staying as plain as can be. One of the plainest designs we have needs about 150 kilobytes to agree on a key, by the note's estimate. The new standard ML-KEM needs about two. It still counts as plain here, because the pattern that makes it small is public and hides nothing.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Hard problem", "A puzzle whose answer is easy to check, while nobody has published a way to find it fast on today's computers, such as splitting a huge number into its two factors."],
            ["Trapdoor", "A secret that makes a hard problem easy for whoever knows it. A private key is often a trapdoor."],
            ["Size (parameters)", "The numbers a design is used with, like the 2048 in RSA-2048. Most designs come in several sizes."],
            ["Post-quantum", "Built to hold up against quantum computers as well as ordinary ones."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Keys, signatures and hash functions: CS 1.",
              "The new standards ML-KEM, ML-DSA and SLH-DSA, and why they are needed: CS 18.",
              "Equations with mistakes in them, the problem behind ML-KEM and HQC: Notes 7.",
            ]} />
            <Fold title="Edge case: what a competition is here" level={3}>
              <Text>Nobody wins on the day. Teams publish a design, and then everyone else tries to break it, often for years. What still stands at the end may become a standard. That makes a competition a good place to count.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A disguise and what is under it">
        <Text>Two entries of NIST's 2017 competition rest on the same hard problem: equations in which unknowns are multiplied together. MQDSS drew its equations at random. Rainbow took a set that is easy to solve and disguised it, so that only the owner knew the way in. Published in 2005, it stood for 17 years.</Text>
        <Text>In 2022 Ward Beullens found a way in too: for the smallest size, a weekend of work for a laptop. That way in does not exist for random equations, such as those of MQDSS.</Text>
        <Text>Here is the idea in miniature, with real equations in six unknown bits. Look at the easy set first, then at its disguise.</Text>
        <DisguiseLab />
        <Fold title="How it works" hint="why an empty corner is a way in">
          <Text>An unknown here is a bit, 0 or 1. If three unknowns never meet, you can guess the other three and fill them in. What remains is a set of ordinary equations, the kind you solved at school. The disguise replaces every unknown by a mix of several, and the recipe for undoing the mix is the private key.</Text>
          <Fold title="Technical detail" level={2} hint="what Rainbow added">
            <Text>The first design of this kind, from 1997, fell a year later. Its successor UOV leaves more unknowns to guess, and it is still a candidate in NIST's current round. Rainbow stacked several layers to get shorter signatures, which gave it extra structure. After the attacks it was no longer clear that a safe Rainbow would beat the simpler UOV, and NIST dropped it.</Text>
            <Fold title="Edge cases: what the toy leaves out" level={3}>
              <BulletList items={[
                "With six unknown bits you could also try all 64 answers. The toy shows the idea, not the strength.",
                "With only three equations, nine out of ten random sets would have such a corner by chance. So the toy has six.",
                "Your browser tries every place within a few milliseconds; the drawing slows it down. Real designs are far too large for that, and real attacks work in other ways.",
                "The note counts UOV as weakened, because an attack got cheaper for its largest size. It is far from practical.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="SIKE: undone by a hint" hint="another way to be special">
          <Text>SIKE hid nothing in its problem. But its key exchange needed a little extra information, which each side published beside its key. That stood for eleven years. Then, months after Rainbow fell, Wouter Castryck and Thomas Decru found a way to turn that hint into the secret key. For the smallest size, their program takes about ten minutes.</Text>
          <Fold title="What the hint was" level={2}>
            <Text>In SIKE your secret is a path from one elliptic curve to another. You publish the curve where the path ends, and also where it takes two known points. Those two points were the hint. Without them, nobody has published a fast way to find such a path. SQIsign, an entry of 2023, rests on that. The elliptic curves in your certificates are used differently: there the secret is a number, not a path. This attack does not touch them.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Counting 125 entries">
        <Text>A story like that proves little, because we remember the ones that fit. So note 90 took all 125 designs from the first rounds of three competitions. Two AI models acted as judges and sorted them into two kinds.</Text>
        <Text>Plain ones are called generic: they give the attacker an ordinary case of a general problem. Bent ones are called special: they hide something in it, publish a hint beside it, or rest on a problem made up for the occasion.</Text>
        <EntryDots />
        <Text>Broken means that an attack was run, or could be, against at least one proposed size, even if the design was repaired later. Weakened means that attacking it got much cheaper, though often it is still far out of reach.</Text>
        <Text>The designs that NIST has chosen, such as ML-KEM and ML-DSA, are all on the generic side. So is RSA, which was entered twice with giant keys. But the count leaves out quantum computers, and they are the reason why RSA and elliptic curves have to go (CS 18).</Text>
        <Fold title="What counts as broken" hint="the exact rules">
          <Table columns={["Word", "What the note means by it"]} rows={[
            ["Broken", "For at least one proposed size, an attack was run or would take at most 2⁶⁰ steps, about a billion billion. Or the attack is so fast that larger sizes hardly help."],
            ["Weakened", "Not broken, but at least one size became a billion times easier to attack, or more. Also counted: attacks whose cost grows unusually slowly as the sizes go up. Many are still far out of reach."],
            ["Neither", "The note found no attack like that. It searched more than 25,000 research papers, up to September 2026."],
          ]} />
          <Fold title="Technical detail" level={2} hint="who sorted them, and how">
            <Text>Two language models did the sorting, each on its own. They read a few sentences about a design, without its name, and placed it on a scale from 1 to 5. The average decided, rounded up.</Text>
            <Table columns={["Grade", "What the attacker faces", "Example", "Broken"]} rows={[
              ["1, generic", "A random case of a problem with errors", "FrodoKEM", "0 of 6"],
              ["2, generic", "The same with a public pattern, or classical number theory such as RSA", "HQC", "3 of 39"],
              ["3, generic", "A general problem without errors", "MQDSS", "1 of 15"],
              ["4, special", "Something hidden, an unusual case, or a hint", "Rainbow", "23 of 47"],
              ["5, special", "A problem made for this design", "WalnutDSA", "14 of 18"],
            ]} />
            <Fold title="Edge case: ML-KEM counts as generic" level={3}>
              <Text>ML-KEM is small because its numbers follow a pattern, called a ring. The pattern is public and hides nothing, so the note files it under generic.</Text>
              <Text>Does a ring add risk? The note says that its data cannot tell. In the 125 entries and a second sample together, 10 of 154 generic designs with such a pattern were broken, and 6 of 92 without one. That is the same share, but too few cases to judge. The count ends in September 2026 and leaves out quantum computers. A quantum attack published in November does use such a pattern, but it is far beyond any computer in sight (Notes 7). All five designs that NIST has chosen so far are generic by this scale.</Text>
            </Fold>
          </Fold>
        </Fold>
        <Fold title="A second sample" hint="478 more designs">
          <Text>The note also looked at 478 designs and assumptions from research papers of 2005 to 2025. Of the special ones, 70 of 292 have been broken (24%), and of the generic ones 12 of 186 (6%). The true numbers are probably higher. For half of the special ones, the note found no analysis by anyone but the authors.</Text>
        </Fold>
      </Section>

      <Section heading="Could the judges have been swayed?">
        <Text>The two judges were language models, and they recognized every one of the 125 entries, even without the names. They may have called a design special because they knew that it had fallen. So how many labels would have to be wrong before the gap is gone? Pick a number. Your browser tries every way to change that many entries, and keeps the one that hurts the result most.</Text>
        <MistakeLines />
        <Text>It takes 24 wrong labels, all pointing the same way. That would be 24 of the 37 broken special designs, which is a lot. But hindsight does push in one direction, and it probably explains part of the gap. Nobody can say how much, and the note says so itself.</Text>
        <Fold title="How it works" hint="the worst kind of mistake">
          <Text>One kind of mistake always hurts most: a broken design that was generic, but got the label special. Correcting it takes one cross away from the special side and puts it on the generic side.</Text>
          <Fold title="Technical detail" level={2} hint="what the note tried itself">
            <BulletList items={[
              "Its planned main test used only designs that neither judge recognized. There were 26 in the second sample, and none of them had been broken, so that test said nothing.",
              "In 2026 new attacks broke seven designs of the second sample, all of them special. But for five of the seven, a judge claimed to know the ending already.",
            ]} />
            <Fold title="Edge case: a new competition" level={3}>
              <Text>A Chinese competition opened in September 2026. The note had planned to count it, but could list only part of its entries and dropped it after seeing results. Within days, six entries were broken by the note's rule: three that hide something, and three that do not. The note calls all its evidence without hindsight too thin and too mixed to settle the matter.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What plain costs: two handfuls that must miss">
        <Text>Why bend a problem at all? Often to save space. Rainbow's signatures took 66 bytes, and the standard ML-DSA needs at least 2,420. But Rainbow's public key took about 160 kB. Note 92 looks at the other end: what does it cost to add nothing? In 2003 Michael Alekhnovich built encryption from a public table of random bits, called a random code, with nothing hidden in it.</Text>
        <Text>The two sides that want to share a key each keep a secret: a long row of zeros with a few ones in it, called errors. The method works only if the two handfuls of errors miss each other often enough. Press a number in the table to throw them.</Text>
        <MissLab />
        <Text>Follow the marked diagonal. Twice the errors need four times the room for about the same chance.</Text>
        <Fold title="How it works" hint="from two secrets to one shared bit">
          <NumberedList items={[
            "Each side multiplies its secret row by the public table and sends the result, a kind of summary. Finding the row behind a summary is the hard problem.",
            "Each side combines its own row with the other's summary. Both get the same bit.",
            "The exception: every place where both rows have an error flips the bit on one side.",
          ]} />
          <Fold title="Technical detail" level={2} hint="the birthday effect">
            <Text>Coincidences come sooner than most people expect. Among 23 people, two share a birthday about half of the time, although a year has 365 days. Two handfuls behave the same way: what counts is the number of pairs, and that grows with the square of the handful. In the note's example, 128 errors on each side need 33,600 places.</Text>
            <Fold title="Edge case: two hits cancel" level={3}>
              <Text>A bit that is flipped twice is back where it was. So only an odd number of hits does harm. In the note's example that happens to 31% of the shared bits. The method still works, because an error-correcting code repairs them.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Why plain stays big">
        <Text>Three demands multiply. There must be enough errors to stop a guesser, and enough room for them to miss each other. And one pair of secrets gives only a single shared bit, so it takes many repeats to fill a key.</Text>
        <Text>By the note's count that makes about 150 kB for 128-bit security, where an attacker needs about 2¹²⁸ steps. A safety margin would come on top. Pick a level and see how the size grows.</Text>
        <SizeSquares />
        <Text>Plain does not have to mean huge. FrodoKEM is just as plain, but it counts with large numbers instead of bits, so a hit only nudges the result. HQC and ML-KEM add a public pattern, and one pair of secrets then gives many shared bits instead of one.</Text>
        <Text>Could a cleverer way of decrypting shrink the design from a random code? The note proves that none can, once the sizes are large enough, if two problems are as hard as believed.</Text>
        <Fold title="How it works" hint="the three demands">
          <Table columns={["Demand", "Why", "For 128-bit security"]} rows={[
            ["Enough errors", "A guesser picks half of the places and hopes that all the errors are among them. Every extra error halves that chance", "128 errors"],
            ["Enough room", "The two handfuls must miss each other often enough", "33,600 places. A summary has half as many bits, so it takes 2.1 kB"],
            ["Enough repeats", "Each of your secrets pairs with each of theirs, and every pair gives one shared bit. Repairing the wrong ones uses up about nine in ten", "35 secrets on each side, so 1,225 shared bits"],
            ["All together", "70 summaries of 2.1 kB", "147 kB"],
          ]} />
          <Fold title="Technical detail" level={2} hint="why cleverness does not help">
            <Text>The person who decrypts has no trapdoor, because the table is random for them too. If they could work out from the other side's summary where the hits are, an attacker could go the same way. Then the hard problem would not be hard, and the message would not be safe.</Text>
            <Fold title="Edge case: a table with a trapdoor" level={3}>
              <Text>McEliece's design of 1978 gets around this. The owner builds the table from an easy code and hides that behind a disguise. In this count that makes it special.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Both notes are from December 2026. One puts numbers on an old rule of thumb, and the other puts a price on following it to the end. Neither of them breaks anything you use, and neither changes your plans. RSA and elliptic curves still have to make way for ML-KEM and ML-DSA, because of quantum computers (CS 18).</Text>
        <Trust ran="For note 90 we added up its data file ourselves and got the same totals. We have not run the Lean checks.">Note 90 is a count, and Lean only adds up its records: it takes every label and every outcome as given. Note 92 is a theorem about growth. Lean has checked its proof, which assumes that two well-known problems are hard. The 150 kB is an estimate and not part of it. An outsider ran the checks again, and both notes passed. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="The count" hint="note 90">
          <Text>Special designs were broken far more often, in each of the three competitions and in the second sample. The gap shows up in every row of the note's table of other ways to count.</Text>
          <Fold title="How the count was done" level={2}>
            <Text>A language model looked up the attacks in a separate step, without seeing the labels. Each attack was then checked against its source in a second reading. Ten close calls were revised afterward, and only in ways that make the gap smaller.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "That special designs must fail. Classic McEliece hides its easy code as its ancestor of 1978 did. It counts as weakened since 2026, but that attack is nowhere near practical.",
                "That generic designs are safe. A third of them (20 of 60) had some trouble: sizes that were too small, or a mistake in the steps around the problem.",
                "Why there is a gap. Experienced designers may choose plain problems and also make fewer mistakes of every other kind.",
                "Whether the plain problems will hold. More than half of the 60 generic entries, ML-KEM and ML-DSA among them, rest on one family of problems, called lattices. One new attack on that family could hit many of them at once. Attacks with quantum computers were not counted (for those, see CS 18).",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(90)]} />
        </Fold>
        <Fold title="The price of a random code" hint="note 92">
          <Text>Better decryption cannot make encryption in Alekhnovich's style small, if two well-known problems are as hard as believed. For large security levels, its size then grows at least as fast as the simple count says: twice the level, almost six times the size.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>If the owner has few secrets, the other side's summaries say nothing about where the hits are, or the hard problem would be easy. So the hits look like pure chance, and the classic limits on repairing random mistakes apply. If the owner has many secrets and still manages to decrypt, that could be turned into a fast way to solve a second hard problem.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It gives no minimum at 128 bits. The theorem speaks about growth, and a smaller scheme at that level is not ruled out.",
                "It covers one kind of design, in which both sides choose their secrets independently and send whole summaries. Whether another design does better with the same assumption is open.",
                "ShannonKEM, the scheme of Notes 7, sends nine times as much, 1.29 MB. It keeps a margin and almost never fails. Formally it falls outside the theorem.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(92)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people who built the locks in this lesson, and the people who opened them.</Text>
        <People people={PEOPLE} />
        <Fold title="The breaker joined the team" hint="after Rainbow">
          <Text>Jintai Ding and Dieter Schmidt designed Rainbow on top of Jacques Patarin's oil and vinegar. Oil unknowns never meet other oil unknowns, which is the empty corner in our toy. After Rainbow fell, NIST called for new signatures, and the simpler UOV was entered. Its team lists Ding, Schmidt and Patarin, and also Ward Beullens.</Text>
        </Fold>
        <Fold title="They were trying to build on it" hint="how SIKE fell">
          <Text>Thomas Decru had not set out to break anything. The plan was to extend SIKE's key exchange. That failed, but it gave Decru an idea for an attack, and Wouter Castryck joined in. In a paper of 1997 they found a theorem that fitted. "We killed one of our favorite systems," Castryck told Quanta Magazine.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Some designs take a hard problem as it is. Others hide something in it or give a hint away, often to save space.",
          "In three competitions, 37 of 65 such special designs were broken, against 4 of 60 plain ones.",
          "In a second, larger sample it was 24% against 6%. That is a count and not a proof. Two AI models did the sorting and knew the entries, so hindsight may explain part of the gap.",
          "ML-KEM and the other designs NIST has chosen count as plain here, and so does RSA. Quantum computers are left out of the count, and they are the reason why RSA has to go.",
          "Plain is not automatically safe. A third of the plain designs had trouble with sizes or with the steps around the problem. And more than half of the 60 rest on one family of problems, the one under ML-KEM.",
          "Plain can also be expensive: encryption from a random code alone needs about 150 kB, by the note's estimate.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 18 · Post-quantum cryptography (which designs became standards)", href: "#/lesson/18?s=the-nist-post-quantum-standards" },
          { title: "CS 1 · Crypto basics (signatures against encryption)", href: "#/lesson/1?s=signatures-vs-encryption" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers and the people">
          <LinkCards links={[
            noteCard(90), noteCard(92),
            { title: "Breaking Rainbow Takes a Weekend on a Laptop (Beullens, 2022)", site: "ePrint", href: "https://eprint.iacr.org/2022/214" },
            { title: "An efficient key recovery attack on SIDH (Castryck and Decru, 2022)", site: "ePrint", href: "https://eprint.iacr.org/2022/975" },
            { title: "Post-quantum cryptography scheme is cracked on a laptop (2022)", site: "Quanta Magazine", href: "https://www.quantamagazine.org/post-quantum-cryptography-scheme-is-cracked-on-a-laptop-20220824/" },
            { title: "IR 8413: why Rainbow was not chosen", site: "NIST", href: "https://csrc.nist.gov/pubs/ir/8413/upd1/final" },
            { title: "Third round of additional signatures (2026)", site: "NIST", href: "https://csrc.nist.gov/projects/pqc-dig-sig/round-3-additional-signatures" },
            { title: "FIPS 205, Appendix A: from SPHINCS+ to SLH-DSA", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/205/final" },
            { title: "UOV: history, team and specification", site: "UOV team", href: "https://www.uovsig.org/" },
            { title: "Rainbow: the design and its team", site: "Rainbow team", href: "https://www.pqcrainbow.org/" },
            { title: "Quantifying risks in cryptographic selection processes (Bernstein, 2023)", site: "ePrint", href: "https://eprint.iacr.org/2023/1838" },
            { title: "Quasipolynomial cryptanalysis of the McEliece cryptosystem (2026)", site: "ePrint", href: "https://eprint.iacr.org/2026/1630" },
            { title: "FIPS 203, table 3: sizes of ML-KEM", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/203/final" },
            { title: "FIPS 204, table 2: sizes of ML-DSA", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/204/final" },
            { title: "HQC: sizes", site: "HQC team", href: "https://pqc-hqc.org/" },
            { title: "FrodoKEM: sizes, table 6 of the internet draft", site: "IETF", href: "https://datatracker.ietf.org/doc/draft-longa-cfrg-frodokem/" },
            { title: "Re-run of the Lean checks by an outsider", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "MAYO: the team", site: "MAYO team", href: "https://pqmayo.org/team/" },
            { title: "Wouter Castryck", site: "KU Leuven", href: "https://www.esat.kuleuven.be/cosic/people/u0040935-wouter-castryck/" },
            { title: "Thomas Decru", site: "KU Leuven", href: "https://www.esat.kuleuven.be/cosic/people/u0125544-thomas-decru/" },
            { title: "Birthday problem", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Birthday_problem" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
