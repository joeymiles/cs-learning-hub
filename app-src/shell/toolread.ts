/* Reads the output of command-line tools one line at a time and says what each line means.
   The same reader serves the simulated runs of the Toolbox page and output the learner pastes in.
   Every meaning is data (the "rules" of app-src/content/toolbox.json): a tool, a pattern for one trimmed line and a
   sentence. The first rule that matches wins, so specific rules come before general ones in that file.
   Nothing here touches the network or storage: text goes in, an explanation comes out. */
import DATA from "../content/toolbox.json";

export type Tone = "ok" | "bad" | "info";
type DateKind = "expiry" | "soon" | "start" | "crl" | "sshto";
type RawRule = { tool: string; re: string; mean: string; tone: Tone; date?: { g: number; kind: DateKind; from?: number }; weak?: boolean; noise?: boolean; sim?: boolean };
type Rule = RawRule & { rx: RegExp; at: number };
export type Read = { text: string; mean: string; tone: Tone; rule: number };
type ToolInfo = { id: string; name: string };
type ReadOpts = { now: number; utc?: boolean };

export const TOOLS = (DATA as unknown as { tools: ToolInfo[] }).tools;
const RULES: Rule[] = (DATA as unknown as { rules: RawRule[] }).rules.map((r, at) => ({ ...r, rx: new RegExp(r.re), at }));
const BY_TOOL = new Map<string, Rule[]>();
for (const r of RULES) { const l = BY_TOOL.get(r.tool) || []; l.push(r); BY_TOOL.set(r.tool, l); }
const ANY = BY_TOOL.get("any") || [];

/** A pasted line longer than this is cut before it is matched, so no pattern runs over a huge line. */
const MAX_LINE = 600;
export const MAX_PASTE = 300_000;
const MAX_LINES = 1500;
/** Key material is never read: the page empties the box when it sees any of these. */
export const HOLDS_KEY = /PRIVATE KEY|Private-Key:|PuTTY-User-Key-File|Private-Lines:|^[ \t]*(?:priv|privateExponent|prime[12]|exponent[12]|coefficient|seed):[ \t]*\r?$|^[ \t]*tls\.key:/m;
const DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The time a tool printed, in milliseconds, or NaN when the form is not one of the three read here:
    OpenSSL and curl (Nov 20 00:00:00 2026 GMT), Java (Fri Nov 20 00:00:00 UTC 2026; any other zone name is read as
    this computer's clock) and ISO (2026-12-10T12:11:23, with Z or without; without Z it is the clock of the machine
    that printed it). */
function parseWhen(s: string, utc?: boolean): number {
  let m = /^([A-Z][a-z]{2}) +(\d{1,2}) (\d\d):(\d\d):(\d\d) (\d{4}) GMT$/.exec(s);
  if (m && MONTHS.includes(m[1])) return Date.UTC(+m[6], MONTHS.indexOf(m[1]), +m[2], +m[3], +m[4], +m[5]);
  m = /^[A-Z][a-z]{2} ([A-Z][a-z]{2}) (\d{1,2}) (\d\d):(\d\d):(\d\d) (\S{1,12}) (\d{4})$/.exec(s);
  if (m && MONTHS.includes(m[1])) {
    const p = [+m[7], MONTHS.indexOf(m[1]), +m[2], +m[3], +m[4], +m[5]] as const;
    return m[6] === "UTC" || m[6] === "GMT" || utc ? Date.UTC(...p) : new Date(...p).getTime();
  }
  m = /^(\d{4})-(\d\d)-(\d\d)[T ](\d\d):(\d\d)(?::(\d\d)(?:\.\d+)?)?(Z?)$/.exec(s);
  if (m) {
    const p = [+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)] as const;
    return m[7] || utc ? Date.UTC(...p) : new Date(...p).getTime();
  }
  return NaN;
}

function span(ms: number): string {
  const d = Math.floor(ms / DAY);
  if (d >= 2) return `${d} days`;
  const h = Math.floor(ms / 3_600_000);
  if (h >= 2) return `${h} hours`;
  return "less than two hours";
}

