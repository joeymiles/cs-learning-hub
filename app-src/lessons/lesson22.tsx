// Lesson 22 in the code; Notes 1 on screen. What the collection crypto-notes is, and how to weigh what it says. The
// counts were made in the repository at the commit named in shell/notelist.ts.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, NumberedList, LinkCards, useGrokTheme, useState, Fold } from "../kit";
import { Legend, People, Trust, num, useRoom, useSteps } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { FOLDERS } from "../shell/notefolders";
import { NOTES, NOTES_BEHIND, NOTES_COMMIT, NOTES_REPO, SOURCE_CARD, noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Leonardo de Moura", known: "Creator of Lean. Works at Amazon Web Services and leads the design of Lean at a nonprofit", here: "Made the program that checks the proofs of the notes" },
  { name: "Thanin Quartz", known: "Works in applied mathematics at the University of Waterloo", here: "First author of the paper on 2 × 2 tables of numbers, seven weeks before note 191" },
  { name: "David Turturean", known: "Researcher at the company Physical Superintelligence. Led the first proof of the Aaronson-Ambainis conjecture, in 2026", here: "Proved the guess about quantum computers more than six weeks before note 140 came out" },
  { name: "Daniel Weis", known: "Showed in November 2026 that a preprint from OpenAI gives new limits for logic circuits", here: "Published a result of the same form as note 139 four weeks earlier" },
  { name: "Joseph MacManus", known: "Mathematician at the University of Bristol", here: "With Vladimir Vankov, had the main result of note 189 eight days earlier" },
];

export const TERMS: Term[] = [
  ["Formal proof", "A proof written out in such detail that a program can check every step."],
  ["Lean", "A program that checks a mathematical proof line by line."],
  ["Statement", "The exact sentence that a proof proves. A program cannot tell whether it is the sentence you wanted."],
  ["Axiom", "A basic rule that a proof may use without proving it. Lean has three standard ones."],
  ["Assumption", "What a proof takes for granted, such as that a certain problem is hard."],
  ["Best attack known", "The fastest way to break something that anyone has published. A faster one may still be found."],
  ["Peer review", "Experts read a paper and look for mistakes before a journal or a conference accepts it."],
  ["As is", "Handed over without a promise that it works or is right."],
];

/* ---------- The collection: one square for each folder ---------- */
const GROUPS: { label: string; from: number; to: number; extra?: number[]; detail: string }[] = [
  { label: "Engineering projects", from: 1, to: 16, detail: "Sixteen larger pieces of work, nearly all with real programs: faster or checked code, signing in a group, tools for passwords and lotteries, and studies of designs for Bitcoin and Zcash." },
  { label: "What public-key encryption needs", from: 18, to: 93, detail: "Where does public-key encryption come from? These notes look for new foundations, work out what they cost, and count which ones have cracked." },
  { label: "The standard tools of cryptography", from: 94, to: 138, detail: "Hash functions, ciphers and shared secrets are in daily use. These notes ask how much about them can be proved." },
  { label: "What is hard to compute, and what is not", from: 139, to: 221, detail: "Less about security, more about what lies under it: which questions need a lot of work, and which ones no program can answer at all." },
  { label: "About the collection itself", from: 0, to: 0, extra: [17, 222], detail: "A second copy of the front page, an index of the 204 theory notes, and a comparison of the security definitions in nine engineering projects with those of another project." },
];
const cellsOf = (g: { from: number; to: number; extra?: number[] }) => [...Array.from({ length: g.to - g.from + 1 }, (_, i) => g.from + i), ...(g.extra || [])];
const USED = Object.keys(NOTES).map(Number).sort((a, b) => a - b);
const lessonOf = (k: number) => Number(Object.keys(NOTES_BEHIND).find(n => NOTES_BEHIND[Number(n)].includes(k)) || 0);

function CollectionMap() {
  const t = useGrokTheme();
  const { box, w: W, tight } = useRoom();
  const [k, setK] = useState(94);
  const cols = tight ? Math.floor(W / 26) : 38, c = W / cols, cat = t.dataviz.categorical;
  let y = 0;
  const blocks = GROUPS.map(g => { const cells = cellsOf(g), top = y + 24; y = top + Math.ceil(cells.length / cols) * c + 12; return { g, cells, top }; });
  const at = GROUPS.findIndex(g => cellsOf(g).includes(k)), lesson = lessonOf(k), [folder, title] = FOLDERS[k];
  const move = (by: number) => { const i = USED.indexOf(k), near = USED.findIndex(u => u > k); setK(USED[i >= 0 ? (i + by + USED.length) % USED.length : by > 0 ? Math.max(0, near) : (near > 0 ? near : USED.length) - 1]); };
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${y}`} width="100%" style={{ display: "block" }} role="img" aria-label="223 squares, one for each folder of the collection, in five groups. The 40 notes that these lessons explain are filled in.">
        {blocks.map(({ g, cells, top }, i) => (
          <g key={g.label}>
            <text x={2} y={top - 8} fill={i === at ? t.text.primary : t.text.secondary} fontSize={13} fontWeight={i === at ? 650 : 500} fontFamily={t.font.family}>{g.label} ({cells.length})</text>
            {cells.map((id, j) => {
              const used = !!NOTES[id], on = id === k, x = (j % cols) * c, yy = top + Math.floor(j / cols) * c;
              return <rect key={id} x={x + 1.5} y={yy + 1.5} width={c - 3} height={c - 3} rx={4} fill={used ? cat[0] : t.fill.secondaryHover} stroke={on ? t.text.primary : "none"} strokeWidth={3} style={{ cursor: "pointer" }} onClick={() => setK(id)} />;
            })}
          </g>
        ))}
      </svg>
      <Legend items={[{ color: cat[0], text: "told in these lessons (40)" }, { color: t.fill.secondaryHover, text: "not told here (183)" }]} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "12px 0" }}>
        <Button label="Back" onClick={() => move(-1)} />
        <Button label="Next of the 40" variant="primary" onClick={() => move(1)} />
      </div>
      <div style={{ minHeight: tight ? 146 : 98 }}>
        <LinkCards links={[
          ...(lesson ? [{ title: `Notes ${lesson - 21} tells this one`, href: `#/lesson/${lesson}` }] : []),
          { title: k ? `Folder ${k} · ${title}` : "The front page of the collection", site: "GitHub", href: k ? `${NOTES_REPO}/blob/${NOTES_COMMIT}/notes/${String(k).padStart(6, "0")}-${folder}/README.md` : `${NOTES_REPO}/blob/${NOTES_COMMIT}/README.md` },
        ]} />
      </div>
      <StableCaption index={at} items={GROUPS.map(g => <><b>{g.label}.</b> {g.detail}</>)} />
    </div>
  );
}

