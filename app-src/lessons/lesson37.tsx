// Lesson 37 in the code; Notes 16 on screen. Written from notes 1 and 6 of crypto-notes (the links are in
// shell/notelist.ts) and the public pages listed under Sources.
import { StableCaption, Page, Section, Text, Table, Button, Segmented, BulletList, LinkCards, useGrokTheme, useState, useEffect, useMemo, Fold } from "../kit";
import type { GrokTheme, KeyboardEvent } from "../kit";
import { Legend, People, Reading, Trust, num, useRoom } from "../kit/figures";
import type { Person, Term } from "../kit/figures";
import { numbers, sha256 } from "../kit/sums";
import { noteCard } from "../shell/notelist";

export const PEOPLE: Person[] = [
  { name: "Adi Shamir", known: "Israeli cryptographer. The S in RSA, and the inventor of Shamir's secret sharing (1979)", here: "Showed how to cut a key into shares" },
  { name: "Claus Schnorr (1943 to 2025)", known: "German mathematician and cryptographer. Known for a short signature scheme, the Schnorr signature", here: "The signature that a group can make in parts" },
  { name: "Chelsea Komlo", known: "Lead cryptographer at the Bank of New York and visiting researcher at New York University. Works on signing in groups", here: "Co-author of FROST (2020) and of RFC 9591" },
  { name: "Ian Goldberg", known: "Professor at the University of Waterloo in Canada. Works on technologies that protect privacy", here: "Co-author of FROST and of RFC 9591" },
  { name: "Vadim Lyubashevsky", known: "Principal research scientist at IBM Research in Zurich. Manages its Foundational Cryptography Group", here: "Found the way to sign by throwing attempts away, which ML-DSA is built on" },
  { name: "Markku-Juhani Saarinen", known: "Cryptographer. Professor of Practice at Tampere University in Finland, who builds ciphers and sometimes breaks them", here: "Went through what note 6 says about FAEST" },
];

export const TERMS: Term[] = [
  ["Threshold signing", "Several people sign together, each with a share of a key that is never put together."],
  ["Mask", "A fresh random number that hides a secret in a sum. It is used once."],
  ["Schnorr signature", "A short kind of signature: a mask plus the private key times a public number. Ed25519 is a relative."],
  ["FROST", "Rules for making a Schnorr signature in a group. Each signer sends 96 bytes."],
  ["ML-DSA", "The NIST standard (FIPS 204) for signatures that a quantum computer should not forge."],
  ["Rejection", "Throwing a signing attempt away because its result would tell something about the private key."],
  ["Zero-knowledge proof", "Shows that something is true and gives nothing else away."],
  ["FAEST", "A signature built from AES, and a candidate in NIST's extra round. It proves that the signer knows an AES key."],
  ["FAEST′", "The change to FAEST that note 6 proposes: the message comes in last. It needs a checker of its own."],
  ["Presignature", "A signature that is finished except for the message. It is good for one message only."],
];

/* ---------- Helpers for things that move or can be pressed ---------- */
const still = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** The seconds since run changed, in real time, up to the last one. The page opens with the clock run out. */
function useClock(run: number, last: number) {
  const [at, setAt] = useState({ run, s: last });
  useEffect(() => {
    if (at.run === run) return;
    if (still()) { setAt({ run, s: last }); return; }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => { const s = Math.min(last, Math.max(0, now - start) / 1000); setAt({ run, s }); if (s < last) raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [run, last]);
  return at.run === run ? at.s : 0;
}
/** Makes a part of a drawing a button, for the mouse and for the keyboard. */
const pressable = (label: string, on: boolean, act: () => void) => ({
  role: "button", tabIndex: 0, "aria-label": label, "aria-pressed": on, onClick: act, style: { cursor: "pointer" },
  onKeyDown: (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); act(); } },
});
const KEY = "M-22,0 a9,9 0 1 0 18,0 a9,9 0 1 0 -18,0 M-17,0 a4,4 0 1 1 8,0 a4,4 0 1 1 -8,0 M-5,-3 H22 V9 H16 V3 H11 V7 H6 V3 H-5 Z";
const SQUIGGLE = "M-10,4 q3,-9 6,0 q3,7 6,-2 q2,-5 8,1";

/* ---------- 25 people, a key in shares, and real Schnorr signatures with small numbers ---------- */
const NEED = 17, SEATS = Array.from({ length: 25 }, (_, i) => i + 1), MESSAGE = "Certificate for Issuing CA 7";
/** P is the largest prime below 2 to the power 64 for which Q, half of P - 1, is a prime too. */
const P = 18446744073709550147n, Q = 9223372036854775073n, BASE = 4n;
const power = (base: bigint, e: bigint, m: bigint) => { let r = 1n; for (let b = base % m, k = e; k > 0n; k >>= 1n) { if (k & 1n) r = (r * b) % m; b = (b * b) % m; } return r; };
const draw = (next: () => number) => ((BigInt(Math.floor(next() * 2 ** 32)) << 32n) | BigInt(Math.floor(next() * 2 ** 32))) % Q;
/** Makes a key and cuts it into 25 shares with a random curve (Notes 11), so that any 17 of them are enough. */
function deal() {
  const next = numbers(2517), curve = Array.from({ length: NEED }, () => draw(next));
  return { key: curve[0], pub: power(BASE, curve[0], P), shares: SEATS.map(x => curve.reduceRight((y, a) => (y * BigInt(x) + a) % Q, 0n)) };
}
type Signature = { first: bigint; answer: bigint; ok: boolean };
/** Every signer adds a mask of their own to share x weight x challenge. The parts are added up and checked in the ordinary way. */
function signWith(who: number[], shares: bigint[], pub: bigint, seed: number): Signature {
  const next = numbers(seed), masks = who.map(() => draw(next));
  const first = masks.reduce((r, m) => (r * power(BASE, m, P)) % P, 1n);
  const challenge = BigInt(`0x${sha256(`${first}|${pub}|${MESSAGE}`).slice(0, 16)}`) % Q;
  let answer = 0n;
  who.forEach((x, i) => {
    let top = 1n, bottom = 1n;
    for (const y of who) if (y !== x) { top = (top * BigInt(y)) % Q; bottom = (bottom * (BigInt(y - x) + Q)) % Q; }
    const weight = (top * power(bottom, Q - 2n, Q)) % Q;
    answer = (answer + masks[i] + ((shares[i] * weight) % Q) * challenge) % Q;
  });
  return { first, answer, ok: power(BASE, answer, P) === (first * power(pub, challenge, P)) % P };
}
const bytesOf = (x: bigint) => x.toString(16).padStart(16, "0").match(/../g) ?? [];
const SIXTEEN = SEATS.filter(x => ![3, 6, 8, 11, 14, 17, 19, 22, 25].includes(x));

function Strip({ title, sig }: { title: string; sig: Signature | null }) {
  const t = useGrokTheme(), bytes = sig ? [...bytesOf(sig.first), ...bytesOf(sig.answer)] : Array.from({ length: 16 }, () => "");
  return (
    <div>
      <div style={{ fontFamily: t.font.family, fontSize: 15, fontWeight: 650, color: t.text.primary, marginBottom: 7 }}>{title}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(8, minmax(0, 1fr))", gap: 4, maxWidth: 400 }}>
        {bytes.map((b, i) => <span key={i} style={{ height: 30, lineHeight: "30px", textAlign: "center", borderRadius: 6, background: t.fill.secondary, color: t.text.primary, fontFamily: t.font.mono, fontSize: 14 }}>{b}</span>)}
      </div>
      <div style={{ fontFamily: t.font.family, fontSize: 15, fontWeight: 650, marginTop: 7, color: !sig ? t.text.secondary : sig.ok ? t.text.success : t.text.danger }}>{!sig ? "Nothing to check" : sig.ok ? "The check says yes" : "The check says no"}</div>
    </div>
  );
}

