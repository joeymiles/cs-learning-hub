/* Which words the pages mark, and what each of them says when it is clicked. The kit draws them (kit/words.tsx).
   The words and their meanings are not written here. They come from the glossary (lessons/lesson20.tsx) and, in the
   Notes lessons, also from the key terms those lessons give themselves (notedata.ts). This file only says how a text
   writes an entry beside its own name, and where a word that looks like an entry means something else.
   To add a word, add it to the glossary, and add a line here only if the texts write it in another way too. A line here
   that names no entry stops the build (tooling/validate_words.cjs). */
import type { WordBook, WordEntry } from "../kit/words";
import { GLOSSARY } from "../lessons/lesson20";
import { NOTE_TERMS } from "./notedata";
import { GLOSSARY_N, isNote } from "./registry";

/** Beside the entry's own name. Small letters also match capitals; capitals match only themselves. Every form also
    matches with a plural ending and at the start of a sentence (Managed PKI), so neither is listed. */
export const FORMS: Record<string, string[]> = {
  "ACDI": ["automated cryptography discovery and inventory"],
  "ACME": ["automatic certificate management environment"],
  "ADCS": ["AD CS", "active directory certificate services"],
  "AEAD": ["authenticated encryption"],
  "AES": ["AES-128", "AES-192", "AES-256", "advanced encryption standard"],
  "AIA": ["authority information access"],
  "AKI / SKI": ["AKI", "SKI", "authority key identifier", "subject key identifier"],
  "BR": ["baseline requirement"],
  "CA": ["certificate authority", "certification authority"],
  "CA/B Forum": ["CA/Browser Forum"],
  "CAA": ["certification authority authorization"],
  "CBOM": ["cryptographic bill of materials"],
  "CC / EAL": ["common criteria", "EAL", "EAL4", "EAL4+"],
  "CDN": ["content delivery network"],
  "CDP": ["CRL distribution point"],
  "CLM": ["certificate lifecycle management"],
  "CMP": ["certificate management protocol"],
  "CMS": ["cryptographic message syntax"],
  "CMVP": ["cryptographic module validation program"],
  "CAVP": ["cryptographic algorithm validation program"],
  "CN": ["common name"],
  "CNSA 2.0": ["CNSA"],
  "CP / CPS": ["CP / CPS", "CP/CPS", "CP", "CPS", "certificate policy", "certification practice statement"],
  "CRL": ["certificate revocation list"],
  "CRQC": ["cryptographically relevant quantum computer"],
  "CSR": ["certificate signing request"],
  "CT": ["certificate transparency"],
  "DCV": ["domain control validation", "domain validation"],
  "DH": ["diffie–hellman", "diffie-hellman"],
  "DV / OV / EV": ["DV/OV/EV", "DV, OV and EV", "OV/EV", "OV and EV", "DV", "OV", "EV", "organization validation", "extended validation"],
  "ECC": ["elliptic curve cryptography", "elliptic-curve cryptography"],
  "EdDSA": ["Ed25519", "Ed448"],
  "EKU": ["extended key usage", "enhanced key usage"],
  "End entity": ["end-entity"],
  "ESC1–16": ["ESC1", "ESC2", "ESC3", "ESC4", "ESC5", "ESC6", "ESC7", "ESC8", "ESC9", "ESC10", "ESC11", "ESC12", "ESC13", "ESC14", "ESC15", "ESC16"],
  "EST": ["enrollment over secure transport"],
  "FIPS 140-3": ["FIPS 140"],
  "FN-DSA": ["Falcon"],
  "GCM": ["AES-GCM", "AES-128-GCM", "AES-256-GCM"],
  "HMAC": ["HMAC-SHA256", "HMAC-SHA-256"],
  "HNDL": ["harvest now, decrypt later"],
  "HSM": ["hardware security module"],
  "JCE / JCA": ["JCA/JCE", "JCE/JCA", "JCE", "JCA", "java cryptography architecture", "java cryptography extension"],
  "KEM": ["key encapsulation mechanism"],
  "Keystore / truststore": ["keystore", "truststore"],
  "KMS": ["key management service"],
  "KRL": ["key revocation list"],
  "KSP": ["key storage provider"],
  "KU": ["key usage"],
  "LAMPS / PLANTS": ["LAMPS", "PLANTS"],
  "MAC": ["message authentication code"],
  "ML-DSA": ["ML-DSA-44", "ML-DSA-65", "ML-DSA-87", "Dilithium"],
  "ML-KEM": ["ML-KEM-512", "ML-KEM-768", "ML-KEM-1024", "Kyber"],
  "MPIC": ["multi-perspective issuance corroboration"],
  "MPKI": ["managed PKI"],
  "MTC": ["merkle tree certificate"],
  "mTLS": ["mutual TLS"],
  "NDES": ["network device enrollment service"],
  "OCSP": ["online certificate status protocol"],
  "OID": ["object identifier"],
  "PAM": ["privileged access management"],
  "PFS": ["perfect forward secrecy", "forward secrecy"],
  "PKCS#1": ["PKCS #1"], "PKCS#7": ["PKCS #7"], "PKCS#8": ["PKCS #8"], "PKCS#10": ["PKCS #10"], "PKCS#11": ["PKCS #11"], "PKCS#12": ["PKCS #12", "PKCS12"],
  "PKI": ["public key infrastructure", "public-key infrastructure"],
  "PQC": ["post-quantum cryptography"],
  "PQOOC": ["peacock"],
  "RA": ["registration authority"],
  "SAN": ["subject alternative name"],
  "SCEP": ["simple certificate enrollment protocol"],
  "SCT": ["signed certificate timestamp"],
  "SHA": ["SHA-1", "SHA-2", "SHA-3", "SHA-224", "SHA-256", "SHA-384", "SHA-512", "SHA256", "SHA384"],
  "SLH-DSA": ["SPHINCS+"],
  "SNI": ["server name indication"],
  "TLS": ["TLS 1.0", "TLS 1.1", "TLS 1.2", "TLS 1.3"],
  "TOFU": ["trust on first use"],
  "TPM": ["trusted platform module"],
  "VA": ["validation authority"],
};
/** Looks like a word of the list and is none. */
export const NOT = ["certificate policies", "MAC address", "cloud provider", "identity provider", "service provider", "KU Leuven", "CNSA 1.0", "outside CNSA", "ECDH cipher", "ECDHE cipher", "SCT type", "round key", "quantum state", "to share", "can share", "people share", "which share", "both share", "together mask"];
/** Marked in these lessons and pages only: elsewhere the word is an everyday one, or means something else. */
export const ONLY: Record<string, (number | string)[]> = {
  "Provider": [10],
};

