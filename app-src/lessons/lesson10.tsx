// Lesson 10. Ported from the Grok Page source (pki-java) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Callout, Table, Button, Segmented, BulletList, CodeBlock, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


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

function seg(ph: number, a: number, b: number): number { return Math.min(1, Math.max(0, (ph - a) / (b - a))); }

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

type Prov = { name: string; has: boolean; note: string };
const ORDERS: Record<string, { title: string; list: Prov[]; key: string }> = {
  jdk: { title: "Default JDK order", key: "The key is an ordinary Java object in memory (from a PKCS12 file).", list: [
    { name: "SUN", has: false, note: "digests, DSA, keystores: no AES cipher here" },
    { name: "SunRsaSign", has: false, note: "RSA signatures only" },
    { name: "SunEC", has: false, note: "elliptic-curve keys and signatures" },
    { name: "SunJSSE", has: false, note: "TLS" },
    { name: "SunJCE", has: true, note: "AES, ChaCha20, HMAC, DH: answers yes" },
  ] },
  hsm: { title: "HSM provider listed first", key: "The key stays inside the HSM; Java holds only a handle.", list: [
    { name: "SunPKCS11 (HSM)", has: true, note: "bridges to the HSM's PKCS#11 library: answers yes" },
    { name: "SUN", has: false, note: "not asked: an earlier provider already answered" },
    { name: "SunRsaSign", has: false, note: "not asked" },
    { name: "SunEC", has: false, note: "not asked" },
    { name: "SunJCE", has: true, note: "could have answered, but comes later" },
  ] },
  bc: { title: "Bouncy Castle added at position 2", key: "The key is an ordinary Java object; Bouncy Castle does the maths.", list: [
    { name: "SUN", has: false, note: "no AES cipher here" },
    { name: "Bouncy Castle (BC)", has: true, note: "third-party provider: answers yes" },
    { name: "SunRsaSign", has: false, note: "not asked" },
    { name: "SunEC", has: false, note: "not asked" },
    { name: "SunJCE", has: true, note: "could have answered, but comes later" },
  ] },
};

function ProviderLookup() {
  const t = useGrokTheme();
  const [mode, setMode] = useState("jdk");
  const [play, setPlay] = useState(true);
  const [ph, setPh] = usePhase(9000, play);
  const o = ORDERS[mode];
  const winner = o.list.findIndex(p => p.has);
  const cat = t.dataviz.categorical;
  const probe = seg(ph, 0.08, 0.7) * (winner + 0.999);
  const at = Math.min(winner, Math.floor(probe));
  const answered = ph >= 0.7;
  const back = seg(ph, 0.72, 0.9);
  const rowY = (k: number) => 70 + k * 62;
  let caption = "";
  if (ph < 0.08) caption = "1. The application asks for a service by name only: Cipher.getInstance(\"AES/GCM/NoPadding\").";
  else if (!answered) caption = `2. The framework asks the providers in their configured order. Now asking: ${o.list[at].name}.`;
  else if (ph < 0.9) caption = `3. ${o.list[winner].name} is the first provider that supports the request, so it supplies the Cipher object.`;
  else caption = `4. ${o.key}`;
  return (
    <div>
      <Segmented options={[{ value: "jdk", label: "Default JDK order" }, { value: "hsm", label: "HSM provider first" }, { value: "bc", label: "Bouncy Castle added" }]} value={mode} onChange={(v: string) => { setMode(v); setPh(0); }} />
      <svg viewBox="0 0 1000 400" width="100%" style={{ display: "block", marginTop: 8 }}>
        <rect x={30} y={140} width={230} height={110} rx={12} fill={t.fill.secondary} stroke={cat[0]} strokeWidth={2} />
        <text x={145} y={172} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Java application</text>
        <text x={145} y={196} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>Cipher.getInstance("AES/GCM/...")</text>
        <text x={145} y={226} textAnchor="middle" fill={answered && back > 0.95 ? t.text.success : t.text.tertiary} fontSize={13} fontFamily={t.font.family}>{answered && back > 0.95 ? `got a Cipher from ${o.list[winner].name}` : "waiting for a Cipher"}</text>
        <rect x={330} y={130} width={150} height={130} rx={12} fill="none" stroke={t.border.default} strokeWidth={1.5} strokeDasharray="5 5" />
        <text x={405} y={190} textAnchor="middle" fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>JCA framework</text>
        <text x={405} y={210} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>walks the provider list</text>
        <line x1={260} y1={195} x2={330} y2={195} stroke={t.text.secondary} strokeWidth={2} />
        <text x={560} y={40} fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>{`Provider list: ${o.title}`}</text>
        {o.list.map((p, k) => {
          const asked = !answered ? k <= at : k <= winner;
          const win = answered && k === winner;
          const stroke = win ? t.text.success : asked ? (k === at && !answered ? t.text.accent : t.border.strong) : t.border.default;
          return (
            <g key={p.name} opacity={asked || win ? 1 : 0.45}>
              <rect x={560} y={rowY(k)} width={410} height={50} rx={10} fill={t.fill.secondary} stroke={stroke} strokeWidth={win ? 3 : 1.5} />
              <text x={578} y={rowY(k) + 22} fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{`${k + 1}. ${p.name}`}</text>
              <text x={578} y={rowY(k) + 40} fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{asked && k < winner ? `no: ${p.note}` : p.note}</text>
            </g>
          );
        })}
        {!answered && ph >= 0.08 && <line x1={480} y1={195} x2={560} y2={rowY(at) + 25} stroke={t.text.accent} strokeWidth={2.5} />}
        {!answered && ph >= 0.08 && <circle cx={560} cy={rowY(at) + 25} r={7} fill={t.text.accent} />}
        {answered && <line x1={560} y1={rowY(winner) + 25} x2={560 - 80 * back} y2={rowY(winner) + 25 + (195 - rowY(winner) - 25) * back} stroke={t.text.success} strokeWidth={3} />}
      </svg>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Restart" onClick={() => { setPh(0); setPlay(true); }} />
      </div>
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{caption}</div>
    </div>
  );
}

