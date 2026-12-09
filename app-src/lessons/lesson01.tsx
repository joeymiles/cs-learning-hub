// Lesson 1. Ported from the Grok Page source (pki12) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Button, Segmented, Input, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


type Actor = { id: string; label: string; sub?: string };
type Step = { from: string; to: string; label: string; detail: string };

function FlowPlayer({ actors, steps, height = 360 }: { actors: Actor[]; steps: Step[]; height?: number }) {
  const t = useGrokTheme();
  const [i, setI] = useState(0);
  const [p, setP] = useState(0);
  const [playing, setPlaying] = useState(true);
  const raf = useRef<number>(0);
  useEffect(() => {
    if (!playing) return;
    let last = performance.now();
    const tick = (now: number) => { const dt = Math.max(0, now - last); last = now; setP(prev => { const n = prev + dt / 1600; if (n >= 1.35) { setI(x => (x + 1) % steps.length); return 0; } return n; }); raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, steps.length]);
  const W = 1000; const top = 20; const boxH = 54; const rowGap = (height - top - boxH - 30) / Math.max(steps.length, 1);
  const xs = actors.map((_, k) => 130 + k * ((W - 260) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical; const cur = steps[i]; const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs><marker id="ah12" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
        {actors.map((a, k) => (
          <g key={a.id}>
            <line x1={xs[k]} x2={xs[k]} y1={top + boxH} y2={height - 10} stroke={t.border.default} strokeDasharray="4 5" />
            <rect x={xs[k] - 95} y={top} width={190} height={boxH} rx={10} fill={t.fill.secondary} stroke={cat[k % cat.length]} strokeWidth={2} />
            <text x={xs[k]} y={top + (a.sub ? 24 : 32)} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{a.label}</text>
            {a.sub && <text x={xs[k]} y={top + 42} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{a.sub}</text>}
          </g>
        ))}
        {steps.map((s, k) => {
          if (k > i) return null;
          const y = top + boxH + 24 + k * rowGap; const x1 = xOf(s.from), x2 = xOf(s.to); const self = x1 === x2; const active = k === i;
          const xe = active ? x1 + (x2 - x1) * prog : x2; const col = active ? t.text.accent : t.text.secondary;
          return (
            <g key={k} opacity={active ? 1 : 0.55}>
              {self ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#ah12)" /> : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? "url(#ah12)" : undefined} />}
              {active && !self && prog < 1 && <circle cx={xe} cy={y} r={8} fill={t.text.accent} />}
              <text x={self ? (x1 > W / 2 ? x1 - 12 : x1 + 50) : (x1 + x2) / 2} y={y - 7} textAnchor={self ? (x1 > W / 2 ? "end" : "start") : "middle"} fill={active ? t.text.primary : t.text.secondary} fontSize={13} fontWeight={active ? 600 : 400} fontFamily={t.font.family}>{`${k + 1}. ${s.label}`}</text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 8 }}>
        <Button label={playing ? "Pause" : "Play"} variant="primary" onClick={() => setPlaying(!playing)} />
        <Button label="Back" onClick={() => { setPlaying(false); setI((i - 1 + steps.length) % steps.length); setP(1); }} />
        <Button label="Step" onClick={() => { setPlaying(false); setI((i + 1) % steps.length); setP(1); }} />
        <Button label="Restart" onClick={() => { setI(0); setP(0); setPlaying(true); }} />
        <span style={{ color: t.text.secondary, fontSize: 14, fontFamily: t.font.family }}>Step {i + 1} of {steps.length}</span>
      </div>
      <StableCaption index={i} items={steps.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

function sha256(input: string): string {
  const bytes: number[] = Array.from(new TextEncoder().encode(input));
  const rr = (v: number, a: number) => (v >>> a) | (v << (32 - a));
  const H: number[] = [], K: number[] = [];
  const comp: Record<number, boolean> = {};
  let n = 0;
  for (let c = 2; n < 64; c++) {
    if (!comp[c]) {
      for (let i = 0; i < 313; i += c) comp[i] = true;
      H[n] = (Math.pow(c, 0.5) * 4294967296) | 0;
      K[n++] = (Math.pow(c, 1 / 3) * 4294967296) | 0;
    }
  }
  const bitLen = bytes.length * 8;
  bytes.push(0x80);
  while (bytes.length % 64 !== 56) bytes.push(0);
  const words: number[] = [];
  for (let i = 0; i < bytes.length; i++) words[i >> 2] = (words[i >> 2] || 0) | (bytes[i] << ((3 - (i % 4)) * 8));
  words.push((bitLen / 4294967296) | 0);
  words.push(bitLen | 0);
  let hash = H.slice(0, 8);
  for (let j = 0; j < words.length; j += 16) {
    const w = words.slice(j, j + 16);
    const old = hash.slice();
    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const w15 = w[i - 15], w2 = w[i - 2];
        w[i] = (w[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + w[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0;
      }
      const a = hash[0], e = hash[4];
      const t1 = (hash[7] + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & hash[5]) ^ (~e & hash[6])) + K[i] + w[i]) | 0;
      const t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]))) | 0;
      hash = [(t1 + t2) | 0, a, hash[1], hash[2], (hash[3] + t1) | 0, e, hash[5], hash[6]];
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + old[i]) | 0;
  }
  return hash.map(h => (h >>> 0).toString(16).padStart(8, "0")).join("");
}

function HashLab() {
  const t = useGrokTheme();
  const [a, setA] = useState("Pay Bob $100");
  const [b, setB] = useState("Pay Bob $900");
  const [g, setG] = useState(0);
  const ha = sha256(a), hb = sha256(b);
  useEffect(() => { let raf = 0; const s = performance.now(); const tick = (n: number) => { const v = Math.min(1, Math.max(0, n - s) / 1400); setG(v); if (v < 1) raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [a, b]);
  const toBits = (h: string) => h.split("").map(c => parseInt(c, 16).toString(2).padStart(4, "0")).join("");
  const ba = toBits(ha), bb = toBits(hb);
  let diff = 0; for (let i = 0; i < 256; i++) if (ba[i] !== bb[i]) diff++;
  const cell = 15, cols = 32;
  const shown = Math.floor(g * 256);
  return (
    <div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 260px" }}><Input label="Message A" value={a} onChange={setA} placeholder="Type any text" /></div>
        <div style={{ flex: "1 1 260px" }}><Input label="Message B (change one character)" value={b} onChange={setB} placeholder="Type almost the same text" /></div>
      </div>
      <div style={{ fontFamily: t.font.mono, fontSize: 13, color: t.text.secondary, marginTop: 12, wordBreak: "break-all", lineHeight: "20px" }}>
        <div>SHA-256(A) = <span style={{ color: t.text.primary }}>{ha}</span></div>
        <div>SHA-256(B) = <span style={{ color: t.text.primary }}>{hb}</span></div>
      </div>
      <svg viewBox={`0 0 ${cols * cell * 2 + 60} ${8 * cell + 40}`} width="100%" style={{ display: "block", marginTop: 10 }}>
        {[0, 1].map(side => (
          <g key={side} transform={`translate(${side * (cols * cell + 60)}, 20)`}>
            <text x={0} y={-6} fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{side === 0 ? "256 output bits of A" : "Bits of B (filled = differs from A)"}</text>
            {Array.from({ length: 256 }).map((_, k) => {
              const x = (k % cols) * cell, y = Math.floor(k / cols) * cell;
              const on = k < shown;
              const bit = side === 0 ? ba[k] : bb[k];
              const differs = ba[k] !== bb[k];
              const fill = !on ? t.fill.secondary : side === 0 ? (bit === "1" ? t.dataviz.categorical[0] : t.fill.secondary) : differs ? t.dataviz.categorical[1] : t.fill.secondary;
              return <rect key={k} x={x + 1} y={y + 1} width={cell - 2} height={cell - 2} rx={2} fill={fill} />;
            })}
          </g>
        ))}
      </svg>
      <div style={{ fontFamily: t.font.family, fontSize: 15, color: t.text.primary, marginTop: 6 }}>{a === b ? "Same input, same hash: hashing is deterministic." : `${diff} of 256 bits differ (${Math.round(diff / 2.56)}%). A good hash flips about half the bits for any change — the "avalanche effect".`}</div>
    </div>
  );
}

function PaintMix() {
  const t = useGrokTheme();
  const [k, setK] = useState(0);
  useEffect(() => { const h = setInterval(() => setK(x => (x + 1) % 6), 2200); return () => clearInterval(h); }, []);
  const pub = t.dataviz.categorical[1], aSec = t.dataviz.categorical[0], bSec = t.dataviz.categorical[2];
  const msgs = [
    "Both sides agree on public parameters (the curve and its starting point G). Everyone, including an eavesdropper, can see these.",
    "Alice picks a random private number a; Bob picks a random private number b. These never leave their machines.",
    "Each computes a public share: Alice sends A = a·G, Bob sends B = b·G. Going from A back to a is the hard problem.",
    "The eavesdropper sees G, A and B — but cannot combine two public shares into the secret.",
    "Alice computes a·B, Bob computes b·A. Both equal a·b·G: the same shared secret, never sent over the wire.",
    "The shared secret feeds a key-derivation function (HKDF in TLS 1.3) to make the symmetric session keys (e.g. AES-GCM).",
  ];
  const blob = (x: number, y: number, cols: string[], label: string, show: boolean) => (
    <g opacity={show ? 1 : 0.12} style={{ transition: "opacity .6s" }}>
      {cols.map((c, i) => <circle key={i} cx={x + (i - (cols.length - 1) / 2) * 16} cy={y} r={24} fill={c} opacity={0.85} />)}
      <text x={x} y={y + 46} textAnchor="middle" fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>{label}</text>
    </g>
  );
  const travel = k === 2 ? 1 : k > 2 ? 1 : 0;
  return (
    <div>
      <svg viewBox="0 0 1000 340" width="100%">
        <text x={150} y={30} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>Alice</text>
        <text x={500} y={30} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>Public wire (Eve listens)</text>
        <text x={850} y={30} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>Bob</text>
        <line x1={500} y1={45} x2={500} y2={300} stroke={t.border.default} strokeDasharray="5 5" />
        {blob(500, 80, [pub], "public G", k >= 0)}
        {blob(150, 100, [aSec], "private a", k >= 1)}
        {blob(850, 100, [bSec], "private b", k >= 1)}
        {blob(150 + (430 - 150) * travel * (k >= 2 ? 1 : 0), 190, [pub, aSec], "A = a·G", k >= 2)}
        {blob(850 - (850 - 570) * travel * (k >= 2 ? 1 : 0), 190, [pub, bSec], "B = b·G", k >= 2)}
        {k === 3 && <text x={500} y={270} textAnchor="middle" fill={t.text.danger} fontSize={14} fontWeight={600} fontFamily={t.font.family}>Eve has G, A, B — still no secret</text>}
        {blob(150, 270, [pub, aSec, bSec], "a·B = shared secret", k >= 4)}
        {blob(850, 270, [pub, bSec, aSec], "b·A = same secret", k >= 4)}
      </svg>
      <StableCaption index={k} style={{ marginTop: 0 }} items={msgs.map((m, j) => <><b>{j + 1}/6.</b> {m}</>)} />
      <div style={{ fontFamily: t.font.family, fontSize: 13, color: t.text.tertiary, marginTop: 6 }}>Paint-mixing is only an analogy: mixing paint is easy and un-mixing is hard, just as computing a·G is easy and recovering a is hard.</div>
    </div>
  );
}

function ForwardSecrecy() {
  const t = useGrokTheme();
  const [mode, setMode] = useState<"pfs" | "rsa">("pfs");
  const [x, setX] = useState(0);
  useEffect(() => { let raf = 0; let last = performance.now(); const tick = (n: number) => { setX(v => (v + Math.max(0, n - last) / 9000) % 1); last = n; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [mode]);
  const sessions = [0.1, 0.25, 0.4, 0.55];
  const leak = 0.72;
  const W = 1000;
  const px = (f: number) => 60 + f * 880;
  const leaked = x > leak;
  return (
    <div>
      <Segmented options={[{ value: "pfs", label: "ECDHE (forward secrecy)" }, { value: "rsa", label: "Old RSA key transport (no FS)" }]} value={mode} onChange={v => setMode(v as "pfs" | "rsa")} />
      <svg viewBox={`0 0 ${W} 230`} width="100%" style={{ marginTop: 10 }}>
        <line x1={60} y1={120} x2={940} y2={120} stroke={t.border.strong} strokeWidth={2} />
        <text x={60} y={150} fill={t.text.tertiary} fontSize={12} fontFamily={t.font.family}>time →</text>
        {sessions.map((s, i) => {
          const done = x > s;
          const broken = leaked && mode === "rsa";
          return (
            <g key={i} opacity={done ? 1 : 0.25}>
              <rect x={px(s) - 50} y={70} width={100} height={36} rx={8} fill={broken ? t.fill.dangerSubtle : t.fill.successSubtle} stroke={broken ? t.text.danger : t.text.success} />
              <text x={px(s)} y={93} textAnchor="middle" fill={t.text.primary} fontSize={12} fontFamily={t.font.family}>{`Session ${i + 1}`}</text>
              <text x={px(s)} y={185} textAnchor="middle" fill={broken ? t.text.danger : t.text.secondary} fontSize={11} fontFamily={t.font.family}>{broken ? "decryptable" : mode === "pfs" ? "own ephemeral key" : "key wrapped by server RSA"}</text>
              <text x={px(s)} y={60} textAnchor="middle" fill={t.text.tertiary} fontSize={11} fontFamily={t.font.family}>recorded by attacker</text>
            </g>
          );
        })}
        <g opacity={leaked ? 1 : 0.25}>
          <rect x={px(leak) - 70} y={100} width={140} height={40} rx={8} fill={t.fill.warningSubtle} stroke={t.text.warning} />
          <text x={px(leak)} y={125} textAnchor="middle" fill={t.text.primary} fontSize={12} fontWeight={600} fontFamily={t.font.family}>Server key stolen</text>
        </g>
        <circle cx={px(x)} cy={120} r={8} fill={t.text.accent} />
        <text x={500} y={220} textAnchor="middle" fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{!leaked ? "Sessions happen; an attacker records the ciphertext…" : mode === "pfs" ? "Past sessions stay safe: their ephemeral keys were deleted." : "Every recorded session can now be decrypted."}</text>
      </svg>
    </div>
  );
}

const SYM: Step[] = [
  { from: "a", to: "b", label: "Share one secret key in advance", detail: "Both sides need the SAME key. Getting it there safely is the hard part (the key distribution problem)." },
  { from: "a", to: "a", label: "Encrypt with AES-256-GCM", detail: "Fast: modern CPUs have AES instructions and encrypt gigabytes per second." },
  { from: "a", to: "b", label: "Send ciphertext", detail: "Unreadable without the key. GCM also adds an authentication tag so tampering is detected." },
  { from: "b", to: "b", label: "Decrypt with the same key", detail: "Same key locks and unlocks." },
];
const ASYM: Step[] = [
  { from: "b", to: "a", label: "Bob publishes his PUBLIC key", detail: "Anyone may have it, usually inside a certificate." },
  { from: "a", to: "a", label: "Encrypt or key-agree using Bob's public key", detail: "Slow math (RSA, elliptic curves, or ML-KEM). Used on small things: keys and signatures, not bulk data." },
  { from: "a", to: "b", label: "Send result", detail: "Only the holder of the matching PRIVATE key can recover it." },
  { from: "b", to: "b", label: "Bob uses his PRIVATE key", detail: "No secret had to be shared in advance. That is the breakthrough of public-key cryptography." },
];
const HYB: Step[] = [
  { from: "a", to: "b", label: "Handshake: public-key key exchange (ECDHE / ML-KEM)", detail: "Asymmetric crypto agrees on a fresh shared secret." },
  { from: "b", to: "a", label: "Certificate + signature proves who the server is", detail: "Asymmetric signatures (RSA / ECDSA) stop a man-in-the-middle." },
  { from: "a", to: "a", label: "Derive symmetric session keys (HKDF)", detail: "The shared secret becomes AES or ChaCha20 keys." },
  { from: "a", to: "b", label: "Bulk data with AES-GCM", detail: "Every real protocol (TLS, SSH, VPNs) is this hybrid: asymmetric to agree and authenticate, symmetric to move data." },
];

const P = "#/page/";

export default function CryptoBasics() {
  const t = useGrokTheme();
  const [m, setM] = useState<"sym" | "asym" | "hyb">("hyb");
  return (
    <Page title="CS 1 · Crypto basics: symmetric, asymmetric, hashes and key exchange" width="wide" summary="The building blocks under every certificate: two kinds of keys, hashes, MACs, signatures, key exchange, forward secrecy and randomness. Each section opens in plain English; click the ▸ lines to go deeper. Facts checked 4 Dec 2026.">
      <TableOfContents items={[
        { label: "In plain English" }, { label: "Symmetric vs asymmetric" }, { label: "Hashes: fingerprints for data" }, { label: "MACs and HMAC" },
        { label: "Signatures vs encryption" }, { label: "Key exchange: Diffie-Hellman and ECDHE" }, { label: "Forward secrecy" }, { label: "Randomness and entropy" },
        { label: "AES-256 vs SHA-256 vs RSA-2048" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>Cryptography does four jobs: keep data secret (confidentiality), detect changes (integrity), prove who sent it (authentication), and make the sender unable to deny it later (non-repudiation). Three tools do almost all of it: symmetric encryption, public-key (asymmetric) cryptography, and hash functions.</Text>
        <Fold title="How the pieces combine" hint="the one-paragraph version">
          <Text>Real systems always combine them. TLS, SSH and VPNs use public-key math to agree on a key and prove identity, then switch to fast symmetric encryption for the data.</Text>
          <Fold title="Which job maps to which tool" level={2}>
            <Table columns={["Job", "Tool", "Example"]} rows={[
              ["Confidentiality", "Symmetric cipher", "AES-256-GCM"],
              ["Integrity", "Hash / MAC / AEAD tag", "SHA-256, HMAC, GCM tag"],
              ["Authentication", "Digital signature + certificate", "ECDSA, RSA, ML-DSA"],
              ["Key agreement", "Public-key key exchange", "ECDHE, ML-KEM"],
              ["Non-repudiation", "Digital signature", "Code signing, document signing"],
            ]} />
            <Fold title="Edge case: using the wrong tool" level={3}>
              <Text>Encrypting without authenticating lets an attacker flip bits undetected; hashing a password with plain SHA-256 is too fast to resist guessing; using a MAC where you need a signature leaves no proof of who made it. Pick the tool for the job, not the familiar name.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Symmetric vs asymmetric">
        <Text>Symmetric: one shared key (AES). Asymmetric: a public/private key pair (RSA, ECC, ML-KEM). "Hybrid" is what TLS actually does.</Text>
        <Segmented options={[{ value: "sym", label: "Symmetric" }, { value: "asym", label: "Asymmetric" }, { value: "hyb", label: "Hybrid (real life)" }]} value={m} onChange={v => setM(v as "sym" | "asym" | "hyb")} />
        <FlowPlayer key={m} actors={[{ id: "a", label: "Alice", sub: "client" }, { id: "b", label: "Bob", sub: "server" }]} steps={m === "sym" ? SYM : m === "asym" ? ASYM : HYB} height={330} />
        <Fold title="How it works" hint="speed, key counts, where each is used">
          <Table columns={["", "Symmetric", "Asymmetric (public-key)"]} rows={[
            ["Keys", "One shared secret key", "Key pair: public + private"],
            ["Examples", "AES-128/256, ChaCha20", "RSA, ECDSA, Ed25519, ECDH, ML-KEM, ML-DSA"],
            ["Speed", "Very fast (bulk data)", "Hundreds to thousands of times slower"],
            ["Main problem", "How do both sides get the key safely?", "How do you know a public key really belongs to Bob? (answer: certificates / PKI)"],
            ["Keys needed for 100 people", "4,950 pairwise keys (n(n−1)/2)", "100 key pairs"],
            ["Quantum impact", "Grover's algorithm at most halves the key length in bits (AES-256 keeps about 128-bit strength); AES-256 stays strong", "Shor's algorithm breaks RSA and ECC entirely (see CS 2 and 18)"],
          ]} />
          <Fold title="Technical detail" level={2} hint="modes, AEAD, key sizes">
            <Text>AES is a block cipher: it scrambles 128-bit blocks. A mode of operation turns it into something usable. Modern protocols use AEAD modes (Authenticated Encryption with Associated Data), which encrypt and produce an authentication tag in one step: AES-GCM (Galois/Counter Mode) and ChaCha20-Poly1305. TLS 1.3 allows only AEAD ciphers.</Text>
            <Text>AES key sizes are 128, 192 or 256 bits. AES-128 has about 128-bit security today. NSA's CNSA (Commercial National Security Algorithm) suites require AES-256 for national security systems; NIST still approves AES-128.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Never reuse a GCM nonce with the same key: it leaks the authentication key and can expose plaintext.",
                "Old modes like ECB leak patterns (the famous 'ECB penguin'); CBC as old TLS used it (MAC first, then encrypt) allowed padding-oracle attacks (e.g. POODLE, Lucky 13).",
                "3DES and RC4 are retired; you may still find them in legacy configs during inventory.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Hashes: fingerprints for data">
        <Text>A hash function turns any input into a short, fixed-size fingerprint. Same input, same fingerprint; change one character and the fingerprint looks completely different; and you can't run it backwards. Try it — this is real SHA-256 running in your browser.</Text>
        <HashLab />
        <Fold title="How it works" hint="the three security properties">
          <Table columns={["Property", "Plain meaning", "Why PKI cares"]} rows={[
            ["Preimage resistance", "Given a hash, you can't find an input that makes it", "Passwords and commitments stay hidden"],
            ["Second-preimage resistance", "Given one input, you can't find a different input with the same hash", "Nobody can swap a signed document for another"],
            ["Collision resistance", "You can't find ANY two inputs with the same hash", "A CA signs a hash of the certificate; a collision could let an attacker forge a cert"],
          ]} />
          <Fold title="Technical detail" level={2} hint="SHA-1, SHA-2, SHA-3">
            <BulletList items={[
              "SHA-2 family (FIPS 180-4): SHA-256, SHA-384, SHA-512. The most used hashes for certificate signatures today.",
              "SHA-3 (FIPS 202) is a different internal design (Keccak), a backup if SHA-2 ever weakens. SLH-DSA (CS 18) can be built on SHA-2 or SHAKE.",
              "SHA-1 is broken for collisions: researchers produced a real collision (SHAttered, 2017). Public CAs stopped SHA-1 TLS certs years ago.",
              "MD5 is long broken: the 2008 rogue-CA attack and the Flame malware (2012) used MD5 collisions to forge certificates.",
              "Quantum: Grover-style search gives at most a square-root speed-up, so SHA-256 and SHA-384 stay strong; CNSA 2.0 picks SHA-384/512.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "A certificate 'thumbprint' or 'fingerprint' (Windows shows SHA-1 by default) is just a hash of the whole cert. It identifies the cert; it is not a security control by itself.",
                "Passwords need slow, salted hashes (bcrypt, scrypt, Argon2, PBKDF2) — not a single fast SHA-256.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="MACs and HMAC">
        <Text>A MAC (Message Authentication Code) is a hash with a secret key mixed in. Anyone can compute a plain hash, but only someone holding the key can compute the right MAC — so it proves the message wasn't changed AND came from someone with the key.</Text>
        <Fold title="How it works" hint="HMAC in one picture">
          <Text>HMAC (Hash-based MAC, RFC 2104) runs the hash twice with the key mixed in: HMAC(K, m) = H((K ⊕ opad) ‖ H((K ⊕ ipad) ‖ m)). The double wrap stops "length-extension" tricks that break the naive H(key ‖ message).</Text>
          <BulletList items={[
            "Where you meet it: ACME External Account Binding (an HMAC key ties ACME to your DigiCert/Sectigo account — CS 13), JWT tokens signed with HS256, API request signing, TLS 1.2's PRF, TLS 1.3's HKDF key schedule.",
            "MAC vs signature: a MAC uses one shared secret, so either side could have made it — no non-repudiation. A digital signature uses a private key only one party holds.",
          ]} />
          <Fold title="Technical detail" level={2}>
            <Text>HKDF (RFC 5869) is built on HMAC and turns one shared secret into many independent keys (client key, server key, IVs). AEAD tags (GCM's GHASH, Poly1305) are MACs built into the cipher mode, which is why TLS 1.3 no longer needs a separate HMAC per record.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={["Compare MACs in constant time; an early-exit string compare leaks timing and enables forgery.", "Truncating a MAC tag weakens it; keep full-length tags unless a standard says otherwise.", "Never use the same key for HMAC and encryption."]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Signatures vs encryption">
        <Text>Signing uses YOUR private key (proves who). Encrypting uses the RECIPIENT's public key (keeps it secret). Certificates are all about signatures; the animation is on CS 3.</Text>
        <Fold title="How it works" hint="hash, then sign">
          <Table columns={["", "Digital signature", "Public-key encryption / key exchange"]} rows={[
            ["Key used to create", "Signer's private key", "Recipient's public key (or both sides' ephemeral keys)"],
            ["Key used to check / open", "Signer's public key", "Recipient's private key"],
            ["What it gives", "Integrity + authenticity + non-repudiation", "Confidentiality"],
            ["Algorithms today", "RSA (PKCS#1 v1.5, PSS), ECDSA, Ed25519, ML-DSA, SLH-DSA", "ECDHE, ML-KEM; RSA key transport only in old TLS 1.2"],
            ["In a certificate", "The CA's signature over the cert; the server's CertificateVerify", "The cert's public key may be used for key exchange only in old TLS"],
          ]} />
          <Fold title="Technical detail" level={2}>
            <Text>A signature is computed over a hash of the message, not the message itself (sign(SHA-256(m))). That is why hash strength matters: a collision lets an attacker reuse a signature on a different document.</Text>
            <Text>Key Usage in X.509 records which job a key may do: digitalSignature for signing, keyEncipherment for RSA key transport, keyAgreement for (EC)DH. Since TLS 1.3 removed RSA key transport, server keys only need digitalSignature (CS 4).</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={["RSA signatures come in two paddings: PKCS#1 v1.5 (common in certificates) and PSS (preferred for new designs); they are not interchangeable.", "Avoid using one key for both signing and encryption; it widens the attack surface. RSA certificates for TLS 1.2 often allowed both (Digital Signature plus Key Encipherment, CS 4).", "'Signing with the public key' is a myth: verification uses the public key, signing never does."]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Key exchange: Diffie-Hellman and ECDHE">
        <Text>Two parties who have never met can agree on a shared secret over a wire an attacker is watching. Each keeps a private random number, sends a public share, and both arrive at the same secret that never crossed the wire.</Text>
        <PaintMix />
        <Fold title="How it works" hint="DH, ECDH, ECDHE">
          <BulletList items={[
            "DH (Diffie-Hellman, 1976) does this with modular exponentiation: g^a mod p.",
            "ECDH does the same with elliptic-curve point multiplication: a·G. Much smaller keys for the same strength (X25519, P-256, P-384).",
            "ECDHE: the trailing E means Ephemeral — a fresh key pair for every connection, thrown away afterwards. That is what gives forward secrecy.",
            "Key exchange alone does not prove WHO you're talking to. An active man-in-the-middle could run two exchanges. That's why the server also signs the handshake with its certificate key.",
          ]} />
          <Fold title="Technical detail" level={2} hint="KEMs and post-quantum">
            <Text>A KEM (Key Encapsulation Mechanism) is the post-quantum way to do the same job: the client sends a public key, the server "encapsulates" a random secret into a ciphertext, the client "decapsulates" it. ML-KEM (FIPS 203) is the standard KEM. Browsers today combine both — X25519 plus ML-KEM-768 — in one hybrid group called X25519MLKEM768 (RFC 10024). Details on CS 18.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Static (non-ephemeral) DH or ECDH keys lose forward secrecy; TLS 1.3 removed them.",
                "Weak or shared DH groups enabled the Logjam attack (2015); TLS 1.3 only allows named, vetted groups.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Forward secrecy">
        <Text>Forward secrecy (FS, also "perfect forward secrecy", PFS) means stealing a server's private key tomorrow does not unlock the traffic you recorded yesterday. Toggle the modes to see why.</Text>
        <ForwardSecrecy />
        <Fold title="How it works">
          <Text>With old TLS 1.2 "RSA key transport", the client encrypted the session secret with the server's long-term RSA public key. Anyone who recorded traffic and later got that private key could decrypt everything. With ECDHE each session's secret comes from throwaway keys, and the certificate key is only used to sign. TLS 1.3 made forward secrecy mandatory for every certificate-based handshake.</Text>
          <Fold title="Edge cases" level={2} hint="why it matters for PQC">
            <BulletList items={[
              "Forward secrecy protects against a stolen key, not against breaking the key exchange math itself. A future quantum computer that breaks ECDHE can decrypt recorded sessions — the 'harvest now, decrypt later' threat. That is why browsers moved key exchange to hybrid ML-KEM first (CS 18).",
              "TLS inspection appliances that need the server's private key to passively decrypt traffic stop working with ECDHE; they must terminate TLS instead (like a load balancer doing SSL bridging, CS 13).",
              "Session tickets and resumption keys can weaken FS if the ticket key is long-lived; rotate them.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="Randomness and entropy">
        <Text>Every key starts as a random number. If the randomness is weak or predictable, the strongest algorithm is worthless. Entropy is a measure of how unpredictable that randomness really is.</Text>
        <Fold title="How it works">
          <BulletList items={[
            "Operating systems collect noise (hardware events, CPU instructions like RDRAND) and feed a CSPRNG (cryptographically secure pseudo-random number generator): /dev/urandom or getrandom() on Linux, BCryptGenRandom on Windows.",
            "HSMs (hardware security modules) have certified hardware random sources, one reason CAs generate keys inside them.",
            "NIST SP 800-90A/B/C define approved generators (DRBGs) and entropy sources; FIPS 140-3 validation tests them.",
          ]} />
          <Fold title="Real failures" level={2} hint="three famous cases">
            <BulletList items={[
              "Debian OpenSSL bug (2006–2008): a code change left only about 32,768 possible keys per type. Every affected SSH and TLS key had to be replaced.",
              "2012 'Mining your Ps and Qs' study: many embedded devices generated RSA keys at boot with too little entropy, so keys shared prime factors and could be factored instantly.",
              "ECDSA needs a fresh secret random number per signature; reusing it leaks the private key (the 2010 PlayStation 3 signing-key break).",
            ]} />
            <Fold title="What to do about it" level={3}>
              <BulletList items={["Generate keys on the target host or in an HSM after the OS has fully booted and seeded its generator.", "Inventory keys on embedded devices and appliances by creation date; first-boot keys are the risky ones.", "Prefer deterministic or hedged signing (Ed25519, RFC 6979 ECDSA) where possible."]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="AES-256 vs SHA-256 vs RSA-2048">
        <Text>Three different tools that share numbers. There is no standard "RSA-256": people usually mean RSA with SHA-256, AES-256, or a 256-bit elliptic curve.</Text>
        <Fold title="Comparison table" hint="name, kind, meaning, level, quantum outlook">
        <Text>256-bit RSA could be factored on a laptop; real RSA keys are 2048 bits or larger. The label sha256WithRSAEncryption in every cert means an RSA signature over a SHA-256 hash.</Text>
        <Table columns={["Name", "Kind", "What the number means", "Security level", "Quantum outlook"]} rows={[
          ["AES-256", "Symmetric cipher", "256-bit secret key", "256-bit", "Still strong (Grover only halves it in theory)"],
          ["SHA-256", "Hash function", "256-bit output fingerprint", "128-bit collision resistance", "Still strong"],
          ["RSA-2048", "Public-key (sign / encrypt)", "2048-bit modulus n = p × q", "About 112-bit", "Broken by Shor's algorithm on a large quantum computer"],
          ["ECDSA P-256", "Public-key (sign)", "256-bit elliptic-curve key", "About 128-bit", "Broken by Shor's algorithm"],
          ["sha256WithRSAEncryption", "Signature label", "RSA signature over a SHA-256 hash", "Set by the RSA key size", "Depends on RSA"],
        ]} />
        </Fold>
        <Fold title="Why a 2048-bit RSA key is 'only' 112-bit strength">
          <Text>Security level means "an attacker needs about 2^n operations". RSA keys must be much longer than symmetric keys because factoring has clever shortcuts (the General Number Field Sieve). NIST SP 800-57 equates RSA-2048 to 112 bits, RSA-3072 to 128, and P-256 to 128. CS 2 compares them.</Text>
          <Fold title="Edge case: public factoring records" level={2}>
            <Text>The largest RSA challenge number factored in public is RSA-896 (896 bits, 270 digits), announced 19 September 2026 using GPUs and classical methods; its author states it does not affect deployed RSA-2048 keys but warns RSA-1024 is within reach of large GPU fleets. Nobody has published factors of an RSA-2048 challenge number.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Real systems use hybrid crypto: public-key for the handshake and identity, AES-GCM for the data.",
          "The cert's key signs; it doesn't encrypt traffic anymore. Since TLS 1.3, session keys come from ephemeral ECDHE, so forward secrecy is the default.",
          "The quantum risk is mostly about the public-key half — RSA and ECC. AES-256 and SHA-384 are considered fine.",
          "There's no such thing as RSA-256; the label people see on certificates is RSA with SHA-256 (sha256WithRSAEncryption), and real RSA keys are 2048 bits or larger.",
          "If a device reused a GCM nonce or made its keys with weak randomness, replace the keys. A settings change does not fix it.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["Symmetric encryption", "One shared secret key both encrypts and decrypts (AES, ChaCha20)."],
          ["Asymmetric (public-key) cryptography", "A key pair: public key shared, private key secret; used for key exchange and signatures."],
          ["AES", "Advanced Encryption Standard: the standard symmetric block cipher (128/192/256-bit keys)."],
          ["AEAD", "Authenticated Encryption with Associated Data: encryption plus a tamper-detecting tag (AES-GCM, ChaCha20-Poly1305)."],
          ["GCM", "Galois/Counter Mode: the AEAD mode used with AES in TLS."],
          ["Hash function", "One-way function mapping any input to a fixed-size fingerprint."],
          ["Avalanche effect", "Changing one input bit flips about half the output bits."],
          ["Collision", "Two different inputs with the same hash; breaks signatures relying on that hash."],
          ["SHA-256", "Secure Hash Algorithm 2 with a 256-bit output; standard for cert signatures."],
          ["MAC", "Message Authentication Code: keyed checksum proving integrity and shared-key origin."],
          ["HMAC", "Hash-based MAC (RFC 2104); used in ACME EAB, JWT HS256, HKDF."],
          ["HKDF", "HMAC-based key derivation function that turns one secret into many keys (RFC 5869)."],
          ["Digital signature", "Value made with a private key over a hash; anyone verifies with the public key."],
          ["Non-repudiation", "The signer can't credibly deny signing, because only they hold the private key."],
          ["Diffie-Hellman (DH)", "Protocol for two parties to agree a shared secret over a public channel."],
          ["ECDHE", "Elliptic Curve Diffie-Hellman Ephemeral: DH on elliptic curves with fresh keys per session."],
          ["KEM", "Key Encapsulation Mechanism: public-key method to send a random shared secret (e.g. ML-KEM)."],
          ["Forward secrecy (PFS)", "Compromise of a long-term key does not expose past session keys."],
          ["Entropy", "Measure of unpredictability in the random data used to make keys."],
          ["CSPRNG / DRBG", "Cryptographically secure random generator / NIST's Deterministic Random Bit Generator."],
          ["Security level (bits)", "Attacker work of about 2^n operations; RSA-2048 ≈ 112, P-256 ≈ 128, AES-256 = 256."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 3 · Foundations (animated signing vs encrypting)", href: P + "3d5093db-9667-4a35-a4ae-a71329939582" },
          { title: "CS 5 · TLS and mTLS handshakes", href: P + "c734f450-83ed-40a7-9343-3e8029d72752" },
        ]} />
        <Fold title="Sources" hint="authoritative references">
          <LinkCards links={[
            { title: "FIPS 197 · AES", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/197/final" },
            { title: "FIPS 180-4 · Secure Hash Standard (SHA-2)", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/180-4/upd1/final" },
            { title: "SP 800-57 Part 1 · Key management and security strengths", site: "NIST", href: "https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final" },
            { title: "SP 800-90A · Random bit generators (DRBGs)", site: "NIST", href: "https://csrc.nist.gov/pubs/sp/800/90/a/r1/final" },
            { title: "RFC 2104 · HMAC", site: "IETF", href: "https://datatracker.ietf.org/doc/html/rfc2104" },
            { title: "RFC 5869 · HKDF", site: "IETF", href: "https://datatracker.ietf.org/doc/html/rfc5869" },
            { title: "RFC 8446 · TLS 1.3", site: "IETF", href: "https://datatracker.ietf.org/doc/html/rfc8446" },
            { title: "RFC 10024 · Hybrid ML-KEM key agreement for TLS 1.3", site: "IETF", href: "https://www.rfc-editor.org/info/rfc10024/" },
            { title: "RSA-896 factoring announcement (Sept 2026)", site: "saweis.net", href: "https://saweis.net/posts/rsa-896" },
          ]} />
        </Fold>
      </Section>
      <Section heading="More in this series">
        <LinkCards links={[
          { title: "CS 20 · Acronym glossary A–Z", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
          { title: "CS 17 · SSH key lifecycle deep dive", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
          { title: "CS 19 · Crypto agility: inventory, automation and a post-quantum plan", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
        ]} />
      </Section>
    </Page>
  );
}
