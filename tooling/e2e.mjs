// End-to-end test of CS Learning Hub on the box (Linux, headless Chrome).
// Starts its own server on port 47820 with a throwaway data folder, drives the UI, takes screenshots.
// Usage: node tooling/e2e.mjs   (from the project root)
import puppeteer from "puppeteer-core";
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import { spawnSync } from "node:child_process";

const PORT = 47820, BASE = `http://127.0.0.1:${PORT}/`;
const SHOTS = "/workspace/cs-learning-hub-shots";
const DATA = fs.mkdtempSync("/tmp/cslh-e2e-");
const bank = JSON.parse(fs.readFileSync("app/content/questions.json", "utf8"));
const byPrompt = new Map(bank.questions.map(q => [q.prompt, q]));
const caseBank = JSON.parse(fs.readFileSync("app-src/content/cases.json", "utf8")).cases;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const results = []; const errors = [];
const ok = (name, cond, extra = "") => { results.push({ name, pass: !!cond, extra }); console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  · " + extra : ""}`); };

let srv = null;
async function startServer(today) {
  const env = { ...process.env, CSLH_DATA_DIR: DATA }; if (today) env.CSLH_TODAY = today; else delete env.CSLH_TODAY;
  srv = spawn("python3", ["app/server.py", "--no-window", "--port", String(PORT)], { env, stdio: "ignore" });
  for (let i = 0; i < 60; i++) { try { const r = await fetch(BASE + "api/health"); if (r.ok) return; } catch {} await sleep(200); }
  throw new Error("server did not start");
}
const portFree = () => new Promise(res => { const s = net.createServer(); s.once("error", () => res(false)); s.listen(PORT, "127.0.0.1", () => s.close(() => res(true))); });
async function stopServer() { if (srv && srv.exitCode === null) { srv.kill("SIGTERM"); await new Promise(r => srv.once("exit", r)); } srv = null; }

const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"], headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 960 });
page.on("pageerror", e => errors.push(String(e)));
page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
page.on("dialog", async d => { errors.push("NATIVE DIALOG USED: " + d.message()); await d.dismiss(); });
page.on("request", r => { const u = r.url(); if (!u.startsWith(BASE) && !u.startsWith("data:") && !u.startsWith("blob:")) errors.push("EXTERNAL REQUEST: " + u); });

const shot = async (name, full = false) => { await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: full }); };
const nav = async (hash, wait = 1200) => { await page.evaluate(h => { location.hash = h; }, hash); await sleep(wait); };
const clickText = async (text, sel = "button") => {
  const ok_ = await page.evaluate((text, sel) => { const el = [...document.querySelectorAll(sel)].find(b => (b.textContent || "").trim().replace(/^[^A-Za-z0-9←→]+/, "").startsWith(text.replace(/^[^A-Za-z0-9←→]+/, "")) && !b.disabled); if (el) { el.click(); return true; } return false; }, text, sel);
  if (!ok_) throw new Error("button not found: " + text); await sleep(350);
};
const hasText = t => page.evaluate(t => document.body.innerText.includes(t), t);

process.on("exit", () => { try { srv?.kill("SIGKILL"); } catch {} });
process.on("uncaughtException", e => { console.error(e); try { srv?.kill("SIGKILL"); } catch {} process.exit(2); });
await startServer();
await page.goto(BASE, { waitUntil: "networkidle0" });
await sleep(1500);
ok("home loads", await hasText("CS Learning Hub"));
// ---- standards: Quit + Uninstall are always visible in the top bar, on every screen, with no scrolling
const topbar = () => page.evaluate(() => {
  const vis = id => { const b = document.getElementById(id); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 20 && r.height > 15 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; };
  return { quit: vis("btn-quit"), uninstall: vis("btn-uninstall"), about: !!document.querySelector(".topbar a[href='#/about']") };
});
for (const r of ["#/home", "#/map", "#/lesson/3", "#/dates", "#/cert", "#/cases", "#/quiz", "#/missed", "#/history", "#/about"]) {
  await nav(r, 700); const t = await topbar();
  ok(`top bar shows Quit and About on ${r}`, t.quit && t.about, JSON.stringify(t));
}
await nav("#/home", 600);
await page.evaluate(() => window.scrollTo(0, 0));
// no shortcut question is asked on first run (Windows creates it silently; here it is skipped)
ok("no first-run shortcut question modal", !(await page.evaluate(() => !!document.querySelector(".modal"))));
await sleep(2500); await shot("01-home");

// ---------------- lessons: every lesson renders, Expand all opens every fold, animations run without errors
const QUICK = !!process.env.E2E_QUICK;
for (let n = 1; n <= (QUICK ? 0 : 21); n++) {
  const before = errors.length;
  await nav(`#/lesson/${n}`, 1500);
  const hasExpand = await page.evaluate(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim().startsWith("Expand all")));
  if (hasExpand) await clickText("Expand all");
  await sleep(1800);
  const st = await page.evaluate(() => ({ folds: document.querySelectorAll(".main .kit-fold").length, closed: document.querySelectorAll('.main .kit-fold > [aria-expanded="false"]').length, svgs: document.querySelectorAll(".main svg").length, title: document.querySelector(".main h1")?.textContent || "" }));
  ok(`lesson ${n} renders` + (hasExpand ? ", Expand all opens all folds" : " (no folds on this lesson)"), st.closed === 0 && st.title && errors.length === before, `${st.folds} folds, ${st.svgs} svg, "${st.title.slice(0, 50)}"`);
  if ([1, 2, 3, 5, 9, 10, 13, 14, 17, 18, 19, 20, 21].includes(n)) { await page.evaluate(() => document.querySelector(".main").scrollTo(0, 0)); await sleep(200); await shot(`02-lesson-${String(n).padStart(2, "0")}`); }
}
// play every animation control on one lesson: click all "Play"/"Replay"/"Next step" style buttons in lesson 4 and 14
for (const n of (QUICK ? [] : [5, 12, 16, 13, 7, 18, 21, 9, 10, 14])) {
  await nav(`#/lesson/${n}`, 1200);
  const before = errors.length;
  const clicked = await page.evaluate(() => { let c = 0; for (const b of document.querySelectorAll(".main button")) { if (/play|replay|next|step|run|start/i.test(b.textContent || "")) { b.click(); c++; } } return c; });
  await sleep(4000);
  ok(`lesson ${n} animation controls run`, errors.length === before, `${clicked} controls clicked`);
}
await nav("#/lesson/5", 800); await page.evaluate(() => { for (const b of document.querySelectorAll(".main button")) if (/play/i.test(b.textContent || "")) { b.click(); break; } }); await sleep(3000); await shot("03-lesson05-handshake-playing");
// the TLS 1.2 vs TLS 1.3 comparison lives in lesson 5; lesson 2 has no section of that name, only a pointer in its recap
await nav("#/lesson/5?s=tls-1-2-vs-tls-1-3", 1800);
ok("TLS 1.2 vs 1.3 section is in lesson 5 (TLS and mTLS)", await page.evaluate(() => !!document.querySelector('[data-section="tls-1-2-vs-tls-1-3"], #tls-1-2-vs-tls-1-3') && document.body.innerText.includes("TLS 1.2")));
await nav("#/lesson/2", 1500);
ok("lesson 2 (RSA vs ECC) has no empty TLS 1.2 vs 1.3 section and points to lesson 5", !(await page.evaluate(() => !!document.querySelector("#tls-1-2-vs-tls-1-3"))) && await hasText("CS 5 compares the two versions"));

