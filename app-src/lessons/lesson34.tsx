// Lesson 34 in the code; Notes 13 on screen. Written from notes 3, 4, 7 and 14 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useState, useRef, Fold } from "../kit";
import { Legend, People, Reading, Trust, num, useRoom } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { numbers } from "../kit/sums";
import { NOTES_COMMIT, NOTES_REPO, noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Oded Regev", known: "Professor at New York University. Introduced learning with errors in 2005", here: "The problem that all three designs build on" },
  { name: "Vadim Lyubashevsky", known: "Principal research scientist at IBM Research in Zurich. Manages its Foundational Cryptography Group", here: "Found the way to sign by throwing attempts away, in 2009" },
  { name: "Peter Schwabe", known: "Scientific director at the Max Planck Institute for Security and Privacy in Bochum. Works on cryptographic engineering", here: "On the teams behind ML-KEM and ML-DSA" },
  { name: "Douglas Stebila", known: "Professor at the University of Waterloo in Canada. Works on the security of protocols such as TLS and SSH", here: "Co-author of FrodoKEM, and of the hybrid key exchange in CS 18" },
  { name: "Gilles Barthe", known: "Scientific director at the Max Planck Institute for Security and Privacy in Bochum. Works on tools that check cryptographic proofs", here: "On the team that repaired a proof behind ML-DSA" },
  { name: "Manuel Barbosa", known: "Lecturer at the University of Porto and researcher at INESC TEC. Works on cryptographic code that is checked by proofs", here: "On the same team. Its paper came out in 2023" },
  { name: "Leonardo de Moura", known: "Creator of Lean. Works at Amazon Web Services and leads the design of Lean at a nonprofit", here: "Made the program that checks the proofs of all four notes" },
];

export const TERMS: Term[] = [
  ["ML-KEM", "The NIST standard (FIPS 203) for agreeing on a key that a quantum computer should not find."],
  ["ML-DSA", "The NIST standard (FIPS 204) for signatures that a quantum computer should not forge."],
  ["FrodoKEM", "A larger relative of ML-KEM whose equations have no pattern. An ISO standard since June 2026."],
  ["Learning with errors (LWE)", "Linear equations, most of them slightly off. Finding the numbers behind them is believed to be hard."],
  ["Mask", "A fresh random number that hides a secret in a sum. It is used once."],
  ["Rejection", "Throwing a signing attempt away because its result would tell something about the private key."],
  ["Machine code", "The bytes that a processor really runs."],
  ["Model of a processor", "An exact list of what every instruction does. A proof about a program is a proof about this list."],
  ["Constant-time code", "Code whose jumps and memory addresses do not depend on a secret, so that a stopwatch should learn nothing."],
  ["Reduction", "A proof of the form: whoever breaks this scheme could also solve that hard problem."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

/* ---------- What it costs: computing and sending on one scale of microseconds ---------- */
/** us: microseconds of computing on both sides together, as the notes measured them on one core of a Zen 5 server. */
type Way = { name: string; sub: string; us: number; bytes: number };
const KEM: Way = { name: "ML-KEM-768", sub: "new standard", us: 6.93, bytes: 2272 }, CURVE: Way = { name: "Curve P-384", sub: "the old way", us: 47.02, bytes: 192 };
const JOBS: { id: string; label: string; short: string; most: number; step: number; ways: Way[]; detail: string }[] = [
  { id: "agree", label: "Agree on a key", short: "Agree", most: 200, step: 50, ways: [CURVE, KEM], detail: "ML-KEM computes for about a seventh of the time and sends twelve times the bytes. On a slow line it takes longer, because of the bytes. From 1 Gbit/s on, it is the faster one." },
  { id: "frodo", label: "The same with FrodoKEM", short: "With Frodo", most: 3000, step: 1000, ways: [CURVE, KEM, { name: "FrodoKEM-976", sub: "the cautious cousin", us: 265, bytes: 31424 }], detail: "FrodoKEM, here in its faster version, sends 14 times the bytes of ML-KEM and computes 38 times as long. Even so, all of it is done in less than three thousandths of a second." },
  { id: "sign", label: "Sign and check", short: "Sign", most: 500, step: 100, ways: [{ ...CURVE, us: 27.84 }, { name: "ML-DSA-65", sub: "new standard", us: 26.04, bytes: 5261 }], detail: "Signing once and checking once takes about as long as with the curve. But a public key and a signature together are 27 times as large." },
];
const LINES = [{ id: "100", label: "100 Mbit/s" }, { id: "1000", label: "1 Gbit/s" }, { id: "10000", label: "10 Gbit/s" }];
const micro = (x: number) => (x < 9.95 ? x.toFixed(1) : num(Math.round(x)));

function CostBars() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [job, setJob] = useState("agree");
  const [line, setLine] = useState("100");
  const at = JOBS.findIndex(j => j.id === job), { ways, most, step } = JOBS[at], cat = t.dataviz.categorical;
  const x0 = tight ? 0 : 176, unit = (W - x0 - 62) / most, area = tight ? 252 : 234, pitch = area / ways.length, bar = ways.length > 2 ? 26 : 36, H = area + 26;
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary }, move = { transition: "x .5s, width .5s" };
  const rows = ways.map(v => ({ ...v, send: (v.bytes * 8) / Number(line) }));
  return (
    <div ref={box}>
      <Segmented options={JOBS.map(j => ({ value: j.id, label: tight ? j.short : j.label }))} value={job} onChange={setJob} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 16 }} role="img" aria-label={`Microseconds over a line of ${LINES.find(l => l.id === line)?.label}. ${rows.map(r => `${r.name}: ${micro(r.us + r.send)}, of which ${micro(r.us)} for computing`).join("; ")}.`}>
        {Array.from({ length: most / step + 1 }, (_, i) => i * step).map(m => (
          <g key={m}>
            <line x1={x0 + m * unit + 0.5} x2={x0 + m * unit + 0.5} y1={0} y2={area - 4} stroke={t.border.default} strokeDasharray={m ? "3 5" : undefined} />
            <text x={x0 + m * unit} y={H - 6} textAnchor={m ? "middle" : "start"} {...word} fontSize={12}>{num(m)}</text>
          </g>
        ))}
        {!tight && <text x={0} y={H - 6} {...word} fontSize={12}>microseconds</text>}
        {rows.map((r, i) => {
          const y = i * pitch + (tight ? 20 : 4), a = r.us * unit, b = Math.max(1, r.send * unit), mid = y + bar / 2 + 5;
          return (
            <g key={r.name}>
              <text x={0} y={tight ? y - 6 : y + 14} {...word} fontSize={tight ? 13 : 15} fontWeight={650} fill={t.text.primary}>{r.name}<tspan fontWeight={400} fontSize={13} fill={t.text.secondary}>{tight ? `, ${num(r.bytes)} bytes` : ""}</tspan></text>
              {!tight && <text x={0} y={y + 33} {...word}>{r.sub}</text>}
              {!tight && <text x={0} y={y + 50} {...word}>{num(r.bytes)} bytes</text>}
              <rect x={x0} y={y} width={a} height={bar} fill={cat[0]} style={move} />
              <rect x={x0 + a} y={y} width={b} height={bar} fill={cat[1]} style={move} />
              <text x={x0 + a + b + 8} y={mid} {...word} fontSize={15} fontWeight={650} fill={t.text.primary}>{micro(r.us + r.send)}</text>
              <text x={x0 + (tight ? 0 : 6)} y={y + bar + 17} {...word} stroke={t.bg.base} strokeWidth={4} paintOrder="stroke">{`${micro(r.us)} computing + ${micro(r.send)} sending`}</text>
            </g>
          );
        })}
      </svg>
      {tight && <div style={{ ...word, color: t.text.secondary, fontSize: 12 }}>Scale in microseconds</div>}
      <Legend items={[{ color: cat[0], text: "computing, both sides together" }, { color: cat[1], text: "pushing the bytes into the line" }]} />
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "8px 14px", marginTop: 14, fontFamily: t.font.family, fontSize: 14, color: t.text.secondary }}>
        <span>Speed of the line</span>{" "}
        <Segmented options={LINES.map(l => ({ value: l.id, label: l.label }))} value={line} onChange={setLine} />
      </div>
      <StableCaption index={at} items={JOBS.map(j => <><b>{j.label}.</b> {j.detail}</>)} />
    </div>
  );
}

