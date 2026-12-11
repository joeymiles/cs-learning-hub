/* What tooling/build_text.cjs runs in Node to make the text version of the web copy: every lesson rendered to static
   HTML by the app's own components, with printAll set so each fold and each collapsible section starts open, and the
   data the text pages list (the stages, the glossary, the mind map's keywords). Nothing here runs in the browser,
   and the app's own bundle does not include this file. */
import { renderToStaticMarkup } from "react-dom/server";
import { NavCtx, ThemeCtx, THEMES } from "../kit";
import type { NavApi } from "../kit";
import { LESSONS, STAGES, LEVEL_INFO, GLOSSARY_N } from "../shell/registry";
import { BRANCHES } from "../lessons/mindmap";
import { GLOSSARY } from "../lessons/lesson20";

const nav: NavApi = { go: () => {}, openFolds: [], expandAll: 0, collapseAll: 0, printAll: true };

export const lessons = LESSONS.map(l => {
  const C = l.C;
  const html = renderToStaticMarkup(<ThemeCtx.Provider value={THEMES.light}><NavCtx.Provider value={nav}><C /></NavCtx.Provider></ThemeCtx.Provider>);
  return { n: l.n, short: l.short, title: l.title, blurb: l.blurb, level: l.level ? LEVEL_INFO[l.level].name : "", pageId: l.pageId, html };
});
export const stages = STAGES;
export const glossaryN = GLOSSARY_N;
export const glossary = GLOSSARY;
export const branches = BRANCHES;