// ---------------- HSM lesson (new lesson 9)
await nav("#/lesson/9", 1800);
const hsm = await page.evaluate(() => ({ title: document.querySelector(".main h1")?.textContent || "", svgs: document.querySelectorAll(".main svg").length }));
ok("HSM lesson is lesson 9 with its animations", hsm.title.startsWith("CS 9 · HSMs") && hsm.svgs > 0, JSON.stringify(hsm));
await page.evaluate(() => document.querySelector(".main").scrollTo(0, 0)); await sleep(2500); await shot("08-hsm-lesson");

// ---------------- new lessons 10 (Java) and 14 (EJBCA), turducken section in lesson 21 (split from lesson 18 in 1.6.0)
for (const [n, title, shotName] of [[10, "CS 10 · Java and cryptography", "11-lesson10-java"], [14, "CS 14 · EJBCA", "12-lesson14-ejbca"]]) {
  await nav(`#/lesson/${n}`, 1800);
  const st = await page.evaluate(() => ({ title: document.querySelector(".main h1")?.textContent || "", svgs: document.querySelectorAll(".main svg").length }));
  ok(`lesson ${n} is the new ${title.split("· ")[1]} lesson with animations`, st.title.startsWith(title) && st.svgs > 0, JSON.stringify(st));
  await page.evaluate(() => document.querySelector(".main").scrollTo(0, 0)); await sleep(2500); await shot(shotName);
}
await nav("#/lesson/21?s=embedded-alternate-issuer-certificates-turducken", 2200);
const tk = await page.evaluate(() => { const s = document.querySelector("#embedded-alternate-issuer-certificates-turducken"); return { found: !!s, text: s ? s.innerText.includes("turducken") : false, svgs: s ? s.querySelectorAll("svg").length : 0 }; });
ok("lesson 21 has the Embedded Alternate Issuer Certificates (turducken) section with animations", tk.found && tk.text && tk.svgs >= 3, JSON.stringify(tk));
await sleep(2000); await shot("13-lesson21-turducken");
await nav("#/lesson/18", 1500);
ok("lesson 18 no longer holds the certificate sections and points to lesson 21", !(await page.evaluate(() => !!document.querySelector("#merkle-tree-certificates-mtc, #embedded-alternate-issuer-certificates-turducken"))) && await hasText("CS 21"));
// ---------------- lesson map: a panel on the lesson page, one card per section, links that open the exact place
await nav("#/lesson/7", 1500);
ok("lesson map is closed until asked for", !(await page.evaluate(() => !!document.querySelector(".lmap"))) && (await page.evaluate(() => document.querySelector("#lesson-map-toggle")?.getAttribute("aria-expanded"))) === "false");
await page.click("#lesson-map-toggle"); await sleep(500);
const lm = await page.evaluate(() => { const m = document.querySelector(".lmap"); return { open: !!m, cards: m ? m.querySelectorAll(".lmap-card").length : 0, lines: m ? m.querySelectorAll(".lmap-lines path").length : 0, narrow: m ? m.classList.contains("narrow") : null, first: m?.querySelector(".lmap-h")?.textContent || "", hub: m?.querySelector(".lmap-hub")?.textContent || "" }; });
ok("lesson map shows one numbered card per teaching section around the lesson", lm.open && lm.cards === 9 && (lm.narrow || lm.lines === 9) && lm.first.includes("In plain English") && lm.hub.includes("CS 7"), JSON.stringify(lm));
await shot("16-lesson-map");
await page.evaluate(() => { const a = [...document.querySelectorAll(".lmap-item")].find(x => x.textContent.startsWith("Root programs")); if (a) a.click(); }); await sleep(1500);
ok("a keyword in the lesson map opens its section and fold, and the map stays open", (await page.evaluate(() => location.hash)) === "#/lesson/7?s=how-public-trust-is-governed&f=how-it-works" && (await page.evaluate(() => [...document.querySelectorAll("[data-fold]")].find(x => x.getAttribute("data-fold") === "how-public-trust-is-governed/how-it-works")?.getAttribute("data-open"))) === "true" && await page.evaluate(() => !!document.querySelector(".lmap")));
await nav("#/lesson/21?map=1", 1500);
ok("map=1 in the address opens the lesson map (the link the main mind map uses)", await page.evaluate(() => !!document.querySelector(".lmap") && document.querySelectorAll(".lmap-card").length === 5));
await page.click("#lesson-map-toggle"); await sleep(300);
await nav("#/lesson/20", 1200);
ok("the glossary has no lesson map", !(await page.evaluate(() => !!document.querySelector("#lesson-map-toggle"))));
ok("lesson text never mentions KEMTLS", !(await page.evaluate(() => /KEMTLS/i.test(document.body.innerText))));

// ---------------- 1.7.0: the page list is gone (the lesson map is the one list of sections), and the three new pages
await nav("#/lesson/4", 1500);
ok("lessons no longer carry an 'On this page' list", !(await page.evaluate(() => !!document.querySelector(".kit-toc") || document.body.innerText.includes("On this page"))));
await page.click("#lesson-map-toggle"); await sleep(500);
ok("the lesson map lists the closing sections in one line", (await page.evaluate(() => [...document.querySelectorAll(".lmap-tail a")].map(a => a.textContent))).join("|") === "Say it in plain words|Key terms|Related pages and sources");
await page.click("#lesson-map-toggle"); await sleep(300);
await nav("#/cert", 900);
await page.click("#btn-cert-sample"); await sleep(1200);
const cert = await page.evaluate(() => ({ chain: [...document.querySelectorAll("#cert-chain .cert-link")].map(b => b.textContent || ""), rows: document.querySelectorAll("#cert-fields .cert-row[data-field]").length, links: document.querySelectorAll("#cert-fields a.cert-lesson").length }));
ok("the sample chain decodes: three certificates in order, every signature checked", cert.chain.length === 3 && cert.chain[0].startsWith("Leaf") && cert.chain.every(t => t.includes("checks out")) && cert.rows >= 17 && cert.links >= 15, JSON.stringify(cert));
await shot("17-your-certificate", true);
await page.evaluate(() => { const ta = document.querySelector("#cert-input"); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; const d = "-".repeat(5); set.call(ta, d + "BEGIN PRIVATE KEY" + d + "\nAAAA\n" + d + "END PRIVATE KEY" + d); ta.dispatchEvent(new Event("input", { bubbles: true })); });
await sleep(200); await clickText("Explain it");
ok("a private key is refused and the box is cleared", await page.evaluate(() => (document.querySelector("#cert-problem")?.textContent || "").includes("private key") && document.querySelector("#cert-input").value === "" && !document.querySelector("#cert-fields")));
await nav("#/dates", 900);
const dts = await page.evaluate(() => ({ dots: document.querySelectorAll(".dates-line [data-date]").length, rows: document.querySelectorAll("#dates-ahead .dates-row, #dates-behind .dates-row").length, next: document.querySelector(".kit-callout")?.textContent || "" }));
ok("key dates: every date is on the line and in the list, and the next one is named", dts.dots === dts.rows && dts.rows >= 30 && dts.next.startsWith("Next:"), JSON.stringify(dts));
await shot("18-key-dates");
await nav("#/cases", 900);
const caseIds = await page.evaluate(() => [...document.querySelectorAll(".case-card")].map(a => a.getAttribute("data-case")));
ok("incident cases are listed, none solved on a fresh copy", caseIds.length === caseBank.length && caseIds.length >= 8 && (await page.evaluate(() => document.querySelector("#case-count").textContent.startsWith("0 of "))), String(caseIds.length));
const firstCase = caseBank.find(c => c.id === caseIds[0]);
const rightCause = firstCase.causes.find(x => x.right).id, wrongCause = firstCase.causes.find(x => !x.right).id;
await nav("#/cases/" + firstCase.id, 900);
ok("a case cannot be answered before a check is opened", await page.evaluate(() => [...document.querySelectorAll(".case-causes .choice")].every(b => b.disabled)));
await page.evaluate(() => document.querySelector(".case-check-head").click()); await sleep(300);
ok("opening a check shows its finding", await page.evaluate(() => !!document.querySelector(".case-check.open .case-out") && document.querySelector("#case-checks").getAttribute("data-opened") === "1"));
await page.click(`[data-cause="${wrongCause}"]`); await clickText("This is the cause");
ok("a wrong cause says why and does not solve the case", (await hasText("Not the cause")) && !(await page.evaluate(() => !!document.querySelector("#case-solved"))));
await page.click(`[data-cause="${rightCause}"]`); await clickText("This is the cause"); await sleep(400);
ok("the right cause solves the case and shows the fix and the lesson links", await page.evaluate(() => !!document.querySelector("#case-solved") && document.querySelectorAll("#case-solved .kit-linkcard").length >= 2));
await shot("19-incident-case", true);
await nav("#/cases", 900);
ok("the solved case is remembered", await page.evaluate(() => document.querySelector("#case-count").textContent.startsWith("1 of ")));
await nav("#/map", 3800);
await clickText("What I know", ".kit-seg-btn");
ok("the mind map can be coloured by quiz results: one bar per study lesson and a legend", await page.evaluate(() => !!document.querySelector("#know-legend") && document.querySelectorAll("[data-know-bar]").length === 20));
await shot("20-mindmap-what-i-know");
await clickText("Lesson level", ".kit-seg-btn");

