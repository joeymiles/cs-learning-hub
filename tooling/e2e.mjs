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
// The maps. What is open: "all", the id of a branch, or "branch/item". A press waits until the step has ended: only what
// is open is drawn then, and all its buttons are there. (A picture that stands still proves nothing: a busy machine skips frames.)
const mapOpen = () => page.evaluate(() => document.querySelector(".main svg.buzan-map")?.getAttribute("data-open") ?? "(no map)");
const mapRests = async () => {
  for (let i = 0; i < 120; i++) {
    await sleep(50);
    const ended = await page.evaluate(() => {
      const v = document.querySelector(".main svg.buzan-map"); if (!v) return true;          // the press has opened a page
      const [branch, item] = v.getAttribute("data-open").split("/"), buttons = [...document.querySelectorAll(".map-bar .map-ctl")];
      const drawn = kind => [...v.querySelectorAll(`[data-${kind}]`)].map(g => g.getAttribute(`data-${kind}`)).join();
      if (branch === "all") return !buttons.length;
      return drawn("branch") === branch && buttons.every(b => b.style.opacity === "1") && (item ? drawn("node") === item : buttons.length === 1);
    });
    if (ended) return;
  }
  errors.push("a map did not come to rest");
};
const mapPress = async sel => { const hit = await page.evaluate(s => { const g = document.querySelector(`.main svg.buzan-map ${s}`); if (!g) return false; g.dispatchEvent(new MouseEvent("click", { bubbles: true })); return true; }, sel); await mapRests(); return hit; };

process.on("exit", () => { try { srv?.kill("SIGKILL"); } catch {} });
process.on("uncaughtException", e => { console.error(e); try { srv?.kill("SIGKILL"); } catch {} process.exit(2); });
await startServer();
await page.goto(BASE, { waitUntil: "networkidle0" });
await sleep(1500);
ok("home loads", await hasText("CS Learning Hub"));
// ---- standards: the search, Quit and About are always visible in the top bar, on every screen, with no scrolling
const topbar = () => page.evaluate(() => {
  const vis = id => { const b = document.getElementById(id); if (!b) return false; const r = b.getBoundingClientRect(); return r.width > 20 && r.height > 15 && r.top >= 0 && r.bottom <= innerHeight && r.right <= innerWidth; };
  return { search: vis("top-search"), quit: vis("btn-quit"), about:!!document.querySelector(".topbar a[href='#/about']") };
});
for (const r of ["#/home", "#/map", "#/toolbox", "#/practice", "#/lesson/3", "#/dates", "#/cert", "#/cases", "#/quiz", "#/missed", "#/history", "#/about"]) {
  await nav(r, 700); const t = await topbar();
  ok(`top bar shows the search, Quit and About on ${r}`, t.search && t.quit && t.about, JSON.stringify(t));
}
await nav("#/home", 600);
await page.evaluate(() => window.scrollTo(0, 0));
// no shortcut question is asked on first run (Windows creates it silently; here it is skipped)
ok("no first-run shortcut question modal", !(await page.evaluate(() => !!document.querySelector(".modal"))));
await sleep(2500); await shot("01-home");

// ---------------- lessons: every lesson renders, Expand all opens every fold, animations run without errors
const QUICK = !!process.env.E2E_QUICK;
for (let n = 1; n <= (QUICK ? 0 : 41); n++) {
  const before = errors.length;
  await nav(`#/lesson/${n}`, 1500);
  const hasExpand = await page.evaluate(() => [...document.querySelectorAll("button")].some(b => b.textContent.trim().startsWith("Expand all")));
  if (hasExpand) await clickText("Expand all");
  await sleep(1800);
  const st = await page.evaluate(() => ({ folds: document.querySelectorAll(".main .kit-fold").length, closed: document.querySelectorAll('.main .kit-fold > [aria-expanded="false"]').length, svgs: document.querySelectorAll(".main svg").length, title: document.querySelector(".main h1")?.textContent || "" }));
  ok(`lesson ${n} renders` + (hasExpand ? ", Expand all opens all folds" : " (no folds on this lesson)"), st.closed === 0 && st.title && errors.length === before, `${st.folds} folds, ${st.svgs} svg, "${st.title.slice(0, 50)}"`);
  if ([1, 2, 3, 5, 9, 10, 13, 14, 17, 18, 19, 20, 21, 22, 24, 33, 40].includes(n)) { await page.evaluate(() => document.querySelector(".main").scrollTo(0, 0)); await sleep(200); await shot(`02-lesson-${String(n).padStart(2, "0")}`); }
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

// ---------------- 1.7.0: the page list is gone (the lesson map is the one list of sections); Decode a certificate, Key dates, Incident cases
await nav("#/lesson/4", 1500);
ok("lessons no longer carry an 'On this page' list", !(await page.evaluate(() => !!document.querySelector(".kit-toc") || document.body.innerText.includes("On this page"))));
await page.click("#lesson-map-toggle"); await sleep(500);
ok("the lesson map lists the closing sections in one line", (await page.evaluate(() => [...document.querySelectorAll(".lmap-tail a")].map(a => a.textContent))).join("|") === "Say it in plain words|Key terms|Related pages and sources");
await page.click("#lesson-map-toggle"); await sleep(300);
await nav("#/cert", 900);
await page.click("#btn-cert-sample"); await sleep(1200);
const cert = await page.evaluate(() => ({ chain: [...document.querySelectorAll("#cert-chain .cert-link")].map(b => b.textContent || ""), rows: document.querySelectorAll("#cert-fields .cert-row[data-field]").length, links: document.querySelectorAll("#cert-fields a.cert-lesson").length }));
ok("the sample chain decodes: three certificates in order, every signature checked", cert.chain.length === 3 && cert.chain[0].startsWith("Leaf") && cert.chain.every(t => t.includes("checks out")) && cert.rows >= 17 && cert.links >= 15, JSON.stringify(cert));
await shot("17-decode-a-certificate", true);
await page.evaluate(() => { const ta = document.querySelector("#cert-input"); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; const d = "-".repeat(5); set.call(ta, d + "BEGIN PRIVATE KEY" + d + "\nAAAA\n" + d + "END PRIVATE KEY" + d); ta.dispatchEvent(new Event("input", { bubbles: true })); });
await sleep(200); await clickText("Decode it");
ok("a private key is refused and the box is cleared", await page.evaluate(() => (document.querySelector("#cert-problem")?.textContent || "").includes("private key") && document.querySelector("#cert-input").value === "" && !document.querySelector("#cert-fields")));
await nav("#/dates", 900);
const dts = await page.evaluate(() => ({ dots: document.querySelectorAll(".dates-line [data-date]").length, rows: document.querySelectorAll("#dates-ahead .dates-row, #dates-behind .dates-row").length, next: document.querySelector(".kit-callout")?.textContent || "" }));
ok("key dates: every date is on the line and in the list, and the next one is named", dts.dots === dts.rows && dts.rows >= 30 && dts.next.startsWith("Next:"), JSON.stringify(dts));
ok("the Key dates page is named as in the side menu, with no lead in the top bar", await page.evaluate(() => document.querySelector(".main h1").textContent === "Key dates" && document.querySelector(".topbar-title").textContent === "Key dates"));
await shot("18-key-dates");
await nav("#/cases", 900);
// the heading of the list carries the count: "All cases · <solved> of <all> solved"
const caseListSays = n => page.evaluate(want => (document.querySelector("#all-cases")?.textContent || "").includes(want), `All cases · ${n} of ${caseBank.length} solved`);
ok("Incident cases is the list of the cases: every card is on the page at once, with no fold and no map of its own", await page.evaluate(n => !document.querySelector("#all-cases .kit-sec-toggle") && document.querySelectorAll(".case-card").length === n && !document.querySelector("#case-map") && !document.querySelector(".main .buzan-map"), caseBank.length));
const caseIds = await page.evaluate(() => [...document.querySelectorAll(".case-card")].map(a => a.getAttribute("data-case")));
ok("incident cases are listed, none solved on a fresh copy, and there is nothing to start again", caseIds.length === caseBank.length && caseIds.length >= 8 && (await caseListSays(0)) && !(await page.evaluate(() => !!document.querySelector("#btn-cases-reset"))), String(caseIds.length));
ok("a dry line stands above the list, and a button leads to the Practice map, the one map of the cases", await page.evaluate(() => document.querySelector("#case-quip").textContent.length > 20 && [...document.querySelectorAll(".main button")].some(b => b.textContent.trim() === "Practice map")));
ok("a case card is its short title, its level and its state, nothing more", await page.evaluate(() => [...document.querySelectorAll(".case-card")].every(a => a.children.length === 2 && a.querySelector(".case-title").textContent.length <= 32)));
ok("the link from the dry line names the PKI puns page", await page.evaluate(() => (document.querySelector('.main a[href="#/puns"]')?.textContent || "").includes("PKI puns")));
await shot("38-incident-cases-map");
const firstCase = caseBank.find(c => c.id === caseIds[0]);
const rightCause = firstCase.causes.find(x => x.right).id, wrongCause = firstCase.causes.find(x => !x.right).id;
await nav("#/cases/" + firstCase.id, 900);
ok("a case cannot be answered before a check is opened", await page.evaluate(() => [...document.querySelectorAll(".case-causes .choice")].every(b => b.disabled)));
await page.evaluate(() => document.querySelector(".case-check-head").click()); await sleep(300);
ok("opening a check shows its finding", await page.evaluate(() => !!document.querySelector(".case-check.open .case-out") && document.querySelector("#case-checks").getAttribute("data-opened") === "1"));
await page.evaluate(() => document.querySelector(".case-check-head").click()); await sleep(300);
ok("a check folds shut again and still counts as opened", await page.evaluate(() => !document.querySelector(".case-check.open") && document.querySelector("#case-checks").getAttribute("data-opened") === "1" && document.querySelector(".case-check-head").getAttribute("aria-expanded") === "false"));
await page.evaluate(() => document.querySelector(".case-check-head").click()); await sleep(300);
await page.click(`[data-cause="${wrongCause}"]`); await clickText("This is the cause");
ok("a wrong cause says why and does not solve the case", (await hasText("Not the cause")) && !(await page.evaluate(() => !!document.querySelector("#case-solved"))));
await page.click(`[data-cause="${rightCause}"]`); await clickText("This is the cause"); await sleep(400);
ok("the right cause solves the case and shows the fix (folded), a closing line and the lesson links", await page.evaluate(() => !!document.querySelector("#case-solved") && document.querySelectorAll("#case-solved .kit-linkcard").length >= 2 && document.querySelectorAll("#case-solved .kit-fold").length === 3 && document.querySelector("#case-said").textContent.length > 20));
await shot("19-incident-case", true);
await nav("#/cases", 900);
ok("the solved case is remembered, and now the cases can be started again", (await caseListSays(1)) && await page.evaluate(() => !!document.querySelector("#btn-cases-reset")));
await nav("#/map", 1200);
await clickText("What I know", ".kit-seg-btn");
ok("the mind map can be coloured by quiz results: one bar per study lesson and a legend", await page.evaluate(() => !!document.querySelector("#know-legend") && document.querySelectorAll("[data-know-bar]").length === 20));
await shot("20-mindmap-what-i-know");
await clickText("Lesson level", ".kit-seg-btn");

// ---------------- 1.8.0: the Toolbox (the command, simulated runs with every line explained, pasted output read the same way)
const setField = (sel, v) => page.evaluate(([sel, v]) => { const el = document.querySelector(sel); const proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); }, [sel, v]);
await nav("#/toolbox", 900);
const toolIds = await page.evaluate(() => [...document.querySelectorAll("#tool-map [data-node]")].map(a => a.getAttribute("data-node")));
await shot("35-tool-map");
const tabOrder = await page.evaluate(() => [...document.querySelectorAll("#tool-map [data-branch]")].map(g => g.getAttribute("data-branch")));
const toolGroups = JSON.parse(fs.readFileSync("app-src/content/toolbox.json", "utf8")).groups.map(g => g.id);
ok("the Tool map lists its branches in number order, so Tab follows the numbers: the groups, then your own material", JSON.stringify(tabOrder) === JSON.stringify([...toolGroups, "own"]), tabOrder.join(" "));
ok("every branch of the Tool map takes the keyboard and has a focus ring of its own", await page.evaluate(() => [...document.querySelectorAll("#tool-map [data-branch]")].every(n => n.getAttribute("tabindex") === "0" && n.getAttribute("role") === "button" && !!n.querySelector(":scope > .buzan-ring"))));
await clickText("Public sites", ".kit-sec-toggle");
ok("the Tool map shows every Toolbox question, with the groups and the public sites folded under it", toolIds.length >= 22 && new Set(toolIds).size === toolIds.length && (await page.evaluate(() => document.querySelectorAll("#tool-map [data-branch]").length >= 6 && document.querySelectorAll(".tb-sites li").length >= 5 && !document.querySelector("[data-tool-task]"))), String(toolIds.length));
await nav("#/toolbox/server-chain", 900);
ok("a simulated run prints nothing until Run is pressed", await page.evaluate(() => !document.querySelector(".tb-lines") && !!document.querySelector("#btn-tool-run")));
await setField("#tool-host", "https://Shop.Example.org:8443/cart?x=1"); await sleep(200);
ok("the command takes the host that was typed, without scheme, port or path", await page.evaluate(() => [...document.querySelectorAll("#tool-commands pre")].every(p => p.textContent.includes("shop.example.org:443") && !/https:|cart|8443/.test(p.textContent))));
await setField("#tool-host", "a.example;rm -rf ~"); await sleep(200);
ok("text that is not a host name never reaches the command", await page.evaluate(() => [...document.querySelectorAll("#tool-commands pre")].every(p => p.textContent.includes("www.example.com") && !p.textContent.includes("rm -rf")) && document.querySelector(".tb-hint").textContent.includes("does not look like a host name")));
await page.click("#btn-tool-run"); await sleep(700);
ok("the healthy run has no problem line and a verdict", await page.evaluate(() => document.querySelectorAll(".tb-line").length > 20 && !document.querySelector(".tb-line.tb-bad") && !!document.querySelector(".tb-line.tb-ok") && document.querySelector("#tool-verdict").textContent.includes("What this tells you")));
await page.evaluate(() => [...document.querySelectorAll("button.tb-text")].find(b => b.textContent.includes("Verify return code")).click()); await sleep(200);
ok("a click on a line shows what it means", await page.evaluate(() => (document.querySelector(".tb-mean")?.textContent || "").includes("no error")));
await page.click('[data-run-tab="no-intermediate"]'); await sleep(200); await page.click("#btn-tool-run"); await sleep(700);
ok("the broken run marks its problem lines", await page.evaluate(() => document.querySelectorAll(".tb-line.tb-bad").length >= 2 && document.querySelector("#tool-verdict").textContent.includes("What went wrong")));
await page.evaluate(() => [...document.querySelectorAll(".tb-controls label")].find(l => l.textContent.includes("Compare")).querySelector("input").click()); await sleep(500);
ok("compare shows the healthy run beside it with the differing lines marked", await page.evaluate(() => document.querySelectorAll("#tool-compare .tb-term").length === 2 && [...document.querySelectorAll("#tool-compare .tb-term")].every(t => t.querySelector(".tb-line.tb-diff"))));
await shot("32-toolbox-run", true);
await nav("#/toolbox/read", 800);
await setField("#tool-input", "$ openssl verify -CAfile root.pem leaf.pem\nCN = www.sample-shop.example\nerror 20 at 0 depth lookup: unable to get local issuer certificate\nerror leaf.pem: verification failed"); await sleep(400);
ok("pasted output is read line by line and its problems are listed", await page.evaluate(() => document.querySelectorAll("#tool-read-problems li").length === 2 && document.querySelector("#tool-read-state").textContent.includes("OpenSSL")));
await page.evaluate(() => { const ta = document.querySelector("#tool-input"); const d = "-".repeat(5); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set.call(ta, d + "BEGIN PRIVATE KEY" + d + "\nAAAA\n" + d + "END PRIVATE KEY" + d); ta.dispatchEvent(new Event("input", { bubbles: true })); }); await sleep(300);
ok("a private key pasted as output is refused and the box is cleared", await page.evaluate(() => document.querySelector("#tool-read-state").textContent.includes("private key") && document.querySelector("#tool-input").value === "" && !document.querySelector("#tool-read-out")));
await setField("#tool-input", "$ openssl verify leaf.pem"); await sleep(300);
await setField("#tool-input", "priv:\n    7d:1c:aa"); await sleep(300);
ok("the bytes of a private key printed as text are refused as well", await page.evaluate(() => document.querySelector("#tool-read-state").textContent.includes("private key") && document.querySelector("#tool-input").value === ""));
await shot("33-toolbox-read");

