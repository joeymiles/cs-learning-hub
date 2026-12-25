import { createRoot } from "react-dom/client";
import { Component, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ThemeCtx, THEMES, NavCtx, WordsCtx, Page, Section, Text, Button, Callout, Segmented } from "../kit";
import { go, swapTo, useRoute, LessonView, currentAddress, arrivedPlace, placeChanged, flushPlace, foldChanged, MAP_HOME } from "./nav";
import type { NavApi } from "../kit";
import { LESSONS, STAGES, lessonsInStage, stageOf, LEVEL_INFO, GLOSSARY_N, NOTE_STAGES, isNote, noteNo, noteStageOf, levelBlurb } from "./registry";
import { NotesMap, NotesPeople, NotesWords } from "./notes";
import type { LevelKey } from "./registry";
import MindMap from "../lessons/mindmap";
import { Home } from "./home";
import { QuizHome, QuizRun, MissedDeck, HistorySection, HistoryDetail, useQuestions, runFinished } from "./quiz";
import type { QuizConfig, QBank } from "./quiz";
import { PracticeMap } from "./practice";
import { PunsPage } from "./puns";
import { ModalHost, useModal } from "./modal";
import { apiGet, apiPost, reportError, isWebPage } from "./api";
import { localToday } from "./webstore";
import { onLook } from "./clock";
import { AppIcon } from "./icon";
import { useAppActions } from "./actions";
import { SearchBox } from "./search";
import { pageWords } from "./words";
import { CasesHome, CaseRun, casesByArea, CASES } from "./cases";
import { DatesPage } from "./dates";
import { CertPage } from "./certpage";
import { ToolboxHome, ToolTaskPage, ToolReadPage, TOOL_TASKS, TOOL_GROUPS } from "./toolbox";

// Set by tooling/build.cjs from app/VERSION. If the server that is running is an older copy (the app was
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

/** One question of the missed deck, as the server and the web copy's store both give it. */
export type DeckItem = { qid: string; box: number; due: string; added_at: string; last_seen?: string; misses: number; isDue: boolean };
export type DeckView = { today: string; items: DeckItem[]; dueCount: number; graduated: number };
/** What is remembered for a solved incident case (cases.tsx). */
export type CaseMark = { solved: boolean; checks: number; tries: number; proven?: boolean };
/** The saved settings. The three shortcut fields exist in the Windows app only. */
export type AppSettings = { theme?: string; quizLength?: string; mapMode?: string; cases?: Record<string, CaseMark>; shortcutPath?: string; shortcutNotice?: string; shortcutOffered?: boolean };
/** What /api/bootstrap answers: the server in the desktop app, shell/webstore.ts on the web copy. */
export type Boot = { app: string; fullName: string; version: string; dataDir: string; dbPath: string; rootDir: string; settings: AppSettings; windows: boolean; today: string; deck: DeckView; stats: Record<string, { correct: number; seen: number }> };

window.addEventListener("error", e => reportError(`${e.message} @ ${e.filename}:${e.lineno}`));
window.addEventListener("unhandledrejection", e => reportError(`unhandled: ${String((e as PromiseRejectionEvent).reason)}`));

/** Which Practice entry a quiz page belongs to ("" when the page is not a quiz). */
type QuizKind = "" | "mixed" | "lesson" | "missed";
type SideLink = { href: string; label: string; on: boolean; level?: LevelKey; solved?: boolean; swap?: boolean };