/** The key terms of the Notes lessons are marked in the lessons that list them. These are marked in every Notes lesson
    and on Who is who, because they mean the same in all of them. */
export const NOTE_WIDE = ["128-bit security", "Assumption", "Axiom", "Best attack known", "Cipher", "Clock arithmetic", "Collision", "Digital signature", "Error-correcting code", "FAEST", "Formal proof", "FrodoKEM", "FROST", "Grover's algorithm", "Halting problem", "Hash function", "HQC", "Ideal cipher", "Ideal hash (random oracle)", "Key agreement", "Key schedule", "Lean", "Learning parity with noise (LPN)", "Learning with errors (LWE)", "Lower bound", "Merkle's puzzles", "Minicrypt", "ML-DSA", "ML-KEM", "Obfuscation", "One-time pad", "One-way function", "P against NP", "Peer review", "Prime field", "Public-key encryption", "Schnorr signature", "Secret sharing", "Shor's algorithm", "Simon's algorithm", "Superposition", "Trapdoor", "Undecidable", "XOR", "Zero-knowledge proof"];
/** Written in the same way as FORMS, but in place of the term's own name. A name with a second one in brackets matches
    by both, so those need no line. An empty list: never marked. */
export const NOTE_FORMS: Record<string, string[]> = {
  "Best attack known": ["best attack known", "best known attack"],
  "Broken (in this count)": [],
  "Constant-time code": ["constant-time code", "constant-time"],
  "Corners − edges + triangles": ["euler characteristic"],
  "Eavesdropper (Eve)": ["eavesdropper", "Eve"],
  "Grover's algorithm": ["grover's algorithm", "grover's search"],
  "Head start (the gap)": ["head start"],
  "Key agreement": ["key agreement", "key exchange"],
  "Lean": ["Lean"],
  "Logic gate": ["logic gate", "gate"],
  "Merkle's puzzles": ["merkle's puzzle", "merkle puzzle"],
  "Model of a processor": ["model of a processor", "model of the processor", "model of a chip", "model of the chip"],
  "P against NP": ["P against NP", "P versus NP", "P vs NP"],
  "Presentation of a group": ["presentation"],
  "Quadratic equations": ["quadratic equation"],
  "Simon's algorithm": ["simon's algorithm", "simon's trick", "simon's method", "simon's quantum trick"],
  "Stateful signing": ["stateful signing", "stateful"],
  "Threshold signing": ["threshold signing", "threshold signature"],
  "Zero-knowledge proof": ["zero-knowledge proof", "zero-knowledge"],
};

const P = "#/lesson/20?s=search-the-glossary&g=";
type Form = { text: string; exact: boolean; word: WordEntry | null };
const spellings = (f: string) => {
  const both = [f, /[^aeiou]y$/.test(f) ? f.slice(0, -1) + "ies" : f + "s"];
  return /^\p{Ll}+[ -].*\p{Lu}/u.test(f) ? [...both, ...both.map(x => x[0].toUpperCase() + x.slice(1))] : both;
};

/** Cuts a text at the words of a list. The words are found by their first run of letters and digits, the longest form
    first. What is part of a longer name (ML-KEM in X25519-ML-KEM, SHA in SHA-256, CA in example.CA) is not a word. */