// ---------------- sidebar: lessons grouped by study stage, all groups collapsed on every open, Glossary pinned
const STAGE_KEYS = ["start", "certs", "vendor", "running", "keys", "ssh", "ownca", "next"];
const sideState = () => page.evaluate(() => ({
  lessonsToggle: document.querySelector("#side-lessons-toggle")?.getAttribute("aria-expanded"),
  groups: [...document.querySelectorAll("[data-stage-toggle]")].map(b => ({ key: b.getAttribute("data-stage-toggle"), open: b.getAttribute("aria-expanded"), text: b.textContent })),
  visibleLessons: document.querySelectorAll(".side-item.lesson").length }));
await nav("#/home", 800);
const s0 = await sideState();
ok("sidebar: Lessons section shows eight stage groups, all collapsed at start", s0.lessonsToggle === "true" && s0.groups.length === 8 && s0.groups.every(g => g.open === "false") && s0.visibleLessons === 0 && JSON.stringify(s0.groups.map(g => g.key)) === JSON.stringify(STAGE_KEYS), JSON.stringify(s0));
await shot("14-sidebar-levels-collapsed");
for (const k of STAGE_KEYS) { await page.click(`[data-stage-toggle="${k}"]`); await sleep(150); }
const EXPECT_NAV = ["Keys, CAs and trust", "Crypto basics", "X.509 anatomy", "TLS / mTLS", "RSA vs ECC", "Validation & CAA", "Public CAs", "X9 Financial PKI", "Lifecycle", "Revocation", "Automation & ACME", "HSMs", "Java crypto", "SSH keys & certs", "SSH lifecycle", "Microsoft ADCS", "EJBCA", "PQC basics", "Crypto agility", "PQ certificates"];
const navOrder = await page.evaluate(() => [...document.querySelectorAll(".side-item.lesson")].map(a => (a.querySelector(".side-lname")?.textContent || "").trim()));
ok("sidebar stage groups list the 20 study lessons in study order", JSON.stringify(navOrder) === JSON.stringify(EXPECT_NAV), navOrder.map((x, i) => `${i + 1}. ${x}`).join(" | "));
const perGroup = await page.evaluate(() => [...document.querySelectorAll(".side-level")].map(g => [...g.querySelectorAll(".side-item.lesson .side-num")].map(x => +x.textContent)));
ok("each stage group holds exactly its lessons, in study order", JSON.stringify(perGroup) === JSON.stringify([[3, 1], [4, 5, 2], [6, 7, 15], [11, 12, 13], [9, 10], [16, 17], [8, 14], [18, 19, 21]]), JSON.stringify(perGroup));
await shot("15-sidebar-levels-open");
await page.click("#side-lessons-toggle"); await sleep(150);
const s1 = await sideState();
ok("the whole Lessons section collapses", s1.lessonsToggle === "false" && s1.groups.length === 0 && s1.visibleLessons === 0, JSON.stringify(s1));
await page.click("#side-lessons-toggle"); await sleep(150);
const s2 = await sideState();
ok("re-opening Lessons in the same session keeps the groups you opened", s2.groups.every(g => g.open === "true") && s2.visibleLessons === 20, JSON.stringify(s2));
await page.reload({ waitUntil: "networkidle0" }); await sleep(1500);
const s3 = await sideState();
ok("after reopening the app every stage group is collapsed again (state not remembered)", s3.groups.length === 8 && s3.groups.every(g => g.open === "false") && s3.visibleLessons === 0, JSON.stringify(s3));
for (const k of STAGE_KEYS) { await page.click(`[data-stage-toggle="${k}"]`); await sleep(100); }
const pin = await page.evaluate(() => { const a = document.querySelector("#nav-glossary"); const head = document.querySelector("#side-lessons-toggle"); return { exists: !!a, href: a?.getAttribute("href"), aboveLessons: !!(a && head && (a.compareDocumentPosition(head) & Node.DOCUMENT_POSITION_FOLLOWING)) }; });
ok("Glossary is pinned in the sidebar above the lesson groups (not inside a group)", pin.exists && pin.href === "#/lesson/20" && pin.aboveLessons && !(await page.evaluate(() => !!document.querySelector(".side-level #nav-glossary, .side-level a[href=\"#/lesson/20\"]"))), JSON.stringify(pin));
await page.click("#nav-glossary"); await sleep(1500);
ok("pinned Glossary opens lesson 20 (the glossary) with the new terms", (await page.evaluate(() => location.hash)) === "#/lesson/20" && (await page.evaluate(() => document.querySelector(".main h1")?.textContent || "")).startsWith("CS 20 · Acronym glossary") && await hasText("Hardware Security Module") && await hasText("EJBCA") && await hasText("Turducken"));
await shot("09-pinned-glossary");
await nav("#/home", 1500);
const path = await page.evaluate(() => { const h = [...document.querySelectorAll(".main h2, .main h3")].find(x => /Study path/.test(x.textContent)); h?.scrollIntoView(); return [...document.querySelectorAll(".main .path-link .path-num")].map(x => x.textContent.trim()).filter(Boolean).map(Number); });
ok("home study path lists the 20 study lessons in study order", JSON.stringify(path) === JSON.stringify([3, 1, 4, 5, 2, 6, 7, 15, 11, 12, 13, 9, 10, 16, 17, 8, 14, 18, 19, 21]), path.join(" | "));
const homeLv = await page.evaluate(() => [...document.querySelectorAll(".main .kit-sec-toggle")].map(b => ({ h: b.textContent.trim(), open: b.getAttribute("aria-expanded") })));
const lvRows = homeLv.filter(x => /^Stage \d · /.test(x.h.replace(/^▸/, "").trim()));
ok("home lists lessons by stage, every group collapsed at start", lvRows.length === 8 && lvRows.every(x => x.open === "false") && homeLv.some(x => /All lessons by stage/.test(x.h) && x.open === "true"), JSON.stringify(homeLv));
await page.evaluate(() => { const b = [...document.querySelectorAll(".main .kit-sec-toggle")].find(x => /Stage 4 · Running certificates/.test(x.textContent)); b?.scrollIntoView(); b?.click(); }); await sleep(400);
ok("opening the stage 4 group shows lessons 11, 12 and 13", await page.evaluate(() => { const want = ["11. Lifecycle", "12. Revocation", "13. Automation & ACME"]; const have = [...document.querySelectorAll(".main #stage-running button")].map(b => b.textContent.trim()).filter(x => /^\d+\. /.test(x)); return JSON.stringify(have) === JSON.stringify(want) || JSON.stringify(have); }) === true);
await shot("16-home-levels");
await sleep(600); await shot("10-home-path");