function Sidebar({ route, quizKind, quizTopic, quizSetup, boot, locked, showClose, onClose, onNavigate }: { route: string[]; quizKind: QuizKind; quizTopic: number; quizSetup: boolean; boot: Boot; locked?: boolean; showClose?: boolean; onClose?: () => void; onNavigate?: () => void }) {
  const cur = route.join("/");
  const isOn = (href: string, active?: boolean) => active ?? (cur === href || cur.startsWith(href + "/"));
  // stay: the entry's page is on screen, perhaps under a longer address of its own (the decoder opened with its
  // sample, #/cert?sample=1). A click then changes nothing: the page stays as it is, with what the reader pasted,
  // and its history entry keeps the address that draws it again after Back. Without this the click would be a new
  // visit and draw the page empty.
  const item = (href: string, label: string, extra?: React.ReactNode, active?: boolean, stay?: boolean) => (
    <a href={"#/" + href} className={"side-item" + (isOn(href, active) ? " on" : "")} aria-current={isOn(href, active) ? "page" : undefined} onClick={stay ? e => { if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); } : undefined}>{label}{extra}</a>
  );
  const due = boot.deck?.dueCount || 0;
  // In-session only (never saved): every app open starts with the numbered groups collapsed, except that the
  // group holding the page on screen opens by itself until the reader closes it.
  const [toolGroupOpen, setToolGroupOpen] = useState<Record<string, boolean>>({});
  const [stageOpen, setStageOpen] = useState<Record<string, boolean>>({});
  const [practiceGroupOpen, setPracticeGroupOpen] = useState<Record<string, boolean>>({});
  const [noteStageOpen, setNoteStageOpen] = useState<Record<string, boolean>>({});
  const onNote = route[0] === "lesson" && isNote(Number(route[1]));
  // The four maps are the heads of the menu: Mind map holds the lessons, Tool map the Toolbox, Practice map the
  // practice pages and Notes map the Notes lessons. All four start folded (null), and a map folded in that way is open
  // while a page inside it is on screen, so the menu shows where the reader is, and folded again on every other page. A
  // click on a map, on its chevron or its name, opens it to stay (it leaves the record) until the reader folds it. That
  // fold is kept with the page it was made on, so the map opens again while a later page inside it is on screen. Once
  // the reader has left that page the fold is no longer tied to it (null).
  const [folded, setFolded] = useState<Record<string, string | null>>({ lessons: null, toolbox: null, practice: null, notes: null });
  const holds: Record<string, boolean> = { lessons: route[0] === "map" || (route[0] === "lesson" && !onNote), notes: route[0] === "notes" || onNote, toolbox: route[0] === "toolbox" || route[0] === "cert", practice: ["practice", "cases", "quiz", "missed"].includes(route[0]) };
  const isOpen = (g: string) => !(g in folded) || (holds[g] && folded[g] !== cur);
  const unfold = (g: string) => setFolded(f => { const n = { ...f }; delete n[g]; return n; });
  const toggle = (g: string) => isOpen(g) ? setFolded(f => ({ ...f, [g]: cur })) : unfold(g);
  useEffect(() => {
    setFolded(f => {
      if (!Object.keys(f).some(g => f[g] !== null && f[g] !== cur)) return f;
      const n: Record<string, string | null> = {};
      for (const g of Object.keys(f)) n[g] = f[g] === cur ? cur : null;
      return n;
    });
  }, [cur]);
  const lessonsOpen = isOpen("lessons"), toolsOpen = isOpen("toolbox"), practiceOpen = isOpen("practice"), notesOpen = isOpen("notes");
  // One row per map: the chevron folds what the map holds, the name opens the map itself, with its list. A folded map
  // that holds the page on screen keeps its name in the accent colour, as a closed stage or group does.
  // While the map's own page is on screen its name has nothing left to open. A click on it then folds the list, and
  // the next click unfolds it, as on the names of the groups inside. With a branch or an item open on the map there is
  // still somewhere to go: the click then goes back to the full map first. The address does not change for that, so the
  // map is told directly (MAP_HOME in nav.tsx), and it takes the event when it had something open.
  const onMapName = (g: string, here: boolean) => (e: React.MouseEvent) => {
    if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (!here) { unfold(g); return; }   // the link opens the page
    e.preventDefault();
    if (!window.dispatchEvent(new Event(MAP_HOME, { cancelable: true }))) return;
    e.stopPropagation();          // not a move to another page: the menu of a phone stays open
    toggle(g);
  };
  const mapHead = (g: "lessons" | "toolbox" | "practice" | "notes", href: string, label: string, holdsName: string, open: boolean) => {
    const here = cur === href, does = `${holdsName}: ${open ? "fold" : "unfold"}`;
    return (
    <div className="side-map" data-map={g}>
      <button type="button" id={`side-${g}-toggle`} className="side-map-toggle" aria-expanded={open} aria-controls={`side-${g}`} aria-label={holdsName} title={does} onClick={() => toggle(g)}><span className={"chev" + (open ? " open" : "")} aria-hidden="true" /></button>
      <a href={"#/" + href} className={"side-item" + (here ? " on" : !open && holds[g] ? " has-cur" : "")} aria-current={here ? "page" : undefined} aria-expanded={here ? open : undefined} aria-controls={here ? `side-${g}` : undefined} title={here ? does : undefined} onClick={onMapName(g, here)}>{label}</a>
    </div>
    );
  };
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
      <SearchBox at="side" />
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
          {item("cert", "Decode a certificate", undefined, undefined, cur === "cert")}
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
        {mapHead("notes", "notes", "Notes map", "Notes", notesOpen)}
        {notesOpen && <div className="side-group" id="side-notes">
          {NOTE_STAGES.map(st => {
            const hasCur = st.lessons.some(n => cur === `lesson/${n}`);
            const open = noteStageOpen[st.key] ?? hasCur;
            return (
              <div key={st.key} className="side-level" data-note-stage={st.key}>
                <button type="button" className={"side-level-toggle" + (hasCur ? " has-cur" : "")} aria-expanded={open} data-note-toggle={st.key} title={`Stage ${st.n}: ${st.ask}`} onClick={() => setNoteStageOpen(o => ({ ...o, [st.key]: !open }))}>
                  <span className={"chev" + (open ? " open" : "")} aria-hidden="true" /><span className="side-stage-n" aria-hidden="true">{st.n}</span><span className="sr-only">Stage {st.n}: </span><span className="side-stage-name">{st.name}</span>
                </button>
                {open && <div className="side-level-items">{lessonsInStage(st).map(l => (
                  <a key={l.n} href={`#/lesson/${l.n}`} className={"side-item lesson" + (cur === `lesson/${l.n}` ? " on" : "")} aria-current={cur === `lesson/${l.n}` ? "page" : undefined}>
                    <span className="side-num">{noteNo(l.n)}</span><span className="side-lname">{l.short}</span>
                    {l.level && <span className="lv-dot" data-level={l.level} title={`${LEVEL_INFO[l.level].name} level`}><span aria-hidden="true">{LEVEL_INFO[l.level].name[0]}</span><span className="sr-only"> ({LEVEL_INFO[l.level].name} level)</span></span>}
                  </a>
                ))}</div>}
              </div>
            );
          })}
          {item("notes/people", "Who is who")}
          {item("notes/words", "Words to know")}
        </div>}
      </nav>
      {/* the pages that no map holds: always in view, however long the list above is */}
      <div className="side-foot">
        {item("dates", "Key dates")}
        {item("puns", "PKI puns")}
        {item("about", "About and settings", undefined, route[0] === "about" || route[0] === "history")}
      </div>
    </aside>
  );
}

