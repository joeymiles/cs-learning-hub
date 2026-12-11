import { useEffect, useState } from "react";
import { Page, Section, Text, Grid, Rows, Button, Callout, useGrokTheme } from "../kit";
import { LESSONS, STAGES, lessonsInStage, LEVEL_INFO, LEVEL_KEYS, GLOSSARY_N } from "./registry";
import { go } from "./nav";
import { apiGet, isWebPage } from "./api";
import type { Boot } from "./main";
import type { QBank } from "./quiz";
import { nextDueText } from "./quiz";
import { CASES, solvedCount } from "./cases";
import { nextDate, away } from "./dates";
import { TOOL_TASKS } from "./toolbox";

function PathCard({ title, detail, views }: { title: string; detail: string; views: string[] }) {
  const t = useGrokTheme();
  const num = (v: string) => (/^\d+$/.test(v) ? v : "");
  const label = (v: string) => (v === "map" ? "Mind map" : v === "quiz" ? "Mixed quiz" : v === "missed" ? "Missed questions" : LESSONS[Number(v) - 1].short);
  const cut = title.indexOf(" · ");
  const over = cut > 0 ? title.slice(0, cut) : "";
  const name = cut > 0 ? title.slice(cut + 3) : title;
  const href = (v: string) => (v === "map" ? "#/map" : v === "quiz" ? "#/quiz" : v === "missed" ? "#/missed" : `#/lesson/${v}`);
  return (
    <>
      <div>
        {over && <div className="path-over">{over}</div>}
        <div style={{ ...t.font.body1, fontWeight: 620 }}>{name}</div>
      </div>
      <div style={{ ...t.font.body2, color: t.text.secondary }}>{detail}</div>
      <div className="path-links">{views.map(v => { const lv = num(v) ? LESSONS[Number(v) - 1].level : null; return <a key={v} className="path-link" href={href(v)} onClick={e => { if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(href(v)); }}><span className="path-num">{num(v)}</span><span>{label(v)}</span>{lv && <span className="lv-chip" data-level={lv}>{LEVEL_INFO[lv].name}</span>}</a>; })}</div>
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
      {Array.from({ length: LESSONS.length }).map((_, i) => { const a = (i / LESSONS.length) * Math.PI * 2 + p * 0.6; const r = 44 + 4 * Math.sin(p * Math.PI * 2 + i); const x = 100 + Math.cos(a) * r * 1.6, y = 60 + Math.sin(a) * r * 0.9; return <g key={i}><path d={`M100,60 Q${100 + Math.cos(a - 0.4) * 30},${60 + Math.sin(a - 0.4) * 20} ${x},${y}`} stroke={cat[i % cat.length]} strokeWidth={3.5} fill="none" strokeLinecap="round" /><circle cx={x} cy={y} r={3.5} fill={cat[i % cat.length]} /></g>; })}
      <ellipse cx={100} cy={60} rx={22} ry={13} fill={t.fill.accent} />
    </svg>
  );
}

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
    <Page title="CS Learning Hub" width="wide" summary="Cryptographic Services Learning Hub: certificates, PKI, SSH keys and post-quantum crypto in 21 animated lessons, with quizzes and spaced review of the questions you miss.">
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
        <Grid columns={3}>
          <><div className="tile"><div className="tile-label">Questions in the bank</div><div className="tile-num">{questions ? questions.questions.length : "…"}</div><div className="tile-detail">{takenText}{seen} answered at least once</div></div><div><Button label="Start a quiz" variant="primary" onClick={() => go("#/quiz")} /></div></>
          <><div className="tile"><div className="tile-label">Questions in the missed deck</div><div className="tile-num">{inDeck}</div><div className="tile-detail">{deckDetail}</div></div><div><Button label="Review missed" onClick={() => go("#/missed")} disabled={!inDeck} /></div></>
          <><div className="tile"><div className="tile-label">Questions mastered</div><div className="tile-num">{boot.deck?.graduated || 0}</div><div className="tile-detail">3 correct reviews in a row over 11 days</div></div><div><Button label="Quiz history" onClick={() => go("#/history")} /></div></>
        </Grid>
      </Section>
      <Section heading="Beyond the lessons" id="beyond">
        <Grid columns={3}>
          <><div className="tile"><div className="tile-label">Toolbox</div><div className="apply-next" id="home-toolbox">{`${TOOL_TASKS.length} questions, with the command for each`}</div><div className="tile-detail">openssl, curl, dig, keytool, certutil and more: the command, a simulated run when it is healthy and when it is broken, and every line explained.</div></div><div><Button label="Open the Tool map" onClick={() => go("#/toolbox")} /></div></>
          <><div className="tile"><div className="tile-label">Decode a certificate</div><div className="apply-next">Paste a real certificate</div><div className="tile-detail">Every field decoded in plain words, with the lesson that explains it. What you paste stays on that page.</div></div><div><Button label="Open the decoder" onClick={() => go("#/cert")} /></div></>
          <><div className="tile"><div className="tile-label">Incident cases solved</div><div className="tile-num" id="home-cases">{`${solved} of ${CASES.length}`}</div><div className="tile-detail">Something is broken. Choose what to inspect, then name the cause.</div></div><div><Button label={solved ? "More cases" : "Try a case"} onClick={() => go("#/cases")} /></div></>
          <><div className="tile"><div className="tile-label">Next key date</div><div className="apply-next" id="home-next-date">{upcoming ? `${upcoming.shown}: ${upcoming.title}` : "No later date"}</div><div className="tile-detail">{upcoming ? `${away(upcoming, boot.today || today)}. The main dated rules in the lessons are on one line.` : "The main dated rules in the lessons are on one line."}</div></div><div><Button label="See all dates" onClick={() => go("#/dates")} /></div></>
        </Grid>
      </Section>
      <Section heading="Study path: eight stages" id="study-path">
        <Text>Work through the stages in order, and read the lessons inside a stage from top to bottom. Each lesson comes after the lessons it relies on, so the lesson numbers are not always in counting order.</Text>
        <div className="lv-legend"><span>Lesson level:</span>{LEVEL_KEYS.map(k => <span key={k} className="lv-chip" data-level={k} title={LEVEL_INFO[k].blurb}>{LEVEL_INFO[k].name}</span>)}</div>
        <Grid columns={3}>
          {STAGES.map(st => <PathCard key={st.key} title={`Stage ${st.n} · ${st.name}`} detail={`${st.ask} ${st.blurb}`} views={st.lessons.map(String)} />)}
          <PathCard title="Review" detail="Explain each mind-map branch out loud, then take a mixed quiz and clear your missed deck." views={["map", "quiz", "missed"]} />
        </Grid>
      </Section>
      <Section heading="All lessons by stage" id="all-lessons" collapsible defaultOpen>
        <Text>Lessons are grouped into the eight stages of the study path. Open a stage to see its lessons; every stage starts closed when the app opens.</Text>
        {STAGES.map(st => (
          <Section key={st.key} id={`stage-${st.key}`} heading={`Stage ${st.n} · ${st.name}`} caption={st.blurb} collapsible defaultOpen={false}>
            <Rows rows={lessonsInStage(st).map(l => ({ lead: String(l.n), title: l.title, detail: l.blurb, meta: l.level ? LEVEL_INFO[l.level].name : undefined }))} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{lessonsInStage(st).map(l => <Button key={l.n} label={`${l.n}. ${l.short}`} onClick={() => go(`#/lesson/${l.n}`)} />)}</div>
          </Section>
        ))}
        <div><Button label={`${GLOSSARY_N}. ${LESSONS[GLOSSARY_N - 1].short}`} onClick={() => go(`#/lesson/${GLOSSARY_N}`)} /></div>
        <Callout lead="Note" tone="info">Facts were checked on 5 Dec 2026; corrections and new sections were checked on 8 and 9 Dec 2026. Public certificate rules change often, so confirm dates with your CA contacts before relying on them.</Callout>
      </Section>
    </Page>
  );
}
