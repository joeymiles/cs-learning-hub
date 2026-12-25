/* Incident cases: the learner is given a failure as a client sees it, chooses what to inspect, and names the cause.
   The lessons explain how each part works; a case asks which part broke. Every case is data (app-src/content/cases.json):
   the checks, what each one shows, the possible causes and the lesson parts that explain them. tooling/validate_data.py
   checks that file, including that every lesson link exists.
   A case must not give its cause away before it is solved: its address is a neutral id, the causes are shuffled on
   every run, a wrong answer says only that it is wrong (the reasons are shown once the case is solved), and the lesson
   names appear only afterwards. The same holds for the Practice map (practice.tsx), the one map of the cases: its
   case branches say where a failure shows, never why, and its keywords are the names of a case's checks, never what a
   check shows or what it is worth. A case's dry closing line is shown only once it is solved.
   This page is the list of the cases; it has no map of its own. */
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Page, Section, Text, Callout, BulletList, NumberedList, LinkCards, Button, Fold, Marked } from "../kit";
import { LESSONS, LEVEL_INFO } from "./registry";
import type { LevelKey } from "./registry";
import { go, entryNote, noteOnEntry } from "./nav";
import { apiPost } from "./api";
import { shuffle } from "./shuffle";
import { useModal } from "./modal";
import type { Boot } from "./main";
import DATA from "../content/cases.json";

export type CaseLink = { n: number; s: string; f?: string[]; label: string };
type CaseCheck = { id: string; short: string; label: string; how: string; finding: string; reading: string; weight: "proof" | "clue" | "normal" };
type CaseCause = { id: string; label: string; right: boolean; why: string };
type Case = {
  id: string; short: string; area: string; said: string; title: string; level: LevelKey; lessons: number[]; time: string; scene: string;
  symptom: { source: string; text: string }; facts: string[]; checks: CaseCheck[]; causes: CaseCause[];
  proof: string[]; fix: string[]; prevent: string[]; learn: CaseLink[];
};
type Area = { id: string; name: string; ask: string };
/** What is remembered for a solved case. proven: every proof check was open when the cause was named. */
type Mark = { solved: boolean; checks: number; tries: number; proven?: boolean };

const BANK = DATA as unknown as { areas: Area[]; sayings: string[]; cases: Case[] };
export const CASES = BANK.cases;
const AREAS = BANK.areas;
/** The name of a case's area (where the failure shows), as the side menu and the Practice map print it. */
export const areaName = (id: string): string => (AREAS.find(a => a.id === id) || { name: "" }).name;
export const SAYINGS = BANK.sayings;
const LEVEL_RANK: Record<string, number> = { entry: 0, beginner: 1, intermediate: 2, advanced: 3 };
const byLevel = (list: Case[]) => list.map((c, i) => ({ c, i })).sort((a, b) => (LEVEL_RANK[a.c.level] - LEVEL_RANK[b.c.level]) || a.i - b.i).map(x => x.c);
const ORDERED = byLevel(CASES);
const WEIGHT: Record<CaseCheck["weight"], { name: string; note: string }> = {
  proof: { name: "Proof", note: "this shows the cause" },
  clue: { name: "Clue", note: "this points toward the cause" },
  normal: { name: "Normal", note: "nothing wrong here" },
};

export function linkHref(l: { n: number; s: string; f?: string[] }): string {
  return `#/lesson/${l.n}?s=${l.s}` + (l.f && l.f.length ? `&f=${l.f.join(",")}` : "");
}
const marksOf = (boot: Boot): Record<string, Mark> => (boot.settings.cases && typeof boot.settings.cases === "object" ? boot.settings.cases : {});
export function isSolved(boot: Boot, id: string): boolean { const m = marksOf(boot)[id]; return !!(m && m.solved); }
export function solvedCount(boot: Boot): number { const m = marksOf(boot); return CASES.filter(c => m[c.id] && m[c.id].solved).length; }
/** The cases grouped by area (where the failure shows): areas in the order of the data, cases easiest level first.
    The Practice map and the side menu both read this list, so the two always agree. Of a check it holds the names only. */