/* ---------- A secret behind a mask: sums that give something away, and sums that do not ---------- */
const SECRETS = [1, 2, 3, 4, 5, 6], MASKS = 20;
/** The secrets that fit a sum: what is left for the mask has to be a number from 1 to 20. */
const fits = (sum: number) => SECRETS.filter(s => sum - s >= 1 && sum - s <= MASKS);
const listed = (a: number[]) => (a.length > 1 ? `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}` : String(a[0]));

function MaskLab() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [sum, setSum] = useState(24);
  const open = fits(sum), safe = open.length === SECRETS.length, cat = t.dataviz.categorical;
  const x0 = tight ? 20 : 84, cw = (W - x0 - 2) / 25, rh = tight ? 26 : 30, y0 = 30, base = y0 + SECRETS.length * rh, H = base + 30, gap = tight ? 1 : 2.5;
  const cx = (z: number) => x0 + (z - 2) * cw, word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary };
  const marks = tight ? [2, 7, 14, 21, 26].filter(z => Math.abs(z - sum) > 2 || z === sum).concat([2, 7, 14, 21, 26].includes(sum) ? [] : [sum]) : Array.from({ length: 25 }, (_, i) => i + 2);
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`Six rows, one for each secret from 1 to 6, with the 20 sums that each can make. The sum ${sum} fits ${open.length === 1 ? "only the secret" : "the secrets"} ${listed(open)}. All six rows overlap from 7 to 21.`}>
        <rect x={cx(7)} y={0} width={15 * cw} height={base + 4} rx={8} fill={t.fill.successSubtle} />
        <text x={cx(14.5)} y={19} textAnchor="middle" {...word} fontWeight={650} fill={t.text.success}>{tight ? "safe to send" : "safe to send: every secret fits"}</text>
        <text x={cx(4.5)} y={19} textAnchor="middle" {...word} fontWeight={650} fill={t.text.danger}>{tight ? "trash" : "thrown away"}</text>
        <text x={cx(24.5)} y={19} textAnchor="middle" {...word} fontWeight={650} fill={t.text.danger}>{tight ? "trash" : "thrown away"}</text>
        {SECRETS.map((s, r) => {
          const y = y0 + r * rh, hit = open.includes(s);
          return (
            <g key={s}>
              <text x={0} y={y + rh / 2 + 4} {...word} fontSize={14} fontWeight={hit ? 650 : 400} fill={hit ? t.text.primary : t.text.tertiary}>{tight ? s : `secret ${s}`}</text>
              {Array.from({ length: MASKS }, (_, m) => s + m + 1).map(z => <rect key={z} x={cx(z) + gap} y={y + 4} width={cw - 2 * gap} height={rh - 8} rx={tight ? 1.5 : 4} fill={z === sum ? cat[1] : cat[0]} opacity={z === sum ? 1 : 0.42} />)}
              {!hit && <rect x={cx(sum) + gap} y={y + 4} width={cw - 2 * gap} height={rh - 8} rx={tight ? 1.5 : 4} fill={t.bg.base} stroke={t.text.danger} strokeWidth={1.5} strokeDasharray="3 3" />}
            </g>
          );
        })}
        <rect x={cx(sum)} y={y0 - 1} width={cw} height={SECRETS.length * rh + 2} rx={5} fill="none" stroke={t.text.primary} strokeWidth={2} />
        {marks.map(z => <text key={z} x={cx(z) + cw / 2} y={base + 21} textAnchor="middle" {...word} fontSize={z === sum ? 15 : 12} fontWeight={z === sum ? 700 : 400} fill={z === sum ? t.text.primary : t.text.secondary}>{z}</text>)}
      </svg>
      <Legend items={[{ color: cat[0], text: "a sum that this secret can make" }, { color: cat[1], text: "the sum you picked" }, { color: t.text.danger, text: "dashed: this secret cannot make it" }]} />
      <label style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 14px", margin: "12px 0 14px", fontFamily: t.font.family, fontSize: 14, color: t.text.secondary }}>
        The sum: secret plus mask
        <input type="range" min={2} max={26} value={sum} aria-label="The sum of secret and mask" onChange={e => setSum(Number(e.target.value))} style={{ flex: "1 1 200px", maxWidth: 420, minWidth: 0, accentColor: t.text.primary }} />
      </label>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 40px" }}>
        <Reading value={String(sum)} label="The sum" color={cat[1]} />
        <Reading value={safe ? "all six" : open.join(", ")} label="Secrets that fit" />
        <Reading value={safe ? "sends it" : "throws it away"} label="The signer" color={safe ? t.text.success : t.text.danger} />
      </div>
      <StableCaption index={safe ? 1 : 0} items={[
        <><b>Thrown away.</b> {safe ? "A sum near the edge fits only some of the six secrets. Whoever sees it learns something." : `The sum ${sum} fits only the ${open.length === 1 ? "secret" : "secrets"} ${listed(open)}. Whoever sees it learns something. So the signer starts again with a new mask.`}</>,
        <><b>This one may go out.</b> Every sum from 7 to 21 fits all six secrets, and each of them with exactly one mask. Whoever sees it knows no more than before.</>,
      ]} />
    </div>
  );
}

