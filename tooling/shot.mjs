import puppeteer from "puppeteer-core";
const [,, url, out, w = "1440", h = "960", dark = ""] = process.argv;
const b = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox"], headless: true });
const p = await b.newPage(); await p.setViewport({ width: +w, height: +h });
const errs = []; p.on("pageerror", e => errs.push(String(e))); p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
await p.goto(url, { waitUntil: "networkidle0" }); await new Promise(r => setTimeout(r, 2500));
await p.screenshot({ path: out });
console.log(errs.length ? "ERRORS: " + errs.join("\n") : "no errors");
await b.close();
