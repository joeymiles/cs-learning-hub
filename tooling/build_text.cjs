/* Text version of the web copy: plain pages that need no JavaScript, for screen readers, search engines and AI
   assistants. The app draws its pages in the browser and keeps detail in folds, so a program that only fetches a
   page gets an empty shell. This script writes, under docs/text/:

     index.html               what is here, every lesson in study order, and the other pages
     lesson-NN.html           the full text of a lesson: every fold opened, and the text of its interactive parts
                              (lesson-20.html is the glossary, with every entry written out)
     quiz-lesson-NN.html      the questions on that lesson, each with its answer and explanation
     quiz.html                all questions in one page
     outline.html             every lesson with its keywords: the mind map as text
     notes-people.html, notes-words.html   the people and the words of the Notes lessons (lesson-22 to lesson-41)
     cases.html, case-<id>.html, toolbox.html, toolbox-<group>.html, dates.html, puns.html
   and docs/llms.txt, a plain index of those pages for assistants that look for that file.

   How it works, in the order of the files in tooling/text/:
     app.cjs                  bundles the app's own modules for Node and loads them
     app-src/text/entry.tsx   renders each lesson to static HTML with React: the same components the app uses, with
                              printAll set so that every fold starts open
     blocks.cjs               reduces that HTML to headings, paragraphs, lists, tables and code
     interactive.cjs          adds the text the app shows only inside a drawing or after a button is pressed, read from
                              the lesson's source and placed in the section it belongs to
     html.cjs                 writes blocks back out as small, semantic HTML
     pages.cjs                makes the pages that come straight from the data files (quiz, cases, toolbox, dates)

   Usage: node tooling/build_text.cjs [--out docs] [--check]
   --check writes nothing. With it or without it, the script stops before it writes a file when a lesson page is
   short of text, a page is nearly empty, a link leads to a page or to an id that is not there, an entity is escaped
   twice, a page does not have exactly one h1, a heading skips a level, an id is used twice on a page, or, among the
   questions of a lesson that have the same number of options, the right option falls on one letter more often than
   on another by more than one. It also stops when two Notes lessons describe the same person, or explain the same
   word, with different text.
   tooling/build.cjs runs both. */
"use strict";
const fs = require("fs");
const path = require("path");
const { decode, parseHtml, blocksOf, withoutSections, blocksText, textOutsideDrawings } = require("./text/blocks.cjs");
const { interactiveText, addInteractive } = require("./text/interactive.cjs");
const { two, lessonFile, quizFile, blocksHtml, h, p, link, CSS, pageHtml } = require("./text/html.cjs");
const pages = require("./text/pages.cjs");
const { loadApp } = require("./text/app.cjs");

const args = process.argv.slice(2);
const arg = (name, fallback) => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : fallback; };
const ROOT = path.resolve(__dirname, "..");
const SRC = path.join(ROOT, "app-src");
const OUT = path.resolve(arg("--out", path.join(ROOT, "docs")));
const CHECK_ONLY = args.includes("--check");
const MODULES = path.join(ROOT, "tooling", "node_modules");
const readJson = file => JSON.parse(fs.readFileSync(file, "utf8"));

/** The text page of one lesson. Returns { html, words }. */
function lessonPage(lesson, { app, ts, pageIds, order, countOf, topNav }) {
  const tree = parseHtml(lesson.html);
  const isGlossary = lesson.n === app.glossaryN;
  let blocks = blocksOf(tree);
  if (isGlossary) {
    // its search box and flashcards are controls; the full list is written out below instead
    blocks = withoutSections(blocks, ["search-the-glossary", "flashcards"]);
  } else {
    const source = path.join(SRC, "lessons", `lesson${two(lesson.n)}.tsx`);
    // Shown already: the text outside the drawings, and what this page prints, which holds the labels of every
    // drawing it lists. A sentence that stands only inside a drawing the page does not list still counts as missing.
    const shown = textOutsideDrawings(tree).join(" ") + "\n" + blocksText(blocks);
    blocks = addInteractive(blocks, interactiveText(ts, source, shown));
  }
  const byN = n => app.lessons.find(l => l.n === n);
  const course = order.find(list => list.includes(lesson.n)) || [];      // the study path, or that of the Notes lessons
  const at = course.indexOf(lesson.n);
  const prev = at > 0 ? byN(course[at - 1]) : null;
  const next = at >= 0 && at < course.length - 1 ? byN(course[at + 1]) : null;
  const count = countOf(lesson.n);
  const nav = [
    topNav,
    prev ? `Previous: ${link(lessonFile(prev.n), `${prev.tag} · ${prev.short}`)}` : "",
    next ? `Next: ${link(lessonFile(next.n), `${next.tag} · ${next.short}`)}` : "",
    count ? link(quizFile(lesson.n), `Quiz on this lesson (${count} questions with answers)`) : "",
  ].filter(Boolean).join(" · ");
  const what = lesson.n > app.hubLessons ? `${lesson.tag} of ${course.length}` : `lesson ${lesson.n} of ${app.hubLessons}`;
  const which = `Text version of ${what}${lesson.level ? `, ${lesson.level} level` : ""}. `;
  // The glossary page has no drawing and no interactive part: its note says what is left out and where the entries are.
  const note = which + (isGlossary
    ? "The search box and the flashcards of the app are left out. Every entry is in the list at the end of this page."
    : "The lesson's text is written out in full, including what the app keeps in folds. "
      + "Drawings are reduced to their labels. "
      + "An interactive part is given as the choices it offers and the text it shows; "
      + "what the app works out from your own input is not on this page.");
  let body = p(note, "note") + "\n" + blocksHtml(blocks, pageIds);
  // the list stands at the end of the page and carries the id of the section that held the search box, so the
  // links to that section land on the list
  if (isGlossary) body += "\n" + h(2, `All ${app.glossary.length} entries`, "search-the-glossary") + "\n" + pages.glossaryList(app.glossary);
  const html = pageHtml({ title: `${lesson.tag} · ${lesson.title}`, description: lesson.blurb, nav, body });
  return { html, words: blocksText(blocks).split(/\s+/).length };
}

