// Lesson 35 in the code; Notes 14 on screen. Written from note 11 of crypto-notes (the link is in shell/notelist.ts) and
// the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useState, useMemo, Fold } from "../kit";
import { Legend, People, Trust, num, useGrow, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { sha256 } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Antoine Poinsot", known: "Engineer at Chaincode Labs. Works on Bitcoin, mostly on its security", here: "Posted the proposal on 7 December 2026, for ten authors" },
  { name: "Pieter Wuille", known: "Engineer at Chaincode Labs. Has written code for Bitcoin since 2011, and is an author of more than 25 of its improvement proposals", here: "One of the ten. Posted the revised version, Waystone, ten days later" },
  { name: "Jonas Nick", known: "Works on cryptography for Bitcoin at Blockstream Research. Co-author of its rules for Schnorr signatures, BIP 340", here: "One of the ten. First described SHRINCS, with Mikhail Kudinov, in 2025" },
  { name: "Ethan Heilman", known: "Researcher at Cloudflare and research fellow at MIT. Has broken two hash functions", here: "Co-author of SHRINCS, and of the draft for a coin that is only a tree of doors" },
  { name: "Claus Schnorr (1943 to 2025)", known: "German mathematician and cryptographer. Known for a short signature scheme, the Schnorr signature", here: "Bitcoin uses signatures of this kind, and the revised proposal keeps them" },
  { name: "Ralph Merkle", known: "Co-inventor of public-key cryptography, and inventor of the hash trees now called Merkle trees", here: "The two doors hang on a tree of this kind" },
  { name: "Peter Shor", known: "Professor at MIT. Found the quantum algorithm of 1994 that would break RSA and elliptic-curve keys", here: "One reason to want a backup door" },
];

export const TERMS: Term[] = [
  ["Output", "A coin in Bitcoin: an amount on the public ledger, together with the lock that guards it."],
  ["Leaf", "A door of the safe: one way to open an output. The ledger shows one fingerprint that stands for all leaves."],
  ["Soft fork", "A change that only makes the rules stricter, so old software still accepts what the new rules allow."],
  ["Shor's algorithm", "A quantum method that works out the private key behind an RSA or elliptic-curve public key."],
  ["SHRINCS", "A proposed signature scheme for Bitcoin that rests on SHA-256 alone. Its signatures are small if the signer keeps count, and large if not."],
  ["One-time key", "A signing key that is safe for one message. Signing a second message with it lets others forge."],
  ["Stateful signing", "The signer has to remember which one-time keys are used up. Losing count is dangerous."],
  ["Hybrid key", "Two or more keys of different kinds that must all sign, so breaking one kind is not enough."],
  ["Cover condition", "Whatever you count on doing through the everyday door, you can also do through the backup door, alone."],
  ["Lean", "A program that checks a mathematical proof line by line."],
];

/* ---------- One door, drawn the same way in three figures ---------- */
type Look = "shut" | "open" | "barred" | "hidden";
function Door({ x, y, h, color, look }: { x: number; y: number; h: number; color: string; look: Look }) {
  const t = useGrokTheme(), w = h * 0.62, barred = look === "barred", hidden = look === "hidden";
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx={4} fill={hidden ? "none" : look === "open" ? t.bg.base : barred ? t.fill.secondary : color} stroke={barred || hidden ? t.border.strong : color} strokeWidth={2.5} strokeDasharray={hidden ? "5 5" : undefined} />
      {look === "open" && <polygon points={`0,0 ${w * 0.45},${h * 0.1} ${w * 0.45},${h * 0.9} 0,${h}`} fill={color} />}
      {(look === "shut" || barred) && <circle cx={w * 0.8} cy={h * 0.53} r={Math.max(2.5, h * 0.04)} fill={barred ? t.text.tertiary : t.bg.base} />}
      {barred && <path d={`M${-w * 0.14},${h * 0.34} L${w * 1.14},${h * 0.2} M${-w * 0.14},${h * 0.66} L${w * 1.14},${h * 0.8}`} stroke={t.text.danger} strokeWidth={h * 0.08} strokeLinecap="round" />}
    </g>
  );
}

/* ---------- A lock made of two fingerprints. The hashes are real; the keys are made-up numbers. ---------- */
const DOOR_VIEWS: { id: string; label: string; detail: string }[] = [
  { id: "ledger", label: "On the ledger", detail: "Everyone sees an amount and this one fingerprint. How many doors there are, and what opens them, stays with the owner." },
  { id: "every", label: "Everyday door", detail: "The owner shows this door's rule, a signature and the other door's fingerprint, and the lock matches. The key is on P-521, a larger curve than today's, because the authors worry about smaller ones since the news of December 2026. A large quantum computer could still break it." },
  { id: "backup", label: "Backup door", detail: "The same the other way around, and the lock matches again. This key is made from a hash function alone, which is what should hold against a quantum computer." },
  { id: "thief", label: "A thief's door", detail: "A thief shows a door with a key of their own. Its fingerprint is different, so the lock comes out wrong, and every computer refuses." },
];
const SIDES: { id: string; name: string; kind: string }[] = [
  { id: "every", name: "Everyday door", kind: "P-521" },
  { id: "backup", name: "Backup door", kind: "SHRINCS" },
  { id: "thief", name: "A thief's door", kind: "P-521" },
];
const four = (hex: string, groups: number) => (hex.slice(0, groups * 4).match(/.{4}/g) || []).join(" ");
const doorPrint = (kind: string, key: string) => sha256(`door|a signature by the ${kind} key ${key}`);
const lockOf = (a: string, b: string) => sha256(`lock|${[a, b].sort().join("|")}`);

