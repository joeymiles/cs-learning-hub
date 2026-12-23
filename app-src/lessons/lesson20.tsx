// Lesson 20. Ported from the Grok Page source (pki15) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Button, Input, Segmented, BulletList, LinkCards, useGrokTheme, useNav, useState, useEffect } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";
import { cameByHistory, entryNote, noteOnEntry } from "../shell/nav";

const P = "#/page/";
const PAGES: Record<number, { id: string; t: string }> = {
  1: { id: "161d5edd-af3f-4590-bc8f-655b586696e2", t: "Crypto basics" },
  2: { id: "d6198664-219d-4314-8160-2aa48d20ccce", t: "RSA vs ECC" },
  3: { id: "3d5093db-9667-4a35-a4ae-a71329939582", t: "Foundations" },
  4: { id: "229c4be8-08f4-4357-b7af-204db137b3f9", t: "X.509 anatomy" },
  5: { id: "c734f450-83ed-40a7-9343-3e8029d72752", t: "TLS and mTLS" },
  6: { id: "a1706bcf-697c-4a27-84cd-e637a10685c3", t: "Validation and CAA" },
  7: { id: "e14022bd-5b37-4300-b69e-7470e40cb44f", t: "Public CAs" },
  8: { id: "791b397a-e917-4684-8097-cfca38de06e0", t: "ADCS" },
  9: { id: "f13d6a24-614e-40a2-a38a-6d17c2ccce7e", t: "HSMs" },
  10: { id: "dca6975e-00cc-4853-a31a-17a309f9393a", t: "Java and cryptography" },
  11: { id: "c33f1323-3477-41d7-a469-6e0323e16934", t: "Lifecycle" },
  12: { id: "c2cbc185-7971-4660-ae74-69acf8ba66a5", t: "Revocation" },
  13: { id: "5b7b42fb-1969-498f-8721-86b5ed8cba92", t: "Automation, ACME, CLM, load balancers" },
  14: { id: "5ae05051-e2ab-4d5b-8336-175f54ca4163", t: "EJBCA" },
  15: { id: "940192b0-e8bf-4a42-9c70-132597e39194", t: "X9" },
  16: { id: "27992371-daa5-4123-b1db-6d9cdb90cf80", t: "SSH" },
  17: { id: "5fce62ca-c66d-42e4-99b7-25fe29e9e662", t: "SSH key lifecycle" },
  18: { id: "57812148-49be-4059-a5f7-5ddee8d9a841", t: "PQC basics" },
  19: { id: "30b7e7bb-f096-492c-ac28-4513b40b67f9", t: "Crypto agility" },
  21: { id: "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a", t: "PQ certificates" },
};

type Cat = "PKI" | "Crypto" | "Protocol" | "Format" | "Policy";
type E = { a: string; x: string; m: string; p: number[]; c: Cat; d?: string };

