import { shuffle, shuffleAvoiding, startingOrder, runOrder } from "./shuffle";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode, PointerEvent as RPointerEvent } from "react";
import { StableCaption, Page, Section, Text, Button, Segmented, Select, Callout, Table, useGrokTheme } from "../kit";
import type { GrokTheme } from "../kit";
import { LESSONS, isNote, lessonTag, lessonWord } from "./registry";
import { go, swapTo, LessonView, cameByHistory } from "./nav";
import { apiGet, apiPost } from "./api";
import { localNow } from "./webstore";
import { useModal } from "./modal";
import type { Boot, DeckView } from "./main";

/* ------------------------------------------------------------------ types */
export type Difficulty = "easy" | "medium" | "hard";
export type Anchor = { section: string; folds?: string[] };
type Base = { id: string; topic: number; difficulty: Difficulty; prompt: string; explanation: string; anchor: Anchor };
export type Q =
  | (Base & { type: "mcq"; choices: string[]; answer: number })
  | (Base & { type: "tf"; answer: boolean })
  | (Base & { type: "next"; flow: string; pauseAfter: number; choices: string[]; answer: number })
  | (Base & { type: "chain"; chain: { label: string; detail: string }[]; answer: number })
  | (Base & { type: "match"; pairs: [string, string][] })
  | (Base & { type: "order"; items: string[] });
export type Flow = { title: string; actors: { id: string; label: string; sub?: string }[]; steps: { from: string; to: string; label: string; detail: string }[] };
export type QBank = { version: number; updated: string; flows: Record<string, Flow>; questions: Q[] };
export type QuizConfig = { runId: number; label: string; mode: string; filters: Record<string, unknown>; qids: string[]; retakeOf?: number; practice?: boolean };
type Given = number | boolean | number[] | null;
type Retry = { n: number; given: Given; checked: boolean };
type RunResult = { id: number; correct: number; total: number; deck: Record<string, string> };
type RunState = { i: number; given: Given[]; checked: boolean[]; retry: (Retry | null)[]; result: RunResult | null; startedAt: string };

/* The quiz in progress is kept here, outside the page, for as long as the app is open. Leaving the quiz by the menu,
   a link or Back and coming back shows the same question with the answers given so far, and a finished quiz shows
   its results again and is not saved a second time. One run is kept: a new quiz or a retake replaces it, and
   "Leave quiz" drops it. Nothing of this is stored on disk. */
let RUN: { id: number; state: RunState } | null = null;
/** True once the quiz with this run id has been saved and shows its results. */
export const runFinished = (runId: number): boolean => !!RUN && RUN.id === runId && !!RUN.state.result;
/* The order in which a question's options are shown is drawn once for each run and kept while the run is, so a
   question looks the same when the reader comes back to it. The key holds the run id. */
type Orders = { order: number[]; termOrder: number[]; defOrder: number[] };
const ORDERS = new Map<string, Orders>();
/* A save that is under way or done, by run id. The reader can leave the quiz and come back before the server has
   answered; the page drawn then waits for the same save and sends no second one. */
const SAVES = new Map<number, Promise<RunResult>>();

/** When the next question of the missed deck falls due, in words: "tomorrow" or a short date. "" when none waits. */
export function nextDueText(deck: DeckView | undefined): string {
  const later = (deck?.items || []).filter(i => !i.isDue).map(i => String(i.due)).sort();
  if (!deck || !later.length) return "";
  const noon = (d: string) => new Date(d + "T12:00:00");
  const gap = deck.today ? Math.round((noon(later[0]).getTime() - noon(deck.today).getTime()) / 86400000) : 0;
  return gap === 1 ? "tomorrow" : noon(later[0]).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}

export const TYPE_LABEL: Record<Q["type"], string> = { mcq: "Multiple choice", tf: "True or false", next: "What happens next", chain: "Find the broken link", match: "Match the pairs", order: "Put in order" };

export function useQuestions(): QBank | null {
  const [b, setB] = useState<QBank | null>(null);
  useEffect(() => { apiGet<QBank>("/questions.json").then(setB).catch(() => setB(null)); }, []);
  return b;
}
export function lessonHref(q: Q) {
  const f = q.anchor.folds && q.anchor.folds.length ? `&f=${q.anchor.folds.join(",")}` : "";
  return `#/lesson/${q.topic}?s=${q.anchor.section}${f}`;
}
export function isCorrect(q: Q, g: Given): boolean {
  if (g === null || g === undefined) return false;
  switch (q.type) {
    case "mcq": case "next": case "chain": return g === q.answer;
    case "tf": return g === q.answer;
    case "match": return Array.isArray(g) && g.length === q.pairs.length && g.every((v, i) => v === i);
    case "order": return Array.isArray(g) && g.length === q.items.length && g.every((v, i) => v === i);
  }
}
export function describeAnswer(q: Q, g: Given): string {
  if (g === null || g === undefined) return "No answer";
  switch (q.type) {
    case "mcq": case "next": return q.choices[g as number] ?? "—";
    case "chain": return q.chain[g as number]?.label ?? "—";
    case "tf": return g ? "True" : "False";
    case "match": return (g as number[]).map((d, i) => `${q.pairs[i][0]} → ${q.pairs[d]?.[1] ?? "?"}`).join("; ");
    case "order": return (g as number[]).map(i => q.items[i]).join(" → ");
  }
}
export function describeCorrect(q: Q): string {
  switch (q.type) {
    case "mcq": case "next": return q.choices[q.answer];
    case "chain": return q.chain[q.answer].label;
    case "tf": return q.answer ? "True" : "False";
    case "match": return q.pairs.map(p => `${p[0]} → ${p[1]}`).join("; ");
    case "order": return q.items.join(" → ");
  }
}

