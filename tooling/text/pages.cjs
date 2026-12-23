/* Text version, part 4 (the whole is described in tooling/build_text.cjs): the pages that come straight from the data
   files: the quiz, the glossary list, the incident cases, the toolbox, the key dates, the outline, and the index.
   Every function returns HTML, or a map of file name to HTML. */
"use strict";
const { esc, two, lessonFile, quizFile, h, p, pre, ul, link, pageHtml } = require("./html.cjs");

const LEVEL_NAME = { entry: "Entry", beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };
const levelName = level => LEVEL_NAME[level] || level;

/** Links to the lesson parts that explain something: [{ n: lesson, s: section id, label }].
    A label that names its lesson itself ("CS 11 · ...") stands alone, so no link names the lesson twice. */
function learnLinks(learn, lessons) {
  return (learn || []).map(l => {
    const lesson = lessons.find(x => x.n === l.n);
    const named = l.label.startsWith(`CS ${l.n} ·`);
    return link(lessonFile(l.n) + (l.s ? "#" + l.s : ""), named ? l.label : `CS ${l.n}${lesson ? " · " + lesson.short : ""}: ${l.label}`);
  });
}

/* ------------------------------------------------------------------ the quiz */

const QUIZ_HOWTO = "How to use this page as a quiz: ask one question at a time and wait for the learner's answer. "
  + "Then say whether it is right and give the explanation. Do not read an answer out before the learner has answered. "
  + "You may read the options in a new order; the answer names the right option by its text as well as its letter. "
  + "For a \"Match the pairs\" question, give both lists and ask which meaning goes with each item. "
  + "For a \"Put in order\" question, give the mixed list and ask for the right order. Keep score if asked.";
const TYPE_LABEL = {
  mcq: "Multiple choice", tf: "True or false", next: "What happens next", chain: "Find the broken link",
  match: "Match the pairs", order: "Put in order",
};
const letter = k => String.fromCharCode(65 + k);

/** The answer of a question as HTML: one line of text, or the word "Answer:" and a list (HTML) under it. */
const answerLine = text => [`<p class="answer"><b>Answer:</b> ${esc(text)}</p>`];
const answerList = list => ['<p class="answer"><b>Answer:</b></p>', list];