/* ---------- Signing by trial and error, with the real limits of ML-DSA-65 ---------- */
const MANY = 2816, FIRST = 1280, SLOTS = 7;
/** r: chance from 0 to 1. The number it stands for lies between -reach and reach; is it closer than 196 to the end? */
const tooClose = (r: number, reach: number) => Math.abs(Math.floor(r * 2 * reach) - reach + 1) >= reach - 196;
/** One signature. For every attempt, the places of the numbers that came too close; the last attempt has none. */
const signOnce = (next: () => number) => {
  const tries: number[][] = [];
  do {
    const bad: number[] = [];
    for (let i = 0; i < MANY; i++) if (tooClose(next(), i < FIRST ? 524288 : 261888)) bad.push(i);
    tries.push(bad);
  } while (tries[tries.length - 1].length);
  return tries;
};
const OPENING = signOnce(numbers(34));

function AttemptBands() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [now, setNow] = useState({ tries: OPENING, signed: 1, total: OPENING.length });
  const dice = useRef(numbers(1312));
  const more = (count: number) => {
    let { tries, signed, total } = now;
    for (let i = 0; i < count; i++) { tries = signOnce(dice.current); signed++; total += tries.length; }
    setNow({ tries, signed, total });
  };
  const n = now.tries.length, cat = t.dataviz.categorical, x0 = tight ? 22 : 92, right = tight ? 92 : 128, bw = W - x0 - right, bh = 26, pitch = 36, H = SLOTS * pitch - 8;
  // with more attempts than bands, the middle ones share one line
  const shown = n <= SLOTS ? now.tries.map((_, i) => i) : [0, 1, 2, 3, 4, -1, n - 1];
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary };
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`One signature that took ${n} ${n === 1 ? "attempt" : "attempts"}. ${n > 1 ? `In the first ${n - 1}, at least one of the 2,816 numbers came too close to the edge.` : "None of the 2,816 numbers came too close to the edge."}`}>
        <defs><pattern id="sq34-dots" width={4} height={4} patternUnits="userSpaceOnUse"><circle cx={2} cy={2} r={0.8} fill={t.text.tertiary} /></pattern></defs>
        {Array.from({ length: SLOTS }, (_, slot) => {
          const y = slot * pitch, k = shown[slot], ty = y + bh / 2 + 5;
          if (k === undefined) return <rect key={slot} x={x0 + 0.5} y={y + 0.5} width={bw - 1} height={bh - 1} rx={6} fill="none" stroke={t.border.subtle} />;
          if (k < 0) return <text key={slot} x={x0} y={ty} {...word}>{`${n - 6} more attempts, all thrown away`}</text>;
          const bad = now.tries[k], good = bad.length === 0;
          return (
            <g key={slot}>
              <text x={0} y={ty} {...word} fill={good ? t.text.primary : t.text.secondary} fontWeight={good ? 650 : 400}>{tight ? k + 1 : `attempt ${k + 1}`}</text>
              <rect x={x0} y={y} width={bw} height={bh} rx={6} fill={good ? t.fill.successSubtle : t.fill.secondary} />
              <rect x={x0} y={y} width={bw} height={bh} rx={6} fill="url(#sq34-dots)" opacity={0.55} stroke={good ? t.text.success : t.border.strong} strokeWidth={good ? 2 : 1} />
              {bad.map(i => <circle key={i} cx={x0 + 6 + (Math.floor(i / 8) / (MANY / 8)) * (bw - 12)} cy={y + 5 + ((i % 8) / 7) * (bh - 10)} r={5.5} fill={cat[1]} stroke={t.bg.base} strokeWidth={1.5} />)}
              <text x={x0 + bw + 10} y={ty} {...word} fontWeight={650} fill={good ? t.text.success : t.text.primary}>{good ? "goes out" : `${bad.length} too close`}</text>
            </g>
          );
        })}
      </svg>
      <Legend items={[{ color: cat[1], text: "a number too close to the edge" }, { color: t.text.success, text: "none too close: this attempt becomes the signature" }]} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "14px 0" }}>
        <Button label="Sign once more" variant="primary" onClick={() => more(1)} />
        <Button label="Sign 100 times" onClick={() => more(100)} />
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 40px" }}>
        <Reading value={String(n)} label="Attempts this time" />
        <Reading value={num(now.signed)} label="Signatures so far" />
        <Reading value={(now.total / now.signed).toFixed(1)} label="Attempts on average" />
      </div>
      <StableCaption index={n === 1 ? 0 : 1} items={[
        <><b>Through at the first attempt.</b> All 2,816 numbers kept clear of the edge. That happens for about one signature in five.</>,
        <><b>{n > 1 ? `Attempt ${n} got through.` : "A later attempt got through."}</b> Each band is one attempt with 2,816 numbers, side by side. A yellow dot marks a sum that came too close to the end of its range, and one is enough to spoil the attempt. Only the last attempt leaves the program, and the others are deleted.</>,
      ]} />
    </div>
  );
}

/* ---------- A timetable for SHA-3: one long job and nine short ones ---------- */
type Work = { id: string; stirs: number };
const LONG: Work[] = [{ id: "", stirs: 9 }], SHORT: Work[] = "ABCDEFGHI".split("").map(id => ({ id, stirs: 3 }));
/** The smallest number of rides for these jobs, and who sits where: seat after seat is filled, and a job that does not
    fit goes on in the next seat. No job is as long as the timetable, so it never needs two seats in the same ride. */
const timetable = (jobs: Work[], seats: number) => {
  const all = jobs.reduce((s, j) => s + j.stirs, 0), rides = Math.max(...jobs.map(j => j.stirs), Math.ceil(all / seats));
  const rows: Work["id"][][] = Array.from({ length: seats }, () => []);
  let seat = 0;
  for (const j of jobs) for (let k = 0; k < j.stirs; k++) { if (rows[seat].length === rides) seat++; rows[seat].push(j.id); }
  return { rides, rows };
};
/** Both kinds of work one after the other, or all of it in one timetable. */
const planFor = (seats: number, shared: boolean) => {
  const parts = shared ? [timetable([...LONG, ...SHORT], seats)] : [timetable(LONG, seats), timetable(SHORT, seats)];
  const cells = parts.flatMap((p, i) => p.rows.flatMap((row, seat) => row.map((id, k) => ({ id, seat, ride: k + (i ? parts[0].rides : 0) }))));
  const rides = parts.reduce((s, p) => s + p.rides, 0);
  return { seats, shared, rides, cells, empty: rides * seats - cells.length };
};
const PLANS = [
  { ...planFor(4, false), label: "Four seats, each kind of job alone", detail: "The long fingerprint takes nine rides, and three of the four seats stay empty all the way. Then the short jobs need seven rides more. That makes 16." },
  { ...planFor(4, true), label: "Four seats, shared", detail: "The short jobs take the seats beside the fingerprint. Nine rides are enough for everything, and no seat stays empty. This is the example of note 3." },
  { ...planFor(8, false), label: "Eight seats, each kind of job alone", detail: "Now seven seats stay empty beside the fingerprint. The short jobs need only four more rides, which makes 13." },
  { ...planFor(8, true), label: "Eight seats, shared", detail: "Still nine rides. The nine stirs of the fingerprint have to come one after another, so here the extra seats help nobody." },
];