/** Where the reader is, for the top bar: [quiet lead, current page]. */
function crumbs(p: string[], quizDone = false): [string, string] {
  if (p[0] === "lesson") {
    const n = Number(p[1]); const l = LESSONS.find(x => x.n === n);
    if (!l) return ["Lessons", "Not found"];
    if (n === GLOSSARY_N) return ["Lessons", "Glossary"];
    if (isNote(n)) return [`Notes · ${noteStageOf(n)!.name}`, `${noteNo(n)} · ${l.short}`];
    const st = stageOf(n);
    return [st ? `Stage ${st.n} · ${st.name}` : "Lessons", `${l.n} · ${l.short}`];
  }
  if (p[0] === "map") return ["", "Mind map"];
  if (p[0] === "notes") return p[1] ? ["Notes", p[1] === "people" ? "Who is who" : p[1] === "words" ? "Words to know" : "Not found"] : ["", "Notes map"];
  if (p[0] === "dates") return ["", "Key dates"];
  if (p[0] === "cert") return ["Toolbox", "Decode a certificate"];
  if (p[0] === "cases") { const c = CASES.find(x => x.id === p[1]); return ["Practice", p[1] ? (c ? c.short : "Not found") : "Incident cases"]; }
  if (p[0] === "toolbox") { const t = TOOL_TASKS.find(x => x.id === p[1]); return p[1] ? ["Toolbox", p[1] === "read" ? "Read your own output" : t ? t.short : "Not found"] : ["", "Tool map"]; }
  if (p[0] === "quiz") return ["Practice", p[1] === "run" ? (quizDone ? "Quiz results" : "Quiz in progress") : "Quiz"];
  if (p[0] === "missed") return ["Practice", "Missed questions"];
  if (p[0] === "history") return p[1] ? ["About and settings", "Quiz attempt"] : ["", "About and settings"];
  if (p[0] === "practice") return ["", "Practice map"];
  if (p[0] === "puns") return ["", "PKI puns"];
  if (p[0] === "about") return ["", "About and settings"];
  // an old address that leads nowhere (a known one is swapped for its page at once and never shows a name)
  if (p[0] === "page") return ["", currentAddress("#/page/" + (p[1] || "")).startsWith("#/page/") ? "Not found" : "Home"];
  // Home is "#/home" and the empty address (which becomes "#/home" at once); any other first part is not a page
  return !p.length || p[0] === "home" ? ["", "Home"] : ["", "Not found"];
}

