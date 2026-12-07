// Ported from the Grok Page source (mindmap) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Button, Select, Rows, Grid, LinkCards, useGrokTheme, useNav, useState, useEffect, useRef } from "../kit";

// CS Learning Hub: branch i is lesson i + 1. Clicking a branch still zooms first (original animation);
// the zoomed view adds an "Open lesson" button, and the centre pill and keywords there open the lesson.
const lessonHref = (i: number) => `#/lesson/${i + 1}`;

const PG = "#/page/";
const PAGE_LINKS = [
  { title: "CS 1 · Crypto basics", id: "161d5edd-af3f-4590-bc8f-655b586696e2" },
  { title: "CS 2 · RSA vs ECC", id: "d6198664-219d-4314-8160-2aa48d20ccce" },
  { title: "CS 3 · Foundations: keys, CAs and the chain of trust", id: "3d5093db-9667-4a35-a4ae-a71329939582" },
  { title: "CS 4 · Anatomy of an X.509 certificate", id: "229c4be8-08f4-4357-b7af-204db137b3f9" },
  { title: "CS 5 · TLS and mTLS handshakes", id: "c734f450-83ed-40a7-9343-3e8029d72752" },
  { title: "CS 6 · Validation types: DV, OV and EV", id: "a1706bcf-697c-4a27-84cd-e637a10685c3" },
  { title: "CS 7 · Public CAs and managed PKI", id: "e14022bd-5b37-4300-b69e-7470e40cb44f" },
  { title: "CS 8 · Microsoft ADCS", id: "791b397a-e917-4684-8097-cfca38de06e0" },
  { title: "CS 9 · HSMs: where private keys live", id: "f13d6a24-614e-40a2-a38a-6d17c2ccce7e" },
  { title: "CS 10 · Java and cryptography: JCA, JCE, keystores", id: "dca6975e-00cc-4853-a31a-17a309f9393a" },
  { title: "CS 11 · The certificate lifecycle", id: "c33f1323-3477-41d7-a469-6e0323e16934" },
  { title: "CS 12 · Revocation: CRL vs OCSP vs stapling", id: "c2cbc185-7971-4660-ae74-69acf8ba66a5" },
  { title: "CS 13 · Automation, ACME, CLM platforms and load balancers", id: "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
  { title: "CS 14 · EJBCA: an open-source CA platform", id: "5ae05051-e2ab-4d5b-8336-175f54ca4163" },
  { title: "CS 15 · X9 Financial PKI", id: "940192b0-e8bf-4a42-9c70-132597e39194" },
  { title: "CS 16 · SSH keys and SSH certificates", id: "27992371-daa5-4123-b1db-6d9cdb90cf80" },
  { title: "CS 17 · SSH key lifecycle deep dive", id: "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
  { title: "CS 18 · Post-quantum cryptography and Merkle Tree Certificates", id: "57812148-49be-4059-a5f7-5ddee8d9a841" },
  { title: "CS 19 · Crypto agility and inventory", id: "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
  { title: "CS 20 · Acronym glossary A–Z", id: "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
];

type Leaf = { k: string; d: string };
export const BRANCHES: { name: string; page: string; leaves: Leaf[] }[] = [
  { name: "Crypto basics", page: "CS 1", leaves: [
    { k: "Symmetric (AES)", d: "One shared key; fast bulk encryption." },
    { k: "Asymmetric", d: "Key pair; used for key exchange and signatures." },
    { k: "Hash (SHA-256)", d: "Fixed-size fingerprint; one changed bit flips about half the output." },
    { k: "HMAC", d: "Keyed hash proving integrity and origin." },
    { k: "ECDHE", d: "Fresh key agreement per session over a public channel." },
    { k: "Forward secrecy", d: "A stolen long-term key can't decrypt past sessions." },
  ] },
  { name: "RSA vs ECC", page: "CS 2", leaves: [
    { k: "Factoring", d: "RSA rests on how hard it is to factor n = p × q." },
    { k: "Discrete log", d: "ECC rests on the elliptic-curve discrete-log problem." },
    { k: "RSA-3072 ≈ P-256", d: "Both give about 128-bit security; ECC keys are far smaller." },
    { k: "Ed25519", d: "Fast, safe-by-design EdDSA curve." },
    { k: "Shor's algorithm", d: "Would break RSA and ECC on a large quantum computer." },
    { k: "RSA-2048 unbroken", d: "Largest public factoring record is RSA-896 (Sept 2026)." },
  ] },
  { name: "Foundations", page: "CS 3", leaves: [
    { k: "Private key", d: "Secret half of the pair; signs and decrypts. Leak = revoke." },
    { k: "Public key", d: "Shared half, carried inside the certificate; verifies and encrypts." },
    { k: "Sign vs encrypt", d: "Signing proves who sent it; encrypting keeps it secret." },
    { k: "Root → ICA → leaf", d: "Chain of trust: offline root signs intermediates, which sign leaf certs." },
    { k: "Trust stores", d: "Lists of trusted roots: Windows, Linux, Java cacerts, browsers, load balancers." },
    { k: "RSA / ECDSA", d: "Key algorithms: RSA 2048+ is common; ECDSA P-256 is smaller and faster." },
  ] },
  { name: "X.509 anatomy", page: "CS 4", leaves: [
    { k: "Subject / Issuer", d: "Who the cert names, and which CA signed it." },
    { k: "SAN", d: "Hostnames/IPs the cert is valid for; browsers ignore the CN." },
    { k: "Key Usage / EKU", d: "What the key may do: serverAuth, clientAuth, code signing…" },
    { k: "Basic Constraints", d: "CA:TRUE lets a cert sign others; leaves are CA:FALSE." },
    { k: "AIA / CDP", d: "URLs for the issuer cert / OCSP and for the CRL." },
    { k: "PEM DER PFX CSR", d: "File formats: text, binary, cert+key bundle, signing request." },
  ] },
  { name: "TLS / mTLS", page: "CS 5", leaves: [
    { k: "ClientHello / SNI", d: "Client opens with ciphers and the hostname it wants." },
    { k: "Server cert", d: "Server sends its chain; client validates name, dates, chain." },
    { k: "CertificateVerify", d: "A signature proving the sender holds the private key." },
    { k: "Client cert", d: "mTLS: the client also presents a cert and the server checks it." },
    { k: "clientAuth phase-out", d: "Public TLS certs become serverAuth-only for certs issued from 15 Mar 2027." },
    { k: "openssl s_client", d: "The go-to command to see what a server presents." },
  ] },
  { name: "DV / OV / EV", page: "CS 6", leaves: [
    { k: "DV", d: "Domain control only; minutes, fully automatable." },
    { k: "OV", d: "Domain + verified organization details in the cert." },
    { k: "EV", d: "Strictest org vetting; same padlock in browsers since 2019." },
    { k: "DNS TXT", d: "Prove control with a token in DNS; allows wildcards." },
    { k: "HTTP file", d: "Token file under /.well-known on the exact host." },
    { k: "Email / CAA", d: "Email to admin@-style addresses; CAA lists allowed CAs." },
  ] },
  { name: "Public CAs", page: "CS 7", leaves: [
    { k: "DigiCert CertCentral", d: "DigiCert's ordering and validation portal and API." },
    { k: "DigiCert TLM", d: "Trust Lifecycle Manager: DigiCert's CLM platform." },
    { k: "Sectigo SCM", d: "Sectigo Certificate Manager: CLM, ACME, agents." },
    { k: "Ex-Comodo CA", d: "Sectigo was Comodo CA until 1 Nov 2018." },
    { k: "Two-vendor setup", d: "Fallback and no lock-in; CAA must allow both." },
    { k: "Managed PKI", d: "Vendor-hosted private CA for internal certs." },
  ] },
  { name: "Microsoft ADCS", page: "CS 8", leaves: [
    { k: "Offline root", d: "Powered-off root CA, used only to sign sub-CAs and its CRL." },
    { k: "Issuing CA", d: "Online enterprise CA that signs day-to-day certs." },
    { k: "Templates", d: "Recipes: EKU, validity, key size, who may enroll." },
    { k: "Autoenroll GPO", d: "Group Policy makes machines and users enroll and renew automatically." },
    { k: "NDES / SCEP", d: "Enrollment for devices that can't join the domain." },
    { k: "ESC1–ESC16", d: "Known ADCS misconfigs attackers abuse (catalogued by Certipy); audit them." },
  ] },
  { name: "HSMs", page: "CS 9", leaves: [
    { k: "HSM", d: "Tamper-resistant device that makes and uses keys; the private key never leaves it." },
    { k: "TPM / smart card", d: "A chip bound to one device, or one person's token; smaller jobs than an HSM." },
    { k: "Key ceremony", d: "Scripted, witnessed and recorded creation of a root or other high-value key." },
    { k: "M of N quorum", d: "Several key holders must act together; no single person can use the key." },
    { k: "FIPS 140-3 / CC", d: "Public CA keys sit in FIPS 140-3 Level 3 or Common Criteria EAL4+ hardware." },
    { k: "PKCS#11 / KSP / KMIP", d: "How software uses keys by handle without ever seeing them." },
    { k: "Backup vs HA", d: "Clusters keep keys online; wrapped backups bring them back after a loss." },
    { k: "Cloud HSM / KMS", d: "Single-tenant HSMs or multi-tenant key services run by a cloud provider." },
  ] },
  { name: "Java crypto", page: "CS 10", leaves: [
    { k: "JCA / JCE", d: "Java's crypto framework: apps ask for a service, providers do the work." },
    { k: "Providers", d: "SunJCE, SunPKCS11, Bouncy Castle: asked in order, first match wins." },
    { k: "Engine classes", d: "Cipher, Signature, MessageDigest, KeyStore: one class per kind of job." },
    { k: "PKCS12 keystore", d: "Default keystore type since JDK 9; JKS is the old format." },
    { k: "cacerts", d: "Java's own truststore, separate from the operating system's." },
    { k: "keytool", d: "Make a CSR, import the CA reply under the same alias, then reload the app." },
  ] },
  { name: "Lifecycle", page: "CS 11", leaves: [
    { k: "Discover", d: "Scan networks, CAs, load balancers and keystores to find every cert." },
    { k: "CSR → issue", d: "Make a key + CSR, get approval and validation, CA signs." },
    { k: "Deploy", d: "Install cert + chain everywhere it's used, then verify." },
    { k: "Monitor", d: "Track owner, location and expiry; alert before it lapses." },
    { k: "Renew / revoke", d: "Replace before expiry; revoke if compromised or retired." },
    { k: "200→100→47 days", d: "Public TLS max lifetime: Mar 2026, Mar 2027, Mar 2029." },
  ] },
  { name: "Revocation", page: "CS 12", leaves: [
    { k: "CRL", d: "Signed list of revoked serials, downloaded and cached." },
    { k: "Delta CRL", d: "Small CRL with only recent changes (ADCS)." },
    { k: "OCSP", d: "Real-time status query for one cert; privacy and load downsides." },
    { k: "Stapling", d: "Server attaches a CA-signed OCSP answer to the handshake." },
    { k: "LE OCSP off 2025", d: "Let's Encrypt shut OCSP on 6 Aug 2025; CRLs only." },
    { k: "CRLSets / CRLite", d: "Chrome and Firefox push revocation data to browsers." },
  ] },
  { name: "Automation & ACME", page: "CS 13", leaves: [
    { k: "ACME", d: "Open protocol (RFC 8555) for automatic issuance and renewal." },
    { k: "EAB / ARI", d: "Ties ACME to a paid account / tells the client when to renew." },
    { k: "CLM platforms", d: "Venafi (now Palo Alto Networks), Keyfactor, AppViewX, DigiCert TLM, Sectigo SCM…" },
    { k: "Front-end TLS", d: "Load balancer side facing clients: holds cert, key and chain." },
    { k: "Back-end TLS", d: "Load balancer side facing pool members: re-encrypts to servers." },
    { k: "Offload / bridging", d: "Decrypt at the load balancer only, or decrypt and re-encrypt." },
  ] },
  { name: "EJBCA", page: "CS 14", leaves: [
    { k: "CA / RA / VA", d: "Sign certificates, check requesters, answer OCSP and CRLs." },
    { k: "Two profiles", d: "End entity profile = who may ask; certificate profile = what they get." },
    { k: "Community vs Enterprise", d: "Community for learning and testing; Enterprise for production." },
    { k: "Many front doors", d: "ACME, EST, SCEP, CMP and REST feed one issuing pipeline." },
    { k: "HSM keys", d: "CA keys in PKCS#11 HSMs, never in plain files." },
    { k: "SignServer", d: "The sibling product that signs code, documents and timestamps." },
  ] },
  { name: "X9 Financial PKI", page: "CS 15", leaves: [
    { k: "ASC X9 policy", d: "Financial-industry standards body writes the Certificate Policy." },
    { k: "DigiCert-operated", d: "DigiCert runs it and is currently the only issuer." },
    { k: "X9 root + ICA", d: "Separate roots you must install in every trust store." },
    { k: "Server + client auth", d: "Built for mTLS, APIs, MQ and file transfer between firms." },
    { k: "1–3 yr, no wildcard", d: "Not bound by browser lifetimes; FQDNs and IPs only." },
    { k: "Message queues / FTPS", d: "Financial links such as MQ and FTPS can require X9 certs." },
  ] },
  { name: "SSH keys & certs", page: "CS 16", leaves: [
    { k: "authorized_keys", d: "Server file of public keys allowed to log in." },
    { k: "known_hosts", d: "Client file of server host keys already trusted." },
    { k: "SSH CA", d: "Signs user/host keys so servers trust one CA key instead." },
    { k: "Short-lived certs", d: "Certs that expire in hours; access disappears by itself." },
    { k: "Key sprawl", d: "Untracked keys that never expire; discover and rotate them." },
    { k: "Ed25519", d: "Modern default SSH key type." },
  ] },
  { name: "SSH lifecycle", page: "CS 17", leaves: [
    { k: "Generate → retire", d: "Generate, distribute, use, rotate, revoke, retire." },
    { k: "Orphaned keys", d: "Keys still trusted after their owner is gone." },
    { k: "Rotate with overlap", d: "Add new key, switch callers, remove old key everywhere." },
    { k: "KRL", d: "OpenSSH revocation file pushed to servers." },
    { k: "Bastion / ProxyJump", d: "One controlled front door; no keys copied onto it." },
    { k: "ML-KEM kex default", d: "OpenSSH 10.0+ uses hybrid post-quantum key exchange." },
  ] },
  { name: "PQC & MTC", page: "CS 18", leaves: [
    { k: "ML-KEM", d: "Post-quantum key exchange standard (FIPS 203)." },
    { k: "ML-DSA", d: "Post-quantum signature standard (FIPS 204)." },
    { k: "SLH-DSA", d: "Hash-based post-quantum signatures (FIPS 205)." },
    { k: "X25519MLKEM768", d: "Hybrid key exchange already on by default in browsers." },
    { k: "Harvest now, decrypt later", d: "Record traffic today, decrypt with a future quantum computer." },
    { k: "Merkle Tree Certs", d: "IETF draft keeping PQ certs small; Chrome targets 2027." },
    { k: "Turducken certs", d: "Draft: a post-quantum-issued certificate tucked inside an ordinary one." },
  ] },
  { name: "Crypto agility", page: "CS 19", leaves: [
    { k: "Agility", d: "Swap algorithms by configuration, not code rewrites." },
    { k: "CBOM", d: "Machine-readable inventory of crypto assets." },
    { k: "Discovery tools", d: "Scanners, CT/CA exports, SSH scans, code scans, KMS APIs." },
    { k: "Mosca x + y > z", d: "Secrecy time + migration time > time to quantum = at risk." },
    { k: "47-day schedule", d: "200 d (2026), 100 d (2027), 47 d (2029) forces automation." },
    { k: "Phased PQC playbook", d: "Govern, discover, prioritize, automate, hybrid, pilot, migrate." },
  ] },
  { name: "Acronym glossary", page: "CS 20", leaves: [
    { k: "100+ acronyms", d: "Every acronym used across the set, A to Z." },
    { k: "Search & filter", d: "Search text, pick a letter or a category." },
    { k: "Expansion + meaning", d: "What it stands for and what it means in one line." },
    { k: "Lesson links", d: "Each entry links to the lesson that explains it." },
    { k: "Flashcards", d: "Flip cards built from whatever is filtered." },
    { k: "Quiz both ways", d: "Acronym first or meaning first." },
  ] },
];

const W = 2400, H = 2900, CX = 1200, CY = 1450, RX = 500, RY = 1450;
const RIGHT = 10;
function layout(i: number) {
  const right = i < RIGHT;
  const k = right ? i : i - RIGHT;
  const n = right ? RIGHT : BRANCHES.length - RIGHT;
  const gap = 285;
  const ey = CY + (k - (n - 1) / 2) * gap;
  const dy = (ey - CY) / RY;
  const ex = CX + (right ? 1 : -1) * RX * Math.sqrt(Math.max(0.05, 1 - dy * dy));
  return { ex, ey, dir: right ? 1 : -1 };
}
const ease = (x: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);

export default function MindMap() {
  const t = useGrokTheme();
  const nav = useNav();
  const cat = t.dataviz.categorical;
  const [g, setG] = useState(0);
  const [run, setRun] = useState(0);
  const [focus, setFocus] = useState<number | null>(null);
  const [z, setZ] = useState(0);
  const [fg, setFg] = useState(0);
  const target = useRef<number | null>(null);
  const top = useRef<HTMLDivElement>(null);
  // The zoomed view replaces the map at the top of the page, so bring the top back into view:
  // a reader who scrolled down to click a lower branch would otherwise be left looking below it.
  const toTop = () => top.current?.scrollIntoView({ block: "start", behavior: "smooth" });

  useEffect(() => {
    let raf = 0; const s = performance.now();
    const tick = (n: number) => { const v = Math.min(1, Math.max(0, n - s) / 3200); setG(v); if (v < 1) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run]);

  const animate = (to: number, done?: () => void) => {
    const from = z; const s = performance.now();
    const tick = (n: number) => { const v = Math.min(1, Math.max(0, n - s) / 650); setZ(from + (to - from) * ease(v)); if (v < 1) requestAnimationFrame(tick); else if (done) done(); };
    requestAnimationFrame(tick);
  };
  const open = (i: number) => {
    target.current = i; setFocus(null); setFg(0); toTop();
    animate(1, () => {
      setFocus(i); requestAnimationFrame(toTop);
      const s = performance.now();
      const tick = (n: number) => { const v = Math.min(1, Math.max(0, n - s) / 900); setFg(v); if (v < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    });
  };
  const back = () => { setFocus(null); toTop(); animate(0, () => { target.current = null; }); };

  const ti = target.current;
  let vb = `0 0 ${W} ${H}`;
  if (ti !== null) {
    const { ex, ey, dir } = layout(ti);
    const bx = dir > 0 ? ex - 200 : ex - 620; const by = ey - 260; const bw = 820, bh = 520;
    const x = 0 + (bx - 0) * z, y = 0 + (by - 0) * z, w = W + (bw - W) * z, h = H + (bh - H) * z;
    vb = `${x} ${y} ${w} ${h}`;
  }

  const options = [{ value: "all", label: "Full map" }, ...BRANCHES.map((b, i) => ({ value: String(i), label: `${b.name} (${b.page})` }))];

  return (
    <Page title="Cryptographic Services Mind Map · the whole field at a glance" width="full" summary="A Tony Buzan style map of the whole 20-lesson learning set. Click a branch, or pick one from the menu, to zoom in and see each keyword explained. A text outline of every branch is below the map.">
      <Section>
        <div ref={top} style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 8, scrollMarginTop: 16 }}>
          <div style={{ minWidth: 260 }}>
            <Select label="Zoom to branch" options={options} value={focus === null ? (ti === null ? "all" : String(ti)) : String(focus)} onChange={v => (v === "all" ? back() : open(Number(v)))} />
          </div>
          {ti !== null && <Button label="Back to full map" variant="quiet" onClick={back} />}
          {ti !== null && <Button label={`Open ${BRANCHES[ti].page} lesson →`} variant="primary" onClick={() => nav.go(lessonHref(ti))} />}
        </div>

        {focus === null ? (
          <svg viewBox={vb} width="100%" style={{ display: "block" }}>
            {BRANCHES.map((b, i) => {
              const { ex, ey, dir } = layout(i);
              const col = cat[i % cat.length];
              const local = ease(g * 1.7 - i * 0.05);
              const bx = CX + (ex - CX) * local, by = CY + (ey - CY) * local;
              const c1x = CX + (ex - CX) * 0.35 * local, c1y = CY + (ey - CY) * 0.85 * local;
              const dim = ti !== null && ti !== i;
              return (
                <g key={i} opacity={dim ? 1 - 0.8 * z : 1} style={{ cursor: "pointer" }} onClick={() => open(i)}>
                  <path d={`M${CX},${CY} Q${c1x},${c1y} ${bx},${by}`} fill="none" stroke={col} strokeWidth={22} strokeLinecap="round" />
                  {b.leaves.map((l, j) => {
                    const lp = ease(g * 1.7 - 0.4 - i * 0.05 - j * 0.04);
                    if (lp <= 0) return null;
                    const ly = ey + (j - (b.leaves.length - 1) / 2) * 42;
                    const sx = ex + dir * 150, lx = ex + dir * (150 + 80 * lp);
                    return (
                      <g key={j} opacity={lp}>
                        <path d={`M${sx},${ey} C${sx + dir * 40},${ey} ${lx - dir * 40},${ly} ${lx},${ly}`} fill="none" stroke={col} strokeWidth={4} strokeLinecap="round" />
                        <text x={lx + dir * 10} y={ly + 9} textAnchor={dir > 0 ? "start" : "end"} fill={t.text.primary} fontSize={28} fontFamily={t.font.family}>{l.k}</text>
                      </g>
                    );
                  })}
                  {local > 0.2 && (
                    <g opacity={local}>
                      <rect x={ex - 150} y={ey - 34} width={300} height={68} rx={34} fill={col} />
                      <text x={ex} y={ey + 2} textAnchor="middle" fill={t.text.onColor} fontSize={27} fontWeight={600} fontFamily={t.font.family}>{b.name}</text>
                      <text x={ex} y={ey + 25} textAnchor="middle" fill={t.text.onColor} fontSize={18} fontFamily={t.font.family}>{b.page}</text>
                    </g>
                  )}
                </g>
              );
            })}
            <ellipse cx={CX} cy={CY} rx={190 * (0.6 + 0.4 * ease(g * 3))} ry={100 * (0.6 + 0.4 * ease(g * 3))} fill={t.fill.accent} />
            <text x={CX} y={CY - 22} textAnchor="middle" fill={t.text.onColor} fontSize={36} fontWeight={600} fontFamily={t.font.family}>Cryptographic</text>
            <text x={CX} y={CY + 16} textAnchor="middle" fill={t.text.onColor} fontSize={36} fontWeight={600} fontFamily={t.font.family}>Services</text>
            <text x={CX} y={CY + 50} textAnchor="middle" fill={t.text.onColor} fontSize={19} fontFamily={t.font.family}>PKI · keys · certificates</text>
          </svg>
        ) : (
          <FocusView i={focus} p={fg} onOpen={() => nav.go(lessonHref(focus))} />
        )}
        <Text>Reading tip (Buzan style): start at the centre, go clockwise, say each keyword out loud and recall the detail behind it. Click any branch to zoom in, then click its centre pill, any keyword, or “Open lesson” to study it.</Text>
      </Section>

      {BRANCHES.map((b, i) => (
        <Section key={i} heading={`${b.name} · ${b.page}`} collapsible defaultOpen={false}>
          <Rows rows={b.leaves.map(l => ({ title: l.k, detail: l.d }))} />
          <div style={{ marginTop: 8 }}><Button label={`Open ${b.page} lesson →`} variant="quiet" onClick={() => nav.go(lessonHref(i))} /></div>
        </Section>
      ))}
      <Section heading="Study pages" collapsible defaultOpen={false}>
        <LinkCards links={PAGE_LINKS.map(p => ({ title: p.title, href: PG + p.id }))} />
      </Section>
    </Page>
  );
}

function FocusView({ i, p, onOpen }: { i: number; p: number; onOpen: () => void }) {
  const t = useGrokTheme();
  const b = BRANCHES[i];
  const col = t.dataviz.categorical[i % t.dataviz.categorical.length];
  // Rows are 125 apart starting at y = 90; the canvas grows so a branch with more than six keywords is not cut off.
  const FW = 1400, FH = Math.max(820, 180 + (b.leaves.length - 1) * 125), ox = 230, oy = FH / 2;
  const e = ease(p);
  return (
    <svg viewBox={`0 0 ${FW} ${FH}`} width="100%" style={{ display: "block", opacity: 0.3 + 0.7 * e }}>
      {b.leaves.map((l, j) => {
        const lp = ease(p * 1.6 - j * 0.1);
        const ly = 90 + j * 125; const lx = 470;
        const ex = ox + (lx - ox) * lp, ey = oy + (ly - oy) * lp;
        return (
          <g key={j} opacity={lp} style={{ cursor: "pointer" }} onClick={onOpen}>
            <path d={`M${ox + 150},${oy} C${ox + 250},${oy} ${ex - 120},${ey} ${ex},${ey}`} fill="none" stroke={col} strokeWidth={8} strokeLinecap="round" />
            <circle cx={ex} cy={ey} r={9} fill={col} />
            <text x={ex + 24} y={ey - 6} fill={t.text.primary} fontSize={30} fontWeight={600} fontFamily={t.font.family}>{l.k}</text>
            <text x={ex + 24} y={ey + 30} fill={t.text.secondary} fontSize={23} fontFamily={t.font.family}>{l.d}</text>
          </g>
        );
      })}
      <g style={{ cursor: "pointer" }} onClick={onOpen} role="link" aria-label={`Open ${b.page} lesson`}>
      <rect x={ox - 190} y={oy - 60} width={380} height={120} rx={60} fill={col} transform={`translate(${ox} ${oy}) scale(${0.7 + 0.3 * e}) translate(${-ox} ${-oy})`} />
      <text x={ox} y={oy + 4} textAnchor="middle" fill={t.text.onColor} fontSize={34} fontWeight={600} fontFamily={t.font.family}>{b.name}</text>
      <text x={ox} y={oy + 38} textAnchor="middle" fill={t.text.onColor} fontSize={20} fontFamily={t.font.family}>{b.page} · open lesson ›</text>
      </g>
    </svg>
  );
}