// deep link to a nested fold (same fold title exists in several sections of lesson 12)
await nav("#/lesson/1?s=macs-and-hmac&f=how-it-works,technical-detail", 2000);
const deep = await page.evaluate(() => {
  const want = document.querySelector('[data-fold="macs-and-hmac/how-it-works/technical-detail"] > [aria-expanded]');
  const other = document.querySelector('[data-fold="hashes-fingerprints-for-data/how-it-works"] > [aria-expanded]');
  return { open: want?.getAttribute("aria-expanded"), other: other?.getAttribute("aria-expanded") };
});
ok("deep link opens exactly the target fold chain", deep.open === "true" && deep.other === "false", JSON.stringify(deep));
await shot("04-deep-link-lesson01-hmac");

// ---------------- mind map: growth animation, zoom to a stage, then a lesson, then open the lesson
const svgHas = (...words) => page.evaluate(ws => { const s = [...document.querySelectorAll(".main svg")].map(x => x.textContent || "").join(" "); return ws.every(w => s.includes(w)); }, words);
const clickG = re => page.evaluate(src => { const r = new RegExp(src); const g = [...document.querySelectorAll(".main svg g")].find(x => x.style.cursor === "pointer" && r.test(x.textContent || "")); if (!g) return false; g.dispatchEvent(new MouseEvent("click", { bubbles: true })); return true; }, re);
await nav("#/map", 3800); await shot("05-mindmap");
await page.evaluate(() => { const g = [...document.querySelectorAll(".main svg g")].find(x => x.style.cursor === "pointer"); g?.dispatchEvent(new MouseEvent("click", { bubbles: true })); });
await sleep(1900); await shot("06-mindmap-zoomed");
ok("mind map: the first branch is stage 1 and shows its two lessons with their keywords", await svgHas("CS 3 · Keys, CAs and trust", "CS 1 · Crypto basics", "Forward secrecy", "Trust stores"));
ok("mind map: a lesson in the stage view can be clicked", await clickG("CS 1 · Crypto basics"));
await sleep(1300); await shot("06b-mindmap-lesson");
ok("mind map: the lesson view explains each keyword", await svgHas("Forward secrecy", "A stolen long-term key can't decrypt past sessions."));
await clickText("Open CS 1 lesson");
await sleep(800);
ok("mind map branch opens its lesson", (await page.evaluate(() => location.hash)).startsWith("#/lesson/1"));
// HSM branch on the mind map, linked to lesson 9
await nav("#/map", 3800);
const hsmBranch = await page.evaluate(() => { const g = [...document.querySelectorAll(".main svg g")].find(x => x.style.cursor === "pointer" && /HSMs/.test(x.textContent || "")); if (!g) return false; g.dispatchEvent(new MouseEvent("click", { bubbles: true })); return true; });
await sleep(1900);
ok("mind map has an HSM branch (stage 5) that lists the HSM keywords", hsmBranch && await svgHas("CS 9 · HSMs", "Key ceremony", "CS 10 · Java crypto"));
await shot("07-mindmap-hsm-branch");
ok("mind map: the HSM lesson can be opened from its stage", await clickG("CS 9 · HSMs"));
await sleep(1300);
ok("mind map: a keyword in the lesson view opens the lesson at its own section", await clickG("^Key ceremony"));
await sleep(900);
ok("the keyword link names the section", (await page.evaluate(() => location.hash)) === "#/lesson/9?s=protecting-ca-keys-offline-roots-and-key-ceremonies", await page.evaluate(() => location.hash));
await nav("#/map", 3800); await clickG("HSMs"); await sleep(1900); await clickG("CS 9 · HSMs"); await sleep(1300);
ok("mind map: a keyword that sits inside a fold can be clicked", await clickG("^TPM / smart card"));
await sleep(900);
ok("the keyword link names the section and the fold to open", (await page.evaluate(() => location.hash)) === "#/lesson/9?s=what-an-hsm-is-and-how-it-differs-from-a-tpm-or-smart-card&f=hsm-tpm-smart-card-and-software-key-file-compared", await page.evaluate(() => location.hash));
await nav("#/map", 3800); await clickG("HSMs"); await sleep(1900); await clickG("CS 9 · HSMs"); await sleep(1300);
await clickText("Open CS 9 lesson"); await sleep(800);
ok("HSM branch opens lesson 9", (await page.evaluate(() => location.hash)) === "#/lesson/9");