export type CaseArea = { id: string; name: string; ask: string; solved: number; cases: { id: string; short: string; level: LevelKey; solved: boolean; lessons: number[]; checks: { short: string; label: string }[] }[] };
export function casesByArea(boot: Boot): CaseArea[] {
  return AREAS.map(a => {
    const cases = byLevel(CASES.filter(c => c.area === a.id)).map(c => ({ id: c.id, short: c.short, level: c.level, solved: isSolved(boot, c.id), lessons: c.lessons, checks: c.checks.map(k => ({ short: k.short, label: k.label })) }));
    return { id: a.id, name: a.name, ask: a.ask, solved: cases.filter(c => c.solved).length, cases };
  });
}
const lessonNames = (ns: number[]) => ns.map(n => `CS ${n}`).join(", ");
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
const markText = (m: Mark) => `Solved with ${plural(m.checks, "check")}, on try ${Math.max(1, m.tries)}` + (m.proven === false ? ", without the proof" : "");
/** True when result a is at least as good as b: proven first, then fewer tries, then fewer checks. */
function noWorse(a: Mark, b: Mark): boolean {
  const pa = a.proven !== false, pb = b.proven !== false;
  if (pa !== pb) return pa;
  if (a.tries !== b.tries) return a.tries < b.tries;
  return a.checks <= b.checks;
}
const onKey = (act: () => void) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } };

