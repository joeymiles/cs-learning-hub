import L1 from "../lessons/lesson01"; import L2 from "../lessons/lesson02"; import L3 from "../lessons/lesson03";
import L4 from "../lessons/lesson04"; import L5 from "../lessons/lesson05"; import L6 from "../lessons/lesson06";
import L7 from "../lessons/lesson07"; import L8 from "../lessons/lesson08"; import L9 from "../lessons/lesson09";
import L10 from "../lessons/lesson10"; import L11 from "../lessons/lesson11"; import L12 from "../lessons/lesson12";
import L13 from "../lessons/lesson13"; import L14 from "../lessons/lesson14"; import L15 from "../lessons/lesson15";
import L16 from "../lessons/lesson16"; import L17 from "../lessons/lesson17"; import L18 from "../lessons/lesson18";
import L19 from "../lessons/lesson19"; import L20 from "../lessons/lesson20";

export type Lesson = { n: number; short: string; title: string; blurb: string; C: () => JSX.Element; pageId: string };
export const LESSONS: Lesson[] = [
  { n: 1, short: "Crypto basics", title: "Crypto basics: symmetric, asymmetric, hashes and key exchange", blurb: "Symmetric vs asymmetric, hashes, HMAC, Diffie-Hellman and forward secrecy.", C: L1, pageId: "161d5edd-af3f-4590-bc8f-655b586696e2" },
  { n: 2, short: "RSA vs ECC", title: "RSA vs ECC: how they work, key sizes and the quantum threat", blurb: "How RSA and ECC work, equivalent strengths, speed and Shor's algorithm.", C: L2, pageId: "d6198664-219d-4314-8160-2aa48d20ccce" },
  { n: 3, short: "Foundations", title: "Foundations: keys, CAs and the chain of trust", blurb: "Key pairs, signing vs encrypting, CAs, chain validation, trust stores.", C: L3, pageId: "3d5093db-9667-4a35-a4ae-a71329939582" },
  { n: 4, short: "X.509 anatomy", title: "Anatomy of an X.509 certificate", blurb: "Every field and extension, plus PEM, DER, PFX, P7B and CSR formats.", C: L4, pageId: "229c4be8-08f4-4357-b7af-204db137b3f9" },
  { n: 5, short: "TLS / mTLS", title: "TLS and mTLS handshakes", blurb: "The handshake message by message, and what mutual TLS adds, plus TLS 1.2 vs TLS 1.3 step by step.", C: L5, pageId: "c734f450-83ed-40a7-9343-3e8029d72752" },
  { n: 6, short: "DV / OV / EV", title: "Validation types: DV, OV and EV", blurb: "Validation levels and DNS, HTTP and email domain-control checks.", C: L6, pageId: "a1706bcf-697c-4a27-84cd-e637a10685c3" },
  { n: 7, short: "Public CAs", title: "Public CAs: DigiCert and Sectigo (plus managed PKI)", blurb: "Public CAs, Certificate Transparency, root programs and managed private PKI.", C: L7, pageId: "e14022bd-5b37-4300-b69e-7470e40cb44f" },
  { n: 8, short: "Microsoft ADCS", title: "Microsoft ADCS (private enterprise PKI)", blurb: "Offline root, issuing CAs, templates, autoenrollment, CDP/AIA, NDES, ESC attacks.", C: L8, pageId: "791b397a-e917-4684-8097-cfca38de06e0" },
  { n: 9, short: "HSMs", title: "HSMs: where private keys live", blurb: "Tamper-resistant key storage, key ceremonies, FIPS 140-3 and Common Criteria, PKCS#11, backup and cloud HSMs.", C: L9, pageId: "f13d6a24-614e-40a2-a38a-6d17c2ccce7e" },
  { n: 10, short: "Java crypto", title: "Java and cryptography: JCA, JCE, keystores", blurb: "Providers, engine classes, keystores, cacerts, keytool and renewing a certificate in a Java app.", C: L10, pageId: "dca6975e-00cc-4853-a31a-17a309f9393a" },
  { n: 11, short: "Lifecycle", title: "The certificate lifecycle", blurb: "Discover → issue → deploy → monitor → renew, expiry outages, 200/100/47-day limits.", C: L11, pageId: "c33f1323-3477-41d7-a469-6e0323e16934" },
  { n: 12, short: "Revocation", title: "Revocation: CRL vs OCSP vs stapling", blurb: "Three revocation methods side by side and the move away from OCSP.", C: L12, pageId: "c2cbc185-7971-4660-ae74-69acf8ba66a5" },
  { n: 13, short: "Automation & ACME", title: "Automation, ACME, CLM platforms and load balancers", blurb: "ACME challenges, auto-provisioning, CLM tools, load balancer TLS settings.", C: L13, pageId: "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
  { n: 14, short: "EJBCA", title: "EJBCA: an open-source CA platform", blurb: "CA, RA and VA roles, profiles, editions, enrolment protocols, HSMs and how it compares with ADCS.", C: L14, pageId: "5ae05051-e2ab-4d5b-8336-175f54ca4163" },
  { n: 15, short: "X9 Financial PKI", title: "X9 Financial PKI (via DigiCert)", blurb: "The financial-industry PKI: policy, roots, issuance and renewal.", C: L15, pageId: "940192b0-e8bf-4a42-9c70-132597e39194" },
  { n: 16, short: "SSH keys & certs", title: "SSH keys and SSH certificates", blurb: "Key login, SSH CAs, short-lived certs and key sprawl.", C: L16, pageId: "27992371-daa5-4123-b1db-6d9cdb90cf80" },
  { n: 17, short: "SSH lifecycle", title: "SSH key lifecycle deep dive", blurb: "Generate → retire, orphaned keys, rotation, KRLs, key types, bastions, PQ SSH.", C: L17, pageId: "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
  { n: 18, short: "PQC & MTC", title: "Post-quantum cryptography and Merkle Tree Certificates", blurb: "ML-KEM, ML-DSA, SLH-DSA, hybrid key exchange, timelines, Merkle Tree Certificates and turducken certificates.", C: L18, pageId: "57812148-49be-4059-a5f7-5ddee8d9a841" },
  { n: 19, short: "Crypto agility", title: "Crypto agility and inventory", blurb: "Crypto agility, CBOM inventory, Mosca's theorem, the 47-day road and a PQC playbook.", C: L19, pageId: "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
  { n: 20, short: "Acronym glossary", title: "Acronym glossary A–Z", blurb: "Every acronym in the set, searchable, with flashcards.", C: L20, pageId: "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
];
export const MINDMAP_PAGE_ID = "515e9897-4e54-4616-9708-fade02e6093a";
export const HUB_PAGE_ID = "4f0ff77d-bf40-4ac7-ba61-66fa4c163a41";
export const GLOSSARY_N = 20;

/* Lesson levels: the one place that groups lessons. The glossary (GLOSSARY_N) stays pinned on its own.
   Groups always start collapsed when the app opens; open/closed state is never saved between launches. */
export type Level = { key: string; name: string; from: number; to: number; blurb: string };
export const LEVELS: Level[] = [
  { key: "beginner", name: "Beginner", from: 1, to: 7, blurb: "Crypto basics, certificates, TLS, validation and public CAs." },
  { key: "intermediate", name: "Intermediate", from: 8, to: 14, blurb: "ADCS, HSMs, Java, lifecycle, revocation, ACME and EJBCA." },
  { key: "advanced", name: "Advanced", from: 15, to: 19, blurb: "X9, SSH keys and lifecycle, post-quantum and crypto agility." },
];
export function lessonsInLevel(lv: Level): Lesson[] { return LESSONS.filter(l => l.n >= lv.from && l.n <= lv.to); }
export function levelOf(n: number): Level | undefined { return LEVELS.find(lv => n >= lv.from && n <= lv.to); }
export function lessonByPageId(id: string): Lesson | undefined { return LESSONS.find(l => l.pageId === id); }