/** Faults that show only when every page exists: a link to a page or to an id that is not there, an entity escaped
    twice, a page without exactly one h1, a heading that skips a level, an id used twice on a page.
    files: name -> HTML. Returns one line per fault. */
function pageProblems(files) {
  const problems = [];
  const plain = html => decode(html.replace(/<[^>]+>/g, ""));
  const idsOf = html => [...html.matchAll(/\sid="([^"]*)"/g)].map(m => decode(m[1]));
  const ids = Object.fromEntries(Object.entries(files).map(([name, html]) => [name, idsOf(html)]));
  for (const [name, html] of Object.entries(files)) {
    for (const [, href, text] of html.matchAll(/<a href="([^"]*)">(.*?)<\/a>/g)) {
      const to = decode(href);
      if (/^(\.\.\/|http)/.test(to)) continue;               // the app itself, or another site
      const hash = to.indexOf("#");
      const file = (hash < 0 ? to : to.slice(0, hash)) || name;
      const id = hash < 0 ? "" : to.slice(hash + 1);
      if (!Object.prototype.hasOwnProperty.call(files, file)) {
        problems.push(`${name}: the link "${plain(text)}" leads to ${file}, which is not a page of the text version`);
      } else if (id && !ids[file].includes(id)) {
        problems.push(`${name}: the link "${plain(text)}" leads to ${file}#${id}, and ${file} has no element with that id`);
      }
    }
    const twice = /&amp;(?:amp|lt|gt|quot|#\d+);/g.exec(html);
    if (twice) {
      const near = html.slice(Math.max(0, twice.index - 30), twice.index + 40).replace(/\s+/g, " ");
      problems.push(`${name}: an entity is escaped twice (${twice[0]}), near: ${near}`);
    }
    const h1 = (html.match(/<h1[\s>]/g) || []).length;
    if (h1 !== 1) problems.push(`${name}: ${h1} h1 headings, and a page needs exactly one`);
    let last = 0;                                             // the level of the heading before this one
    for (const [, level, text] of html.matchAll(/<h([1-6])[^>]*>(.*?)<\/h\1>/g)) {
      if (Number(level) > last + 1) {
        const after = last ? `comes after an h${last}` : "is the first heading";
        problems.push(`${name}: the heading "${plain(text)}" is an h${level} and ${after}, so a level is skipped`);
      }
      last = Number(level);
    }
    const uses = new Map();
    for (const id of ids[name]) uses.set(id, (uses.get(id) || 0) + 1);
    for (const [id, n] of uses) if (n > 1) problems.push(`${name}: the id "${id}" is used ${n} times`);
  }
  return problems;
}

/** Faults in the order of the options on the quiz pages (pages.optionOrders): an order that does not hold every
    option of its question once, and a lesson in which, among the questions with the same number of options, one
    letter is the right one more often than another by more than one. A learner could answer such a lesson by
    letter. Questions with different numbers of options are counted apart, as optionOrders spreads them apart.
    Returns one line per fault. */
function optionProblems(questions, orders) {
  const problems = [];
  const counts = new Map();                    // lesson and number of options -> how often each letter is the right one
  for (const q of questions) {
    if (q.type !== "mcq" && q.type !== "next") continue;
    const order = orders.get(q.id) || [];
    const n = q.choices.length;
    if (order.length !== n || [...order].sort((a, b) => a - b).some((place, i) => place !== i)) {
      problems.push(`question ${q.id}: the order of its options (${order.join(", ")}) does not hold each of its ${n} options once`);
      continue;
    }
    const key = `lesson ${q.topic}, questions with ${n} options`;
    if (!counts.has(key)) counts.set(key, Array(n).fill(0));
    counts.get(key)[order.indexOf(q.answer)]++;
  }
  for (const [key, count] of counts) {
    if (Math.max(...count) - Math.min(...count) > 1) {
      problems.push(`${key}: the right option falls on the letters ${count.join(", ")} times, which is not even`);
    }
  }
  return problems;
}

