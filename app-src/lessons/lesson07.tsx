// Lesson 7. Ported from the Grok Page source (pki11) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Grid, Button, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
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
      <StableCaption index={i} items={steps.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

const ISSUE_CT: Step[] = [
  { from: "sub", to: "ca", label: "Request: CSR + proof of control", detail: "The subscriber (or its CLM/ACME client) sends a CSR and passes domain validation (and organization validation for OV/EV)." },
  { from: "ca", to: "ca", label: "Build a precertificate", detail: "A draft of the certificate carrying a special 'poison' extension, so it can be logged but can never be used as a real certificate." },
  { from: "ca", to: "log", label: "Submit precertificate to CT logs", detail: "Public append-only logs run by independent operators. Policies require entries in more than one log." },
  { from: "log", to: "ca", label: "Signed Certificate Timestamps (SCTs)", detail: "Each log returns a signed promise that the entry will appear in the log." },
  { from: "ca", to: "ca", label: "Embed SCTs, issue the final certificate", detail: "The real certificate carries the SCTs as an extension and is signed by the issuing CA." },
  { from: "ca", to: "sub", label: "Certificate delivered", detail: "Installed on the server (or load balancer) by the CLM platform or ACME client." },
  { from: "sub", to: "br", label: "TLS handshake presents the certificate", detail: "The browser receives the leaf and chain, including the embedded SCTs." },
  { from: "br", to: "br", label: "Browser checks SCTs and the chain", detail: "Chrome, Safari and Firefox reject a public certificate that lacks enough valid SCTs from logs they trust. Chain, name, dates and EKU are checked as in CS 3 and 4." },
  { from: "log", to: "log", label: "Monitors watch the logs", detail: "Domain owners and researchers scan logs for certificates they did not request. That is how mis-issuance gets found, and why CT is a lifecycle tool, not just a browser rule." },
];

function Routing() {
  const t = useGrokTheme();
  const [k, setK] = useState(0);
  useEffect(() => { const h = setInterval(() => setK(x => (x + 1) % 4), 2000); return () => clearInterval(h); }, []);
  const reqs = [
    { l: "Public website / API", to: 0, why: "needs browser trust → public TLS (DV/OV/EV)" },
    { l: "Bank-to-bank mTLS / MQ", to: 1, why: "financial host-to-host → X9 Financial PKI" },
    { l: "Internal app / laptops", to: 2, why: "private trust is enough → ADCS or managed private CA" },
    { l: "Public site, 2nd vendor", to: 3, why: "vendor diversity / contract → Sectigo public TLS" },
  ];
  const dests = ["DigiCert public TLS", "DigiCert X9 PKI", "Private CA (ADCS / MPKI)", "Sectigo public TLS"];
  const cat = t.dataviz.categorical;
  const r = reqs[k];
  return (
    <svg viewBox="0 0 1000 300" width="100%">
      {reqs.map((q, i) => (
        <g key={i} opacity={i === k ? 1 : 0.45}>
          <rect x={20} y={20 + i * 62} width={250} height={48} rx={10} fill={t.fill.secondary} stroke={i === k ? t.text.accent : t.border.default} strokeWidth={2} />
          <text x={145} y={50 + i * 62} textAnchor="middle" fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>{q.l}</text>
        </g>
      ))}
      <rect x={400} y={100} width={200} height={70} rx={12} fill={t.fill.accentSubtle} stroke={t.text.accent} />
      <text x={500} y={130} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>CLM platform</text>
      <text x={500} y={150} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>policy picks the CA</text>
      {dests.map((d, i) => (
        <g key={i} opacity={i === r.to ? 1 : 0.45}>
          <rect x={730} y={20 + i * 62} width={250} height={48} rx={10} fill={t.fill.secondary} stroke={cat[i]} strokeWidth={i === r.to ? 3 : 1.5} />
          <text x={855} y={50 + i * 62} textAnchor="middle" fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>{d}</text>
        </g>
      ))}
      <path d={`M270,${44 + k * 62} C340,${44 + k * 62} 340,135 400,135`} fill="none" stroke={t.text.accent} strokeWidth={2.5} />
      <path d={`M600,135 C660,135 660,${44 + r.to * 62} 730,${44 + r.to * 62}`} fill="none" stroke={cat[r.to]} strokeWidth={2.5} />
      <text x={500} y={285} textAnchor="middle" fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>{r.why}</text>
    </svg>
  );
}

export default function CAs() {
  return (
    <Page title="CS 7 · Public CAs: how public trust works, DigiCert and Sectigo" width="wide" summary="How a public certificate is issued and logged, who sets the rules for public CAs, and two of the largest, DigiCert and Sectigo: their management platforms, a neutral comparison, platforms such as Cloudflare that obtain certificates for you, what managed private PKI covers, and which issuer fits which job. Facts checked 4 and 8 Dec 2026.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "From request to padlock (animated, with Certificate Transparency)" }, { label: "How public trust is governed" }, { label: "DigiCert" }, { label: "Sectigo" }, { label: "Neutral side-by-side" }, { label: "Platforms that get certificates for you (Cloudflare)" }, { label: "Managed PKI (“MPKI”)" }, { label: "Which issuer for which job (animated)" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>A public CA is a company whose root certificates ship in the main browsers and operating systems, so certificates it issues are trusted almost everywhere. DigiCert and Sectigo are two of the largest. All public CAs follow the same industry rulebook; what differs is their portals, automation tools and extra services like private or industry PKIs. This lesson first shows how public trust works (how a certificate is issued and logged, and who writes the rules), then the vendors, then which issuer fits which job.</Text>
      </Section>
      <Section heading="From request to padlock (animated, with Certificate Transparency)">
        <Text>Every public TLS certificate is logged in public Certificate Transparency (CT) logs before browsers will accept it. Step through issuance end to end.</Text>
        <Text>Two terms appear here before their own lessons. A certificate lifecycle management (CLM) platform is software that orders, tracks and renews certificates across several CAs (CS 11 and CS 13). ACME is the standard protocol that lets software request certificates without a person (CS 13).</Text>
        <FlowPlayer actors={[{ id: "sub", label: "Subscriber", sub: "you / CLM / ACME" }, { id: "ca", label: "Public CA", sub: "DigiCert / Sectigo" }, { id: "log", label: "CT logs", sub: "independent operators" }, { id: "br", label: "Browser", sub: "relying party" }]} steps={ISSUE_CT} height={540} />
        <Fold title="Why precertificates?" hint="the chicken-and-egg problem">
          <Text>The SCT has to be inside the certificate, but the log needs the certificate to give back an SCT. The precertificate breaks the loop: log the draft, embed the SCTs, sign the final certificate.</Text>
          <Fold title="What CT does not do" level={2}>
            <Text>CT does not stop a bad certificate from being issued; it makes mis-issuance visible. Private CAs such as ADCS (CS 8) and the X9 Financial PKI (CS 15) are outside the browser CT regime.</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="How public trust is governed">
        <Text>Browser makers decide which CAs are trusted (root programs), the CA/Browser Forum writes the shared rules, and Certificate Transparency logs let anyone audit what was issued.</Text>
        <Fold title="How it works" hint="root programs, CA/B Forum, CT">
          <BulletList items={["Root programs: Chrome, Apple, Mozilla and Microsoft each decide which roots ship in their trust stores and can add stricter rules (e.g. Chrome's serverAuth-only rule for certs issued from 15 Mar 2027).", "CA/Browser Forum: CAs and browsers vote on ballots that change the Baseline Requirements (e.g. SC-081 lifetimes).", "Certificate Transparency (CT): every public TLS cert must be logged; the CA embeds SCTs (each one a log's signed promise to add the certificate), and domain owners can monitor logs for mis-issuance."]} />
          <Fold title="Technical detail: what's changing" level={2} hint="→ CS 21">
            <BulletList items={["Let's Encrypt and others now run 'static' tiled CT logs (Let's Encrypt's are named Sycamore and Willow) that are cheaper to operate at scale.", "Chrome will not add post-quantum X.509 certificates to its root store for the public web. In February 2026 it said it had 'no immediate plan' to add them; its policy of 4 Dec 2026 says it will not. It plans a separate quantum-resistant root store built around Merkle Tree Certificates, targeted for 2027.", "Audits (WebTrust or ETSI) are required yearly for every publicly trusted CA."]} />
            <Fold title="Edge case: distrust" level={3}>
              <Text>Root programs can and do remove CAs after repeated compliance failures; certificates that the CA issues after a cutoff date stop working in that browser, while older ones usually keep working until they expire. Having a second CA ready is the mitigation.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>
      <Section heading="DigiCert">
        <Text>A large commercial CA (brands include GeoTrust, Thawte, RapidSSL). Public DV/OV/EV TLS, code signing, S/MIME, document signing, plus private and industry PKIs. One of them is the X9 Financial PKI, which DigiCert runs (CS 15).</Text>
        <Fold title="Platforms" hint="CertCentral, TLM, DigiCert ONE">
        <Table columns={["Platform", "What it does"]} rows={[
          ["CertCentral", "Ordering, organization/domain validation, renewals, reissues for DigiCert certs (web + Services API)"],
          ["Trust Lifecycle Manager (TLM)", "CLM: discovery (sensors), inventory, profiles, automation via agents, ACME, CMP, REST; can manage certs from other CAs too"],
          ["DigiCert ONE", "The umbrella platform that hosts TLM and the private CA / managed PKI services"],
        ]} />
        <Text>Since 24 Feb 2026 DigiCert issues public TLS for at most 199 days (one day under the 200-day CA/B limit). Annual plans now mean several reissues per year.</Text>
        </Fold>
      </Section>
      <Section heading="Sectigo">
        <Text>Formerly <b>Comodo CA</b>, renamed Sectigo on 1 Nov 2018. One of the largest commercial CAs: public DV/OV/EV TLS, S/MIME, code signing, and private CA services.</Text>
        <Fold title="Platforms and SC-081" hint="SCM, ACME, agents">
        <Table columns={["Platform", "What it does"]} rows={[
          ["Sectigo Certificate Manager (SCM)", "CLM platform: discovery of certs from Sectigo, other vendors and ADCS; enrollment and renewal of public and private SSL, user, device, S/MIME and IoT certs"],
          ["ACME in SCM (since 2019)", "Automated DV, OV and EV issuance with standard ACME clients plus External Account Binding (EAB), which ties the ACME account to your customer account at the CA (CS 13)"],
          ["Agents / REST API", "Sectigo agent for Apache, IIS, Tomcat and load balancer installs; REST API for pipelines"],
        ]} />
        <Text>Ballot SC-081, which set the 200 → 100 → 47-day schedule, was proposed by Apple and endorsed by Sectigo, Google and Mozilla; it passed on 11 April 2025.</Text>
        </Fold>
      </Section>
      <Section heading="Neutral side-by-side">
        <Text>Same rules, same kind of certificates; the differences are portals, APIs, integrations and contracts.</Text>
        <Fold title="Comparison table">
        <Table columns={["", "DigiCert", "Sectigo"]} rows={[
          ["Public TLS (DV/OV/EV)", "Yes", "Yes"],
          ["Ordering portal", "CertCentral", "Sectigo Certificate Manager"],
          ["CLM / multi-CA management", "Trust Lifecycle Manager", "Sectigo Certificate Manager"],
          ["ACME with EAB", "Yes", "Yes"],
          ["Private / managed PKI", "Yes (DigiCert ONE private CA)", "Yes (Sectigo private CA)"],
          ["X9 Financial PKI", "Yes — currently the only issuer", "No"],
          ["Bound by CA/B Forum rules", "Yes, same rules", "Yes, same rules"],
        ]} />
        <Callout lead="What actually differs day to day" tone="info">Portals, API shapes, validation teams, contract terms and integrations. The certificates themselves follow the same Baseline Requirements and look nearly identical apart from the issuer chain.</Callout>
        </Fold>
      </Section>
      <Section heading="Platforms that get certificates for you (Cloudflare)">
        <Text>Not every company that hands you a certificate is a public CA. Cloudflare is a content delivery network (CDN): it sits in front of your site and answers TLS for it, so it needs a certificate for your name. Cloudflare does not sign that certificate itself. It asks a public CA to issue one.</Text>
        <Fold title="How it works" hint="who issues, and what you still control">
        <Table columns={["Question", "Answer for Cloudflare (checked 8 Dec 2026)"]} rows={[
          ["Who signs the certificate visitors see?", "A public CA that Cloudflare partners with: Let's Encrypt, Google Trust Services or SSL.com. Sectigo is listed for backup certificates only."],
          ["Who picks the CA?", "For the free Universal SSL certificate, Cloudflare chooses the CA and the validity period."],
          ["What about CAA?", "If your domain has CAA records, they must allow the CA that Cloudflare uses. With Universal SSL, Cloudflare adds CAA records automatically when you add any CAA record to your zone. It does not do this for Advanced certificates."],
          ["Can you supply your own certificate?", "Yes, as a custom certificate on the Business and Enterprise plans."],
          ["What is an Origin CA certificate?", "A certificate signed by Cloudflare's own Origin CA. It protects only the link between Cloudflare and your server; visitors who reach that server directly may see an untrusted-certificate error."],
        ]} />
        <Text>Whenever a platform offers to provide the certificate, ask two questions: which CA will issue it, and who holds the private key. Some platform companies do run a public CA of their own (Google Trust Services is one), so the answer differs from platform to platform. CS 13 walks through the choice between letting the platform obtain the certificate and supplying your own.</Text>
        </Fold>
      </Section>
      <Section heading="Managed PKI (“MPKI”)">
        <Text>Managed PKI is a private CA that a vendor runs for you: your own root and policies, their facilities and staff.</Text>
        <Fold title="How it works and how it compares">
        <Text>Managed PKI means the CA vendor runs a <b>private</b> CA hierarchy for you in its secure facilities: your own root/issuing CAs, your own policies and templates, but no hardware or ceremonies to run in-house. It's used for internal TLS, device and IoT certs, user/Wi-Fi/VPN auth and mTLS — the same jobs ADCS does, as a hosted service. Certificates chain to your private root, so (like ADCS or X9) you distribute that root to your own trust stores.</Text>
        <Grid columns={3}>
          <Callout lead="Public CA" tone="info">Trusted by everyone; strict CA/B rules; short lifetimes.</Callout>
          <Callout lead="Managed / private CA" tone="success">Trusted by your systems only; your rules; any lifetime.</Callout>
          <Callout lead="Industry PKI (X9)" tone="warning">Trusted by a community; industry policy.</Callout>
        </Grid>
        </Fold>
      </Section>
      <Section heading="Which issuer for which job (animated)">
        <Text>A CLM platform can order from several CAs, so one policy can send each kind of request to the issuer that fits the job. Watch four requests find their issuer.</Text>
        <Routing />
        <Fold title="Why two public CAs?">
        <Text>Many enterprises keep two public CAs: it avoids lock-in, gives a fallback if one CA has an incident or a mass revocation, or is distrusted by a browser, and lets teams match products to needs. Remember the DNS CAA record must allow both.</Text>
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "Every public TLS certificate is logged in Certificate Transparency logs before browsers accept it; that makes a wrong certificate visible, it does not prevent it.",
          "Every public CA follows the same Baseline Requirements, so switching CAs changes portals and APIs, not the certificates.",
          "SC-081 was Apple's proposal, endorsed by Sectigo, Google and Mozilla; it takes public TLS to 47 days by 2029.",
          "Cloudflare is a platform, not a public CA: it gets certificates for the names it fronts from public CAs, so our CAA records must allow the CA it uses.",
          "Managed PKI is a private CA the vendor hosts for you; its root is only trusted where you install it.",
          "Keeping two public CAs gives us a fallback for an incident, mass revocation or distrust — as long as CAA allows both.",
          "For post-quantum, Chrome plans Merkle Tree Certificates for the public web rather than post-quantum X.509 roots (CS 21).",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["Public CA", "CA whose roots ship in browser/OS trust stores."],
          ["CT (Certificate Transparency)", "Public append-only logs of issued certs."],
          ["Precertificate", "A draft of the certificate that the CA sends to the CT logs first; it can be logged but never used as a real certificate."],
          ["SCT (Signed Certificate Timestamp)", "A log's signed promise that a cert will be added to the log."],
          ["Root program", "A browser/OS vendor's rules for which roots it trusts."],
          ["CA/Browser Forum", "Body of CAs and browsers that writes public TLS rules."],
          ["Baseline Requirements (BR)", "Minimum rules for publicly trusted TLS certs."],
          ["WebTrust / ETSI audit", "Annual audits required of public CAs."],
          ["Distrust", "Root program removing a CA from its trust store."],
          ["CertCentral / SCM", "DigiCert / Sectigo ordering and management portals."],
          ["CDN (content delivery network)", "Servers in front of a site that answer visitors for it, TLS included. A CDN is a platform, not automatically a CA."],
          ["MPKI (managed PKI)", "Vendor-hosted private CA hierarchy."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 6 · Validation: DV, OV and EV, domain control and CAA", href: P + "a1706bcf-697c-4a27-84cd-e637a10685c3" },
          { title: "CS 15 · X9 Financial PKI", href: P + "940192b0-e8bf-4a42-9c70-132597e39194" },
          { title: "CS 21 · Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures", href: P + "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a" },
          { title: "CS 11 · The certificate lifecycle (the 200, 100 and 47-day schedule)", href: P + "c33f1323-3477-41d7-a469-6e0323e16934" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "Ballot SC-081v3", site: "CA/Browser Forum", href: "https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/" },
            { title: "Comodo CA rebrands as Sectigo", site: "Sectigo", href: "https://www.sectigo.com/resource-library/comodo-ca-rebrands-as-sectigo" },
            { title: "Sectigo Certificate Manager", site: "Sectigo", href: "https://www.sectigo.com/certificate-manager-platform" },
            { title: "199-day validity alert", site: "DigiCert", href: "https://knowledge.digicert.com/alerts/public-tls-certificates-199-day-validity" },
            { title: "Chrome Root Program policy", site: "Google", href: "https://googlechrome.github.io/chromerootprogram/" },
            { title: "Certificate authorities (SSL/TLS reference)", site: "Cloudflare", href: "https://developers.cloudflare.com/ssl/reference/certificate-authorities/" },
            { title: "CAA records", site: "Cloudflare", href: "https://developers.cloudflare.com/ssl/edge-certificates/caa-records/" },
            { title: "Custom certificates", site: "Cloudflare", href: "https://developers.cloudflare.com/ssl/edge-certificates/custom-certificates/" },
            { title: "Origin CA certificates", site: "Cloudflare", href: "https://developers.cloudflare.com/ssl/origin-configuration/origin-ca/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