// ---------------- quiz: every format
async function answerCurrent(correct, shotName, practice = false) {
  const prompt = await page.$eval(".qprompt", e => e.textContent);
  const q = byPrompt.get(prompt); if (!q) throw new Error("unknown prompt " + prompt);
  if (q.type === "mcq" || q.type === "next") {
    const shown = await page.$$eval(".choices .choice", els => els.map(e => e.textContent.trim()));
    shuffleSeen.mcq.push(shown.join("|") !== q.choices.join("|"));
    if (q.type === "next") await sleep(1500 + q.pauseAfter * 1400);  // let the flow play up to the pause
    const want = correct ? q.choices[q.answer] : q.choices.find((_, i) => i !== q.answer);
    await page.evaluate(w => { [...document.querySelectorAll(".choices .choice")].find(b => b.textContent.trim() === w).click(); }, want);
  } else if (q.type === "tf") {
    const want = correct ? q.answer : !q.answer; await clickText(want ? "True" : "False", ".choices .choice");
  } else if (q.type === "chain") {
    const idx = correct ? q.answer : (q.answer + 1) % q.chain.length;
    await page.evaluate(l => { [...document.querySelectorAll('.qcard g[role="button"]')].find(g => g.getAttribute("aria-label") === l).dispatchEvent(new MouseEvent("click", { bubbles: true })); }, q.chain[idx].label);
  } else if (q.type === "match") {
    const sels = await page.$$(".match-row select");
    const pairIdx = await page.$$eval(".match-row select", els => els.map(e => +e.getAttribute("data-pair")));
    const terms = await page.$$eval(".match-row .match-term", els => els.map(e => e.textContent));
    shuffleSeen.match.push(terms.join("|") !== q.pairs.map(p => p[0]).join("|"));
    for (let k = 0; k < sels.length; k++) { const i = pairIdx[k]; const v = correct ? i : (i + 1) % sels.length; await sels[k].select(String(v)); await sleep(80); }
  } else if (q.type === "order") {
    if (!practice) { const start = await page.$$eval(".order-row .order-text", els => els.map(e => e.textContent)); shuffleSeen.orderStartSolved.push(JSON.stringify(start) === JSON.stringify(q.items)); }
    for (let guard = 0; guard < 80; guard++) {
      const cur = await page.$$eval(".order-row .order-text", els => els.map(e => e.textContent));
      const target = q.items; let moved = false;
      for (let pos = 0; pos < cur.length - 1; pos++) {
        if (target.indexOf(cur[pos]) > target.indexOf(cur[pos + 1])) {
          await page.evaluate(p => document.querySelectorAll(".order-row")[p].querySelector('[aria-label="Move down"]').click(), pos); await sleep(60); moved = true; break;
        }
      }
      if (!moved) break;
    }
    if (!correct) { await page.evaluate(() => document.querySelectorAll(".order-row")[0].querySelector('[aria-label="Move down"]').click()); await sleep(60); }
  }
  await sleep(250);
  if (shotName) await shot(shotName + "-a-question");
  await clickText(practice ? "Check practice answer" : "Check answer");
  await sleep(q.type === "next" ? 2600 : 900);
  const fb = await page.$eval(".feedback .fb-head", e => e.textContent);
  const good = fb.includes("Correct") === correct;
  if (shotName) await shot(shotName + "-b-feedback");
  return { q, good };
}
async function runQuiz({ mode = "Mixed", format = "all", diff = null, len = "5", topic = null, missedScope = null, correctFn = () => true, shotPrefix = null, openDrawer = false, tryAgainAt = -1 }) {
  await nav("#/quiz", 1000);
  await clickText(mode, ".kit-seg button, button");
  if (topic) await page.evaluate(t => { const s = [...document.querySelectorAll("select")].find(x => [...x.options].some(o => o.text.startsWith("1. "))); const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; set.call(s, t); s.dispatchEvent(new Event("change", { bubbles: true })); }, String(topic));
  if (missedScope) await clickText(missedScope);
  if (diff) await clickText(diff);
  await page.evaluate((format, len) => {
    const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set;
    const sels = [...document.querySelectorAll("select")];
    const f = sels.find(x => [...x.options].some(o => o.value === "mcq")); const l = sels.find(x => [...x.options].some(o => o.text === "20 questions"));
    set.call(f, format); f.dispatchEvent(new Event("change", { bubbles: true }));
    set.call(l, len); l.dispatchEvent(new Event("change", { bubbles: true }));
  }, format, len);
  await sleep(300);
  if (shotPrefix === "20-quiz-mcq") await shot("19-quiz-setup");
  await clickText("Start");
  await sleep(800);
  const total = await page.evaluate(() => { const m = document.body.innerText.match(/Question 1 of (\d+)/); return m ? +m[1] : 0; });
  let allGood = true; const seen = [];
  for (let i = 0; i < total; i++) {
    const r = await answerCurrent(correctFn(i), i === 0 ? shotPrefix : null);
    allGood = allGood && r.good; seen.push(r.q);
    const hasTry = await page.evaluate(() => [...document.querySelectorAll("button")].some(b => (b.textContent || "").trim() === "Try again" || (b.textContent || "").includes("Try again")));
    if (correctFn(i)) tryAgainOnCorrect.push({ type: r.q.type, qid: r.q.id, shown: hasTry });
    if (tryAgainAt === i) {
      // first answer is wrong here; Try again must be offered, then a correct practice retry must hide it and must not change the score
      if (tryAgainShot) { await shot(tryAgainShot); tryAgainShot = null; }
      const shownOnWrong = hasTry;
      await clickText("Try again"); await sleep(500);
      const st = await page.evaluate(() => ({ note: document.querySelector(".practice-note")?.textContent || "", reset: !document.querySelector(".feedback") }));
      const rr = await answerCurrent(true, null, true);
      const fb = await page.$eval(".feedback .fb-head", e => e.textContent);
      const hasTryAfterCorrectRetry = await page.evaluate(() => [...document.querySelectorAll("button")].some(b => (b.textContent || "").includes("Try again")));
      tryAgainResults.push({ type: r.q.type, qid: r.q.id, ok: shownOnWrong && st.reset && /Practice retry/.test(st.note) && rr.good && /practice retry/.test(fb) && !hasTryAfterCorrectRetry });
    }
    if (i === 0 && openDrawer) {
      await clickText("Open lesson"); await sleep(2200);
      const st = await page.evaluate(() => ({ drawer: !!document.querySelector(".drawer-body"), flashed: document.querySelector(".drawer-body")?.innerText.length || 0 }));
      ok("explanation link opens the lesson section in a drawer (quiz kept)", st.drawer && st.flashed > 200);
      if (shotPrefix) await shot(shotPrefix + "-c-lesson-drawer");
      await clickText("← Back to the quiz"); await sleep(400);
    }
    if (i < total - 1) await clickText("Next question");
  }
  await clickText("See results"); await sleep(2200);
  quizzesSaved++; seen.forEach((q, i) => { if (!correctFn(i)) wrongGiven.add(q.id); });
  return { total, allGood, seen };
}
const shuffleSeen = { mcq: [], match: [], orderStartSolved: [] };
let quizzesSaved = 0; const wrongGiven = new Set(); const tryAgainResults = []; const tryAgainOnCorrect = []; let tryAgainShot = "28-try-again-wrong";
const fmts = [["mcq", "20-quiz-mcq"], ["tf", "21-quiz-tf"], ["next", "22-quiz-next"], ["chain", "23-quiz-chain"], ["match", "24-quiz-match"], ["order", "25-quiz-order"]];
for (const [f, pre] of (QUICK ? fmts.slice(0, 2) : fmts)) {
  const r = await runQuiz({ format: f, len: "5", correctFn: i => i !== 1, shotPrefix: pre, openDrawer: f === "mcq" || f === "next", tryAgainAt: 1 });
  ok(`quiz format ${f}: answered and graded correctly`, r.total > 0 && r.allGood && r.seen.every(q => q.type === f), `${r.total} questions`);
  const ta = tryAgainResults.find(x => x.type === f);
  const att = await (await fetch(BASE + "api/attempts")).json();
  const list = att.attempts || att;
  let det = null, item = null;
  for (const a of list) {
    const d = await (await fetch(BASE + `api/attempts/${a.id}`)).json();
    const it = (d.items || []).find(x => x.qid === ta?.qid);
    if (it) { det = d; item = it; break; }
  }
  ok(`Try again on ${f}: shown after a wrong answer, hidden after a correct retry, and only the first (wrong) answer is saved`, ta?.ok && item && !item.correct && det && det.correct === r.total - 1, ta ? `${ta.qid}, saved correct=${item?.correct}, score ${det?.correct}/${det?.total}` + (item ? "" : ` · attempts=${list.length} last=${JSON.stringify(list[0])} lastq=${JSON.stringify(((await (await fetch(BASE + `api/attempts/${list[0]?.id}`)).json()).items || []).map(x => x.qid + ":" + x.correct))}`) : "no retry");
  const correctShown = tryAgainOnCorrect.filter(x => x.type === f && x.shown);
  ok(`correct ${f} answers do not show Try again`, correctShown.length === 0, correctShown.map(x => x.qid).join(",") || "none shown");
  if (f === "mcq") await shot("26-results");
}
// ---------------- order questions: drag and drop (mouse and touch)
async function rowBoxes() { return page.$$eval(".order-row", els => els.map(e => { const b = e.getBoundingClientRect(); const h = e.querySelector(".order-handle")?.getBoundingClientRect(); return { text: e.querySelector(".order-text").textContent, x: b.left + b.width * 0.45, y: b.top + b.height / 2, top: b.top, bottom: b.bottom, hx: h ? h.left + h.width / 2 : 0, hy: h ? h.top + h.height / 2 : 0 }; })); }
async function mouseDrag(from, toY, midShot) {
  await page.mouse.move(from.x, from.y); await page.mouse.down();
  const steps = 12; for (let k = 1; k <= steps; k++) { await page.mouse.move(from.x, from.y + (toY - from.y) * k / steps); await sleep(25); }
  if (midShot) { await sleep(150); await shot(midShot); }
  const ind = await page.evaluate(() => {
    const box = el => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height }; };
    const overlap = (a, b) => a && b && a.bottom > a.top && b.bottom > b.top && !(a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right);
    const clip = (a, w) => ({ top: Math.max(a.top, w.top), bottom: Math.min(a.bottom, w.bottom), left: Math.max(a.left, w.left), right: Math.min(a.right, w.right) });
    const hintEl = document.querySelector(".order-hint");
    const wrapEl = document.querySelector(".order-wrap");
    const dragEl = document.querySelector(".order-row.dragging");
    const dropRow = document.querySelector(".order-row.drop-before, .order-row.drop-after");
    const hint = hintEl ? box(hintEl) : null;
    const wrap = wrapEl ? box(wrapEl) : null;
    const drag = dragEl ? box(dragEl) : null;
    let line = null;
    if (dropRow) {
      const r = dropRow.getBoundingClientRect();
      const before = dropRow.classList.contains("drop-before");
      line = before ? { top: r.top - 6, bottom: r.top - 2, left: r.left + 6, right: r.right - 6 }
                    : { top: r.bottom + 2, bottom: r.bottom + 6, left: r.left + 6, right: r.right - 6 };
    }
    const visDrag = drag && wrap ? clip(drag, wrap) : null;
    const visLine = line && wrap ? clip(line, wrap) : null;
    return {
      dragging: !!dragEl,
      line: !!dropRow,
      hintAboveList: !!(hint && wrap && hint.bottom <= wrap.top + 1),
      hintReadable: !!(hint && hint.height >= 12),
      previewInList: !!(visDrag && visDrag.bottom > visDrag.top && visDrag.top >= wrap.top - 1 && visDrag.bottom <= wrap.bottom + 1),
      lineInList: !!(visLine && visLine.bottom > visLine.top && visLine.top >= wrap.top - 1 && visLine.bottom <= wrap.bottom + 1),
      noOverlap: !!(hint && !overlap(hint, visDrag) && !overlap(hint, visLine))
    };
  });
  await page.mouse.up(); await sleep(250); return ind;
}
await nav("#/quiz", 1000);
await clickText("Mixed", ".kit-seg button, button");
await page.evaluate(() => { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set; const sels = [...document.querySelectorAll("select")]; const f = sels.find(x => [...x.options].some(o => o.value === "mcq")); const l = sels.find(x => [...x.options].some(o => o.text === "20 questions")); set.call(f, "order"); f.dispatchEvent(new Event("change", { bubbles: true })); set.call(l, "5"); l.dispatchEvent(new Event("change", { bubbles: true })); });
await sleep(300); await clickText("Start"); await sleep(900);
{
  const q = byPrompt.get(await page.$eval(".qprompt", e => e.textContent));
  let b = await rowBoxes();
  const pre = b.map(x => x.text);
  // mouse: drag the LAST row to the top
  const ind = await mouseDrag(b[b.length - 1], b[0].top - 6, "27-order-drag-mid-drag");
  let now = (await rowBoxes()).map(x => x.text);
  ok("mouse drag shows the dragged row and a drop indicator while dragging", ind.dragging && ind.line, JSON.stringify(ind));
  ok("hint stays readable and is not overlapped when dragging a row to the top", ind.hintAboveList && ind.hintReadable && ind.previewInList && ind.lineInList && ind.noOverlap, JSON.stringify(ind));
  ok("mouse drag moves the last row to the top", now[0] === pre[pre.length - 1] && JSON.stringify(now.slice(1)) === JSON.stringify(pre.slice(0, -1)), now.join(" → "));
  // touch: drag the handle of row 1 down below row 2
  b = await rowBoxes(); const before = b.map(x => x.text);
  await page.touchscreen.touchStart(b[0].hx, b[0].hy);
  for (let k = 1; k <= 10; k++) { await page.touchscreen.touchMove(b[0].hx, b[0].hy + (b[1].bottom + 4 - b[0].hy) * k / 10); await sleep(25); }
  await page.touchscreen.touchEnd(); await sleep(250);
  now = (await rowBoxes()).map(x => x.text);
  ok("touch drag on the handle moves a row", now[1] === before[0] && now[0] === before[1], now.join(" → "));
  // keyboard on the handle still works
  await page.focus(".order-row:nth-child(2) .order-handle"); await page.keyboard.press("ArrowUp"); await sleep(200);
  const kb = (await rowBoxes()).map(x => x.text);
  ok("arrow keys on a drag handle move the row", kb[0] === now[1] && kb[1] === now[0], kb.join(" → "));
  // solve it by dragging only, then check
  for (let i = 0; i < q.items.length; i++) {
    const cur = await rowBoxes(); const at = cur.findIndex(x => x.text === q.items[i]);
    if (at !== i) await mouseDrag(cur[at], cur[i].top + 4);
  }
  const solved = (await rowBoxes()).map(x => x.text);
  ok("an order question can be solved by drag and drop alone", JSON.stringify(solved) === JSON.stringify(q.items), solved.join(" → "));
  await clickText("Check answer"); await sleep(800);
  ok("drag-and-drop answer is graded correct", (await page.$eval(".feedback .fb-head", e => e.textContent)).includes("Correct"));
  ok("a correct order answer does not show Try again", !(await page.evaluate(() => [...document.querySelectorAll("button")].some(b => (b.textContent || "").includes("Try again")))));
  await clickText("Leave quiz"); await sleep(400);
  if (await page.evaluate(() => !!document.querySelector(".modal"))) { await clickText("Leave without saving", ".modal button"); await sleep(400); }
}