/* ---------- Four kinds of claim, to sort by hand ---------- */
const KINDS: { id: string; label: string; detail: string }[] = [
  { id: "proved", label: "Proved", detail: "It follows from accepted rules, with nothing else assumed." },
  { id: "if", label: "Proved, if", detail: "It follows from something that is only believed to be true." },
  { id: "measured", label: "Measured", detail: "Someone ran it, timed it or counted it." },
  { id: "best", label: "Best so far", detail: "Many have tried, and nobody has published anything better." },
];
const CLAIMS: { text: string; short: string; kind: string; why: string }[] = [
  { text: "Of 65 competition entries with a special structure, 37 have been broken.", short: "37 of 65 broken", kind: "measured", why: "This is a count, made in note 90, of entries to three competitions for quantum-safe methods. The RSA and elliptic-curve keys you use are not among the 65, and neither is the new standard ML-KEM. The count proves nothing about the next design." },
  { text: "A one-time pad, a random key as long as the message and used once, cannot be broken by any computer.", short: "one-time pad", kind: "proved", why: "Claude Shannon proved it, published in 1949. The proof needs no belief that something is hard. Without the key, every message of that length fits equally well." },
  { text: "Nobody can work out the two primes behind an RSA-2048 key in any useful time.", short: "RSA-2048", kind: "best", why: "People have tried to break RSA for almost fifty years. Nobody has published a way that any computer in existence could finish. Nobody has proved that there is none." },
  { text: "Public-key encryption exists, as long as Goldreich's function is hard to undo.", short: "Goldreich's function", kind: "if", why: "This is the claim of note 18. The proof turns one belief into another. If the function turns out to be easy to undo, the result is empty." },
  { text: "Locking up a key with FrodoKEM takes 108 millionths of a second on one core of a server.", short: "FrodoKEM's speed", kind: "measured", why: "Note 4 timed it, on one kind of processor and with its own code. Your machine will give another number." },
  { text: "No program can tell, for every program you hand it, whether that program will ever stop.", short: "the halting question", kind: "proved", why: "The proof goes back to Alan Turing, in 1936. No faster computer will change it. Notes 19 shows the argument." },
  { text: "An eavesdropper cannot read a key made with eKEX, as long as finding a hidden shuffle is hard.", short: "eKEX", kind: "if", why: "This is the claim of note 26. Whoever breaks the key exchange could also find the shuffle, as long as its hash function behaves ideally. The proof is worth as much as those two beliefs." },
  { text: "Finding an AES-128 key takes about 2¹²⁶ tries.", short: "AES-128", kind: "best", why: "On today's computers that is the fastest attack published, and it is only a little quicker than trying all 2¹²⁸ keys. Nobody has proved that there is no real shortcut." },
];

