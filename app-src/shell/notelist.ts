/* The notes behind the Notes lessons: their titles, their folders and which lesson each one belongs to. Data only, so
   that a lesson can import it. Every link is pinned to one commit, the one the lessons were written from: the page a
   reader opens is the page that was read. */
export const NOTES_REPO = "https://github.com/anthropics/crypto-notes";
export const NOTES_COMMIT = "a9d52cd52f439085d5bcb306a8c318cd258878e9";

/** Number of a note: its folder in the repository, and its title there. */
export const NOTES: Record<number, { folder: string; title: string }> = {
  1: { folder: "000001-threshold-ml-dsa", title: "Threshold ML-DSA" },
  3: { folder: "000003-fast-mlkem-mldsa", title: "Fast ML-KEM, ML-DSA and SHA-3" },
  4: { folder: "000004-fast-frodokem", title: "Fast FrodoKEM on x86-64 and Arm servers" },
  5: { folder: "000005-pq-voprf", title: "Sylvanite, a two-message post-quantum OPRF" },
  6: { folder: "000006-faest", title: "Threshold signing and a security proof for FAEST" },
  7: { folder: "000007-verified-ml-dsa", title: "ML-DSA with a security proof on the machine code" },
  9: { folder: "000009-hash-based-ppss", title: "Password-protected secret sharing from a hash function" },
  11: { folder: "000011-bitcoin-upgrade", title: "Notes on a design for a Bitcoin cryptography upgrade" },
  12: { folder: "000012-pq-zcash", title: "Exploring post-quantum cryptography through Zcash" },
  13: { folder: "000013-pq-vrf", title: "VRFs from hashes, ciphers and module-LWE" },
  14: { folder: "000014-standards", title: "Cryptographic standards in Lean, clause by clause" },
  15: { folder: "000015-processor-model", title: "A model of x86-64 and AArch64 for cryptographic code" },
  18: { folder: "000018-pke-from-three-xors", title: "Public-key encryption from three XORs and an AND gate" },
  19: { folder: "000019-walking-out-of-minicrypt", title: "Walking Out of Minicrypt" },
  20: { folder: "000020-unconditional-pke", title: "Unconditional fine-grained public-key encryption" },
  21: { folder: "000021-shannonkem-from-random-codes", title: "ShannonKEM: key encapsulation from decoding a random code" },
  26: { folder: "000026-ekex-from-code-equivalence", title: "eKEX: key exchange from plain code equivalence" },
  33: { folder: "000033-pke-from-small-obfuscator", title: "Public-key encryption from an obfuscator smaller than the truth table" },
  46: { folder: "000046-code-equivalence-search-to-decision", title: "Recognizing equivalent codes is as hard as finding the equivalence" },
  55: { folder: "000055-lpn-to-lwe", title: "LPN implies LWE with a small modulus" },
  81: { folder: "000081-quantum-secure-merkle-puzzles", title: "Merkle's quadratic gap survives quantum computers" },
  82: { folder: "000082-key-agreement-vs-small-memory", title: "Key agreement from a hash, if the eavesdropper has no room to sort" },
  83: { folder: "000083-merkle-optimal-ideal-cipher", title: "Merkle's puzzles are optimal for ideal ciphers too" },
  84: { folder: "000084-merkle-public-key-near-optimal", title: "Merkle's public key is nearly as short as possible" },
  88: { folder: "000088-unconditional-key-agreement-concrete", title: "Unconditional key agreement at a concrete size" },
  90: { folder: "000090-broken-pke-designs", title: "Which public-key designs get broken" },
  92: { folder: "000092-alekhnovich-kem-size-lower-bound", title: "Why encryption from random codes is so large" },
  94: { folder: "000094-sponge-quantum-indifferentiable", title: "The sponge is a random oracle up to the quantum collision attack" },
  95: { folder: "000095-quantum-collisions-need-memory", title: "Fast quantum collision finding needs memory" },
  96: { folder: "000096-shamir-prime-field-leakage-resilient", title: "Over a prime field, Shamir's scheme survives a leak from every share" },
  104: { folder: "000104-six-round-feistel-ideal-cipher", title: "Six Feistel rounds make an ideal cipher" },
  110: { folder: "000110-quantum-secure-luby-rackoff", title: "One more round makes Luby–Rackoff and Even–Mansour quantum-secure" },
  111: { folder: "000111-even-mansour-grover-optimal", title: "Grover's search is almost optimal against iterated Even–Mansour" },
  113: { folder: "000113-aes-like-t-wise-independence", title: "AES with independent round keys is almost t-wise independent" },
  118: { folder: "000118-secret-sharing-superlinear-shares", title: "Secret sharing needs superlinear shares" },
  139: { folder: "000139-p-needs-superlinear-circuits", title: "P does not have circuits of linear size" },
  140: { folder: "000140-aaronson-ambainis-proof", title: "A proof of the Aaronson–Ambainis conjecture" },
  142: { folder: "000142-four-sphere-recognition-undecidable", title: "No algorithm recognizes the 4-sphere" },
  189: { folder: "000189-two-relators-undecidable", title: "Two relators are enough for undecidability" },
  191: { folder: "000191-matrix-mortality-undecidable", title: "Mortality of 2×2 integer matrices is undecidable" },
};

/** The notes that a lesson is written from. The key is the lesson's number in LESSONS: Notes 1 is lesson 22. */
export const NOTES_BEHIND: Record<number, number[]> = {
  22: [],
  23: [],
  24: [81, 82, 83, 84, 88],
  25: [18, 33],
  26: [19, 26, 46],
  27: [20],
  28: [21, 55],
  29: [90, 92],
  30: [94, 95],
  31: [104, 110, 113],
  32: [96, 118],
  33: [111, 140],
  34: [3, 4, 7, 14],
  35: [11],
  36: [12],
  37: [1, 6],
  38: [5, 9, 13],
  39: [139],
  40: [142, 189, 191],
  41: [15],
};

/** The collection itself as an entry for LinkCards, for the two places where a reader starts: the Notes map and Notes 1.
    It leads to the front page as it is today, not to the commit above. */
export const SOURCE_CARD = { title: "Where this comes from: crypto-notes, published by Anthropic", site: "GitHub", href: NOTES_REPO };
export const noteUrl = (k: number) => `${NOTES_REPO}/blob/${NOTES_COMMIT}/notes/${NOTES[k].folder}/README.md`;
/** A note as an entry for LinkCards. */
export const noteCard = (k: number) => ({ title: `Note ${k} · ${NOTES[k].title}`, site: "GitHub", href: noteUrl(k) });
