# AGENTS.md

A guide to this repository for a contributor or an AI agent. It holds facts about the code only. `README.md` describes the app for the person who uses it, and `docs/LESSON-CHANGELOG.md` records every version and the reason for each change, newest first.

## What this is

CS Learning Hub is a study app for cryptographic services: PKI, certificates, keys, SSH and post-quantum cryptography. One set of sources builds two copies: a Windows desktop app (a local Python server with its own Edge window) and a static web copy in `docs/`, which GitHub Pages can serve.

## Layout

| Path | What it holds |
|---|---|
| `app/server.py` | The desktop server, Python standard library only. Quiz history, the missed deck and settings are kept in SQLite. |
| `app/VERSION` | The version. The server reads it at start and the build writes it into the bundle. |
| `app/static/` | What the desktop window loads: `index.html` and `app.css` (written by hand), `app.js` (generated) and the icons. |
| `app/content/` | `questions.json`, the question bank, and `qid-map-v<N>.json`, the renames of question ids from older versions. |
| `app-src/kit/index.tsx` | The blocks every page is built from: `Page`, `Section`, `Fold`, `Text`, `Callout`, `Table` and the rest. |
| `app-src/kit/figures.tsx`, `sums.ts` | What the drawings of the Notes lessons share: a drawing as wide as its place, steps with Play, Back and Step, a message flow, the table of people and the trust label; and SHA-256 with a repeatable random order, for drawings that compute. |
| `app-src/kit/words.tsx` | The marked words of a page, and the card that says what one means. See Marked words, below. |
| `app-src/lessons/` | `lesson01.tsx` to `lesson41.tsx`, one lesson each (lesson 20 is the glossary, 22 to 41 are the Notes section), and `mindmap.tsx`. |
| `app-src/content/` | Data for the pages beyond the lessons: `cases.json`, `dates.json`, `certlinks.json`, `toolbox.json` and the sample certificate. |
| `app-src/shell/` | The app around the lessons. One line per file below. |
| `app-src/text/entry.tsx` | What `tooling/build_text.cjs` runs to render every lesson with all folds open. It is not in the app's bundle. |
| `docs/` | The web copy. Generated, except `LESSON-CHANGELOG.md` and `screenshot.png`. |
| `tooling/` | The build, the validators and the tests. `tooling/web/` holds the web copy's page and its narrow-screen styles, `tooling/text/` the parts of the text version, with `app.cjs`, which loads the app's modules in Node. |
| `data/` | Made at first run: history, logs and the app window's browser profile. Not in Git. Leave it out of searches. |

Files in `app-src/shell/`:

- `main.tsx`: where the app starts. `App` reads the start data (see Today and the start data, below). The side menu (`Sidebar`), the top bar (`crumbs`, `TopBar`), the two About pages and the router (`Shell`). In the side menu `mapHead` draws the row of a map: its name opens the map with its list, and once the map is on screen the name folds and unfolds the list, as the chevron does on every page. The four maps start folded. A map the reader opened stays open until it is folded; a folded one is open only while a page inside it is on screen (see the comment at `folded`).
- `nav.tsx`: addresses and history (`useRoute`, `go`, `swapTo`, telling Back from a click with `cameByHistory`), the reader's place for Back (`arrivedPlace`, `foldChanged`, `entryNote`, `noteOnEntry`) and the frame around a lesson (`LessonView`).
- `registry.ts`: the list of lessons (`LESSONS`), the levels, the study stages (`STAGES`) and the stages of the Notes section (`NOTE_STAGES`), the one place that groups lessons.
- `home.tsx`: the Home page: your practice, the study path, the pages beyond the lessons, the Notes. It names each lesson once, in the study path.
- `quiz.tsx`: the quiz: setup, a run and its results, missed questions, the quiz history.
- `shuffle.ts`: the order of questions and answers. `know.ts`: what the learner knows per mind map keyword, worked out from quiz results.
- `cases.tsx`: incident cases. `practice.tsx`: the Practice map. `puns.tsx`: PKI puns. `dates.tsx`: key dates.
- `toolbox.tsx`: the Toolbox and the Tool map. `toolread.ts`: reads command output one line at a time.
- `certpage.tsx`: Decode a certificate. `x509.ts`: the certificate reader, written by hand. `certhand.ts`: hands certificate text from one page to another in memory.
- `notes.tsx`: the Notes map and the two lists of the Notes section. `notelist.ts`: which notes stand behind which lesson, and the links to them. `notedata.ts`: the people and the words, gathered from the lessons. `notefolders.ts`: the title of every note in the collection, for the drawing in Notes 1.
- `buzan.tsx`: the one drawing behind the Mind map, the Tool map, the Practice map and the Notes map: the controls above it, the colors, the three steps and the motion. A page hands it a center, branches, items and keywords. `lessonmap.tsx`: the map of one lesson.
- `search.tsx`: the search box. It stands twice, in the top bar and at the head of the side menu, with the same answers.
- `words.ts`: which words the pages mark, and how the texts write them.
- `clock.ts`: when the page looks at the time again (`onLook`), and the present moment for a page that measures from it (`useNow`).
- `api.ts`: loading and saving for both copies. `webstore.ts`: the web copy's storage in the browser, with the same review schedule as the server.
- `modal.tsx`: the app's own dialogs and toasts. `actions.tsx`: Quit and Uninstall. `icon.tsx`: the app mark.
- `searchdata.ts`, `lessonmapdata.ts`, `qidmap.ts`: generated, see below.

