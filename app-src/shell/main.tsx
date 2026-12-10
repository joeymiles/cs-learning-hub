import { createRoot } from "react-dom/client";
import { useEffect, useRef, useState } from "react";
import { ThemeCtx, THEMES, NavCtx, Page, Section, Text, Button, Callout, Segmented } from "../kit";
import { go, swapTo, useRoute, LessonView } from "./nav";
import type { NavApi } from "../kit";
import { LESSONS, STAGES, lessonsInStage, stageOf, LEVEL_INFO, lessonByPageId, MINDMAP_PAGE_ID, HUB_PAGE_ID, GLOSSARY_N } from "./registry";
import type { LevelKey } from "./registry";
import MindMap, { MAP_HOME } from "../lessons/mindmap";
import { Home } from "./home";
import { QuizHome, QuizRun, MissedDeck, HistorySection, HistoryDetail, useQuestions, QuizConfig } from "./quiz";
import { PracticeMap } from "./practice";
import { PunsPage } from "./puns";
import { ModalHost, useModal } from "./modal";
import { apiGet, apiPost, reportError, isWebPage } from "./api";
import { AppIcon } from "./icon";
import { useAppActions } from "./actions";
import { SideSearch } from "./search";
import { CasesHome, CaseRun, casesByArea } from "./cases";
import { DatesPage } from "./dates";
import { CertPage } from "./certpage";
import { ToolboxHome, ToolTaskPage, ToolReadPage, TOOL_TASKS, TOOL_GROUPS } from "./toolbox";

// Set by tooling/build.sh from app/VERSION. If the server that is running is an older copy (the app was
// updated while it was open), show a restart notice instead of mixing new lessons and question ids with old code.
declare const __CSLH_VERSION__: string;
const BUILD_VERSION: string = typeof __CSLH_VERSION__ === "string" ? __CSLH_VERSION__ : "";

function RestartNeeded({ boot }: { boot: Boot }) {
  const { quit } = useAppActions(boot);
  return (
    <div className="shell"><main className="main" style={{ padding: 40 }}>
      <Page title="Restart CS Learning Hub to finish the update" summary={`Version ${BUILD_VERSION} was installed while version ${boot.version} was still running.`}>
        <Section>
          <Text>Quit the app, then open it again from the Desktop shortcut. Your quiz history and missed questions are kept and updated on the next start.</Text>
          <div><Button label="Quit now" variant="primary" onClick={quit} /></div>
        </Section>
      </Page>
    </main></div>
  );
}

export type Boot = { app: string; fullName: string; version: string; dataDir: string; dbPath: string; rootDir: string; settings: Record<string, any>; windows: boolean; today: string; deck: any; stats: Record<string, { correct: number; seen: number }> };

window.addEventListener("error", e => reportError(`${e.message} @ ${e.filename}:${e.lineno}`));
window.addEventListener("unhandledrejection", e => reportError(`unhandled: ${String((e as PromiseRejectionEvent).reason)}`));

/** Which Practice entry a quiz page belongs to ("" when the page is not a quiz). */
type QuizKind = "" | "mixed" | "lesson" | "missed";
type SideLink = { href: string; label: string; on: boolean; level?: LevelKey; solved?: boolean; swap?: boolean };