function bookOf(list: { word: WordEntry; forms: string[] }[]): WordBook {
  const at = new Map<string, Form[]>();
  const add = (f: string, word: WordEntry | null) => {
    const key = (/[\p{L}\p{N}]+/u.exec(f) || [""])[0].toLowerCase();
    if (!at.has(key)) at.set(key, []);
    at.get(key)!.push({ text: f, exact: /\p{Lu}/u.test(f), word });
  };
  for (const f of NOT) for (const x of spellings(f)) add(x, null);       // first, so that it wins against a form of its length
  for (const { word, forms } of list) for (const f of forms) for (const x of spellings(f)) add(x, word);
  for (const forms of at.values()) forms.sort((a, b) => b.text.length - a.text.length);
  const found = new Map<string, ReturnType<WordBook["cut"]>>();
  const cut: WordBook["cut"] = text => {
    const known = found.get(text);
    if (known) return known;
    const out: ReturnType<WordBook["cut"]> = [], runs = /[\p{L}\p{N}]+/gu;
    let from = 0, m: RegExpExecArray | null;
    while ((m = runs.exec(text))) {
      const forms = at.get(m[0].toLowerCase()) || at.get(m[0].toLowerCase().replace(/s$/, ""));
      if (!forms || /[\p{L}\p{N}][-.]$|[_@#\\]$/u.test(text.slice(Math.max(0, m.index - 2), m.index))) continue;
      const f = forms.find(x => {
        const s = text.substr(m!.index, x.text.length), next = text.slice(m!.index + x.text.length, m!.index + x.text.length + 2);
        return (x.exact ? s === x.text : s.toLowerCase() === x.text) && !/^[\p{L}\p{N}_]|^-[\p{Lu}\p{N}]|^\.[\p{L}\p{N}]/u.test(next);
      });
      if (!f) continue;
      const end = m.index + f.text.length;
      if (f.word) {
        if (m.index > from) out.push(text.slice(from, m.index));
        out.push({ text: text.slice(m.index, end), word: f.word });
        from = end;
      }
      runs.lastIndex = end;
    }
    if (from < text.length) out.push(text.slice(from));
    if (found.size > 3000) found.clear();       // a number that runs in a text makes a new text each time
    found.set(text, out);
    return out;
  };
  return { cut };
}

/** A name as texts write it: in small letters, unless it has capitals beyond the first letter. */
const written = (name: string) => (/^\p{Lu}[^\p{Lu}]+$/u.test(name) ? name.toLowerCase() : name);
type Listed = { word: WordEntry; forms: string[] };
const glossaryWords = (page: number | string, link: boolean): Listed[] => GLOSSARY
  .filter(e => !ONLY[e.a] || ONLY[e.a].includes(page))
  .map(e => ({ word: { id: e.a, name: e.a, full: e.x, text: e.m, href: link ? P + encodeURIComponent(e.a) : undefined }, forms: [...(e.a.includes(" / ") ? [] : [written(e.a)]), ...(FORMS[e.a] || [])] }));
const noteWords = (page: number | string): Listed[] => NOTE_TERMS
  .filter(w => NOTE_WIDE.includes(w.name) || w.lessons.includes(Number(page)))
  .map(w => ({ word: { id: w.name, name: w.name, text: w.text }, forms: NOTE_FORMS[w.name] || (/^(.+) \((.+)\)$/.exec(w.name) || [w.name, w.name]).slice(1).map(written) }));
/** In the Notes lessons their own words come first: where both lists have one (ML-KEM), theirs is said in plainer words. */
const entries = (page: number | string, link: boolean): Listed[] => {
  const own = page === "people" || isNote(Number(page)) ? noteWords(page) : [];
  return [...own, ...glossaryWords(page, link).filter(g => !own.some(w => w.word.id === g.word.id))];
};

const books = new Map<string, WordBook>();
/** The words of a lesson (by its number) or of another page (by its name). link: the cards lead to the glossary; in the
    quiz's lesson panel they do not, because a link would leave the quiz. */
export function wordsOf(page: number | string, link = true): WordBook {
  const key = `${page} ${link}`;
  // The figures of the Notes lessons wait while a card is open. Those of the other lessons run on clocks of their own.
  if (!books.has(key)) books.set(key, { ...bookOf(entries(page, link)), captions: isNote(Number(page)) });
  return books.get(key)!;
}
/** Every lesson but the glossary itself, which is the list of the words. */
export const lessonWords = (n: number, link: boolean): WordBook | null => (n === GLOSSARY_N ? null : wordsOf(n, link));
/** The pages beyond the lessons that explain something in sentences. Not the quiz, where a meaning could give an answer
    away, not the maps, whose words are links already, and not the pages about the app. */
export function pageWords(p: string[]): WordBook | null {
  const name = p[0] === "notes" && p[1] === "people" ? "people" : p[0] === "toolbox" && !p[1] ? "" : p[0];
  return ["cases", "dates", "cert", "toolbox", "people"].includes(name) ? wordsOf(name) : null;
}
