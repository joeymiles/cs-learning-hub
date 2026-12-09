// Lesson 2. Ported from the Grok Page source (pki13) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Callout, Table, Button, Segmented, Input, BulletList, LinkCards, TableOfContents, Bars, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


type Actor = { id: string; label: string; sub?: string };
type Step = { from: string; to: string; label: string; detail: string };


function modpow(b: number, e: number, m: number): number { let r = 1; b = b % m; while (e > 0) { if (e & 1) r = (r * b) % m; b = (b * b) % m; e = Math.floor(e / 2); } return r; }

function ToyRSA() {
  const t = useGrokTheme();
  const [msg, setMsg] = useState("65");
  const [k, setK] = useState(0);
  useEffect(() => { const h = setInterval(() => setK(x => (x + 1) % 6), 2300); return () => clearInterval(h); }, []);
  const p = 61, q = 53, n = 3233, phi = 3120, e = 17, d = 2753;
  const mRaw = parseInt(msg, 10);
  const m = isNaN(mRaw) ? 65 : Math.max(0, Math.min(3232, mRaw));
  const c = modpow(m, e, n); const back = modpow(c, d, n);
  const rows = [
    { t: "Pick two secret primes", v: `p = ${p}, q = ${q}` },
    { t: "Multiply them: the public modulus", v: `n = p × q = ${n}` },
    { t: "Pick public exponent e, compute private d", v: `e = ${e}; d = ${d} (because e·d ≡ 1 mod φ(n) = ${phi})` },
    { t: "Encrypt with the PUBLIC key (n, e)", v: `c = m^e mod n = ${m}^${e} mod ${n} = ${c}` },
    { t: "Decrypt with the PRIVATE key d", v: `m = c^d mod n = ${c}^${d} mod ${n} = ${back}` },
    { t: "Why it's safe at real size", v: "Finding d needs p and q. Factoring a 617-digit n (RSA-2048) is beyond any known classical computer." },
  ];
  return (
    <div>
      <div style={{ maxWidth: 320 }}><Input label="Message as a number (0–3232)" type="number" value={msg} onChange={setMsg} placeholder="e.g. 65" /></div>
      <svg viewBox="0 0 1000 330" width="100%" style={{ marginTop: 8 }}>
        {rows.map((r, i) => {
          const on = i <= k; const cur = i === k;
          return (
            <g key={i} opacity={on ? 1 : 0.2} style={{ transition: "opacity .5s" }}>
              <circle cx={30} cy={30 + i * 52} r={14} fill={cur ? t.dataviz.categorical[0] : t.fill.secondary} stroke={t.dataviz.categorical[0]} />
              <text x={30} y={35 + i * 52} textAnchor="middle" fill={cur ? t.text.onColor : t.text.primary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>{i + 1}</text>
              <text x={58} y={26 + i * 52} fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{r.t}</text>
              <text x={58} y={46 + i * 52} fill={t.text.secondary} fontSize={14} fontFamily={t.font.mono}>{r.v}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function CurveAdd() {
  const t = useGrokTheme();
  const [ph, setPh] = useState(0);
  useEffect(() => { let raf = 0; let last = performance.now(); const tick = (n: number) => { setPh(v => (v + Math.max(0, n - last) / 7000) % 1); last = n; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const a = -2, b = 4;
  const f = (x: number) => x * x * x + a * x + b;
  const W = 640, H = 400, sx = (x: number) => 320 + x * 70, sy = (y: number) => 200 - y * 28;
  const pts: string[] = []; const neg: string[] = [];
  for (let x = -1.999; x <= 3.4; x += 0.01) { const v = f(x); if (v >= 0) { pts.push(`${sx(x)},${sy(Math.sqrt(v))}`); neg.push(`${sx(x)},${sy(-Math.sqrt(v))}`); } }
  const x1 = -1.6, y1 = -Math.sqrt(f(-1.6)); const x2 = 1, y2 = Math.sqrt(f(1));
  const lam = (y2 - y1) / (x2 - x1); const x3 = lam * lam - x1 - x2; const y3r = lam * (x1 - x3) - y1;
  const stage = ph < 0.2 ? 0 : ph < 0.45 ? 1 : ph < 0.7 ? 2 : 3;
  const lp = Math.min(1, (ph - 0.2) / 0.25);
  const lineX = x1 + (x3 - x1) * (stage === 1 ? lp : 1);
  const lineY = y1 + lam * (lineX - x1);
  const rp = stage >= 3 ? Math.min(1, (ph - 0.7) / 0.15) : 0;
  const labels = ["Two points P and Q on the curve y² = x³ − 2x + 4", "Draw the line through P and Q…", "…it hits the curve at exactly one more point", "Reflect across the x-axis: that point is P + Q"];
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ maxWidth: 760, display: "block", margin: "0 auto" }}>
        <line x1={0} y1={200} x2={W} y2={200} stroke={t.border.subtle} />
        <line x1={320} y1={0} x2={320} y2={H} stroke={t.border.subtle} />
        <polyline points={pts.join(" ")} fill="none" stroke={t.dataviz.categorical[0]} strokeWidth={3} />
        <polyline points={neg.join(" ")} fill="none" stroke={t.dataviz.categorical[0]} strokeWidth={3} />
        {stage >= 1 && <line x1={sx(x1)} y1={sy(y1)} x2={sx(lineX)} y2={sy(lineY)} stroke={t.text.secondary} strokeWidth={2} strokeDasharray="6 4" />}
        <circle cx={sx(x1)} cy={sy(y1)} r={8} fill={t.dataviz.categorical[1]} /><text x={sx(x1) - 14} y={sy(y1) - 12} fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>P</text>
        <circle cx={sx(x2)} cy={sy(y2)} r={8} fill={t.dataviz.categorical[1]} /><text x={sx(x2) + 10} y={sy(y2) - 12} fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>Q</text>
        {stage >= 2 && <g><circle cx={sx(x3)} cy={sy(-y3r)} r={7} fill="none" stroke={t.text.secondary} strokeWidth={2} /><text x={sx(x3) + 12} y={sy(-y3r) + 5} fill={t.text.secondary} fontSize={14} fontFamily={t.font.family}>third point</text></g>}
        {stage >= 3 && <g><line x1={sx(x3)} y1={sy(-y3r)} x2={sx(x3)} y2={sy(-y3r + 2 * y3r * rp)} stroke={t.dataviz.categorical[2]} strokeWidth={2} strokeDasharray="4 4" /><circle cx={sx(x3)} cy={sy(-y3r + 2 * y3r * rp)} r={9} fill={t.dataviz.categorical[2]} /><text x={sx(x3) + 14} y={sy(y3r) + 5} fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family} opacity={rp}>P + Q</text></g>}
        <text x={14} y={H - 14} fill={t.text.primary} fontSize={15} fontFamily={t.font.family}>{labels[stage]}</text>
        <text x={W - 10} y={22} textAnchor="end" fill={t.text.tertiary} fontSize={12} fontFamily={t.font.family}>real-number picture; real curves use a finite field</text>
      </svg>
    </div>
  );
}


const P = "#/page/";

export default function RsaVsEcc() {
  return (
    <Page title="CS 2 · RSA vs ECC: how they work, key sizes and the quantum threat" width="wide" summary="The two public-key families behind almost every certificate today: how each works, equivalent key sizes, speed, where you meet them, what a quantum computer would break, and why TLS 1.3 matters. Facts checked 4 Dec 2026.">
      <TableOfContents items={[
        { label: "In plain English" }, { label: "RSA in 60 seconds" }, { label: "ECC in 60 seconds" }, { label: "Key sizes and equivalent strength" },
        { label: "Performance and where each is used" }, { label: "What quantum computers threaten" }, { label: "TLS 1.2 vs TLS 1.3" },
        { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>RSA and ECC (elliptic-curve cryptography) are two different kinds of math that both give you a public/private key pair. RSA relies on how hard it is to split a huge number back into its two prime factors. ECC relies on how hard it is to undo "multiplying" a point on a curve. ECC gets the same strength with much smaller keys, so it's faster and lighter.</Text>
        <Fold title="The shared weakness" hint="why this page leads to CS 18">
          <Text>Both share one weakness: a large enough quantum computer running Shor's algorithm would break both. That is the whole reason for post-quantum cryptography (CS 18).</Text>
          <Fold title="What 'break' means here" level={2}>
            <Text>Shor's algorithm turns factoring and discrete logs from impossible into practical, at any key size. It needs a large, error-corrected quantum computer that nobody has publicly built.</Text>
            <Fold title="Edge case: what is NOT affected" level={3}>
              <Text>Symmetric ciphers (AES-256) and hashes (SHA-384) are only modestly weakened by Grover's algorithm. The replacement work targets key exchange and signatures.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="RSA in 60 seconds">
        <Text>Multiplying two primes is easy; factoring the product is hard. Watch it with toy numbers (try your own message).</Text>
        <ToyRSA />
        <Fold title="How it works" hint="signing with RSA">
          <Text>Signing runs the math the other way: signature = (padded hash of m)^d mod n, and anyone checks it with the public exponent: signature^e mod n should equal the padded hash. Real RSA always uses padding: PKCS#1 v1.5 for most certificate signatures, RSA-PSS for TLS 1.3 handshake signatures, and OAEP for encryption.</Text>
          <Fold title="Technical detail" level={2} hint="key sizes and moduli">
            <BulletList items={[
              "Key size = bit length of n. RSA-2048 means n is 2048 bits (617 decimal digits); its two primes are about 1024 bits each.",
              "Public exponent is almost always e = 65537.",
              "CA/Browser Forum Baseline Requirements: RSA keys at least 2048 bits, modulus size divisible by 8. Many CAs use 3072 or 4096 bits for roots and intermediates.",
              "Best classical attack: the General Number Field Sieve. Public record: RSA-896 (Sept 2026). RSA-2048 has not been publicly factored.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "RSA-1024 is retired; the researcher behind the RSA-896 record notes 1024-bit keys are within reach of large GPU fleets.",
                "Keys made with bad randomness can share a prime with other keys and be factored instantly (CS 1, randomness).",
                "Old RSA PKCS#1 v1.5 encryption in TLS 1.2 key transport is the root of Bleichenbacher-style attacks (ROBOT, 2017). TLS 1.3 removed it.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="ECC in 60 seconds">
        <Text>Adding a point to itself a secret number of times is fast; undoing it is hard. Watch one point addition.</Text>
        <CurveAdd />
        <Fold title="How it works" hint="named curves you'll see">
          <Table columns={["Curve", "Used for", "Where", "Note"]} rows={[
            ["P-256 (secp256r1, prime256v1)", "ECDSA, ECDH", "Most ECC TLS certs, ACME default in many clients", "NIST curve, ~128-bit strength"],
            ["P-384 (secp384r1)", "ECDSA, ECDH", "Higher-assurance certs, CNSA 1.0, many intermediates", "~192-bit strength"],
            ["P-521", "ECDSA", "Allowed in public TLS, rarely used", "~256-bit strength"],
            ["Curve25519 / X25519", "Key exchange (ECDH)", "Default classical TLS 1.3 group in browsers (now inside the X25519MLKEM768 hybrid); SSH", "Designed for safe, fast implementation"],
            ["Ed25519", "Signatures (EdDSA)", "SSH keys (default type), code signing tools", "Not allowed for publicly trusted TLS certs"],
          ]} />
          <Fold title="Technical detail" level={2}>
            <BulletList items={[
              "Real curves are defined over a finite field (numbers mod a large prime), so the 'curve' is a scattered set of points, not the smooth picture above.",
              "ECDSA needs a fresh, secret random nonce per signature; EdDSA derives it deterministically, which removes that whole class of mistakes.",
              "Public TLS certificates may use ECDSA on P-256, P-384 or P-521 only (CA/B Forum BRs).",
            ]} />
            <Fold title="Edge cases" level={3} hint="December 2026 advisory">
              <Text>NSA's December 2026 advisory asks national-security-system owners to inventory elliptic curves other than P-384 and P-521, and EdDSA. Some cryptographers read that as a hint that 256-bit curves may be weaker than thought; the advisory itself does not say any algorithm is broken. Treat it as a reason to inventory and plan, not as evidence of a break. See CS 18.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Key sizes and equivalent strength">
        <Text>Same security, very different sizes: ECC keys are a fraction of RSA's.</Text>
        <Fold title="Equivalence table and size chart" hint="NIST SP 800-57 strengths">
        <Table columns={["Security strength", "Symmetric", "RSA modulus", "ECC key", "Status for new use"]} rows={[
          ["112-bit", "(3DES, retired)", "2048", "224", "Deprecated after 2030, disallowed after 2035 (NIST IR 8547)"],
          ["128-bit", "AES-128", "3072", "256 (P-256, X25519, Ed25519)", "Quantum-vulnerable; same 2030/2035 schedule"],
          ["192-bit", "AES-192", "7680", "384 (P-384)", "Quantum-vulnerable; same schedule"],
          ["256-bit", "AES-256", "15360", "521 (P-521)", "Quantum-vulnerable; same schedule"],
        ]} />
        <Bars bars={[
          { label: "RSA-4096 public key", value: 512, display: "512 bytes" },
          { label: "RSA-3072 public key", value: 384, display: "384 bytes" },
          { label: "RSA-2048 public key", value: 256, display: "256 bytes" },
          { label: "ECDSA P-384 public key", value: 96, display: "96 bytes" },
          { label: "ECDSA P-256 public key", value: 64, display: "64 bytes" },
          { label: "Ed25519 public key", value: 32, display: "32 bytes" },
        ]} emphasis={4} />
        </Fold>
        <Fold title="Why RSA keys are so much bigger" hint="the math shortcut">
          <Text>Factoring has a sub-exponential shortcut (the number field sieve), so RSA needs very long keys to keep up. The best general attacks on well-chosen elliptic curves are fully exponential (Pollard's rho), so a key twice the target strength is enough: 256-bit curve ≈ 128-bit security.</Text>
          <Fold title="Signature sizes too" level={2}>
            <BulletList items={[
              "RSA-2048 signature: 256 bytes. RSA-4096: 512 bytes.",
              "ECDSA P-256 signature: 64 bytes raw (about 70–72 bytes DER-encoded in a certificate).",
              "Ed25519 signature: 64 bytes.",
              "Compare post-quantum ML-DSA-44: 1,312-byte public key and 2,420-byte signature (FIPS 204) — the size problem on CS 18.",
            ]} />
            <Fold title="Edge case: why size matters" level={3}>
              <Text>A TLS handshake sends a certificate chain with several signatures and keys. Bigger objects mean more packets, slower handshakes on poor networks, and broken buffers in old devices — the practical reason post-quantum certificates are hard (CS 18).</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Performance and where each is used">
        <Text>ECC signs faster with smaller keys; RSA verifies very fast. Many sites serve both and let the client pick.</Text>
        <Fold title="How it works" hint="what you'll meet in practice">
          <Table columns={["Place", "Typical today", "Notes"]} rows={[
            ["Public TLS (DigiCert, Sectigo)", "RSA 2048/3072 or ECDSA P-256/P-384", "Old clients and some appliances still need RSA"],
            ["ADCS templates", "RSA 2048 (often), RSA 3072/4096 or ECDSA via CNG/KSP templates", "Legacy CSPs only support RSA"],
            ["Load balancers", "RSA and ECDSA certs, usually both can be attached to one front-end TLS profile", "Pick by client capability"],
            ["SSH", "Ed25519 default; RSA still common", "CS 17"],
            ["X9 Financial PKI", "RSA 4096, RSA 2048 and ECC P-256 roots", "CS 15"],
            ["Code signing / HSM-backed roots", "RSA 3072/4096, ECDSA P-384", "Long-lived keys: top PQC priority"],
          ]} />
          <Fold title="Edge cases" level={2}>
            <BulletList items={[
              "Java keystores, older IoT devices and some HSM firmware may not support ECDSA or specific curves — test before switching templates.",
              "An ECDSA leaf can be issued by an RSA intermediate (and vice versa): the leaf's key type and the CA's signature algorithm are independent.",
            ]} />
            <Fold title="Why servers prefer ECDSA" level={3}>
              <Text>In a TLS handshake the server does the signing, so ECDSA certificates lower server CPU per connection. Verification is cheap for both, so clients barely notice.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What quantum computers threaten">
        <Text>A large quantum computer would break RSA, DH and ECC outright; bigger keys don't help. AES-256 and SHA-384 are fine.</Text>
        <Fold title="Algorithm-by-algorithm table" hint="Shor vs Grover">
        <Text>Shor's algorithm breaks RSA, Diffie-Hellman and ECC at any key size. Grover's algorithm only speeds up brute-force search, so longer keys and hashes (AES-256, SHA-384) fix it.</Text>
        <Table columns={["Algorithm", "Classical status", "Quantum attack", "Result"]} rows={[
          ["RSA (any size)", { text: "Strong at 2048+", tone: "success" }, "Shor (factoring)", { text: "Broken", tone: "danger" }],
          ["ECDSA / ECDH / EdDSA", { text: "Strong", tone: "success" }, "Shor (discrete log)", { text: "Broken", tone: "danger" }],
          ["Finite-field DH", { text: "Strong at 2048+", tone: "success" }, "Shor", { text: "Broken", tone: "danger" }],
          ["AES-128", { text: "Strong", tone: "success" }, "Grover (square-root speed-up, hard to parallelize)", { text: "Reduced, still approved by NIST", tone: "warning" }],
          ["AES-256, SHA-384/512", { text: "Strong", tone: "success" }, "Grover", { text: "Fine", tone: "success" }],
          ["ML-KEM, ML-DSA, SLH-DSA", { text: "Strong", tone: "success" }, "No known efficient attack", { text: "Designed to resist", tone: "success" }],
        ]} />
        </Fold>
        <Fold title="How far away is a quantum computer that can do this?" hint="what's established">
          <BulletList items={[
            "Nobody has publicly demonstrated a cryptographically relevant quantum computer (CRQC).",
            "Craig Gidney (Google, May 2025) estimated RSA-2048 could be factored in under a week with under one million noisy qubits — about 20× fewer than his 2019 estimate.",
            "Cloudflare (Dec 2026): today's machines have on the order of thousands of qubits; 10× to 100× scaling is needed to break classical cryptography.",
            "OpenSSH's PQC page: estimates for a CRQC range from 5 to 20 years, with many observers expecting the mid-2030s.",
          ]} />
          <Fold title="Technical detail" level={2} hint="why signatures and key exchange differ">
            <Text>Recorded key exchanges can be decrypted later once a CRQC exists (harvest now, decrypt later), so key exchange had to move first. Signatures only need to be replaced before a CRQC exists, because a forged signature is only useful in real time — except for long-lived trust anchors (roots, firmware, code signing), which must be quantum-safe well ahead of time.</Text>
            <Fold title="Edge case: December 2026 lattice papers" level={3}>
              <Text>Anthropic published theoretical attacks on the lattice problems under ML-KEM/ML-DSA on 30 Nov 2026. Cloudflare and the UK NCSC both said on 1 Dec that deployed ML-KEM and ML-DSA are not threatened. Details and sources on CS 18.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="TLS 1.2 vs TLS 1.3">
        <Text>The step-by-step TLS 1.2 vs TLS 1.3 comparison now lives in CS 5 · TLS and mTLS handshakes.</Text>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "RSA-2048 and P-256 are both about 112 to 128-bit classical strength; the difference is size and speed, not 'safety' against quantum — Shor breaks both.",
          "Bigger RSA keys don't buy quantum safety; the fix is new algorithms like ML-KEM and ML-DSA.",
          "ECDSA certs cut handshake CPU on the server; keep RSA where old clients or appliances need it.",
          "Post-quantum key exchange needs TLS 1.3, so any service still on TLS 1.2 must be upgraded first.",
          "NIST will deprecate RSA and ECC after 2030 and disallow them after 2035, so every RSA or ECC root created today needs a plan to replace it.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["RSA", "Rivest–Shamir–Adleman: public-key system whose security rests on factoring n = p × q."],
          ["Modulus (n)", "The RSA public number; its bit length is the key size (2048, 3072, 4096)."],
          ["e = 65537", "The near-universal RSA public exponent."],
          ["PKCS#1 v1.5 / PSS / OAEP", "RSA padding schemes: v1.5 for most cert signatures, PSS for TLS 1.3 signatures, OAEP for encryption."],
          ["ECC", "Elliptic-curve cryptography: security rests on the elliptic-curve discrete logarithm problem."],
          ["ECDSA", "Elliptic Curve Digital Signature Algorithm (P-256, P-384); allowed for public TLS certs."],
          ["EdDSA / Ed25519", "Edwards-curve signatures with deterministic nonces; default SSH key type."],
          ["X25519", "Curve25519 Diffie-Hellman; default classical TLS 1.3 key-exchange group."],
          ["NIST P-256 / P-384", "Standard prime curves secp256r1 / secp384r1 (~128 / ~192-bit strength)."],
          ["Security strength equivalence", "RSA-3072 ≈ P-256 ≈ AES-128 (128-bit), per NIST SP 800-57."],
          ["GNFS", "General Number Field Sieve: best classical factoring method."],
          ["Shor's algorithm", "Quantum algorithm that factors and solves discrete logs in polynomial time — breaks RSA, DH, ECC."],
          ["Grover's algorithm", "Quantum search with square-root speed-up; mitigated by AES-256 and SHA-384."],
          ["CRQC", "Cryptographically Relevant Quantum Computer: one big enough to break RSA/ECC."],
          ["TLS 1.3", "RFC 8446 (2018): 1-RTT, mandatory forward secrecy, AEAD only, encrypted certificate."],
          ["Cipher suite (1.2 vs 1.3)", "1.2 bundles kex+auth+cipher+hash; 1.3 names only cipher+hash, with groups and signature algorithms negotiated separately."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics", href: P + "161d5edd-af3f-4590-bc8f-655b586696e2" },
          { title: "CS 5 · TLS and mTLS handshakes", href: P + "c734f450-83ed-40a7-9343-3e8029d72752" },
          { title: "CS 3 · Foundations", href: P + "3d5093db-9667-4a35-a4ae-a71329939582" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "SP 800-57 Part 1 Rev. 5 · Security strengths", site: "NIST", href: "https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final" },
            { title: "NIST IR 8547 (final, Oct 2026) · Transition to PQC standards", site: "NIST", href: "https://csrc.nist.gov/pubs/ir/8547/final" },
            { title: "RFC 8017 · PKCS #1 (RSA)", site: "IETF", href: "https://datatracker.ietf.org/doc/html/rfc8017" },
            { title: "RFC 8446 · TLS 1.3", site: "IETF", href: "https://datatracker.ietf.org/doc/html/rfc8446" },
            { title: "RFC 10024 · Hybrid ML-KEM key agreement for TLS 1.3", site: "IETF", href: "https://www.rfc-editor.org/info/rfc10024/" },
            { title: "Baseline Requirements (key algorithm rules)", site: "CA/Browser Forum", href: "https://cabforum.org/working-groups/server/baseline-requirements/requirements/" },
            { title: "Gidney 2025 · RSA-2048 with under a million noisy qubits", site: "arXiv", href: "https://arxiv.org/abs/2505.15917" },
            { title: "NSA advisory · Immediate Actions to Push Toward Post-Quantum (Dec 2026)", site: "NSA", href: "https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/" },
            { title: "Post-quantum cryptography is still safe (Dec 2026)", site: "Cloudflare", href: "https://blog.cloudflare.com/pq-is-still-safe/" },
            { title: "OpenSSH post-quantum page", site: "OpenSSH", href: "https://www.openssh.org/pq.html" },
          ]} />
        </Fold>
      </Section>
      <Section heading="More in this series">
        <LinkCards links={[
          { title: "CS 20 · Acronym glossary A–Z", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
          { title: "CS 17 · SSH key lifecycle (Ed25519, ECDSA, RSA keys)", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
          { title: "CS 19 · Crypto agility and inventory", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
        ]} />
      </Section>
    </Page>
  );
}