function Sidebar({ route, quizKind, quizTopic, quizSetup, boot, locked, showClose, onClose, onNavigate }: { route: string[]; quizKind: QuizKind; quizTopic: number; quizSetup: boolean; boot: Boot; locked?: boolean; showClose?: boolean; onClose?: () => void; onNavigate?: () => void }) {
  const cur = route.join("/");
  const isOn = (href: string, active?: boolean) => active ?? (cur === href || cur.startsWith(href + "/"));
  const item = (href: string, label: string, extra?: React.ReactNode, active?: boolean) => (
    <a href={"#/" + href} className={"side-item" + (isOn(href, active) ? " on" : "")} aria-current={isOn(href, active) ? "page" : undefined}>{label}{extra}</a>
  );
  const due = boot.deck?.dueCount || 0;
  // In-session only (never saved): every app open starts with the numbered groups collapsed, except that the
  // group holding the page on screen opens by itself until the reader closes it.
  const [toolGroupOpen, setToolGroupOpen] = useState<Record<string, boolean>>({});
  const [stageOpen, setStageOpen] = useState<Record<string, boolean>>({});
  const [practiceGroupOpen, setPracticeGroupOpen] = useState<Record<string, boolean>>({});
  // The three maps are the heads of the menu: Mind map holds the lessons, Tool map the Toolbox and Practice map the
  // practice pages. All three start open. A fold is kept with the page it was made on, so a map the reader folded
  // opens again while a later page inside it is on screen.
  const [folded, setFolded] = useState<Record<string, string>>({});
  const holds: Record<string, boolean> = { lessons: route[0] === "map" || route[0] === "lesson", toolbox: route[0] === "toolbox" || route[0] === "cert", practice: ["practice", "cases", "quiz", "missed"].includes(route[0]) };
  const isOpen = (g: string) => !(g in folded) || (holds[g] && folded[g] !== cur);
  const toggle = (g: string) => setFolded(f => { const n = { ...f }; if (isOpen(g)) n[g] = cur; else delete n[g]; return n; });
  const lessonsOpen = isOpen("lessons"), toolsOpen = isOpen("toolbox"), practiceOpen = isOpen("practice");
  // One row per map: the chevron folds what the map holds, the name opens the map itself. A folded map that holds the
  // page on screen keeps its name in the accent colour, as a closed stage or group does. A click on Mind map while the
  // mind map is on screen takes it back to the full map (the address does not change, so the map is told directly).
  const mapHead = (g: "lessons" | "toolbox" | "practice", href: string, label: string, holdsName: string, open: boolean) => (
    <div className="side-map" data-map={g}>
      <button type="button" id={`side-${g}-toggle`} className="side-map-toggle" aria-expanded={open} aria-controls={`side-${g}`} aria-label={holdsName} title={`${holdsName}: ${open ? "fold" : "unfold"}`} onClick={() => toggle(g)}><span className={"chev" + (open ? " open" : "")} aria-hidden="true" /></button>
      <a href={"#/" + href} className={"side-item" + (cur === href ? " on" : !open && holds[g] ? " has-cur" : "")} aria-current={cur === href ? "page" : undefined} onClick={g === "lessons" && cur === href ? () => window.dispatchEvent(new Event(MAP_HOME)) : undefined}>{label}</a>
    </div>
  );
  // Practice: the same groups, numbers and order as the branches of the Practice map (shell/practice.tsx). The quiz
  // entries are the three modes of the quiz setup; the case groups come from the list the map itself reads.
  const practiceGroups: { id: string; name: string; ask: string; badge?: number; links: SideLink[] }[] = [
    { id: "quiz", name: "Quiz", ask: "What do I remember?", links: [
      // on the setup page these switch its mode in place, as the Mode control there does, and add no step to Back
      { href: "quiz", label: "Mixed quiz", on: quizKind === "mixed", swap: quizSetup },
      { href: `quiz?topic=${quizTopic}`, label: "Quiz one lesson", on: quizKind === "lesson", swap: quizSetup },
      { href: "quiz?mode=missed", label: "Quiz missed only", on: quizKind === "missed", swap: quizSetup },
    ] },
    { id: "missed", name: "Missed questions", ask: "What did I get wrong?", badge: due, links: [
      { href: "missed", label: "Review missed questions", on: route[0] === "missed" },
    ] },
    ...casesByArea(boot).map(a => ({ id: a.id, name: a.name, ask: `Incident cases: ${a.ask.charAt(0).toLowerCase()}${a.ask.slice(1)}`, links: a.cases.map(c => ({ href: `cases/${c.id}`, label: c.short, on: cur === `cases/${c.id}`, level: c.level, solved: c.solved })) })),
  ];
  // After each move, bring the highlighted entry into view inside the menu. When it is a map's own row, show what the
  // map holds as well, as far as it fits.
  useEffect(() => {
    const on = document.querySelector(".side-nav .side-item.on");
    const group = on?.closest(".side-map")?.nextElementSibling;
    if (group?.classList.contains("side-group")) group.scrollIntoView({ block: "nearest" });
    on?.scrollIntoView({ block: "nearest" });
  }, [cur, quizKind]);
  return (
    <aside className="side" id="site-nav" ref={el => { if (!el) return; if (locked) el.setAttribute("inert", ""); else el.removeAttribute("inert"); }} onClick={onNavigate ? e => { if ((e.target as HTMLElement).closest("a")) onNavigate(); } : undefined}>
      {showClose && <button type="button" className="side-close" id="btn-nav-close" onClick={onClose}>Close</button>}
      <div className="side-brand" title={boot.fullName}>
        <AppIcon size={30} />
        <div><div className="side-name">CS Learning Hub</div><div className="side-sub">Cryptographic Services</div></div>
      </div>
      <SideSearch />
      <nav className="side-nav">
        {item("home", "Home", undefined, cur === "" || cur === "home")}
        {mapHead("lessons", "map", "Mind map", "Lessons", lessonsOpen)}
        {lessonsOpen && <div className="side-group" id="side-lessons">{STAGES.map(st => {
          const hasCur = st.lessons.some(n => cur === `lesson/${n}`);
          const open = stageOpen[st.key] ?? hasCur;
          return (
            <div key={st.key} className="side-level" data-stage={st.key}>
              <button type="button" className={"side-level-toggle" + (hasCur ? " has-cur" : "")} aria-expanded={open} data-stage-toggle={st.key} title={`Stage ${st.n}: ${st.ask}`} onClick={() => setStageOpen(o => ({ ...o, [st.key]: !open }))}>
                <span className={"chev" + (open ? " open" : "")} aria-hidden="true" /><span className="side-stage-n" aria-hidden="true">{st.n}</span><span className="sr-only">Stage {st.n}: </span><span className="side-stage-name">{st.name}</span>
              </button>
              {open && <div className="side-level-items">{lessonsInStage(st).map(l => <a key={l.n} href={`#/lesson/${l.n}`} className={"side-item lesson" + (cur === `lesson/${l.n}` ? " on" : "")} aria-current={cur === `lesson/${l.n}` ? "page" : undefined}><span className="side-num">{l.n}</span><span className="side-lname">{l.short}</span>{l.level && <span className="lv-dot" data-level={l.level} title={`${LEVEL_INFO[l.level].name} level`}><span aria-hidden="true">{LEVEL_INFO[l.level].name[0]}</span><span className="sr-only"> ({LEVEL_INFO[l.level].name} level)</span></span>}</a>)}</div>}
            </div>
          );
        })}
          <a href={`#/lesson/${GLOSSARY_N}`} id="nav-glossary" className={"side-item" + (cur === `lesson/${GLOSSARY_N}` ? " on" : "")} aria-current={cur === `lesson/${GLOSSARY_N}` ? "page" : undefined} title="Acronym glossary">Glossary</a>
        </div>}
        {mapHead("toolbox", "toolbox", "Tool map", "Toolbox", toolsOpen)}
        {toolsOpen && <div className="side-group" id="side-toolbox">
          {TOOL_GROUPS.map((g, i) => {
            const tasks = TOOL_TASKS.filter(t => t.group === g.id);
            const hasCur = tasks.some(t => cur === `toolbox/${t.id}`);
            const open = toolGroupOpen[g.id] ?? hasCur;
            return (
              <div key={g.id} className="side-tgroup" data-tool-group={g.id}>
                <button type="button" className={"side-level-toggle" + (hasCur ? " has-cur" : "")} aria-expanded={open} data-tool-toggle={g.id} title={g.blurb} onClick={() => setToolGroupOpen(o => ({ ...o, [g.id]: !open }))}>
                  <span className={"chev" + (open ? " open" : "")} aria-hidden="true" /><span className="side-stage-n" aria-hidden="true">{i + 1}</span><span className="sr-only">Group {i + 1}: </span><span className="side-stage-name">{g.name}</span>
                </button>
                {open && <div className="side-level-items">{tasks.map(t => <a key={t.id} href={`#/toolbox/${t.id}`} className={"side-item tool" + (cur === `toolbox/${t.id}` ? " on" : "")} aria-current={cur === `toolbox/${t.id}` ? "page" : undefined}><span className="side-lname">{t.short}</span></a>)}</div>}
              </div>
            );
          })}
          {item("cert", "Decode a certificate")}
          {item("toolbox/read", "Read your own output")}
        </div>}
        {mapHead("practice", "practice", "Practice map", "Practice", practiceOpen)}
        {practiceOpen && <div className="side-group" id="side-practice">
          {practiceGroups.map((g, i) => {
            const hasCur = g.links.some(l => l.on);
            const open = practiceGroupOpen[g.id] ?? hasCur;
            return (
              <div key={g.id} className="side-pgroup" data-practice-group={g.id}>
                <button type="button" className={"side-level-toggle" + (hasCur ? " has-cur" : "")} aria-expanded={open} data-practice-toggle={g.id} title={g.ask} onClick={() => setPracticeGroupOpen(o => ({ ...o, [g.id]: !open }))}>
                  <span className={"chev" + (open ? " open" : "")} aria-hidden="true" /><span className="side-stage-n" aria-hidden="true">{i + 1}</span><span className="sr-only">Group {i + 1}: </span><span className="side-stage-name">{g.name}</span>
                  {!!g.badge && <span className="badge">{g.badge}<span className="sr-only"> due now</span></span>}
                </button>
                {open && <div className="side-level-items">{g.links.map(l => (
                  <a key={l.label} href={"#/" + l.href} className={"side-item practice" + (l.on ? " on" : "")} aria-current={l.on ? "page" : undefined} onClick={l.swap ? e => { e.preventDefault(); swapTo("#/" + l.href); } : undefined}>
                    <span className="side-lname">{l.label}{l.solved && <span className="side-done"> solved</span>}</span>
                    {l.level && <span className="lv-dot" data-level={l.level} title={`${LEVEL_INFO[l.level].name} level`}><span aria-hidden="true">{LEVEL_INFO[l.level].name[0]}</span><span className="sr-only"> ({LEVEL_INFO[l.level].name} level)</span></span>}
                  </a>
                ))}</div>}
              </div>
            );
          })}
          {item("cases", "Incident cases", undefined, cur === "cases")}
        </div>}
        {item("dates", "Key dates")}
      </nav>
      <div className="side-foot">
        {item("puns", "PKI puns")}
        {item("about", "About and settings", undefined, route[0] === "about" || route[0] === "history")}
      </div>
    </aside>
  );
}

