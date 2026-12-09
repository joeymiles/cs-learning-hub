// Lesson 16. Ported from the Grok Page source (pki07) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Grid, Button, Segmented, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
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
        <defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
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
              {self ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#ah)" /> : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? "url(#ah)" : undefined} />}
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

const KEY: Step[] = [
  { from: "u", to: "u", label: "ssh-keygen -t ed25519", detail: "Creates ~/.ssh/id_ed25519 (private, protect with a passphrase) and id_ed25519.pub (public)." },
  { from: "u", to: "s", label: "Admin copies .pub into authorized_keys", detail: "ssh-copy-id or config management appends the public key to ~/.ssh/authorized_keys on EVERY server. This is where sprawl starts." },
  { from: "u", to: "s", label: "Connect: ssh user@server", detail: "Key exchange sets up an encrypted channel. Since OpenSSH 10.0 the default is hybrid post-quantum mlkem768x25519-sha256." },
  { from: "s", to: "u", label: "Server presents its HOST key", detail: "First time: “Are you sure you want to continue connecting?” The host key arrives during key exchange, not after it. Accepting stores it in ~/.ssh/known_hosts (trust on first use)." },
  { from: "u", to: "s", label: "Client signs a challenge with private key", detail: "Proves it holds the key matching an authorized_keys line." },
  { from: "s", to: "s", label: "Server checks authorized_keys", detail: "Match = logged in. The key never expires unless someone removes the line." },
];
const CERT: Step[] = [
  { from: "s", to: "s", label: "Server trusts the SSH user CA", detail: "sshd_config: TrustedUserCAKeys /etc/ssh/user_ca.pub — one line instead of hundreds of keys." },
  { from: "u", to: "ca", label: "User authenticates to the SSH CA (SSO/MFA)", detail: "Through a tool like HashiCorp Vault, Teleport, Smallstep or a CLM platform." },
  { from: "ca", to: "u", label: "CA signs user key → short-lived cert", detail: "ssh-keygen -s user_ca -I alice -n deploy -V +8h id_ed25519.pub. Includes principals (allowed usernames) and expiry." },
  { from: "u", to: "s", label: "Connect with the certificate", detail: "Client presents id_ed25519-cert.pub." },
  { from: "s", to: "s", label: "Check CA signature, principal, expiry and KRL", detail: "No authorized_keys needed. The server also refuses any certificate named in its KRL, its list of revoked keys (CS 17 shows one being blocked). In 8 hours the cert is useless: access disappears by itself." },
  { from: "ca", to: "s", label: "Host certs too (optional)", detail: "The CA also signs host keys; clients trust @cert-authority in known_hosts and the TOFU prompt goes away." },
];

const HOST: Step[] = [
  { from: "ca", to: "s", label: "CA signs the server's host key", detail: "An admin (once, or automatically at provisioning) runs ssh-keygen -s host_ca -I web01 -h -n web01.example.com ssh_host_ed25519_key.pub. The result is a host certificate listing the hostnames it is valid for." },
  { from: "s", to: "s", label: "Server is told to present it", detail: "sshd_config: HostCertificate /etc/ssh/ssh_host_ed25519_key-cert.pub. Restart sshd." },
  { from: "u", to: "s", label: "Client connects", detail: "Normal key exchange begins." },
  { from: "s", to: "u", label: "Server presents host key + host certificate", detail: "Instead of just a bare key the client has never seen, it gets a signed certificate." },
  { from: "u", to: "u", label: "Client checks its trust line", detail: "known_hosts contains one line: @cert-authority *.example.com ssh-ed25519 AAAA… (the host CA's public key)." },
  { from: "u", to: "u", label: "Signature, name and dates verified", detail: "CA signature valid, hostname matches a principal, certificate not expired: no 'Are you sure?' prompt, and a swapped or impersonated server is rejected." },
  { from: "u", to: "s", label: "Now the user logs in", detail: "Then the user authenticates with a key or a user certificate, as in the other two flows." },
];

export default function SSH() {
  const [m, setM] = useState<"key" | "cert" | "host">("key");
  return (
    <Page title="CS 16 · SSH keys and SSH certificates" width="wide" summary="How SSH key login works, why keys sprawl, and how SSH certificate authorities with short-lived certs fix it. For lifecycle, rotation, KRLs and post-quantum SSH, go deeper on CS 17.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "Animated login" }, { label: "Files to know" }, { label: "Key sprawl: why it matters" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>SSH (Secure Shell) is how admins and scripts log in to servers remotely. Instead of a password, you hold a private key and the server keeps a list of public keys it accepts. It's simple and strong — but those keys never expire, so they pile up. SSH certificates fix that by letting a central signing key issue logins that expire in hours.</Text>
      </Section>
      <Section heading="Animated login">
        <Segmented options={[{ value: "key", label: "Plain SSH keys" }, { value: "cert", label: "User certificates (CA)" }, { value: "host", label: "Host certificates (no TOFU)" }]} value={m} onChange={v => setM(v as "key" | "cert" | "host")} />
        <FlowPlayer key={m} actors={m === "key" ? [{ id: "u", label: "User / script", sub: "holds private key" }, { id: "s", label: "Server", sub: "authorized_keys" }] : m === "cert" ? [{ id: "u", label: "User / script", sub: "holds private key" }, { id: "ca", label: "SSH CA", sub: "signs keys" }, { id: "s", label: "Server", sub: "trusts the CA" }] : [{ id: "ca", label: "SSH host CA", sub: "signs host keys" }, { id: "s", label: "Server", sub: "has a host certificate" }, { id: "u", label: "Client", sub: "trusts the host CA" }]} steps={m === "key" ? KEY : m === "cert" ? CERT : HOST} height={m === "host" ? 460 : 420} />
        <Callout lead="Not the same as X.509" tone="info">OpenSSH certificates are a simpler OpenSSH-specific format, not X.509. There is no chain and no CRL distribution point; revocation uses a KRL/RevokedKeys file, which is why short lifetimes matter.</Callout>
        <Fold title="Go deeper" hint="→ CS 17">
          <Text>CS 17 animates the full key lifecycle, a safe rotation, sprawl discovery and blocking a certificate with a KRL before it expires, and covers key types and OpenSSH's post-quantum timeline.</Text>
        </Fold>
      </Section>
      <Section heading="Files to know">
        <Text>Four files do most of the work: your private key, the server's authorized_keys, your known_hosts, and sshd_config.</Text>
        <Fold title="File table">
        <Table columns={["File", "Side", "Holds"]} rows={[
          ["~/.ssh/id_ed25519, id_rsa", "Client", "Private key (chmod 600)"],
          ["~/.ssh/*.pub", "Client", "Public key"],
          ["~/.ssh/authorized_keys", "Server", "Public keys allowed to log in as that user"],
          ["~/.ssh/known_hosts", "Client", "Host keys of servers already trusted"],
          ["/etc/ssh/ssh_host_*_key", "Server", "The server's own host key pair"],
          ["/etc/ssh/sshd_config", "Server", "TrustedUserCAKeys, AuthorizedKeysFile, RevokedKeys"],
        ]} />
        </Fold>
      </Section>
      <Section heading="Key sprawl: why it matters">
        <Text>Because plain keys never expire and are easy to copy, most organizations have far more SSH keys than people, many with no known owner.</Text>
        <Fold title="Why and what to do">
        <Grid columns={3}>
          <Callout lead="Never expire" tone="danger">A plain key in authorized_keys works forever, even after the person leaves.</Callout>
          <Callout lead="Unknown count" tone="warning">Large companies often have many more SSH keys than employees, copied across servers with no owner.</Callout>
          <Callout lead="Shared and unprotected" tone="warning">Service-account keys without passphrases, pasted into scripts and CI jobs.</Callout>
        </Grid>
        <Text>The fix is the same as for certificates: find every key, give each one an owner, remove the keys nobody owns, and move to short-lived SSH certificates. CS 17 shows sprawl building up, how discovery finds the keys, and which kinds of tool do the work.</Text>
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "Plain SSH keys never expire, so access lasts until someone deletes the authorized_keys line.",
          "An SSH CA lets servers trust one signing key instead of hundreds of user keys, and certs can expire in hours.",
          "OpenSSH certificates aren't X.509 — no chain, no CRL URL; revocation is a KRL file you distribute.",
          "Host certificates remove the trust-on-first-use prompt and the habit of clicking through host-key warnings.",
          "OpenSSH already defaults to hybrid post-quantum key exchange, so the bigger SSH risk is key sprawl.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["SSH (Secure Shell)", "Encrypted remote login and file-transfer protocol."],
          ["authorized_keys", "Server file of public keys allowed to log in as a user."],
          ["known_hosts", "Client file of trusted server host keys."],
          ["Host key", "Server's own key pair proving its identity."],
          ["TOFU (trust on first use)", "Accepting a host key the first time you connect."],
          ["SSH certificate", "OpenSSH-format signed key with principals and expiry (not X.509)."],
          ["Principal", "Username a user certificate is valid for."],
          ["TrustedUserCAKeys", "sshd setting naming the CA keys it trusts."],
          ["KRL (Key Revocation List)", "OpenSSH revocation file (RevokedKeys)."],
          ["Key sprawl", "Uncontrolled spread of SSH keys with no owner or inventory."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 17 · SSH key lifecycle deep dive", href: P + "5fce62ca-c66d-42e4-99b7-25fe29e9e662" },
          { title: "CS 2 · RSA vs ECC (Ed25519)", href: P + "d6198664-219d-4314-8160-2aa48d20ccce" },
          { title: "CS 18 · Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "ssh-keygen manual · CERTIFICATES", site: "OpenBSD", href: "https://man.openbsd.org/ssh-keygen#CERTIFICATES" },
            { title: "sshd_config manual", site: "OpenBSD", href: "https://man.openbsd.org/sshd_config" },
            { title: "OpenSSH post-quantum", site: "OpenSSH", href: "https://www.openssh.org/pq.html" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