function TwoDoors() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [view, setView] = useState("ledger");
  const [round, setRound] = useState(1);
  const k = Math.max(0, DOOR_VIEWS.findIndex(v => v.id === view)), cat = t.dataviz.categorical, tone = [cat[0], cat[2], cat[1]];
  const doors = SIDES.map((s, i) => { const key = four(sha256(`key|${round}|${s.id}`), 2); return { ...s, key, print: doorPrint(s.kind, key), color: tone[i] }; });
  const lock = lockOf(doors[0].print, doors[1].print);
  const shown = [view === "thief" ? doors[2] : doors[0], doors[1]], again = lockOf(shown[0].print, shown[1].print), same = again === lock, used = view === "backup" ? 1 : 0;
  const pw = (W - (tight ? 10 : 28)) / 2, rw = tight ? W - 6 : 470, rh = tight ? 100 : 108, py = rh + (tight ? 32 : 44), dh = tight ? 62 : 116, ph = tight ? 214 : 158, H = py + ph + 4;
  const sans = { fontFamily: t.font.family }, mono = { fontFamily: t.font.mono };
  return (
    <div ref={box}>
      <Segmented options={DOOR_VIEWS.map(v => ({ value: v.id, label: v.label }))} value={view} onChange={setView} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`The lock of a coin and its two doors. ${DOOR_VIEWS[k].detail}`}>
        {[0, 1].map(i => { const cx = i * (W - pw) + pw / 2, on = k > 0 && i === used; return <path key={i} d={`M${W / 2},${rh} V${(rh + py) / 2} H${cx} V${py}`} fill="none" stroke={on ? shown[i].color : t.border.strong} strokeWidth={on ? 4 : 2} strokeLinejoin="round" />; })}
        <rect x={(W - rw) / 2} y={3} width={rw} height={rh - 3} rx={12} fill={k === 0 ? t.fill.secondary : same ? t.fill.successSubtle : t.fill.dangerSubtle} stroke={k === 0 ? t.border.strong : same ? t.text.success : t.text.danger} strokeWidth={2} />
        <text x={W / 2} y={tight ? 23 : 27} textAnchor="middle" fontSize={13} fill={t.text.secondary} {...sans}>The lock on the ledger</text>
        <text x={W / 2} y={tight ? 45 : 53} textAnchor="middle" fontSize={tight ? 16 : 20} fontWeight={650} fill={t.text.primary} {...mono}>{four(lock, 4)}</text>
        {k === 0 ? <text x={W / 2} y={tight ? 74 : 84} textAnchor="middle" fontSize={13} fill={t.text.secondary} {...sans}>one fingerprint for both doors</text> : <>
          <text x={W / 2} y={tight ? 67 : 76} textAnchor="middle" fontSize={tight ? 12 : 13} fill={t.text.secondary} {...mono}>{`worked out: ${four(again, 4)}`}</text>
          <text x={W / 2} y={tight ? 88 : 97} textAnchor="middle" fontSize={14} fontWeight={650} fill={same ? t.text.success : t.text.danger} {...sans}>{same ? "It matches." : "No match."}</text>
        </>}
        {shown.map((d, i) => {
          const x = i * (W - pw), look: Look = k === 0 ? "hidden" : i === used ? "open" : "shut", mid = x + pw / 2, dx = tight ? mid - dh * 0.31 : x + 22, tx = tight ? mid : x + 22 + dh * 0.62 + 24;
          const lines: [string, boolean][] = look === "hidden" ? [["not on the ledger", false]] : look === "open" ? [[`shown: ${d.kind} key`, false], [d.key, true], ["and a signature", false], ["this door's fingerprint", false], [four(d.print, 3), true]] : [["rule not shown", false], ["this door's fingerprint", false], [four(d.print, 3), true]];
          return (
            <g key={i}>
              <rect x={x + 1.5} y={py} width={pw - 3} height={ph} rx={12} fill={look === "open" ? t.fill.secondary : "none"} stroke={look === "open" ? d.color : t.border.default} strokeWidth={look === "open" ? 2.5 : 1.5} />
              <Door x={dx} y={py + (tight ? 12 : 21)} h={dh} color={d.color} look={look} />
              <text x={tx} y={py + (tight ? dh + 34 : 38)} textAnchor={tight ? "middle" : "start"} fontSize={tight ? 14 : 16} fontWeight={650} fill={t.text.primary} {...sans}>{d.name}</text>
              {lines.map(([text, m], j) => <text key={j} x={tx} y={py + (tight ? dh + 55 + j * 18 : 61 + j * 20)} textAnchor={tight ? "middle" : "start"} fontSize={tight ? 12 : 14} fill={m ? t.text.primary : t.text.secondary} {...(m ? mono : sans)}>{text}</text>)}
            </g>
          );
        })}
      </svg>
      <StableCaption index={k} items={DOOR_VIEWS.map(v => <><b>{v.label}.</b> {v.detail}</>)} />
      <div style={{ marginTop: 10 }}><Button label="New keys" onClick={() => setRound(r => r + 1)} /></div>
    </div>
  );
}

/* ---------- Signatures to scale, and what is left of a block ---------- */
const SIZES: { label: string; sub: string; bytes: number; pay: number }[] = [
  { label: "Today", sub: "Schnorr signature", bytes: 64, pay: 4728 },
  { label: "Everyday door", sub: "P-521 signature", bytes: 132, pay: 3361 },
  { label: "Backup door", sub: "signer keeps count", bytes: 548, pay: 2010 },
  { label: "Backup door", sub: "no counting", bytes: 5777, pay: 321 },
];
const SIZE_VIEWS: { id: string; label: string; detail: string }[] = [
  { id: "size", label: "One signature", detail: "Each small square is 16 bytes. The large backup signature is about 90 times the size of today's. A signer that keeps count can get by with a tenth of that." },
  { id: "block", label: "Payments in a block", detail: "Now each small square is ten payments, by the note's own count. With large backup signatures only, a block holds 321 payments instead of 4,728. That is a fifteenth, not a ninetieth, and the fold below says why." },
];