// ---------------- side menu: lessons grouped by study stage, the four maps and all their groups folded on every open, Glossary under Lessons
const STAGE_KEYS = ["start", "certs", "vendor", "running", "keys", "ssh", "ownca", "next"];
const caseAreaIds = JSON.parse(fs.readFileSync("app-src/content/cases.json", "utf8")).areas.map(a => a.id);
const LEVEL_RANK = { entry: 0, beginner: 1, intermediate: 2, advanced: 3 };
const casesOfArea = a => caseBank.map((c, i) => ({ c, i })).filter(x => x.c.area === a).sort((x, y) => (LEVEL_RANK[x.c.level] - LEVEL_RANK[y.c.level]) || x.i - y.i).map(x => x.c);
const sideState = () => page.evaluate(() => ({
  lessonsToggle: document.querySelector("#side-lessons-toggle")?.getAttribute("aria-expanded"),
  groups: [...document.querySelectorAll("[data-stage-toggle]")].map(b => ({ key: b.getAttribute("data-stage-toggle"), open: b.getAttribute("aria-expanded"), text: b.textContent })),
  visibleLessons: document.querySelectorAll("#side-lessons .side-item.lesson").length }));
// what the menu shows of the four maps: the ids of those that are open, and a way to open them all by their chevrons
const MAP_IDS = ["lessons", "toolbox", "practice", "notes"];
const openMaps = () => page.evaluate(ids => ids.filter(g => document.querySelector(`#side-${g}-toggle`).getAttribute("aria-expanded") === "true" && !!document.querySelector(`#side-${g}`)), MAP_IDS);
const unfoldMaps = async () => { for (const g of MAP_IDS) if (!(await openMaps()).includes(g)) { await page.click(`#side-${g}-toggle`); await sleep(100); } };
await nav("#/home", 800);
await page.reload({ waitUntil: "networkidle0" }); await sleep(1500);
const firstMenu = await page.evaluate(() => [...document.querySelectorAll(".side-nav a, .side-nav .side-level-toggle")].map(a => a.textContent.trim()));
ok("the side menu starts folded: Home and the names of the four maps, and nothing under them", JSON.stringify(firstMenu) === JSON.stringify(["Home", "Mind map", "Tool map", "Practice map", "Notes map"]) && (await openMaps()).length === 0, JSON.stringify(firstMenu));
await shot("13b-side-menu-folded");
await unfoldMaps();
const s0 = await sideState();
ok("sidebar: Mind map unfolds to eight stage groups, all collapsed at start", s0.lessonsToggle === "true" && s0.groups.length === 8 && s0.groups.every(g => g.open === "false") && s0.visibleLessons === 0 && JSON.stringify(s0.groups.map(g => g.key)) === JSON.stringify(STAGE_KEYS), JSON.stringify(s0));
await shot("14-side-menu-stages-collapsed");
for (const k of STAGE_KEYS) { await page.click(`[data-stage-toggle="${k}"]`); await sleep(150); }
const EXPECT_NAV = ["Keys, CAs and trust", "Crypto basics", "X.509 anatomy", "TLS / mTLS", "RSA vs ECC", "Validation & CAA", "Public CAs", "X9 Financial PKI", "Lifecycle", "Revocation", "Automation & ACME", "HSMs", "Java crypto", "SSH keys & certs", "SSH lifecycle", "Microsoft ADCS", "EJBCA", "PQC basics", "Crypto agility", "PQ certificates"];
const navOrder = await page.evaluate(() => [...document.querySelectorAll("#side-lessons .side-item.lesson")].map(a => (a.querySelector(".side-lname")?.textContent || "").trim()));
ok("sidebar stage groups list the 20 study lessons in study order", JSON.stringify(navOrder) === JSON.stringify(EXPECT_NAV), navOrder.map((x, i) => `${i + 1}. ${x}`).join(" | "));
const perGroup = await page.evaluate(() => [...document.querySelectorAll("#side-lessons .side-level")].map(g => [...g.querySelectorAll(".side-item.lesson .side-num")].map(x => +x.textContent)));
ok("each stage group holds exactly its lessons, in study order", JSON.stringify(perGroup) === JSON.stringify([[3, 1], [4, 5, 2], [6, 7, 15], [11, 12, 13], [9, 10], [16, 17], [8, 14], [18, 19, 21]]), JSON.stringify(perGroup));
await shot("15-side-menu-stages-open");
await page.click("#side-lessons-toggle"); await sleep(150);
const s1 = await sideState();
ok("the whole Lessons section collapses", s1.lessonsToggle === "false" && s1.groups.length === 0 && s1.visibleLessons === 0, JSON.stringify(s1));
await page.click("#side-lessons-toggle"); await sleep(150);
const s2 = await sideState();
ok("re-opening Lessons in the same session keeps the groups you opened", s2.groups.every(g => g.open === "true") && s2.visibleLessons === 20, JSON.stringify(s2));
await nav("#/lesson/24", 900);
await page.reload({ waitUntil: "networkidle0" }); await sleep(1500);
const startedAt = { open: await openMaps(), cur: await page.evaluate(() => [...document.querySelectorAll('.side [aria-current="page"]')].map(a => a.getAttribute("href"))) };
ok("opened on a lesson, the app shows it in the menu: its own map is open, the other three are folded", JSON.stringify(startedAt) === JSON.stringify({ open: ["notes"], cur: ["#/lesson/24"] }), JSON.stringify(startedAt));
await nav("#/home", 700);
await page.reload({ waitUntil: "networkidle0" }); await sleep(1500);
const foldedAgain = await openMaps();
await unfoldMaps();
const s3 = await sideState();
ok("after reopening the app the maps are folded again, and so is every stage group under them (state not remembered)", foldedAgain.length === 0 && s3.groups.length === 8 && s3.groups.every(g => g.open === "false") && s3.visibleLessons === 0, JSON.stringify(s3));
ok("the Toolbox, Practice and Notes groups start collapsed as well", await page.evaluate(() => [...document.querySelectorAll("[data-tool-toggle], [data-practice-toggle], [data-note-toggle]")].every(b => b.getAttribute("aria-expanded") === "false") && document.querySelectorAll("[data-practice-toggle]").length >= 3));
for (const k of STAGE_KEYS) { await page.click(`[data-stage-toggle="${k}"]`); await sleep(100); }
const pin = await page.evaluate(() => { const a = document.querySelector("#nav-glossary"); const head = document.querySelector("#side-lessons-toggle"); const stages = [...document.querySelectorAll("[data-stage-toggle]")]; const tools = document.querySelector("#side-toolbox-toggle"); const after = (x, y) => !!(x && y && (y.compareDocumentPosition(x) & Node.DOCUMENT_POSITION_FOLLOWING)); return { exists: !!a, href: a?.getAttribute("href"), underLessons: after(a, head) && after(a, stages[stages.length - 1]) && after(tools, a) }; });
ok("Glossary sits under Lessons, after the stage groups and not inside one", pin.exists && pin.href === "#/lesson/20" && pin.underLessons && !(await page.evaluate(() => !!document.querySelector(".side-level #nav-glossary, .side-level a[href=\"#/lesson/20\"]"))), JSON.stringify(pin));
const menu = await page.evaluate(() => { const txt = sel => [...document.querySelectorAll(sel)].map(a => a.textContent.trim()); const pos = (x, y) => !!(x && y && (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING)); const q = h => document.querySelector(`.side-nav a[href="${h}"]`); const t = g => document.querySelector(`#side-${g}-toggle`); const row = (g, h) => !!t(g) && !!q(h) && t(g).parentElement === q(h).parentElement && t(g).parentElement.classList.contains("side-map"); const pt = [...document.querySelectorAll("#side-practice [data-practice-toggle]")]; return { heads: [...document.querySelectorAll(".side-nav .side-map-toggle")].map(b => b.getAttribute("aria-label")), names: txt(".side-nav .side-map > a"), rows: row("lessons", "#/map") && row("toolbox", "#/toolbox") && row("practice", "#/practice") && row("notes", "#/notes"), holds: ["lessons", "toolbox", "practice", "notes"].every(g => pos(t(g), document.querySelector(`#side-${g}`))) && pos(q("#/map"), document.querySelector("[data-stage-toggle]")) && pos(document.querySelector("#nav-glossary"), t("toolbox")), groups: document.querySelectorAll("[data-tool-toggle]").length, ownAfterGroups: pos([...document.querySelectorAll("[data-tool-toggle]")].pop(), q("#/cert")) && pos(q("#/cert"), q("#/toolbox/read")) && pos(q("#/toolbox/read"), t("practice")), practice: pt.map(b => b.getAttribute("data-practice-toggle")), practiceNumbers: pt.map(b => b.querySelector(".side-stage-n").textContent + " " + b.querySelector(".side-stage-name").textContent), casesPageAfterGroups: pos(pt[pt.length - 1], q("#/cases")) && document.querySelector("#side-practice").contains(q("#/cases")), notesAfter: pos(document.querySelector("#side-practice"), t("notes")) && ["#/notes/people", "#/notes/words"].every(h => document.querySelector("#side-notes").contains(q(h)) && pos([...document.querySelectorAll("[data-note-toggle]")].pop(), q(h))), notesLast: document.querySelector(".side-nav").lastElementChild === document.querySelector("#side-notes"), notesOwn: txt("#side-notes > a"), foot: txt(".side > .side-foot a"), noHistoryEntry: !q("#/history") }; });
ok("side menu: Mind map, Tool map, Practice map and Notes map head the menu, each a chevron and the link to its map, and they hold Lessons, Toolbox, Practice and Notes; in Toolbox the question groups come first, then Decode a certificate and Read your own output; Practice holds Quiz, Missed questions and one group per area of incident cases, then the Incident cases page; Notes holds its eight stages, then the people and the words, and ends the list; History is not an entry; Key dates, PKI puns and About and settings stay at the foot", JSON.stringify(menu.heads) === JSON.stringify(["Lessons", "Toolbox", "Practice", "Notes"]) && JSON.stringify(menu.names) === JSON.stringify(["Mind map", "Tool map", "Practice map", "Notes map"]) && menu.rows && menu.holds && menu.groups >= 6 && menu.ownAfterGroups && JSON.stringify(menu.practice) === JSON.stringify(["quiz", "missed", ...caseAreaIds]) && menu.casesPageAfterGroups && menu.notesAfter && JSON.stringify(menu.notesOwn) === JSON.stringify(["Who is who", "Words to know"]) && menu.notesLast && menu.noHistoryEntry && JSON.stringify(menu.foot) === JSON.stringify(["Key dates", "PKI puns", "About and settings"]), JSON.stringify(menu));
await page.evaluate(() => document.querySelectorAll("[data-note-toggle]").forEach(b => b.click())); await sleep(300);
const noteMenu = await page.evaluate(() => [...document.querySelectorAll("#side-notes .side-level")].map(g => [...g.querySelectorAll(".side-item.lesson")].map(a => ({ no: +a.querySelector(".side-num").textContent, href: a.getAttribute("href"), dot: !!a.querySelector(".lv-dot") }))));
ok("the Notes stages in the side menu hold Notes 1 to 20 in order, each with its own number, its address and its level", noteMenu.length === 8 && JSON.stringify(noteMenu.flat().map(x => [x.no, x.href])) === JSON.stringify(Array.from({ length: 20 }, (_, i) => [i + 1, `#/lesson/${i + 22}`])) && noteMenu.flat().every(x => x.dot), JSON.stringify(noteMenu.map(g => g.map(x => x.no))));
await page.evaluate(() => document.querySelectorAll("[data-note-toggle]").forEach(b => b.click())); await sleep(200);
await nav("#/notes", 900);
const noteMap = await page.evaluate(() => [...document.querySelectorAll("#notes-map [data-branch]")].map(g => g.querySelectorAll("[data-node]").length));
ok("the Notes map shows the 20 Notes lessons on eight branches, and Who is who under its center", noteMap.length === 8 && noteMap.reduce((a, b) => a + b, 0) === 20 && await page.evaluate(() => document.querySelectorAll("#notes-map [data-node]").length === 21 && !!document.querySelector('#notes-map [data-node="notes-people"]')), JSON.stringify(noteMap));
await shot("35-notes-map");
const noteSource = () => page.evaluate(() => [...document.querySelectorAll('.main a[href="https://github.com/anthropics/crypto-notes"]')].filter(a => a.getClientRects().length).map(a => a.target));
const mapSource = await noteSource();
await nav("#/lesson/22", 1200);
const firstSource = await noteSource();
ok("the Notes map and the start of Notes 1 show a link to the collection the lessons are written from", JSON.stringify([mapSource, firstSource]) === JSON.stringify([["_blank"], ["_blank"]]), JSON.stringify([mapSource, firstSource]));
await nav("#/lesson/24", 1200);
const noteFrame = await page.evaluate(() => ({ count: document.querySelector(".lesson-count")?.textContent, buttons: [...document.querySelectorAll(".lesson-bar button, .lesson-nav button")].map(b => b.textContent.trim()) }));
ok("a Notes lesson counts within its own section, and previous and next stay in it", noteFrame.count === "Notes 3 of 20" && noteFrame.buttons.includes("Quiz on Notes 3") && noteFrame.buttons.some(b => b.startsWith("← 2. ")) && noteFrame.buttons.some(b => b.startsWith("4. ")), JSON.stringify(noteFrame));
await nav("#/quiz", 700);
const quizMixes = await page.evaluate(() => [...document.querySelectorAll(".main .kit-seg-btn")].map(b => b.textContent.trim()));
ok("a mixed quiz draws on the study lessons or on the Notes lessons, not on both at once", ["Study lessons", "Notes lessons"].every(x => quizMixes.includes(x)), JSON.stringify(quizMixes));
await nav("#/home", 600);
await page.evaluate(() => document.querySelectorAll("[data-practice-toggle]").forEach(b => b.click())); await sleep(300);
const menuCases = await page.evaluate(ids => ids.map(a => [...document.querySelectorAll(`.side-pgroup[data-practice-group="${a}"] .side-item`)].map(x => ({ href: x.getAttribute("href"), dot: !!x.querySelector(".lv-dot") }))), caseAreaIds);
ok("each case group in the side menu opens to the cases of its area, easiest level first, each with its level", JSON.stringify(menuCases.map(g => g.map(x => x.href))) === JSON.stringify(caseAreaIds.map(a => casesOfArea(a).map(c => "#/cases/" + c.id))) && menuCases.flat().every(x => x.dot), JSON.stringify(menuCases));
await page.evaluate(() => document.querySelectorAll("[data-practice-toggle]").forEach(b => b.click())); await sleep(200);
await page.evaluate(() => document.querySelector('[data-practice-toggle="quiz"]').click()); await sleep(200);
await page.click('.side-nav a[href="#/quiz?topic=1"]'); await sleep(600);
const quizByLesson = await page.evaluate(() => ({ selects: document.querySelectorAll(".main select").length, cur: [...document.querySelectorAll('.side [aria-current="page"]')].map(a => a.textContent.trim()) }));
await page.click('.side-nav a[href="#/quiz"]'); await sleep(600);
const quizMixed = await page.evaluate(() => ({ selects: document.querySelectorAll(".main select").length, cur: [...document.querySelectorAll('.side [aria-current="page"]')].map(a => a.textContent.trim()) }));
ok("the quiz entries in the side menu open the setup by lesson and mixed, and each is marked as the current page in turn", quizByLesson.selects === quizMixed.selects + 1 && JSON.stringify(quizByLesson.cur) === JSON.stringify(["Quiz one lesson"]) && JSON.stringify(quizMixed.cur) === JSON.stringify(["Mixed quiz"]), JSON.stringify({ quizByLesson, quizMixed }));
// the mode switch on the quiz page is in the address, so the menu follows it
await page.evaluate(() => [...document.querySelectorAll(".main .kit-seg-btn")].find(b => b.textContent.startsWith("Missed only")).click()); await sleep(400);
const quizMissed = await page.evaluate(() => ({ hash: location.hash, cur: [...document.querySelectorAll('.side [aria-current="page"]')].map(a => a.textContent.trim()) }));
await page.evaluate(() => [...document.querySelectorAll(".main .kit-seg-btn")].find(b => b.textContent.startsWith("By lesson")).click()); await sleep(400);
const quizBack = await page.evaluate(() => ({ hash: location.hash, cur: [...document.querySelectorAll('.side [aria-current="page"]')].map(a => a.textContent.trim()) }));
ok("switching the mode on the quiz page changes the address and the entry the side menu marks", quizMissed.hash === "#/quiz?mode=missed" && JSON.stringify(quizMissed.cur) === JSON.stringify(["Quiz missed only"]) && quizBack.hash === "#/quiz?topic=1" && JSON.stringify(quizBack.cur) === JSON.stringify(["Quiz one lesson"]), JSON.stringify({ quizMissed, quizBack }));
await page.evaluate(() => document.querySelector('[data-practice-toggle="quiz"]').click()); await sleep(150);
const mapNameChecks = async () => {
  for (const [g, hash, label] of [["lessons", "#/map", "Mind map"], ["toolbox", "#/toolbox", "Tool map"], ["practice", "#/practice", "Practice map"], ["notes", "#/notes", "Notes map"]]) {
    await nav("#/home", 400);
    if ((await openMaps()).includes(g)) { await page.click(`#side-${g}-toggle`); await sleep(150); }
    const before = await openMaps();
    await page.click(`[data-map="${g}"] > a`); await sleep(500);
    const onMap = [await page.evaluate(() => location.hash), (await openMaps()).includes(g)];
    await nav("#/home", 400);
    ok(`side menu: a click on the name of a folded ${label} opens its page with its list, and the list stays open on other pages`, !before.includes(g) && onMap[0] === hash && onMap[1] && (await openMaps()).includes(g), JSON.stringify({ before, onMap, home: await openMaps() }));
    const seen = [];
    for (let k = 0; k < 3; k++) { await page.click(`[data-map="${g}"] > a`); await sleep(500); seen.push(await page.evaluate(x => [location.hash, document.querySelector(`#side-${x}-toggle`).getAttribute("aria-expanded"), !!document.querySelector(`#side-${x}`)], g)); }
    ok(`side menu: a click on ${label} opens its page with its list, the second click folds the list, the third opens it again`, JSON.stringify(seen) === JSON.stringify([[hash, "true", true], [hash, "false", false], [hash, "true", true]]), JSON.stringify(seen));
  }
};
await mapNameChecks();
await nav("#/practice", 900);
// the Practice map: Quiz and Missed questions, then one branch per area of incident cases with one pill per case; the side menu holds the same groups
const OWN_PILLS = ["quiz-mixed", "quiz-lesson", "quiz-missed", "missed-deck", "cases-page"];
const pm = await page.evaluate((own, bank) => ({ branches: [...document.querySelectorAll("#practice-map [data-branch]")].map(g => g.getAttribute("data-branch")), heads: [...document.querySelectorAll("#practice-map .map-head")].map(g => g.querySelectorAll("text")[0].textContent + " " + g.querySelectorAll("text")[1].textContent), nodes: document.querySelectorAll("#practice-map [data-node]").length, own: own.every(id => !!document.querySelector(`#practice-map [data-node="${id}"]`)), casesByBranch: [...document.querySelectorAll("#practice-map [data-branch]")].slice(2).map(g => [...g.querySelectorAll("[data-node]")].map(n => n.getAttribute("data-node"))), levelColours: bank.every(c => { const n = document.querySelector(`#practice-map [data-node="${c.id}"]`); return !!n && n.querySelector(".buzan-pill").style.fill === `var(--lv-${c.level})` && n.closest("[data-branch]").getAttribute("data-branch") === c.area; }), everyLevel: [...document.querySelectorAll('#practice-map [data-branch="quiz"] [data-node] .buzan-pill, #practice-map [data-branch="missed"] [data-node] .buzan-pill')].every(r => getComputedStyle(r).fill.includes("buzan-every-level")), legend: [...document.querySelectorAll("#level-legend .lv-chip")].map(c => c.textContent) }), OWN_PILLS, caseBank.map(c => ({ id: c.id, level: c.level, area: c.area })));
ok("the practice map shows the quiz, the missed questions and every incident case in the branch of its area and the colour of its level, with a legend of the levels on it", JSON.stringify(pm.branches) === JSON.stringify(["quiz", "missed", ...caseAreaIds]) && JSON.stringify(pm.casesByBranch) === JSON.stringify(caseAreaIds.map(a => casesOfArea(a).map(c => c.id))) && pm.nodes === caseBank.length + OWN_PILLS.length && pm.own && pm.levelColours && pm.everyLevel && JSON.stringify(pm.legend) === JSON.stringify([...["Entry", "Beginner", "Intermediate", "Advanced"].filter(n => caseBank.some(c => c.level === n.toLowerCase())), "Every level"]), JSON.stringify(pm));
ok("the side menu's Practice groups carry the numbers and names of the practice map's branches", JSON.stringify(menu.practiceNumbers) === JSON.stringify(pm.heads), JSON.stringify({ menu: menu.practiceNumbers, map: pm.heads }));
await shot("34-practice-map");
// a case: a click opens its branch, a second one shows its checks by name only, and its own name then leads to the case
const caseSteps = async c => {
  const seen = [await mapOpen()];
  await mapPress(`[data-branch="${c.area}"]`); seen.push(await mapOpen());
  await mapPress(`[data-node="${c.id}"]`); seen.push(await mapOpen());
  // the text of an SVG has no space where a line breaks, so all spaces are left out of the comparison
  const bare = x => x.replace(/[\s`]+/g, ""), said = bare(await page.evaluate(() => document.querySelector(".main svg.buzan-map").textContent)), has = x => said.includes(bare(x));
  const checks = c.checks.every(k => has(k.short) && has(k.label)), given = c.checks.some(k => has(k.finding) || has(k.reading)) || c.causes.some(k => has(k.label));
  await mapPress(`[data-node="${c.id}"]`); await sleep(500);
  return { seen, checks, given, hash: await page.evaluate(() => location.hash) };
};
const stepsRight = (r, c) => JSON.stringify(r.seen) === JSON.stringify(["all", c.area, `${c.area}/${c.id}`]) && r.checks && !r.given && r.hash === "#/cases/" + c.id;
const caseWide = await caseSteps(caseBank[0]);
ok("on the practice map a click opens an area, the next one shows the checks of a case by name and gives nothing away, and the name of the case opens it", stepsRight(caseWide, caseBank[0]), JSON.stringify(caseWide));
await nav("#/practice", 900);
await mapPress('[data-node="cases-page"]'); await sleep(500);
ok("the pill under the centre of the practice map opens Incident cases, the list of every case", (await page.evaluate(() => location.hash)) === "#/cases" && await page.evaluate(n => document.querySelectorAll(".case-card").length === n, caseBank.length));
// narrower windows: where a map gets less than 772px it is drawn as one column that fits the width
await page.setViewport({ width: 700, height: 960 }); await nav("#/home", 400); await nav("#/cases", 900);
const narList = await page.evaluate(() => ({ cards: document.querySelectorAll(".case-card").length, map: document.querySelectorAll(".main .buzan-map").length }));
ok("in a narrow window Incident cases still lists every case, and has no map", narList.cards === caseBank.length && narList.map === 0, JSON.stringify(narList));
const tallMap = sel => page.evaluate(sel => { const s = document.querySelector(sel), w = s.closest(".buzan-wrap"), m = document.querySelector(".main"); const r = s.getBoundingClientRect(); const scale = r.width / s.viewBox.baseVal.width; const heads = [...s.querySelectorAll("[data-branch]")].map(g => Math.round(g.querySelector(".map-head rect").getBoundingClientRect().top)); const inside = [...s.querySelectorAll("[data-node]")].every(g => { const p = g.querySelector(".buzan-pill").getBBox(), t = g.querySelector("text").getBBox(); return t.x >= p.x && t.x + t.width <= p.x + p.width; }); return { layout: s.getAttribute("data-layout"), wide: Math.round(r.width), fits: r.width > 200 && r.right <= m.getBoundingClientRect().right + 1 && w.scrollWidth <= w.clientWidth + 1 && m.scrollWidth <= m.clientWidth + 1, scrolls: w.scrollWidth > w.clientWidth + 1, inOrder: heads.every((y, k) => k === 0 || y > heads[k - 1]), nodes: s.querySelectorAll("[data-node]").length, inside, minPill: Math.floor(Math.min(...[...s.querySelectorAll("[data-node] .buzan-pill")].map(p => p.getBoundingClientRect().height))), minText: Math.floor(10 * Math.min(...[...s.querySelectorAll("text")].map(t => Number(t.getAttribute("font-size")) * scale))) / 10, firstNode: s.querySelector("[data-node]").getAttribute("data-node"), legend: document.querySelector("#level-legend").getBoundingClientRect().width > 0, hint: !!document.querySelector(".buzan-hint") }; }, sel);
const column = (m, nodes) => m.layout === "tall" && m.inOrder && m.inside && m.nodes === nodes && m.minPill >= 24 && m.minText >= 11 && m.legend;
for (const width of [1000, 700]) {
  await page.setViewport({ width, height: 960 }); await nav("#/practice", 900);
  const tallPractice = await tallMap("#practice-map");
  ok(`in a window of ${width}px the practice map is drawn as one column that fits the width: every pill with its text inside it, the branches in number order, the page pill first for Tab, pills tall enough for a finger, text at 11px or more, the legend in place, no sideways scroll`, column(tallPractice, caseBank.length + OWN_PILLS.length) && tallPractice.fits && !tallPractice.hint && tallPractice.firstNode === "cases-page", JSON.stringify(tallPractice));
  await nav("#/toolbox", 900);
  const tallTool = await tallMap("#tool-map");
  ok(`in a window of ${width}px the tool map is drawn as one column as well, with every question`, column(tallTool, toolIds.length) && tallTool.fits && !tallTool.hint, JSON.stringify({ tallTool, want: toolIds.length }));
}
await nav("#/practice", 900);
const caseTall = await caseSteps(caseBank[1]);
ok("the one-column map opens an area, a case and the page of the case in the same steps", stepsRight(caseTall, caseBank[1]), JSON.stringify(caseTall));
// the smallest window the app gets: the page area beside the side menu is narrower than the map's floor, so the column scrolls sideways and says so
await page.setViewport({ width: 500, height: 800 }); await nav("#/practice", 900);
const tinyPractice = await tallMap("#practice-map");
ok("in a very narrow window the one-column map keeps readable text and finger-sized pills, scrolls sideways and says so", column(tinyPractice, caseBank.length + OWN_PILLS.length) && tinyPractice.scrolls && tinyPractice.hint, JSON.stringify(tinyPractice));
await mapPress(`[data-branch="${caseBank[0].area}"]`); await mapPress(`[data-node="${caseBank[0].id}"]`);
const tinyBar = await page.evaluate(() => { const w = document.querySelector(".buzan-wrap").getBoundingClientRect(); return [...document.querySelectorAll(".map-bar button")].map(b => ({ text: b.textContent, over: Math.round(b.getBoundingClientRect().right - w.right) })); });
ok("the buttons above an open case stay in view there", tinyBar.length === 3 && tinyBar.every(b => b.over <= 1), JSON.stringify(tinyBar));
await page.setViewport({ width: 1440, height: 960 }); await sleep(400);
// 1.11.0: the four maps are one drawing with other contents: the same size, the same controls, the same three steps
const MAP_PAGES = [["#/map", "mind-map", 20], ["#/toolbox", "tool-map", toolIds.length], ["#/practice", "practice-map", caseBank.length + OWN_PILLS.length - 1], ["#/notes", "notes-map", 20]];
const mapAsItOpens = (hash, id) => page.evaluate(async (hash, id) => {
  // the drawing in the first picture that has it, and a second later: nothing may grow while the page opens
  const look = () => { const v = document.getElementById(id); return v ? [v.getAttribute("viewBox"), v.querySelectorAll("text").length, Math.round(v.getBoundingClientRect().height), [...v.querySelectorAll("g")].map(g => g.getAttribute("opacity") || "").join("")].join(" ") : ""; };
  location.hash = hash;
  let first = ""; for (let i = 0; i < 300 && !first; i++) { await new Promise(r => requestAnimationFrame(r)); first = look(); }
  await new Promise(r => setTimeout(r, 1000));
  const v = document.getElementById(id), k = v.getScreenCTM().a;
  return { still: !!first && first === look(), size: [Math.round(v.getBoundingClientRect().width), Math.round(k * 1000)], text: Math.round(10 * k * Math.min(...[...v.querySelectorAll("[data-branch] [data-node] text")].map(t => Number(t.getAttribute("font-size"))))) / 10, open: v.getAttribute("data-open"), selects: document.querySelectorAll(".main select").length, modes: [...document.querySelectorAll(".map-mode .kit-seg-btn")].map(b => b.textContent).join(), legend: document.querySelector("#level-legend")?.textContent || "", levels: document.querySelectorAll("#level-legend .lv-chip").length, buzan: document.querySelector(".main").innerText.includes("Buzan") };
}, hash, id);
const fourMapChecks = async () => {
  const sizes = [], known = [];
  for (const [hash, id] of MAP_PAGES) {
    await nav("#/home", 300);
    const r = await mapAsItOpens(hash, id); sizes.push(r.size.join());
    ok(`${hash}: the full map stands there at once, with text of a readable size, "Color by" and the lesson levels, and without a zoom list`, r.still && r.open === "all" && r.text >= 14 && r.selects === 0 && r.modes === "Lesson level,What I know" && r.legend.startsWith("Lesson level:") && r.levels >= 3 && !r.buzan, JSON.stringify(r));
    const [branch, node] = await page.evaluate(() => { const b = document.querySelector(".main svg.buzan-map [data-branch]"); return [b.getAttribute("data-branch"), b.querySelector("[data-node]").getAttribute("data-node")]; });
    const seen = [], bar = () => page.evaluate(() => [...document.querySelectorAll(".map-bar button")].filter(b => Number(b.parentElement.style.opacity) > 0.9).length);
    const words = () => page.evaluate(() => [...document.querySelectorAll('.main svg.buzan-map [data-word][role="link"]')].filter(g => g.querySelectorAll("text").length >= 2).length);
    // the lines from the center into the branches: in an open branch one would run behind the buttons
    const arms = () => page.evaluate(() => [...document.querySelectorAll(".main svg.buzan-map [data-branch] > path")].filter(p => Number(p.getAttribute("opacity")) > 0.02).length), all = await arms();
    await mapPress(`[data-branch="${branch}"]`); seen.push([await mapOpen(), await bar(), await words() > 0, await arms()]);
    await mapPress(`[data-node="${node}"]`); seen.push([await mapOpen(), await bar() >= 3, await words() > 0, await arms()]);
    await clickText("Back to ", ".map-bar .map-ctl:nth-child(2) button"); await mapRests(); seen.push([await mapOpen(), await bar(), await words() > 0, await arms()]);
    await clickText("Back to full map"); await mapRests(); seen.push([await mapOpen(), await bar(), await words() > 0, await arms()]);
    ok(`${hash}: a click opens a branch, the next one explains each keyword of an item, and the buttons lead back step by step`, all >= 6 && JSON.stringify(seen) === JSON.stringify([[branch, 1, false, 0], [`${branch}/${node}`, true, true, 0], [branch, 1, false, 0], ["all", 0, false, all]]), JSON.stringify([all, seen]));
  }
  ok("the four maps have one width and one scale", new Set(sizes).size === 1, sizes.join(" | "));
  await clickText("What I know", ".kit-seg-btn");
  for (const [hash, id, pills] of MAP_PAGES) { await nav(hash, 900); known.push(await page.evaluate((id, pills) => ({ id, legend: document.querySelectorAll("#know-legend .know-chip").length, bars: document.querySelectorAll(`#${id} [data-know-bar]`).length, pills, levels: !!document.querySelector("#level-legend"), note: (document.querySelector(".know-note")?.textContent || "").length > 40 }), id, pills)); }
  ok("What I know, chosen on one map, holds for all four: the legend, a line that says what counts, and a bar on every pill that has questions", known.every(k => k.legend === 5 && !k.levels && k.note && k.bars > k.pills / 2 && k.bars <= k.pills) && known[0].bars === 20 && known[3].bars === 20, JSON.stringify(known));
  // the page is opened anew, and the questions come a moment later than the page
  const watch = await page.evaluateOnNewDocument(() => {
    const real = window.fetch; window.__seen = [];
    window.fetch = (...a) => (/questions/.test(String(a[0]?.url || a[0])) ? new Promise(r => setTimeout(r, 600)).then(() => real(...a)) : real(...a));
    const look = () => { const v = document.querySelector(".main svg.buzan-map"); if (v && getComputedStyle(v).visibility === "visible") window.__seen.push(`${Math.round(v.getBoundingClientRect().top)}px ${document.querySelector(".map-mode").textContent} ${document.querySelector(".know-note")?.textContent}`); requestAnimationFrame(look); };
    requestAnimationFrame(look);
  });
  const late = [];
  for (const [hash] of MAP_PAGES) { await nav(hash, 300); await page.reload({ waitUntil: "load" }); await sleep(2200); late.push([hash, ...await page.evaluate(() => [...new Set(window.__seen)])]); }
  await page.removeScriptToEvaluateOnNewDocument(watch.identifier);
  ok("with What I know a map waits for its questions, then stands there in its colors and its place, once and for all", late.every(x => x.length === 2 && x[1].includes("Not tried")), JSON.stringify(late).slice(0, 700));
  await nav("#/practice", 900);
  const [area, open] = await page.evaluate(() => [...document.querySelectorAll("#practice-map [data-branch]")].slice(2).map(b => [b.getAttribute("data-branch"), [...b.querySelectorAll("[data-node]")].filter(n => !n.textContent.includes("· solved")).map(n => n.getAttribute("data-node"))]).find(x => x[1].length));
  await mapPress(`[data-branch="${area}"]`); await mapPress(`[data-node="${open[0]}"]`);
  const gaps = await page.evaluate(() => { const b = document.querySelector("#btn-quiz-gaps"); return b && [b.textContent, b.disabled]; });
  ok("a case that is not solved keeps the quiz on its lessons back: their names would give the cause away", JSON.stringify(gaps) === JSON.stringify(["Quiz once solved", true]), JSON.stringify([open[0], gaps]));
  await clickText("Lesson level", ".kit-seg-btn");
};
await fourMapChecks();
// a step that does not run undisturbed: the reader scrolls, leaves in the middle, or holds a key down, or the computer stands
// still for a moment, so that one picture brings half the way. In a window of 1000px,
// because the page has the longest way to scroll where a map is one column.
const disturbedSteps = async (hash, name) => {
  await page.setViewport({ width: 1000, height: 860 }); await nav("#/home", 400); await nav(hash, 900);
  const ids = await page.evaluate(() => [...document.querySelectorAll(".main svg.buzan-map [data-branch]")].map(g => g.getAttribute("data-branch")));
  const third = `[data-branch="${ids[2]}"]`, seen = {};
  const start = () => page.evaluate(s => { const m = document.querySelector(".main"), g = document.querySelector(`.main svg.buzan-map ${s}`); m.scrollTop += g.getBoundingClientRect().top - m.getBoundingClientRect().top - 300; g.dispatchEvent(new MouseEvent("click", { bubbles: true })); }, third);
  const now = async () => [await mapOpen(), await page.evaluate(s => { const a = document.querySelector(".main").getBoundingClientRect(), p = document.querySelector(`.main svg.buzan-map ${s} .buzan-pill`).getBoundingClientRect(); return p.top >= a.top && p.bottom <= a.bottom; }, third)];
  await page.mouse.move(720, 600); await start(); await sleep(200); await page.mouse.wheel({ deltaY: 40 }); await mapRests(); await sleep(200); seen.scrolled = await now();
  await page.click("#top-search"); await page.keyboard.type(name); await sleep(300); await page.keyboard.press("Enter"); await sleep(100); await mapRests(); seen.searched = await mapOpen();
  await start(); await sleep(200); await nav("#/dates", 700); await page.goBack(); await sleep(900); seen.left = await now();
  const stall = async () => { await sleep(130); await page.evaluate(() => { const t = performance.now(); while (performance.now() - t < 900); }); await mapRests(); await sleep(200); };
  await nav("#/home", 300); await nav(hash, 900); await start(); await stall(); seen.stalled = [await now()]; await clickText("Back to full map"); await stall(); seen.stalled.push(await now());
  await nav("#/home", 300); await nav(hash, 900); await page.evaluate(b => document.querySelector(`.main svg.buzan-map [data-branch="${b}"]`).focus(), ids[0]);
  for (let i = 0; i < 70; i++) { await page.keyboard.down("Enter"); await sleep(33); }
  await page.keyboard.up("Enter"); await mapRests(); seen.held = [await mapOpen(), await page.evaluate(() => location.hash)];
  await page.setViewport({ width: 1440, height: 960 }); await sleep(400);
  return { pass: JSON.stringify(seen) === JSON.stringify({ scrolled: [ids[2], true], searched: "all", left: [ids[2], true], stalled: [[ids[2], true], ["all", true]], held: [ids[0], hash] }), seen: JSON.stringify(seen) };
};
for (const [hash, name] of [["#/map", "Mind map"], ["#/practice", "Practice map"]]) { const r = await disturbedSteps(hash, name); ok(`${hash}: an opening branch is in view although the reader scrolls or leaves meanwhile and comes back or the computer stands still for a moment, a key held down opens one step only, and the map's name in the search leads to the full map`, r.pass, r.seen); }
// 1.8.1: the page itself never scrolls, so a jump inside a page cannot push the top bar off screen
await nav("#/history", 1500);
const barAt = await page.evaluate(() => ({ top: Math.round(document.querySelector(".topbar").getBoundingClientRect().top), page: document.scrollingElement.scrollTop, tall: document.documentElement.scrollHeight - window.innerHeight, main: document.querySelector(".main").scrollTop }));
ok("opening the quiz history scrolls the page area only and leaves the top bar in place", barAt.top === 0 && barAt.page === 0 && barAt.tall <= 1 && barAt.main > 0, JSON.stringify(barAt));
// 1.8.1: Back returns to the view of a map that was left; the menu's entry of the map opens the full map
const backOnMap = async (hash, link) => {
  await nav(hash, 900);
  const first = await page.evaluate(() => document.querySelector(".main svg.buzan-map [data-branch]").getAttribute("data-branch")), menu = `.side-nav .side-map a[href="${hash}"]`, seen = {};
  await mapPress(`[data-branch="${first}"]`); seen.opened = await mapOpen();
  await nav(link, 900); await page.goBack(); await sleep(900); seen.viaBack = await mapOpen();
  await nav(link, 900); await page.click(menu); await sleep(900); seen.viaMenu = await mapOpen();
  await mapPress(`[data-branch="${first}"]`); seen.openedAgain = await mapOpen();
  await page.click(menu); await mapRests(); seen.viaMenuOnMap = await mapOpen();
  await nav("#/home", 700); await page.goBack(); await sleep(900); seen.backToFull = await mapOpen();
  await nav("#/home", 700); await nav("#/dates", 700); await page.goBack(); await sleep(300); await page.click(menu); await sleep(900); seen.menuAfterBack = await mapOpen();
  return { pass: JSON.stringify(Object.values(seen)) === JSON.stringify([first, first, "all", first, "all", "all", "all"]), seen: JSON.stringify(seen) };
};
for (const [hash, link] of [["#/map", "#/lesson/3"], ["#/practice", "#/quiz"]]) { const r = await backOnMap(hash, link); ok(`${hash}: Back returns to the view of the map that was left, on that visit only; the menu's entry opens the full map, also while the map is on screen and straight after a Back`, r.pass, r.seen); }
await nav("#/puns", 700);
const pun1 = await page.evaluate(() => document.querySelector("#pun-card blockquote").textContent);
await clickText("Another");
ok("the puns page shows one dry line and moves to another", pun1.length > 20 && (await page.evaluate(() => document.querySelector("#pun-card blockquote").textContent)) !== pun1 && (await page.evaluate(() => !!document.querySelector('.side-foot a[href="#/puns"]'))));
await shot("36-pki-puns");
await nav("#/home", 600);
await page.evaluate(() => document.querySelector("[data-tool-toggle]").click()); await sleep(300);
ok("a Toolbox group in the side menu opens to its questions", await page.evaluate(() => document.querySelectorAll(".side-tgroup .side-item.tool").length >= 2));
await shot("37-side-menu-toolbox-group");
await page.evaluate(() => document.querySelector("[data-tool-toggle]").click()); await sleep(200);
// from a fresh start: a folded map opens by itself when the page on screen is inside it, and the menu scrolls to the current entry
await page.reload({ waitUntil: "networkidle0" }); await sleep(1500);
const foldedPractice = !(await openMaps()).includes("practice");
await nav("#/missed", 700);
ok("a folded map opens for a page inside it, and that entry is marked as the current page", foldedPractice && await page.evaluate(() => document.querySelector("#side-practice-toggle").getAttribute("aria-expanded") === "true" && document.querySelector('.side-nav a[href="#/missed"]')?.getAttribute("aria-current") === "page" && document.querySelectorAll('.side [aria-current="page"]').length === 1));
await nav("#/home", 600);
ok("the map that opened by itself is folded again once the reader has left the pages inside it", !(await openMaps()).includes("practice"), JSON.stringify(await openMaps()));
await unfoldMaps();
await nav("#/toolbox/" + toolIds.filter(id => id !== "decode" && id !== "read").pop(), 800);
ok("the side menu scrolls its current entry into view", await page.evaluate(() => { const a = document.querySelector(".side-nav .side-item.on"), n = document.querySelector(".side-nav"); if (!a || !n) return false; const r = a.getBoundingClientRect(), b = n.getBoundingClientRect(); return n.scrollTop > 0 && r.top >= b.top - 1 && r.bottom <= b.bottom + 1; }));
await nav("#/home", 600);
await page.click("#nav-glossary"); await sleep(1500);
ok("the Glossary entry under Lessons opens lesson 20 (the glossary) with the new terms", (await page.evaluate(() => location.hash)) === "#/lesson/20" && (await page.evaluate(() => document.querySelector(".main h1")?.textContent || "")).startsWith("CS 20 · Acronym glossary") && await hasText("Hardware Security Module") && await hasText("EJBCA") && await hasText("Turducken"));
await shot("09-glossary");
await nav("#/home", 1500);
const path = await page.evaluate(() => { const h = [...document.querySelectorAll(".main h2, .main h3")].find(x => /Study path/.test(x.textContent)); h?.scrollIntoView(); return [...document.querySelectorAll(".main .path-link .path-num")].map(x => x.textContent.trim()).filter(Boolean).map(Number); });
ok("home study path lists the 20 study lessons in study order", JSON.stringify(path) === JSON.stringify([3, 1, 4, 5, 2, 6, 7, 15, 11, 12, 13, 9, 10, 16, 17, 8, 14, 18, 19, 21]), path.join(" | "));
const homeTiles = await page.evaluate(() => ({ beyond: [...document.querySelectorAll("#beyond .tile-label")].map(x => x.textContent), buttons: [...document.querySelectorAll(".main button")].map(b => b.textContent.trim()) }));
ok("home: Beyond the lessons lists its tiles in the order of the side menu, and the buttons name the pages they open", JSON.stringify(homeTiles.beyond) === JSON.stringify(["Toolbox", "Decode a certificate", "Incident cases", "Next key date"]) && ["Open the Tool map", "Quiz history"].every(b => homeTiles.buttons.includes(b)) && !homeTiles.buttons.includes("History"), JSON.stringify(homeTiles.beyond));
// Home's sections in order, each lesson named once, and the cards in full rows at three window widths
async function homeAt(width) {
  await page.setViewport({ width, height: 960 }); await sleep(400);
  return page.evaluate(() => {
    const main = document.querySelector(".main"), rect = e => e.getBoundingClientRect(), near = (a, b) => Math.abs(a - b) <= 1;
    const rows = grid => { const m = new Map(); for (const c of grid.children) { const k = Math.round(rect(c).top); m.set(k, [...(m.get(k) || []), rect(c)]); } return [...m.values()]; };
    const grids = [...main.querySelectorAll(".home-cards")].map(g => ({ inRow: rows(g).map(r => r.length), full: rows(g).every(r => near(r[0].left, rect(g).left) && near(r[r.length - 1].right, rect(g).right)), even: rows(g).every(r => r.every(c => near(c.height, r[0].height))) }));
    const past = [...main.querySelectorAll(".home-card")].flatMap(c => { const edge = rect(c).right - parseFloat(getComputedStyle(c).paddingRight); return [...c.querySelectorAll("*")].filter(e => rect(e).right > edge + 1).map(e => e.textContent.trim()); });
    return { heads: [...main.querySelectorAll("h2")].map(h => h.textContent.trim()), lessons: [...main.querySelectorAll('a[href^="#/lesson/"]')].map(a => Number(a.getAttribute("href").slice(9))), folds: main.querySelectorAll(".kit-sec-toggle").length, grids, past };
  });
}
async function homeChecks() {
  const wide = await homeAt(1440), mid = await homeAt(1000), narrow = await homeAt(700);
  await page.setViewport({ width: 1440, height: 960 }); await sleep(300);
  ok("home: your practice, the study path, the pages beyond the lessons, then the Notes", JSON.stringify(wide.heads) === JSON.stringify(["Your practice", "Study path: eight stages", "Beyond the lessons", "Research notes"]), JSON.stringify(wide.heads));
  ok("home names each lesson once: the glossary above the cards, the study lessons in them, and no second list", wide.lessons.length === 21 && new Set(wide.lessons).size === 21 && wide.lessons[0] === 20 && wide.folds === 0, JSON.stringify([wide.lessons, wide.folds]));
  ok("home: the stages and Review stand three in a row in a wide window", JSON.stringify(wide.grids.map(g => g.inRow)) === JSON.stringify([[3], [3, 3, 3], [4]]), JSON.stringify(wide.grids));
  ok("home: at three widths every row of cards is full, its cards are equally high and nothing sticks out of a card", [wide, mid, narrow].every(h => h.grids.length === 3 && h.grids.every(g => g.full && g.even) && h.past.length === 0), JSON.stringify([wide, mid, narrow].map(h => [h.grids, h.past])));
}
await homeChecks();
// search knows the pages that have no entry of their own in the side menu
await page.focus("#side-search"); await page.keyboard.type("history"); await sleep(300);
ok("search finds Quiz history as a page", await page.evaluate(() => [...document.querySelectorAll(".search-opt .search-title")].some(x => x.textContent === "Quiz history")));
await page.keyboard.press("Escape"); await page.keyboard.press("Escape"); await sleep(150);
await sleep(600); await shot("10-home-path");

// ---------------- the search in the top bar, and the marked words that show their meaning
const topSearchChecks = async () => {
  await nav("#/lesson/3", 700);
  const at = await page.evaluate(() => { const box = i => document.getElementById(i).getBoundingClientRect(); return [Math.round(box("top-search").right), Math.round(box("btn-theme").left)]; });
  await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press("/"); await page.keyboard.type("ocsp"); await sleep(300);
  const st = await page.evaluate(() => ({ on: document.activeElement.id, typed: document.activeElement.value, top: document.querySelectorAll("#top-search-list [role=option]").length, side: document.querySelectorAll("#side-search-list [role=option]").length }));
  await page.keyboard.press("Enter"); await sleep(700);
  const hash = await page.evaluate(() => location.hash);
  ok("the search in the top bar stands left of the theme button, the / key goes to it, and Enter opens the first answer", at[0] <= at[1] && st.on === "top-search" && st.typed === "ocsp" && st.top > 2 && st.side === 0 && hash !== "#/lesson/3", JSON.stringify([at, st, hash]));
  // Safari gives a button no focus. If the press took it from the box, the button would be gone before the click.
  const kept = await page.evaluate(() => { const e = new MouseEvent("mousedown", { bubbles: true, cancelable: true }); document.querySelector(".search-close").dispatchEvent(e); return e.defaultPrevented; });
  ok("a press on the Close button of the phone's search box leaves the focus in the box", kept);
};
const wordCard = () => page.evaluate(() => {
  const c = document.querySelectorAll(".word-card"), w = document.querySelector('.word[aria-expanded="true"]'), lines = w ? [...w.getClientRects()] : [];
  if (!c.length || !lines.length) return { cards: c.length };
  return { cards: c.length, name: c[0].querySelector("b").textContent, mean: c[0].children[1].textContent, gap: Math.round(c[0].getBoundingClientRect().top - lines[lines.length - 1].bottom), link: c[0].querySelector("a")?.getAttribute("href") || "" };
});
const wordChecks = async () => {
  const marks = async hash => { await nav(hash, 900); return page.evaluate(() => [...document.querySelectorAll(".main .word")].map(w => w.getAttribute("data-word"))); };
  const on = [await marks("#/lesson/12"), await marks("#/lesson/31"), await marks("#/dates")], off = [await marks("#/lesson/20"), await marks("#/notes/words"), await marks("#/quiz")];
  ok("the words of the glossary are marked in the lessons and on Key dates, and not in the glossary, the list of words or the quiz", on[0].includes("OCSP") && on[1].includes("Cipher") && on[2].includes("CNSA 2.0") && off.every(x => x.length === 0), JSON.stringify([...on, ...off].map(x => x.length)));
  const word = '.main .word[data-word="OCSP"]';
  await nav("#/lesson/12", 900);
  await page.click(word); await sleep(250); const open = await wordCard();
  await page.click(word); await sleep(250); const shut = await wordCard();
  ok("a click on a marked word opens its meaning under the word, and a second click closes it", open.cards === 1 && open.name === "OCSP" && open.gap > 0 && open.gap < 20 && shut.cards === 0, JSON.stringify([open, shut]));
  await page.click(word); await page.keyboard.press("Escape"); await sleep(150); const escaped = await wordCard();
  await page.click(word); await page.click(".main h1"); await sleep(150); const away = await wordCard();
  ok("Escape closes the meaning, and so does a click elsewhere", escaped.cards === 0 && away.cards === 0, JSON.stringify([escaped, away]));
  await page.click(word); await page.click(".word-card a"); await sleep(900);
  const there = await page.evaluate(m => ({ hash: location.hash, box: document.querySelector(".main input").value, same: document.querySelector(".main").innerText.includes(m), cards: document.querySelectorAll(".word-card").length }), open.mean);
  await page.goBack(); await sleep(900);
  ok("the link on the card opens the glossary at that entry, which says the same, and Back returns to the lesson", there.hash === open.link && there.box === "OCSP" && there.same && there.cards === 0 && (await page.evaluate(() => location.hash)).startsWith("#/lesson/12"), JSON.stringify(there));
  await nav("#/lesson/31", 900); await page.click('.main .word[data-word="Cipher"]'); await sleep(250); const own = await wordCard();
  await nav("#/notes/words", 900); const listed = await page.evaluate(m => document.querySelector(".main").innerText.includes(m), own.mean);
  ok("in a Notes lesson the meaning is the one on Words to know, and the card has no link", own.name === "Cipher" && own.link === "" && listed, JSON.stringify([own, listed]));
};
/** Drawings that go on by themselves: those of lessons 1 to 21 have no marked words in their captions, and those of the
    Notes lessons wait while a card is open. */
const wordWaitChecks = async () => {
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "no-preference" }]);
  await nav("#/lesson/19", 900);
  await page.evaluate(() => [...document.querySelectorAll(".main button")].find(b => b.textContent.trim() === "Expand all").click()); await sleep(600);
  const hidden = await page.evaluate(() => [document.querySelectorAll(".main .word").length, document.querySelectorAll('.main [aria-hidden="true"] .word, .main [aria-hidden="false"] .word').length]);
  ok("a caption that changes by itself in lessons 1 to 21 has no marked words", hidden[0] > 20 && hidden[1] === 0, JSON.stringify(hidden));
  await nav("#/lesson/24", 900);
  const caption = await page.evaluateHandle(() => [...document.querySelectorAll(".main .kit-section")].find(s => s.querySelector("h2")?.textContent.startsWith("Could anyone do better")).querySelector('[aria-hidden="false"]').parentElement);
  const text = () => caption.evaluate(c => c.querySelector('[aria-hidden="false"]').textContent);
  await caption.evaluate(c => c.scrollIntoView({ block: "end" })); await sleep(400);
  const before = await text();
  await caption.evaluate(c => c.querySelector('[aria-hidden="false"] .word').click()); await sleep(7000);
  const during = await text(), card = await wordCard();
  await caption.evaluate(c => { const w = c.querySelector('[aria-hidden="false"] .word'); w.click(); w.blur(); }); await sleep(7000);
  const after = await text();
  await page.emulateMediaFeatures([]);
  ok("a drawing of a Notes lesson waits while a card is open in its caption, and goes on after it", during === before && card.cards === 1 && after !== before, JSON.stringify([before, during, after].map(x => x.slice(0, 30))));
};
await topSearchChecks();
await wordChecks();
await wordWaitChecks();

