// Lesson 4. Ported from the Grok Page source (pki02) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Callout, Table, Grid, BulletList, LinkCards, TableOfContents, Input, Segmented, useGrokTheme, useState, useEffect, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


const P = "#/page/";

const FIELDS = [
  { g: "Core", name: "Version", ex: "v3 (0x2)", what: "Almost every cert is v3, which allows extensions." },
  { g: "Core", name: "Serial Number", ex: "0A:3F:9C:…", what: "Unique per issuing CA. Revocation lists (CRLs) and OCSP refer to certs by serial." },
  { g: "Core", name: "Signature Algorithm", ex: "sha256WithRSAEncryption", what: "How the CA signed this certificate." },
  { g: "Core", name: "Issuer", ex: "CN=DigiCert Global G2 TLS RSA SHA256 2020 CA1, O=DigiCert Inc, C=US", what: "Who signed it. Must match the Subject of the next cert up the chain." },
  { g: "Core", name: "Validity", ex: "Not Before 2026-03-20 · Not After 2026-10-05", what: "The life window. Public TLS certs issued on/after 15 Mar 2026 may last at most 200 days." },
  { g: "Core", name: "Subject", ex: "CN=www.example.com, O=Example Corp, C=US", what: "Who it identifies. For TLS, browsers ignore the CN and use the SAN." },
  { g: "Core", name: "Subject Public Key Info", ex: "RSA 2048 / ECDSA P-256", what: "The public key itself and its algorithm." },
  { g: "Extension", name: "Subject Alternative Name (SAN)", ex: "DNS:www.example.com, DNS:example.com", what: "The names the cert is valid for. Hostname must match one entry (wildcard *.example.com covers one label)." },
  { g: "Extension", name: "Key Usage", ex: "Digital Signature, Key Encipherment", what: "Low-level things the key may do. CA certs have Certificate Sign, CRL Sign. Key Encipherment only matters for RSA key transport in TLS 1.2; ECDSA keys and TLS 1.3 servers need Digital Signature only." },
  { g: "Extension", name: "Extended Key Usage (EKU)", ex: "TLS Web Server Authentication", what: "Purpose: serverAuth, clientAuth, codeSigning, emailProtection… Public TLS certs are moving to serverAuth only (Chrome rule for certs issued from 15 Mar 2027); mTLS client certs belong in a private or dedicated PKI." },
  { g: "Extension", name: "Basic Constraints", ex: "CA:FALSE  (or CA:TRUE, pathlen:0)", what: "Says whether this cert may sign other certs. Leaves are CA:FALSE." },
  { g: "Extension", name: "Authority Information Access (AIA)", ex: "CA Issuers URL · OCSP URL", what: "Where to download the issuer cert and (if offered) the OCSP responder." },
  { g: "Extension", name: "CRL Distribution Points (CDP)", ex: "http://crl.example-ca.com/ca1.crl", what: "Where to fetch the revocation list." },
  { g: "Extension", name: "Subject / Authority Key Identifier", ex: "SKI / AKI hashes", what: "Help clients link a cert to its issuer when building the chain." },
  { g: "Extension", name: "Certificate Policies", ex: "2.23.140.1.2.1 (DV) · .2.2 (OV) · 2.23.140.1.1 (EV)", what: "OIDs that say under which policy (and validation level) the cert was issued." },
  { g: "Extension", name: "SCT list (Certificate Transparency)", ex: "2–3 signed timestamps", what: "Each timestamp is a Certificate Transparency (CT) log's signed promise to add this certificate to its public log. Browsers require them for public TLS." },
  { g: "Signature", name: "CA Signature", ex: "256 bytes", what: "The issuer's signature over everything above. Change one bit and validation fails." },
];