## Commands

Run them from the repository root. Node.js and Python must be on the PATH.

| Command | What it does |
|---|---|
| `npm ci` in `tooling/`, once | Installs the build tools into `tooling/node_modules/`. |
| `node tooling/build.cjs` | The build: the generated data files, the type check, the five validators, a check that the text version still builds, and then the bundle. It stops at the first failure, and every check comes before the bundle is written. |
| `node tooling/build.cjs --web` | The same, and then the web copy in `docs/` with the text version. |
| `python tooling/validate_questions.py` | The question bank alone. `validate_mindmap.py`, `validate_glossary.py` and `validate_data.py` start the same way; `node tooling/validate_words.cjs` checks the marked words. |
| `node tooling/anchors.cjs` | Lists the section ids and fold ids of every lesson, for writing a link to a lesson part. |
| `node tooling/test_all.cjs` | Runs the unit tests in the table below and prints one line for each. |

To look at the result: `python app/server.py --no-window --port <port>` serves the desktop app at `http://127.0.0.1:<port>/` without opening its window. Set `CSLH_DATA_DIR` to a scratch folder first, so the real history is not touched; one copy runs per data folder. `python -m http.server 8080 --directory docs` serves the web copy. The server reads `app/VERSION` once, at start: after a new build with a new version, restart it, or the page shows a restart notice.

| Test | What it covers | What it needs |
|---|---|---|
| `test_deck.py` | When a missed question comes back for review, in the server, with made-up dates | Python |
| `test_migration.py` | Saved history after question ids were renamed | Python |
| `test_shortcut.py` | When the Desktop shortcut is made, adopted or left alone (Windows paths are mocked) | Python |
| `test_window.py` | The options the app window is opened with | Python |
| `test_server_guards.py` | File names the server refuses, and runs that must not uninstall | Python |
| `test_shuffle.mjs` | The order of questions and answers in a quiz | Node and `npm ci` |
| `test_webstore.mjs` | The web copy's review schedule, on the same dates as `test_deck.py` | Node and `npm ci` |
| `e2e.mjs` | The whole desktop app, driven in a browser. Not part of `test_all.cjs` | Linux: it holds Linux paths and starts Chrome from `/usr/bin/google-chrome` |

No unit test touches the real `data/` folder: the Python tests set `CSLH_DATA_DIR` to a temporary folder, and the Node tests keep their state in memory. The build only checks that `e2e.mjs` parses.

## Generated files: never edit these by hand

| File | Made by | From |
|---|---|---|
| `app/static/app.js` | `tooling/build.cjs` | `app-src/` |
| `app-src/shell/searchdata.ts`, `lessonmapdata.ts`, `qidmap.ts` | `tooling/build_search_index.py`, the build's first step | the lesson sources and the newest `app/content/qid-map-v<N>.json` |
| `docs/app.js`, `docs/app.css`, `docs/icon.png`, `docs/favicon.ico`, `docs/questions.json` | `tooling/build.cjs --web` | copies of `app/static/app.js`, `app.css`, `icon.png`, `icon.ico` and `app/content/questions.json` |
| `docs/index.html`, `docs/web.css`, `docs/.nojekyll` | `tooling/build.cjs --web` | `tooling/web/index.html`, `tooling/web/web.css`; `.nojekyll` is an empty file that tells GitHub Pages to serve the folder as it is |
| `docs/text/`, `docs/llms.txt` | `tooling/build_text.cjs`, the last step of `--web` | the lessons, the question bank and the data files |

In `docs/` only `LESSON-CHANGELOG.md` and `screenshot.png` are written by hand. To change the web page, edit the file in the last column and build with `--web`.

## Addresses and links