// by lesson + difficulty filter
const rl = await runQuiz({ mode: "By lesson", topic: 9, diff: "Medium", len: "all", correctFn: () => true });
ok("by-lesson + difficulty filter picks only lesson 9 (HSMs) medium", rl.total > 0 && rl.seen.every(q => q.topic === 9 && q.difficulty === "medium"), `${rl.total} questions`);
// ---------------- shuffle on every attempt: new order each start and each retake; ids stay stable
const orderOf = r => r.seen.map(q => q.id).join(",");
const sA = await runQuiz({ mode: "By lesson", topic: 18, len: "all", correctFn: () => true });
const sB = await runQuiz({ mode: "By lesson", topic: 18, len: "all", correctFn: () => true });
ok("starting the same quiz twice gives a different question order", sA.total === bank.questions.filter(q => q.topic === 18).length && sB.total === sA.total && orderOf(sA) !== orderOf(sB) && [...sA.seen.map(q => q.id)].sort().join() === [...sB.seen.map(q => q.id)].sort().join(), `${orderOf(sA)}  vs  ${orderOf(sB)}`);
await clickText("Retake this quiz"); await sleep(800);
ok("retake starts the same quiz again", await hasText("Question 1 of " + sB.total));
const sC = { seen: [] };
for (let i = 0; i < sB.total; i++) { const r = await answerCurrent(true, null); sC.seen.push(r.q); if (i < sB.total - 1) await clickText("Next question"); }
await clickText("See results"); await sleep(2200); quizzesSaved++;
ok("a retake uses a new question order (never the retaken attempt's order)", orderOf(sC) !== orderOf(sB) && [...sC.seen.map(q => q.id)].sort().join() === [...sB.seen.map(q => q.id)].sort().join(), orderOf(sC));
const lastAtt = ((await (await fetch(BASE + "api/attempts")).json()).attempts || [])[0];
const lastDet = await (await fetch(BASE + `api/attempts/${lastAtt.id}`)).json();
ok("history stores the retake by question id with the full score", lastDet.correct === sB.total && lastDet.items.every(x => x.correct) && lastDet.items.map(x => x.qid).join(",") === orderOf(sC), `${lastDet.correct}/${lastDet.total}`);
ok("multiple-choice options appeared in a shuffled order", shuffleSeen.mcq.length > 0 && shuffleSeen.mcq.some(Boolean), `${shuffleSeen.mcq.filter(Boolean).length}/${shuffleSeen.mcq.length} shuffled`);
ok("match terms appeared in a shuffled order", shuffleSeen.match.length > 0 && shuffleSeen.match.some(Boolean), `${shuffleSeen.match.filter(Boolean).length}/${shuffleSeen.match.length} shuffled`);
ok("order questions never started already in the correct order", shuffleSeen.orderStartSolved.length > 0 && !shuffleSeen.orderStartSolved.some(Boolean), `${shuffleSeen.orderStartSolved.length} order questions`);

