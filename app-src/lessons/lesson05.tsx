// Lesson 5. Ported from the Grok Page source (pki04) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Grid, Button, Segmented, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
import type { ReactNode, KeyboardEvent } from "../kit";


const P = "#/page/";

type Actor = { id: string; label: string; sub?: string };
type Step = { from: string; to: string; label: string; detail: string; extra?: boolean };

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
      setP(prev => { const n = prev + dt / 1600; if (n >= 1.35) { setI(x => (x + 1) % steps.length); return 0; } return n; });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [playing, steps.length]);
  const W = 1000; const top = 20; const boxH = 54; const rowGap = (height - top - boxH - 30) / Math.max(steps.length, 1);
  const xs = actors.map((_, k) => 150 + k * ((W - 300) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical;
  const cur = steps[i]; const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
        {actors.map((a, k) => (
          <g key={a.id}>
            <line x1={xs[k]} x2={xs[k]} y1={top + boxH} y2={height - 10} stroke={t.border.default} strokeDasharray="4 5" />
            <rect x={xs[k] - 90} y={top} width={180} height={boxH} rx={10} fill={t.fill.secondary} stroke={cat[k % cat.length]} strokeWidth={2} />
            <text x={xs[k]} y={top + (a.sub ? 24 : 32)} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{a.label}</text>
            {a.sub && <text x={xs[k]} y={top + 42} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>{a.sub}</text>}
          </g>
        ))}
        {steps.map((s, k) => {
          if (k > i) return null;
          const y = top + boxH + 24 + k * rowGap; const x1 = xOf(s.from), x2 = xOf(s.to); const self = x1 === x2; const active = k === i;
          const xe = active ? x1 + (x2 - x1) * prog : x2;
          const col = active ? t.text.accent : s.extra ? t.text.warning : t.text.secondary;
          return (
            <g key={k} opacity={active ? 1 : 0.6}>
              {self ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#ah)" /> : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? "url(#ah)" : undefined} />}
              {active && !self && prog < 1 && <circle cx={xe} cy={y} r={8} fill={s.extra ? t.text.warning : t.text.accent} />}
              <text x={self ? (x1 > W / 2 ? x1 - 12 : x1 + 50) : (x1 + x2) / 2} y={y - 7} textAnchor={self ? (x1 > W / 2 ? "end" : "start") : "middle"} fill={s.extra ? t.text.warning : active ? t.text.primary : t.text.secondary} fontSize={13} fontWeight={active || s.extra ? 600 : 400} fontFamily={t.font.family}>{`${k + 1}. ${s.label}${s.extra ? "  (mTLS)" : ""}`}</text>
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
      <StableCaption index={i} style={{ background: cur.extra ? t.fill.warningSubtle : t.fill.accentSubtle }} items={steps.map(s => <><b>{s.label}.</b> {s.detail}</>)} />
    </div>
  );
}

const TLS12: Step[] = [
  { from: "c", to: "s", label: "ClientHello (cipher suites like ECDHE-RSA-AES256-GCM-SHA384)", detail: "A TLS 1.2 cipher suite bundles four choices: key exchange, authentication, cipher and hash." },
  { from: "s", to: "c", label: "ServerHello + Certificate (in the clear)", detail: "Anyone on the path can read the server certificate." },
  { from: "s", to: "c", label: "ServerKeyExchange (signed ECDHE share) + HelloDone", detail: "Or, with old RSA key transport, nothing here — and no forward secrecy." },
  { from: "c", to: "s", label: "ClientKeyExchange + ChangeCipherSpec + Finished", detail: "Second round trip." },
  { from: "s", to: "c", label: "ChangeCipherSpec + Finished", detail: "Two full round trips before application data." },
  { from: "c", to: "s", label: "Encrypted application data", detail: "TLS 1.2 still allows CBC ciphers, RSA key transport and SHA-1 in some places unless you turn them off." },
];
const TLS13: Step[] = [
  { from: "c", to: "s", label: "ClientHello + key_share (e.g. X25519MLKEM768)", detail: "The client guesses the group and sends its key share immediately. Suites are just TLS_AES_256_GCM_SHA384 etc.; key exchange and signature are negotiated separately." },
  { from: "s", to: "c", label: "ServerHello + key_share", detail: "Both sides now have the shared secret; everything after this is encrypted." },
  { from: "s", to: "c", label: "{Certificate, CertificateVerify, Finished} encrypted", detail: "The certificate is hidden from passive observers. CertificateVerify is the RSA-PSS / ECDSA signature proving key ownership." },
  { from: "c", to: "s", label: "{Finished} + application data", detail: "One round trip. Forward secrecy is mandatory; RSA key transport, CBC, RC4, static DH and compression are gone." },
];

export default function Handshakes() {
  const [tlsv, setTlsv] = useState<"12" | "13">("13");
  const [mode, setMode] = useState<"tls" | "mtls" | "pq">("tls");
  const base: Step[] = mode === "pq" ? [
    { from: "c", to: "s", label: "ClientHello + hybrid key share", detail: "Client sends an X25519MLKEM768 key share: a classical X25519 public key plus an ML-KEM-768 encapsulation key (about 1.2 KB in total). On by default in Chrome 131+ and Firefox 132+." },
    { from: "s", to: "c", label: "ServerHello + X25519 share + ML-KEM ciphertext", detail: "Server answers with its X25519 share and an ML-KEM ciphertext. Both secrets are combined, so the session stays safe if EITHER algorithm holds. Certificates are unchanged (still RSA/ECDSA)." },
  ] : [
    { from: "c", to: "s", label: "ClientHello", detail: "Client offers TLS versions, cipher suites, a key share, and SNI (the hostname it wants, so the server picks the right cert)." },
    { from: "s", to: "c", label: "ServerHello + key share", detail: "Server picks the version/cipher and sends its key share. Both sides can now derive session keys (ECDHE); the rest is encrypted." },
  ];
  const req: Step = { from: "s", to: "c", label: "CertificateRequest", detail: "mTLS only: the server asks the client for a certificate and lists which CAs it accepts.", extra: true };
  const mid: Step[] = [
    { from: "s", to: "c", label: "Server Certificate (leaf + intermediates)", detail: "The server sends its certificate chain." },
    { from: "s", to: "c", label: "CertificateVerify + Finished", detail: "Server signs the handshake with its PRIVATE key, proving it owns the cert, not just a copy." },
    { from: "c", to: "c", label: "Client validates server cert", detail: "Chain to a trusted root, hostname in SAN, dates, EKU serverAuth, revocation. Fail = connection error." },
  ];
  const client: Step[] = [
    { from: "c", to: "s", label: "Client Certificate", detail: "mTLS: the client sends its own cert chain (EKU clientAuth).", extra: true },
    { from: "c", to: "s", label: "Client CertificateVerify", detail: "mTLS: client signs with its private key to prove possession.", extra: true },
    { from: "s", to: "s", label: "Server validates client cert", detail: "mTLS: server checks the chain against ITS trust store (often a private CA or X9 root), dates, revocation, maybe allowed subject names.", extra: true },
  ];
  const end: Step[] = [
    { from: "c", to: "s", label: "Client Finished", detail: "Handshake done." },
    { from: "c", to: "s", label: "Encrypted application data", detail: "HTTP, API calls, MQ messages… now flow encrypted with symmetric keys (AES/ChaCha20)." },
  ];
  const steps = mode !== "mtls" ? [...base, ...mid, ...end] : [...base, req, ...mid, ...client, ...end];
  return (
    <Page title="CS 5 · TLS and mTLS handshakes" width="wide" summary="Watch a TLS 1.3 handshake message by message, then switch on mutual TLS or post-quantum hybrid key exchange. Facts checked 4 Dec 2026.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "Animated handshake" }, { label: "TLS vs mTLS" }, { label: "TLS 1.2 vs TLS 1.3" }, { label: "Troubleshooting toolbox" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>TLS (Transport Layer Security) is what puts the padlock on HTTPS. In a few messages, the client and server agree on a fresh secret key and the server proves its identity with its certificate. In mutual TLS (mTLS) the client also shows a certificate, so both sides know who they're talking to.</Text>
      </Section>
      <Section heading="Animated handshake">
        <Segmented options={[{ value: "tls", label: "TLS (server auth only)" }, { value: "mtls", label: "mTLS (both sides)" }, { value: "pq", label: "TLS + post-quantum hybrid" }]} value={mode} onChange={v => setMode(v as "tls" | "mtls" | "pq")} />
        <FlowPlayer key={mode} actors={[{ id: "c", label: "Client", sub: "browser / app / bank" }, { id: "s", label: "Server", sub: "web / API / load balancer" }]} steps={steps} height={mode !== "mtls" ? 420 : 560} />
        <Fold title="How it works" hint="TLS 1.2 vs 1.3">
          <Text>Simplified TLS 1.3. In TLS 1.2 the certificates travel unencrypted and there are more round trips, but the certificate checks are the same. The TLS 1.2 vs TLS 1.3 section below compares them step by step; CS 1 animates the key exchange itself.</Text>
          <Fold title="Technical detail: post-quantum key exchange" level={2} hint="→ CS 18">
            <BulletList items={["Hybrid group X25519MLKEM768 (codepoint 0x11EC) is standardized for TLS 1.3 and on by default in major browsers and OpenSSL 3.5+.", "It protects against harvest-now-decrypt-later: traffic recorded today can't be decrypted by a future quantum computer.", "It does NOT make certificates quantum-safe; authentication still uses RSA/ECDSA until post-quantum certificates or Merkle Tree Certificates arrive (CS 21)."]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={["The larger ClientHello (over ~1.2 KB) can split across packets and break old middleboxes or load balancers that expect one packet.", "TLS 1.2-only endpoints can't use hybrid groups at all — another reason to move to TLS 1.3."]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>
      <Section heading="TLS vs mTLS">
        <Text>Plain TLS proves the server's identity. mTLS adds a client certificate — common for service-to-service and bank links — and public CAs are removing client authentication from public TLS certificates.</Text>
        <Fold title="Comparison table and the clientAuth change">
        <Table columns={["", "TLS", "mTLS"]} rows={[
          ["Who proves identity", "Server only", "Server AND client"],
          ["Typical use", "Websites, public APIs", "Service-to-service, B2B/bank links, zero trust, IoT"],
          ["Client cert issuer", "—", "Private CA (ADCS), X9 Financial PKI, or a dedicated client-auth PKI"],
          ["Common failure", "Expired/mismatched server cert, missing intermediate", "Client cert not trusted, wrong EKU, server trust store missing the CA"],
        ]} />
        <Callout lead="Big change for mTLS" tone="warning">Public CAs are removing the clientAuth EKU from public TLS certificates. Chrome's root program requires public TLS leaf certs issued on or after 15 March 2027 to be serverAuth only. DigiCert stopped including clientAuth by default on 1 Oct 2025 and removes it fully on 1 Mar 2027; Google Trust Services rejects clientAuth requests since April 2026. mTLS client certs must move to private or dedicated PKIs — one reason the financial sector uses X9 Financial PKI.</Callout>
          <Fold title="Also: Let's Encrypt" level={2}>
            <Text>Let's Encrypt retired its temporary 'tlsclient' profile on 8 July 2026, so it no longer issues certificates with the clientAuth EKU.</Text>
          </Fold>
        </Fold>
      </Section>
      <Section heading="TLS 1.2 vs TLS 1.3">
        <Text>TLS 1.3 is faster, always forward-secret, hides the certificate, and is the only version with post-quantum hybrid key exchange. Compare them step by step.</Text>
        <Segmented options={[{ value: "12", label: "TLS 1.2" }, { value: "13", label: "TLS 1.3" }]} value={tlsv} onChange={x => setTlsv(x as "12" | "13")} />
        <FlowPlayer key={tlsv} actors={[{ id: "c", label: "Client", sub: "browser / app" }, { id: "s", label: "Server", sub: "web / API / load balancer" }]} steps={tlsv === "12" ? TLS12 : TLS13} height={tlsv === "12" ? 430 : 330} />
        <Fold title="How it works" hint="side-by-side">
          <Table columns={["", "TLS 1.2 (RFC 5246)", "TLS 1.3 (RFC 8446)"]} rows={[
            ["Round trips", "2-RTT", "1-RTT (optional 0-RTT resumption)"],
            ["Key exchange", "RSA transport, static DH, DHE, ECDHE", "(EC)DHE or hybrid PQ only"],
            ["Forward secrecy", "Optional", "Always"],
            ["Ciphers", "CBC, RC4, GCM…", "AEAD only: AES-GCM, ChaCha20-Poly1305"],
            ["Server certificate", "Sent in the clear", "Encrypted"],
            ["Post-quantum hybrid (X25519MLKEM768)", "Not available", "Standardized (RFC 10024) and on by default in major browsers"],
          ]} />
          <Fold title="Policy and deadlines" level={2}>
            <BulletList items={[
              "NSA's December 2026 advisory: move TLS services to TLS 1.3 with approved profiles; where 1.3 isn't possible, use TLS 1.2 with CNSA 1.0 settings.",
              "NIST IR 8547 (final, Oct 2026) notes US agencies must support TLS 1.3 no later than 2 January 2030.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "0-RTT data can be replayed; only use it for idempotent requests.",
                "Middleboxes that rely on reading the certificate or on RSA key transport break with TLS 1.3.",
                "On load balancers, TLS 1.3 and PQ groups depend on the product version and its TLS profile settings — check the vendor's release notes before promising it.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>
      <Section heading="Troubleshooting toolbox">
        <Text>Two commands answer most handshake questions: what chain does the server send, and does my client certificate work?</Text>
        <Fold title="Commands">
        <Grid columns={2}>
          <Callout lead="See the server chain" tone="info"><span style={{ fontFamily: "monospace" }}>openssl s_client -connect host:443 -servername host -showcerts</span></Callout>
          <Callout lead="Test mTLS" tone="info"><span style={{ fontFamily: "monospace" }}>curl --cert client.pem --key client.key --cacert ca.pem https://api.example</span></Callout>
        </Grid>
        <Text>Test whether a server accepts the hybrid group: <span style={{ fontFamily: "monospace" }}>openssl s_client -connect host:443 -groups X25519MLKEM768</span> (OpenSSL 3.5+), or Chrome DevTools → Security tab.</Text>
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "In TLS the server proves who it is; in mTLS the client presents a certificate too.",
          "From 15 March 2027, public TLS certs under Chrome's program are serverAuth-only, so mTLS client certs need a private or dedicated PKI.",
          "Browsers already use hybrid X25519MLKEM768 key exchange, which protects traffic against future quantum decryption; certificates are a separate problem.",
          "Most handshake failures are trust-store gaps, a missing intermediate, or the wrong EKU — s_client shows which.",
          "TLS 1.3 encrypts the certificate and needs one round trip; it's also the only version that gets post-quantum key exchange.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["TLS (Transport Layer Security)", "Protocol that encrypts and authenticates connections; 1.3 is current (RFC 8446)."],
          ["mTLS (mutual TLS)", "TLS where the client also authenticates with a certificate."],
          ["Cipher suite", "The named set of algorithms a connection uses. A TLS 1.2 suite names key exchange, authentication, cipher and hash together; a TLS 1.3 suite names only the cipher and hash, and the key-exchange group and signature algorithm are agreed separately."],
          ["ClientHello / ServerHello", "First two handshake messages: offers and choices."],
          ["SNI (Server Name Indication)", "Hostname the client asks for, so the server picks the right cert."],
          ["Key share", "Ephemeral public value used to derive the session key."],
          ["ECDHE", "Elliptic Curve Diffie–Hellman Ephemeral key exchange; gives forward secrecy."],
          ["CertificateVerify", "Signature over the handshake proving possession of the private key."],
          ["CertificateRequest", "Server's request for a client cert (mTLS)."],
          ["clientAuth / serverAuth", "EKU values allowing client or server authentication."],
          ["X25519MLKEM768", "Hybrid classical + post-quantum TLS key-exchange group."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 1 · Crypto basics (key exchange, forward secrecy)", href: P + "161d5edd-af3f-4590-bc8f-655b586696e2" },
          { title: "CS 2 · RSA vs ECC", href: P + "d6198664-219d-4314-8160-2aa48d20ccce" },
          { title: "CS 18 · Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "CS 12 · Revocation", href: P + "c2cbc185-7971-4660-ae74-69acf8ba66a5" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "RFC 8446 · TLS 1.3", site: "IETF", href: "https://www.rfc-editor.org/rfc/rfc8446" },
            { title: "Chrome Root Program policy", site: "Google", href: "https://googlechrome.github.io/chromerootprogram/" },
            { title: "Sunsetting clientAuth EKU", site: "DigiCert", href: "https://knowledge.digicert.com/alerts/sunsetting-client-authentication-eku-from-digicert-public-tls-certificates" },
            { title: "Post-quantum is still safe (Dec 2026)", site: "Cloudflare", href: "https://blog.cloudflare.com/pq-is-still-safe/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