// deep link to a nested fold (same fold title exists in several sections of lesson 12)
await nav("#/lesson/1?s=macs-and-hmac&f=how-it-works,technical-detail", 2000);
const deep = await page.evaluate(() => {
  const want = document.querySelector('[data-fold="macs-and-hmac/how-it-works/technical-detail"] > [aria-expanded]');
  const other = document.querySelector('[data-fold="hashes-fingerprints-for-data/how-it-works"] > [aria-expanded]');
  return { open: want?.getAttribute("aria-expanded"), other: other?.getAttribute("aria-expanded") };
});
ok("deep link opens exactly the target fold chain", deep.open === "true" && deep.other === "false", JSON.stringify(deep));
await shot("04-deep-link-lesson01-hmac");

// ---------------- mind map: open a stage, then a lesson, then the lesson's page
const svgHas = (...words) => page.evaluate(ws => { const s = [...document.querySelectorAll(".main svg")].map(x => x.textContent || "").join(" "); return ws.every(w => s.includes(w)); }, words);
const clickG = async re => { const hit = await page.evaluate(src => { const r = new RegExp(src), g = [...document.querySelectorAll(".main svg .buzan-node")].find(x => r.test((x.textContent || "").trim())); if (!g) return false; g.dispatchEvent(new MouseEvent("click", { bubbles: true })); return true; }, re); if (hit) await mapRests(); return hit; };
await nav("#/map", 1200); await shot("05-mindmap");
await mapPress("[data-branch]"); await shot("06-mindmap-zoomed");
ok("mind map: the first branch is stage 1 and shows its two lessons with their keywords", await svgHas("CS 3 · Keys, CAs and trust", "CS 1 · Crypto basics", "Forward secrecy", "Trust stores"));
ok("mind map: a lesson in the stage view can be clicked", await clickG("^CS 1 · Crypto basics")); await shot("06b-mindmap-lesson");
ok("mind map: the lesson view explains each keyword", await svgHas("Forward secrecy", "A stolen long-term key can't decrypt past sessions."));
await clickText("Open CS 1 lesson");
await sleep(800);
ok("mind map branch opens its lesson", (await page.evaluate(() => location.hash)).startsWith("#/lesson/1"));
// HSM branch on the mind map, linked to lesson 9
await nav("#/map", 1200);
const hsmBranch = await clickG("^5Where keys live.*HSMs");
ok("mind map has an HSM branch (stage 5) that lists the HSM keywords", hsmBranch && await svgHas("CS 9 · HSMs", "Key ceremony", "CS 10 · Java crypto"));
await shot("07-mindmap-hsm-branch");
ok("mind map: the HSM lesson can be opened from its stage", await clickG("^CS 9 · HSMs"));
ok("mind map: a keyword in the lesson view opens the lesson at its own section", await clickG("^Key ceremony"));
await sleep(900);
ok("the keyword link names the section", (await page.evaluate(() => location.hash)) === "#/lesson/9?s=protecting-ca-keys-offline-roots-and-key-ceremonies", await page.evaluate(() => location.hash));
await nav("#/map", 1200); await clickG("HSMs"); await clickG("^CS 9 · HSMs");
ok("mind map: a keyword that sits inside a fold can be clicked", await clickG("^TPM / smart card"));
await sleep(900);
ok("the keyword link names the section and the fold to open", (await page.evaluate(() => location.hash)) === "#/lesson/9?s=what-an-hsm-is-and-how-it-differs-from-a-tpm-or-smart-card&f=hsm-tpm-smart-card-and-software-key-file-compared", await page.evaluate(() => location.hash));
await nav("#/map", 1200); await clickG("HSMs"); await clickG("^CS 9 · HSMs");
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
    await page.evaluate(i => { document.querySelector(`.qcard .chain-node[data-link="${i}"]`).dispatchEvent(new MouseEvent("click", { bubbles: true })); }, idx);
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
const histRows = await page.evaluate(() => document.querySelectorAll("#quiz-history .hist-row").length);
const savedCount = ((await (await fetch(BASE + "api/attempts")).json()).attempts || []).length;
const histHead = () => page.evaluate(() => { const b = document.querySelector("#quiz-history .kit-sec-toggle"); return { text: (b?.textContent || "").trim(), open: b?.getAttribute("aria-expanded") }; });
const hh = await histHead();
ok("the quiz history is a section of About and settings, open at #/history, with the count in its heading and every saved attempt listed", (await page.evaluate(() => document.querySelector(".main h1").textContent === "About and settings")) && hh.open === "true" && hh.text === `Quiz history · ${savedCount} attempts` && histRows === savedCount && savedCount === quizzesSaved, `${histRows} rows, ${savedCount} saved, ${quizzesSaved} quizzes finished, "${hh.text}"`);
await shot("30-history");
const attempts = await (await fetch(BASE + "api/attempts")).json();
const firstId = (attempts.attempts || attempts)[0]?.id;
await page.evaluate(() => document.querySelector("#quiz-history a.hist-row")?.click());
await sleep(1200);
ok("the newest row of the quiz history opens that attempt", (await page.evaluate(() => location.hash)) === `#/history/${firstId}`);
ok("history detail shows per-question results", await hasText("Retake"));
await clickText("← Quiz history"); await sleep(900);
ok("the attempt page leads back to the quiz history", (await page.evaluate(() => location.hash)) === "#/history" && (await histHead()).open === "true");
await nav(`#/history/${firstId}`, 1200);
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