function SigningRing() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [who, setWho] = useState(SIXTEEN);
  const [presses, setPresses] = useState(0);
  const house = useMemo(deal, []);
  const group = useMemo(() => (who.length ? signWith(who, who.map(x => house.shares[x - 1]), house.pub, 900 + presses) : null), [who, presses, house]);
  const alone = useMemo(() => signWith([1], [house.key], house.pub, 77), [house]);
  const n = who.length, enough = n >= NEED, free = SEATS.filter(x => !who.includes(x));
  const change = (to: number[]) => { setWho(to); setPresses(p => p + 1); };
  const another = () => { const next = numbers(4000 + presses), left = SEATS.slice(), pick: number[] = []; while (pick.length < NEED) pick.push(...left.splice(Math.floor(next() * left.length), 1)); change(pick); };
  const S = tight ? Math.min(W, 380) : 460, c = S / 2, seat = tight ? 14 : 18, R = c - seat - 3, disc = tight ? 68 : 96, hit = (Math.PI * R) / 25;
  const at = (r: number, turn: number) => { const a = (turn - 0.25) * 2 * Math.PI; return [c + r * Math.cos(a), c + r * Math.sin(a)]; };
  const arc = (i: number) => { const [x1, y1] = at(disc + 9, (i + 0.1) / NEED), [x2, y2] = at(disc + 9, (i + 0.9) / NEED); return `M${x1.toFixed(1)} ${y1.toFixed(1)}A${disc + 9} ${disc + 9} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`; };
  const verdict = !n ? "nobody signs" : enough ? "check says yes" : "check says no", ink = enough ? t.text.success : n ? t.text.danger : t.text.secondary;
  const shown = Math.min(Math.max(n, 1), NEED - 1);
  return (
    <div ref={box}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: tight ? 18 : 40, alignItems: "center" }}>
        <svg viewBox={`0 0 ${S} ${S}`} style={{ display: "block", flex: "0 1 auto", width: `min(${S}px, 100%)`, margin: tight ? "0 auto" : 0 }} role="img" aria-label={n ? `25 seats in a ring. ${n} ${n === 1 ? "person signs" : "people sign"}, 17 are needed, and the ${verdict}.` : "25 seats in a ring. Nobody signs, and 17 are needed."}>
          {SEATS.map(x => { const on = who.includes(x), [x1, y1] = at(R - seat, x / 25), [x2, y2] = at(disc + 16, x / 25); return <line key={x} x1={x1} y1={y1} x2={x2} y2={y2} stroke={cat[2]} strokeWidth={2} style={{ opacity: on ? 1 : 0, transition: "opacity .5s" }} />; })}
          {Array.from({ length: NEED }, (_, i) => <path key={i} d={arc(i)} fill="none" stroke={i < n ? (enough ? t.text.success : cat[2]) : t.border.strong} strokeWidth={i < n ? 7 : 3} style={{ transition: "stroke .4s, stroke-width .4s" }} />)}
          <text x={c} y={c - (tight ? 4 : 8)} textAnchor="middle" fontSize={tight ? 42 : 58} fontWeight={650} fill={t.text.primary} fontFamily={t.font.family}>{n}</text>
          <text x={c} y={c + (tight ? 16 : 18)} textAnchor="middle" fontSize={tight ? 13 : 15} fill={t.text.secondary} fontFamily={t.font.family}>{n === 1 ? "signer, 17 needed" : "signers, 17 needed"}</text>
          <text x={c} y={c + (tight ? 38 : 46)} textAnchor="middle" fontSize={tight ? 14 : 16} fontWeight={650} fill={ink} fontFamily={t.font.family}>{verdict}</text>
          {SEATS.map(x => {
            const on = who.includes(x), [px, py] = at(R, x / 25);
            return (
              <g key={x} {...pressable(on ? `Person ${x} signs. Send them away` : `Person ${x} is away. Let them sign`, on, () => change(on ? who.filter(y => y !== x) : [...who, x]))}>
                <circle cx={px} cy={py} r={hit} fill="transparent" />
                <circle cx={px} cy={py} r={seat} fill={on ? cat[2] : t.bg.base} stroke={on ? cat[2] : t.border.strong} strokeWidth={1.5} strokeDasharray={on ? undefined : "4 4"} />
                <text x={px} y={py + 5} textAnchor="middle" fontSize={tight ? 13 : 15} fontWeight={650} fill={on ? "#0D0D0D" : t.text.secondary} fontFamily={t.font.family}>{x}</text>
              </g>
            );
          })}
        </svg>
        <div role="img" aria-label={`The message is ${MESSAGE}. ${n ? `The group makes a signature of 16 bytes, and the ${verdict}.` : "Nobody signs, so there is no signature."} One person with the whole key makes 16 bytes too, and the ${alone.ok ? "check says yes" : "check says no"}.`} style={{ flex: "1 1 280px", minWidth: "min(280px, 100%)", display: "grid", gap: 24 }}>
          <div style={{ fontFamily: t.font.family, fontSize: 15, color: t.text.secondary }}>{`They sign: ${MESSAGE}`}</div>
          <Strip title="The group's signature, 16 bytes" sig={group} />
          <Strip title="One person with the whole key, 16 bytes" sig={alone} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "16px 0 4px" }}>
        <Button label="Add a signer" variant="primary" disabled={!free.length} onClick={() => change([...who, free[(presses * 7) % free.length]])} />
        <Button label="Another group of 17" onClick={another} />
        <Button label="Send everyone away" disabled={!n} onClick={() => change([])} />
      </div>
      <Legend items={[{ color: cat[2], text: "signs with their own share" }, { color: t.border.strong, text: "dashed: stays away" }]} />
      <StableCaption index={!n ? 0 : n < NEED ? 1 : n === NEED ? 2 : 3} items={[
        <><b>Nobody signs.</b> Press a seat, or add signers one at a time.</>,
        <><b>{`Signers: ${shown}. Needed: 17.`}</b> What comes out looks like a signature, but the check rejects it. Even all the shares at hand together do not give the key away.</>,
        <><b>Exactly 17 signers.</b> The check says yes. Any 17 will do, and there are 1,081,575 ways to pick them. Nobody has shown a share to anybody. The two signatures differ, because each is made with fresh random numbers.</>,
        <><b>More than 17 signers.</b> The check says yes as well. The signature has not grown, and it does not tell who took part, or how many.</>,
      ]} />
    </div>
  );
}

/* ---------- What thrown-away answers give away: 400 real answers with a small secret ---------- */
const REACH = 20, SAFE = 16, SECRETS = Array.from({ length: 9 }, (_, i) => i - 4);
const minus = (x: number) => (x < 0 ? `−${-x}` : String(x));
const VIEWS = [{ value: "kept", label: "What the world sees", short: "Published" }, { value: "all", label: "With the answers that were thrown away", short: "Thrown away too" }];
/** The secrets that can explain everything between the lowest and the highest answer seen. */
const stillFit = (low: number, high: number) => SECRETS.filter(s => high <= s + REACH && low >= s - REACH);

