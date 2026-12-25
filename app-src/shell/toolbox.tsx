/* Toolbox: the commands and public sites people use to answer questions about certificates.
   Each task is a question ("What chain does this server send?"), the real command for it on Linux, macOS and Windows,
   and simulated runs of that command against one made-up shop: a healthy run and the common broken ones, with every
   output line explained. A third view reads output the learner pastes in, with the same line reader (toolread.ts).
   The app runs no command and looks nothing up: every output is data in app-src/content/toolbox.json, which
   tooling/validate_data.py checks. What the learner types or pastes stays in this page's memory and is never stored. */
import { useEffect, useMemo, useRef, useState } from "react";
import { Page, Section, Text, Callout, CodeBlock, LinkCards, Button, Segmented, Toggle, Fold, Marked, useGrokTheme } from "../kit";
import { go, entryNote, noteOnEntry } from "./nav";
import { LESSONS, LEVEL_INFO } from "./registry";
import type { LevelKey } from "./registry";
import { BuzanMap, GROUP_START, useMapColors } from "./buzan";
import type { MapBranch } from "./buzan";
import { lessonQuestions, partQuestions, resultsOf, summarise } from "./know";
import type { Boot } from "./main";
import type { QBank, QuizConfig } from "./quiz";
import { linkHref } from "./cases";
import type { CaseLink } from "./cases";
import { giveCert } from "./certhand";
import { useNow } from "./clock";
import { TOOLS, readOutput, diffLines, HOLDS_KEY, MAX_PASTE } from "./toolread";
import type { Read, Report } from "./toolread";
import DATA from "../content/toolbox.json";

type Os = "linux" | "windows";
type Cmd = { os: Os | "any"; label: string; cmd: string; note: string };
type Run = { id: string; label: string; kind: "healthy" | "broken" | "compare"; source: "captured" | "written"; tool: string; prompt: string; output: string; look: string[]; verdict: string; toCert?: boolean; nowrap?: boolean; noCompare?: boolean };
type ToolTask = { id: string; short: string; group: string; question: string; why: string; file: string; host?: string; commands: Cmd[]; runs: Run[]; learn: CaseLink[] };
type Group = { id: string; name: string; ask: string; blurb: string };
type Site = { name: string; url: string; what: string; tells: string };
type Box = { clock: string; captured: string; groups: Group[]; tasks: ToolTask[]; sites: Site[] };

const BOX = DATA as unknown as Box;
export const TOOL_TASKS = BOX.tasks;
export const TOOL_GROUPS = BOX.groups;
/** "Today" inside every simulated run. The made-up shop's dates are fixed, so its clock is fixed too. */
const WORLD_NOW = Date.parse(BOX.clock);
const WORLD_DAY = new Date(WORLD_NOW).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const SOURCE: Record<Run["source"], string> = {
  captured: "Output of a real run in a lab that played the shop",
  written: "Written for this page in the tool's own layout",
};
const toolName = (id: string) => (TOOLS.find(t => t.id === id) || { name: id }).name;
export const toolsOf = (t: ToolTask) => [...new Set(t.commands.map(c => c.label.replace(/,.*$/, "")))].join(", ");
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// What the learner typed for the command builder. Kept for the visit only, in memory: never stored, never sent.
let HOST = "";
const FILES: Record<string, string> = {};      // one name per kind of file (task.file), so a certificate name is not put where a keystore goes
let OS: Os = typeof navigator !== "undefined" && /Win/i.test(navigator.platform || "") ? "windows" : "linux";

/** A host name out of whatever was typed: a pasted address loses its scheme, path and port. Empty when the rest is
    not a plain host name, so nothing odd can end up inside a command the learner copies into a shell. */