export const GLOSSARY: E[] = [
  { a: "ACDI", x: "Automated Cryptography Discovery and Inventory", m: "CISA's term for tools that find crypto in use automatically.", p: [19], c: "Policy" },
  { a: "ACME", x: "Automatic Certificate Management Environment", m: "Protocol (RFC 8555) that lets software request, validate and renew certificates with no human.", p: [13], c: "Protocol", d: "Created for Let's Encrypt; challenges are HTTP-01, DNS-01 and TLS-ALPN-01." },
  { a: "ADCS", x: "Active Directory Certificate Services", m: "Microsoft's Windows Server role for running an internal CA.", p: [8], c: "PKI", d: "Integrates with Active Directory for auto-enrollment via certificate templates." },
  { a: "AEAD", x: "Authenticated Encryption with Associated Data", m: "Encryption that also proves the data wasn't changed (e.g. AES-GCM).", p: [1], c: "Crypto" },
  { a: "AES", x: "Advanced Encryption Standard", m: "The standard symmetric block cipher (FIPS 197), with 128-, 192- or 256-bit keys.", p: [1], c: "Crypto" },
  { a: "AIA", x: "Authority Information Access", m: "Certificate extension giving where to fetch the issuer's certificate and the OCSP responder URL.", p: [4, 8, 12], c: "PKI" },
  { a: "AKI / SKI", x: "Authority / Subject Key Identifier", m: "Extensions identifying the issuer's key and the certificate's own key, used to build chains.", p: [4], c: "PKI" },
  { a: "ASN.1", x: "Abstract Syntax Notation One", m: "The schema language that defines the structure of X.509 certificates.", p: [4], c: "Format" },
  { a: "Bouncy Castle", x: "Open-source crypto library", m: "Third-party Java (and C#) library with a JCA provider; also FIPS and post-quantum editions.", p: [10], c: "Crypto" },
  { a: "BR", x: "Baseline Requirements", m: "CA/Browser Forum rules every publicly trusted TLS CA must follow.", p: [7], c: "Policy" },
  { a: "CA", x: "Certificate Authority", m: "A trusted entity that verifies identity and signs certificates.", p: [3, 7], c: "PKI", d: "Root CAs sign intermediate (issuing) CAs, which sign end-entity certificates." },
  { a: "CA/B Forum", x: "CA/Browser Forum", m: "Industry body of CAs and browser makers that writes public TLS certificate rules.", p: [7], c: "Policy" },
  { a: "CAA", x: "Certification Authority Authorization", m: "DNS record listing which CAs may issue certificates for a domain.", p: [6, 13], c: "Policy", d: "Tags: issue (ordinary names), issuewild (wildcards), iodef (where to report). A subdomain's own record replaces the parent's. Public CAs must check it before issuing." },
  { a: "CNAME", x: "Canonical Name record", m: "DNS alias that points one name at another; used to hand a subdomain to a vendor or to delegate validation.", p: [6, 13], c: "Protocol", d: "A CA's CAA lookup follows a CNAME, so the target's CAA record can decide who may issue for the alias." },
  { a: "cacerts", x: "Java's default truststore", m: "The JDK's file of trusted root CAs, separate from the operating system's.", p: [3, 10], c: "Format" },
  { a: "CAVP", x: "Cryptographic Algorithm Validation Program", m: "NIST program that tests individual algorithm implementations; CMVP module validation builds on it.", p: [9], c: "Policy" },
  { a: "CBOM", x: "Cryptographic Bill of Materials", m: "Machine-readable inventory of crypto assets; part of CycloneDX since version 1.6.", p: [19], c: "Policy" },
  { a: "CC / EAL", x: "Common Criteria / Evaluation Assurance Level", m: "International scheme that evaluates a product against a Protection Profile; EAL is the assurance level reached (e.g. EAL4+).", p: [9], c: "Policy" },
  { a: "CDN", x: "Content Delivery Network", m: "Servers placed in front of a website that answer visitors for it, TLS included. A platform, not automatically a CA.", p: [7], c: "Protocol", d: "Cloudflare is the example in CS 7: it gets certificates for the names it fronts from public CAs." },
  { a: "CDP", x: "CRL Distribution Point", m: "Certificate extension giving the URL where the CRL can be downloaded.", p: [4, 8, 12], c: "PKI" },
  { a: "Certificate profile", x: "EJBCA certificate recipe", m: "In EJBCA, defines the certificate's algorithms, key size, key usage, extensions and validity.", p: [14], c: "PKI" },
  { a: "CLM", x: "Certificate Lifecycle Management", m: "Discovering, issuing, renewing, deploying and revoking certificates at scale, usually with a platform.", p: [11, 13], c: "PKI" },
  { a: "CMP", x: "Certificate Management Protocol", m: "Full-featured enrollment protocol (RFC 9810, which replaced RFC 4210 and RFC 9480 in 2025), common in telecom and industrial PKI.", p: [13, 14], c: "Protocol" },
  { a: "CMS", x: "Cryptographic Message Syntax", m: "Format for signed or encrypted data (RFC 5652); the successor to PKCS#7.", p: [4], c: "Format" },
  { a: "CMVP", x: "Cryptographic Module Validation Program", m: "NIST and Canadian program that issues FIPS 140 certificates for cryptographic modules, after a lab has tested them.", p: [9], c: "Policy" },
  { a: "CN", x: "Common Name", m: "The name in a certificate's subject. Once used for the hostname; browsers now ignore it and use the SAN.", p: [4], c: "PKI" },
  { a: "CNSA 2.0", x: "Commercial National Security Algorithm Suite 2.0", m: "NSA's required quantum-resistant algorithms for US national-security systems.", p: [18], c: "Policy", d: "AES-256, SHA-384/512, ML-KEM-1024, ML-DSA-87, LMS/XMSS." },
  { a: "CP / CPS", x: "Certificate Policy / Certification Practice Statement", m: "Documents stating what a CA promises (CP) and how it delivers it (CPS).", p: [3], c: "Policy" },
  { a: "CRL", x: "Certificate Revocation List", m: "A signed list of revoked certificate serial numbers published by a CA.", p: [12], c: "PKI" },
  { a: "CRQC", x: "Cryptographically Relevant Quantum Computer", m: "A quantum computer large enough to break RSA and ECC; none is known to exist.", p: [2, 18, 19], c: "Crypto" },
  { a: "CSR", x: "Certificate Signing Request", m: "The request (PKCS#10) containing a public key and requested names, signed with the matching private key.", p: [4, 10, 11], c: "Format" },
  { a: "CT", x: "Certificate Transparency", m: "Public append-only logs of issued certificates so mis-issuance can be spotted (RFC 6962).", p: [7], c: "PKI" },
  { a: "DCV", x: "Domain Control Validation", m: "Proving you control a domain (DNS record, HTTP file, email) before a CA issues.", p: [6], c: "Policy", d: "The persistent TXT method (BR 3.2.2.4.22) uses one standing record at _validation-persist that names the CA and your account, instead of a new token per renewal." },
  { a: "DER", x: "Distinguished Encoding Rules", m: "Binary encoding of ASN.1, used for certificates and keys. A .der file holds it; a .cer file holds DER or PEM.", p: [4], c: "Format" },
  { a: "DH", x: "Diffie–Hellman", m: "Key agreement letting two parties derive a shared secret over a public channel.", p: [1], c: "Crypto" },
  { a: "Downgrade attack", x: "Forcing the weaker option", m: "An attacker gets a client to accept the weakest option it still trusts (e.g. a classical CA) even though the site supports a stronger one.", p: [19, 21], c: "Crypto" },
  { a: "DV / OV / EV", x: "Domain / Organization / Extended Validation", m: "How much a CA checked: domain control only, plus organization, plus strict legal vetting.", p: [6], c: "Policy" },
  { a: "ECC", x: "Elliptic Curve Cryptography", m: "Public-key crypto based on elliptic-curve math; smaller keys than RSA for similar strength.", p: [2], c: "Crypto" },
  { a: "ECDHE", x: "Elliptic Curve Diffie–Hellman Ephemeral", m: "DH on elliptic curves with fresh keys per session; gives forward secrecy.", p: [1, 5], c: "Crypto" },
  { a: "ECDSA", x: "Elliptic Curve Digital Signature Algorithm", m: "Signature algorithm on elliptic curves; certificates use NIST curves such as P-256 and P-384.", p: [2], c: "Crypto" },
  { a: "EdDSA", x: "Edwards-curve Digital Signature Algorithm", m: "Modern signature scheme; Ed25519 is the common form and OpenSSH's default key type.", p: [2], c: "Crypto" },
  { a: "EJBCA", x: "Open-source Java CA (Keyfactor)", m: "Open-source software for running a private certificate authority, RA and VA. Community edition is for learning and testing; Enterprise is for production.", p: [14], c: "PKI" },
  { a: "EKU", x: "Extended Key Usage", m: "Extension stating what a certificate is for, e.g. serverAuth, clientAuth, codeSigning.", p: [4], c: "PKI" },
  { a: "End entity", x: "The certificate holder", m: "The person, server or device that asks for and holds a certificate (not a CA).", p: [14], c: "PKI" },
  { a: "End entity profile", x: "EJBCA identity template", m: "In EJBCA, defines which identity fields a requester may use and which certificate profiles they may pick.", p: [14], c: "PKI" },
  { a: "Engine class", x: "JCA service class", m: "A Java class for one kind of crypto job, such as Cipher, Signature, MessageDigest or KeyStore.", p: [10], c: "Crypto" },
  { a: "ESC1–16", x: "ADCS escalation paths", m: "Named ADCS misconfigurations that let attackers get privileged certificates (catalogued by Certipy).", p: [8], c: "PKI" },
  { a: "EST", x: "Enrollment over Secure Transport", m: "Certificate enrollment over HTTPS (RFC 7030); modern successor to SCEP.", p: [13, 14], c: "Protocol" },
  { a: "FIPS 140-3", x: "Federal Information Processing Standard 140-3", m: "US/Canadian security standard for cryptographic modules, validated under the CMVP program.", p: [9], c: "Policy", d: "HSMs are typically validated to Level 3." },
  { a: "FN-DSA", x: "FFT over NTRU-Lattice-Based Digital Signature Algorithm", m: "Planned NIST signature standard (Falcon, FIPS 206); not yet published.", p: [18], c: "Crypto" },
  { a: "GCM", x: "Galois/Counter Mode", m: "Mode that turns AES into authenticated encryption (AES-GCM).", p: [1], c: "Crypto" },
  { a: "HMAC", x: "Hash-based Message Authentication Code", m: "Keyed hash proving a message came from someone with the shared key and wasn't changed.", p: [1], c: "Crypto" },
  { a: "HNDL", x: "Harvest Now, Decrypt Later", m: "Recording encrypted traffic today to decrypt once a quantum computer exists.", p: [18, 19], c: "Crypto" },
  { a: "HQC", x: "Hamming Quasi-Cyclic", m: "Code-based KEM NIST selected in 2025 as a backup to ML-KEM.", p: [18], c: "Crypto" },
  { a: "HSM", x: "Hardware Security Module", m: "Tamper-resistant device that generates and uses keys without exposing them.", p: [3, 9], c: "PKI" },
  { a: "JCE / JCA", x: "Java Cryptography Extension / Architecture", m: "Java's crypto framework; an HSM vendor's provider lets Java apps use keys held in the HSM.", p: [9, 10], c: "Crypto" },
  { a: "JKS", x: "Java KeyStore", m: "Legacy Java key/certificate store format; Java now defaults to PKCS#12.", p: [4, 10], c: "Format" },
  { a: "KEM", x: "Key Encapsulation Mechanism", m: "Public-key method to send a fresh shared secret; how post-quantum key exchange works.", p: [1, 18], c: "Crypto" },
  { a: "Keystore / truststore", x: "Java key and certificate stores", m: "A keystore holds your private key and certificate chain; a truststore holds the roots you trust. Default type since JDK 9 is PKCS12.", p: [10], c: "Format" },
  { a: "keytool", x: "JDK key and certificate utility", m: "Command-line tool to create keys and CSRs, import certificates and list keystores.", p: [10], c: "Format" },
  { a: "KMIP", x: "Key Management Interoperability Protocol", m: "OASIS protocol for creating, fetching and managing keys on a key management server.", p: [9], c: "Protocol" },
  { a: "KMS", x: "Key Management Service", m: "Managed service (often cloud) that stores keys and performs crypto via API.", p: [9], c: "PKI" },
  { a: "KRL", x: "Key Revocation List", m: "OpenSSH's compact file of revoked keys and certificates (sshd RevokedKeys).", p: [16, 17], c: "Format" },
  { a: "KSP", x: "Key Storage Provider", m: "Windows CNG plug-in that lets software (including ADCS) use keys held in an HSM or other device.", p: [9], c: "Crypto" },
  { a: "KU", x: "Key Usage", m: "Extension limiting key operations, e.g. digitalSignature, keyEncipherment, keyCertSign.", p: [4], c: "PKI" },
  { a: "LAMPS / PLANTS", x: "IETF working groups", m: "LAMPS maintains PKIX and S/MIME extensions; PLANTS (PKI, Logs, And Tree Signatures) works on Merkle Tree Certificates.", p: [21], c: "Policy" },
  { a: "LMS", x: "Leighton–Micali Signature", m: "Stateful hash-based signature (RFC 8554, SP 800-208) for firmware and code signing.", p: [9, 21], c: "Crypto" },
  { a: "MAC", x: "Message Authentication Code", m: "Short tag proving integrity and origin using a shared secret key.", p: [1], c: "Crypto" },
  { a: "ML-DSA", x: "Module-Lattice-Based Digital Signature Algorithm", m: "NIST's main post-quantum signature standard (FIPS 204, from Dilithium).", p: [18], c: "Crypto" },
  { a: "ML-KEM", x: "Module-Lattice-Based Key-Encapsulation Mechanism", m: "NIST's post-quantum key exchange standard (FIPS 203, from Kyber).", p: [18], c: "Crypto" },
  { a: "MPIC", x: "Multi-Perspective Issuance Corroboration", m: "A public CA must confirm domain validation and CAA from several network locations, so one hijacked route can't fool it.", p: [6, 13], c: "Policy", d: "Required for public CAs since 15 March 2025 (CA/B Forum ballot SC-067)." },
  { a: "MPKI", x: "Managed PKI", m: "A private CA hierarchy hosted and run by a commercial CA for one customer (e.g. internal TLS, devices, S/MIME).", p: [7], c: "PKI" },
  { a: "MTC", x: "Merkle Tree Certificates", m: "IETF draft where certificates are proven by inclusion in a signed Merkle tree, keeping PQ certs small.", p: [21], c: "PKI" },
  { a: "mTLS", x: "Mutual TLS", m: "TLS where both server and client present certificates.", p: [5], c: "Protocol" },
  { a: "NDES", x: "Network Device Enrollment Service", m: "ADCS role that serves SCEP so network devices can get certificates.", p: [8], c: "PKI" },
  { a: "OCSP", x: "Online Certificate Status Protocol", m: "Asks a CA responder if one certificate is revoked; stapling lets the server attach the answer.", p: [12], c: "Protocol" },
  { a: "OID", x: "Object Identifier", m: "Dotted number naming algorithms, policies and extensions, e.g. 2.5.29.17 = SAN.", p: [4], c: "Format" },
  { a: "PAM", x: "Privileged Access Management", m: "Tools that control, vault and record privileged accounts and credentials, including SSH keys.", p: [17], c: "PKI" },
  { a: "PEM", x: "Privacy-Enhanced Mail (format)", m: "Base64 text between -----BEGIN/END----- lines; the common text form of certs and keys.", p: [4], c: "Format" },
  { a: "PFS", x: "Perfect Forward Secrecy", m: "Stealing a long-term key later can't decrypt past sessions (ephemeral key exchange).", p: [1], c: "Crypto" },
  { a: "PKCS#1", x: "Public-Key Cryptography Standards #1", m: "RSA standard (RFC 8017): key format, padding, signatures.", p: [2, 4], c: "Format" },
  { a: "PKCS#10", x: "Public-Key Cryptography Standards #10", m: "Format of a certificate signing request (CSR), RFC 2986.", p: [4], c: "Format" },
  { a: "PKCS#11", x: "Public-Key Cryptography Standards #11", m: "Standard API apps use to talk to HSMs and smart cards.", p: [9, 10], c: "Format" },
  { a: "PKCS#12", x: "Public-Key Cryptography Standards #12", m: "Password-protected file for certificates, usually with their private key (.pfx/.p12), RFC 7292.", p: [4, 10], c: "Format" },
  { a: "PKCS#7", x: "Public-Key Cryptography Standards #7", m: "Signed/enveloped data format; .p7b files carry certificate chains. Now CMS.", p: [4], c: "Format" },
  { a: "PKCS#8", x: "Public-Key Cryptography Standards #8", m: "Generic private-key container (BEGIN PRIVATE KEY; BEGIN ENCRYPTED PRIVATE KEY when it has a password).", p: [4], c: "Format" },
  { a: "PKI", x: "Public Key Infrastructure", m: "The people, policies, CAs and systems that bind public keys to identities.", p: [3], c: "PKI" },
  { a: "PQC", x: "Post-Quantum Cryptography", m: "Algorithms that run on ordinary computers and are designed to resist quantum attacks (ML-KEM, ML-DSA, SLH-DSA…).", p: [18, 19], c: "Crypto" },
  { a: "PQOOC", x: "Post-quantum opt-out certificate (\"peacock\")", m: "A certificate with a classical server key but a post-quantum issuer; a quantum-safe statement that the service authorised that classical key.", p: [21], c: "PKI" },
  { a: "Provider", x: "JCA cryptographic service provider", m: "A Java package that implements crypto services (e.g. SunJCE, SunPKCS11, Bouncy Castle); the framework asks providers in order.", p: [10], c: "Crypto" },
  { a: "RA", x: "Registration Authority", m: "Checks a requester's identity and approves requests before the CA signs.", p: [3, 14], c: "PKI" },
  { a: "RSA", x: "Rivest–Shamir–Adleman", m: "Public-key algorithm based on factoring large numbers; 2048-bit is today's common minimum.", p: [2], c: "Crypto" },
  { a: "SAN", x: "Subject Alternative Name", m: "Extension listing the DNS names, IPs or emails a certificate is valid for.", p: [4], c: "PKI" },
  { a: "SCEP", x: "Simple Certificate Enrollment Protocol", m: "Older device enrollment protocol (RFC 8894), widely used for MDM and network gear.", p: [8, 13, 14], c: "Protocol" },
  { a: "SCT", x: "Signed Certificate Timestamp", m: "A CT log's promise to log a certificate; browsers require SCTs for public TLS certs.", p: [4, 7], c: "PKI" },
  { a: "SHA", x: "Secure Hash Algorithm", m: "Family of hash functions; SHA-2 (such as SHA-256 and SHA-384) and SHA-3 are standard, SHA-1 is broken for signatures.", p: [1], c: "Crypto" },
  { a: "SignServer", x: "Open-source signing server (Keyfactor)", m: "Signs code, documents and timestamps with protected keys and an audit trail; EJBCA's sibling product.", p: [14], c: "PKI" },
  { a: "SLH-DSA", x: "Stateless Hash-Based Digital Signature Algorithm", m: "Conservative post-quantum signature (FIPS 205, from SPHINCS+); large signatures.", p: [18], c: "Crypto" },
  { a: "SNI", x: "Server Name Indication", m: "TLS extension where the client names the host it wants, so one IP can serve many certs.", p: [5], c: "Protocol" },
  { a: "SSH", x: "Secure Shell", m: "Protocol for encrypted remote login and file transfer using key pairs.", p: [16, 17], c: "Protocol" },
  { a: "SunPKCS11", x: "JDK PKCS#11 provider", m: "Lets Java use keys in an HSM or smart card through the vendor's PKCS#11 library; it has no crypto of its own.", p: [10], c: "Crypto" },
  { a: "TLS", x: "Transport Layer Security", m: "Protocol that encrypts and authenticates web and API traffic; TLS 1.3 is current.", p: [5], c: "Protocol" },
  { a: "TOFU", x: "Trust On First Use", m: "Accepting a server's SSH host key the first time you connect, then expecting the same key afterwards.", p: [16], c: "Protocol" },
  { a: "TPM", x: "Trusted Platform Module", m: "Chip tied to one device that measures boot state, seals keys to that device and attests to it.", p: [9], c: "Crypto" },
  { a: "Turducken", x: "Embedded Alternate Issuer Certificates", m: "Nickname for an IETF draft that tucks a post-quantum-issued certificate inside an ordinary certificate so old servers and clients keep working.", p: [21], c: "PKI" },
  { a: "VA", x: "Validation Authority", m: "The role that answers whether a certificate is still valid, using OCSP responses and CRLs.", p: [14], c: "PKI" },
  { a: "X.509", x: "ITU-T X.509 standard", m: "The certificate format used by TLS and most PKI (profiled for the internet in RFC 5280).", p: [4], c: "Format" },
  { a: "X9", x: "Accredited Standards Committee X9", m: "US financial-industry standards body; its X9 PKI is a separate, non-browser PKI for financial services.", p: [15], c: "Policy" },
  { a: "XMSS", x: "eXtended Merkle Signature Scheme", m: "Stateful hash-based signature (RFC 8391), sibling of LMS.", p: [9, 21], c: "Crypto" },
];

