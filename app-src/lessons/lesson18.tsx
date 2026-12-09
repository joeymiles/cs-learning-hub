// Lesson 18. Ported from the Grok Page source (pki14) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Button, Segmented, Input, BulletList, LinkCards, TableOfContents, Bars, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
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
  const xs = actors.map((_, k) => 150 + k * ((W - 300) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical; const cur = steps[i]; const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs><marker id="ah14" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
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
              {self ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#ah14)" /> : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? "url(#ah14)" : undefined} />}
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

function Harvest() {
  const t = useGrokTheme();
  const [x, setX] = useState("10");
  const [y, setY] = useState("5");
  const [z, setZ] = useState("10");
  const [ph, setPh] = useState(0);
  useEffect(() => { let raf = 0; let last = performance.now(); const tick = (n: number) => { setPh(v => (v + Math.max(0, n - last) / 8000) % 1); last = n; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const nx = Math.max(0, Math.min(40, Number(x) || 0)), ny = Math.max(0, Math.min(40, Number(y) || 0)), nz = Math.max(1, Math.min(40, Number(z) || 1));
  const now = 2026, Y0 = 2026, Y1 = 2066;
  const px = (yr: number) => 60 + ((yr - Y0) / (Y1 - Y0)) * 880;
  const crqc = now + nz;
  const risk = nx + ny > nz;
  const cursorYr = Y0 + ph * (Y1 - Y0);
  const packets = [0, 1, 2, 3, 4, 5];
  return (
    <div>
      <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 180px" }}><Input label="x · years the data must stay secret" type="number" value={x} onChange={setX} placeholder="e.g. 10" /></div>
        <div style={{ flex: "1 1 180px" }}><Input label="y · years to finish migrating" type="number" value={y} onChange={setY} placeholder="e.g. 5" /></div>
        <div style={{ flex: "1 1 180px" }}><Input label="z · years until a CRQC (your guess)" type="number" value={z} onChange={setZ} placeholder="e.g. 10" /></div>
      </div>
      <svg viewBox="0 0 1000 300" width="100%" style={{ marginTop: 10 }}>
        {[2026, 2030, 2035, 2040, 2050, 2066].map(yr => (
          <g key={yr}><line x1={px(yr)} y1={40} x2={px(yr)} y2={250} stroke={t.border.subtle} /><text x={px(yr)} y={270} textAnchor="middle" fill={t.text.tertiary} fontSize={12} fontFamily={t.font.family}>{yr}</text></g>
        ))}
        <rect x={px(now)} y={60} width={px(now + ny) - px(now)} height={26} rx={6} fill={t.dataviz.categorical[1]} />
        <text x={px(now) + 6} y={78} fill={t.text.onColor} fontSize={12} fontWeight={600} fontFamily={t.font.family}>{ny > 1 ? "y · migration" : ""}</text>
        <rect x={px(now + ny)} y={60} width={px(now + ny + nx) - px(now + ny)} height={26} rx={6} fill={t.dataviz.categorical[0]} />
        <text x={px(now + ny) + 6} y={78} fill={t.text.onColor} fontSize={12} fontWeight={600} fontFamily={t.font.family}>{nx > 1 ? "x · data must stay secret" : ""}</text>
        <line x1={px(crqc)} y1={40} x2={px(crqc)} y2={250} stroke={t.text.danger} strokeWidth={3} strokeDasharray="6 4" />
        <text x={px(crqc) + 6} y={52} fill={t.text.danger} fontSize={13} fontWeight={600} fontFamily={t.font.family}>CRQC arrives (z)</text>
        <rect x={px(now)} y={120} width={px(now + ny) - px(now)} height={60} rx={8} fill={t.fill.secondary} stroke={t.border.default} />
        <text x={px(now) + 8} y={140} fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>traffic recorded while still classical</text>
        {packets.map(k => {
          const yr = Y0 + ((ph * 40 + k * 1.3) % Math.max(ny, 0.5));
          const recorded = yr < now + ny;
          return recorded ? <rect key={k} x={px(yr) - 6} y={150 + (k % 3) * 8} width={12} height={8} rx={2} fill={t.dataviz.categorical[1]} /> : null;
        })}
        {cursorYr > crqc && (
          <g>
            <rect x={px(crqc) + 10} y={190} width={260} height={40} rx={8} fill={risk ? t.fill.dangerSubtle : t.fill.successSubtle} stroke={risk ? t.text.danger : t.text.success} />
            <text x={px(crqc) + 22} y={215} fill={t.text.primary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>{risk ? "Recorded data still sensitive → readable" : "Recorded data already expired → harmless"}</text>
          </g>
        )}
        <circle cx={px(cursorYr)} cy={250} r={7} fill={t.text.accent} />
      </svg>
      <div style={{ fontFamily: t.font.family, fontSize: 15, color: risk ? t.text.danger : t.text.success, fontWeight: 600 }}>{risk ? `x + y = ${nx + ny} > z = ${nz}: start now — data captured before you finish migrating will still matter when a CRQC exists.` : `x + y = ${nx + ny} ≤ z = ${nz}: on this guess you finish in time, but z is uncertain.`}</div>
    </div>
  );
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

const HYB: Step[] = [
  { from: "c", to: "s", label: "ClientHello · key_share X25519MLKEM768", detail: "The client sends an ML-KEM-768 encapsulation key (1,184 bytes) plus an X25519 public key (32 bytes) in one share. Code point 0x11EC (RFC 10024)." },
  { from: "s", to: "s", label: "Server encapsulates + does X25519", detail: "ML-KEM: server picks a random secret and 'encapsulates' it into a 1,088-byte ciphertext. X25519: normal ECDH." },
  { from: "s", to: "c", label: "ServerHello · ciphertext + X25519 share", detail: "Both pieces travel back together." },
  { from: "c", to: "c", label: "Client decapsulates + does X25519", detail: "Now both sides hold two shared secrets." },
  { from: "c", to: "s", label: "Concatenate both secrets → TLS key schedule", detail: "An attacker must break BOTH ML-KEM and X25519. If one fails (math or implementation bug), the other still protects the session." },
];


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

export default function PQC() {
  const t = useGrokTheme();
  const [mtc, setMtc] = useState<"standalone" | "landmark">("landmark");
  return (
    <Page title="CS 18 · Post-quantum cryptography and Merkle Tree Certificates" width="wide" summary="Why quantum computers threaten today's public-key crypto, the new NIST standards (ML-KEM, ML-DSA, SLH-DSA), hybrid key exchange, the US timelines, the certificate-size problem, and how Merkle Tree Certificates fix it, and how “turducken” certificates let old servers carry a post-quantum issuer. Includes a calm status check on the December 2026 headlines. Facts checked 4 Dec 2026.">
      <TableOfContents items={[
        { label: "In plain English" }, { label: "December 2026 headlines: what is actually established" }, { label: "Harvest now, decrypt later" },
        { label: "The NIST post-quantum standards" }, { label: "Hybrid key exchange (already on in your browser)" }, { label: "Timelines: NIST IR 8547 and NSA CNSA 2.0" },
        { label: "Stateful hash-based signatures: LMS and XMSS" }, { label: "The certificate size problem" }, { label: "Merkle Tree Certificates (MTC)" }, { label: "Embedded Alternate Issuer Certificates (“turducken”)" },
        { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>Post-quantum cryptography (PQC) means new public-key algorithms that run on today's computers but are designed to resist attack by future quantum computers. They replace RSA and elliptic-curve crypto for two jobs: agreeing on keys (ML-KEM) and signing (ML-DSA, SLH-DSA). AES and SHA-2 stay.</Text>
        <Fold title="What moves first, and where certificate managers fit" hint="key exchange, then certificates">
          <Text>Key exchange moves first, because attackers can record traffic today and decrypt it later. Certificates and signatures move next, and that is where certificate managers come in: new CA hierarchies, new templates, bigger keys, and possibly a new certificate format, Merkle Tree Certificates.</Text>
          <Fold title="The migration order" level={2}>
            <Table columns={["Order", "What", "Why this order"]} rows={[
              ["1", "Key exchange (TLS, SSH, VPN)", "Recorded traffic can be decrypted later"],
              ["2", "Long-lived roots, firmware and code signing", "Cannot be replaced quickly once a CRQC exists"],
              ["3", "Leaf and issuing-CA certificates", "Only matter while being checked; short lifetimes help"],
            ]} />
            <Fold title="Edge case: it is a program, not a patch" level={3}>
              <Text>Hardware (HSMs, smart cards, devices), partners and vendors set the pace. CS 19 gives the phased playbook and the inventory work that has to come first.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="December 2026 headlines: what is actually established">
        <Callout lead="Bottom line" tone="info">There is no public evidence that RSA-2048 has been broken, and no accepted proof that P = NP. What is real: on 2 December 2026 US agencies said AI companies disclosed discoveries affecting "some cryptography currently in use" that "do not present an immediate and widespread threat", and NSA told national-security-system owners to accelerate PQC immediately.</Callout>
        <Fold title="What was officially said" hint="primary sources only">
          <Table columns={["Date (2026)", "Who", "What they said"]} rows={[
            ["30 Nov", "Anthropic (four research papers)", "A theoretical quantum attack on the lattice problems behind ML-KEM and ML-DSA. Cloudflare (1 Dec) and the UK NCSC (1 Dec) say it needs resources far beyond any realistic computer and does not threaten the deployed standards."],
            ["2 Dec", "ONCD, NSA and CISA joint statement", "AI companies disclosed discoveries that impact the security of some cryptography in use; current assessment: no immediate and widespread threat; upgrade expeditiously. Names no algorithm."],
            ["2 Dec", "NSA press release + advisory 'Immediate Actions to Push Toward Post-Quantum'", "Accelerate PQC now: inventory crypto, move TLS to 1.3 with PQC where available (hybrid per RFC 10024), stand up PQC-capable CAs and roots, replace certs/PKI/code signing, patch, isolate what can't be upgraded."],
            ["3 Dec", "Cloudflare", "Moved its 'fully post-quantum' target from 2029 to 2027, citing its own risk analysis and the joint statement."],
            ["Oct", "NIST IR 8547 (final)", "Quantum-vulnerable RSA, ECC and DH deprecated after 2030 and disallowed after 2035 under NIST standards."],
          ]} />
          <Fold title="RSA-2048: what can and can't be verified" level={2}>
            <BulletList items={[
              "Breaking RSA-2048 is easy to prove: publish the factors of the public RSA-2048 challenge number. Nobody has.",
              "Largest public factoring record: RSA-896 (19 Sept 2026, classical GPUs). Its author says it does not affect deployed RSA-2048 keys.",
              "The 'RSA-2048 is cracked' story began as second-hand rumors in late November 2026; the government statements do not name RSA or any algorithm.",
              "NSA's advisory asks owners to inventory algorithms outside CNSA (including elliptic curves other than P-384/P-521 and EdDSA). Some experts read that as a hint about 256-bit curves; the advisory itself does not say anything is broken. That's interpretation, not fact.",
            ]} />
          </Fold>
          <Fold title="P = NP: status" level={2}>
            <BulletList items={[
              "There is no proof of P = NP accepted by the mathematical community.",
              "One 2026 claim (pedigree polytopes, with a Lean 4 formalization) is listed as an unadjudicated candidate; reviewers on its public repository showed the 'P = NP' theorem rests on axioms, not a formal proof.",
              "Even a real P = NP proof would not automatically break RSA in practice: it might be non-constructive or have an impractically large polynomial, and factoring is not known to be NP-complete.",
            ]} />
          </Fold>
          <Fold title="What it means for certificate managers" level={2}>
            <Text>Nothing in the verified record says "replace every certificate tonight". Everything in it says: finish the inventory, get to TLS 1.3 with hybrid key exchange, get PQC-capable CAs and HSMs on the roadmap, and make renewal fully automated so the swap is a config change (CS 19).</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Harvest now, decrypt later">
        <Text>Attackers can record encrypted traffic now and decrypt it once a quantum computer exists. Mosca's rule: if x + y &gt; z, you are late. Try your own numbers.</Text>
        <Harvest />
        <Fold title="How it works">
          <BulletList items={[
            "x = shelf life: how long the data must stay confidential (financial, government, archives: often 10–25+ years).",
            "y = migration time: how long it takes to replace crypto everywhere (inventory, vendors, HSMs, appliances, partners). Large enterprises typically measure this in years.",
            "z = time until a cryptographically relevant quantum computer (CRQC). Nobody knows; OpenSSH's PQC page cites estimates of 5 to 20 years, many expecting the mid-2030s.",
          ]} />
          <Fold title="Why signatures are different" level={2}>
            <Text>A recorded signature can't be "decrypted". Forging one only matters while it's being checked, so signatures can migrate later — except long-lived trust anchors (root CAs, firmware and code-signing roots, devices that live 10–20 years), which must be quantum-safe before a CRQC exists. NSA singles out firmware signatures and hardware roots of trust for exactly this reason.</Text>
            <Fold title="Edge case: certificates are in between" level={3}>
              <Text>Ordinary leaf certificates live for weeks to months, so they can switch late. The CA keys that sign them live for years or decades, so those need the earliest PQ plan.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The NIST post-quantum standards">
        <Text>NIST published the first three standards on 13 August 2024; two more are on the way.</Text>
        <Fold title="Status table: FIPS 203 to 207" hint="what is final and what is pending">
        <Table columns={["Standard", "Algorithm (old name)", "Job", "Math", "Status (Dec 2026)"]} rows={[
          ["FIPS 203", "ML-KEM (Kyber)", "Key establishment (KEM)", "Module lattices", { text: "Final, Aug 2024", tone: "success" }],
          ["FIPS 204", "ML-DSA (Dilithium)", "Signatures", "Module lattices", { text: "Final, Aug 2024", tone: "success" }],
          ["FIPS 205", "SLH-DSA (SPHINCS+)", "Signatures (backup)", "Hash functions only", { text: "Final, Aug 2024", tone: "success" }],
          ["FIPS 206", "FN-DSA (Falcon)", "Compact signatures", "NTRU lattices", { text: "In development; no public draft. New fixed-point plan announced Sept 2026", tone: "warning" }],
          ["FIPS 207", "HQC", "Backup KEM", "Error-correcting codes", { text: "Selected Mar 2025; draft pending, final expected 2027", tone: "warning" }],
          ["SP 800-208", "LMS / XMSS", "Stateful hash signatures (firmware)", "Hash functions", { text: "Final, Oct 2020", tone: "success" }],
        ]} />
        </Fold>
        <Fold title="How it works" hint="KEMs vs signatures, parameter sets">
          <Table columns={["Parameter set", "NIST category", "Public key", "Ciphertext / signature"]} rows={[
            ["ML-KEM-512", "1", "800 B", "768 B ciphertext"],
            ["ML-KEM-768 (NIST's recommended default)", "3", "1,184 B", "1,088 B ciphertext"],
            ["ML-KEM-1024 (CNSA 2.0)", "5", "1,568 B", "1,568 B ciphertext"],
            ["ML-DSA-44", "2", "1,312 B", "2,420 B signature"],
            ["ML-DSA-65", "3", "1,952 B", "3,309 B signature"],
            ["ML-DSA-87 (CNSA 2.0)", "5", "2,592 B", "4,627 B signature"],
            ["SLH-DSA-SHA2-128s (small, slow)", "1", "32 B", "7,856 B signature"],
            ["SLH-DSA-SHA2-128f (fast, big)", "1", "32 B", "17,088 B signature"],
            ["Compare: ECDSA P-256", "(≈128-bit classical)", "64 B", "64 B signature"],
          ]} />
          <Fold title="Technical detail" level={2} hint="why lattices, why a backup">
            <BulletList items={[
              "ML-KEM and ML-DSA rest on Module-LWE / Module-SIS: finding a short vector in a high-dimensional lattice. No known quantum algorithm solves these efficiently at the standard sizes.",
              "SLH-DSA relies only on hash functions, the most conservative assumption, at the cost of big, slow signatures — good for roots and firmware.",
              "HQC exists so there is a KEM on different math if lattices ever fall. NIST says ML-KEM stays the primary choice.",
              "NIST categories: 1 ≈ AES-128 key search, 3 ≈ AES-192, 5 ≈ AES-256.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "CNSA 2.0 approves only the largest sets (ML-KEM-1024, ML-DSA-87); browsers use ML-KEM-768. A hybrid on ML-KEM-768 does not meet CNSA 2.0 for national security systems.",
                "Private-key formats (seed vs expanded) caused interop pain for ML-KEM/ML-DSA in HSMs and libraries; check your HSM vendor's format support.",
                "Chrome supports ML-DSA certificates in private (enterprise) PKI hierarchies from Chrome 150, useful for internal testing.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Hybrid key exchange (already on in your browser)">
        <Text>Browsers already combine X25519 and ML-KEM-768: if either holds, the session is safe. Cloudflare reports 73% of human traffic is post-quantum encrypted (Dec 2026).</Text>
        <FlowPlayer actors={[{ id: "c", label: "Client", sub: "browser / OpenSSL 3.5+" }, { id: "s", label: "Server", sub: "TLS 1.3" }]} steps={HYB} height={370} />
        <Fold title="How it works" hint="where you'll see it">
          <BulletList items={[
            "TLS 1.3 groups (RFC 10024): X25519MLKEM768 (recommended), SecP256r1MLKEM768, SecP384r1MLKEM1024.",
            "SSH: OpenSSH's default key exchange since 10.0 (April 2025) is mlkem768x25519-sha256; see CS 17.",
            "Only the key exchange is post-quantum here. The certificate and its signature are still RSA or ECDSA — that's the next, harder step.",
          ]} />
          <Fold title="Edge cases" level={2}>
            <BulletList items={[
              "The bigger ClientHello (over 1 KB more) can split across packets and break buggy middleboxes, firewalls or TLS-inspecting proxies. Test load balancers and inspection gear.",
              "TLS 1.2 connections get no PQ protection at all.",
            ]} />
            <Fold title="Rollout dates" level={3}>
              <Text>Chrome has used a post-quantum hybrid by default since version 124 (a Kyber draft) and switched to X25519MLKEM768 in version 131. Firefox enabled it in version 132. OpenSSL supports it from 3.5.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Timelines: NIST IR 8547 and NSA CNSA 2.0">
        <Text>NIST: RSA, ECC and DH deprecated after 2030, disallowed after 2035. NSA's CNSA 2.0 sets a faster track for national security systems.</Text>
        <Fold title="Date-by-date table" hint="2024 to 2035">
        <Table columns={["Date", "What", "Source"]} rows={[
          ["13 Aug 2024", "FIPS 203, 204, 205 published", "NIST"],
          ["Jun 2026", "Executive Order 14412 accelerates US federal PQC migration", "White House (cited by CISA, NIST)"],
          ["Oct 2026", "NIST IR 8547 final", "NIST"],
          ["2 Dec 2026", "NSA: accelerate PQC immediately (NSS)", "NSA"],
          ["1 Jan 2027", "CNSA 2.0 required in new national-security-system acquisitions", "NSA CNSA 2.0 FAQ / CNSSP 15"],
          ["2 Jan 2030", "US agencies must support TLS 1.3", "Cited in NIST IR 8547"],
          ["31 Dec 2030", "High-impact federal systems: PQ key establishment; NSS gear that can't do CNSA 2.0 phased out", "OMB M-26-15 via NIST IR 8547; NSA FAQ"],
          ["After 2030", "Quantum-vulnerable algorithms deprecated (NIST)", "NIST IR 8547"],
          ["31 Dec 2031", "High-impact federal systems: PQ signatures; CNSA 2.0 mandated for NSS", "OMB M-26-15 via NIST IR 8547; NSA FAQ"],
          ["After 2035", "Quantum-vulnerable algorithms disallowed (NIST); NSM-10 goal", "NIST IR 8547"],
        ]} />
        </Fold>
        <Fold title="CNSA 2.0 details" hint="algorithms and the original 2022 table">
          <Table columns={["CNSA 2.0 algorithm", "Use"]} rows={[
            ["AES-256", "Symmetric encryption"],
            ["ML-KEM-1024", "Key establishment"],
            ["ML-DSA-87", "Signatures"],
            ["SHA-384 / SHA-512", "Hashing"],
            ["LMS / XMSS", "Software and firmware signing"],
          ]} />
          <Fold title="The 2022 advisory's per-category years" level={2}>
            <Table columns={["Category", "Support and prefer by", "Exclusively use by"]} rows={[
              ["Software and firmware signing", "2025", "2030"],
              ["Web browsers, servers, cloud services", "2025", "2033"],
              ["Traditional networking equipment (VPNs, routers)", "2026", "2030"],
              ["Operating systems", "2027", "2033"],
              ["Niche equipment (constrained devices, large PKI systems)", "2030", "2033"],
              ["Custom and legacy applications", "—", "Update or replace by 2033"],
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "CNSA 2.0 binds national security systems and vendors selling into them, not ordinary companies, though many regulators and auditors use it as a benchmark.",
                "NIST 'deprecated' means you may still use it after a documented risk decision; 'disallowed' means not for that purpose at all.",
                "IR 8547 itself is informative; the binding federal dates come from EO 14412 and OMB M-26-15.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Stateful hash-based signatures: LMS and XMSS">
        <Text>Signatures built only from hashes: very quantum-safe, but the signer must never reuse a one-time key. Fit for firmware signing in an HSM, not web servers.</Text>
        <Fold title="How it works">
          <BulletList items={[
            "A Merkle tree of one-time signature keys; the tree's root is the public key. Each signature uses the next unused leaf plus a path proving it belongs to the tree.",
            "The 'state' is the counter of which leaves are used. Lose it, restore a backup, or clone a VM and you may reuse a leaf — which can let attackers forge signatures.",
            "Standards: LMS/HSS (RFC 8554), XMSS/XMSS^MT (RFC 8391), NIST SP 800-208. CNSA 2.0 lists LMS and XMSS for software/firmware signing.",
          ]} />
          <Fold title="Edge cases" level={2}>
            <Text>HSM support for state management is the key purchasing question. SLH-DSA (FIPS 205) is the stateless alternative: no counter to protect, but much larger signatures.</Text>
            <Fold title="Operational rules" level={3}>
              <BulletList items={["Generate and use the key inside an HSM that enforces the counter.", "Never restore the signer from a backup or clone the VM.", "Plan the signature budget: a tree has a fixed number of signatures."]} />
            </Fold>
          </Fold>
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
                ["Feb 2026", "Chrome: will not add traditional PQ X.509 certificates to its root store; will rely on MTCs", { text: "Announced", tone: "success" }],
                ["2026 (Phase 1)", "Cloudflare + Chrome experiment: ~1,000 Cloudflare domains, 50% of Chrome Beta 146+, landmark MTCs backed by classical chains; median handshake ~9% faster; wound down Aug 2026", { text: "Done", tone: "success" }],
                ["From 31 Jul 2026", "Chrome test MTC root store (Chrome Canary 152+); TrustAsia offers experimental public MTCs", { text: "Testing only", tone: "warning" }],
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

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Key exchange is the urgent part because of harvest-now-decrypt-later; browsers and OpenSSH already do hybrid ML-KEM, so the gap is older servers, load balancers and anything still on TLS 1.2.",
          "Signatures and certificates are the bigger lift: PQC-capable CAs and HSMs, ML-DSA templates, and automation so algorithms can be swapped without an emergency.",
          "NIST deprecates RSA and ECC after 2030 and disallows them after 2035; NSA wants national security systems on CNSA 2.0 by 2031.",
          "The December announcements say 'no immediate and widespread threat' — there's no published RSA-2048 break — but every agency is saying move faster.",
          "Turducken certificates tuck a post-quantum-issued certificate inside an ordinary one, so old servers keep working while clients drop classical roots. It is a draft and a temporary bridge.",
          "For public TLS, Chrome's path is Merkle Tree Certificates with a target of Q3 2027; for internal PKI and mTLS, plan on ML-DSA certificates.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["PQC", "Post-quantum cryptography: algorithms that run on ordinary computers but are designed to resist quantum attack."],
          ["CRQC", "Cryptographically relevant quantum computer: one able to break RSA/ECC."],
          ["Harvest now, decrypt later (HNDL)", "Recording encrypted traffic today to decrypt once a CRQC exists; also 'store now, decrypt later'."],
          ["Mosca's theorem", "If shelf life x + migration time y > time to CRQC z, data is at risk."],
          ["KEM", "Key Encapsulation Mechanism: encapsulate/decapsulate a shared secret with a public key."],
          ["ML-KEM (FIPS 203)", "Module-Lattice KEM, formerly Kyber; the standard PQ key establishment."],
          ["ML-DSA (FIPS 204)", "Module-Lattice Digital Signature Algorithm, formerly Dilithium."],
          ["SLH-DSA (FIPS 205)", "Stateless Hash-based DSA, formerly SPHINCS+; conservative, large signatures."],
          ["FN-DSA (FIPS 206)", "Falcon-based compact signature; standard still in development (Dec 2026)."],
          ["HQC (FIPS 207)", "Code-based backup KEM selected March 2025; draft pending."],
          ["X25519MLKEM768", "Hybrid TLS 1.3 group combining X25519 and ML-KEM-768 (RFC 10024, code point 0x11EC)."],
          ["Hybrid (PQ/T)", "Combining a post-quantum and a traditional algorithm so both must be broken."],
          ["LMS / XMSS", "Stateful hash-based signatures for firmware; never reuse a one-time key (SP 800-208)."],
          ["CNSA 2.0", "NSA's Commercial National Security Algorithm Suite 2.0: AES-256, ML-KEM-1024, ML-DSA-87, SHA-384/512, LMS/XMSS."],
          ["NIST IR 8547", "NIST's PQC transition report: quantum-vulnerable algorithms deprecated after 2030, disallowed after 2035."],
          ["Merkle tree", "Tree where each parent is the hash of its children; the root commits to every leaf."],
          ["Inclusion proof", "The sibling hashes needed to recompute the root from one leaf (log2 n hashes)."],
          ["MTC", "Merkle Tree Certificate: cert proven by inclusion in a CA's signed issuance log (IETF PLANTS draft)."],
          ["Landmark", "A tree head browsers receive in advance so landmark-relative MTCs need no CA signatures or SCTs."],
          ["Cosigner / mirror", "Independent party that copies the CA's log and cosigns its tree heads."],
          ["Turducken", "Nickname for Embedded Alternate Issuer Certificates: a post-quantum-issued certificate tucked inside an ordinary one (IETF draft)."],
          ["PQOOC", "Post-quantum opt-out certificate: classical server key, post-quantum issuer."],
          ["Downgrade attack", "Getting a client to accept the weakest option it still trusts, such as a forged classical certificate."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 2 · RSA vs ECC", href: P + "d6198664-219d-4314-8160-2aa48d20ccce" },
          { title: "CS 1 · Crypto basics", href: P + "161d5edd-af3f-4590-bc8f-655b586696e2" },
          { title: "CS 12 · Revocation and Certificate Transparency context", href: P + "c2cbc185-7971-4660-ae74-69acf8ba66a5" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "FIPS 203 · ML-KEM", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/203/final" },
            { title: "FIPS 204 · ML-DSA", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/204/final" },
            { title: "FIPS 205 · SLH-DSA", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/205/final" },
            { title: "NIST IR 8547 (final, Oct 2026)", site: "NIST", href: "https://csrc.nist.gov/pubs/ir/8547/final" },
            { title: "NIST selects HQC (Mar 2025)", site: "NIST", href: "https://www.nist.gov/news-events/news/2025/03/nist-selects-hqc-fifth-algorithm-post-quantum-encryption" },
            { title: "New plan for FN-DSA (pqc-forum, Sept 2026)", site: "NIST", href: "https://groups.google.com/a/list.nist.gov/g/pqc-forum/c/7z-y5qp-W2Y/m/a11CmUsuBQAJ" },
            { title: "SP 800-208 · LMS and XMSS", site: "NIST", href: "https://csrc.nist.gov/pubs/sp/800/208/final" },
            { title: "NSA: Immediate transition to PQC (2 Dec 2026)", site: "NSA", href: "https://www.nsa.gov/Press-Room/Press-Releases-Statements/Press-Release-View/Article/4662430/nsa-advises-immediate-transition-to-post-quantum-cryptography-to-protect-nation/" },
            { title: "Joint statement ONCD/NSA/CISA (2 Dec 2026)", site: "CISA", href: "https://www.cisa.gov/news-events/news/joint-statement-recent-advances-cryptographic-and-cybersecurity-capabilities" },
            { title: "Announcing CNSA 2.0 (advisory)", site: "NSA", href: "https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF" },
            { title: "RFC 10024 · PQ/T hybrid key agreement for TLS 1.3", site: "IETF", href: "https://www.rfc-editor.org/info/rfc10024/" },
            { title: "draft-ietf-plants-merkle-tree-certs", site: "IETF", href: "https://datatracker.ietf.org/doc/html/draft-ietf-plants-merkle-tree-certs" },
            { title: "draft-davidben-lamps-turducken-certs (Embedded Alternate Issuer Certificates)", site: "IETF", href: "https://datatracker.ietf.org/doc/draft-davidben-lamps-turducken-certs/" },
            { title: "Why put a certificate inside a certificate?", site: "Unmitigated Risk", href: "https://unmitigatedrisk.com/2026/12/why-put-a-certificate-inside-a-certificate/" },
            { title: "Root Causes 683: What is a turducken certificate?", site: "Sectigo", href: "https://www.sectigo.com/root-causes/root-causes-683-what-is-a-turducken-certificate" },
            { title: "Chrome and Merkle Tree Certificates (Transparency.dev summit 2026, PDF)", site: "Transparency.dev", href: "https://transparency.dev/pdfs/summit2026/chrome-mtc.pdf" },
            { title: "Post-quantum HTTPS authentication roadmap", site: "Chromium", href: "https://www.chromium.org/Home/chromium-security/post-quantum-auth-roadmap/" },
            { title: "Chrome Quantum-resistant Root Program FAQ", site: "Chrome", href: "https://googlechrome.github.io/chromerootprogram/cqrp/faq/" },
            { title: "Chrome CQRP testing instructions", site: "Chrome", href: "https://googlechrome.github.io/chromerootprogram/cqrp/testing/" },
            { title: "Building a PQ CA with Merkle Tree Certificates", site: "Cloudflare", href: "https://blog.cloudflare.com/pq-ca-with-mtcs/" },
            { title: "Post-quantum cryptography is still safe (Dec 2026)", site: "Cloudflare", href: "https://blog.cloudflare.com/pq-is-still-safe/" },
            { title: "NCSC statement on recent PQC research (Dec 2026)", site: "NCSC", href: "https://www.ncsc.gov.uk/news/ncsc-statement-on-recent-post-quantum-cryptography-research" },
            { title: "RSA-896 factoring record (Sept 2026)", site: "saweis.net", href: "https://saweis.net/posts/rsa-896" },
            { title: "P versus NP Register · claim 159 (unadjudicated)", site: "corroboration.org", href: "https://www.corroboration.org/pvnp/claims/159.html" },
            { title: "OpenSSH post-quantum page", site: "OpenSSH", href: "https://www.openssh.org/pq.html" },
          ]} />
        </Fold>
      </Section>
      <Section heading="More in this series">
        <LinkCards links={[
          { title: "CS 19 · Crypto agility, inventory and a phased PQC playbook", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
          { title: "CS 17 · SSH key lifecycle (OpenSSH post-quantum)", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
          { title: "CS 20 · Acronym glossary A–Z", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
        ]} />
      </Section>
    </Page>
  );
}