- Addresses are hash routes: `#/home`, `#/lesson/5`, `#/toolbox/<id>`, `#/cases/<id>`. `Shell` in `main.tsx` holds the full list. Home has one address: `Shell` puts `#/home` in place of an empty one. An address whose first part is not in that list shows a Not found page.
- A part of a lesson is `#/lesson/<n>?s=<section id>&f=<fold ids, comma separated>`. The ids come from the heading and the fold titles, by `slug()` in `app-src/kit/index.tsx`.
- So a heading is an address. Questions, incident cases, key dates, certificate fields and mind map keywords all point at lesson parts by these ids. Rename a `Section` heading or a `Fold` title and those links break; the validators name each broken one.

## Back and Forward

- What Back should bring back is kept on the history entry, with `noteOnEntry(key, value)` and `entryNote(key)` in `app-src/shell/nav.tsx`. A link or a menu choice makes a new entry, so it starts clean without any extra code.
- The shell keeps the scroll position and the open folds there (`place`). Every `Fold` and collapsible `Section` reports through `onFold` in the navigation context, so a new page gets this for free. After Back the place alone says which folds are open: not the address, and not a `Section`'s own `defaultOpen` (`restored` in the navigation context tells it).
- A page with state of its own keeps its own note: a map (`map`), an incident case (`case`), a Toolbox question (`tool`), Key dates (`dates`), the lesson map panel (`lmap`) and the glossary's filter (`glossary`). Check the shape of a note when reading it; it may come from an older version.
- Every page outside the lessons is drawn once for each history entry: in `Shell` the frame around the page (`PageGuard`) has `route.stamp` as its `key`. A page reads its note, and starts from the folds of its entry, when it is mounted. A lesson is drawn anew for every visit inside `LessonView` in `nav.tsx` (`key={visit}`), which is when the glossary reads its filter; the lesson view itself stays, and it reads the note of the lesson map panel when the visit changes. Without this, Back between two entries of the same page would show the state of the entry just left. Take the stamp from the route, never from `entryStamp()` while a page is drawn.
- `cameByHistory()` says whether the entry on screen was reached with Back or Forward. It is decided from the hashchange event: the browser's own event on an entry that already has a stamp. `go` to the same address and `swapTo` send an event of their own, which does not count.
- `noteOnEntry` writes only while the entry on screen is the one the app has drawn, and it skips a write that the browser refuses (Safari allows 100 history writes in 30 seconds). So write a note when something changes, not on every key: text typed in a box is noted a moment after the last key and at once on a click (the glossary in `app-src/lessons/lesson20.tsx` shows how).
- A quiz in progress is kept in memory (`RUN` in `app-src/shell/quiz.tsx`), not in the history and not in storage.

## Today and the start data

- The start data (`boot`, the answer to `/api/bootstrap`) holds today's date and the missed deck with its due marks. The desktop server makes it; on the web copy `app-src/shell/webstore.ts` does. `App` in `main.tsx` reads it through one function, `read`: when the app opens, after something that changes it (`refresh`), and when the reader's own date has changed. It checks the date at every look of the page's clock (`onLook` in `clock.ts`): once a minute, and whenever the window or the tab is shown again.
- A page takes the date, the deck and the due count from `boot` while it draws. A copy kept in the page's own state stays on the old day; the Missed questions page had one until 1.9.1.
- A page that needs the present moment (`certpage.tsx`, the read page in `toolbox.tsx`) takes it from `useNow` in `clock.ts`, which renews it at every look. A moment kept in `useState(() => Date.now())` is the moment the page was opened, for as long as it stays open.
- The check compares two dates of the reader's own clock, never `boot.today`: a test server reports the date in `CSLH_TODAY`, and the check would then read on and on. A read for a change of date that fails changes nothing on screen; `refresh` after an action still shows the error line.
- An answer is put in place unless the answer to a later request is there already (`asked` and `applied` in `App`). The desktop server answers requests side by side, so answers can arrive in the other order.
- On the desktop copy the date in the start data is the server's own. On Windows the Python process keeps the time zone it started with, so a change of time zone while the app is open is followed at the next local midnight or after a restart. The web copy takes the date from the browser.

## The Notes section

Lessons 22 to 41 explain crypto-notes (`https://github.com/anthropics/crypto-notes`), a public collection of research notes. On screen they are Notes 1 to 20. They are ordinary lessons in every list, file, question id and address; these things are their own:

