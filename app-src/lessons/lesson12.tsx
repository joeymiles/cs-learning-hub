// Lesson 12. Ported from the Grok Page source (pki05) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Button, Segmented, Input, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


const P = "#/page/";

type Actor = { id: string; label: string; sub?: string };
type Step = { from: string; to: string; label: string; detail: string };

function FlowPlayer({ actors, steps, height = 360 }: { actors: Actor[]; steps: Step[]; height?: number }) {
  const t = useGrokTheme();
  const [i, setI] = useState(0);
  const [p, setP] = useState(0);
  const [playing, setPlaying] = useState(true);
  const raf = useRef<number>(0);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => { const dt = Math.max(0, now - last); last = now; setP(prev => { const n = prev + dt / 1600; if (n >= 1.35) { setI(x => (x + 1) % steps.length); return 0; } return n; }); raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, steps.length]);
  const W = 1000; const top = 20; const boxH = 54; const rowGap = (height - top - boxH - 30) / Math.max(steps.length, 1);
  const xs = actors.map((_, k) => 130 + k * ((W - 260) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical; const cur = steps[i]; const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
        {actors.map((a, k) => (
          <g key={a.id}>
            <line x1={xs[k]} x2={xs[k]} y1={top + boxH} y2={height - 10} stroke={t.border.default} strokeDasharray="4 5" />
            <rect x={xs[k] - 95} y={top} width={190} height={boxH} rx={10} fill={t.fill.secondary} stroke={cat[k % cat.length]} strokeWidth={2} />
            <text x={xs[k]} y={top + (a.sub ? 24 : 32)} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{a.label}</text>
            {a.sub && <text x={xs[k]} y={top + 42} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{a.sub}</text>}
          </g>
        ))}
        {steps.map((s, k) => {
          if (k > i) return null;
          const y = top + boxH + 24 + k * rowGap; const x1 = xOf(s.from), x2 = xOf(s.to); const self = x1 === x2; const active = k === i;
          const xe = active ? x1 + (x2 - x1) * prog : x2; const col = active ? t.text.accent : t.text.secondary;
          return (
            <g key={k} opacity={active ? 1 : 0.55}>
              {self ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#ah)" /> : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? "url(#ah)" : undefined} />}
              {active && !self && prog < 1 && <circle cx={xe} cy={y} r={8} fill={t.text.accent} />}
              <text x={self ? (x1 > W / 2 ? x1 - 12 : x1 + 50) : (x1 + x2) / 2} y={y - 7} textAnchor={self ? (x1 > W / 2 ? "end" : "start") : "middle"} fill={active ? t.text.primary : t.text.secondary} fontSize={13} fontWeight={active ? 600 : 400} fontFamily={t.font.family}>{`${k + 1}. ${s.label}`}</text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
        <Button label={playing ? "Pause" : "Play"} variant="primary" onClick={() => setPlaying(!playing)} />
        <Button label="Back" onClick={() => { setPlaying(false); setI((i - 1 + steps.length) % steps.length); setP(1); }} />
        <Button label="Step" onClick={() => { setPlaying(false); setI((i + 1) % steps.length); setP(1); }} />
        <Button label="Restart" onClick={() => { setI(0); setP(0); setPlaying(true); }} />
        <span style={{ color: t.text.secondary, fontSize: 14, fontFamily: t.font.family }}>Step {i + 1} of {steps.length}</span>
      </div>
      <StableCaption index={i} items={steps.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

const FLOWS: Record<string, Step[]> = {
  crl: [
    { from: "ca", to: "ca", label: "CA publishes a signed CRL", detail: "A list of revoked serial numbers with a Next Update time, posted at the CDP URL (HTTP or LDAP). ADCS also publishes small delta CRLs." },
    { from: "s", to: "c", label: "Server sends its certificate", detail: "The cert's CRL Distribution Point extension tells the client where the list lives." },
    { from: "c", to: "ca", label: "Client downloads the CRL", detail: "Can be large; clients cache it until Next Update." },
    { from: "ca", to: "c", label: "CRL file returned", detail: "Signed by the CA so it can't be forged." },
    { from: "c", to: "c", label: "Look up serial in the list", detail: "Not listed = good. Listed = revoked. CRL expired/unreachable = soft-fail or hard-fail depending on the client." },
  ],
  ocsp: [
    { from: "s", to: "c", label: "Server sends its certificate", detail: "The Authority Information Access (AIA) extension holds the OCSP responder URL." },
    { from: "c", to: "ca", label: "OCSP request: status of serial X?", detail: "A small, real-time query. Downside: the CA learns which site you're visiting (privacy) and adds latency." },
    { from: "ca", to: "c", label: "Signed answer: good / revoked / unknown", detail: "Valid for a short window (hours to days)." },
    { from: "c", to: "c", label: "Decide", detail: "If the responder is down, most browsers soft-fail (continue anyway), which weakens the check." },
  ],
  staple: [
    { from: "s", to: "ca", label: "Server fetches its own OCSP response", detail: "Periodically, in the background (NGINX, Apache, IIS and most load balancers can staple)." },
    { from: "ca", to: "s", label: "Signed OCSP response cached", detail: "Time-stamped and signed by the CA; the server can't fake it." },
    { from: "c", to: "s", label: "ClientHello (status_request)", detail: "The client asks the server to include stapled status." },
    { from: "s", to: "c", label: "Certificate + stapled OCSP response", detail: "No extra trip to the CA: faster and private." },
    { from: "c", to: "c", label: "Verify the staple", detail: "Only works if the CA still runs OCSP. Let's Encrypt's certs no longer have OCSP URLs, so there is nothing to staple." },
  ],
};

function RevocationRace() {
  const t = useGrokTheme();
  const [crl, setCrl] = useState("24");
  const [ocsp, setOcsp] = useState("24");
  const [push, setPush] = useState("6");
  const [ph, setPh] = useState(0);
  useEffect(() => { let raf = 0; let last = performance.now(); const tick = (n: number) => { setPh(v => (v + Math.max(0, n - last) / 9000) % 1.15); last = n; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const MAXH = 1200;
  const lg = (h: number): number => Math.log10(Math.max(1, Math.min(h, MAXH))) / Math.log10(MAXH);
  const cur = Math.pow(MAXH, Math.min(ph, 1));
  const num = (v: string, d: number): number => { const n = Number(v); return n > 0 ? n : d; };
  const fmt = (h: number): string => (h >= 48 ? `${Math.round(h / 24)} days` : `${h} h`);
  const cat = t.dataviz.categorical;
  const rows = [
    { n: "CRL: client refreshes the list", h: num(crl, 24), c: cat[0] },
    { n: "OCSP / stapling: response validity", h: num(ocsp, 24), c: cat[1] },
    { n: "Browser push list (CRLSets-style)", h: num(push, 6), c: cat[2] },
    { n: "Certificate simply expires (47-day cert)", h: 47 * 24, c: cat[3] },
  ];
  const X0 = 330, W = 630;
  const ticks = [{ h: 1, l: "1 h" }, { h: 10, l: "10 h" }, { h: 100, l: "4 days" }, { h: 1000, l: "6 weeks" }];
  return (
    <div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Input label="CRL refresh (hours)" value={crl} onChange={setCrl} />
        <Input label="OCSP response validity (hours)" value={ocsp} onChange={setOcsp} />
        <Input label="Browser push update (hours)" value={push} onChange={setPush} />
      </div>
      <svg viewBox="0 0 1000 300" width="100%" style={{ marginTop: 8 }}>
        {ticks.map(k => <g key={k.l}><line x1={X0 + lg(k.h) * W} y1={30} x2={X0 + lg(k.h) * W} y2={250} stroke={t.border.subtle} /><text x={X0 + lg(k.h) * W} y={268} textAnchor="middle" fill={t.text.tertiary} fontSize={12} fontFamily={t.font.family}>{k.l}</text></g>)}
        <text x={20} y={20} fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>Worst-case time for a client to learn a certificate was revoked (log scale)</text>
        {rows.map((r, i) => {
          const y = 50 + i * 52;
          const done = cur >= r.h;
          return (
            <g key={i}>
              <text x={20} y={y + 22} fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>{r.n}</text>
              <rect x={X0} y={y} width={W} height={30} rx={6} fill={t.fill.secondary} />
              <rect x={X0} y={y} width={Math.max(2, lg(Math.min(cur, r.h)) * W)} height={30} rx={6} fill={r.c} opacity={done ? 0.95 : 0.6} />
              {done && <text x={X0 + lg(r.h) * W - 8} y={y + 20} textAnchor="end" fill={t.text.onColor} fontSize={13} fontWeight={700} fontFamily={t.font.family}>{`learns by ${fmt(r.h)}`}</text>}
            </g>
          );
        })}
        <line x1={X0 + lg(cur) * W} y1={36} x2={X0 + lg(cur) * W} y2={250} stroke={t.text.accent} strokeWidth={3} />
        <text x={X0 + lg(cur) * W + (lg(cur) > 0.5 ? -6 : 6)} y={48} textAnchor={lg(cur) > 0.5 ? "end" : "start"} fill={t.text.accent} fontSize={13} fontWeight={600} fontFamily={t.font.family}>{`${fmt(Math.round(cur))} after revocation`}</text>
      </svg>
      <Text>Illustrative model with adjustable assumptions, not measured data. It shows why revocation is never instant, and why a short-lived certificate is itself a backstop.</Text>
    </div>
  );
}

export default function Revocation() {
  const [m, setM] = useState<"crl" | "ocsp" | "staple">("crl");
  return (
    <Page title="CS 12 · Revocation: CRL vs OCSP vs stapling" width="wide" summary="How a client learns a certificate was revoked before its expiry date, animated three ways, plus where the public web is heading. Facts checked 4 Dec 2026.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "Pick a method and watch it" }, { label: "Side by side" }, { label: "Where the public web is heading" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>A cert is trusted until it expires, unless it's revoked: the private key leaked, the server was retired, the info was wrong, or the CA mis-issued. Revoking is done at the CA; the hard part is telling every client.</Text>
      </Section>
      <Section heading="Pick a method and watch it">
        <Segmented options={[{ value: "crl", label: "CRL" }, { value: "ocsp", label: "OCSP" }, { value: "staple", label: "OCSP stapling" }]} value={m} onChange={v => setM(v as "crl" | "ocsp" | "staple")} />
        <FlowPlayer key={m} actors={[{ id: "c", label: "Client", sub: "relying party" }, { id: "s", label: "Server", sub: "presents cert" }, { id: "ca", label: "CA", sub: "CRL / OCSP responder" }]} steps={FLOWS[m]} height={400} />
        <Text>How long does a client stay in the dark? Change the numbers and watch each method catch up.</Text>
        <RevocationRace />
        <Fold title="Technical detail: soft-fail vs hard-fail">
          <Text>Soft-fail means "if I can't reach the CRL or OCSP responder, trust the cert anyway." Browsers soft-fail because a blocked responder would otherwise break the web — but an attacker who can block the lookup can then use a revoked cert. Hard-fail is safer and common in high-security mTLS and Windows smart-card logon, but makes the CRL/OCSP servers critical infrastructure.</Text>
          <Fold title="Edge cases" level={2}>
            <BulletList items={["An expired CRL (past Next Update) on an ADCS CA can break every hard-failing client at once — monitor CRL publication like a certificate.", "OCSP Must-Staple (a cert extension) tells clients to hard-fail without a staple; rarely used and moot where OCSP is gone.", "Revocation reason codes (keyCompromise, superseded, cessationOfOperation…) are recorded in the CRL; public CAs must use them per the Baseline Requirements."]} />
          </Fold>
        </Fold>
      </Section>
      <Section heading="Side by side">
        <Text>CRLs are a downloadable list, OCSP is a per-cert question, stapling lets the server bring the answer along.</Text>
        <Fold title="Comparison table">
        <Table columns={["", "CRL", "OCSP", "OCSP stapling"]} rows={[
          ["What client gets", "Whole list of revoked serials", "Answer for one cert", "Answer for one cert, delivered by the server"],
          ["Freshness", "Until Next Update (hours to days)", "As fresh as the signed response (hours to days)", "As fresh as the server's cache"],
          ["Privacy", "Good (CA can't see which site)", "Poor (CA sees each lookup)", "Good"],
          ["Load / speed", "Big downloads, cacheable", "Extra round trip per check", "No extra trip"],
          ["Where you'll see it", "ADCS, X9, private PKI, now public web too", "Enterprise, private CAs, many commercial CAs", "Web servers, load balancers"],
        ]} />
        </Fold>
      </Section>
      <Section heading="Where the public web is heading">
        <Text>The public web is replacing live OCSP checks with CRLs pushed by browsers and with shorter certificate lifetimes.</Text>
        <Fold title="Details" hint="SC-063, Let's Encrypt, CRLSets, CRLite">
        <Callout lead="OCSP is fading for public TLS" tone="warning">CA/B Forum rules made OCSP optional and CRLs mandatory for public TLS CAs (ballot SC-063). Let's Encrypt dropped OCSP URLs from its certs on 7 May 2025 and shut down its OCSP responders on 6 Aug 2025, citing privacy and cost; it now publishes revocation only through CRLs. Browsers mostly use their own CRL-derived push lists (Chrome CRLSets, Firefox CRLite) rather than live OCSP.</Callout>
        <Text>Inside the enterprise, OCSP is still common (ADCS Online Responder, commercial CA responders). Non-browser software that hard-requires an OCSP URL can break with certs that lack one — a real CLM gotcha. Shorter lifetimes also reduce how much revocation matters: a 47-day cert ages out fast.</Text>
          <Fold title="Post-quantum angle" level={2} hint="→ CS 21">
            <Text>Merkle Tree Certificates (an IETF draft Chrome is testing) are designed around short lifetimes and transparency logs, so revocation leans even more on expiry and browser-pushed lists than on OCSP.</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "Revocation is done at the CA; the hard part is getting every client to notice.",
          "Public CAs must publish CRLs but OCSP is optional, and Let's Encrypt shut its OCSP service down in August 2025.",
          "Browsers soft-fail on OCSP, so it's a weak control on the web; short lifetimes do more.",
          "Private PKIs still depend on CRLs and OCSP, so an expired ADCS CRL can take out hard-failing clients.",
          "Anything that insists on an OCSP URL will break with certs that no longer have one — worth inventorying.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["Revocation", "Declaring a certificate invalid before it expires."],
          ["CRL (Certificate Revocation List)", "Signed list of revoked serials, valid until Next Update."],
          ["Delta CRL", "Small CRL listing only changes since the last full (base) CRL."],
          ["CDP (CRL Distribution Point)", "Cert extension with the CRL URL."],
          ["OCSP (Online Certificate Status Protocol)", "Real-time query for one cert's status."],
          ["OCSP stapling", "Server attaches a CA-signed OCSP response in the handshake."],
          ["Soft-fail / hard-fail", "Continue / refuse when revocation status can't be fetched."],
          ["CRLSets / CRLite", "Chrome / Firefox browser-pushed revocation data."],
          ["SC-063", "CA/B ballot making CRLs mandatory and OCSP optional for public TLS."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 11 · Lifecycle", href: P + "c33f1323-3477-41d7-a469-6e0323e16934" },
          { title: "CS 8 · ADCS (CRL publishing)", href: P + "791b397a-e917-4684-8097-cfca38de06e0" },
          { title: "CS 21 · Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures", href: P + "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a" },
          { title: "CS 17 · SSH KRLs (SSH's revocation)", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "OCSP service has reached end of life", site: "Let's Encrypt", href: "https://letsencrypt.org/2025/08/06/ocsp-service-has-reached-end-of-life.html" },
            { title: "Ending OCSP support", site: "Let's Encrypt", href: "https://letsencrypt.org/2024/12/05/ending-ocsp.html" },
            { title: "Baseline Requirements", site: "CA/Browser Forum", href: "https://cabforum.org/working-groups/server/baseline-requirements/requirements/" },
            { title: "RFC 6960 · OCSP", site: "IETF", href: "https://www.rfc-editor.org/rfc/rfc6960" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
