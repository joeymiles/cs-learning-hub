// Ported from the Grok Page source (mindmap) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Button, Rows, LinkCards, useGrokTheme, useNav, useMemo } from "../kit";
import { STAGES, LESSONS, LEVEL_INFO, GLOSSARY_N, isNote, noteNo, lessonTag } from "../shell/registry";
import { knowledge, knowText, resultsOf } from "../shell/know";
import type { LessonKnow } from "../shell/know";
import { BuzanMap, useMapColors } from "../shell/buzan";
import type { MapBranch, MapItem } from "../shell/buzan";
import type { Boot } from "../shell/main";
import type { QBank, QuizConfig } from "../shell/quiz";

// CS Learning Hub: BRANCHES[i] holds the keywords of lesson i + 1. The page hands them to the shared map (shell/buzan.tsx),
// which has three steps: the whole field (eight study stages), one stage (its lessons and their keywords), and one lesson
// (each keyword explained). The Notes map shows its own lessons the same way, with the entries of lessons 22 to 41.
const lessonHref = (i: number) => `#/lesson/${i + 1}`;

const PG = "#/page/";
const PAGE_LINKS = [
  { title: "CS 1 · Crypto basics", id: "161d5edd-af3f-4590-bc8f-655b586696e2" },
  { title: "CS 2 · RSA vs ECC", id: "d6198664-219d-4314-8160-2aa48d20ccce" },
  { title: "CS 3 · Foundations: keys, CAs and the chain of trust", id: "3d5093db-9667-4a35-a4ae-a71329939582" },
  { title: "CS 4 · Anatomy of an X.509 certificate", id: "229c4be8-08f4-4357-b7af-204db137b3f9" },
  { title: "CS 5 · TLS and mTLS handshakes", id: "c734f450-83ed-40a7-9343-3e8029d72752" },
  { title: "CS 6 · Validation: DV, OV and EV, domain control and CAA", id: "a1706bcf-697c-4a27-84cd-e637a10685c3" },
  { title: "CS 7 · Public CAs: how public trust works, DigiCert and Sectigo", id: "e14022bd-5b37-4300-b69e-7470e40cb44f" },
  { title: "CS 8 · Microsoft ADCS", id: "791b397a-e917-4684-8097-cfca38de06e0" },
  { title: "CS 9 · HSMs: where private keys live", id: "f13d6a24-614e-40a2-a38a-6d17c2ccce7e" },
  { title: "CS 10 · Java and cryptography: JCA, JCE, keystores", id: "dca6975e-00cc-4853-a31a-17a309f9393a" },
  { title: "CS 11 · The certificate lifecycle", id: "c33f1323-3477-41d7-a469-6e0323e16934" },
  { title: "CS 12 · Revocation: CRL vs OCSP vs stapling", id: "c2cbc185-7971-4660-ae74-69acf8ba66a5" },
  { title: "CS 13 · Automation: ACME, CLM platforms, vendor-hosted names and load balancers", id: "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
  { title: "CS 14 · EJBCA: an open-source CA platform", id: "5ae05051-e2ab-4d5b-8336-175f54ca4163" },
  { title: "CS 15 · X9 Financial PKI", id: "940192b0-e8bf-4a42-9c70-132597e39194" },
  { title: "CS 16 · SSH keys and SSH certificates", id: "27992371-daa5-4123-b1db-6d9cdb90cf80" },
  { title: "CS 17 · SSH key lifecycle deep dive", id: "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
  { title: "CS 18 · Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines", id: "57812148-49be-4059-a5f7-5ddee8d9a841" },
  { title: "CS 19 · Crypto agility: inventory, automation and a post-quantum plan", id: "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
  { title: "CS 20 · Acronym glossary A–Z", id: "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
  { title: "CS 21 · Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures", id: "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a" },
];

// k = keyword, d = its one-line meaning. s = the lesson section that explains it and f = the chain of folds to open when it
// sits inside one, so a click on the keyword lands on that part of the lesson. tooling/validate_mindmap.py checks that
// every s and f still exists in the lesson.
export type Leaf = { k: string; d: string; s?: string; f?: string[] };
export const BRANCHES: { name: string; page: string; leaves: Leaf[] }[] = [
  { name: "Crypto basics", page: "CS 1", leaves: [
    { k: "Symmetric (AES)", d: "One shared key; fast bulk encryption.", s: "symmetric-vs-asymmetric" },
    { k: "Asymmetric", d: "Key pair; used for key exchange and signatures.", s: "symmetric-vs-asymmetric" },
    { k: "Hash (SHA-256)", d: "Fixed-size fingerprint; one changed bit flips about half the output.", s: "hashes-fingerprints-for-data" },
    { k: "HMAC", d: "Keyed hash proving integrity and origin.", s: "macs-and-hmac" },
    { k: "ECDHE", d: "Fresh key agreement per session over a public channel.", s: "key-exchange-diffie-hellman-and-ecdhe" },
    { k: "Forward secrecy", d: "A stolen long-term key can't decrypt past sessions.", s: "forward-secrecy" },
  ] },
  { name: "RSA vs ECC", page: "CS 2", leaves: [
    { k: "Factoring", d: "RSA rests on how hard it is to factor n = p × q.", s: "rsa-in-60-seconds" },
    { k: "Discrete log", d: "ECC rests on the elliptic-curve discrete-log problem.", s: "ecc-in-60-seconds" },
    { k: "RSA-3072 ≈ P-256", d: "Both give about 128-bit security; ECC keys are far smaller.", s: "key-sizes-and-equivalent-strength", f: ["equivalence-table-and-size-chart"] },
    { k: "Ed25519", d: "Fast EdDSA signature scheme, designed to avoid common mistakes.", s: "ecc-in-60-seconds", f: ["how-it-works"] },
    { k: "Shor's algorithm", d: "Would break RSA and ECC on a large quantum computer.", s: "what-quantum-computers-threaten", f: ["algorithm-by-algorithm-table"] },
    { k: "RSA-2048 unbroken", d: "Largest public factoring record is RSA-896 (Sept 2026).", s: "rsa-in-60-seconds", f: ["how-it-works", "technical-detail"] },
  ] },
  { name: "Keys, CAs and trust", page: "CS 3", leaves: [
    { k: "Private key", d: "Secret half of the pair; signs and decrypts. Leak = revoke.", s: "in-plain-english" },
    { k: "Public key", d: "Shared half, carried inside the certificate; verifies and encrypts.", s: "in-plain-english" },
    { k: "Sign vs encrypt", d: "Signing proves who sent it; encrypting keeps it secret.", s: "signing-vs-encrypting-animated" },
    { k: "Root → ICA → leaf", d: "Chain of trust: offline root signs intermediates, which sign leaf certs.", s: "the-chain-of-trust-animated-validation" },
    { k: "Trust stores", d: "Lists of trusted roots: Windows, Linux, Java cacerts, browsers, load balancers.", s: "trust-stores" },
    { k: "RSA / ECDSA", d: "Key algorithms: RSA 2048+ is common; ECDSA P-256 is smaller and faster.", s: "key-algorithms-you-will-see", f: ["algorithm-table"] },
  ] },
  { name: "X.509 anatomy", page: "CS 4", leaves: [
    { k: "Subject / Issuer", d: "Who the cert names, and which CA signed it.", s: "interactive-certificate" },
    { k: "SAN", d: "Hostnames/IPs the cert is valid for; browsers ignore the CN.", s: "interactive-certificate" },
    { k: "Key Usage / EKU", d: "What the key may do: serverAuth, clientAuth, code signing…", s: "interactive-certificate" },
    { k: "Basic Constraints", d: "CA:TRUE lets a cert sign others; leaves are CA:FALSE.", s: "interactive-certificate" },
    { k: "AIA / CDP", d: "URLs for the issuer cert / OCSP and for the CRL.", s: "interactive-certificate" },
    { k: "PEM DER PFX CSR", d: "File formats: text, binary, cert+key bundle, signing request.", s: "file-formats-and-encodings", f: ["format-table"] },
  ] },
  { name: "TLS / mTLS", page: "CS 5", leaves: [
    { k: "ClientHello / SNI", d: "Client opens with ciphers and the hostname it wants.", s: "animated-handshake" },
    { k: "Server cert", d: "Server sends its chain; client validates name, dates, chain.", s: "animated-handshake" },
    { k: "CertificateVerify", d: "A signature proving the sender holds the private key.", s: "animated-handshake" },
    { k: "Client cert", d: "mTLS: the client also presents a cert and the server checks it.", s: "tls-vs-mtls" },
    { k: "clientAuth phase-out", d: "Public TLS certs become serverAuth-only for certs issued from 15 Mar 2027.", s: "tls-vs-mtls", f: ["comparison-table-and-the-clientauth-change"] },
    { k: "openssl s_client", d: "The go-to command to see what a server presents.", s: "troubleshooting-toolbox", f: ["commands"] },
  ] },
  { name: "Validation & CAA", page: "CS 6", leaves: [
    { k: "DV", d: "Domain control only; minutes, fully automatable.", s: "three-levels" },
    { k: "OV", d: "Domain + verified organization details in the cert.", s: "three-levels" },
    { k: "EV", d: "Strictest org vetting; same padlock in browsers since 2019.", s: "three-levels" },
    { k: "DNS TXT", d: "Prove control with a token in DNS; allows wildcards.", s: "domain-control-validation-animated" },
    { k: "HTTP file", d: "Token file under /.well-known on the exact host.", s: "domain-control-validation-animated" },
    { k: "Email", d: "Code sent to admin@-style addresses; manual, and ending in March 2028.", s: "domain-control-validation-animated" },
    { k: "Persistent TXT", d: "One standing record naming the CA and your account; nothing to republish.", s: "domain-control-validation-animated", f: ["persistent-txt-what-is-different"] },
    { k: "CAA", d: "DNS record listing the CAs allowed to issue; a subdomain's own record wins.", s: "caa-records-who-may-issue-for-your-domain" },
  ] },
  { name: "Public CAs", page: "CS 7", leaves: [
    { k: "Certificate Transparency", d: "Every public TLS certificate goes into public logs, so a wrong one can be spotted.", s: "from-request-to-padlock-animated-with-certificate-transparency" },
    { k: "Root programs", d: "Browser makers choose which CAs to trust; the CA/Browser Forum writes the rules.", s: "how-public-trust-is-governed", f: ["how-it-works"] },
    { k: "DigiCert CertCentral", d: "DigiCert's ordering and validation portal and API.", s: "digicert", f: ["platforms"] },
    { k: "DigiCert TLM", d: "Trust Lifecycle Manager: DigiCert's CLM platform.", s: "digicert", f: ["platforms"] },
    { k: "DigiCert and X9", d: "DigiCert also runs the X9 financial PKI: separate roots and rules (CS 15).", s: "digicert" },
    { k: "Sectigo SCM", d: "Sectigo Certificate Manager (CLM). Sectigo was Comodo CA until Nov 2018.", s: "sectigo", f: ["platforms-and-sc-081"] },
    { k: "Cloudflare (a platform)", d: "Not a public CA: it gets certificates from public CAs for your names.", s: "platforms-that-get-certificates-for-you-cloudflare" },
    { k: "Managed PKI", d: "Vendor-hosted private CA for internal certs.", s: "managed-pki-mpki" },
    { k: "Two-vendor setup", d: "Fallback and no lock-in; CAA must allow both.", s: "which-issuer-for-which-job-animated", f: ["why-two-public-cas"] },
  ] },
  { name: "Microsoft ADCS", page: "CS 8", leaves: [
    { k: "Offline root", d: "Powered-off root CA, used only to sign sub-CAs and its CRL.", s: "two-tier-hierarchy-animated" },
    { k: "Issuing CA", d: "Online enterprise CA that signs day-to-day certs.", s: "two-tier-hierarchy-animated" },
    { k: "Templates", d: "Recipes: EKU, validity, key size, who may enroll.", s: "certificate-templates" },
    { k: "Autoenroll GPO", d: "Group Policy makes machines and users enroll and renew automatically.", s: "enrollment-flows" },
    { k: "NDES / SCEP", d: "Enrollment for devices that can't join the domain.", s: "enrollment-flows" },
    { k: "ESC1–ESC16", d: "Known ADCS misconfigs attackers abuse (catalogued by Certipy); audit them.", s: "certificate-templates", f: ["built-in-templates-and-the-security-hotspot", "technical-detail-notable-escs"] },
  ] },
  { name: "HSMs", page: "CS 9", leaves: [
    { k: "HSM", d: "Tamper-resistant device that makes and uses keys; the private key never leaves it.", s: "what-an-hsm-is-and-how-it-differs-from-a-tpm-or-smart-card" },
    { k: "TPM / smart card", d: "A chip bound to one device, or one person's token; smaller jobs than an HSM.", s: "what-an-hsm-is-and-how-it-differs-from-a-tpm-or-smart-card", f: ["hsm-tpm-smart-card-and-software-key-file-compared"] },
    { k: "Key ceremony", d: "Scripted, witnessed and recorded creation of a root or other high-value key.", s: "protecting-ca-keys-offline-roots-and-key-ceremonies" },
    { k: "M of N quorum", d: "Several key holders must act together; no single person can use the key.", s: "backup-quorum-high-availability-and-the-cloud" },
    { k: "FIPS 140-3 / CC", d: "Public CA keys sit in FIPS 140-3 Level 3 or Common Criteria EAL4+ hardware.", s: "fips-140-3-common-criteria-and-the-ca-b-forum-rules" },
    { k: "PKCS#11 / KSP / KMIP", d: "How software uses keys by handle without ever seeing them.", s: "how-applications-use-an-hsm" },
    { k: "Backup vs HA", d: "Clusters keep keys online; wrapped backups bring them back after a loss.", s: "backup-quorum-high-availability-and-the-cloud", f: ["high-availability-and-backup-are-different-things"] },
    { k: "Cloud HSM / KMS", d: "Single-tenant HSMs or multi-tenant key services run by a cloud provider.", s: "backup-quorum-high-availability-and-the-cloud", f: ["cloud-kms-cloud-hsm-and-on-premises-compared"] },
  ] },
  { name: "Java crypto", page: "CS 10", leaves: [
    { k: "JCA / JCE", d: "Java's crypto framework: apps ask for a service, providers do the work.", s: "jca-and-jce-where-the-names-come-from" },
    { k: "Providers", d: "SunJCE, SunPKCS11, Bouncy Castle: asked in order, first match wins.", s: "how-the-framework-is-organised-animated" },
    { k: "Engine classes", d: "Cipher, Signature, MessageDigest, KeyStore: one class per kind of job.", s: "how-the-framework-is-organised-animated", f: ["engine-classes-the-verbs"] },
    { k: "PKCS12 keystore", d: "Default keystore type since JDK 9; JKS is the old format.", s: "keystores-and-truststores-animated" },
    { k: "cacerts", d: "Java's own truststore, separate from the operating system's.", s: "keystores-and-truststores-animated", f: ["keytool-the-swiss-army-utility", "technical-detail-cacerts"] },
    { k: "keytool", d: "Make a CSR, import the CA reply under the same alias, then reload the app.", s: "renewing-a-certificate-in-a-java-keystore-animated" },
  ] },
  { name: "Lifecycle", page: "CS 11", leaves: [
    { k: "Discover", d: "Scan networks, CAs, load balancers and keystores to find every cert.", s: "the-loop-click-any-stage" },
    { k: "CSR → issue", d: "Make a key + CSR, get approval and validation, CA signs.", s: "the-loop-click-any-stage" },
    { k: "Deploy", d: "Install cert + chain everywhere it's used, then verify.", s: "the-loop-click-any-stage" },
    { k: "Monitor", d: "Track owner, location and expiry; alert before it lapses.", s: "the-loop-click-any-stage" },
    { k: "Renew / revoke", d: "Replace before expiry; revoke if compromised or retired.", s: "the-loop-click-any-stage" },
    { k: "200→100→47 days", d: "Public TLS max lifetime: Mar 2026, Mar 2027, Mar 2029.", s: "public-tls-lifetimes-are-shrinking-ca-b-forum-ballot-sc-081v3" },
  ] },
  { name: "Revocation", page: "CS 12", leaves: [
    { k: "CRL", d: "Signed list of revoked serials, downloaded and cached.", s: "pick-a-method-and-watch-it" },
    { k: "Delta CRL", d: "Small CRL with only recent changes (ADCS).", s: "pick-a-method-and-watch-it" },
    { k: "OCSP", d: "Real-time status query for one cert; privacy and load downsides.", s: "pick-a-method-and-watch-it" },
    { k: "Stapling", d: "Server attaches a CA-signed OCSP answer to the handshake.", s: "pick-a-method-and-watch-it" },
    { k: "LE OCSP off 2025", d: "Let's Encrypt shut OCSP on 6 Aug 2025; CRLs only.", s: "where-the-public-web-is-heading", f: ["details"] },
    { k: "CRLSets / CRLite", d: "Chrome and Firefox push revocation data to browsers.", s: "where-the-public-web-is-heading", f: ["details"] },
  ] },
  { name: "Automation & ACME", page: "CS 13", leaves: [
    { k: "ACME", d: "Open protocol (RFC 8555) for automatic issuance and renewal.", s: "acme-automatic-issuance-animated" },
    { k: "EAB / ARI", d: "Ties ACME to an existing CA account / tells the client when to renew.", s: "acme-automatic-issuance-animated", f: ["enterprise-detail"] },
    { k: "CLM platforms", d: "Venafi (now Palo Alto Networks), Keyfactor, AppViewX, DigiCert TLM, Sectigo SCM…", s: "clm-platforms-neutral-overview" },
    { k: "Vendor-hosted names", d: "Issue from your own CA and hand over the cert, or let the vendor's CA issue.", s: "worked-example-a-vendor-hosts-your-subdomain" },
    { k: "Front-end TLS", d: "Load balancer side facing clients: holds cert, key and chain.", s: "load-balancers-and-certificates-animated" },
    { k: "Back-end TLS", d: "Load balancer side facing pool members: re-encrypts to servers.", s: "load-balancers-and-certificates-animated" },
    { k: "Offload / bridging", d: "Decrypt at the load balancer only, or decrypt and re-encrypt.", s: "load-balancers-and-certificates-animated" },
  ] },
  { name: "EJBCA", page: "CS 14", leaves: [
    { k: "CA / RA / VA", d: "Sign certificates, check requesters, answer OCSP and CRLs.", s: "the-pieces-ca-ra-and-va-animated" },
    { k: "Two profiles", d: "End entity profile = who may ask; certificate profile = what they get.", s: "the-pieces-ca-ra-and-va-animated", f: ["profiles-the-two-recipes"] },
    { k: "Community vs Enterprise", d: "Community for learning and testing; Enterprise for production.", s: "editions-community-and-enterprise-animated" },
    { k: "Many front doors", d: "ACME, EST, SCEP, CMP and REST feed one issuing pipeline.", s: "enrolment-protocols-animated" },
    { k: "HSM keys", d: "CA keys in PKCS#11 HSMs, never in plain files.", s: "keys-and-hsms" },
    { k: "SignServer", d: "The sibling product that signs code, documents and timestamps.", s: "signserver-the-signing-sibling" },
  ] },
  { name: "X9 Financial PKI", page: "CS 15", leaves: [
    { k: "ASC X9 policy", d: "Financial-industry standards body writes the Certificate Policy.", s: "in-plain-english", f: ["who-runs-it-and-what-it-s-used-for"] },
    { k: "DigiCert-operated", d: "DigiCert runs it and is currently the only issuer.", s: "in-plain-english", f: ["who-runs-it-and-what-it-s-used-for"] },
    { k: "X9 root + ICA", d: "Separate roots you must install in every trust store.", s: "why-a-separate-pki-two-trust-worlds-animated" },
    { k: "Server + client auth", d: "Built for mTLS, APIs, MQ and file transfer between firms.", s: "hierarchy-and-policy-differences", f: ["side-by-side-table-and-a-real-world-driver"] },
    { k: "1–3 yr, no wildcard", d: "Not bound by browser lifetimes; FQDNs and IPs only.", s: "hierarchy-and-policy-differences", f: ["side-by-side-table-and-a-real-world-driver"] },
    { k: "Message queues / FTPS", d: "Financial links such as MQ and FTPS can require X9 certs.", s: "in-plain-english", f: ["who-runs-it-and-what-it-s-used-for"] },
  ] },
  { name: "SSH keys & certs", page: "CS 16", leaves: [
    { k: "authorized_keys", d: "Server file of public keys allowed to log in.", s: "files-to-know", f: ["file-table"] },
    { k: "known_hosts", d: "Client file of server host keys already trusted.", s: "files-to-know", f: ["file-table"] },
    { k: "SSH CA", d: "Signs user/host keys so servers trust one CA key instead.", s: "animated-login" },
    { k: "Short-lived certs", d: "Certs that expire in hours; access disappears by itself.", s: "animated-login" },
    { k: "Key sprawl", d: "Untracked keys that never expire; discover and rotate them.", s: "key-sprawl-why-it-matters" },
    { k: "Trust on first use", d: "First connection: you accept the host key, and it is stored in known_hosts.", s: "animated-login" },
  ] },
  { name: "SSH lifecycle", page: "CS 17", leaves: [
    { k: "Generate → retire", d: "Generate, distribute, use, rotate, revoke, retire.", s: "the-ssh-key-lifecycle" },
    { k: "Orphaned keys", d: "Keys still trusted after their owner is gone.", s: "key-sprawl-and-orphaned-keys" },
    { k: "Rotate with overlap", d: "Add new key, switch callers, remove old key everywhere.", s: "rotation-revocation-and-ssh-certificates" },
    { k: "KRL", d: "OpenSSH revocation file pushed to servers.", s: "rotation-revocation-and-ssh-certificates", f: ["how-it-works", "technical-detail"] },
    { k: "Ed25519", d: "Modern default SSH key type.", s: "key-types-ed25519-ecdsa-rsa-and-hardware-keys" },
    { k: "Bastion / ProxyJump", d: "One controlled front door; no keys copied onto it.", s: "bastions-and-access-paths" },
    { k: "ML-KEM kex default", d: "OpenSSH 10.0+ defaults to the hybrid mlkem768x25519-sha256 key exchange.", s: "post-quantum-ssh" },
  ] },
  { name: "PQC basics", page: "CS 18", leaves: [
    { k: "Harvest now, decrypt later", d: "Record traffic today, decrypt with a future quantum computer.", s: "harvest-now-decrypt-later" },
    { k: "ML-KEM", d: "Post-quantum key exchange standard (FIPS 203).", s: "the-nist-post-quantum-standards", f: ["status-table-fips-203-to-207"] },
    { k: "ML-DSA", d: "Post-quantum signature standard (FIPS 204).", s: "the-nist-post-quantum-standards", f: ["status-table-fips-203-to-207"] },
    { k: "SLH-DSA", d: "Hash-based post-quantum signatures (FIPS 205).", s: "the-nist-post-quantum-standards", f: ["status-table-fips-203-to-207"] },
    { k: "X25519MLKEM768", d: "Hybrid key exchange already on by default in browsers.", s: "hybrid-key-exchange-already-on-in-your-browser" },
    { k: "2030, 2031, 2035", d: "NIST and NSA dates for leaving RSA and elliptic-curve algorithms.", s: "timelines-nist-ir-8547-and-nsa-cnsa-2-0", f: ["date-by-date-table"] },
  ] },
  { name: "Crypto agility", page: "CS 19", leaves: [
    { k: "Agility", d: "Swap algorithms by configuration, not code rewrites.", s: "what-crypto-agility-means" },
    { k: "CBOM", d: "Machine-readable inventory of crypto assets.", s: "building-a-cryptographic-inventory-cbom" },
    { k: "Discovery tools", d: "Scanners, CT/CA exports, SSH scans, code scans, KMS APIs.", s: "building-a-cryptographic-inventory-cbom", f: ["how-it-works", "discovery-tool-categories"] },
    { k: "Mosca x + y > z", d: "Secrecy time + migration time > time to quantum = at risk.", s: "prioritizing-mosca-s-theorem" },
    { k: "Cost of 47 days", d: "Your certificate count times 8 renewals a year: why renewal by hand stops working.", s: "the-cost-of-47-days-calculator" },
    { k: "Phased PQC playbook", d: "Govern, discover, prioritize, automate, hybrid, pilot, migrate.", s: "a-phased-pqc-playbook" },
  ] },
  { name: "Acronym glossary", page: "CS 20", leaves: [
    { k: "100+ acronyms", d: "The main acronyms used across the set, A to Z." },
    { k: "Search & filter", d: "Search text, pick a letter or a category." },
    { k: "Expansion + meaning", d: "What it stands for and what it means in one line." },
    { k: "Lesson links", d: "Each entry links to the lesson that explains it." },
    { k: "Flashcards", d: "Flip cards built from whatever is filtered." },
    { k: "Quiz both ways", d: "Acronym first or meaning first." },
  ] },
  // Lesson 21 sits after the glossary here because BRANCHES[n - 1] is lesson n. STAGES in shell/registry.ts puts it in stage 8.
  { name: "PQ certificates", page: "CS 21", leaves: [
    { k: "Certificate size", d: "ML-DSA signatures and keys push a handshake from hundreds of bytes to about 15 KB.", s: "the-certificate-size-problem" },
    { k: "Merkle Tree Certs", d: "IETF draft keeping PQ certs small; Chrome targets 2027.", s: "merkle-tree-certificates-mtc" },
    { k: "Inclusion proof", d: "A few hashes that prove one certificate is in the CA's signed log.", s: "merkle-tree-certificates-mtc" },
    { k: "Turducken certs", d: "Draft: a post-quantum-issued certificate tucked inside an ordinary one.", s: "embedded-alternate-issuer-certificates-turducken" },
    { k: "Downgrade problem", d: "A client that still trusts a classical CA can be given a forged classical certificate.", s: "embedded-alternate-issuer-certificates-turducken", f: ["why-it-exists-the-downgrade-problem"] },
    { k: "LMS / XMSS", d: "Hash-based signatures for firmware; never reuse a one-time key.", s: "stateful-hash-based-signatures-lms-and-xmss" },
  ] },
  // Lessons 22 to 41 are the Notes section (Notes 1 to 20 on screen). No stage of this map holds them: their keywords
  // feed their lesson maps and the search.
  { name: "What the notes are", page: "CS 22", leaves: [
    { k: "223 folders", d: "Sixteen engineering projects, 204 theory notes, and three folders about the collection itself.", s: "what-is-in-the-collection" },
    { k: "As is", d: "Rough notes signed by an AI model, published without a promise that they are right.", s: "who-wrote-them-and-what-they-promise" },
    { k: "Four kinds of claim", d: "Proved, proved with an if, measured, or only the best known so far.", s: "four-kinds-of-claim" },
    { k: "What Lean checks", d: "Every step of a proof, the way a browser checks every signature in a chain.", s: "what-a-checked-proof-tells-you" },
    { k: "What it cannot check", d: "Whether the theorem is the one you wanted, and whether its assumption holds.", s: "what-a-checked-proof-tells-you", f: ["how-it-works"] },
    { k: "Who was first", d: "At least five notes prove something others had published weeks before, in the same or a similar form.", s: "who-got-there-first" },
    { k: "The trust label", d: "The box in every lesson on a note that says how far its claims go.", s: "how-to-read-the-label" },
  ] },
  { name: "Keys, hashes, one-way", page: "CS 23", leaves: [
    { k: "Shared key", d: "The same key locks and unlocks. A pad as long as the message is perfect, and awkward.", s: "one-key-for-both-sides" },
    { k: "XOR", d: "Flip a bit where the key has a 1. Do it twice and everything is back.", s: "one-key-for-both-sides", f: ["how-it-works"] },
    { k: "Fingerprint", d: "Quick to make. Nobody has published a way back other than trying.", s: "fingerprints" },
    { k: "2ⁿ", d: "One more bit doubles the work of whoever has to try all keys.", s: "counting-the-tries" },
    { k: "Trapdoor", d: "A secret that makes the hard direction easy. It is what a private key is made from.", s: "anyone-can-lock-one-can-open" },
    { k: "Hard", d: "Nobody has published a fast way for today's computers. Not the same as proved.", s: "what-hard-means" },
    { k: "Reduction", d: "Whoever breaks the lock could also solve a famous hard problem.", s: "what-hard-means" },
  ] },
  { name: "Merkle's puzzles", page: "CS 24", leaves: [
    { k: "The trick", d: "Make many weak puzzles; the other side solves one and says the label inside.", s: "the-puzzle-trick" },
    { k: "Real hashes", d: "Solve SHA-256 puzzles yourself, then watch Eve try.", s: "try-it-with-real-hashes" },
    { k: "The square", d: "Double your work and Eve's goes up four times.", s: "how-big-is-the-head-start" },
    { k: "The ceiling", d: "With a hash function alone, nobody can beat the square.", s: "could-anyone-do-better" },
    { k: "Quantum Eve", d: "Quantum search wipes out the head start; a new puzzle wins it back.", s: "what-the-notes-add", f: ["eve-with-a-quantum-computer"] },
    { k: "A rejected idea", d: "Turned down in class, then almost three years at a journal.", s: "who-is-who", f: ["the-class-project"] },
  ] },
  { name: "The missing trapdoor", page: "CS 25", leaves: [
    { k: "Trapdoor", d: "Your secret shortcut. In RSA it is the two primes behind the public number.", s: "rsa-is-built-around-its-shortcut" },
    { k: "Random places", d: "Five secret bits from random places, mixed into one. Nobody knows a quick way back.", s: "a-problem-with-no-shortcut-inside" },
    { k: "Key in a program", d: "A scrambled program with your secret key inside serves as the public key.", s: "put-the-shortcut-into-a-program" },
    { k: "Obfuscation", d: "Same answers, but nobody can tell how the program is written.", s: "put-the-shortcut-into-a-program", f: ["how-it-works", "technical-detail"] },
    { k: "Weak is enough", d: "The scrambler only has to beat the table of all answers by a little.", s: "the-scrambler-may-be-very-weak" },
    { k: "One hidden path", d: "Give away every key beside a path, and one ending still stays secret.", s: "hide-one-path-at-a-time" },
    { k: "The rule of 1989", d: "It covers sealed boxes. These proofs look inside the box.", s: "what-the-notes-add", f: ["was-this-not-proved-impossible"] },
  ] },
  { name: "Scrambled codes", page: "CS 26", leaves: [
    { k: "Either order", d: "Diffie-Hellman needs two secret steps that give the same result, whichever comes first.", s: "diffie-hellman-needs-steps-that-can-swap-places" },
    { k: "Code equivalence", d: "Find how the columns of a code were shuffled and multiplied. Believed hard for long codes.", s: "shuffle-a-code-then-try-to-find-the-shuffle" },
    { k: "Staircase", d: "Random at the top, a column of zeros at the bottom: hidden above, public below.", s: "pass-the-code-back-and-forth" },
    { k: "Relay", d: "Send the answer back, shuffled again: wrong guesses sink and right ones rise.", s: "pass-the-code-back-and-forth", f: ["how-it-works"] },
    { k: "Who chose it", d: "The secret of eKEX: which of the two picked the last number.", s: "who-chose-the-number" },
    { k: "321 GB", d: "One eKEX session, against about 2 kB for ML-KEM.", s: "321-gigabytes-for-one-key" },
    { k: "Telling is finding", d: "Note 46: a test for shuffled copies would find the shuffle itself.", s: "what-the-notes-add", f: ["telling-is-as-hard-as-finding"] },
  ] },
  { name: "Nothing assumed", page: "CS 27", leaves: [
    { k: "Four corners", d: "Shared key or strangers, guess or proof: see which locks stand if the guesses are wrong.", s: "almost-every-lock-rests-on-a-guess" },
    { k: "P against NP", d: "Why nobody can prove today that the locks of the web are safe.", s: "almost-every-lock-rests-on-a-guess", f: ["how-it-works"] },
    { k: "Merkle's table", d: "Alice and Bob compute a few cells, and Eve has to search for theirs.", s: "merkle-s-table-you-need-a-little-eve-a-lot" },
    { k: "Steering words", d: "A circuit cannot jump to a word. It has to steer it there through switches.", s: "a-chip-has-to-steer-every-word" },
    { k: "Six out of eight", d: "Guess a majority without paying for the last bit, and see where you get stuck.", s: "why-eve-finds-no-shortcut" },
    { k: "Eve's walk", d: "If your work is one centimeter, how far does Eve have to go?", s: "how-big-is-the-head-start" },
    { k: "Proof, not product", d: "What the note proves, and why nobody should use its scheme.", s: "what-the-note-adds" },
  ] },
  { name: "Equations with mistakes", page: "CS 28", leaves: [
    { k: "Wrong clues", d: "Each wrong clue roughly doubles the guessing. Try it with real elimination.", s: "a-few-wrong-clues-make-an-easy-puzzle-hard" },
    { k: "Bits and clocks", d: "LPN has a few wrong bits; LWE nudges most answers on a clock.", s: "rare-mistakes-and-small-mistakes" },
    { k: "Noisy shared bits", d: "Both sides combine published sums; the flips make almost a third of the bits differ.", s: "how-mistakes-become-a-shared-key" },
    { k: "1.29 MB", d: "No pattern and a wide margin: about 190 times the bytes of HQC.", s: "the-price-of-the-plain-problem" },
    { k: "Big numbers, small value", d: "A sum with weights 2 and 4 whose answer is always 0 or 1.", s: "a-bridge-from-bits-to-numbers" },
    { k: "Proved, if", d: "If decoding is hard enough and the hash is ideal, ordinary attacks hardly beat an AES-128 key search.", s: "what-the-notes-add", f: ["shannonkem-the-plain-problem"] },
    { k: "Prange's two papers", d: "First to study cyclic codes, then the guess and check of 1962.", s: "who-is-who", f: ["one-name-on-both-sides"] },
  ] },
  { name: "Which designs break", page: "CS 29", leaves: [
    { k: "The disguise", d: "Rainbow hid an easy set of equations. Look for such a weak spot yourself.", s: "a-disguise-and-what-is-under-it" },
    { k: "The hint", d: "SIKE published two extra points beside its key, and they gave the key away.", s: "a-disguise-and-what-is-under-it", f: ["sike-undone-by-a-hint"] },
    { k: "37 of 65, 4 of 60", d: "How the special and the generic entries of three competitions fared.", s: "counting-125-entries" },
    { k: "Hindsight", d: "The two AI models that sorted the entries knew them. It takes 24 wrong labels to hide the gap.", s: "could-the-judges-have-been-swayed" },
    { k: "Two handfuls", d: "The secret errors of both sides must miss each other, and that takes room.", s: "what-plain-costs-two-handfuls-that-must-miss" },
    { k: "About 150 kB", d: "Enough errors, enough room and enough repeats: three demands that multiply.", s: "why-plain-stays-big" },
  ] },
  { name: "Inside SHA-3", page: "CS 30", leaves: [
    { k: "The sponge", d: "Soak up the message, stir, squeeze out the hash.", s: "soak-stir-squeeze" },
    { k: "The inner part", d: "512 of the 1,600 bits, which no block touches and no hash shows.", s: "the-part-no-one-can-reach" },
    { k: "The price of 2⁸⁵", d: "The fast quantum search for collisions stores as many hashes as it works out.", s: "quantum-speed-costs-memory" },
    { k: "Two rooms", d: "How many stirs until you can tell a sponge from a perfect hash?", s: "two-rooms-you-cannot-tell-apart" },
    { k: "Notes that vanish", d: "A helper in the proof must forget what a quantum visitor takes back.", s: "the-helper-has-to-forget" },
    { k: "The quarrel of 2013", d: "Why SHA3-256 kept its 512 inner bits.", s: "who-is-who", f: ["the-quarrel-over-the-hidden-part"] },
  ] },
  { name: "Rounds of a cipher", page: "CS 31", leaves: [
    { k: "Split, stir, swap", d: "Feistel's trick can always be run backwards, whatever the round function.", s: "split-stir-swap" },
    { k: "Secret parts since 1988", d: "With secret round functions, three or four rounds look random.", s: "split-stir-swap", f: ["how-it-works", "technical-detail"] },
    { k: "Five rounds caught", d: "Public round functions let an attacker start in the middle.", s: "public-parts-five-rounds-give-themselves-away" },
    { k: "One round more", d: "Questions in superposition break the classic round counts. One round more repairs them.", s: "quantum-questions-need-one-round-more" },
    { k: "Two rounds, 16 bytes", d: "One flipped bit reaches every byte of AES after two rounds.", s: "aes-reaches-every-byte-in-two-rounds" },
    { k: "1,401 for three", d: "Rounds that a proof needs for three inputs, in a model of AES. It says nothing against the 10 rounds of real AES.", s: "looking-random-three-inputs-at-a-time" },
    { k: "From Demon to DES", d: "How Lucifer got its name and became the standard of 1977.", s: "who-is-who", f: ["from-demonstration-to-des"] },
  ] },
  { name: "Splitting a secret", page: "CS 32", leaves: [
    { k: "A curve hides a number", d: "Any three of six friends rebuild the secret, and any two learn nothing.", s: "a-curve-that-hides-a-number" },
    { k: "Cards, shares, signing", d: "HSM cards unlock a whole key, shares rebuild one, threshold signing never has one.", s: "three-things-that-look-alike" },
    { k: "A leak in every share", d: "One yes-or-no answer about each share: exact in bytes, vague on a prime clock.", s: "what-if-every-share-leaks-a-little" },
    { k: "Why the leak fades", d: "Every rough hint cuts the lead to a little under 64% of what it was.", s: "why-the-leak-fades-on-a-clock" },
    { k: "Rules that are lists", d: "If only certain groups may open the secret, shares can get long.", s: "when-the-rule-is-a-list" },
    { k: "Note 96 and note 118", d: "What the two notes claim, how the proofs work and what they do not say.", s: "what-the-notes-add" },
    { k: "Eleven scientists", d: "The puzzle with 462 padlocks at the start of Shamir's paper.", s: "who-is-who", f: ["eleven-scientists-and-a-cabinet"] },
  ] },
  { name: "What quantum can do", page: "CS 33", leaves: [
    { k: "Not all at once", d: "Reading a superposition gives one answer, picked by chance.", s: "it-does-not-try-every-answer-at-once" },
    { k: "Grover's search", d: "Makes the right box likelier with every look-up. Look too often and the chance falls again.", s: "it-does-not-try-every-answer-at-once", f: ["how-it-works"] },
    { k: "The hidden repeat", d: "A list that repeats gives away the two primes behind an RSA key.", s: "where-the-gain-is-huge-a-hidden-repeat" },
    { k: "What survives", d: "RSA and elliptic curves fall. AES and SHA-256 stay.", s: "what-that-means-for-your-keys" },
    { k: "The ceiling", d: "On typical data, a yes-or-no question cannot save an enormous number of look-ups.", s: "on-typical-data-the-gain-has-a-ceiling" },
    { k: "Rounds that vote", d: "How one note shows that public rounds hardly help a quantum attacker.", s: "what-the-notes-add", f: ["on-a-textbook-cipher-grover-s-search-is-nearly-the-best-attack"] },
    { k: "A rejected paper", d: "The committee said no to Simon's idea. Shor had argued for it, and remembered.", s: "who-is-who", f: ["the-paper-that-was-turned-down"] },
  ] },
  { name: "The replacements", page: "CS 34", leaves: [
    { k: "Bytes against time", d: "The new keys cost many more bytes. With fast programs they need no more computing than an elliptic curve.", s: "the-price-is-in-the-bytes" },
    { k: "The cautious cousin", d: "FrodoKEM leaves out the pattern that keeps ML-KEM small, in case somebody finds a practical way to exploit it.", s: "the-price-is-in-the-bytes" },
    { k: "Thrown away", d: "An ML-DSA signer throws most attempts away, because their results would say something about the private key.", s: "a-signer-that-throws-most-attempts-away" },
    { k: "No empty seat", d: "Fast code lets the short SHA-3 jobs ride along with the long fingerprint.", s: "fast-code-fills-every-seat" },
    { k: "The reach of a proof", d: "It stops wrong instructions and leaking jumps, but not a misread standard.", s: "what-a-proof-can-rule-out-and-what-it-cannot" },
    { k: "Forging the real program", d: "Note 7 ties the finished program itself to the hard problems behind ML-DSA.", s: "what-the-notes-add", f: ["a-security-proof-for-the-finished-bytes"] },
    { k: "Two crystals and a ring", d: "Kyber, dilithium and Frodo: names from Star Wars, Star Trek and a novel.", s: "who-is-who", f: ["two-crystals-and-a-ring"] },
  ] },
  { name: "Bitcoin's new locks", page: "CS 35", leaves: [
    { k: "Two doors", d: "One fingerprint on the ledger, and two ways to open the coin.", s: "a-safe-with-two-doors" },
    { k: "Heavy backup", d: "A signature made from hashes can be 90 times the size of today's.", s: "the-backup-door-is-heavy" },
    { k: "Keeping count", d: "Use a one-time key twice, and your browser forges a signature.", s: "a-small-signature-needs-a-signer-that-counts" },
    { k: "Closing the doors", d: "One new rule could shut the everyday doors and leave the backups open.", s: "closing-the-everyday-doors" },
    { k: "Shared coins", d: "Alice needs an exit that Bob has signed for the backup door too.", s: "two-people-need-more-than-a-backup-door" },
    { k: "Cover condition", d: "Whatever you rely on must also work through the backup door, alone.", s: "what-the-note-adds" },
    { k: "Waystone", d: "Ten days later came a revised proposal, with no alarm and no closing built in.", s: "who-is-who", f: ["ten-days-then-a-new-name"] },
  ] },
  { name: "Zcash privacy", page: "CS 36", leaves: [
    { k: "The hidden page", d: "One ledger, three readers: a mark, two envelopes and a proof, and no amounts.", s: "a-ledger-that-everyone-checks-and-no-outsider-can-read" },
    { k: "Envelopes that add", d: "On a real tiny curve, 5 = 3 + 2 can be checked without opening an envelope.", s: "envelopes-that-add-up" },
    { k: "Below zero", d: "8 and −3 make 5 as well. A proof has to rule that out.", s: "the-sum-is-not-enough" },
    { k: "A hole in the proof", d: "Found in 2026: one missing step could have let a coin be spent again, unseen.", s: "the-sum-is-not-enough", f: ["how-it-works", "a-hole-in-the-proof-found-in-2026"] },
    { k: "Open it as anything", d: "Find the link between two points, and an envelope opens as any amount.", s: "what-a-quantum-computer-could-open" },
    { k: "Rows that grow", d: "Lattice envelopes add a few times. Hashes do not add at all.", s: "lattices-add-a-few-times-hashes-not-at-all" },
    { k: "The proof takes over", d: "Twelve experimental ledgers check the sum inside the proof.", s: "what-the-note-adds" },
    { k: "Nobody keeps the key", d: "A key ceremony of 2016 whose aim was that no one could keep the secret.", s: "who-is-who", f: ["a-key-ceremony-where-nobody-keeps-the-key"] },
  ] },
  { name: "Many signers", page: "CS 37", leaves: [
    { k: "A key that stays split", d: "Any 17 of 25 people sign together, and no place ever needs the whole key.", s: "a-signature-that-no-one-can-make-alone" },
    { k: "What must not get out", d: "The answers an ML-DSA signer throws away show where the secret is.", s: "what-an-ml-dsa-signer-must-not-show" },
    { k: "Four ways, four prices", d: "Skip the test, split it, hide it or open it: from kilobytes to megabytes.", s: "four-ways-around-the-test" },
    { k: "All boxes but one", d: "FAEST masks an AES key with random bytes and opens all of them but one.", s: "faest-open-every-box-but-one" },
    { k: "Prepared signatures", d: "With a small change to FAEST a group does the long work before the message.", s: "do-the-work-before-the-message-arrives" },
    { k: "Note 1 and note 6", d: "A map with 35 designs, a change to FAEST, and what neither of them says.", s: "what-the-notes-add" },
    { k: "A split root key, 1997", d: "The root CA of a card payment plan signed with several hardware tokens.", s: "who-is-who", f: ["a-root-ca-with-a-split-key"] },
  ] },
  { name: "Passwords and lotteries", page: "CS 38", leaves: [
    { k: "Guessing at home", d: "A stolen password file has no counter. A server does.", s: "a-stolen-password-file-has-no-counter" },
    { k: "Blinding", d: "A server uses its key on your password without seeing it.", s: "a-server-can-help-without-learning-the-password" },
    { k: "Many servers", d: "Enough of them give your key back. A few bad ones cannot guess at home.", s: "several-servers-and-no-single-one-has-to-be-trusted" },
    { k: "One round trip or two", d: "With hashes alone, one trip works only if the servers needed are more than twice the bad ones.", s: "several-servers-and-no-single-one-has-to-be-trusted", f: ["how-it-works"] },
    { k: "Provable lottery", d: "One number per draw. You cannot choose it, and anyone can check it.", s: "a-lottery-number-that-nobody-can-choose" },
    { k: "Name tags", d: "The same name on one site, another on every other.", s: "the-same-tool-gives-out-pseudonyms" },
    { k: "The price in bytes", d: "Leaving elliptic curves costs almost nothing or a lot. It depends on the job.", s: "what-it-costs-to-leave-elliptic-curves" },
  ] },
  { name: "Why hard is hard", page: "CS 39", leaves: [
    { k: "Lower bound", d: "A proof that fewer gates will not do, whatever circuit you build.", s: "how-few-gates-are-enough" },
    { k: "Mostly hay", d: "Almost every question needs a huge circuit. A count shows it, and names none.", s: "almost-every-question-is-hard" },
    { k: "The record book", d: "From 2 gates per input bit in 1974 to 3.1 in 2022, and past every fixed number in 2026.", s: "half-a-century-for-one-more-gate" },
    { k: "Ciphers in the way", d: "If good ciphers exist, the most natural kind of hardness proof cannot get far.", s: "half-a-century-for-one-more-gate", f: ["good-ciphers-stand-in-the-way"] },
    { k: "Steer or mix", d: "Two pictures cross a wire that has room for one. A circuit may use such tricks.", s: "steer-the-words-or-mix-them" },
    { k: "A very deep root", d: "The bound climbs past every fixed number, but far too slowly for anyone to notice.", s: "more-than-any-fixed-number" },
    { k: "Not P against NP", d: "The job is an easy one, so this bound cannot settle the famous question.", s: "more-than-any-fixed-number", f: ["what-about-p-against-np"] },
  ] },
  { name: "No program can answer", page: "CS 40", leaves: [
    { k: "The contrary program", d: "Ask any checker, then do the opposite: why no checker is always right.", s: "one-program-beats-every-checker" },
    { k: "Grids to zero", d: "Press real 2 × 2 grids and try to reach all zeros.", s: "a-program-can-hide-in-a-multiplication" },
    { k: "Vanishing rules", d: "Two rules for one letter: when everything vanishes, and when one is left over.", s: "rules-that-wipe-out-everything" },
    { k: "Count the corners", d: "Corners minus edges plus triangles tells a ball from a donut.", s: "is-this-shape-a-sphere" },
    { k: "The last gaps", d: "Where programs stop being able to answer, before 2026 and now.", s: "where-the-border-runs" },
    { k: "Hard is not impossible", d: "A faster machine can settle a hard question, but never every case of an undecidable one.", s: "in-plain-english", f: ["new-to-this-four-words-you-need", "where-the-hub-explains-the-rest", "edge-case-hard-is-not-impossible"] },
    { k: "Father and son", d: "Pyotr Novikov settled a question about rules, Sergei Novikov one about spheres.", s: "who-is-who", f: ["father-and-son"] },
  ] },
  { name: "Checked by computer", page: "CS 41", leaves: [
    { k: "The rare slip", d: "One wrong carry in 37 billion billion additions. Random tests will not meet it.", s: "some-mistakes-hide-from-a-million-tests" },
    { k: "The core of Lean", d: "A small program that accepts a proof only if every step follows.", s: "a-checker-that-trusts-nobody" },
    { k: "Three axioms", d: "The basic rules that Lean takes on trust.", s: "a-checker-that-trusts-nobody", f: ["how-it-works", "technical-detail"] },
    { k: "Empty claims", d: "A correct proof can show something that is of no use to anybody.", s: "what-a-person-still-has-to-read" },
    { k: "The Wi-Fi proof", d: "The proof was right, and the attack worked. The claim had left something out.", s: "what-a-person-still-has-to-read", f: ["a-proof-that-was-right-and-an-attack-that-worked"] },
    { k: "From text to chip", d: "Proofs go down to a description of the processor, and no further.", s: "from-the-program-text-to-the-chip" },
    { k: "Testing the tests", d: "Plant a mistake on purpose and see whether the tests notice it.", s: "where-only-tests-can-help" },
  ] },
];

/** Link to the part of lesson i + 1 that explains a keyword: its section, with the fold opened when it sits inside one. */
export const leafHref = (i: number, l: Leaf) => `#/lesson/${i + 1}` + (l.s ? `?s=${l.s}` + (l.f && l.f.length ? `&f=${l.f.join(",")}` : "") : "");

/** One lesson as an item of the Mind map or the Notes map: its keywords, each a link to the part that explains it. */
function lessonItem(n: number, know: LessonKnow[] | null): MapItem {
  const l = LESSONS[n - 1], b = BRANCHES[n - 1], tag = lessonTag(n), short = isNote(n) ? l.short : b.name;
  return {
    id: isNote(n) ? `note-${noteNo(n)}` : `cs-${n}`,
    label: isNote(n) ? `${noteNo(n)}. ${short}` : `${b.page} · ${short}`,
    name: `${tag} · ${short}`,
    hint: `${tag} · ${short}. Click a keyword to open the lesson at that part, or the lesson's name to open it at the top.`,
    level: l.level || "all", href: lessonHref(n - 1), open: `Open ${tag} lesson →`, enter: "open lesson ›",
    more: { label: "Lesson map", href: lessonHref(n - 1) + "?map=1" },   // every lesson on these maps has one (lessonmap.tsx)
    words: b.leaves.map((f, k) => ({ label: f.k, text: f.d, href: leafHref(n - 1, f), know: know ? know[n - 1].leaves[k] : undefined })),
    know: know ? know[n - 1].lesson : undefined,
  };
}
/** The branches of a map whose items are lessons: one per stage. */
export const stageBranches = (stages: typeof STAGES, know: LessonKnow[] | null): MapBranch[] => stages.map(st => ({
  id: st.key, name: st.name, ask: st.ask, title: `Stage ${st.n} · ${st.name}`, holds: `${st.lessons.length} lesson${st.lessons.length === 1 ? "" : "s"}`, back: `Back to stage ${st.n}`,
  hint: `Stage ${st.n} · ${st.name}. Click a lesson to see each of its keywords explained.`,
  items: st.lessons.map(n => lessonItem(n, know)),
}));
/** The line above the full map, in the wide layout and in the column. */
export const STAGE_START = {
  wide: "Start at the center and follow the stage numbers clockwise from the top right. Click a stage to open it.",
  tall: "Follow the stage numbers down. Click a stage to open it.",
};
export const LESSON_KNOW_NOTE = "The numbers above count keywords. Open a stage to see each one in the color of your answers on its part of the lesson. The bar on a lesson shows all of its questions: right answers first, then missed ones. A question counts as right once you have answered it and it is not in your missed deck.";

export default function MindMap({ boot, questions, start }: { boot: Boot; questions: QBank | null; start: (c: QuizConfig) => void }) {
  const t = useGrokTheme();
  const nav = useNav();
  const colors = useMapColors(boot);
  const know = useMemo(() => { if (!questions) return null; const r = resultsOf(boot); return knowledge(BRANCHES, questions.questions, r.stats, [...r.deck]); }, [questions, boot]);
  const branches = useMemo(() => stageBranches(STAGES, know), [know]);
  const knowing = colors.mode === "know";
  return (
    <Page title="Cryptographic Services Mind Map · the whole field at a glance" width="wide" summary="Eight numbered branches hold the 20 lessons in study order. Click a branch to see its lessons and their keywords, then click a lesson to see each keyword explained. A text outline of every branch is below the map.">
      <Section>
        <BuzanMap id="mind-map" label="Mind map: eight study stages around Cryptographic Services" center={["Cryptographic", "Services"]} sub="PKI · keys · certificates" branches={branches} rightN={4}
          below={{ id: `cs-${GLOSSARY_N}`, label: `${BRANCHES[GLOSSARY_N - 1].page} · Glossary`, href: lessonHref(GLOSSARY_N - 1), aria: "Open the acronym glossary, CS 20" }}
          start={STAGE_START} colors={colors} knowNote={LESSON_KNOW_NOTE} everywhere="all lessons" boot={boot} questions={questions} startQuiz={start} />
        <Text>Reading tip: for each lesson, say its keywords out loud and recall the detail behind each one before you open it.</Text>
      </Section>

      {STAGES.map(st => (
        <Section key={st.key} heading={`Stage ${st.n} · ${st.name}`} caption={`${st.ask} ${st.blurb}`} collapsible defaultOpen={false}>
          {st.lessons.map(n => {
            const b = BRANCHES[n - 1]; const lv = LESSONS[n - 1].level;
            return (
              <div key={n} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", ...t.font.heading3, fontWeight: 600, color: t.text.primary }}>
                  <span>{`${b.page} · ${b.name}`}</span>{lv && <span className="lv-chip" data-level={lv}>{LEVEL_INFO[lv].name}</span>}
                </div>
                <Rows rows={b.leaves.map((l, k) => { const kk = knowing && know ? know[n - 1].leaves[k] : null; return { title: l.k, detail: l.d, meta: kk ? knowText(kk) : undefined }; })} />
                <div style={{ marginTop: 4, marginBottom: 8, display: "flex", gap: 8, flexWrap: "wrap" }}><Button label={`Open ${b.page} lesson →`} variant="quiet" onClick={() => nav.go(lessonHref(n - 1))} /><Button label={`${b.page} lesson map`} variant="quiet" onClick={() => nav.go(lessonHref(n - 1) + "?map=1")} /></div>
              </div>
            );
          })}
        </Section>
      ))}
      <Section heading={`${BRANCHES[GLOSSARY_N - 1].name} · ${BRANCHES[GLOSSARY_N - 1].page}`} caption="A reference list under Mind map in the side menu; it is not a stage." collapsible defaultOpen={false}>
        <Rows rows={BRANCHES[GLOSSARY_N - 1].leaves.map(l => ({ title: l.k, detail: l.d }))} />
        <div style={{ marginTop: 8 }}><Button label={`Open ${BRANCHES[GLOSSARY_N - 1].page} lesson →`} variant="quiet" onClick={() => nav.go(lessonHref(GLOSSARY_N - 1))} /></div>
      </Section>
      <Section heading="Study pages" collapsible defaultOpen={false}>
        <LinkCards links={PAGE_LINKS.map(p => ({ title: p.title, href: PG + p.id }))} />
      </Section>
    </Page>
  );
}
