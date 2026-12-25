# CS Learning Hub

**Cryptographic Services Learning Hub** is a study app, online or offline, for cryptographic services: PKI, certificates, keys, SSH and post-quantum cryptography.

- **Lessons.** 21 lessons: 20 animated study lessons and the acronym glossary. The study lessons are grouped into eight stages, in reading order, so each lesson comes after the ones it relies on. Each is tagged Entry, Beginner, Intermediate or Advanced, and each has a lesson map: the lesson in the middle, one card per section, each card and keyword a link to that part.
- **Notes.** A section of its own beside the study path: 20 lessons that explain [crypto-notes](https://github.com/anthropics/crypto-notes), a public collection of research notes on cryptography, to a reader without the background. Each says what a result claims, why it matters, who is behind the ideas and how far to trust it. See [The Notes section](#the-notes-section).
- **Maps.** Four clickable maps that look and work alike: a **Mind map** of the lessons, a **Tool map**, a **Practice map** and a **Notes map**. Each opens step by step, from the full map to a branch to the keywords of one lesson, question or case, and each can be colored by lesson level or by your own quiz results.
- **Quiz.** A quiz with a history and a spaced-repetition "missed" deck.
- **Beyond the lessons.** Four pages put the lessons to work: **Toolbox** (the command for a question, with a simulated run), **Decode a certificate** (paste a real certificate and read every field), **Incident cases** (diagnose a failure from what the client sees) and **Key dates** (the main dated rules in the lessons on one line, with today marked).
- **The side menu** is headed by the four maps, and each one unfolds to what it shows: Mind map to the lessons (the eight stages, then the Glossary), Tool map to the Toolbox (six groups that open to their questions, then Decode a certificate and Read your own output), Practice map to the six groups of its branches (Quiz, Missed questions, and the incident cases by area), then the Incident cases page, and Notes map to the eight stages of the Notes lessons, then the people and the words. All four are folded when the app opens, and so are the numbered groups under them. A click on the name of a map opens it with its list, and a second click folds the list; a list you opened stays open until you fold it. The map and the group that hold the page on screen open by themselves. Key dates, PKI puns and About and settings stand at the foot of the menu, always in view. Quiz history is a section of About and settings.
- **Search** stands in the top bar, in view on every page, and at the head of the side menu. Both boxes give the same answers, and the / key goes to the one in the top bar.
- **Marked words.** A tinted word with a dotted line under it is in the glossary. A click shows what it means, right under the word; a second click, a click elsewhere or Esc closes it. The lessons have them, and so do the Toolbox, the incident cases, Key dates, Decode a certificate and Who is who. The quiz does not, because a meaning could give an answer away.
- **Back and Forward** return to where you were on a page: the same place, with the folds that were open, and the page as you left it (the lesson map, the glossary's filter, the Toolbox run, the incident case, the choice on Key dates). A quiz in progress is kept while the app is open, so leaving it by the menu does not lose it.
- **A text version** of every lesson and of the quiz bank, as plain pages a screen reader or an AI assistant can read (web copy; see below).

![CS Learning Hub home screen: the four maps in the side menu, the mind map entry and quiz practice tiles](docs/screenshot.png)

Version: see `app/VERSION` (1.11.0).

## Web version

The same lessons, mind map and quizzes are built as a static site in `docs/`. Anyone can open it in a browser, with no account and no application server. Quiz history, the missed-question deck, the solved marks on incident cases and the theme stay in that browser's localStorage. There are no analytics, no tracking and no cookies. About and settings has **Reset progress stored in this browser**.

The web site leaves out Quit, Uninstall, the Desktop shortcut and the restart-to-update notice. Those belong to the Windows app.

### Text version, for a screen reader or an AI assistant

The app draws its pages with JavaScript and keeps the detail in folds. A program that fetches the address without running the page gets almost none of it, and an assistant that does run the page still sees only what is unfolded. So the web copy also holds the same content as plain pages with no script, in `docs/text/`:

- every lesson with every fold open. A drawing is given by its labels, and an interactive part by the choices it offers and the text it shows; what the app works out from your own input is not on the page;
- the quiz bank, one page per lesson, each question with its answer and its explanation;
- the incident cases with their solutions, the Toolbox questions with their commands and simulated runs, the key dates, the glossary, the PKI puns and an outline of the whole course.

How to use it:

- The start page is `https://joeymiles.github.io/cs-learning-hub/text/`, and `llms.txt` beside the site's start page is the index written for an assistant.
- To be quizzed, give an assistant the start page, or the question page of one lesson, and ask it to quiz you. Each question page says how the questions and answers are laid out. The page with all questions is long, and an assistant may read only its start: give it the page of one lesson.
- In the web copy the bar of every lesson has **Text version**, and About and settings links to the start page.
- In the app itself, `#/lesson/<n>?open=all` opens a lesson with every fold open.

`tooling/build_text.cjs` writes these pages from the same sources as the app, so the two cannot drift apart. They are part of the web copy only; the desktop app does not carry them.

GitHub Pages can serve the committed `docs/` folder (Settings → Pages → Deploy from a branch → `main` → `/docs`) at `https://joeymiles.github.io/cs-learning-hub/`. Publishing is a repository setting. The build does not turn Pages on, and it does not use GitHub Actions.

Node.js and Python are needed to rebuild, not to open the site. Once, in `tooling/`, run `npm ci`. Then, from the app folder:

```bash
node tooling/build.cjs --web
```

That runs the whole build first (see [Rebuilding](#rebuilding)) and then refreshes `docs/`:

1. It copies `app.js`, `app.css`, the icons, the question bank and `web.css` into `docs/`.
2. It writes `docs/index.html` from `tooling/web/index.html`, with the version in the addresses of its files, so a browser that holds an older copy fetches the new one.
3. It writes the text version: `docs/text/` and `docs/llms.txt`.

Commit the updated `docs/` files. One of the unit tests, `tooling/test_webstore.mjs`, checks the missed-deck schedule against the same rules as the desktop app.

Preview with `python3 -m http.server -d docs 8080` and open `http://127.0.0.1:8080/`.

## What you need on Windows

- **Python 3.9 or newer** from python.org. It must include `pythonw.exe`, which the python.org installer provides. Only the Python standard library is used, so there is no `pip install`.
- **Microsoft Edge.** It ships with Windows and is used only as the app window (`msedge --app=…`).

Nothing gets installed. The app runs from its own folder.

## Run it

1. Put the folder where you want it, for example `%USERPROFILE%\Documents\PKI Study`. All paths are relative to the folder, so it works anywhere.
2. Double-click **`CS Learning Hub.cmd`**. You can also right-click `start.ps1` and choose *Run with PowerShell*.
3. The app opens in its own maximized window. The first time it runs on Windows it adds a **CS Learning Hub** shortcut to your Desktop automatically (own icon, starts with no console window). It only does this once: if you delete the shortcut it won't come back on its own, and **About and settings → Recreate shortcut** puts it back. A different shortcut that happens to have the same name is never overwritten.

**One copy at a time.** Launching again while the app is running just opens another window on the running app. It never starts a second server.

If the app can't start, `data\last-launch-error.txt` opens in Notepad and explains why.

**Quit:** the red **Quit** button in the top bar (top right, on every screen), or just close the window. Either way the local server stops and its port is freed. Next to it are **About** (it opens About and settings) and the light/dark theme switch. **Uninstall…** is on About and settings, under Danger zone.

## Where your data lives and why

Everything the app writes goes in **`data\`** inside the app folder:

| File | What |
|---|---|
| `data\history.sqlite3` | Quiz attempts, per-question results, the missed deck, settings (theme, what the colors of the maps mean, which incident cases are solved). Version 1.1.0 renamed question ids to the new lesson order once, on first start (see the changelog); version 1.6.0 renames eight more, for the questions that moved from lesson 18 to the new lesson 21. Nothing is deleted. |
| `data\logs\app.log` | App log. The live file and three older ones (`app.log.1` to `app.log.3`), 512 KB each, so about 2 MB at most |
| `data\last-launch-error.txt` | Written only when a start fails |
| `data\run.json` | Port and process ID of the running app; removed on quit |
| `data\edge-profile\` | The app window's private Edge profile, kept apart from your normal browsing |

**Why `data\` and not `%LOCALAPPDATA%`:** the app stays self-contained. Copying or backing up the folder takes your history with it, and uninstalling leaves nothing behind. For a different location, set the environment variable `CSLH_DATA_DIR` before starting.

## Privacy and security

- The server listens on **127.0.0.1 only**, so other computers can't reach it.
- Each run creates a random token. Requests that change data must carry that token and come from the app's own address. Other web pages can't use the app, including through DNS rebinding.
- There are no network calls and no analytics. React and all styles are bundled locally. Source links in lessons go to public sites (RFCs, NIST, CA/B Forum, and in the Notes lessons mostly GitHub, Wikipedia, arXiv and the IACR ePrint archive) and open in a separate window.
- Examples use placeholder names (`example.com`, Example Corp, `bank.example`).
- **Decode a certificate** decodes what you paste inside the page itself. The text is not sent to the local server, not written to disk and not logged. Only certificates are read: a private key, or a `.pfx` / `.p12` file (which holds one), is refused unread and the box is cleared.
- **Toolbox** runs nothing and looks nothing up. The host or file name you type into a command, and output you paste into **Read your own output**, stay on this page: they are not sent to the local server, not written to disk and not put in the address bar. Pasted text that holds a private key is removed from the box at once. The public sites it lists are ordinary links that open only when you click them.

## Quiz and the missed deck

- 398 questions: 202 on the 21 lessons (seven to sixteen per lesson) and 196 on the 20 Notes lessons (nine to ten per lesson). Every quiz start and every retake uses a new random question order (never the same order as the attempt before), answer options and match terms are shuffled, and an order question never starts already solved; scores, the quiz history and the missed deck are kept by question id. Formats: multiple choice, true/false, what-happens-next (an animated flow pauses before the next step), find the broken chain link, match the pairs, and put the steps in order.
- Every answer shows an explanation and an **Open lesson** link to the exact section and fold.
- **Put in order** questions: drag a row (mouse), or drag it by its number (touch), to a new place; a line shows where it will drop. The Up and Down buttons, shown on the row under the pointer or with keyboard focus, and the arrow keys on a focused number, still work.
- **Try again**: shown only after a wrong answer. It resets that question so you can pick or order it again. It is hidden when the answer is correct, including after a successful practice retry. Only your **first** answer counts toward the score, the quiz history and the missed deck; retries are marked "practice retry".
- Modes: by lesson, mixed (the study lessons or the Notes lessons, never both at once), missed only, plus a difficulty filter. Any quiz can be retaken from the results screen or from the quiz history in About and settings.

**Spaced-repetition schedule (Leitner, 3 boxes).** Every date is a calendar day on this PC.

| Event | Result |
|---|---|
| Wrong answer (any quiz) | Question goes into box 1, due **tomorrow** |
| Correct answer on or after the due date, in box 1 | Moves to box 2, due **3 days** later |
| Correct answer on or after the due date, in box 2 | Moves to box 3, due **7 days** later |
| Correct answer on or after the due date, in box 3 | **Leaves the deck** (3 correct answers in a row on due days, at least 10 days from the first to the last) |
| Correct answer before it is due | Counts as practice; the box does not change |
| Wrong answer at any time | Back to box 1, due tomorrow |

The quickest a question can leave is day 1 (wrong), day 2 (box 1 → 2), day 5 (box 2 → 3), then day 12 (graduates).

### Adding questions

Questions live in `app\content\questions.json`. Each needs a unique `id` (`pNN-NN`: the lesson number, then a running number; a number is never used twice, so `p18-05` to `p18-12`, whose questions moved to lesson 21 in version 1.6.0, stay retired), a `topic` (1–41), a `difficulty`, a `type`, an `explanation`, and an `anchor` (`section` id plus an optional `folds` chain) pointing into the lesson. After an edit, run `python tooling\validate_questions.py` from the app folder: it checks that every answer index exists and that each anchor names a real lesson section.

## The Notes section

Twenty lessons about new cryptography research, told from the start for a reader who has none of the background. They are written from 40 notes of [crypto-notes](https://github.com/anthropics/crypto-notes), a public collection published on 22 December 2026. The section stands beside the study path and leaves it as it is: it has its own map, its own eight stages and its own numbers.

- **Notes map** (`#/notes`). The 20 lessons on eight branches, drawn like the other maps, under a link to the collection on GitHub. Notes 1 starts with the same link.
- **Who is who** (`#/notes/people`) and **Words to know** (`#/notes/words`). The people and the key terms of all Notes lessons, each in one list with a filter. Both are gathered from the lessons.
- **Numbers.** On screen the lessons are Notes 1 to Notes 20. In the addresses, the files and the question ids they are lessons 22 to 41, so `#/lesson/24` is Notes 3.
- **A Notes lesson** is laid out like the study lessons: plain words first, the detail in folds, drawings you can press, a table of the people, key terms, sources and a quiz. Beside what it takes from the notes it says how far to trust that.
- **How far to trust it.** The notes are signed by Claude, an AI model made by Anthropic, and their collection calls itself rough. These lessons were written with Claude too, so they are not a second opinion on the notes. Notes 1 explains what a computer-checked proof does and does not tell you.
- **The links to the notes** go to one fixed state of the collection (`NOTES_COMMIT` in `app-src/shell/notelist.ts`), so what a lesson says can be compared with what its author read.

## Beyond the lessons

- **Decode a certificate** (`#/cert`). Paste a certificate or a whole chain (PEM, bare Base64 or hex), or open a `.cer`, `.crt`, `.pem`, `.der` or `.p7b` file. The page decodes it in the window with its own small DER reader (`app-src/shell/x509.ts`, no library), explains each field in plain words, points out what stands out (expiry, lifetime against the 200, 100 and 47-day limits, missing names, the clientAuth change, Certificate Transparency timestamps) and links each part to the lesson that explains it. When the issuer is in what you pasted, it checks the signature with the browser's own cryptography (RSA and ECDSA). It does not check a trust store, revocation or a host name. A sample chain is built in.
- **Incident cases** (`#/cases`). Twelve cases as a list, easiest level first, each with its level and whether it is solved; the Practice map draws the same cases by where the failure shows. Each starts from an error as a browser, a log or a terminal shows it. You choose what to inspect, each check shows what you would find (some show nothing wrong), and you name the cause. The possible causes are in a new order on every run, a wrong answer costs a try, and the reasons are shown only once the case is solved, so a case cannot be worked out by guessing. The answer explains the fix, how to stop it happening again and where the lessons cover it. Solved cases are remembered with the number of checks and tries.
- **Key dates** (`#/dates`). The dated rules the lessons give, on one line with today marked: certificate lifetimes, validation rules, the clientAuth change, revocation, post-quantum deadlines, private PKI and hardware. Each date links to the lesson part it comes from.
- **Toolbox** (opens on the **Tool map**, `#/toolbox`; one page per question at `#/toolbox/<id>`). 23 questions a person answers with a command or a public site, such as "What chain does this server send?" or "Which CAs may issue for this domain?". Each has the real command for Linux, macOS and Windows with your own host filled in, and simulated runs against one made-up shop: healthy, and for most questions also with a common fault. Every output line can be clicked for its meaning, and a broken run can be shown beside the healthy one with the differing lines marked. The tools are OpenSSL, curl, dig, nslookup, keytool, certutil, ssh-keygen, whois and RDAP, and the crt.sh site. The app runs no command and looks nothing up: every output is part of the app. The OpenSSL, curl and ssh-keygen runs and one certutil run are real output captured in a lab that played the shop: a local server for the commands that connect, and the shop's files for the others. The other runs are written in the tool's own layout, and each run says which it is. **Read your own output** (`#/toolbox/read`) takes what a command printed on your machine and reads it line by line with the same rules. A list of public sites says what each one learns about you when you use it.
- **Practice map** (`#/practice`). The quiz, the missed questions and every incident case on one map: one branch per area of cases, one pill per case. It is the one map of the cases; the Incident cases page is their list. The keywords of a case are the checks it holds, by name only: what a check shows stays in the case. A case has a level of its own. A quiz is not tied to one level, so its pills carry all four level colors.
- **PKI puns** (`#/puns`). The dry lines of the app in one place: one at a time, with Another and Copy, and the whole pile in a fold. The closing line of an incident case joins the pile once that case is solved.
- **How the maps work.** The Mind map (`#/map`), the Tool map, the Practice map and the Notes map are one drawing with other contents. The full map shows numbered branches around a center, read clockwise from the top right, with one pill for each lesson, question or case. A click on a branch opens it and brings out the keywords of its pills. A click on a pill then explains each keyword, and a keyword, the pill's name or the button leads on to the page. Back returns to the view you left. On a phone or in a narrow window a map is one column: the center on top and the branches under it in number order. A click on the map's name in the side menu, or its name in the search, leads back to the full map.
- **"Color by" on the maps.** By **Lesson level**, or by **What I know**: your own quiz answers (known, started, missed, not tried). The choice holds for all four maps. On the Mind map and the Notes map each keyword has the color of the questions on that part of the lesson. On the Tool map a pill takes the questions on the lesson parts that explain it, and on the Practice map a solved case counts as known. With **What I know** there is also a button for a short quiz on your gaps: up to ten questions that you missed or have not tried, out of what is open on the map. The lessons behind an incident case join that quiz once the case is solved, because their names would give its cause away.

The data lives in `app-src/content/`: `cases.json`, `dates.json`, `certlinks.json` (which lesson part each certificate field links to) and `toolbox.json` (the questions, commands, simulated runs and the rule that explains each kind of output line). `python tooling\validate_data.py` checks them, including that every lesson link names a section and fold that exist, that every check of an incident case has a short name for the Practice map, that every line a run points to has an explanation, and that no explanation pattern can run slowly on a long pasted line.

## Uninstall

**Uninstall…** (on About and settings, under Danger zone) asks you to type `UNINSTALL` and warns first that **all quiz history is deleted and can't be recovered**. It then closes the app and removes:

- the Desktop shortcut the app created (only if it points at this folder), and
- the whole app folder, including `data\`.

It refuses to run if the folder is a link or isn't recognizably this app, and it never follows links while deleting. The app installs no extra tools, so there is nothing else to remove.

A copy that was started without its window (`--no-window`, a preview or a test), or with its data folder somewhere else (`CSLH_DATA_DIR`), does not uninstall from the app: it says why and deletes nothing.

Python and Edge are not touched. A log is written to `%TEMP%\CSLearningHub-uninstall.log`. Before deleting anything, the uninstaller checks that the folder contains `app\CSLH-APP-ROOT.txt`. You can also run `Uninstall-CSLearningHub.ps1` by hand; it asks you to type UNINSTALL.

## Folder layout

```
CS Learning Hub.cmd            double-click launcher (hidden console)
start.ps1                      launcher: finds pythonw, starts the server, reports start errors
Uninstall-CSLearningHub.ps1    uninstaller (used by the Uninstall… button)
README.md, LICENSE             this file; the MIT licence
AGENTS.md, CLAUDE.md           guide for a contributor or an AI agent: layout, commands, generated files, house rules
.gitignore, .gitattributes     what Git leaves out; line endings
docs\                          static site (index.html, app.js, questions.json), changelog, screenshot
app\server.py                  local server (Python standard library)
app\VERSION, app\CSLH-APP-ROOT.txt
app\static\                    index.html, app.js (prebuilt), app.css, icon.ico, icon.png
app\content\questions.json     question bank
app-src\                       lesson and app source (TypeScript): kit, shell, lessons, content (incident cases, key dates, certificate links, toolbox)
tooling\                       build scripts, validators, tests (run `npm ci` here before building)
tooling\build.cjs              the build; with --web it also rebuilds the static site in docs\ (local; no GitHub Actions)
data\                          created on first run (your history, logs)
```

The app runs from `app\` alone: `app-src\` and `tooling\` are only needed to change lessons or rebuild. **Uninstall…** removes the whole folder, source included, so keep the Git copy if you want the source.

## Rebuilding

Node.js is needed to build, not to run the app. The build also uses Python. Both must be on the PATH. Once, in `tooling\`, run `npm ci` to install the build tools (they go in `tooling\node_modules\`, which is not in Git). Then, from the app folder, there are two commands:

- `node tooling/build.cjs` builds the desktop app.
- `node tooling/build.cjs --web` does the same and then refreshes the static site in `docs/` (see [Web version](#web-version)).

The build does the following and stops at the first failure:

- `tooling/build_search_index.py` writes the generated data files in `app-src/shell/`: the search index, the lesson map data and the question-id map for the web version.
- TypeScript checks `app-src/`.
- `tooling/e2e.mjs` must parse, and the five checks must pass: the question bank, the mind map links, the glossary links, the data files in `app-src/content/` (key dates, incident cases, certificate links, toolbox) and the marked words.
- The text version must still build, with every link in it leading somewhere.
- With `--web`: this file and the top of `docs/LESSON-CHANGELOG.md` must name the version in `app/VERSION`.
- Last, esbuild bundles `app/static/app.js` (React included), with the version from `app/VERSION`. Every check comes before it, so a failed check leaves the old bundle in place.

The script starts no shell and looks for Python as `python3`, then as `python`, so the same command is meant for Windows, macOS and Linux. `tooling/build.sh` and `tooling/build-web.sh` are thin wrappers around the two commands, for Git Bash. From `tooling\`, `npm run build` and `npm run build:web` start them too.

`node tooling/test_all.cjs` runs the unit tests one after another and prints one line for each. The end-to-end script, `tooling/e2e.mjs`, drives a browser and holds Linux paths, so it is run on Linux. `AGENTS.md` lists what each test covers and which files are generated.

## Local-app standards this app follows

Runs from its own folder; loopback only with a token, Origin and Host checks and a CSP; its own Edge window with its own icon; in-app dialogs and toasts only (no browser pop-ups); hidden console; capped logs and a visible `last-launch-error.txt`; a visible **Quit** and **Uninstall…**; an automatic Desktop shortcut named **CS Learning Hub**; one running copy; a health check at `/api/health`; About with version, data folder and shortcut.

## License and contributions

MIT; see `LICENSE`. This is a personal project: issues and pull requests are closed, and contributions are not accepted. You are welcome to fork it.