function SeatPlan() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [seats, setSeats] = useState("4");
  const [mode, setMode] = useState("alone");
  const at = (seats === "8" ? 2 : 0) + (mode === "shared" ? 1 : 0), p = PLANS[at], cat = t.dataviz.categorical;
  const x0 = tight ? 16 : 58, cw = (W - x0 - 2) / 16, area = 216, rh = area / p.seats, y0 = 24, H = y0 + area + 6, gap = tight ? 1 : 2.5, end = x0 + p.rides * cw;
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary }, taken = new Set(p.cells.map(c => `${c.seat}/${c.ride}`));
  return (
    <div ref={box}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <Segmented options={[{ value: "alone", label: tight ? "Alone" : "Each kind of job alone" }, { value: "shared", label: tight ? "Shared" : "Shared rides" }]} value={mode} onChange={setMode} />
        <Segmented options={[{ value: "4", label: "4 seats" }, { value: "8", label: "8 seats" }]} value={seats} onChange={setSeats} />
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`A timetable with ${p.seats} seats. ${p.shared ? "The long fingerprint and the nine short jobs share the rides." : "First the long fingerprint rides, and then the nine short jobs."} That takes ${p.rides} rides and leaves ${p.empty} seats empty.`}>
        {Array.from({ length: p.rides }, (_, r) => <text key={r} x={x0 + (r + 0.5) * cw} y={14} textAnchor="middle" {...word} fontSize={12}>{r + 1}</text>)}
        {!tight && <text x={0} y={14} {...word} fontSize={12}>ride</text>}
        {Array.from({ length: p.seats }, (_, s) => (
          <g key={s}>
            <text x={0} y={y0 + (s + 0.5) * rh + 4} {...word} fontSize={12}>{tight ? s + 1 : `seat ${s + 1}`}</text>
            {Array.from({ length: p.rides }, (_, r) => !taken.has(`${s}/${r}`) && <rect key={r} x={x0 + r * cw + gap + 0.5} y={y0 + s * rh + 2.5} width={cw - 2 * gap - 1} height={rh - 5} rx={tight ? 3 : 6} fill="none" stroke={t.border.strong} strokeDasharray="3 4" />)}
          </g>
        ))}
        {p.cells.map(c => (
          <g key={`${c.seat}/${c.ride}`}>
            <rect x={x0 + c.ride * cw + gap} y={y0 + c.seat * rh + 2} width={cw - 2 * gap} height={rh - 4} rx={tight ? 3 : 6} fill={c.id ? cat[2] : cat[0]} />
            <text x={x0 + (c.ride + 0.5) * cw} y={y0 + (c.seat + 0.5) * rh + 5} textAnchor="middle" {...word} fontSize={tight ? 12 : 14} fontWeight={650} fill="#0D0D0D">{c.id || c.ride + 1}</text>
          </g>
        ))}
        {p.rides < 16 && <line x1={end + 5} x2={end + 5} y1={y0} y2={y0 + area} stroke={t.text.primary} strokeWidth={2} />}
        {p.rides < 16 && <text x={end + 14} y={y0 + area / 2 + 5} {...word} fontSize={tight ? 13 : 15} fontWeight={650} fill={t.text.primary}>{tight && p.rides > 9 ? "" : "all done"}</text>}
      </svg>
      {tight && <div style={{ ...word, color: t.text.secondary, fontSize: 12 }}>Across: the rides. Down: the seats.</div>}
      <Legend items={[{ color: cat[0], text: "the long fingerprint, nine stirs in a row" }, { color: cat[2], text: "nine short jobs, A to I, three stirs each" }, { color: t.border.strong, text: "dashed: an empty seat" }]} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 40px", marginTop: 14 }}>
        <Reading value={String(p.rides)} label="Rides, all equally long" />
        <Reading value={String(p.empty)} label="Empty seats" />
      </div>
      <StableCaption index={at} items={PLANS.map(x => <><b>{x.label}.</b> {x.detail}</>)} />
    </div>
  );
}

/* ---------- From the hard problem to the chip, and where mistakes hide ---------- */
const PLACES = [
  { name: "A hard problem", sub: "believed, not proved" },
  { name: "The standard", sub: "for ML-DSA, in English" },
  { name: "The standard in Lean", sub: "exact enough for a proof" },
  { name: "The program", sub: "on a model of the chip" },
  { name: "The real chip", sub: "with code around it" },
];
const HOLDS = [{ text: "proved, with conditions", proof: true }, { text: "read and tested", proof: false }, { text: "proved", proof: true }, { text: "tested", proof: false }];
/** at: the place in the chain, counted from the top; a half is the link between two places. */
const MISTAKES: { at: number; label: string; tone: "success" | "warning" | "danger"; verdict: string; short: string; detail: string }[] = [
  { at: 0, label: "The problem gets solved", tone: "danger", verdict: "no proof rules it out", short: "not ruled out", detail: "Suppose somebody finds a fast way to solve the equations behind ML-DSA. Then every link below still holds, and forging works all the same. Nobody has proved that the problem is hard. The quantum attack published in November 2026 is no such fast way: at the sizes in use it would take far longer than the older attacks (CS 18)." },
  { at: 1.5, label: "A misread clause", tone: "warning", verdict: "only reading and test cases find it", short: "reading, tests", detail: "The standard is English text, and somebody had to write it out again for Lean. If a clause comes out wrong there and in the program, the proof goes through for the wrong recipe. When note 14 was compared with the originals for the last time, two wrong values still turned up. They were corrected." },
  { at: 2.5, label: "A wrong instruction", tone: "success", verdict: "the proof stops it", short: "proof stops it", detail: "One instruction in the fast code does the wrong thing, and the proof no longer goes through. Note 4 tried this out on its FrodoKEM code, with 388 small changes, one at a time. Lean refused every one." },
  { at: 2.5, label: "A leaking jump", tone: "success", verdict: "the proof stops it", short: "proof stops it", detail: "The program goes on at one place or at another, depending on a secret bit, and a stopwatch can tell. Every result stays right, so tests notice nothing. In note 4, 128 planted leaks passed all of the program's tests. The proof refused them all." },
  { at: 3.5, label: "A chip that differs", tone: "warning", verdict: "only tests on real chips find it", short: "tests only", detail: "The proof follows a description of the chip, not the chip itself. Note 15 tried about 47,000 single lines of program text on twelve real processors, and none behaved differently (Notes 20)." },
  { at: 4, label: "Trouble around it", tone: "warning", verdict: "outside the proof", short: "not covered", detail: "Ordinary code around the proved part fetches random numbers and wipes the memory. In note 7 that is about 200 lines, and no proof covers them." },
];

