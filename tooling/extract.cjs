// Print readable prose of a lesson via the TS AST: headings, fold titles, JSX text, prose-like strings.
const ts = require("typescript"); const fs = require("fs");
const file = process.argv[2]; const src = fs.readFileSync(file, "utf8");
const sf = ts.createSourceFile(file, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const out = []; let last = "";
const push = s => { s = s.replace(/\s+/g, " ").trim(); if (s && s !== last) { out.push(s); last = s; } };
function attr(node, name) { const a = node.attributes.properties.find(p => p.name && p.name.text === name); if (!a || !a.initializer) return null; if (ts.isStringLiteral(a.initializer)) return a.initializer.text; return null; }
function visit(n) {
  if (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) {
    const tag = n.tagName.getText();
    if (tag === "Section") { const h = attr(n, "heading"); if (h) push("\n## " + h); }
    if (tag === "Fold") { const h = attr(n, "title"); const lv = n.attributes.properties.find(p => p.name && p.name.text === "level"); push(`[fold${lv ? " L" + lv.initializer.getText().replace(/[{}]/g, "") : ""}] ` + h + (attr(n, "hint") ? ` (${attr(n, "hint")})` : "")); }
    if (tag === "Callout") { const h = attr(n, "lead"); if (h) push("[callout] " + h + ":"); }
    if (tag === "Page") { push("# " + attr(n, "title")); push("summary: " + attr(n, "summary")); }
  }
  if (ts.isJsxText(n)) { const s = n.getText(); if (/[A-Za-z]{2,}.*\s.*[A-Za-z]/.test(s.trim())) push(s); }
  if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && !ts.isImportDeclaration(n.parent) && !(n.parent && ts.isJsxAttribute(n.parent) && ["heading","title","lead","summary","fill","stroke","textAnchor","fontFamily","d","viewBox","id","key","variant","width","strokeDasharray","role","href","marker","orient","refX","refY","markerWidth","markerHeight","transform","dominantBaseline","strokeLinecap","icon","type"].includes(n.parent.name.text))) {
    const s = n.text; if (s.split(/\s+/).length >= 3 && /[a-z]/i.test(s) && !/^[MLQCAZ0-9 ,.-]+$/.test(s) && !s.startsWith("http") && !/^(translate|rotate|scale)/.test(s)) push("  · " + s);
    else if (s.length >= 2 && s.length < 40 && n.parent && ts.isPropertyAssignment(n.parent) && ["k","label","t","title","name","a","n","x","term"].includes(n.parent.name.getText())) push("  · " + s);
  }
  ts.forEachChild(n, visit);
}
visit(sf); console.log(out.join("\n"));