function CertExplorer() {
  const t = useGrokTheme();
  const [sel, setSel] = useState(7);
  const [auto, setAuto] = useState(true);
  useEffect(() => { if (!auto) return; const h = setInterval(() => setSel(s => (s + 1) % FIELDS.length), 2200); return () => clearInterval(h); }, [auto]);
  const rowH = 30; const H = 70 + FIELDS.length * rowH + 30;
  const gc: Record<string, string> = { Core: t.dataviz.categorical[0], Extension: t.dataviz.categorical[1], Signature: t.dataviz.categorical[2] };
  const f = FIELDS[sel];
  return (
    <svg viewBox={`0 0 1000 ${H}`} width="100%">
      <rect x={20} y={20} width={430} height={H - 40} rx={14} fill={t.bg.elevated} stroke={t.border.strong} />
      <text x={40} y={50} fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>Certificate (click a field)</text>
      {FIELDS.map((x, k) => {
        const y = 66 + k * rowH; const on = k === sel;
        return (
          <g key={k} style={{ cursor: "pointer" }} onClick={() => { setSel(k); setAuto(false); }}>
            <rect x={34} y={y} width={402} height={rowH - 4} rx={6} fill={on ? t.fill.accentSubtle : "transparent"} stroke={on ? t.text.accent : "none"} />
            <rect x={40} y={y + 7} width={10} height={12} rx={2} fill={gc[x.g]} />
            <text x={60} y={y + 18} fill={on ? t.text.primary : t.text.secondary} fontSize={13} fontWeight={on ? 600 : 400} fontFamily={t.font.family}>{x.name}</text>
          </g>
        );
      })}
      <path d={`M436,${66 + sel * rowH + 13} C 480,${66 + sel * rowH + 13} 470,120 520,120`} fill="none" stroke={t.text.accent} strokeWidth={2} style={{ transition: "d .5s" }} />
      <rect x={520} y={60} width={460} height={260} rx={14} fill={t.fill.secondary} stroke={gc[f.g]} strokeWidth={2} />
      <text x={544} y={94} fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{f.g.toUpperCase()}</text>
      <text x={544} y={120} fill={t.text.primary} fontSize={18} fontWeight={600} fontFamily={t.font.family}>{f.name}</text>
      <foreignObject x={540} y={134} width={424} height={180}>
        <div style={{ fontFamily: t.font.family, color: t.text.primary, fontSize: 14, lineHeight: "20px" }}>
          <div style={{ fontFamily: t.font.mono, fontSize: 13, color: t.text.accent, marginBottom: 8, wordBreak: "break-word" }}>{f.ex}</div>
          {f.what}
        </div>
      </foreignObject>
      <text x={544} y={350} fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{auto ? "Auto-touring fields… click any field to stop" : "Manual mode"}</text>
    </svg>
  );
}

