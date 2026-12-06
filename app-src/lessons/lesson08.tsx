// Lesson 8. Ported from the Grok Page source (pki06) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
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

function Hierarchy() {
  const t = useGrokTheme();
  const [k, setK] = useState(0);
  useEffect(() => { const h = setInterval(() => setK(x => (x + 1) % 4), 1500); return () => clearInterval(h); }, []);
  const cat = t.dataviz.categorical;
  const box = (x: number, y: number, w: number, title: string, sub: string, c: string, on: boolean) => (
    <g>
      <rect x={x} y={y} width={w} height={64} rx={12} fill={on ? t.fill.accentSubtle : t.fill.secondary} stroke={c} strokeWidth={on ? 3 : 1.5} style={{ transition: "all .4s" }} />
      <text x={x + w / 2} y={y + 28} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{title}</text>
      <text x={x + w / 2} y={y + 48} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{sub}</text>
    </g>
  );
  const leaves = ["Web servers", "Computers / DCs", "Users & smart cards", "Wi-Fi / VPN (802.1X)", "Network devices"];
  return (
    <svg viewBox="0 0 1000 400" width="100%">
      {box(380, 20, 240, "Offline Root CA", "standalone · powered off · ~20 yrs", cat[0], k === 0)}
      <rect x={650} y={28} width={300} height={48} rx={8} fill="none" stroke={t.border.default} strokeDasharray="4 4" />
      <text x={800} y={57} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>Turned on only to sign sub-CAs and its CRL</text>
      {[180, 580].map((x, i) => <line key={i} x1={500} y1={84} x2={x + 120} y2={150} stroke={k >= 1 ? t.text.accent : t.border.default} strokeWidth={2.5} />)}
      {box(180, 150, 240, "Issuing CA 1", "enterprise · domain-joined · online", cat[1], k === 1)}
      {box(580, 150, 240, "Issuing CA 2", "enterprise · HA / other region", cat[1], k === 1)}
      {leaves.map((l, i) => {
        const x = 30 + i * 192; const from = i < 3 ? 300 : 700;
        return (
          <g key={i}>
            <line x1={from} y1={214} x2={x + 85} y2={290} stroke={k >= 2 ? t.text.accent : t.border.default} strokeWidth={1.5} />
            {box(x, 290, 170, l, "via templates", cat[2], k === 2)}
          </g>
        );
      })}
      <text x={500} y={385} textAnchor="middle" fill={k === 3 ? t.text.success : t.text.secondary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>Root cert pushed to every domain machine's trust store via Active Directory / Group Policy</text>
    </svg>
  );
}

const AUTO: Step[] = [
  { from: "gpo", to: "m", label: "GPO: autoenrollment ON", detail: "A Group Policy (Computer/User Config → Public Key Policies → Certificate Services Client – Auto-Enrollment) tells machines to enroll and renew automatically." },
  { from: "m", to: "gpo", label: "Read templates from AD", detail: "The machine reads which templates exist and whether its account has Read + Enroll + Autoenroll permissions." },
  { from: "m", to: "m", label: "Generate key pair + CSR", detail: "Key made locally (TPM or software). Subject built from AD info per the template." },
  { from: "m", to: "ca", label: "Submit request (DCOM/RPC)", detail: "Sent to an enterprise issuing CA that publishes that template." },
  { from: "ca", to: "ca", label: "Check template + permissions", detail: "Auto-issue, or hold for CA manager approval if the template requires it." },
  { from: "ca", to: "m", label: "Certificate issued", detail: "Installed in the machine/user store. Renewed automatically at the template's renewal period." },
  { from: "m", to: "web", label: "Relying parties fetch CDP/AIA", detail: "Anyone validating the cert downloads the CRL (CDP) and issuer cert (AIA) from published HTTP/LDAP locations, or asks the Online Responder (OCSP)." },
];

const NDES: Step[] = [
  { from: "m", to: "web", label: "Device gets SCEP URL + challenge", detail: "Phones, routers, MDM-managed devices that can't join AD use SCEP. Intune/MDM often delivers the challenge." },
  { from: "m", to: "web", label: "SCEP request to NDES", detail: "NDES (Network Device Enrollment Service) is the ADCS role that speaks SCEP." },
  { from: "web", to: "ca", label: "NDES forwards on device's behalf", detail: "NDES uses its RA certificates and a specific template." },
  { from: "ca", to: "web", label: "Cert issued", detail: "" },
  { from: "web", to: "m", label: "Cert returned to device", detail: "Device installs it for Wi-Fi, VPN, or management." },
];

const ESC1: Step[] = [
  { from: "at", to: "at", label: "Find a vulnerable template", detail: "An ordinary domain user (or a stolen low-privilege account) enumerates templates with a tool such as Certipy. The target allows: enrollee supplies the subject, client-authentication EKU, and low-privilege users can enroll. The tool reads this from AD; no special rights needed." },
  { from: "at", to: "at", label: "Build a request naming an admin", detail: "The attacker generates a key pair and a CSR whose Subject Alternative Name is a privileged account, for example the domain administrator's UPN. The template says 'Supply in the request', so the CA will accept whatever name is asked for." },
  { from: "at", to: "ca", label: "Request the certificate", detail: "Sent over RPC/DCOM or web enrollment like any other enrollment." },
  { from: "ca", to: "ca", label: "CA checks only the template rules", detail: "The CA confirms the requester is allowed to enroll on this template. It does not check that the requester is entitled to be the name in the SAN. That gap is ESC1." },
  { from: "ca", to: "at", label: "Certificate issued for the admin identity", detail: "The attacker now holds a valid certificate that says 'I am the administrator'." },
  { from: "at", to: "dc", label: "Log on with the certificate (PKINIT)", detail: "Kerberos certificate logon lets a client authenticate with a certificate instead of a password." },
  { from: "dc", to: "at", label: "Ticket for the administrator", detail: "The domain controller returns a Kerberos ticket (and the attacker can recover the account's NT hash). Domain compromise from one template flaw." },
  { from: "ca", to: "ca", label: "Defender fix", detail: "Turn off 'Supply in the request' for authentication templates, require CA manager approval, narrow who can enroll, keep the SID security extension on, enforce strong certificate mapping on DCs, and audit templates regularly (Certipy or PSPKIAudit style checks)." },
];

export default function ADCS() {
  const [m, setM] = useState<"auto" | "ndes" | "esc1">("auto");
  return (
    <Page title="PKI 8 · Microsoft ADCS (private enterprise PKI)" width="wide" summary="Active Directory Certificate Services: the two-tier hierarchy, templates, autoenrollment, CDP/AIA publishing, NDES/SCEP and the attack paths to watch. Facts checked 4 Dec 2026.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "Two-tier hierarchy (animated)" }, { label: "Enrollment flows" }, { label: "Certificate templates" }, { label: "CDP and AIA publishing" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>ADCS (Active Directory Certificate Services) is the certificate authority built into Windows Server. Companies use it to hand out certificates to their own computers, users, Wi-Fi and VPN automatically. Only machines told to trust its root (usually through Active Directory) trust those certificates, which makes it a private PKI.</Text>
      </Section>
      <Section heading="Two-tier hierarchy (animated)">
        <Text>Best practice is an offline root CA that signs one or more online issuing CAs, which issue everything else.</Text>
        <Hierarchy />
        <Fold title="Technical detail" hint="standalone vs enterprise CA">
          <BulletList items={["Standalone CA: not tied to AD; used for the offline root; no templates.", "Enterprise CA: domain-joined, reads templates from AD, supports autoenrollment.", "Root CA keys belong in an HSM; the root is powered on only to sign sub-CA certs and its CRL."]} />
          <Fold title="Edge case: post-quantum" level={2} hint="→ PKI 18, 19">
            <Text>The NSA's 2 Dec 2026 advisory tells national-security system owners to stand up post-quantum CAs and roots. For ADCS that depends on Windows, HSM and client support for ML-DSA; plan a parallel hierarchy rather than an in-place change.</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Enrollment flows">
        <Segmented options={[{ value: "auto", label: "Autoenrollment (domain)" }, { value: "ndes", label: "NDES / SCEP (devices)" }, { value: "esc1", label: "Attack path: ESC1" }]} value={m} onChange={v => setM(v as "auto" | "ndes" | "esc1")} />
        <FlowPlayer key={m} actors={m === "auto" ? [{ id: "m", label: "Machine / User", sub: "domain-joined" }, { id: "gpo", label: "AD + Group Policy", sub: "templates live here" }, { id: "ca", label: "Issuing CA", sub: "enterprise CA" }, { id: "web", label: "CDP / AIA / OCSP", sub: "HTTP + LDAP" }] : m === "ndes" ? [{ id: "m", label: "Device", sub: "not domain-joined" }, { id: "web", label: "NDES server", sub: "SCEP endpoint" }, { id: "ca", label: "Issuing CA", sub: "enterprise CA" }] : [{ id: "at", label: "Attacker", sub: "ordinary domain user" }, { id: "ca", label: "Issuing CA", sub: "vulnerable template" }, { id: "dc", label: "Domain controller", sub: "Kerberos / PKINIT" }]} steps={m === "auto" ? AUTO : m === "ndes" ? NDES : ESC1} height={m === "auto" ? 460 : m === "ndes" ? 380 : 520} />
      </Section>
      <Section heading="Certificate templates">
        <Text>A template is a recipe: validity, key size, EKU, subject source, who may enroll, whether approval is needed, whether the key is exportable.</Text>
        <Fold title="Built-in templates and the security hotspot">
        <Table columns={["Template (built-in examples)", "Used for"]} rows={[["Web Server", "TLS on IIS/internal sites (subject supplied in request)"], ["Computer / Workstation Authentication", "Machine auth, 802.1X, VPN"], ["User", "Email, EFS, client auth"], ["Domain Controller Authentication / Kerberos Authentication", "DC certs, smart card logon"], ["Subordinate CA", "Signing another CA"]]} />
        <Callout lead="Security hotspot" tone="danger">Misconfigured templates are a top Active Directory attack path (ESC1–ESC8 from SpecterOps' 2021 “Certified Pre-Owned” research, since extended by later researchers to ESC16 and beyond, as catalogued by the Certipy tool). Classic example: a template that lets the requester supply any subject name and allows client auth → anyone can request a cert as a domain admin. Review who can enroll and “Supply in the request” settings.</Callout>
          <Fold title="Technical detail: notable ESCs" level={2}>
            <Table columns={["ID", "Problem"]} rows={[
              ["ESC1", "Enrollee supplies subject/SAN + client-auth EKU + low-privilege enroll rights"],
              ["ESC4", "Attacker can edit the template itself"],
              ["ESC6", "CA flag EDITF_ATTRIBUTESUBJECTALTNAME2 lets any request add a SAN"],
              ["ESC8", "NTLM relay to the web enrollment (HTTP) endpoint"],
              ["ESC15", "Schema v1 templates accept injected application policies (CVE-2024-49019, 'EKUwu')"],
              ["ESC16", "CA disables the SID security extension, weakening certificate-to-account binding"],
            ]} />
            <Fold title="Edge case: strong certificate mapping" level={3}>
              <Text>Microsoft's KB5014754 changes: domain controllers defaulted to Full Enforcement with the February 2025 updates, and the September 2025 updates removed compatibility mode. Certificates used for AD logon need a strong mapping (the SID extension or an explicit mapping), or authentication fails.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>
      <Section heading="CDP and AIA publishing">
        <Text>Every ADCS certificate points to where clients download the CRL (CDP) and the issuer's certificate (AIA). If those locations break or the CRL expires, validation fails across the company.</Text>
        <Fold title="Details and commands">
        <Grid columns={2}>
          <Callout lead="CDP" tone="info">Where clients fetch the CRL. Must be reachable by every relying party — including the offline root's CRL, which you must re-sign and republish before it expires (a classic outage).</Callout>
          <Callout lead="AIA" tone="info">Where clients fetch the issuing CA's own certificate, and optionally the OCSP Online Responder URL.</Callout>
        </Grid>
        <Text>Handy commands: <span style={{ fontFamily: "monospace" }}>certutil -verify -urlfetch cert.cer</span> (tests every CDP/AIA URL), <span style={{ fontFamily: "monospace" }}>certutil -crl</span> (publish CRL), <span style={{ fontFamily: "monospace" }}>gpupdate /force &amp;&amp; certutil -pulse</span> (trigger autoenrollment), and the PKIView.msc console for health.</Text>
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "ADCS is a private PKI; only domain machines that got the root through Group Policy trust it.",
          "The root stays offline, but its CRL still has to be re-signed and republished before it expires.",
          "Template permissions are an attack surface — ESC1-style templates let a normal user get a domain-admin certificate.",
          "Since September 2025, domain controllers require strong certificate mapping, so older logon certs without the SID extension fail.",
          "certutil -verify -urlfetch is the fastest way to prove every CDP and AIA URL works.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["ADCS (Active Directory Certificate Services)", "Windows Server CA role."],
          ["Offline root CA", "Standalone root kept powered off; signs sub-CAs and its CRL."],
          ["Enterprise issuing CA", "Domain-joined CA using AD templates."],
          ["Certificate template", "AD object defining validity, EKU, subject source and enroll rights."],
          ["Autoenrollment", "GPO-driven automatic enroll and renew for machines/users."],
          ["NDES (Network Device Enrollment Service)", "ADCS role that speaks SCEP for non-domain devices."],
          ["SCEP (Simple Certificate Enrollment Protocol)", "Device enrollment protocol (RFC 8894)."],
          ["CDP / AIA", "CRL location / issuer-certificate (and OCSP) location."],
          ["Online Responder", "Microsoft's OCSP server role."],
          ["ESC1–ESC16", "Named ADCS misconfigurations enabling privilege escalation."],
          ["Strong certificate mapping", "Binding a logon certificate to an AD account by SID or explicit mapping (KB5014754)."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "PKI 14 · EJBCA: an open-source CA platform", href: P + "5ae05051-e2ab-4d5b-8336-175f54ca4163" },
          { title: "PKI 12 · Revocation", href: P + "c2cbc185-7971-4660-ae74-69acf8ba66a5" },
          { title: "PKI 13 · Automation and enrollment protocols", href: P + "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
          { title: "PKI 19 · Crypto agility and inventory", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
          { title: "PKI 20 · Acronym glossary", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "Certified Pre-Owned (2021)", site: "SpecterOps", href: "https://specterops.io/blog/2021/06/17/certified-pre-owned/" },
            { title: "Certipy wiki", site: "GitHub", href: "https://github.com/ly4k/Certipy/wiki" },
            { title: "KB5014754 · Certificate-based authentication changes", site: "Microsoft", href: "https://support.microsoft.com/help/5014754" },
            { title: "AD CS documentation", site: "Microsoft Learn", href: "https://learn.microsoft.com/windows-server/identity/ad-cs/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