// ---------------- 1.9.0: links between lessons and Back, the reader's place, Expand all, the chain by keyboard, a quiz that survives leaving
// One page script, so that a slip in it shows as failed checks below and does not stop the run. Nothing is saved:
// the quiz is left unfinished.
{
  let r190 = {};
  try {
    r190 = await page.evaluate(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const main = () => document.querySelector(".main");
      const btn = (t, sel = ".main button") => [...document.querySelectorAll(sel)].find(b => b.textContent.trim().startsWith(t));
      const out = {};
      // a link between lessons still carries the old page address
      location.hash = "#/lesson/5"; await sleep(900);
      const cards = [...document.querySelectorAll(".main a.kit-linkcard")].filter(a => (a.getAttribute("href") || "").startsWith("#/page/"));
      out.oldLinks = cards.length;
      if (cards.length) { cards[0].click(); await sleep(900); }
      out.linkLands = location.hash;
      history.back(); await sleep(900);
      out.backFromLink = location.hash;
      // the reader's place: two folds open and the page scrolled, then away by the menu and Back
      location.hash = "#/lesson/12"; await sleep(900);
      const heads = [...document.querySelectorAll('.main .kit-fold > [role="button"]')];
      if (heads[0]) heads[0].click();
      if (heads[2]) heads[2].click();
      await sleep(300);
      out.openBefore = [...document.querySelectorAll('.main .kit-fold[data-open="true"]')].map(f => f.getAttribute("data-fold")).join("|");
      out.wantY = Math.max(0, Math.min(1400, main().scrollHeight - main().clientHeight - 40));
      main().scrollTop = out.wantY; await sleep(500);
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(900);
      out.focusAfterMenu = document.activeElement === main();
      history.back(); await sleep(1100);
      out.backY = main().scrollTop;
      out.openAfter = [...document.querySelectorAll('.main .kit-fold[data-open="true"]')].map(f => f.getAttribute("data-fold")).join("|");
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(700);
      location.hash = "#/lesson/12"; await sleep(900);
      out.freshY = main().scrollTop;
      out.freshOpen = document.querySelectorAll('.main .kit-fold[data-open="true"]').length;
      // Expand all after Collapse all opens every level at one press
      location.hash = "#/lesson/9"; await sleep(1200);
      const folds = () => ({ open: document.querySelectorAll('.main .kit-fold[data-open="true"]').length, all: document.querySelectorAll(".main .kit-fold").length });
      btn("Expand all", ".lesson-bar button").click(); await sleep(600); out.expand1 = folds();
      btn("Collapse all", ".lesson-bar button").click(); await sleep(600); out.collapse = folds();
      btn("Expand all", ".lesson-bar button").click(); await sleep(600); out.expand2 = folds();
      // a quiz of "Find the broken link" questions, answered from the keyboard
      // started from the setup page of one lesson (lesson 15 has three such questions), so that "Leave quiz" has a
      // page to return to that is not the plain setup page
      location.hash = "#/quiz?topic=15"; await sleep(900);
      const fmt = [...document.querySelectorAll(".main select")].find(s => [...s.options].some(o => o.value === "chain"));
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(fmt, "chain");
      fmt.dispatchEvent(new Event("change", { bubbles: true })); await sleep(300);
      btn("Start").click(); await sleep(1200);
      const nodes = () => [...document.querySelectorAll(".qcard .chain-node")];
      out.chainStops = nodes().length > 1 && nodes().every(g => g.getAttribute("tabindex") === "0");
      nodes()[1].focus();
      out.chainFocus = document.activeElement === nodes()[1];
      nodes()[1].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); await sleep(300);
      out.chainPicked = nodes().map(g => g.getAttribute("aria-pressed")).join(",");
      out.chainPickedOne = nodes()[1].getAttribute("aria-pressed") === "true" && nodes().filter(g => g.getAttribute("aria-pressed") === "true").length === 1;
      btn("Check answer").click(); await sleep(500);
      out.progress = document.querySelector(".quiz-top span").textContent;
      // away by the menu and Back: the same question, still checked
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(900);
      history.back(); await sleep(1100);
      out.resumedAt = location.hash;
      out.resumedProgress = (document.querySelector(".quiz-top span") || { textContent: "" }).textContent;
      out.resumedChecked = !!document.querySelector(".qcard .feedback");
      out.resumedPicked = nodes().map(g => g.getAttribute("aria-pressed")).join(",");
      // Leave quiz goes back to the page the quiz was started from, and the dialog opens on Cancel
      btn("Leave quiz").click(); await sleep(500);
      out.leaveFocus = (document.activeElement && document.activeElement.textContent) || "";
      const leave = [...document.querySelectorAll(".modal button")].find(b => /Leave without saving/.test(b.textContent));
      if (leave) leave.click();
      await sleep(1100);
      out.afterLeave = location.hash;
      // the address of a quiz with no quiz in memory shows the setup page under its own address
      location.hash = "#/quiz/run"; await sleep(900);
      out.noRun = location.hash;
      return out;
    });
  } catch (e) { r190 = { failed: String(e) }; }
  const j190 = JSON.stringify(r190);
  ok("a link between lessons lands on the lesson, and Back returns to the lesson it came from", r190.oldLinks > 0 && /^#\/lesson\/\d+$/.test(r190.linkLands || "") && r190.linkLands !== "#/lesson/5" && r190.backFromLink === "#/lesson/5", j190);
  ok("after a menu choice the keyboard is in the page area", r190.focusAfterMenu === true, j190);
  ok("Back returns to the reader's place: the same folds open and the same scroll position", !!r190.openBefore && r190.openAfter === r190.openBefore && Math.abs(r190.backY - r190.wantY) <= 2, j190);
  ok("a new visit to the same lesson starts at the top with its folds shut", r190.freshY === 0 && r190.freshOpen === 0, j190);
  ok("Expand all opens every fold at one press, also after Collapse all", !!r190.expand1 && r190.expand1.all > 20 && r190.expand1.open === r190.expand1.all && r190.collapse.open === 0 && r190.expand2.open === r190.expand2.all && r190.expand2.all === r190.expand1.all, j190);
  ok("the certificates of a broken-link question take the keyboard: Tab reaches each one and Enter picks it", r190.chainStops === true && r190.chainFocus === true && r190.chainPickedOne === true, j190);
  ok("a quiz left by the menu comes back with Back at the same question, still checked", r190.resumedAt === "#/quiz/run" && !!r190.progress && r190.resumedProgress === r190.progress && r190.resumedChecked === true && r190.resumedPicked === r190.chainPicked, j190);
  ok("Leave quiz opens its question on Cancel and returns to the page the quiz was started from", r190.leaveFocus === "Cancel" && r190.afterLeave === "#/quiz?topic=15", j190);
  ok("the quiz address with no quiz in memory shows the setup page under its own address", r190.noRun === "#/quiz", j190);
}

