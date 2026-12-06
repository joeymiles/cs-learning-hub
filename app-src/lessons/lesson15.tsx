// Lesson 15. Ported from the Grok Page source (pki10) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Callout, Table, Grid, Button, Segmented, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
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
  const xs = actors.map((_, k) => 110 + k * ((W - 220) / Math.max(actors.length - 1, 1)));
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
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}><b>{cur.label}.</b> {cur.detail}</div>
    </div>
  );
}

function TwoWorlds() {
  const t = useGrokTheme();
  const [k, setK] = useState(0);
  useEffect(() => { const h = setInterval(() => setK(x => (x + 1) % 2), 2600); return () => clearInterval(h); }, []);
  const cat = t.dataviz.categorical;
  const col = (x: number, title: string, gov: string, root: string, ica: string, leaf: string, ts: string, c: string, on: boolean) => (
    <g opacity={on ? 1 : 0.45} style={{ transition: "opacity .6s" }}>
      <rect x={x} y={10} width={440} height={360} rx={16} fill={t.bg.elevated} stroke={c} strokeWidth={on ? 3 : 1.5} />
      <text x={x + 220} y={40} textAnchor="middle" fill={t.text.primary} fontSize={17} fontWeight={600} fontFamily={t.font.family}>{title}</text>
      <text x={x + 220} y={62} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{gov}</text>
      {[root, ica, leaf].map((l, i) => (
        <g key={i}>
          <rect x={x + 70} y={85 + i * 80} width={300} height={52} rx={10} fill={t.fill.secondary} stroke={c} />
          <text x={x + 220} y={116 + i * 80} textAnchor="middle" fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>{l}</text>
          {i < 2 && <line x1={x + 220} y1={137 + i * 80} x2={x + 220} y2={165 + i * 80} stroke={c} strokeWidth={2} />}
        </g>
      ))}
      <text x={x + 220} y={340} textAnchor="middle" fill={t.text.primary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>{ts}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 1000 380" width="100%">
      {col(20, "Public Web PKI", "Rules: CA/Browser Forum + browser root programs", "DigiCert / Sectigo public root", "Public TLS issuing CA", "www.bank.example (serverAuth, ≤200 days)", "Root pre-installed in browsers & OSes", cat[0], k === 0)}
      {col(540, "X9 Financial PKI", "Rules: ASC X9 Certificate Policy · operated by DigiCert", "X9 Financial PKI – RSA 4096 Root", "X9 Financial PKI – RSA 4096 ICA", "mq.bank.example (server + client auth)", "Root installed ON PURPOSE by participants", cat[3], k === 1)}
    </svg>
  );
}

const ISSUE: Step[] = [
  { from: "o", to: "d", label: "Account enabled for “X9 PKI for TLS”", detail: "The product must be enabled in your DigiCert CertCentral account (via your DigiCert rep). In Trust Lifecycle Manager you build a certificate profile from the ‘CertCentral Private Server Certificate’ template with Certificate type = X9 PKI for TLS." },
  { from: "o", to: "d", label: "X9 organization validation", detail: "DigiCert performs X9 PKI Organization Validation — prevalidate the org in CertCentral, or validate during the first order." },
  { from: "o", to: "d", label: "Domain control validation (DCV)", detail: "Same DCV methods as public certs. Only FQDNs and IP addresses; wildcards are NOT supported." },
  { from: "o", to: "o", label: "Generate key + CSR", detail: "On the server, HSM, MQ queue manager keystore, load balancer, etc." },
  { from: "o", to: "d", label: "Order / enroll", detail: "CertCentral web form or API, or Trust Lifecycle Manager methods: admin web request, DigiCert agent/sensor, CSR/PKCS12 self-service, CMP, REST API, or a 3rd-party ACME client. Choose EKU serverAuth, clientAuth or both." },
  { from: "d", to: "o", label: "Cert issued (X9 ICA → X9 root)", detail: "Validity: 1, 2 or 3 years, or custom up to 1,095 days in CertCentral — not bound by the 200-day public TLS limit." },
  { from: "o", to: "p", label: "Install cert; partners trust the X9 root + ICA", detail: "Every relying party (your side AND counterparties) must add the X9 root and intermediate to their trust stores, or mTLS fails." },
  { from: "d", to: "o", label: "Renew before expiry", detail: "CertCentral auto-renew can submit a renewal 30 days before expiry. Renewal needs a new CSR (new key) and current org/domain validation, then redeploy everywhere." },
];

function X9Trust() {
  const t = useGrokTheme();
  const [sc, setSc] = useState<string>("ok");
  const [s, setS] = useState(0);
  useEffect(() => { setS(0); const h = setInterval(() => setS(x => (x >= 7 ? 0 : x + 1)), 1000); return () => clearInterval(h); }, [sc]);
  const checks = ["Partner receives your cert plus the X9 ICA", "X9 root is in the partner's trust store", "EKU includes clientAuth", "Production X9 chain (not UAT)", "Dates and revocation are fine"];
  const failAt: Record<string, number> = { ok: -1, noica: 0, noroot: 1, eku: 2, uat: 3 };
  const why: Record<string, string> = {
    ok: "mTLS succeeds: both sides trust the same X9 root.",
    noica: "Chain cannot be built: the ICA was neither sent nor installed on the partner side.",
    noroot: "The partner never installed the X9 root. Browsers don't carry it, so every counterparty must add it on purpose.",
    eku: "Wrong purpose: the certificate allows serverAuth only, but this connection needs clientAuth.",
    uat: "A pre-production (UAT) certificate was presented to production, whose trust store only has the production root.",
  };
  const f = failAt[sc];
  const st = (i: number): string => (i >= s ? "wait" : f >= 0 && i > f ? "skip" : i === f ? "fail" : "pass");
  const col = (x: string): string => (x === "pass" ? t.text.success : x === "fail" ? t.text.danger : t.border.default);
  const symbol = (x: string): string => (x === "pass" ? "✔" : x === "fail" ? "✘" : x === "skip" ? "–" : "…");
  const done = s >= 6;
  const px = 230 + Math.min(1, (s % 6) / 5) * 100;
  const cat = t.dataviz.categorical;
  return (
    <div>
      <Segmented options={[{ value: "ok", label: "Correct setup" }, { value: "noica", label: "ICA missing" }, { value: "noroot", label: "Root not installed" }, { value: "eku", label: "Wrong EKU" }, { value: "uat", label: "UAT cert in prod" }]} value={sc} onChange={v => setSc(v)} />
      <svg viewBox="0 0 1000 330" width="100%" style={{ marginTop: 8 }}>
        <rect x={10} y={80} width={220} height={130} rx={14} fill={t.fill.secondary} stroke={cat[3]} strokeWidth={2} />
        <text x={120} y={118} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>Your service</text>
        <text x={120} y={142} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{sc === "uat" ? "X9 UAT certificate" : "X9 certificate"}</text>
        <text x={120} y={162} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{sc === "eku" ? "EKU: serverAuth only" : "EKU: client + server"}</text>
        <rect x={330} y={80} width={220} height={130} rx={14} fill={done ? (f < 0 ? t.fill.successSubtle : t.fill.dangerSubtle) : t.fill.secondary} stroke={done ? (f < 0 ? t.text.success : t.text.danger) : cat[0]} strokeWidth={3} />
        <text x={440} y={118} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>Partner</text>
        <text x={440} y={142} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{sc === "noroot" ? "Trust store: no X9 root" : "Trust store: production X9 root"}</text>
        <text x={440} y={162} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{sc === "noica" ? "No ICA installed" : "ICA installed or sent"}</text>
        <line x1={230} y1={145} x2={330} y2={145} stroke={t.border.default} strokeWidth={3} />
        {!done && <circle cx={px} cy={145} r={11} fill={t.text.accent} />}
        {checks.map((c, i) => {
          const x = st(i);
          return (
            <g key={i} opacity={x === "skip" ? 0.4 : 1}>
              <circle cx={610} cy={40 + i * 52} r={15} fill={x === "wait" ? t.fill.secondary : col(x)} stroke={col(x)} strokeWidth={2} />
              <text x={610} y={46 + i * 52} textAnchor="middle" fill={x === "wait" ? t.text.secondary : t.text.onColor} fontSize={15} fontWeight={700} fontFamily={t.font.family}>{symbol(x)}</text>
              <text x={638} y={46 + i * 52} fill={t.text.primary} fontSize={15} fontFamily={t.font.family}>{`${i + 1}. ${c}`}</text>
            </g>
          );
        })}
        <foreignObject x={10} y={260} width={980} height={60}><div style={{ fontFamily: t.font.family, fontSize: 15, fontWeight: 600, color: done ? (f < 0 ? t.text.success : t.text.danger) : t.text.secondary, lineHeight: "22px" }}>{done ? why[sc] : "Partner is validating your certificate…"}</div></foreignObject>
      </svg>
    </div>
  );
}

export default function X9() {
  return (
    <Page title="PKI 15 · X9 Financial PKI (via DigiCert)" width="wide" summary="What the X9 Financial PKI is, why it's separate from browser trust, how its hierarchy and policy differ, and how X9 certificates are issued and renewed through DigiCert. Facts checked 4 Dec 2026.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "Why a separate PKI? (two trust worlds, animated)" }, { label: "Hierarchy and policy differences" }, { label: "Issuing and renewing through DigiCert (animated)" }, { label: "Checklist for an X9 cert" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>The X9 Financial PKI is a separate certificate system just for the financial industry. Banks and clearing houses use it for computer-to-computer connections, where both sides show certificates. It exists because browser rules are moving public certificates away from client authentication and toward very short lifetimes, which doesn't fit bank-to-bank links.</Text>
        <Fold title="Who runs it and what it's used for">
        <Text><b>ASC X9</b> (Accredited Standards Committee X9) is the ANSI-accredited standards body for the US financial industry. It is the governing body (Policy Authority) of the <b>X9 Financial PKI</b> and publishes its Certificate Policy. X9 partnered with <b>DigiCert</b> to operate the PKI. X9 PKI isn't DigiCert-specific by design, but when these facts were checked, DigiCert was the only vendor operating it.</Text>
        <Text>X9 certificates are normal X.509 TLS certificates, used for host-to-host traffic: mTLS between institutions, APIs, message queues (IBM MQ), file transfer (Connect:Direct, FTPS) and other non-browser links.</Text>
        </Fold>
      </Section>
      <Section heading="Why a separate PKI? (two trust worlds, animated)">
        <TwoWorlds />
        <Fold title="Three reasons">
        <Grid columns={3}>
          <Callout lead="Browsers dropped mTLS" tone="warning">Chrome's root program requires public TLS certs issued from 15 Mar 2027 to be serverAuth-only, and public lifetimes shrink to 47 days by 2029. Bank-to-bank mTLS needs client auth and stable, planned renewals.</Callout>
          <Callout lead="Industry-set rules" tone="info">Policy is written by financial-industry experts (ASC X9), not browser vendors, so it can fit financial use cases and change on the industry's timeline.</Callout>
          <Callout lead="Common root of trust" tone="success">All participants trust the same X9 root, so certificates interoperate across banks, clearing houses and vendors.</Callout>
        </Grid>
        </Fold>
      </Section>
      <Section heading="Hierarchy and policy differences">
        <Text>Same X.509 format, different rules: X9 allows client auth and multi-year certificates, bans wildcards, and its roots must be installed on purpose.</Text>
        <Fold title="Side-by-side table and a real-world driver">
        <Table columns={["", "Public Web PKI", "X9 Financial PKI"]} rows={[
          ["Governed by", "CA/B Forum Baseline Requirements + browser root programs", "ASC X9 Certificate Policy (Policy Authority, RA, CA hierarchy per ISO 21188 / X9.79)"],
          ["Trust anchor", "Roots shipped in browsers/OSes", "X9 roots you install deliberately; not trusted by browsers"],
          ["Roots (production)", "Many CAs", "X9 Financial PKI – RSA 4096 Root, RSA 2048 Root, ECC P-256 Root (valid to 2050); RSA 4096 ICA (to 2035). Separate UAT pre-production roots and pre-production PQC certs"],
          ["EKU", "serverAuth only (from 2027)", "serverAuth and/or clientAuth"],
          ["Validity", "Max 200 days now → 47 by 2029", "1–3 years in CertCentral (custom up to 1,095 days)"],
          ["Names", "Wildcards allowed", "FQDNs and IPs only, no wildcards"],
          ["Certificate Transparency", "Required", "Not part of the browser CT regime"],
        ]} />
        <Callout lead="Real-world driver" tone="info">Financial-market infrastructure operators can require X9 certificates for member connections (for example over message queues, managed file transfer and FTPS): members must add the X9 root and ICA to their trust stores and present X9 certs by the operator's deadline, or connections fail.</Callout>
          <Fold title="Edge case: post-quantum" level={2} hint="→ PKI 18">
            <Text>X9 lists pre-production post-quantum test certificates alongside its UAT roots. Multi-year X9 certificates and long-lived financial data make it a natural early candidate for post-quantum planning (Mosca's rule, PKI 19).</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Issuing and renewing through DigiCert (animated)">
        <FlowPlayer actors={[{ id: "o", label: "Certificate owner", sub: "app / service owner" }, { id: "d", label: "DigiCert", sub: "CertCentral / TLM" }, { id: "p", label: "Relying parties", sub: "partners, banks" }]} steps={ISSUE} height={500} />
        <Text>The trust hierarchy only works if both sides are set up right. Pick a setup mistake and watch the partner's check fail.</Text>
        <X9Trust />
      </Section>
      <Section heading="Checklist for an X9 cert" collapsible>
        <Table columns={["Check", "Why"]} rows={[
          ["Right root/ICA in every trust store (incl. Java cacerts, MQ keystores, load balancer CA bundles, CDN and proxy settings)", "X9 roots aren't there by default"],
          ["EKU matches the role (client, server or both)", "mTLS fails on the wrong EKU"],
          ["No wildcards; list every FQDN/IP", "Policy limit"],
          ["Production vs UAT root", "Mixing them is a common test-to-prod failure"],
          ["Expiry tracked in inventory, auto-renew 30 days out", "Multi-year certs are easy to forget"],
        ]} />
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "X9 is a financial-industry PKI governed by ASC X9 and operated by DigiCert; browsers don't trust its roots.",
          "It exists because public TLS is going serverAuth-only and short-lived, while bank links need client auth and planned renewals.",
          "Every counterparty has to add the X9 root and intermediate to its trust stores, or mTLS fails.",
          "X9 certs can last up to three years and don't allow wildcards.",
          "Keep UAT and production X9 roots separate — mixing them is a classic go-live failure.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["ASC X9", "Accredited Standards Committee X9: ANSI-accredited US financial standards body."],
          ["X9 Financial PKI", "Industry PKI for financial host-to-host TLS, governed by ASC X9."],
          ["Policy Authority", "Body that owns the Certificate Policy (here ASC X9)."],
          ["X9 Certificate Policy", "Rules for X9 issuance, based on ISO 21188 / X9.79."],
          ["UAT root", "Pre-production X9 root for testing; not for production."],
          ["CertCentral / TLM", "DigiCert's ordering portal / Trust Lifecycle Manager platform."],
          ["Host-to-host mTLS", "Server-to-server TLS where both present certificates."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "PKI 5 · TLS and mTLS", href: P + "c734f450-83ed-40a7-9343-3e8029d72752" },
          { title: "PKI 7 · Public CAs", href: P + "e14022bd-5b37-4300-b69e-7470e40cb44f" },
          { title: "PKI 19 · Crypto agility and inventory", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "X9 PKI Certificate Policy", site: "ASC X9", href: "https://x9.org/x9-pki-certificate-policy/" },
            { title: "Issue X9 certificates via CertCentral (TLM)", site: "DigiCert", href: "https://docs.digicert.com/en/trust-lifecycle-manager/enroll-and-manage-certificates/enrollment-how-to-guides/issue-x9-certificates-via-certcentral.html" },
            { title: "Request an X9 PKI for TLS certificate", site: "DigiCert", href: "https://docs.digicert.com/en/certcentral/order-and-manage-certificates/request-certificates/request-x9-pki-for-tls-certificate.html" },
            { title: "Community root authority certificates", site: "DigiCert", href: "https://knowledge.digicert.com/general-information/community-root-authority-certificates" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