function MistakeMap() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [k, setK] = useState(2);
  const bh = 48, lh = 46, H = 5 * bh + 4 * lh + 4, bx = 2, bw = tight ? W * 0.55 : 270, mx = bx + bw + (tight ? 26 : 66), chain = bx + (tight ? 20 : 34);
  const yOf = (at: number) => 2 + bh / 2 + at * (bh + lh), word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary };
  // two mistakes sit at the same link: one goes a little up, the other a little down
  const lift = (i: number) => (i === 2 ? -17 : i === 3 ? 17 : 0);
  const pick = MISTAKES[k], ink = { success: t.text.success, warning: t.text.warning, danger: t.text.danger };
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label={`A chain of five places: ${PLACES.map(p => p.name).join(", ")}. Marked is mistake ${k + 1}, ${pick.label}: ${pick.verdict}.`}>
        {HOLDS.map((l, i) => {
          const y1 = 2 + i * (bh + lh) + bh, y2 = y1 + lh, on = pick.at === i + 0.5;
          return (
            <g key={l.text}>
              {l.proof ? [-3, 3].map(d => <line key={d} x1={chain + d} x2={chain + d} y1={y1} y2={y2} stroke={t.text.success} strokeWidth={3} />) : <line x1={chain} x2={chain} y1={y1} y2={y2} stroke={t.text.warning} strokeWidth={3} strokeDasharray="6 5" />}
              <text x={chain + 16} y={(y1 + y2) / 2 + 5} {...word} fontWeight={on ? 700 : 500} fill={l.proof ? t.text.success : t.text.warning}>{l.text}</text>
            </g>
          );
        })}
        {PLACES.map((p, i) => (
          <g key={p.name}>
            <rect x={bx} y={2 + i * (bh + lh)} width={bw} height={bh} rx={10} fill={t.fill.secondary} stroke={pick.at === i ? ink[pick.tone] : t.border.strong} strokeWidth={pick.at === i ? 3 : 1.5} strokeDasharray={i ? undefined : "5 4"} />
            <text x={bx + 14} y={2 + i * (bh + lh) + 20} {...word} fontSize={tight ? 13.5 : 15} fontWeight={650} fill={t.text.primary}>{p.name}</text>
            <text x={bx + 14} y={2 + i * (bh + lh) + 38} {...word} fontSize={12}>{p.sub}</text>
          </g>
        ))}
        {MISTAKES.map((m, i) => {
          const y = yOf(m.at) + lift(i), on = i === k, r = tight ? 11 : 13;
          return (
            <g key={m.label}>
              {!tight && <polyline points={`${m.at % 1 ? chain + 26 + HOLDS[m.at - 0.5].text.length * 6.7 : bx + bw + 6},${yOf(m.at)} ${bx + bw + 6},${yOf(m.at)} ${mx - r - 5},${y}`} fill="none" stroke={on ? ink[m.tone] : t.border.strong} strokeWidth={on ? 2.5 : 1.5} strokeDasharray="2 4" strokeLinecap="round" />}
              <circle cx={mx} cy={y} r={on ? r + 2 : r} fill={on ? ink[m.tone] : t.bg.base} stroke={ink[m.tone]} strokeWidth={2} />
              <text x={mx} y={y + 5} textAnchor="middle" {...word} fontSize={tight ? 13 : 14} fontWeight={700} fill={on ? t.bg.base : t.text.primary}>{i + 1}</text>
              {tight ? <text x={mx + 17} y={y + 4} {...word} fontSize={12} fontWeight={on ? 700 : 500} fill={ink[m.tone]}>{m.short}</text> : (
                <text x={mx + 24} y={y + 5} {...word} fontSize={15} fontWeight={on ? 700 : 500} fill={t.text.primary}>{`${m.label}: `}<tspan fontSize={13} fontWeight={on ? 650 : 500} fill={ink[m.tone]}>{m.verdict}</tspan></text>
              )}
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 14 }}>
        {MISTAKES.map((m, i) => <Button key={m.label} label={`${i + 1} ${m.label}`} variant={i === k ? "primary" : undefined} onClick={() => setK(i)} />)}
      </div>
      <StableCaption index={k} items={MISTAKES.map(m => <><b>{m.label}.</b> {m.detail}</>)} />
    </div>
  );
}

const P = "#/page/";