// ---------------- 1.9.0, after its second review: two Backs together, a page per history entry, the lesson map panel and the glossary's filter as part of the place
// A page script of its own, so a slip in it leaves the checks above alone.
{
  let r190b = {};
  try {
    r190b = await page.evaluate(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const main = () => document.querySelector(".main");
      const openFolds = () => [...document.querySelectorAll('.main .kit-fold[data-open="true"]')].map(f => f.getAttribute("data-fold")).join("|");
      const typeIn = (el, text) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, text); el.dispatchEvent(new Event("input", { bubbles: true })); };
      const out = {};
      // two Backs sent together still end on the reader's place
      location.hash = "#/lesson/12"; await sleep(900);
      const heads = [...document.querySelectorAll('.main .kit-fold > [role="button"]')];
      if (heads[0]) heads[0].click();
      await sleep(300);
      out.openBefore = openFolds();
      out.wantY = Math.max(0, Math.min(1000, main().scrollHeight - main().clientHeight - 40));
      main().scrollTop = out.wantY; await sleep(500);
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(900);
      location.hash = "#/lesson/3"; await sleep(900);
      // Keep the page busy for a moment, so that both steps reach it before the first hashchange is sent: the
      // order the fault showed in.
      history.back(); history.back(); { const until = performance.now() + 400; while (performance.now() < until) {} } await sleep(1500);
      out.twoBacksAt = location.hash;
      out.twoBacksY = main().scrollTop;
      out.twoBacksOpen = openFolds();
      // Key dates keeps what was chosen with each visit, also between two visits to the page
      location.hash = "#/dates"; await sleep(900);
      const ringed = () => { const d = document.querySelector('.dates-dotg[aria-pressed="true"]'); return d ? d.getAttribute("data-date") : ""; };
      const dots = [...document.querySelectorAll(".dates-dotg")];
      const mine = dots.find(d => d.getAttribute("aria-pressed") !== "true");
      mine.dispatchEvent(new MouseEvent("click", { bubbles: true })); await sleep(300);
      out.datePicked = ringed();
      const other = dots.map(d => d.getAttribute("data-date")).find(id => id !== out.datePicked);
      location.hash = "#/dates?d=" + other; await sleep(900);
      out.dateLinked = ringed() === other;
      history.back(); await sleep(900);
      out.dateBack = ringed();
      // the lesson map panel is part of the reader's place
      location.hash = "#/lesson/5"; await sleep(900);
      document.getElementById("lesson-map-toggle").click(); await sleep(500);
      main().scrollTop = 1200; await sleep(500);
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(900);
      history.back(); await sleep(1100);
      out.panelBack = !!document.getElementById("lesson-map");
      out.panelY = main().scrollTop;
      // the glossary's own filter is part of the reader's place
      location.hash = "#/lesson/20"; await sleep(900);
      const count = () => [...document.querySelectorAll(".main p, .main div")].map(e => e.textContent).find(t => /^\d+ of \d+ entries$/.test(t)) || "";
      typeIn([...document.querySelectorAll(".main input")].find(i => /OCSP/.test(i.placeholder || "")), "ocsp"); await sleep(600);
      out.glossFiltered = count();
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(900);
      history.back(); await sleep(1100);
      out.glossBack = count();
      // the search lists a lesson first when it is asked for by its number
      const box = document.getElementById("side-search");
      typeIn(box, "lesson 3"); await sleep(300);
      out.searchFirst = (document.querySelector("#side-search-opt-0 .search-detail") || { textContent: "" }).textContent;
      typeIn(box, ""); await sleep(200);
      // an old address that leads nowhere is named Not found, and a broken escape does not break the page
      location.hash = "#/page/nope"; await sleep(700);
      out.unknownOld = document.querySelector(".topbar-here").textContent;
      location.hash = "#/lesson/%E0%A4%A"; await sleep(700);
      out.brokenEscape = (document.querySelector(".main h1") || { textContent: "" }).textContent;
      location.hash = "#/home"; await sleep(700);
      return out;
    });
  } catch (e) { r190b = { failed: String(e) }; }
  const j190b = JSON.stringify(r190b);
  const filtered = /^(\d+) of (\d+) entries$/.exec(r190b.glossFiltered || "");
  ok("two Backs sent together end on the reader's place", r190b.twoBacksAt === "#/lesson/12" && !!r190b.openBefore && r190b.twoBacksOpen === r190b.openBefore && Math.abs(r190b.twoBacksY - r190b.wantY) <= 2, j190b);
  ok("Key dates shows each visit's own date: a link starts with its date, and Back returns to the date picked before", !!r190b.datePicked && r190b.dateLinked === true && r190b.dateBack === r190b.datePicked, j190b);
  ok("Back draws a lesson with its lesson map panel, at the same scroll position", r190b.panelBack === true && Math.abs(r190b.panelY - 1200) <= 2, j190b);
  ok("Back returns to the glossary as it was filtered", !!filtered && Number(filtered[1]) < Number(filtered[2]) && r190b.glossBack === r190b.glossFiltered, j190b);
  ok("the search lists a lesson first when it is asked for by its number", /^Lesson 3 ·/.test(r190b.searchFirst || ""), j190b);
  ok("an unknown old address is named Not found, and a broken escape in an address shows a page", r190b.unknownOld === "Not found" && r190b.brokenEscape === "Lesson not found", j190b);

  // The same version, after the fixes were tested again: one address for Home, the reader's place alone says what
  // is open after Back, and another visit to the page on screen starts at its top.
  let r190c = {};
  try {
    r190c = await page.evaluate(async () => {
      const sleep = ms => new Promise(r => setTimeout(r, ms));
      const main = () => document.querySelector(".main");
      const out = {};
      // Home has one address: an empty one becomes #/home on the same entry, and the menu's Home entry adds no step
      location.hash = "#/dates"; await sleep(900);
      location.hash = ""; await sleep(900);
      out.homeAt = location.hash;
      // the number of the history entry, not history.length: a browser stops counting entries at a limit
      const homeEntry = history.state && history.state.cslh;
      document.querySelector('.side-nav a[href="#/home"]').click(); await sleep(500);
      out.homeSameEntry = !!homeEntry && (history.state && history.state.cslh) === homeEntry;
      // a section that starts open stays shut after Back when the reader had shut it
      location.hash = "#/history"; await sleep(1200);
      const theHistory = () => document.querySelector("#quiz-history .kit-sec-toggle");
      out.sectionStarts = theHistory().getAttribute("aria-expanded");
      theHistory().click(); await sleep(500);
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(900);
      history.back(); await sleep(1100);
      out.sectionBack = theHistory().getAttribute("aria-expanded");
      // ... and so does the glossary entry that the address opened
      location.hash = "#/lesson/20?s=search-the-glossary&g=OCSP"; await sleep(1200);
      const entry = () => [...document.querySelectorAll('.main [role="button"][aria-expanded]')].find(b => b.children[1] && b.children[1].textContent === "OCSP");
      out.entryStarts = entry() ? entry().getAttribute("aria-expanded") : "none";
      if (entry()) entry().click();
      await sleep(500);
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(900);
      history.back(); await sleep(1100);
      out.entryBack = entry() ? entry().getAttribute("aria-expanded") : "none";
      // another visit to the page on screen (the menu entry, from an address with a date in it) starts at the top
      location.hash = "#/dates"; await sleep(900);
      const some = document.querySelector(".dates-dotg").getAttribute("data-date");
      location.hash = "#/dates?d=" + some; await sleep(900);
      out.sameFrom = Math.max(0, Math.min(300, main().scrollHeight - main().clientHeight));
      main().scrollTop = out.sameFrom; await sleep(500);
      document.querySelector('.side-foot a[href="#/dates"]').click(); await sleep(900);
      out.sameAt = location.hash;
      out.sameY = main().scrollTop;
      // an address the app does not have is named Not found (before: drawn as Home)
      location.hash = "#/nosuchpage"; await sleep(700);
      out.unknownFirst = document.querySelector(".topbar-here").textContent + " / " + (document.querySelector(".main h1") || { textContent: "" }).textContent;
      location.hash = "#/home"; await sleep(700);
      return out;
    });
  } catch (e) { r190c = { failed: String(e) }; }
  const j190c = JSON.stringify(r190c);
  ok("Home has one address: an empty address becomes #/home, and the menu's Home entry stays on the same history entry", r190c.homeAt === "#/home" && r190c.homeSameEntry === true, j190c);
  ok("a section that starts open stays shut after Back when the reader had shut it", r190c.sectionStarts === "true" && r190c.sectionBack === "false", j190c);
  ok("a glossary entry that the address opened stays shut after Back when the reader had shut it", r190c.entryStarts === "true" && r190c.entryBack === "false", j190c);
  ok("another visit to the page on screen starts at its top", r190c.sameAt === "#/dates" && r190c.sameFrom > 0 && r190c.sameY === 0, j190c);
  ok("an address the app does not have is named Not found", r190c.unknownFirst === "Not found / Not found", j190c);

  // Found on a phone: a piece of code longer than its line stuck out past the edge, and so did a long word in the
  // caption under an animation, so lesson 10 could be pushed sideways. In a window this narrow the page area
  // beside the side menu is as narrow as a small phone.
  // a test certificate with example names and a Microsoft version-2 template id (no key belongs to it)
  const templateCert = "MIIB8TCCAZegAwIBAgIUK9cTFNL7AxsAjbHPIwm3/xG1cZkwCgYIKoZIzj0EAwIwOzEVMBMGA1UECgwMRXhhbXBsZSBDb3JwMSIwIAYDVQQDDBlFeGFtcGxlIENvcnAgSXNzdWluZyBDQSAxMB4XDTI2MTEwMTEyMDAwMFoXDTI3MTEwMTEyMDAwMFowIDEeMBwGA1UEAwwVZGMwMS5jb3JwLmV4YW1wbGUuY29tMFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEgE06x2/XeohYVECHyFs2h1lGqgZpS/b02hH/nRUG9qG+vMs+0CqsNrEvYp01QZ5Jgpmzeind9oj2YznritgTr6OBkzCBkDAgBgNVHREEGTAXghVkYzAxLmNvcnAuZXhhbXBsZS5jb20wHQYDVR0lBBYwFAYIKwYBBQUHAwEGCCsGAQUFBwMCMA4GA1UdDwEB/wQEAwIHgDA9BgkrBgEEAYI3FQcEMDAuBiYrBgEEAYI3FQiF3Y0MhsuPGoKp80aC6vU0gdTsViaC3/JagbicTgIBZAIBBTAKBggqhkjOPQQDAgNIADBFAiEAyTYtgpzbr2SzypRj3o7s0Rit/6yeuF0laLW/mbiReeYCICEKL5jFEe8WTifw8ZJDbOBHB+w1I+wuqAKOAtLojkYV";
  let r190d = {};
  try {
    await page.setViewport({ width: 500, height: 800 }); await nav("#/lesson/10?open=all", 1500);
    r190d = await page.evaluate(() => {
      const main = document.querySelector(".main");
      const codes = [...main.querySelectorAll("code")];
      const past = codes.filter(c => { const edge = c.parentElement.getBoundingClientRect().right; return [...c.getClientRects()].some(r => r.right > edge + 1); }).length;
      const cap = [...main.querySelectorAll("div")].find(x => x.style.gridArea && (x.textContent || "").includes("Cipher.getInstance"));
      const box = cap ? cap.parentElement : null;
      const inner = box ? box.getBoundingClientRect().right - parseFloat(getComputedStyle(box).paddingRight) : 0;
      // the cell can be as narrow as its box while its words still stick out of it: scrollWidth sees the words
      return { codes: codes.length, past, caption: !!cap, captionPast: cap ? Math.max(0, Math.round(cap.getBoundingClientRect().right - inner)) : -1, captionOver: cap ? cap.scrollWidth - cap.clientWidth : -1 };
    });
    // a block of two columns keeps each column at 280px or more; here the fold that holds it is narrower than that
    await nav("#/lesson/5?open=all", 1500);
    r190d.grid = await page.evaluate(() => { const gs = [...document.querySelectorAll(".main .kit-grid")]; return { grids: gs.length, wide: gs.filter(g => [...g.children].some(c => c.getBoundingClientRect().right > g.getBoundingClientRect().right + 1)).length }; });
    // a certificate from a Microsoft CA names its template by an id of about eighty digits and dots, one word to the browser
    await nav("#/cert", 900);
    await page.evaluate(body => { const ta = document.querySelector("#cert-input"); const set = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set; const d = "-".repeat(5); set.call(ta, d + "BEGIN CERTIFICATE" + d + "\n" + body + "\n" + d + "END CERTIFICATE" + d + "\n"); ta.dispatchEvent(new Event("input", { bubbles: true })); }, templateCert);
    await sleep(200); await clickText("Decode it"); await sleep(900);
    r190d.cert = await page.evaluate(() => { const main = document.querySelector(".main"); const li = [...main.querySelectorAll(".cert-finding")].find(x => (x.textContent || "").includes("Template 1.3.6.1.4.1.311.21.8.")); if (!li) return { found: false }; const rg = document.createRange(); rg.selectNodeContents(li.querySelector("div")); const inner = li.getBoundingClientRect().right - parseFloat(getComputedStyle(li).paddingRight); return { found: true, past: Math.max(0, Math.round(rg.getBoundingClientRect().right - inner)), sideways: main.scrollWidth - main.clientWidth }; });
  } catch (e) { r190d = { ...r190d, failed: String(e) }; }
  await page.setViewport({ width: 1440, height: 960 }); await nav("#/home", 600);
  const j190d = JSON.stringify(r190d);
  ok("in a narrow window a piece of code longer than its line breaks and stays inside its paragraph", r190d.codes >= 10 && r190d.past === 0, j190d);
  ok("in a narrow window a long word in the caption under an animation stays inside the caption's box", r190d.caption === true && r190d.captionPast === 0 && r190d.captionOver === 0, j190d);
  ok("in a narrow window a column of a two-column block is never wider than the block", !!r190d.grid && r190d.grid.grids >= 1 && r190d.grid.wide === 0, j190d);
  ok("in a narrow window a certificate's long template id breaks inside its note", !!r190d.cert && r190d.cert.found === true && r190d.cert.past === 0, j190d);
}

