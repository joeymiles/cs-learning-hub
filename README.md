# CS Learning Hub

**Cryptographic Services Learning Hub** is a study app, online or offline, for cryptographic services: PKI, certificates, keys, SSH and post-quantum cryptography. It has 21 animated lessons (the acronym glossary is pinned in the sidebar; the sidebar, Home and the mind map group the other 20 lessons into eight study stages, listed in reading order so each lesson comes after the ones it relies on; each lesson is tagged Entry, Beginner, Intermediate or Advanced; every group is collapsed when the app opens, except that the group holding the lesson on screen opens by itself), a clickable mind map that can be coloured by your own quiz results, a lesson map on each of the 20 study lessons (the lesson in the middle, one card per section, each card and keyword a link to that part), a quiz with history and a spaced-repetition "missed" deck, and three pages that put the lessons to work: **Your certificate** (paste a real certificate and read every field), **Incident cases** (diagnose a failure from what the client sees) and **Key dates** (the main dated rules in the lessons on one line, with today marked).

![CS Learning Hub home screen: study stages in the sidebar, the mind map entry and quiz practice tiles](docs/screenshot.png)

Version: see `app/VERSION` (1.7.0).

## Web version

The same lessons, mind map and quizzes are built as a static site in `docs/`. Anyone can open it in a browser, with no account and no application server. Quiz history, the missed-question deck, the solved marks on incident cases and the theme stay in that browser's localStorage. There are no analytics, no tracking and no cookies. About has **Reset progress stored in this browser**.

The web site leaves out Quit, Uninstall, the Desktop shortcut and the restart-to-update notice. Those belong to the Windows app.

GitHub Pages can serve the committed `docs/` folder (Settings → Pages → Deploy from a branch → `main` → `/docs`) at `https://joeymiles.github.io/cs-learning-hub/`. Publishing is a repository setting. The build does not turn Pages on, and it does not use GitHub Actions.

Node.js is needed to rebuild, not to open the site. Once, in `tooling/`, run `npm ci`. Then, from the app folder:

```bash
bash tooling/build-web.sh
```

That type-checks `app-src`, bundles the same sources into `app/static/app.js` and `docs/app.js`, copies `app/content/questions.json` plus the styles and icon into `docs/`, and validates the question bank. Commit the updated `docs/` files. `node tooling/test_webstore.mjs` checks the missed-deck schedule against the same rules as the desktop app.

Preview with `python3 -m http.server -d docs 8080` and open `http://127.0.0.1:8080/`.

## What you need on Windows

- **Python 3.9 or newer** from python.org. It must include `pythonw.exe`, which the python.org installer provides. Only the Python standard library is used, so there is no `pip install`.
- **Microsoft Edge.** It ships with Windows and is used only as the app window (`msedge --app=…`).

Nothing gets installed. The app runs from its own folder.

## Run it

1. Put the folder where you want it, for example `%USERPROFILE%\Documents\PKI Study`. All paths are relative to the folder, so it works anywhere.
2. Double-click **`CS Learning Hub.cmd`**. You can also right-click `start.ps1` and choose *Run with PowerShell*.
3. The app opens in its own maximized window. The first time it runs on Windows it adds a **CS Learning Hub** shortcut to your Desktop automatically (own icon, starts with no console window). It only does this once: if you delete the shortcut it won't come back on its own, and **About → Recreate shortcut** puts it back. A different shortcut that happens to have the same name is never overwritten.

**One copy at a time.** Launching again while the app is running just opens another window on the running app. It never starts a second server.

If the app can't start, `data\last-launch-error.txt` opens in Notepad and explains why.

**Quit:** the red **Quit** button in the top bar (top right, on every screen), or just close the window. Either way the local server stops and its port is freed. Next to it are **About** and the light/dark theme switch. **Uninstall…** is on the About page, under Danger zone.

## Where your data lives and why