function TopBar({ boot, route, quizDone, dark, setDark, onQuit, web, showMenu, navOpen, onMenu }: { boot: Boot; route: string[]; quizDone?: boolean; dark: boolean; setDark: (d: boolean) => void; onQuit: () => void; web?: boolean; showMenu?: boolean; navOpen?: boolean; onMenu?: () => void }) {
  const [lead, here] = crumbs(route, quizDone);
  const lv = route[0] === "lesson" ? LESSONS.find(x => x.n === Number(route[1]))?.level : null;
  return (
    <header className="topbar">
      {showMenu && <button type="button" className="topbar-text topbar-menu" id="btn-nav" aria-expanded={!!navOpen} aria-controls="site-nav" onClick={onMenu}>Menu</button>}
      <span className="topbar-title" title={boot.fullName}>{lead && <><span className="topbar-lead">{lead}</span><span className="topbar-sep" aria-hidden="true">/</span></>}<span className="topbar-here">{here}</span></span>
      {lv && <span className="lv-chip" id="topbar-level" data-level={lv} title={levelBlurb(Number(route[1]), lv)}><span className="lv-long">{LEVEL_INFO[lv].name}</span><span className="lv-short" aria-hidden="true">{LEVEL_INFO[lv].name[0]}</span></span>}
      <span className="topbar-spacer" />
      <SearchBox at="top" />
      <button className="topbar-text" id="btn-theme" onClick={() => setDark(!dark)} title="Switch light / dark theme">{dark ? "Light" : "Dark"}<span className="topbar-word"> theme</span></button>
      <a className="topbar-text topbar-about" href="#/about" title={web ? "Version, theme, quiz history and resetting progress" : "Version, data folder, settings, quiz history, uninstall"}>About</a>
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
          <div className="kv-row"><span className="kv-key">Text version</span><span id="about-text-version"><a href="text/index.html">Every lesson and the quiz bank as plain pages</a>, for screen readers and AI assistants.</span></div>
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

/** The start data as the pages show it. A saved missed question that is no longer in the bank can never be answered,
    so no page lists it, and it is not counted here either: the due number in the menu, on Home, on the Practice map
    and on the quiz setup then agrees with what those pages offer. Nothing that is saved is deleted. */
function deckInBank(boot: Boot, bank: QBank | null): Boot {
  if (!bank || !boot.deck) return boot;
  const ids = new Set(bank.questions.map(q => q.id));
  const items = boot.deck.items.filter(i => ids.has(i.qid));
  if (items.length === boot.deck.items.length) return boot;
  return { ...boot, deck: { ...boot.deck, items, dueCount: items.filter(i => i.isDue).length } };
}

function App() {
  const route = useRoute();
  const [boot, setBoot] = useState<Boot | null>(null);
  const [err, setErr] = useState("");
  const [dark, setDarkState] = useState(false);
  const questions = useQuestions();
  const [quizCfg, setQuizCfg] = useState<QuizConfig | null>(null);
  // The start data is read when the app opens, after a quiz, on Missed questions, after some actions on About and
  // on the cases, and when the date changes (below). The desktop server answers requests side by side, so two
  // answers can come back in the other order: an answer is put in place unless the answer to a later request is
  // there already. quiet: a read that fails changes nothing on screen. Without it a failure puts the error line
  // below in place of the app, as it always has for a read that follows something the reader did.
  const asked = useRef(0), applied = useRef(0);
  const readOn = useRef("");          // the reader's own date at the request whose answer is on screen
  const read = (quiet: boolean): Promise<Boot | null> => {
    const mine = ++asked.current, day = localToday();
    return apiGet<Boot>("/api/bootstrap").then(
      b => { if (mine < applied.current) return null; applied.current = mine; readOn.current = day; setBoot(b); return b; },
      e => { if (!quiet && mine > applied.current) setErr(String(e)); return null; },
    );
  };
  const refresh = () => read(false);
  useEffect(() => { void read(false).then(b => { if (!b) return; const th = b.settings.theme; setDarkState(th ? th === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches); }); }, []);
  // What counts as today, and which missed questions are due, is part of the start data. An app left open past
  // midnight went on showing yesterday: Home said that nothing was due on a day when questions were. So the start
  // data is read again once the reader's date has changed. The check runs at every look of the page's clock
  // (clock.ts): once a minute, and at once when the window or the tab is shown again. It compares two dates of the
  // reader's own clock and never the date in the start data: a test server gives a date of its own choosing
  // (CSLH_TODAY), and the check would then read on and on.
  // When a read for a change of date was started and is still unanswered (0: none). One that has had no answer
  // for 30 s is tried again at the next look.
  const quietAt = useRef(0);
  useEffect(() => {
    const check = () => {
      if (!readOn.current || localToday() === readOn.current) return;
      const t = performance.now();
      if (quietAt.current && t - quietAt.current < 30_000) return;       // one was started less than 30 s ago
      quietAt.current = t || 1;
      void read(true).then(() => { quietAt.current = 0; });
    };
    return onLook(check);
  }, []);
  const setDark = (d: boolean) => { setDarkState(d); apiPost("/api/settings", { theme: d ? "dark" : "light" }).catch(() => {}); };
  const theme = dark ? THEMES.dark : THEMES.light;
  useEffect(() => { document.documentElement.dataset.theme = theme.kind; document.documentElement.style.colorScheme = theme.kind; }, [theme.kind]);
  const shown = useMemo(() => (boot ? deckInBank(boot, questions) : null), [boot, questions]);
  if (err) return <div style={{ padding: 40, fontFamily: "Segoe UI, sans-serif" }}>{isWebPage() ? "Could not open the study app: " : "Could not reach the local server: "}{err}</div>;
  if (!boot) return <div className="loading">Loading…</div>;
  const web = isWebPage();
  return (
    <ThemeCtx.Provider value={theme}>
      <ModalHost>
        {!web && BUILD_VERSION && boot.version !== BUILD_VERSION ? <RestartNeeded boot={boot} />
          : <Shell route={route} boot={shown || boot} refresh={refresh} dark={dark} setDark={setDark} questions={questions} quizCfg={quizCfg} setQuizCfg={setQuizCfg} />}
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

type ShellProps = { route: ReturnType<typeof useRoute>; boot: Boot; refresh: () => void; dark: boolean; setDark: (d: boolean) => void; questions: QBank | null; quizCfg: QuizConfig | null; setQuizCfg: (c: QuizConfig | null) => void };

/** Catches an error thrown while a page is drawn, so one broken page shows a message and not an empty window. The
    side menu and the top bar stay in place, and a move to another page clears the message. */
class PageGuard extends Component<{ at: string; children: ReactNode }, { failed: boolean; at: string }> {
  state = { failed: false, at: this.props.at };
  static getDerivedStateFromProps(props: { at: string }, state: { failed: boolean; at: string }) {
    return props.at !== state.at ? { failed: false, at: props.at } : null;
  }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { reportError(`page error at ${this.props.at}: ${e instanceof Error ? e.message : String(e)}`); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Page title="This page could not be shown">
        <Text>Something went wrong while this page was drawn. Your progress is not affected.</Text>
        <div><Button label="Home" variant="primary" onClick={() => go("#/home")} /></div>
      </Page>
    );
  }
}

const NO_FOLDS: string[] = [];

function Shell({ route, boot, refresh, dark, setDark, questions, quizCfg, setQuizCfg }: ShellProps) {
  const { toast } = useModal();
  const { quit: onQuit } = useAppActions(boot);
  const web = isWebPage();
  const narrow = useNarrow(web);
  // The phone menu. While it is open the page behind it cannot be reached, the keyboard starts on its Close button
  // and Escape closes it. Closing it without a move to another page hands the keyboard back to the Menu button.
  const [navOpen, setNavOpen] = useState(false);
  const focusBack = useRef(false);
  const toPage = useRef(false);          // the menu was shut by a move that began inside it (a search result)
  const closeNav = (back = false) => { focusBack.current = back; setNavOpen(false); };
  const toggleNav = () => { focusBack.current = false; setNavOpen(o => !o); };
  const menuOpen = web && narrow && navOpen;
  useEffect(() => { if (!narrow) closeNav(); }, [narrow]);
  useEffect(() => {
    document.documentElement.dataset.nav = navOpen ? "open" : "";
    if (menuOpen) document.getElementById("btn-nav-close")?.focus();
    else if (focusBack.current) { focusBack.current = false; document.getElementById("btn-nav")?.focus(); }
    // While the menu was open the page area could not take the keyboard. Now it can (this runs after the page area
    // is unlocked), so the keyboard follows the reader to the page.
    else if (toPage.current) { toPage.current = false; document.querySelector<HTMLElement>(".main")?.focus({ preventScroll: true }); }
  }, [navOpen, menuOpen]);
  useEffect(() => {
    if (!menuOpen) return;
    // Escape in the search box first empties the box; with nothing typed it closes the menu. The listener works in
    // the capture phase, so it reads the box before the search box's own handler has emptied it.
    const k = (e: KeyboardEvent) => { const el = e.target as HTMLInputElement | null; if (e.key === "Escape" && !(el && el.tagName === "INPUT" && el.value)) closeNav(true); };
    window.addEventListener("keydown", k, true);
    return () => window.removeEventListener("keydown", k, true);
  }, [menuOpen]);
  useEffect(() => {
    if (!web) return;
    const on = () => { if (document.documentElement.dataset.nav === "open") toPage.current = true; closeNav(); };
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
  const pathKey = p.join("/");
  // Which Practice entry the quiz on screen belongs to: the setup page says it in its address, a running quiz in its mode.
  const running = p[0] === "quiz" && p[1] === "run" && quizCfg ? String(quizCfg.mode) : "";
  const setup = route.q.get("mode") === "missed" ? "missed" : route.q.get("topic") ? "topic" : "mixed";
  const quizMode = running || setup;
  // a run that is none of the three setup modes (a gaps quiz from a map) belongs to no quiz entry
  const quizKind: QuizKind = p[0] !== "quiz" ? "" : quizMode === "topic" ? "lesson" : quizMode === "missed" ? "missed" : quizMode === "mixed" ? "mixed" : "";
  // The lesson last quizzed by itself: from the address of the setup page, or from the quiz that is running. The setup
  // page comes back to it after Mixed, and the menu's "Quiz one lesson" and the Practice map's pill both lead to it.
  const lastQuizTopic = useRef(1);
  const topicNow = p[0] !== "quiz" ? 0 : running ? (running === "topic" && quizCfg ? Number(quizCfg.filters.topic) || 0 : 0) : Number(route.q.get("topic")) || 0;
  if (LESSONS.some(l => l.n === topicNow)) lastQuizTopic.current = topicNow;
  const quizTopic = lastQuizTopic.current;
  const quizSetup = p[0] === "quiz" && p[1] !== "run";
  const quizDone = !!quizCfg && runFinished(quizCfg.runId);
  // An old address (#/page/<id>, from links written before the lessons had numbers) leads to the page it meant. The
  // address is replaced, not added to, so Back from that page returns to where the link was. An address added on top
  // would send the reader forward again on every Back.
  const meant = p[0] === "page" ? currentAddress(`#/page/${p[1] || ""}`) : "";
  const alias = meant.startsWith("#/page/") ? "" : meant;
  // A quiz lives in memory only. When its address is opened with no quiz there (after a reload), show the setup
  // page under the setup page's own address.
  const noRun = p[0] === "quiz" && p[1] === "run" && !quizCfg;
  // Home has one address, "#/home". The app opens with none: "#/home" is put in its place, on the same history
  // entry, so the menu's Home entry is the address on screen and a click on it changes nothing.
  const bare = p.length === 0;
  // All three act only while the address is still the one this page was drawn for.
  useEffect(() => {
    if (alias && location.hash.startsWith("#/page/")) swapTo(alias);
    else if (noRun && location.hash.startsWith("#/quiz/run")) swapTo("#/quiz");
    else if (bare && /^#?\/?(\?|$)/.test(location.hash)) swapTo("#/home");
  }, [alias, noRun, bare]);
  // The reader's place (shell/nav.tsx): after Back or Forward the page returns to where it was, with the folds that
  // were open then. Every page gets the same navigation, so its folds report to the same record.
  const place = useMemo(() => arrivedPlace(), [route.nonce]);
  const navDefault: NavApi = { go, openFolds: place ? place.open : NO_FOLDS, expandAll: 0, collapseAll: 0, onFold: foldChanged, restored: !!place };
  const start = (c: QuizConfig) => { setQuizCfg(c); go("#/quiz/run"); };
  // Every page outside the lessons is drawn anew for each history entry: the entry's stamp is the key of the frame
  // around the page (PageGuard, below). So a page that keeps a note with its entry (a map, Key dates, a
  // Toolbox question, a case) reads the note of the entry it is on, and every page starts from the folds of that
  // entry, also when Back or Forward moves between two entries of the same page. The lesson view is kept from one
  // lesson to the next (its lesson map panel stays open) and draws the lesson anew for every visit itself (nav.tsx).
  const frame = p[0] === "lesson" ? "lesson" : String(route.stamp);
  let view: ReactNode;
  if (p[0] === "page") view = alias ? null : <Page title="Not found"><Text>That page is not part of this app.</Text></Page>;
  else if (p[0] === "lesson") view = <LessonView n={Number(p[1])} s={route.q.get("s") || ""} f={(route.q.get("f") || "").split(",").filter(Boolean)} map={route.q.get("map") === "1"} nonce={route.nonce} open={place ? place.open : undefined} restore={!!place} openAll={route.q.get("open") === "all"} />;
  else if (p[0] === "map") view = <MindMap boot={boot} questions={questions} start={start} />;
  else if (p[0] === "notes" && !p[1]) view = <NotesMap boot={boot} questions={questions} start={start} />;
  else if (p[0] === "notes" && p[1] === "people") view = <NotesPeople />;
  else if (p[0] === "notes" && p[1] === "words") view = <NotesWords />;
  else if (p[0] === "dates") view = <DatesPage boot={boot} pick={route.q.get("d") || ""} nonce={route.nonce} />;
  else if (p[0] === "cert") view = <CertPage start={route.q.get("sample") ? "sample" : ""} />;
  else if (p[0] === "toolbox" && p[1] === "read") view = <ToolReadPage />;
  else if (p[0] === "toolbox" && p[1]) view = <ToolTaskPage key={p[1]} id={p[1]} asked={route.q.get("run") || ""} />;
  else if (p[0] === "toolbox") view = <ToolboxHome boot={boot} questions={questions} start={start} />;
  else if (p[0] === "cases" && p[1]) view = <CaseRun key={p[1]} id={p[1]} boot={boot} refresh={refresh} />;
  else if (p[0] === "cases") view = <CasesHome boot={boot} refresh={refresh} />;
  else if (p[0] === "quiz" && p[1] === "run" && quizCfg) view = <QuizRun key={quizCfg.runId} cfg={quizCfg} questions={questions} onDone={refresh} setCfg={setQuizCfg} />;
  else if (p[0] === "quiz") view = <QuizHome questions={questions} boot={boot} q={route.q} lastTopic={quizTopic} start={start} />;
  else if (p[0] === "missed") view = <MissedDeck questions={questions} boot={boot} refresh={refresh} start={start} />;
  else if (p[0] === "history" && p[1]) view = <HistoryDetail id={Number(p[1])} questions={questions} start={start} />;
  else if (p[0] === "puns") view = <PunsPage boot={boot} />;
  else if (p[0] === "practice") view = <PracticeMap boot={boot} questions={questions} quizTopic={quizTopic} start={start} />;
  // the history list is a section of About and settings; the old address still leads to it. The key makes a move
  // between the two addresses mount the page again, so the section opens and is scrolled to.
  else if (p[0] === "history" || p[0] === "about") view = web ? <WebAbout key={p[0]} boot={boot} refresh={refresh} dark={dark} setDark={setDark} history={p[0] === "history"} /> : <About key={p[0]} boot={boot} refresh={refresh} dark={dark} setDark={setDark} history={p[0] === "history"} />;
  else if (!p.length || p[0] === "home") view = <Home boot={boot} questions={questions} />;
  // an address this app does not have (a typing slip): say so, as for a lesson or a case that does not exist
  else view = <Page title="Not found"><Text>That page is not part of this app.</Text><div><Button label="Home" variant="primary" onClick={() => go("#/home")} /></div></Page>;
  // After a move to another page: back to the reader's place, or to the top (a link to one section of a lesson
  // scrolls there by itself). Then the keyboard follows the page, so scroll keys and Tab start in the page area
  // and not in the menu that was just used.
  const lastPath = useRef<string | null>(null);
  const lastEntry = useRef<string | null>(null);
  useEffect(() => {
    // a link to one part of a lesson: the lesson view scrolls there by itself
    const deep = p[0] === "lesson" && !!(route.q.get("s") || route.q.get("f"));
    // A change inside one page (the quiz setup's mode, the same link again) is not a move, unless Back made it.
    // Another history entry of the same page is one (the page's menu entry, clicked from an address with more in
    // it): the page starts at its top again and the keyboard follows it. Only a link to a part of the lesson on
    // screen is left to the lesson view.
    const entry = String(route.stamp);
    const moved = lastPath.current !== pathKey || (lastEntry.current !== entry && !deep);
    lastPath.current = pathKey;
    lastEntry.current = entry;
    const main = document.querySelector<HTMLElement>(".main");
    if (!main || (!moved && !place)) return;
    let grow: ResizeObserver | null = null;
    let giveUp = 0;
    const done = () => { if (grow) grow.disconnect(); grow = null; window.clearTimeout(giveUp); main.removeEventListener("wheel", done); main.removeEventListener("touchstart", done); };
    if (place) {
      main.scrollTop = place.y;
      // A page that is still loading its data is too short for that. Try again as it grows, for a moment, unless
      // the reader starts to scroll.
      if (main.scrollTop < place.y - 2 && typeof ResizeObserver !== "undefined") {
        grow = new ResizeObserver(() => { main.scrollTop = place.y; if (main.scrollTop >= place.y - 2) done(); });
        for (const el of Array.from(main.children)) grow.observe(el);
        giveUp = window.setTimeout(done, 2000);
        main.addEventListener("wheel", done, { passive: true });
        main.addEventListener("touchstart", done, { passive: true });
      }
    } else if (!deep) main.scrollTo({ top: 0 });
    main.focus({ preventScroll: true });
    return done;
  }, [pathKey, place, route.stamp]);
  // Note the place while the reader scrolls, and at once on a click, which may be about to leave the page.
  useEffect(() => {
    const main = document.querySelector<HTMLElement>(".main");
    if (!main) return;
    main.addEventListener("scroll", placeChanged, { passive: true });
    document.addEventListener("click", flushPlace, true);
    return () => { main.removeEventListener("scroll", placeChanged); document.removeEventListener("click", flushPlace, true); };
  }, []);
  // The page's name: said to a screen reader when the keyboard lands on the page area, and on the web copy it is
  // also the name of the browser tab and of the entry in the browser's history.
  const here = crumbs(p, quizDone)[1];
  useEffect(() => { if (web) document.title = here === "Home" ? "CS Learning Hub" : `${here} · CS Learning Hub`; }, [web, here]);
  return (
    <div className="shell">
      {menuOpen && <div className="nav-scrim" onClick={() => closeNav(true)} />}
      <Sidebar route={p} quizKind={quizKind} quizTopic={quizTopic} quizSetup={quizSetup} boot={boot} locked={web && narrow && !navOpen} showClose={menuOpen} onClose={() => closeNav(true)} onNavigate={menuOpen ? () => closeNav(true) : undefined} />
      <div className="content" ref={el => { if (!el) return; if (menuOpen) el.setAttribute("inert", ""); else el.removeAttribute("inert"); }}>
        <TopBar boot={boot} route={p} quizDone={quizDone} dark={dark} setDark={setDark} onQuit={onQuit} web={web} showMenu={web && narrow} navOpen={navOpen} onMenu={toggleNav} />
        <main className="main" tabIndex={-1} aria-label={here}><NavCtx.Provider value={navDefault}><WordsCtx.Provider value={pageWords(p)}><PageGuard key={frame} at={pathKey}>{view}</PageGuard></WordsCtx.Provider></NavCtx.Provider></main>
      </div>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