function TrustDemo() {
  const t = useGrokTheme();
  const [fixed, setFixed] = useState(false);
  const [play, setPlay] = useState(true);
  const [ph, setPh] = usePhase(10000, play);
  const cat = t.dataviz.categorical;
  const send = seg(ph, 0.05, 0.3);
  const look = seg(ph, 0.35, 0.6);
  const verdict = ph >= 0.62;
  const ok = fixed;
  let caption = "";
  if (ph < 0.32) caption = "1. The server presents its certificate chain from its keystore: leaf plus intermediate, signed under a private root.";
  else if (ph < 0.62) caption = "2. The Java client looks for that root in its truststore (cacerts, or the file set by javax.net.ssl.trustStore).";
  else caption = ok ? "3. The private root is in the truststore, so the chain validates and the TLS connection continues." : "3. The root is not there, so Java stops with 'PKIX path building failed'. A browser on the same machine may still work, because it uses the operating system's trust store.";
  const roots = fixed ? ["Public root A", "Public root B", "Public root C", "Example Private Root"] : ["Public root A", "Public root B", "Public root C"];
  return (
    <div>
      <Segmented options={[{ value: "miss", label: "Private root missing" }, { value: "fix", label: "After keytool -importcert" }]} value={fixed ? "fix" : "miss"} onChange={(v: string) => { setFixed(v === "fix"); setPh(0); }} />
      <svg viewBox="0 0 1000 380" width="100%" style={{ display: "block", marginTop: 8 }}>
        <rect x={30} y={60} width={280} height={250} rx={12} fill={t.fill.secondary} stroke={cat[0]} strokeWidth={2} />
        <text x={170} y={88} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Server</text>
        <text x={170} y={108} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>keystore = its own identity</text>
        {["Private key (stays here)", "Leaf: api.example.com", "Intermediate: Example Issuing CA"].map((s, k) => (
          <g key={s}><rect x={55} y={130 + k * 52} width={230} height={40} rx={8} fill="none" stroke={k === 0 ? cat[1] : t.border.default} /><text x={170} y={155 + k * 52} textAnchor="middle" fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>{s}</text></g>
        ))}
        <rect x={690} y={60} width={280} height={250} rx={12} fill={t.fill.secondary} stroke={cat[2]} strokeWidth={2} />
        <text x={830} y={88} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Java client</text>
        <text x={830} y={108} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>truststore = roots it accepts</text>
        {roots.map((s, k) => {
          const hit = look >= 1 && fixed && k === 3;
          return <g key={s}><rect x={715} y={122 + k * 44} width={230} height={34} rx={8} fill="none" stroke={hit ? t.text.success : look > 0 && look < 1 && Math.floor(look * roots.length) === k ? t.text.accent : t.border.default} strokeWidth={hit ? 3 : 1.5} /><text x={830} y={144 + k * 44} textAnchor="middle" fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>{s}</text></g>;
        })}
        {send > 0 && <g transform={`translate(${310 + 330 * send - 60},175)`}><rect x={0} y={0} width={120} height={46} rx={8} fill={t.fill.accentSubtle} stroke={t.text.accent} /><text x={60} y={20} textAnchor="middle" fill={t.text.primary} fontSize={12} fontFamily={t.font.family}>leaf +</text><text x={60} y={36} textAnchor="middle" fill={t.text.primary} fontSize={12} fontFamily={t.font.family}>intermediate</text></g>}
        {verdict && <text x={500} y={345} textAnchor="middle" fill={ok ? t.text.success : t.text.danger} fontSize={18} fontWeight={600} fontFamily={t.font.family}>{ok ? "Chain builds to a trusted root: connection OK" : "PKIX path building failed"}</text>}
      </svg>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Restart" onClick={() => { setPh(0); setPlay(true); }} />
      </div>
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{caption}</div>
    </div>
  );
}

