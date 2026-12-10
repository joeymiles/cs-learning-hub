import L1 from "../lessons/lesson01"; import L2 from "../lessons/lesson02"; import L3 from "../lessons/lesson03";
import L4 from "../lessons/lesson04"; import L5 from "../lessons/lesson05"; import L6 from "../lessons/lesson06";
import L7 from "../lessons/lesson07"; import L8 from "../lessons/lesson08"; import L9 from "../lessons/lesson09";
import L10 from "../lessons/lesson10"; import L11 from "../lessons/lesson11"; import L12 from "../lessons/lesson12";
import L13 from "../lessons/lesson13"; import L14 from "../lessons/lesson14"; import L15 from "../lessons/lesson15";
import L16 from "../lessons/lesson16"; import L17 from "../lessons/lesson17"; import L18 from "../lessons/lesson18";
import L19 from "../lessons/lesson19"; import L20 from "../lessons/lesson20"; import L21 from "../lessons/lesson21";

/* A lesson's level is set per lesson, from what its visible text needs the reader to know already
   (structure review, 8 Dec 2026). It is not a number range: lesson 3 is the easiest and lesson 14 one of the hardest. */
export type LevelKey = "entry" | "beginner" | "intermediate" | "advanced";
export const LEVEL_KEYS: LevelKey[] = ["entry", "beginner", "intermediate", "advanced"];
export const LEVEL_INFO: Record<LevelKey, { name: string; blurb: string; color: string }> = {
  entry: { name: "Entry", blurb: "Needs no prior knowledge.", color: "var(--lv-entry)" },
  beginner: { name: "Beginner", blurb: "Needs only the entry ideas: key pair, signature, CA and chain of trust.", color: "var(--lv-beginner)" },
  intermediate: { name: "Intermediate", blurb: "Needs working familiarity with certificates and TLS. Covers products, protocols and operations.", color: "var(--lv-intermediate)" },
  advanced: { name: "Advanced", blurb: "Combines several earlier lessons, or depends on the detail of the standards.", color: "var(--lv-advanced)" },
};
export type Lesson = { n: number; short: string; title: string; blurb: string; C: () => JSX.Element; pageId: string; level: LevelKey | null };
export const LESSONS: Lesson[] = [
  { n: 1, short: "Crypto basics", title: "Crypto basics: symmetric, asymmetric, hashes and key exchange", blurb: "Symmetric vs asymmetric, hashes, HMAC, Diffie-Hellman and forward secrecy.", C: L1, pageId: "161d5edd-af3f-4590-bc8f-655b586696e2", level: "beginner" },
  { n: 2, short: "RSA vs ECC", title: "RSA vs ECC: how they work, key sizes and the quantum threat", blurb: "How RSA and ECC work, equivalent strengths, speed and Shor's algorithm.", C: L2, pageId: "d6198664-219d-4314-8160-2aa48d20ccce", level: "beginner" },
  { n: 3, short: "Keys, CAs and trust", title: "Foundations: keys, CAs and the chain of trust", blurb: "Key pairs, signing vs encrypting, CAs, chain validation, trust stores.", C: L3, pageId: "3d5093db-9667-4a35-a4ae-a71329939582", level: "entry" },
  { n: 4, short: "X.509 anatomy", title: "Anatomy of an X.509 certificate", blurb: "Every field and extension, plus PEM, DER, PFX, P7B and CSR formats.", C: L4, pageId: "229c4be8-08f4-4357-b7af-204db137b3f9", level: "beginner" },
  { n: 5, short: "TLS / mTLS", title: "TLS and mTLS handshakes", blurb: "The handshake message by message, and what mutual TLS adds, plus TLS 1.2 vs TLS 1.3 step by step.", C: L5, pageId: "c734f450-83ed-40a7-9343-3e8029d72752", level: "beginner" },
  { n: 6, short: "Validation & CAA", title: "Validation: DV, OV and EV, domain control and CAA", blurb: "Validation levels, the DNS, HTTP and email domain-control checks, and CAA records.", C: L6, pageId: "a1706bcf-697c-4a27-84cd-e637a10685c3", level: "intermediate" },
  { n: 7, short: "Public CAs", title: "Public CAs: how public trust works, DigiCert and Sectigo", blurb: "Certificate Transparency, root programs and the CA/Browser Forum, then DigiCert, Sectigo, platforms such as Cloudflare and managed private PKI.", C: L7, pageId: "e14022bd-5b37-4300-b69e-7470e40cb44f", level: "intermediate" },
  { n: 8, short: "Microsoft ADCS", title: "Microsoft ADCS (private enterprise PKI)", blurb: "Offline root, issuing CAs, templates, autoenrollment, CDP/AIA, NDES, ESC attacks.", C: L8, pageId: "791b397a-e917-4684-8097-cfca38de06e0", level: "intermediate" },
  { n: 9, short: "HSMs", title: "HSMs: where private keys live", blurb: "Tamper-resistant key storage, key ceremonies, FIPS 140-3 and Common Criteria, PKCS#11, backup and cloud HSMs.", C: L9, pageId: "f13d6a24-614e-40a2-a38a-6d17c2ccce7e", level: "intermediate" },
  { n: 10, short: "Java crypto", title: "Java and cryptography: JCA, JCE, keystores", blurb: "Providers, engine classes, keystores, cacerts, keytool and renewing a certificate in a Java app.", C: L10, pageId: "dca6975e-00cc-4853-a31a-17a309f9393a", level: "intermediate" },
  { n: 11, short: "Lifecycle", title: "The certificate lifecycle", blurb: "Discover → issue → deploy → monitor → renew, expiry outages, 200/100/47-day limits.", C: L11, pageId: "c33f1323-3477-41d7-a469-6e0323e16934", level: "beginner" },
  { n: 12, short: "Revocation", title: "Revocation: CRL vs OCSP vs stapling", blurb: "Three revocation methods side by side and the move away from OCSP.", C: L12, pageId: "c2cbc185-7971-4660-ae74-69acf8ba66a5", level: "intermediate" },
  { n: 13, short: "Automation & ACME", title: "Automation: ACME, CLM platforms, vendor-hosted names and load balancers", blurb: "ACME challenges, auto-provisioning, CLM tools, a vendor-hosted subdomain, load balancer TLS settings.", C: L13, pageId: "5b7b42fb-1969-498f-8721-86b5ed8cba92", level: "intermediate" },
  { n: 14, short: "EJBCA", title: "EJBCA: an open-source CA platform", blurb: "CA, RA and VA roles, profiles, editions, enrolment protocols, HSMs and how it compares with ADCS.", C: L14, pageId: "5ae05051-e2ab-4d5b-8336-175f54ca4163", level: "advanced" },
  { n: 15, short: "X9 Financial PKI", title: "X9 Financial PKI (via DigiCert)", blurb: "The financial-industry PKI: policy, roots, issuance and renewal.", C: L15, pageId: "940192b0-e8bf-4a42-9c70-132597e39194", level: "intermediate" },
  { n: 16, short: "SSH keys & certs", title: "SSH keys and SSH certificates", blurb: "Key login, SSH CAs, short-lived certs and key sprawl.", C: L16, pageId: "27992371-daa5-4123-b1db-6d9cdb90cf80", level: "beginner" },
  { n: 17, short: "SSH lifecycle", title: "SSH key lifecycle deep dive", blurb: "Generate → retire, orphaned keys, rotation, KRLs, key types, bastions, PQ SSH.", C: L17, pageId: "5fce62ca-c66d-42e4-99b7-25fe29e9e662", level: "intermediate" },
  { n: 18, short: "PQC basics", title: "Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines", blurb: "Harvest now, decrypt later; ML-KEM, ML-DSA and SLH-DSA; hybrid key exchange; the NIST and NSA timelines.", C: L18, pageId: "57812148-49be-4059-a5f7-5ddee8d9a841", level: "intermediate" },
  { n: 19, short: "Crypto agility", title: "Crypto agility: inventory, automation and a post-quantum plan", blurb: "Crypto agility, CBOM inventory, Mosca's theorem, what 47 days costs and a PQC playbook.", C: L19, pageId: "30b7e7bb-f096-492c-ac28-4513b40b67f9", level: "intermediate" },
  { n: 20, short: "Acronym glossary", title: "Acronym glossary A–Z", blurb: "Every acronym in the set, searchable, with flashcards.", C: L20, pageId: "997ccecb-b03d-4556-ba00-075a8c7fa96f", level: null },
  // Lesson 21 comes after the glossary in this list on purpose: LESSONS[n - 1] is lesson n everywhere in the app. Its place in the study path is set by STAGES.
  { n: 21, short: "PQ certificates", title: "Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures", blurb: "Why post-quantum certificates are big, Merkle Tree Certificates, turducken certificates, and LMS and XMSS for firmware.", C: L21, pageId: "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a", level: "advanced" },
];
export const MINDMAP_PAGE_ID = "515e9897-4e54-4616-9708-fade02e6093a";
export const HUB_PAGE_ID = "4f0ff77d-bf40-4ac7-ba61-66fa4c163a41";
export const GLOSSARY_N = 20;

