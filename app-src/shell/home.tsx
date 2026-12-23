import { Children, useEffect, useState, type ReactNode } from "react";
import { Page, Section, Text, Button, Callout, useGrokTheme } from "../kit";
import { LESSONS, HUB_LESSONS, STAGES, NOTE_ORDER, LEVEL_INFO, LEVEL_KEYS, GLOSSARY_N } from "./registry";
import { go } from "./nav";
import { apiGet, isWebPage } from "./api";
import type { Boot } from "./main";
import type { QBank } from "./quiz";
import { nextDueText } from "./quiz";
import { CASES, solvedCount } from "./cases";
import { nextDate, away } from "./dates";
import { TOOL_TASKS } from "./toolbox";

/** The cards of one section. How many stand in a row, and that the cards of a row are equally high, is in app.css (`.home-cards`). */
function Cards({ kind, children }: { kind: "practice" | "beyond" | "path"; children: ReactNode }) {
  return <div className="home-room"><div className={`home-cards home-${kind}`}>{Children.map(children, card => <div className="home-card">{card}</div>)}</div></div>;
}

/** One tile: what it is about, a figure or a headline, a line on it, and the button that leads there. */
function Tile({ label, figure, headline, id, detail, children }: { label: string; figure?: string | number; headline?: string; id?: string; detail: string; children: ReactNode }) {
  return (
    <>
      <div className="tile-label">{label}</div>
      {headline === undefined ? <div className="tile-num" id={id}>{figure}</div> : <div className="apply-next" id={id}>{headline}</div>}
      <div className="tile-detail">{detail}</div>
      <div className="tile-go">{children}</div>
    </>
  );
}

function PathCard({ over, name, detail, views }: { over: string; name: string; detail: string; views: string[] }) {
  const t = useGrokTheme();
  const num = (v: string) => (/^\d+$/.test(v) ? v : "");
  const label = (v: string) => (v === "map" ? "Mind map" : v === "quiz" ? "Mixed quiz" : v === "missed" ? "Missed questions" : LESSONS[Number(v) - 1].short);
  const href = (v: string) => (v === "map" ? "#/map" : v === "quiz" ? "#/quiz" : v === "missed" ? "#/missed" : `#/lesson/${v}`);
  return (
    <>
      <div>
        <div className="path-over">{over}</div>
        <div style={{ ...t.font.body1, fontWeight: 620 }}>{name}</div>
      </div>
      <div style={{ ...t.font.body2, color: t.text.secondary }}>{detail}</div>
      <div className="path-links">{views.map(v => { const lv = num(v) ? LESSONS[Number(v) - 1].level : null; return <a key={v} className="path-link" href={href(v)} onClick={e => { if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(href(v)); }}>{num(v) && <span className="path-num">{num(v)}</span>}<span className="path-name">{label(v)}</span>{lv && <span className="lv-chip" data-level={lv}>{LEVEL_INFO[lv].name}</span>}</a>; })}</div>
    </>
  );
}

/** The small drawing in the hero. It keeps its own animation state, so each frame redraws this drawing only and not
    the whole Home page around it. */
