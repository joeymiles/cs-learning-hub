// Ported from the Grok Page source (mindmap) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Button, Select, Segmented, Rows, LinkCards, useGrokTheme, useNav, useState, useEffect, useRef, useMemo } from "../kit";
import type { KeyboardEvent, MouseEvent } from "../kit";
import { STAGES, LESSONS, LEVEL_INFO, LEVEL_KEYS, GLOSSARY_N } from "../shell/registry";
import { knowledge, gapIds, knowText, KNOW_INFO, KNOW_ORDER } from "../shell/know";
import type { KnowState } from "../shell/know";
import { shuffle, runOrder } from "../shell/shuffle";
import { apiPost } from "../shell/api";
import { cameByHistory, entryNote, noteOnEntry } from "../shell/nav";
import type { Boot } from "../shell/main";
import type { QBank, QuizConfig } from "../shell/quiz";

// CS Learning Hub: BRANCHES[i] holds the keywords of lesson i + 1. The map has three zoom steps: the whole field (eight
// study stages), one stage (its lessons and their keywords), and one lesson (each keyword explained, with "Open lesson").
// All three are one drawing seen through a moving camera; see the geometry note below.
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

/* ---------------- geometry: one coordinate system for all three zoom steps ----------------
   The centre connects to the eight study stages (STAGES in shell/registry.ts, the one place that groups lessons).
   Stages 1-4 run down the right side and stages 5-8 run up the left side, so the numbers read clockwise from the
   top right. Each stage block lists its lessons in study order, coloured by the lesson's level.

   Opening a stage does not swap to another drawing. The camera (the SVG viewBox) glides to that stage while its
   lessons spread apart and their keywords fan out. Opening a lesson moves the camera again while that lesson's
   keywords spread and their one-line meanings fade in. Every step is the same picture in motion, so nothing jumps
   or flips sides. The drawing is sized once to the room the window has below the controls, and every camera uses that
   same shape, so the drawing never changes size on the page while it moves. */
const W = 2400, CX = 1200, TOP = 60, BW = 700, PILL_H = 108, L_H = 78, L_STEP = 96, L_GAP = 26, B_GAP = 64, RIGHT_N = 4;
// KS / KS_F: keyword spacing in the stage view / the lesson view. KW / DW: room kept for a keyword / a meaning.
const KS = 44, KS_F = 112, ROW_PAD = 44, KGAP = 120, KW = 470, DW = 900, CAM_W = 1900;
const blockH = (n: number) => PILL_H + L_GAP + (n - 1) * L_STEP + L_H;
type Block = { s: number; x: number; y: number; h: number; dir: 1 | -1 };
function layoutAll(): { list: Block[]; H: number; CY: number } {
  const right = STAGES.slice(0, RIGHT_N).map((_, k) => k);
  const left = STAGES.slice(RIGHT_N).map((_, k) => STAGES.length - 1 - k);
  const colH = (ids: number[]) => ids.reduce((a, s) => a + blockH(STAGES[s].lessons.length), 0) + Math.max(0, ids.length - 1) * B_GAP;
  const hMax = Math.max(colH(right), colH(left));
  const place = (ids: number[], x: number, dir: 1 | -1): Block[] => {
    let y = TOP + (hMax - colH(ids)) / 2;
    return ids.map(s => { const h = blockH(STAGES[s].lessons.length); const b: Block = { s, x, y, h, dir }; y += h + B_GAP; return b; });
  };
  const list = [...place(right, CX + 370, 1), ...place(left, CX - 370 - BW, -1)].sort((a, b) => a.s - b.s);
  return { list, H: TOP + hMax + 60, CY: TOP + hMax / 2 };
}
const MAP = layoutAll();
const MAP_ASPECT = W / MAP.H;
const stageIndexOf = (i: number) => STAGES.findIndex(st => st.lessons.includes(i + 1));
const leavesOf = (n: number) => BRANCHES[n - 1].leaves;
const rowH = (n: number) => Math.max(L_STEP, leavesOf(n).length * KS + ROW_PAD);
/** Top of lesson j's pill in block b when the stage is `o` open (0 = as on the full map, 1 = spread out with room for keywords). */
function pillY(b: Block, j: number, o: number): number {
  const ls = STAGES[b.s].lessons;
  const closed = b.y + PILL_H + L_GAP + j * L_STEP;
  let top = b.y + PILL_H + L_GAP;
  for (let i = 0; i < j; i++) top += rowH(ls[i]);
  const open = top + (rowH(ls[j]) - L_H) / 2;
  return closed + (open - closed) * o;
}
type Box = [number, number, number, number];
/** The smallest camera of shape `asp` (width / height) that shows the given area, never closer than `minW` wide. */
function fit(x0: number, y0: number, x1: number, y1: number, asp: number, minW = CAM_W): Box {
  const w = Math.max(minW, x1 - x0, (y1 - y0) * asp), h = w / asp;
  return [(x0 + x1) / 2 - w / 2, (y0 + y1) / 2 - h / 2, w, h];
}
const fullBox = (asp: number): Box => fit(0, 0, W, MAP.H, asp, 0);
function stageBox(b: Block, asp: number): Box {
  const bottom = b.y + PILL_H + L_GAP + STAGES[b.s].lessons.reduce((a, n) => a + rowH(n), 0);
  return b.dir > 0 ? fit(b.x - 110, b.y - 70, b.x + BW + KGAP + KW + 60, bottom + 70, asp) : fit(b.x - KGAP - KW - 60, b.y - 70, b.x + BW + 110, bottom + 70, asp);
}
function lessonBox(b: Block, j: number, asp: number): Box {
  const n = STAGES[b.s].lessons[j];
  const cy = pillY(b, j, 1) + L_H / 2, half = ((leavesOf(n).length - 1) / 2) * KS_F + 90;
  return b.dir > 0 ? fit(b.x - 60, cy - half, b.x + BW + KGAP + DW + 60, cy + half, asp) : fit(b.x - KGAP - DW - 60, cy - half, b.x + BW + 60, cy + half, asp);
}
const mix = (p: Box, q: Box, k: number): Box => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k, p[3] + (q[3] - p[3]) * k];
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const remap = (x: number, lo: number, hi: number) => clamp01((x - lo) / (hi - lo));
const smooth = (x: number) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
const ease = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);                                                  // ease-out: the first growth
const easeIO = (x: number) => { const k = clamp01(x); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };  // ease-in-out: camera moves
const onKey = (fn: () => void) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); fn(); } };

