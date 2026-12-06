// Lesson 13. Ported from the Grok Page source (pki08) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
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

const ACME: Step[] = [
  { from: "c", to: "ca", label: "newAccount + newOrder for example.com", detail: "The ACME client (certbot, acme.sh, win-acme, cert-manager, load balancer / CLM connectors) registers an account key and asks for a cert." },
  { from: "ca", to: "c", label: "Authorization + challenges", detail: "The CA says: prove you control example.com using http-01, dns-01 or tls-alpn-01, and gives a token." },
  { from: "c", to: "w", label: "Place token (HTTP file or DNS TXT)", detail: "http-01: file at /.well-known/acme-challenge/<token>. dns-01: TXT record at _acme-challenge.example.com (needed for wildcards)." },
  { from: "c", to: "ca", label: "“Ready — go check”", detail: "Client tells the CA the challenge is in place." },
  { from: "ca", to: "w", label: "CA checks from several vantage points", detail: "Public CAs must corroborate from multiple network perspectives (required since 2025) so one hijacked route can't fool them." },
  { from: "c", to: "ca", label: "Finalize with CSR", detail: "Client sends a CSR for a key it generated locally." },
  { from: "ca", to: "c", label: "Download certificate + chain", detail: "Client installs it and reloads the service. Renewal repeats this automatically; ARI (ACME Renewal Information) tells the client the best time to renew." },
];