// ---------------- 1.9.1: today past midnight, the decoder's words near the end, minimum widths in a narrow window
{
  // The page's clock is moved by putting another Date in the page: the app takes the time and the date from it.
  const moveClock = ms => page.evaluate(ms => {
    const Real = window.__RealDate || Date; window.__RealDate = Real;
    class Moved extends Real { constructor(...a) { if (a.length === 0) super(Real.now() + ms); else super(...a); } static now() { return Real.now() + ms; } }
    window.Date = ms ? Moved : Real;
  }, ms);
  // what a browser sends when the window or the tab is shown again, all three at once
  const look = () => page.evaluate(() => { window.dispatchEvent(new Event("focus")); document.dispatchEvent(new Event("visibilitychange")); window.dispatchEvent(new Event("pageshow")); });
  let boots = 0;
  const count = r => { if (r.url().endsWith("/api/bootstrap")) boots++; };
  let r191 = {};
  try {
    await nav("#/home", 800);
    page.on("request", count);
    await look(); await sleep(500);
    r191.sameDay = boots;
    await moveClock(24 * 3600 * 1000); await look(); await sleep(900);
    r191.nextDay = boots;
    await look(); await sleep(500);
    r191.again = boots;
    r191.shell = await page.evaluate(() => !!document.querySelector(".main") && !/Could not reach the local server/.test(document.body.innerText));
    await moveClock(0); await look(); await sleep(700);
    page.off("request", count);
    // the decoder: the leaf of the sample chain ends on 7 Jun 2027 at 00:00 UTC
    const end = Date.UTC(2027, 5, 7), hour = 3600 * 1000;
    await nav("#/cert", 900); await page.click("#btn-cert-sample"); await sleep(1200);
    const words = async at => {
      await moveClock(at - Date.now()); await look(); await sleep(400);
      return page.evaluate(() => { const tile = [...document.querySelectorAll("#cert-tiles .tile")].find(t => t.querySelector(".tile-label").textContent === "Today"); const f = document.querySelector("#cert-findings .cert-finding"); return { tile: tile ? tile.querySelector(".cert-big").textContent : "", finding: f ? f.textContent : "" }; });
    };
    r191.h3 = await words(end - 3 * hour);
    r191.h23 = await words(end - 23 * hour);
    r191.h25 = await words(end - 25 * hour);
    r191.after2 = await words(end + 2 * hour);
    r191.after30 = await words(end + 30 * hour);
    r191.note = await page.evaluate(() => { const n = document.querySelector("#cert-utc"); return n ? { text: n.textContent, hidden: !!n.closest('[aria-hidden="true"]') } : null; });
    await moveClock(0); await look(); await sleep(500);
    // a narrow window: a box with a minimum width stays inside its row (the page beside the side menu is 300px wide, then 240px)
    const wide = async hash => { await nav(hash, 1200); return page.evaluate(() => { const main = document.querySelector(".main"); return main.scrollWidth - main.clientWidth; }); };
    await page.setViewport({ width: 500, height: 800 });
    r191.map = await wide("#/map"); r191.quiz = await wide("#/quiz");
    await page.setViewport({ width: 440, height: 800 });
    r191.map440 = await wide("#/map"); r191.quiz440 = await wide("#/quiz");
  } catch (e) { r191 = { ...r191, failed: String(e) }; }
  await moveClock(0);
  await page.setViewport({ width: 1440, height: 960 }); await nav("#/home", 600);
  const j191 = JSON.stringify(r191);
  ok("the start data is not read again while the date stays the same", r191.sameDay === 0, j191);
  ok("when the reader's date changes the start data is read again, once, and the page stays", r191.nextDay === 1 && r191.again === 1 && r191.shell === true, j191);
  ok("with less than a day left the decoder says so and does not say today", !!r191.h3 && r191.h3.tile === "Less than a day left" && r191.h3.finding.includes("Expires in less than a day") && !!r191.h23 && r191.h23.tile === "Less than a day left" && !!r191.h25 && r191.h25.tile === "1 day left", j191);
  ok("for a day after the end the decoder says that it expired less than a day ago", !!r191.after2 && r191.after2.tile === "Expired less than a day ago" && !!r191.after30 && r191.after30.tile === "Expired 1 day ago", j191);
  ok("the decoder says once that its dates are in UTC, where a screen reader reads it", !!r191.note && r191.note.text.includes("UTC") && r191.note.hidden === false, j191);
  ok("in a narrow window the boxes on the mind map and on the quiz setup stay inside the page", r191.map === 0 && r191.quiz === 0 && r191.map440 === 0 && r191.quiz440 === 0, j191);
}