- `STAGES`, the study path, the mind map and a mixed quiz of the study lessons do not hold them. `isNote(n)` tells them apart, and `lessonTag(n)` gives the name on screen: "CS 5" or "Notes 3".
- Each lesson exports `PEOPLE` and `TERMS`. `notedata.ts` gathers them for Who is who and Words to know, the search and the text version. A person or a word that stands in several lessons has the same text in each: the build stops when two lessons differ.
- `NOTES_BEHIND` in `notelist.ts` names the notes behind each lesson. Every link to a note goes to one commit (`NOTES_COMMIT`), the state the lessons were written from. To move to a newer state of the collection, read what changed first, then change the commit.
- A lesson keeps apart what is common knowledge, with public sources, and what a note claims, under "What the notes add" with the trust label (`Trust` in `kit/figures.tsx`). The notes are signed by Claude and so are not an outside review of themselves; nor are the lessons. A result that others had first is said to be theirs.
- The drawings follow the width of their place (`useRoom`), also in the lesson panel of a quiz. The text version takes the words of a drawing from the lesson's source, so steps, captions and choices stand there as plain text in lists at the top of the file. A drawing made of boxes instead of an svg gets `role="img"` and an `aria-label` that says in one sentence what it shows: the text version prints that sentence, and not the letters and digits in the boxes.

## Marked words

Where a text uses a word of the glossary, the page marks it, and a click opens a card under the word with its meaning. The lessons hold no marks. The kit finds the words when it draws a text, so a new lesson has them at once, and the search, the lesson maps and the text version read the lessons as before.

- The meanings come from the glossary (`GLOSSARY` in `lesson20.tsx`). In a Notes lesson the key terms of the Notes lessons (`NOTE_TERMS`) come first. Change a meaning there and nowhere else.
- `words.ts` holds the rest: how texts write a word beside its own name (`FORMS`, `NOTE_FORMS`), where it is part of another name or an everyday word (`NOT`, `ONLY`), which key terms are marked in every Notes lesson (`NOTE_WIDE`), and which pages have marks (`lessonWords`, `pageWords`).
- `tooling/validate_words.cjs` stops the build when a line there names no entry or does nothing, or when a form is not found as its own word or is marked inside a longer one. It cannot tell whether a marked word means in its sentence what the card says. So after adding a word or a form, read the places it marks.
- A word is marked once in each section, once in each fold and, in the Notes lessons, once in each caption of a drawing (`WordArea`), at its first use there.
- A text that goes on by itself must not leave while the card of one of its words is read. The drawings of the Notes lessons (`useSteps` and `FlowPlayer` in `kit/figures.tsx`) wait while a card is open near them. Those of lessons 1 to 21 run on clocks of their own, so `StableCaption` marks nothing there. Put any other text of that kind into `<WordArea plain>`, as the roadmap in lesson 19 does.
- No marks in headings, code, links, buttons and the labels of drawings. None in a section or fold that explains words itself ("Key terms", "Vocabulary", "Four words you need").
- The page's summary, `Text`, `Callout`, `Table`, `Steps`, `Rows` and the lists mark their words by themselves. Put other sentences, such as a line from a data file, into `<Marked>`.
- The quiz has no marks, because a meaning could give an answer away. The maps have none, because their words are links, and the glossary has none, because it is the list. In the quiz's lesson panel a card has no link: a link would leave the quiz.

## Adding a page

A page is written by hand in five places:

1. `Shell` in `app-src/shell/main.tsx`: its address and the component that draws it.
2. `crumbs()` in the same file: its name in the top bar.
3. `Sidebar` in the same file: its entry in the side menu, and the map row that holds it. A page that no map holds goes to the foot of the menu (`side-foot`).
4. `buildIndex()` in `app-src/shell/search.tsx`: its row under "Pages".
5. `app/static/app.css`: its styles. Rules that only a narrow web page needs go in `tooling/web/web.css`.

If the page explains something in sentences, name it in `pageWords()` in `app-src/shell/words.ts`, so that its words are marked. If it should also be in the text version, write it in `tooling/text/pages.cjs` and add it to `build()` in `tooling/build_text.cjs`.

## Rules of the house

