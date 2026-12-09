// Lesson 11. Ported from the Grok Page source (pki03) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Callout, Table, Grid, Button, Metrics, Segmented, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


const P = "#/page/";

const STAGES = [
  { n: "Discover", d: "Find every cert: network scans (ports 443, 8443, 636…), CA imports, cloud, load balancers, keystores. You cannot renew what you don't know exists." },
  { n: "Request (CSR)", d: "Generate a key pair on the target (or HSM) and a CSR with the right subject, SAN, key size. Private key never leaves." },
  { n: "Approve / Validate", d: "Policy check and approval. Public CAs also validate domain control (DV) or the organization (OV/EV)." },
  { n: "Issue", d: "CA signs the cert. Public certs get logged to Certificate Transparency." },
  { n: "Deploy", d: "Install cert + chain on server, load balancer, app keystore. Bind it, restart/reload, verify with a client." },
  { n: "Monitor", d: "Track expiry, owner, algorithm, location. Alert at 30/15/7 days, or rely on automation." },
  { n: "Renew", d: "New key + new cert before expiry, redeploy. With short lifetimes this must be automated." },
  { n: "Revoke / Retire", d: "Key compromise, decommission, wrong info → revoke at the CA (shows in CRL/OCSP) and remove from systems." },
];

function Loop() {
  const t = useGrokTheme();
  const [a, setA] = useState(0);
  const [play, setPlay] = useState(true);
  useEffect(() => {
    if (!play) return;
    let raf = 0; let last = performance.now();
    const tick = (now: number) => { setA(x => (x + Math.max(0, now - last) / 14000) % 1); last = now; raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play]);
  const cx = 500, cy = 260, R = 190; const N = STAGES.length;
  const idx = Math.floor(a * N) % N;
  const ang = (k: number) => -Math.PI / 2 + (k / N) * Math.PI * 2;
  const dotA = -Math.PI / 2 + a * Math.PI * 2;
  const cat = t.dataviz.categorical;
  return (
    <div>
      <svg viewBox="0 0 1000 520" width="100%">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={t.border.default} strokeWidth={10} />
        <path d={`M ${cx} ${cy - R} A ${R} ${R} 0 ${a > 0.5 ? 1 : 0} 1 ${cx + R * Math.cos(dotA)} ${cy + R * Math.sin(dotA)}`} fill="none" stroke={t.text.accent} strokeWidth={10} strokeLinecap="round" opacity={0.6} />
        {STAGES.map((s, k) => {
          const x = cx + R * Math.cos(ang(k)), y = cy + R * Math.sin(ang(k));
          const on = k === idx;
          const lx = cx + (R + 70) * Math.cos(ang(k)), ly = cy + (R + 50) * Math.sin(ang(k));
          return (
            <g key={k} style={{ cursor: "pointer" }} onClick={() => { setPlay(false); setA((k + 0.5) / N); }}>
              <circle cx={x} cy={y} r={on ? 26 : 18} fill={on ? cat[k % cat.length] : t.bg.elevated} stroke={cat[k % cat.length]} strokeWidth={3} style={{ transition: "r .3s" }} />
              <text x={x} y={y + 5} textAnchor="middle" fill={on ? t.text.onColor : t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{k + 1}</text>
              <text x={lx} y={ly + 5} textAnchor="middle" fill={on ? t.text.primary : t.text.secondary} fontSize={on ? 16 : 14} fontWeight={on ? 600 : 400} fontFamily={t.font.family}>{s.n}</text>
            </g>
          );
        })}
        <circle cx={cx + R * Math.cos(dotA)} cy={cy + R * Math.sin(dotA)} r={9} fill={t.text.accent} />
        <foreignObject x={cx - 130} y={cy - 80} width={260} height={160}>
          <div style={{ fontFamily: t.font.family, textAlign: "center", color: t.text.primary }}>
            <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>{STAGES[idx].n}</div>
            <div style={{ fontSize: 13, lineHeight: "18px", color: t.text.secondary }}>{STAGES[idx].d}</div>
          </div>
        </foreignObject>
      </svg>
      <div style={{ display: "flex", gap: 8 }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Next stage" onClick={() => { setPlay(false); setA(((idx + 1) % N + 0.5) / N); }} />
      </div>
    </div>
  );
}

function Shrink() {
  const t = useGrokTheme();
  const data = [{ l: "Before 15 Mar 2026", d: 398 }, { l: "15 Mar 2026", d: 200 }, { l: "15 Mar 2027", d: 100 }, { l: "15 Mar 2029", d: 47 }];
  const [g, setG] = useState(0);
  useEffect(() => { let raf = 0; const s = performance.now(); const tick = (n: number) => { const v = Math.min(1, Math.max(0, n - s) / 1800); setG(v); if (v < 1) raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  return (
    <svg viewBox="0 0 1000 240" width="100%">
      {data.map((x, k) => {
        const w = (x.d / 398) * 700 * g; const y = 20 + k * 52;
        return (
          <g key={k}>
            <text x={10} y={y + 26} fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>{x.l}</text>
            <rect x={190} y={y} width={w} height={36} rx={6} fill={t.dataviz.categorical[k]} />
            <text x={200 + w} y={y + 24} fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{x.d} days max</text>
          </g>
        );
      })}
    </svg>
  );
}

function RenewalRace() {
  const t = useGrokTheme();
  const [mode, setMode] = useState<string>("manual");
  const [life, setLife] = useState<string>("47");
  const [ph, setPh] = useState(0);
  useEffect(() => { let raf = 0; let last = performance.now(); const tick = (n: number) => { setPh(v => (v + Math.max(0, n - last) / 12000) % 1); last = n; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [life, mode]);
  const L = Number(life);
  const day = ph * 365;
  const n = Math.ceil(365 / L);
  const sx = (d: number): number => 40 + (d / 365) * 920;
  const cat = t.dataviz.categorical;
  const missed = (k: number): boolean => mode === "manual" && k % 4 === 3;
  let outages = 0; let renewals = 0;
  for (let k = 0; k < n; k++) { const end = (k + 1) * L; if (end <= day && end < 365) { renewals++; if (missed(k)) outages++; } }
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return (
    <div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Segmented options={[{ value: "manual", label: "Manual renewals" }, { value: "auto", label: "Automated renewals" }]} value={mode} onChange={v => setMode(v)} />
        <Segmented options={[{ value: "200", label: "200-day certs" }, { value: "100", label: "100-day certs" }, { value: "47", label: "47-day certs" }]} value={life} onChange={v => setLife(v)} />
      </div>
      <svg viewBox="0 0 1000 220" width="100%" style={{ marginTop: 8 }}>
        {months.map((m, i) => <g key={m}><line x1={sx(i * 30.4)} y1={40} x2={sx(i * 30.4)} y2={150} stroke={t.border.subtle} /><text x={sx(i * 30.4) + 4} y={170} fill={t.text.tertiary} fontSize={12} fontFamily={t.font.family}>{m}</text></g>)}
        {Array.from({ length: n }).map((_, k) => {
          const a = k * L, b = Math.min((k + 1) * L, 365);
          if (day <= a) return null;
          const e = Math.min(day, b);
          const out = missed(k) && b < 365;
          return (
            <g key={k}>
              <rect x={sx(a)} y={60 + (k % 2) * 34} width={Math.max(0, sx(e) - sx(a) - 2)} height={26} rx={6} fill={cat[k % 4]} opacity={0.85} />
              {out && day > b && <rect x={sx(b)} y={54} width={Math.max(0, sx(Math.min(day, b + 4)) - sx(b))} height={80} rx={4} fill={t.text.danger} opacity={0.8} />}
              {out && day > b + 1 && <text x={sx(b) + 6} y={148} fill={t.text.danger} fontSize={12} fontWeight={600} fontFamily={t.font.family}>expired!</text>}
            </g>
          );
        })}
        <line x1={sx(day)} y1={30} x2={sx(day)} y2={150} stroke={t.text.accent} strokeWidth={3} />
        <text x={40} y={26} fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{`One certificate, one year · ${renewals} renewals so far`}</text>
        <text x={40} y={206} fill={outages > 0 ? t.text.danger : t.text.success} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{outages > 0 ? `${outages} outage${outages > 1 ? "s" : ""} so far: someone forgot a renewal` : mode === "auto" ? "No outages: renewal and deployment run by themselves" : "No outages yet…"}</text>
      </svg>
      <Text>Illustrative model: the manual team forgets one renewal in four. Shorter lifetimes mean more renewals a year, so more chances to forget.</Text>
    </div>
  );
}

export default function Lifecycle() {
  return (
    <Page title="CS 11 · The certificate lifecycle" width="wide" summary="The eight steps every certificate goes through, why expiry causes outages, and why public certificate lifetimes are shrinking. Facts checked 4 Dec 2026.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "The loop (click any stage)" }, { label: "Public TLS lifetimes are shrinking (CA/B Forum ballot SC-081v3)" }, { label: "Why expiry outages happen" }, { label: "What a good inventory records" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>Every certificate is born, used, renewed and eventually retired — and it stops working the moment it expires. The goal of certificate lifecycle management is to know where every certificate is and replace each one before it runs out, increasingly by automation because public certificates are getting much shorter lives.</Text>
      </Section>
      <Section heading="The loop (click any stage)">
        <Text>Certificate Lifecycle Management (CLM) is running this loop for thousands of certs without anything expiring by surprise.</Text>
        <Loop />
        <Fold title="Technical detail: key rules per stage">
          <BulletList items={["Generate a NEW key at each renewal; reusing keys extends the damage of any past leak.", "Keys for servers should be created on the server or in an HSM, never emailed.", "Deploy means every place the cert lives: each cluster node, load balancer, keystore, CDN.", "Revoke when a key is compromised or info is wrong; retire means remove from systems AND inventory."]} />
          <Fold title="Related deep dives" level={2}>
            <Text>Enrollment protocols and automation: CS 13. Revocation: CS 12. The same lifecycle for SSH keys: CS 17. Inventory and crypto agility: CS 19.</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Public TLS lifetimes are shrinking (CA/B Forum ballot SC-081v3)">
        <Text>Public website certificates can now last at most 200 days, dropping to 100 days in March 2027 and 47 days in March 2029.</Text>
        <Shrink />
        <Text>What that does to a team: renew by hand or by machine, and watch a year go by.</Text>
        <RenewalRace />
        <Fold title="Details and dates" hint="DCV reuse, Let's Encrypt">
        <Text>Passed April 2025. Limits apply by issuance date, so 398-day certs issued before 15 Mar 2026 can still be in service until about April 2027. CAs often issue one day short (DigiCert: 199 days since 24 Feb 2026). Domain-validation reuse also shrinks: 200 days from March 2026 and down to 10 days in 2029. Let's Encrypt (90-day default today) moves its default to 64 days on 10 Feb 2027 and 45 days on 16 Feb 2028. To see the renewal workload for your own number of certificates, use the calculator in CS 19.</Text>
        <Callout lead="What this means in practice" tone="warning">At 47 days, a cert renews about 8+ times a year. Manual renewals stop scaling; ACME, CLM-platform automation and good inventory become mandatory. These rules apply to publicly trusted TLS certs only — private CAs (ADCS) and separate PKIs like X9 set their own lifetimes.</Callout>
          <Fold title="Who proposed it" level={2}>
            <Text>SC-081v3 was proposed by Apple and endorsed by Sectigo, Google and Mozilla; it passed on 11 April 2025.</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Why expiry outages happen">
        <Text>Expiry outages are almost never a technology failure — they're a missing owner or a missing inventory entry.</Text>
        <Fold title="Common causes and a famous example">
        <Metrics metrics={[{ value: "No owner", label: "Cert installed years ago, person left" }, { value: "No inventory", label: "Nobody knew the cert existed" }, { value: "Partial deploy", label: "Renewed on one node, missed the load balancer / keystore" }, { value: "Hidden chains", label: "An intermediate or root expired" }]} />
        <Text>Famous example: in December 2018 an expired certificate in Ericsson software knocked out mobile data for O2's 32 million UK customers and other carriers for about a day.</Text>
        </Fold>
      </Section>
      <Section heading="What a good inventory records">
        <Text>An inventory row should tell you what the cert protects, where it lives, who owns it and how it renews.</Text>
        <Fold title="Inventory fields" hint="→ CS 19 for a full CBOM">
        <Table columns={["Field", "Why"]} rows={[
          ["Common name / SANs", "What it protects"],
          ["Issuer (DigiCert, Sectigo, ADCS, X9…)", "Who to renew with, which process"],
          ["Expiry date", "Alerts and renewal planning"],
          ["Locations installed", "Every server, load balancer virtual server, keystore that needs the new cert"],
          ["Owner / app team", "Who to call"],
          ["Key algorithm and size", "Crypto policy (no RSA 1024, no SHA-1)"],
          ["Automation status", "ACME / agent / manual"],
        ]} />
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "Public TLS certs max out at 200 days now, 100 days from March 2027 and 47 days from March 2029, so renewals have to be automated.",
          "Expiry outages come from missing owners and missing inventory, not from the CA.",
          "Renewal isn't done until every node, load balancer and keystore has the new cert and a client check passes.",
          "Domain-validation reuse drops to 10 days in 2029, so DNS-based validation automation matters as much as issuance.",
          "Private CAs like ADCS aren't bound by the public limits, but it is still wise to shorten lifetimes where automation allows.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["CLM (Certificate Lifecycle Management)", "Running discovery, issuance, deployment, renewal and revocation at scale."],
          ["CSR (Certificate Signing Request)", "Request with public key and names, signed by the private key (PKCS#10)."],
          ["Validity period", "notBefore–notAfter window when the cert is valid."],
          ["Renewal", "Issuing a replacement (ideally new key) before expiry."],
          ["Revocation", "CA declares a cert invalid before expiry."],
          ["SC-081v3", "CA/B Forum ballot: 200 d (2026), 100 d (2027), 47 d (2029)."],
          ["DCV reuse period", "How long domain validation can be reused; 10 days by 2029."],
          ["Certificate inventory", "Record of every cert, location, owner and expiry."],
          ["Certificate Transparency", "Public logs that browsers require public TLS certs to be recorded in."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 10 · Java and cryptography: JCA, JCE, keystores", href: P + "dca6975e-00cc-4853-a31a-17a309f9393a" },
          { title: "CS 13 · Automation: ACME, CLM platforms, vendor-hosted names and load balancers", href: P + "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
          { title: "CS 12 · Revocation", href: P + "c2cbc185-7971-4660-ae74-69acf8ba66a5" },
          { title: "CS 17 · SSH key lifecycle", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
          { title: "CS 19 · Crypto agility: inventory, automation and a post-quantum plan", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "Ballot SC-081v3", site: "CA/Browser Forum", href: "https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/" },
            { title: "Baseline Requirements", site: "CA/Browser Forum", href: "https://cabforum.org/working-groups/server/baseline-requirements/requirements/" },
            { title: "From 90 to 45 days", site: "Let's Encrypt", href: "https://letsencrypt.org/2025/12/02/from-90-to-45" },
            { title: "199-day validity alert", site: "DigiCert", href: "https://knowledge.digicert.com/alerts/public-tls-certificates-199-day-validity" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
