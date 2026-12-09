// Lesson 6. Ported from the Grok Page source (pki09) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { StableCaption, Page, Section, Text, Callout, Table, Button, Segmented, BulletList, LinkCards, TableOfContents, CodeBlock, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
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
  const xs = actors.map((_, k) => 110 + k * ((W - 220) / Math.max(actors.length - 1, 1)));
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

const DCV: Record<string, Step[]> = {
  dns: [
    { from: "ca", to: "you", label: "CA gives a random token", detail: "Shown in the DigiCert/Sectigo portal or returned by the API/ACME." },
    { from: "you", to: "dns", label: "Publish TXT record", detail: "e.g. _dnsauth.example.com (DigiCert) or _acme-challenge.example.com (ACME) TXT = token. CNAME delegation lets automation answer without touching the main zone." },
    { from: "you", to: "ca", label: "Click “Check DCV”", detail: "Or the automation tells the CA it's ready." },
    { from: "ca", to: "dns", label: "CA queries DNS from multiple perspectives", detail: "With DNSSEC validation (required since 15 Mar 2026). Proves control of the whole domain, so this is the method that allows wildcards." },
    { from: "ca", to: "ca", label: "Domain validated → reuse window starts", detail: "Validation can be reused for a while (200 days from Mar 2026, shrinking to 10 days in 2029)." },
  ],
  http: [
    { from: "ca", to: "you", label: "CA gives token + file path", detail: "e.g. http://example.com/.well-known/pki-validation/<file>.txt (ACME uses /.well-known/acme-challenge/)." },
    { from: "you", to: "dns", label: "Place the file on the web server", detail: "Must be served over port 80/443 at exactly that path." },
    { from: "you", to: "ca", label: "Ready", detail: "" },
    { from: "ca", to: "dns", label: "CA fetches the file from multiple perspectives", detail: "Content must match. Proves control of that exact hostname only — not usable for wildcards." },
    { from: "ca", to: "ca", label: "Hostname validated", detail: "Gotchas: redirects, WAF and load-balancer rules blocking /.well-known, load-balanced pools where only one node has the file." },
  ],
  email: [
    { from: "ca", to: "dns", label: "CA builds the allowed addresses", detail: "Constructed addresses: admin@, administrator@, webmaster@, hostmaster@, postmaster@ the domain, or a contact published in DNS. Using WHOIS contacts was banned from 15 Jul 2025, and all email methods end on 15 Mar 2028 (ballot SC-090)." },
    { from: "ca", to: "you", label: "Email with a unique code/link", detail: "Sent only to those addresses." },
    { from: "you", to: "ca", label: "Owner clicks / enters code", detail: "Proves someone who controls that mailbox approves." },
    { from: "ca", to: "ca", label: "Domain validated", detail: "Manual and slow; doesn't automate well, so short lifetimes push teams to DNS or HTTP methods." },
  ],
  persist: [
    { from: "ca", to: "you", label: "CA shows the record to publish", detail: "A TXT record for _validation-persist.example.com that names the CA and your account with that CA (accounturi). There is no random token." },
    { from: "you", to: "dns", label: "Publish the TXT record once", detail: "Whoever runs DNS for the name adds it. It stays in place. An optional persistUntil date makes it stop counting after that day." },
    { from: "you", to: "ca", label: "Ask the CA to check", detail: "In the CA portal, or through the CLM or API." },
    { from: "ca", to: "dns", label: "CA reads the record from multiple perspectives", detail: "Enough perspectives must see a valid record that names the same account. One or two may disagree, depending on how many the CA uses." },
    { from: "ca", to: "ca", label: "Domain validated; later checks need nothing from you", detail: "The CA may rely on one check for at most 10 days, then it reads the same record again. Nothing has to be republished at renewal." },
  ],
};

// A small fixed zone for the CAA walk-through. "ca-a.example" and "ca-b.example" stand for two public CAs.
const CAA_ZONE = `example.com.        CAA 0 issue     "ca-a.example"
example.com.        CAA 0 issuewild "ca-b.example"
shop.example.com.   CAA 0 issue     "ca-b.example"`;
const CAA_CASES: Record<string, { found: string; a: boolean; b: boolean; why: string }> = {
  "www.example.com": { found: "example.com (issue)", a: true, b: false, why: "www.example.com has no CAA record of its own, so the CA climbs to the parent, example.com. The name is not a wildcard, so the issue line applies: only CA A." },
  "shop.example.com": { found: "shop.example.com (issue)", a: false, b: true, why: "shop.example.com has its own CAA record. The search stops at the first record set found, so the parent's record is not read at all: only CA B." },
  "*.example.com": { found: "example.com (issuewild)", a: false, b: true, why: "For a wildcard name, an issuewild line replaces every issue line in the same record set. CA A may issue single names here but not the wildcard: only CA B." },
  "*.shop.example.com": { found: "shop.example.com (issue)", a: false, b: true, why: "The record set at shop.example.com has no issuewild line, so its issue line covers wildcards as well: only CA B." },
};

