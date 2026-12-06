// Lesson 9. Ported from the Grok Page source (hsm, f13d6a24-614e-40a2-a38a-6d17c2ccce7e) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Callout, Table, Button, Segmented, BulletList, CodeBlock, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";

function usePhase(period: number, playing: boolean): [number, (v: number) => void] {
  const [ph, setPh] = useState(0);
  useEffect(() => {
    if (!playing) return;
    let raf = 0; let last = performance.now();
    const tick = (now: number) => { const dt = Math.max(0, now - last); last = now; setPh(v => (v + dt / period) % 1); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, period]);
  return [ph, setPh];
}

type Actor = { id: string; label: string; sub?: string };
type Step = { from: string; to: string; label: string; detail: string };

function FlowPlayer({ actors, steps, height = 360, mid }: { actors: Actor[]; steps: Step[]; height?: number; mid: string }) {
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
  const xs = actors.map((_, k) => 120 + k * ((W - 240) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical; const cur = steps[i]; const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs><marker id={mid} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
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
              {self ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd={`url(#${mid})`} /> : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? `url(#${mid})` : undefined} />}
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
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{cur.label}. {cur.detail}</div>
    </div>
  );
}

function seg(ph: number, a: number, b: number): number { return Math.min(1, Math.max(0, (ph - a) / (b - a))); }

function KeyIcon({ x, y, color, scale = 1, opacity = 1 }: { x: number; y: number; color: string; scale?: number; opacity?: number }) {
  return (
    <g transform={`translate(${x},${y}) scale(${scale})`} opacity={opacity}>
      <circle cx={0} cy={0} r={11} fill="none" stroke={color} strokeWidth={4} />
      <line x1={11} y1={0} x2={46} y2={0} stroke={color} strokeWidth={4} strokeLinecap="round" />
      <line x1={34} y1={0} x2={34} y2={10} stroke={color} strokeWidth={4} strokeLinecap="round" />
      <line x1={43} y1={0} x2={43} y2={8} stroke={color} strokeWidth={4} strokeLinecap="round" />
    </g>
  );
}

function SignDemo() {
  const t = useGrokTheme();
  const [mode, setMode] = useState<"hsm" | "soft">("hsm");
  const [play, setPlay] = useState(true);
  const [ph, setPh] = usePhase(12000, play);
  const cat = t.dataviz.categorical;
  const hsm = mode === "hsm";
  const send = seg(ph, 0.03, 0.2);
  const sign = seg(ph, 0.2, 0.38);
  const back = seg(ph, 0.38, 0.58);
  const atk = seg(ph, 0.64, 0.8);
  const stolen = seg(ph, 0.8, 0.95);
  const appX = 30, appW = 250, midX = 380, midW = 240, verX = 730, verW = 240;
  const sigStart = hsm ? midX + midW : appX + appW;
  let caption = "";
  if (ph < 0.2) caption = hsm ? "1. The application sends the data (or its hash) to the HSM and asks for a signature." : "1. The application signs the data itself, using the key file stored on the server.";
  else if (ph < 0.38) caption = hsm ? "2. Inside the HSM, the private key signs. The key never appears outside the box." : "2. The key file is read into the server's memory and used to sign.";
  else if (ph < 0.62) caption = "3. A signature comes out. Anyone can check it with the public key in the certificate.";
  else if (ph < 0.8) caption = "4. An attacker now gets admin access to the application server and goes looking for the key.";
  else caption = hsm ? "5. The HSM refuses to export the key. The attacker can still ask for signatures while connected, so access control and logs still matter." : "5. The key file is simply copied. The attacker can now sign anything, anywhere, for as long as the key is trusted.";
  const sx = sigStart + (verX - sigStart) * back;
  const dx = appX + appW + (midX - appX - appW) * send;
  return (
    <div>
      <Segmented options={[{ value: "hsm", label: "Key inside an HSM" }, { value: "soft", label: "Key in a file on the server" }]} value={mode} onChange={v => { setMode(v as "hsm" | "soft"); setPh(0); }} />
      <svg viewBox="0 0 1000 400" width="100%" style={{ display: "block", marginTop: 8 }}>
        <rect x={appX} y={60} width={appW} height={170} rx={12} fill={t.fill.secondary} stroke={cat[0]} strokeWidth={2} />
        <text x={appX + appW / 2} y={86} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Application server</text>
        <text x={appX + appW / 2} y={106} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>CA software, signing tool, web service</text>
        {!hsm && <KeyIcon x={appX + 70 + (stolen > 0 ? 0 : 0)} y={165} color={stolen > 0 ? t.text.danger : cat[1]} scale={1.3} opacity={stolen > 0.02 ? Math.max(0.15, 1 - stolen) : 1} />}
        {!hsm && <text x={appX + appW / 2} y={208} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>private key file on disk</text>}
        {hsm && <text x={appX + appW / 2} y={170} textAnchor="middle" fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>holds no key, only a key handle</text>}
        <rect x={midX} y={60} width={midW} height={170} rx={14} fill={hsm ? t.fill.secondary : "none"} stroke={hsm ? cat[1] : t.border.default} strokeWidth={hsm ? 4 : 1.5} strokeDasharray={hsm ? undefined : "6 6"} opacity={hsm ? 1 : 0.5} />
        <text x={midX + midW / 2} y={86} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{hsm ? "HSM (tamper-resistant)" : "No HSM in this mode"}</text>
        {hsm && <KeyIcon x={midX + 70} y={160} color={cat[1]} scale={1.3 + 0.18 * Math.sin(sign * Math.PI)} />}
        {hsm && <text x={midX + midW / 2} y={206} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>private key: created and used inside</text>}
        {hsm && sign > 0 && sign < 1 && <circle cx={midX + midW / 2 + 45} cy={150} r={10 + 30 * sign} fill="none" stroke={t.text.accent} strokeWidth={2} opacity={1 - sign} />}
        <rect x={verX} y={60} width={verW} height={170} rx={12} fill={t.fill.secondary} stroke={cat[2]} strokeWidth={2} />
        <text x={verX + verW / 2} y={86} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Anyone checking</text>
        <text x={verX + verW / 2} y={106} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>uses the public key</text>
        {back >= 1 && <text x={verX + verW / 2} y={170} textAnchor="middle" fill={t.text.success} fontSize={16} fontWeight={600} fontFamily={t.font.family}>signature valid</text>}
        {hsm && send > 0 && send < 1 && <g><circle cx={dx} cy={150} r={9} fill={t.text.accent} /><text x={dx} y={134} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>data / hash</text></g>}
        {hsm && send >= 1 && <line x1={appX + appW} y1={150} x2={midX} y2={150} stroke={t.border.strong} strokeWidth={1.5} />}
        {back > 0 && back < 1 && <g><circle cx={sx} cy={hsm ? 150 : 150} r={9} fill={cat[2]} /><text x={sx} y={134} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>signature</text></g>}
        <rect x={appX} y={300} width={appW} height={56} rx={10} fill={t.fill.dangerSubtle} stroke={t.text.danger} strokeWidth={2} />
        <text x={appX + appW / 2} y={324} textAnchor="middle" fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>Attacker</text>
        <text x={appX + appW / 2} y={343} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>admin access to the server</text>
        {atk > 0 && !hsm && <line x1={appX + 90} y1={300} x2={appX + 90} y2={300 - 100 * atk} stroke={t.text.danger} strokeWidth={3} strokeDasharray="6 4" />}
        {stolen > 0 && !hsm && <KeyIcon x={appX + 70} y={165 + 135 * stolen} color={t.text.danger} scale={1.3} />}
        {atk > 0 && hsm && <path d={`M ${appX + appW} 330 C ${midX - 40} 330, ${midX - 20} 280, ${midX + 40 * Math.min(atk, 1) - 20 + 120 * 0} 235`} fill="none" stroke={t.text.danger} strokeWidth={3} strokeDasharray="6 4" opacity={atk} />}
        {hsm && stolen > 0.15 && <g><text x={midX + midW / 2} y={268} textAnchor="middle" fill={t.text.danger} fontSize={15} fontWeight={600} fontFamily={t.font.family}>export refused</text></g>}
        {!hsm && stolen > 0.9 && <text x={appX + appW + 20} y={335} fill={t.text.danger} fontSize={15} fontWeight={600} fontFamily={t.font.family}>key stolen: the copy works anywhere</text>}
      </svg>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Restart" onClick={() => { setPh(0); setPlay(true); }} />
      </div>
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{caption}</div>
    </div>
  );
}

function Quorum() {
  const t = useGrokTheme();
  const [m, setM] = useState<"2" | "3" | "4">("3");
  const [play, setPlay] = useState(true);
  const [ph, setPh] = usePhase(14000, play);
  const cat = t.dataviz.categorical;
  const need = Number(m);
  const names = ["Holder A", "Holder B", "Holder C", "Holder D", "Holder E"];
  const start = 0.06, gap = 0.13, dur = 0.09;
  const prog = names.map((_, k) => (k < need ? seg(ph, start + k * gap, start + k * gap + dur) : 0));
  const count = prog.filter(v => v >= 1).length;
  const unlocked = count >= need && ph > start + (need - 1) * gap + dur + 0.03 && ph < 0.94;
  const lockOpen = unlocked ? 1 : 0;
  let caption = `${count} of ${need} cards inserted. The HSM stays locked until the threshold is met.`;
  if (unlocked) caption = `${need} of 5 cards inserted: quorum reached, the HSM unlocks. No single holder, and no group smaller than ${need}, could do this.`;
  else if (count === need - 1 && count > 0) caption = `${count} of ${need}: one short. A lost card or a single dishonest holder cannot open it, and neither can ${count} holders together.`;
  return (
    <div>
      <Segmented options={[{ value: "2", label: "2 of 5" }, { value: "3", label: "3 of 5" }, { value: "4", label: "4 of 5" }]} value={m} onChange={v => { setM(v as "2" | "3" | "4"); setPh(0); }} />
      <svg viewBox="0 0 1000 420" width="100%" style={{ display: "block", marginTop: 8 }}>
        <rect x={360} y={16} width={280} height={110} rx={14} fill={t.fill.secondary} stroke={unlocked ? t.text.success : cat[1]} strokeWidth={3} />
        <text x={500} y={46} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>HSM</text>
        <text x={500} y={70} textAnchor="middle" fill={unlocked ? t.text.success : t.text.secondary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{unlocked ? "UNLOCKED: key can be used" : "LOCKED"}</text>
        <g transform="translate(486,82)">
          <rect x={0} y={14} width={28} height={22} rx={4} fill={unlocked ? t.text.success : t.text.secondary} />
          <path d={lockOpen ? "M5,14 V8 a9,9 0 0 1 18,0" : "M5,14 V8 a9,9 0 0 1 18,0 V14"} fill="none" stroke={unlocked ? t.text.success : t.text.secondary} strokeWidth={3} transform={lockOpen ? "translate(10,-4) rotate(18 14 14)" : undefined} />
        </g>
        <line x1={500} y1={126} x2={500} y2={170} stroke={t.border.strong} strokeWidth={2} strokeDasharray="4 4" />
        <rect x={40} y={165} width={920} height={100} rx={12} fill="none" stroke={t.border.default} strokeWidth={1.5} strokeDasharray="6 6" />
        <text x={56} y={186} fill={t.text.tertiary} fontSize={12} fontFamily={t.font.family}>Card reader: inserted cards appear here</text>
        {names.map((n, k) => {
          const x = 60 + k * 180; const yy = 330 - 130 * prog[k]; const on = prog[k] >= 1;
          return (
            <g key={n}>
              <rect x={x} y={yy} width={140} height={74} rx={10} fill={on ? t.fill.accentSubtle : t.fill.secondary} stroke={on ? t.text.accent : cat[k % cat.length]} strokeWidth={2} />
              <rect x={x + 12} y={yy + 14} width={28} height={20} rx={3} fill={on ? t.text.accent : t.border.strong} />
              <text x={x + 70} y={yy + 54} textAnchor="middle" fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{n}</text>
              {on && <text x={x + 118} y={yy + 26} textAnchor="middle" fill={t.text.success} fontSize={20} fontWeight={700} fontFamily={t.font.family}>✓</text>}
            </g>
          );
        })}
        <text x={500} y={408} textAnchor="middle" fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>Cards that are not inserted stay in their holders' hands (different people, different places).</text>
      </svg>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Restart" onClick={() => { setPh(0); setPlay(true); }} />
      </div>
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{caption}</div>
    </div>
  );
}

function Tamper() {
  const t = useGrokTheme();
  const [lvl, setLvl] = useState<"l2" | "l3" | "l4">("l3");
  const [play, setPlay] = useState(true);
  const [ph, setPh] = usePhase(11000, play);
  const cat = t.dataviz.categorical;
  const trig = lvl === "l2" ? 9 : lvl === "l3" ? 0.42 : 0.3;
  const z = seg(ph, trig, trig + 0.18);
  const probe = seg(ph, 0.12, 0.42);
  const gauge = seg(ph, 0.1, 0.3);
  const contact = ph >= 0.42;
  const fired = ph >= trig;
  let caption = "";
  if (ph < 0.12) caption = "A sealed HSM in normal operation. The key material sits in protected memory inside the enclosure.";
  else if (lvl === "l4" && ph < 0.3) caption = "Level 4 also watches the environment: heat, cold or voltage outside the allowed range triggers a response before an attacker can use it.";
  else if (ph < 0.42) caption = "Someone tries to open the cover and reach the memory with a probe.";
  else if (lvl === "l2") caption = "Level 2 gives tamper evidence only: the seal is broken and an inspector will notice later, but nothing wipes the keys.";
  else if (z < 1) caption = "The tamper circuit fires and zeroizes: the keys are being erased immediately, faster than the attacker can read them.";
  else caption = lvl === "l3" ? "Level 3: tamper detection and response on covers and doors. The sensitive parameters are gone before the probe reaches them." : "Level 4: a full tamper-detection envelope plus environmental protection. Any attempt, physical or environmental, ends in zeroization.";
  return (
    <div>
      <Segmented options={[{ value: "l2", label: "Level 2: evidence" }, { value: "l3", label: "Level 3: response" }, { value: "l4", label: "Level 4: full envelope" }]} value={lvl} onChange={v => { setLvl(v as "l2" | "l3" | "l4"); setPh(0); }} />
      <svg viewBox="0 0 1000 360" width="100%" style={{ display: "block", marginTop: 8 }}>
        <rect x={300} y={40} width={380} height={270} rx={16} fill={t.fill.secondary} stroke={fired && lvl !== "l2" ? t.text.danger : cat[1]} strokeWidth={4} />
        <text x={490} y={30} textAnchor="middle" fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>HSM enclosure</text>
        {[0, 1, 2, 3, 4].map(k => (
          <g key={k}>
            <rect x={340} y={84 + k * 40} width={300} height={22} rx={5} fill="none" stroke={t.border.default} />
            <rect x={340} y={84 + k * 40} width={Math.max(0, 300 * (1 - (lvl === "l2" ? 0 : z)))} height={22} rx={5} fill={cat[0]} opacity={0.85} />
          </g>
        ))}
        <text x={490} y={294} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{lvl !== "l2" && z >= 1 ? "key memory: zeroized" : "key memory (protected)"}</text>
        <rect x={604} y={16} width={64} height={18} rx={3} fill={contact ? t.fill.dangerSubtle : t.fill.accentSubtle} stroke={contact ? t.text.danger : t.text.accent} strokeWidth={2} />
        <text x={636} y={29} textAnchor="middle" fill={t.text.primary} fontSize={11} fontFamily={t.font.family}>{contact ? "BROKEN" : "seal"}</text>
        <line x1={960 - 300 * probe} y1={240 - 40 * probe} x2={1000 - 300 * probe + 20} y2={250 - 40 * probe} stroke={t.text.danger} strokeWidth={4} strokeLinecap="round" />
        <circle cx={960 - 300 * probe} cy={240 - 40 * probe} r={7} fill={t.text.danger} />
        <text x={900} y={330} textAnchor="middle" fill={t.text.danger} fontSize={13} fontWeight={600} fontFamily={t.font.family}>probe</text>
        {lvl !== "l2" && fired && z < 1 && <circle cx={490} cy={180} r={30 + 200 * z} fill="none" stroke={t.text.danger} strokeWidth={3} opacity={1 - z} />}
        {lvl === "l4" && (
          <g>
            <rect x={90} y={70} width={44} height={200} rx={8} fill="none" stroke={t.border.strong} strokeWidth={2} />
            <rect x={94} y={266 - 192 * gauge} width={36} height={192 * gauge} rx={5} fill={gauge > 0.85 ? t.text.danger : cat[1]} />
            <text x={112} y={58} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>temperature</text>
            <text x={112} y={292} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{gauge > 0.85 ? "out of range" : "in range"}</text>
          </g>
        )}
        {lvl === "l2" && contact && <text x={490} y={340} textAnchor="middle" fill={t.text.danger} fontSize={14} fontWeight={600} fontFamily={t.font.family}>evidence left behind, keys not erased</text>}
      </svg>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Restart" onClick={() => { setPh(0); setPlay(true); }} />
      </div>
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{caption}</div>
    </div>
  );
}

const CEREMONY: Step[] = [
  { from: "w", to: "a", label: "Witnesses check the room, camera and script", detail: "Everyone signs in. The recording starts. The script is the only plan: nothing is improvised." },
  { from: "a", to: "h", label: "Open the safe and read out bag serial numbers", detail: "Tamper-evident bags are checked against the log. A mismatch stops the ceremony until it is explained." },
  { from: "a", to: "h", label: "Power up the HSM and initialize it", detail: "Each command is read from the script, run, and its result shown to the witnesses and the camera." },
  { from: "k", to: "h", label: "Key holders present their cards (M of N)", detail: "Several holders each insert a card and enter a PIN. No single person can act alone (dual control, split knowledge)." },
  { from: "h", to: "h", label: "Generate the CA key pair inside the HSM", detail: "The private key is created inside the module and is never shown. Only the public key can leave." },
  { from: "h", to: "a", label: "Sign the CA certificate (and the first CRL)", detail: "The HSM signs. What comes out is a certificate, which is public, not the key." },
  { from: "h", to: "k", label: "Write encrypted backups to new card sets", detail: "The key leaves the HSM only wrapped (encrypted), onto backup tokens for storage at another site." },
  { from: "k", to: "w", label: "Seal everything in numbered bags and sign the log", detail: "Cards, HSM and backups go into tamper-evident bags with new serial numbers, back into the safe. Witnesses sign the log; the recording is kept." },
];

const BACKUP: Step[] = [
  { from: "s", to: "s", label: "A backup wrapping key is set up under M of N control", detail: "Several holders must be present. The wrapping key is created and held inside the HSM." },
  { from: "s", to: "b", label: "Export the key, encrypted under the wrapping key", detail: "Only the wrapped (encrypted) copy ever leaves the HSM. On its own it is useless." },
  { from: "b", to: "b", label: "Store the backup at a second site under dual control", detail: "Tamper-evident bags, a safe, access logs, two people needed to retrieve it." },
  { from: "b", to: "r", label: "Later: import it into a replacement HSM", detail: "The new HSM must belong to the same trust domain so it can unwrap the key." },
  { from: "r", to: "r", label: "The quorum unlocks the wrapping key inside the new HSM", detail: "Holders insert their cards again. The key is restored inside hardware." },
  { from: "r", to: "r", label: "Test: sign something and compare with the public key", detail: "A backup you have never restored is a hope, not a backup. Test restores on a schedule." },
];

const ENVELOPE: Step[] = [
  { from: "a", to: "k", label: "Ask the key service for a new data key", detail: "The application names a master key (key encryption key) by an ID. It does not hold the master key." },
  { from: "k", to: "h", label: "The HSM-protected master key generates and wraps a data key", detail: "The master key never leaves the HSM. It encrypts (wraps) the new data key." },
  { from: "h", to: "k", label: "Return the data key and a wrapped copy", detail: "Over a protected channel, the service returns the plain data key for immediate use and the wrapped copy for storage." },
  { from: "k", to: "a", label: "The application receives both copies", detail: "The data key lives in memory only for as long as it is needed." },
  { from: "a", to: "a", label: "Encrypt the data locally, discard the plain data key", detail: "Fast symmetric encryption happens in the application. Only the wrapped copy is stored next to the data." },
  { from: "a", to: "k", label: "Later: send the wrapped data key back to decrypt", detail: "Access is checked against policy and logged." },
  { from: "k", to: "h", label: "The HSM unwraps it with the master key", detail: "Unwrapping happens inside the HSM. The master key stays put." },
  { from: "h", to: "a", label: "The data key returns and the data is decrypted", detail: "One small, well-guarded master key protects millions of data keys." },
];

const PQ: Step[] = [
  { from: "u", to: "h", label: "Check validation: certificate, algorithms, firmware", detail: "Look the module up on the CMVP validated-modules list. The certificate names exact hardware and firmware versions and which algorithms are covered." },
  { from: "u", to: "h", label: "Upgrade to the validated firmware and confirm FIPS mode", detail: "A module outside the validated version or mode is not operating in its validated configuration." },
  { from: "h", to: "h", label: "Generate an ML-DSA key pair inside the HSM", detail: "Standard PKCS#11 3.2 mechanisms exist for ML-DSA, ML-KEM and SLH-DSA, so applications need not rely on vendor-only calls." },
  { from: "u", to: "h", label: "Ask the HSM to sign a test certificate", detail: "The application path is the same as before: data in, signature out. The key still never leaves." },
  { from: "h", to: "r", label: "A much larger signature comes out", detail: "An ML-DSA-65 signature is 3,309 bytes, against 256 bytes for RSA-2048." },
  { from: "r", to: "r", label: "Test the receiving side and keep a fallback", detail: "Check size limits, parsers, logs and a classical or hybrid path before switching anything that matters." },
];

const P = "#/page/";

export default function HSMPage() {
  const [bk, setBk] = useState<"backup" | "kms">("backup");
  return (
    <Page title="PKI 9 · HSMs: where private keys live" width="wide" summary="What a hardware security module is, how it differs from a TPM or smart card, how CA root keys are protected and ceremonies run, what FIPS 140-3 and Common Criteria mean, how software uses an HSM, backup, quorum and cloud options, and post-quantum readiness. Facts checked 5 Dec 2026.">
      <TableOfContents items={[
        { label: "In plain English" },
        { label: "What an HSM is, and how it differs from a TPM or smart card" },
        { label: "Protecting CA keys: offline roots and key ceremonies" },
        { label: "FIPS 140-3, Common Criteria and the CA/B Forum rules" },
        { label: "How applications use an HSM" },
        { label: "Backup, quorum, high availability and the cloud" },
        { label: "HSMs and post-quantum readiness" },
        { label: "Say it in plain words" },
        { label: "Key terms" },
        { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>A private key is the one secret that makes a certificate authority, a code-signing identity or a payment system trustworthy. If it is copied, everything it ever signed can be forged. A hardware security module (HSM) is a tamper-resistant device built to hold such keys: the key is created inside it, used inside it, and never leaves in readable form. Programs send the HSM data to sign or decrypt and receive the answer. They never see the key.</Text>
        <Text>This page covers what an HSM is, how CA root keys are protected, the standards that grade HSMs, how software talks to one, backup and quorum, cloud versions, and where post-quantum support stands.</Text>
        <Callout tone="info" lead="Helpful first">PKI 1 (keys and signatures), PKI 3 (CAs and chains) and PKI 8 (the offline root CA) make this page easier. Every term is explained again here anyway.</Callout>
      </Section>

      <Section heading="What an HSM is, and how it differs from a TPM or smart card">
        <Text>Press play, then switch modes. In both, an attacker gets admin access to the application server. Watch what happens to the key.</Text>
        <SignDemo />
        <Fold title="How it works" hint="keys stay inside, requests go in, signatures come out">
          <BulletList items={[
            "Key generation happens inside the HSM, using its own hardware random number generator.",
            "The application sends a request (often just a hash of the data) and gets a signature back. Signing, decrypting, unwrapping and deriving all happen inside the device.",
            "Keys leave only in wrapped form, meaning encrypted under another key, for backup or for copying to another HSM.",
            "People authenticate in defined roles (for example a security officer who administers, and application users who only use keys) with PIN pads, smart cards or passwords. Administrative actions are logged.",
            "An HSM stops key theft, not key misuse: an attacker who controls the application can still ask for signatures while connected. Access control, rate limits, approvals and audit logs still matter.",
          ]} />
          <Fold title="Technical detail" level={2} hint="form factors, partitions, key attributes">
            <BulletList items={[
              "Form factors: a PCIe card inside a server, a network appliance shared by many applications over a protected connection, a USB device, or a cloud service backed by such devices.",
              "Partitions: one HSM can be split into isolated partitions so different applications or tenants cannot see each other's keys.",
              "Key attributes decide what is allowed. In PKCS#11, a private key marked sensitive and non-extractable cannot be read out, even by an administrator.",
              "HSMs are built for high volumes of private-key operations, far beyond what a TPM or a smart card can do (indicative; check a vendor's published figures).",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Strong hardware does not rescue a weak setup: a key created as extractable, or in a partition that every application can use, defeats the point.",
                "Randomness matters. Keys are only as unpredictable as the generator that made them, which is why the random generator is part of what certification examines.",
                "An HSM that is online and reachable by a compromised server is still a signing oracle. Segment the network and limit who may call it.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="HSM, TPM, smart card and software key file compared" hint="four places a key can live">
          <Table columns={["", "HSM", "TPM", "Smart card or USB token", "Software key file"]} rows={[
            ["Protects", "CA, code-signing, TLS-offload and application keys for many users", "One device: disk keys, boot state, device identity", "One person's login or signing key", "Anything, but only by file permissions"],
            ["Form", "PCIe card, network appliance, USB, cloud service", "Chip on or in the computer", "Card, USB token or security key", "A file on disk or in a vault"],
            ["Speed (indicative)", "High: built for heavy server use", "Low: designed for occasional use", "Low to moderate", "As fast as the CPU"],
            ["Keys held", "Thousands or more", "A small number", "A handful", "Unlimited"],
            ["Physical defence", "Tamper-resistant, often FIPS 140-3 Level 3", "Tamper-resistant chip, certification varies", "Certified options exist, varies by product", "None"],
            ["Unlocked by", "Officer roles, cards, quorum", "Platform state (boot measurements) or an auth value", "A PIN, sometimes a touch", "Nothing, or a passphrase"],
            ["Proof to others", "Audit logs, certification", "Attestation of the machine's boot state", "Some tokens can attest how a key was made", "None"],
            ["Standards", "FIPS 140-3, Common Criteria", "TCG TPM 2.0 library, ISO/IEC 11889", "PIV, PKCS#11, FIPS 140 or CC validated products", "None"],
          ]} />
          <Fold title="Which one when" level={2}>
            <BulletList items={[
              "A TPM binds a key to this machine. It is good for disk encryption and proving the machine booted as expected.",
              "A smart card or token binds a key to a person. It is good for logins, signing email and code, and for operator cards.",
              "An HSM binds a key to a service. It is good for anything many systems depend on: CA keys, signing services, payment and database keys.",
              "Software key files are fine for low-value keys and tests. They are what the first mode of the animation shows.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="Protecting CA keys: offline roots and key ceremonies">
        <Text>A root CA key is the anchor of every certificate beneath it, so it gets the strongest protection: it lives in an HSM, usually switched off and locked in a safe, and is brought out only in a scripted, witnessed ceremony. Watch a ceremony run step by step.</Text>
        <FlowPlayer mid="ahCer" actors={[{ id: "w", label: "Witnesses and auditor", sub: "independent observers" }, { id: "a", label: "Ceremony administrator", sub: "reads the script" }, { id: "k", label: "Key holders", sub: "hold cards and PINs" }, { id: "h", label: "HSM and safe", sub: "tamper-evident bags" }]} steps={CEREMONY} height={600} />
        <Fold title="Why roots are offline" hint="a root signs very little">
          <BulletList items={[
            "A root CA signs only a few things: the certificates of the CAs beneath it, and its own revocation list. It does not need to be online.",
            "Powered off and locked away, it cannot be reached over a network. The online issuing CAs below it do the daily work and can be revoked by the root if compromised.",
            "The CA/B Forum rule for public CAs requires the CA private key to be backed up, stored and recovered only by people in trusted roles using at least dual control in a physically secured place (TLS Baseline Requirements 5.2.2).",
            "Public CA practice statements describe roots held offline in safes and locked rooms with two-person access, and brought online only when needed. This is industry practice shown in those documents rather than a line in the Baseline Requirements.",
            "PKI 8 shows the same offline root and online issuing CA design in Microsoft ADCS.",
          ]} />
          <Fold title="Technical detail" level={2} hint="what protects what">
            <Table columns={["Control", "What it prevents"]} rows={[
              ["Key generated and used inside an HSM", "Anyone copying the private key from disk or memory"],
              ["Offline storage in a safe", "Network attacks on the root"],
              ["Dual control (two or more people)", "One person acting alone"],
              ["Split knowledge (M of N cards or PINs)", "One person knowing or holding everything"],
              ["Tamper-evident bags with serial numbers", "Undetected swapping or opening of devices and cards"],
              ["Written script, rehearsed in advance", "Improvisation and mistakes"],
              ["Witnesses, auditor and video", "Doubt afterwards about what really happened"],
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Rehearse the script. Unplanned improvisation is where mistakes and later doubt come from.",
                "If a bag serial number does not match the log, stop, document it and investigate. Do not carry on.",
                "A backup nobody can unlock is not a backup. Ceremonies should include restoring a backup into a spare HSM, not only taking one.",
                "Cards and PINs have a life too: holders leave, cards fail. Plan how to replace a holder without exposing the key.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="Who is in a key ceremony" hint="roles">
          <Table columns={["Role", "What they do"]} rows={[
            ["Ceremony administrator", "Reads the script aloud and operates the equipment, step by step"],
            ["Key holders (crypto officers)", "Each holds a card and PIN; a set number of them must be present to unlock the HSM"],
            ["Internal witnesses", "Colleagues who watch every step and sign the record"],
            ["External witness or auditor", "An independent person who confirms the script was followed"],
            ["Camera and log", "A recording and a written log, kept as evidence"],
          ]} />
          <Fold title="A public example: the DNS root" level={2}>
            <BulletList items={[
              "The root key of DNSSEC is managed in published ceremonies: scripted, filmed and live-streamed, with witnesses and an external auditor. The scripts and recordings are put online.",
              "Smart cards are kept in tamper-evident bags inside safe-deposit boxes. Three of seven crypto officer cards must be inserted to activate the HSM.",
              "Separately, seven recovery-share holders keep cards for rebuilding the system after a disaster. They are not used in routine ceremonies.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="FIPS 140-3, Common Criteria and the CA/B Forum rules">
        <Text>Standards grade how hard a device is to attack, so buyers and auditors do not have to take a vendor's word. Tamper response is the clearest difference between levels. Pick a level and watch what an attack does.</Text>
        <Tamper />
        <Table columns={["Level", "Authentication", "Physical security", "Typical use"]} rows={[
          ["1", "Basic role separation", "Production-grade components only", "Software cryptographic libraries"],
          ["2", "Role-based or identity-based", "Tamper evidence and opaque covering", "Hardware where visible evidence of tampering is enough"],
          ["3", "Identity-based", "Tamper detection and response on covers and doors, strong enclosure, probe protection, environmental protection or testing; zeroization on tamper", "The usual bar for CA keys and HSMs"],
          ["4", "Multi-factor", "Full tamper-detection envelope, environmental protection and fault-injection mitigation", "Rare; for unprotected, hostile environments"],
        ]} />
        <Fold title="How it works" hint="FIPS 140-3 and its validation program">
          <BulletList items={[
            "FIPS 140-3 is the US and Canadian standard for cryptographic modules. It was approved on 22 March 2019, took effect on 22 September 2019, and is built on ISO/IEC 19790:2012, tested under ISO/IEC 24759:2017.",
            "NIST's CMVP began validating modules to FIPS 140-3 on 22 September 2020. Labs test, and NIST issues a numbered certificate listed in the validated-modules search.",
            "On 21 September 2026 all FIPS 140-2 certificates moved to the historical list. They may stay in existing systems but are not for new ones, so new purchases need FIPS 140-3.",
            "A certificate covers specific hardware and firmware versions and an operating mode. A product that is merely built to be compliant, or is in a different version or mode, is not validated.",
          ]} />
          <Fold title="Technical detail" level={2} hint="what a security policy tells you">
            <BulletList items={[
              "Each certificate has a public security policy that lists the exact module versions, the approved algorithms and the required mode (a module reporting a non-FIPS mode is not in its validated configuration).",
              "Algorithm testing is separate from module validation: algorithms get their own validation numbers that the module certificate then references.",
              "Validated certificates have a sunset date, normally five years, after which they move to the historical list.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The CA/B Forum text still names FIPS 140-2 Level 3 next to FIPS 140-3 Level 3. An HSM validated only to 140-2 is now historical; ask the CA's auditor how that is treated before relying on it.",
                "A cloud provider's statement that its service uses validated HSMs is only useful if the certificate covers the exact module and firmware in use.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
        <Fold title="Common Criteria and EN 419221-5" hint="the other major scheme">
          <BulletList items={[
            "Common Criteria is an international scheme. A product is evaluated against a Protection Profile or Security Target and given an assurance level (EAL).",
            "EN 419221-5 (2018) is a European Protection Profile for cryptographic modules used by trust service providers: signing and sealing, issuing and revoking certificates, time-stamping and authentication, with optional protected key backup.",
            "It requires EAL4 augmented with AVA_VAN.5 (advanced vulnerability analysis) and is aimed at the needs of EU qualified signature and seal creation devices under eIDAS.",
            "FIPS tests a module against fixed levels. Common Criteria tests a product against a profile chosen for a purpose. Some products carry both.",
          ]} />
        </Fold>
        <Fold title="What the CA/B Forum requires for key storage" hint="public CAs and code signing">
          <Table columns={["Key", "Rule", "Where"]} rows={[
            ["Public TLS CA keys", "Protected in a system or device validated to FIPS 140-2 Level 3, FIPS 140-3 Level 3, or Common Criteria EAL4 or higher", "TLS Baseline Requirements 6.2.7 (v2.2.8, 16 Jun 2026)"],
            ["CA key backup and recovery", "Only by trusted-role staff, with at least dual control, in a physically secured place", "TLS Baseline Requirements 5.2.2"],
            ["Code-signing CA keys", "Same hardware bar as for TLS CA keys", "Code Signing Baseline Requirements 6.2.7.1"],
            ["Code-signing subscriber keys", "Since 1 Jun 2023, generated, stored and used in a hardware module certified to at least FIPS 140-2 Level 2 or Common Criteria EAL4+: own HSM or token, a cloud key service inside a compliant HSM boundary, or a signing service", "Code Signing Baseline Requirements 6.2.7.4.1"],
            ["Code-signing signing services", "Keys in a hardware module meeting FIPS 140-2 Level 3 or Common Criteria EAL4+, with multi-factor or server-to-server authentication", "Code Signing Baseline Requirements 6.2.7.3 (current text)"],
          ]} />
          <Fold title="Edge cases" level={2}>
            <BulletList items={[
              "Ordinary TLS server keys are not required to sit in hardware, but many organizations protect high-value ones that way.",
              "Check the current version of each document before quoting a level: these sections have been revised more than once.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="How applications use an HSM">
        <Text>Applications never get the key. They get a handle: a reference to a key inside the HSM. They connect through a standard interface, which the HSM vendor supplies as a library or provider, send data in, and receive a signature or plaintext back.</Text>
        <Table columns={["Interface", "Where", "What it is"]} rows={[
          ["PKCS#11 (Cryptoki)", "Any platform; a C API", "OASIS standard interface to tokens and HSMs. The application loads the vendor's library, opens a session, logs in, finds a key and asks it to sign. Version 3.2 was approved on 3 June 2026."],
          ["CNG key storage provider (KSP)", "Windows", "Plug-in for Windows Cryptography API: Next Generation. Windows tools such as certificate authorities and signing tools use the HSM through their normal key interface."],
          ["JCE and JCA providers", "Java", "Java's cryptography framework. Vendors supply a provider, and a PKCS#11 bridge is available."],
          ["KMIP", "Network protocol", "OASIS protocol between clients and key management servers: create, register, locate, rotate and destroy keys. Version 2.1 is an OASIS Standard; 3.0 is still a committee draft as of December 2026."],
          ["Provider APIs", "Cloud", "Each cloud key service has its own API plus, for dedicated HSMs, the standard interfaces above."],
        ]} />
        <Fold title="How it works" hint="what a PKCS#11 session looks like">
          <BulletList items={[
            "C_Initialize loads the library, then C_OpenSession opens a session with a slot (a token or partition).",
            "C_Login authenticates the application's user with a PIN or credential.",
            "C_FindObjects locates the key by label or ID. The result is a handle, not key material.",
            "C_SignInit and C_Sign send the data in and return the signature. C_Logout and C_CloseSession end the work.",
          ]} />
          <CodeBlock>{`# list slots, then sign a file's contents with a key that cannot be exported
pkcs11-tool --module /path/to/vendor-pkcs11.so --list-slots
pkcs11-tool --module /path/to/vendor-pkcs11.so --login --id 01 \\
  --sign --mechanism SHA256-RSA-PKCS --input-file data.bin --output-file data.sig`}</CodeBlock>
          <Fold title="Technical detail" level={2} hint="attributes, wrapping, multi-vendor">
            <BulletList items={[
              "Attributes such as sensitive and extractable travel with the key. A sensitive key can never be read in the clear, and a non-extractable key can never be exported at all, even wrapped.",
              "Wrapping and unwrapping let a key move between HSMs as an encrypted blob, under the vendor's rules.",
              "PKCS#11 is standard, but most vendors add their own extensions. Moving between vendors usually needs testing and sometimes code changes.",
              "KMIP centres on key management. PKCS#11 centres on using keys. Many deployments use both: KMIP to manage, PKCS#11 to sign.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Session and connection limits: many threads sharing few sessions can be the real bottleneck, not the HSM itself.",
                "A network HSM adds a dependency: if the link or device is down, signing stops. Plan for high availability.",
                "Library version mismatches between application and HSM firmware are a common source of odd failures.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Backup, quorum, high availability and the cloud">
        <Text>The value of an HSM is that nobody can copy the key. That makes planning for loss essential: cards get lost, hardware fails. Quorum control, tested backups and clusters solve different parts of that. First, quorum. Choose a threshold and watch cards unlock the HSM.</Text>
        <Quorum />
        <Fold title="How it works" hint="M of N and smart-card operator sets">
          <BulletList items={[
            "M of N means that any M of N holders together can unlock the HSM or authorize a sensitive action, but fewer cannot.",
            "It is implemented with smart-card operator sets or with secret sharing, in which a key is split into shares so that any M of them reconstruct it.",
            "Choosing M and N balances two risks: too low and a few people could collude, too high and a few lost cards lock everyone out.",
            "Holders should be different people in different places, and roles should be separated so no one holds a quorum of everything.",
          ]} />
          <Fold title="Edge cases" level={2}>
            <BulletList items={[
              "Holders who leave need a replacement process that does not expose the key.",
              "If quorum cards are lost faster than they are replaced, the key can become unrecoverable.",
            ]} />
          </Fold>
        </Fold>
        <Text>Now choose what to watch: backing up and restoring a key, or how a cloud key service protects data with a master key kept in an HSM.</Text>
        <Segmented options={[{ value: "backup", label: "Key backup and cloning" }, { value: "kms", label: "Cloud KMS: envelope encryption" }]} value={bk} onChange={v => setBk(v as "backup" | "kms")} />
        <FlowPlayer key={bk} mid={bk === "backup" ? "ahBak" : "ahKms"} actors={bk === "backup" ? [{ id: "s", label: "Source HSM", sub: "holds the key" }, { id: "b", label: "Backup token", sub: "wrapped, encrypted" }, { id: "r", label: "Replacement HSM", sub: "same trust domain" }] : [{ id: "a", label: "Application", sub: "has data to protect" }, { id: "k", label: "Key service", sub: "API front end" }, { id: "h", label: "HSM", sub: "holds the master key" }]} steps={bk === "backup" ? BACKUP : ENVELOPE} height={bk === "backup" ? 430 : 560} />
        <Fold title="High availability and backup are different things" hint="clusters">
          <BulletList items={[
            "High availability means several HSMs in a cluster that keep their keys in step, so one failure does not stop signing.",
            "It is not a backup: a key deleted in one member is deleted in all, and a site disaster can take every member at once.",
            "Keep members in more than one location, and keep wrapped offline backups as well.",
            "Cloud services describe clusters of HSM partitions that move to healthy nodes if hardware fails. The customer still owns recovery of the key's trust domain.",
          ]} />
          <Fold title="Technical detail" level={2} hint="cloning and the trust domain">
            <BulletList items={[
              "Cloning copies keys from one HSM to another inside a shared trust domain, using a protocol where keys travel only encrypted.",
              "Some services call that shared root a security domain and state that losing it means permanent, irrecoverable loss of all keys.",
              "Stateful signature keys (see the post-quantum section) cannot be cloned freely, because reusing their state breaks their security.",
            ]} />
          </Fold>
        </Fold>
        <Fold title="Cloud KMS, cloud HSM and on-premises compared" hint="who runs the hardware">
          <Table columns={["Option", "Hardware run by", "Sharing", "You control", "Good for"]} rows={[
            ["Cloud key management service", "Cloud provider", "Multi-tenant service backed by HSMs", "Key policies and access; not the hardware", "Encrypting data in that cloud's own services"],
            ["Dedicated cloud HSM", "Provider runs the facility; you administer the HSM", "Single-tenant", "Users, quorum, keys and the trust domain", "Applications that need PKCS#11, JCE or KSP, and CA or signing keys in the cloud"],
            ["On-premises HSM", "You", "Yours alone", "Everything, including physical security and backups", "Offline roots, strict-residency or air-gapped use"],
          ]} />
          <Fold title="Edge cases" level={2}>
            <BulletList items={[
              "Providers publish that both their shared and dedicated offerings run on FIPS 140-3 Level 3 validated hardware; read each provider's certificate and scope rather than the headline.",
              "A shared service is simpler and cheaper but its feature set is the provider's. A dedicated HSM gives classic interfaces and fuller control at higher cost and with more operational work.",
              "Single-tenant services may let administrators approve operations by quorum with control keys created outside the provider, so the provider never holds them.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="HSMs and post-quantum readiness">
        <Text>A CA that signs with RSA or ECDSA today will need to sign with post-quantum algorithms such as ML-DSA, and the HSM that holds its key must learn them. That happens through firmware, and the new firmware has to be validated again. Follow a migration step by step.</Text>
        <FlowPlayer mid="ahPq" actors={[{ id: "u", label: "CA operator", sub: "plans the change" }, { id: "h", label: "HSM", sub: "new validated firmware" }, { id: "r", label: "Relying software", sub: "verifies signatures" }]} steps={PQ} height={430} />
        <Table columns={["Item", "Status on 5 Dec 2026"]} rows={[
          ["NIST FIPS 203, 204, 205", "Final standards for ML-KEM, ML-DSA and SLH-DSA (see PKI 18)"],
          ["PKCS#11 3.2", "OASIS Standard, 3 June 2026. Defines ML-KEM, ML-DSA and SLH-DSA mechanisms and key types"],
          ["FIPS 140-3 modules with PQC", "Several Level 3 certificates now list ML-DSA and ML-KEM, for example CMVP certificates 5450 and 5497 (5497, initial validation 19 August 2026, also lists SLH-DSA and LMS). Certificate 5503 is announced by its vendor"],
          ["KMIP", "Version 3.0 is still a committee draft; 2.1 is the OASIS Standard"],
          ["NSA CNSA 2.0", "New software and firmware signing should use CNSA 2.0 algorithms from 2025, and exclusively by 2030. LMS or XMSS are recommended where validated implementations exist; ML-KEM-1024 is for key establishment"],
        ]} />
        <Table columns={["Algorithm", "Public key (bytes)", "Signature (bytes)"]} rows={[
          ["RSA-2048", "about 256", "256"],
          ["ECDSA P-256", "about 64", "about 64"],
          ["ML-DSA-44", "1,312", "2,420"],
          ["ML-DSA-65", "1,952", "3,309"],
          ["ML-DSA-87", "2,592", "4,627"],
        ]} />
        <Fold title="What to ask an HSM vendor" hint="a short checklist">
          <BulletList items={[
            "Which post-quantum algorithms and parameter sets are supported: ML-DSA-44, 65 or 87, ML-KEM-512, 768 or 1024, SLH-DSA, LMS or XMSS?",
            "Are they inside the FIPS 140-3 validation, or only supported in firmware that is not yet validated? Which certificate number, firmware version and mode?",
            "Can existing hardware be upgraded in the field, or does this need new devices?",
            "Are standard PKCS#11 3.2 mechanisms offered, or only vendor-specific calls?",
            "How is state handled for stateful hash-based signatures, including backup and clustering?",
            "What is the performance with the much larger signatures?",
          ]} />
          <Fold title="Technical detail" level={2} hint="validation, firmware and agility">
            <BulletList items={[
              "Validation attaches to an exact firmware version and mode. Moving to a newer firmware means checking that version is validated too, or accepting a temporary gap.",
              "Algorithm validation (CAVP) and module validation (CMVP) are different checks. Read the algorithm list on the module's own certificate, not only a vendor's claim that an algorithm was tested.",
              "Crypto agility for HSMs means being able to change algorithms through configuration and firmware, not hardware replacement. PKI 19 covers inventory and agility more broadly.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Stateful hash-based signature keys (LMS, XMSS) must never reuse a one-time key. The HSM has to protect that state, and cloning or restoring from an old backup can cause reuse.",
                "Larger signatures and keys can break size limits in certificates, protocols and logs. Test before switching.",
                "Keep existing classical keys working during a long overlap. Hybrid or dual approaches are part of the transition plan.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "An HSM generates the private key inside tamper-resistant hardware and never exports it in readable form; software sends requests and gets signatures back.",
          "For public CAs, CA keys must be in FIPS 140-3 Level 3 (or 140-2 Level 3, or Common Criteria EAL4+) hardware, with backup and recovery under dual control.",
          "Roots stay offline, and the key ceremony is scripted, witnessed and recorded so that no one has to trust a single person.",
          "FIPS 140-2 certificates moved to the historical list on 21 September 2026, so new purchases should be FIPS 140-3.",
          "An HSM stops key theft, not key misuse. The application path still needs access control and logging.",
          "Quorum (M of N) and tested backups matter as much as the box: lose the wrapping key or the quorum and the keys are gone.",
          "A cloud key service is shared and managed. A dedicated cloud HSM gives single-tenant hardware and classic interfaces like PKCS#11.",
          "PKCS#11 3.2 now defines ML-KEM, ML-DSA and SLH-DSA, and the first FIPS 140-3 Level 3 modules listing ML-DSA and ML-KEM appeared in 2026. Confirm the exact certificate and firmware.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["HSM", "Hardware security module: tamper-resistant device that generates, stores and uses keys without exposing them."],
          ["TPM", "Trusted Platform Module: a chip tied to one device that measures boot state, seals keys to it and attests to it."],
          ["Smart card / token", "A small personal device holding one person's keys, unlocked by a PIN."],
          ["Zeroization", "Erasing key material immediately, for example when tampering is detected."],
          ["Tamper evidence", "Physical signs, such as seals, showing a device was opened (FIPS Level 2)."],
          ["Tamper response", "The device detects an attack and erases its keys (FIPS Level 3 and up)."],
          ["FIPS 140-3", "US and Canadian standard for cryptographic modules, with four security levels."],
          ["CMVP", "Cryptographic Module Validation Program run by NIST and Canada: issues FIPS 140 certificates."],
          ["Historical list", "CMVP list of older certificates; usable in existing systems, not for new ones."],
          ["Common Criteria", "International scheme evaluating a product against a Protection Profile to an assurance level (EAL)."],
          ["EN 419221-5", "European Protection Profile for cryptographic modules used by trust service providers."],
          ["EAL4+", "Common Criteria assurance level 4, augmented with extra assurance components."],
          ["Key ceremony", "A scripted, witnessed, recorded procedure for creating or using a high-value key."],
          ["Dual control", "Two or more people are needed to perform a sensitive action."],
          ["Split knowledge", "No single person knows or holds the whole secret."],
          ["M of N quorum", "Any M of N key holders together can unlock or authorize; fewer cannot."],
          ["Tamper-evident bag", "A numbered, single-use bag that shows if it has been opened."],
          ["Key wrapping", "Encrypting one key under another so it can leave an HSM safely."],
          ["Cloning", "Copying keys between HSMs of one trust domain using wrapped transfer."],
          ["Security domain", "The shared root of trust in a cluster; losing it can mean losing all keys."],
          ["PKCS#11", "OASIS standard API (Cryptoki) for using keys in tokens and HSMs."],
          ["KSP", "Key Storage Provider: Windows CNG plug-in that lets software use keys held in a device."],
          ["JCE / JCA", "Java cryptography framework and providers, including HSM providers."],
          ["KMIP", "OASIS protocol for managing keys on a key management server."],
          ["Key handle", "A reference to a key inside the HSM; the application never sees the key itself."],
          ["Envelope encryption", "A master key in an HSM wraps data keys that encrypt the actual data."],
          ["Cloud KMS", "Provider-managed, multi-tenant key service backed by HSMs."],
          ["ML-DSA / ML-KEM", "NIST post-quantum signature and key-establishment standards (FIPS 204, FIPS 203)."],
          ["LMS / XMSS", "Stateful hash-based signatures; each one-time key must be used once only."],
          ["CAVP", "NIST program that validates individual algorithm implementations."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "PKI 10 · Java and cryptography: JCA, JCE, keystores", href: P + "dca6975e-00cc-4853-a31a-17a309f9393a" },
          { title: "PKI 8 · Microsoft ADCS (offline root and issuing CAs)", href: P + "791b397a-e917-4684-8097-cfca38de06e0" },
          { title: "PKI 3 · Foundations: keys, CAs and the chain of trust", href: P + "3d5093db-9667-4a35-a4ae-a71329939582" },
          { title: "PKI 1 · Crypto basics", href: P + "161d5edd-af3f-4590-bc8f-655b586696e2" },
          { title: "PKI 18 · Post-quantum cryptography and Merkle Tree Certificates", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "PKI 17 · SSH key lifecycle (the SSH CA key belongs in an HSM)", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
          { title: "PKI 19 · Crypto agility and inventory", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "Cryptographic Module Validation Program", site: "NIST CSRC", href: "https://csrc.nist.gov/projects/cryptographic-module-validation-program" },
            { title: "FIPS 140-3 transition effort", site: "NIST CSRC", href: "https://csrc.nist.gov/Projects/fips-140-3-transition-effort" },
            { title: "FIPS 140-3 Security Requirements for Cryptographic Modules", site: "NIST", href: "https://nvlpubs.nist.gov/nistpubs/FIPS/NIST.FIPS.140-3.pdf" },
            { title: "Summary of FIPS 140-3 security requirements (Table 5)", site: "NIST ACMVP", href: "https://pages.nist.gov/ACMVPDocs/te-tables/te-table5.html" },
            { title: "TLS Baseline Requirements v2.2.8", site: "CA/Browser Forum", href: "https://cabforum.org/working-groups/server/baseline-requirements/documents/CA-Browser-Forum-TLS-BR-2.2.8.pdf" },
            { title: "Code Signing Baseline Requirements", site: "CA/Browser Forum", href: "https://cabforum.org/working-groups/code-signing/requirements/" },
            { title: "Hardware assessment in EN 419221-5", site: "ENISA", href: "https://certification.enisa.europa.eu/publications/hardware-assessment-en-419221-5-hsm-pp_en" },
            { title: "PKCS #11 Specification Version 3.2", site: "OASIS", href: "https://docs.oasis-open.org/pkcs11/pkcs11-spec/v3.2/pkcs11-spec-v3.2.html" },
            { title: "KMIP Specification Version 3.0 (committee draft)", site: "OASIS", href: "https://docs.oasis-open.org/kmip/kmip-spec/v3.0/kmip-spec-v3.0.html" },
            { title: "The DNSSEC root signing ceremony", site: "Cloudflare", href: "https://www.cloudflare.com/learning/dns/dnssec/root-signing-ceremony/" },
            { title: "Root DNSSEC KSK ceremony 41 script", site: "IANA", href: "https://data.iana.org/ksk-ceremony/41/KC41_Script.pdf" },
            { title: "CNSA 2.0 algorithms advisory", site: "NSA", href: "https://media.defense.gov/2025/May/30/2003728741/-1/-1/0/CSA_CNSA_2.0_ALGORITHMS.PDF" },
            { title: "FIPS 140-3 security policy, certificate 5450", site: "NIST CMVP", href: "https://csrc.nist.gov/CSRC/media/projects/cryptographic-module-validation-program/documents/security-policies/140sp5450.pdf" },
            { title: "FIPS 140-3 security policy, certificate 5497", site: "NIST CMVP", href: "https://csrc.nist.gov/CSRC/media/projects/cryptographic-module-validation-program/documents/security-policies/140sp5497.pdf" },
            { title: "Azure Key Vault Managed HSM overview", site: "Microsoft Learn", href: "https://learn.microsoft.com/en-us/azure/key-vault/managed-hsm/overview" },
            { title: "AWS KMS or AWS CloudHSM", site: "AWS Security Blog", href: "https://aws.amazon.com/blogs/security/aws-kms-or-aws-cloudhsm-choose-the-right-key-management-solution/" },
            { title: "Single-tenant Cloud HSM", site: "Google Cloud", href: "https://docs.cloud.google.com/kms/docs/single-tenant-hsm" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