function HeroArt() {
  const t = useGrokTheme();
  const [p, setP] = useState(0);
  useEffect(() => { let raf = 0; const s = performance.now(); const tick = (n: number) => { setP((Math.max(0, n - s) / 4000) % 1); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const cat = t.dataviz.categorical;
  return (
    <svg viewBox="0 0 200 120" width="100%" style={{ maxWidth: 220, flex: "0 0 auto" }}>
      {Array.from({ length: HUB_LESSONS }).map((_, i) => { const a = (i / HUB_LESSONS) * Math.PI * 2 + p * 0.6; const r = 44 + 4 * Math.sin(p * Math.PI * 2 + i); const x = 100 + Math.cos(a) * r * 1.6, y = 60 + Math.sin(a) * r * 0.9; return <g key={i}><path d={`M100,60 Q${100 + Math.cos(a - 0.4) * 30},${60 + Math.sin(a - 0.4) * 20} ${x},${y}`} stroke={cat[i % cat.length]} strokeWidth={3.5} fill="none" strokeLinecap="round" /><circle cx={x} cy={y} r={3.5} fill={cat[i % cat.length]} /></g>; })}
      <ellipse cx={100} cy={60} rx={22} ry={13} fill={t.fill.accent} />
    </svg>
  );
}

const sentence = (s: string) => s[0].toUpperCase() + s.slice(1) + ".";

export function Home({ boot, questions }: { boot: Boot; questions: QBank | null }) {
  const t = useGrokTheme();
  const seen = Object.keys(boot.stats || {}).length;
  const due = boot.deck?.dueCount || 0;
  const inDeck = boot.deck?.items?.length || 0;
  const [taken, setTaken] = useState<number | null>(null);
  useEffect(() => { apiGet("/api/attempts").then(r => setTaken((r.attempts || []).length)).catch(() => setTaken(null)); }, []);
  const today: string = boot.deck?.today || "";
  const nextDue = nextDueText(boot.deck);
  const deckDetail = !inDeck ? "Questions you miss land here" : due ? `${due} due today` + (nextDue ? `, more ${nextDue}` : "") : `None due today, next due ${nextDue}`;
  const takenText = taken === null ? "" : `${taken} ${taken === 1 ? "quiz" : "quizzes"} taken · `;
  const solved = solvedCount(boot);
  const upcoming = nextDate(boot.today || today);
  return (
    <Page title="CS Learning Hub" width="wide" summary="Cryptographic Services Learning Hub: 21 lessons on certificates, PKI, SSH keys and post-quantum crypto, 20 more on new cryptography research, and quizzes with spaced review of the questions you miss.">
      <Section>
        <div role="button" tabIndex={0} onClick={() => go("#/map")} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go("#/map"); } }} className="home-hero" style={{ cursor: "pointer", borderRadius: 16, border: `1px solid ${t.border.default}`, background: t.fill.accentSubtle, padding: 16 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            <HeroArt />
            <div style={{ flex: "1 1 260px" }}>
              <div style={{ color: t.text.primary, fontSize: 20, fontWeight: 600, lineHeight: "26px" }}>Start here: the mind map →</div>
              <div style={{ color: t.text.secondary, fontSize: 15, lineHeight: "22px", marginTop: 4 }}>The whole field on one view. Click a branch to zoom in, then open its lesson.</div>
            </div>
          </div>
        </div>
        {isWebPage() && <p className="tb-note" id="home-text-version" style={{ margin: 0 }}><a href="text/index.html">Text version</a>: every lesson and the quiz bank as plain pages, for screen readers and AI assistants.</p>}
      </Section>
      <Section heading="Your practice">
        <Cards kind="practice">
          <Tile label="Questions in the bank" figure={questions ? questions.questions.length : "…"} detail={`${takenText}${seen} answered at least once`}><Button label="Start a quiz" variant="primary" onClick={() => go("#/quiz")} /></Tile>
          <Tile label="Questions in the missed deck" figure={inDeck} detail={deckDetail}><Button label="Review missed" onClick={() => go("#/missed")} disabled={!inDeck} /></Tile>
          <Tile label="Questions mastered" figure={boot.deck?.graduated || 0} detail="3 correct reviews in a row over 11 days"><Button label="Quiz history" onClick={() => go("#/history")} /></Tile>
        </Cards>
      </Section>
      <Section heading="Study path: eight stages" id="study-path">
        <Text>Work through the stages in order, and read the lessons inside a stage from top to bottom. Each lesson comes after the lessons it relies on, so the lesson numbers are not always in counting order. Lesson {GLOSSARY_N} is the <a href={`#/lesson/${GLOSSARY_N}`}>{LESSONS[GLOSSARY_N - 1].short}</a>, for looking things up at any time.</Text>
        <div className="lv-legend"><span>Lesson level:</span>{LEVEL_KEYS.map(k => <span key={k} className="lv-chip" data-level={k} title={LEVEL_INFO[k].blurb}>{LEVEL_INFO[k].name}</span>)}</div>
        <Cards kind="path">
          {STAGES.map(st => <PathCard key={st.key} over={`Stage ${st.n}`} name={st.name} detail={`${st.ask} ${st.blurb}`} views={st.lessons.map(String)} />)}
          <PathCard over={`After stage ${STAGES.length}`} name="Review" detail="Explain each mind-map branch out loud, then take a mixed quiz and clear your missed deck." views={["map", "quiz", "missed"]} />
        </Cards>
      </Section>
      <Section heading="Beyond the lessons" id="beyond">
        <Cards kind="beyond">
          <Tile label="Toolbox" headline={`${TOOL_TASKS.length} questions, with the command for each`} id="home-toolbox" detail="openssl, curl, dig, keytool, certutil and more, with simulated runs and every line explained."><Button label="Open the Tool map" onClick={() => go("#/toolbox")} /></Tile>
          <Tile label="Decode a certificate" headline="Paste a real certificate" detail="Every field decoded in plain words, with the lesson that explains it. What you paste stays on that page."><Button label="Open the decoder" onClick={() => go("#/cert")} /></Tile>
          <Tile label="Incident cases" headline={`${solved} of ${CASES.length} solved`} id="home-cases" detail="Something is broken. Choose what to inspect, then name the cause."><Button label={solved ? "More cases" : "Try a case"} onClick={() => go("#/cases")} /></Tile>
          <Tile label="Next key date" headline={upcoming ? `${upcoming.shown}: ${upcoming.title}` : "No later date"} id="home-next-date" detail={`${upcoming ? sentence(away(upcoming, boot.today || today)) + " " : ""}The main dated rules in the lessons, on one timeline.`}><Button label="See all dates" onClick={() => go("#/dates")} /></Tile>
        </Cards>
      </Section>
      <Section heading="Research notes" id="research-notes">
        <Text>{`A section of its own, beside the study path: ${NOTE_ORDER.length} lessons on new cryptography research, told from the start. What each result says, why it matters, who is behind the ideas, and how far to trust it.`}</Text>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><Button label="Open the Notes map" onClick={() => go("#/notes")} /><Button label="Start with Notes 1" onClick={() => go(`#/lesson/${NOTE_ORDER[0]}`)} /></div>
      </Section>
      <Callout lead="When the facts were checked" tone="info">The lessons were checked on 5 Dec 2026, their corrections and new sections on 8 and 9 Dec 2026, and the Notes lessons on 22 and 23 Dec 2026. Public certificate rules change often, so confirm dates with your CA contacts before relying on them.</Callout>
    </Page>
  );
}
