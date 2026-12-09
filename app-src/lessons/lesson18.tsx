// Lesson 18. Ported from the Grok Page source (pki14) on 2026-12-05. Its certificate half became lesson 21 on 2026-12-09. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Button, Input, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";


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

const HYB: Step[] = [
  { from: "c", to: "s", label: "ClientHello · key_share X25519MLKEM768", detail: "The client sends an ML-KEM-768 encapsulation key (1,184 bytes) plus an X25519 public key (32 bytes) in one share. Code point 0x11EC (RFC 10024)." },
  { from: "s", to: "s", label: "Server encapsulates + does X25519", detail: "ML-KEM: server picks a random secret and 'encapsulates' it into a 1,088-byte ciphertext. X25519: normal ECDH." },
  { from: "s", to: "c", label: "ServerHello · ciphertext + X25519 share", detail: "Both pieces travel back together." },
  { from: "c", to: "c", label: "Client decapsulates + does X25519", detail: "Now both sides hold two shared secrets." },
  { from: "c", to: "s", label: "Concatenate both secrets → TLS key schedule", detail: "An attacker must break BOTH ML-KEM and X25519. If one fails (math or implementation bug), the other still protects the session." },
];

const P = "#/page/";

export default function PQC() {
  return (
    <Page title="CS 18 · Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines" width="wide" summary="Why quantum computers threaten today's public-key crypto, the new NIST standards (ML-KEM, ML-DSA, SLH-DSA), hybrid key exchange and the US timelines, with a calm status check on the December 2026 headlines. What post-quantum signatures do to certificates is in CS 21. Facts checked 4 and 9 Dec 2026.">
      <TableOfContents items={[
        { label: "In plain English" }, { label: "Harvest now, decrypt later" }, { label: "The NIST post-quantum standards" },
        { label: "Hybrid key exchange (already on in your browser)" }, { label: "Timelines: NIST IR 8547 and NSA CNSA 2.0" }, { label: "December 2026 headlines: what is actually established" },
        { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>Post-quantum cryptography (PQC) means new public-key algorithms that run on today's computers but are designed to resist attack by future quantum computers. They replace RSA and elliptic-curve crypto for two jobs: agreeing on keys (ML-KEM) and signing (ML-DSA, SLH-DSA). AES and SHA-2 stay.</Text>
        <Fold title="What moves first, and where certificate managers fit" hint="key exchange, then certificates">
          <Text>Key exchange moves first, because attackers can record traffic today and decrypt it later. Certificates and signatures move next, and that is where certificate managers come in: new CA hierarchies, new templates, bigger keys, and possibly a new certificate format, Merkle Tree Certificates (CS 21).</Text>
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

      <Section heading="Harvest now, decrypt later">
        <Text>Attackers can record encrypted traffic now and decrypt it once a quantum computer exists. Mosca's theorem: if x + y &gt; z, you are late. Try your own numbers. CS 19 uses the same test to rank a whole list of systems.</Text>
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
          ["SP 800-208", "LMS / XMSS", "Stateful hash signatures for firmware (CS 21)", "Hash functions", { text: "Final, Oct 2020", tone: "success" }],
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
            "Only the key exchange is post-quantum here. The certificate and its signature are still RSA or ECDSA — that's the next, harder step (CS 21).",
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
        <Text>NIST: RSA, ECC and DH deprecated after 2030, disallowed after 2035. NSA's CNSA 2.0 sets a faster track for national security systems: new purchases from 2027, the CNSA 2.0 algorithms required by the end of 2031, and NSA expects the whole move to be finished by 2035.</Text>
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
          ["31 Dec 2031", "High-impact federal systems: PQ signatures; CNSA 2.0 algorithms mandated for NSS unless otherwise noted", "OMB M-26-15 via NIST IR 8547; NSA FAQ"],
          ["After 2035", "Quantum-vulnerable algorithms disallowed (NIST). 2035 is also when NSA expects the move of national security systems to be complete", "NIST IR 8547; NSM-10; CNSA 2.0 advisory"],
        ]} />
        </Fold>
        <Fold title="CNSA 2.0 details" hint="algorithms and the original 2022 table">
          <Table columns={["CNSA 2.0 algorithm", "Use"]} rows={[
            ["AES-256", "Symmetric encryption"],
            ["ML-KEM-1024", "Key establishment"],
            ["ML-DSA-87", "Signatures"],
            ["SHA-384 / SHA-512", "Hashing"],
            ["LMS / XMSS", "Software and firmware signing (CS 21)"],
          ]} />
          <Fold title="The 2022 advisory's per-category years" level={2}>
            <Text>These years come from the original advisory of September 2022. NSA's later guidance gives general dates (2027, 2030 and 2031: see the date-by-date table in this section). A year below that is later than 2031 applies only where NSA has stated an exception. Check NSA's current FAQ before you rely on a per-category year.</Text>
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

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Key exchange is the urgent part because of harvest-now-decrypt-later; browsers and OpenSSH already do hybrid ML-KEM, so the gap is older servers, load balancers and anything still on TLS 1.2.",
          "Signatures and certificates are the bigger lift: PQC-capable CAs and HSMs, ML-DSA templates, and automation so algorithms can be swapped without an emergency.",
          "NIST deprecates RSA and ECC after 2030 and disallows them after 2035; NSA requires the CNSA 2.0 algorithms in national security systems by the end of 2031 and expects the whole move to be finished by 2035.",
          "The December announcements say 'no immediate and widespread threat' — there's no published RSA-2048 break — but every agency is saying move faster.",
          "Certificates are the harder half: post-quantum signatures are big, and the public web is heading for a new certificate format. That is CS 21.",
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
          ["CNSA 2.0", "NSA's Commercial National Security Algorithm Suite 2.0: AES-256, ML-KEM-1024, ML-DSA-87, SHA-384/512, LMS/XMSS."],
          ["NIST IR 8547", "NIST's PQC transition report: quantum-vulnerable algorithms deprecated after 2030, disallowed after 2035."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 21 · Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures", href: P + "383a2d3a-4ee7-4d5a-a9f3-7e3a9e18c90a" },
          { title: "CS 2 · RSA vs ECC", href: P + "d6198664-219d-4314-8160-2aa48d20ccce" },
          { title: "CS 1 · Crypto basics", href: P + "161d5edd-af3f-4590-bc8f-655b586696e2" },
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
            { title: "Chrome Quantum-resistant Root Program FAQ", site: "Chrome", href: "https://googlechrome.github.io/chromerootprogram/cqrp/faq/" },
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
          { title: "CS 19 · Crypto agility: inventory, automation and a post-quantum plan", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
          { title: "CS 17 · SSH key lifecycle (OpenSSH post-quantum)", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
          { title: "CS 20 · Acronym glossary A–Z", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
        ]} />
      </Section>
    </Page>
  );
}