// ---------------- dark mode
await nav("#/lesson/14", 1500);
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => /dark|light/i.test(x.textContent + (x.getAttribute("aria-label") || "") + (x.title || ""))); b?.click(); });
await sleep(1200);
const theme = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
ok("light/dark toggle switches theme", theme === "dark" || theme === "light", theme);
await shot("50-dark-lesson14");
await nav("#/map", 1200); await shot("51-dark-mindmap");
await nav("#/home", 2500); await shot("52-dark-home");
const settings = (await (await fetch(BASE + "api/bootstrap")).json()).settings;
ok("theme choice is saved", settings.theme === theme, JSON.stringify(settings.theme));
await page.evaluate(() => { const b = [...document.querySelectorAll("button")].find(x => /dark|light/i.test(x.textContent + (x.getAttribute("aria-label") || "") + (x.title || ""))); b?.click(); });
await sleep(600);

// ---------------- about + uninstall preview (Linux: nothing deleted) + custom modal
await nav("#/about", 1200); await shot("60-about");
const hAbout = await histHead();
ok("on About and settings the quiz history is folded, so the settings under it stay in reach", hAbout.open === "false" && hAbout.text.startsWith("Quiz history · ") && !(await page.evaluate(() => !!document.querySelector("#quiz-history .hist-row"))), JSON.stringify(hAbout));
await page.click("#btn-uninstall"); await sleep(600);
ok("uninstall uses an in-app modal that warns about history", await hasText("cannot be recovered") || await hasText("can't be recovered") || await hasText("unrecoverable"));
await shot("61-uninstall-warning");
ok("uninstall modal lists the app folder, data folder, shortcut and what is untouched", await hasText("Your quiz history") && await hasText("Desktop shortcut") && await hasText("Python and Microsoft Edge are not touched"));
ok("uninstall button stays disabled until UNINSTALL is typed", await page.evaluate(() => [...document.querySelectorAll(".modal button")].find(b => /Uninstall and delete/.test(b.textContent))?.disabled === true));
await page.type(".modal input", "UNINSTALL"); await sleep(200);
await clickText("Uninstall and delete"); await sleep(1200);
ok("uninstall on the box is a preview: server still up, nothing deleted", (await fetch(BASE + "api/health")).ok && fs.existsSync("app/server.py"));
// the button opens the same warning a second time
await clickText("Uninstall…", ".main button"); await sleep(600);
ok("Uninstall opens the same warning again", await hasText("cannot be recovered"));
await clickText("Cancel", ".modal button"); await sleep(400);
ok("cancel leaves everything in place", !(await page.evaluate(() => !!document.querySelector(".modal"))) && (await fetch(BASE + "api/health")).ok);
// clear the quiz history from the page that also lists it (last, because it empties the data)
await nav("#/history", 1200);
const hOpen = await histHead();
ok("a move from About and settings to #/history opens the quiz history", hOpen.open === "true" && await page.evaluate(() => !!document.querySelector("#quiz-history .hist-row")), JSON.stringify(hOpen));
await page.click("#btn-clear-history"); await sleep(500);
await page.type(".modal input", "CLEAR"); await sleep(200);
await clickText("Clear history", ".modal button"); await sleep(1200);
const hCleared = await histHead();
ok("after Clear quiz history the section on the same page is empty at once", hCleared.text === "Quiz history · 0 attempts" && !(await page.evaluate(() => !!document.querySelector("#quiz-history .hist-row"))) && (await hasText("No attempts yet")) && ((await (await fetch(BASE + "api/attempts")).json()).attempts || []).length === 0, JSON.stringify(hCleared));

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