export function CasesHome({ boot, refresh }: { boot: Boot; refresh: () => void }) {
  const { confirm } = useModal();
  const marks = marksOf(boot);
  const done = solvedCount(boot);
  // one dry line a day, by the date in the start data; "Another" moves on from it
  const [more, setMore] = useState(0);
  const turn = Math.floor((Date.parse(boot.today || "") || Date.now()) / 86_400_000) + more;
  const reset = async () => {
    const ok = await confirm({ title: "Start all cases again?", confirmLabel: "Start again", safe: true, body: <span>{`This clears the solved mark on ${plural(done, "case")}. Quiz history is not affected.`}</span> });
    if (ok) apiPost("/api/settings", { cases: {} }).then(refresh).catch(() => {});
  };
  return (
    <Page title="Incident cases" width="wide" summary="Something is broken. Choose what to inspect, then name the cause.">
      <Section>
        <p className="case-quip" id="case-quip"><span>{`"${SAYINGS[turn % SAYINGS.length]}"`}</span><button type="button" className="linkish" onClick={() => setMore(more + 1)}>Another</button><a className="linkish" href="#/puns">All PKI puns</a>{done > 0 && <button type="button" className="linkish" id="btn-cases-reset" onClick={reset}>Start all again</button>}</p>
        <Fold title="How the cases work" hint="and what is made up">
          <Text>Each case opens with an error as it appears in a browser, a log or a terminal. Every check you open shows what you would find there. Some checks show nothing wrong, as they do in a real incident, so open only what you need. The list below goes from the easiest level to the hardest. The Practice map groups the same cases by where the failure shows, never by its cause.</Text>
          <Text>The companies, hosts and outputs are made up for practice. Where a case names a real CA (DigiCert, Let's Encrypt, the X9 Financial PKI), it uses only that CA's public names and addresses. The outputs are shortened and follow one version of each tool (for example OpenSSL 3.0, and curl built with OpenSSL), so your own tools may word a line differently.</Text>
        </Fold>
        <div><Button label="Practice map" onClick={() => go("#/practice")} /></div>
      </Section>
      <Section heading={`All cases · ${done} of ${CASES.length} solved`} id="all-cases">
        <ul className="case-list">
          {ORDERED.map(c => {
            const m = marks[c.id];
            const solved = !!(m && m.solved);
            return (
              <li key={c.id}>
                <a className="case-card" href={`#/cases/${c.id}`} data-case={c.id} data-solved={solved ? "yes" : "no"} title={m && m.solved ? markText(m) : undefined}>
                  <span className="case-title">{c.short}</span>
                  <span className="case-meta">
                    <span className="lv-chip" data-level={c.level}>{LEVEL_INFO[c.level].name}</span>
                    <span className={"case-state" + (solved ? " done" : "")}>{solved ? "Solved" : "Not solved yet"}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </Section>
    </Page>
  );
}

type KeptCase = { id: string; opened: string[]; shown: string[]; pick: string; answered: string; tries: number };
/** What the history entry on screen remembers of this case, when it holds a sound note for it. */
function keptCase(id: string): KeptCase | null {
  const k = entryNote("case") as Partial<KeptCase> | null | undefined;
  const strs = (v: unknown): v is string[] => Array.isArray(v) && v.every(x => typeof x === "string");
  if (!k || k.id !== id || !strs(k.opened) || !strs(k.shown) || typeof k.pick !== "string" || typeof k.answered !== "string" || typeof k.tries !== "number") return null;
  return { id, opened: k.opened, shown: k.shown, pick: k.pick, answered: k.answered, tries: k.tries };
}

/** One case. The shell gives it key={id} and draws every page anew for each history entry (main.tsx), so a move to
    another case starts from clean state, and another entry of the same case from the note of that entry.
    The run is kept with the history entry (shell/nav.tsx): Back, Forward and a reload show the case as it was left,
    the solved page with its explanation included. A visit from the menu or the map is a new entry and starts clean. */
export function CaseRun({ id, boot, refresh }: { id: string; boot: Boot; refresh: () => void }) {
  const c = CASES.find(x => x.id === id);
  const kept = useRef(keptCase(id)).current;
  const [opened, setOpened] = useState<string[]>(kept ? kept.opened : []);   // checks that count: opened before the case was solved
  const [shown, setShown] = useState<string[]>(kept ? kept.shown : []);      // checks unfolded on screen right now
  const [pick, setPick] = useState(kept ? kept.pick : "");
  const [answered, setAnswered] = useState(kept ? kept.answered : "");       // the cause last submitted
  const [tries, setTries] = useState(kept ? kept.tries : 0);
  const [round, setRound] = useState(0);            // counts "try this case again"
  useEffect(() => { if (c) noteOnEntry("case", { id, opened, shown, pick, answered, tries }); }, [opened, shown, pick, answered, tries]);
  // The causes are in a new order on every run, so the place of the right one cannot be learned.
  const causes = useMemo(() => (c ? shuffle(c.causes) : []), [id, round]);
  if (!c) return <Page title="Case not found"><Text>That case is not part of this app.</Text><div><Button label="All cases" onClick={() => go("#/cases")} /></div></Page>;
  const chosen = c.causes.find(x => x.id === answered);
  const solved = !!chosen && chosen.right;
  const before = marksOf(boot)[c.id];
  // A check folds open and shut like every other fold in the app. Opening one for the first time counts, until the
  // case is solved; folding it shut again never takes the count back.
  const toggle = (cid: string) => {
    if (!solved) setOpened(o => (o.includes(cid) ? o : [...o, cid]));
    setShown(s => (s.includes(cid) ? s.filter(x => x !== cid) : [...s, cid]));
  };
  const hasProof = c.proof.every(p => opened.includes(p));
  const submit = () => {
    const cause = c.causes.find(x => x.id === pick);
    if (!cause) return;
    const n = tries + 1;
    setTries(n);
    setAnswered(cause.id);
    if (cause.right) {
      const marks = { ...marksOf(boot) };
      const mine: Mark = { solved: true, checks: opened.length, tries: n, proven: hasProof };
      // a replay that is worse does not replace an earlier, better result
      marks[c.id] = before && before.solved && noWorse(before, mine) ? before : mine;
      apiPost("/api/settings", { cases: marks }).then(refresh).catch(() => {});
    }
  };
  const again = () => { setOpened([]); setShown([]); setPick(""); setAnswered(""); setTries(0); setRound(r => r + 1); document.querySelector(".main")?.scrollTo({ top: 0 }); };
  const label = (cid: string) => { const k = c.checks.find(x => x.id === cid); return k ? k.label : cid; };
  const missing = c.proof.filter(p => !opened.includes(p)).map(label);
  const at = ORDERED.findIndex(x => x.id === c.id);
  const next = ORDERED[at + 1];
  const verdict = !hasProof
    ? `You named the cause before opening all of the proof. Not opened: ${missing.join("; ")}. Every check can be opened above now.`
    : tries === 1 && opened.length === c.proof.length ? "That is as few checks as it takes."
    : `It can be proven with ${plural(c.proof.length, "check")}: ${c.proof.map(label).join("; ")}.`;
  return (
    <Page title={c.title} width="wide" summary={`${c.time}. ${c.scene}`}>
      <Section heading="What you see">
        <div className="case-symptom" id="case-symptom">
          <div className="case-src">{c.symptom.source}</div>
          <pre>{c.symptom.text}</pre>
        </div>
        {c.facts.length > 0 && <BulletList items={c.facts} />}
        <div className="case-meta">
          <span className="lv-chip" data-level={c.level}>{LEVEL_INFO[c.level].name}</span>
          <span>{solved ? `Draws on ${c.lessons.map(n => `CS ${n} ${LESSONS[n - 1].short}`).join(", ")}` : `Draws on ${lessonNames(c.lessons)}`}</span>
          {before && before.solved && !solved && <span className="case-state done">{`Earlier: ${markText(before).toLowerCase()}`}</span>}
        </div>
      </Section>

      <Section heading="What do you want to look at?">
        <Text>{solved ? "These are all the checks, with what each one was worth." : "Open a check to see what you would find. Open only what you need: in a real incident each one costs minutes."}</Text>
        <div className="case-checks" id="case-checks" data-opened={opened.length}>
          {c.checks.map(k => {
            const isOpen = shown.includes(k.id);
            const counted = opened.includes(k.id);
            return (
              <div key={k.id} className={"kit-fold case-check" + (isOpen ? " open" : "")} data-open={isOpen ? "true" : "false"} data-check={k.id}>
                <div role="button" tabIndex={0} className="case-check-head" aria-expanded={isOpen} onClick={() => toggle(k.id)} onKeyDown={onKey(() => toggle(k.id))}>
                  <span className={"chev" + (isOpen ? " open" : "")} aria-hidden="true" />
                  <span className="case-check-label">{k.label}</span>
                  {solved ? <span className={"case-weight " + k.weight}>{`${WEIGHT[k.weight].name}: ${WEIGHT[k.weight].note}`}</span> : counted && <span className="case-check-open">opened</span>}
                </div>
                {isOpen && (
                  <div className="kit-fold-body case-check-body">
                    {k.how && <div className="case-how"><span>How you would check:</span><code>{k.how}</code></div>}
                    <pre className="case-out">{k.finding}</pre>
                    <p className="case-reading"><b>What it tells you. </b><Marked>{k.reading}</Marked></p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="case-count" aria-live="polite">{`${plural(opened.length, "check")} opened`}</div>
      </Section>

      <Section heading="Name the cause">
        {!solved && <Text>{opened.length ? "Pick the one cause the evidence supports. Every wrong answer counts as a try." : "Open at least one check first. A cause named without evidence is a guess."}</Text>}
        <div className="case-causes" role="radiogroup" aria-label="Possible causes">
          {causes.map(x => {
            const state = solved ? (x.right ? " right" : "") : answered === x.id && !x.right ? " wrong" : pick === x.id ? " sel" : "";
            return <button key={x.id} type="button" role="radio" aria-checked={pick === x.id} className={"choice" + state} data-cause={x.id} disabled={solved || !opened.length} onClick={() => { setPick(x.id); if (answered && answered !== x.id) setAnswered(""); }}>{x.label}</button>;
          })}
        </div>
        {!solved && <div><Button label="This is the cause" variant="primary" disabled={!pick || !opened.length || answered === pick} onClick={submit} /></div>}
        <div aria-live="polite" id="case-result" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {chosen && !chosen.right && <Callout tone="danger" lead="Not the cause">Look at the evidence again, or open another check. The reasons are shown when the case is solved.</Callout>}
          {solved && chosen && (
            <div id="case-solved" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              <Callout tone="success" lead="That is the cause">{chosen.why}</Callout>
              <p className="case-quip" id="case-said"><span>{`"${c.said}"`}</span><span className="case-quip-by">said at the review afterwards</span></p>
              <Text>{`You opened ${plural(opened.length, "check")} and named the cause on try ${tries}. ${verdict}`}</Text>
              <div>
                <Fold title="Fix it now"><NumberedList items={c.fix} /></Fold>
                <Fold title="Stop it happening again"><BulletList items={c.prevent} /></Fold>
                <Fold title="Why the others are ruled out"><BulletList items={c.causes.filter(x => !x.right).map(x => `${x.label}: ${x.why}`)} /></Fold>
              </div>
              <Text>Where the lessons explain this</Text>
              <LinkCards links={c.learn.map(l => ({ title: l.label, href: linkHref(l) }))} />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {next && <Button label={`Next case: ${next.short}`} variant="primary" onClick={() => go(`#/cases/${next.id}`)} />}
                <Button label="Try this case again" onClick={again} />
                <Button label="All cases" onClick={() => go("#/cases")} />
              </div>
            </div>
          )}
        </div>
      </Section>
    </Page>
  );
}