function CaaWalk() {
  const t = useGrokTheme();
  const names = Object.keys(CAA_CASES);
  const [n, setN] = useState(names[0]);
  const c = CAA_CASES[n];
  const verdict = (ok: boolean) => <b style={{ color: ok ? t.text.success : t.text.danger }}>{ok ? "may issue" : "must refuse"}</b>;
  return (
    <div>
      <CodeBlock>{CAA_ZONE}</CodeBlock>
      <div style={{ margin: "10px 0 6px", color: t.text.secondary, fontSize: 14, fontFamily: t.font.family }}>A certificate is requested for:</div>
      <Segmented options={names.map(x => ({ value: x, label: x }))} value={n} onChange={v => setN(v)} />
      <Table columns={["Question", "Answer"]} rows={[
        ["Record set the CA uses", c.found],
        ["CA A (ca-a.example)", verdict(c.a)],
        ["CA B (ca-b.example)", verdict(c.b)],
        ["Why", c.why],
      ]} />
    </div>
  );
}

function Ladder() {
  const t = useGrokTheme();
  const [lv, setLv] = useState<string>("dv");
  const [n, setN] = useState(0);
  useEffect(() => { setN(0); const h = setInterval(() => setN(x => (x >= 9 ? x : x + 1)), 650); return () => clearInterval(h); }, [lv]);
  const all = [
    { lvl: 0, s: "Domain control proven (DNS, HTTP file or email)" },
    { lvl: 1, s: "Organization legally exists (government registry lookup)" },
    { lvl: 1, s: "Address and phone verified from an independent source" },
    { lvl: 1, s: "Requester is authorized for the organization" },
    { lvl: 2, s: "Operational existence confirmed" },
    { lvl: 2, s: "Registration number and jurisdiction recorded" },
    { lvl: 2, s: "Signer and approver verified under the EV Guidelines" },
    { lvl: 2, s: "Independent verification call completed" },
  ];
  const L = lv === "dv" ? 0 : lv === "ov" ? 1 : 2;
  const items = all.filter(x => x.lvl <= L);
  const subject = ["CN = www.example.com", "CN = www.example.com   O = Example Corp   L = Springfield   C = US", "CN = www.example.com   O = Example Corp   L = Springfield   C = US   serialNumber = (registration no.)   jurisdictionC = US   businessCategory = Private Organization"][L];
  const time = ["Minutes (automatable)", "Hours to days the first time, then reused", "Days the first time, then reused"][L];
  const cat = t.dataviz.categorical;
  return (
    <div>
      <Segmented options={[{ value: "dv", label: "DV" }, { value: "ov", label: "OV" }, { value: "ev", label: "EV" }]} value={lv} onChange={v => setLv(v)} />
      <svg viewBox="0 0 1000 380" width="100%" style={{ marginTop: 8 }}>
        {items.map((x, i) => {
          const shown = i < n;
          return (
            <g key={i} opacity={shown ? 1 : 0.15}>
              <rect x={20} y={14 + i * 40} width={520} height={34} rx={8} fill={shown ? t.fill.successSubtle : t.fill.secondary} stroke={cat[x.lvl]} strokeWidth={2} />
              <text x={36} y={37 + i * 40} fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>{`${shown ? "✔ " : "… "}${x.s}`}</text>
            </g>
          );
        })}
        <rect x={580} y={14} width={400} height={200} rx={12} fill={t.fill.secondary} stroke={t.border.default} />
        <text x={596} y={40} fill={t.text.secondary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>WHAT THE CERTIFICATE SHOWS (Subject)</text>
        <foreignObject x={596} y={50} width={372} height={150}><div style={{ fontFamily: "monospace", fontSize: 13, color: t.text.primary, lineHeight: "20px", wordBreak: "break-word" }}>{n >= items.length ? subject : "Checking…"}</div></foreignObject>
        <text x={580} y={250} fill={t.text.secondary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>TIME TO ISSUE</text>
        <text x={580} y={274} fill={t.text.primary} fontSize={15} fontFamily={t.font.family}>{time}</text>
        <text x={580} y={316} fill={t.text.secondary} fontSize={13} fontWeight={600} fontFamily={t.font.family}>ENCRYPTION</text>
        <text x={580} y={340} fill={t.text.success} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Identical at every level</text>
      </svg>
    </div>
  );
}

export default function Validation() {
  const [m, setM] = useState<"dns" | "http" | "email" | "persist">("dns");
  return (
    <Page title="CS 6 · Validation: DV, OV and EV, domain control and CAA" width="wide" summary="How public CAs like DigiCert and Sectigo check who you are before issuing, with the four domain-control methods animated, and how a CAA record limits which CAs may issue for your domain. Facts checked 8 Dec 2026.">
      <TableOfContents items={[{ label: "In plain English" }, { label: "Three levels" }, { label: "Domain control validation (animated)" }, { label: "CAA records: who may issue for your domain" }, { label: "Organization validation in practice" }, { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" }]} />
      <Section heading="In plain English">
        <Text>Before a public CA issues a certificate, it checks that you really control the domain — and for higher levels, that your organization really exists. DV (Domain Validated) checks only the domain; OV (Organization Validated) adds the company; EV (Extended Validation) adds stricter legal checks. The encryption is identical; only the identity checking differs.</Text>
      </Section>
      <Section heading="Three levels">
        <Text>DV = domain only, OV = domain + organization, EV = domain + strict organization vetting. Click a level and watch the checks stack up.</Text>
        <Ladder />
        <Fold title="Comparison table">
        <Table columns={["", "DV · Domain Validated", "OV · Organization Validated", "EV · Extended Validation"]} rows={[
          ["CA checks", "Control of the domain only", "Domain + the organization legally exists (registries, address, phone call)", "Domain + strict organization vetting per EV Guidelines (legal, operational existence, signer authority)"],
          ["Subject shows", "CN/SAN only", "O=, L=, C= organization details", "Org details + jurisdiction, business category, registration number"],
          ["Policy OID", "2.23.140.1.2.1", "2.23.140.1.2.2", "2.23.140.1.1"],
          ["Time to issue", "Minutes (automatable)", "Hours–days first time, then reuse", "Days first time, then reuse"],
          ["Encryption strength", "Same", "Same", "Same"],
          ["Browser display", "Padlock/tune icon", "Same as DV", "Same as DV since 2019 (green bar removed); details only in cert viewer"],
        ]} />
        <Callout lead="Key point" tone="info">All three give the same encryption and the same 200-day max lifetime. Organizations still buy OV/EV for policy, compliance or trust reasons. Every level includes domain control validation (DCV).</Callout>
        </Fold>
      </Section>
      <Section heading="Domain control validation (animated)">
        <Text>Domain control validation (DCV) is a quick proof that you control the domain: publish a DNS record, place a web file, or answer an email. The newest method, the persistent TXT record, is published once and left in place.</Text>
        <Text>The requester can be a person, a certificate lifecycle management (CLM) platform, which is software that orders, tracks and renews certificates (CS 11 and CS 13), or a client using ACME, the standard protocol for requesting certificates automatically (CS 13).</Text>
        <Segmented options={[{ value: "dns", label: "DNS TXT" }, { value: "http", label: "HTTP file" }, { value: "email", label: "Email" }, { value: "persist", label: "Persistent TXT" }]} value={m} onChange={v => setM(v as "dns" | "http" | "email" | "persist")} />
        <FlowPlayer key={m} actors={[{ id: "you", label: "Requester", sub: "you / CLM / ACME" }, { id: "dns", label: m === "dns" || m === "persist" ? "DNS" : m === "http" ? "Web server" : "Mailbox / DNS", sub: "example.com" }, { id: "ca", label: "Public CA", sub: "DigiCert / Sectigo" }]} steps={DCV[m]} height={420} />
        <Fold title="Technical detail: rule changes" hint="DNSSEC, WHOIS, MPIC, reuse">
          <Table columns={["Change", "Effective", "Ballot"]} rows={[
            ["Multi-perspective validation required", "15 Mar 2025 (blocks issuance from 15 Sep 2025)", "SC-067"],
            ["WHOIS contacts banned for email DCV", "15 Jul 2025", "SC-080"],
            ["DNSSEC validation during DNS lookups", "15 Mar 2026", "SC-085"],
            ["DCV reuse 200 → 100 → 10 days", "2026 / 2027 / 2029", "SC-081"],
            ["Persistent TXT record method added (BR 3.2.2.4.22)", "10 Nov 2025", "SC-088"], ["Email DCV retired in steps", "15 Mar 2026 (should not) / 15 Mar 2028 (must not)", "SC-090"],
          ]} />
          <Fold title="Edge cases" level={2}>
            <BulletList items={["CNAME-delegating _acme-challenge or _dnsauth to a dedicated validation zone lets automation answer without write access to the main zone.", "Broken DNSSEC on a domain now blocks issuance, not just resolution.", "Email DCV is being retired (ballot SC-090): CAs should not use it since 15 Mar 2026 and must not use it from 15 Mar 2028, a year before reuse drops to 10 days."]} />
          </Fold>
        </Fold>
        <Fold title="Persistent TXT: what is different" hint="one standing record instead of a token per renewal">
          <Table columns={["", "DNS TXT with a token", "Persistent TXT"]} rows={[
            ["Record name", "_acme-challenge or a CA-specific label", "_validation-persist.example.com"],
            ["Record value", "A random token the CA made for this one check", "The CA's name plus your account with that CA (accounturi)"],
            ["At each renewal", "A new token must be published", "Nothing to publish; the CA reads the same record again"],
            ["How long one check counts", "The general reuse period (200 days now, 10 days from 2029)", "At most 10 days"],
            ["Who can use it", "Whoever can write DNS at that moment", "Only the CA account named in the record"],
          ]} />
          <Callout lead="Where the risk moves" tone="warning">A token proves control at one moment. A persistent record is a standing permission for one CA account, so that account now needs the protection a DNS credential used to need. Remove the record when you stop using that CA or that account, or set persistUntil so it stops counting on a date you choose.</Callout>
          <Text>It suits cases where the people who issue certificates cannot change DNS for every renewal: DNS run by another team, or by a vendor that hosts the name. They add the record once and issuance carries on without them.</Text>
        </Fold>
      </Section>
      <Section heading="CAA records: who may issue for your domain">
        <Text>A CAA record is a DNS record in which the domain owner lists the public CAs allowed to issue for the domain. Every public CA must look it up before it issues and must refuse if it is not listed. If no CAA record exists anywhere on the way up the name, any public CA may issue.</Text>
        <Table columns={["Tag", "What it says", "Example"]} rows={[
          ["issue", "This CA may issue for the name (and for wildcards, unless issuewild is present)", 'CAA 0 issue "ca-a.example"'],
          ["issuewild", "This CA may issue wildcards; replaces the issue lines for wildcard requests", 'CAA 0 issuewild "ca-b.example"'],
          ["issue with an empty value", "No CA may issue for the name", 'CAA 0 issue ";"'],
          ["iodef", "Where a CA can report a request that broke the policy", 'CAA 0 iodef "mailto:security@example.com"'],
        ]} />
        <Text>The CA starts at the exact name on the request and climbs one label at a time until it finds a CAA record set. It uses the first one it finds and stops. Pick a name and see which CA may issue.</Text>
        <CaaWalk />
        <Callout lead="Listing a CA is not listing a customer" tone="warning">A CAA line names a CA, not a company. Once a CA is listed, anyone who can pass that CA's domain validation for the name can get a certificate from it. When a vendor asks you to add its CA, you are widening who can issue for you, so keep it as narrow as you can, or keep issuance with your own CA. A subdomain that is not a CNAME can carry its own CAA record. A subdomain that is a CNAME to the vendor cannot: there the vendor's target, or your parent domain, decides.</Callout>
        <Fold title="Details that catch people out" hint="CNAME, timing, account binding">
          <BulletList items={[
            "A CNAME changes the answer. If app.example.com is a CNAME to a vendor's name, the CA's lookup follows the alias, so a CAA record at the vendor's target can decide who may issue for your name. If the target has none, the CA climbs your own names as usual. A name that is a CNAME cannot hold any other record, so you cannot publish your own CAA record on it.",
            "CAA is checked at issuance only. It does nothing to certificates that already exist, and browsers never read it.",
            "The CA must issue within the record's TTL or 8 hours of its check, whichever is longer, so a CAA change is not instant in either direction.",
            "A subdomain's own CAA record replaces the parent's; the two are not added together.",
            "Account binding (RFC 8657): accounturi limits a listed CA to one named account, and validationmethods limits how it may validate. CAs must honour both from 15 March 2027 (ballot SC-098).",
            "Private CAs (ADCS, EJBCA, managed private PKI) do not check CAA. It is a rule for publicly trusted CAs.",
          ]} />
        </Fold>
      </Section>
      <Section heading="Organization validation in practice">
        <Text>OV and EV checks are done once per organization and reused, so later orders only need fresh domain validation.</Text>
        <Fold title="How reuse works and CAA records">
        <Text>For OV/EV, the CA validates the organization once (business registration, address, verified phone, and for EV an authorized requester). With DigiCert CertCentral or Sectigo Certificate Manager the organization is pre-validated, so later orders only need DCV until the validation expires: organization data can be reused up to 398 days (since Mar 2026), domain data 200 days now and less in later years.</Text>
        <Callout lead="CAA with two CAs" tone="warning">If you order from both DigiCert and Sectigo, the domain's CAA record (explained in the section above) must list both, or the one left out cannot issue.</Callout>
        </Fold>
      </Section>
      <Section heading="Say it in plain words">
        <BulletList items={[
          "DV, OV and EV give identical encryption; they differ only in how much identity the CA checked.",
          "Browsers stopped showing the EV green bar in 2019, so EV is a policy or compliance choice now.",
          "DNS-based validation is the one that supports wildcards and automates best.",
          "Domain-validation reuse drops to 10 days in 2029, so DCV has to be automated, not just issuance.",
          "If you publish CAA records, they must list every CA you use, or the missing CA has to refuse.",
          "Listing a CA in CAA lets anyone who can pass that CA's validation issue for the name, so keep a vendor's CA as narrow as you can.",
          "A persistent TXT record is published once and names one CA account; protect that account like a DNS credential.",
        ]} />
      </Section>
      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["DV (Domain Validated)", "CA checked domain control only."],
          ["OV (Organization Validated)", "Domain + organization's legal existence."],
          ["EV (Extended Validation)", "Domain + strict organization vetting under the EV Guidelines."],
          ["DCV (Domain Control Validation)", "Proof of control via DNS, HTTP or email."],
          ["CAA (Certification Authority Authorization)", "DNS record listing CAs allowed to issue."],
          ["issue / issuewild", "CAA tags for ordinary names / for wildcards; issuewild replaces issue for wildcard requests."],
          ["Persistent TXT record", "Standing DCV record at _validation-persist naming one CA and one account (BR 3.2.2.4.22)."],
          ["accounturi", "Parameter that ties a CAA or persistent record to one account at the CA."],
          ["MPIC", "Validation from multiple network perspectives (since Mar 2025)."],
          ["DNSSEC", "Signed DNS; CAs must validate it during DCV since Mar 2026."],
          ["Policy OID", "2.23.140.1.2.1 DV · 2.23.140.1.2.2 OV · 2.23.140.1.1 EV."],
          ["Reuse period", "How long a completed validation can be reused."],
        ]} />
      </Section>
      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "CS 7 · Public CAs: how public trust works, DigiCert and Sectigo", href: P + "e14022bd-5b37-4300-b69e-7470e40cb44f" },
          { title: "CS 13 · Automation: ACME, CLM platforms, vendor-hosted names and load balancers", href: P + "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
          { title: "CS 11 · The certificate lifecycle (the 200, 100 and 47-day schedule)", href: P + "c33f1323-3477-41d7-a469-6e0323e16934" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "Baseline Requirements", site: "CA/Browser Forum", href: "https://cabforum.org/working-groups/server/baseline-requirements/requirements/" },
            { title: "EV Guidelines", site: "CA/Browser Forum", href: "https://cabforum.org/working-groups/server/extended-validation/guidelines/" },
            { title: "RFC 8659 · CAA", site: "IETF", href: "https://www.rfc-editor.org/rfc/rfc8659" },
            { title: "RFC 8657 · CAA account and method binding", site: "IETF", href: "https://www.rfc-editor.org/rfc/rfc8657" },
            { title: "Ballot SC-088v3 · DNS TXT Record with Persistent Value", site: "CA/Browser Forum", href: "https://cabforum.org/2025/10/09/ballot-sc-088v3-dns-txt-record-with-persistent-value-dcv-method" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
