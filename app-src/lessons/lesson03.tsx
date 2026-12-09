// Lesson 3. Ported from the Grok Page source (pki01) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Steps, Grid, Button, Segmented, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


const P = "#/page/";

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
    const tick = (now: number) => {
      const dt = Math.max(0, now - last); last = now;
      setP(prev => {
        const n = prev + dt / 1600;
        if (n >= 1.35) { setI(x => (x + 1) % steps.length); return 0; }
        return n;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, steps.length]);
  const W = 1000; const top = 20; const boxH = 54; const rowGap = (height - top - boxH - 30) / Math.max(steps.length, 1);
  const xs = actors.map((_, k) => 90 + k * ((W - 180) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical;
  const cur = steps[i];
  const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs>
          <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker>
        </defs>
        {actors.map((a, k) => (
          <g key={a.id}>
            <line x1={xs[k]} x2={xs[k]} y1={top + boxH} y2={height - 10} stroke={t.border.default} strokeDasharray="4 5" />
            <rect x={xs[k] - 80} y={top} width={160} height={boxH} rx={10} fill={t.fill.secondary} stroke={cat[k % cat.length]} strokeWidth={2} />
            <text x={xs[k]} y={top + (a.sub ? 24 : 32)} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{a.label}</text>
            {a.sub && <text x={xs[k]} y={top + 42} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{a.sub}</text>}
          </g>
        ))}
        {steps.map((s, k) => {
          if (k > i) return null;
          const y = top + boxH + 24 + k * rowGap;
          const x1 = xOf(s.from), x2 = xOf(s.to);
          const self = x1 === x2;
          const active = k === i;
          const xe = active ? x1 + (x2 - x1) * prog : x2;
          const col = active ? t.text.accent : t.text.secondary;
          return (
            <g key={k} opacity={active ? 1 : 0.55}>
              {self ? (
                <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#ah)" />
              ) : (
                <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? "url(#ah)" : undefined} />
              )}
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

function ChainAnim() {
  const t = useGrokTheme();
  const [k, setK] = useState(0);
  useEffect(() => { const h = setInterval(() => setK(x => (x + 1) % 5), 1700); return () => clearInterval(h); }, []);
  const nodes = [
    { label: "Leaf: www.example.com", sub: "signed by Intermediate", y: 300 },
    { label: "Intermediate CA", sub: "signed by Root", y: 180 },
    { label: "Root CA", sub: "self-signed · in trust store", y: 60 },
  ];
  const cat = t.dataviz.categorical;
  const msgs = ["Client receives leaf + intermediate from the server", "Check leaf signature using the Intermediate's public key", "Check Intermediate signature using the Root's public key", "Root found in the local trust store → anchor reached", "Also check dates, names (SAN), key usage and revocation → TRUSTED"];
  return (
    <div>
      <svg viewBox="0 0 1000 380" width="100%">
        <rect x={720} y={30} width={240} height={110} rx={12} fill={t.fill.successSubtle} stroke={t.text.success} strokeDasharray="5 4" />
        <text x={840} y={56} textAnchor="middle" fill={t.text.success} fontSize={14} fontWeight={600} fontFamily={t.font.family}>Trust store (OS / browser / Java)</text>
        <text x={840} y={80} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>pre-installed root certificates</text>
        {k >= 3 && <text x={840} y={110} textAnchor="middle" fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>✔ Root CA matches</text>}
        {nodes.map((n, idx) => {
          const lit = (idx === 0 && k >= 0) || (idx === 1 && k >= 1) || (idx === 2 && k >= 2);
          return (
            <g key={idx}>
              <rect x={260} y={n.y - 30} width={300} height={64} rx={12} fill={lit ? t.fill.accentSubtle : t.fill.secondary} stroke={cat[idx]} strokeWidth={lit ? 3 : 1.5} style={{ transition: "all .4s" }} />
              <text x={410} y={n.y - 4} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>{n.label}</text>
              <text x={410} y={n.y + 18} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{n.sub}</text>
            </g>
          );
        })}
        <line x1={410} y1={270} x2={410} y2={214} stroke={k >= 1 ? t.text.accent : t.border.default} strokeWidth={3} />
        <line x1={410} y1={150} x2={410} y2={94} stroke={k >= 2 ? t.text.accent : t.border.default} strokeWidth={3} />
        <line x1={560} y1={60} x2={720} y2={85} stroke={k >= 3 ? t.text.success : t.border.default} strokeWidth={3} strokeDasharray="6 4" />
        <circle cx={k === 1 ? 410 : k === 2 ? 410 : k === 3 ? 700 : 410} cy={k === 0 ? 300 : k === 1 ? 240 : k === 2 ? 120 : k === 3 ? 82 : 60} r={9} fill={t.text.accent} style={{ transition: "all 1s ease" }} />
        <text x={60} y={360} fill={k === 4 ? t.text.success : t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>{`${k + 1}/5 · ${msgs[k]}`}</text>
      </svg>
    </div>
  );
}

function BreakChain() {
  const t = useGrokTheme();
  const [sc, setSc] = useState<string>("ok");
  const [s, setS] = useState(0);
  useEffect(() => { setS(0); const h = setInterval(() => setS(x => (x >= 7 ? 0 : x + 1)), 1000); return () => clearInterval(h); }, [sc]);
  const checks = ["Hostname matches a SAN entry", "Leaf is inside its validity dates", "Leaf signature verifies with the intermediate's key", "Intermediate signature verifies with the root's key", "Root is in the client's trust store"];
  const failAt: Record<string, number> = { ok: -1, name: 0, expired: 1, missing: 2, untrusted: 4 };
  const why: Record<string, string> = {
    ok: "Every check passes: the connection is trusted.",
    name: "Name mismatch: the certificate is fine, but not for this hostname.",
    expired: "Expired: notAfter is in the past. The signature is valid but the certificate no longer is.",
    missing: "Intermediate not sent: the client cannot link the leaf to a root. Browsers may fetch it via AIA; Java and curl fail.",
    untrusted: "Unknown root: the chain is intact but its root is not in this client's trust store (a private CA that was never installed).",
  };
  const f = failAt[sc];
  const st = (i: number): string => (i >= s ? "wait" : f >= 0 && i > f ? "skip" : i === f ? "fail" : "pass");
  const col = (x: string): string => (x === "pass" ? t.text.success : x === "fail" ? t.text.danger : t.border.default);
  const boxes = [{ l: "Leaf: www.example.com", y: 250, ck: [0, 1] }, { l: sc === "missing" ? "Intermediate CA (NOT sent)" : "Intermediate CA", y: 140, ck: [2] }, { l: "Root CA", y: 30, ck: [3, 4] }];
  const boxState = (ck: number[]): string => { const a = ck.map(st); return a.includes("fail") ? "fail" : a.every(x => x === "pass") ? "pass" : "wait"; };
  const symbol = (x: string): string => (x === "pass" ? "✔" : x === "fail" ? "✘" : x === "skip" ? "–" : "…");
  return (
    <div>
      <Segmented options={[{ value: "ok", label: "Valid chain" }, { value: "name", label: "Wrong name" }, { value: "expired", label: "Expired" }, { value: "missing", label: "Missing intermediate" }, { value: "untrusted", label: "Unknown root" }]} value={sc} onChange={v => setSc(v)} />
      <svg viewBox="0 0 1000 340" width="100%" style={{ marginTop: 8 }}>
        {boxes.map((b, i) => {
          const bs = boxState(b.ck);
          return (
            <g key={i}>
              <rect x={40} y={b.y - 30} width={330} height={64} rx={12} fill={bs === "pass" ? t.fill.successSubtle : bs === "fail" ? t.fill.dangerSubtle : t.fill.secondary} stroke={col(bs)} strokeWidth={bs === "wait" ? 1.5 : 3} strokeDasharray={i === 1 && sc === "missing" ? "6 5" : undefined} />
              <text x={205} y={b.y + 8} textAnchor="middle" fill={t.text.primary} fontSize={16} fontWeight={600} fontFamily={t.font.family}>{b.l}</text>
              {i < 2 && <line x1={205} y1={b.y - 30} x2={205} y2={boxes[i + 1].y + 34} stroke={st(i + 2) === "pass" ? t.text.success : st(i + 2) === "fail" ? t.text.danger : t.border.default} strokeWidth={3} />}
            </g>
          );
        })}
        {checks.map((c, i) => {
          const x = st(i);
          return (
            <g key={i} opacity={x === "skip" ? 0.4 : 1}>
              <circle cx={440} cy={52 + i * 58} r={16} fill={x === "wait" ? t.fill.secondary : col(x)} stroke={col(x)} strokeWidth={2} />
              <text x={440} y={58 + i * 58} textAnchor="middle" fill={x === "wait" ? t.text.secondary : t.text.onColor} fontSize={16} fontWeight={700} fontFamily={t.font.family}>{symbol(x)}</text>
              <text x={470} y={58 + i * 58} fill={t.text.primary} fontSize={16} fontFamily={t.font.family}>{`${i + 1}. ${c}`}</text>
            </g>
          );
        })}
        <text x={40} y={332} fill={s >= 6 ? (f < 0 ? t.text.success : t.text.danger) : t.text.secondary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{s >= 6 ? why[sc] : "Validating…"}</text>
      </svg>
    </div>
  );
}

export default function PKIFoundations() {
  const [mode, setMode] = useState<"sign" | "encrypt">("sign");
  const signSteps: Step[] = [
    { from: "a", to: "a", label: "Hash the message", detail: "Alice runs the document through a hash (for example SHA-256) to get a short fingerprint." },
    { from: "a", to: "a", label: "Sign with PRIVATE key", detail: "Alice signs the hash with her private key. Only she has it, so only she can make this signature." },
    { from: "a", to: "b", label: "Send message + signature + certificate", detail: "The certificate carries Alice's public key and is vouched for by a CA." },
    { from: "b", to: "b", label: "Verify with Alice's PUBLIC key", detail: "Bob re-hashes the message and checks the signature with the public key. Match = it came from Alice and was not altered." },
  ];
  const encSteps: Step[] = [
    { from: "b", to: "a", label: "Bob gets Alice's certificate", detail: "Bob needs Alice's public key, which he takes from her certificate after validating it." },
    { from: "b", to: "b", label: "Encrypt with Alice's PUBLIC key", detail: "Anyone can encrypt to Alice. In practice a random symmetric (AES) key is encrypted, not the whole file." },
    { from: "b", to: "a", label: "Send ciphertext", detail: "An eavesdropper sees only scrambled bytes." },
    { from: "a", to: "a", label: "Decrypt with PRIVATE key", detail: "Only Alice's private key can unlock it. That's why private keys must never leave their protected home (HSM, key store)." },
  ];
  return (
    <Page title="CS 3 · Foundations: keys, CAs and the chain of trust" width="wide" summary="Public-key cryptography, what a Certificate Authority does, and how a client decides to trust a certificate — with animations.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "Signing vs encrypting (animated)" }, { label: "The chain of trust (animated validation)" }, { label: "Trust stores" }, { label: "Key algorithms you will see" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>Every party has a key pair: a <b>private key</b> kept secret and a <b>public key</b> shared freely. What the private key signs, anyone can check with the public key; what someone encrypts to the public key, only the private key can open. A <b>certificate</b> is a signed statement from a <b>Certificate Authority (CA)</b> saying “this public key belongs to this name.” <b>PKI</b> (Public Key Infrastructure) is all the people, policies, CAs, and systems that create, distribute, and revoke those statements.</Text>
        <Fold title="The three objects" hint="private key · public key · certificate">
        <Grid columns={3}>
          <Callout lead="Private key" tone="danger">Secret. Signs and decrypts. If it leaks, the certificate must be revoked.</Callout>
          <Callout lead="Public key" tone="info">Shared. Verifies signatures and encrypts. Lives inside the certificate.</Callout>
          <Callout lead="Certificate" tone="success">Public key + identity + validity dates, signed by a CA.</Callout>
        </Grid>
          <Fold title="How the math makes this work" level={2} hint="→ CS 1, 2">
            <Text>The key pair is linked by a one-way math problem: easy to compute forward, infeasible to reverse. For RSA it is factoring a huge number; for elliptic curves it is the discrete-log problem. Crypto basics (CS 1) and RSA vs ECC (CS 2) explain both with interactive demos.</Text>
            <Fold title="Edge case: quantum computers" level={3}>
              <Text>A large enough quantum computer could reverse both problems. That is why post-quantum algorithms (ML-KEM, ML-DSA) are being rolled out now — see CS 18.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Signing vs encrypting (animated)">
        <Segmented options={[{ value: "sign", label: "Signing (proves who)" }, { value: "encrypt", label: "Encrypting (keeps secret)" }]} value={mode} onChange={v => setMode(v as "sign" | "encrypt")} />
        <FlowPlayer key={mode} actors={[{ id: "a", label: "Alice", sub: "holds private key" }, { id: "b", label: "Bob", sub: "has Alice's cert" }]} steps={mode === "sign" ? signSteps : encSteps} height={330} />
      </Section>
      <Section heading="The chain of trust (animated validation)">
        <Text>Your browser trusts a site because a chain of signatures leads back to a root certificate it already has. Watch it walk up the chain.</Text>
        <ChainAnim />
        <Text>Now break it: pick a failure and watch where validation stops.</Text>
        <BreakChain />
        <Fold title="How it works" hint="root → intermediate → leaf">
        <Text>Servers almost never get certificates signed directly by a root. A <b>root CA</b> (kept offline, valid for many years) signs an <b>intermediate (issuing) CA</b>, which signs the <b>leaf</b> (end-entity) certificate. Clients walk up the chain until they reach a root they already trust.</Text>
          <Fold title="Edge case: the missing intermediate" level={2} hint="top outage cause">
        <Callout lead="Most common outage cause after expiry" tone="warning">The server forgets to send the intermediate certificate. Browsers sometimes cope (they cache or fetch it via AIA), but Java apps, curl and devices fail with “unable to get local issuer certificate.” Always deploy the full chain: leaf + intermediate(s), not the root.</Callout>
            <Fold title="Technical detail: what else is checked" level={3}>
              <BulletList items={["Signature on each link verifies with the issuer's public key.", "Validity dates (notBefore / notAfter) cover the current time.", "Hostname matches a SAN entry (CS 4).", "Basic Constraints CA:TRUE on issuers; path length limits respected.", "Key Usage / EKU allow this use (e.g. serverAuth).", "Revocation status where the client checks it (CS 12).", "Rules: RFC 5280 section 6 (path validation)."]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Trust stores">
        <Text>A trust store is the list of root certificates a system trusts. Each OS, browser and runtime has its own, which is why something can work in Chrome and fail in Java.</Text>
        <Fold title="Where trust stores live" hint="Windows, macOS, Linux, Java, Firefox, load balancers">
        <Table columns={["Where", "Trust store", "Notes"]} rows={[
          ["Windows", "Certificate store (certmgr / certlm)", "Trusted Root and Intermediate stores; pushed by Group Policy for internal CAs"],
          ["macOS / iOS", "Keychain", "System roots + admin-added roots"],
          ["Linux", "/etc/ssl/certs, ca-certificates bundle", "update-ca-certificates / update-ca-trust"],
          ["Java", "cacerts (JKS / PKCS12)", "Separate from the OS! A frequent source of “PKIX path building failed”"],
          ["Firefox", "NSS store (Mozilla root program)", "Own root list (Mozilla root program); since Firefox 120 it also trusts roots a user or admin added to the OS store"],
          ["Load balancers / appliances", "CA bundle objects", "e.g. a CA bundle object on a load balancer for back-end validation"],
        ]} />
        <Text>A <b>public</b> CA (DigiCert, Sectigo, Let's Encrypt…) is trusted because browser and OS vendors ship its root in their trust stores under strict rules (the CA/Browser Forum Baseline Requirements and each root program). A <b>private</b> CA (for example Microsoft ADCS) is trusted only by machines you configure to trust it. Separate industry PKIs like <b>X9 Financial PKI</b> are a third model: their own root, distributed on purpose to the participants.</Text>
        </Fold>
      </Section>
      <Section heading="Key algorithms you will see">
        <Text>RSA and elliptic-curve (ECDSA, Ed25519) keys run almost everything today; post-quantum algorithms are arriving.</Text>
        <Fold title="Algorithm table">
        <Table columns={["Algorithm", "Typical size", "Where"]} rows={[
          ["RSA", "2048 / 3072 / 4096-bit", "Most enterprise and legacy systems"],
          ["ECDSA (ECC)", "P-256 / P-384", "Modern TLS: smaller, faster. Signs only; it cannot encrypt"],
          ["Ed25519", "256-bit", "SSH keys; not allowed in publicly trusted TLS certificates"],
          ["Hashes", "SHA-256 / SHA-384", "Signatures; SHA-1 is retired"],
          ["ML-KEM / ML-DSA", "FIPS 203 / 204", "Post-quantum key exchange and signatures; hybrid ML-KEM already in browsers (CS 18)"],
        ]} />
        </Fold>
      </Section>
      <Section heading="Vocabulary" collapsible>
        <Steps steps={[
          { title: "CA", detail: "Issues and signs certificates." },
          { title: "RA (Registration Authority)", detail: "Checks the requester's identity before the CA issues." },
          { title: "Relying party", detail: "Whoever checks a certificate (browser, app, load balancer)." },
          { title: "Subscriber", detail: "The owner of the certificate and its private key." },
          { title: "CP / CPS", detail: "Certificate Policy (the rules) and Certification Practice Statement (how a CA follows them)." },
        ]} />
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "A certificate is just a CA's signed statement that a public key belongs to a name; the private key never leaves its owner.",
          "Clients trust a leaf because they can walk the chain up to a root already in their trust store.",
          "Most 'untrusted' errors that aren't expiry are a missing intermediate — always deploy the full chain.",
          "Java and appliances like load balancers keep their own trust stores, and Firefox ships its own root list, so a fix in Windows may not fix them.",
          "Public CAs are trusted because browsers ship their roots; an internal CA is trusted only where its root has been installed.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["PKI (Public Key Infrastructure)", "People, policies, CAs and systems that bind public keys to identities."],
          ["Private key", "Secret half of a key pair; signs and decrypts."],
          ["Public key", "Shared half; verifies signatures and encrypts. Lives in the certificate."],
          ["Certificate", "Public key + identity + validity, signed by a CA (X.509 format)."],
          ["CA (Certificate Authority)", "Entity that signs certificates."],
          ["Root CA", "Self-signed top of a hierarchy; kept offline; its cert sits in trust stores."],
          ["Intermediate / issuing CA", "CA signed by the root that issues end-entity certs."],
          ["Leaf / end-entity certificate", "The server, client or user certificate at the bottom of the chain."],
          ["Chain of trust", "Sequence of signatures from leaf to a trusted root."],
          ["Trust store / trust anchor", "Trust store: the set of root certificates a system trusts. Trust anchor: one trusted root in that set."],
          ["RA (Registration Authority)", "Verifies identity before the CA issues."],
          ["Relying party", "Whoever checks a certificate."],
          ["AIA fetching", "Client downloads a missing intermediate from the URL in the Authority Information Access extension."],
          ["HSM (Hardware Security Module)", "Tamper-resistant device that keeps private keys from ever leaving it."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 10 · Java and cryptography: JCA, JCE, keystores", href: P + "dca6975e-00cc-4853-a31a-17a309f9393a" },
          { title: "CS 4 · X.509 anatomy", href: P + "229c4be8-08f4-4357-b7af-204db137b3f9" },
          { title: "CS 1 · Crypto basics", href: P + "161d5edd-af3f-4590-bc8f-655b586696e2" },
          { title: "CS 2 · RSA vs ECC", href: P + "d6198664-219d-4314-8160-2aa48d20ccce" },
          { title: "CS 20 · Acronym glossary", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "RFC 5280 · X.509 certificate and CRL profile", site: "IETF", href: "https://www.rfc-editor.org/rfc/rfc5280" },
            { title: "Chrome Root Program policy", site: "Google", href: "https://googlechrome.github.io/chromerootprogram/" },
            { title: "Mozilla Root Store Policy", site: "Mozilla", href: "https://www.mozilla.org/en-US/about/governance/policies/security-group/certs/policy/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