function ACMEStates() {
  const t = useGrokTheme();
  const [res, setRes] = useState<string>("ok");
  const [s, setS] = useState(0);
  useEffect(() => { setS(0); const h = setInterval(() => setS(x => (x >= 5 ? 0 : x + 1)), 1600); return () => clearInterval(h); }, [res]);
  const ok = res === "ok";
  const orderNodes = ok ? ["pending", "ready", "processing", "valid"] : ["pending", "invalid"];
  const orderIdx = ok ? (s < 2 ? 0 : s === 2 ? 1 : s === 3 ? 2 : 3) : (s < 2 ? 0 : 1);
  const authz = s < 1 ? "pending" : ok ? "valid" : "invalid";
  const msgOk = [
    "newOrder: the order is 'pending' and the CA hands back one authorization per name, each with challenges.",
    "The client answers the challenge and tells the CA to check. The CA verifies it and marks the authorization 'valid'.",
    "Every authorization is valid, so the order becomes 'ready': finalize is now allowed.",
    "The client POSTs its CSR to the finalize URL. The order is 'processing' while the CA issues.",
    "The order is 'valid' and carries a certificate URL. The client downloads the certificate and chain.",
  ];
  const msgFail = [
    msgOk[0],
    "The CA could not validate the challenge (wrong token, DNS not propagated, port 80 blocked, CAA mismatch). The authorization becomes 'invalid'.",
    "One invalid authorization makes the whole order 'invalid'. Fix the cause and start a NEW order; the old one cannot be revived. Watch for rate limits when retrying.",
  ];
  const msg = ok ? msgOk[Math.min(s, 4)] : msgFail[Math.min(s, 2)];
  const nodeBox = (x: number, y: number, label: string, on: boolean, bad: boolean, good: boolean) => (
    <g key={label + y}>
      <rect x={x} y={y} width={170} height={56} rx={12} fill={on ? (bad ? t.fill.dangerSubtle : good ? t.fill.successSubtle : t.fill.accentSubtle) : t.fill.secondary} stroke={on ? (bad ? t.text.danger : good ? t.text.success : t.text.accent) : t.border.default} strokeWidth={on ? 3 : 1.5} />
      <text x={x + 85} y={y + 34} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={on ? 700 : 500} fontFamily={t.font.family}>{label}</text>
    </g>
  );
  return (
    <div>
      <Segmented options={[{ value: "ok", label: "Challenge succeeds" }, { value: "fail", label: "Challenge fails" }]} value={res} onChange={v => setRes(v)} />
      <svg viewBox="0 0 1000 250" width="100%" style={{ marginTop: 8 }}>
        <text x={20} y={26} fill={t.text.secondary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>ORDER status</text>
        {orderNodes.map((n, i) => {
          const x = 20 + i * 240;
          return (
            <g key={n}>
              {i > 0 && <line x1={x - 70} y1={63} x2={x} y2={63} stroke={orderIdx >= i ? t.text.accent : t.border.default} strokeWidth={3} />}
              {nodeBox(x, 35, n, orderIdx === i, n === "invalid" && orderIdx === i, n === "valid" && orderIdx === i)}
            </g>
          );
        })}
        <text x={20} y={146} fill={t.text.secondary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>AUTHORIZATION status (one per name)</text>
        {nodeBox(20, 155, "pending", authz === "pending", false, false)}
        <line x1={190} y1={183} x2={260} y2={183} stroke={authz !== "pending" ? t.text.accent : t.border.default} strokeWidth={3} />
        {nodeBox(260, 155, ok ? "valid" : "invalid", authz !== "pending", !ok, ok)}
      </svg>
      <div style={{ padding: 14, borderRadius: 12, background: ok || s < 1 ? t.fill.accentSubtle : t.fill.dangerSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{msg}</div>
    </div>
  );
}

function LoadBalancerDiagram() {
  const t = useGrokTheme();
  const [mode, setMode] = useState<"offload" | "bridge" | "pass">("bridge");
  const [x, setX] = useState(0);
  useEffect(() => { let raf = 0; let last = performance.now(); const tick = (n: number) => { setX(v => (v + Math.max(0, n - last) / 3500) % 1); last = n; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const enc = t.text.warning, plain = t.text.success;
  const leftEnc = mode !== "pass" ? enc : enc; const rightEnc = mode === "offload" ? plain : enc;
  const px = 60 + x * 880; const onLeft = px < 470;
  const col = onLeft ? leftEnc : rightEnc;
  const notes: Record<string, string> = {
    offload: "SSL offload: the load balancer decrypts using its front-end TLS settings; traffic to the pool is plain HTTP. Fast, and lets the load balancer inspect or rewrite requests, but the back-end network sees cleartext.",
    bridge: "SSL bridging (re-encryption): the front-end TLS settings decrypt, the load balancer inspects, then the back-end TLS settings re-encrypt to the pool members. Two separate TLS sessions, two cert relationships.",
    pass: "SSL pass-through: no TLS settings; the load balancer forwards encrypted bytes (Layer 4). It holds no cert, can't inspect, and the server does TLS itself.",
  };
  return (
    <div>
      <Segmented options={[{ value: "offload", label: "SSL offload" }, { value: "bridge", label: "SSL bridging" }, { value: "pass", label: "Pass-through" }]} value={mode} onChange={v => setMode(v as "offload" | "bridge" | "pass")} />
      <svg viewBox="0 0 1000 260" width="100%">
        <rect x={20} y={90} width={150} height={70} rx={12} fill={t.fill.secondary} stroke={t.dataviz.categorical[0]} strokeWidth={2} />
        <text x={95} y={130} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Client</text>
        <rect x={380} y={40} width={240} height={170} rx={14} fill={t.fill.secondary} stroke={t.dataviz.categorical[1]} strokeWidth={2} />
        <text x={500} y={66} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>TLS-terminating load balancer</text>
        {mode !== "pass" && <><rect x={392} y={84} width={100} height={110} rx={8} fill={t.fill.accentSubtle} /><text x={442} y={110} textAnchor="middle" fill={t.text.primary} fontSize={12} fontWeight={600} fontFamily={t.font.family}>Front-end TLS</text><text x={442} y={128} textAnchor="middle" fill={t.text.secondary} fontSize={11} fontFamily={t.font.family}>settings</text><text x={442} y={150} textAnchor="middle" fill={t.text.secondary} fontSize={11} fontFamily={t.font.family}>cert + key</text><text x={442} y={166} textAnchor="middle" fill={t.text.secondary} fontSize={11} fontFamily={t.font.family}>+ chain</text></>}
        {mode === "bridge" && <><rect x={508} y={84} width={100} height={110} rx={8} fill={t.fill.accentSubtle} /><text x={558} y={110} textAnchor="middle" fill={t.text.primary} fontSize={12} fontWeight={600} fontFamily={t.font.family}>Back-end TLS</text><text x={558} y={128} textAnchor="middle" fill={t.text.secondary} fontSize={11} fontFamily={t.font.family}>settings</text><text x={558} y={150} textAnchor="middle" fill={t.text.secondary} fontSize={11} fontFamily={t.font.family}>CA bundle</text><text x={558} y={166} textAnchor="middle" fill={t.text.secondary} fontSize={11} fontFamily={t.font.family}>(opt. client cert)</text></>}
        <rect x={830} y={90} width={150} height={70} rx={12} fill={t.fill.secondary} stroke={t.dataviz.categorical[2]} strokeWidth={2} />
        <text x={905} y={130} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Pool members</text>
        <line x1={170} y1={125} x2={380} y2={125} stroke={leftEnc} strokeWidth={4} />
        <line x1={620} y1={125} x2={830} y2={125} stroke={rightEnc} strokeWidth={4} strokeDasharray={rightEnc === plain ? "8 6" : undefined} />
        <text x={275} y={112} textAnchor="middle" fill={leftEnc} fontSize={13} fontWeight={600} fontFamily={t.font.family}>HTTPS (encrypted)</text>
        <text x={725} y={112} textAnchor="middle" fill={rightEnc} fontSize={13} fontWeight={600} fontFamily={t.font.family}>{rightEnc === plain ? "HTTP (clear)" : "HTTPS (encrypted)"}</text>
        <rect x={px - 12} y={113} width={24} height={24} rx={5} fill={col} />
        <foreignObject x={20} y={215} width={960} height={45}><div style={{ fontFamily: t.font.family, fontSize: 14, color: t.text.primary, lineHeight: "20px" }}>{notes[mode]}</div></foreignObject>
      </svg>
    </div>
  );
}

export default function Automation() {
  return (
    <Page title="PKI 13 · Automation, ACME, CLM platforms and load balancers" width="wide" summary="How certificates get issued and installed without humans: ACME, CLM platforms and agents, and how load balancers hold and use certificates. Facts checked 4 Dec 2026.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "ACME: automatic issuance (animated)" }, { label: "Auto-provisioning patterns" }, { label: "CLM platforms (neutral overview)" }, { label: "Load balancers and certificates (animated)" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>Automation means software requests, installs and renews certificates so no person has to remember. ACME is the standard protocol for web servers, other protocols cover devices, and a CLM platform ties it together across many CAs and endpoints like load balancers. With public certificates heading to 47-day lifetimes, this is no longer optional.</Text>
      </Section>
      <Section heading="ACME: automatic issuance (animated)">
        <Text>ACME (RFC 8555, Automatic Certificate Management Environment) is the open protocol Let's Encrypt created and that DigiCert, Sectigo, Google Trust Services and many private CAs now support. It automates proof of domain control, issuance and renewal.</Text>
        <FlowPlayer actors={[{ id: "c", label: "ACME client", sub: "on server / load balancer / CLM" }, { id: "w", label: "Your web/DNS", sub: "example.com" }, { id: "ca", label: "CA ACME server", sub: "directory URL" }]} steps={ACME} height={460} />
        <Text>Behind that conversation the CA tracks two statuses. Watch both move, then break the challenge.</Text>
        <ACMEStates />
        <Fold title="Enterprise detail" hint="EAB, challenge choice">
        <Callout lead="Enterprise twist: External Account Binding (EAB)" tone="info">Commercial CAs (DigiCert, Sectigo) tie the ACME account to your paid account with an EAB key ID + HMAC, so issued certs land in your organization, with OV details pre-validated.</Callout>
          <Fold title="Technical detail: which challenge?" level={2}>
            <BulletList items={["http-01: easiest; needs port 80 reachable from the internet; no wildcards.", "dns-01: needed for wildcards and internal hosts; needs DNS API credentials (scope them tightly).", "tls-alpn-01: validation on port 443 via a special TLS extension; used by some proxies.", "Multi-perspective validation (MPIC) has been required for public CAs since 15 March 2025 (ballot SC-067)."]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={["Domain-validation reuse falls to 10 days in March 2029 (SC-081), so expect to re-prove control on almost every renewal.", "Let's Encrypt retired its 'tlsclient' profile on 8 July 2026; its certs no longer carry the clientAuth EKU.", "Let's Encrypt moves to 64-day certificates on 10 Feb 2027 and 45-day on 16 Feb 2028."]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Auto-provisioning patterns">
        <Text>Five ways certificates get onto endpoints automatically, from ACME clients on the host to CLM connectors and cloud services.</Text>
        <Fold title="Pattern table" hint="ACME, agents, SCEP/EST/CMP, cloud, pipelines">
        <Table columns={["Pattern", "How it works", "Good for"]} rows={[
          ["ACME client on host", "Client renews and reloads the service itself", "Linux/Windows web servers, Kubernetes (cert-manager)"],
          ["CLM agent / connector", "Platform pushes new cert + key to the endpoint via agent or API", "Load balancers, IIS, Tomcat, keystores, appliances"],
          ["Protocol enrollment", "SCEP, EST, CMP, MS autoenrollment", "Devices, MDM, AD machines"],
          ["Cloud native", "AWS ACM, Azure Key Vault, GCP Certificate Manager auto-renew", "Cloud load balancers and services"],
          ["Pipeline / API", "Terraform, Ansible or CI calls the CA's REST API", "Infrastructure as code"],
        ]} />
          <Fold title="Protocol detail: SCEP vs EST vs CMP" level={2}>
            <Table columns={["Protocol", "Transport", "Notes"]} rows={[
              ["SCEP (RFC 8894)", "HTTP + PKCS#7", "Oldest, simplest; shared challenge password; MDM and network gear"],
              ["EST (RFC 7030)", "HTTPS (TLS)", "Modern SCEP replacement; can use TLS client auth for re-enroll"],
              ["CMP (RFC 4210 / 9480)", "HTTP or other", "Feature-rich; telecom, industrial and 5G"],
              ["ACME (RFC 8555)", "HTTPS + JSON", "Web servers; device-attestation extensions in progress"],
            ]} />
          </Fold>
        </Fold>
      </Section>
      <Section heading="CLM platforms (neutral overview)">
        <Text>A CLM platform is the control tower: discovery, inventory, policy, approvals, issuance from many CAs, automated deployment, alerts and reporting.</Text>
        <Fold title="Examples and how they differ" hint="no endorsement">
        <Text>Examples include Venafi (acquired by CyberArk in 2024; Palo Alto Networks completed its acquisition of CyberArk on 11 Feb 2026), Keyfactor, AppViewX, DigiCert Trust Lifecycle Manager, Sectigo Certificate Manager and others. Each connects to multiple CAs (public, ADCS, X9) and endpoints like load balancers. Capabilities overlap heavily; the differences are mostly in integrations, deployment model (SaaS vs on-prem) and SSH/machine-identity coverage.</Text>
          <Fold title="What to ask in an evaluation" level={2} hint="→ PKI 19">
            <BulletList items={["Does discovery export a CBOM (e.g. CycloneDX)?", "Can it issue and deploy post-quantum or hybrid certificates when CAs support them?", "Which load balancer, IIS, Java, Kubernetes and cloud connectors are native vs scripted?", "Does it manage SSH keys and SSH certificates?", "Can it handle 47-day renewal volume without manual approval steps?"]} />
          </Fold>
        </Fold>
      </Section>
      <Section heading="Load balancers and certificates (animated)">
        <Text>A load balancer often holds the certificate clients see. Whether it decrypts, re-encrypts or passes traffic through decides which certificates it needs.</Text>
        <LoadBalancerDiagram />
        <Fold title="Load balancer objects and the renewal gotcha">
        <Table columns={["Load balancer object", "What it is"]} rows={[
          ["Certificate / key object", "Imported cert and private key (PEM or PKCS#12), or a CSR generated on the device"],
          ["Chain / CA bundle", "Intermediates sent to clients (the front-end chain setting), or the CA bundle used to validate servers/clients"],
          ["Front-end (client-facing) TLS profile", "Faces clients. Holds the cert/key/chain the load balancer presents. Can require client certs for mTLS (require a client cert + trusted CAs)"],
          ["Back-end (server-facing) TLS profile", "Faces pool members. Re-encrypts to servers; can validate their certs and present a client cert"],
          ["Virtual server / listener", "Where profiles are attached; one listener can use SNI to pick among several front-end profiles"],
        ]} />
        <Callout lead="Renewal gotcha on load balancers" tone="warning">Renewing means importing a new cert+key and updating every profile that points at the old object (or replacing the object in place), then syncing the configuration to the standby peer in HA pairs. Missed profiles and unsynced peers are classic outage causes — why CLM connectors for load balancers exist.</Callout>
          <Fold title="Edge case: post-quantum on load balancers" level={2} hint="→ PKI 18">
            <Text>Hybrid X25519MLKEM768 key exchange must be supported on the front-end side (browsers already offer it) and, for bridging, on the back-end side too. Support depends on the product's software version and cipher settings — check the vendor's documentation for your version before promising it.</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "ACME automates domain validation, issuance and renewal; commercial CAs bind it to your account with EAB.",
          "Issuance is the easy part — deployment to every load balancer profile, keystore and HA peer is where outages come from.",
          "SCEP and EST are for devices, ACME for servers, and autoenrollment for domain machines.",
          "With 47-day certs and 10-day DCV reuse by 2029, every public cert needs an automated renewal path.",
          "On a load balancer, bridging means two TLS sessions, so you manage both the client-facing cert and the server-side trust bundle.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["ACME", "Automatic Certificate Management Environment (RFC 8555)."],
          ["http-01 / dns-01 / tls-alpn-01", "ACME domain-control challenge types."],
          ["EAB (External Account Binding)", "Ties an ACME account to a commercial CA account via key ID + HMAC."],
          ["ARI (ACME Renewal Information)", "CA tells clients when to renew."],
          ["MPIC", "Multi-Perspective Issuance Corroboration: validating from several network vantage points."],
          ["EST", "Enrollment over Secure Transport (RFC 7030)."],
          ["CMP", "Certificate Management Protocol (RFC 4210/9480)."],
          ["CLM platform", "Software for discovery, policy, issuance and deployment across CAs."],
          ["Front-end / back-end TLS profile", "Load balancer settings for client-facing / server-facing TLS."],
          ["SSL offload / bridging / pass-through", "Decrypt at the load balancer / decrypt and re-encrypt / don't decrypt."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "PKI 14 · EJBCA: an open-source CA platform", href: P + "5ae05051-e2ab-4d5b-8336-175f54ca4163" },
          { title: "PKI 11 · Lifecycle", href: P + "c33f1323-3477-41d7-a469-6e0323e16934" },
          { title: "PKI 6 · DV / OV / EV and domain validation", href: P + "a1706bcf-697c-4a27-84cd-e637a10685c3" },
          { title: "PKI 19 · Crypto agility and inventory", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
          { title: "PKI 5 · TLS and mTLS", href: P + "c734f450-83ed-40a7-9343-3e8029d72752" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "RFC 8555 · ACME", site: "IETF", href: "https://www.rfc-editor.org/rfc/rfc8555" },
            { title: "From 90 to 45 days", site: "Let's Encrypt", href: "https://letsencrypt.org/2025/12/02/from-90-to-45" },
            { title: "ACME integrations", site: "Sectigo", href: "https://www.sectigo.com/enterprise-solutions/certificate-manager/integrations-acme" },
            { title: "Palo Alto Networks completes CyberArk acquisition", site: "Palo Alto Networks", href: "https://www.paloaltonetworks.com/company/press" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