// The stage and lesson that are open are kept with the history entry of this visit to the map (noteOnEntry in
// shell/nav.tsx). Following a keyword link and pressing Back returns to that view, on that entry and on no other;
// cameByHistory tells a real Back from a click. Opening the map from the menu always starts at the full map. The
// menu's Mind map entry sends MAP_HOME when it is clicked while the map is on screen: with a stage or a lesson open, the
// map goes back to the full map and takes the event; at the full map it leaves the event alone, and the menu then folds
// its own list.
type MapView = { stage: number; lesson: number | null };
function viewOfEntry(): MapView | null {
  const m = entryNote("map") as { stage?: unknown; lesson?: unknown } | null | undefined;
  if (!m || typeof m.stage !== "number" || !STAGES[m.stage]) return null;
  const lesson = typeof m.lesson === "number" && STAGES[m.stage].lessons.includes(m.lesson + 1) ? m.lesson : null;
  return { stage: m.stage, lesson };
}
export const MAP_HOME = "cslh-map-home";

const GAP_QUIZ = 10;   // questions in one "quiz my gaps" run
// The colouring the reader last chose in this run of the app. The map is built again on every visit, and the saved
// setting it starts from is only read again after a restart or a finished quiz, so the choice is kept here as well.
let LAST_MODE: "level" | "know" | null = null;
const KNOW_TEXT: Record<KnowState, "success" | "accent" | "danger" | "secondary"> = { known: "success", partly: "accent", missed: "danger", new: "secondary", none: "secondary" };