function SortClaims() {
  const t = useGrokTheme();
  const { box, tight } = useRoom();
  const [k, setK] = useState(0);
  const [picks, setPicks] = useState<string[]>([]);
  const done = k >= CLAIMS.length, answered = picks.length > k, claim = CLAIMS[Math.min(k, CLAIMS.length - 1)];
  const right = picks.filter((p, i) => p === CLAIMS[i].kind).length;
  const kindOf = (id: string) => KINDS.find(x => x.id === id)!.label;
  return (
    <div ref={box}>
      <StableCaption index={k} style={{ marginTop: 0, background: t.bg.subtle, fontSize: 17, lineHeight: "25px" }} items={[
        ...CLAIMS.map((c, i) => <><span style={{ display: "block", fontSize: 13, lineHeight: "18px", color: t.text.secondary, marginBottom: 4 }}>Claim {i + 1} of {CLAIMS.length}<span className="sr-only">: </span></span>{c.text}</>),
        <><span style={{ display: "block", fontSize: 13, lineHeight: "18px", color: t.text.secondary, marginBottom: 4 }}>All sorted<span className="sr-only">: </span></span>{done ? `You put ${right} of the ${CLAIMS.length} in the right box at the first try.` : "Here you see how many you put in the right box at the first try."} Each box holds two.</>,
      ]} />
      <div style={{ display: "grid", gridTemplateColumns: tight ? "1fr 1fr" : "repeat(4, 1fr)", gap: 8, marginTop: 10 }}>
        {KINDS.map(x => {
          const inside = CLAIMS.slice(0, picks.length).filter(c => c.kind === x.id), mine = answered && !done && picks[k] === x.id, hit = answered && !done && claim.kind === x.id;
          return (
            <button key={x.id} type="button" className={"choice" + (hit ? " right" : mine ? " wrong" : "")} aria-disabled={answered || done} style={{ justifyContent: "flex-start", minWidth: 0 }} onClick={() => { if (!answered && !done) setPicks([...picks, x.id]); }}>
              <span style={{ fontWeight: 650 }}>{x.label}</span>
              <span style={{ fontSize: 13, lineHeight: "18px", color: t.text.secondary, flex: 1 }}>{x.detail}</span>
              {[0, 1].map(s => <span key={s} style={{ marginTop: 5, padding: "3px 8px", borderRadius: 8, fontSize: 12.5, lineHeight: "18px", minHeight: 18, overflowWrap: "anywhere", border: `1px dashed ${inside[s] ? "transparent" : t.border.strong}`, background: inside[s] ? t.fill.accentSubtle : "transparent" }}>{inside[s] ? inside[s].short : ""}</span>)}
            </button>
          );
        })}
      </div>
      <StableCaption index={answered && !done ? k : CLAIMS.length} items={[
        ...CLAIMS.map((c, i) => <><b>{picks[i] === c.kind ? `Right: ${kindOf(c.kind).toLowerCase()}.` : `This one is "${kindOf(c.kind).toLowerCase()}".`}</b> {c.why}</>),
        <>{done ? "If you remember one thing: before you ask whether a claim is true, ask what kind of claim it is." : "Press the box that says what stands behind this claim."}</>,
      ]} />
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        <Button label={k === CLAIMS.length - 1 ? "Finish" : "Next claim"} variant="primary" disabled={!answered || done} onClick={() => setK(k + 1)} />
        <Button label="Start again" onClick={() => { setK(0); setPicks([]); }} />
      </div>
    </div>
  );
}

/* ---------- A certificate chain and a checked proof, side by side ---------- */
const CHAINS: { label: string; detail: string }[] = [
  { label: "Both start with a claim", detail: "On the left: this key belongs to shop.example.com. On the right: this theorem is true. Both bring their evidence along." },
  { label: "Every link is checked", detail: "The browser checks each signature, one certificate after the other. Lean checks each step of the proof, one after the other. One bad link, and the answer is no." },
  { label: "The chain has to end somewhere", detail: "A certificate chain ends in a root that sits in your trust store. A proof ends in a few basic rules, the axioms, and in the small core of Lean that applies them." },
  { label: "What a green light leaves open", detail: "A valid certificate does not tell you that the shop is honest. An accepted proof does not tell you that the theorem means what the text around it says. Somebody has to read it." },
];
const SIDES: { title: string; rows: string[]; ask: string; base: string }[] = [
  { title: "A certificate", ask: "An honest shop?", rows: ["shop.example.com", "Issuing CA", "Root CA"], base: "Your trust store" },
  { title: "A proof in Lean", ask: "The right theorem?", rows: ["The theorem", "Steps of the proof", "Axioms"], base: "Lean's core" },
];