/** Where the reader is, for the top bar: [quiet lead, current page]. */
function crumbs(p: string[]): [string, string] {
  if (p[0] === "lesson") {
    const n = Number(p[1]); const l = LESSONS.find(x => x.n === n);
    if (!l) return ["Lessons", "Not found"];
    if (n === GLOSSARY_N) return ["Lessons", "Glossary"];
    const st = stageOf(n);
    return [st ? `Stage ${st.n} · ${st.name}` : "Lessons", `${l.n} · ${l.short}`];
  }
  if (p[0] === "map") return ["", "Mind map"];
  if (p[0] === "dates") return ["", "Key dates"];
  if (p[0] === "cert") return ["Toolbox", "Decode a certificate"];
  if (p[0] === "cases") return ["Practice", p[1] ? "Incident case" : "Incident cases"];
  if (p[0] === "toolbox") { const t = TOOL_TASKS.find(x => x.id === p[1]); return p[1] ? ["Toolbox", p[1] === "read" ? "Read your own output" : t ? t.short : "Not found"] : ["", "Tool map"]; }
  if (p[0] === "quiz") return ["Practice", p[1] === "run" ? "Quiz in progress" : "Quiz"];
  if (p[0] === "missed") return ["Practice", "Missed questions"];
  if (p[0] === "history") return p[1] ? ["About and settings", "Quiz attempt"] : ["", "About and settings"];
  if (p[0] === "practice") return ["", "Practice map"];
  if (p[0] === "puns") return ["", "PKI puns"];
  if (p[0] === "about") return ["", "About and settings"];
  return ["", "Home"];
}

