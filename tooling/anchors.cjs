// List section ids and fold slugs (nested) per lesson for writing quiz anchors.
const ts = require("typescript"); const fs = require("fs");
const slug = s => s.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&[a-z]+;/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const lessons = fs.readdirSync("app-src/lessons").map(f => /^lesson(\d+)\.tsx$/.exec(f)).filter(Boolean).map(m => Number(m[1])).sort((a, b) => a - b);
for (const n of lessons) {
  const f = `app-src/lessons/lesson${String(n).padStart(2, "0")}.tsx`; const src = fs.readFileSync(f, "utf8");
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const lines = [`L${n}`]; let sec = ""; const paths = (global.P = global.P || {}); paths[n] = paths[n] || { sections: [], folds: [] };
  const walk = (node, depth, folds) => {
    let nextFolds = folds;
    if (ts.isJsxElement(node)) {
      const o = node.openingElement; const tag = o.tagName.getText();
      const at = name => { const a = o.attributes.properties.find(p => p.name && p.name.text === name); return a && a.initializer && ts.isStringLiteral(a.initializer) ? a.initializer.text : null; };
      if (tag === "Section" && at("heading")) { sec = slug(at("heading")); paths[n].sections.push(sec); lines.push(`  S ${sec}`); }
      if (tag === "Fold" && at("title")) { nextFolds = [...folds, slug(at("title"))]; paths[n].folds.push(sec + "/" + nextFolds.join("/")); lines.push("    " + "  ".repeat(folds.length) + "F " + slug(at("title"))); }
    }
    ts.forEachChild(node, c => walk(c, depth + 1, nextFolds));
  };
  walk(sf, 0, []);
  if (!process.argv.includes("--json")) console.log(lines.join("\n"));
}
if (process.argv.includes("--json")) console.log(JSON.stringify(global.P, null, 1));