function ClientChecks() {
  const t = useGrokTheme();
  const [host, setHost] = useState("www.example.com");
  const [dates, setDates] = useState("valid");
  const [eku, setEku] = useState("server");
  const [s, setS] = useState(0);
  useEffect(() => { const h = setInterval(() => setS(x => (x >= 7 ? 0 : x + 1)), 1000); return () => clearInterval(h); }, []);
  const sans = ["www.example.com", "example.com", "*.api.example.com"];
  const h = host.trim().toLowerCase();
  const nameOk = sans.some(p => {
    if (!p.startsWith("*.")) return p === h;
    const suffix = p.slice(1);
    if (!h.endsWith(suffix)) return false;
    const prefix = h.slice(0, h.length - suffix.length);
    return prefix.length > 0 && !prefix.includes(".");
  });
  const stages = [
    { n: "Name", d: "Hostname is in the SAN list", ok: nameOk, bad: "Not in the SAN. A wildcard covers exactly one label." },
    { n: "Dates", d: "Now is between notBefore and notAfter", ok: dates === "valid", bad: "Expired: notAfter is in the past." },
    { n: "Chain", d: "Issuer chain leads to a trusted root", ok: true, bad: "" },
    { n: "Purpose", d: "EKU allows serverAuth", ok: eku === "server", bad: "EKU is clientAuth only: wrong purpose for a web server." },
    { n: "Signature", d: "CA signature verifies over the cert", ok: true, bad: "" },
  ];
  const ff = stages.findIndex(x => !x.ok);
  const st = (i: number): string => (i >= s ? "wait" : ff >= 0 && i > ff ? "skip" : i === ff ? "fail" : "pass");
  const col = (x: string): string => (x === "pass" ? t.text.success : x === "fail" ? t.text.danger : t.border.default);
  const tokenX = 110 + Math.min(s, 4) * 196;
  return (
    <div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div style={{ flex: "1 1 260px" }}><Input label="Hostname the client is visiting" value={host} onChange={setHost} placeholder="www.example.com" /></div>
        <Segmented options={[{ value: "valid", label: "Dates valid" }, { value: "expired", label: "Expired" }]} value={dates} onChange={v => setDates(v)} />
        <Segmented options={[{ value: "server", label: "EKU serverAuth" }, { value: "client", label: "EKU clientAuth only" }]} value={eku} onChange={v => setEku(v)} />
      </div>
      <Text>The certificate lists these names: www.example.com, example.com and *.api.example.com. Try shop.api.example.com, a.b.api.example.com or mail.example.com.</Text>
      <svg viewBox="0 0 1000 190" width="100%">
        {stages.map((x, i) => {
          const z = st(i);
          return (
            <g key={i} opacity={z === "skip" ? 0.4 : 1}>
              <rect x={20 + i * 196} y={50} width={180} height={90} rx={12} fill={z === "pass" ? t.fill.successSubtle : z === "fail" ? t.fill.dangerSubtle : t.fill.secondary} stroke={col(z)} strokeWidth={z === "wait" ? 1.5 : 3} />
              <text x={110 + i * 196} y={80} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>{`${i + 1}. ${x.n}`}</text>
              <foreignObject x={28 + i * 196} y={88} width={164} height={50}><div style={{ fontFamily: t.font.family, fontSize: 12, color: t.text.secondary, textAlign: "center", lineHeight: "15px" }}>{x.d}</div></foreignObject>
            </g>
          );
        })}
        <circle cx={tokenX} cy={30} r={10} fill={t.text.accent} style={{ transition: "cx .6s" }} />
        <text x={20} y={178} fill={s >= 6 ? (ff < 0 ? t.text.success : t.text.danger) : t.text.secondary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{s >= 6 ? (ff < 0 ? "All checks pass: the client trusts this certificate." : `Stopped at check ${ff + 1}: ${stages[ff].bad}`) : "Client is checking the certificate…"}</text>
      </svg>
    </div>
  );
}

export default function Anatomy() {
  return (
    <Page title="CS 4 · Anatomy of an X.509 certificate" width="wide" summary="What's inside a certificate, what each extension does, and the file formats you will handle every day.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "Interactive certificate" }, { label: "File formats and encodings" }, { label: "Common mistakes" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>A certificate is a small, signed data record: a public key, the names it's valid for, how long it's valid, what it may be used for, and the issuer's signature over all of it. Every field answers a question a client asks before trusting it. Click through the fields below.</Text>
      </Section>
      <Section heading="Interactive certificate">
        <Text>X.509 is the standard format for certificates (RFC 5280). A TLS cert, a Microsoft ADCS (Active Directory Certificate Services) user cert and an X9 Financial PKI cert are all X.509 — what differs is who issues them and under which policy.</Text>
        <CertExplorer />
        <Text>Now see how a client uses those fields. Change the hostname, dates or purpose and watch which check fails first.</Text>
        <ClientChecks />
        <Fold title="Technical detail: encoding" hint="ASN.1, OIDs, TBS">
          <BulletList items={["The certificate's fields are written down in ASN.1 (Abstract Syntax Notation One), a notation for describing data structures, and encoded in DER (binary).", "Three top-level parts: tbsCertificate (the 'to be signed' fields), signatureAlgorithm, signatureValue.", "Every algorithm, extension and policy is named by an OID (Object Identifier), e.g. 2.5.29.17 = SAN.", "Extensions can be marked critical: a client that doesn't understand a critical extension must reject the cert."]} />
          <Fold title="Edge case: post-quantum certificates" level={2} hint="→ CS 21">
            <Text>An ML-DSA-44 public key is 1,312 bytes and its signature 2,420 bytes, versus 256 each for RSA-2048. A full post-quantum chain plus CT signatures adds many kilobytes per handshake, which is why Chrome is pursuing Merkle Tree Certificates for the public web (CS 21).</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="File formats and encodings">
        <Text>The same certificate can be saved as text (PEM) or binary (DER), alone or bundled with its chain and private key (PKCS#12). Most format problems are just conversions.</Text>
        <Fold title="Format table" hint="PEM, DER, PFX, P7B, key files, CSR, JKS">
        <Table columns={["Format", "Extensions", "Contains", "Looks like / used by"]} rows={[
          ["PEM", ".pem .crt .cer .key", "Cert, chain or key, Base64 text", "-----BEGIN CERTIFICATE----- · Linux, Apache, NGINX, load balancer imports"],
          ["DER", ".der .cer", "One cert, binary", "Windows, Java; same data as PEM without Base64"],
          ["PKCS#12 / PFX", ".pfx .p12", "Cert + chain + PRIVATE KEY, password protected", "Windows/IIS export, moving a cert between systems, load balancer import"],
          ["PKCS#7 / CMS", ".p7b .p7c", "Certs/chain only, no key", "Chain downloads from CAs, Windows. CMS (Cryptographic Message Syntax, RFC 5652) is the successor to PKCS#7: a general format for signed and encrypted data. A .p7b is a certificates-only file in that format"],
          ["PKCS#8", ".key .pem", "One private key on its own, optionally encrypted with a password", "First line says BEGIN PRIVATE KEY (BEGIN ENCRYPTED PRIVATE KEY when it has a password) · the key file that sits beside a PEM certificate. Older RSA-only files use the PKCS#1 form, whose first line says BEGIN RSA PRIVATE KEY"],
          ["CSR / PKCS#10", ".csr .req", "Public key + requested subject/SAN, signed by the private key", "What you send to the CA; private key stays with you"],
          ["JKS", ".jks", "Java keystore", "Legacy Java apps; PKCS12 is now Java's default"],
        ]} />
        <Callout lead="Daily commands" tone="info"><span style={{ fontFamily: "monospace" }}>openssl x509 -in cert.pem -noout -text</span> (read a cert) · <span style={{ fontFamily: "monospace" }}>openssl req -in req.csr -noout -text</span> (read a CSR) · <span style={{ fontFamily: "monospace" }}>openssl pkcs12 -in file.pfx -nokeys</span> (look inside a PFX) · <span style={{ fontFamily: "monospace" }}>openssl s_client -connect host:443 -showcerts</span> (see what a server sends) · Windows: <span style={{ fontFamily: "monospace" }}>certutil -dump file.cer</span></Callout>
        </Fold>
      </Section>
      <Section heading="Common mistakes">
        <Text>Three common mistakes behind "bad certificate" tickets: wrong name, wrong key, wrong purpose.</Text>
        <Fold title="Details">
        <Grid columns={3}>
          <Callout lead="Name mismatch" tone="warning">Hostname not in the SAN. CN alone is not enough for browsers.</Callout>
          <Callout lead="Key mismatch" tone="warning">Cert installed with the wrong private key. Compare modulus/public key hashes.</Callout>
          <Callout lead="Wrong EKU" tone="warning">A server-only cert used as an mTLS client cert gets rejected.</Callout>
        </Grid>
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "Browsers match the hostname against the SAN, not the CN, so every name has to be in the SAN.",
          "The EKU says what the cert is for; from March 2027 public TLS certs under Chrome's program are serverAuth-only, so client auth moves to private PKI.",
          "A PFX carries the private key, so it's handled like a password; a P7B is just the chain.",
          "The serial number is how CRLs and OCSP refer to a certificate.",
          "Post-quantum signatures are kilobytes, not bytes, which changes chain size and handshake performance.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["X.509", "The standard certificate format, profiled for the internet by RFC 5280."],
          ["Serial number", "Unique ID per issuing CA; used by CRLs and OCSP."],
          ["Subject / Issuer", "Who the cert identifies / who signed it."],
          ["SAN (Subject Alternative Name)", "Extension listing valid DNS names, IPs, emails."],
          ["CN (Common Name)", "Legacy subject field; ignored by browsers for hostnames."],
          ["KU (Key Usage)", "Low-level allowed operations (digitalSignature, keyCertSign…)."],
          ["EKU (Extended Key Usage)", "Purpose: serverAuth, clientAuth, codeSigning…"],
          ["Basic Constraints", "CA:TRUE/FALSE and path length; stops leaves acting as CAs."],
          ["AIA (Authority Information Access)", "URLs for the issuer cert and OCSP."],
          ["CDP (CRL Distribution Point)", "URL for the CRL."],
          ["SCT (Signed Certificate Timestamp)", "A CT log's signed promise to add the certificate to the log; embedded in public certs."],
          ["PEM / DER", "Base64 text / binary encodings of the same data."],
          ["PKCS#12 (PFX)", "Password-protected cert + chain + private key bundle."],
          ["PKCS#7 (P7B)", "Certificates/chain only, no key."],
          ["PKCS#10 (CSR)", "Certificate signing request."],
          ["OID", "Dotted number naming an algorithm, extension or policy."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 3 · Foundations", href: P + "3d5093db-9667-4a35-a4ae-a71329939582" },
          { title: "CS 11 · Lifecycle", href: P + "c33f1323-3477-41d7-a469-6e0323e16934" },
          { title: "CS 21 · Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures", href: P + "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a" },
          { title: "CS 20 · Acronym glossary", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "RFC 5280 · X.509 profile", site: "IETF", href: "https://www.rfc-editor.org/rfc/rfc5280" },
            { title: "Baseline Requirements (TLS)", site: "CA/Browser Forum", href: "https://cabforum.org/working-groups/server/baseline-requirements/requirements/" },
            { title: "Chrome Root Program policy", site: "Google", href: "https://googlechrome.github.io/chromerootprogram/" },
            { title: "FIPS 204 · ML-DSA", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/204/final" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