function TopBar({ boot, route, dark, setDark, onQuit, web, showMenu, navOpen, onMenu }: { boot: Boot; route: string[]; dark: boolean; setDark: (d: boolean) => void; onQuit: () => void; web?: boolean; showMenu?: boolean; navOpen?: boolean; onMenu?: () => void }) {
  const [lead, here] = crumbs(route);
  const lv = route[0] === "lesson" ? LESSONS.find(x => x.n === Number(route[1]))?.level : null;
  return (
    <header className="topbar">
      {showMenu && <button type="button" className="topbar-text topbar-menu" id="btn-nav" aria-expanded={!!navOpen} aria-controls="site-nav" onClick={onMenu}>{navOpen ? "Close" : "Menu"}</button>}
      <span className="topbar-title" title={boot.fullName}>{lead && <><span className="topbar-lead">{lead}</span><span className="topbar-sep" aria-hidden="true">/</span></>}<span className="topbar-here">{here}</span></span>
      {lv && <span className="lv-chip" id="topbar-level" data-level={lv} title={LEVEL_INFO[lv].blurb}>{LEVEL_INFO[lv].name}</span>}
      <span className="topbar-spacer" />
      <button className="topbar-text" id="btn-theme" onClick={() => setDark(!dark)} title="Switch light / dark theme">{dark ? "Light theme" : "Dark theme"}</button>
      <a className="topbar-text" href="#/about" title={web ? "Version, theme, quiz history and resetting progress" : "Version, data folder, settings, quiz history, uninstall"}>About</a>
      {!web && <button className="kit-btn kit-btn-outline" id="btn-quit" onClick={onQuit} title="Quit CS Learning Hub and stop the local server">Quit</button>}
    </header>
  );
}

