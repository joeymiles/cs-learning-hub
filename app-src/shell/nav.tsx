import { useEffect, useMemo, useState } from "react";
import { NavCtx, useGrokTheme, Page, Text, Button } from "../kit";
import type { NavApi } from "../kit";
import { LESSONS } from "./registry";

function parseHash(): { path: string[]; q: URLSearchParams } {
  const h = location.hash.replace(/^#\/?/, "");
  const [p, qs] = h.split("?");
  return { path: p ? p.split("/").map(decodeURIComponent) : [], q: new URLSearchParams(qs || "") };
}
export function useRoute() {
  const [r, setR] = useState(parseHash());
  const [nonce, setNonce] = useState(0);
  useEffect(() => { const on = () => { setR(parseHash()); setNonce(n => n + 1); }; window.addEventListener("hashchange", on); return () => window.removeEventListener("hashchange", on); }, []);
  return { ...r, nonce };
}
export function go(href: string) {
  const h = href.startsWith("#") ? href : "#" + href;
  if (location.hash === h) window.dispatchEvent(new HashChangeEvent("hashchange")); else location.hash = h;
}

export function LessonView({ n, s = "", f = [], nonce, scroller = ".main", inDrawer = false }: { n: number; s?: string; f?: string[]; nonce: number; scroller?: string; inDrawer?: boolean }) {
  const t = useGrokTheme();
  const lesson = LESSONS.find(l => l.n === n);
  // Expand/Collapse all counters belong to one lesson visit: navigating (new lesson or deep link)
  // resets them, so folds on the next page start closed except the ones the link asks for.
  const visit = `${n}|${nonce}`;
  const [ea, setEa] = useState({ visit, c: 0 });
  const [ca, setCa] = useState({ visit, c: 0 });
  const expandAll = ea.visit === visit ? ea.c : 0;
  const collapseAll = ca.visit === visit ? ca.c : 0;
  const setExpandAll = (fn: (x: number) => number) => setEa({ visit, c: fn(expandAll) });
  const setCollapseAll = (fn: (x: number) => number) => setCa({ visit, c: fn(collapseAll) });
  // anchor folds are a nested chain under section s: [f1, f2] -> "s/f1/f2"
  const foldPath = s && f.length ? s + "/" + f.join("/") : "";
  const openFolds = useMemo(() => [...(foldPath ? [foldPath] : []), ...(s ? ["section:" + s] : [])], [s, f.join(","), nonce]);
  const nav: NavApi = { go, openFolds, expandAll, collapseAll };
  useEffect(() => {
    const main = document.querySelector(scroller);
    if (!s && !f.length) { main?.scrollTo({ top: 0 }); return; }
    const id = setTimeout(() => {
      let el: Element | null = null;
      if (foldPath) el = Array.from(document.querySelectorAll(scroller + " [data-fold]")).find(x => x.getAttribute("data-fold") === foldPath) || null;
      if (!el && s) el = document.querySelector(scroller + " #" + CSS.escape(s));
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "start" }); el.classList.add("flash"); setTimeout(() => el && el.classList.remove("flash"), 2200); }
    }, 180);
    return () => clearTimeout(id);
  }, [n, nonce]);
  if (!lesson) return <Page title="Lesson not found"><Text>That lesson does not exist.</Text></Page>;
  const C = lesson.C;
  const prev = LESSONS.find(l => l.n === n - 1), next = LESSONS.find(l => l.n === n + 1);
  return (
    <NavCtx.Provider value={nav}>
      <div className="lesson-bar">
        <span style={{ ...t.font.label, color: t.text.secondary }}>Lesson {n} of {LESSONS.length}</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Button label="Expand all" onClick={() => setExpandAll(x => x + 1)} />
          <Button label="Collapse all" onClick={() => setCollapseAll(x => x + 1)} />
          {!inDrawer && <Button label={`Quiz on lesson ${n}`} variant="primary" onClick={() => go(`#/quiz?topic=${n}`)} />}
        </div>
      </div>
      <C key={visit} />
      {!inDrawer && <div className="lesson-nav">
        {prev ? <Button label={`← ${prev.n}. ${prev.short}`} onClick={() => go(`#/lesson/${prev.n}`)} /> : <span />}
        {next ? <Button label={`${next.n}. ${next.short} →`} variant="primary" onClick={() => go(`#/lesson/${next.n}`)} /> : <Button label="Take a mixed quiz →" variant="primary" onClick={() => go("#/quiz")} />}
      </div>}
    </NavCtx.Provider>
  );
}