const RENEW_ACTORS: Actor[] = [
  { id: "op", label: "Operator / agent", sub: "runs keytool or automation" },
  { id: "ks", label: "Server keystore", sub: "PKCS12 file" },
  { id: "ca", label: "Certificate authority", sub: "private or public" },
  { id: "app", label: "Java application", sub: "serves TLS" },
];
const RENEW_STEPS: Step[] = [
  { from: "op", to: "ks", label: "keytool -genkeypair (or keep the existing key)", detail: "A new key pair is created inside the keystore. Rotating the key at renewal is good practice; the private key never leaves the file or the HSM." },
  { from: "ks", to: "op", label: "keytool -certreq produces a CSR", detail: "The certificate signing request carries the public key and the requested names, signed with the private key to prove possession." },
  { from: "op", to: "ca", label: "Submit the CSR", detail: "By hand, through a lifecycle tool, or automatically with a protocol such as ACME or EST (PKI 13)." },
  { from: "ca", to: "op", label: "CA returns the certificate and chain", detail: "The reply should include the issuing CA certificate, so the server can send the full chain." },
  { from: "op", to: "ks", label: "keytool -importcert the reply under the same alias", detail: "The new chain replaces the old one only if its public key matches the key stored under that alias." },
  { from: "op", to: "app", label: "Reload or restart the application", detail: "Many Java servers read the keystore only at start-up. Skipping this step is a classic cause of 'we renewed it but the old certificate is still served'." },
  { from: "app", to: "app", label: "Verify what is actually served", detail: "Check the live certificate's dates and chain from a client, not just the file on disk." },
];

const P = "#/page/";