/* Study stages: the one place that groups lessons. The mind map, the side menu and the Home study path all read this list.
   Stages are in study order, and so are the lessons inside each stage: every lesson comes after the lessons its text relies on
   (structure review, 8 Dec 2026). The glossary (GLOSSARY_N) is in no stage; the side menu lists it under Mind map, after the stages.
   Groups always start collapsed when the app opens; open/closed state is never saved between launches. */
export type Stage = { key: string; n: number; name: string; ask: string; blurb: string; lessons: number[] };
export const STAGES: Stage[] = [
  { key: "start", n: 1, name: "Start here", ask: "What are keys and trust?", blurb: "Key pairs, CAs and the chain of trust, then the basic crypto tools.", lessons: [3, 1] },
  { key: "certs", n: 2, name: "Certificates in use", ask: "What is inside one, and how is it used?", blurb: "The fields of a certificate, how TLS uses it, and RSA versus ECC keys.", lessons: [4, 5, 2] },
  { key: "vendor", n: 3, name: "Buying from a vendor", ask: "How do I get one issued?", blurb: "Validation, public CAs and their platforms, and the X9 financial PKI that DigiCert runs.", lessons: [6, 7, 15] },
  { key: "running", n: 4, name: "Running certificates", ask: "How do I keep them valid?", blurb: "The lifecycle from request to renewal, then revocation, then automation with ACME.", lessons: [11, 12, 13] },
  { key: "keys", n: 5, name: "Where keys live", ask: "How are keys kept safe?", blurb: "HSMs for the most valuable keys, then Java keystores and truststores.", lessons: [9, 10] },
  { key: "ssh", n: 6, name: "SSH", ask: "How do SSH keys and logins work?", blurb: "SSH keys and certificates, then managing thousands of them.", lessons: [16, 17] },
  { key: "ownca", n: 7, name: "Running your own CA", ask: "What if we issue our own?", blurb: "Microsoft ADCS, then EJBCA, which draws on the earlier lessons.", lessons: [8, 14] },
  { key: "next", n: 8, name: "What comes next", ask: "What changes with quantum computers?", blurb: "Post-quantum cryptography, planning for change with crypto agility, then what post-quantum does to certificates.", lessons: [18, 19, 21] },
];
export function lessonsInStage(st: Stage): Lesson[] { return st.lessons.map(n => LESSONS[n - 1]); }
export function stageOf(n: number): Stage | undefined { return STAGES.find(st => st.lessons.includes(n)); }
/** The 20 study lessons (1-19 and 21) in study order, stage by stage. The glossary is not in it. */
export const STUDY_ORDER: number[] = STAGES.flatMap(st => st.lessons);
export function lessonByPageId(id: string): Lesson | undefined { return LESSONS.find(l => l.pageId === id); }