function CopyPath({ value }: { value: string }) {
  const [done, setDone] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(value).then(() => { setDone(true); setTimeout(() => setDone(false), 1400); }).catch(() => {}); };
  return <span className="kv-path"><code title={value}>{value}</code><button type="button" className="linkish" onClick={copy} aria-label={`Copy ${value}`}>{done ? "Copied" : "Copy"}</button></span>;
}
function SetRow({ title, detail, children }: { title: string; detail?: string; children: React.ReactNode }) {
  return <div className="set-row"><div className="set-text"><div className="set-title">{title}</div>{detail && <div className="set-detail">{detail}</div>}</div><div className="set-act">{children}</div></div>;
}

function WebAbout({ boot, refresh, dark, setDark, history }: { boot: Boot; refresh: () => void; dark: boolean; setDark: (d: boolean) => void; history?: boolean }) {
  const { confirm, toast } = useModal();
  const [histRev, setHistRev] = useState(0);      // changes after a reset, so the history section loads again
  const reset = async () => {
    const ok = await confirm({
      title: "Reset progress stored in this browser?", danger: true, requireText: "RESET", confirmLabel: "Reset progress",
      body: <><span>This deletes every quiz attempt, empties the missed-question deck and clears the solved marks on incident cases saved in this browser.</span><span>The theme choice stays. Lessons are left as they are. This cannot be undone.</span></>,
    });
    if (!ok) return;
    await apiPost("/api/history/clear", { confirm: "RESET" });
    toast("Progress reset on this browser", "success");
    refresh();
    setHistRev(n => n + 1);
  };
  return (
    <Page title="About and settings" summary="A free study copy of the Cryptographic Services Learning Hub. Open it in a browser and study. Progress stays on this device.">
      <Section heading="This copy">
        <div className="kv">
          <div className="kv-row"><span className="kv-key">App</span><span>{boot.app} ({boot.fullName})</span></div>
          <div className="kv-row"><span className="kv-key">Version</span><span>{boot.version}</span></div>
          <div className="kv-row"><span className="kv-key">Progress</span><span>Saved in this browser only (localStorage on this device).</span></div>
          <div className="kv-row"><span className="kv-key">Account</span><span>None. The site has no login.</span></div>
          <div className="kv-row"><span className="kv-key">Privacy</span><span>No analytics, no tracking and no cookies. Source links open in a new tab.</span></div>
        </div>
      </Section>
      <Section heading="Settings">
        <div className="set-list">
          <SetRow title="Theme" detail="Also in the top bar. The choice is remembered in this browser.">
            <Segmented options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} value={dark ? "dark" : "light"} onChange={v => setDark(v === "dark")} />
          </SetRow>
        </div>
      </Section>
      <HistorySection key={histRev} focus={history} />
      <Section heading="Your progress">
        <div className="set-list">
          <SetRow title="Reset progress stored in this browser" detail="Deletes every quiz attempt, empties the missed-question deck and clears the solved marks on incident cases saved in this browser. The theme choice stays. Lessons are left as they are. This cannot be undone.">
            <button type="button" className="kit-btn kit-btn-danger-outline" id="btn-reset-progress" onClick={reset}>Reset progress…</button>
          </SetRow>
        </div>
      </Section>
    </Page>
  );
}