/** count small squares in rows of cols. up: they stand on the line y + h; if not, they hang from y. */
function Squares({ id, x, y, h, count, cols, c, color, up }: { id: string; x: number; y: number; h: number; count: number; cols: number; c: number; color: string; up: boolean }) {
  const rows = Math.ceil(count / cols), full = Math.max(0, rows - 1), rest = count - full * cols;
  return (
    <g transform={`translate(${x} ${up ? y + h - rows * c : y})`}>
      <defs><pattern id={id} width={c} height={c} patternUnits="userSpaceOnUse"><rect x={0.75} y={0.75} width={c - 1.5} height={c - 1.5} rx={1.5} fill={color} /></pattern></defs>
      {rest > 0 && <rect y={up ? 0 : full * c} width={rest * c} height={c} fill={`url(#${id})`} />}
      {full > 0 && <rect y={up ? c : 0} width={cols * c} height={full * c} fill={`url(#${id})`} />}
    </g>
  );
}
function SizesToScale() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [view, setView] = useState("size");
  const g = useGrow(view, 900), cat = t.dataviz.categorical, tone = [t.text.tertiary, cat[0], cat[2], cat[2]], block = view === "block";
  const cell = (b: boolean) => (tight ? (b ? 8 : 12) : Math.min(11, Math.floor((W - 72) / 76))), c = cell(block), cols = tight ? Math.floor(W / c) : 19, step = (W - 19 * c) / 3, area = 25 * c;
  const countOf = (s: (typeof SIZES)[number], b: boolean) => Math.round(b ? s.pay / 10 : s.bytes / 16);
  const value = (s: (typeof SIZES)[number]) => (block ? `${num(s.pay)} payments` : `${num(s.bytes)} bytes`);
  // On a phone the four stand under each other. A signature gets larger squares there, so that both pictures are about equally tall.
  const strips = (b: boolean) => { let y = 0; const tops = SIZES.map(s => { const top = y; y += Math.ceil(countOf(s, b) / Math.floor(W / cell(b))) * cell(b) + 44; return top; }); return { tops, end: y - 16 }; };
  const { tops } = strips(block), H = tight ? Math.max(strips(true).end, strips(false).end) : area + 78;
  return (
    <div ref={box}>
      <Segmented options={SIZE_VIEWS.map(v => ({ value: v.id, label: v.label }))} value={view} onChange={setView} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`${SIZE_VIEWS[block ? 1 : 0].label}, drawn to scale: ${SIZES.map(s => `${s.label}, ${s.sub}: ${value(s)}`).join("; ")}`}>
        {!tight && <line x1={0} x2={W} y1={area + 4} y2={area + 4} stroke={t.border.default} strokeWidth={1.5} />}
        {SIZES.map((s, i) => {
          const x = tight ? 0 : i * step, y = tight ? tops[i] + 24 : 0;
          return (
            <g key={i} fontFamily={t.font.family}>
              <Squares id={`sz35-${i}`} x={x} y={y} h={area} count={Math.max(1, Math.round(countOf(s, block) * g))} cols={cols} c={c} color={tone[i]} up={!tight} />
              {tight ? <text x={0} y={tops[i] + 15} fontSize={13} fill={t.text.primary}><tspan fontWeight={650}>{value(s)}</tspan><tspan fill={t.text.secondary}>{`  ${s.label}, ${i ? s.sub.replace(" signature", "") : "Schnorr"}`}</tspan></text> : <>
                <text x={x} y={area + 27} fontSize={17} fontWeight={650} fill={t.text.primary}>{value(s)}</text>
                <text x={x} y={area + 48} fontSize={14} fontWeight={600} fill={t.text.primary}>{s.label}</text>
                <text x={x} y={area + 67} fontSize={13} fill={t.text.secondary}>{s.sub}</text>
              </>}
            </g>
          );
        })}
      </svg>
      <StableCaption index={block ? 1 : 0} items={SIZE_VIEWS.map(v => <><b>{v.label}.</b> {v.detail}</>)} />
    </div>
  );
}