function cleanHost(raw: string): string {
  const rest = raw.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/[/?#].*$/, "");
  if (rest.includes("@")) return "";                       // user:password@host is not a host name
  const h = rest.replace(/:\d*$/, "").replace(/\.$/, "").toLowerCase();
  if (!/^[a-z0-9.-]{1,253}$/.test(h) || /^[.-]|[.-]$|\.\./.test(h)) return "";
  return h;
}
/** The port in what was typed when it is not 443, else "". */
function typedPort(raw: string): string {
  const m = /:(\d{1,5})$/.exec(raw.trim().replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/[/?#].*$/, ""));
  return m && m[1] !== "443" ? m[1] : "";
}
/** A file name or path with no spaces, quotes or shell characters, and no hyphen in front (a tool would read it as
    an option). Empty when it has any. A Windows path is put in double quotes (see fill); a doubled or closing
    backslash would not survive them in Git Bash, and the Linux and macOS shell takes no backslash at all. */
function cleanFile(raw: string, os: Os = "windows"): string {
  const f = raw.trim();
  if (f.startsWith("-") || f.endsWith("\\") || f.includes("\\\\")) return "";
  return (os === "windows" ? /^[A-Za-z0-9._~/\\:-]{1,200}$/ : /^[A-Za-z0-9._~/:-]{1,200}$/).test(f) ? f : "";
}
function fill(cmd: string, host: string, file: string, hint: string, hostHint = "www.example.com"): string {
  const f = file || hint;
  // quoted when it holds a backslash: cmd and PowerShell accept the quotes, and in Git Bash the backslashes survive
  return cmd.split("{host}").join(host || hostHint).split("{file}").join(f.includes("\\") ? `"${f}"` : f);
}

function Lines({ rep, look, marks, all, id, nowrap }: { rep: Report; look: string[]; marks?: boolean[]; all: boolean; id?: string; nowrap?: boolean }) {
  // the opened line belongs to the report it was opened in: another run or other pasted text starts closed
  const [open, setOpen] = useState<{ of: Report; i: number } | null>(null);
  const at = open && open.of === rep ? open.i : -1;
  return (
    <ol className={"tb-lines" + (nowrap ? " tb-nowrap" : "")} id={id} tabIndex={-1} aria-label="Output">
      {rep.lines.map((l, i) => {
        const isLook = !!l.text.trim() && look.some(s => l.text.includes(s));
        const shown = !!l.mean && (all || at === i);
        const cls = "tb-line" + (l.mean ? " tb-" + l.tone : "") + (isLook ? " tb-look" : "") + (marks && marks[i] ? " tb-diff" : "");
        return (
          <li key={i} className={cls} style={{ animationDelay: `${Math.min(i * 14, 420)}ms` }}>
            {marks && marks[i] && <span className="sr-only">Differs: </span>}
            {l.mean
              ? <button type="button" className="tb-text" aria-expanded={shown} aria-label={l.tone === "bad" ? `Problem: ${l.text}` : l.tone === "ok" ? `Good: ${l.text}` : undefined} onClick={() => setOpen(at === i ? null : { of: rep, i })}>{l.text}</button>
              : <span className="tb-text">{l.text || String.fromCharCode(160)}</span>}
            {shown && <div className="tb-mean">{l.tone === "bad" ? <b>Problem. </b> : l.tone === "ok" ? <b>Good. </b> : null}<Marked>{l.mean}</Marked></div>}
          </li>
        );
      })}
    </ol>
  );
}

const simulated = (r: Run): Report => readOutput(r.output, r.tool, { now: WORLD_NOW, utc: true }, false);

function Terminal({ run, rep, marks, all, ran, onRun, head }: { run: Run; rep: Report; marks?: boolean[]; all: boolean; ran: boolean; onRun?: () => void; head?: string }) {
  const page = run.prompt.startsWith("Browser: ");     // a website, not a command: the "prompt" is the address
  return (
    <div className="tb-term" data-run={run.id} data-ran={ran ? "yes" : "no"}>
      <div className="tb-term-head"><span className="tb-sim">{head || (page ? "Simulated page" : "Simulated run")}</span><span>{`${toolName(run.tool)} · ${SOURCE[run.source]}`}</span></div>
      <div className="tb-prompt"><code>{page ? run.prompt.slice(9) : run.prompt}</code>{!ran && onRun && <button type="button" className="kit-btn kit-btn-primary" id="btn-tool-run" onClick={() => { onRun(); setTimeout(() => (document.querySelector(`[data-run="${run.id}"] .tb-lines`) as HTMLElement | null)?.focus({ preventScroll: true }), 0); }}>{page ? "Show the page" : "Run"}</button>}</div>
      {ran && <Lines rep={rep} look={run.look} marks={marks} all={all} nowrap={run.nowrap} />}
    </div>
  );
}

/** The two pages for the learner's own material. words: what each page gives, for the Tool map. */
const OWN: { id: string; short: string; href: string; lesson: number; what: string; words: { label: string; text: string }[] }[] = [
  { id: "decode", short: "Decode a certificate", href: "#/cert", lesson: 4, what: "Paste a certificate, or a whole chain, and read every field.", words: [
    { label: "The chain", text: "Paste several certificates at once to see who issued whom." },
    { label: "What stands out", text: "The points worth a look, such as an end date that is near." },
    { label: "Every field", text: "What each field says and what it is for." },
    { label: "Stays on this page", text: "Decoded on this computer, not saved and not sent. Never paste a private key." },
  ] },
  { id: "read", short: "Read your own output", href: "#/toolbox/read", lesson: 5, what: "Paste what a command printed and read it line by line.", words: [
    { label: `${TOOLS.length} tools`, text: "It knows their usual output, and can work out which one printed yours." },
    { label: "What stands out", text: "The lines that show a problem come first." },
    { label: "Line by line", text: "Each line it knows, with its meaning." },
    { label: "Stays on this page", text: "Not saved and not sent. Never paste a private key or a password." },
  ] },
];
/** The first sentence of a run's verdict: what the run shows, for its line on the Tool map. */
const gist = (r: Run): string => (/^[\s\S]*?[.!?](?=\s|$)/.exec(r.verdict) || [r.verdict])[0];
/** A question takes the level of the lesson that explains it, so the map can use the level colors every map has. */
const levelOfLesson = (n: number): LevelKey => LESSONS[n - 1].level || "beginner";
const levelOf = (t: ToolTask): LevelKey => levelOfLesson(t.learn.length ? t.learn[0].n : 5);

export function ToolboxHome({ boot, questions, start }: { boot: Boot; questions: QBank | null; start: (c: QuizConfig) => void }) {
  const colors = useMapColors(boot);
  const branches = useMemo((): MapBranch[] => {
    const bank = questions ? questions.questions : null, r = resultsOf(boot);
    const know = (ids: string[]) => (bank ? summarise(ids, r.stats, r.deck) : undefined);
    return [
      ...TOOL_GROUPS.map((g, i): MapBranch => {
        const tasks = TOOL_TASKS.filter(t => t.group === g.id), title = `Group ${i + 1} · ${g.name}`;
        return {
          id: g.id, name: g.name, ask: g.ask, title, holds: plural(tasks.length, "question"), back: `Back to group ${i + 1}`, hint: `${title}. Click a question to see its simulated runs.`,
          items: tasks.map(t => ({
            id: t.id, label: t.short, name: t.short, hint: `${t.question} Simulated runs of ${WORLD_DAY}: click one to open it.`,
            level: levelOf(t), href: `#/toolbox/${t.id}`, open: "Open this question →", enter: "open question ›",
            words: t.runs.map(x => ({ label: x.label, text: gist(x), href: `#/toolbox/${t.id}?run=${x.id}` })),
            know: know(bank ? partQuestions(t.learn, bank) : []),
          })),
        };
      }),
      {
        id: "own", name: "Your own material", ask: "What did my machine give me?", title: `Group ${TOOL_GROUPS.length + 1} · Your own material`, holds: plural(OWN.length, "page"),
        back: `Back to group ${TOOL_GROUPS.length + 1}`, hint: `Group ${TOOL_GROUPS.length + 1} · Your own material. Click a page to see what it gives you.`,
        items: OWN.map(o => ({
          id: o.id, label: o.short, name: o.short, hint: o.what, level: levelOfLesson(o.lesson), href: o.href, open: "Open this page →", enter: "open page ›",
          words: o.words.map(x => ({ ...x, href: o.href })), know: know(bank ? lessonQuestions([o.lesson], bank) : []),
        })),
      },
    ];
  }, [boot, questions]);
  return (
    <Page title="Tool map" width="wide" summary={`The Toolbox at a glance: ${TOOL_TASKS.length} questions about certificates, and the public sites that answer them from outside.`}>
      <Section>
        <Text>Pick the question you have. You get the command for your system, and a simulated run of it: healthy, and for most questions also with a common fault.</Text>
        <BuzanMap id="tool-map" label={`Map of the Toolbox: ${TOOL_TASKS.length} questions in ${TOOL_GROUPS.length} groups, and two pages for your own material`} center={["Toolbox"]} sub={`${TOOL_TASKS.length} questions`} branches={branches} rightN={3}
          start={GROUP_START} colors={colors} knowNote="The numbers above count pills. The bar on a pill shows the quiz questions on the lesson parts that explain it: right answers first, then missed ones. A quiz question counts as right once you have answered it and it is not in your missed deck."
          everywhere="the whole Tool map" boot={boot} questions={questions} startQuiz={start} />
        <Fold title="How this page works" hint="and what is simulated">
          <Text>{`This app runs no command and looks nothing up. Every output here is part of the app and is about one made-up shop, sample-shop.example, on ${WORLD_DAY}.`}</Text>
          <Text>Each run says where its output comes from. Some were captured from the tool itself in a lab that played the shop, and edited only as the fold below says. The others were written in the tool's own layout. Your own version of a tool may print slightly different lines.</Text>
          <Text>The command boxes fill in the host or file you type. What you type stays on this page and is forgotten when you close the app.</Text>
          <Fold title="Exactly how the captured output was edited" level={2}><Text>{BOX.captured}</Text></Fold>
        </Fold>
      </Section>
      <Section heading="All questions by group" id="all-questions">
        {TOOL_GROUPS.map((g, i) => (
          <Section key={g.id} heading={`${i + 1} · ${g.name}`} id={`tools-${g.id}`} caption={g.blurb} collapsible defaultOpen={false}>
            <ul className="case-list">
              {TOOL_TASKS.filter(t => t.group === g.id).map(t => (
                <li key={t.id}>
                  <a className="case-card" href={`#/toolbox/${t.id}`} data-tool-task={t.id}>
                    <span className="case-over">{toolsOf(t)}</span>
                    <span className="case-title">{t.question}</span>
                    <span className="case-meta"><span className="lv-chip" data-level={levelOf(t)}>{LEVEL_INFO[levelOf(t)].name}</span><span>{plural(t.runs.length, "simulated run")}</span></span>
                  </a>
                </li>
              ))}
            </ul>
          </Section>
        ))}
        <Section heading={`${TOOL_GROUPS.length + 1} · Your own material`} id="tools-own" caption="A certificate or an output from your own machine. Neither leaves the app." collapsible defaultOpen={false}>
          <ul className="case-list">
            {OWN.map(o => <li key={o.id}><a className="case-card" href={o.href} data-tool-own={o.id}><span className="case-title">{o.short}</span><span className="case-meta"><span>{o.what}</span></span></a></li>)}
          </ul>
        </Section>
      </Section>
      <Section heading="Public sites" id="tools-sites" caption="Sites that answer the same questions from the outside. Each link opens the real site in your browser." collapsible defaultOpen={false}>
        <Callout tone="info" lead="A lookup tells the site what you looked up">Each of these sites sees the domain or host you type, and some publish their results. For a name that is not public yet, use a command on your own machine instead.</Callout>
        <ul className="tb-sites">
          {BOX.sites.map(s => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a>
              <span>{s.what}</span>
              <span className="tb-tells">{`What you give it: ${s.tells}`}</span>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}

type KeptRuns = { id: string; runId: string; ran: string[] };
/** What the history entry on screen remembers of this question: the run that was picked and the runs already shown. */
function keptRuns(id: string): KeptRuns | null {
  const k = entryNote("tool") as Partial<KeptRuns> | null | undefined;
  if (!k || k.id !== id || typeof k.runId !== "string" || !Array.isArray(k.ran) || !k.ran.every(x => typeof x === "string")) return null;
  return { id, runId: k.runId, ran: k.ran };
}

/** One question. The shell gives it key={id} and draws every page anew for each history entry (main.tsx), so a
    move to another task starts from clean state, and another entry of the same task from its own note. Back and Forward
    return to the run the reader was studying (it is kept with the history entry, shell/nav.tsx).
    asked: the run a link asks for, as the keywords of the Tool map do (#/toolbox/<question>?run=<run>). It is picked, not
    started, and the page opens at the runs. */
export function ToolTaskPage({ id, asked = "" }: { id: string; asked?: string }) {
  const t = useGrokTheme();
  const task = TOOL_TASKS.find(x => x.id === id);
  const kept = useRef(keptRuns(id)).current;
  const [os, setOs] = useState<Os>(OS);
  const [host, setHost] = useState(HOST);
  const [file, setFile] = useState(task ? FILES[task.file] || "" : "");
  const [runId, setRunId] = useState(kept ? kept.runId : asked);
  const [ran, setRan] = useState<string[]>(kept ? kept.ran : []);
  useEffect(() => { if (task) noteOnEntry("tool", { id, runId, ran }); }, [runId, ran]);
  useEffect(() => {
    if (!asked || kept) return;      // after Back the page stands where the reader left it
    // a moment later, because the shell puts a new page at its top once this effect has run
    const timer = setTimeout(() => {
      const runs = document.getElementById("tool-runs"), sc = runs && runs.closest(".main");
      if (runs && sc) sc.scrollTop += runs.getBoundingClientRect().top - sc.getBoundingClientRect().top - 12;
    }, 60);
    return () => clearTimeout(timer);
  }, []);
  const [all, setAll] = useState(false);
  const [cmp, setCmp] = useState(false);
  const reports = useMemo(() => new Map((task ? task.runs : []).map(r => [r.id, simulated(r)])), [id]);
  if (!task) return <Page title="Question not found"><Text>That question is not part of this app.</Text><div><Button label="Tool map" onClick={() => go("#/toolbox")} /></div></Page>;
  const run = task.runs.find(r => r.id === runId) || task.runs[0];
  const healthy = task.runs.find(r => r.kind === "healthy");
  const rep = reports.get(run.id) as Report;
  const hasRun = ran.includes(run.id);
  const canCompare = !!healthy && healthy.id !== run.id && healthy.tool === run.tool && !run.noCompare;
  const split = cmp && canCompare && hasRun;
  const marks = split && healthy ? diffLines(reports.get(healthy.id)!.lines as Read[], rep.lines as Read[]) : null;
  const both = task.commands.some(c => c.os === "windows") && task.commands.some(c => c.os === "linux");
  const mine = task.commands.filter(c => c.os === "any" || c.os === os);
  // a tool that exists on one system only (certutil) is still shown to a reader on the other, and said to be so
  const shown = mine.length ? mine : task.commands;
  const onlyOn = mine.length ? "" : task.commands[0].os === "windows" ? "Windows" : "Linux and macOS";
  const wantsHost = task.commands.some(c => c.cmd.includes("{host}"));
  const wantsFile = task.commands.some(c => c.cmd.includes("{file}"));
  // a Windows-only tool is shown to a reader on the other system too: its file follows the Windows rule
  const okHost = cleanHost(host), okFile = cleanFile(file, shown.some(c => c.os === "windows") ? "windows" : os), port = okHost ? typedPort(host) : "";
  const at = TOOL_TASKS.findIndex(x => x.id === task.id);
  const next = TOOL_TASKS[at + 1];
  const tone = run.kind === "healthy" ? "success" : run.kind === "broken" ? "danger" : "info";
  return (
    <Page title={task.question} width="wide" summary={task.why}>
      <Section heading="The command" id="tool-command">
        <div className="tb-form">
          {both && <Segmented<Os> options={[{ value: "linux", label: "Linux and macOS" }, { value: "windows", label: "Windows" }]} value={os} onChange={v => { OS = v; setOs(v); }} />}
          {wantsHost && <label className="tb-field"><span>Your host or domain</span><input id="tool-host" className="kit-field" type="text" value={host} maxLength={260} spellCheck={false} autoComplete="off" placeholder={task.host || "www.example.com"} onChange={e => { HOST = e.target.value; setHost(e.target.value); }} /></label>}
          {wantsFile && <label className="tb-field"><span>Your file</span><input id="tool-file" className="kit-field" type="text" value={file} maxLength={200} spellCheck={false} autoComplete="off" placeholder={task.file} onChange={e => { FILES[task.file] = e.target.value; setFile(e.target.value); }} /></label>}
        </div>
        <div aria-live="polite" className="tb-hint">
          {wantsHost && host.trim() && !okHost && <span>That does not look like a host name, so the example name is shown. Use letters, digits, dots and hyphens.</span>}
          {wantsHost && port && <span>{` The port you typed (${port}) is left out. Where a command has :443, change it after you copy.`}</span>}
          {wantsFile && file.trim() && !okFile && <span>{" The file name starts with a hyphen, or has a space or a character a shell treats specially, so the example name is shown. Put your own path in after you copy."}</span>}
        </div>
        {onlyOn && <p className="tb-note" id="tool-only" style={{ margin: 0 }}>{`This tool exists on ${onlyOn} only.`}</p>}
        <div id="tool-commands" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {shown.map((c, i) => (
            <div key={c.os + i} className="tb-cmd" data-os={c.os}>
              <div style={{ ...t.font.label, color: t.text.secondary, marginBottom: 6 }}>{c.label}</div>
              <CodeBlock>{fill(c.cmd, okHost, okFile, task.file, task.host)}</CodeBlock>
              {c.note && <p className="tb-note"><Marked>{c.note}</Marked></p>}
            </div>
          ))}
        </div>
        <p className="tb-note">The app does not run or open this. Copy it into your own terminal, or into your browser when it is a web address.</p>
      </Section>

      <Section heading="See it run" id="tool-runs">
        <p className="tb-note" style={{ margin: 0 }}>{`Simulated runs against the made-up shop, on ${WORLD_DAY}. Nothing is looked up. Pick a state, then press the button under it.`}</p>
        <div className="tb-tabs" role="tablist" aria-label="Simulated runs">
          {task.runs.map(r => <button key={r.id} type="button" role="tab" aria-selected={r.id === run.id} className={"tb-tab" + (r.id === run.id ? " tb-on" : "")} data-run-tab={r.id} onClick={() => setRunId(r.id)}>{r.label}</button>)}
        </div>
        {split && healthy ? (
          <div className="tb-split" id="tool-compare">
            <Terminal run={healthy} rep={reports.get(healthy.id) as Report} marks={marks!.a} all={all} ran head={healthy.label} />
            <Terminal run={run} rep={rep} marks={marks!.b} all={all} ran head={run.label} />
          </div>
        ) : <Terminal run={run} rep={rep} all={all} ran={hasRun} onRun={() => setRan(r => [...r, run.id])} />}
        {hasRun && (
          <div className="tb-controls">
            <Toggle label="Explain every line" value={all} onChange={setAll} />
            {canCompare && <Toggle label="Compare with the healthy run" value={cmp} onChange={setCmp} />}
            <span className="tb-note">{split ? "Lines that differ between the two runs are marked with a bar." : "Click a line to see what it means. Lines in bold carry the answer."}</span>
          </div>
        )}
        {/* always in the page, so that a screen reader announces the verdict when it arrives */}
        <div aria-live="polite" id="tool-verdict">{hasRun && <Callout tone={tone} lead={run.kind === "healthy" ? "What this tells you" : run.kind === "broken" ? "What went wrong" : "What to notice"}>{run.verdict}</Callout>}</div>
        {hasRun && run.toCert && <div><Button label="Decode the shop's certificate and its chain" onClick={() => go("#/cert?sample=1")} /></div>}
      </Section>

      {task.learn.length > 0 && <Section heading="Where the lessons explain this"><LinkCards links={task.learn.map(l => ({ title: l.label, href: linkHref(l) }))} /></Section>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {next && <Button label={`Next: ${next.question}`} variant="primary" onClick={() => go(`#/toolbox/${next.id}`)} />}
        <Button label="Tool map" onClick={() => go("#/toolbox")} />
        <Button label="Read your own output" onClick={() => go("#/toolbox/read")} />
      </div>
    </Page>
  );
}

const PEM_CERT = /-----BEGIN CERTIFICATE-----[A-Za-z0-9+/=\s]+-----END CERTIFICATE-----/g;

/** Output the learner ran themselves, read with the same rules as the simulated runs. */
export function ToolReadPage() {
  const [text, setText] = useState("");
  const [tool, setTool] = useState("");
  const [all, setAll] = useState(true);
  const [refused, setRefused] = useState("");
  // readOutput measures the dates in the output against the present moment, renewed while the page stays open
  // (clock.ts). Before, it was the moment the page was opened, for everything pasted after that.
  const now = useNow();
  const take = (v: string) => {
    if (HOLDS_KEY.test(v)) { setText(""); setRefused("key"); return; }      // key material is not left in the box
    if (v.length > MAX_PASTE) { setText(""); setRefused("big"); return; }
    setRefused(""); setText(v);
  };
  const rep = useMemo(() => (text.trim() ? readOutput(text, tool, { now }) : null), [text, tool, now]);
  const certs = useMemo(() => text.match(PEM_CERT) || [], [text]);
  // the same line twice (s_client repeats its result for every session ticket) is one problem
  const problems = rep ? rep.lines.filter((l, i, a) => l.mean && l.tone === "bad" && a.findIndex(x => x.text.trim() === l.text.trim()) === i) : [];
  const total = rep ? rep.total : 0;
  return (
    <Page title="Read your own output" width="wide" summary="Run one of the Toolbox commands on your own machine, paste what it printed, and read it line by line.">
      <Section>
        <Text>What you paste stays on this page: it is not saved and not sent anywhere. Never paste a private key or a password.</Text>
        <div className="tb-form">
          <label className="tb-field"><span>Tool</span>
            <select id="tool-pick" className="kit-field" value={tool} onChange={e => setTool(e.target.value)}>
              <option value="">Work it out for me</option>
              {TOOLS.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
        </div>
        <textarea id="tool-input" className="kit-field cert-input" rows={10} spellCheck={false} autoComplete="off" aria-label="Output to read" placeholder="Paste the output of a command here" value={text} onChange={e => take(e.target.value)} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button label="Clear" onClick={() => { setText(""); setRefused(""); }} disabled={!text} />
          <Button label="Tool map" onClick={() => go("#/toolbox")} />
        </div>
        <div aria-live="polite" id="tool-read-state" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {refused === "key" && <Callout tone="danger" lead="That held a private key, so it was removed">A private key must not be pasted into any page. Nothing was saved or sent. If this key has been pasted or mailed anywhere else, treat it as exposed and replace the certificate.</Callout>}
          {refused === "big" && <Callout tone="warning" lead="That is too much text">That is more than 300,000 characters, which is more than this page reads. Paste the output of one command, or only the part you want read.</Callout>}
          {rep && rep.long > 0 && <Callout tone="warning" lead="A very long line was cut">{`${plural(rep.long, "line")} had more than 600 characters, so only the start was read. If it is JSON, run the command again with | jq . at the end, so that each value is on its own line, and paste that.`}</Callout>}
          {rep && rep.known === 0 && <Callout tone="info" lead="None of these lines is known to the Toolbox">{`The reader knows the usual output of ${TOOLS.map(x => x.name).join(", ")}. Other tools, other languages and unusual options are not covered.`}</Callout>}
          {rep && rep.known > 0 && (
            <Callout tone={problems.length ? "danger" : "success"} lead={problems.length ? `${plural(problems.length, "line")} show${problems.length === 1 ? "s" : ""} a problem` : "No line shows a problem"}>
              {`Read as ${toolName(rep.tool)} output: ${rep.known} of ${plural(total, "line")} explained.` + (rep.cut ? " Only the first 1,500 lines were read." : "") + (problems.length ? "" : " That covers only the lines this reader knows; it is not a full check.")}
            </Callout>
          )}
        </div>
        <Fold title="Is there anything secret in command output?">
          <Text>Most output of the Toolbox commands is public data. The full openssl s_client output also prints the secrets of its own test session (Resumption PSK, Master-Key, TLS session ticket). That does no harm here, but leave those lines out when you post output anywhere else.</Text>
        </Fold>
      </Section>
      {rep && rep.known > 0 && problems.length > 0 && (
        <Section heading="What stands out" id="tool-read-problems">
          <ul className="tb-problems">{problems.map((l, i) => <li key={i}><code>{l.text.trim()}</code><span>{l.mean}</span></li>)}</ul>
        </Section>
      )}
      {rep && rep.known > 0 && (
        <Section heading="Line by line" id="tool-read-lines">
          <div className="tb-controls"><Toggle label="Explain every line" value={all} onChange={setAll} /><span className="tb-note">Dates are measured against this computer's clock.</span></div>
          <div className="tb-term"><div className="tb-term-head"><span>Your output</span><span>{toolName(rep.tool)}</span></div><Lines rep={rep} look={[]} all={all} id="tool-read-out" /></div>
          {certs.length > 0 && <div><Button label={certs.length === 1 ? "Decode the certificate in this output" : `Decode the ${certs.length} certificates in this output`} onClick={() => { giveCert(certs.join("\n")); go("#/cert"); }} /></div>}
        </Section>
      )}
    </Page>
  );
}