// ---------------- history
await nav("#/history", 1200);
const histRows = await page.evaluate(() => document.querySelectorAll(".main table tbody tr, .main .hist-row").length);
const savedCount = ((await (await fetch(BASE + "api/attempts")).json()).attempts || []).length;
ok("history lists every saved attempt", histRows === savedCount && savedCount === quizzesSaved, `${histRows} rows, ${savedCount} saved, ${quizzesSaved} quizzes finished`);
await shot("30-history");
await page.evaluate(() => { const a = [...document.querySelectorAll(".main a, .main tr, .main button")].find(x => /#\/history\/\d+/.test(x.getAttribute?.("href") || "") || x.getAttribute?.("data-href")); if (a) a.click(); });
await sleep(400);
const attempts = await (await fetch(BASE + "api/attempts")).json();
const firstId = (attempts.attempts || attempts)[0]?.id;
await nav(`#/history/${firstId}`, 1200);
ok("history detail shows per-question results", await hasText("Retake"));
await shot("31-history-detail");

// ---------------- missed deck with simulated dates
const deck0 = await (await fetch(BASE + "api/deck")).json();
const missedIds = deck0.items.map(i => i.qid);
ok("wrong answers entered the missed deck (box 1, due tomorrow)", missedIds.length === wrongGiven.size && deck0.items.every(i => i.box === 1 && !i.isDue), `${missedIds.length} in deck, due ${deck0.dueCount}`);
await nav("#/missed", 1500); await shot("40-missed-deck-day0");
const D = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const fixLocal = n => { const d = new Date(Date.now() + n * 86400000); return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Indianapolis" }).format(d); };
const today0 = deck0.today;
const plus = n => { const d = new Date(today0 + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
for (const [day, expectBox, label] of [[1, 2, "box 2"], [4, 3, "box 3"], [11, null, "graduated"]]) {
  await stopServer(); await startServer(plus(day));
  await page.goto(BASE + "#/quiz", { waitUntil: "networkidle0" }); await page.reload({ waitUntil: "networkidle0" }); await sleep(1200);
  const before = await (await fetch(BASE + "api/deck")).json();
  const r = await runQuiz({ mode: "Missed only", missedScope: "Due now", len: "all", correctFn: () => true, shotPrefix: day === 1 ? "41-missed-quiz" : null });
  const after = await (await fetch(BASE + "api/deck")).json();
  const pass = expectBox ? after.items.length === missedIds.length && after.items.every(i => i.box === expectBox) : after.items.length === 0 && after.graduated === missedIds.length;
  ok(`day +${day}: ${before.dueCount} due; all correct -> ${label}`, r.total === missedIds.length && pass, `deck now ${after.items.length}, graduated ${after.graduated}`);
  await nav("#/missed", 1500); await shot(`42-missed-deck-day${day}`);
}
// early practice does not move; a wrong answer resets
await stopServer(); await startServer(plus(11));
await page.goto(BASE + "#/quiz", { waitUntil: "networkidle0" }); await page.reload({ waitUntil: "networkidle0" }); await sleep(1000);
await runQuiz({ mode: "Mixed", format: "tf", len: "5", correctFn: i => i !== 0 });
let dk = await (await fetch(BASE + "api/deck")).json();
const newQ = dk.items[0];
await page.goto(BASE + "#/quiz", { waitUntil: "networkidle0" }); await page.reload({ waitUntil: "networkidle0" }); await sleep(1000);
await runQuiz({ mode: "Missed only", missedScope: "Practise whole deck", len: "all", correctFn: () => true });
dk = await (await fetch(BASE + "api/deck")).json();
ok("practising before the due date does not move a question up", dk.items.length === 1 && dk.items[0].box === 1 && dk.items[0].qid === newQ.qid);

// ---------------- dark mode
await nav("#/lesson/14", 1500);
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => /☾|☀|dark|light/i.test(x.textContent + (x.getAttribute("aria-label") || "") + (x.title || ""))); b?.click(); });
await sleep(1200);
const theme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
ok("light/dark toggle switches theme", theme === "dark" || theme === "light", theme);
await shot("50-dark-lesson14");
await nav("#/map", 3800); await shot("51-dark-mindmap");
await nav("#/home", 2500); await shot("52-dark-home");
const settings = (await (await fetch(BASE + "api/bootstrap")).json()).settings;
ok("theme choice is saved", settings.theme === theme, JSON.stringify(settings.theme));
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => /☾|☀|dark|light/i.test(x.textContent + (x.getAttribute("aria-label") || "") + (x.title || ""))); b?.click(); });
await sleep(600);