function About({ boot, refresh, dark, setDark, history }: { boot: Boot; refresh: () => void; dark: boolean; setDark: (d: boolean) => void; history?: boolean }) {
  const { confirm, toast } = useModal();
  const [histRev, setHistRev] = useState(0);      // changes after a clear, so the history section loads again
  const shortcut = async () => {
    try { const r = await apiPost("/api/shortcut", { action: "create" }); toast("Desktop shortcut created", "success"); refresh(); void r; }
    catch (e) { toast(String((e as Error).message), "danger"); }
  };
  const clear = async () => {
    const ok = await confirm({ title: "Clear quiz history?", danger: true, requireText: "CLEAR", confirmLabel: "Clear history", body: <><span>This deletes every quiz attempt, empties the missed-question deck and clears the solved marks on incident cases. Lessons are not affected.</span><span>This cannot be undone.</span></> });
    if (!ok) return;
    await apiPost("/api/history/clear", { confirm: "CLEAR" }); toast("Quiz history cleared", "success"); refresh(); setHistRev(n => n + 1);
  };
  const { uninstall } = useAppActions(boot);
  return (
    <Page title="About and settings" summary={`${boot.fullName}: offline PKI and certificate lifecycle lessons, quizzes and spaced review.`}>
      <Section heading="This copy">
        <div className="kv">
          <div className="kv-row"><span className="kv-key">App</span><span>{boot.app} ({boot.fullName})</span></div>
          <div className="kv-row"><span className="kv-key">Version</span><span>{boot.version}</span></div>
          <div className="kv-row"><span className="kv-key">App folder</span><CopyPath value={boot.rootDir} /></div>
          <div className="kv-row"><span className="kv-key">Data folder</span><CopyPath value={boot.dataDir} /></div>
          <div className="kv-row"><span className="kv-key">History file</span><CopyPath value={boot.dbPath} /></div>
          <div className="kv-row"><span className="kv-key">Logs</span><CopyPath value={boot.dataDir + (boot.windows ? "\\logs" : "/logs")} /></div>
          <div className="kv-row"><span className="kv-key">Network</span><span>None. Runs on 127.0.0.1 only; source links open in a separate browser window.</span></div>
        </div>
      </Section>
      <Section heading="Settings">
        <div className="set-list">
          <SetRow title="Theme" detail="Also in the top bar. The choice is remembered.">
            <Segmented options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} value={dark ? "dark" : "light"} onChange={v => setDark(v === "dark")} />
          </SetRow>
          <SetRow title="Desktop shortcut" detail={boot.settings.shortcutPath ? `Installed at ${boot.settings.shortcutPath}. If you delete it, Recreate puts it back.` : "Added automatically the first time the app runs on Windows. Use the button if it is missing."}>
            <Button label={boot.settings.shortcutPath ? "Recreate shortcut" : "Create Desktop shortcut"} onClick={shortcut} disabled={!boot.windows} />
          </SetRow>
        </div>
        {!boot.windows && <Callout tone="info" lead="Preview run">Shortcuts and uninstall work on Windows only.</Callout>}
      </Section>
      <HistorySection key={histRev} focus={history} />
      <Section heading="Danger zone">
        <div className="set-list">
          <SetRow title="Clear quiz history" detail="Deletes every attempt, empties the missed-question deck and clears the solved marks on incident cases. Lessons are not affected. Cannot be undone.">
            <button type="button" className="kit-btn kit-btn-danger-outline" id="btn-clear-history" onClick={clear}>Clear quiz history…</button>
          </SetRow>
          <SetRow title="Uninstall the app" detail="Removes the app folder, your quiz history and the Desktop shortcut it created. You'll be warned and asked to type UNINSTALL first.">
            <button type="button" className="kit-btn kit-btn-danger-outline" id="btn-uninstall" onClick={uninstall}>Uninstall…</button>
          </SetRow>
        </div>
      </Section>
    </Page>
  );
}

function App() {
  const route = useRoute();
  const [boot, setBoot] = useState<Boot | null>(null);
  const [err, setErr] = useState("");
  const [dark, setDarkState] = useState(false);
  const questions = useQuestions();
  const [quizCfg, setQuizCfg] = useState<QuizConfig | null>(null);
  const refresh = () => apiGet<Boot>("/api/bootstrap").then(setBoot).catch(e => setErr(String(e)));
  useEffect(() => { apiGet<Boot>("/api/bootstrap").then(b => { setBoot(b); const th = b.settings.theme; setDarkState(th ? th === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches); }).catch(e => setErr(String(e))); }, []);
  const setDark = (d: boolean) => { setDarkState(d); apiPost("/api/settings", { theme: d ? "dark" : "light" }).catch(() => {}); };
  const theme = dark ? THEMES.dark : THEMES.light;
  useEffect(() => { document.documentElement.dataset.theme = theme.kind; document.documentElement.style.colorScheme = theme.kind; }, [theme.kind]);
  if (err) return <div style={{ padding: 40, fontFamily: "Segoe UI, sans-serif" }}>{isWebPage() ? "Could not open the study app: " : "Could not reach the local server: "}{err}</div>;
  if (!boot) return <div className="loading">Loading…</div>;
  const web = isWebPage();
  return (
    <ThemeCtx.Provider value={theme}>
      <ModalHost>
        {!web && BUILD_VERSION && boot.version !== BUILD_VERSION ? <RestartNeeded boot={boot} />
          : <Shell route={route} boot={boot} refresh={refresh} dark={dark} setDark={setDark} questions={questions} quizCfg={quizCfg} setQuizCfg={setQuizCfg} />}
      </ModalHost>
    </ThemeCtx.Provider>
  );
}