function TwoChains() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar } = useSteps(CHAINS.length, 8);
  const gap = tight ? 14 : 80, cw = (W - gap) / 2, bw = Math.min(cw - 4, 300), h = 40, dy = 64, top = 30, cat = t.dataviz.categorical;
  const rowY = (i: number) => top + 58 + i * dy, H = rowY(3) + h + 4, ease = "all .4s";
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label="Two chains side by side. Left: a certificate for shop.example.com, signed by an issuing CA, signed by a root CA in your trust store. Right: a theorem, held up by the steps of its proof, which rest on axioms and on the core of Lean.">
        {SIDES.map((s, side) => {
          const cx = side * (cw + gap) + cw / 2, x = cx - bw / 2, col = cat[side === 0 ? 0 : 2];
          return (
            <g key={s.title} fontFamily={t.font.family}>
              <text x={cx} y={15} textAnchor="middle" fontSize={15} fontWeight={650} fill={t.text.primary}>{s.title}</text>
              <rect x={x} y={top} width={bw} height={34} rx={17} fill={k === 3 ? t.fill.warningSubtle : "transparent"} stroke={k === 3 ? t.text.warning : t.border.strong} strokeWidth={k === 3 ? 2 : 1.2} strokeDasharray="5 5" style={{ transition: ease }} />
              <text x={cx} y={top + 22} textAnchor="middle" fontSize={tight ? 13 : 14} fontWeight={k === 3 ? 650 : 400} fill={k === 3 ? t.text.primary : t.text.secondary}>{s.ask}</text>
              {[0, 1, 2].map(i => {
                const y1 = rowY(i) + h, ym = y1 + (dy - h) / 2, ok = k >= 1;
                return (
                  <g key={i}>
                    <line x1={cx} x2={cx} y1={y1} y2={y1 + dy - h} stroke={ok ? t.text.success : t.border.strong} strokeWidth={ok ? 3 : 2} style={{ transition: ease }} />
                    {ok && i < 2 && <g><circle cx={cx + 20} cy={ym} r={9} fill={t.text.success} /><path d={`M${cx + 16},${ym} l3,3.5 l5.5,-6.5`} fill="none" stroke={t.bg.base} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></g>}
                  </g>
                );
              })}
              {s.rows.map((r, i) => {
                const lit = (k === 0 && i === 0) || (k === 2 && i === 2) || (k === 3 && i === 0);
                return <g key={r}><rect x={x} y={rowY(i)} width={bw} height={h} rx={10} fill={lit ? t.fill.accentSubtle : t.fill.secondary} stroke={lit ? t.text.accent : col} strokeWidth={lit ? 3 : 1.5} style={{ transition: ease }} /><text x={cx} y={rowY(i) + 25} textAnchor="middle" fontSize={tight ? 13.5 : 15} fontWeight={i === 0 ? 650 : 450} fill={t.text.primary}>{r}</text></g>;
              })}
              <rect x={x} y={rowY(3)} width={bw} height={h} rx={4} fill={col} opacity={k === 2 ? 1 : 0.8} stroke={k === 2 ? t.text.primary : "none"} strokeWidth={3} />
              <text x={cx} y={rowY(3) + 25} textAnchor="middle" fontSize={tight ? 13.5 : 15} fontWeight={650} fill="#0D0D0D">{s.base}</text>
            </g>
          );
        })}
      </svg>
      {bar}
      <StableCaption index={k} items={CHAINS.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

/* ---------- Where a mistake can hide ---------- */
const LAYERS = ["The text around the theorem", "The exact statement", "The definitions of its words", "What it takes for granted", "Every step of the proof"];
const HIDE: { id: string; label: string; at: number; lean: boolean; detail: string }[] = [
  { id: "step", label: "In a step", at: 4, lean: false, detail: "One step does not follow from the ones before it. Lean refuses the whole proof. This is the kind of mistake it was made for, and the kind that tired human readers miss." },
  { id: "assumption", label: "In an assumption", at: 3, lean: true, detail: "The proof starts from 'this problem is hard', and one day somebody solves the problem. Lean still accepts the proof, because the reasoning is fine. But the proof no longer protects anything." },
  { id: "definition", label: "In a definition", at: 2, lean: true, detail: "Somebody defined 'secure' too weakly. Lean accepts the proof, and what it proves is true. It is just not what you call secure. Tests can help, but in the end a reader has to notice." },
  { id: "statement", label: "In the statement", at: 1, lean: true, detail: "The theorem covers only messages of one bit, or only sizes nobody will ever build. Lean accepts it. Whether that is enough for you is not a question it can answer." },
  { id: "text", label: "In the text", at: 0, lean: true, detail: "The summary promises more than the theorem says. Lean never reads the summary, so it cannot object. This is where headlines go wrong." },
];

function HideMistake() {
  const t = useGrokTheme();
  const { box, w: W } = useRoom();
  const tight = W < 760;                         // the two notes on the right need this much
  const [id, setId] = useState("step");
  const k = Math.max(0, HIDE.findIndex(h => h.id === id)), here = HIDE[k];
  const h = 38, gap = 8, bw = tight ? W - 58 : W * 0.56, y = (i: number) => 4 + i * (h + gap), H = y(5) + (tight ? 62 : 0), xr = bw + 14;
  const lx = tight ? W / 2 : bw + 60 + (W - bw - 60) / 2, ly = tight ? y(5) + 26 : y(0) + 92, good = here.lean;
  return (
    <div ref={box}>
      <Text>Put one mistake:</Text>
      <div style={{ marginTop: 8 }}><Segmented options={HIDE.map(o => ({ value: o.id, label: o.label }))} value={id} onChange={setId} /></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={`Five layers of a result: ${LAYERS.join(", ")}. The mistake is in: ${LAYERS[here.at]}. Lean ${good ? "accepts" : "refuses"} the proof.`}>
        {LAYERS.map((name, i) => {
          const bad = i === here.at;
          return (
            <g key={name} fontFamily={t.font.family}>
              <rect x={2} y={y(i)} width={bw - 4} height={h} rx={8} fill={bad ? t.fill.dangerSubtle : i === 4 ? t.fill.accentSubtle : t.fill.secondary} stroke={bad ? t.text.danger : "none"} strokeWidth={2.5} />
              <text x={16} y={y(i) + 24} fontSize={tight ? 13.5 : 15} fontWeight={bad ? 650 : 450} fill={t.text.primary}>{name}</text>
              {bad && <g stroke={t.text.danger} strokeWidth={3} strokeLinecap="round"><line x1={bw - 23} y1={y(i) + 14} x2={bw - 13} y2={y(i) + 24} /><line x1={bw - 13} y1={y(i) + 14} x2={bw - 23} y2={y(i) + 24} /></g>}
            </g>
          );
        })}
        <path d={`M${xr - 8},${y(0) + 4} h8 V${y(3) + h - 4} h-8`} fill="none" stroke={t.border.strong} strokeWidth={2} />
        <path d={`M${xr - 8},${y(4) + 4} h8 V${y(4) + h - 4} h-8`} fill="none" stroke={t.text.accent} strokeWidth={2.5} />
        {tight ? <>
          <text transform={`translate(${xr + 22} ${(y(0) + y(3) + h) / 2}) rotate(-90)`} textAnchor="middle" fontSize={13} fill={t.text.secondary} fontFamily={t.font.family}>a person reads this</text>
          <text x={xr + 6} y={y(4) + 24} fontSize={13} fontWeight={650} fill={t.text.accent} fontFamily={t.font.family}>Lean</text>
        </> : <>
          <text x={xr + 12} y={(y(0) + y(3) + h) / 2 + 5} fontSize={14} fill={t.text.secondary} fontFamily={t.font.family}>a person has to read this</text>
          <text x={xr + 12} y={y(4) + 25} fontSize={14} fontWeight={650} fill={t.text.accent} fontFamily={t.font.family}>Lean checks this</text>
        </>}
        <g transform={`translate(${tight ? lx - 82 : W - 214} ${tight ? ly : ly - 6})`} fontFamily={t.font.family}>
          <rect x={0} y={-22} width={tight ? 164 : 206} height={44} rx={22} fill={good ? t.fill.successSubtle : t.fill.dangerSubtle} stroke={good ? t.text.success : t.text.danger} strokeWidth={2} />
          <circle cx={24} cy={0} r={9} fill={good ? t.text.success : t.text.danger} />
          <text x={42} y={5} fontSize={15} fontWeight={650} fill={t.text.primary}>{good ? "Lean: accepted" : "Lean: refused"}</text>
        </g>
      </svg>
      <StableCaption index={k} items={HIDE.map(o => <><b>{o.label}.</b> {o.detail}</>)} />
    </div>
  );
}

/* ---------- Who got there first ---------- */
/** day: days after 1 November 2026. */
const EVENTS: { day: number; date: string; short: string; label: string; detail: string; note?: string }[] = [
  { day: 3, date: "4 Nov", short: "matrices", note: "note 191", label: "4 November: matrices", detail: "Thanin Quartz and three others prove that no program can always tell whether a given set of 2 by 2 tables of numbers can be multiplied to zero. Note 191 has the same main result." },
  { day: 5, date: "6 Nov", short: "quantum look-ups", note: "note 140", label: "6 November: quantum look-ups", detail: "David Turturean posts a proof of a guess that Scott Aaronson and Andris Ambainis had made about quantum computers. Note 140 proves the same guess, by the same main steps." },
  { day: 24, date: "25 Nov", short: "logic gates", note: "note 139", label: "25 November: logic gates", detail: "Daniel Weis writes up what follows from a new preprint by OpenAI. To tell whether a list holds the same entry twice takes more logic gates than anyone had proved before. Note 139 has a result of the same form for a different problem." },
  { day: 43, date: "14 Dec", short: "rules and shapes", note: "notes 142, 189", label: "14 December: rules and shapes", detail: "Joseph MacManus and Vladimir Vankov post a proof that two rules for rewriting words are enough for a question that no program can always answer. That is the main result of note 189. They also settle one of the two sphere questions of note 142." },
  { day: 51, date: "22 Dec", short: "crypto-notes", label: "22 December: the collection", detail: "All 223 folders appear at once. The five notes name the earlier proofs, and four of them say that their own proof was found independently." },
  { day: 51, date: "22 Dec", short: "the outside run", label: "The same night: an outside run", detail: "An outsider, working with Claude Code, runs the collection's own checker on all 204 theory notes, starting about six hours after the release. All of them pass." },
];

function FirstProofs() {
  const t = useGrokTheme();
  const { box, w: W, tight, k, bar, show } = useSteps(EVENTS.length, 9);
  const x0 = tight ? 22 : 60, x1 = W - (tight ? 34 : 90), px = (day: number) => x0 + (day / 51) * (x1 - x0), y = tight ? 128 : 150, H = y + 50, cat = t.dataviz.categorical, e = EVENTS[k];
  const ends = ["end", "start", "middle", "middle"] as const;
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }} role="img" aria-label="A time line from 4 November to 22 December 2026. Four earlier publications, each joined by an arc to the day when five notes with the same or similar results came out.">
        <line x1={x0 - 12} x2={x1 + 12} y1={y} y2={y} stroke={t.border.strong} strokeWidth={3} strokeLinecap="round" />
        {EVENTS.slice(0, 4).map((v, i) => {
          const x = px(v.day), on = i === k, all = k === 4, tall = (y - 34) * (0.55 + 0.45 * ((51 - v.day) / 48));
          return <path key={v.date} d={`M${x},${y - 12} C${x},${y - 12 - tall * 1.2} ${x1},${y - 12 - tall * 1.2} ${x1},${y - 14}`} fill="none" stroke={on || all ? cat[1] : t.border.default} strokeWidth={on ? 3.5 : all ? 2.5 : 1.5} strokeDasharray={on || all ? undefined : "4 5"} style={{ transition: "stroke .4s" }} />;
        })}
        {EVENTS.slice(0, 4).map((v, i) => {
          const x = px(v.day), on = i === k;
          return (
            <g key={v.date} style={{ cursor: "pointer" }} onClick={() => show(i)} fontFamily={t.font.family}>
              <circle cx={x} cy={y} r={on ? 10 : tight ? 5 : 7} fill={cat[1]} stroke={t.bg.base} strokeWidth={2} />
              {(!tight || on) && <text x={tight ? (i === 3 ? x + 4 : Math.max(18, x)) : x + (i === 0 ? 8 : i === 1 ? -8 : 0)} y={y + 28} textAnchor={tight ? (i === 3 ? "end" : "middle") : ends[i]} fontSize={13} fontWeight={on ? 650 : 400} fill={on ? t.text.primary : t.text.secondary}>{v.date}</text>}
            </g>
          );
        })}
        <g style={{ cursor: "pointer" }} onClick={() => show(4)} fontFamily={t.font.family}>
          <circle cx={x1} cy={y} r={k >= 4 ? 13 : 9} fill={cat[0]} stroke={t.bg.base} strokeWidth={2} />
          <text x={Math.min(x1, W - 24)} y={y + 28} textAnchor="middle" fontSize={13} fontWeight={k >= 4 ? 650 : 400} fill={k >= 4 ? t.text.primary : t.text.secondary}>22 Dec</text>
        </g>
        <text x={tight ? W / 2 : (px(e.day) + x1) / 2} y={k < 4 ? 14 : 14} textAnchor={k < 4 || tight ? "middle" : "end"} fontSize={tight ? 13.5 : 15} fontWeight={650} fill={t.text.primary} fontFamily={t.font.family}>{e.note ? `${e.short}: ${e.note}` : e.short}</text>
      </svg>
      <Legend items={[{ color: cat[1], text: "published by others" }, { color: cat[0], text: "the collection" }]} />
      {bar}
      <StableCaption index={k} items={EVENTS.map(v => <><b>{v.label}.</b> {v.detail}</>)} />
    </div>
  );
}