export default function JavaCryptoPage() {
  return (
    <Page title="PKI 10 · Java and cryptography: JCA, JCE, keystores" width="wide" summary="How Java applications do cryptography and hold certificates: the JCA/JCE framework, providers (including HSM providers), engine classes, PKCS12 and JKS keystores, keytool, and why Java's own truststore (cacerts) causes so many certificate outages. Covers JDK 9 and later. Facts checked 5 Dec 2026 against Oracle's JDK 21 documentation.">
      <TableOfContents items={[
        { label: "In plain English" }, { label: "How the framework is organised (animated)" }, { label: "JCA and JCE: where the names come from" },
        { label: "Keystores and truststores (animated)" }, { label: "Renewing a certificate in a Java keystore (animated)" },
        { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>Java does not ship one big crypto library. It ships a plug-in framework called the JCA (Java Cryptography Architecture). Your code says "give me AES" or "give me an RSA signer", and the framework finds a provider that can do it.</Text>
        <BulletList items={[
          "JCE (Java Cryptography Extension) is the encryption part: ciphers, key agreement and MACs. It began as a separate download because of old US export rules; since JDK 1.4 it is built in, and Oracle treats it as part of the JCA.",
          "A provider does the actual maths. One provider can even pass the work to an HSM, so the private key never leaves the hardware (PKI 9).",
          "Java keeps its own files for keys and certificates: a keystore for its own identity and a truststore (usually cacerts) for the roots it trusts.",
          "That separate truststore is why a site can work in a browser and fail in a Java app. Fixing trust in Windows does not fix it in Java.",
        ]} />
        <Fold title="Why a certificate manager cares" hint="the short version">
          <BulletList items={[
            "Renewed certificates have to reach the keystore the Java app actually reads, and the app usually has to reload it.",
            "Private roots and intermediates have to be added to the truststore every Java client uses.",
            "Keystore format, password and alias mistakes cause outages that look like certificate problems.",
          ]} />
          <Fold title="Edge case: one machine, many Javas" level={2}>
            <Text>A server can have several Java runtimes installed, each with its own cacerts file. Fixing one does not fix the others; check which runtime the application really uses.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="How the framework is organised (animated)">
        <Text>The application names the job and the algorithm. The framework walks the provider list in order and the first provider that supports the request does the work. Switch the provider order to see who answers.</Text>
        <ProviderLookup />
        <Fold title="Engine classes: the verbs" hint="one Java class per kind of job">
          <Table columns={["Engine class", "Job"]} rows={[
            ["MessageDigest", "Hash data (for example SHA-256)"],
            ["Signature", "Sign data and verify signatures"],
            ["Cipher", "Encrypt and decrypt (symmetric, asymmetric, password-based)"],
            ["Mac", "Keyed integrity check, such as HMAC"],
            ["KeyPairGenerator", "Create a new public and private key pair"],
            ["KeyGenerator", "Create a new symmetric key"],
            ["KeyFactory", "Convert keys to and from encoded forms"],
            ["KeyStore", "Hold keys and certificates"],
            ["SecureRandom", "Strong random numbers"],
            ["CertificateFactory", "Parse X.509 certificates and CRLs"],
            ["CertPathValidator", "Check a certificate chain"],
          ]} />
          <Fold title="How it works" level={2}>
            <BulletList items={[
              "Code calls a static factory, for example `MessageDigest.getInstance(\"SHA-256\")`, naming the algorithm as a string.",
              "Each engine class has a matching service provider interface (SPI). Providers implement the SPI; that is the plug-in socket.",
              "Because the algorithm is a string, an application can switch algorithms through configuration, which helps crypto agility (PKI 19).",
            ]} />
            <Fold title="Edge case: pinning a provider" level={3}>
              <Text>A second argument names the provider, for example `Signature.getInstance("SHA256withRSA", "SunPKCS11-Example")`. Do this when a key lives in an HSM, because that key object only works with its own provider. Oracle advises against naming a provider unless you know it will be installed.</Text>
            </Fold>
          </Fold>
        </Fold>
        <Fold title="Providers: who does the work" hint="SunJCE, SunPKCS11, Bouncy Castle, HSM vendors">
          <Table columns={["Provider", "What it supplies"]} rows={[
            ["SUN, SunRsaSign, SunEC", "Digests, signatures, key generation, keystores, elliptic curves"],
            ["SunJCE", "The JCE reference provider: AES, ChaCha20-Poly1305, Diffie-Hellman, HMAC, password-based encryption"],
            ["SunJSSE", "TLS (the JSSE part of the platform)"],
            ["SunPKCS11", "A bridge from normal Java calls to a PKCS#11 library, for HSMs and smart cards"],
            ["SunMSCAPI", "Windows only: keys and certificates in the Windows certificate store"],
            ["Bouncy Castle", "Third-party open-source provider; also FIPS-certified editions; covers CMS, CMP, TSP, TLS, OpenPGP and NIST post-quantum algorithms"],
            ["HSM vendor providers", "Vendor-supplied JCA/JCE providers for their own devices"],
          ]} />
          <Text>Providers are listed in order in the JDK's `java.security` file (`security.provider.1`, `security.provider.2` and so on). Earlier wins.</Text>
          <Fold title="Technical detail: SunPKCS11 and HSMs" level={2}>
            <BulletList items={[
              "SunPKCS11 contains no cryptography of its own. It loads the HSM vendor's PKCS#11 library and runs the same session, login and sign calls PKI 9 animates.",
              "The application code does not change: it still uses Signature or Cipher. Only the provider configuration and the keystore type (`PKCS11`) change.",
              "The Java key object is a handle. The private key stays inside the device.",
            ]} />
            <Fold title="Edge case: algorithm support" level={3}>
              <Text>What Java can ask for is limited by the provider and by the HSM itself. Older HSM firmware or older Java keystores may not support every elliptic curve or newer algorithm, so test before switching templates (PKI 2).</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="JCA and JCE: where the names come from">
        <Text>JCA is the whole framework: providers, engine classes, keystores and certificates. JCE is the encryption extension that uses the same architecture.</Text>
        <Fold title="Timeline" hint="JDK 1.2 to JDK 9">
          <Table columns={["Release", "What changed"]} rows={[
            ["JDK 1.2 and 1.3", "JCE was a separate optional download because of US export rules at the time"],
            ["JDK 1.4", "Rules relaxed: JCE and JSSE were bundled into the JDK"],
            ["JDK 9", "PKCS12 became the default keystore type, and the default crypto strength became unlimited"],
          ]} />
          <Fold title="Edge case: crypto strength policy" level={2}>
            <BulletList items={[
              "Before JDK 9, Oracle's default was 'strong but limited' (for example AES keys capped at 128 bits) unless a separate unlimited-strength policy bundle was installed.",
              "From JDK 9 the policy files ship with the JDK and the `crypto.policy` security property defaults to `unlimited`, so no extra download is needed.",
              "Administrators can still choose `limited` or a custom policy directory in `java.security`.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="Keystores and truststores (animated)">
        <Text>Two files, two jobs. The server's keystore holds its own private key and certificate chain. The client's truststore holds the roots it accepts. Toggle the missing root to see the classic Java failure and its fix.</Text>
        <TrustDemo />
        <Table columns={["Keystore type", "Notes"]} rows={[
          ["PKCS12", "Default and recommended type since JDK 9; an open standard other tools also read"],
          ["JKS", "The older Java-only format, still found in older applications"],
          ["JCEKS", "Another Java-only format that can also hold secret keys"],
          ["PKCS11", "Not a file: a view onto keys in an HSM or smart card"],
        ]} />
        <Fold title="keytool: the Swiss-army utility" hint="ships with the JDK">
          <Table columns={["Command", "What it does"]} rows={[
            ["-genkeypair", "Create a key pair (with a self-signed placeholder certificate)"],
            ["-certreq", "Create a CSR for a key in the keystore"],
            ["-importcert", "Add a trusted certificate, or install a CA reply on a key entry"],
            ["-exportcert / -printcert", "Export or display a certificate"],
            ["-list", "List entries; add -v for details"],
            ["-importkeystore", "Copy entries between keystores, for example JKS to PKCS12"],
            ["-storepasswd / -keypasswd", "Change the keystore or key password"],
          ]} />
          <CodeBlock>{"keytool -list -cacerts\nkeytool -importcert -alias example-private-root -file example-root.pem -keystore app-truststore.p12\nkeytool -importkeystore -srckeystore old.jks -destkeystore new.p12 -deststoretype PKCS12"}</CodeBlock>
          <Fold title="Technical detail: cacerts" level={2}>
            <BulletList items={[
              "cacerts is the JDK's default list of trusted root CAs, kept under `<java-home>/lib/security`.",
              "Its initial password is the well-known `changeit`; Oracle tells administrators to change it and tighten the file's permissions.",
              "For TLS, Java uses the file named by `javax.net.ssl.trustStore` if set; otherwise `jssecacerts` if it exists; otherwise `cacerts`.",
            ]} />
            <Fold title="Edge case: JDK upgrades and 'it worked yesterday'" level={3}>
              <Text>A new JDK or container image usually brings a fresh cacerts file, so private roots added by hand to the old one disappear. Keep private roots in an application truststore, or add them in the image build, instead of editing cacerts by hand.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Renewing a certificate in a Java keystore (animated)">
        <FlowPlayer mid="jrenew" actors={RENEW_ACTORS} steps={RENEW_STEPS} height={400} />
        <Fold title="Four failure patterns" hint="what breaks in real life">
          <Table columns={["Symptom", "Usual cause"]} rows={[
            ["PKIX path building failed", "The private root, or an intermediate, is missing from the truststore Java uses"],
            ["Old certificate still served after renewal", "New chain imported, but the application was not reloaded, or a different keystore file was updated"],
            ["Clients fail but browsers work", "The server does not send the intermediate; browsers sometimes cope, Java clients fail (PKI 3)"],
            ["Keystore will not open", "Wrong password, wrong type after a JKS to PKCS12 conversion, or the wrong alias"],
          ]} />
          <Fold title="How automation fits" level={2}>
            <Text>Lifecycle tools and ACME clients deploy to Java keystores through connectors or scripts (PKI 13). Each deployment needs three answers: which file, which password and alias, and how the application reloads.</Text>
            <Fold title="Edge case: post-quantum" level={3}>
              <Text>New algorithms reach Java through providers and newer JDKs; Bouncy Castle already includes NIST post-quantum algorithms. An application only gets them if its JDK or provider version supports them (PKI 18).</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "Java asks a provider to do the maths; with an HSM provider the key stays in the HSM.",
          "JCE is part of JCA now; together they are Java's crypto plug-in system.",
          "PKCS12 is the keystore format to use; JKS is the old one.",
          "Java has its own truststore, so fix trust in Java as well as in the operating system.",
          "After a renewal, import the reply under the same alias and reload the app.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["JCA", "Java Cryptography Architecture: Java's framework of crypto APIs and pluggable providers."],
          ["JCE", "Java Cryptography Extension: the encryption part of the JCA, bundled since JDK 1.4."],
          ["Provider", "A package that implements crypto services; the framework asks providers in order."],
          ["Engine class", "A Java class for one kind of crypto job, such as Cipher, Signature or KeyStore."],
          ["SunJCE", "The JDK's reference JCE provider (AES, ChaCha20-Poly1305, HMAC, DH)."],
          ["SunPKCS11", "JDK provider that lets Java use keys in an HSM or smart card through PKCS#11."],
          ["Bouncy Castle", "Open-source third-party crypto library with a JCA provider."],
          ["Keystore", "File (or device view) holding your private keys and certificate chains."],
          ["Truststore", "File holding the root certificates you trust."],
          ["cacerts", "The JDK's default truststore, separate from the operating system's."],
          ["keytool", "JDK command-line tool for keys, CSRs, certificates and keystores."],
          ["PKCS12", "Open keystore format; Java's default since JDK 9."],
          ["JKS", "Older Java-only keystore format."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "PKI 9 · HSMs: where private keys live", href: P + "f13d6a24-614e-40a2-a38a-6d17c2ccce7e" },
          { title: "PKI 3 · Foundations: trust stores and the chain of trust", href: P + "3d5093db-9667-4a35-a4ae-a71329939582" },
          { title: "PKI 11 · The certificate lifecycle", href: P + "c33f1323-3477-41d7-a469-6e0323e16934" },
          { title: "PKI 13 · Automation, ACME, CLM platforms and load balancers", href: P + "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
          { title: "PKI 19 · Crypto agility and inventory", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
          { title: "PKI 20 · Acronym glossary A–Z", href: P + "997ccecb-b03d-4556-ba00-075a8c7fa96f" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "Java Cryptography Architecture (JCA) Reference Guide, JDK 21", site: "Oracle", href: "https://docs.oracle.com/en/java/javase/21/security/java-cryptography-architecture-jca-reference-guide.html" },
            { title: "JDK Providers Documentation, JDK 21", site: "Oracle", href: "https://docs.oracle.com/en/java/javase/21/security/oracle-providers.html" },
            { title: "The keytool command, JDK 21", site: "Oracle", href: "https://docs.oracle.com/en/java/javase/21/docs/specs/man/keytool.html" },
            { title: "JSSE Reference Guide, JDK 21", site: "Oracle", href: "https://docs.oracle.com/en/java/javase/21/security/java-secure-socket-extension-jsse-reference-guide.html" },
            { title: "About Bouncy Castle", site: "Bouncy Castle", href: "https://www.bouncycastle.org/about/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
