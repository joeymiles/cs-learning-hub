/* CS Learning Hub — local re-implementation of the small set of page-kit blocks the
   original Grok Pages used, so the ported lessons render (and animate) the same way
   offline. React is bundled locally; nothing here touches the network. */
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useCallback, useReducer, Fragment } from "react";
import type { ReactNode, CSSProperties, KeyboardEvent, ChangeEvent, MouseEvent, PointerEvent, FocusEvent } from "react";
import { Marked, WordArea, Words, WordsCtx } from "./words";
export { useEffect, useMemo, useRef, useState, useCallback, useReducer, Fragment };
export { Marked, WordArea, WordsCtx };
export type { ReactNode, CSSProperties, KeyboardEvent, ChangeEvent, MouseEvent, PointerEvent, FocusEvent };

/* ---------------- theme ---------------- */
type Style = { fontSize: string; lineHeight: string; letterSpacing: string };
const st = (s: number, l: number): Style => ({ fontSize: s + "px", lineHeight: l + "px", letterSpacing: "0" });
const FONT = `"Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif`;
const MONO = `"Cascadia Mono", Consolas, "SFMono-Regular", Menlo, monospace`;
const CAT = ["#2F7CF6", "#E8A803", "#13A8BF"];
function makeTheme(kind: "light" | "dark") {
  const L = kind === "light";
  const ink = L ? "13,13,13" : "245,245,245";
  const a = (p: number) => `rgba(${ink},${p})`;
  return {
    kind,
    bg: { base: L ? "#FFFFFF" : "#141414", subtle: L ? "#F6F6F6" : "#1C1C1C", elevated: L ? "#FFFFFF" : "#232323" },
    text: {
      primary: L ? "#0D0D0D" : "#F5F5F5", secondary: a(0.62), tertiary: a(0.45), onColor: "#FFFFFF", onPrimary: L ? "#FFFFFF" : "#0D0D0D",
      accent: L ? "#1F6FE5" : "#6AA6FF", success: L ? "#1E8E3E" : "#4CC27A", warning: L ? "#B26A00" : "#F0B84A", danger: L ? "#C5221F" : "#FF7A70",
      accentDeep: L ? "#0B3C8C" : "#BBD6FF", successDeep: L ? "#0D5323" : "#BDEBCB", warningDeep: L ? "#6B3F00" : "#FBE2B0", dangerDeep: L ? "#7A1411" : "#FFC9C4",
    },
    fill: {
      primary: L ? "#0D0D0D" : "#F5F5F5", primaryHover: L ? "#333333" : "#D9D9D9", secondary: a(L ? 0.06 : 0.12), secondaryHover: a(L ? 0.12 : 0.22),
      hover: a(L ? 0.05 : 0.08), pressed: a(L ? 0.09 : 0.12), accent: L ? "#1F6FE5" : "#4D90FE", controlChecked: L ? "#1F6FE5" : "#4D90FE",
      accentSubtle: L ? "rgba(31,111,229,0.09)" : "rgba(77,144,254,0.17)", successSubtle: L ? "rgba(30,142,62,0.09)" : "rgba(76,194,122,0.17)",
      warningSubtle: L ? "rgba(232,168,3,0.12)" : "rgba(240,184,74,0.17)", dangerSubtle: L ? "rgba(197,34,31,0.09)" : "rgba(255,122,112,0.17)",
    },
    border: { subtle: a(0.06), weak: a(0.1), default: a(0.15), strong: a(0.3), focus: a(0.4) },
    font: {
      family: FONT, mono: MONO, heading1: st(28, 34), heading2: st(20, 26), heading3: st(17, 24), body1: st(16, 24), subtext: st(15, 22),
      table: st(14, 20), metric: st(26, 32), body2: st(15, 22), label: st(13, 18), caption: st(12, 16), code: st(13.5, 20),
    },
    weight: { regular: 400 as const, medium: 500 as const, semibold: 600 as const },
    radius: { sm: 4 as const, md: 8 as const, lg: 12 as const, xl: 16 as const, full: 9999 as const },
    motion: { hover: "120ms", easing: "cubic-bezier(.2,0,0,1)" },
    dataviz: {
      categorical: CAT, other: L ? "#9AA0A6" : "#7A7F85", negative: L ? "#D93025" : "#FF6B60", singleSeriesRest: L ? "#C9DCFC" : "#24406E",
      areaAlpha: L ? "29" : "3D", bandAlpha: "40", blueTint: L ? "#2F7CF629" : "#2F7CF63D", blue5: L ? "#0B3C8C" : "#BBD6FF",
      sequential: L ? ["#E3EEFE", "#B9D3FC", "#7FAEF9", "#4A8CF7", "#1F6FE5", "#0B3C8C"] : ["#16243B", "#1D3B6B", "#245AA8", "#2F7CF6", "#76A9FA", "#BBD6FF"],
      diverging: ["#D93025", L ? "#E8EAED" : "#3C4043", "#2F7CF6"],
    },
    chart: [CAT[0], CAT[1], CAT[2], L ? "#9AA0A6" : "#7A7F85"] as [string, string, string, string],
  };
}
export type GrokTheme = ReturnType<typeof makeTheme>;
export const THEMES = { light: makeTheme("light"), dark: makeTheme("dark") };
export const ThemeCtx = createContext<GrokTheme>(THEMES.light);
export function useGrokTheme(): GrokTheme { return useContext(ThemeCtx); }