// ---------------- about + uninstall preview (Linux: nothing deleted) + custom modal
await nav("#/about", 1200); await shot("60-about");
await page.click("#btn-uninstall"); await sleep(600);
ok("uninstall uses an in-app modal that warns about history", await hasText("cannot be recovered") || await hasText("can't be recovered") || await hasText("unrecoverable"));
await shot("61-uninstall-warning");
ok("uninstall modal lists the app folder, data folder, shortcut and what is untouched", await hasText("Your quiz history") && await hasText("Desktop shortcut") && await hasText("Python and Microsoft Edge are not touched"));
ok("uninstall button stays disabled until UNINSTALL is typed", await page.evaluate(() => [...document.querySelectorAll(".modal button")].find(b => /Uninstall and delete/.test(b.textContent))?.disabled === true));
await page.type(".modal input", "UNINSTALL"); await sleep(200);
await clickText("Uninstall and delete"); await sleep(1200);
ok("uninstall on the box is a preview: server still up, nothing deleted", (await fetch(BASE + "api/health")).ok && fs.existsSync("app/server.py"));
// the same flow is reachable from the About page button
await clickText("Uninstall…", ".main button"); await sleep(600);
ok("About page Uninstall opens the same warning", await hasText("cannot be recovered"));
await clickText("Cancel", ".modal button"); await sleep(400);
ok("cancel leaves everything in place", !(await page.evaluate(() => !!document.querySelector(".modal"))) && (await fetch(BASE + "api/health")).ok);

// ---------------- single instance: a second launch on the same data folder must not start another server
const first = JSON.parse(fs.readFileSync(`${DATA}/run.json`, "utf8"));
const second = spawn("python3", ["app/server.py", "--no-window", "--port", String(PORT + 1)], { env: { ...process.env, CSLH_DATA_DIR: DATA }, stdio: "ignore" });
const secondCode = await new Promise(r => { const t = setTimeout(() => { second.kill("SIGKILL"); r("timeout"); }, 8000); second.once("exit", c => { clearTimeout(t); r(c); }); });
const after = JSON.parse(fs.readFileSync(`${DATA}/run.json`, "utf8"));
ok("second launch exits cleanly instead of starting another server", secondCode === 0, String(secondCode));
ok("running app is untouched by the second launch (same pid, same port, still healthy)", after.pid === first.pid && after.port === first.port && (await fetch(BASE + "api/health")).ok);
ok("no second server is listening on the next port", await new Promise(res => { const c = net.connect(PORT + 1, "127.0.0.1"); c.once("connect", () => { c.destroy(); res(false); }); c.once("error", () => res(true)); }));

// ---------------- security checks
const tokenless = await fetch(BASE + "api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
ok("mutating API without token is refused", tokenless.status === 403, String(tokenless.status));
const badHost = await new Promise(res => { const s = net.connect(PORT, "127.0.0.1", () => s.write("GET /api/health HTTP/1.1\r\nHost: evil.example:47820\r\n\r\n")); s.on("data", d => { res(String(d).split("\r\n")[0]); s.destroy(); }); });
ok("foreign Host header is refused (DNS rebinding guard)", badHost.includes("421"), badHost);

// ---------------- question-id migration on start (old history file -> new lesson order)
{
  const MIG = fs.mkdtempSync("/tmp/cslh-e2e-mig-");
  const py = `
import json, sqlite3, sys
sys.path.insert(0, "app"); import server as S
con = sqlite3.connect(sys.argv[1]); con.executescript(S.SCHEMA)
con.execute("INSERT INTO attempts VALUES(1,'2026-12-05T10:00:00','2026-12-05T10:05:00','topic','Lesson 13 · RSA vs ECC',?,2,1,NULL)", (json.dumps({"topic": 13}),))
con.executemany("INSERT INTO attempt_items VALUES(1,?,?,?,?)", [(0, "p13-05", 0, "1"), (1, "p12-01", 1, "2")])
con.execute("INSERT INTO deck VALUES('p13-05',1,'2026-12-06','2026-12-05','2026-12-05',1)")
con.commit()`;
  const mk = spawnSync("python3", ["-c", py, `${MIG}/history.sqlite3`], { encoding: "utf8" });
  const PORT2 = PORT + 2;
  const s2 = spawn("python3", ["app/server.py", "--no-window", "--port", String(PORT2)], { env: { ...process.env, CSLH_DATA_DIR: MIG }, stdio: "ignore" });
  let up = false; for (let i = 0; i < 60 && !up; i++) { try { up = (await fetch(`http://127.0.0.1:${PORT2}/api/health`)).ok; } catch {} if (!up) await sleep(200); }
  const B2 = `http://127.0.0.1:${PORT2}/`;
  const boot2 = up ? await (await fetch(B2 + "api/bootstrap")).json() : {};
  const deck2 = up ? await (await fetch(B2 + "api/deck")).json() : { items: [] };
  const att2 = up ? await (await fetch(B2 + "api/attempts/1")).json() : {};
  s2.kill("SIGTERM"); await new Promise(r => (s2.exitCode !== null ? r() : s2.once("exit", r)));
  const m = boot2.settings?.qid_migration;
  ok("old history is migrated to the new question ids on start (history, deck, labels)", mk.status === 0 && boot2.settings?.qid_scheme === 4 && m?.rows?.attempt_items === 2 && deck2.items.map(i => i.qid).join() === "p05-07" && (att2.items || []).map(i => i.qid).join() === "p05-07,p01-01" && att2.label === "Lesson 2 · RSA vs ECC", JSON.stringify({ rows: m?.rows, deck: deck2.items.map(i => i.qid), items: (att2.items || []).map(i => i.qid), label: att2.label }));
  fs.rmSync(MIG, { recursive: true, force: true });
}

// ---------------- quit frees the port
// app updated while an older server copy is still running: the new UI must refuse to run against it
{
  const p2 = await browser.newPage(); await p2.setViewport({ width: 1440, height: 960 });
  await p2.setRequestInterception(true);
  p2.on("request", async r => {
    if (r.url().endsWith("/api/bootstrap")) {
      const res = await fetch(r.url(), { headers: r.headers() }); const j = await res.json(); j.version = "1.1.1";
      return r.respond({ status: 200, contentType: "application/json", body: JSON.stringify(j) });
    }
    r.continue();
  });
  await p2.goto(BASE + "#/home", { waitUntil: "networkidle0" }); await sleep(800);
  const st = await p2.evaluate(() => ({ notice: document.body.innerText.includes("Restart CS Learning Hub to finish the update"), quit: [...document.querySelectorAll("button")].some(b => b.textContent.trim() === "Quit now"), sidebar: !!document.querySelector(".side-level") }));
  await p2.screenshot({ path: `${SHOTS}/69-restart-needed.png` });
  ok("new UI against an older running server shows the restart notice and no lessons or quiz", st.notice && st.quit && !st.sidebar, JSON.stringify(st));
  await p2.close();
}
await nav("#/home", 800);
await page.click("#btn-quit"); await sleep(500);
await shot("70-quit-confirm");
await clickText("Quit", ".modal button"); await sleep(2000);
await new Promise(r => (srv.exitCode !== null ? r() : srv.once("exit", r)));
ok("in-app Quit stops the server and frees the port", await portFree(), `exit code ${srv.exitCode}`);
srv = null;

await browser.close();
ok("no page errors, native dialogs or external requests during the run", errors.length === 0, errors.slice(0, 5).join(" | "));
const failed = results.filter(r => !r.pass);
fs.writeFileSync(`${SHOTS}/e2e-results.json`, JSON.stringify({ when: new Date().toISOString(), results, errors }, null, 1));
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
fs.rmSync(DATA, { recursive: true, force: true });
process.exit(failed.length ? 1 : 0);