- No emojis and no icon characters, in the app or in the code. `tooling/validate_data.py` refuses them in the data files. Older and still there, waiting for the owner's decision: the check marks and crosses in the drawings of lessons 3, 6, 9, 15 and 21, and the marker in the summary of lesson 1. Add no more.
- Plain, short text. The detail goes into a fold: a `Fold`, or a `Section` with `collapsible`.
- One chevron for every fold: the `.chev` class in `app/static/app.css`. Do not draw another.
- Every overview map looks and works alike, because `app-src/shell/buzan.tsx` draws them all: one size, the same controls ("Color by", the legend and, with "What I know", the quiz on the reader's gaps), and three steps from the full map to a branch to an item. The full map stands there at once; only a step the reader takes is animated. With "What I know" a map waits for the quiz questions out of sight, so that it does not change its colors or its place once it is seen. Change how a map looks or works there, never on one page alone.
- A keyword on a map is a few words and one line that explains it, and it links to the part that says more. On the Practice map the keywords of a case are the `short` names of its checks in `cases.json`, at most 26 characters. They say what is looked at, never what it shows, because the map prints them before the case is opened. For the same reason the checks that prove the cause must not always stand last; `validate_data.py` counts that. Nor does the map name the lessons behind a case that is not solved.
- A lesson ends with "Related pages and sources" (the glossary with "All pages"), and no second list of lessons follows it. The side menu, the maps and the buttons under the lesson already lead to the other lessons, so a related page is one that belongs to the subject.
- Examples use placeholder names (`example.com`, Example Corp, `bank.example`). Nothing about a real employer or customer goes into lesson text.
- An incident case never gives its cause away before it is solved: its address is a neutral id, the causes are shuffled on every run, and its closing line joins PKI puns only afterwards. The header of `app-src/shell/cases.tsx` states the rule.
- `LESSONS[n - 1]` is lesson `n` everywhere. Lesson 21 stands after the glossary in that list on purpose; `STAGES` sets its place in the study path.
- A question id (`pNN-NN`: the lesson, then a running number) is never used twice. The question validator and the build refuse a retired id.

## Traps

- **Question ids.** Renaming question ids takes three things in one commit: the new `app/content/qid-map-v<N>.json`, its line in `QID_STEPS` in `app/server.py` (`QID_SCHEME` is taken from the last line), and the regenerated `app-src/shell/qidmap.ts`. The server reads the map file when it brings an older history up to date and has no fallback when the file is missing. The web copy applies only the newest map, so a second map after v3 also needs `app-src/shell/webstore.ts` to apply every map in order; the build stops and says so.
- **The review schedule is written twice**: in `app/server.py` for the desktop app and in `app-src/shell/webstore.ts` for the web copy. Change both.
- **The number of lessons is written once for the tools**: `LESSONS` in `tooling/build_search_index.py`. `validate_mindmap.py` and `validate_glossary.py` import it, and `anchors.cjs` lists the files. The build stops when the lesson files and `LESSONS` disagree. `STUDY` in `validate_data.py` is another thing: the lessons that an incident case or a key date may link to, which leaves out the glossary and the Notes lessons. `tooling/e2e.mjs` holds the count as well.
- **The rule that turns a heading into an id is written four times**: `slug()` in `app-src/kit/index.tsx`, and copies in `tooling/anchors.cjs`, `tooling/build_search_index.py` and `tooling/text/interactive.cjs`. Change all four or none.
- **Very long lines.** Some lines are many hundreds of characters long; the longest are in `app-src/content/toolbox.json` and `tooling/e2e.mjs`. To change one, match its exact text and read the diff afterwards. Do not retype the line.
- **Narrow screens.** The side menu that slides in, and the other narrow-screen rules of `tooling/web/web.css`, exist in the web copy only; the desktop window does not load that file. Check a phone width on the web copy, not in the desktop window. The page scrolls inside `.main`, so a part that is too wide shows as `.main` scrolling sideways (its `scrollWidth` above its `clientWidth`) while the document keeps its width. Check with every fold open (`#/lesson/<n>?open=all`): the usual cause is a long word or a piece of code that cannot wrap. A lesson also opens in the lesson panel of a quiz ("Open lesson N at this section"), which is narrower than the page: about 260 px of room on a phone 320 px wide. A box with a minimum width must never be wider than its row: write `minWidth: "min(280px, 100%)"`, not `minWidth: 280`.
- **The text quiz lists options in an order of its own.** `optionOrders` in `tooling/text/pages.cjs` fixes the order of each question's options when the pages are built, so that the right option falls on every letter equally often, give or take one, among the questions of a lesson that have the same number of options (today every question has four). The letter in an answer line is the place in that order, not in the bank. The build stops when the spread is uneven.
- **A release** changes `app/VERSION`, the version line in `README.md` and the top of `docs/LESSON-CHANGELOG.md`, and is built with `--web`, so that `docs/` holds the same version.

## Never

- Never press Uninstall in a copy that runs from a working copy of this repository. It deletes the whole folder, the source and `.git` included. A serve-only run (`--no-window`) and a run with `CSLH_DATA_DIR` set refuse it, but do not lean on that.
- Never delete or move `app/CSLH-APP-ROOT.txt`. The uninstaller uses it to recognise the app folder.
- Never commit or push unless the owner asks. This is a personal project: `README.md` says that contributions are not accepted.