/* ---------------- navigation + deep links ---------------- */
export function slug(s: string): string {
  return String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
}
/** expandAll and collapseAll share one running number: the higher one is the button pressed last (see LessonView).
    printAll: every fold and collapsible section starts open. Set only by the text version (app-src/text/entry.tsx),
    which renders a lesson once, outside the browser, where no effect runs to open anything later.
    onFold: told each time a fold (its path) or a collapsible section ("section:" and its id) opens or shuts, so the
    shell can keep the reader's place for Back (shell/nav.tsx).
    restored: the page is drawn for a return through history, and openFolds is the reader's place. The place alone
    then says what is open: a section that starts open stays shut when the reader had shut it. */
export type NavApi = { go: (href: string) => void; openFolds: string[]; expandAll: number; collapseAll: number; printAll?: boolean; onFold?: (key: string, open: boolean) => void; restored?: boolean };
export const NavCtx = createContext<NavApi>({ go: (h: string) => { location.hash = h.replace(/^#/, ""); }, openFolds: [], expandAll: 0, collapseAll: 0 });
export function useNav() { return useContext(NavCtx); }

function isInternal(href: string) { return href.startsWith("#/"); }
export function openHref(href: string, nav: NavApi) {
  if (isInternal(href)) nav.go(href);
  else window.open(href, "_blank", "noopener");
}

/* ---------------- inline text: `code`, bare URLs, and the words of the glossary (words.tsx) ---------------- */
function inline(node: ReactNode, t: GrokTheme): ReactNode {
  if (typeof node !== "string") {
    if (Array.isArray(node)) return node.map((n, i) => <Fragment key={i}>{inline(n, t)}</Fragment>);
    return node;
  }
  const parts = node.split(/(`[^`]+`|https?:\/\/[^\s)]+)/g);
  if (parts.length === 1) return <Words text={node} />;
  return parts.map((p, i) => {
    // A piece of code longer than its line breaks at the end of the line. Left whole it sticks out past the edge of
    // a phone, and the page can then be pushed sideways.
    if (p.startsWith("`") && p.endsWith("`") && p.length > 1) return <code key={i} style={{ fontFamily: t.font.mono, fontSize: "0.92em", background: t.fill.secondary, borderRadius: 4, padding: "1px 5px", overflowWrap: "break-word" }}>{p.slice(1, -1)}</code>;
    if (/^https?:\/\//.test(p)) return <a key={i} href={p} target="_blank" rel="noopener noreferrer" style={{ color: t.text.accent }}>{p}</a>;
    return p ? <Words key={i} text={p} /> : null;
  });
}
export function Inline({ children }: { children?: ReactNode }) { const t = useGrokTheme(); return <>{inline(children, t)}</>; }

/* ---------------- page + section ---------------- */
type Tone = "success" | "warning" | "danger";
const PageCtx = createContext<{ width: string }>({ width: "column" });
export function Page({ title, summary, sources, width = "column", children }: { title: string; summary?: string; sources?: string[]; width?: "column" | "wide" | "full"; lang?: string; palette?: string[]; children?: ReactNode }) {
  const t = useGrokTheme();
  const words = useContext(WordsCtx);
  const max = width === "column" ? 760 : width === "wide" ? 1280 : 1600;
  return (
    <PageCtx.Provider value={{ width }}><WordArea>
      <article className="kit-page" style={{ maxWidth: max, margin: "0 auto", padding: "28px 28px 64px", fontFamily: t.font.family, color: t.text.primary }}>
        <h1 style={{ ...t.font.heading1, fontWeight: 650, margin: "0 0 8px" }}>{title}</h1>
        {summary && <p style={{ ...t.font.body1, color: t.text.secondary, margin: "0 0 20px" }}>{inline(summary, t)}</p>}
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>{children}</div>
        {sources && sources.length > 0 && (
          <Section heading="Sources" collapsible>
            <ul style={{ margin: 0, paddingLeft: 20, ...t.font.label, color: t.text.secondary }}>{sources.map(s => <li key={s}><a href={s} target="_blank" rel="noopener noreferrer" style={{ color: t.text.accent, wordBreak: "break-all" }}>{s}</a></li>)}</ul>
          </Section>
        )}
        {words && <div className="word-said sr-only" role="status" />}
      </article>
    </WordArea></PageCtx.Provider>
  );
}
/** Sections and folds that say what their words mean themselves, a word and its meaning in each row: nothing is marked. */
const TELLS = /^(Key terms|Vocabulary)$|\bwords you need$/;
const SectionDepth = createContext(0);
const SectionIdCtx = createContext<string>("");
export function Section({ heading, id, caption, actions, collapsible, defaultOpen, children }: { heading?: string; id?: string; caption?: string; actions?: ReactNode; collapsible?: boolean; defaultOpen?: boolean; children?: ReactNode }) {
  const t = useGrokTheme();
  const depth = useContext(SectionDepth);
  const parentSid = useContext(SectionIdCtx);
  const nav = useNav();
  const sid = id || (heading ? slug(heading) : undefined);
  const asked = !!sid && nav.openFolds.includes("section:" + sid);
  const [open, setOpen] = useState(collapsible ? (!!defaultOpen && !nav.restored) || !!nav.printAll || asked || nav.expandAll > nav.collapseAll : true);
  useEffect(() => { if (collapsible && nav.expandAll > nav.collapseAll) setOpen(true); }, [nav.expandAll]);
  useEffect(() => { if (collapsible && nav.collapseAll > nav.expandAll) setOpen(!!defaultOpen); }, [nav.collapseAll]);
  useEffect(() => { if (collapsible && asked) setOpen(true); }, [nav.openFolds.join("|")]);
  useEffect(() => { if (collapsible && sid && nav.onFold) nav.onFold("section:" + sid, open); }, [open]);
  const H = depth === 0 ? "h2" : "h3";
  const hs = depth === 0 ? t.font.heading2 : t.font.heading3;
  return (
    <SectionDepth.Provider value={depth + 1}><SectionIdCtx.Provider value={sid || parentSid}>
      <section id={sid} data-anchor={sid} className="kit-section" style={{ scrollMarginTop: 16 }}>
        {heading && (
          <div style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
            {collapsible ? (
              <button type="button" className="kit-sec-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
                <span className={"chev" + (open ? " open" : "")} aria-hidden="true" />
                <H style={{ ...hs, fontWeight: 620, margin: 0 }}>{heading}</H>
              </button>
            ) : <H style={{ ...hs, fontWeight: 620, margin: 0 }}>{heading}</H>}
            {actions && <div style={{ marginLeft: "auto" }}>{actions}</div>}
          </div>
        )}
        <WordArea plain={!!heading && TELLS.test(heading)}>{open && <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>{children}</div>}</WordArea>
        {open && caption && <div style={{ ...t.font.caption, color: t.text.tertiary, marginTop: 8 }}>{caption}</div>}
      </section>
    </SectionIdCtx.Provider></SectionDepth.Provider>
  );
}

/* ---------------- Fold: shared drill-down block (several levels deep) ---------------- */
const FoldPath = createContext<string>("");
export function Fold({ title, hint, level = 1, children }: { title: string; hint?: string; level?: number; children?: ReactNode }) {
  const t = useGrokTheme();
  const nav = useNav();
  const parent = useContext(FoldPath);
  const sectionId = useContext(SectionIdCtx);
  const fid = slug(title);
  // full path: <section id>/<fold>/<child fold>… so identical fold titles in different sections stay distinct
  const path = (parent || sectionId || "page") + "/" + fid;
  const want = nav.openFolds.some(f => f === path || f.startsWith(path + "/"));
  const [open, setOpen] = useState(want || !!nav.printAll || nav.expandAll > nav.collapseAll);
  useEffect(() => { if (want) setOpen(true); }, [want, nav.openFolds.join("|")]);
  useEffect(() => { if (nav.expandAll > nav.collapseAll) setOpen(true); }, [nav.expandAll]);
  useEffect(() => { if (nav.collapseAll > nav.expandAll) setOpen(false); }, [nav.collapseAll]);
  useEffect(() => { if (nav.onFold) nav.onFold(path, open); }, [open]);
  const toggle = () => setOpen(!open);
  return (
    <FoldPath.Provider value={path}>
      <div className="kit-fold" id={"fold-" + path.replace(/\//g, "--")} data-fold={path} data-open={open ? "true" : "false"} style={{ paddingLeft: 14, marginTop: 12, scrollMarginTop: 16 }}>
        <div role="button" tabIndex={0} aria-expanded={open} onClick={toggle} onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } }}
          style={{ cursor: "pointer", display: "flex", gap: 8, alignItems: "baseline", flexWrap: "wrap", fontFamily: t.font.family, color: t.text.primary, fontWeight: 600, fontSize: level === 1 ? 16 : 15, userSelect: "none" }}>
          <span className={"chev" + (open ? " open" : "")} aria-hidden="true" />
          <span>{title}</span>
          {hint && <span style={{ fontWeight: 400, color: t.text.tertiary, fontSize: 13 }}>{hint}</span>}
        </div>
        <WordArea plain={TELLS.test(title)}>{open && <div className="kit-fold-body" style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 12 }}>{children}</div>}</WordArea>
      </div>
    </FoldPath.Provider>
  );
}

/* ---------------- text blocks ---------------- */
export function Text({ children }: { children?: ReactNode }) {
  const t = useGrokTheme();
  return <p style={{ ...t.font.body1, margin: 0, color: t.text.primary }}>{inline(children, t)}</p>;
}
export function Callout({ lead, tone, children }: { lead?: string; tone?: "info" | Tone; children?: ReactNode }) {
  const t = useGrokTheme();
  const bg = tone === "info" ? t.fill.accentSubtle : tone === "success" ? t.fill.successSubtle : tone === "warning" ? t.fill.warningSubtle : tone === "danger" ? t.fill.dangerSubtle : t.fill.secondary;
  const head = tone === "info" ? t.text.accent : tone === "success" ? t.text.success : tone === "warning" ? t.text.warning : tone === "danger" ? t.text.danger : t.text.primary;
  const body = tone === "info" ? t.text.accentDeep : tone === "success" ? t.text.successDeep : tone === "warning" ? t.text.warningDeep : tone === "danger" ? t.text.dangerDeep : t.text.primary;
  return (
    <div className="kit-callout" style={{ background: bg, borderRadius: 12, padding: "14px 16px", ...t.font.body2 }}>
      {lead && <div style={{ color: head, fontWeight: 620, marginBottom: 4 }}>{lead}</div>}
      <div style={{ color: body }}>{inline(children, t)}</div>
    </div>
  );
}
type ListItem = string | { text: ReactNode; items?: ListItem[]; bullets?: boolean };
function renderItems(items: ListItem[], t: GrokTheme, marker?: "pro" | "con", ordered = false): ReactNode {
  const L = ordered ? "ol" : "ul";
  return (
    <L style={{ margin: 0, paddingLeft: marker ? 0 : 22, listStyle: marker ? "none" : undefined, display: "flex", flexDirection: "column", gap: 6 }}>
      {items.map((it, i) => {
        const text = typeof it === "string" ? it : it.text;
        const sub = typeof it === "string" ? undefined : it.items;
        return (
          <li key={i} style={{ ...t.font.body1, color: t.text.primary }}>
            {marker && <span style={{ color: marker === "pro" ? t.text.success : t.text.danger, fontWeight: 700, marginRight: 8 }}>{marker === "pro" ? "+" : "−"}</span>}
            {inline(text, t)}
            {sub && <div style={{ marginTop: 6 }}>{renderItems(sub, t, undefined, false)}</div>}
          </li>
        );
      })}
    </L>
  );
}
export function BulletList({ items, marker }: { items: ListItem[]; marker?: "pro" | "con" }) { const t = useGrokTheme(); return <>{renderItems(items, t, marker)}</>; }
export function NumberedList({ items }: { items: ListItem[] }) { const t = useGrokTheme(); return <>{renderItems(items, t, undefined, true)}</>; }
export function Steps({ steps }: { steps: { title: ReactNode; detail?: ReactNode }[] }) {
  const t = useGrokTheme();
  return (
    <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
      {steps.map((s, i) => (
        <li key={i} style={{ display: "flex", gap: 12 }}>
          <span style={{ flex: "0 0 26px", height: 26, borderRadius: 13, background: t.fill.secondary, color: t.text.secondary, display: "grid", placeItems: "center", ...t.font.label, fontWeight: 600 }}>{i + 1}</span>
          <div><div style={{ ...t.font.body1, fontWeight: 600 }}>{inline(s.title, t)}</div>{s.detail && <div style={{ ...t.font.body2, color: t.text.secondary }}>{inline(s.detail, t)}</div>}</div>
        </li>
      ))}
    </ol>
  );
}
export function Rows({ rows }: { rows: { lead?: string; title: string; detail?: string; meta?: string; status?: { label: string; tone?: Tone } }[] }) {
  const t = useGrokTheme();
  return (
    <div style={{ display: "flex", flexDirection: "column" }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", gap: 14, padding: "10px 0", borderTop: i ? `1px solid ${t.border.subtle}` : "none", alignItems: "baseline" }}>
          {r.lead && <span style={{ ...t.font.label, color: t.text.tertiary, minWidth: 22, fontVariantNumeric: "tabular-nums" }}>{r.lead}</span>}
          <div style={{ flex: 1 }}><div style={{ ...t.font.body1, fontWeight: 560 }}>{inline(r.title, t)}</div>{r.detail && <div style={{ ...t.font.body2, color: t.text.secondary }}>{inline(r.detail, t)}</div>}</div>
          {r.meta && <span style={{ ...t.font.label, color: t.text.secondary }}>{r.meta}</span>}
          {r.status && <Status tone={r.status.tone}>{r.status.label}</Status>}
        </div>
      ))}
    </div>
  );
}
export function Status({ tone = "neutral", children }: { tone?: Tone | "accent" | "neutral"; children: ReactNode }) {
  const t = useGrokTheme();
  const c = tone === "success" ? t.text.success : tone === "warning" ? t.text.warning : tone === "danger" ? t.text.danger : tone === "accent" ? t.text.accent : t.text.secondary;
  return <span style={{ ...t.font.label, color: c, background: t.fill.secondary, padding: "2px 8px", borderRadius: 999, fontWeight: 560 }}>{children}</span>;
}
type Cell = string | { text: string; tone?: Tone } | ReactNode;
export function Table({ columns, rows, emphasis, align }: { columns: string[]; rows: Cell[][]; emphasis?: number; align?: ("auto" | "start" | "end")[] }) {
  const t = useGrokTheme();
  const render = (c: Cell): ReactNode => {
    if (c && typeof c === "object" && !Array.isArray(c) && "text" in (c as any) && !React.isValidElement(c)) {
      const o = c as { text: string; tone?: Tone };
      return <span style={{ color: o.tone ? (t.text as any)[o.tone] : undefined, fontWeight: o.tone ? 560 : undefined }}>{inline(o.text, t)}</span>;
    }
    return inline(c as ReactNode, t);
  };
  return (
    <div className="kit-table-wrap" style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", width: "100%", ...t.font.table }}>
        <thead><tr>{columns.map((c, i) => <th key={i} style={{ textAlign: align?.[i] === "end" ? "right" : "left", padding: "8px 12px 8px 0", color: t.text.secondary, fontWeight: 560, borderBottom: `1px solid ${t.border.default}`, whiteSpace: "nowrap" }}>{c}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, ri) => (
            <tr key={ri} style={{ background: emphasis === ri ? t.fill.accentSubtle : undefined }}>
              {r.map((c, ci) => <td key={ci} style={{ padding: "9px 12px 9px 0", verticalAlign: "top", borderBottom: `1px solid ${t.border.subtle}`, color: ci === 0 ? t.text.primary : t.text.primary, fontWeight: ci === 0 ? 540 : 400, textAlign: align?.[ci] === "end" ? "right" : "left" }}>{render(c)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
// A column is at least 280px wide (220px in a grid of three or more), but never wider than the grid itself. On a
// narrow phone, and in the lesson panel of a quiz, the grid is narrower than that, and its one column shrinks to fit.
export function Grid({ columns = 2, children, joined, plain }: { columns?: number; joined?: boolean; plain?: boolean; children?: ReactNode }) {
  const t = useGrokTheme();
  const kids = React.Children.toArray(children).filter(Boolean);
  return (
    <div className="kit-grid" style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(min(${columns >= 3 ? 220 : 280}px, 100%), 1fr))`, gap: 16, alignItems: "start" }}>
      {kids.map((k, i) => <div key={i} style={{ border: plain ? "none" : `1px solid ${t.border.default}`, borderRadius: 16, padding: plain ? 0 : 18, display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>{k}</div>)}
    </div>
  );
}
export function Metrics({ metrics }: { metrics: { value: string; label: string; detail?: string; tone?: Tone }[] }) {
  const t = useGrokTheme();
  return (
    <div style={{ display: "grid", gridTemplateColumns: `repeat(auto-fit, minmax(170px, 1fr))`, gap: 16 }}>
      {metrics.map((m, i) => (
        <div key={i} style={{ border: `1px solid ${t.border.default}`, borderRadius: 16, padding: 16 }}>
          <div style={{ ...t.font.metric, fontWeight: 620, color: m.tone ? (t.text as any)[m.tone] : t.text.primary }}>{m.value}</div>
          <div style={{ ...t.font.label, color: t.text.secondary, marginTop: 4 }}>{m.label}</div>
          {m.detail && <div style={{ ...t.font.caption, color: t.text.tertiary, marginTop: 2 }}>{m.detail}</div>}
        </div>
      ))}
    </div>
  );
}
export function Bars({ bars, emphasis }: { bars: { label: string; value: number; display: string; meta?: string }[]; emphasis?: number | "none" }) {
  const t = useGrokTheme();
  const max = Math.max(...bars.map(b => b.value), 1);
  const [grow, setGrow] = useState(0);
  useEffect(() => { const id = requestAnimationFrame(() => setGrow(1)); return () => cancelAnimationFrame(id); }, []);
  return (
    <div style={{ border: `1px solid ${t.border.default}`, borderRadius: 16, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
      {bars.map((b, i) => {
        const em = emphasis === undefined ? i === 0 : emphasis === i;
        return (
          <div key={i} style={{ display: "grid", gridTemplateColumns: "minmax(120px, 34%) 1fr auto", gap: 12, alignItems: "center" }}>
            <span style={{ ...t.font.label, color: t.text.secondary }}>{b.label}</span>
            <div style={{ height: 14, background: t.fill.secondary, borderRadius: 7, overflow: "hidden" }}>
              <div style={{ width: `${(b.value / max) * 100 * grow}%`, height: "100%", borderRadius: 7, background: emphasis === "none" || em ? t.dataviz.categorical[0] : t.dataviz.singleSeriesRest, transition: "width .8s cubic-bezier(.2,0,0,1)" }} />
            </div>
            <span style={{ ...t.font.label, color: t.text.primary, fontVariantNumeric: "tabular-nums" }}>{b.display}</span>
          </div>
        );
      })}
    </div>
  );
}
export function CodeBlock({ children, maxHeight }: { children: string; maxHeight?: number }) {
  const t = useGrokTheme();
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(children).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); }).catch(() => {}); };
  return (
    <div style={{ position: "relative", background: t.fill.secondary, borderRadius: 12 }}>
      <button onClick={copy} className="kit-btn kit-btn-quiet" style={{ position: "absolute", right: 8, top: 8, fontSize: 12, padding: "3px 10px" }}>{copied ? "Copied" : "Copy"}</button>
      <pre style={{ margin: 0, padding: "14px 16px", paddingRight: 70, fontFamily: t.font.mono, ...t.font.code, whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight, overflow: maxHeight ? "auto" : undefined, color: t.text.primary }}>{children}</pre>
    </div>
  );
}
export function Divider() { const t = useGrokTheme(); return <hr style={{ border: 0, borderTop: `1px solid ${t.border.default}`, margin: 0 }} />; }

/* ---------------- controls ---------------- */
export type ButtonProps = { label: string; onClick: () => unknown; variant?: "primary" | "quiet"; disabled?: boolean; icon?: "arrow-up" | "calendar" | "play" | "plus" | "refresh" };
/* The icon prop is accepted for the ported lessons but never drawn: buttons are words only. */
export function Button({ label, onClick, variant, disabled }: ButtonProps) {
  return (
    <button type="button" className={"kit-btn " + (variant === "primary" ? "kit-btn-primary" : "kit-btn-quiet")} disabled={disabled} onClick={() => { if (!disabled) onClick(); }}>
      {label}
    </button>
  );
}
type Opt<T extends string> = T | { value: T; label: string; count?: number };
const ov = <T extends string,>(o: Opt<T>): { value: T; label: string; count?: number } => (typeof o === "string" ? { value: o, label: o } : o);
export function Segmented<T extends string = string>({ options, value, onChange }: { options: Opt<T>[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="kit-seg" role="radiogroup">
      {options.map(o => { const x = ov(o); return <button type="button" role="radio" aria-checked={x.value === value} key={x.value} className={"kit-seg-btn" + (x.value === value ? " on" : "")} onClick={() => onChange(x.value)}>{x.label}{x.count !== undefined && <span className="kit-seg-count">{x.count}</span>}</button>; })}
    </div>
  );
}
export function Select<T extends string = string>({ label, options, value, onChange, placeholder, disabled }: { label?: string; options: Opt<T>[]; value: T; onChange: (v: T) => void; placeholder?: string; disabled?: boolean }) {
  const t = useGrokTheme();
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6, ...t.font.label, color: t.text.secondary }}>
      {label}
      <select className="kit-field" disabled={disabled} value={value} onChange={(e: ChangeEvent<HTMLSelectElement>) => onChange(e.target.value as T)}>
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {options.map(o => { const x = ov(o); return <option key={x.value} value={x.value}>{x.label}</option>; })}
      </select>
    </label>
  );
}
export function Input({ label, value, onChange, placeholder, type = "text", action }: { label?: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: "text" | "number"; action?: ButtonProps }) {
  const t = useGrokTheme();
  return (
    <label style={{ display: "flex", flexDirection: "column", gap: 6, ...t.font.label, color: t.text.secondary }}>
      {label}
      <span style={{ display: "flex", gap: 8 }}>
        <input className="kit-field" style={{ flex: 1 }} type={type} value={value} placeholder={placeholder} onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => { if (e.key === "Enter" && action) action.onClick(); }} />
        {action && <Button {...action} />}
      </span>
    </label>
  );
}
export function Toggle({ label, value, onChange, disabled }: { label?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const t = useGrokTheme();
  return (
    <label style={{ display: "inline-flex", gap: 8, alignItems: "center", ...t.font.label, color: t.text.primary, cursor: "pointer" }}>
      <input type="checkbox" checked={value} disabled={disabled} onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(e.target.checked)} />{label}
    </label>
  );
}

