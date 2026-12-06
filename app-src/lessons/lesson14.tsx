// Lesson 14. Ported from the Grok Page source (pki-ejbca) on 2026-12-05. See docs/LESSON-CHANGELOG.md for edits.
import { Page, Section, Text, Callout, Table, Button, Segmented, BulletList, LinkCards, TableOfContents, useGrokTheme, useState, useEffect, useRef, Fold } from "../kit";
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
  const xs = actors.map((_, k) => 110 + k * ((W - 220) / Math.max(actors.length - 1, 1)));
  const xOf = (id: string) => xs[Math.max(0, actors.findIndex(a => a.id === id))];
  const cat = t.dataviz.categorical; const cur = steps[i]; const prog = Math.min(p, 1);
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${height}`} width="100%" style={{ display: "block" }}>
        <defs><marker id={mid} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill={t.text.secondary} /></marker></defs>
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

const ISSUE_ACTORS: Actor[] = [
  { id: "req", label: "Requester", sub: "server, device, user" },
  { id: "ra", label: "RA", sub: "registers, vets" },
  { id: "ca", label: "CA", sub: "signs (key in HSM)" },
  { id: "pub", label: "Publishers", sub: "LDAP, files" },
  { id: "va", label: "VA", sub: "OCSP and CRLs" },
];
const DOOR: Record<string, string> = {
  acme: "ACME request for www.example.com",
  est: "EST enrolment from a network device",
  scep: "SCEP enrolment from an older device",
  cmp: "CMP request from an integrated system",
  rest: "REST API call from your own tool",
};
function issueSteps(door: string): Step[] {
  return [
    { from: "req", to: "ra", label: DOOR[door], detail: "Only this first arrow changes with the protocol. Everything after it is the same issuing pipeline." },
    { from: "ra", to: "ra", label: "Check the end entity profile", detail: "Is this requester known and authenticated, and are the requested subject and SAN fields allowed for it?" },
    { from: "ra", to: "ca", label: "Approved request", detail: "The RA passes the request on. In hardened designs the RA runs on a separate instance from the CA." },
    { from: "ca", to: "ca", label: "Apply the certificate profile and sign", detail: "The certificate profile sets key usage, extensions, validity and algorithms. The CA key signs inside an HSM." },
    { from: "ca", to: "req", label: "Certificate and chain returned", detail: "Through the same protocol the request came in on." },
    { from: "ca", to: "pub", label: "Publish certificate and CRL", detail: "Publishers can push certificates and CRLs to directories, files or other servers." },
    { from: "ca", to: "va", label: "Status data to the VA", detail: "The VA answers 'is this certificate still good?' with OCSP responses and CRLs (PKI 12)." },
  ];
}

const FEATURES: { f: string; ce: boolean }[] = [
  { f: "X.509 CA, RA module, CRL and OCSP", ce: true },
  { f: "CMP, SCEP client mode, SOAP, enrolment REST API", ce: true },
  { f: "ACME and EST", ce: false },
  { f: "HSM support (PKCS#11 and key vaults)", ce: false },
  { f: "CA, RA and VA on separate instances", ce: false },
  { f: "Microsoft auto-enrolment, management REST API", ce: false },
  { f: "Timely security fixes, SLA support, Common Criteria", ce: false },
];

function EditionToggle() {
  const t = useGrokTheme();
  const [ed, setEd] = useState("ce");
  const [play, setPlay] = useState(true);
  const [ph, setPh] = usePhase(7000, play);
  const cat = t.dataviz.categorical;
  const ent = ed === "ee";
  const shown = Math.floor(seg(ph, 0.05, 0.75) * FEATURES.length + 0.001);
  const gauge = ent ? 1 : 0.25;
  const g = seg(ph, 0.75, 0.95) * gauge;
  return (
    <div>
      <Segmented options={[{ value: "ce", label: "Community (CE)" }, { value: "ee", label: "Enterprise / Cloud" }]} value={ed} onChange={(v: string) => { setEd(v); setPh(0); }} />
      <svg viewBox="0 0 1000 420" width="100%" style={{ display: "block", marginTop: 8 }}>
        {FEATURES.map((x, k) => {
          const on = ent || x.ce;
          const lit = k < shown;
          const y = 20 + k * 52;
          return (
            <g key={x.f} opacity={lit ? 1 : 0.25}>
              <rect x={20} y={y} width={680} height={42} rx={10} fill={t.fill.secondary} stroke={lit && on ? cat[ent ? 1 : 0] : t.border.default} strokeWidth={lit && on ? 2.5 : 1} />
              <circle cx={46} cy={y + 21} r={9} fill={lit && on ? cat[ent ? 1 : 0] : "none"} stroke={lit && on ? cat[ent ? 1 : 0] : t.border.strong} strokeWidth={1.5} />
              <text x={66} y={y + 26} fill={on ? t.text.primary : t.text.tertiary} fontSize={14} fontFamily={t.font.family}>{x.f}</text>
              <text x={685} y={y + 26} textAnchor="end" fill={on ? t.text.secondary : t.text.tertiary} fontSize={12} fontFamily={t.font.family}>{on ? "included" : "not included"}</text>
            </g>
          );
        })}
        <text x={850} y={60} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Meant for production?</text>
        <rect x={820} y={80} width={60} height={300} rx={12} fill="none" stroke={t.border.default} />
        <rect x={820} y={80 + 300 * (1 - g)} width={60} height={300 * g} rx={12} fill={cat[ent ? 1 : 0]} opacity={0.85} />
        <text x={850} y={405} textAnchor="middle" fill={t.text.secondary} fontSize={13} fontFamily={t.font.family}>{ent ? "yes: vendor's production edition" : "learning, testing, prototyping"}</text>
      </svg>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Restart" onClick={() => { setPh(0); setPlay(true); }} />
      </div>
    </div>
  );
}

const CASES: Record<string, { who: string; proto: string; why: string; ed: string }> = {
  web: { who: "Web servers and containers", proto: "ACME", why: "Automated issue and renewal with the same clients used for public certificates (PKI 13).", ed: "Enterprise" },
  iot: { who: "IoT and network devices", proto: "EST", why: "Devices enrol and re-enrol over HTTPS, often authenticating with an existing certificate.", ed: "Enterprise" },
  old: { who: "Older devices and MDM", proto: "SCEP", why: "Widely supported legacy protocol; the same one NDES speaks for ADCS (PKI 8).", ed: "Community (client mode) and Enterprise (RA mode)" },
  tel: { who: "Mobile networks and rich integrations", proto: "CMP", why: "Feature-rich protocol used by telecom equipment and enterprise integrations; 3GPP vendor mode is Enterprise.", ed: "Community and Enterprise" },
  win: { who: "Windows domain machines", proto: "Microsoft auto-enrolment", why: "Lets domain-joined Windows machines enrol from the CA without ADCS issuing the certificate.", ed: "Enterprise" },
};

function ProtocolChooser() {
  const t = useGrokTheme();
  const [c, setC] = useState("web");
  const [play, setPlay] = useState(true);
  const [ph, setPh] = usePhase(5000, play);
  const cat = t.dataviz.categorical;
  const sel = CASES[c];
  const doors = ["ACME", "EST", "SCEP", "CMP", "Microsoft auto-enrolment", "REST / SOAP"];
  const di = doors.indexOf(sel.proto);
  const a = seg(ph, 0.05, 0.45); const b = seg(ph, 0.5, 0.9);
  const dy = (k: number) => 40 + k * 56;
  return (
    <div>
      <Segmented options={[{ value: "web", label: "Web servers" }, { value: "iot", label: "IoT devices" }, { value: "old", label: "Older devices" }, { value: "tel", label: "Mobile networks" }, { value: "win", label: "Windows domain" }]} value={c} onChange={(v: string) => { setC(v); setPh(0); }} />
      <svg viewBox="0 0 1000 380" width="100%" style={{ display: "block", marginTop: 8 }}>
        <rect x={20} y={140} width={220} height={90} rx={12} fill={t.fill.secondary} stroke={cat[0]} strokeWidth={2} />
        <text x={130} y={180} textAnchor="middle" fill={t.text.primary} fontSize={14} fontWeight={600} fontFamily={t.font.family}>{sel.who}</text>
        <text x={130} y={202} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>asks for a certificate</text>
        {doors.map((d, k) => (
          <g key={d} opacity={k === di ? 1 : 0.35}>
            <rect x={400} y={dy(k)} width={220} height={42} rx={10} fill={t.fill.secondary} stroke={k === di ? t.text.accent : t.border.default} strokeWidth={k === di ? 3 : 1} />
            <text x={510} y={dy(k) + 26} textAnchor="middle" fill={t.text.primary} fontSize={14} fontFamily={t.font.family}>{d}</text>
          </g>
        ))}
        <rect x={760} y={120} width={220} height={130} rx={12} fill={t.fill.secondary} stroke={cat[1]} strokeWidth={2} />
        <text x={870} y={170} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>One pipeline</text>
        <text x={870} y={194} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>RA, CA, publishers, VA</text>
        <line x1={240} y1={185} x2={400} y2={dy(di) + 21} stroke={t.border.strong} strokeDasharray="4 4" />
        <line x1={620} y1={dy(di) + 21} x2={760} y2={185} stroke={t.border.strong} strokeDasharray="4 4" />
        {a > 0 && a < 1 && <circle cx={240 + 160 * a} cy={185 + (dy(di) + 21 - 185) * a} r={8} fill={t.text.accent} />}
        {b > 0 && b < 1 && <circle cx={620 + 140 * b} cy={dy(di) + 21 + (185 - dy(di) - 21) * b} r={8} fill={t.text.accent} />}
        {b >= 1 && <text x={870} y={225} textAnchor="middle" fill={t.text.success} fontSize={13} fontWeight={600} fontFamily={t.font.family}>certificate issued</text>}
      </svg>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Restart" onClick={() => { setPh(0); setPlay(true); }} />
      </div>
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{`${sel.proto}: ${sel.why} Edition: ${sel.ed}.`}</div>
    </div>
  );
}

const ESTATES: Record<string, { title: string; adcs: string; ejbca: string; note: string }> = {
  dom: { title: "Windows domain", adcs: "Enterprise CA reads templates from Active Directory; autoenrolment via Group Policy", ejbca: "Possible with Microsoft auto-enrolment support (Enterprise)", note: "ADCS is the natural fit for a domain-joined Windows estate." },
  srv: { title: "Servers and containers", adcs: "Web enrolment, scripts, or a lifecycle tool in front of the CA", ejbca: "ACME (Enterprise), REST, Helm or container deployment", note: "Both can work; the question is which enrolment protocol your automation speaks." },
  dev: { title: "Devices and IoT", adcs: "NDES / SCEP", ejbca: "SCEP, EST (Enterprise), CMP", note: "Protocol choice and scale usually decide this one." },
  reg: { title: "Public or regulated PKI", adcs: "Not the usual choice", ejbca: "Enterprise editions offer public-trust, eIDAS and ePassport profiles and Common Criteria certification", note: "Audited trust services need certified software, separated roles and HSMs." },
};

function CompareView() {
  const t = useGrokTheme();
  const [e, setE] = useState("dom");
  const [play, setPlay] = useState(true);
  const [ph, setPh] = usePhase(6000, play);
  const cat = t.dataviz.categorical;
  const s = ESTATES[e];
  const a = seg(ph, 0.05, 0.4); const b = seg(ph, 0.45, 0.8);
  return (
    <div>
      <Segmented options={[{ value: "dom", label: "Windows domain" }, { value: "srv", label: "Servers and containers" }, { value: "dev", label: "Devices and IoT" }, { value: "reg", label: "Public or regulated" }]} value={e} onChange={(v: string) => { setE(v); setPh(0); }} />
      <svg viewBox="0 0 1000 300" width="100%" style={{ display: "block", marginTop: 8 }}>
        <rect x={380} y={110} width={240} height={80} rx={12} fill={t.fill.secondary} stroke={t.border.strong} />
        <text x={500} y={145} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>{s.title}</text>
        <text x={500} y={168} textAnchor="middle" fill={t.text.secondary} fontSize={12} fontFamily={t.font.family}>needs certificates</text>
        <rect x={20} y={40} width={300} height={220} rx={12} fill={t.fill.secondary} stroke={cat[0]} strokeWidth={2} opacity={0.4 + 0.6 * a} />
        <text x={170} y={70} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>Microsoft ADCS</text>
        <foreignObject x={36} y={84} width={268} height={170}><div style={{ fontFamily: t.font.family, fontSize: 14, lineHeight: "20px", color: t.text.secondary }}>{s.adcs}</div></foreignObject>
        <rect x={680} y={40} width={300} height={220} rx={12} fill={t.fill.secondary} stroke={cat[1]} strokeWidth={2} opacity={0.4 + 0.6 * b} />
        <text x={830} y={70} textAnchor="middle" fill={t.text.primary} fontSize={15} fontWeight={600} fontFamily={t.font.family}>EJBCA</text>
        <foreignObject x={696} y={84} width={268} height={170}><div style={{ fontFamily: t.font.family, fontSize: 14, lineHeight: "20px", color: t.text.secondary }}>{s.ejbca}</div></foreignObject>
        <line x1={320} y1={150} x2={320 + 60 * a} y2={150} stroke={cat[0]} strokeWidth={3} />
        <line x1={680} y1={150} x2={680 - 60 * b} y2={150} stroke={cat[1]} strokeWidth={3} />
      </svg>
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 6 }}>
        <Button label={play ? "Pause" : "Play"} variant="primary" onClick={() => setPlay(!play)} />
        <Button label="Restart" onClick={() => { setPh(0); setPlay(true); }} />
      </div>
      <div style={{ marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px" }}>{s.note}</div>
    </div>
  );
}

const P = "#/page/";

export default function EjbcaPage() {
  const [door, setDoor] = useState("acme");
  return (
    <Page title="PKI 14 · EJBCA: an open-source CA platform" width="wide" summary="What EJBCA is, how its CA, RA and VA roles and profiles work, which edition is meant for what, how it enrols certificates over ACME, EST, SCEP and CMP, how it uses HSMs, its signing sibling SignServer, and how it compares with Microsoft ADCS. Concepts only. Facts checked 5 Dec 2026 against Keyfactor's documentation.">
      <TableOfContents items={[
        { label: "In plain English" }, { label: "The pieces: CA, RA and VA (animated)" }, { label: "Editions: Community and Enterprise (animated)" },
        { label: "Enrolment protocols (animated)" }, { label: "Keys and HSMs" }, { label: "SignServer: the signing sibling" },
        { label: "EJBCA and Microsoft ADCS (animated)" }, { label: "Post-quantum readiness" },
        { label: "Say it in plain words" }, { label: "Key terms" }, { label: "Related pages and sources" },
      ]} />

      <Section heading="In plain English">
        <Text>EJBCA is free, open-source software for running your own certificate authority. It is written in Java and runs on Linux, Windows or in containers.</Text>
        <BulletList items={[
          "It was created by the Swedish company PrimeKey, which merged with Keyfactor in 2021. Keyfactor now owns the EJBCA trademark and sells the Enterprise edition.",
          "Think of it as a CA you can run almost anywhere and plug almost anything into: servers, devices, containers, mobile networks and even ePassports, each through the enrolment protocol that fits.",
          "Two editions: Community, which is open source and meant for learning and trying things out, and Enterprise, which is meant for production and adds ACME, EST, HSM support and vendor support.",
          "Compared with Microsoft ADCS (PKI 8): ADCS is built around Active Directory and Windows; EJBCA is not tied to a directory or an operating system.",
        ]} />
        <Fold title="Where it sits in the course" hint="what you already know">
          <BulletList items={[
            "Hierarchy and offline roots: PKI 8. Keys in hardware: PKI 9. Revocation: PKI 12. Enrolment protocols and automation: PKI 13.",
            "This lesson shows how one CA product puts those pieces together.",
          ]} />
          <Fold title="Edge case: concepts, not a lab" level={2}>
            <Text>This page explains what EJBCA does. It is not an installation guide; product details change between releases, so check the vendor's documentation for the version in front of you.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="The pieces: CA, RA and VA (animated)">
        <Text>Pick the front door. Only the first arrow changes: the RA, CA, publishers and VA work the same way whatever protocol the request used.</Text>
        <Segmented options={[{ value: "acme", label: "ACME" }, { value: "est", label: "EST" }, { value: "scep", label: "SCEP" }, { value: "cmp", label: "CMP" }, { value: "rest", label: "REST API" }]} value={door} onChange={(v: string) => setDoor(v)} />
        <FlowPlayer key={door} mid="ejissue" actors={ISSUE_ACTORS} steps={issueSteps(door)} height={420} />
        <Table columns={["Role", "Job"]} rows={[
          ["CA (certificate authority)", "Signs certificates and CRLs"],
          ["RA (registration authority)", "Registers and authenticates the people or devices that ask"],
          ["VA (validation authority)", "Answers whether a certificate is still good, with OCSP and CRLs"],
        ]} />
        <Fold title="Profiles: the two recipes" hint="end entity profile and certificate profile">
          <BulletList items={[
            "End entity profile: which identity fields a requester may use (subject name, SAN fields), the rules for them, and which certificate profiles it may pick.",
            "Certificate profile: what the certificate looks like (algorithms, key size, key usage, extensions, validity, publishing).",
            "Mental model: the end entity profile is who and what they may ask for; the certificate profile is what they get. An ADCS template roughly combines parts of both, but they are not an exact match.",
          ]} />
          <Fold title="Technical detail: separating the roles" level={2}>
            <BulletList items={[
              "One installation can act as CA, RA and VA together, and can host several separate CAs (multi-tenancy).",
              "For a hardened design, the RA and VA run on separate instances and the CA sits behind a firewall that allows only outgoing connections. Keyfactor lists this distributed design as Enterprise.",
              "A VA can also run alone and serve OCSP for CAs that are not EJBCA, by reading their CRLs.",
            ]} />
            <Fold title="Edge case: more roles means more to run" level={3}>
              <Text>Splitting roles improves security but adds servers to patch, back up and monitor. The lifecycle thinking in PKI 11 applies to the CA itself.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Editions: Community and Enterprise (animated)">
        <Text>Toggle the edition. The rows light up for what that edition includes, as Keyfactor documents it (checked 5 Dec 2026).</Text>
        <EditionToggle />
        <Fold title="Why the edition split matters" hint="open source is not the same as production-ready">
          <BulletList items={[
            "Community is LGPL-licensed open source, a subset of Enterprise. Keyfactor says it is for learning, testing and prototyping and not intended for production.",
            "Its security and bug fixes arrive on a delayed cycle, and advanced high availability, HSM support, compliance guarantees and SLAs are not included.",
            "Enterprise (and the Cloud edition, which has Enterprise features) is the production edition: timely updates, support with an SLA, audit and compliance controls, appliances and SaaS options.",
          ]} />
          <Fold title="Edge case: features move between releases" level={2}>
            <Text>Which feature sits in which edition can change. Re-check the vendor's comparison before quoting a single feature to someone.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Enrolment protocols (animated)">
        <Text>Choose who needs a certificate. The animation shows the front door they use and which edition documents it.</Text>
        <ProtocolChooser />
        <Fold title="Protocol reference" hint="standards behind each door">
          <Table columns={["Protocol", "Standard", "Typical user"]} rows={[
            ["ACME", "RFC 8555", "Web servers and containers"],
            ["EST", "RFC 7030", "Devices over HTTPS"],
            ["SCEP", "RFC 8894", "Older devices, mobile device management"],
            ["CMP", "RFC 4210, RFC 9480", "Telecom and enterprise integrations"],
            ["REST and SOAP APIs", "Vendor APIs", "Your own tools and scripts"],
          ]} />
          <Fold title="Revocation and status" level={2}>
            <Text>CRLs and OCSP responses come from the VA role (RFC 5280, RFC 6960; OCSP must-staple per RFC 9654 is supported).</Text>
            <Fold title="Edge case: OCSP and the public web" level={3}>
              <Text>Public CAs have been retiring OCSP (PKI 12). For a private CA, running OCSP is a design choice: decide by what your clients actually check.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Keys and HSMs">
        <Text>Keys that anchor trust belong in an HSM (PKI 9). EJBCA works with PKCS#11-based HSMs and REST-based key vaults; Keyfactor's documentation names cloud key services among them and lists HSM support as Enterprise.</Text>
        <Fold title="Hierarchy still applies" hint="same as PKI 8">
          <BulletList items={[
            "Root CA offline and powered on only to sign intermediates and CRLs.",
            "Issuing CAs online, their keys in an HSM, roles separated.",
          ]} />
          <Fold title="Edge case: algorithms depend on the HSM" level={2}>
            <Text>Keyfactor notes that, with an HSM, the available algorithms can be limited by both the PKCS#11 provider and the HSM itself. The Java layer underneath is the JCA provider system from PKI 10.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="SignServer: the signing sibling">
        <Text>SignServer is open-source, PKI-based signing software for code, documents and timestamps, with keys kept secure and every signature logged. It is also written in Java, with a Community edition (not for production, per Keyfactor) and an Enterprise edition.</Text>
        <Callout lead="Mental model">EJBCA issues the certificates. SignServer uses them to sign things.</Callout>
        <Fold title="Why central signing services exist">
          <Text>A signing service keeps code-signing keys off build machines, in an HSM behind one controlled service, and gives an audit trail of what was signed and by whom.</Text>
          <Fold title="Edge case: signing certificates are not TLS certificates" level={2}>
            <Text>Different extended key usage, different trust stores and different lifetime rules. Do not mix them.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="EJBCA and Microsoft ADCS (animated)">
        <Text>Pick an environment to see how each CA would usually serve it.</Text>
        <CompareView />
        <Table columns={["", "Microsoft ADCS", "EJBCA"]} rows={[
          ["Platform", "Windows Server role", "Java application on Linux or Windows; containers, appliances, cloud"],
          ["Identity source", "Active Directory and templates", "Its own RA and profiles; can publish to LDAP"],
          ["Enrolment", "Autoenrolment, NDES / SCEP, web enrolment", "CMP, SCEP, REST, SOAP; ACME, EST and Microsoft auto-enrolment in Enterprise"],
          ["Typical fit", "Domain-joined Windows estate", "Mixed estates, devices, containers, multi-tenant or regulated PKI"],
          ["Licence", "Part of Windows Server licensing", "LGPL Community (non-production per vendor); commercial Enterprise"],
        ]} />
        <Fold title="Choosing between them" hint="questions, not answers">
          <BulletList items={[
            "Which operating systems and device types need certificates?",
            "Which enrolment protocols do those clients speak?",
            "Who patches and monitors the CA, and does it need an HSM and audit certification?",
            "Is a Windows-only CA acceptable? Many organisations run both: ADCS for the domain and another CA for devices or containers.",
          ]} />
          <Fold title="Edge case: no CA is set and forget" level={2}>
            <Text>Both need a root-key ceremony, reachable CRLs or OCSP, backups of the CA database and keys, and a tested recovery (PKI 8, 9 and 11).</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Post-quantum readiness">
        <Text>Keyfactor's algorithm list for EJBCA includes ML-DSA and SLH-DSA, with ML-KEM certificates for Enterprise only.</Text>
        <Fold title="What 'supported' does and does not mean">
          <Text>A CA being able to issue a certificate type does not mean clients, HSMs and browsers can use it yet (PKI 18). Check the whole path before planning a rollout.</Text>
          <Fold title="Edge case: vendor claims" level={2}>
            <Text>Treat "PQC ready" as "supports the algorithm names". Then test your HSM, clients and trust stores.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "EJBCA is an open-source CA written in Java: Community for learning, Enterprise for production.",
          "The CA signs, the RA vets, the VA reports status; profiles are the recipes.",
          "Many front doors (ACME, EST, SCEP, CMP, REST), one issuing pipeline.",
          "SignServer signs things; EJBCA issues the certificates.",
          "ADCS and EJBCA solve overlapping problems in different environments, and often run side by side.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={[
          ["EJBCA", "Open-source Java CA software from Keyfactor (originally PrimeKey); Community and Enterprise editions."],
          ["RA", "Registration authority: registers and authenticates requesters before the CA signs."],
          ["VA", "Validation authority: answers certificate status with OCSP and CRLs."],
          ["End entity", "The person, server or device that requests and holds a certificate."],
          ["End entity profile", "Which identity fields a requester may use and which certificate profiles it may pick."],
          ["Certificate profile", "The certificate's algorithms, key size, key usage, extensions and validity."],
          ["Multi-tenancy", "Several separate CAs hosted in one installation."],
          ["SignServer", "Open-source signing server for code, documents and timestamps; EJBCA's sibling."],
        ]} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "PKI 8 · Microsoft ADCS (private enterprise PKI)", href: P + "791b397a-e917-4684-8097-cfca38de06e0" },
          { title: "PKI 9 · HSMs: where private keys live", href: P + "f13d6a24-614e-40a2-a38a-6d17c2ccce7e" },
          { title: "PKI 10 · Java and cryptography: JCA, JCE, keystores", href: P + "dca6975e-00cc-4853-a31a-17a309f9393a" },
          { title: "PKI 12 · Revocation: CRL vs OCSP vs stapling", href: P + "c2cbc185-7971-4660-ae74-69acf8ba66a5" },
          { title: "PKI 13 · Automation, ACME, CLM platforms and load balancers", href: P + "5b7b42fb-1969-498f-8721-86b5ed8cba92" },
          { title: "PKI 19 · Crypto agility and inventory", href: P + "30b7e7bb-f096-492c-ac28-4513b40b67f9" },
        ]} />
        <Fold title="Sources">
          <LinkCards links={[
            { title: "EJBCA Community vs Enterprise", site: "ejbca.org", href: "https://www.ejbca.org/community-vs-enterprise/" },
            { title: "Interoperability and Certifications", site: "Keyfactor Docs", href: "https://docs.keyfactor.com/ejbca/latest/interoperability-and-certifications" },
            { title: "EJBCA Architecture", site: "Keyfactor Docs", href: "https://docs.keyfactor.com/ejbca/latest/ejbca-architecture" },
            { title: "EJBCA Concepts", site: "Keyfactor Docs", href: "https://docs.keyfactor.com/ejbca/latest/ejbca-concepts" },
            { title: "ejbca-ce repository", site: "GitHub", href: "https://github.com/Keyfactor/ejbca-ce" },
            { title: "signserver-ce repository", site: "GitHub", href: "https://github.com/Keyfactor/signserver-ce" },
            { title: "Keyfactor and PrimeKey finalize merger (1 July 2021)", site: "Keyfactor", href: "https://www.keyfactor.com/press-releases/keyfactor-primekey-finalize-merger/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