/* ------------------------------------------------------------------ quiz setup */
export function QuizHome({ questions, boot, q, lastTopic, start }: { questions: QBank | null; boot: Boot; q: URLSearchParams; lastTopic: number; start: (c: QuizConfig) => void }) {
  const t = useGrokTheme();
  // The mode and the lesson are in the address (#/quiz, #/quiz?topic=N, #/quiz?mode=missed), so the side menu, a link
  // from a lesson and this page always agree on what is on screen. The filters below belong to the page.
  // lastTopic is the lesson to come back to after Mixed or Missed only; the shell keeps it, and the menu uses it too.
  const asked = q.get("topic");
  const askedOk = !!asked && LESSONS.some(l => String(l.n) === asked);
  const mode: "topic" | "mixed" | "missed" = q.get("mode") === "missed" ? "missed" : asked ? "topic" : "mixed";
  const topic = mode === "topic" && askedOk ? asked! : String(lastTopic);
  // A mixed quiz draws on the study lessons or on the Notes lessons (#/quiz?from=notes), never on both: they are two courses.
  const fromNotes = mode === "mixed" && q.get("from") === "notes";
  const setMode = (m: "topic" | "mixed" | "missed") => swapTo(m === "topic" ? `#/quiz?topic=${topic}` : m === "missed" ? "#/quiz?mode=missed" : "#/quiz");
  const setTopic = (v: string) => swapTo(`#/quiz?topic=${v}`);
  const [diff, setDiff] = useState<"all" | Difficulty>("all");
  const [fmt, setFmt] = useState<"all" | Q["type"]>("all");
  const [len, setLen] = useState(String(boot.settings.quizLength || "10"));
  const [missedScope, setMissedScope] = useState<"due" | "all">("due");
  if (!questions) return <Page title="Quiz"><Text>Loading the question bank…</Text></Page>;
  const inBank = new Set(questions.questions.map(x => x.id));
  const deck = (boot.deck?.items || []).filter(d => inBank.has(d.qid));
  const deckIds = new Set(deck.filter(d => missedScope === "all" || d.isDue).map(d => d.qid));
  // base: what the mode, the deck and the format leave. A level button counts base, so it shows what pressing it gives.
  const base = questions.questions.filter(x =>
    (mode !== "topic" || x.topic === Number(topic)) && (mode !== "mixed" || isNote(x.topic) === fromNotes) && (mode !== "missed" || deckIds.has(x.id)) && (fmt === "all" || x.type === fmt));
  const pool = base.filter(x => diff === "all" || x.difficulty === diff);
  const n = len === "all" ? pool.length : Math.min(Number(len), pool.length);
  const counts = (d: Difficulty) => base.filter(x => x.difficulty === d).length;
  // Missed only, with a deck but nothing due: the normal state on the day of a quiz, so say that and not "no match"
  const noneDue = mode === "missed" && missedScope === "due" && deck.length > 0 && !deck.some(d => d.isDue);
  const go_ = () => {
    const picked = shuffle(pool).slice(0, n);
    const qids = runOrder(picked.map(p => p.id));
    const lbl = mode === "topic" ? `${lessonWord(Number(topic))} · ${LESSONS[Number(topic) - 1].short}` : mode === "missed" ? (missedScope === "due" ? "Missed questions · due" : "Missed questions · practice all") : fromNotes ? "Mixed · Notes lessons" : "Mixed · study lessons";
    const extra = [diff !== "all" ? diff : "", fmt !== "all" ? TYPE_LABEL[fmt] : ""].filter(Boolean).join(", ");
    apiPost("/api/settings", { quizLength: len }).catch(() => {});
    start({ runId: Date.now(), label: lbl + (extra ? ` (${extra})` : ""), mode, filters: { topic: mode === "topic" ? Number(topic) : null, difficulty: diff, format: fmt, missedScope: mode === "missed" ? missedScope : null }, qids, practice: mode === "missed" && missedScope === "all" });
  };
  return (
    <Page title="Quiz" summary="Pick what to practise. Every answer shows an explanation and a link to the exact lesson section.">
      <Section heading="Mode">
        <Segmented<"topic" | "mixed" | "missed"> options={[{ value: "topic", label: "By lesson" }, { value: "mixed", label: "Mixed" }, { value: "missed", label: `Missed only (${boot.deck?.dueCount || 0} due)` }]} value={mode} onChange={setMode} />
        {mode === "topic" && <Select label="Lesson" options={LESSONS.map(l => ({ value: String(l.n), label: `${isNote(l.n) ? lessonTag(l.n) : l.n}. ${l.title} (${questions.questions.filter(x => x.topic === l.n).length})` }))} value={topic} onChange={setTopic} />}
        {mode === "mixed" && <Segmented<"study" | "notes"> options={[{ value: "study", label: "Study lessons" }, { value: "notes", label: "Notes lessons" }]} value={fromNotes ? "notes" : "study"} onChange={v => swapTo(v === "notes" ? "#/quiz?from=notes" : "#/quiz")} />}
        {mode === "missed" && deck.length === 0 && <Callout tone="success" lead="Deck is empty">Questions you answer wrong in any quiz will show up here.</Callout>}
        {mode === "missed" && deck.length > 0 && <>
          <Segmented<"due" | "all"> options={[{ value: "due", label: "Due now" }, { value: "all", label: `Practise whole deck (${deck.length})` }]} value={missedScope} onChange={setMissedScope} />
          <Text>{missedScope === "due" ? "Correct answers on due questions move them up a box. Three spaced correct answers in a row (1, 3 and 7 days apart) and a question leaves the deck." : "Practice mode: answering early does not move a question up a box, but a wrong answer still resets it to box 1."}</Text>
        </>}
      </Section>
      <Section heading="Filters">
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
          <Segmented<"all" | Difficulty> options={[{ value: "all", label: "All levels" }, { value: "easy", label: `Easy (${counts("easy")})` }, { value: "medium", label: `Medium (${counts("medium")})` }, { value: "hard", label: `Hard (${counts("hard")})` }]} value={diff} onChange={setDiff} />
        </div>
        {/* Each box has a minimum width, but is never wider than the row: in a narrow window the row is narrower. */}
        <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
          <div style={{ minWidth: "min(240px, 100%)" }}><Select label="Question format" options={[{ value: "all", label: "All formats" }, ...(Object.keys(TYPE_LABEL) as Q["type"][]).map(k => ({ value: k, label: TYPE_LABEL[k] }))]} value={fmt} onChange={v => setFmt(v as "all" | Q["type"])} /></div>
          <div style={{ minWidth: "min(160px, 100%)" }}><Select label="Length" options={[{ value: "5", label: "5 questions" }, { value: "10", label: "10 questions" }, { value: "20", label: "20 questions" }, { value: "all", label: "All matching" }]} value={len} onChange={setLen} /></div>
        </div>
      </Section>
      <Section>
        <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <Button label={n ? `Start ${n} question${n === 1 ? "" : "s"}` : noneDue ? "Nothing due today" : "No questions match"} variant="primary" disabled={!n} onClick={go_} />
          <span style={{ ...t.font.label, color: t.text.secondary }}>{noneDue ? `None due today, next due ${nextDueText(boot.deck)}` : `${pool.length} match these filters`}</span>
        </div>
      </Section>
    </Page>
  );
}

