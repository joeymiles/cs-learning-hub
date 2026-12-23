import L1 from "../lessons/lesson01"; import L2 from "../lessons/lesson02"; import L3 from "../lessons/lesson03";
import L4 from "../lessons/lesson04"; import L5 from "../lessons/lesson05"; import L6 from "../lessons/lesson06";
import L7 from "../lessons/lesson07"; import L8 from "../lessons/lesson08"; import L9 from "../lessons/lesson09";
import L10 from "../lessons/lesson10"; import L11 from "../lessons/lesson11"; import L12 from "../lessons/lesson12";
import L13 from "../lessons/lesson13"; import L14 from "../lessons/lesson14"; import L15 from "../lessons/lesson15";
import L16 from "../lessons/lesson16"; import L17 from "../lessons/lesson17"; import L18 from "../lessons/lesson18";
import L19 from "../lessons/lesson19"; import L20 from "../lessons/lesson20"; import L21 from "../lessons/lesson21";
// the Notes section: lessons 22 to 41 are Notes 1 to 20
import L22 from "../lessons/lesson22"; import L23 from "../lessons/lesson23"; import L24 from "../lessons/lesson24";
import L25 from "../lessons/lesson25"; import L26 from "../lessons/lesson26"; import L27 from "../lessons/lesson27";
import L28 from "../lessons/lesson28"; import L29 from "../lessons/lesson29"; import L30 from "../lessons/lesson30";
import L31 from "../lessons/lesson31"; import L32 from "../lessons/lesson32"; import L33 from "../lessons/lesson33";
import L34 from "../lessons/lesson34"; import L35 from "../lessons/lesson35"; import L36 from "../lessons/lesson36";
import L37 from "../lessons/lesson37"; import L38 from "../lessons/lesson38"; import L39 from "../lessons/lesson39";
import L40 from "../lessons/lesson40"; import L41 from "../lessons/lesson41";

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
  // The Notes section (NOTE_STAGES below): on screen lesson 22 is Notes 1 and lesson 41 is Notes 20. No study stage lists them.
  { n: 22, short: "What the notes are", title: "What these notes are, and how far to trust them", blurb: "Who wrote them, what \"as is\" means, and what a computer-checked proof does and does not tell you.", C: L22, pageId: "9c0e5a10-0000-4000-8000-000000000022", level: "entry" },
  { n: 23, short: "Keys and hashes", title: "Keys, hashes and one-way streets", blurb: "The handful of ideas everything else builds on: locking, fingerprints, trapdoors, and what \"hard\" means.", C: L23, pageId: "9c0e5a10-0000-4000-8000-000000000023", level: "entry" },
  { n: 24, short: "Merkle's puzzles", title: "Two strangers, one secret: Merkle's puzzles", blurb: "How two people who have never met can agree on a secret while someone listens to every word.", C: L24, pageId: "9c0e5a10-0000-4000-8000-000000000024", level: "entry" },
  { n: 25, short: "The missing trapdoor", title: "Where does the trapdoor come from?", blurb: "Public-key encryption seemed to need a problem with something special built in, like a hidden shortcut. Two notes claim that it works without one.", C: L25, pageId: "9c0e5a10-0000-4000-8000-000000000025", level: "advanced" },
  { n: 26, short: "Scrambled codes", title: "Passing a scrambled code back and forth", blurb: "A key exchange that works by shuffling, many times over, instead of by number theory.", C: L26, pageId: "9c0e5a10-0000-4000-8000-000000000026", level: "intermediate" },
  { n: 27, short: "Nothing assumed", title: "Security with nothing assumed", blurb: "Almost all encryption rests on an educated guess that some problem is hard. What can be proved without guessing?", C: L27, pageId: "9c0e5a10-0000-4000-8000-000000000027", level: "intermediate" },
  { n: 28, short: "Equations with mistakes", title: "Equations with mistakes in them", blurb: "Take easy equations, make a few of them wrong, and they become very hard to solve. New encryption standards are built on this.", C: L28, pageId: "9c0e5a10-0000-4000-8000-000000000028", level: "beginner" },
  { n: 29, short: "Which designs break", title: "Which designs get broken", blurb: "A count of 125 competition entries: 37 of the 65 with special structure were broken, against 4 of the 60 built on ordinary hard problems.", C: L29, pageId: "9c0e5a10-0000-4000-8000-000000000029", level: "beginner" },
  { n: 30, short: "Inside SHA-3", title: "Inside SHA-3: the sponge", blurb: "A standard hash function that soaks up a message and squeezes out a fingerprint. How close does the proof come to the best attack?", C: L30, pageId: "9c0e5a10-0000-4000-8000-000000000030", level: "beginner" },
  { n: 31, short: "Rounds of a cipher", title: "How many times should a cipher stir?", blurb: "Ciphers repeat one simple step over and over. How many repeats are enough, even against quantum questions?", C: L31, pageId: "9c0e5a10-0000-4000-8000-000000000031", level: "intermediate" },
  { n: 32, short: "Splitting a secret", title: "Splitting a secret between friends", blurb: "Cut a secret into shares so that, say, any three people can rebuild it and two learn nothing. What if every share leaks a little?", C: L32, pageId: "9c0e5a10-0000-4000-8000-000000000032", level: "beginner" },
  { n: 33, short: "What quantum can do", title: "What a quantum computer can and cannot speed up", blurb: "It is not a faster everything machine. For some questions the gain is huge, for others it is provably small.", C: L33, pageId: "9c0e5a10-0000-4000-8000-000000000033", level: "beginner" },
  { n: 34, short: "The replacements", title: "The replacements: ML-KEM, ML-DSA and FrodoKEM", blurb: "What will take over from today's keys, how it is made fast, and how its code is checked. Builds on CS 18.", C: L34, pageId: "9c0e5a10-0000-4000-8000-000000000034", level: "intermediate" },
  { n: 35, short: "Bitcoin's new locks", title: "Changing the locks on Bitcoin", blurb: "A proposal by Antoine Poinsot and nine others for coins with a quantum-safe backup key, and what has to go right.", C: L35, pageId: "9c0e5a10-0000-4000-8000-000000000035", level: "beginner" },
  { n: 36, short: "Zcash privacy", title: "Zcash: paying without showing the amount", blurb: "How everyone can check a payment that no outsider can read, and whether that can survive quantum computers.", C: L36, pageId: "9c0e5a10-0000-4000-8000-000000000036", level: "intermediate" },
  { n: 37, short: "Many signers", title: "One signature, many signers", blurb: "Split a signing key between several people, so that no one can sign alone and the result looks like any other signature.", C: L37, pageId: "9c0e5a10-0000-4000-8000-000000000037", level: "intermediate" },
  { n: 38, short: "Passwords and lotteries", title: "Passwords, lotteries and pseudonyms", blurb: "Recover a key from a password without trusting any one server, and draw lots that everyone can check.", C: L38, pageId: "9c0e5a10-0000-4000-8000-000000000038", level: "beginner" },
  { n: 39, short: "Why hard is hard", title: "Why “hard” is so hard to prove", blurb: "Everyone believes some problems are hard. Proving it is another matter, even for rearranging a list.", C: L39, pageId: "9c0e5a10-0000-4000-8000-000000000039", level: "intermediate" },
  { n: 40, short: "No program can answer", title: "Questions no program can answer", blurb: "Is this shape a sphere? Do these grids of numbers ever multiply to zero? For some questions, no program can always give the right answer.", C: L40, pageId: "9c0e5a10-0000-4000-8000-000000000040", level: "intermediate" },
  { n: 41, short: "Checked by computer", title: "When a computer checks the proof", blurb: "How a small program checks a proof, what that tells you, and what you still have to trust.", C: L41, pageId: "9c0e5a10-0000-4000-8000-000000000041", level: "beginner" },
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