/* ---------- A one-time key that really signs, and really breaks when it is used twice ---------- */
const PAIRS = ["0, 4", "1, 3", "2, 2", "3, 1", "4, 0"];
const SIGNED: { label: string; detail: string }[] = [
  { label: "Signed once", detail: "The owner has shown one box in each row, and anyone can check it. To sign another pair, one digit has to go down, and nobody has published a way to hash backwards." },
  { label: "The same digits again", detail: "That does no harm: the same digits give the same signature, and nothing new comes out." },
  { label: "Two neighbors", detail: "Luck: nothing lies between these two. A real key has 32 rows, and two signatures leave a forger plenty of room. Pick a pair that lies further apart." },
  { label: "Signed twice", detail: "Everything between the two pairs is now open to anyone. Your browser has just forged one, hashing forward from the boxes shown, and the check passes. The owner never signed it." },
];
function OneTimeKey() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [one, setOne] = useState("1");
  const [two, setTwo] = useState("no");
  const [round, setRound] = useState(1);
  const rows = useMemo(() => ["first", "second"].map(r => { const out = [sha256(`one-time|${round}|${r}`)]; while (out.length < 5) out.push(sha256(out[out.length - 1])); return out; }), [round]);
  const signed = two === "no" ? [Number(one)] : [Number(one), Number(two)];
  const digits = [signed, signed.map(d => 4 - d)], low = digits.map(d => Math.min(...d));
  const onward = (v: string, times: number) => { for (let i = 0; i < times; i++) v = sha256(v); return v; };
  // A forger holds the lowest box shown in each row, hashes forward to the digits wanted, and tests them like anyone else.
  const forgeries = PAIRS.map((_, d) => d).filter(d => !signed.includes(d) && d >= low[0] && 4 - d >= low[1]).map(d => {
    const parts = [d, 4 - d].map((to, r) => onward(rows[r][low[r]], to - low[r]));
    return { d, parts, good: parts.every((p, r) => onward(p, 4 - [d, 4 - d][r]) === rows[r][4]) };
  }).filter(f => f.good);
  const k = two === "no" ? 0 : one === two ? 1 : forgeries.length ? 3 : 2, cat = t.dataviz.categorical;
  const left = tight ? 0 : 128, gap = tight ? 7 : 26, bw = (W - left - 4 * gap) / 5, bh = tight ? 42 : 54, head = tight ? 22 : 26, rowH = bh + (tight ? 32 : 24), yOf = (r: number) => head + (tight ? 20 : 0) + r * rowH;
  const digitsShown = Math.min(8, Math.floor((bw - 4) / 7.3)), yEnd = yOf(1) + bh + (tight ? 34 : 34), H = yEnd + (tight ? 46 : 50);
  const sans = { fontFamily: t.font.family }, xOf = (i: number) => left + i * (bw + gap);
  return (
    <div ref={box}>
      <div style={{ display: "flex", gap: "10px 28px", flexWrap: "wrap" }}>
        <div><div style={{ ...t.font.label, color: t.text.secondary, marginBottom: 4 }}>The owner signs</div><Segmented options={PAIRS.map((p, i) => ({ value: String(i), label: p }))} value={one} onChange={setOne} /></div>
        <div><div style={{ ...t.font.label, color: t.text.secondary, marginBottom: 4 }}>and again, with the same key</div><Segmented options={[{ value: "no", label: "not yet" }, ...PAIRS.map((p, i) => ({ value: String(i), label: p }))]} value={two} onChange={setTwo} /></div>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Two rows of five boxes, each the hash of the one before. Signed so far: ${signed.map(d => PAIRS[d]).join(" and ")}. Forged: ${forgeries.map(f => PAIRS[f.d]).join(" and ") || "nothing"}.`}>
        {PAIRS.map((_, j) => <text key={j} x={xOf(j) + bw / 2} y={tight ? 14 : 17} textAnchor="middle" fontSize={13} fontWeight={600} fill={t.text.secondary} {...sans}>{tight ? j : `box ${j}`}</text>)}
        {rows.map((row, r) => (
          <g key={r}>
            <text x={0} y={tight ? yOf(r) - 6 : yOf(r) + bh / 2 + 5} fontSize={tight ? 12.5 : 14} fontWeight={600} fill={t.text.primary} {...sans}>{r ? "Second digit" : "First digit"}</text>
            {row.map((v, j) => {
              const out = digits[r].includes(j), reach = !out && j > low[r] && j < 4, end = j === 4 && !out, open = j >= low[r];
              return (
                <g key={j}>
                  {j > 0 && <path d={`M${xOf(j) - gap + 2},${yOf(r) + bh / 2} h${gap - 5} m-4,-4 l4,4 l-4,4`} fill="none" stroke={open && j > low[r] ? cat[1] : t.border.strong} strokeWidth={2} />}
                  <rect x={xOf(j)} y={yOf(r)} width={bw} height={bh} rx={8} fill={out ? cat[1] : reach ? t.fill.warningSubtle : end ? t.fill.successSubtle : t.fill.secondary} stroke={out || reach ? cat[1] : end ? t.text.success : t.border.default} strokeWidth={1.75} strokeDasharray={reach ? "4 3" : undefined} />
                  <text x={xOf(j) + bw / 2} y={yOf(r) + bh / 2 + (tight ? 4 : 5)} textAnchor="middle" fontSize={open || end ? (tight ? 12 : 13) : 12} fontFamily={open || end ? t.font.mono : t.font.family} fill={out ? "#0D0D0D" : open || end ? t.text.primary : t.text.tertiary}>{open || end ? v.slice(0, digitsShown) : "secret"}</text>
                </g>
              );
            })}
          </g>
        ))}
        <text x={0} y={tight ? yEnd - 8 : yEnd + 23} fontSize={tight ? 12.5 : 14} fontWeight={600} fill={t.text.primary} {...sans}>Can others sign?</text>
        {PAIRS.map((p, d) => {
          const mine = signed.includes(d), forged = forgeries.some(f => f.d === d);
          return (
            <g key={d}>
              <rect x={xOf(d)} y={yEnd} width={bw} height={tight ? 42 : 44} rx={8} fill={mine ? cat[0] : forged ? t.fill.dangerSubtle : "none"} stroke={mine ? cat[0] : forged ? t.text.danger : t.border.default} strokeWidth={forged ? 2.5 : 1.5} />
              <text x={xOf(d) + bw / 2} y={yEnd + 18} textAnchor="middle" fontSize={14} fontWeight={650} fill={mine ? "#FFFFFF" : t.text.primary} {...sans}>{p}</text>
              <text x={xOf(d) + bw / 2} y={yEnd + 34} textAnchor="middle" fontSize={12} fill={mine ? "#FFFFFF" : forged ? t.text.danger : t.text.secondary} {...sans}>{mine ? "signed" : forged ? (tight ? "yes" : "yes, forged") : "no"}</text>
            </g>
          );
        })}
      </svg>
      <Legend items={[{ color: cat[1], text: "shown in a signature, so anyone can hash on to the dashed boxes" }, { color: t.text.success, text: "public from the start" }]} />
      <div style={{ fontFamily: t.font.mono, fontSize: 13, lineHeight: "20px", color: forgeries.length ? t.text.primary : t.text.secondary, marginTop: 10, minHeight: 40, wordBreak: "break-word" }}>
        {forgeries.length ? `Forged for ${PAIRS[forgeries[0].d]}: ${forgeries[0].parts.map(p => p.slice(0, 8)).join(" and ")}. The check says yes.` : "Nothing is forged so far."}
      </div>
      <StableCaption index={k} items={SIGNED.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
      <div style={{ marginTop: 10 }}><Button label="New one-time key" onClick={() => setRound(r => r + 1)} /></div>
    </div>
  );
}

/* ---------- Before and after the everyday doors close ---------- */
const COINS: { name: string; doors: ("old" | "every" | "backup")[]; before: string; after: string; weight: [number, number] }[] = [
  { name: "A coin of today", doors: ["old"], before: "opens", after: "opens, maybe for a thief", weight: [230, 230] },
  { name: "Everyday and backup", doors: ["every", "backup"], before: "opens, everyday door", after: "opens, backup door", weight: [402, 6031] },
  { name: "Everyday door only", doors: ["every"], before: "opens, everyday door", after: "frozen", weight: [370, 0] },
];
const CLOSING: { id: string; label: string; detail: string }[] = [
  { id: "open", label: "Everyday doors open", detail: "Owners use the everyday door because it is light. The weight is the room that opening the coin takes in a block. From outside, nobody can tell which of the new coins have a backup door." },
  { id: "closed", label: "Everyday doors closed", detail: "The coin with a backup door still opens, but with the large signature that takes 15 times the room. The coin without one is frozen. The rule leaves coins of today alone. They still open, but now a thief may open them as well." },
];
function ClosingDoors() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [view, setView] = useState("open");
  const g = useGrow(view, 900), shut = view === "closed", k = shut ? 1 : 0, cat = t.dataviz.categorical;
  const hue = { old: t.text.tertiary, every: cat[0], backup: cat[2] }, sans = { fontFamily: t.font.family };
  const col = tight ? W : (W - 40) / 3, sw = tight ? 104 : 178, sh = tight ? 84 : 138, dh = tight ? 58 : 96, rowH = tight ? 134 : 0, H = tight ? 3 * rowH - 6 : 262;
  return (
    <div ref={box}>
      <Segmented options={CLOSING.map(v => ({ value: v.id, label: v.label }))} value={view} onChange={setView} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Three coins. ${COINS.map(c => `${c.name}: ${shut ? c.after : c.before}`).join("; ")}`}>
        {COINS.map((c, i) => {
          const x = tight ? 0 : i * (col + 20), y = tight ? i * rowH : 0, frozen = shut && c.weight[1] === 0, dw = dh * 0.62, room = (sw - c.doors.length * dw) / (c.doors.length + 1);
          const now = c.weight[k], from = c.weight[1 - k], bar = Math.max(now ? 2 : 0, ((from + (now - from) * g) / 6031) * (col - 4)), tx = tight ? sw + 14 : x, ty = tight ? y + 24 : sh + 28;
          return (
            <g key={c.name}>
              <rect x={x + 2} y={y + 2} width={sw} height={sh} rx={14} fill={frozen ? t.fill.dangerSubtle : t.fill.secondary} stroke={frozen ? t.text.danger : t.border.strong} strokeWidth={frozen ? 3 : 2} />
              {c.doors.map((d, j) => <Door key={d} x={x + 2 + room + j * (dw + room)} y={y + 2 + (sh - dh) / 2} h={dh} color={hue[d]} look={d === "every" && shut ? "barred" : d === "backup" && !shut ? "shut" : "open"} />)}
              <text x={tx} y={ty} fontSize={tight ? 14 : 15.5} fontWeight={650} fill={t.text.primary} {...sans}>{c.name}</text>
              <text x={tx} y={ty + (tight ? 20 : 22)} fontSize={tight ? 13 : 14} fontWeight={frozen ? 650 : 400} fill={frozen ? t.text.danger : t.text.secondary} {...sans}>{shut ? c.after : c.before}</text>
              {now > 0 && <text x={tx} y={ty + (tight ? 40 : 44)} fontSize={13} fill={t.text.secondary} {...sans}>{`weight ${num(now)}`}</text>}
              <rect x={x + 2} y={tight ? y + sh + 12 : sh + 86} width={col - 4} height={tight ? 12 : 16} rx={4} fill="none" stroke={t.border.default} />
              <rect x={x + 2} y={tight ? y + sh + 12 : sh + 86} width={bar} height={tight ? 12 : 16} rx={Math.min(4, bar / 2)} fill={shut && c.doors.includes("backup") ? hue.backup : hue[c.doors[0]]} />
            </g>
          );
        })}
      </svg>
      <StableCaption index={k} items={CLOSING.map(v => <><b>{v.label}.</b> {v.detail}</>)} />
    </div>
  );
}