/* ---------------- links ---------------- */
export function LinkCards({ links, numbered }: { links: { title: string; site?: string; date?: string; href: string; mark?: string }[]; numbered?: boolean }) {
  const t = useGrokTheme();
  const nav = useNav();
  return (
    <div style={{ border: `1px solid ${t.border.default}`, borderRadius: 16, overflow: "hidden" }}>
      {links.map((l, i) => {
        const internal = isInternal(l.href);
        return (
          <a key={i} href={internal ? l.href : l.href} target={internal ? undefined : "_blank"} rel={internal ? undefined : "noopener noreferrer"} className="kit-linkcard"
            onClick={(e: MouseEvent<HTMLAnchorElement>) => { if (internal && e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) { e.preventDefault(); nav.go(l.href); } }}
            style={{ display: "flex", gap: 12, alignItems: "baseline", padding: "12px 16px", borderTop: i ? `1px solid ${t.border.subtle}` : "none", textDecoration: "none", color: t.text.primary }}>
            {numbered && <span style={{ ...t.font.label, color: t.text.tertiary }}>{i + 1}</span>}
            <span style={{ flex: 1, ...t.font.body2, fontWeight: 540 }}>{l.title}</span>
            <span style={{ ...t.font.label, color: t.text.tertiary }}>{internal ? (/^#\/(lesson|page)\//.test(l.href) ? "Open lesson →" : "Open →") : (l.site || hostOf(l.href)) + " ↗"}</span>
          </a>
        );
      })}
    </div>
  );
}
function hostOf(u: string) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } }
// Caption under an animation. Every possible text is laid out in the same grid cell and only the current one
// is visible, so the box always has the height of its tallest text and the page below does not move as the
// animation runs. The one column is as wide as the box and no wider, and a word longer than that (a line of
// code, say) breaks. A column left to size itself grows to its longest word, which then sticks out of the box
// and past the edge of a phone.
export function StableCaption({ items, index, style }: { items: ReactNode[]; index: number; style?: CSSProperties }) {
  const t = useGrokTheme();
  const marks = useContext(WordsCtx)?.captions;
  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", overflowWrap: "break-word", marginTop: 10, padding: 14, borderRadius: 12, background: t.fill.accentSubtle, color: t.text.primary, fontFamily: t.font.family, fontSize: 15, lineHeight: "22px", ...style }}>
      {items.map((it, k) => (
        <div key={k} aria-hidden={k !== index} style={{ gridArea: "1 / 1", visibility: k === index ? "visible" : "hidden" }}>{marks && k === index ? <WordArea><Marked>{it}</Marked></WordArea> : it}</div>
      ))}
    </div>
  );
}
