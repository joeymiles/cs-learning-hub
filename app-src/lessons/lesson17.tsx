// Lesson 17. Ported from the Grok Page source (pki16) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Button, Segmented, BulletList, CodeBlock, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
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
  const xs = actors.map((_, k) => 120 + k * ((W - 240) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical; const cur = steps[i]; const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs><marker id="ah16" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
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
              {self ? <path d={`M${x1},${y - 8} q60,8 0,16`} fill="none" stroke={col} strokeWidth={2} markerEnd="url(#ah16)" /> : <line x1={x1} y1={y} x2={xe} y2={y} stroke={col} strokeWidth={active ? 2.5 : 1.5} markerEnd={!active || prog >= 1 ? "url(#ah16)" : undefined} />}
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

const STAGES = [
  { n: "Generate", d: "ssh-keygen on the client (or in a token/HSM). Ed25519 by default. Passphrase or hardware-backed for people." },
  { n: "Distribute", d: "Public key into authorized_keys on each server (or: a CA signs it into a certificate). Record owner and purpose." },
  { n: "Use", d: "Logins, scripts, CI jobs, file transfers. Log every use with the key fingerprint." },
  { n: "Rotate", d: "New key, overlap, switch, remove the old line everywhere. Certificates rotate themselves by expiring." },
  { n: "Revoke", d: "Compromise or departure: remove from authorized_keys everywhere, or add to the KRL / RevokedKeys file." },
  { n: "Retire", d: "Delete private key copies, remove from inventory, prove no server still trusts it." },
];

function Loop() {
  const t = useGrokTheme();
  const [a, setA] = useState(0);
  const [play, setPlay] = useState(true);
  useEffect(() => {
    if (!play) return;
    let raf = 0; let last = performance.now();
    const tick = (now: number) => { setA(x => (x + Math.max(0, now - last) / 12000) % 1); last = now; raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [play]);
  const cx = 500, cy = 250, R = 180; const N = STAGES.length;
  const idx = Math.floor(a * N) % N;
  const ang = (k: number) => -Math.PI / 2 + (k / N) * Math.PI * 2;
  const dotA = -Math.PI / 2 + a * Math.PI * 2;
  const cat = t.dataviz.categorical;
  return (
    <div>
      <svg viewBox="0 0 1000 500" width="100%">
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={t.border.default} strokeWidth={10} />
        <path d={`M ${cx} ${cy - R} A ${R} ${R} 0 ${a > 0.5 ? 1 : 0} 1 ${cx + R * Math.cos(dotA)} ${cy + R * Math.sin(dotA)}`} fill="none" stroke={t.text.accent} strokeWidth={10} strokeLinecap="round" opacity={0.6} />
        {STAGES.map((s, k) => {
          const x = cx + R * Math.cos(ang(k)), y = cy + R * Math.sin(ang(k));
          const on = k === idx;
          const lx = cx + (R + 75) * Math.cos(ang(k)), ly = cy + (R + 45) * Math.sin(ang(k));
          return (
            <g key={k} style={{ cursor: "pointer" }} onClick={() => { setPlay(false); setA((k + 0.5) / N); }}>
              <circle cx={x} cy={y} r={on ? 26 : 18} fill={on ? cat[k % cat.length] : t.bg.elevated} stroke={cat[k % cat.length]} strokeWidth={3} />
              <text x={x} y={y + 5} textAnchor="middle" fill={on ? t.text.onColor : t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{k + 1}</text>
              <text x={lx} y={ly + 5} textAnchor="middle" fill={on ? t.text.primary : t.text.secondary} fontSize={on ? 16 : 14} fontWeight={on ? 600 : 400} fontFamily={t.font.family}>{s.n}</text>
            </g>
          );
        })}
        <circle cx={cx + R * Math.cos(dotA)} cy={cy + R * Math.sin(dotA)} r={9} fill={t.text.accent} />
        <foreignObject x={cx - 130} y={cy - 75} width={260} height={150}>
          <div style={{ fontFamily: t.font.family, textAlign: "center", color: t.text.primary }}>
            <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 6 }}>{STAGES[idx].n}</div>
            <div style={{ fontSize: 13, lineHeight: "18px", color: t.text.secondary }}>{STAGES[idx].d}</div>
          </div>
        </foreignObject>
      </svg>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Next stage" onClick={() => { setPlay(false); setA(((idx + 1) % N + 0.5) / N); }} />
      </div>
    </div>
  );
}

function Sprawl() {
  const t = useGrokTheme();
  const [ph, setPh] = useState(0);
  useEffect(() => { let raf = 0; let last = performance.now(); const tick = (n: number) => { setPh(v => (v + Math.max(0, n - last) / 14000) % 1); last = n; raf = requestAnimationFrame(tick); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); }, []);
  const servers = Array.from({ length: 18 }).map((_, i) => ({ x: 330 + (i % 6) * 110, y: 70 + Math.floor(i / 6) * 110 }));
  const keys = [
    { name: "ops team key", owner: true, y: 60, targets: [0, 1, 2, 6, 7] },
    { name: "deploy bot", owner: true, y: 130, targets: [3, 4, 9, 10, 15] },
    { name: "ex-contractor", owner: false, y: 200, targets: [2, 5, 8, 11, 14, 17] },
    { name: "copied CI key", owner: false, y: 270, targets: [12, 13, 16, 1, 9] },
    { name: "vendor support", owner: false, y: 340, targets: [6, 15, 17] },
  ];
  const spread = Math.min(1, ph / 0.4);
  const scan = ph > 0.45 ? Math.min(1, (ph - 0.45) / 0.25) : 0;
  const fix = ph > 0.75 ? Math.min(1, (ph - 0.75) / 0.15) : 0;
  const stage = ph < 0.45 ? "Years of copy-paste: keys land on more and more servers…" : ph < 0.75 ? "Discovery scan reads every authorized_keys file and matches fingerprints to owners…" : "Remediation: orphaned keys (no owner) are removed; owned keys move to short-lived certificates.";
  return (
    <svg viewBox="0 0 1000 420" width="100%">
      {keys.map((k, ki) => k.targets.map((s, si) => {
        const showAt = (ki * 5 + si) / 30;
        if (spread < showAt) return null;
        const removed = !k.owner && fix > 0;
        const sv = servers[s];
        return <line key={`${ki}-${si}`} x1={190} y1={k.y} x2={sv.x} y2={sv.y} stroke={scan > (sv.x - 330) / 560 && !k.owner ? t.text.danger : t.dataviz.categorical[ki % 3]} strokeWidth={1.5} opacity={removed ? 1 - fix : 0.7} />;
      }))}
      {keys.map((k, ki) => {
        const flagged = scan > 0.99 && !k.owner;
        return (
          <g key={ki} opacity={!k.owner && fix > 0 ? 1 - fix * 0.7 : 1}>
            <rect x={20} y={k.y - 20} width={170} height={40} rx={8} fill={flagged ? t.fill.dangerSubtle : t.fill.secondary} stroke={flagged ? t.text.danger : t.dataviz.categorical[ki % 3]} strokeWidth={2} />
            <text x={105} y={k.y + 5} textAnchor="middle" fill={t.text.primary} fontSize={13} fontFamily={t.font.family}>{k.name}</text>
            {scan > 0.99 && <text x={105} y={k.y + 33} textAnchor="middle" fill={k.owner ? t.text.success : t.text.danger} fontSize={11} fontWeight={600} fontFamily={t.font.family}>{k.owner ? "owner found" : "orphaned"}</text>}
          </g>
        );
      })}
      {servers.map((s, i) => (
        <g key={i}>
          <rect x={s.x - 28} y={s.y - 18} width={56} height={36} rx={6} fill={t.bg.elevated} stroke={t.border.strong} />
          <text x={s.x} y={s.y + 5} textAnchor="middle" fill={t.text.secondary} fontSize={11} fontFamily={t.font.family}>{`srv${i + 1}`}</text>
        </g>
      ))}
      {scan > 0 && scan < 1 && <line x1={300 + scan * 620} y1={30} x2={300 + scan * 620} y2={360} stroke={t.text.accent} strokeWidth={3} opacity={0.7} />}
      <text x={20} y={405} fill={t.text.primary} fontSize={15} fontFamily={t.font.family}>{stage}</text>
    </svg>
  );
}

const ROTATE: Step[] = [
  { from: "u", to: "u", label: "Generate the new key pair", detail: "ssh-keygen -t ed25519 -C \"svc-backup 2026-12\" -f new_key. Comment with owner/purpose and date." },
  { from: "u", to: "s", label: "Add the NEW public key alongside the old one", detail: "Overlap period: both lines exist in authorized_keys on every target, pushed by config management or the CLM/PAM tool." },
  { from: "u", to: "s", label: "Test login with the new key", detail: "ssh -i new_key host true — on every target, from every place the key is used (scripts, CI, schedulers)." },
  { from: "u", to: "u", label: "Switch all callers to the new key", detail: "Update the script, vault entry or CI secret. Keep the change auditable." },
  { from: "u", to: "s", label: "Remove the OLD public key everywhere", detail: "The step most often skipped — and the reason sprawl grows." },
  { from: "i", to: "s", label: "Verify: old key fails, inventory updated", detail: "Re-scan authorized_keys; the old fingerprint must appear nowhere. Destroy old private key copies." },
];

// CS 16 animates how a certificate is issued and checked. This flow starts where that one ends.
const REVOKE: Step[] = [
  { from: "u", to: "s", label: "A normal login with a certificate", detail: "The user holds an 8-hour certificate from the SSH CA (CS 16 shows how it is issued). The CA wrote a serial number, 1042, and a key ID, alice@example, into it. The server checks the CA's signature, the principal and the expiry time." },
  { from: "s", to: "s", label: "The server also checks its KRL", detail: "sshd_config: RevokedKeys /etc/ssh/revoked.krl. A KRL (Key Revocation List) names keys and certificates the server must refuse, even when everything else about them is valid." },
  { from: "u", to: "i", label: "Something goes wrong before expiry", detail: "A laptop is stolen, or a person leaves at noon, and the certificate still has hours to run. The team that runs the SSH CA is told." },
  { from: "i", to: "i", label: "Add the certificate to the KRL", detail: "ssh-keygen -k -u -f /etc/ssh/revoked.krl -s ca.pub serials.txt. The list can name a certificate by its serial number or its key ID." },
  { from: "i", to: "s", label: "Push the updated KRL to every server", detail: "An X.509 certificate names a place to download its CRL; an SSH certificate does not, so config management copies the file out. A server that has not received it still accepts the certificate." },
  { from: "u", to: "s", label: "The next login is refused", detail: "Signature, principal and expiry still pass, but the serial is on the list, so sshd refuses it. Because certificates last hours, this is a rare emergency step: on most days expiry ends access by itself." },
];

const P = "#/page/";

export default function SSHLifecycle() {
  const [m, setM] = useState<"rotate" | "revoke">("rotate");
  return (
    <Page title="CS 17 · SSH key lifecycle deep dive" width="wide" summary="Going deeper than CS 16: how SSH keys are born, spread, rotated, revoked and retired; why they sprawl; how discovery, SSH CAs, KRLs and bastions fix it; key types; and OpenSSH's post-quantum defaults. Facts checked 4 Dec 2026.">
      <TableOfContents items={[
        { label: "In plain English" }, { label: "The SSH key lifecycle" }, { label: "Key sprawl and orphaned keys" }, { label: "Rotation, revocation and SSH certificates" },
        { label: "Key types: Ed25519, ECDSA, RSA and hardware keys" }, { label: "Post-quantum SSH" }, { label: "Bastions and access paths" },
        { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>An SSH key is a login credential that never expires on its own. Once its public half is in a server's authorized_keys file, it works until someone removes that line. Over years, keys get copied to many servers, people leave, and nobody remembers which keys are still live. Managing the SSH key lifecycle means knowing every key, who owns it, where it's trusted, and removing it on time.</Text>
        <Text>CS 16 shows how an SSH login works. This page is about running thousands of keys safely.</Text>
      </Section>

      <Section heading="The SSH key lifecycle">
        <Text>Six stages, same idea as the certificate lifecycle on CS 11. Click any stage.</Text>
        <Loop />
        <Fold title="How it works" hint="what good looks like at each stage">
          <Table columns={["Stage", "Good practice", "Common failure"]} rows={[
            ["Generate", "Ed25519 (or hardware-backed -sk keys); passphrase for humans; keys for services generated where they run", "Keys generated on a laptop and emailed; no passphrase; 1024-bit RSA"],
            ["Distribute", "Config management or a PAM/CLM tool writes authorized_keys; or use certificates instead", "Manual ssh-copy-id with no record"],
            ["Use", "Log fingerprint per login; restrict with from=, command=, no-port-forwarding options", "Shared root keys; one key for every server"],
            ["Rotate", "Scheduled (e.g. yearly for service keys), overlap then remove", "New key added, old key never removed"],
            ["Revoke", "Remove everywhere within hours; KRL for certs", "Person leaves, key stays live for years"],
            ["Retire", "Delete private copies, update inventory, re-scan", "Old private keys in backups and old laptops"],
          ]} />
          <Fold title="Technical detail" level={2} hint="authorized_keys options">
            <CodeBlock>{`# one line in ~/.ssh/authorized_keys, locked down
from="10.20.0.0/16",command="/usr/local/bin/backup-only",no-port-forwarding,no-agent-forwarding,no-pty ssh-ed25519 AAAAC3Nza... svc-backup 2026-12

# sshd_config: move keys out of home directories so users can't add their own
AuthorizedKeysFile /etc/ssh/authorized_keys/%u`}</CodeBlock>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "AuthorizedKeysCommand lets sshd fetch keys from a central directory at login time — powerful, but the lookup service becomes critical infrastructure.",
                "Root's authorized_keys and service accounts are the highest-risk files; scan them first.",
                "Host keys have a lifecycle too: rebuilt servers with new host keys trigger 'REMOTE HOST IDENTIFICATION HAS CHANGED' and train users to click through warnings. Host certificates fix this.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Key sprawl and orphaned keys">
        <Text>Sprawl is what happens when keys are copied freely and never removed. Orphaned keys are ones nobody owns anymore — the classic ex-employee or old-vendor backdoor. Watch it build up, get discovered and cleaned up.</Text>
        <Sprawl />
        <Fold title="How it works" hint="discovery">
          <BulletList items={[
            "Discovery scans every server's authorized_keys (and AuthorizedKeysFile locations), collects public-key fingerprints, and maps which keys reach which accounts.",
            "Client-side discovery finds private keys on jump hosts, CI runners and laptops, so you can see who can reach what (the trust relationships).",
            "Match fingerprints to owners (HR, CMDB, vault records). No owner → orphaned → disable, then remove.",
            "Tool categories: CLM platforms with SSH modules, privileged access management (PAM) suites, SSH CA products, and configuration-management scripts. Pick by integration with your directory and ticketing, not brand.",
          ]} />
          <Fold title="Technical detail" level={2} hint="fingerprints">
            <CodeBlock>{`ssh-keygen -lf ~/.ssh/authorized_keys          # list SHA256 fingerprints of each line
ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub  # host key fingerprint
grep -c . ~/.ssh/authorized_keys                 # how many keys can log in as this user`}</CodeBlock>
            <Fold title="Why it matters" level={3}>
              <Text>NIST IR 7966 (on managing SSH access) warns that organizations often have far more SSH keys than staff, many granting privileged or automated access, with no record of who created them. Unmanaged keys bypass the identity controls everyone else goes through.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Rotation, revocation and SSH certificates">
        <Text>Two ways to keep keys fresh: rotate plain keys on a schedule, or switch to an SSH certificate authority that issues certificates lasting hours, so expiry does the rotation for you. CS 16 animates how such a certificate is issued and checked. Here, watch a safe rotation, then see how a certificate is blocked before it runs out.</Text>
        <Segmented options={[{ value: "rotate", label: "Rotate a plain key" }, { value: "revoke", label: "Block a certificate (KRL)" }]} value={m} onChange={v => setM(v as "rotate" | "revoke")} />
        <FlowPlayer key={m} actors={m === "rotate" ? [{ id: "u", label: "Key owner / automation", sub: "holds private key" }, { id: "s", label: "Target servers", sub: "authorized_keys" }, { id: "i", label: "Inventory / scanner", sub: "CLM or PAM" }] : [{ id: "u", label: "User or service", sub: "holds private key" }, { id: "i", label: "SSH CA", sub: "signs keys" }, { id: "s", label: "Servers", sub: "TrustedUserCAKeys" }]} steps={m === "rotate" ? ROTATE : REVOKE} height={430} />
        <Fold title="How it works" hint="certificates, principals, KRLs">
          <CodeBlock>{`# CA signs a user key: key ID, principals, 8-hour validity, serial
ssh-keygen -s user_ca -I alice@example -n alice,deploy -V +8h -z 1042 id_ed25519.pub

# CA signs a HOST key so clients stop getting trust-on-first-use prompts
ssh-keygen -s host_ca -h -I web01 -n web01.example.com -V +52w ssh_host_ed25519_key.pub

# client known_hosts: trust any host cert from this CA for the domain
@cert-authority *.example.com ssh-ed25519 AAAAC3Nza...

# server sshd_config
TrustedUserCAKeys /etc/ssh/user_ca.pub
AuthorizedPrincipalsFile /etc/ssh/principals/%u
RevokedKeys /etc/ssh/revoked.krl

# inspect a certificate
ssh-keygen -Lf id_ed25519-cert.pub`}</CodeBlock>
          <Fold title="Technical detail" level={2} hint="KRLs">
            <BulletList items={[
              "A KRL (Key Revocation List) is OpenSSH's compact binary revocation file. It can revoke plain keys, certificates by serial number or key ID, or ranges of serials.",
              "Unlike X.509 CRLs there's no distribution point: you push the file to servers (config management). sshd refuses everything listed.",
              "Short certificate lifetimes make KRLs a rare emergency tool rather than a daily one.",
              "Since OpenSSH 10.1, ssh-agent removes certificates shortly after they expire.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "The SSH CA private key is now the most valuable secret: keep it in an HSM or a hardened signing service, and plan CA key rotation (trust both old and new CA during the change).",
                "Principals must map tightly to accounts; a cert with principal 'root' is a root login everywhere that CA is trusted.",
                "Not everything speaks OpenSSH certificates (some appliances, older SFTP servers, network gear); keep a managed plain-key path for them.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Key types: Ed25519, ECDSA, RSA and hardware keys">
        <Text>Ed25519 is the modern default: small, fast, safe to implement. RSA is still everywhere for compatibility. Hardware-backed "-sk" keys keep the private key on a security key so it can't be copied.</Text>
        <Table columns={["Type", "ssh-keygen -t", "Notes"]} rows={[
          ["Ed25519", "ed25519", "Default since OpenSSH 9.5 (2023). 32-byte public key."],
          ["ECDSA", "ecdsa (-b 256/384/521)", "NIST curves; needs good randomness per signature."],
          ["RSA", "rsa (-b 3072 default)", "Use rsa-sha2-256/512 signatures; legacy 'ssh-rsa' (SHA-1) disabled by default since OpenSSH 8.8."],
          ["FIDO2 security key", "ed25519-sk / ecdsa-sk", "Private key never leaves the token; touch (and optionally PIN) required."],
          ["DSA", "—", "Removed entirely in OpenSSH 10.0 (April 2025)."],
          ["Hybrid PQ signature (ML-DSA-44 + Ed25519)", "mldsa44-ed25519", "Experimental in 10.4; enabled as ssh-mldsa44-ed25519 in 10.6 (Oct 2026)."],
        ]} />
        <Fold title="Edge cases">
          <BulletList items={[
            "Old appliances may only accept RSA keys with ssh-rsa (SHA-1) signatures; isolate them and track them as exceptions.",
            "Changing key type doesn't change the lifecycle problem: a never-expiring Ed25519 key in authorized_keys is just as orphan-prone as an RSA one.",
          ]} />
        </Fold>
      </Section>

      <Section heading="Post-quantum SSH">
        <Text>OpenSSH already protects key exchange against harvest-now-decrypt-later: hybrid post-quantum key agreement has been the default since 2022, and since OpenSSH 10.0 the default is mlkem768x25519-sha256. Login keys and host keys are still classical; hybrid post-quantum signatures arrived in late 2026.</Text>
        <Table columns={["OpenSSH version", "Date", "Post-quantum change"]} rows={[
          ["9.0", "Apr 2022", "sntrup761x25519-sha512 hybrid key exchange on by default"],
          ["9.9", "19 Sep 2024", "Adds mlkem768x25519-sha256"],
          ["10.0", "9 Apr 2025", "mlkem768x25519-sha256 becomes the default; finite-field DH removed from sshd defaults; DSA removed"],
          ["10.1", "2025", "Client warns when a connection uses non-post-quantum key exchange (WarnWeakCrypto); experimental XMSS removed"],
          ["10.4", "Jul 2026", "Experimental hybrid ML-DSA-44 + Ed25519 signatures"],
          ["10.6", "6 Oct 2026", "Hybrid ssh-mldsa44-ed25519 signature algorithm enabled; sshd also logs non-PQ key exchange"],
          ["10.6p2", "5 Nov 2026", "Latest release when checked"],
        ]} />
        <Fold title="How to check a connection">
          <CodeBlock>{`ssh -v host 2>&1 | grep -i "kex: algorithm"     # expect mlkem768x25519-sha256
ssh -Q kex                                        # list key-exchange algorithms your client supports
ssh -G host | grep -i kexalgorithms               # what your config will offer`}</CodeBlock>
          <Fold title="Edge cases" level={2}>
            <BulletList items={[
              "If you see the WarnWeakCrypto banner, the SERVER is too old or has KexAlgorithms pinned; fix the server rather than silencing the warning.",
              "National-security systems under CNSA 2.0 expect ML-KEM-1024, a larger parameter set than the ML-KEM-768 hybrid OpenSSH defaults to; check the CNSA profile for SSH before assuming compliance.",
              "Network gear and commercial SSH stacks lag OpenSSH; inventory them separately.",
            ]} />
          </Fold>
        </Fold>
      </Section>

      <Section heading="Bastions and access paths">
        <Text>A bastion (jump host) is the single front door to a network segment. Users SSH to the bastion, then on to targets, so access is logged and controlled in one place instead of keys being trusted on every server from everywhere.</Text>
        <Fold title="How it works">
          <CodeBlock>{`# client ~/.ssh/config
Host prod-*
  ProxyJump bastion.example.com
  User alice`}</CodeBlock>
          <BulletList items={[
            "ProxyJump (-J) tunnels through the bastion without copying private keys onto it.",
            "Avoid agent forwarding (-A) to shared hosts: anyone with root there can use your agent while you're connected.",
            "Pair bastions with short-lived certificates and session recording for privileged access.",
          ]} />
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "SSH keys don't expire, so the main risk is orphaned keys — the fix is discovery, owners on every key, and removal on departure.",
          "Moving to an SSH CA with short-lived certificates turns rotation into expiry: access ends in hours, not whenever someone remembers.",
          "Rotation isn't done until the old public key is gone from every authorized_keys file and a re-scan proves it.",
          "OpenSSH has defaulted to hybrid ML-KEM key exchange since 10.0, so the harvest-now risk is mostly older servers and network gear.",
          "The SSH CA key becomes the most sensitive SSH asset; it belongs in an HSM with a rotation plan.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["authorized_keys", "Server-side file listing public keys allowed to log in as a user."],
          ["known_hosts", "Client-side file of trusted server host keys (trust on first use)."],
          ["Host key", "The server's own key pair proving its identity to clients."],
          ["Key sprawl", "Uncontrolled spread of SSH keys across servers with no inventory."],
          ["Orphaned key", "A key still trusted somewhere whose owner is gone or unknown."],
          ["Fingerprint", "SHA256 hash of a public key used to identify it (ssh-keygen -l)."],
          ["SSH CA", "A signing key that issues OpenSSH certificates; servers trust the CA instead of each key."],
          ["Principal", "Username(s) a user certificate is valid for."],
          ["TrustedUserCAKeys", "sshd_config setting naming CA keys whose user certs are accepted."],
          ["@cert-authority", "known_hosts marker trusting host certificates from a CA."],
          ["KRL", "Key Revocation List: OpenSSH's compact file revoking keys/certs (RevokedKeys)."],
          ["Bastion / ProxyJump", "Controlled jump host; ProxyJump tunnels through it without copying keys."],
          ["Ed25519", "Default OpenSSH key type since 9.5; small and fast."],
          ["-sk keys", "FIDO2 hardware-backed SSH keys (ed25519-sk, ecdsa-sk)."],
          ["mlkem768x25519-sha256", "OpenSSH's default hybrid post-quantum key exchange since 10.0."],
          ["WarnWeakCrypto", "OpenSSH option that warns (client, 10.1) or logs (server, 10.6) non-PQ key exchange."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 16 · SSH keys and SSH certificates (basics, animated login)", href: P + "27992371-daa5-4123-b1db-6d9cdb90cf80" },
          { title: "CS 18 · Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines", href: P + "57812148-49be-4059-a5f7-5ddee8d9a841" },
          { title: "CS 11 · Certificate lifecycle", href: P + "c33f1323-3477-41d7-a469-6e0323e16934" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "ssh-keygen manual (certificates, KRLs)", site: "OpenBSD", href: "https://man.openbsd.org/ssh-keygen" },
            { title: "sshd_config manual", site: "OpenBSD", href: "https://man.openbsd.org/sshd_config" },
            { title: "OpenSSH post-quantum page", site: "OpenSSH", href: "https://www.openssh.org/pq.html" },
            { title: "OpenSSH release notes", site: "OpenSSH", href: "https://www.openssh.org/releasenotes.html" },
            { title: "NIST IR 7966 · Managing SSH access", site: "NIST", href: "https://csrc.nist.gov/pubs/ir/7966/final" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
