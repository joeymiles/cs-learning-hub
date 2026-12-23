/* Text version, part 2 (the whole is described in tooling/build_text.cjs): the text of a lesson that the app shows
   only inside a drawing or after a button is pressed, such as the other states of an animation or the fields of the
   certificate explorer. React renders one state, so this text is read from the lesson's source instead, and each
   piece is placed at the end of the section whose part of the page uses it, under a heading of its own.
   A list of data (the steps of a view, the rows of a table) is written whole as soon as one of its rows is not on the
   page, so that no list starts at its second row. */
"use strict";
const fs = require("fs");
const { decode, squeeze, PROMPT } = require("./blocks.cjs");

/** The id the app gives a section or fold: the same rule as slug() in app-src/kit/index.tsx. */
const slug = s => String(s).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&[a-z]+;/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const wordCount = s => { const n = norm(s); return n ? n.split(" ").length : 0; };

/** Values that are not text for a reader: ids, colours, addresses (of the web or of the app), layout and drawing
    values, a short prompt of a control. */
function notProse(s) {
  if (/^[a-z0-9_.#-]*$/.test(s) || /^(https?:\/\/|#\/)/.test(s) || /^\S*(%[0-9A-F]{2}|_)\S*$/.test(s)) return true;
  // the path of a drawing is a few letters with numbers; a word made of those letters alone ("HSM") is text
  if ((/\d/.test(s) && /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.\-]+$/.test(s)) || /^(translate|rotate|scale|matrix|repeat|minmax)\(/.test(s) || /^[a-z-]+ \d*\.?\d+m?s\b|^\(prefers-/.test(s)) return true;
  return PROMPT.test(s) && wordCount(s) <= 12;
}
// JSX attributes whose value is never lesson text.
const ATTR_NOT_TEXT = new Set([
  "className", "style", "fill", "stroke", "d", "viewBox", "key", "id", "href", "textAnchor", "variant", "type", "width",
  "height", "role", "tone", "align", "placeholder", "label", "aria-label", "alt", "transform", "points",
]);

/** Text that a lesson's source holds and its rendered page does not show, with the rest of the list it stands in.
    ts: the TypeScript compiler. file: the lesson's .tsx file. shown: the text that counts as on the page already
    (lessonPage() in tooling/build_text.cjs says what that is).
    Returns [{ section, lines }]: section is the id of the section that uses the text, or "" when none was found. */
function interactiveText(ts, file, shown) {
  const sf = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const page = norm(shown);
  const missing = s => wordCount(s) >= 4 && !notProse(s) && !page.includes(norm(s));
  const stringOf = n => {
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
    // text between tags is read as written, so "&gt;" is still an entity here and has to become ">"
    return ts.isJsxText(n) ? squeeze(decode(n.getText())).trim() : null;
  };
  // A lesson can word a sentence for the text page with a test on printAll, which only the text version sets:
  // "nav.printAll ? for the page : for the app" or "!nav.printAll ? for the app : for the page". What the app shows in
  // its place is then not missing text. Returns the branch for the app, or null when the node is no such test.
  const appBranch = n => {
    if (!ts.isConditionalExpression(n)) return null;
    let test = n.condition;
    while (ts.isParenthesizedExpression(test)) test = test.expression;
    const not = ts.isPrefixUnaryExpression(test) && test.operator === ts.SyntaxKind.ExclamationToken;
    const what = not ? test.operand : test;
    const named = (ts.isPropertyAccessExpression(what) && what.name.text === "printAll") || (ts.isIdentifier(what) && what.text === "printAll");
    return named ? (not ? n.whenTrue : n.whenFalse) : null;
  };
  // The texts an entry of a data list shows side by side: its own string values, each with the node it stands in.
  const textsOf = entry => entry.properties.filter(ts.isPropertyAssignment)
    .map(p => ({ text: stringOf(p.initializer), at: p.initializer })).filter(v => v.text && !notProse(v.text));
  // The list an entry stands in: the entries of the same array, or of the same table of named rows. Null when the
  // entry stands alone.
  const listOf = entry => {
    const up = entry.parent;
    if (ts.isArrayLiteralExpression(up)) return up.elements.filter(ts.isObjectLiteralExpression);
    if (!ts.isPropertyAssignment(up) || !ts.isObjectLiteralExpression(up.parent)) return null;
    return up.parent.properties.filter(ts.isPropertyAssignment).map(p => p.initializer).filter(ts.isObjectLiteralExpression);
  };

  // 1. Every top-level constant and function: the names it uses, and the lines of missing text inside it.
  //    A line is { text, at, row }: at is the node the text was read from, row says that it is one row of a list.
  const tops = new Map();
  for (const statement of sf.statements) {
    const names = ts.isVariableStatement(statement) ? statement.declarationList.declarations.map(d => d.name.getText())
      : ts.isFunctionDeclaration(statement) && statement.name ? [statement.name.text] : [];
    if (!names.length) continue;
    const info = { uses: new Set(), lines: [] };
    const listed = new Set();                 // the entries and the lists of texts that are written out already
    const line = (text, at, row) => info.lines.push({ text, at, row });
    const namesOnly = n => { if (ts.isIdentifier(n)) info.uses.add(n.text); ts.forEachChild(n, namesOnly); };
    const visit = n => {
      if (ts.isIdentifier(n)) info.uses.add(n.text);
      const forApp = appBranch(n);
      if (forApp) {                           // of the app's branch only the names it uses are read, not its text
        for (const part of [n.condition, n.whenTrue, n.whenFalse]) (part === forApp ? namesOnly : visit)(part);
        return;
      }
      const s = stringOf(n);
      if (s === null) { ts.forEachChild(n, visit); return; }
      const up = n.parent;
      if (ts.isJsxAttribute(up) && ATTR_NOT_TEXT.has(up.name.getText())) return;
      if (ts.isPropertyAssignment(up) && up.name === n) return;        // the name of a row, not a text of it
      if (!missing(s)) return;
      // One text of a list of texts (the captions of a view, the steps of a walk): the whole list, in its order.
      if (ts.isArrayLiteralExpression(up) && up.elements.every(e => stringOf(e) !== null)) {
        if (listed.has(up)) return;
        listed.add(up);
        const texts = up.elements.map(e => ({ text: stringOf(e), at: e })).filter(v => v.text && !notProse(v.text));
        for (const v of texts) line(v.text, v.at, texts.length > 1);
        return;
      }
      // A text that is not a value of an entry of a data list (one chosen by a condition, say) is a line of its own.
      const entry = ts.isPropertyAssignment(up) && ts.isObjectLiteralExpression(up.parent) ? up.parent : null;
      if (!entry) { line(s, n, false); return; }
      if (listed.has(entry)) return;
      // An entry of a data list brings the whole list with it, also the entries that are on the page already and
      // those whose texts are short: a list that starts at its second row cannot be read. One line for an entry,
      // its texts side by side, as the app shows them together.
      const rows = listOf(entry);
      const fresh = (rows || [entry]).filter(e => !listed.has(e));
      for (const e of fresh) listed.add(e);
      for (const e of fresh) {
        const texts = textsOf(e);
        // An object that is no row of a list and holds three or more full sentences is a table of outcomes, one
        // for each choice of a switch: one line for each sentence.
        if (!rows && texts.length >= 3 && texts.every(v => wordCount(v.text) >= 4)) for (const v of texts) line(v.text, v.at, true);
        else if (texts.length) line(texts.map(v => v.text).join(" \u2014 "), e, !!rows && rows.length > 1);
      }
    };
    visit(statement);
    info.lines.sort((a, b) => a.at.getStart() - b.at.getStart());      // in the order of the source
    for (const name of names) tops.set(name, info);
  }

  // 2. Which section of the page uses which of them, directly or through a component. A constant declared inside
  //    the function that draws the sections (the steps of one view, say) belongs to the first section that names it.
  const reach = (name, seen) => {
    if (seen.has(name) || !tops.has(name)) return;
    seen.add(name);
    for (const used of tops.get(name).uses) reach(used, seen);
  };
  const attr = (element, name) => {
    const a = element.attributes.properties.find(p => ts.isJsxAttribute(p) && p.name.getText() === name);
    return a && a.initializer && ts.isStringLiteral(a.initializer) ? a.initializer.text : "";
  };
  const isSection = n => ts.isJsxElement(n) && n.openingElement.tagName.getText() === "Section";
  const idOf = section => attr(section.openingElement, "id") || slug(attr(section.openingElement, "heading"));
  // The constants declared inside a top-level statement, by name: each with its declaration and the names it uses.
  const localsOf = statement => {
    const locals = new Map();
    const visit = n => {
      const inside = ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.initializer && n.parent.parent !== statement;
      if (inside && !locals.has(n.name.text)) {
        const uses = new Set();
        const collect = c => { if (ts.isIdentifier(c)) uses.add(c.text); ts.forEachChild(c, collect); };
        collect(n.initializer);
        locals.set(n.name.text, { node: n, uses });
      }
      ts.forEachChild(n, visit);
    };
    visit(statement);
    return locals;
  };
  const owner = new Map();                  // info, or the declaration of a constant -> the id of the first section that uses it
  const visitSections = (n, locals) => {
    if (isSection(n)) {
      const id = idOf(n);
      const used = new Set();                // the top-level names this section reaches
      const usedLocals = new Set();          // the constants of its own function it reaches
      const reachLocal = name => {
        const local = locals.get(name);
        if (!local || usedLocals.has(local)) return;
        usedLocals.add(local);
        for (const inner of local.uses) { reach(inner, used); reachLocal(inner); }
      };
      const collect = c => { if (ts.isIdentifier(c)) { reach(c.text, used); reachLocal(c.text); } ts.forEachChild(c, collect); };
      n.children.forEach(collect);
      for (const name of used) { const info = tops.get(name); if (id && !owner.has(info)) owner.set(info, id); }
      for (const local of usedLocals) if (id && !owner.has(local.node)) owner.set(local.node, id);
    }
    ts.forEachChild(n, c => visitSections(c, locals));
  };
  for (const statement of sf.statements) visitSections(statement, localsOf(statement));
  // The section of a line: the section whose JSX holds the text, or the first section that uses the constant the
  // text stands in; else the first section that uses the top-level constant or component around it.
  const sectionOf = (at, info) => {
    for (let p = at; p && p !== sf; p = p.parent) {
      if (isSection(p) && idOf(p)) return idOf(p);
      if (owner.has(p)) return owner.get(p);
    }
    return owner.get(info) || "";
  };

  // 3. The lines, grouped by section. A line that stands alone is written once. A row of a list is always written,
  //    so that a list stays whole when one of its rows is also a row of another list.
  const groups = new Map();
  const seenLines = new Set();
  for (const info of new Set(tops.values())) {
    for (const { text, at, row } of info.lines) {
      if (!row && seenLines.has(text)) continue;
      seenLines.add(text);
      const id = sectionOf(at, info);
      groups.set(id, [...(groups.get(id) || []), text]);
    }
  }
  return [...groups].map(([section, lines]) => ({ section, lines }));
}

/** Put each group of lines at the end of its section, under a heading one level below the section's own, so that
    the lines do not read as part of the section's last fold. Groups with no section go under a heading at the end
    of the page. */
function addInteractive(blocks, groups) {
  // A group holds what the page does not say yet: sometimes a whole list, sometimes one left-over line. So neither
  // the heading nor the intro promises the whole part.
  const intro = "In the app this part is a drawing or is interactive. Across its choices and states it also shows:";
  const headOf = level => ({ t: "h", level: Math.min(6, level + 1), text: "More from the interactive part of this section", id: "" });
  const asBlocks = lines => [
    { t: "p", runs: [{ text: intro }] },
    ...lines.map(line => ({ t: "li", ordered: false, depth: 0, runs: [{ text: line }] })),
  ];
  let out = blocks.slice();
  const rest = [];
  for (const group of groups) {
    const at = out.findIndex(b => b.t === "h" && b.id === group.section);
    if (!group.section || at < 0) { rest.push(...group.lines); continue; }
    let end = at + 1;
    while (end < out.length && !(out[end].t === "h" && out[end].level <= out[at].level)) end++;
    out = [...out.slice(0, end), headOf(out[at].level), ...asBlocks(group.lines), ...out.slice(end)];
  }
  if (rest.length) {
    out.push({ t: "h", level: 2, text: "More from the interactive parts of this lesson", id: "interactive-parts" }, ...asBlocks(rest));
  }
  return out;
}

module.exports = { interactiveText, addInteractive };
