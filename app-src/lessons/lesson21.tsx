// Lesson 21. Split from lesson 18 on 2026-12-09 (version 1.6.0): the sections on certificate size, Merkle Tree Certificates,
// turducken certificates and LMS / XMSS, moved word for word. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Button, Segmented, BulletList, LinkCards, TableOfContents, Bars, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";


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
  const xs = actors.map((_, k) => 150 + k * ((W - 300) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical; const cur = steps[i]; const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs><marker id="ah21" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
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
              {self ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#ah21)" /> : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? "url(#ah21)" : undefined} />}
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

function MerkleLab() {
  const t = useGrokTheme();
  const [sel, setSel] = useState(5);
  const [build, setBuild] = useState(0);
  useEffect(() => { let raf = 0; const s = performance.now(); const tick = (n: number) => { const v = Math.min(1, Math.max(0, n - s) / 4000); setBuild(v); if (v < 1) raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const names = ["shop.example", "api.example", "bank.example", "mail.example", "www.example", "pay.example", "cdn.example", "vpn.example"];
  const L0 = names.map(n => sha256("leaf:" + n));
  const L1 = [0, 1, 2, 3].map(i => sha256(L0[2 * i] + L0[2 * i + 1]));
  const L2 = [0, 1].map(i => sha256(L1[2 * i] + L1[2 * i + 1]));
  const root = sha256(L2[0] + L2[1]);
  const levels = [L0, L1, L2, [root]];
  const W = 1000, rowY = [300, 210, 120, 40];
  const xAt = (lvl: number, i: number) => { const n = levels[lvl].length; const span = 920 / n; return 40 + span * i + span / 2; };
  const path: number[] = [sel, sel >> 1, sel >> 2, 0];
  const sib: number[] = [sel ^ 1, (sel >> 1) ^ 1, (sel >> 2) ^ 1];
  const shownLvl = Math.floor(build * 4.0);
  return (
    <div>
      <svg viewBox={`0 0 ${W} 380`} width="100%">
        {levels.map((lv, l) => lv.map((h, i) => {
          if (l === 0) return null;
          const on = l <= shownLvl;
          return (
            <g key={`e${l}-${i}`} opacity={on ? 1 : 0.1}>
              <line x1={xAt(l, i)} y1={rowY[l] + 18} x2={xAt(l - 1, 2 * i)} y2={rowY[l - 1] - 18} stroke={path[l] === i && path[l - 1] === 2 * i ? t.text.accent : t.border.default} strokeWidth={path[l] === i && path[l - 1] === 2 * i ? 3 : 1.5} />
              <line x1={xAt(l, i)} y1={rowY[l] + 18} x2={xAt(l - 1, 2 * i + 1)} y2={rowY[l - 1] - 18} stroke={path[l] === i && path[l - 1] === 2 * i + 1 ? t.text.accent : t.border.default} strokeWidth={path[l] === i && path[l - 1] === 2 * i + 1 ? 3 : 1.5} />
            </g>
          );
        }))}
        {levels.map((lv, l) => lv.map((h, i) => {
          const on = l <= shownLvl;
          const isPath = path[l] === i; const isSib = l < 3 && sib[l] === i;
          const w = l === 0 ? 104 : 120;
          return (
            <g key={`n${l}-${i}`} opacity={on ? 1 : 0.1} style={{ cursor: l === 0 ? "pointer" : "default", transition: "opacity .4s" }} onClick={() => { if (l === 0) setSel(i); }}>
              <rect x={xAt(l, i) - w / 2} y={rowY[l] - 18} width={w} height={36} rx={8} fill={isPath ? t.fill.accentSubtle : isSib ? t.fill.warningSubtle : t.fill.secondary} stroke={isPath ? t.text.accent : isSib ? t.text.warning : t.border.default} strokeWidth={isPath || isSib ? 2.5 : 1} />
              <text x={xAt(l, i)} y={rowY[l] + 5} textAnchor="middle" fill={t.text.primary} fontSize={12} fontFamily={t.font.mono}>{l === 3 ? `root ${h.slice(0, 8)}` : h.slice(0, 8)}</text>
              {l === 0 && <text x={xAt(l, i)} y={rowY[l] + 36} textAnchor="middle" fill={t.text.secondary} fontSize={11} fontFamily={t.font.family}>{names[i]}</text>}
            </g>
          );
        }))}
        <text x={10} y={370} fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>{shownLvl < 3 ? "Building: each parent = SHA-256(left child + right child)…" : `Proof for ${names[sel]}: the 3 highlighted sibling hashes. Rehash up the accent path and compare with the signed root.`}</text>
      </svg>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <Button label="Rebuild" icon="refresh" onClick={() => { setBuild(0); const s = performance.now(); const tick = (n: number) => { const v = Math.min(1, Math.max(0, n - s) / 4000); setBuild(v); if (v < 1) requestAnimationFrame(tick); }; requestAnimationFrame(tick); }} />
        <span style={{ fontFamily: t.font.family, fontSize: 14, color: t.text.secondary }}>Click any leaf to see its inclusion proof. 8 certs → 3 hashes; 1 million → 20; 4 billion → 32. Hashes are real SHA-256 (first 8 hex digits shown).</span>
      </div>
    </div>
  );
}

/* ---------- Embedded Alternate Issuer Certificates ("turducken") ---------- */
function useLoop(ms: number) {
  const [ph, setPh] = useState(0);
  useEffect(() => { let raf = 0; let last = performance.now(); const tick = (n: number) => { const dt = Math.max(0, n - last); last = n; setPh(v => (v + dt / ms) % 1); raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, [ms]);
  return ph;
}
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function TurduckenPeel() {
  const t = useGrokTheme();
  const [who, setWho] = useState<"old" | "new" | "strict">("old");
  const ph = useLoop(6000);
  const peel = clamp01((ph - 0.12) / 0.3);
  const check = clamp01((ph - 0.5) / 0.15);
  const cat = t.dataviz.categorical;
  const outerOk = who !== "strict";
  const innerUsed = who !== "old";
  const outerCol = outerOk ? t.text.success : t.text.danger;
  const msg = who === "old"
    ? "Old client: checks the outer certificate against its classical root and skips the unknown inner data. Works, nothing changes for it."
    : who === "new"
    ? "Upgraded client: rebuilds the inner certificate from the tucked-away data and checks it against a post-quantum root. Both paths are valid."
    : "Client that has removed classical roots: the outer path no longer counts. It accepts the server only because the inner, post-quantum-issued certificate checks out.";
  const off = innerUsed ? 150 * peel : 0;
  return (
    <div>
      <Segmented options={[{ value: "old", label: "Old client" }, { value: "new", label: "Upgraded client" }, { value: "strict", label: "Classical roots removed" }]} value={who} onChange={v => setWho(v as "old" | "new" | "strict")} />
      <svg viewBox="0 0 1000 330" width="100%" style={{ display: "block", marginTop: 10 }}>
        <rect x={60} y={30} width={520} height={270} rx={22} fill={t.fill.secondary} stroke={outerOk ? cat[0] : t.border.default} strokeWidth={4} opacity={outerOk ? 1 : 0.55} />
        <text x={84} y={66} fill={t.text.primary} fontSize={22} fontWeight={600} fontFamily={t.font.family}>Outer certificate</text>
        <text x={84} y={92} fill={t.text.secondary} fontSize={15} fontFamily={t.font.family}>Subject: shop.example · server key: classical (ECDSA)</text>
        <text x={84} y={114} fill={t.text.secondary} fontSize={15} fontFamily={t.font.family}>Signed by: classical CA (RSA/ECC root)</text>
        <rect x={84} y={134} width={300} height={34} rx={8} fill={t.bg.elevated} stroke={t.border.default} />
        <text x={96} y={157} fill={t.text.secondary} fontSize={14} fontFamily={t.font.family}>SCT list (Certificate Transparency)</text>
        <g transform={`translate(${off} 0)`} opacity={who === "old" ? 0.35 + 0.15 * Math.sin(ph * Math.PI * 2) : 1}>
          <rect x={110} y={182} width={420} height={100} rx={16} fill={t.fill.accentSubtle} stroke={cat[2]} strokeWidth={3} strokeDasharray={innerUsed && peel > 0.99 ? "0" : "8 6"} />
          <text x={128} y={212} fill={t.text.primary} fontSize={17} fontWeight={600} fontFamily={t.font.family}>Inner certificate (tucked inside)</text>
          <text x={128} y={236} fill={t.text.secondary} fontSize={14} fontFamily={t.font.family}>Same subject, same server key, same dates</text>
          <text x={128} y={258} fill={t.text.secondary} fontSize={14} fontFamily={t.font.family}>Signed by: post-quantum CA</text>
        </g>
        {who === "old" && <text x={360} y={300} textAnchor="middle" fill={t.text.tertiary} fontSize={14} fontFamily={t.font.family}>unknown SCT type → skipped</text>}
        <circle cx={760} cy={110} r={52} fill={outerOk ? t.fill.successSubtle : t.fill.dangerSubtle} stroke={outerCol} strokeWidth={3} opacity={check} />
        <text x={760} y={106} textAnchor="middle" fill={outerCol} fontSize={30} fontWeight={700} fontFamily={t.font.family} opacity={check}>{outerOk ? "✓" : "✗"}</text>
        <text x={760} y={134} textAnchor="middle" fill={t.text.secondary} fontSize={14} fontFamily={t.font.family} opacity={check}>classical path</text>
        <circle cx={760} cy={240} r={52} fill={innerUsed ? t.fill.successSubtle : t.fill.secondary} stroke={innerUsed ? t.text.success : t.border.default} strokeWidth={3} opacity={check} />
        <text x={760} y={236} textAnchor="middle" fill={innerUsed ? t.text.success : t.text.tertiary} fontSize={innerUsed ? 30 : 18} fontWeight={700} fontFamily={t.font.family} opacity={check}>{innerUsed ? "✓" : "not used"}</text>
        <text x={760} y={264} textAnchor="middle" fill={t.text.secondary} fontSize={14} fontFamily={t.font.family} opacity={check}>post-quantum path</text>
        <text x={900} y={180} textAnchor="middle" fill={t.text.primary} fontSize={18} fontWeight={600} fontFamily={t.font.family} opacity={check}>Connect?</text>
        <text x={900} y={208} textAnchor="middle" fill={t.text.success} fontSize={20} fontWeight={700} fontFamily={t.font.family} opacity={check}>Yes</text>
      </svg>
      <Text>{msg}</Text>
    </div>
  );
}

function DowngradeRace() {
  const t = useGrokTheme();
  const [policy, setPolicy] = useState<"classical" | "pq">("classical");
  const ph = useLoop(5000);
  const a = clamp01(ph / 0.55);
  const done = ph > 0.6;
  const blocked = policy === "pq";
  const cat = t.dataviz.categorical;
  const ax = 120 + 640 * a;
  return (
    <div>
      <Segmented options={[{ value: "classical", label: "Client still trusts classical roots" }, { value: "pq", label: "Client requires a post-quantum issuer" }]} value={policy} onChange={v => setPolicy(v as "classical" | "pq")} />
      <svg viewBox="0 0 1000 260" width="100%" style={{ display: "block", marginTop: 10 }}>
        <text x={30} y={60} fill={t.text.secondary} fontSize={15} fontFamily={t.font.family}>Real site</text>
        <line x1={120} y1={70} x2={820} y2={70} stroke={t.border.default} strokeWidth={2} strokeDasharray="6 6" />
        <rect x={120 + 640 * clamp01(ph / 0.7) - 70} y={46} width={140} height={46} rx={10} fill={cat[2]} />
        <text x={120 + 640 * clamp01(ph / 0.7)} y={75} textAnchor="middle" fill={t.text.onColor} fontSize={14} fontWeight={600} fontFamily={t.font.family}>PQ-issued cert</text>
        <text x={30} y={170} fill={t.text.secondary} fontSize={15} fontFamily={t.font.family}>Attacker</text>
        <line x1={120} y1={180} x2={820} y2={180} stroke={t.border.default} strokeWidth={2} strokeDasharray="6 6" />
        <rect x={ax - 80} y={156} width={160} height={46} rx={10} fill={t.text.danger} opacity={blocked && done ? 0.35 : 1} />
        <text x={ax} y={185} textAnchor="middle" fill={t.text.onColor} fontSize={14} fontWeight={600} fontFamily={t.font.family}>forged classical cert</text>
        <rect x={840} y={30} width={130} height={200} rx={16} fill={t.bg.elevated} stroke={t.border.default} strokeWidth={2} />
        <text x={905} y={60} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>Client</text>
        {done && (
          <g>
            <text x={905} y={130} textAnchor="middle" fill={blocked ? t.text.success : t.text.danger} fontSize={40} fontWeight={700} fontFamily={t.font.family}>{blocked ? "✓" : "!"}</text>
            <text x={905} y={170} textAnchor="middle" fill={blocked ? t.text.success : t.text.danger} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{blocked ? "forgery rejected" : "forgery accepted"}</text>
          </g>
        )}
      </svg>
      <Text>{blocked
        ? "The client only accepts certificates from post-quantum issuers, so a forged certificate from a broken classical CA gets nowhere, whatever the attacker does."
        : "While the client trusts any classical CA, an attacker who can break that CA's key forges a certificate for the site. The site having a post-quantum certificate does not help: the client accepts the weaker one. That is a downgrade attack."}</Text>
    </div>
  );
}

const TURDUCKEN: Step[] = [
  { from: "pq", to: "cl", label: "Post-quantum CA builds the inner certificate", detail: "Same subject, same server key, same dates as the outer certificate. It also signs over the outer certificate's fields, so the two cannot be mixed up." },
  { from: "cl", to: "srv", label: "Classical CA signs the outer certificate with the inner one tucked in", detail: "The inner certificate's data rides in the SCT list extension as a new SCT type. The server receives one ordinary-looking certificate, for example at renewal." },
  { from: "srv", to: "old", label: "Old client: validates the outer certificate as usual", detail: "It does not know the new SCT type, so it skips it. Nothing breaks." },
  { from: "srv", to: "new", label: "Upgraded client: rebuilds the inner certificate", detail: "It checks the inner certificate against a post-quantum trust anchor." },
  { from: "new", to: "new", label: "Upgraded client removes classical roots", detail: "Each client picks its own cutover day. From then on, forged classical certificates fail, and old servers still connect through the inner certificate." },
  { from: "srv", to: "srv", label: "Server moves to a post-quantum key: turducken retired", detail: "Once the server can send different certificates to different clients, or has a post-quantum key, it stops using the embedded certificate." },
];

const P = "#/page/";

export default function PQCertificates() {
  const [mtc, setMtc] = useState<"standalone" | "landmark">("landmark");
  return (
    <Page title="CS 21 · Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures" width="wide" summary="What post-quantum signatures do to certificates: the certificate-size problem, how Merkle Tree Certificates fix it, how “turducken” certificates let old servers carry a post-quantum issuer, and the stateful hash-based signatures (LMS, XMSS) used for firmware. Facts checked 4, 5 and 9 Dec 2026.">
      <TableOfContents items={[
        { label: "In plain English" }, { label: "The certificate size problem" }, { label: "Merkle Tree Certificates (MTC)" }, { label: "Embedded Alternate Issuer Certificates (“turducken”)" },
        { label: "Stateful hash-based signatures: LMS and XMSS" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>CS 18 covered the first half of the move to post-quantum cryptography: key exchange. This lesson covers the harder half: signatures and certificates. Post-quantum signatures are big, and a certificate chain carries several of them, so swapping ECDSA for ML-DSA (the main post-quantum signature standard, CS 18) grows the cryptographic bytes in a TLS handshake from hundreds to about 15 KB.</Text>
        <Text>Two ideas are being worked on for the public web, and they solve different problems. Merkle Tree Certificates answer the size problem: a new certificate format that needs far fewer signatures. “Turducken” certificates answer a different one: many old servers can show only one certificate, so a post-quantum-issued certificate is tucked inside an ordinary one as a temporary bridge. The lesson ends with LMS and XMSS, the hash-based signatures used for firmware and code signing.</Text>
        <Fold title="What this lesson uses from earlier ones" hint="CS 3, 5, 7 and 18">
          <BulletList items={[
            "ML-DSA, SLH-DSA and the CNSA 2.0 suite: CS 18.",
            "Certificate Transparency and SCTs (a log's signed promise to add a certificate): CS 7.",
            "The chain of trust and trust stores: CS 3. The TLS handshake and its CertificateVerify signature: CS 5.",
          ]} />
        </Fold>
      </Section>

      <Section heading="The certificate size problem">
        <Text>Swap ECDSA for ML-DSA everywhere and the cryptographic bytes in a TLS handshake grow from hundreds to about 15 KB.</Text>
        <Bars bars={[
          { label: "All ML-DSA-44 (2 keys + 5 signatures)", value: 14724, display: "14,724 B" },
          { label: "MTC landmark + ML-DSA-44 (1 key + 1 sig + proof)", value: 4468, display: "≈4,468 B" },
          { label: "All RSA-2048 (2 keys + 5 signatures)", value: 1792, display: "1,792 B" },
          { label: "All ECDSA P-256 (2 keys + 5 signatures)", value: 448, display: "448 B" },
        ]} emphasis={1} />
        <Fold title="How the numbers are calculated" hint="estimate, crypto bytes only">
          <Text>Counted: leaf public key, intermediate public key, CertificateVerify signature, the intermediate's signature on the leaf, the root's signature on the intermediate, and two SCT signatures. ML-DSA-44: 2 × 1,312 + 5 × 2,420. MTC landmark: one ML-DSA-44 key and handshake signature plus an inclusion proof of about 736 bytes (Cloudflare reports 512 bytes in its experiment and 700–800 at web scale). Names, extensions and encoding overhead are excluded, so real certificates are larger.</Text>
          <Fold title="Options on the table" level={2}>
            <BulletList items={[
              "Just use ML-DSA X.509 chains: simplest, workable for private PKI and mTLS where handshakes are fewer and links are fast.",
              "Composite or dual-algorithm certificates (IETF LAMPS work): one cert carries both a classical and a PQ signature.",
              "Separate parallel PKIs: a classical chain and a PQ chain side by side.",
              "Merkle Tree Certificates for the public web — Chrome's stated path (below).",
            ]} />
            <Fold title="Edge case: where size hurts most" level={3}>
              <Text>New connections on slow or lossy networks, constrained devices, and anything with fixed buffers or packet limits. Long-lived connections and fast links barely notice.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Merkle Tree Certificates (MTC)">
        <Text>The CA logs certificates in a Merkle tree and signs only the root; a certificate becomes an entry plus a short proof. Click a leaf to see its proof.</Text>
        <MerkleLab />
        <Fold title="How it works" hint="standalone vs landmark-relative">
          <Segmented options={[{ value: "landmark", label: "Landmark-relative (fast path)" }, { value: "standalone", label: "Standalone (fallback)" }]} value={mtc} onChange={v => setMtc(v as "standalone" | "landmark")} />
          {mtc === "landmark" ? (
            <BulletList items={[
              "The browser's update service already gave it recent 'landmark' tree heads it trusts (about 10 KB of client state in the experiment).",
              "The server sends its certificate with an inclusion proof up to a landmark: no CA signatures, no SCTs — just one public key, one handshake signature and a proof under 1 KB.",
              "Works only for clients that are up to date and certificates old enough to be covered by a landmark (landmarks were hourly in the experiment).",
            ]} />
          ) : (
            <BulletList items={[
              "Carries an inclusion proof plus cosignatures on the subtree: one from the CA and one from an independent mirroring cosigner (Chrome requires at least two).",
              "Works for any client that trusts the CA, at the cost of some signatures — still smaller than a full PQ chain plus SCTs.",
              "Servers can hold both and choose per client; the experiment also fell back to a traditional X.509 chain.",
            ]} />
          )}
          <Fold title="Technical detail" level={2} hint="why transparency is built in">
            <BulletList items={[
              "The issuance log IS the record of every certificate the CA issued, so Certificate Transparency is part of issuance rather than a separate set of SCTs.",
              "Logs carry hashes of public keys, with no per-entry signatures, and one signature covers the whole tree head — cheaper to run and to monitor.",
              "Proof size grows with log2 of the number of certificates: about 20 hashes for a million entries, 32 for four billion.",
              "Specification: draft-ietf-plants-merkle-tree-certs-09 (2 Dec 2026), IETF PLANTS working group ('PKI, Logs, And Tree Signatures'); authors from Google, Apple, Cloudflare and Geomys.",
            ]} />
            <Fold title="Status and who's experimenting" level={3} hint="verified 4 Dec 2026">
              <Table columns={["Milestone", "Detail", "Status"]} rows={[
                ["Feb 2026", "Chrome: no immediate plan to add traditional PQ X.509 certificates to its root store; will rely on MTCs", { text: "Announced", tone: "success" }],
                ["2026 (Phase 1)", "Cloudflare + Chrome experiment: ~1,000 Cloudflare domains, 50% of Chrome Beta 146+, landmark MTCs backed by classical chains; median handshake ~9% faster; wound down Aug 2026", { text: "Done", tone: "success" }],
                ["From 31 Jul 2026", "Chrome test MTC root store (Chrome Canary 152+); TrustAsia offers experimental public MTCs", { text: "Testing only", tone: "warning" }],
                ["4 Dec 2026", "Chrome's quantum-resistant root program policy 1.0: it will not add traditional PQ X.509 certificates to the Chrome Root Store", { text: "Policy", tone: "success" }],
                ["Target Q1 2027 (Phase 2)", "Initial public MTC bootstrapping with qualified CT log operators", { text: "Planned", tone: "warning" }],
                ["Target Q3 2027 (Phase 3)", "Chrome Quantum-resistant Root Store and MTC CA onboarding", { text: "Planned", tone: "warning" }],
              ]} />
              <Text>Not yet known: whether other browsers adopt MTCs, how enterprise CAs (DigiCert, Sectigo, ADCS) will support them, and how non-browser clients (Java, curl, appliances) will validate them. MTCs target the public web; private PKI and mTLS will likely use plain ML-DSA X.509 for a long time.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Embedded Alternate Issuer Certificates (“turducken”)">
        <Text>To be safe from a future quantum computer, browsers will eventually have to stop trusting RSA and ECC certificate authorities. But many servers can show only one certificate and will not be upgraded soon. The fix being proposed is an ordinary certificate with a second, post-quantum-issued certificate tucked inside it. Old clients ignore the inside part; upgraded clients use it. Its nickname is “turducken” (a chicken inside a duck inside a turkey). It is a temporary bridge.</Text>
        <Callout lead="Status" tone="warning">An Internet-Draft, not a standard: draft-davidben-lamps-turducken-certs, version 02 (4 Dec 2026), aimed at the IETF LAMPS working group. Details may change. Checked 5 Dec 2026.</Callout>
        <Text>Animation · peel the certificate. Pick a client and watch which layer it checks.</Text>
        <TurduckenPeel />
        <Text>Animation · the downgrade race. Why clients must eventually require a post-quantum issuer.</Text>
        <DowngradeRace />
        <Fold title="Why it exists: the downgrade problem" hint="the reason for the whole idea">
          <BulletList items={[
            "If a client still trusts any classical CA, a quantum attacker can break that CA's key and forge a certificate for any site. The site's own choice of a post-quantum certificate does not help.",
            "So clients must remove classical roots. They cannot do that until servers are ready, and an old server with one certificate cannot serve old and new clients at the same time.",
            "The embedded certificate lets one certificate satisfy both: the outer part for old clients, the inner part for clients that dropped classical roots.",
          ]} />
          <Fold title="Technical detail: the opt-out certificate (PQOOC)" level={2}>
            <Text>The draft's building block is the “post-quantum opt-out certificate” (PQOOC, nicknamed “peacock”): an end-entity certificate with a classical server key but a post-quantum issuer. It is a quantum-safe statement that this service authorised that classical key. Subject name, server key and validity match the outer certificate; only the issuer differs.</Text>
            <Fold title="Edge case: the key is still classical" level={3}>
              <Text>Turducken changes who vouches for the key, not the key itself. Someone who recovers the classical server key could still impersonate the server while a post-quantum issuer's opt-out certificate for that key is valid. To finish the job, the service moves to a post-quantum key and the old certificates are revoked or expire.</Text>
            </Fold>
          </Fold>
        </Fold>
        <Fold title="How it is packed" hint="where the inner certificate hides">
          <BulletList items={[
            "The inner certificate's data sits in the outer certificate's SCT list extension (the Certificate Transparency timestamps field) as a new SCT type. Old clients skip SCT types they do not know.",
            "The outer and inner certificates are alternative paths to the same name and key: a client needs only one of them to check out, never both.",
            "The inner certificate carries an “outer certificate binding” extension, so the post-quantum CA signs over the outer certificate's fields. The two cannot be mismatched.",
            "In Chrome's public plan the inner certificate is a Merkle Tree Certificate (see the MTC section above).",
            "No further nesting: the rules stop an inner certificate from also being an outer one, so there are never more than two layers.",
          ]} />
          <Fold title="Technical detail: who has to do what" level={2}>
            <BulletList items={[
              "CAs: the post-quantum CA and the classical CA coordinate at issuance. The inner certificate is built first, then embedded, then the outer certificate is signed. Delivery at renewal through ACME has been suggested.",
              "Clients: recognise the new SCT type, rebuild the inner certificate and build a path to a trusted post-quantum issuer.",
              "Servers: nothing new if they already serve one certificate. Test that a reload picks up the new certificate.",
              "Applications that authorise peers by issuer or serial number (common in mTLS) need care: the certificate that gets validated has a different issuer and serial number from the outer one.",
            ]} />
            <Fold title="Edge case: bigger handshakes" level={3}>
              <Text>Every client downloads the extra post-quantum bytes, including old clients that skip them. That can add handshake latency, which is one reason it is meant to be temporary.</Text>
            </Fold>
          </Fold>
        </Fold>
        <Text>Animation · how a turducken certificate is issued, used and retired.</Text>
        <FlowPlayer actors={[{ id: "pq", label: "Post-quantum CA" }, { id: "cl", label: "Classical CA" }, { id: "srv", label: "Server", sub: "one certificate" }, { id: "old", label: "Old client" }, { id: "new", label: "Upgraded client" }]} steps={TURDUCKEN} height={400} />
        <Fold title="It is temporary" hint="a bridge, not a destination">
          <BulletList items={[
            "The draft says services that can already choose a certificate per client should not use it.",
            "Once a server can send a classical certificate to old clients and a post-quantum one to new clients, or moves to a post-quantum key, it stops needing a turducken.",
            "Servers, browsers and old clients each move on their own day; the bridge covers the gap between those days.",
            "The planned order: clients add post-quantum and turducken support first; CAs then issue turducken certificates for classical server keys at renewal; clients then require post-quantum issuers; servers that move to post-quantum keys stop using turducken certificates.",
          ]} />
          <Fold title="Status and what is still unknown" level={2} hint="checked 5 Dec 2026">
            <BulletList items={[
              "Individual Internet-Draft, version 02 (4 Dec 2026). The LAMPS working group could adopt it. It is not an RFC.",
              "Chrome's public slides plan support for embedded Merkle Tree Certificates, CA testing with them, and later removing other CAs from its trust store. No firm dates are given in the sources here.",
              "Not yet known: what other browsers do, how non-browser clients (Java, curl, appliances) handle it, and how enterprise CAs will issue it.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="Stateful hash-based signatures: LMS and XMSS">
        <Text>One more post-quantum signature family, used for firmware and code signing and not for web certificates. Signatures built only from hashes: very quantum-safe, but the signer must never reuse a one-time key. Fit for firmware signing in an HSM, not web servers.</Text>
        <Fold title="How it works">
          <BulletList items={[
            "A Merkle tree of one-time signature keys; the tree's root is the public key. Each signature uses the next unused leaf plus a path proving it belongs to the tree.",
            "The 'state' is the counter of which leaves are used. Lose it, restore a backup, or clone a VM and you may reuse a leaf — which can let attackers forge signatures.",
            "Standards: LMS/HSS (RFC 8554), XMSS/XMSS^MT (RFC 8391), NIST SP 800-208. CNSA 2.0 (CS 18) lists LMS and XMSS for software/firmware signing.",
          ]} />
          <Fold title="Edge cases" level={2}>
            <Text>HSM support for state management is the key purchasing question. SLH-DSA (FIPS 205, CS 18) is the stateless alternative: no counter to protect, but much larger signatures.</Text>
            <Fold title="Operational rules" level={3}>
              <BulletList items={["Generate and use the key inside an HSM that enforces the counter.", "Never restore the signer from a backup or clone the VM.", "Plan the signature budget: a tree has a fixed number of signatures."]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Post-quantum signatures are big: swapping ECDSA for ML-DSA everywhere grows the cryptographic bytes in a TLS handshake from hundreds to about 15 KB, and it hurts most on new connections over slow networks.",
          "For public TLS, Chrome's path is Merkle Tree Certificates with a target of Q3 2027; for internal PKI and mTLS, plan on ML-DSA certificates.",
          "Turducken certificates tuck a post-quantum-issued certificate inside an ordinary one, so old servers keep working while clients drop classical roots. It is a draft and a temporary bridge.",
          "LMS and XMSS are hash-only signatures for firmware and code signing: the signer must never reuse a one-time key, so the key lives in an HSM that enforces the counter.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["ML-DSA (FIPS 204)", "The main post-quantum signature standard, formerly Dilithium; explained in CS 18."],
          ["Merkle tree", "Tree where each parent is the hash of its children; the root commits to every leaf."],
          ["Inclusion proof", "The sibling hashes needed to recompute the root from one leaf (log2 n hashes)."],
          ["MTC", "Merkle Tree Certificate: cert proven by inclusion in a CA's signed issuance log (IETF PLANTS draft)."],
          ["Landmark", "A tree head browsers receive in advance so landmark-relative MTCs need no CA signatures or SCTs."],
          ["Cosigner / mirror", "Independent party that copies the CA's log and cosigns its tree heads."],
          ["Turducken", "Nickname for Embedded Alternate Issuer Certificates: a post-quantum-issued certificate tucked inside an ordinary one (IETF draft)."],
          ["PQOOC", "Post-quantum opt-out certificate: classical server key, post-quantum issuer."],
          ["Downgrade attack", "Getting a client to accept the weakest option it still trusts, such as a forged classical certificate."],
          ["LMS / XMSS", "Stateful hash-based signatures for firmware; never reuse a one-time key (SP 800-208)."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 18 · Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "CS 7 · Public CAs: how public trust works, DigiCert and Sectigo (Certificate Transparency and SCTs)", href: P + "e14022bd-5b37-4300-b69e-7470e40cb44f" },
          { title: "CS 9 · HSMs: where private keys live", href: P + "f13d6a24-614e-40a2-a38a-6d17c2ccce7e" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "FIPS 204 · ML-DSA", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/204/final" },
            { title: "SP 800-208 · LMS and XMSS", site: "NIST", href: "https://csrc.nist.gov/pubs/sp/800/208/final" },
            { title: "Announcing CNSA 2.0 (advisory)", site: "NSA", href: "https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF" },
            { title: "draft-ietf-plants-merkle-tree-certs", site: "IETF", href: "https://datatracker.ietf.org/doc/html/draft-ietf-plants-merkle-tree-certs" },
            { title: "draft-davidben-lamps-turducken-certs (Embedded Alternate Issuer Certificates)", site: "IETF", href: "https://datatracker.ietf.org/doc/draft-davidben-lamps-turducken-certs/" },
            { title: "Why put a certificate inside a certificate?", site: "Unmitigated Risk", href: "https://unmitigatedrisk.com/2026/12/why-put-a-certificate-inside-a-certificate/" },
            { title: "Root Causes 683: What is a turducken certificate?", site: "Sectigo", href: "https://www.sectigo.com/root-causes/root-causes-683-what-is-a-turducken-certificate" },
            { title: "Chrome and Merkle Tree Certificates (Transparency.dev summit 2026, PDF)", site: "Transparency.dev", href: "https://transparency.dev/pdfs/summit2026/chrome-mtc.pdf" },
            { title: "Post-quantum HTTPS authentication roadmap", site: "Chromium", href: "https://www.chromium.org/Home/chromium-security/post-quantum-auth-roadmap/" },
            { title: "Chrome Quantum-resistant Root Program policy (4 Dec 2026)", site: "Chrome", href: "https://googlechrome.github.io/chromerootprogram/cqrp/policy" },
            { title: "Chrome Quantum-resistant Root Program FAQ", site: "Chrome", href: "https://googlechrome.github.io/chromerootprogram/cqrp/faq/" },
            { title: "Chrome CQRP testing instructions", site: "Chrome", href: "https://googlechrome.github.io/chromerootprogram/cqrp/testing/" },
            { title: "Building a PQ CA with Merkle Tree Certificates", site: "Cloudflare", href: "https://blog.cloudflare.com/pq-ca-with-mtcs/" },
          ]} />
        </Fold>
      </Section>
      <Section heading="More in this series">
        <LinkCards links={[
          { title: "CS 19 · Crypto agility: inventory, automation and a post-quantum plan", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
          { title: "CS 20 · Acronym glossary A–Z", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
        ]} />
      </Section>
    </Page>
  );
}