function useNarrow(enabled: boolean): boolean {
  const [n, setN] = useState(() => enabled && window.matchMedia("(max-width: 800px)").matches);
  useEffect(() => {
    if (!enabled) return;
    const mq = window.matchMedia("(max-width: 800px)");
    const on = () => setN(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [enabled]);
  return enabled && n;
}

function Shell({ route, boot, refresh, dark, setDark, questions, quizCfg, setQuizCfg }: any) {
  const { toast } = useModal();
  const { quit: onQuit } = useAppActions(boot);
  const web = isWebPage();
  const narrow = useNarrow(web);
  const [navOpen, setNavOpen] = useState(false);
  const closeNav = () => { setNavOpen(false); document.documentElement.dataset.nav = ""; };
  const toggleNav = () => setNavOpen(o => { const n = !o; document.documentElement.dataset.nav = n ? "open" : ""; return n; });
  useEffect(() => { if (!narrow) closeNav(); }, [narrow]);
  useEffect(() => {
    if (!web) return;
    const on = () => closeNav();
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, [web]);
  const noticed = useRef(false);
  // The server adds the Desktop shortcut during install / first run; tell the user once what happened.
  useEffect(() => {
    if (web) return;
    const n = boot.settings.shortcutNotice;
    if (noticed.current || !n) return;
    noticed.current = true;
    const msg = n === "created" ? `Desktop shortcut added: ${boot.settings.shortcutPath || "CS Learning Hub"}`
      : n === "refreshed" ? "Desktop shortcut updated to this folder"
      : n === "other" ? "A Desktop shortcut named CS Learning Hub already exists and points elsewhere, so it was left alone. About has a Recreate button."
      : `Could not add the Desktop shortcut (${n}). About has a Create button to try again.`;
    toast(msg, n === "created" || n === "refreshed" ? "success" : "warning");
    apiPost("/api/settings", { shortcutNotice: "" }).catch(() => {});
  }, []);
  const p: string[] = route.path;
  // Which Practice entry the quiz on screen belongs to: the setup page says it in its address, a running quiz in its mode.
  const running = p[0] === "quiz" && p[1] === "run" && quizCfg ? String(quizCfg.mode) : "";
  const setup = route.q.get("mode") === "missed" ? "missed" : route.q.get("topic") ? "topic" : "mixed";
  const quizMode = running || setup;
  // a run that is none of the three setup modes (a gaps quiz from the mind map) belongs to no quiz entry
  const quizKind: QuizKind = p[0] !== "quiz" ? "" : quizMode === "topic" ? "lesson" : quizMode === "missed" ? "missed" : quizMode === "mixed" ? "mixed" : "";
  // The lesson last quizzed by itself: from the address of the setup page, or from the quiz that is running. The setup
  // page comes back to it after Mixed, and the menu's "Quiz one lesson" leads to it, so the two never disagree.
  const lastQuizTopic = useRef(1);
  const topicNow = p[0] !== "quiz" ? 0 : running ? (running === "topic" && quizCfg ? Number(quizCfg.filters.topic) || 0 : 0) : Number(route.q.get("topic")) || 0;
  if (LESSONS.some(l => l.n === topicNow)) lastQuizTopic.current = topicNow;
  const quizTopic = lastQuizTopic.current;
  const quizSetup = p[0] === "quiz" && p[1] !== "run";
  let view: React.ReactNode;
  const navDefault: NavApi = { go, openFolds: [], expandAll: 0, collapseAll: 0 };
  if (p[0] === "page") {
    const id = p[1];
    const l = lessonByPageId(id);
    if (l) { setTimeout(() => go(`#/lesson/${l.n}`), 0); view = null; }
    else if (id === MINDMAP_PAGE_ID) { setTimeout(() => go("#/map"), 0); view = null; }
    else if (id === HUB_PAGE_ID) { setTimeout(() => go("#/home"), 0); view = null; }
    else view = <Page title="Not found"><Text>That page is not part of this app.</Text></Page>;
  } else if (p[0] === "lesson") view = <LessonView n={Number(p[1])} s={route.q.get("s") || ""} f={(route.q.get("f") || "").split(",").filter(Boolean)} map={route.q.get("map") === "1"} nonce={route.nonce} />;
  else if (p[0] === "map") view = <NavCtx.Provider value={navDefault}><MindMap boot={boot} questions={questions} start={(c: QuizConfig) => { setQuizCfg(c); go("#/quiz/run"); }} /></NavCtx.Provider>;
  else if (p[0] === "dates") view = <NavCtx.Provider value={navDefault}><DatesPage boot={boot} pick={route.q.get("d") || ""} nonce={route.nonce} /></NavCtx.Provider>;
  else if (p[0] === "cert") view = <NavCtx.Provider value={navDefault}><CertPage start={route.q.get("sample") ? "sample" : ""} /></NavCtx.Provider>;
  else if (p[0] === "toolbox" && p[1] === "read") view = <NavCtx.Provider value={navDefault}><ToolReadPage /></NavCtx.Provider>;
  else if (p[0] === "toolbox" && p[1]) view = <NavCtx.Provider value={navDefault}><ToolTaskPage key={p[1]} id={p[1]} /></NavCtx.Provider>;
  else if (p[0] === "toolbox") view = <NavCtx.Provider value={navDefault}><ToolboxHome /></NavCtx.Provider>;
  else if (p[0] === "cases" && p[1]) view = <NavCtx.Provider value={navDefault}><CaseRun key={p[1]} id={p[1]} boot={boot} refresh={refresh} /></NavCtx.Provider>;
  else if (p[0] === "cases") view = <NavCtx.Provider value={navDefault}><CasesHome boot={boot} refresh={refresh} /></NavCtx.Provider>;
  else if (p[0] === "quiz" && p[1] === "run" && quizCfg) view = <QuizRun key={quizCfg.runId} cfg={quizCfg} questions={questions} onDone={refresh} setCfg={setQuizCfg} />;
  else if (p[0] === "quiz") view = <QuizHome questions={questions} boot={boot} q={route.q} lastTopic={quizTopic} start={(c: QuizConfig) => { setQuizCfg(c); go("#/quiz/run"); }} />;
  else if (p[0] === "missed") view = <MissedDeck questions={questions} boot={boot} refresh={refresh} start={(c: QuizConfig) => { setQuizCfg(c); go("#/quiz/run"); }} />;
  else if (p[0] === "history" && p[1]) view = <HistoryDetail id={Number(p[1])} questions={questions} start={(c: QuizConfig) => { setQuizCfg(c); go("#/quiz/run"); }} />;
  else if (p[0] === "puns") view = <PunsPage boot={boot} />;
  else if (p[0] === "practice") view = <NavCtx.Provider value={navDefault}><PracticeMap boot={boot} questions={questions} /></NavCtx.Provider>;
  // the history list is a section of About and settings; the old address still leads to it. The key makes a move
  // between the two addresses mount the page again, so the section opens and is scrolled to.
  else if (p[0] === "history" || p[0] === "about") view = web ? <WebAbout key={p[0]} boot={boot} refresh={refresh} dark={dark} setDark={setDark} history={p[0] === "history"} /> : <About key={p[0]} boot={boot} refresh={refresh} dark={dark} setDark={setDark} history={p[0] === "history"} />;
  else view = <NavCtx.Provider value={navDefault}><Home boot={boot} questions={questions} /></NavCtx.Provider>;
  useEffect(() => { if (!(p[0] === "lesson" && (route.q.get("s") || route.q.get("f")))) document.querySelector(".main")?.scrollTo({ top: 0 }); }, [p.join("/")]);
  return (
    <div className="shell">
      {web && narrow && navOpen && <div className="nav-scrim" onClick={closeNav} />}
      <Sidebar route={p} quizKind={quizKind} quizTopic={quizTopic} quizSetup={quizSetup} boot={boot} locked={web && narrow && !navOpen} showClose={web && narrow && navOpen} onClose={closeNav} onNavigate={web ? closeNav : undefined} />
      <div className="content">
        <TopBar boot={boot} route={p} dark={dark} setDark={setDark} onQuit={onQuit} web={web} showMenu={web && narrow} navOpen={navOpen} onMenu={toggleNav} />
        <main className="main">{view}</main>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