function Entry({ e, startOpen = false }: { e: E; startOpen?: boolean }) {
  const t = useGrokTheme();
  // An entry is a fold like any other: it obeys Expand all and Collapse all (the button pressed last, see LessonView)
  // and is part of the reader's place, so Back finds the entries that were open.
  const nav = useNav();
  const key = "term:" + e.a;
  const [open, setOpen] = useState(startOpen || nav.openFolds.includes(key) || nav.expandAll > nav.collapseAll);
  useEffect(() => { if (nav.expandAll > nav.collapseAll) setOpen(true); }, [nav.expandAll]);
  useEffect(() => { if (nav.collapseAll > nav.expandAll) setOpen(false); }, [nav.collapseAll]);
  useEffect(() => { if (nav.onFold) nav.onFold(key, open); }, [open]);
  const toggle = () => setOpen(!open);
  return (
    <div style={{ borderBottom: `1px solid ${t.border.subtle}`, padding: "10px 4px" }}>
      <div role="button" tabIndex={0} aria-expanded={open} onClick={toggle} onKeyDown={(k: KeyboardEvent<HTMLDivElement>) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); toggle(); } }}
        style={{ cursor: "pointer", display: "flex", gap: 12, alignItems: "baseline", flexWrap: "wrap", fontFamily: t.font.family }}>
        <span className={"chev" + (open ? " open" : "")} aria-hidden="true" />
        <span style={{ fontWeight: 700, color: t.text.primary, minWidth: 110, fontSize: 16 }}>{e.a}</span>
        <span style={{ color: t.text.secondary, fontSize: 15 }}>{e.x}</span>
      </div>
      {open && (
        <div style={{ marginLeft: 24, marginTop: 8, display: "flex", flexDirection: "column", gap: 8, fontFamily: t.font.family, fontSize: 15, color: t.text.primary, lineHeight: "22px" }}>
          <div>{e.m}</div>
          {e.d && <div style={{ color: t.text.secondary }}>{e.d}</div>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {e.p.map(n => (
              <a key={n} href={P + PAGES[n].id} style={{ textDecoration: "none", padding: "3px 10px", borderRadius: 999, background: t.fill.accentSubtle, color: t.text.accent, fontSize: 13 }}>{`CS ${n} · ${PAGES[n].t}`}</a>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function FlashCard({ pool }: { pool: E[] }) {
  const t = useGrokTheme();
  const [i, setI] = useState(0);
  const [flip, setFlip] = useState(false);
  const [rev, setRev] = useState(false);
  const e = pool.length ? pool[i % pool.length] : GLOSSARY[0];
  useEffect(() => { setFlip(false); }, [i]);
  const face = (front: boolean): ReactNode => (
    <div style={{ position: "absolute", inset: 0, backfaceVisibility: "hidden", transform: front ? "none" : "rotateY(180deg)", borderRadius: 16, border: `2px solid ${front ? t.text.accent : t.dataviz.categorical[1]}`, background: front ? t.fill.accentSubtle : t.fill.secondary, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", fontFamily: t.font.family, color: t.text.primary }}>
      {front === !rev
        ? <div style={{ fontSize: 40, fontWeight: 700 }}>{e.a}</div>
        : <><div style={{ fontSize: 20, fontWeight: 600, marginBottom: 10 }}>{e.x}</div><div style={{ fontSize: 15, color: t.text.secondary, maxWidth: 520 }}>{e.m}</div></>}
      <div style={{ position: "absolute", bottom: 10, fontSize: 12, color: t.text.tertiary }}>{front ? "click to flip" : "click to flip back"}</div>
    </div>
  );
  return (
    <div>
      <div style={{ perspective: 1000, maxWidth: 640, margin: "0 auto" }}>
        <div role="button" tabIndex={0} onClick={() => setFlip(!flip)} onKeyDown={(k: KeyboardEvent<HTMLDivElement>) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); setFlip(!flip); } }}
          style={{ position: "relative", height: 220, transformStyle: "preserve-3d", transition: "transform .6s", transform: flip ? "rotateY(180deg)" : "none", cursor: "pointer" }}>
          {face(true)}{face(false)}
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap", marginTop: 12 }}>
        <Button label="Next card" variant="primary" onClick={() => setI(Math.floor(Math.random() * Math.max(pool.length, 1)))} />
        <Button label={rev ? "Show acronym first" : "Show meaning first"} onClick={() => { setRev(!rev); setFlip(false); }} />
      </div>
    </div>
  );
}

const CATS = ["All", "PKI", "Crypto", "Protocol", "Format", "Policy"];
type KeptFilter = { q: string; cat: string; letter: string };
/** What the history entry on screen remembers of the glossary's own filter, when the reader came back to it with
    Back or Forward. The text build draws this page with no browser, so nothing here touches the history unless
    cameByHistory says so. */
function keptFilter(): KeptFilter | null {
  if (!cameByHistory()) return null;
  const k = entryNote("glossary") as Partial<KeptFilter> | null | undefined;
  if (!k || typeof k.q !== "string" || typeof k.cat !== "string" || typeof k.letter !== "string") return null;
  return { q: k.q.slice(0, 80), cat: CATS.includes(k.cat) ? k.cat : "All", letter: k.letter.slice(0, 1) };
}

export default function Glossary() {
  const t = useGrokTheme();
  const nav = useNav();
  // The sidebar search opens this page with the picked acronym in the address (g=...); the page is
  // remounted on every visit, so reading it once here is enough.
  const [picked] = useState(() => new URLSearchParams(location.hash.split("?")[1] || "").get("g") || "");
  // The text in the box, the category and the letter are kept with the history entry (shell/nav.tsx): the reader's
  // place is a place in the list they had filtered, so Back and Forward show that list again. The note is written a
  // moment after the last key, and at once on a click, which may be about to leave the page. Not in the quiz
  // drawer, which has no entry of its own (it gives no onFold).
  const [kept] = useState(keptFilter);
  const [q, setQ] = useState(kept ? kept.q : picked);
  const [cat, setCat] = useState<string>(kept ? kept.cat : "All");
  const [letter, setLetter] = useState<string>(kept ? kept.letter : "");
  useEffect(() => {
    if (!nav.onFold) return;
    let waiting: KeptFilter | null = { q, cat, letter };
    const write = () => { if (waiting) { noteOnEntry("glossary", waiting); waiting = null; } };
    const id = setTimeout(write, 300);
    document.addEventListener("click", write, true);
    return () => { clearTimeout(id); document.removeEventListener("click", write, true); };
  }, [q, cat, letter]);
  const sorted = [...GLOSSARY].sort((x, y) => x.a.localeCompare(y.a));
  const filtered = sorted.filter(e => (cat === "All" || e.c === cat) && (!letter || e.a.toUpperCase().startsWith(letter)) && (!q || (e.a + " " + e.x + " " + e.m).toLowerCase().includes(q.toLowerCase())));
  // The entry whose name is what the box says comes first: the letters RA also stand in "infrastructure".
  const named = filtered.findIndex(e => e.a.toLowerCase() === q.trim().toLowerCase());
  if (named > 0) filtered.unshift(...filtered.splice(named, 1));
  const letters = Array.from(new Set(sorted.map(e => e.a[0].toUpperCase())));
  return (
    <Page title="CS 20 · Acronym glossary A–Z" width="wide" summary="The main acronyms used across the lessons: what they stand for, what they mean in one line, and which lesson explains each. Search, filter, or drill into any entry. Doubles as a flashcard deck.">
      <Section heading="In plain English">
        {/* The text version has no box, no letters and no flashcards: it says what its list holds. The app's sentence
            is unchanged and stands first, in the same form as in lesson 19. (The glossary has no lesson map card,
            so nothing reads this sentence from the source.) */}
        {!nav.printAll
          ? <Text>PKI talk is mostly acronyms. Type in the box or tap a letter, then click an entry to see its one-line meaning and a link to the page that covers it. The flashcards at the bottom draw from whatever you've filtered.</Text>
          : <Text>PKI talk is mostly acronyms. The list on this page gives each one with what it stands for, its meaning in one line and the lessons that explain it.</Text>}
      </Section>

      <Section heading="Search the glossary">
        <Input label="Search acronyms, expansions or meanings" value={q} onChange={v => setQ(v)} placeholder="e.g. OCSP, revocation, lattice" />
        <Segmented options={CATS.map(v => ({ value: v, label: v }))} value={cat} onChange={v => setCat(v)} />
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {["", ...letters].map(L => (
            <button key={L || "all"} onClick={() => setLetter(L)} style={{ border: `1px solid ${letter === L ? t.text.accent : t.border.default}`, background: letter === L ? t.fill.accentSubtle : "transparent", color: t.text.primary, borderRadius: 8, padding: "4px 10px", cursor: "pointer", fontFamily: t.font.family, fontSize: 14 }}>{L || "All"}</button>
          ))}
        </div>
        <Text>{`${filtered.length} of ${GLOSSARY.length} entries`}</Text>
        <div>{filtered.map(e => <Entry key={e.a} e={e} startOpen={!nav.restored && !!picked && e.a === picked} />)}</div>
      </Section>

      <Section heading="Flashcards">
        <Text>Practice with the entries currently shown above. Flip direction to quiz yourself the other way.</Text>
        <FlashCard pool={filtered.length ? filtered : sorted} />
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "SAN, not CN, is what browsers check for the hostname.",
          "ACME for servers, EST or SCEP for devices, and CMP where the platform expects it — they're all just ways to get a CSR signed.",
          "OCSP and CRLs are both revocation; the public web is moving to short-lived certificates and CRLs instead of OCSP.",
          "ML-KEM replaces RSA and ECDH for key exchange, and ML-DSA replaces RSA and ECDSA for signatures. Hybrids like X25519MLKEM768 are already in browsers.",
          "PKCS#12 bundles a cert with its private key; PEM and DER are just text and binary encodings.",
        ]} />
      </Section>

      <Section heading="Key terms">
        <Text>This whole page is the key-terms list. Every other page also has its own Key terms table.</Text>
      </Section>

      <Section heading="All pages">
        <LinkCards links={Object.entries(PAGES).map(([n, v]) => ({ title: `CS ${n} · ${v.t}`, href: P + v.id }))} />
      </Section>
    </Page>
  );
}
