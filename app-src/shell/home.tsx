import { useEffect, useState } from "react";
import { Page, Section, Text, Grid, Rows, Button, Callout, useGrokTheme } from "../kit";
import { LESSONS, LEVELS, lessonsInLevel, GLOSSARY_N } from "./registry";
import { go } from "./nav";
import { apiGet } from "./api";
import type { Boot } from "./main";
import type { QBank } from "./quiz";

function PathCard({ title, detail, views }: { title: string; detail: string; views: string[] }) {
  const t = useGrokTheme();
  const num = (v: string) => (/^\d+$/.test(v) ? v : "");
  const label = (v: string) => (v === "map" ? "Mind map" : v === "quiz" ? "Mixed quiz" : v === "missed" ? "Missed deck" : LESSONS[Number(v) - 1].short);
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
      <div className="path-links">{views.map(v => <a key={v} className="path-link" href={href(v)} onClick={e => { e.preventDefault(); go(href(v)); }}><span className="path-num">{num(v)}</span><span>{label(v)}</span></a>)}</div>
    </>
  );
}

export function Home({ boot, questions }: { boot: Boot; questions: QBank | null }) {
  const t = useGrokTheme();
  const [p, setP] = useState(0);
  useEffect(() => { let raf = 0; const s = performance.now(); const tick = (n: number) => { setP((Math.max(0, n - s) / 4000) % 1); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const cat = t.dataviz.categorical;
  const seen = Object.keys(boot.stats || {}).length;
  const due = boot.deck?.dueCount || 0;
  const inDeck = boot.deck?.items?.length || 0;
  const [taken, setTaken] = useState<number | null>(null);
  useEffect(() => { apiGet("/api/attempts").then(r => setTaken((r.attempts || []).length)).catch(() => setTaken(null)); }, []);
  const today: string = boot.deck?.today || "";
  const later: string[] = (boot.deck?.items || []).filter((i: any) => !i.isDue).map((i: any) => String(i.due)).sort();
  const noon = (d: string) => new Date(d + "T12:00:00");
  const dayGap = today && later.length ? Math.round((noon(later[0]).getTime() - noon(today).getTime()) / 86400000) : 0;
  const nextDue = !later.length ? "" : dayGap === 1 ? "tomorrow" : noon(later[0]).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  const deckDetail = !inDeck ? "Questions you miss land here" : due ? `${due} due today` + (nextDue ? `, more ${nextDue}` : "") : `None due today, next due ${nextDue}`;
  const takenText = taken === null ? "" : `${taken} ${taken === 1 ? "quiz" : "quizzes"} taken · `;
  return (
    <Page title="CS Learning Hub" width="wide" summary="Cryptographic Services Learning Hub: certificates, PKI, SSH keys and post-quantum crypto in 20 animated lessons, with quizzes and spaced review of the questions you miss.">
      <Section>
        <div role="button" tabIndex={0} onClick={() => go("#/map")} onKeyDown={e => { if (e.key === "Enter") go("#/map"); }} className="home-hero" style={{ cursor: "pointer", borderRadius: 16, border: `1px solid ${t.border.default}`, background: t.fill.accentSubtle, padding: 16 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            <svg viewBox="0 0 200 120" width="100%" style={{ maxWidth: 220, flex: "0 0 auto" }}>
              {Array.from({ length: 20 }).map((_, i) => { const a = (i / 20) * Math.PI * 2 + p * 0.6; const r = 44 + 4 * Math.sin(p * Math.PI * 2 + i); const x = 100 + Math.cos(a) * r * 1.6, y = 60 + Math.sin(a) * r * 0.9; return <g key={i}><path d={`M100,60 Q${100 + Math.cos(a - 0.4) * 30},${60 + Math.sin(a - 0.4) * 20} ${x},${y}`} stroke={cat[i % cat.length]} strokeWidth={3.5} fill="none" strokeLinecap="round" /><circle cx={x} cy={y} r={3.5} fill={cat[i % cat.length]} /></g>; })}
              <ellipse cx={100} cy={60} rx={22} ry={13} fill={t.fill.accent} />
            </svg>
            <div style={{ flex: "1 1 260px" }}>
              <div style={{ color: t.text.primary, fontSize: 20, fontWeight: 600, lineHeight: "26px" }}>Start here: the mind map →</div>
              <div style={{ color: t.text.secondary, fontSize: 15, lineHeight: "22px", marginTop: 4 }}>The whole field on one view. Click a branch to zoom in, then open its lesson.</div>
            </div>
          </div>
        </div>
      </Section>
      <Section heading="Your practice">
        <Grid columns={3}>
          <><div className="tile"><div className="tile-label">Questions in the bank</div><div className="tile-num">{questions ? questions.questions.length : "…"}</div><div className="tile-detail">{takenText}{seen} answered at least once</div></div><div><Button label="Start a quiz" variant="primary" onClick={() => go("#/quiz")} /></div></>
          <><div className="tile"><div className="tile-label">Questions in the missed deck</div><div className="tile-num">{inDeck}</div><div className="tile-detail">{deckDetail}</div></div><div><Button label="Review missed" onClick={() => go("#/missed")} disabled={!inDeck} /></div></>
          <><div className="tile"><div className="tile-label">Questions mastered</div><div className="tile-num">{boot.deck?.graduated || 0}</div><div className="tile-detail">3 correct reviews in a row, spread over 11 days</div></div><div><Button label="History" onClick={() => go("#/history")} /></div></>
        </Grid>
      </Section>
      <Section heading="Suggested 8-day learning path">
        <Grid columns={3}>
          <PathCard title="Day 1 · The basics" detail="Mind map, then the crypto building blocks and RSA vs ECC." views={["map", "1", "2"]} />
          <PathCard title="Day 2 · Keys, trust and certificates" detail="How trust works and what is inside a certificate." views={["3", "4"]} />
          <PathCard title="Day 3 · How certificates are used" detail="TLS and mTLS handshakes, and DV/OV/EV validation." views={["5", "6"]} />
          <PathCard title="Day 4 · Issuers and key protection" detail="Public CAs and managed PKI, ADCS, and HSMs." views={["7", "8", "9"]} />
          <PathCard title="Day 5 · Java and running certificates" detail="Java keystores, the lifecycle, and revocation." views={["10", "11", "12"]} />
          <PathCard title="Day 6 · Automation and CA software" detail="ACME, CLM and load balancers, then EJBCA." views={["13", "14"]} />
          <PathCard title="Day 7 · Specialised PKI and SSH" detail="X9 Financial PKI, SSH keys and certificates, and the SSH key lifecycle." views={["15", "16", "17"]} />
          <PathCard title="Day 8 · What's next" detail="Post-quantum crypto, Merkle Tree and turducken certificates, crypto agility, and the glossary." views={["18", "19", "20"]} />
          <PathCard title="Review" detail="Explain each mind-map branch out loud, then take a mixed quiz and clear your missed deck." views={["map", "quiz", "missed"]} />
        </Grid>
      </Section>
      <Section heading="All lessons by level" id="all-lessons" collapsible defaultOpen>
        <Text>Lessons are grouped by level. Open a group to see its lessons; every group starts closed when the app opens.</Text>
        {LEVELS.map(lv => (
          <Section key={lv.key} id={`level-${lv.key}`} heading={`${lv.name} · lessons ${lv.from}–${lv.to}`} caption={lv.blurb} collapsible defaultOpen={false}>
            <Rows rows={lessonsInLevel(lv).map(l => ({ lead: String(l.n), title: l.title, detail: l.blurb }))} />
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{lessonsInLevel(lv).map(l => <Button key={l.n} label={`${l.n}. ${l.short}`} onClick={() => go(`#/lesson/${l.n}`)} />)}</div>
          </Section>
        ))}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}><span style={{ ...t.font.label, color: t.text.secondary }}>Reference:</span><Button label={`${GLOSSARY_N}. ${LESSONS[GLOSSARY_N - 1].short}`} onClick={() => go(`#/lesson/${GLOSSARY_N}`)} /></div>
        <Callout lead="Note" tone="info">Facts were checked on 5 Dec 2026. Public certificate rules change often, so confirm dates with your CA contacts before relying on them.</Callout>
      </Section>
    </Page>
  );
}