export default function MindMap({ boot, questions, start }: { boot?: Boot; questions?: QBank | null; start?: (c: QuizConfig) => void } = {}) {
  const t = useGrokTheme();
  const nav = useNav();
  // "What I know" colours each keyword by the reader's own quiz results instead of by the lesson's level. The choice is
  // remembered. Nothing new is stored for it: it reads the quiz statistics and the missed deck the app already keeps.
  const [mode, setModeState] = useState<"level" | "know">(LAST_MODE || (boot && boot.settings.mapMode === "know" ? "know" : "level"));
  const setMode = (m: "level" | "know") => { LAST_MODE = m; setModeState(m); apiPost("/api/settings", { mapMode: m }).catch(() => {}); };
  const stats = (boot && boot.stats) || {};
  const deckIds: string[] = ((boot && boot.deck && boot.deck.items) || []).map((d: { qid: string }) => d.qid);
  const know = useMemo(() => (questions ? knowledge(BRANCHES, questions.questions, stats, deckIds) : null), [questions, boot]);
  const knowing = mode === "know" && !!know;
  const back = useRef(cameByHistory() ? viewOfEntry() : null).current;
  const [g, setG] = useState(back ? 1 : 0);  // growth of the full map on first paint
  // Where the camera is. `a` is how far a stage is open and `b` how far a lesson is open, both as plain 0..1 time;
  // each moving part applies its own easing to them when it is drawn.
  const view = useRef({ stage: back ? back.stage : null as number | null, lesson: back ? back.lesson : null as number | null, a: back ? 1 : 0, b: back && back.lesson !== null ? 1 : 0 });
  // Where the current move is heading. The "Zoom to" box shows this, not the half-way state of the camera.
  const dest = useRef(back ? (back.lesson !== null ? `l:${back.lesson}` : `s:${back.stage}`) : "all");
  const [, repaint] = useState(0);
  const token = useRef(0);                  // a newer move cancels the one in flight
  const growRaf = useRef(0);
  const still = useRef(false);              // the reader asked the system for reduced motion: jump, do not animate
  const top = useRef<HTMLDivElement>(null);
  const frame = useRef<SVGSVGElement>(null);
  // Size of the drawing on the page: as wide as the column, and as tall as the window allows below the controls (never
  // taller than the full map needs at that width, and never so short that the full map's lesson names become unreadable).
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const measure = () => {
      const el = top.current, svg = frame.current;
      if (!el || !svg) return;
      const sc = el.closest<HTMLElement>(".main, .drawer-body");
      const area = sc ? sc.getBoundingClientRect() : { top: 0, bottom: window.innerHeight };
      const w = svg.getBoundingClientRect().width;
      if (w < 10) return;
      const above = svg.getBoundingClientRect().top - el.getBoundingClientRect().top;   // controls, legend and caption
      const areaH = area.bottom - area.top;
      const room = areaH - 16 - above - 12;
      // Aim for 700 px so the full map's lesson names stay readable, but never more than the scrolling area itself.
      const h = Math.round(Math.min(w / MAP_ASPECT, Math.max(Math.min(700, areaH - 8), room)));
      setBox(b => (b && Math.abs(b.w - w) < 1 && b.h === h ? b : { w, h }));
    };
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [knowing]);     // the "what I know" note adds a line above the drawing, so the room below it is measured again
  const asp = box ? box.w / box.h : MAP_ASPECT;

  useEffect(() => {
    still.current = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (still.current || back) setG(1);
    else {
      const s = performance.now();
      const tick = (n: number) => { const p = Math.min(1, Math.max(0, n - s) / 2600); setG(p); if (p < 1) growRaf.current = requestAnimationFrame(tick); };
      growRaf.current = requestAnimationFrame(tick);
    }
    return () => { cancelAnimationFrame(growRaf.current); token.current++; };
  }, []);

  // Move `a` or `b` toward a target at a steady pace. Resolves false when a newer move took over.
  const tween = (key: "a" | "b", to: number, ms: number, my: number) => new Promise<boolean>(resolve => {
    const from = view.current[key];
    const dur = still.current ? 0 : ms * Math.abs(to - from);
    if (dur <= 0) { view.current[key] = to; repaint(x => x + 1); resolve(token.current === my); return; }
    const s = performance.now();
    const tick = (n: number) => {
      if (token.current !== my) { resolve(false); return; }
      const p = Math.min(1, Math.max(0, n - s) / dur);
      view.current[key] = from + (to - from) * p;
      repaint(x => x + 1);
      if (p < 1) requestAnimationFrame(tick); else resolve(true);
    };
    requestAnimationFrame(tick);
  });

  // Scroll the page so the whole drawing is in view, but only when it is not already. On a tall window the controls go
  // to the top of the scrolling area with the drawing below them. On a short window the two do not fit together, so the
  // drawing itself goes to the top; the stage name inside the drawing then serves as the way back.
  const glide = (my: number) => new Promise<void>(resolve => {
    const el = top.current, r = frame.current?.getBoundingClientRect();
    const sc = el?.closest<HTMLElement>(".main, .drawer-body") || (document.scrollingElement as HTMLElement | null);
    if (!el || !r || !sc) { resolve(); return; }
    const box = sc === document.scrollingElement ? { top: 0, bottom: window.innerHeight } : sc.getBoundingClientRect();
    if (r.top >= box.top && r.bottom <= box.bottom + 4) { resolve(); return; }
    const from = sc.scrollTop;
    const elTop = el.getBoundingClientRect().top;
    const together = r.bottom - elTop + 16 <= box.bottom - box.top + 4;
    const to = Math.max(0, Math.min(sc.scrollHeight - sc.clientHeight, from + (together ? elTop - 16 : r.top - 4) - box.top));
    if (still.current || Math.abs(to - from) < 1) { sc.scrollTop = to; resolve(); return; }
    const s0 = performance.now();
    const tick = (n: number) => {
      if (token.current !== my) { resolve(); return; }
      const p = Math.min(1, Math.max(0, n - s0) / 600);
      sc.scrollTop = from + (to - from) * easeIO(p);
      if (p < 1) requestAnimationFrame(tick); else resolve();
    };
    requestAnimationFrame(tick);
  });

  // Go to the full map (null, null), a stage (s, null) or a lesson (s, i). Closes whatever is open that is not on the way.
  const goTo = async (ts: number | null, tl: number | null) => {
    const my = ++token.current;
    const v = view.current;
    dest.current = tl !== null ? `l:${tl}` : ts !== null ? `s:${ts}` : "all";
    noteOnEntry("map", ts !== null ? { stage: ts, lesson: tl } : null);      // where this visit is heading, for Back
    // Keyboard focus: a move started from inside the drawing or from a Back button removes the thing that had focus,
    // so remember where the reader came from and put focus on the matching thing in the new view when the move ends.
    const ae = document.activeElement;
    const keep = !!ae && (!!frame.current?.contains(ae) || (!!top.current?.contains(ae) && ae.tagName === "BUTTON"));
    const cameFrom = { stage: v.stage, lesson: v.lesson };
    const settle = () => {
      repaint(x => x + 1);
      // In a narrow window the buttons above the drawing come and go with the view, which moves the drawing after the
      // scroll below was decided. Once the layout is final, bring the drawing back into view if it is not.
      requestAnimationFrame(() => { if (token.current === my) void glide(my); });
      if (!keep) return;
      requestAnimationFrame(() => {
        if (token.current !== my) return;
        const want = v.lesson !== null ? `[data-lesson="${v.lesson}"]`
          : v.stage !== null ? `[data-lesson="${cameFrom.lesson !== null ? cameFrom.lesson : STAGES[v.stage].lessons[0] - 1}"]`
            : cameFrom.stage !== null ? `[data-stage="${cameFrom.stage}"]` : "";
        const el = want ? frame.current?.querySelector<SVGGElement>(want) : null;
        if (el) el.focus({ preventScroll: true });
      });
    };
    // If part of the drawing is off screen, bring it into view on the same clock and easing as the camera, so it reads
    // as one motion. Once it is in view the page does not scroll again.
    void glide(my);
    if (ts === null && v.lesson !== null) {
      // From a lesson straight back to the full map: one move, not two.
      const done = await Promise.all([tween("b", 0, 800, my), tween("a", 0, 800, my)]);
      if (!done.every(Boolean)) return;
      v.lesson = null; v.stage = null; settle();
      return;
    }
    if (v.lesson !== null && v.lesson !== tl) { if (!(await tween("b", 0, 600, my))) return; v.lesson = null; }
    if (v.stage !== null && v.stage !== ts) { if (!(await tween("a", 0, 750, my))) return; v.stage = null; }
    if (ts !== null) { v.stage = ts; if (!(await tween("a", 1, 850, my))) return; }
    if (tl !== null) { v.lesson = tl; if (!(await tween("b", 1, 700, my))) return; }
    settle();
  };
  const openLesson = (i: number) => { const s = stageIndexOf(i); if (s >= 0) void goTo(s, i); };
  const goToNow = useRef(goTo);
  goToNow.current = goTo;
  useEffect(() => {
    const home = (e: Event) => { if (dest.current === "all") return; e.preventDefault(); void goToNow.current(null, null); };
    window.addEventListener(MAP_HOME, home);
    return () => window.removeEventListener(MAP_HOME, home);
  }, []);

  const v = view.current;
  const open = v.stage !== null ? MAP.list[v.stage] : null;
  const jOpen = v.stage !== null && v.lesson !== null ? STAGES[v.stage].lessons.indexOf(v.lesson + 1) : -1;
  let cam: Box = fullBox(asp);
  if (open) {
    cam = mix(cam, stageBox(open, asp), easeIO(v.a));
    if (jOpen >= 0) cam = mix(cam, lessonBox(open, jOpen, asp), easeIO(v.b));
  }
  const others = v.stage === null ? 1 : 1 - smooth(remap(v.a, 0, 0.45));   // everything that is not the open stage fades early

  const options = [{ value: "all", label: "Full map" }, ...STAGES.flatMap((st, s) => [
    { value: `s:${s}`, label: `Stage ${st.n} · ${st.name}` },
    ...st.lessons.map(n => ({ value: `l:${n - 1}`, label: `   ${BRANCHES[n - 1].page} · ${BRANCHES[n - 1].name}` })),
  ])];
  const pick = (val: string) => { if (val === "all") void goTo(null, null); else if (val.startsWith("s:")) void goTo(Number(val.slice(2)), null); else openLesson(Number(val.slice(2))); };
  const lessonLevel = v.lesson !== null ? LESSONS[v.lesson].level : null;
  const caption = v.lesson !== null
    ? `${BRANCHES[v.lesson].page} · ${BRANCHES[v.lesson].name}${lessonLevel ? ` (${LEVEL_INFO[lessonLevel].name} level)` : ""}. Click a keyword to open the lesson at the part that explains it, or the lesson name to open it at the top. \"Lesson map\" opens the lesson with its own small map: every section with its keywords.`
    : v.stage !== null
      ? `Stage ${STAGES[v.stage].n} · ${STAGES[v.stage].name}. ${STAGES[v.stage].ask} Click a lesson to see each of its keywords explained.`
      : "Start at the centre and follow the stage numbers clockwise from the top right. Click a stage to open it.";
  // The buttons are always there and only hidden when they do not apply, so the row keeps its height and the drawing
  // below it does not move when a stage or lesson opens. In a narrow window they would wrap onto lines of their own and
  // leave a blank gap, so there a button that does not apply takes no room (.map-ctl.off in app.css).
  const ctl = (on: boolean) => "map-ctl" + (on ? "" : " off");
  // What I know: totals for the legend, and the questions a "quiz my gaps" run would take from what is on screen.
  const study = STAGES.flatMap(st => st.lessons.map(n => n - 1));
  const tally: Record<KnowState, number> = { known: 0, partly: 0, missed: 0, new: 0, none: 0 };
  if (know) for (const i of study) for (const k of know[i].leaves) tally[k.state]++;
  const scope = v.lesson !== null ? [v.lesson] : v.stage !== null ? STAGES[v.stage].lessons.map(n => n - 1) : study;
  const scopeName = v.lesson !== null ? `${BRANCHES[v.lesson].page} · ${BRANCHES[v.lesson].name}` : v.stage !== null ? `Stage ${STAGES[v.stage].n} · ${STAGES[v.stage].name}` : "all lessons";
  const deckSet = new Set(deckIds);
  const gapMissed = know ? scope.flatMap(i => know[i].lesson.qids.filter(id => deckSet.has(id))) : [];
  const gapAll = know ? scope.flatMap(i => gapIds(know[i].lesson, stats, deckSet)) : [];
  const quizGaps = () => {
    if (!start || !gapAll.length) return;
    const untried = gapAll.filter(id => !deckSet.has(id));
    const picked = [...shuffle(gapMissed), ...shuffle(untried)].slice(0, GAP_QUIZ);
    start({ runId: Date.now(), label: `Gaps · ${scopeName}`, mode: "gaps", filters: { scope: scopeName }, qids: runOrder(picked) });
  };

  return (
    <Page title="Cryptographic Services Mind Map · the whole field at a glance" width="full" summary="A Tony Buzan style map of the whole learning set. Eight numbered branches, read clockwise from the top right, hold the 20 lessons in study order. Click a branch to see its lessons and their keywords, then click a lesson to see each keyword explained. A text outline of every branch is below the map.">
      <Section>
        <div ref={top} style={{ display: "flex", gap: 12, flexWrap: "wrap", alignItems: "flex-end", marginBottom: 8, scrollMarginTop: 16 }}>
          {/* At least 280px wide, but never wider than the row: in a narrow window the row is narrower than that. */}
          <div style={{ minWidth: "min(280px, 100%)" }}>
            <Select label="Zoom to" options={options} value={dest.current} onChange={pick} />
          </div>
          <span className={ctl(v.stage !== null)}><Button label="Back to full map" variant="quiet" disabled={v.stage === null} onClick={() => goTo(null, null)} /></span>
          <span className={ctl(v.lesson !== null)}><Button label={`Back to stage ${v.stage !== null ? STAGES[v.stage].n : STAGES.length}`} variant="quiet" disabled={v.lesson === null} onClick={() => goTo(view.current.stage, null)} /></span>
          <span className={ctl(v.lesson !== null)}><Button label={`Open ${v.lesson !== null ? BRANCHES[v.lesson].page : "CS 19"} lesson →`} variant="primary" disabled={v.lesson === null} onClick={() => { const i = view.current.lesson; if (i !== null) nav.go(lessonHref(i)); }} /></span>
          <span className={ctl(v.lesson !== null)}><Button label="Lesson map" variant="quiet" disabled={v.lesson === null} onClick={() => { const i = view.current.lesson; if (i !== null) nav.go(lessonHref(i) + "?map=1"); }} /></span>
        </div>
        <div className="map-mode">
          {know && <span className="map-mode-pick" role="group" aria-labelledby="map-mode-label"><span id="map-mode-label">Colour by</span><Segmented options={[{ value: "level", label: "Lesson level" }, { value: "know", label: "What I know" }]} value={mode} onChange={m => setMode(m as "level" | "know")} /></span>}
          {knowing
            ? <div className="lv-legend know-legend" id="know-legend">{KNOW_ORDER.map(k => <span key={k} className="know-chip" data-know={k} title={KNOW_INFO[k].blurb}><span className="know-dot" aria-hidden="true" />{`${KNOW_INFO[k].name} ${tally[k]}`}</span>)}</div>
            : <div className="lv-legend"><span>Lesson level:</span>{LEVEL_KEYS.map(k => <span key={k} className="lv-chip" data-level={k} title={LEVEL_INFO[k].blurb}>{LEVEL_INFO[k].name}</span>)}</div>}
          {knowing && start && <button type="button" className="kit-btn kit-btn-quiet" id="btn-quiz-gaps" disabled={!gapAll.length} onClick={quizGaps} title={`Questions you missed or have not tried, from ${scopeName}`}>{gapAll.length ? `Quiz my gaps: ${Math.min(GAP_QUIZ, gapAll.length)} of ${gapAll.length} questions` : "No gaps here"}</button>}
        </div>
        {knowing && <p className="know-note">Each keyword is coloured by your own quiz answers on that part of the lesson. A question counts as right once you have answered it and it is not in your missed deck. Keywords that sit in the same section of a lesson share one result. The bar under each lesson counts all of that lesson's questions, including the ones on parts that have no keyword. Open a stage to see its keywords; the outline below the map says the same in words.</p>}
        {/* The caption keeps a fixed minimum height so the map below it does not move when the wording changes. */}
        <div style={{ minHeight: 48 }} aria-live="polite"><Text>{caption}</Text></div>

        <svg ref={frame} viewBox={cam.map(n => n.toFixed(2)).join(" ")} width="100%" style={{ display: "block", height: box ? box.h : undefined }} role="group" aria-label="Mind map: eight study stages around Cryptographic Services">
          {MAP.list.map(blk => {
            const st = STAGES[blk.s];
            const isT = v.stage === blk.s;
            // A stage takes clicks whenever it can be seen: on the full map, and during the part of a close (or the very
            // start of an open) when the other stages are still on screen.
            const closed = v.stage === null || v.a < 0.45;
            const o = isT ? easeIO(remap(v.a, 0.1, 1)) : 0;     // how far this stage has unfolded
            const local = ease(g * 1.8 - blk.s * 0.09);
            const sx = CX + blk.dir * 190, ex = blk.dir > 0 ? blk.x : blk.x + BW, py = blk.y + PILL_H / 2;
            const bx = sx + (ex - sx) * local, by = MAP.CY + (py - MAP.CY) * local;
            const shown = clamp01((local - 0.3) / 0.7);
            // The stem, the lesson indent and the keywords sit on fixed sides of the block, so left-side stages are mirrored
            // at every zoom step and nothing changes sides.
            const stemX = blk.dir > 0 ? blk.x + 28 : blk.x + BW - 28;
            const lx = blk.dir > 0 ? blk.x + 56 : blk.x, lw = BW - 56;
            const outerX = blk.dir > 0 ? lx + lw : lx;
            const kx = outerX + blk.dir * KGAP;
            const anchor = blk.dir > 0 ? "start" : "end";
            const lastCy = pillY(blk, st.lessons.length - 1, o) + L_H / 2;
            const head = isT ? 1 - 0.6 * smooth(v.b) : 1;       // the stage name steps back while one of its lessons is open
            const openStage = () => { void goTo(blk.s, null); };
            // Inside an open stage its name is the way back: to the stage from a lesson, to the full map from the stage.
            const headLive = isT && v.a > 0.6;
            const goBack = () => { void goTo(view.current.lesson !== null ? blk.s : null, null); };
            return (
              <g key={st.key} data-stage={blk.s} opacity={isT ? 1 : others} aria-hidden={!isT && others < 0.05 ? true : undefined} style={{ cursor: closed ? "pointer" : "default", pointerEvents: closed || isT ? "auto" : "none" }}
                {...(closed ? { role: "button", tabIndex: 0, "aria-label": `Stage ${st.n}: ${st.name}. ${st.lessons.length} lessons. Open this stage.`, onClick: openStage, onKeyDown: onKey(openStage) } : {})}>
                <path d={`M${sx},${MAP.CY} C${sx + blk.dir * 150 * local},${MAP.CY} ${bx - blk.dir * 150 * local},${by} ${bx},${by}`} fill="none" stroke={t.dataviz.other} strokeWidth={22} strokeLinecap="round" opacity={head} />
                {shown > 0 && (
                  <g opacity={shown}>
                    <g opacity={head} {...(headLive ? { style: { cursor: "pointer" }, role: "button", tabIndex: 0, "aria-label": v.lesson !== null ? `Back to stage ${st.n}: ${st.name}` : "Back to the full map", onClick: (e: MouseEvent) => { e.stopPropagation(); goBack(); }, onKeyDown: onKey(goBack) } : {})}>
                      <path d={`M${stemX},${blk.y + PILL_H} V${lastCy}`} fill="none" stroke={t.dataviz.other} strokeWidth={5} strokeLinecap="round" />
                      <rect x={blk.x} y={blk.y} width={BW} height={PILL_H} rx={PILL_H / 2} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
                      <circle cx={blk.x + 58} cy={py} r={34} fill={t.fill.primary} />
                      <text x={blk.x + 58} y={py + 13} textAnchor="middle" fill={t.text.onPrimary} fontSize={38} fontWeight={700} fontFamily={t.font.family}>{st.n}</text>
                      <text x={blk.x + 112} y={blk.y + 49} fill={t.text.primary} fontSize={38} fontWeight={600} fontFamily={t.font.family}>{st.name}</text>
                      <text x={blk.x + 112} y={blk.y + 87} fill={t.text.secondary} fontSize={28} fontFamily={t.font.family}>{st.ask}</text>
                    </g>
                    {st.lessons.map((n, j) => {
                      const i = n - 1;
                      const lp = ease(g * 2.2 - 0.45 - blk.s * 0.09 - j * 0.06);   // reaches 1 for every lesson by the end of the growth
                      if (lp <= 0) return null;
                      const y = pillY(blk, j, o), cy = y + L_H / 2;
                      const lv = LESSONS[i].level;
                      const col = lv ? LEVEL_INFO[lv].color : t.fill.accent;
                      const lk = knowing && know ? know[i] : null;      // this lesson's quiz results, when the map is coloured by them
                      const focus = isT && v.lesson === i;                                     // this is the lesson being opened
                      const f = focus ? easeIO(v.b) : 0;                                       // how far its keywords have spread
                      const sib = isT && v.lesson !== null && !focus ? 1 - smooth(remap(v.b, 0, 0.5)) : 1;   // its neighbours fade
                      const live = isT && v.a > 0.6 && sib > 0.5;                              // clickable once the stage is open
                      const leaves = BRANCHES[i].leaves;
                      const act = () => { if (focus && view.current.b > 0.9) nav.go(lessonHref(i)); else void goTo(blk.s, i); };
                      return (
                        <g key={n} data-lesson={i} opacity={lp * sib} aria-hidden={sib < 0.05 ? true : undefined} style={{ cursor: live ? "pointer" : undefined, pointerEvents: isT && !live ? "none" : undefined }}
                          {...(live ? { role: focus ? "link" : "button", tabIndex: 0, "aria-label": focus ? `Open ${BRANCHES[i].page} lesson at the top` : `${BRANCHES[i].page}: ${BRANCHES[i].name}${lv ? `, ${LEVEL_INFO[lv].name} level` : ""}. Show its keywords explained.`, onClick: (e: MouseEvent) => { e.stopPropagation(); act(); }, onKeyDown: onKey(act) } : {})}>
                          <path d={`M${stemX},${cy} H${blk.dir > 0 ? lx : lx + lw}`} fill="none" stroke={t.dataviz.other} strokeWidth={5} strokeLinecap="round" opacity={head} />
                          {isT && o > 0 && leaves.map((l, k) => {
                            const kOp = smooth(remap(v.a, 0.45 + k * 0.02, 0.85 + k * 0.02));
                            if (kOp <= 0) return null;
                            const ky = cy + (k - (leaves.length - 1) / 2) * (KS + (KS_F - KS) * f);
                            // Once the lesson is open, each keyword is its own link to the part of the lesson that explains it.
                            const kLive = focus && v.b > 0.9;
                            const openAt = () => nav.go(leafHref(i, l));
                            const kk = lk ? lk.leaves[k] : null;
                            const kcol = kk ? KNOW_INFO[kk.state].color : col;
                            const hollow = !!kk && (kk.state === "new" || kk.state === "none");
                            return (
                              <g key={k} opacity={kOp} {...(kLive ? { style: { cursor: "pointer" }, role: "link", tabIndex: 0, "aria-label": `Open ${BRANCHES[i].page} at ${l.k}${kk ? `. ${knowText(kk)}` : ""}`, onClick: (e: MouseEvent) => { e.stopPropagation(); openAt(); }, onKeyDown: onKey(openAt) } : {})}>
                                {kLive && <rect x={blk.dir > 0 ? kx - 34 : kx - DW - 10} y={ky - 42} width={DW + 44} height={kk ? 108 : 84} fill="transparent" />}
                                <path d={`M${outerX},${cy} C${outerX + blk.dir * 50},${cy} ${kx - blk.dir * 66},${ky} ${kx - blk.dir * 16},${ky}`} fill="none" style={{ stroke: kcol }} strokeWidth={4 + 2 * f} strokeLinecap="round" strokeDasharray={kk && kk.state === "new" ? "12 12" : kk && kk.state === "none" ? "2 12" : undefined} />
                                {f > 0 && <circle cx={kx - blk.dir * 16} cy={ky} r={8 * f} style={{ fill: hollow ? t.bg.base : kcol, stroke: kcol }} strokeWidth={hollow ? 3 : 0} />}
                                <text x={kx} y={ky + 10 - 16 * f} textAnchor={anchor} fill={t.text.primary} fontSize={28 + 2 * f} fontWeight={560} fontFamily={t.font.family}>{l.k}</text>
                                {f > 0 && <text x={kx} y={ky + 30} textAnchor={anchor} fill={t.text.secondary} fontSize={22} fontFamily={t.font.family} opacity={smooth(remap(v.b, 0.4, 0.9))}>{l.d}</text>}
                                {f > 0 && kk && <text x={kx} y={ky + 58} textAnchor={anchor} fill={t.text[KNOW_TEXT[kk.state]]} fontSize={20} fontWeight={600} fontFamily={t.font.family} opacity={smooth(remap(v.b, 0.4, 0.9))}>{knowText(kk)}</text>}
                              </g>
                            );
                          })}
                          {lk ? (
                            <>
                              {/* What I know: a plain pill with a bar of this lesson's questions: right, then missed, then not tried. */}
                              <rect x={lx} y={y} width={lw} height={L_H} rx={L_H / 2} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
                              <text x={lx + lw / 2} y={cy + 3} textAnchor="middle" fontSize={32} fontWeight={600} fontFamily={t.font.family} fill={t.text.primary}>{`${BRANCHES[i].page} · ${BRANCHES[i].name}`}</text>
                              {lk.lesson.total > 0 && (() => {
                                const x0 = lx + 52, w = lw - 104, yb = y + L_H - 14;
                                const r = w * lk.lesson.right / lk.lesson.total, m = w * lk.lesson.missed / lk.lesson.total;
                                return (
                                  <g data-know-bar={`${lk.lesson.right}/${lk.lesson.missed}/${lk.lesson.total}`}>
                                    <path d={`M${x0},${yb} h${w}`} fill="none" stroke={t.border.default} strokeWidth={8} strokeLinecap="round" />
                                    {r > 0 && <path d={`M${x0},${yb} h${r}`} fill="none" style={{ stroke: KNOW_INFO.known.color }} strokeWidth={8} strokeLinecap="round" />}
                                    {m > 0 && <path d={`M${x0 + r},${yb} h${m}`} fill="none" style={{ stroke: KNOW_INFO.missed.color }} strokeWidth={8} strokeLinecap="round" />}
                                  </g>
                                );
                              })()}
                              {isT && <text x={lx + lw / 2} y={y + L_H + 32} textAnchor="middle" fill={t.text.secondary} fontSize={23} fontFamily={t.font.family} opacity={smooth(remap(v.a, 0.6, 0.95))}>{`${lk.lesson.right} of ${lk.lesson.total} questions right${lk.lesson.missed ? `, ${lk.lesson.missed} missed` : ""}`}</text>}
                            </>
                          ) : (
                            <>
                              <rect x={lx} y={y} width={lw} height={L_H} rx={L_H / 2} style={{ fill: col }} />
                              <text x={lx + lw / 2} y={cy + 11} textAnchor="middle" fontSize={32} fontWeight={600} fontFamily={t.font.family} style={{ fill: lv ? "var(--lv-on)" : t.text.onColor }}>{`${BRANCHES[i].page} · ${BRANCHES[i].name}`}</text>
                              {isT && lv && <text x={lx + lw / 2} y={y + L_H + 32} textAnchor="middle" fill={t.text.secondary} fontSize={23} fontFamily={t.font.family} opacity={smooth(remap(v.a, 0.6, 0.95))}>{`${LEVEL_INFO[lv].name} level`}</text>}
                            </>
                          )}
                          {focus && <text x={lx + lw / 2} y={y + L_H + 64} textAnchor="middle" fill={t.text.accent} fontSize={23} fontWeight={600} fontFamily={t.font.family} opacity={smooth(remap(v.b, 0.5, 1))}>open lesson ›</text>}
                        </g>
                      );
                    })}
                  </g>
                )}
              </g>
            );
          })}
          <g opacity={ease(g * 2 - 0.9) * others} aria-hidden={others < 0.05 ? true : undefined} style={{ cursor: "pointer", pointerEvents: v.stage === null ? "auto" : "none" }} role="link" tabIndex={v.stage === null ? 0 : -1} aria-label="Open the acronym glossary, CS 20" onClick={() => nav.go(lessonHref(GLOSSARY_N - 1))} onKeyDown={onKey(() => nav.go(lessonHref(GLOSSARY_N - 1)))}>
            <path d={`M${CX},${MAP.CY + 104} V${MAP.CY + 300}`} fill="none" stroke={t.dataviz.other} strokeWidth={4} strokeDasharray="6 14" strokeLinecap="round" />
            <rect x={CX - 220} y={MAP.CY + 300} width={440} height={76} rx={38} fill={t.bg.elevated} stroke={t.border.strong} strokeWidth={3} />
            <text x={CX} y={MAP.CY + 349} textAnchor="middle" fill={t.text.primary} fontSize={30} fontWeight={600} fontFamily={t.font.family}>CS 20 · Glossary</text>
          </g>
          <g opacity={others} aria-hidden={others < 0.05 ? true : undefined} style={{ pointerEvents: "none" }}>
            <ellipse cx={CX} cy={MAP.CY} rx={200 * (0.6 + 0.4 * ease(g * 3))} ry={104 * (0.6 + 0.4 * ease(g * 3))} fill={t.fill.accent} />
            <text x={CX} y={MAP.CY - 22} textAnchor="middle" fill={t.text.onColor} fontSize={36} fontWeight={600} fontFamily={t.font.family}>Cryptographic</text>
            <text x={CX} y={MAP.CY + 16} textAnchor="middle" fill={t.text.onColor} fontSize={36} fontWeight={600} fontFamily={t.font.family}>Services</text>
            <text x={CX} y={MAP.CY + 50} textAnchor="middle" fill={t.text.onColor} fontSize={19} fontFamily={t.font.family}>PKI · keys · certificates</text>
          </g>
        </svg>
        <Text>Reading tip (Buzan style): for each lesson, say its keywords out loud and recall the detail behind each one before you open it.</Text>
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