/* ---------------- the Notes section ----------------
   Twenty lessons on crypto-notes, a public collection of research notes, for a reader without the background. They have
   a map, stages and numbers of their own: STAGES, the mind map and the study path do not list them, and "Notes 3" on
   screen is lesson 24 in LESSONS and in every address. The notes behind each lesson are in notelist.ts. */
export const NOTES_FROM = 22;
export const NOTE_STAGES: Stage[] = [
  { key: "start", n: 1, name: "Start here", ask: "What am I looking at?", blurb: "What crypto-notes is and how far to trust it, then the few ideas every other lesson leans on.", lessons: [22, 23] },
  { key: "public", n: 2, name: "Secrets in public", ask: "Can strangers share a secret?", blurb: "How two people agree on a secret in the open, from a pile of puzzles to the newest proposals.", lessons: [24, 25, 26, 27] },
  { key: "hard", n: 3, name: "What keeps secrets safe", ask: "Which problems are really hard?", blurb: "The puzzles that new encryption rests on, and what the broken designs have in common.", lessons: [28, 29] },
  { key: "tools", n: 4, name: "Everyday tools, up close", ask: "Are hashes and ciphers strong enough?", blurb: "Hashes, ciphers and secret sharing: what is proved about the designs behind everyday tools, and what is not.", lessons: [30, 31, 32] },
  { key: "quantum", n: 5, name: "Quantum computers", ask: "What changes, and what does not?", blurb: "What a quantum computer speeds up, what it does not, and the standards built to withstand it.", lessons: [33, 34] },
  { key: "wild", n: 6, name: "Out in the wild", ask: "Where does this meet real money?", blurb: "Bitcoin, Zcash, shared signing keys, passwords and lotteries.", lessons: [35, 36, 37, 38] },
  { key: "limits", n: 7, name: "What computers cannot do", ask: "Are some questions out of reach?", blurb: "Why hardness is so hard to prove, and questions that no program can answer.", lessons: [39, 40] },
  { key: "proof", n: 8, name: "Proof you can check", ask: "Why believe any of it?", blurb: "How a computer checks a proof, and what is left to trust.", lessons: [41] },
];
export const NOTE_ORDER: number[] = NOTE_STAGES.flatMap(st => st.lessons);
export const isNote = (n: number) => NOTE_ORDER.includes(n);
/** The number a Notes lesson has on screen: lesson 24 is Notes 3. */
export const noteNo = (n: number) => n - NOTES_FROM + 1;
export function noteStageOf(n: number): Stage | undefined { return NOTE_STAGES.find(st => st.lessons.includes(n)); }
/** How many lessons the hub has without the Notes section, the glossary included. */
export const HUB_LESSONS = LESSONS.length - NOTE_ORDER.length;
/** How a lesson is named beside its title: "CS 5", or "Notes 3" in the Notes section. */
export const lessonTag = (n: number) => (isNote(n) ? `Notes ${noteNo(n)}` : `CS ${n}`);
/** The same where the hub says "Lesson 5": "Lesson 5" or "Notes 3". */
export const lessonWord = (n: number) => (isNote(n) ? `Notes ${noteNo(n)}` : `Lesson ${n}`);
/** What a level asks of the reader. The hub's own words name certificates and TLS, which a Notes lesson does not need. */
const NOTE_LEVELS: Record<LevelKey, string> = {
  entry: "Needs no prior knowledge.",
  beginner: "Needs only the ideas of Notes 2: keys, hashes and steps that are hard to undo.",
  intermediate: "Builds on one or two earlier Notes lessons.",
  advanced: "The hardest ideas of the section, still told without formulas.",
};
export const levelBlurb = (n: number, level: LevelKey) => (isNote(n) ? NOTE_LEVELS[level] : LEVEL_INFO[level].blurb);