/* ---------- Alice and Bob: one coin, two signatures ---------- */
const EXIT: { label: string; detail: string }[] = [
  { label: "A safe for two", detail: "Each door asks for two signatures, Alice's and Bob's. So neither of them can run off with the money." },
  { label: "Bob signs an exit", detail: "Before Alice pays in, Bob signs a payment that gives her share back. She keeps it in a drawer. To use it, she adds her own signature." },
  { label: "Alice pays in", detail: "Now her money is in the safe. The two can pay each other by signing a fresh exit with new shares each time, without touching the ledger." },
  { label: "The everyday doors close", detail: "Curves have failed, and the new rule shuts every everyday door. The backup door still opens for two signatures." },
  { label: "Bob is gone", detail: "Bob does not answer any more. Alice can sign for the backup door herself, but that is only one signature of two." },
];
const ENDINGS: { id: string; choice: string; label: string; detail: string }[] = [
  { id: "one", choice: "Bob signs for the everyday door", label: "Alice is stuck", detail: "Bob's signature fits only the closed door. Alice has a backup key of her own, and it does not help her. The money stays where it is until Bob signs again." },
  { id: "both", choice: "Bob signs for both doors", label: "Alice gets out alone", detail: "Bob signed the exit for the backup door as well. Alice adds her own signature and has her share back, without asking anyone." },
];
function SafeForTwo() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(EXIT.length + 1, 6);
  const [plan, setPlan] = useState("one");
  const both = plan === "both", last = k === EXIT.length, out = last && both, cat = t.dataviz.categorical, sans = { fontFamily: t.font.family };
  const story = [...EXIT, ENDINGS[both ? 1 : 0]];
  const pw = tight ? 92 : 150, ph = tight ? 40 : 58, py = tight ? 6 : 84, sw = tight ? Math.min(250, W - 8) : 300, sh = tight ? 178 : 208, sx = (W - sw) / 2, sy = tight ? 128 : 16, dh = tight ? 92 : 118, dw = dh * 0.62, dy = sy + (tight ? 50 : 52), H = sy + sh + 6;
  const doorX = [sx + (tight ? 22 : 28), sx + sw - (tight ? 22 : 28) - dw];
  const slipW = tight ? 92 : 150, slipH = tight ? 24 : 30, slips = both ? [0, 1] : [0];
  const home = (i: number) => (tight ? { x: 2, y: 56 + i * 30 } : { x: 2, y: 156 + i * 38 }), used = out ? 1 : -1;
  const person = (x: number, name: string, gone: boolean) => (
    <g opacity={gone ? 0.35 : 1} style={{ transition: "opacity .5s" }}>
      <rect x={x} y={py} width={pw} height={ph} rx={10} fill={t.fill.secondary} stroke={t.border.strong} strokeWidth={2} strokeDasharray={gone ? "5 5" : undefined} />
      <text x={x + pw / 2} y={py + ph / 2 + 5} textAnchor="middle" fontSize={tight ? 14 : 16} fontWeight={650} fill={t.text.primary} {...sans}>{gone ? `${name}, gone` : name}</text>
    </g>
  );
  const coin = k < 2 || out ? { x: tight ? 111 : 178, y: py + ph / 2 } : { x: W / 2, y: sy + 26 };
  return (
    <div ref={box}>
      <Segmented options={ENDINGS.map(e => ({ value: e.id, label: e.choice }))} value={plan} onChange={setPlan} />
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Alice, Bob and their shared safe. ${story[k].label}. ${story[k].detail}`}>
        <rect x={sx} y={sy} width={sw} height={sh} rx={16} fill={last && !both ? t.fill.dangerSubtle : t.fill.secondary} stroke={last ? (both ? t.text.success : t.text.danger) : t.border.strong} strokeWidth={last ? 3 : 2} />
        {[0, 1].map(d => {
          const bobSigned = k >= 1 && slips.includes(d), aliceSigned = last && d === 1, cx = d === 0 ? doorX[0] + dw + (tight ? 24 : 31) : doorX[1] - (tight ? 24 : 31);
          return (
            <g key={d}>
              <Door x={doorX[d]} y={dy} h={dh} color={d ? cat[2] : cat[0]} look={d === 0 && k >= 3 ? "barred" : d === 1 && out ? "open" : "shut"} />
              {[["A", aliceSigned], ["B", bobSigned]].map(([who, yes], j) => (
                <g key={String(who)}>
                  <circle cx={cx} cy={dy + dh * (j ? 0.68 : 0.32)} r={tight ? 11 : 14} fill={yes ? t.text.success : t.bg.base} stroke={yes ? t.text.success : t.border.strong} strokeWidth={2} strokeDasharray={yes ? undefined : "3 3"} style={{ transition: "fill .4s" }} />
                  <text x={cx} y={dy + dh * (j ? 0.68 : 0.32) + 4.5} textAnchor="middle" fontSize={13} fontWeight={650} fill={yes ? t.bg.base : t.text.secondary} {...sans}>{who}</text>
                </g>
              ))}
              <text x={doorX[d] + dw / 2} y={dy + dh + (tight ? 18 : 22)} textAnchor="middle" fontSize={13} fill={t.text.secondary} {...sans}>{d ? "backup" : "everyday"}</text>
            </g>
          );
        })}
        {person(2, "Alice", false)}
        {person(W - pw - 2, "Bob", k >= 4)}
        {slips.map(i => {
          const at = k < 1 ? { x: W - slipW - 2, y: home(i).y } : i === used ? { x: sx + sw - slipW - 12, y: sy + 13 } : home(i);
          return (
            <g key={i} opacity={k < 1 ? 0 : 1} style={{ transform: `translate(${at.x}px, ${at.y}px)`, transition: "transform .9s, opacity .5s" }}>
              <rect width={slipW} height={slipH} rx={5} fill={t.bg.elevated} stroke={i ? cat[2] : cat[0]} strokeWidth={2.5} />
              <text x={slipW / 2} y={slipH / 2 + 4.5} textAnchor="middle" fontSize={tight ? 12 : 13} fill={t.text.primary} {...sans}>{`exit, ${i ? "backup" : "everyday"}`}</text>
            </g>
          );
        })}
        <g style={{ transform: `translate(${coin.x}px, ${coin.y}px)`, transition: "transform .9s" }}>
          <circle r={tight ? 11 : 15} fill={cat[1]} stroke={t.bg.base} strokeWidth={2} /><circle r={tight ? 6 : 9} fill="none" stroke="#0D0D0D" strokeWidth={1.5} />
        </g>
      </svg>
      <Legend items={[{ color: cat[1], text: "Alice's share" }, { color: t.text.success, text: "A or B filled in: that person's signature for the door beside it exists" }]} />
      {bar}
      <StableCaption index={k} items={story.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

const P = "#/page/";

export default function BitcoinLocks() {
  return (
    <Page title="Notes 14 · Changing the locks on Bitcoin" width="wide" summary="How Bitcoin could get coins with a backup lock in case elliptic curves fail, and what has to go right when the everyday lock is given up. It is a proposal, and nothing in it is in use. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>Coins in Bitcoin are locked to elliptic-curve keys, which many certificates have too. A large quantum computer could work out such a private key from the public one. And in December 2026, US agencies said that new discoveries affect some cryptography in use, without naming it (CS 18).</Text>
        <Text>Days later, ten developers proposed a new lock with two doors: a light one for every day, and a backup made from a hash function alone. If curves ever fail, the everyday doors could be closed, and the backups would still open.</Text>
        <Text>Note 11 asks what has to go right for that. Its answer: one owner needs a backup door that works, and two people who share a coin need more than that. All of this is a proposal, and its authors have already changed it: the current version builds in no closing, and the backup door is optional.</Text>
        <Text>The question behind it stays: how does a network replace its cryptography when nobody can do it for the others? A certificate authority can issue you a new certificate. A coin only moves when its owner signs.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Coin (output)", "An amount on Bitcoin's public ledger, together with the lock that guards it. Whoever opens the lock can spend the amount."],
            ["Door (leaf)", "One way to open the lock. There can be several, and opening one is enough. The technical word is leaf; this page says door."],
            ["Soft fork", "A change that only makes the rules stricter. Computers with old software still accept everything that the new rules allow."],
            ["Stateful", "Said of a signer that has to remember how many signatures it has made. If it loses count, others may be able to forge."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Hash functions, key pairs and signatures: CS 1.",
              "What a quantum computer threatens, and the new standards: CS 18.",
              "Hash trees, and signatures that have to keep count: CS 21.",
            ]} />
            <Fold title="Edge case: what this page leaves out" level={3}>
              <Text>Prices, markets and advice.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A safe with two doors">
        <Text>In the first version of the proposal, a coin of the new kind is a safe with two doors, and either one opens it. Unlike a real safe, this one does not show its doors. The ledger holds a single fingerprint that stands for both.</Text>
        <Text>To spend, you show one door, sign for it, and add the fingerprint of the other. Every computer that checks payments works out the lock again and compares. Pick a door and see what the others get to see.</Text>
        <TwoDoors />
        <Fold title="How it works" hint="a hash tree with two leaves">
          <BulletList items={[
            "Each door is a short rule, such as: a valid signature by this key. The hash of the rule is the door's fingerprint.",
            "The lock is the hash of the two fingerprints together. That is a hash tree with two leaves (CS 21).",
            "Your browser computes these with real SHA-256. The keys are made-up numbers, and no signature is made or checked in this toy.",
            "A backup door that you never use adds one fingerprint of 32 bytes to a spend. That is all the room it takes until you need it.",
          ]} />
          <Fold title="Technical detail" level={2} hint="today's locks and the proposed one">
            <Table columns={["", "Bitcoin today", "The proposal"]} rows={[
              ["Curve", "secp256k1, 256 bits", "P-521 for the everyday door, alone or together with secp256k1"],
              ["Hash-based signature", "None built in", "SHRINCS for the backup door, alone or together with curve keys"],
              ["Status", "In use: ECDSA and Schnorr signatures", "Not in use. The kind of coin it builds on is itself only a draft (BIP 360)"],
            ]} />
            <Text>"Together" means a hybrid key: every part has to sign. That guards against a mistake in one part, such as new SHRINCS code that leaks its secret.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "An attacker needs the public key first. Many coins of today show it only when they are spent. The newest kind (Taproot) and the oldest kind show it all the time.",
                "The backup door works from the first day. A hacked computer could put its own key there. If your signing device checks only the everyday door, the thief can take the coin at any time.",
                "If all your coins have the same backup door, each spend shows the same fingerprint, and anyone can tell that the coins belong together. A secret random value in each door prevents that.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The backup door is heavy">
        <Text>Why not use the backup door every day? Because its signatures are large, and a block, one page of the ledger, has only so much room.</Text>
        <Text>The backup scheme, SHRINCS, can sign in two ways, with a large signature or a small one. The small one has a catch, which the next section shows.</Text>
        <SizesToScale />
        <Fold title="How it works" hint="where the numbers come from">
          <Table columns={["Signature", "Size", "Payments in a block"]} rows={[
            ["Schnorr, used today", "64 bytes", "4,728"],
            ["P-521, everyday door", "132 bytes in the note, 131 in the revised proposal", "3,361"],
            ["SHRINCS, signer keeps count", "548 bytes at best", "2,010"],
            ["SHRINCS, no counting", "5,777 bytes", "321"],
          ]} />
          <Text>The payment counts are the note's own sums, for blocks full of payments that spend two coins and make two new ones. SHRINCS is short for "Shrunken SPHINCS". It comes from the same family as the standard SLH-DSA (CS 18), and it rests on SHA-256 alone, which Bitcoin already depends on.</Text>
          <Fold title="Technical detail" level={2} hint="why 90 times the size is not 90 times the cost">
            <Text>The large signature is 90 times the size, yet a block still holds a fifteenth of the payments, not a ninetieth. There are two reasons. A payment is more than its signatures. And in the newer kinds of coin, Bitcoin counts a signature byte as a quarter of an ordinary one.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "People on a developer forum weighed real payments of 2026 again. With large backup signatures, about 8% of them would still fit. The note's example gives 7%.",
                "The small version of the standard, SLH-DSA-SHA2-128s, is larger still: 7,856 bytes.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A small signature needs a signer that counts">
        <Text>The large signature needs no memory. The small one uses up a one-time key each time, so the signer has to keep count. Here is a toy one-time key made of real SHA-256 hashes. Its message is two digits that add up to 4. In a real key, the digits come from the fingerprint of the message.</Text>
        <Text>What goes wrong if a wallet loses count and uses the same key twice? Pick a second pair and see.</Text>
        <OneTimeKey />
        <Fold title="How it works" hint="two rows of hashes">
          <BulletList items={[
            "Each row starts with a secret. Every box is the SHA-256 of the box before it, and only the last one is public.",
            "To sign 1, 3 the owner shows box 1 of the first row and box 3 of the second. Anyone can hash on to the last boxes and compare.",
            "Hashing forward makes a digit larger. The sum is fixed, so the other digit would have to get smaller, and that means hashing backwards.",
          ]} />
          <Fold title="Technical detail" level={2} hint="the real key">
            <Text>A real one-time key, behind a small SHRINCS signature, has 32 rows of 16 boxes, and its digits add up to 240. Many such keys hang on one hash tree, so one public key covers them all (CS 21). The note finds that after two messages with one of them, about 2³⁹ hashes are typically enough to forge. At a billion hashes a second, that takes nine minutes.</Text>
            <Fold title="Edge cases" level={3} hint="how a signer loses count">
              <BulletList items={[
                "A wallet is restored from an old copy, and starts at the old number.",
                "Two devices hold the same key, and each keeps its own count.",
                "A device sends a signature and fails before it has stored the new number.",
                "A restored wallet is therefore meant to use the large signatures only. The note expects most backup doors to do so from the start.",
                "The checker can fail as well. If it forgets to add up the digits, anyone can forge, and the note found that the tests in the specification would not notice.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Closing the everyday doors">
        <Text>Suppose that elliptic curves fail one day. Then thieves could open the everyday doors too. With the first version of the proposal, Bitcoin could then add one rule: everyday doors no longer open. Switch the rule on and see what happens to three coins.</Text>
        <ClosingDoors />
        <Fold title="How it works" hint="one rule for whole doors">
          <Text>The new rule would be a soft fork, because it only forbids something. It closes whole doors, so no computer has to guess what the rule behind a door was meant to do. A single owner does not have to hurry: the extra weight is only paid at the next spend. The proposal covers new coins only, and its authors take no position on the old ones.</Text>
          <Fold title="The alarm in the first version" level={2} hint="the Tripwire">
            <Text>Nobody can check from outside whether a wallet made a backup door. So the first version had an alarm, the Tripwire: a public key made by hashing, so that nobody knows its private key. A valid signature under that key would mean that the curve is broken, and it would close every everyday door. The authors meant it as a push to make backup doors, not as a defense.</Text>
            <Fold title="Edge case: a way around it" level={3}>
              <Text>A wallet could build a backup door from two keys, SHRINCS and P-521, and publish the SHRINCS secret. The door never closes, yet it still rests on the curve alone. The note credits the idea to Luke Childs. It shows that the rules cannot forbid it as long as a backup door may be built from two keys, because a secret published on purpose looks the same as one that leaked.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Two people need more than a backup door">
        <Text>Alice and Bob share a coin that opens only when both sign. For the day that Bob disappears, Alice has an exit: a payment, signed by Bob in advance, that gives her share back. But a signature fits only the door it was made for.</Text>
        <Text>Is a backup door enough to get her out alone? Choose what Bob signs, then follow the story.</Text>
        <SafeForTwo />
        <Fold title="How it works" hint="the cover condition">
          <Text>The note turns this into a rule and calls it the cover condition. Whatever you count on doing through the everyday door, you can also do through the backup door, and three things have to hold:</Text>
          <BulletList items={[
            "The same payment. Then everything else that builds on it stays valid.",
            "Alone. You need nobody's help at that moment, because the others signed in advance.",
            "Nothing extra. The way through the backup door gives nobody else a new way to spend.",
          ]} />
          <Fold title="Technical detail" level={2} hint="deadlines need time to spare">
            <Text>Some payments have a deadline. If the everyday door closes while such a payment is waiting, you have to send it again through the backup door, and the waiting starts over. So every deadline needs that much time to spare. Or the closing has to be announced long enough before, and the network must not let a rival payment push yours aside.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Some contracts sign everything in advance and then delete their keys. If they signed for the everyday door only, closing it freezes them for good.",
                "Large groups are an open problem. On a curve a whole group can sign as one key, and nobody has a practical way to do that with SHRINCS yet.",
                "To use an old exit is to cheat, and a penalty deters it. The penalty has to work through the backup door as well.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the note adds">
        <Text>The first version of the proposal counted on this: with a backup door in every coin, the everyday doors can be closed without taking anyone's money. The note checks that. For a single owner it holds, apart from higher fees. For a shared coin it can fail. The note proves a condition under which it holds: the cover condition, with enough time.</Text>
        <Trust one>Lean, a program that goes through mathematics line by line, has checked the proof. It takes for granted that nobody can forge a signature, that the network follows certain rules, and that no block is replaced later. A payment channel, like the safe of Alice and Bob, was only tested, on every run of a small model. No proof covers any code. We found no expert review up to 23 December 2026.</Trust>
        <Fold title="When closing the doors costs only fees" hint="note 11">
          <Text>If you meet the cover condition in a contract, closing the everyday doors costs you no more than fees. Time is part of the bargain: deadlines with room to spare, or an announcement in good time.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Closing a door only takes choices away. So the proof compares two worlds: in one the everyday doors close, and in the other they never do. If you can always answer through the backup door, with the same payments and in time, then everything that happens in the first world could also have happened in the second. So what the contract promises while the doors stay open still holds when they close.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It does not judge the current version. The note covers the design of 7 December. The revised version of 17 December has no alarm, builds in no closing, and makes the backup door optional. It also has only one kind of door, so there is no simple rule that closes the everyday ones.",
                "It does not say that SHRINCS is ready. The authors of SHRINCS call their code and its cryptography experimental.",
                "It does not say when, or whether, elliptic curves will fail.",
                "An outside audit, made with AI help, ran the Lean proofs again and confirmed them. Its caution: the proof is about every way in which such a contract can go on. It does not show that the contract can go on at all. The audit then added a proof of its own: in one small example, with a working backup and enough time, it does go on.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(11)]} />
        </Fold>
        <Text>The proposal and the note are about Bitcoin only. What the news behind them means for certificates is in CS 18.</Text>
      </Section>

      <Section heading="Who is who">
        <Text>Some of the proposal's authors, and people whose ideas they build on.</Text>
        <People people={PEOPLE} />
        <Fold title="Ten days, then a new name" hint="7 to 17 December 2026">
          <Text>On 2 December US agencies said that AI companies had reported discoveries that affect some cryptography in use. They named no algorithm and saw no immediate, widespread threat, but asked for a faster move to post-quantum cryptography (CS 18). On 5 December Anthropic and OpenAI said that those discoveries were theirs. Anthropic also publishes the notes. Two days later Antoine Poinsot posted the proposal on a public forum, as an answer to that news.</Text>
          <Fold title="And then the push-back" level={2}>
            <Text>The authors report "a lot of push-back" on a design with the closing built in. On 17 December Pieter Wuille posted a new version for the group, without the closing and without the alarm. A change like this needs broad agreement, the post explains. The new name is Waystone: a stone by the road that shows the way, and how far you have come.</Text>
          </Fold>
        </Fold>
        <Fold title="The hash breaker who builds on a hash" hint="Ethan Heilman">
          <Text>Ethan Heilman has broken two hash functions. In 2009 it was Spectral Hash, a candidate in the contest that led to SHA-3. In 2017 it was Curl-P, which the payment network IOTA used. Today Heilman is one of the six authors of the SHRINCS draft, and SHRINCS rests on a single hash function, SHA-256.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Coins in Bitcoin are locked with elliptic-curve keys, and a large quantum computer could open those locks.",
          "Ten developers proposed a safe with two doors: a light one for every day, and a heavy one, made from a hash function, as a backup.",
          "If curves fail, the everyday doors could be closed. A single owner with a working backup door would still get in.",
          "The note shows what is missing when two people share a coin: whatever Bob signed for one door, he has to sign for the other door too.",
          "It is a proposal. Bitcoin does not use it, and the revised version no longer builds in the closing of doors.",
          "The idea is worth keeping for any system: a backup has to cover every promise you rely on, not only your own key.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (hashes, fingerprints for data)", href: "#/lesson/1?s=hashes-fingerprints-for-data" },
          { title: "CS 18 · Post-quantum cryptography (the threat and the new algorithms)", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "CS 21 · Stateful hash-based signatures: LMS and XMSS", href: "#/lesson/21?s=stateful-hash-based-signatures-lms-and-xmss" },
          { title: "Notes 12 · What a quantum computer can and cannot speed up", href: "#/lesson/33" },
        ]} />
        <Fold title="Sources" hint="the note, the proposal and the people">
          <LinkCards links={[
            noteCard(11),
            { title: "Design for a Bitcoin cryptography upgrade (the proposal, 7 December 2026)", site: "Delving Bitcoin", href: "https://delvingbitcoin.org/t/design-for-a-bitcoin-cryptography-upgrade/3338" },
            { title: "Waystone (the revised proposal, 17 December 2026)", site: "Delving Bitcoin", href: "https://delvingbitcoin.org/t/waystone-bitcoin-cryptography-upgrade-proposal/3789" },
            { title: "A reader's map to the note, with measured block space", site: "Delving Bitcoin", href: "https://delvingbitcoin.org/t/anthropics-note-on-the-december-7-design-a-readers-map-with-measured-block-space-data/3972" },
            { title: "SHRINCS: the draft specification that the note used", site: "GitHub", href: "https://github.com/SHRINCS/shrincs-bip/blob/9a04e765197b8699ba694a9e4be7e29d257aae34/SHRINCS.md" },
            { title: "SHRINCS, the first full description (Jonas Nick, December 2025)", site: "Delving Bitcoin", href: "https://delvingbitcoin.org/t/shrincs-324-byte-stateful-post-quantum-signatures-with-static-backups/2158" },
            { title: "BIP 340: Schnorr signatures, in use", site: "Bitcoin proposals", href: "https://github.com/bitcoin/bips/blob/master/bip-0340.mediawiki" },
            { title: "BIP 360: a coin that is only a tree of doors, draft", site: "Bitcoin proposals", href: "https://github.com/bitcoin/bips/blob/master/bip-0360.mediawiki" },
            { title: "BIP 123: what a soft fork is", site: "Bitcoin proposals", href: "https://github.com/bitcoin/bips/blob/master/bip-0123.mediawiki" },
            { title: "BIP 141: how a block counts signature bytes", site: "Bitcoin proposals", href: "https://github.com/bitcoin/bips/blob/master/bip-0141.mediawiki" },
            { title: "The official list of proposals, with their authors", site: "Bitcoin proposals", href: "https://github.com/bitcoin/bips" },
            { title: "An outside audit of the notes, made with AI help", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit" },
            { title: "NSA on moving to post-quantum cryptography, 2 December 2026", site: "NSA", href: "https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/" },
            { title: "Joint statement on recent advances in cryptography, 5 December 2026", site: "Anthropic and OpenAI", href: "https://www.anthropic.com/news/joint-statement-cryptography" },
            { title: "Antoine Poinsot", site: "own page", href: "https://antoinep.com/" },
            { title: "Pieter Wuille and the team", site: "Chaincode Labs", href: "https://chaincode.com/team" },
            { title: "Jonas Nick", site: "own page", href: "https://nickler.ninja/" },
            { title: "Ethan Heilman", site: "own page", href: "https://www.ethanheilman.com/" },
            { title: "Claus P. Schnorr", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Claus_P._Schnorr" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