export default function WhatTheNotesAre() {
  return (
    <Page title="Notes 1 · What these notes are, and how far to trust them" width="wide" summary="What the collection called crypto-notes is, who wrote it, which kinds of claim it makes, and what a computer-checked proof does and does not tell you. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>On 22 December 2026 a collection of research notes about cryptography appeared on GitHub. The author line of the notes names Claude, an AI model made by the company Anthropic. Some of them claim answers to questions that had been open for decades.</Text>
        <LinkCards links={[SOURCE_CARD]} />
        <Text>So a fair first question is: why believe any of it? This lesson shows what is in the collection, sorts its claims into four kinds, and explains what it means when a computer has checked a proof. After it you can read the trust label that the lessons on the notes carry. Nothing in the notes changes what you do with your certificates. The move to quantum-safe methods goes on all the same (CS 18).</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Cryptography", "Keeping messages secret, and showing who sent them. The \"crypto\" in crypto-notes means this, not coins."],
            ["Proof", "A chain of steps, each following from the ones before, that leaves no doubt about the end."],
            ["Lean", "A program that checks such a chain, step by step."],
            ["Assumption", "Something a proof takes for granted. In cryptography it is usually that some problem is hard."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Keys, ciphers, hashes and signatures in daily use: CS 1. The ideas behind them, from zero: Notes 2.",
              "How a browser checks a chain of certificates, which this lesson compares with a proof: CS 3.",
              "What was and was not established about quantum computers and broken codes in December 2026: CS 18.",
            ]} />
            <Fold title="Edge case: the lessons without the notes" level={3}>
              <Text>Most of what these lessons teach is older than the notes and does not depend on them. If a note turned out to be wrong, its lesson would have to change where it tells what the note adds. The rest would stand.</Text>
            </Fold>
          </Fold>
        </Fold>
        <Fold title="Is this what the headlines of early December 2026 were about?" hint="not as far as we can see">
          <Text>On 2 December 2026 US agencies said that AI companies had told them of discoveries that affect some of the cryptography in use. They did not name it and saw no immediate and widespread threat, but asked for a faster move to quantum-safe methods. Three days later Anthropic and OpenAI said that the discoveries were theirs, that the new quantum-safe standards are not affected, and that they are not publishing their methods. Anthropic also published these notes, on 22 December.</Text>
          <Text>The 40 notes behind these lessons do not say what those discoveries were. None of them attacks RSA, elliptic curves, AES, SHA-2 or the new quantum-safe standards. CS 18 tells what the agencies said and what is established.</Text>
        </Fold>
      </Section>

      <Section heading="What is in the collection">
        <Text>One square is one folder: 16 engineering projects, 204 theory notes and 3 about the collection itself. The filled ones are the 40 notes that these lessons explain. Press any square to see its title, and to open it or its lesson.</Text>
        <CollectionMap />
        <Fold title="How it works" hint="what a folder holds">
          <BulletList items={[
            "A page called README, which explains the idea and its limits in a few minutes of reading.",
            "Usually a paper with the full argument, as a PDF. 210 of the 223 folders have one.",
            "Usually a proof that a computer can check. All but one of the folders hold files for Lean. About a hundred also have other programs.",
          ]} />
          <Fold title="Technical detail" level={2} hint="the size of it">
            <Text>The copy that these lessons were written from holds {num(193146)} files, and {num(139383)} of them are Lean files. Everything arrived in one go, on 22 December 2026. Every link to a note in these lessons points at that exact version, so you see the page we read.</Text>
            <Fold title="Edge case: why these 40?" level={3}>
              <Text>They were picked because they touch something you already know, or because their question can be told without formulas. The other 183 folders are not worse. Some build on a note that is told here. Most answer a question of their own.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Who wrote them, and what they promise">
        <Text>Of the 223 folders, 222 say "By Claude." The front page, which Anthropic published with them, promises little. It calls them "rough notes and working ideas", hands them over as is, and says that it takes no corrections from outside.</Text>
        <Fold title="What 'as is' means" hint="the small print">
          <Text>The phrase is an old one from sales contracts, and software licenses use it too. You may copy, change and use the notes freely, under either of two very open licenses. In return nobody promises that they are right. If something breaks because of them, that is your problem.</Text>
          <Fold title="Who checked them?" level={2}>
            <Text>The collection does not say which people read the notes before they came out, and we found no announcement that does. What it does offer is a set of tools, so that anyone can repeat its checks.</Text>
            <Fold title="Edge case: who wrote these lessons?" level={3}>
              <Text>These lessons were written with Claude too, from the notes and from the pages linked under Sources. The same blind spot could therefore sit in a note and in its lesson. That is why every lesson links to what it is based on. When something matters to you, follow the link.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Four kinds of claim">
        <Text>"The notes say so" can mean four very different things. Sort eight claims into the right box. Some come from the notes, some are much older. The question is not whether they are true, but what stands behind them.</Text>
        <SortClaims />
        <Fold title="How it works" hint="what can still go wrong">
          <Table columns={["Kind", "What stands behind it", "What could still go wrong"]} rows={[
            ["Proved", "A chain of steps from accepted rules", "A mistake in a step, or a statement that says less than you think"],
            ["Proved, if", "The same, starting from something only believed", "The belief turns out to be false"],
            ["Measured", "A run, a clock or a count", "Another machine or another sample gives another number"],
            ["Best so far", "Years of attempts by many people", "Somebody finds a faster way"],
          ]} />
          <Fold title="Technical detail" level={2} hint="one result can need two boxes">
            <Text>Take the hash function SHA3-256. For an ideal version of its design, note 94 proves that a quantum computer cannot tell it from a perfect hash in fewer than about 2¹⁶⁷ steps. The best attack known takes about 2¹⁷¹. Both numbers are far out of reach of any computer. The proof pushes from below, the attack from above, and the truth lies in the gap. Notes 9 tells this story.</Text>
            <Fold title="Edge case: which kind protects the web?" level={3}>
              <Text>Mostly the second and the fourth. RSA, elliptic curves, AES and the new quantum-safe standards all count on problems that are believed to be hard. Nobody has proved it for any of them. Notes 18 explains why that is so difficult.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What a checked proof tells you">
        <Text>Most of the notes come with a proof that Lean has checked. You already know a program that works the same way: the one in your browser that checks a chain of certificates.</Text>
        <TwoChains />
        <Text>So a green light means that the end follows from the beginning. That is a lot, but it is not everything. Put a mistake into a result and see who notices.</Text>
        <HideMistake />
        <Fold title="How it works" hint="what Lean does">
          <Text>Lean is a language for writing mathematics so exactly that nothing is left to the reader's goodwill. A small core, called the kernel, accepts a proof only if every step follows the rules. It does not matter who wrote it, how famous they are, or whether they are human.</Text>
          <Fold title="Technical detail" level={2} hint="how much is left to read">
            <Text>Somebody still has to read the statements and the definitions. An outsider counted them: {num(85876)} lines, against {num(2058827)} lines of Lean in the 204 theory notes. The rest is proof, and Lean reads that. When a result rests on a hard problem, the Lean statement says so in the open: if this is hard, then that follows.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Lean itself could have a bug. The collection therefore has tools that pass the proofs to two other checkers as well.",
                "Estimates and measurements are not proofs. The notes say that these parts are not covered.",
                "The comparison stops here: a certificate tells you who vouches for whom. A proof needs nobody's word, because anyone can run the check again.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Who got there first">
        <Text>At least five of the 40 notes prove something that other people had published, in the same or a similar form, in the seven weeks before. The notes say so themselves.</Text>
        <FirstProofs />
        <Text>For you as a reader this is good news. When two teams reach the same result by different routes, both are more likely to be right. How much more depends on how independent they were, and here there is a catch: the others worked with AI models too.</Text>
        <Fold title="Did the others use AI as well?" hint="yes, and they say so">
          <Text>The four authors of the paper on 2 by 2 tables worked with OpenAI Codex and with Claude Code. Weis had help from Claude. MacManus and Vankov found their construction in long conversations with several language models. Turturean ran a research system on a model by Anthropic that is not public.</Text>
          <Fold title="What that means for you" level={2}>
            <Text>For note 191 the others took a different route, and for note 189 a partly different one. So there you have more than one reason. For note 140 you have less, because the main steps are the same. And in at least three of the five cases, models by the same company worked on both sides. One thing does not depend on who found a proof: by their authors' own reports, Lean has accepted the heart of the proofs on both sides.</Text>
          </Fold>
        </Fold>
        <Fold title="How it works" hint="what the outside run shows">
          <Text>The outsider, who worked with Claude Code, ran the check on three computers in about two hours, with no network, from the published files. All 204 theory notes passed. The report is careful about what that means: Lean accepted the proofs. Whether a statement says what the paper says is for a person to judge.</Text>
          <Fold title="Technical detail" level={2} hint="a checker that tests itself">
            <Text>With every check, the tool also slips in three faults on purpose: a wrong proof, a theorem that says nothing, and a definition that makes no sense to Lean. All three must be refused, or the check does not count. In the outside run, 612 of 612 planted faults were caught.</Text>
            <Fold title="Edge case: what is still missing" level={3}>
              <Text>Three outside audits, at least two of them made with AI help, have begun to ask whether the checked statements say what they should. Up to 23 December two of them list flaws in records, counts and checking tools, odd edge cases, and a few places where a text says more than its theorem. The third, of eight notes, lists nothing of the kind. None of the three lists a main theorem that is wrong.</Text>
              <Text>We looked for an expert who had checked one of the theory notes in full, and found none. The notes were a day old at the time, and careful reading takes weeks or months, so that says little either way.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="How to read the label">
        <Text>Every lesson that tells a note carries a label. This is an example, for a note with a checked proof that somebody else also found:</Text>
        <Trust one>Its main result has a proof that Lean accepts. Another team published the same result seven weeks earlier, by a different route. We found no expert review up to 23 December 2026.</Trust>
        <Table columns={["If the label says", "Take it to mean", "But not"]} rows={[
          ["A proof that Lean accepts", "Every step of the reasoning holds", "That the statement is the one you care about"],
          ["Safe if a problem is hard", "Safe for as long as nobody solves it", "That the problem is hard"],
          ["Measured by the authors", "It ran like that on their machine", "That it will on yours"],
          ["Others proved it too", "A second reason to believe it", "That experts have checked this note"],
          ["We found no expert review", "The notes are new, and careful reading takes weeks or months", "That experts doubt the result"],
          ["We have not run the checks", "We read what the notes and outsiders report", "That something is wrong"],
        ]} />
        <Fold title="How it works" hint="three questions for any claim">
          <NumberedList items={[
            "What exactly is claimed, and what is left out?",
            "What stands behind it: a proof, a proof with an if, a measurement, or the best attack so far?",
            "Who else has looked, and did they say what they checked?",
          ]} />
          <Fold title="Why we did not run the checks" level={2}>
            <Text>They need a Linux computer, a particular version of Lean and, for some notes, most of an hour each. The outside run had already done it for the theory notes, so we read that report instead of repeating it.</Text>
            <Fold title="Edge case: when this page was written" level={3}>
              <Text>All of this was looked up on the day the notes came out and on the day after. Corrections, reviews and new results may have appeared since. The links under Sources are the place to look.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The person who made Lean, and the people who published some of the results first.</Text>
        <People people={PEOPLE} />
        <Fold title="And who is Claude?" hint="not a person">
          <Text>Claude is a program: a language model, trained on a very large amount of text, that answers questions and writes text and code. The company Anthropic makes it. Here it wrote research papers. In these lessons, "who is who" is only about people.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "crypto-notes is a collection of research notes, signed by an AI model and published without a promise that they are right. Nothing in it changes what you do with certificates.",
          "A claim can be proved, proved with an if, measured, or only the best that is known so far. Ask which one it is.",
          "Lean checks that every step of a proof follows. It cannot tell you whether the theorem is the one you wanted.",
          "At least five of the 40 notes prove something that others had published in the seven weeks before, in the same or a similar form. The notes say so.",
          "These lessons were written with Claude too, so use the links when something matters to you.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 3 · The chain of trust (how a certificate chain is checked)", href: "#/lesson/3?s=the-chain-of-trust-animated-validation" },
          { title: "CS 18 · December 2026 headlines: what is actually established", href: "#/lesson/18?s=december-2026-headlines-what-is-actually-established" },
          { title: "Notes 20 · When a computer checks the proof", href: "#/lesson/41" },
        ]} />
        <Fold title="Sources" hint="the collection, the outside run and the earlier papers">
          <LinkCards links={[
            { title: "The front page of crypto-notes", site: "GitHub", href: `${NOTES_REPO}/blob/${NOTES_COMMIT}/README.md` },
            { title: "The tools that check the notes, and what they cannot show", site: "GitHub", href: `${NOTES_REPO}/blob/${NOTES_COMMIT}/tools/README.md` },
            { title: "Index of the 204 theory notes", site: "GitHub", href: `${NOTES_REPO}/blob/${NOTES_COMMIT}/notes/000017-index-of-encryption-and-complexity-notes/README.md` },
            { title: "What you have to trust in the Lean proofs", site: "GitHub", href: `${NOTES_REPO}/blob/${NOTES_COMMIT}/notes/000017-index-of-encryption-and-complexity-notes/lean/README.md` },
            { title: "Re-checking the Lean proofs: the outside run", site: "GitHub", href: "https://github.com/jasonphillip/crypto-notes-reproduction" },
            { title: "An outside audit, made with AI help", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit" },
            { title: "A second outside audit, made with AI help", site: "GitHub", href: "https://github.com/Deicyde/crypto-notes-audit" },
            { title: "A third outside audit, of eight notes", site: "GitHub", href: "https://github.com/tonerio/cryptonotes_kernel_audit" },
            { title: "Joint statement on recent advances in cryptography, 5 December 2026", site: "Anthropic and OpenAI", href: "https://www.anthropic.com/news/joint-statement-cryptography" },
            noteCard(4), noteCard(18), noteCard(26), noteCard(90), noteCard(94), noteCard(139), noteCard(140), noteCard(142), noteCard(189), noteCard(191),
            { title: "Mortality Is Undecidable for 2 × 2 Integer Matrices (Quartz, Shevchenko, De Sterck and Liu)", site: "arXiv", href: "https://arxiv.org/abs/2611.06562" },
            { title: "A proof of the Aaronson-Ambainis conjecture (Turturean)", site: "arXiv", href: "https://arxiv.org/abs/2611.09773" },
            { title: "How that proof was found", site: "Physical Superintelligence", href: "https://psi.inc/research/aaronson-ambainis/" },
            { title: "Circuit lower bounds from OpenAI's preprint (Weis)", site: "GitHub", href: "https://github.com/danielweis/list-distinctness-circuits" },
            { title: "Undecidability in two-relator presentations and four-manifolds (MacManus and Vankov)", site: "arXiv", href: "https://arxiv.org/abs/2612.23192" },
            { title: "Claude Shannon", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Claude_Shannon" },
            { title: "RSA cryptosystem", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/RSA_cryptosystem" },
            { title: "Halting problem", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Halting_problem" },
            { title: "Leonardo de Moura", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Leonardo_de_Moura" },
            { title: "Lean", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Lean_(proof_assistant)" },
            { title: "Claude", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Claude_(AI)" },
          ]} />
        </Fold>
      </Section>

    </Page>
  );
}