/** What the date on a line adds to its meaning, measured against the clock in use. */
function dated(kind: DateKind, when: number, from: number, o: ReadOpts): { add: string; tone?: Tone } {
  if (Number.isNaN(when)) return { add: "" };
  const left = when - o.now;
  if (kind === "start") return left > 0 ? { add: ` It starts in ${span(left)}: until then clients reject it. If that seems wrong, check this machine's clock.`, tone: "bad" } : { add: "" };
  if (kind === "expiry") {
    if (left < 0) return { add: ` That was ${span(-left)} ago: it has expired.`, tone: "bad" };
    return { add: ` That is ${span(left)} from now.` };
  }
  if (kind === "soon") {      // a date that needs action well ahead, such as a domain registration
    if (left < 0) return { add: ` That was ${span(-left)} ago.`, tone: "bad" };
    return left < 30 * DAY ? { add: ` That is only ${span(left)} from now.`, tone: "bad" } : { add: ` That is ${span(left)} from now.`, tone: "ok" };
  }
  if (kind === "crl") {
    if (left < 0) return { add: ` That time passed ${span(-left)} ago, so a client that must check revocation rejects this list.`, tone: "bad" };
    return { add: ` That is ${span(left)} from now, so the list is current.`, tone: "ok" };
  }
  if (!Number.isNaN(from) && from > o.now) return { add: ` The window opens in ${span(from - o.now)}: it is refused until then.`, tone: "bad" };
  if (left < 0) return { add: ` The window closed ${span(-left)} ago: it is no longer accepted.`, tone: "bad" };
  return { add: ` It is inside the window, with ${span(left)} left.`, tone: "ok" };
}

function apply(r: Rule, line: string, o: ReadOpts): Read | null {
  const m = r.rx.exec(line);
  if (!m) return null;
  let mean = r.mean.replace(/\$(\d)/g, (_, d: string) => (m[+d] === undefined ? "" : m[+d]));
  let tone = r.tone;
  if (r.date) {
    const raw = m[r.date.g] || "";
    // Java prints a zone name (CET, EST, IST) that cannot be turned into an offset: parseWhen counts it on this
    // computer's clock, which is exact for output of this machine and about a day out at most for any other
    const loose = !o.utc && /^[A-Z][a-z]{2} [A-Z][a-z]{2} \d{1,2} \d\d:\d\d:\d\d (?!UTC |GMT )\S+ \d{4}$/.test(raw);
    const when = parseWhen(raw, o.utc);
    const x = dated(r.date.kind, when, r.date.from ? parseWhen(m[r.date.from] || "", o.utc) : NaN, o);
    const near = loose && Math.abs(when - o.now) < DAY;
    mean += near ? " That is within a day of now: work out the exact time from the zone on the line." : x.add + (loose && x.add ? " (Counted on this computer's clock, so it can be a day out.)" : "");
    if (x.tone && !near) tone = x.tone;
  }
  return { text: line, mean, tone, rule: r.at };
}

/** The meaning of one output line for one tool, or null when no rule knows it. With wide, the firm rules of the
    other tools are tried as well: pasted text often holds the output of more than one command. With wide (pasted
    text) the rules marked sim, which explain this app's own placeholders, are skipped. */
function explain(tool: string, raw: string, o: ReadOpts, wide = false): Read | null {
  const line = raw.trim().slice(0, MAX_LINE);
  if (!line || /^-+$/.test(line)) return null;
  for (const r of BY_TOOL.get(tool) || []) { const x = apply(r, line, o); if (x) return x; }
  for (const r of ANY) { if (wide && r.sim) continue; const x = apply(r, line, o); if (x) return x; }
  if (wide) for (const r of RULES) { if (r.tool !== tool && r.tool !== "any" && !r.weak) { const x = apply(r, line, o); if (x) return x; } }
  return null;
}