/** A number made from a text, the same at every build (the FNV-1a hash). */
const hashOf = text => { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
/** A small generator of numbers (Park and Miller), started from a seed: the same seed gives the same numbers. */
const numbers = seed => { let state = seed % 2147483646 + 1; return () => (state = state * 48271 % 2147483647); };
/** True when an order of places is the plain order, turned by some number of places. */
const isTurn = order => order.every((place, i) => (place - order[0] - i) % order.length === 0);
/** The places 0 to n - 1 in another order, in which no place keeps its own number. The seed fixes the order, so a
    page is the same at every build. The order is one cycle through all places (Sattolo's shuffle). From four places
    on it is never the plain order turned: in a turned list one known pair would give all the others away. */
function otherOrder(n, seed) {
  const next = numbers(seed);
  for (;;) {
    const order = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) { const j = next() % i; [order[i], order[j]] = [order[j], order[i]]; }
    if (n < 4 || !isTurn(order)) return order;
  }
}
/** A list in a mixed order (the shuffle of Fisher and Yates), drawn from one generator of numbers. */
function mixed(list, next) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) { const j = next() % (i + 1); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

/** For every question with options ("mcq" and "next"): the order in which a page lists them, as places in the bank's
    own list. The app shows the options in a new order each time. A page cannot, and in the bank the right option is
    the first one in more than a third of the questions, so the bank's order would let a learner answer by letter.
    Here the right option falls on every letter equally often, give or take one, among the questions of one lesson
    that have the same number of options (today every question has four). Questions with another number of options
    are spread among themselves: across the two an even spread cannot always be had. Which question gets which
    letter is fixed by the ids of those questions: a page is the same at every build, and a question has the same
    letters on its lesson's page and on the page with all questions.
    Returns a Map: question id -> the places, in the order the page lists them. */
function optionOrders(questions) {
  const groups = new Map();                    // lesson and number of options -> its questions, in the bank's order
  for (const q of questions) {
    if (q.type !== "mcq" && q.type !== "next") continue;
    const key = `${q.topic} ${q.choices.length}`;
    groups.set(key, [...(groups.get(key) || []), q]);
  }
  const orders = new Map();
  for (const group of groups.values()) {
    const n = group[0].choices.length;
    const next = numbers(hashOf(group.map(q => q.id).join(" ")));
    // The place of the right option in each question: whole rounds of every place, the last round cut short, and
    // the lot mixed once more, so that no round shows in the page.
    let places = [];
    while (places.length < group.length) places.push(...mixed([...Array(n).keys()], next));
    places = mixed(places.slice(0, group.length), next);
    group.forEach((q, k) => {
      const wrong = mixed([...Array(n).keys()].filter(i => i !== q.answer), numbers(hashOf(q.id)));
      orders.set(q.id, [...wrong.slice(0, places[k]), q.answer, ...wrong.slice(places[k])]);
    });
  }
  return orders;
}

/** What a question shows before the answer, and its answer, for each of the six question types. Both are lists of
    pieces of HTML. Items, pairs and ordered items are list items, never joined in one line: an item may hold a
    semicolon or a comma itself. order: for a question with options, the order to list them in (see optionOrders). */
function askAndAnswer(q, order) {
  if (q.type === "mcq" || q.type === "next") {
    // A letter is the place of an option in the order of this page, not in the bank. The letter is part of the
    // text, so a reader that renumbers lists cannot shift the options.
    const options = ul(order.map((i, k) => `${letter(k)}. ${esc(q.choices[i])}`));
    return { ask: [p("Options:"), options], answer: answerLine(`${letter(order.indexOf(q.answer))}. ${q.choices[q.answer]}`) };
  }
  if (q.type === "tf") return { ask: [], answer: answerLine(q.answer ? "True" : "False") };
  if (q.type === "chain") {
    const links = ul(q.chain.map(c => `${esc(c.label)}: ${esc(c.detail)}`), "ol");
    return { ask: [p("The chain, link by link:"), links], answer: answerLine(`Link ${q.answer + 1}, ${q.chain[q.answer].label}`) };
  }
  if (q.type === "match") {
    // The meanings stand in an order of their own, fixed by the question's id: none stands beside its own item, and
    // the order follows no rule that holds from one question to the next, so the place in the list does not tell
    // the pair. Sorting them would not do: for some questions the sorted order is the order of the pairs.
    const order = otherOrder(q.pairs.length, hashOf(q.id));
    const items = ul(q.pairs.map(pair => esc(pair[0])));
    const meanings = ul(order.map(k => esc(q.pairs[k][1])));
    return {
      ask: [p("Items to match:"), items, p("Meanings to choose from, in another order. Give the learner both lists."), meanings],
      answer: answerList(ul(q.pairs.map(pair => `${esc(pair[0])} = ${esc(pair[1])}`))),
    };
  }
  if (q.type === "order") {
    // The items are given in a mixed order of their own, fixed by the question's id, in which none stands in its
    // own place. So the question can be asked without the answer being read first, and an order made up on the
    // spot cannot give the answer away.
    const order = otherOrder(q.items.length, hashOf(q.id));
    return {
      ask: [p("Items to put in order, given here in a mixed order. Give the learner this list."), ul(order.map(k => esc(q.items[k])))],
      answer: answerList(ul(q.items.map(esc), "ol")),
    };
  }
  return { ask: [], answer: [] };
}

function questionHtml(q, bank, lessons, k, total, orders) {
  const head = `Question ${k + 1} of ${total} · ${TYPE_LABEL[q.type] || q.type} · ${q.difficulty} · id ${q.id}`;
  const out = [`<article id="${esc(q.id)}">`, h(2, head)];
  if (q.type === "next" && bank.flows && bank.flows[q.flow]) {
    const flow = bank.flows[q.flow];
    out.push(p(`Setting: ${flow.title}. The steps so far:`), ul(flow.steps.slice(0, q.pauseAfter).map(s => esc(s.label)), "ol"));
  }
  out.push(`<p><b>Question:</b> ${esc(q.type === "tf" ? "True or false: " + q.prompt : q.prompt)}</p>`);
  const { ask, answer } = askAndAnswer(q, orders.get(q.id));
  const lesson = lessons.find(l => l.n === q.topic);
  const where = lessonFile(q.topic) + (q.anchor && q.anchor.section ? "#" + q.anchor.section : "");
  out.push(
    ...ask,
    ...answer,
    `<p class="answer"><b>Why:</b> ${esc(q.explanation)}</p>`,
    `<p class="answer">Explained in ${link(where, lesson ? `${lesson.tag} · ${lesson.short}` : `CS ${q.topic}`)}.</p>`,
    "</article>",
  );
  return out.join("\n");
}

/** A page of questions. back: a link (HTML) to put beside the links every page has, or "". lead: a paragraph (HTML)
    to put under the note on how to use the page, or "". orders: the order of each question's options. */
function quizPage({ title, description, questions, back, bank, lessons, topNav, orders, lead }) {
  const body = [
    h(1, title), p(QUIZ_HOWTO, "note"), lead,
    p(`${questions.length} questions. Each has its answer and an explanation right after it.`),
    ...questions.map((q, k) => questionHtml(q, bank, lessons, k, questions.length, orders)),
  ].filter(Boolean);
  return pageHtml({ title, description, nav: [topNav, back].filter(Boolean).join(" · "), body: body.join("\n") });
}

/** One page of questions per lesson that has any, and one page with all of them. orders: see optionOrders. */
function quizPages({ bank, lessons, topNav, orders }) {
  const files = {};
  const withQuiz = [];
  for (const l of lessons) {
    const questions = bank.questions.filter(q => q.topic === l.n);
    if (!questions.length) continue;
    withQuiz.push(l);
    files[quizFile(l.n)] = quizPage({
      title: `Quiz on ${l.tag} · ${l.short}`,
      description: `${questions.length} quiz questions on ${l.title}, with answers and explanations.`,
      questions, back: link(lessonFile(l.n), `The lesson: ${l.tag} · ${l.short}`), bank, lessons, topNav, orders, lead: "",
    });
  }
  // The page with every question is long. A reader that shortens long pages (the page reader of an AI assistant, for
  // one) gets its first questions and a guess at the rest. So the page says that first, and names the short pages.
  const lead = '<p class="note">This page is long. A reader that shortens long pages gets only its first questions: '
    + `use the quiz page of one lesson instead. ${withQuiz.map(l => link(quizFile(l.n), l.tag)).join(", ")}.</p>`;
  files["quiz.html"] = quizPage({
    title: "All quiz questions",
    description: `All ${bank.questions.length} quiz questions of the CS Learning Hub, with answers and explanations.`,
    questions: bank.questions, back: "", bank, lessons, topNav, orders, lead,
  });
  return files;
}

/* ------------------------------------------------------------------ the glossary */

/** The glossary as a list: the acronym, what it stands for, its meaning, and the lessons that explain it. */
function glossaryList(entries) {
  const sorted = [...entries].sort((a, b) => a.a.localeCompare(b.a));
  return ul(sorted.map(e => {
    const where = (e.p || []).map(n => link(lessonFile(n), `CS ${n}`)).join(", ");
    const meaning = `${esc(e.m)}${e.d ? " " + esc(e.d) : ""}`;
    return `<b>${esc(e.a)}</b> (${esc(e.x)}): ${meaning} Kind: ${esc(e.c)}.${where ? ` Explained in ${where}.` : ""}`;
  }));
}

/* ------------------------------------------------------------------ incident cases */

const CASE_HOWTO = "How to run a case as an exercise: read out the scene, the symptom and the facts. "
  + "Let the learner choose what to check, and give only the finding of that check. "
  + "When the learner names a cause, say whether it is right. "
  + "Give the reading of the checks, the fix and the prevention only after the case is solved. "
  + "If you offer the possible causes, give them in a new order.";
const WEIGHT_NOTE = { proof: "this shows the cause", clue: "this points toward the cause" };

function casePage(c, areaName, lessons, topNav) {
  const body = [
    h(1, `Incident case: ${c.title}`), p(CASE_HOWTO, "note"),
    p(`${levelName(c.level)} level. Where the failure shows: ${areaName[c.area] || c.area}. When: ${c.time}.`),
    h(2, "The scene"), p(c.scene),
    h(2, "The symptom"), p(c.symptom.source + ":"), pre(c.symptom.text),
    h(2, "What is known"), ul(c.facts.map(esc)),
    h(2, "The checks a learner can open"),
  ];
  for (const check of c.checks) {
    body.push(
      h(3, check.label), p("How: " + check.how), p("What it shows:"), pre(check.finding),
      p(`What it means (${WEIGHT_NOTE[check.weight] || "nothing wrong here"}): ${check.reading}`),
    );
  }
  const proofLabel = id => (c.checks.find(check => check.id === id) || { label: id }).label;
  body.push(
    h(2, "The possible causes"), ul(c.causes.map(x => `${x.right ? "<b>Right:</b> " : "Wrong: "}${esc(x.label)}. ${esc(x.why)}`)),
    h(2, "The fewest checks that prove the cause"), ul(c.proof.map(id => esc(proofLabel(id)))),
    h(2, "The fix"), ul(c.fix.map(esc), "ol"),
    h(2, "How to stop it happening again"), ul(c.prevent.map(esc)),
    h(2, "Where the lessons explain it"), ul(learnLinks(c.learn, lessons)),
    h(2, "Said at the review afterwards"), p(c.said),
  );
  const nav = `${topNav} · ${link("cases.html", "All incident cases")}`;
  return pageHtml({ title: `Incident case: ${c.short}`, description: c.title, nav, body: body.join("\n") });
}

/** One page per incident case, answer included, and a list of them by where the failure shows. */
function casePages({ cases, lessons, topNav }) {
  const files = {};
  const areaName = Object.fromEntries(cases.areas.map(a => [a.id, a.name]));
  for (const c of cases.cases) files[`case-${c.id}.html`] = casePage(c, areaName, lessons, topNav);
  const count = cases.cases.length;
  const list = cases.areas.map(a => {
    const own = cases.cases.filter(c => c.area === a.id);
    return h(2, `${a.name}: ${a.ask}`) + "\n" + ul(own.map(c => `${link(`case-${c.id}.html`, c.title)} (${levelName(c.level)} level)`));
  });
  const intro = `${count} cases. Each starts from an error as a browser, a log or a terminal shows it. `
    + "The learner chooses what to inspect and names the cause. Each case page holds the whole case, answer included.";
  files["cases.html"] = pageHtml({
    title: "Incident cases", nav: topNav,
    description: `${count} incident cases: a failure as a client sees it, the checks, the cause and the fix.`,
    body: [h(1, "Incident cases"), p(intro), list.join("\n")].join("\n"),
  });
  return files;
}

/* ------------------------------------------------------------------ the toolbox */

const OS_NAME = { linux: "Linux and macOS", windows: "Windows", any: "Any system" };
const RUN_KIND = { healthy: "Healthy", broken: "Broken", compare: "For comparison" };
/** A command with an example host and file in the places the app fills in from what the reader types. */
const fillCommand = (cmd, task) => cmd.split("{host}").join(task.host || "www.example.com").split("{file}").join(task.file || "file");

function toolTask(task, lessons) {
  const body = [h(2, task.question, task.id), p(task.why), h(3, "The command")];
  for (const c of task.commands) {
    body.push(p(`${c.label}, ${OS_NAME[c.os] || c.os}:`), pre(fillCommand(c.cmd, task)), c.note ? p(c.note) : "");
  }
  for (const r of task.runs) {
    const look = r.look && r.look.length ? p("Lines that carry the answer: " + r.look.map(s => s.trim()).join(" | ")) : "";
    body.push(
      h(3, `Simulated run: ${r.label} (${RUN_KIND[r.kind] || r.kind})`), pre(r.prompt + "\n" + r.output),
      look, p("What it tells you: " + r.verdict),
    );
  }
  if (task.learn && task.learn.length) body.push(h(3, "Where the lessons explain it"), ul(learnLinks(task.learn, lessons)));
  return body;
}

/** One page per group of toolbox questions, and a list of all questions with the public sites. */
function toolboxPages({ box, lessons, topNav }) {
  const files = {};
  const note = "The app runs no command and looks nothing up. Every output below is part of the app and is about one made-up shop, "
    + `sample-shop.example, on ${box.clock.slice(0, 10)}.`;
  const tasksOf = group => box.tasks.filter(t => t.group === group.id);
  for (const g of box.groups) {
    const body = [h(1, `Toolbox: ${g.name}`), p(g.blurb), p(note, "note"), ...tasksOf(g).flatMap(t => toolTask(t, lessons))];
    files[`toolbox-${g.id}.html`] = pageHtml({
      title: `Toolbox: ${g.name}`, description: g.blurb,
      nav: `${topNav} · ${link("toolbox.html", "Toolbox: all questions")}`, body: body.filter(Boolean).join("\n"),
    });
  }
  const intro = `${box.tasks.length} questions a person answers with a command or a public site. `
    + "Each has the command and simulated runs: healthy, and for most questions also with a common fault.";
  const index = [h(1, "Toolbox"), p(intro), p(note, "note")];
  for (const g of box.groups) {
    index.push(h(2, `${g.name}: ${g.ask}`), ul(tasksOf(g).map(t => link(`toolbox-${g.id}.html#${t.id}`, t.question))));
  }
  index.push(
    h(2, "Public sites"), p("Sites that answer the same questions from the outside. A lookup tells the site what you looked up."),
    ul(box.sites.map(s => `${link(s.url, s.name)}: ${esc(s.what)} What you give it: ${esc(s.tells)}`)),
  );
  files["toolbox.html"] = pageHtml({
    title: "Toolbox", description: "Commands for questions about certificates, with simulated runs.", nav: topNav, body: index.join("\n"),
  });
  return files;
}

/* ------------------------------------------------------------------ key dates, outline, puns */

const FIRM_NAME = { done: "In force or already happened", rule: "Adopted, starts on this date", plan: "Announced plan" };

function datesPage({ dates, topNav }) {
  const track = Object.fromEntries(dates.tracks.map(t => [t.key, t.name]));
  const items = [...dates.items].sort((a, b) => a.date.localeCompare(b.date));
  const rows = items.map(d => {
    const about = `(${esc(d.who)}; ${esc(track[d.track] || d.track)}; ${esc(FIRM_NAME[d.firm] || d.firm)}.)`;
    return `<b>${esc(d.shown)}: ${esc(d.title)}.</b> ${esc(d.what)} ${about} ` + link(lessonFile(d.n) + (d.s ? "#" + d.s : ""), `CS ${d.n}`);
  });
  const intro = `${items.length} dated rules and milestones that the lessons give, in date order. Each links to the lesson part it comes from.`;
  return pageHtml({
    title: "Key dates", description: `${items.length} dated rules and milestones from the lessons, in date order.`, nav: topNav,
    body: [h(1, "Key dates"), p(intro), ul(rows)].join("\n"),
  });
}

/** The mind map as text: the stages, their lessons in study order, and each lesson's keywords. */
function outlinePage({ app, topNav }) {
  const intro = "The mind map of the app as text: eight study stages, the lessons of each in study order, "
    + "and each lesson's keywords with a one-line meaning. The Notes lessons, a course of their own, follow in the same way.";
  const body = [h(1, "Outline: every lesson and its keywords"), p(intro)];
  for (const [stage, course] of [...app.stages.map(s => [s, "Stage"]), ...app.noteStages.map(s => [s, "Notes, stage"])]) {
    body.push(h(2, `${course} ${stage.n}: ${stage.name}`), p(`${stage.ask} ${stage.blurb}`));
    for (const n of stage.lessons) {
      const branch = app.branches[n - 1], tag = app.lessons.find(l => l.n === n).tag;
      body.push(`<h3>${link(lessonFile(n), `${tag} · ${branch.name}`)}</h3>`, ul(branch.leaves.map(l => `<b>${esc(l.k)}</b>: ${esc(l.d)}`)));
    }
  }
  return pageHtml({ title: "Outline", description: "Every lesson of the CS Learning Hub with its keywords.", nav: topNav, body: body.join("\n") });
}

/** The people and the words of the Notes lessons, one page each, with links to the lessons that have them. */
function notePages({ app, topNav }) {
  const tagOf = n => app.lessons.find(l => l.n === n).tag;
  const listOf = rows => ul(rows.map(r => `<b>${esc(r.name)}</b>: ${esc(r.text)} In ${r.lessons.map(n => link(lessonFile(n), tagOf(n))).join(", ")}.`));
  const page = (title, description, intro, rows) => pageHtml({ title, description, nav: topNav, body: [h(1, title), p(intro), listOf(rows)].join("\n") });
  return {
    "notes-people.html": page("Who is who in the Notes lessons", "The people from the Notes lessons.",
      `${app.notePeople.length} people, in order of surname: what each is known for, and the lessons that name them.`, app.notePeople),
    "notes-words.html": page("Words to know in the Notes lessons", "The key terms of the Notes lessons.",
      `${app.noteTerms.length} words and what they mean, with the lessons that use them.`, app.noteTerms),
  };
}

function punsPage({ cases, topNav }) {
  const intro = "Dry lines from the field. Each incident case also has a closing line of its own, on its case page.";
  return pageHtml({
    title: "PKI puns", description: "Dry lines from the field.", nav: topNav,
    body: [h(1, "PKI puns"), p(intro), ul(cases.sayings.map(esc))].join("\n"),
  });
}

/* ------------------------------------------------------------------ the index, as a page and as llms.txt */

const ABOUT = "This is the text version of the CS Learning Hub, a set of lessons on certificates, PKI, SSH keys and "
  + "post-quantum cryptography with a quiz bank. A second course, the Notes lessons, tells new cryptography research in "
  + "plain language. The app itself is drawn in the browser and keeps detail in folds. "
  + "These pages hold the same text in full and need no JavaScript, so a screen reader or an AI assistant can read them.";

/** A whole number with a comma between the thousands: 31000 -> "31,000". */
const thousands = n => String(n).replace(/\B(?=(\d{3})+$)/g, ",");

/** Returns { html, llms }: the index page of the text version, and the same list as plain text for docs/llms.txt.
    quizWords: about how many words the page with all questions holds. */
function indexPage({ app, bank, cases, box, dates, version, countOf, quizWords }) {
  const forAi = "For an AI assistant: to quiz the learner on a lesson, open that lesson's quiz page. To explain a topic, open the lesson page. "
    + "To run a troubleshooting exercise, open an incident case. ";
  // the names of the files as seen from where the index lies: llms.txt is one folder above the pages
  const names = dir => `Lesson pages are ${dir}lesson-01.html to ${dir}lesson-${two(app.lessons.length)}.html `
    + `(${two(app.hubLessons + 1)} to ${two(app.lessons.length)} are the Notes lessons) and quiz pages are ${dir}quiz-lesson-01.html and so on.`;
  const byN = n => app.lessons.find(l => l.n === n);
  const html = [h(1, "CS Learning Hub: text version"), p(ABOUT), p(forAi + names(""), "note"), h(2, "Lessons, in study order")];
  const llms = ["# CS Learning Hub", "", "> " + ABOUT, "", forAi + names("text/"), "", "## Lessons, in study order", ""];
  const addStages = stages => {
    for (const stage of stages) {
      const items = stage.lessons.map(n => {
        const l = byN(n);
        llms.push(`- [${l.tag} · ${l.title}](text/${lessonFile(n)}): ${l.blurb} ${l.level} level. Quiz: [${countOf(n)} questions](text/${quizFile(n)}).`);
        const quiz = link(quizFile(n), `Quiz: ${countOf(n)} questions with answers`);
        return `${link(lessonFile(n), `${l.tag} · ${l.title}`)} (${esc(l.level)} level). ${esc(l.blurb)} ${quiz}.`;
      });
      html.push(h(3, `Stage ${stage.n}: ${stage.name}`), p(`${stage.ask} ${stage.blurb}`), ul(items));
    }
  };
  addStages(app.stages);
  const about = "Twenty lessons on crypto-notes, a public collection of research notes on cryptography signed by Claude, an AI model made by "
    + "Anthropic. Each lesson says what a note claims, why it matters, who is behind the ideas and how far to trust the claim.";
  html.push(h(2, "Notes lessons, in order"), p(about));
  llms.push("", "## Notes lessons, in order", "", about, "");
  addStages(app.noteStages);
  const more = [
    [lessonFile(app.glossaryN), `CS ${app.glossaryN} · Acronym glossary`, `${app.glossary.length} acronyms with their meanings.`],
    // the glossary is in no study stage, so its quiz page is listed here: with it the counts add up to all questions
    ...(countOf(app.glossaryN) ? [[quizFile(app.glossaryN), "Quiz on the glossary", `${countOf(app.glossaryN)} questions with answers.`]] : []),
    // the one long page: a reader that shortens long pages is sent to the page of one lesson
    ["quiz.html", "All quiz questions", `All ${bank.questions.length} questions in one page, with answers and explanations. `
      + `A long page, about ${thousands(quizWords)} words: a reader that shortens long pages should use the quiz page of one lesson instead.`],
    ["outline.html", "Outline", "Every lesson with its keywords: the mind map as text."],
    ["notes-people.html", "Who is who in the Notes lessons", `${app.notePeople.length} people and what each is known for.`],
    ["notes-words.html", "Words to know in the Notes lessons", `${app.noteTerms.length} words and what they mean.`],
    ["cases.html", "Incident cases", `${cases.cases.length} troubleshooting cases, each with its checks, cause and fix.`],
    ["toolbox.html", "Toolbox", `${box.tasks.length} questions with the command for each and simulated runs.`],
    ["dates.html", "Key dates", `${dates.items.length} dated rules and milestones, in date order.`],
    ["puns.html", "PKI puns", "Dry lines from the field."],
  ];
  html.push(
    h(2, "More"), ul(more.map(([file, name, what]) => `${link(file, name)}: ${esc(what)}`)),
    p(`Version ${version}. Question bank updated ${bank.updated}.`),
  );
  llms.push(
    "", "## More", "", ...more.map(([file, name, what]) => `- [${name}](text/${file}): ${what}`),
    "", `Version ${version}.`, "", "Generated by tooling/build_text.cjs. Do not edit.", "",
  );
  const page = pageHtml({
    title: "All pages", description: ABOUT, nav: link("../index.html", "The app (needs JavaScript)"), body: html.join("\n"),
  });
  return { html: page, llms: llms.join("\n") };
}

module.exports = { optionOrders, quizPages, glossaryList, casePages, toolboxPages, datesPage, outlinePage, notePages, punsPage, indexPage };