/* ------------------------------------------------------------------ animated flow (what happens next) */
function FlowMini({ flow, upto, reveal, t }: { flow: Flow; upto: number; reveal: boolean; t: GrokTheme }) {
  const total = reveal ? upto + 1 : upto;           // steps 0..total-1 are drawn
  const [shown, setShown] = useState(0);             // how many have finished animating
  const [p, setP] = useState(0);
  const [pulse, setPulse] = useState(0);
  const [replay, setReplay] = useState(0);
  useEffect(() => { setShown(reveal ? upto : 0); setP(0); }, [replay, flow]);
  useEffect(() => { if (reveal) { setShown(s => Math.min(s, upto)); setP(0); } }, [reveal]);
  // once the answer is revealed and every step is drawn nothing moves any more, so the loop stops; Replay starts it again
  const idle = reveal && shown >= total;
  useEffect(() => {
    if (idle) return;
    let raf = 0; let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.max(0, now - last); last = now;
      setPulse(x => (x + dt / 900) % 1);
      setP(prev => { const n = prev + dt / 1100; if (n >= 1.25) { setShown(s => (s < total ? s + 1 : s)); return 0; } return n; });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [total, idle]);
  const W = 1000, top = 16, boxH = 50, rows = flow.steps.length;
  const H = top + boxH + 30 + Math.min(rows, upto + 2) * 46;
  const xs = flow.actors.map((_, k) => 110 + k * ((W - 220) / Math.max(flow.actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, flow.actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical;
  const active = shown < total ? shown : -1;
  const pending = !reveal && shown >= upto ? flow.steps[upto] : null;
  const cur = active >= 0 ? flow.steps[active] : shown > 0 ? flow.steps[shown - 1] : null;
  return (
    <div className="flow-mini">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block" }}>
        <defs><marker id="fm-ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
        {flow.actors.map((a, k) => (
          <g key={a.id}>
            <line x1={xs[k]} x2={xs[k]} y1={top + boxH} y2={H - 6} stroke={t.border.default} strokeDasharray="4 5" />
            <rect x={xs[k] - 90} y={top} width={180} height={boxH} rx={10} fill={t.fill.secondary} stroke={cat[k % cat.length]} strokeWidth={2} />
            <text x={xs[k]} y={top + (a.sub ? 22 : 30)} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{a.label}</text>
            {a.sub && <text x={xs[k]} y={top + 40} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{a.sub}</text>}
          </g>
        ))}
        {flow.steps.slice(0, total).map((s, k) => {
          if (k > shown) return null;
          const y = top + boxH + 28 + k * 46;
          const x1 = xOf(s.from), x2 = xOf(s.to);
          const isAct = k === active; const prog = isAct ? Math.min(p, 1) : 1;
          const xe = x1 + (x2 - x1) * prog;
          const isReveal = reveal && k === upto;
          const col = isReveal ? t.text.success : isAct ? t.text.accent : t.text.secondary;
          return (
            <g key={k} opacity={isAct || isReveal ? 1 : 0.6}>
              {x1 === x2 ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#fm-ah)" />
                : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={isAct ? 2.5 : 1.6} markerEnd={prog >= 1 ? "url(#fm-ah)" : undefined} />}
              {isAct && prog < 1 && x1 !== x2 && <circle cx={xe} cy={y} r={7} fill={col} />}
              <text x={x1 === x2 ? (x1 > W / 2 ? x1 - 12 : x1 + 50) : (x1 + x2) / 2} y={y - 7} textAnchor={x1 === x2 ? (x1 > W / 2 ? "end" : "start") : "middle"} fill={isAct || isReveal ? t.text.primary : t.text.secondary} fontSize={13} fontWeight={isAct || isReveal ? 600 : 400} fontFamily={t.font.family}>{`${k + 1}. ${s.label}`}</text>
            </g>
          );
        })}
        {pending && (() => {
          const y = top + boxH + 28 + upto * 46;
          const x1 = Math.min(...xs), x2 = Math.max(...xs);
          return <g opacity={0.45 + 0.55 * Math.abs(Math.sin(pulse * Math.PI))}>
            <line x1={x1 + 20} y1={y} x2={x2 - 20} y2={y} stroke={t.text.warning} strokeWidth={2} strokeDasharray="6 6" />
            <circle cx={(x1 + x2) / 2} cy={y} r={16} fill={t.text.warning} />
            <text x={(x1 + x2) / 2} y={y + 6} textAnchor="middle" fill="#fff" fontSize={18} fontWeight={700} fontFamily={t.font.family}>?</text>
            <text x={(x1 + x2) / 2} y={y - 22} textAnchor="middle" fill={t.text.primary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>{`${upto + 1}. What happens next?`}</text>
          </g>;
        })()}
      </svg>
      <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
        <Button label="Replay" onClick={() => setReplay(r => r + 1)} />
        <span style={{ ...t.font.label, color: t.text.secondary }}>{reveal ? flow.title : `${flow.title} · paused before step ${upto + 1}`}</span>
      </div>
      <StableCaption index={active >= 0 ? active : shown - 1} style={{ marginTop: 8, padding: 12, ...t.font.body2 }} items={flow.steps.slice(0, total).map(st => <><b>{st.label}.</b> {st.detail}</>)} />
    </div>
  );
}

/* ------------------------------------------------------------------ chain picker */
function ChainPick({ q, value, onPick, checked, t }: { q: Extract<Q, { type: "chain" }>; value: number | null; onPick: (i: number) => void; checked: boolean; t: GrokTheme }) {
  const [ph, setPh] = useState(0);
  // the dot walks only while there is something to pick
  useEffect(() => { if (checked) return; let raf = 0; const s = performance.now(); const tick = (n: number) => { setPh((Math.max(0, n - s) / 4200) % 1); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [checked]);
  const n = q.chain.length; const W = 760, rowH = 92, H = n * rowH + 20;
  // chain[0] is the leaf (bottom); last is the trust anchor (top)
  const yOf = (i: number) => H - 20 - i * rowH - 56;
  const cat = t.dataviz.categorical;
  const pulseIdx = ph * n;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", maxWidth: 760 }}>
        {q.chain.map((c, i) => {
          const y = yOf(i);
          const sel = value === i; const bad = checked && i === q.answer; const good = checked && i !== q.answer;
          const reached = !checked && pulseIdx >= i;
          const stroke = bad ? t.text.danger : sel ? t.text.accent : good ? t.text.success : cat[i % 3];
          return (
            <g key={i} className="chain-node" data-link={i} style={{ cursor: checked ? "default" : "pointer" }} role="button" tabIndex={checked ? -1 : 0} aria-pressed={sel} aria-disabled={checked || undefined}
              aria-label={`${c.label}. ${c.detail}` + (checked ? `. ${sel ? "Your answer. " : ""}${bad ? "Broken here" : "Valid"}` : "")}
              onClick={() => !checked && onPick(i)} onKeyDown={e => { if (!checked && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); onPick(i); } }}>
              <rect className="chain-ring" x={53} y={y - 7} width={W - 106} height={70} rx={17} fill="none" stroke="transparent" strokeWidth={2} />
              {i < n - 1 && <line x1={W / 2} y1={y} x2={W / 2} y2={y - rowH + 56} stroke={t.border.strong} strokeWidth={3} strokeDasharray="5 5" />}
              <rect x={60} y={y} width={W - 120} height={56} rx={12} fill={sel || bad ? (bad ? t.fill.dangerSubtle : t.fill.accentSubtle) : t.fill.secondary} stroke={stroke} strokeWidth={sel || bad ? 3 : 2} opacity={reached || checked || sel ? 1 : 0.75} />
              <text x={84} y={y + 24} fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>{c.label}</text>
              <text x={84} y={y + 44} fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>{c.detail}</text>
              {checked && <text x={W - 84} y={y + 33} textAnchor="end" fontSize={14} fontWeight={600} fontFamily={t.font.family} fill={bad ? t.text.danger : t.text.success}>{(sel ? "Your answer · " : "") + (bad ? "Broken here" : "Valid")}</text>}
            </g>
          );
        })}
        {!checked && (() => { const i = Math.min(n - 1, Math.floor(pulseIdx)); const fr = pulseIdx - i; const y = yOf(i) + 28 - fr * (i < n - 1 ? rowH : 0); return <circle cx={W / 2 + (W / 2 - 80)} cy={y} r={8} fill={t.text.accent} opacity={0.85} />; })()}
      </svg>
      <div style={{ ...t.font.label, color: t.text.secondary }}>The dot walks the chain from the leaf up to the trust anchor. Pick the certificate where validation fails.</div>
    </div>
  );
}

/** In the Notes a chain is a line of argument and not a certificate chain: it reads from the top down, and its text wraps on a phone. */
function StepPick({ q, value, onPick, checked, t }: { q: Extract<Q, { type: "chain" }>; value: number | null; onPick: (i: number) => void; checked: boolean; t: GrokTheme }) {
  return (
    <div>
      <div style={{ ...t.font.label, color: t.text.secondary, marginBottom: 10 }}>Read the links from the top down and pick the one that breaks.</div>
      <div className="choices">
        {q.chain.map((c, i) => {
          const sel = value === i, bad = checked && i === q.answer;
          return (
            <button key={i} type="button" data-link={i} aria-pressed={sel} disabled={checked} onClick={() => onPick(i)} className={"choice chain-node" + (sel ? " sel" : "") + (bad ? " wrong" : "")}>
              <span style={{ fontWeight: 600 }}>{i + 1}. {c.label}</span>
              <span style={{ fontSize: 14, color: t.text.secondary }}>{c.detail}</span>
              {checked && <span className={"choice-tag " + (bad ? "bad" : "ok")}>{(sel ? "Your answer · " : "") + (bad ? "This link breaks" : "This link holds")}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ order list (drag and drop + arrows) */
function moveItem(a: number[], from: number, to: number): number[] {
  const b = a.slice(); const [x] = b.splice(from, 1); b.splice(to, 0, x); return b;
}
function OrderList({ q, given, setGiven, checked }: { q: Extract<Q, { type: "order" }>; given: number[]; setGiven: (g: Given) => void; checked: boolean }) {
  const rows = useRef<(HTMLLIElement | null)[]>([]);
  const [drag, setDrag] = useState<{ from: number; to: number; dy: number; id: number } | null>(null);
  const start = useRef<{ y: number; mids: number[] } | null>(null);
  const [live, setLive] = useState("");
  const target = (y: number, from: number) => (start.current ? start.current.mids.filter((m, k) => k !== from && m < y).length : from);
  const onDown = (e: RPointerEvent<HTMLLIElement>, pos: number) => {
    if (checked) return;
    const el = e.target as HTMLElement;
    if (el.closest("button")) return;
    if (e.pointerType !== "mouse" && !el.closest(".order-handle")) return;   // touch/pen: drag from the handle so the page still scrolls
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    start.current = { y: e.clientY, mids: rows.current.slice(0, given.length).map(r => { const b = r!.getBoundingClientRect(); return b.top + b.height / 2; }) };
    setDrag({ from: pos, to: pos, dy: 0, id: e.pointerId });
  };
  const onMove = (e: RPointerEvent<HTMLLIElement>) => {
    if (!drag || e.pointerId !== drag.id || !start.current) return;
    setDrag({ ...drag, dy: e.clientY - start.current.y, to: target(e.clientY, drag.from) });
  };
  const onUp = (e: RPointerEvent<HTMLLIElement>) => {
    if (!drag || e.pointerId !== drag.id) return;
    const to = start.current ? target(e.clientY, drag.from) : drag.from;
    if (to !== drag.from) { setGiven(moveItem(given, drag.from, to)); setLive(`Moved "${q.items[given[drag.from]]}" to position ${to + 1}.`); }
    setDrag(null); start.current = null;
  };
  const cancel = () => { setDrag(null); start.current = null; };
  useEffect(() => { if (!drag) return; const k = (e: KeyboardEvent) => { if (e.key === "Escape") cancel(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [!!drag]);
  const mv = (pos: number, d: number) => { const j = pos + d; if (j < 0 || j >= given.length) return; setGiven(moveItem(given, pos, j)); setLive(`Moved "${q.items[given[pos]]}" to position ${j + 1}.`); };
  const lineAt = (pos: number): "" | " drop-before" | " drop-after" => {
    if (!drag || drag.to === drag.from) return "";
    if (drag.to < drag.from) return pos === drag.to ? " drop-before" : "";
    return pos === drag.to ? " drop-after" : "";
  };
  return (
    <>
      {!checked && <div className="order-hint">Drag a row into place (on a touch screen, drag it by its number). The Up and Down buttons on a row, and the arrow keys on its number, work too.</div>}
      <div className={"order-wrap" + (drag ? " is-dragging" : "")}>
      <ol className={"order" + (drag ? " dragging-list" : "")}>
        {given.map((idx, pos) => {
          const rowOk = checked ? idx === pos : null;
          const isDrag = drag?.from === pos;
          return (
            <li key={idx} ref={el => { rows.current[pos] = el; }} data-pos={pos}
              className={"order-row" + (rowOk === true ? " right" : rowOk === false ? " wrong" : "") + (isDrag ? " dragging" : "") + lineAt(pos) + (checked ? "" : " can-drag")}
              style={isDrag ? { transform: `translateY(${drag!.dy}px)` } : undefined}
              onPointerDown={e => onDown(e, pos)} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={cancel}>
              {!checked && <span className="order-handle" role="button" tabIndex={0} aria-label={`Drag to reorder: ${q.items[idx]}. Use the up and down arrow keys to move it.`} title="Drag to reorder"
                onKeyDown={e => { if (e.key === "ArrowUp") { e.preventDefault(); mv(pos, -1); } else if (e.key === "ArrowDown") { e.preventDefault(); mv(pos, 1); } }}>{pos + 1}</span>}
              {checked && <span className="order-num">{pos + 1}</span>}<span className="order-text">{q.items[idx]}</span>
              {!checked && <span className="order-btns"><button className="kit-btn kit-btn-outline" aria-label="Move up" disabled={pos === 0} onClick={() => mv(pos, -1)}>Up</button><button className="kit-btn kit-btn-outline" aria-label="Move down" disabled={pos === given.length - 1} onClick={() => mv(pos, 1)}>Down</button></span>}
              {checked && rowOk === false && <span className="order-fix">Should be: {q.items[pos]}</span>}
            </li>
          );
        })}
      </ol>
      </div>
      <div className="sr-only" aria-live="polite">{live}</div>
    </>
  );
}

/* ------------------------------------------------------------------ question card */
function QuestionCard({ q, bank, given, setGiven, checked, onOpenLesson, onTryAgain, practice, firstOk, orderKey }: { q: Q; bank: QBank; given: Given; setGiven: (g: Given) => void; checked: boolean; onOpenLesson: (q: Q) => void; onTryAgain?: () => void; practice?: number; firstOk?: boolean; orderKey: string }) {
  const t = useGrokTheme();
  // Options are shown in a fresh random order for every quiz start, retake and practice retry (orderKey names the
  // one this card belongs to). The stored answer is always the ORIGINAL index, so scoring and the quiz history
  // never depend on positions.
  const { order, termOrder, defOrder } = useMemo(() => {
    const had = ORDERS.get(orderKey);
    if (had) return had;
    const terms = q.type === "match" ? shuffle(q.pairs.map((_, i) => i)) : [];
    const made: Orders = {
      order: q.type === "mcq" || q.type === "next" ? shuffle(q.choices.map((_, i) => i)) : [],
      termOrder: terms,
      defOrder: q.type === "match" ? shuffleAvoiding(q.pairs.map((_, i) => i), terms) : [],
    };
    ORDERS.set(orderKey, made);
    return made;
  }, [orderKey]);
  useEffect(() => {
    if (q.type === "order" && given === null) setGiven(startingOrder(q.items.length));
    if (q.type === "match" && given === null) setGiven(q.pairs.map(() => -1));
  }, [q.id]);
  const ok = checked ? isCorrect(q, given) : null;
  const choiceBtn = (label: ReactNode, idx: number | boolean, key: string | number) => {
    const sel = given === idx;
    const right = checked && ((q.type === "tf" && q.answer === idx) || ((q.type === "mcq" || q.type === "next") && q.answer === idx));
    const wrong = checked && sel && !right;
    return <button key={key} type="button" aria-pressed={sel} className={"choice" + (sel ? " sel" : "") + (right ? " right" : "") + (wrong ? " wrong" : "")} disabled={checked} onClick={() => setGiven(idx)}><span>{label}</span>{right && <span className="choice-tag ok">{sel ? "Your answer · correct" : "Correct answer"}</span>}{wrong && <span className="choice-tag bad">Your answer</span>}</button>;
  };
  return (
    <div className={"qcard" + (practice ? " practice" : "")}>
      {practice ? <div className="practice-note" role="note">Practice retry{practice > 1 ? ` ${practice}` : ""} · this try does not change your score, history or missed deck. Your first answer was {firstOk ? "correct" : "not correct"} and that is the one that counts.</div> : null}
      <div className="qmeta">
        <span>{TYPE_LABEL[q.type]}</span><span>·</span><span>{lessonWord(q.topic)} · {LESSONS[q.topic - 1]?.short}</span><span>·</span><span className={"diff " + q.difficulty}>{q.difficulty}</span>
      </div>
      <div className="qprompt">{q.prompt}</div>
      {q.type === "next" && bank.flows[q.flow] && <FlowMini flow={bank.flows[q.flow]} upto={q.pauseAfter} reveal={checked} t={t} />}
      {(q.type === "mcq" || q.type === "next") && <div className="choices">{order.map(i => choiceBtn(q.choices[i], i, i))}</div>}
      {q.type === "tf" && <div className="choices tf">{choiceBtn("True", true, "t")}{choiceBtn("False", false, "f")}</div>}
      {q.type === "chain" && (isNote(q.topic) ? <StepPick q={q} value={typeof given === "number" ? given : null} onPick={i => setGiven(i)} checked={checked} t={t} /> : <ChainPick q={q} value={typeof given === "number" ? given : null} onPick={i => setGiven(i)} checked={checked} t={t} />)}
      {q.type === "match" && Array.isArray(given) && (
        <div className="match">
          {termOrder.map(i => {
            const p = q.pairs[i];
            const v = (given as number[])[i];
            const rowOk = checked ? v === i : null;
            return (
              <div key={i} className={"match-row" + (rowOk === true ? " right" : rowOk === false ? " wrong" : "")}>
                <span className="match-term">{p[0]}</span>
                <select className="kit-field" aria-label={p[0]} data-pair={i} disabled={checked} value={v} onChange={e => { const g = (given as number[]).slice(); g[i] = Number(e.target.value); setGiven(g); }}>
                  <option value={-1}>Choose a match…</option>
                  {defOrder.map(d => <option key={d} value={d}>{q.pairs[d][1]}</option>)}
                </select>
                {checked && rowOk === false && <span className="match-fix">Correct: {p[1]}</span>}
              </div>
            );
          })}
        </div>
      )}
      {q.type === "order" && Array.isArray(given) && <OrderList q={q} given={given as number[]} setGiven={setGiven} checked={checked} />}
      {checked && (
        <div className={"feedback " + (ok ? "ok" : "bad")} role="status">
          <div className="fb-head">{ok ? "Correct" : "Not quite"}{practice ? <span className="fb-practice"> (practice retry)</span> : null}</div>
          {!ok && <div className="fb-correct"><b>Answer:</b> {describeCorrect(q)}</div>}
          <div>{q.explanation}</div>
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "center", marginTop: 10 }}>
            {onTryAgain && !ok && <button type="button" className="kit-btn kit-btn-outline" onClick={onTryAgain}>Try again</button>}
            <button type="button" className="linkish" onClick={() => onOpenLesson(q)}>{`Open ${isNote(q.topic) ? lessonTag(q.topic) : `lesson ${q.topic}`} at this section`}</button>
          </div>
        </div>
      )}
    </div>
  );
}

function answered(q: Q, g: Given): boolean {
  if (g === null || g === undefined) return false;
  if (q.type === "match") return Array.isArray(g) && g.every(v => v >= 0);
  return true;
}

/* ------------------------------------------------------------------ lesson drawer */
export function LessonDrawer({ q, onClose }: { q: Q | null; onClose: () => void }) {
  const [nonce, setNonce] = useState(0);
  useEffect(() => { if (q) setNonce(n => n + 1); }, [q?.id]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, []);
  const bar = useRef<HTMLDivElement>(null);
  const shown = !!q;
  useEffect(() => {
    if (!shown) return;
    const from = document.activeElement as HTMLElement | null;
    bar.current?.querySelector("button")?.focus();
    return () => { if (from && document.contains(from)) from.focus(); };
  }, [shown]);
  if (!q) return null;
  return (
    <div className="drawer-scrim" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="drawer" role="dialog" aria-modal="true" aria-label="Lesson section">
        <div className="drawer-bar" ref={bar}>
          <Button label="← Back to the quiz" variant="primary" onClick={onClose} />
          <Button label="Open full lesson (leaves the quiz)" onClick={() => { onClose(); go(lessonHref(q)); }} />
        </div>
        <div className="drawer-body">
          <LessonView n={q.topic} s={q.anchor.section} f={q.anchor.folds || []} nonce={nonce} scroller=".drawer-body" inDrawer />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ quiz run */
export function QuizRun({ cfg, questions, onDone, setCfg }: { cfg: QuizConfig; questions: QBank | null; onDone: () => void; setCfg: (c: QuizConfig | null) => void }) {
  const t = useGrokTheme();
  const { confirm, toast } = useModal();
  const list = useMemo(() => (questions ? cfg.qids.map(id => questions.questions.find(q => q.id === id)).filter(Boolean) as Q[] : []), [questions, cfg.runId]);
  // The shell mounts this page again each time the reader comes back to the quiz; it then starts from what RUN kept.
  const kept = RUN && RUN.id === cfg.runId ? RUN.state : null;
  const [i, setI] = useState(kept ? kept.i : 0);
  const [given, setGiven] = useState<Given[]>(() => (kept ? kept.given : cfg.qids.map(() => null)));
  const [checked, setChecked] = useState<boolean[]>(() => (kept ? kept.checked : cfg.qids.map(() => false)));
  // Practice retries: only the FIRST checked answer (given/checked above) is scored and saved.
  const [retry, setRetry] = useState<(Retry | null)[]>(() => (kept ? kept.retry : cfg.qids.map(() => null)));
  const [result, setResult] = useState<RunResult | null>(kept ? kept.result : null);
  const [drawer, setDrawer] = useState<Q | null>(null);
  // The start is the reader's own clock time with no zone, written the way the finish is (the server's now_iso
  // and the web copy's localNow). toISOString would give UTC, and the two times of one attempt would disagree.
  const startedAt = useRef(kept ? kept.startedAt : localNow());
  const saving = useRef(false);
  // Drawn again while the save of this run is under way (the reader left the quiz and came back before the server
  // had answered): wait for that save and show its result. Until it is in, See results does nothing more.
  useEffect(() => {
    const save = SAVES.get(cfg.runId);
    if (!save || result) return;
    let here = true;
    saving.current = true;
    save.then(r => { if (here) setResult(r); }, () => { saving.current = false; });
    return () => { here = false; };
  }, []);
  // A run opens at the top of the page with the keyboard on the page area, and so do its results. The button that
  // was pressed is gone with its question, and the results would otherwise stand at the last question's scroll
  // position, with the score out of view. After Back the shell then returns to the reader's place.
  useEffect(() => {
    const m = document.querySelector<HTMLElement>(".main");
    m?.scrollTo({ top: 0 });
    m?.focus({ preventScroll: true });
  }, [!!result]);
  useEffect(() => {
    if (!RUN || RUN.id !== cfg.runId) {
      for (const k of Array.from(ORDERS.keys())) if (!k.includes(String(cfg.runId))) ORDERS.delete(k);
      for (const k of Array.from(SAVES.keys())) if (k !== cfg.runId) SAVES.delete(k);
    }
    RUN = { id: cfg.runId, state: { i, given, checked, retry, result, startedAt: startedAt.current } };
  }, [i, given, checked, retry, result]);
  if (!questions) return <Page title="Quiz"><Text>Loading…</Text></Page>;
  if (!list.length) return <Page title="Quiz"><Text>No questions in this quiz.</Text><Button label="Back to quiz setup" onClick={() => go("#/quiz")} /></Page>;
  const q = list[i];
  const setG = (g: Given) => setGiven(a => { const b = a.slice(); b[i] = g; return b; });
  const check = () => setChecked(a => { const b = a.slice(); b[i] = true; return b; });
  const r = retry[i];
  const setR = (v: Retry | null) => setRetry(a => { const b = a.slice(); b[i] = v; return b; });
  const tryAgain = () => setR({ n: (r?.n || 0) + 1, given: null, checked: false });
  const finish = async () => {
    if (saving.current) return; saving.current = true;
    const items = list.map((qq, k) => ({ qid: qq.id, correct: isCorrect(qq, given[k]), given: given[k] }));
    try {
      // one save for one run, also when this page was left and drawn again while the save was under way
      let save = SAVES.get(cfg.runId);
      if (!save) {
        save = apiPost("/api/attempts", { mode: cfg.mode, label: cfg.label, filters: cfg.filters, startedAt: startedAt.current, retakeOf: cfg.retakeOf ?? null, items }) as Promise<RunResult>;
        SAVES.set(cfg.runId, save);
      }
      const r = await save;
      // Keep the result with the run before the page is told. The shell reads it while it draws (the page's name in
      // the top bar), and this page may have been left by now.
      if (RUN && RUN.id === cfg.runId) RUN = { id: RUN.id, state: { ...RUN.state, result: r } };
      setResult(r); onDone();
    } catch (e) { SAVES.delete(cfg.runId); toast("Could not save this attempt: " + (e as Error).message, "danger"); saving.current = false; }
  };
  const leave = async () => {
    if (checked.some(Boolean) && !result) {
      const ok = await confirm({ title: "Leave this quiz?", confirmLabel: "Leave without saving", safe: true, body: <span>Answers so far will not be saved to your history or missed deck.</span> });
      if (!ok) return;
    }
    RUN = null;
    // Only when the address has already changed: "Leave without saving" was pressed in the moment between a Back
    // and its hashchange. The quiz is dropped and the page on screen stays. Ordinarily a Back under the open
    // question closes it as cancelled (modal.tsx), and the quiz is kept.
    if (!location.hash.startsWith("#/quiz/run")) { setCfg(null); return; }
    // Go back to the page the quiz was started from (the setup page, Missed questions, the mind map), and forget the
    // quiz once that page has arrived. Forgetting it first would draw this address with no quiz in it, and the shell
    // would turn the entry into a second setup page (noRun in main.tsx).
    const gone = () => { window.removeEventListener("hashchange", gone); if (!location.hash.startsWith("#/quiz/run")) setCfg(null); };
    window.addEventListener("hashchange", gone);
    history.back();
  };
  if (result) return <Results cfg={cfg} list={list} given={given} result={result} setCfg={setCfg} openLesson={setDrawer} drawer={drawer} closeDrawer={() => setDrawer(null)} />;
  // counted over the questions that exist: a saved id that has left the bank must not keep the results shut
  const allChecked = list.every((_, k) => checked[k]);
  const done = list.filter((_, k) => checked[k]).length;
  const score = list.filter((qq, k) => checked[k] && isCorrect(qq, given[k])).length;
  return (
    <Page title={cfg.label} summary={cfg.practice ? "Practice run: early correct answers don't move questions up a box." : undefined}>
      <Section>
        <div className="quiz-top">
          <div className="progress"><div style={{ width: `${(done / list.length) * 100}%` }} /></div>
          <span style={{ ...t.font.label, color: t.text.secondary }}>Question {i + 1} of {list.length} · {score} correct so far</span>
          <Button label="Leave quiz" onClick={leave} />
        </div>
      </Section>
      <Section>
        {r ? <QuestionCard key={q.id + cfg.runId + "-retry" + r.n} orderKey={q.id + cfg.runId + "-retry" + r.n} q={q} bank={questions} given={r.given} setGiven={g => setRetry(a => { const b = a.slice(); const cur = b[i]; if (cur) b[i] = { ...cur, given: g }; return b; })} checked={r.checked} onOpenLesson={setDrawer} onTryAgain={tryAgain} practice={r.n} firstOk={isCorrect(q, given[i])} />
          : <QuestionCard key={q.id + cfg.runId} orderKey={q.id + cfg.runId} q={q} bank={questions} given={given[i]} setGiven={setG} checked={checked[i]} onOpenLesson={setDrawer} onTryAgain={checked[i] ? tryAgain : undefined} />}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "space-between" }}>
          <Button label="← Previous" disabled={i === 0} onClick={() => setI(i - 1)} />
          {r && !r.checked ? <span style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Button label="Back to my first answer" onClick={() => setR(null)} /><Button label="Check practice answer" variant="primary" disabled={!answered(q, r.given)} onClick={() => setR({ ...r, checked: true })} /></span>
            : !checked[i] ? <Button label="Check answer" variant="primary" disabled={!answered(q, given[i])} onClick={check} />
            : i < list.length - 1 ? <Button label="Next question →" variant="primary" onClick={() => setI(i + 1)} />
            : <Button label="See results" variant="primary" disabled={!allChecked} onClick={finish} />}
        </div>
        {checked[i] && i === list.length - 1 && !allChecked && <Callout tone="warning" lead="Unanswered questions">Go back and answer every question to see your results.</Callout>}
      </Section>
      <LessonDrawer q={drawer} onClose={() => setDrawer(null)} />
    </Page>
  );
}

/** A missed answer next to the correct one. Ordering and matching answers are lined up row by row so the
    wrong positions stand out; the other formats are one line each. */
function AnswerCompare({ q, g }: { q: Q; g: Given }) {
  if (q.type === "order" && Array.isArray(g) && g.length === q.items.length) {
    return (
      <div className="cmp" role="group" aria-label="Your order next to the correct order">
        <span className="cmp-h" /><span className="cmp-h">Your order</span><span className="cmp-h">Correct order</span>
        {(g as number[]).map((idx, pos) => [
          <span key={"n" + pos} className="cmp-n">{pos + 1}</span>,
          <span key={"y" + pos} className={idx === pos ? "" : "cmp-bad"}>{q.items[idx]}</span>,
          <span key={"c" + pos}>{q.items[pos]}</span>,
        ])}
      </div>
    );
  }
  if (q.type === "match" && Array.isArray(g) && g.length === q.pairs.length) {
    return (
      <div className="cmp cmp-match" role="group" aria-label="Your matches next to the correct ones">
        <span className="cmp-h" /><span className="cmp-h">Your match</span><span className="cmp-h">Correct match</span>
        {q.pairs.map((p, i) => { const d = (g as number[])[i]; return [
          <span key={"n" + i} className="cmp-term">{p[0]}</span>,
          <span key={"y" + i} className={d === i ? "" : "cmp-bad"}>{q.pairs[d]?.[1] ?? "No answer"}</span>,
          <span key={"c" + i}>{p[1]}</span>,
        ]; })}
      </div>
    );
  }
  return <div className="review-detail">Your answer: {describeAnswer(q, g)}<br />Correct: {describeCorrect(q)}</div>;
}

const OUTCOME: Record<string, string> = { added: "added to the missed deck (due tomorrow)", reset: "back to box 1 of the missed deck (due tomorrow)", box2: "moved to box 2 (next review in 3 days)", box3: "moved to box 3 (next review in 7 days)", graduated: "mastered and left the missed deck", early: "practised early (no box change)", none: "" };

function Results({ cfg, list, given, result, setCfg, openLesson, drawer, closeDrawer }: { cfg: QuizConfig; list: Q[]; given: Given[]; result: RunResult; setCfg: (c: QuizConfig) => void; openLesson: (q: Q) => void; drawer: Q | null; closeDrawer: () => void }) {
  const t = useGrokTheme();
  const pct = Math.round((result.correct / result.total) * 100);
  const missed = list.filter((q, k) => !isCorrect(q, given[k]));
  const retake = (ids: string[], label: string) => { setCfg({ ...cfg, runId: Date.now(), qids: runOrder(ids, list.map(x => x.id).filter(x => ids.includes(x))), label, retakeOf: result.id }); go("#/quiz/run"); };
  return (
    <Page title={`Score: ${result.correct} / ${result.total} (${pct}%)`} summary={cfg.label}>
      <Section>
        <div className="score-ring" aria-hidden>
          <svg viewBox="0 0 120 120" width="120" height="120">
            <circle cx="60" cy="60" r="50" fill="none" stroke={t.fill.secondary} strokeWidth="12" />
            <circle cx="60" cy="60" r="50" fill="none" stroke={pct >= 80 ? t.text.success : pct >= 50 ? t.dataviz.categorical[1] : t.text.danger} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 314} 314`} transform="rotate(-90 60 60)" className="ring-anim" />
            <text x="60" y="67" textAnchor="middle" fontSize="24" fontWeight="700" fill={t.text.primary} fontFamily={t.font.family}>{pct}%</text>
          </svg>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button label="Retake this quiz" variant="primary" onClick={() => retake(cfg.qids, "Retake · " + cfg.label.replace(/^Retake( missed)? · /, ""))} />
          {missed.length > 0 && <Button label={`Retake the ${missed.length} I missed`} onClick={() => retake(missed.map(m => m.id), "Retake missed · " + cfg.label.replace(/^Retake( missed)? · /, ""))} />}
          <Button label="New quiz" onClick={() => go("#/quiz")} />
          <Button label="Missed questions" onClick={() => go("#/missed")} />
          <Button label="Quiz history" onClick={() => go("#/history")} />
        </div>
      </Section>
      <Section heading="Question by question">
        {list.map((q, k) => {
          const ok = isCorrect(q, given[k]);
          const oc = OUTCOME[result.deck[q.id] || "none"];
          return (
            <div key={q.id} className={"review-row " + (ok ? "ok" : "bad")}>
              <div className="review-head"><span>{k + 1}. {q.prompt}</span><span className="review-status">{ok ? "Correct" : "Missed"}</span></div>
              {!ok && <AnswerCompare q={q} g={given[k]} />}
              <div className="review-detail">{q.explanation}</div>
              <div className="review-foot">
                {oc && <span className="pill">{oc}</span>}
                <button className="linkish" onClick={() => openLesson(q)}>{`${lessonWord(q.topic)} section →`}</button>
              </div>
            </div>
          );
        })}
      </Section>
      <LessonDrawer q={drawer} onClose={closeDrawer} />
    </Page>
  );
}

/* ------------------------------------------------------------------ missed deck */
export function MissedDeck({ questions, boot, refresh, start }: { questions: QBank | null; boot: Boot; refresh: () => void; start: (c: QuizConfig) => void }) {
  const t = useGrokTheme();
  // The deck is the one in the start data, as for the count in the menu and on Home, so the pages cannot disagree.
  // The start data is read again when this page opens, and when the date changes while it stays open (main.tsx).
  const deck: DeckView = boot.deck;
  useEffect(() => { refresh(); }, []);
  if (!questions || !deck) return <Page title="Missed questions"><Text>Loading…</Text></Page>;
  const byId = new Map(questions.questions.map(q => [q.id, q] as [string, Q]));
  // a saved id that has left the bank can never be answered, so it is not offered for review
  const items = deck.items.filter(x => byId.has(x.qid));
  const due = items.filter(x => x.isDue);
  const run = (ids: string[], practice: boolean) => start({ runId: Date.now(), label: practice ? "Missed questions · practice all" : "Missed questions · due", mode: "missed", filters: { missedScope: practice ? "all" : "due" }, qids: runOrder(ids), practice });
  const fmtDate = (d: string) => new Date(d + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  return (
    <Page title="Missed questions" summary="Questions you got wrong come back on a schedule until you get them right three times in a row, spaced over days.">
      <Section>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <Button label={due.length ? `Review ${due.length} due now` : "Nothing due today"} variant="primary" disabled={!due.length} onClick={() => run(due.map(d => d.qid), false)} />
          <Button label={`Practise all ${items.length}`} disabled={!items.length} onClick={() => run(items.map(d => d.qid), true)} />
          <span style={{ ...t.font.label, color: t.text.secondary }}>Today: {fmtDate(deck.today)} · {deck.graduated} mastered so far</span>
        </div>
      </Section>
      <Section heading="How the schedule works">
        <div className="leitner">
          {[{ b: "Miss", d: "Enters box 1" }, { b: "Box 1", d: "Due 1 day later" }, { b: "Box 2", d: "Due 3 days later" }, { b: "Box 3", d: "Due 7 days later" }, { b: "Mastered", d: "Leaves the deck" }].map((s, k) => (
            <div key={k} className="leitner-step" style={{ animationDelay: `${k * 0.35}s` }}><div className="leitner-box">{s.b}</div><div className="leitner-d">{s.d}</div></div>
          ))}
        </div>
        <Text>A correct answer on or after the due date moves the question up one box. A correct answer in box 3 means three spaced correct answers in a row, so it leaves the deck. A wrong answer at any time sends it back to box 1, due the next day. Practising before the due date is fine but does not move it up. Days are calendar days on this computer.</Text>
      </Section>
      {items.length > 0 ? (
        <Section heading={`In the deck (${items.length})`}>
          <Table columns={["Question", "Lesson", "Box", "Next review", "Misses"]} rows={items.map(x => {
            const q = byId.get(x.qid);
            return [q ? q.prompt : x.qid, q ? `${isNote(q.topic) ? lessonTag(q.topic) : q.topic}. ${LESSONS[q.topic - 1]?.short}` : "—", `${x.box} of 3`, x.isDue ? { text: "Due now", tone: "warning" as const } : fmtDate(x.due), String(x.misses)];
          })} />
        </Section>
      ) : <Section><Callout tone="success" lead="Deck is empty">Questions you answer wrong in any quiz will show up here.</Callout></Section>}
    </Page>
  );
}

/* ------------------------------------------------------------------ history */
/** The list of quiz attempts. It is a section of About and settings, not a page of its own; one attempt still opens
    as a page. The section is folded, with the count in its heading, so a long list does not push the settings under it
    out of sight. focus: the reader came for the history, so it starts open and is scrolled to once it has loaded.
    The page gives it a new key after a clear or a reset, which loads the list again. */
export function HistorySection({ focus }: { focus?: boolean }) {
  const t = useGrokTheme();
  const [rows, setRows] = useState<any[] | null>(null);
  useEffect(() => { apiGet("/api/attempts").then(r => setRows(r.attempts)).catch(() => setRows([])); }, []);
  // Scroll the page area only. A bare scrollIntoView() also moves every scrollable ancestor, and took the top bar with it.
  useEffect(() => {
    if (!focus || !rows || cameByHistory()) return;      // after Back the shell returns to the reader's place
    const el = document.getElementById("quiz-history"), sc = el?.closest<HTMLElement>(".main");
    if (el && sc) sc.scrollTop += el.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12;
  }, [focus, !!rows]);
  const fmt = (s: string) => new Date(s).toLocaleString(undefined, { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  return (
    <Section heading={rows ? `Quiz history · ${rows.length} attempt${rows.length === 1 ? "" : "s"}` : "Quiz history"} id="quiz-history" collapsible defaultOpen={!!focus}>
      {!rows ? <Text>Loading…</Text> : rows.length === 0 ? (
        <Text>No attempts yet. Finish a quiz and it will appear here.</Text>
      ) : (
        <>
          <Text>Newest first. Open one to see each question, your answer and a link to the lesson.</Text>
          <div className="hist">
            {rows.map(r => {
              const pct = Math.round((r.correct / r.total) * 100);
              return (
                <a key={r.id} href={`#/history/${r.id}`} className="hist-row">
                  <span className="hist-date">{fmt(r.finished_at)}</span>
                  <span className="hist-label">{r.label}{r.retake_of ? <span className="pill">retake</span> : null}</span>
                  <span className="hist-bar"><span style={{ width: `${pct}%`, background: pct >= 80 ? t.text.success : pct >= 50 ? t.dataviz.categorical[1] : t.text.danger }} /></span>
                  <span className="hist-score">{r.correct}/{r.total} · {pct}%</span>
                </a>
              );
            })}
          </div>
        </>
      )}
    </Section>
  );
}

export function HistoryDetail({ id, questions, start }: { id: number; questions: QBank | null; start: (c: QuizConfig) => void }) {
  const [a, setA] = useState<any | null>(null);
  const [drawer, setDrawer] = useState<Q | null>(null);
  useEffect(() => { apiGet(`/api/attempts/${id}`).then(setA).catch(() => setA({ error: true })); }, [id]);
  if (!a || !questions) return <Page title="Attempt"><Text>Loading…</Text></Page>;
  if (a.error) return <Page title="Attempt not found"><Button label="Quiz history" onClick={() => go("#/history")} /></Page>;
  const byId = new Map(questions.questions.map(q => [q.id, q] as [string, Q]));
  const items: { qid: string; correct: number; given: string }[] = a.items;
  const pct = Math.round((a.correct / a.total) * 100);
  const qids = items.map(x => x.qid).filter(x => byId.has(x));
  const missed = items.filter(x => !x.correct).map(x => x.qid).filter(x => byId.has(x));
  let filters: Record<string, unknown> = {};
  try { const f = JSON.parse(a.filters || "{}"); if (f && typeof f === "object") filters = f; } catch { /* keep {} */ }
  return (
    <Page title={`${a.label}`} summary={`${new Date(a.finished_at).toLocaleString()} · ${a.correct} of ${a.total} correct (${pct}%)`}>
      <Section>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button label="Retake this quiz" variant="primary" onClick={() => start({ runId: Date.now(), label: "Retake · " + a.label.replace(/^Retake( missed)? · /, ""), mode: a.mode, filters, qids: runOrder(qids, qids), retakeOf: a.id })} />
          {missed.length > 0 && <Button label={`Retake the ${missed.length} missed`} onClick={() => start({ runId: Date.now(), label: "Retake missed · " + a.label.replace(/^Retake( missed)? · /, ""), mode: a.mode, filters, qids: runOrder(missed, missed), retakeOf: a.id })} />}
          <Button label="← Quiz history" onClick={() => go("#/history")} />
        </div>
      </Section>
      <Section heading="Question by question">
        {items.map((x, k) => {
          const q = byId.get(x.qid);
          if (!q) return <div key={k} className="review-row bad">Question {x.qid} is no longer in the bank.</div>;
          let g: Given = null; try { g = JSON.parse(x.given); } catch { g = null; }
          return (
            <div key={k} className={"review-row " + (x.correct ? "ok" : "bad")}>
              <div className="review-head"><span>{k + 1}. {q.prompt}</span><span className="review-status">{x.correct ? "Correct" : "Missed"}</span></div>
              {!x.correct && <AnswerCompare q={q} g={g} />}
              <div className="review-detail">{q.explanation}</div>
              <div className="review-foot"><span className="pill">{TYPE_LABEL[q.type]} · {q.difficulty}</span><button className="linkish" onClick={() => setDrawer(q)}>{`${lessonWord(q.topic)} section →`}</button></div>
            </div>
          );
        })}
      </Section>
      <LessonDrawer q={drawer} onClose={() => setDrawer(null)} />
    </Page>
  );
}