/** The same person described, or the same word explained, with different text in two Notes lessons. One line per fault. */
function wordingProblems(parts) {
  const first = new Map();                     // "person" or "word" and the name -> where it was first, and its text
  const problems = [];
  for (const { n, people, terms } of parts) {
    for (const [kind, name, text] of [...people.map(x => ["person", x.name, x.known]), ...terms.map(x => ["word", x[0], x[1]])]) {
      const key = `${kind} ${name.toLowerCase()}`, had = first.get(key);
      if (!had) first.set(key, { n, name, text });
      else if (had.text !== text || had.name !== name) problems.push(`lessons ${had.n} and ${n}: the ${kind} "${name}" has two texts: "${had.name}: ${had.text}" and "${name}: ${text}"`);
    }
  }
  return problems;
}

/** Make every page in memory. Returns { files: name -> HTML, llms, problems, lessonWords, questions }. */
function build() {
  const app = loadApp('export * from "./text/entry";');       // the lessons with their HTML
  const bank = readJson(path.join(ROOT, "app", "content", "questions.json"));
  const cases = readJson(path.join(SRC, "content", "cases.json"));
  const box = readJson(path.join(SRC, "content", "toolbox.json"));
  const dates = readJson(path.join(SRC, "content", "dates.json"));
  const version = fs.readFileSync(path.join(ROOT, "app", "VERSION"), "utf8").trim();
  const ctx = {
    app, bank, cases, box, dates, version, lessons: app.lessons,
    ts: require(path.join(MODULES, "typescript")),
    pageIds: Object.fromEntries(app.lessons.map(l => [l.pageId, l.n])),
    // two paths: the study order, the glossary last, and the Notes lessons
    order: [[...app.stages.flatMap(stage => stage.lessons), app.glossaryN], app.noteStages.flatMap(stage => stage.lessons)],
    countOf: n => bank.questions.filter(q => q.topic === n).length,
    orders: pages.optionOrders(bank.questions),
    topNav: `${link("index.html", "Text version: all pages")} · ${link("../index.html", "The app (needs JavaScript)")}`,
  };
  const files = {};
  const problems = [];
  let lessonWords = 0;
  for (const lesson of app.lessons) {
    const { html, words } = lessonPage(lesson, ctx);
    files[lessonFile(lesson.n)] = html;
    lessonWords += words;
    if (words < (lesson.n === app.glossaryN ? 100 : 600)) problems.push(`lesson ${lesson.n}: only ${words} words of text`);
  }
  if (bank.questions.length < 150) problems.push(`only ${bank.questions.length} questions in the bank`);
  problems.push(...optionProblems(bank.questions, ctx.orders), ...wordingProblems(app.noteParts));
  Object.assign(files, pages.quizPages(ctx), pages.casePages(ctx), pages.toolboxPages(ctx));
  // the index says how long the page with all questions is, to the nearest thousand words
  const words = html => decode(html.replace(/<[^>]+>/g, " ")).split(/\s+/).filter(Boolean).length;
  ctx.quizWords = Math.round(words(files["quiz.html"]) / 1000) * 1000;
  files["dates.html"] = pages.datesPage(ctx);
  files["outline.html"] = pages.outlinePage(ctx);
  files["puns.html"] = pages.punsPage(ctx);
  Object.assign(files, pages.notePages(ctx));
  const index = pages.indexPage(ctx);
  files["index.html"] = index.html;
  for (const [name, html] of Object.entries(files)) if (html.length < 600) problems.push(`${name}: nearly empty`);
  problems.push(...pageProblems(files));
  return { files, llms: index.llms, problems, lessonWords, questions: bank.questions.length };
}

if (require.main === module) {
  const result = build();
  for (const problem of result.problems) console.error("PROBLEM: " + problem);
  if (result.problems.length) process.exit(1);
  const dir = path.join(OUT, "text");
  if (!CHECK_ONLY) {
    fs.mkdirSync(dir, { recursive: true });
    for (const old of fs.readdirSync(dir)) if (/\.(html|css)$/.test(old)) fs.rmSync(path.join(dir, old));
    fs.writeFileSync(path.join(dir, "text.css"), CSS);
    for (const [name, html] of Object.entries(result.files)) fs.writeFileSync(path.join(dir, name), html);
    fs.writeFileSync(path.join(OUT, "llms.txt"), result.llms);
  }
  const count = Object.keys(result.files).length;
  const where = CHECK_ONLY ? " (check only)" : ` -> ${dir}`;
  console.log(`text version: ${count} pages, ${result.lessonWords} words of lesson text, ${result.questions} questions${where}`);
}
module.exports = { build };