Everything the app writes goes in **`data\`** inside the app folder:

| File | What |
|---|---|
| `data\history.sqlite3` | Quiz attempts, per-question results, the missed deck, settings (theme, how the mind map is coloured, which incident cases are solved). Version 1.1.0 renamed question ids to the new lesson order once, on first start (see the changelog); version 1.6.0 renames eight more, for the questions that moved from lesson 18 to the new lesson 21. Nothing is deleted. |
| `data\logs\app.log` | App log, capped at 512 KB × 3 files |
| `data\last-launch-error.txt` | Written only when a start fails |
| `data\run.json` | Port and process ID of the running app; removed on quit |
| `data\edge-profile\` | The app window's private Edge profile, kept apart from your normal browsing |

**Why `data\` and not `%LOCALAPPDATA%`:** the app stays self-contained. Copying or backing up the folder takes your history with it, and uninstalling leaves nothing behind. For a different location, set the environment variable `CSLH_DATA_DIR` before starting.

## Privacy and security

- The server listens on **127.0.0.1 only**, so other computers can't reach it.
- Each run creates a random token. Requests that change data must carry that token and come from the app's own address. Other web pages can't use the app, including through DNS rebinding.
- There are no network calls and no analytics. React and all styles are bundled locally. Source links in lessons go to public sites (RFCs, NIST, CA/B Forum) and open in a separate window.
- Examples use placeholder names (`example.com`, Example Corp, `bank.example`).
- **Your certificate** decodes what you paste inside the page itself. The text is not sent to the local server, not written to disk and not logged. Only certificates are read: a private key, or a `.pfx` / `.p12` file (which holds one), is refused unread and the box is cleared.

## Quiz and the missed deck

- 202 questions cover all 21 lessons (seven to sixteen per lesson). Every quiz start and every retake uses a new random question order (never the same order as the attempt before), answer options and match terms are shuffled, and an order question never starts already solved; scores, History and the missed deck are kept by question id. Formats: multiple choice, true/false, what-happens-next (an animated flow pauses before the next step), find the broken chain link, match the acronym, and put the steps in order.
- Every answer shows an explanation and an **Open lesson** link to the exact section and fold.
- **Put in order** questions: drag a row (mouse), or drag it by its number (touch), to a new place; a line shows where it will drop. The Up and Down buttons, shown on the row under the pointer or with keyboard focus, and the arrow keys on a focused number, still work.
- **Try again**: shown only after a wrong answer. It resets that question so you can pick or order it again. It is hidden when the answer is correct, including after a successful practice retry. Only your **first** answer counts toward the score, History and the missed deck; retries are marked "practice retry".
- Modes: by lesson, mixed, missed only, plus a difficulty filter. Any quiz can be retaken from the results screen or from History.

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

Questions live in `app\content\questions.json`. Each needs a unique `id` (`pNN-NN`: the lesson number, then a running number; a number is never used twice, so `p18-05` to `p18-12`, whose questions moved to lesson 21 in version 1.6.0, stay retired), a `topic` (1–21), a `difficulty`, a `type`, an `explanation`, and an `anchor` (`section` id plus an optional `folds` chain) pointing into the lesson. After an edit, run `python tooling\validate_questions.py` from the app folder: it checks that every answer index exists and that each anchor names a real lesson section.

## Beyond the lessons: three pages that use them

- **Your certificate** (`#/cert`). Paste a certificate or a whole chain (PEM, bare Base64 or hex), or open a `.cer`, `.crt`, `.pem`, `.der` or `.p7b` file. The page decodes it in the window with its own small DER reader (`app-src/shell/x509.ts`, no library), explains each field in plain words, points out what stands out (expiry, lifetime against the 200, 100 and 47-day limits, missing names, the clientAuth change, Certificate Transparency timestamps) and links each part to the lesson that explains it. When the issuer is in what you pasted, it checks the signature with the browser's own cryptography (RSA and ECDSA). It does not check a trust store, revocation or a host name. A sample chain is built in.
- **Incident cases** (`#/cases`). Twelve cases. Each starts from an error as a browser, a log or a terminal shows it. You choose what to inspect, each check shows what you would find (some show nothing wrong), and you name the cause. The possible causes are in a new order on every run, a wrong answer costs a try, and the reasons are shown only once the case is solved, so a case cannot be worked out by guessing. The answer explains the fix, how to stop it happening again and where the lessons cover it. Solved cases are remembered with the number of checks and tries.
- **Key dates** (`#/dates`). The dated rules the lessons give, on one line with today marked: certificate lifetimes, validation rules, the clientAuth change, revocation, post-quantum deadlines, private PKI and hardware. Each date links to the lesson part it comes from.
- **Mind map, "What I know".** The mind map can colour each keyword by your quiz answers on that part of the lesson (known, started, missed, not tried), and start a short quiz from the gaps on screen.

