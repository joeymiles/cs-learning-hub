// Lesson 19. Ported from the Grok Page source (pki17) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Callout, Table, Button, Input, BulletList, LinkCards, WordArea, useGrokTheme, useNav, useState, useEffect, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


function useClock(periodMs: number, on = true) {
  const [ph, setPh] = useState(0);
  useEffect(() => {
    if (!on) return;
    let raf = 0; let last = performance.now();
    const tick = (n: number) => { setPh(v => (v + Math.max(0, n - last) / periodMs) % 1); last = n; raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [periodMs, on]);
  return ph;
}

const SOURCES = ["Network / TLS scans", "CA & CT log exports", "SSH key scans", "Code & binary scans", "Cloud KMS / HSM", "Config & CMDB"];
const CLASSES = [
  { n: "RSA-2048", v: 46, tone: 0 },
  { n: "ECDSA P-256", v: 28, tone: 1 },
  { n: "RSA-1024 / SHA-1", v: 6, tone: 3 },
  { n: "Hybrid ML-KEM", v: 14, tone: 2 },
  { n: "Unknown owner", v: 6, tone: 4 },
];

function InventoryPipeline() {
  const t = useGrokTheme();
  const ph = useClock(9000);
  const cat = t.dataviz.categorical;
  const fill = Math.min(1, ph / 0.6);
  return (
    <div>
      <svg viewBox="0 0 1000 380" width="100%">
        {SOURCES.map((s, i) => {
          const y = 40 + i * 56;
          return (
            <g key={s}>
              <rect x={10} y={y - 20} width={200} height={40} rx={8} fill={t.fill.secondary} stroke={cat[i % cat.length]} strokeWidth={2} />
              <text x={110} y={y + 5} textAnchor="middle" fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>{s}</text>
              <path d={`M210,${y} C320,${y} 330,190 420,190`} fill="none" stroke={t.border.default} strokeWidth={2} />
              {[0, 0.33, 0.66].map(o => {
                const q = (ph * 3 + o + i * 0.13) % 1;
                const x = 210 + q * 210;
                const yy = y + (190 - y) * (q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2);
                return <circle key={o} cx={x} cy={yy} r={5} fill={cat[i % cat.length]} />;
              })}
            </g>
          );
        })}
        <rect x={420} y={140} width={150} height={100} rx={12} fill={t.fill.accentSubtle} stroke={t.text.accent} strokeWidth={2} />
        <text x={495} y={182} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>CBOM</text>
        <text x={495} y={204} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>normalize · dedupe</text>
        <text x={495} y={222} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>owner · data life</text>
        <line x1={570} y1={190} x2={620} y2={190} stroke={t.text.secondary} strokeWidth={2} />
        {CLASSES.map((c, i) => {
          const y = 70 + i * 60;
          const w = (c.v / 50) * 300 * fill;
          return (
            <g key={c.n}>
              <text x={630} y={y - 8} fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>{c.n}</text>
              <rect x={630} y={y} width={300} height={16} rx={4} fill={t.fill.secondary} />
              <rect x={630} y={y} width={w} height={16} rx={4} fill={cat[c.tone % cat.length]} />
              <text x={636 + w} y={y + 13} fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{fill > 0.95 ? `${c.v}%` : ""}</text>
            </g>
          );
        })}
      </svg>
      <Text>Illustrative numbers only. The point: many sources feed one normalized inventory, which you can then sort by algorithm, owner and risk.</Text>
    </div>
  );
}

type Sys = { n: string; shelf: number; mig: number };
const SYSTEMS: Sys[] = [
  { n: "Long-retention archive", shelf: 25, mig: 6 },
  { n: "Internal TLS (mTLS mesh)", shelf: 1, mig: 3 },
  { n: "Public web TLS", shelf: 2, mig: 2 },
  { n: "Code signing roots", shelf: 15, mig: 5 },
  { n: "VPN / IPsec", shelf: 8, mig: 4 },
  { n: "Payment HSM keys", shelf: 7, mig: 7 },
  { n: "Backups (archived)", shelf: 20, mig: 3 },
  { n: "SSH admin access", shelf: 1, mig: 2 },
];

function MoscaMatrix() {
  const t = useGrokTheme();
  const [z, setZ] = useState(10);
  const [shown, setShown] = useState(0);
  useEffect(() => { setShown(0); const id = setInterval(() => setShown(s => (s >= SYSTEMS.length ? s : s + 1)), 400); return () => clearInterval(id); }, [z]);
  const W = 1000, H = 420, L = 80, B = 360, R = 960, T = 30;
  const sx = (v: number) => L + (v / 30) * (R - L);
  const sy = (v: number) => B - (v / 10) * (B - T);
  const pts: string[] = [];
  for (let x = 0; x <= 30; x += 0.5) { const y = z - x; if (y >= 0 && y <= 10) pts.push(`${sx(x)},${sy(y)}`); }
  return (
    <div>
      <div style={{ maxWidth: 260 }}><Input label="z: years until a cryptographically relevant quantum computer (your estimate)" type="number" value={String(z)} onChange={v => { const n = Number(v); if (!Number.isNaN(n) && n > 0 && n < 40) setZ(n); }} /></div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%">
        <polygon points={`${sx(0)},${sy(Math.min(10, z))} ${pts.join(" ")} ${sx(30)},${sy(0)} ${sx(30)},${sy(10)} ${sx(0)},${sy(10)}`} fill={t.fill.dangerSubtle} opacity={0.8} />
        <polyline points={pts.join(" ")} fill="none" stroke={t.text.danger} strokeWidth={2.5} strokeDasharray="8 5" />
        <line x1={L} y1={B} x2={R} y2={B} stroke={t.border.strong} />
        <line x1={L} y1={B} x2={L} y2={T} stroke={t.border.strong} />
        {[0, 5, 10, 15, 20, 25, 30].map(v => <text key={v} x={sx(v)} y={B + 22} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{v}</text>)}
        {[0, 2, 4, 6, 8, 10].map(v => <text key={v} x={L - 12} y={sy(v) + 4} textAnchor="end" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{v}</text>)}
        <text x={(L + R) / 2} y={B + 50} textAnchor="middle" fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>x: years the data must stay secret</text>
        <text x={20} y={T - 8} fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>y: years to migrate</text>
        <text x={sx(25)} y={sy(9)} textAnchor="middle" fill={t.text.danger} fontSize={14} fontWeight={600} fontFamily={t.font.family}>x + y &gt; z: already at risk</text>
        {SYSTEMS.slice(0, shown).map((s, i) => {
          const risk = s.shelf + s.mig > z;
          return (
            <g key={s.n}>
              <circle cx={sx(s.shelf)} cy={sy(s.mig)} r={9} fill={risk ? t.text.danger : t.text.success} />
              <text x={sx(s.shelf) + (s.shelf > 22 ? -14 : 14)} y={sy(s.mig) + 4 + (i % 2 ? 12 : -6)} textAnchor={s.shelf > 22 ? "end" : "start"} fill={t.text.primary} fontSize={12} fontFamily={t.font.family}>{s.n}</text>
            </g>
          );
        })}
      </svg>
      <Text>Example systems with made-up numbers. Change z and watch which systems cross the line. Red = data could still be valuable when a quantum computer arrives, counting migration time.</Text>
    </div>
  );
}

const SCHED = [
  { label: "Before 15 Mar 2026", days: 398, dcv: 398 },
  { label: "From 15 Mar 2026", days: 200, dcv: 200 },
  { label: "From 15 Mar 2027", days: 100, dcv: 100 },
  { label: "From 15 Mar 2029", days: 47, dcv: 10 },
];

function Shrink() {
  const t = useGrokTheme();
  const [certs, setCerts] = useState(2000);
  const [mins, setMins] = useState(30);
  const ph = useClock(10000);
  const idx = Math.min(3, Math.floor(ph * 4));
  const local = ph * 4 - idx;
  const cat = t.dataviz.categorical;
  return (
    <div>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
        <div style={{ width: 200 }}><Input label="Public TLS certificates" type="number" value={String(certs)} onChange={v => { const n = Number(v); if (n >= 0 && n < 1e7) setCerts(n); }} /></div>
        <div style={{ width: 200 }}><Input label="Manual minutes per renewal" type="number" value={String(mins)} onChange={v => { const n = Number(v); if (n >= 0 && n < 1000) setMins(n); }} /></div>
      </div>
      <svg viewBox="0 0 1000 300" width="100%">
        {SCHED.map((s, i) => {
          const y = 30 + i * 62;
          const active = i === idx;
          const grow = i < idx ? 1 : active ? Math.min(1, local * 2) : 0;
          const w = (s.days / 398) * 520 * grow;
          const renewals = 365 / s.days;
          const hours = (certs * renewals * mins) / 60;
          return (
            <g key={s.label} opacity={i <= idx ? 1 : 0.25}>
              <text x={10} y={y + 18} fill={t.text.primary} fontSize={14} fontWeight={active ? 600 : 400} fontFamily={t.font.family}>{s.label}</text>
              <rect x={200} y={y} width={w} height={26} rx={6} fill={cat[i % cat.length]} />
              <text x={208 + w} y={y + 18} fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>{grow > 0.9 ? `${s.days} days · DCV reuse ${s.dcv} d` : ""}</text>
              <text x={990} y={y + 18} textAnchor="end" fill={active ? t.text.accent : t.text.secondary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>{grow > 0.9 ? `${renewals.toFixed(1)} renewals/yr · ${Math.round(hours).toLocaleString()} h/yr manual` : ""}</text>
            </g>
          );
        })}
      </svg>
      <Text>Hours = certificates × (365 ÷ max lifetime) × minutes ÷ 60. Real renewals happen before expiry, so actual counts are higher. Your own numbers, not industry data.</Text>
    </div>
  );
}

const PHASES = [
  { n: "0 · Govern", d: "Name an owner, budget, and policy: approved algorithms, max lifetimes, exception process.", m: "Charter + crypto policy signed" },
  { n: "1 · Discover", d: "Automated discovery + manual gaps into one CBOM: certs, keys, SSH, libraries, protocols, HSM/KMS.", m: "≥90% of known endpoints inventoried" },
  { n: "2 · Prioritize", d: "Mosca scoring: data shelf-life, migration effort, exposure. Flag long-lived secrets and roots first.", m: "Ranked migration backlog" },
  { n: "3 · Automate", d: "ACME/EST/SCEP/API issuance, renewal and deployment everywhere; end manual renewals.", m: "Ready for 47-day lifetimes" },
  { n: "4 · Hybrid key exchange", d: "Enable X25519MLKEM768 on TLS 1.3 load balancers, proxies and browsers, and mlkem768x25519-sha256 in OpenSSH; fix middleboxes.", m: "PQ share of traffic measured" },
  { n: "5 · PQ PKI pilot", d: "Stand up test ML-DSA / LMS hierarchies; test chain size, HSM support, clients; follow Chrome's Merkle Tree Certificate plans for the public web. LMS, chain size and Merkle Tree Certificates are explained in CS 21.", m: "Pilot private PQ CA" },
  { n: "6 · Migrate & retire", d: "Move signing and certs to PQ as vendors support it; retire RSA/ECC by policy dates (NIST: disallowed after 2035).", m: "Classical-only = exception list" },
];

function PlaybookTimeline() {
  const t = useGrokTheme();
  const [play, setPlay] = useState(true);
  const [sel, setSel] = useState(0);
  const ph = useClock(14000, play);
  useEffect(() => { if (play) setSel(Math.min(PHASES.length - 1, Math.floor(ph * PHASES.length))); }, [ph, play]);
  const cat = t.dataviz.categorical;
  const starts = [0, 0.5, 1.5, 1.5, 2.5, 3.5, 5];
  const lens = [1, 2, 1.5, 3, 2, 2.5, 4];
  const sx = (v: number) => 230 + v * 82;
  return (
    <div>
      <svg viewBox="0 0 1000 380" width="100%">
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(v => <g key={v}><line x1={sx(v)} x2={sx(v)} y1={20} y2={340} stroke={t.border.subtle} /><text x={sx(v)} y={360} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{`Y${v}`}</text></g>)}
        {PHASES.map((p, i) => {
          const y = 30 + i * 44;
          const on = i === sel;
          const g = i < sel ? 1 : on ? (play ? Math.min(1, (ph * PHASES.length - i) * 1.4) : 1) : 0;
          return (
            <g key={p.n} style={{ cursor: "pointer" }} onClick={() => { setPlay(false); setSel(i); }}>
              <text x={10} y={y + 18} fill={on ? t.text.primary : t.text.secondary} fontSize={14} fontWeight={on ? 600 : 400} fontFamily={t.font.family}>{p.n}</text>
              <rect x={sx(starts[i])} y={y} width={lens[i] * 82 * Math.max(0, g)} height={26} rx={6} fill={cat[i % cat.length]} opacity={on ? 1 : 0.6} />
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 10 }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Next phase" onClick={() => { setPlay(false); setSel((sel + 1) % PHASES.length); }} />
      </div>
      {/* Only one of these shows, and it changes by itself: no marked words. */}
      <WordArea plain><div style={{ display: "grid" }}>{PHASES.map((p, k) => <div key={k} aria-hidden={k !== sel} style={{ gridArea: "1 / 1", visibility: k === sel ? "visible" : "hidden" }}><Callout tone="info" lead={p.n}>{`${p.d} Exit signal: ${p.m}.`}</Callout></div>)}</div></WordArea>
      <Text>Years are illustrative relative years (Y0 = start), not a mandate. Phases overlap on purpose.</Text>
    </div>
  );
}

const P = "#/page/";

export default function Agility() {
  const nav = useNav();                       // nav.printAll: the page is being written for the text version
  return (
    <Page title="CS 19 · Crypto agility: inventory, automation and a post-quantum plan" width="wide" summary="What crypto agility means, how to build a cryptographic inventory (CBOM), how to prioritize with Mosca's theorem, what 47-day certificates cost a team that renews by hand, why automation comes first, and a phased post-quantum playbook. Facts checked 4 Dec 2026.">

      <Section heading="In plain English">
        <Text>Crypto agility means being able to swap the cryptography in your systems — an algorithm, a key size, a certificate authority — quickly and without rewriting everything. You can't swap what you can't find, so step one is an inventory of every certificate, key and algorithm in use. Two forces make this urgent now: public certificate lifetimes are shrinking toward 47 days, and governments want quantum-safe cryptography in place by the early 2030s.</Text>
      </Section>

      <Section heading="What crypto agility means">
        <Text>Agile systems treat algorithms as configuration, not code: change a setting or a policy, and the new algorithm rolls out everywhere through automation.</Text>
        <Fold title="How it works" hint="the building blocks">
          <BulletList items={[
            "Abstraction: apps call a crypto library or service (TLS terminator, KMS, signing service) rather than hard-coding algorithms.",
            "Negotiation: protocols like TLS 1.3 and SSH negotiate algorithms, so client and server can move independently.",
            "Central policy: approved algorithms, minimum key sizes and lifetimes live in one place and are enforced at issuance.",
            "Automated lifecycle: certificates and keys are issued, deployed and renewed by machines, so changing them is cheap.",
            "Inventory: you always know where each algorithm is used, so you can measure progress.",
          ]} />
          <Fold title="Technical detail" level={2} hint="NIST CSWP 39">
            <Text>NIST's white paper CSWP 39, "Considerations for Achieving Crypto Agility" (final December 2025, updated June 2026 as CSWP 39-upd1), frames agility as a property of protocols, implementations, systems and governance together, and stresses that agility needs ongoing risk management, not a one-time project.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Hardware is the slowest layer: HSMs, smart cards, embedded devices and payment terminals may need firmware or replacement for new algorithms.",
                "Agility has a cost: supporting many algorithms widens attack surface (downgrade attacks). Agility means able to change, not supporting everything.",
                "Bigger post-quantum keys and signatures can break hard-coded buffer sizes, packet limits and database columns.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Building a cryptographic inventory (CBOM)">
        <Text>A cryptographic inventory lists what crypto you use, where, who owns it, and what it protects. A CBOM (cryptographic bill of materials) is a machine-readable format for that list.</Text>
        <InventoryPipeline />
        <Fold title="How it works" hint="what to record">
          <Table columns={["Field", "Why it matters"]} rows={[
            ["Asset (cert, key, library, protocol endpoint)", "What you would have to change"],
            ["Algorithm + key size / curve", "Quantum-vulnerable? Below policy?"],
            ["Location (host, app, HSM, cloud KMS)", "Where the change happens"],
            ["Owner + business service", "Who approves and does the change"],
            ["Data protected + its shelf-life", "Input to Mosca prioritization"],
            ["Issuer / CA, expiry, renewal method", "Automation readiness"],
          ]} />
          <Fold title="Discovery tool categories" level={2} hint="no vendor endorsement">
            <Table columns={["Category", "Finds", "Blind spots"]} rows={[
              ["Network / TLS scanners", "Certs and cipher suites on reachable ports", "Internal-only, non-TLS, at-rest crypto"],
              ["CA and CT-log exports", "Everything your CAs issued; public certs in CT logs", "Self-signed and unknown CAs"],
              ["CLM platforms", "Certificates and (often) SSH keys under management", "Anything not onboarded"],
              ["SSH key scanners / PAM", "authorized_keys, host keys, trust relationships", "Non-OpenSSH stacks"],
              ["Code and binary analysis (SAST/SCA)", "Crypto API calls, libraries, hard-coded algorithms", "Runtime config, vendor black boxes"],
              ["Cloud KMS / HSM APIs", "Managed keys and their algorithms", "Keys outside those services"],
              ["Endpoint / OS agents", "Keystores, certificate stores, config files", "Agentless devices, appliances"],
            ]} />
            <Fold title="Standards and edge cases" level={3}>
              <BulletList items={[
                "CycloneDX 1.6 (9 April 2024) added CBOM support, so crypto assets can live alongside a software bill of materials.",
                "CISA's 2024 strategy pushes US agencies to automated cryptography discovery and inventory (ACDI) tools, with manual collection for what tools miss.",
                "The NSA's 2 Dec 2026 advisory lists inventory as its first immediate action.",
                "Vendor appliances (load balancers, firewalls, MFT servers) need questionnaires: ask each vendor for their PQC roadmap in writing.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Prioritizing: Mosca's theorem">
        <Text>CS 18 explains Mosca's theorem with a timeline for one set of data: if x (how long data must stay secret) plus y (how long migration takes) is greater than z (years until a quantum computer can break today's public-key crypto), that data is already at risk. Here the same test ranks many systems at once, so you know which to move first.</Text>
        <MoscaMatrix />
        <Fold title="How it works">
          <BulletList items={[
            "Score each system: x from data classification and retention rules; y from inventory size, vendor readiness and change windows.",
            "z is uncertain; use a range. Official planning dates (NIST: quantum-vulnerable algorithms deprecated after 2030, disallowed after 2035) act as a practical z.",
            "Key exchange protecting long-lived data comes first (harvest now, decrypt later). Signatures only need to be safe at the time they're checked, but long-lived roots and firmware-signing keys need early planning.",
          ]} />
          <Fold title="Source" level={2}>
            <Text>Michele Mosca, "Cybersecurity in an era with quantum computers: will we be ready?" (IACR ePrint 2015/1075).</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The cost of 47 days (calculator)">
        <Text>CS 11 teaches the schedule: ballot SC-081 cuts the longest public TLS certificate from 200 days to 100 in March 2027 and 47 in March 2029. Enter your certificate count to see why manual renewal stops being possible.</Text>
        <Shrink />
        <Fold title="How it works" hint="what the numbers mean">
          <BulletList items={[
            "Each bar is one step of the schedule. Renewals a year = 365 ÷ the longest lifetime allowed, so 47 days means about 8 renewals a year for every certificate.",
            "Domain validation reuse shrinks on the same dates, down to 10 days in 2029, so almost every renewal also needs a fresh domain check.",
            "The schedule applies to publicly trusted TLS certificates only; a private PKI sets its own rules.",
            "The dates, the ballot and what CAs are already doing: CS 11.",
          ]} />
        </Fold>
      </Section>

      <Section heading="Automation is the prerequisite">
        <Text>Short lifetimes and post-quantum migration are the same problem: changing many certificates fast. If renewal, deployment and revocation are automated, both become configuration changes.</Text>
        <Fold title="How it works">
          <BulletList items={[
            "Issuance protocols: ACME for web servers and modern platforms; EST or SCEP for devices; CA REST APIs for everything else.",
            "Deployment: the hard part. Agents or integrations push certs to load balancers, Kubernetes (cert-manager), IIS, Java keystores.",
            "Monitoring: expiry alerts and CT-log watching catch what automation missed.",
            "Measure: % of certificates auto-renewed, mean time to replace a CA or algorithm.",
          ]} />
          <Fold title="Edge cases" level={2}>
            <BulletList items={[
              "Certificate pinning breaks automation; replace it with CA or key pinning plus backups, or remove it.",
              "Appliances without ACME support need API scripts or a CLM connector.",
              "From 15 Mar 2027 new public TLS certificates in Chrome's root program are serverAuth-only — public certs used for client authentication (mTLS) must move to private PKI.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="A phased PQC playbook">
        {/* The text version has no drawing to click: it lists every phase. The app's sentence stays first and whole,
            because tooling/build_search_index.py reads the first plain Text of a section for the lesson map. */}
        {!nav.printAll
          ? <Text>Seven overlapping phases. Click a phase to see what it involves and how you know it's done.</Text>
          : <Text>Seven overlapping phases. The list below says for each phase what it involves and how you know it's done.</Text>}
        <PlaybookTimeline />
        <Fold title="Official dates to anchor the plan" hint="full date table: CS 18">
          <Table columns={["Source", "What it says"]} rows={[
            ["NIST IR 8547 (final 27 Oct 2026)", "Quantum-vulnerable RSA/ECC deprecated after 2030, disallowed after 2035"],
            ["OMB M-26-15", "US high-impact systems: PQ key establishment by 31 Dec 2030, PQ signatures by 31 Dec 2031"],
            ["CNSA 2.0 (NSA)", "National-security systems: new acquisitions CNSA 2.0 from 1 Jan 2027; CNSA 2.0 algorithms mandated by 31 Dec 2031 unless otherwise noted; whole transition expected to be complete by 2035"],
            ["NSA advisory (2 Dec 2026)", "Six immediate actions, starting with inventory and hybrid PQ TLS 1.3"],
          ]} />
          <Fold title="Edge cases" level={2}>
            <BulletList items={[
              "Private sector isn't bound by OMB or CNSA, but vendors, auditors and customers will follow those dates.",
              "Chrome will not add post-quantum X.509 certificates to its root store; its plan for post-quantum certificates on the public web is Merkle Tree Certificates (CS 21). A private PKI can still use post-quantum X.509 certificates.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Crypto agility means algorithms are configuration, not code — and you can't get there without an inventory.",
          "A good first deliverable is a CBOM that maps every certificate and key to an owner and the data it protects.",
          "Mosca's theorem says if data lifetime plus migration time exceeds the time to a quantum computer, that data is already at risk.",
          "With public certs dropping to 100 days in March 2027 and 47 in 2029, manual renewal isn't viable — automation is the prerequisite for PQC too.",
          "Enable hybrid ML-KEM key exchange where load balancers support it now, and pilot a post-quantum private CA in parallel.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["Crypto agility", "Ability to replace algorithms, keys or CAs quickly without redesigning systems."],
          ["Cryptographic inventory", "List of all crypto assets, where they are, who owns them and what they protect."],
          ["CBOM", "Cryptographic Bill of Materials: machine-readable crypto inventory (CycloneDX 1.6+)."],
          ["ACDI", "Automated Cryptography Discovery and Inventory tools (CISA term)."],
          ["Mosca's theorem", "If x + y > z (secrecy time + migration time > time to CRQC), you're at risk."],
          ["CRQC", "Cryptographically Relevant Quantum Computer: one able to break RSA/ECC."],
          ["HNDL", "Harvest now, decrypt later: record encrypted traffic today, decrypt once a CRQC exists."],
          ["SC-081", "CA/B Forum ballot cutting TLS lifetimes: 200 d (2026), 100 d (2027), 47 d (2029)."],
          ["DCV reuse", "How long a domain validation can be reused; falls to 10 days in 2029."],
          ["Downgrade attack", "Forcing parties to use a weaker supported algorithm."],
          ["Hybrid key exchange", "Classical + PQ key exchange combined (e.g. X25519MLKEM768)."],
          ["NIST IR 8547", "NIST transition plan: RSA/ECC deprecated after 2030, disallowed after 2035."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 18 · Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "CS 21 · Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures", href: P + "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a" },
          { title: "CS 11 · The certificate lifecycle", href: P + "c33f1323-3477-41d7-a469-6e0323e16934" },
          { title: "CS 13 · Automation: ACME, CLM platforms, vendor-hosted names and load balancers", href: P + "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
          { title: "CS 7 · Public CAs: how public trust works, DigiCert and Sectigo", href: P + "e14022bd-5b37-4300-b69e-7470e40cb44f" },
          { title: "CS 17 · SSH key lifecycle", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "CSWP 39 · Considerations for Achieving Crypto Agility", site: "NIST", href: "https://csrc.nist.gov/pubs/cswp/39/considerations-for-achieving-cryptographic-agility/final" },
            { title: "NIST IR 8547 · Transition to PQC standards", site: "NIST", href: "https://csrc.nist.gov/pubs/ir/8547/final" },
            { title: "Strategy for automated PQC discovery and inventory tools", site: "CISA", href: "https://www.cisa.gov/resources-tools/resources/strategy-migrating-automated-post-quantum-cryptography-discovery-and-inventory-tools" },
            { title: "CycloneDX 1.6 release (CBOM)", site: "CycloneDX", href: "https://cyclonedx.org/news/cyclonedx-v1.6-released/" },
            { title: "Ballot SC-081v3", site: "CA/Browser Forum", href: "https://cabforum.org/2025/04/11/ballot-sc081v3-introduce-schedule-of-reducing-validity-and-data-reuse-periods/" },
            { title: "Mosca 2015 · Cybersecurity in an era with quantum computers", site: "IACR ePrint", href: "https://eprint.iacr.org/2015/1075" },
            { title: "Migration to Post-Quantum Cryptography project", site: "NIST NCCoE", href: "https://www.nccoe.nist.gov/applied-cryptography/migration-to-pqc" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