export default function TheReplacements() {
  return (
    <Page title="Notes 13 · The replacements: ML-KEM, ML-DSA and FrodoKEM" width="wide" summary="What the new key agreement and the new signatures cost, how their code is made fast, and what a proof about that code can promise. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>A large quantum computer could break RSA and elliptic curves. Two new standards are to take over before that can happen: ML-KEM for agreeing on keys, and ML-DSA for signatures (CS 18). This lesson looks inside programs for both, with the help of four research notes. What do the new methods cost in bytes and in time, and how sure can anyone be that the code is right?</Text>
        <Text>In short: they send many more bytes, but with the notes' own fast programs they need no more computing than an elliptic curve of about the same strength.</Text>
        <Text>An ML-DSA signer throws most of its attempts away, and has a good reason. New proofs follow the notes' programs right down to the instructions that a chip runs. Such a proof rules out a lot, but not everything. The last figure shows where its reach ends.</Text>
        <Text>None of this asks you to change a certificate today. The key exchange in your browser has changed already. Signatures and certificates come next: NIST deprecates RSA and elliptic curves after 2030 and disallows them after 2035 (CS 18). CS 21 says what that means for certificates.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Key agreement", "Two parties end up with the same secret after talking in public. Your browser does it when it opens a secure connection."],
            ["Microsecond", "A millionth of a second. A fast processor ticks about 4,500 times in it."],
            ["Learning with errors", "Linear equations, most of them slightly off. At the sizes in use, finding the numbers behind them is believed to be hard even for a quantum computer."],
            ["Machine code", "The bytes that a processor really runs. People write a program as text, and a tool turns the text into these bytes."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "The new standards, their sizes and their dates: CS 18.",
              "How two sides agree on a key today: CS 1.",
              "What the new signatures do to certificates: CS 21.",
              "Equations with mistakes in them: Notes 7. The inside of SHA-3: Notes 9.",
            ]} />
            <Fold title="Edge case: what about your certificates?" level={3}>
              <Text>Public certificates are still signed with RSA or elliptic curves. The new signatures come next, perhaps in a new certificate format (CS 21). CS 18 says who has to move first.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The price is in the bytes">
        <Text>To agree on a key, two computers compute for a moment and send each other some bytes. The bars show both in microseconds, which are millionths of a second. The notes measured the computing on a server chip. The sending is the time it takes to push the bytes into the line. The old way here is P-384, an elliptic curve meant to be about as strong today as the new methods shown.</Text>
        <CostBars />
        <Text>None of these bars is long. Light needs about 5,000 microseconds for 1,000 kilometers of glass fiber, and that journey comes on top.</Text>
        <Text>FrodoKEM is the cautious cousin of ML-KEM. Both hide a secret in equations with small mistakes in them. ML-KEM saves space with a public pattern in the numbers. FrodoKEM does without it, in case somebody finds a practical way to exploit that pattern. NIST did not choose it, but it has been an ISO standard since June 2026. Germany's security agency BSI recommends both, each together with an older method.</Text>
        <Fold title="How it works" hint="where the times come from">
          <BulletList items={[
            "The notes measured the computing with their own programs, on one core of a server processor of AMD's Zen 5 design. A phone takes longer.",
            "FrodoKEM comes in two versions. The bars show the faster one, which makes its table with AES. The other uses SHA-3 and takes nearly four times as long.",
            "With ML-KEM and FrodoKEM there are three jobs: make a pair of keys, lock a secret with the public one, and unlock it with the private one.",
            "With the curve, each side makes a key pair and combines its private key with the other side's public one.",
            "Signing means one signature and one check, and the bytes are those of a public key and a signature.",
            "The sending time is plain arithmetic, done by your browser: eight bits for each byte, divided by the speed of the line. It leaves out the packaging of the bytes and any waiting for the other side.",
          ]} />
          <Fold title="Technical detail" level={2} hint="why FrodoKEM is so much larger">
            <Text>Both designs multiply a public table of numbers by a secret and then spoil most of the results a little. FrodoKEM's table has 976 rows and 976 columns, and each of its 952,576 entries is drawn on its own. ML-KEM's table has 768 rows and columns, but 2,304 numbers are enough to write it down. The rest follows by a fixed rule.</Text>
            <Text>Nobody has published a practical attack on the design of ML-KEM. The quantum attack of November 2026 does use this rule, but at the sizes in use it would take far longer than the older attacks (CS 18). In the count of Notes 8, designs with such a pattern were broken about as often as designs without one, though it has too few cases to settle the question. FrodoKEM is insurance: it has no rule that anyone could exploit.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Your browser sends ML-KEM together with an elliptic curve, so an attacker has to break both (CS 18). That adds 64 bytes.",
                "The first bar uses the very fast code of note 2. With AWS-LC, the library of Amazon's cloud, its computing would take 247 microseconds instead of 47.",
                "In a chain of certificates every key and every signature counts, so the bytes add up. CS 21 looks at that.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A signer that throws most attempts away">
        <Text>A signature has to prove that you know a secret, without showing it. ML-DSA hides the secret behind a fresh random number, the mask: it adds the two and sends out the sum. That is safe only if the sum gives nothing away. Here is a small version. The secret is a number from 1 to 6, and the mask is one from 1 to 20. Slide through all the sums.</Text>
        <MaskLab />
        <Text>The real thing works on 2,816 numbers at once, and one that is too close to the edge spoils the whole attempt. The signer throws it away and starts again with new masks. On average, about four attempts fail before one gets through. The signing time in the first figure already includes them. Let your browser try it, with the real limits of ML-DSA-65.</Text>
        <AttemptBands />
        <Fold title="How it works" hint="why the number of attempts gives nothing away">
          <Text>Take any of the six secrets and go through all 20 masks. Exactly 15 of the sums land on the numbers from 7 to 21, one on each. So the sums that go out look the same for every secret. And since it is always 5 of 20 that are thrown away, the number of attempts gives nothing away either.</Text>
          <Text>Vadim Lyubashevsky published this way of signing in 2009. ML-DSA is built on it.</Text>
          <Fold title="Technical detail" level={2} hint="the real numbers">
            <BulletList items={[
              "The number behind the mask is not the private key itself. It is the key multiplied by a value that depends on the message and on the masks, so it changes with every attempt.",
              "In ML-DSA-65 that number is never larger than 196, and the masks run over about a million values. A sum within 196 of the edge spoils the attempt.",
              "1,280 numbers are checked like this. A second check does the same for 1,536 others, with about half as much room. Together they pass about once in five times.",
              "Your browser draws the numbers at random instead of computing them from a key. The limits are those of the standard.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The sums of a spoiled attempt must never leave the program. The standard warns that they would leak information about the private key. One attempt gives little away, but they add up: from about 400,000 of them, note 1 worked out a key (Notes 16).",
                "Which numbers came too close may be seen. By note 7's proof, that does no harm.",
                "Two more checks belong to the standard. They hardly ever fail, and the figure leaves them out.",
                "So some signatures take longer than others. That gives nothing away about the key.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Fast code fills every seat">
        <Text>Fast programs for ML-KEM and ML-DSA mostly spend more than half of their time in SHA-3, which turns short seeds into long rows of numbers and makes fingerprints. Its core step, a thorough stir of 1,600 bits (Notes 9), comes up again and again.</Text>
        <Text>A processor can do several stirs side by side, like a minibus with one stir in each seat. A ride takes about as long with one passenger as with four, so good code leaves no seat empty.</Text>
        <SeatPlan />
        <Text>The picture shows a part of locking a secret with ML-KEM-768: the fingerprint of the public key, and nine short jobs that produce the public table. When the jobs do not share their rides, note 3 measured, the whole operation gets 22 to 37% slower on server processors by Intel and AMD.</Text>
        <Fold title="How it works" hint="why eight seats are not twice as good">
          <Text>The nine stirs of the fingerprint have to come in order, because each one needs the result of the one before. That is why even eight seats need nine rides. The short jobs do not depend on each other, so they can fill any gap.</Text>
          <Text>Your browser works out the smallest number of rides and then fills seat after seat. No timetable for these jobs can do with fewer rides.</Text>
          <Fold title="Technical detail" level={2} hint="the plans of the note">
            <Text>The whole operation has 44 stirs, and the note's plan for eight seats packs them into 11 rides. Unlocking packs 53 stirs into 9. FrodoKEM's code uses the same idea: its fingerprints ride along while the big multiplication runs.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "More seats are not always better. On two of Intel's server chips, a ride with eight takes at least half as long again as one with four. On AMD's Zen 5 it takes only 3% longer. So the program brings nine versions and picks the one for the chip it finds.",
                "About one short job in 120 needs a fourth stir. The program handles it outside the timetable.",
                "Sharing rides is not a new idea. Other libraries do it too, and the note names them.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What a proof can rule out, and what it cannot">
        <Text>Fast code is hard to read. Note 3 alone has 61,000 lines of processor instructions, and one wrong line can spoil a key or give it away. So the notes let Lean, a program that checks proofs line by line, follow the instructions one by one. Here is the whole chain for an ML-DSA signature, from the hard problem down to the chip. Pick a mistake and see what stops it.</Text>
        <MistakeMap />
        <Fold title="How it works" hint="how a proof follows a program">
          <Text>The chip is written down as a list of rules: what each instruction does to the numbers in the chip and in the memory. Lean goes through the program by these rules, for all inputs at once and not for examples.</Text>
          <Text>Two things have to come out. The result is what the standard says. And whatever a stopwatch could notice, such as the jumps and the places in memory that are read, does not depend on the secrets. Exceptions that are thought to do no harm, such as the number of attempts, stand on a list. Programmers call this constant-time code.</Text>
          <Fold title="Technical detail" level={2} hint="what each note proves">
            <Table columns={["Note", "Proved, and checked by Lean", "Only tested, or assumed"]} rows={[
              ["3", "The programs for ML-KEM and ML-DSA do what the standards say, and show only values on a list, such as public data and which attempts failed", "What a compiler makes of the part written in C"],
              ["4", "The same for 40 fast routines of FrodoKEM, and that the Rust code around them follows the recipe", "What a compiler makes of the Rust code"],
              ["7", "Whoever forges a signature against the finished bytes could solve the hard problems behind ML-DSA", "That SHA-3 behaves like an ideal hash, and about 200 lines of C around the bytes"],
              ["14", "Many of its Lean texts agree with those of other projects", "That they mean what the English says"],
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The proofs take for granted that the time on a real chip depends only on jumps, addresses and a short list of other things that the notes name. The notes timed their programs on up to fourteen processors and found only tiny differences, on a few of them.",
                "Attacks that disturb the chip, measure its power or exploit how it guesses ahead, as Spectre did in 2018, are outside the model.",
                "Even a program that never signs would pass a proof that nobody can forge. So note 7 also proves that signing works.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Note 3 and note 4 bring fast programs of their own and prove that these compute what the standards say, or for FrodoKEM the public draft of its team. That is no proof about the code in your browser, your library or your HSM, and it says nothing about the safety of the standards themselves.</Text>
        <Text>Note 7 ties the bytes of a signing program to the hard problems behind it. Note 14 writes standards out in a form that a proof can use. None of them changes a standard, and none asks you to replace a certificate.</Text>
        <Trust>Lean checked the proofs, but they come with conditions, and those about programs are about a model of the chip. The speeds are the notes' own measurements on server processors. An outside audit, made with AI help, ran the proofs of note 7 and note 14 again, most of those of note 4, and only 11 of the 57 of note 3. It found no wrong proof, but it did find flaws in stored records and in a checking tool. We found no review by other experts up to 23 December 2026.</Trust>
        <Fold title="Faster ML-KEM and ML-DSA" hint="note 3">
          <Text>The note compares its library with 25 others on ten server processors. In the median case, it is about one and a half times as fast as the best of the others. It gets there by filling the seats, by shaping SHA-3 to each chip, and by trying out many orders of the same instructions.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Lean follows the C text and the processor instructions together. It proves that the result is the one in the standard and that the program stays within its own memory. Its jumps and addresses show only values on a list. The order of the instructions was found by trial and error. That does no harm, because the proof looks at the finished code and not at the search.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It makes no claim that ML-KEM or ML-DSA itself is safe.",
                "The lead shrinks when the program has not just run. After a pause, or when it has to come from the main memory first, it is about 1.4.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(3)]} />
        </Fold>
        <Fold title="The cautious cousin gets faster" hint="note 4">
          <Text>Locking a secret with the faster version of FrodoKEM-976 takes 108 microseconds on the server chip of the first figure. The library wolfSSL needs about twice as long there, and the library liboqs 445 microseconds. About half of the work is making the table with its 952,576 entries and multiplying with it. The new code never stores that table. It makes one piece, uses it right away and goes on to the next.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>There are 40 routines in processor instructions. For each of them, Lean proves that the result is right, that the routine touches only its own memory, and that no jump or address depends on the data. To test the proofs, the note also planted 390 leaks and wrong memory accesses, among them the 128 that every test had missed. The proofs refused all of them.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It makes no claim that FrodoKEM itself is safe.",
                "FrodoKEM still costs far more than ML-KEM. Even in its faster version, locking a secret takes 48 times as long, and all three jobs together take 38 times as long.",
                "The program does not notice every change to a stored private key. An attacker who can change it, and sees whether it still works, can recover it piece by piece. So stored keys need a protection of their own.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(4)]} />
        </Fold>
        <Fold title="A security proof for the finished bytes" hint="note 7">
          <Text>Security proofs usually speak about a recipe on paper. This note plays the game of forging with the finished program. The attacker may ask for signatures on any message, watch the program's jumps and addresses, and even pick the random input of each signature. That input is not the mask: the program makes its masks from it, the message and a secret part of the key. Whoever still forges a signature, the note proves, could also solve the hard problems behind ML-DSA.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>The proof builds a stand-in for the signer that does not know the private key. The stand-in can imitate all that the attacker gets to see: the signatures, the jumps, and even which numbers of a spoiled attempt came too close to the edge. What can be imitated without the key cannot give the key away.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It treats SHA-3 as an ideal hash, whose answers are pure chance. No real hash is that.",
                "It does not prove that the hard problems are hard. Nobody has.",
                "The program is not the fastest. With ML-DSA-65 it signs in about half a millisecond on two server chips, one by Intel and one with cores by Arm. OpenSSL 3.5 takes almost twice as long. But AWS-LC is 3.5 to 4 times as fast, and the code of note 3 is 7 to 11 times as fast.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(7)]} />
        </Fold>
        <Fold title="Standards that a proof can use" hint="note 14">
          <Text>A proof about code is worth only as much as the text it is measured against. So this note writes 88 documents out in Lean, with the same steps and the same numbers, so that you can lay both side by side. Among them are the standards for SHA-3, AES, ML-KEM and ML-DSA, and the one that puts ML-DSA keys into certificates.</Text>
          <Fold title="How it was checked" level={2}>
            <Text>No proof can show that a Lean text means what the English means. So the note collects evidence. It runs 129,633 test cases published by NIST, and all of them pass. It skips 6,932 others in the same files, most of them because they need methods that the note leaves out, or gigabytes of input. It proves that many of its texts agree with those of other projects. And it was read against the originals, clause by clause, more than once. A second outside audit, also made with AI help, found small slips in how the note counts all this, and no error in a proof.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It is not free of mistakes. The note estimates that 80 to 170 small conditions are still missing without a remark.",
                "It covers the format of the new keys in certificates, but not the rules for checking a certificate.",
                "The texts are for comparing, not for daily use. They are slow, and a stopwatch could read secrets from them.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(14)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people behind the hard problem, the trick of throwing attempts away, the designs, and the tools that check the proofs.</Text>
        <People people={PEOPLE} />
        <Fold title="Two teams, one day" hint="how a gap in a proof was found">
          <Text>ML-DSA was called Dilithium before it became a standard. Ten researchers, among them Gilles Barthe and Manuel Barbosa, set out to write its security proof in a form that a computer can check. In doing so they found a gap in the published proofs. A second team had found mistakes in proofs of this kind, too. Both papers reached the ePrint archive on 21 February 2023, and both repaired the proof.</Text>
          <Fold title="Did that break ML-DSA?" level={2}>
            <Text>No. The scheme stayed the same, and only the proof had to change. The ten found that the promised level of security still holds. The part of the proof that deals with ordinary computers was checked by a program called EasyCrypt.</Text>
          </Fold>
        </Fold>
        <Fold title="Two crystals and a ring" hint="where the names come from">
          <Text>ML-KEM used to be called Kyber, and ML-DSA Dilithium. Peter Schwabe says that the software engineer isis agora lovecruft proposed the first name, and that the team kept it for its nod to Star Wars. For the signatures they wanted a crystal with a D, and found dilithium in Star Trek.</Text>
          <Text>Frodo is the one who carries the ring in The Lord of the Rings. The first paper on this design has "Take off the ring!" in its title. A ring is also what mathematicians call the pattern that FrodoKEM does without.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "The new keys and signatures are much larger than those of elliptic curves. With fast programs, a processor needs no longer for them.",
          "With ML-DSA-65, a signer throws away about four of five attempts, because their results would say something about the private key.",
          "FrodoKEM is the cautious version of ML-KEM. It has no public pattern that an attack could use, and it pays with 14 times the bytes.",
          "Fast programs for ML-KEM and ML-DSA mostly spend more than half of their time in SHA-3. They let the short jobs ride along with the long ones.",
          "A proof about the code stops wrong instructions and leaking jumps. It does not notice a misread standard, and it does not show that the hard problem is hard.",
          "The four notes change no standard, and none asks you to replace a certificate. They offer faster programs, and they list what is proved and what is only tested.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 18 · The NIST post-quantum standards", href: "#/lesson/18?s=the-nist-post-quantum-standards" },
          { title: "CS 18 · Hybrid key exchange, already on in your browser", href: "#/lesson/18?s=hybrid-key-exchange-already-on-in-your-browser" },
          { title: "CS 21 · Post-quantum certificates and the size problem", href: P + "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a" },
          { title: "CS 1 · Key exchange: Diffie-Hellman and ECDHE", href: "#/lesson/1?s=key-exchange-diffie-hellman-and-ecdhe" },
          { title: "Notes 8 · Which designs get broken", href: "#/lesson/29" },
          { title: "Notes 16 · One signature, many signers", href: "#/lesson/37" },
        ]} />
        <Fold title="Sources" hint="the notes, the standards and the people">
          <LinkCards links={[
            noteCard(3), noteCard(4), noteCard(7), noteCard(14), noteCard(15),
            { title: "Note 2 · Fast P-384 and P-521", site: "GitHub", href: `${NOTES_REPO}/blob/${NOTES_COMMIT}/notes/000002-fast-p521-p384/README.md` },
            { title: "FIPS 203: ML-KEM", site: "NIST", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.203.pdf" },
            { title: "FIPS 204: ML-DSA, with the attempts in Table 1", site: "NIST", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.204.pdf" },
            { title: "FrodoKEM: the draft with all sizes", site: "IETF", href: "https://datatracker.ietf.org/doc/draft-longa-cfrg-frodokem/" },
            { title: "FrodoKEM: home page of the team", site: "frodokem.org", href: "https://frodokem.org/" },
            { title: "BSI's guideline of February 2026: a report", site: "postquantum.com", href: "https://postquantum.com/security-pqc/bsi-tr-02102-cryptographic-guideline-update/" },
            { title: "BSI's advice of October 2026: a report", site: "postquantum.com", href: "https://postquantum.com/security-pqc/classic-mceliece-key-recovery-bsi/" },
            { title: "Frodo: Take off the ring! (Bos and others, 2016)", site: "ePrint", href: "https://eprint.iacr.org/2016/659" },
            { title: "CRYSTALS: Kyber and Dilithium", site: "pq-crystals.org", href: "https://pq-crystals.org/" },
            { title: "Fixing and mechanizing the proof of Dilithium (Barbosa and others, 2023)", site: "ePrint", href: "https://eprint.iacr.org/2023/246" },
            { title: "A detailed analysis of Fiat-Shamir with aborts (Devevey and others, 2023)", site: "ePrint", href: "https://eprint.iacr.org/2023/245" },
            { title: "RFC 9846: TLS 1.3, for the size of P-384 keys", site: "RFC Editor", href: "https://www.rfc-editor.org/rfc/rfc9846" },
            { title: "First statement on the lattice attack of November 2026", site: "Cryptography Incident Review Group", href: "https://cirg.org/statements/1/" },
            { title: "An outside audit of the notes, made with AI help", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit" },
            { title: "A second outside audit, made with AI help: how note 14 counts", site: "GitHub", href: "https://github.com/Deicyde/crypto-notes-audit/blob/main/note-014/metrics/README.md" },
            { title: "RFC 9881: ML-DSA in certificates", site: "RFC Editor", href: "https://www.rfc-editor.org/rfc/rfc9881" },
            { title: "Optical fiber: how fast light travels in glass", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Optical_fiber" },
            { title: "Interview with Peter Schwabe, with the story of the names", site: "SecureW2", href: "https://securew2.com/signal/which-pqc-algorithms-should-you-choose-insights-from-co-creator-of-ml-kem-and-ml-dsa" },
            { title: "Three tough nuts for quantum computers to crack", site: "Ruhr University Bochum", href: "https://news.rub.de/english/2023-02-24-computer-science-three-tough-nuts-quantum-computers-crack" },
            { title: "Oded Regev", site: "New York University", href: "https://courant.nyu.edu/~regev/" },
            { title: "Vadim Lyubashevsky", site: "IBM Research", href: "https://research.ibm.com/people/vadim-lyubashevsky" },
            { title: "Peter Schwabe", site: "own page", href: "https://cryptojedi.org/peter/" },
            { title: "Douglas Stebila", site: "own page", href: "https://www.douglas.stebila.ca/" },
            { title: "Gilles Barthe", site: "own page", href: "https://gbarthe.github.io/" },
            { title: "Manuel Barbosa", site: "University of Porto", href: "https://www.dcc.fc.up.pt/~mbb/" },
            { title: "Leonardo de Moura", site: "own page", href: "https://leodemoura.github.io/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