function AnswerHeap() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [view, setView] = useState("kept");
  const [secret, setSecret] = useState(3);
  const [seed, setSeed] = useState(310);
  const masks = useMemo(() => { const next = numbers(seed * 31 + secret); return Array.from({ length: 400 }, () => Math.floor(next() * (2 * REACH + 1)) - REACH); }, [seed, secret]);
  const all = view === "all", answers = masks.map(m => m + secret), kept = answers.filter(a => Math.abs(a) <= SAFE), seen = all ? answers : kept;
  const low = Math.min(...seen), high = Math.max(...seen), fit = stillFit(low, high), known = fit.length === 1;
  const cw = W / 49, r = Math.min(cw / 2 - (tight ? 0.5 : 2), 7), step = 2 * r + (tight ? 0.8 : 1.6), top = tight ? 40 : 30;
  const count = new Map<number, number>(), spots = answers.map(a => { const i = count.get(a) ?? 0; count.set(a, i + 1); return { a, i }; });
  const base = top + Math.max(18, ...count.values()) * step + 6, x = (v: number) => (v + 24.5) * cw, y = (i: number) => base - 4 - r - i * step;
  const dots = spots.filter(d => Math.abs(d.a) <= SAFE).map(d => `M${(x(d.a) - r).toFixed(1)} ${y(d.i).toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`).join("");
  const k = r * 0.78, marks = spots.filter(d => Math.abs(d.a) > SAFE).map(d => `M${(x(d.a) - k).toFixed(1)} ${(y(d.i) - k).toFixed(1)}l${2 * k} ${2 * k}m0 ${-2 * k}l${-2 * k} ${2 * k}`).join("");
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary }, edge = (SAFE + 0.5) * cw, cy = base + (tight ? 94 : 66), cell = tight ? Math.min(34, W / 9 - 4) : 44, cx0 = tight ? 0 : 190;
  return (
    <div ref={box}>
      <Segmented options={VIEWS.map(v => ({ value: v.value, label: tight ? v.short : v.label }))} value={view} onChange={setView} />
      <svg viewBox={`0 0 ${W} ${cy + 36}`} width="100%" style={{ display: "block", marginTop: 14 }} role="img" aria-label={all ? `All 400 answers. The heap reaches from ${minus(low)} to ${minus(high)}, and ${fit.length} of the nine secrets still ${known ? "fits" : "fit"}.` : `The ${kept.length} published answers, all between ${minus(-SAFE)} and ${SAFE}. All nine secrets still fit.`}>
        {[0, x(0) + edge].map(from => <rect key={from} x={from} y={0} width={x(0) - edge} height={base} fill={t.fill.dangerSubtle} />)}
        {[0, x(0) + edge].map(from => (tight ? ["thrown", "away"] : ["thrown away"]).map((line, i) => <text key={from + line} x={from + (x(0) - edge) / 2} y={18 + i * 16} textAnchor="middle" {...word} fontWeight={650} fill={t.text.danger}>{line}</text>))}
        <text x={x(0)} y={18} textAnchor="middle" {...word} fontWeight={650} fill={t.text.primary}>published</text>
        <path d={dots} fill={cat[0]} />
        <path d={marks} fill="none" stroke={cat[1]} strokeWidth={tight ? 1.4 : 2.6} strokeLinecap="round" style={{ opacity: all ? 1 : 0, transition: "opacity .6s" }} />
        {!all && !tight && [0, x(0) + edge].map(from => <text key={from} x={from + (x(0) - edge) / 2} y={base - 14} textAnchor="middle" {...word}>nobody sees these</text>)}
        <line x1={0} x2={W} y1={base} y2={base} stroke={t.border.strong} strokeWidth={1.5} />
        {[-SAFE, 0, SAFE].map(v => <text key={v} x={x(v)} y={base + 18} textAnchor="middle" {...word}>{minus(v)}</text>)}
        <g style={{ opacity: all && known ? 1 : 0, transition: "opacity .6s" }}>
          <path d={`M${x(secret - REACH) - cw / 2 + 1} ${base + 26}v10h${41 * cw - 2}v-10M${x(secret)} ${base + 36}v8`} fill="none" stroke={t.text.primary} strokeWidth={2} />
          <text x={x(secret)} y={base + 58} textAnchor="middle" {...word} fontSize={14} fontWeight={650} fill={t.text.primary}>{`the middle is ${minus(secret)}`}</text>
        </g>
        <text x={0} y={tight ? cy - 9 : cy + 21} {...word} fontSize={14}>Secrets that still fit</text>
        {SECRETS.map((s, i) => {
          const on = fit.includes(s), px = cx0 + i * (cell + 4);
          return (
            <g key={s}>
              <rect x={px + 0.75} y={cy + 0.75} width={cell - 1.5} height={31} rx={7} fill={on ? cat[2] : t.bg.base} stroke={on ? cat[2] : t.border.strong} strokeWidth={1.5} strokeDasharray={on ? undefined : "4 4"} />
              <text x={px + cell / 2} y={cy + 21} textAnchor="middle" {...word} fontSize={15} fontWeight={on ? 650 : 400} fill={on ? "#0D0D0D" : t.text.tertiary}>{minus(s)}</text>
              {!on && <line x1={px + 8} x2={px + cell - 8} y1={cy + 25} y2={cy + 7} stroke={t.text.tertiary} strokeWidth={1.5} />}
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "10px 18px", margin: "14px 0 4px", fontFamily: t.font.family, fontSize: 14, color: t.text.secondary }}>
        <label style={{ display: "flex", flex: "1 1 260px", maxWidth: 460, minWidth: 0, alignItems: "center", gap: 12 }}>
          <span style={{ whiteSpace: "nowrap" }}>{`Your secret: ${minus(secret)}`}</span>
          <input type="range" min={-4} max={4} value={secret} aria-label="Your secret number" onChange={e => setSecret(Number(e.target.value))} style={{ flex: "1 1 120px", minWidth: 0, accentColor: t.text.primary }} />
        </label>
        <Button label="400 new masks" onClick={() => setSeed(s => s + 1)} />
      </div>
      <Legend items={[{ color: cat[0], text: "a published answer" }, { color: cat[1], text: "a cross: an answer that was thrown away" }]} />
      <StableCaption index={all ? 1 : 0} items={[
        <><b>What the world sees.</b> The published answers fall between −16 and 16. Every number there is as likely as the next, and the bumps are chance. That is so for each of the nine secrets, so all of them still fit. Slide the secret: nothing gives it away.</>,
        <><b>With the answers that were thrown away.</b> Now the heap has two ends, and its middle is the secret. Slide the secret, and both ends move along.</>,
      ]} />
    </div>
  );
}

/* ---------- The test in a group: ways to handle it, and the traffic for one signature drawn to scale ---------- */
type Way = { id: string; label: string; name: string; bytes: number[]; tags: string[]; what: string; sends: string; cheats: string; price: string };
const WAYS: Way[] = [
  { id: "frost", label: "No test", name: "For comparison: FROST", bytes: [96], tags: ["96 bytes"], what: "The signatures of the first picture have no bad answers, so there is no test.", sends: "Each signer sends 96 bytes.", cheats: "Safe while no more than 16 of the 25 cheat.", price: "The price: a large quantum computer could break it." },
  { id: "list", label: "Plain list", name: "For comparison: a plain list", bytes: [3300], tags: ["3.3 kB"], what: "17 people sign with ML-DSA keys of their own, and all 17 signatures go out.", sends: "Each signer sends 3.3 kB.", cheats: "Safe while no more than 16 of the 25 cheat.", price: "The price: the checker reads 56 kB, and has to know all the members." },
  { id: "skip", label: "Skip it", name: "Skip the test", bytes: [5100], tags: ["5.1 kB"], what: "Every answer goes out, and each leaks a little. So the group takes a new key after about 2,200 signatures. Up to there a proof covers the leaks. The masks here follow a bell curve without sharp ends, so an answer tells less than a failed attempt does above: the attack that note 1 tried needed millions of answers.", sends: "Each signer sends 5.1 kB.", cheats: "Safe while no more than 16 of the 25 cheat.", price: "The price: the checker has to check 17 signatures for every new key, and a key ends as soon as one of its 17 signers crashes." },
  { id: "split", label: "Split it", name: "Split the test", bytes: [267000], tags: ["267 kB"], what: "Three of five people sign, and each of them tests a part. All three parts have to pass at once, which happens in 1 of 12 attempts.", sends: "Each signer sends 267 kB.", cheats: "Safe while no more than 2 of the 5 cheat.", price: "The price: this design works for five people at most." },
  { id: "hide", label: "Hide it", name: "Hide the test", bytes: [363000, 22000], tags: ["363 kB", "22 kB"], what: "The group computes the test on shares. Only the verdict comes out, yes or no.", sends: "Each signer sends 363 kB. Another design sends 22 kB, but computes for 22 seconds or more.", cheats: "Safe while no more than 8 of the 25 cheat. Nine together could work out the key.", price: "The price: all 25 have to help prepare the signatures. In the 22 kB design, losing one of them for good ends the key." },
  { id: "open", label: "Open it", name: "Open the test", bytes: [3400000], tags: ["3.4 MB"], what: "Every answer goes out, but on a dial that wraps around like a clock. A heap on a dial has no ends. So it looks the same for every key, and everyone may run the test.", sends: "Each signer sends 3.4 MB.", cheats: "Safe while no more than 8 of the 25 cheat. Nine together could work out the key.", price: "The price: 35,000 times the traffic of FROST." },
];

function WayPicture({ id, t }: { id: string; t: GrokTheme }) {
  const cat = t.dataviz.categorical, thin = { fill: "none", stroke: t.text.secondary, strokeWidth: 1.5 };
  if (id === "frost") return (
    <>
      {[12, 30, 48].map(y => <g key={y}><path d={`M26 ${y}L58 ${30 + (y - 30) / 4}`} stroke={cat[2]} strokeWidth={1.5} /><circle cx={18} cy={y} r={6.5} fill={cat[2]} /></g>)}
      <rect x={62} y={12} width={28} height={36} rx={3} fill={t.bg.base} stroke={t.text.secondary} strokeWidth={1.5} />
      <path d={SQUIGGLE} transform="translate(76 34)" fill="none" stroke={t.text.accent} strokeWidth={2.5} strokeLinecap="round" />
    </>
  );
  if (id === "list") return (
    <>
      <rect x={19} y={2} width={62} height={56} rx={3} fill={t.bg.base} stroke={t.text.secondary} strokeWidth={1.5} />
      {Array.from({ length: NEED }, (_, i) => <path key={i} d={SQUIGGLE} transform={`translate(${33 + (i % 3) * 18} ${10 + Math.floor(i / 3) * 8.2}) scale(.6)`} fill="none" stroke={t.text.accent} strokeWidth={2.6} strokeLinecap="round" />)}
    </>
  );
  if (id === "skip") return <>{[20, 50, 80].map((x, i) => <path key={x} d={KEY} transform={`translate(${x} 29) scale(.6)`} fillRule="evenodd" fill={i === 1 ? cat[1] : "none"} stroke={i === 1 ? "#0D0D0D" : t.text.secondary} strokeWidth={1.8} strokeDasharray={i === 0 ? "3 3" : undefined} />)}</>;
  if (id === "split") return (
    <>
      {[17, 48, 79].map((x, i) => (
        <g key={x}>
          <path d={`M${x - 11} 30V46H${x + 11}V30`} {...thin} strokeWidth={2} />
          {i < 2 ? <circle cx={x + (i ? 3 : -2)} cy={38} r={5} fill={cat[0]} /> : <path d={`M${x + 13} 14l8 8m0 -8l-8 8`} stroke={cat[1]} strokeWidth={3} strokeLinecap="round" />}
        </g>
      ))}
    </>
  );
  if (id === "hide") return (
    <>
      <rect x={18} y={12} width={44} height={38} rx={5} fill={t.fill.secondary} stroke={t.text.secondary} strokeWidth={2} />
      <circle cx={40} cy={28} r={5} fill={t.text.secondary} /><path d="M40 30V41" stroke={t.text.secondary} strokeWidth={4} strokeLinecap="round" />
      <rect x={58} y={22} width={32} height={19} rx={3} fill={t.bg.base} stroke={t.text.accent} strokeWidth={1.5} />
      <text x={74} y={36} textAnchor="middle" fontSize={13} fontWeight={650} fill={t.text.accent} fontFamily={t.font.family}>yes</text>
    </>
  );
  return (
    <>
      <circle cx={50} cy={30} r={25} {...thin} strokeWidth={2.5} />
      <path d="M37.5 8.35A25 25 0 0 1 62.5 8.35" fill="none" stroke={t.text.danger} strokeWidth={7} />
      <path d="M50 30L66 43" stroke={t.text.primary} strokeWidth={2} /><circle cx={69.5} cy={45.6} r={5} fill={cat[0]} />
    </>
  );
}

function FourWays() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [id, setId] = useState("skip");
  const at = WAYS.findIndex(v => v.id === id), pick = WAYS[at], cols = tight ? 3 : 6, gap = tight ? 8 : 12, pw = (W - (cols - 1) * gap) / cols, ph = tight ? 92 : 108;
  const big = tight ? Math.min(W - 2, 250) : 330, side = (b: number) => big * Math.sqrt(b / 3400000), word = { fontFamily: t.font.family };
  const outlines = [3400000, 363000, 267000, 22000, 5100, 3300];
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${(WAYS.length / cols) * (ph + gap) - gap}`} width="100%" style={{ display: "block" }} role="img" aria-label={`Six ways to sign in a group: ${WAYS.map(v => v.label.toLowerCase()).join(", ")}. Chosen: ${pick.name}.`}>
        {WAYS.map((v, i) => {
          const on = v.id === id, scale = tight ? 0.95 : Math.min(1.15, pw / 112);
          return (
            <g key={v.id} transform={`translate(${(i % cols) * (pw + gap)} ${Math.floor(i / cols) * (ph + gap)})`} {...pressable(`Choose: ${v.name}`, on, () => setId(v.id))}>
              <rect x={1} y={1} width={pw - 2} height={ph - 2} rx={12} fill={on ? t.fill.accentSubtle : t.bg.base} stroke={on ? t.text.accent : t.border.default} strokeWidth={on ? 2.5 : 1.5} />
              <g transform={`translate(${pw / 2 - 50 * scale} ${tight ? 6 : 7}) scale(${scale})`}><WayPicture id={v.id} t={t} /></g>
              <text x={pw / 2} y={ph - 11} textAnchor="middle" {...word} fontSize={tight ? 14 : 15} fontWeight={on ? 700 : 500} fill={t.text.primary}>{v.label}</text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", flexWrap: "wrap", gap: tight ? 6 : 28, alignItems: "center", marginTop: 18 }}>
        <svg viewBox={`0 0 ${big + 2} ${big + 2}`} style={{ display: "block", flex: "0 1 auto", width: `min(${big + 2}px, 100%)`, margin: tight ? "0 auto" : 0 }} role="img" aria-label={`Squares drawn to scale. ${pick.name}: ${pick.tags.join(" or ")} from each signer. FROST with 96 bytes is a dot in the corner, and the largest square is 3.4 MB.`}>
          {outlines.map(b => <rect key={b} x={1} y={1 + big - side(b)} width={side(b)} height={side(b)} fill="none" stroke={t.border.strong} strokeWidth={1} />)}
          {id !== "open" && <text x={12} y={24} {...word} fontSize={14} fill={t.text.secondary}>3.4 MB</text>}
          {pick.bytes.map((b, i) => {
            const s = side(b), inside = s > 60, tx = inside ? 11 : side(363000) + 16, ty = inside ? big - s + 25 : big - side(363000) * 0.42;
            return (
              <g key={b}>
                <rect x={1} y={1 + big - s} width={Math.max(3, s)} height={Math.max(3, s)} fill={cat[i]} />
                {!inside && <line x1={s + 5} y1={big - s - 3} x2={i ? side(363000) - 1 : tx - 6} y2={ty - (i ? 3 : 5)} stroke={i ? "#0D0D0D" : t.text.secondary} strokeWidth={1.5} />}
                <text x={tx} y={ty} {...word} fontSize={17} fontWeight={700} fill={inside ? "#0D0D0D" : t.text.primary}>{pick.tags[i]}</text>
              </g>
            );
          })}
          <rect x={1} y={big - 2} width={3} height={3} fill={t.text.primary} />
        </svg>
        <div style={{ flex: "1 1 280px", minWidth: "min(280px, 100%)", order: tight ? -1 : 0 }}>
          <StableCaption index={at} items={WAYS.map(v => (
            <div style={{ display: "grid", gap: 9 }}>
              <div style={{ fontSize: 17 }}><b>{`${v.name}.`}</b></div>{" "}
              <div>{v.what}</div>{" "}
              <div>{v.sends}</div>{" "}
              <div>{v.cheats}</div>{" "}
              <div>{v.price}</div>
            </div>
          ))} />
        </div>
      </div>
      <Legend items={[{ color: cat[0], text: "what each signer sends for one signature, drawn as an area" }, { color: t.text.primary, text: "the dot in the corner: 96 bytes with FROST" }]} />
    </div>
  );
}

/* ---------- Sixteen boxes that mask a key: one stays shut, real hashes choose which ---------- */
const JOBS = ["Certificate 1041", "Certificate 1042", "Certificate 1043", "Certificate 1044", "Certificate 1045", "Certificate 1046"];
const two = (x: number) => x.toString(16).padStart(2, "0");
const fillBoxes = (seed: number) => { const next = numbers(seed), byte = () => Math.floor(next() * 256), key = byte(), boxes = Array.from({ length: 16 }, byte); return { key, boxes, shown: boxes.reduce((a, b) => a ^ b, key) }; };
type Row16 = ReturnType<typeof fillBoxes>;
/** The first digit of a real SHA-256, over the message and what is already public, names the box that stays shut. */
const shutBox = (job: string, row: Row16) => parseInt(sha256(`${job}|${sha256(row.boxes.join())}|${row.shown}`)[0], 16);
/** Tries every byte for every box that has never been open, and lists the keys that come out. */
const keysLeft = (row: Row16, shut: number[]) => { const rest = row.boxes.reduce((a, b, i) => (shut.includes(i) ? a : a ^ b), row.shown); return shut.length ? Array.from({ length: 256 }, (_, v) => rest ^ v) : [rest]; };
const BOX_TEXT = [
  "The signature holds the 15 open bytes and the masked key. The byte in the shut box can be anything, and so the key can be anything too.",
  "The last message kept another box shut and opened the one that was shut before. Now all 16 bytes are out, and everyone can take the mask off. This is why one row serves one message.",
  "By luck, all messages so far kept the same box shut, so nothing new has come out. For each new message the chance of that is 1 in 16.",
];

function BoxRow() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [seed, setSeed] = useState(5);
  const [signed, setSigned] = useState(1);
  const row = useMemo(() => fillBoxes(seed * 53), [seed]);
  const picks = JOBS.slice(0, signed).map(j => shutBox(j, row)), shut = picks.every(p => p === picks[0]) ? [picks[0]] : [];
  const keys = keysLeft(row, shut), lit = new Set(keys), solved = keys.length === 1;
  const cols = tight ? 8 : 16, pitch = W / cols, bw = tight ? pitch - 8 : Math.min(50, pitch - 8), bh = tight ? 34 : 42, rh = tight ? 78 : 88;
  const cell = 9, word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary }, says = { fontFamily: t.font.family, fontSize: 14, color: t.text.secondary };
  const grid = (on: boolean) => { let d = ""; for (let v = 0; v < 256; v++) if (lit.has(v) === on) d += `M${(v % 16) * cell + 1} ${Math.floor(v / 16) * cell + 1}h${cell - 2}v${cell - 2}h-${cell - 2}z`; return d; };
  return (
    <div ref={box}>
      <div role="img" aria-label={`Signed with this row of boxes: ${picks.map((p, i) => `${JOBS[i]}, box ${p.toString(16)} stays shut`).join("; ")}.`} style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {picks.map((p, i) => <span key={i} style={{ ...says, padding: "6px 12px", borderRadius: 999, background: t.fill.secondary, color: t.text.primary }}>{`${JOBS[i]}: box ${p.toString(16)} stays shut`}</span>)}
      </div>
      <svg viewBox={`0 0 ${W} ${(16 / cols) * rh}`} width="100%" style={{ display: "block" }} role="img" aria-label={shut.length ? `Sixteen boxes. Fifteen are open and show a byte. Box ${shut[0].toString(16)} is shut.` : "Sixteen boxes, and every one of them has been open."}>
        {row.boxes.map((b, i) => {
          const x = (i % cols) * pitch + (pitch - bw) / 2, y = Math.floor(i / cols) * rh + 20, closed = shut.includes(i);
          return (
            <g key={i}>
              <rect x={x} y={y} width={bw} height={bh} rx={4} fill={closed ? cat[1] : t.fill.secondary} stroke={closed ? "#0D0D0D" : t.border.strong} strokeWidth={1.5} />
              {closed ? <><circle cx={x + bw / 2} cy={y + bh / 2 - 3} r={4.5} fill="#0D0D0D" /><path d={`M${x + bw / 2} ${y + bh / 2}v8`} stroke="#0D0D0D" strokeWidth={4} strokeLinecap="round" /></> : <text x={x + bw / 2} y={y + bh / 2 + 6} textAnchor="middle" fontFamily={t.font.mono} fontSize={tight ? 15 : 17} fill={t.text.primary}>{two(b)}</text>}
              <g transform={`translate(${x} ${y})`}><rect x={-2} y={-7} width={bw + 4} height={7} rx={2.5} fill={closed ? cat[1] : t.border.strong} stroke={closed ? "#0D0D0D" : "none"} strokeWidth={1.5} style={{ transform: `rotate(${closed ? 0 : -24}deg)`, transition: "transform .6s" }} /></g>
              <text x={x + bw / 2} y={y + bh + 17} textAnchor="middle" {...word} fontWeight={closed ? 700 : 400} fill={closed ? t.text.primary : t.text.secondary}>{i.toString(16)}</text>
            </g>
          );
        })}
      </svg>
      <div style={{ display: "flex", flexWrap: "wrap", gap: tight ? 18 : 40, alignItems: "center", margin: "14px 0" }}>
        <svg viewBox={`0 0 ${16 * cell} ${16 * cell}`} style={{ display: "block", flex: "0 0 auto", width: 16 * cell }} role="img" aria-label={solved ? "A field of 256 cells, one for each key. A single one is left." : "A field of 256 cells, one for each key. All of them are still possible."}>
          <path d={grid(false)} fill={t.fill.secondary} /><path d={grid(true)} fill={solved ? t.text.danger : cat[2]} />
        </svg>
        <div style={{ display: "grid", gap: 14, flex: "1 1 180px", minWidth: 0 }}>
          <Reading value={`${keys.length} of 256`} label="Keys that still fit, all 256 tried" color={solved ? t.text.danger : cat[2]} />
          <Reading value={solved ? two(keys[0]) : "unknown"} label="The key" color={solved ? t.text.danger : undefined} />
          <div style={says}>{`Published with it: ${two(row.shown)}, the key masked with all 16 bytes`}</div>
        </div>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button label="Sign another message with this row" variant="primary" disabled={signed >= JOBS.length || solved} onClick={() => setSigned(n => n + 1)} />
        <Button label="Fill a new row" onClick={() => { setSeed(s => s + 1); setSigned(1); }} />
      </div>
      <StableCaption index={solved ? 1 : signed > 1 ? 2 : 0} items={[
        <><b>One box is shut.</b> {BOX_TEXT[0]}</>,
        <><b>Every box has been open once.</b> {BOX_TEXT[1]}</>,
        <><b>The same box again.</b> {BOX_TEXT[2]}</>,
      ]} />
    </div>
  );
}

/* ---------- Before and after the message: measured times, played in real time ---------- */
const LONG = 5.2, QUICK = 0.1, STOCK = 4;
const LANES = [{ name: "FAEST", sub: "as it is today", short: "today" }, { name: "FAEST′", sub: "as note 6 proposes", short: "proposed" }];

function TwoLanes() {
  const t = useGrokTheme(), cat = t.dataviz.categorical;
  const { box, w: W, tight } = useRoom();
  const [run, setRun] = useState(0);
  const [used, setUsed] = useState(1);
  const s = useClock(run, LONG + QUICK), stocked = used <= STOCK, busy = s < LONG + QUICK;
  const x0 = tight ? 4 : 168, px = (W - x0 - 40) / 12, x = (sec: number) => x0 + (sec + 6) * px, bar = 38, pitch = tight ? 78 : 66, top = 34 + (tight ? 22 : 0), H = top + 2 * pitch + (tight ? 4 : 14);
  const word = { fontFamily: t.font.family, fontSize: 13, fill: t.text.secondary }, after = stocked ? QUICK : LONG + QUICK, done = [s >= LONG, s >= after];
  const times = [Math.min(s, LONG).toFixed(1), stocked ? Math.min(s, QUICK).toFixed(2) : Math.min(s, after).toFixed(1)];
  const paper = (px0: number, y: number, on: boolean) => (
    <g transform={`translate(${px0} ${y})`} style={{ opacity: on ? 1 : 0, transition: "opacity .25s" }}>
      <rect x={0} y={-17} width={27} height={34} rx={3} fill={t.bg.base} stroke={t.text.success} strokeWidth={2} />
      <path d={SQUIGGLE} transform="translate(13.5 3)" fill="none" stroke={t.text.accent} strokeWidth={2.5} strokeLinecap="round" />
    </g>
  );
  const send = () => { setRun(r => r + 1); setUsed(u => u + 1); };
  return (
    <div ref={box}>
      <svg viewBox={`0 0 ${W} ${H + 24}`} width="100%" style={{ display: "block" }} role="img" aria-label={`Two groups of three computers, far apart, get the same message. FAEST is ready ${times[0]} seconds after it, FAEST′ ${times[1]} seconds after it.`}>
        <defs><pattern id="nl37-stripes" width={7} height={7} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width={7} height={7} fill={cat[0]} opacity={0.35} /><rect width={3} height={7} fill={cat[0]} /></pattern></defs>
        {[-4, -2, 2, 4].map(v => <g key={v}><line x1={x(v)} x2={x(v)} y1={28} y2={H} stroke={t.border.default} strokeDasharray="3 5" />{(!tight || Math.abs(v) === 4) && <text x={x(v)} y={H + 17} textAnchor="middle" {...word}>{v < 0 ? `${-v} s before` : `${v} s after`}</text>}</g>)}
        {LANES.map((lane, i) => {
          const y = top + i * pitch, mid = y + bar / 2, long = i === 0 || !stocked, end = i === 0 ? LONG : after;
          return (
            <g key={lane.name}>
              <text x={0} y={tight ? y - 8 : mid - 2} {...word} fontSize={16} fontWeight={650} fill={t.text.primary}>{lane.name}{tight && <tspan fontSize={13} fontWeight={400} fill={t.text.secondary}>{`, ${lane.short}`}</tspan>}</text>
              {!tight && <text x={0} y={mid + 16} {...word}>{lane.sub}</text>}
              {i === 1 && stocked && <><rect x={x(-0.35 - LONG)} y={y} width={LONG * px} height={bar} rx={5} fill="url(#nl37-stripes)" /><rect x={x(-0.35 - LONG / 2) - (tight ? 38 : 78)} y={mid - 12} width={tight ? 76 : 156} height={24} rx={12} fill={t.bg.base} /><text x={x(-0.35 - LONG / 2)} y={mid + 5} textAnchor="middle" {...word} fontWeight={650} fill={t.text.primary}>{tight ? "any time" : "done before, any time"}</text></>}
              {long && <><rect x={x(0)} y={y} width={LONG * px} height={bar} rx={5} fill="none" stroke={t.border.strong} strokeDasharray="4 4" /><rect x={x(0)} y={y} width={Math.min(s, LONG) * px} height={bar} rx={5} fill={cat[0]} /></>}
              {i === 1 && <rect x={x(long ? LONG : 0)} y={y} width={Math.max(0, Math.min(s - (long ? LONG : 0), QUICK)) * px + (done[1] ? 1 : 0)} height={bar} fill={cat[1]} />}
              {long && s > 2 && <text x={x(0) + 12} y={mid + 5} {...word} fontSize={14} fontWeight={650} fill="#0D0D0D">{tight ? "200 steps" : "200 steps, one after the other"}</text>}
              {paper(x(end) + 8, mid, done[i])}
            </g>
          );
        })}
        <line x1={x(0)} x2={x(0)} y1={24} y2={H + 4} stroke={t.text.primary} strokeWidth={2} />
        <text x={x(0)} y={15} textAnchor="middle" {...word} fontSize={14} fontWeight={650} fill={t.text.primary}>the message arrives</text>
        {busy && <line x1={x(s)} x2={x(s)} y1={24} y2={H + 4} stroke={t.text.danger} strokeWidth={2} />}
      </svg>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "14px 40px", alignItems: "center", margin: "16px 0" }}>
        <Reading value={`${times[0]} s`} label="FAEST, after the message" color={cat[0]} />
        <Reading value={`${times[1]} s`} label="FAEST′, after the message" color={cat[1]} />
        <svg viewBox="0 0 152 44" style={{ display: "block", width: 152 }} role="img" aria-label={`A stock of four prepared signatures, and ${Math.max(0, STOCK - used)} of them are left.`}>
          {Array.from({ length: STOCK }, (_, i) => (
            <g key={i} transform={`translate(${2 + i * 38} 3)`}>
              <rect width={30} height={38} rx={4} fill={i < used ? "none" : cat[2]} stroke={i < used ? t.border.strong : "#0D0D0D"} strokeWidth={1.5} strokeDasharray={i < used ? "3 3" : undefined} />
              {i < used ? <path d="M7 11l16 16m0 -16l-16 16" stroke={t.text.secondary} strokeWidth={2.5} strokeLinecap="round" /> : <path d="M7 12H23M7 19H23M7 26H16" stroke="#0D0D0D" strokeWidth={2} />}
            </g>
          ))}
        </svg>
        <span style={{ fontFamily: t.font.family, fontSize: 14, color: t.text.secondary }}>{`Prepared signatures left: ${Math.max(0, STOCK - used)}`}</span>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Button label="A message arrives" variant="primary" disabled={busy} onClick={send} />
        <Button label="Prepare four more" disabled={busy || used === 0} onClick={() => setUsed(0)} />
      </div>
      <StableCaption index={stocked ? 0 : 1} items={[
        <><b>Prepared in time.</b> FAEST′ did the long part before the message came, and is ready after a tenth of a second. FAEST can only start when the message is there. The clock runs in real time, and the times are those that note 6 measured.</>,
        <><b>The stock is empty.</b> Every message uses up one prepared signature. Without one, FAEST′ has to do the long part now, and has gained nothing.</>,
      ]} />
    </div>
  );
}

export default function ManySigners() {
  return (
    <Page title="Notes 16 · One signature, many signers" width="wide" summary="How a group can sign with a key that is never whole in one place, and why that is hard with ML-DSA, one of the new standards. Two notes work out what it costs, with ML-DSA and with FAEST, a candidate built from AES. Each section opens in plain English; open a fold to go deeper. Facts checked 23 Dec 2026.">

      <Section heading="In plain English">
        <Text>A signing key that sits in one place is one thing to steal. An HSM guards that place well, but the whole key is still inside it. Threshold signing does without such a place: say 25 people each hold a share of the key. Any 17 of them can make a signature, and no place ever needs the whole key.</Text>
        <Text>With signatures like Ed25519 this works well. With ML-DSA, a NIST standard made to withstand quantum computers, it is hard: its signer throws most attempts away, and not even the group may see them. Note 1 maps the ways around that, and what each of them costs. Note 6 turns to FAEST, a signature built from AES, and changes it so that a group can do nearly all the work before the message arrives.</Text>
        <Fold title="New to this? Four words you need" hint="no background needed">
          <Table columns={["Word", "Plain meaning"]} rows={[
            ["Digital signature", "Made with a private key. Anyone can check it with the public key."],
            ["Share", "One piece of a split secret. On its own it looks like a random number."],
            ["Threshold", "How many share holders have to take part."],
            ["Mask", "A fresh random number that hides a secret in a sum. It is used once."],
          ]} />
          <Fold title="Where the hub explains these" level={2}>
            <BulletList items={[
              "Shares, and why one too few says nothing: Notes 11.",
              "HSMs, and the rule that M of N people have to be there: CS 9.",
              "ML-DSA and the other new standards: CS 18. What goes on inside them: Notes 13.",
            ]} />
            <Fold title="Edge case: one signature is not a list of signatures" level={3}>
              <Text>If 17 people each sign with a key of their own, the file carries 17 signatures and shows who signed. A threshold signature is a single one, and it looks as if one person had made it.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="A signature that no one can make alone">
        <Text>Cut a signing key into 25 shares so that any 17 are enough, as in Notes 11. Then leave the shares where they are. Each signer makes a part of the signature with their own share, and the parts are added up. The result is an ordinary signature, and the ordinary check accepts it.</Text>
        <Text>Your browser really does this here, with small numbers. One signer is still missing: press a dashed seat.</Text>
        <SigningRing />
        <Text>The picture is a small version of FROST, a method from 2020 in which each signer sends just 96 bytes.</Text>
        <Text>The quorum of CS 9 is something else: there, cards unlock an HSM, and the whole key is inside it. Secret sharing (Notes 11) is different too, because someone has to put the shares together before the key can be used. Here the key stays in pieces while it signs, and it can even be made in pieces.</Text>
        <Fold title="How it works" hint="why the parts can be added up">
          <Text>The signature in the picture is of the kind that Claus Schnorr invented. Its one secret step is an addition: a fresh random number, the mask, plus the private key times a public number. An addition can be shared out. Every signer does it with a mask of their own and with their share, times a public weight (Notes 11). The sum is what the whole key would have given.</Text>
          <Table columns={["Way", "People hold", "Whole key", "A thief needs"]} rows={[
            ["Cards for an HSM", "Cards that unlock the box", "In the box", "The box or its backup, and enough cards"],
            ["Secret sharing", "Shares of the key", "On the computer that puts it together", "Enough shares, or that computer"],
            ["Threshold signing", "Shares of the key", "Nowhere, if it was made in shares", "Enough of the signers"],
          ]} />
          <Fold title="Technical detail" level={2} hint="FROST, and what the toy leaves out">
            <Text>RFC 9591 writes the rules of FROST down. Like a private key, a mask has a public half. Of the 96 bytes, 64 are the public halves of two masks, and they can go out before the message is known. The other 32 are the signer's part of the signature. An unchanged checker for Ed25519 accepts the result.</Text>
            <BulletList items={[
              "The numbers in the picture have 64 bits. Those of Ed25519 have about 250.",
              "In FROST every signer uses two masks, tied to this one message and this one group. That stops an attack that starts many signatures at the same time.",
              "Here your browser makes the key and cuts it up. A group can also make its key in shares, so that it is never whole anywhere.",
            ]} />
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "A mask is good for one signature, and RFC 9591 forbids using it twice. In FROST, three answers with the same masks give that signer's share away.",
                "The rule also works against you: if nine of the 25 are ill or refuse, nobody can sign.",
                "RSA and ECDSA keys can be shared out too, with other methods. For ECDSA that is more work.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What an ML-DSA signer must not show">
        <Text>At the heart of the signatures above is a sum: the private key times a public number, plus a fresh random number that hides it, the mask. ML-DSA works in nearly the same way. But there the sum, the signer's answer, has to be small, so the masks come from a limited range.</Text>
        <Text>An answer close to either end of that range says something about the key. So the signer tests every answer, throws such a one away and starts again. This is called rejection (Notes 13).</Text>
        <Text>What if somebody sees the answers that were thrown away? In this toy you are the signer, and your secret is a number from −4 to 4. Each of the 400 answers is your secret plus a mask from −20 to 20.</Text>
        <AnswerHeap />
        <Fold title="How it works" hint="why four out of five attempts fail">
          <Text>The toy throws away about one answer in five, because each answer is a single number. ML-DSA-65, the middle size, checks every attempt in 2,816 places, and one number too close to an end spoils all of it. Each place is fine more than 99.9% of the time. All of them together are fine only about once in five attempts.</Text>
          <Fold title="Technical detail" level={2} hint="how much leaks">
            <Text>The standard itself warns that publishing a failed attempt would leak information about the private key. Note 1 tried it out: about 170,000 failed attempts were not enough to work out the key, and about 400,000 were. That is what some 100,000 signatures leave behind.</Text>
            <Text>The toy gets by with 400 answers, because one in five of them falls near an end. In ML-DSA it is fewer than one number in a thousand.</Text>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Four ways around the test">
        <Text>A group is in a bind. No member may see a failed attempt, because it says something about the key. Still, the group has to find out which attempts have failed. Note 1 sorts the ways out by what they do with that test: skip it, split it, hide it or open it.</Text>
        <Text>Pick one. The square shows how much each signer sends for one signature. The numbers are the note's own, and most of them are computed, not measured. Safe means that nobody can forge a signature. A cheat can still make the signing fail.</Text>
        <FourWays />
        <Fold title="How it works" hint="all of it in one table">
          <Table columns={["Design", "Each sends", "Computing", "May cheat"]} rows={[
            ["No test: FROST", "96 bytes", "1.5 ms", "16 of 25"],
            ["Plain list", "3.3 kB", "0.2 ms", "16 of 25"],
            ["Skip it", "5.1 kB", "1.5 ms", "16 of 25"],
            ["Split it", "267 kB", "44 ms", "2 of 5"],
            ["Hide it, less computing", "363 kB", "0.06 s", "8 of 25"],
            ["Hide it, less traffic", "22 kB", "22 s or more", "8 of 25"],
            ["Open it", "3.4 MB", "0.3 s", "8 of 25"],
          ]} />
          <Text>The last column says how many may cheat and still not be able to forge a signature. In some of these designs a single cheater can make the signing fail, and nobody can tell who it was. All but FROST end in ordinary ML-DSA signatures. In the note, the last five designs are called Nilas, Rime, Packed Moulin, Frazil and Gyre. Most of its figures for 17 of 25 are computed, or scaled up from short runs.</Text>
          <Fold title="Technical detail" level={2} hint="when 16 of 25 may cheat">
            <Text>FROST keeps one key for years, and stays safe if 16 of the 25 work for a thief. For the same with ML-DSA, the note's designs send 1.9 to 3.4 MB. One sends about 20 kB, but computes for eight seconds. All of them assume more than ML-DSA itself does.</Text>
            <Text>Can a few kilobytes and a few milliseconds be enough? The note calls that its main open problem. It has no such design, and no proof that there is none.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "Splitting does not work well for large groups in which all but one may cheat. Under certain conditions, the note proves, 17 signers would need at least 60,000 attempts. That is a limit of one way to prove a design safe, not an attack.",
                "The plain list needs no new method. In many cases, the note says, it is the right choice.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="FAEST: open every box but one">
        <Text>FAEST is a candidate in NIST's search for more kinds of signatures. Its private key is an AES key, and its public key is one block of data before and after encryption with it. A signature proves that the signer knows the key, without showing it: a zero-knowledge proof.</Text>
        <Text>At its heart is a row of boxes with random bytes, and all these bytes together mask the key. A hash of the message and the row names one box that stays shut, and the signer opens all the others. In this toy the key is a single byte, and the hash is a real one. FAEST fills new boxes for every signature. What would happen if one row signed twice?</Text>
        <BoxRow />
        <Fold title="How it works" hint="why open boxes prove something">
          <Text>The shut box protects the signer. The open ones protect the checker, who uses them to redo the signer's sums. Someone without the key can make the sums come out right for a few choices of the shut box, but not for the rest. And they cannot choose the box, because a hash does.</Text>
          <Text>With a single row of 16 boxes, a cheat would soon be lucky. A real signature has, for example, 17 rows of 128 or 256 boxes.</Text>
          <Fold title="Technical detail" level={2} hint="size and status">
            <BulletList items={[
              "At the lowest security level, a FAEST signature has 3.5 to 5.2 kB, depending on the variant, and a public key 32 bytes. With ML-DSA-44 it is 2.4 kB and 1.3 kB.",
              "The boxes grow out of one short secret, like the leaves of a tree. About a hundred branches are enough to open all but the shut ones.",
              "NIST asked for more kinds of signatures in 2022, and 40 entered its first round. In May 2026 nine reached the third, FAEST among them, and one has been withdrawn since. None is a standard yet.",
            ]} />
            <Fold title="Edge case: what the toy leaves out" level={3}>
              <Text>The toy does not show that the masked key fits the public key. In FAEST a second step proves that, by checking the whole AES computation on masked bytes. And a real box holds far more than one byte, so nobody can try out what is in the shut one.</Text>
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="Do the work before the message arrives">
        <Text>Can a group sign with FAEST? Whoever sees into a shut box can work out the key. So three computers, each with a share of the key, fill the boxes together, and each holds only a share of what goes in. That takes 200 steps, each waiting for the one before.</Text>
        <Text>In FAEST the message comes in first: even the bytes in the boxes depend on it. So all of this has to wait for it. Note 6 proposes a change, called FAEST′ (say "FAEST prime"): the message comes in last, and decides only which boxes stay shut. So the boxes can be filled in advance. Here two groups get the same message.</Text>
        <TwoLanes />
        <Fold title="How it works" hint="a stock of prepared signatures">
          <Text>A set of boxes that waits for its message is called a presignature. It is good for one message: a second one would open the shut boxes, and the whole key would be out. With FROST such a mistake costs less, because it gives away only one signer's share.</Text>
          <Text>So before answering, each signer has to write down which message a presignature is for. That record must never be lost. A computer that is restored from an old backup has forgotten it, and can cost the group its key.</Text>
          <Fold title="Technical detail" level={2} hint="what was measured, and how">
            <Text>This is what each computer sends once the message is there, and how long the signature then takes.</Text>
            <Table columns={["Way", "Each sends", "Nearby", "Far apart"]} rows={[
              ["FAEST, by all three computers", "13 MB", "77 ms", "5.2 s"],
              ["FAEST′, by two of them", "1.8 kB", "4.0 ms", "0.10 s"],
            ]} />
            <Text>All of this ran on one machine that imitated the network, with the variant FAEST-EM-128f, which uses AES in a slightly different way. Nearby means 0.2 milliseconds for a message there and back, far apart means 50.</Text>
            <Text>All three computers prepare a presignature, at most one of them may cheat, and the two that will sign are named in advance. Preparing costs each of them 13 MB, and about 110 times the computing of a single signer.</Text>
            <Fold title="Edge cases" level={3}>
              <BulletList items={[
                "FAEST′ is not FAEST. It needs a checker of its own, and separate keys.",
                "If a fault makes the random numbers repeat, FAEST′ gives its key away. FAEST withstands that better, because its boxes depend on the message.",
                "A root key that rarely signs can wait five seconds. For that, the note says, FAEST as it is could be enough.",
              ]} />
            </Fold>
          </Fold>
        </Fold>
      </Section>

      <Section heading="What the notes add">
        <Text>Both notes are engineering projects, with write-ups, programs and proofs. Note 1 maps the ways to make an ordinary ML-DSA signature in a group, and works out 35 designs. Note 6 claims that one small change makes FAEST practical for groups. It also offers a proof that FAEST itself cannot be forged. The proof takes the hash function to be ideal, and some of what it assumes about AES is made just for FAEST.</Text>
        <Trust>Lean, a program that goes through proofs line by line, has checked large parts of both notes, but for models of the designs and under stated assumptions. An outside audit, made with AI help, rebuilt the core of note 6's Lean proofs, and only a part of note 1's. It found no false theorem, but it reports that note 1's stored check results do not match the published files. We found no review of the new designs by independent experts up to 23 Dec 2026.</Trust>
        <Fold title="A map with 35 designs" hint="note 1">
          <Text>Group signing for ML-DSA was known before. One published method serves up to six signers; others serve more but, by the note's account, send far more data or promise less. The note claims designs for 17 of 25 and beyond, and puts a price on each. An unchanged check for ML-DSA-65 has to accept the result.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>One idea makes a hidden test affordable. If the masks follow a bell curve, the whole test comes down to a single number. The group prepares shares for it before the message is known. After that it opens one masked value, and learns yes or no.</Text>
            <Text>What the members see of a failed attempt could have been made up without the key, so it teaches them nothing. From there the note argues that whoever forges a signature of the group could forge an ordinary one as well.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "It does not break ML-DSA, and it does not change it.",
                "It does not get down to the price of FROST for a key that lasts for years.",
                "How far the proofs reach differs from design to design. The note lists that itself.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(1)]} />
        </Fold>
        <Fold title="A change to FAEST, and a proof" hint="note 6">
          <Text>The method for groups is called Potluck. Three computers prepare presignatures, and later two of them sign in about a tenth of a second, even far apart. A second paper gives a proof for FAEST, version 3. On the way it repairs four steps in the proofs that came with FAEST. A project at Cloudflare had found one of these gaps before. None of the four gives an attack, the note says.</Text>
          <Text>Markku-Juhani Saarinen keeps a public list of weak points in NIST's candidates. It files the four gaps under low severity, and sees no way from them to a forgery or to the key.</Text>
          <Fold title="How the proof works" level={2}>
            <Text>Whoever wants to forge has to ask the hash function about certain secret values, or be very lucky. The AES key can be read off from such a question. So a successful forger has in fact found the key, and finding an AES key from one encrypted block is assumed to be out of reach.</Text>
            <Fold title="What it does not say" level={3}>
              <BulletList items={[
                "FAEST′ is only a proposal. We found no answer to it from the team behind FAEST. Two other candidates, SDitH and MQOM, already take the message in last.",
                "Against quantum computers the proof is weaker. At best it covers about 2⁵⁰ questions to the hash function, while the best attack the note knows needs about 2⁶⁴.",
                "For a small group, and if the checker may be changed, two or three separate signatures are simpler. The note says that too.",
              ]} />
            </Fold>
          </Fold>
          <LinkCards links={[noteCard(6)]} />
        </Fold>
      </Section>

      <Section heading="Who is who">
        <Text>The people behind the shares, the masks and the boxes.</Text>
        <People people={PEOPLE} />
        <Fold title="A root CA with a split key" hint="1997, long before FROST">
          <Text>In May 1997 Mastercard and Visa picked two companies, CertCo and Spyrus, for the root CA of SET, their plan for card payments on the web. The root key was made on one hardware token and then split. From then on, several tokens each made a part of an RSA signature, and the parts were joined.</Text>
          <Text>Diana Smetters, who had worked there, looked back in 2010. The tokens were meant to sit in different parts of the world, but the system turned out to be "way too hard to use that way". SET itself never caught on.</Text>
        </Fold>
        <Fold title="Chefs and a potluck" hint="the names in note 6">
          <Text>FAEST sounds like a feast, and its website plays with that: it invites you to join in, and lists the twelve authors as chefs. Note 6 seems to play along. A potluck is a meal to which every guest brings a dish, and with Potluck every computer brings a part of the signature.</Text>
        </Fold>
      </Section>

      <Section heading="Say it in plain words">
        <BulletList items={[
          "With threshold signing, any 17 of 25 people can make one ordinary signature, and no place ever needs the whole key.",
          "The cards of an HSM are something else: they unlock a box with the whole key in it.",
          "With signatures like Ed25519, a group needs little: 96 bytes from each signer.",
          "An ML-DSA signer throws away about four of five attempts, and in a group nobody may see them. Note 1 maps the ways around that, from a few kilobytes to megabytes for each signer.",
          "Note 6 proposes FAEST′, so that a group can prepare its signatures in advance. Each of them is good for one message only.",
          "None of this changes a certificate today, and none of it makes ML-DSA weaker. A plain list of signatures is often good enough, says note 1.",
        ]} />
      </Section>

      <Section heading="Key terms" collapsible>
        <Table columns={["Term", "Quiz-ready definition"]} rows={TERMS} />
      </Section>

      <Section heading="Related pages and sources">
        <LinkCards links={[
          { title: "Notes 11 · Splitting a secret between friends", href: "#/lesson/32" },
          { title: "Notes 13 · The replacements: ML-KEM, ML-DSA and FrodoKEM", href: "#/lesson/34" },
          { title: "CS 9 · HSMs (backup, quorum, high availability and the cloud)", href: "#/lesson/9?s=backup-quorum-high-availability-and-the-cloud" },
          { title: "CS 9 · HSMs (offline roots and key ceremonies)", href: "#/lesson/9?s=protecting-ca-keys-offline-roots-and-key-ceremonies" },
          { title: "CS 18 · The NIST post-quantum standards", href: "#/lesson/18?s=the-nist-post-quantum-standards" },
        ]} />
        <Fold title="Sources" hint="the notes, the papers, the standards and the people">
          <LinkCards links={[
            noteCard(1), noteCard(6),
            { title: "FROST (Komlo and Goldberg)", site: "IACR ePrint", href: "https://eprint.iacr.org/2020/852" },
            { title: "RFC 9591: FROST", site: "RFC Editor", href: "https://www.rfc-editor.org/rfc/rfc9591" },
            { title: "FIPS 204: ML-DSA", site: "NIST", href: "https://csrc.nist.gov/pubs/fips/204/final" },
            { title: "Efficient Threshold ML-DSA (Celi, del Pino, Espitau, Niot and Prest)", site: "IACR ePrint", href: "https://eprint.iacr.org/2026/013" },
            { title: "A Survey of ECDSA Threshold Signing (Aumasson, Hamelink and Shlomovits)", site: "IACR ePrint", href: "https://eprint.iacr.org/2020/1390" },
            { title: "FAEST", site: "the team's website", href: "https://faest.info/" },
            { title: "The chefs of FAEST", site: "the team's website", href: "https://faest.info/authors.html" },
            { title: "Additional digital signatures, round 3", site: "NIST", href: "https://csrc.nist.gov/projects/pqc-dig-sig/round-3-additional-signatures" },
            { title: "FAEST in the list of weak points (Saarinen)", site: "ngcc.dev", href: "https://ngcc.dev/nist/reports/FAEST-13.html" },
            { title: "An outside audit, made with AI help", site: "GitHub", href: "https://github.com/rpinho/crypto-notes-audit" },
            { title: "The root key of SET, remembered (Smetters, 2010)", site: "Cryptography mailing list", href: "https://www.metzdowd.com/pipermail/cryptography/2010-August/016387.html" },
            { title: "CertCo gets the root CA of SET (May 1997)", site: "American Banker", href: "https://www.americanbanker.com/news/bt-spinoff-ot-provide-set-digital-certification-for-mastercard-visa" },
            { title: "Secure Electronic Transaction", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Secure_Electronic_Transaction" },
            { title: "Claus Schnorr", site: "Wikipedia", href: "https://en.wikipedia.org/wiki/Claus_P._Schnorr" },
            { title: "Chelsea Komlo", site: "own page", href: "https://www.chelseakomlo.com/" },
            { title: "Ian Goldberg", site: "University of Waterloo", href: "https://cs.uwaterloo.ca/~iang/" },
            { title: "Vadim Lyubashevsky", site: "IBM Research", href: "https://research.ibm.com/people/vadim-lyubashevsky" },
            { title: "Markku-Juhani Saarinen", site: "own page", href: "https://mjos.fi/" },
          ]} />
        </Fold>
      </Section>
    </Page>
  );
}