The data lives in `app-src/content/`: `cases.json`, `dates.json` and `certlinks.json` (which lesson part each certificate field links to). `python tooling\validate_data.py` checks them, including that every lesson link names a section and fold that exist.

## Uninstall

**Uninstall…** (on the About page, under Danger zone) asks you to type `UNINSTALL` and warns first that **all quiz history is deleted and can't be recovered**. It then closes the app and removes:

- the Desktop shortcut the app created (only if it points at this folder), and
- the whole app folder, including `data\`.

It refuses to run if the folder is a link or isn't recognizably this app, and it never follows links while deleting. The app installs no extra tools, so there is nothing else to remove.

Python and Edge are not touched. A log is written to `%TEMP%\CSLearningHub-uninstall.log`. Before deleting anything, the uninstaller checks that the folder contains `app\CSLH-APP-ROOT.txt`. You can also run `Uninstall-CSLearningHub.ps1` by hand; it asks you to type UNINSTALL.

## Folder layout

```
CS Learning Hub.cmd            double-click launcher (hidden console)
start.ps1                      launcher: finds pythonw, starts the server, reports start errors
Uninstall-CSLearningHub.ps1    uninstaller (used by the Uninstall… button)
README.md, .gitignore
docs\                          static site (index.html, app.js, questions.json), changelog, screenshot
app\server.py                  local server (Python standard library)
app\VERSION, app\CSLH-APP-ROOT.txt
app\static\                    index.html, app.js (prebuilt), app.css, icon.ico, icon.png
app\content\questions.json     question bank
app-src\                       lesson and app source (TypeScript): kit, shell, lessons, content (incident cases, key dates)
tooling\                       build scripts, question validator, tests (run `npm ci` here before building)
tooling\build-web.sh           rebuild the static site in docs\ (local; no GitHub Actions)
data\                          created on first run (your history, logs)
```

The app runs from `app\` alone: `app-src\` and `tooling\` are only needed to change lessons or rebuild. **Uninstall…** removes the whole folder, source included, so keep the Git copy if you want the source.

## Rebuilding

Node.js is needed to build, not to run the app. Once, in `tooling\`, run `npm ci` to install the build tools (they go in `tooling\node_modules\`, which is not in Git). Then, from the app folder, `bash tooling/build.sh` runs a TypeScript check, bundles `app/static/app.js` with esbuild (React included), and runs four checks: the question bank, the mind map links, the glossary links and the data files behind the three "apply it" pages. On Windows run it from Git Bash; the script calls `python3`, so if that name isn't on your PATH, run `python tooling\build_search_index.py` (it also writes the lesson map data and the question-id map for the web version), `python tooling\validate_questions.py`, `python tooling\validate_mindmap.py`, `python tooling\validate_glossary.py` and `python tooling\validate_data.py` yourself. The tests in `tooling\` were written on Linux, and `e2e.mjs` still expects the 1.2.0 top bar.

## Local-app standards this app follows

Runs from its own folder; loopback only with a token, Origin and Host checks and a CSP; its own Edge window with its own icon; in-app dialogs and toasts only (no browser pop-ups); hidden console; capped logs and a visible `last-launch-error.txt`; a visible **Quit** and **Uninstall…**; an automatic Desktop shortcut named **CS Learning Hub**; one running copy; a health check at `/api/health`; About with version, data folder and shortcut.

## License and contributions

MIT; see `LICENSE`. This is a personal project: issues and pull requests are closed, and contributions are not accepted. You are welcome to fork it.