const COMMAND = /^\s*(?:\$|#|>|PS [^>]*>|[A-Za-z]:\\[^>]*>)?\s*(?:sudo\s+)?(openssl|curl|dig|nslookup|keytool|certutil|ssh-keygen|whois)(?:\.exe)?\b/i;

/** Which tool printed this text: the tool whose firm rules match the most lines. A command line pasted with the
    output decides when its tool explains at least half as many lines as the best one; it does not when the command
    only fetched something another reader knows better (curl fetching a DNS or RDAP answer). Empty when nothing matches. */
function detectTool(text: string): string {
  const lines = text.split("\n", MAX_LINES).map(l => l.trim().slice(0, MAX_LINE)).filter(Boolean);
  let hint = "";
  for (const l of lines.slice(0, 5)) {
    const m = COMMAND.exec(l);
    if (m && BY_TOOL.has(m[1].toLowerCase())) { hint = m[1].toLowerCase(); break; }
  }
  let best = "", top = 0, hinted = 0;
  for (const [tool, rules] of BY_TOOL) {
    if (tool === "any") continue;
    const firm = rules.filter(r => !r.weak);
    let n = 0;
    for (const l of lines) if (firm.some(r => r.rx.test(l))) n++;
    if (tool === hint) hinted = n;
    if (n > top) { top = n; best = tool; }
  }
  return hint && hinted * 2 >= top ? hint : best;
}

/** total: the lines that could have a meaning (not blank, not the Base64 body of a certificate).
    long: the lines that were cut at MAX_LINE characters. */
export type Report = { tool: string; lines: (Read | { text: string; mean: ""; tone: "info"; rule: -1 })[]; known: number; total: number; bad: number; cut: boolean; long: number };

/** Reads a whole output. tool "" means: work out which tool it is. Lines keep their own indentation in text. */
export function readOutput(text: string, tool: string, o: ReadOpts, wide = true): Report {
  const all = text.replace(/\r\n?/g, "\n").trimEnd().split("\n");
  const cut = all.length > MAX_LINES;
  const src = cut ? all.slice(0, MAX_LINES) : all;
  const picked = tool || detectTool(src.join("\n"));
  let known = 0, bad = 0, total = 0, long = 0, inPem = false;
  const lines = src.map(l => {
    if (l.trimEnd().length > MAX_LINE) long++;
    const shown = l.slice(0, MAX_LINE).trimEnd();
    const none = { text: shown, mean: "" as const, tone: "info" as const, rule: -1 as const };
    const trimmed = l.trim();
    if (/^-----END /.test(trimmed)) inPem = false;
    else if (inPem && /^[A-Za-z0-9+/=]{1,80}$/.test(trimmed)) return none;   // the Base64 body: nothing to explain
    else inPem = false;                                // anything else ends the block, also when its END line is missing
    if (/^-----BEGIN /.test(trimmed)) inPem = true;
    if (trimmed && !/^-+$/.test(trimmed)) total++;
    const x = explain(picked, l, o, wide);
    if (!x) return none;
    known++; if (x.tone === "bad") bad++;
    return { ...x, text: shown };
  });
  return { tool: picked, lines, known, total, bad, cut, long };
}

/** For "compare with the healthy run": which lines of a and b have no partner in the other, by longest common
    subsequence. Lines that a noise rule matches (byte counts and the like) count as equal to each other. */
export function diffLines(a: Read[], b: Read[]): { a: boolean[]; b: boolean[] } {
  const key = (x: Read) => (x.rule >= 0 && RULES[x.rule].noise ? `#${x.rule}` : x.text.trim());
  const ka = a.map(key), kb = b.map(key);
  const n = ka.length, m = kb.length;
  const t: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) t[i][j] = ka[i] === kb[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const da = new Array<boolean>(n).fill(true), db = new Array<boolean>(m).fill(true);
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (ka[i] === kb[j]) { da[i] = false; db[j] = false; i++; j++; }
    else if (t[i + 1][j] >= t[i][j + 1]) i++;
    else j++;
  }
  // a blank line or a rule of dashes is never a difference worth marking
  ka.forEach((k, x) => { if (!k || /^-+$/.test(k)) da[x] = false; });
  kb.forEach((k, x) => { if (!k || /^-+$/.test(k)) db[x] = false; });
  return { a: da, b: db };
}
