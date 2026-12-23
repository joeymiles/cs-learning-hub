/* Text version, part 1 (the whole is described in tooling/build_text.cjs): the HTML that React wrote for a lesson is
   reduced to a flat list of blocks of text.

   A block is one of
     { t: "h", level, text, id }             a heading; id is the section or fold id the app uses in its addresses
     { t: "p", runs }                        a paragraph
     { t: "li", runs, ordered, depth }       one list item
     { t: "table", rows: [{ head, cells }] } cells are runs
     { t: "pre", text }                      code or terminal output
   and runs is inline text: [{ text, code?, bold?, href? }]. */
"use strict";

/* ------------------------------------------------------------------ a small parser for React's output */

const VOID = new Set(["br", "hr", "img", "input", "meta", "link", "source", "wbr", "col"]);
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(s) {
  return s.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[a-zA-Z]+);/g, (whole, name) => {
    if (name[0] !== "#") return Object.prototype.hasOwnProperty.call(ENTITIES, name) ? ENTITIES[name] : whole;
    const hex = name[1] === "x" || name[1] === "X";
    return String.fromCodePoint(hex ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10));
  });
}

/** React writes well-formed markup with double-quoted attributes, which is all this parser handles.
    Returns a tree of { tag, attrs, kids } nodes and { text } nodes under one root. */
function parseHtml(html) {
  const root = { tag: "#root", attrs: {}, kids: [] };
  const stack = [root];
  const token = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:\s+[^\s"'<>\/=]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = token.exec(html))) {
    const [, closing, name, attrText, selfClosing, text] = m;
    const top = stack[stack.length - 1];
    if (text !== undefined) { top.kids.push({ text: decode(text) }); continue; }
    if (name === undefined) continue;                       // a comment
    const tag = name.toLowerCase();
    if (closing) {                                          // pop back to the element this tag closes
      for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === tag) { stack.length = i; break; }
      continue;
    }
    const attrs = {};
    const pair = /([^\s"'<>\/=]+)(?:="([^"]*)")?/g;
    let a;
    while ((a = pair.exec(attrText))) attrs[a[1]] = a[2] === undefined ? "" : decode(a[2]);
    const node = { tag, attrs, kids: [] };
    top.kids.push(node);
    if (!selfClosing && !VOID.has(tag)) stack.push(node);
  }
  return root;
}

/* ------------------------------------------------------------------ what counts as text */

// Not text: the controls of the interactive parts. Two of them leave one line each, written in walk(): a switch
// between views its choices and the one that is on, and a label the name of its input box and the value the box
// starts with. A drawing (svg) is reduced to a line of its labels.
const SKIP = new Set(["button", "input", "select", "textarea", "label", "style", "script"]);
const INLINE = new Set([
  "a", "b", "strong", "i", "em", "code", "span", "br", "sub", "sup", "small", "u", "mark", "abbr", "kbd", "q", "cite",
]);
// A section that only repeats the menu; the text pages have their own links.
const DROP_SECTIONS = new Set(["All pages"]);
// An instruction to the reader of the app ("click a field"), not part of what the lesson teaches.
const PROMPT = /\b(click|tap|press|drag|hover)\b/i;

const hasClass = (n, c) => (" " + (n.attrs.class || "") + " ").includes(" " + c + " ");
const styleOf = n => (n.attrs && n.attrs.style) || "";
const squeeze = s => s.replace(/\s+/g, " ");
const isHeading = n => !!n.tag && /^h[1-6]$/.test(n.tag);
const isList = n => n.tag === "ul" || n.tag === "ol";
// A card of a list of links is a block of its own, never part of a sentence.
const isLinkCard = n => n.tag === "a" && hasClass(n, "kit-linkcard");
const isInline = n => n.text !== undefined || (INLINE.has(n.tag) && !isLinkCard(n) && n.kids.every(isInline));
// A caption box of an animation: the app stacks every caption in one grid cell and shows one of them.
const isCaptionStack = n => n.tag === "div" && /display:grid/.test(styleOf(n)) && n.kids.length > 1
  && n.kids.every(k => k.tag === "div" && /grid-area:1 \/ 1/.test(styleOf(k)));
// A drawing made of boxes instead of an svg: it has the role of an image and a label that says what it shows. A screen
// reader reads the label in the app, and this page prints it in place of the letters and digits in the boxes.
const boxDrawing = n => (n.tag && n.tag !== "svg" && n.attrs.role === "img" && n.attrs["aria-label"]) || "";
// A block of text inside a line, such as the title or the detail of a step, each in a box of its own.
const isBlockPiece = n => !!n.tag && !INLINE.has(n.tag) && !SKIP.has(n.tag) && n.tag !== "svg";
// Text that ends in a punctuation mark, also when a quotation mark or a bracket closes after it.
const ENDS_IN_MARK = /[.:;,?!\u2026]["'\u201d\u2019)\]]*$/;

/** Inline content as a list of runs: { text, code?, bold?, href? }.
    titles: whether a block can be the title of the block after it. True for a list item and a caption. False for a
    table cell: two blocks in a cell are two lines of the cell, and what they are is said by the head of the column. */
function runsOf(nodes, mark = {}, titles = true) {
  const out = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.text !== undefined) { out.push({ ...mark, text: n.text }); continue; }
    if (SKIP.has(n.tag) || n.tag === "svg") continue;
    if (boxDrawing(n)) { out.push({ ...mark, text: " " + boxDrawing(n) + " " }); continue; }
    if (n.tag === "br") { out.push({ ...mark, text: " " }); continue; }
    const next = { ...mark };
    if (n.tag === "code" || n.tag === "kbd") next.code = true;
    if (n.tag === "b" || n.tag === "strong") next.bold = true;
    if (n.tag === "a" && n.attrs.href) next.href = n.attrs.href;
    // A block inside a line (the title and the detail of a step) is a piece of its own: keep it apart. A block that
    // is the title of the block after it gets a colon, so that the two do not read as one sentence.
    const block = !INLINE.has(n.tag);
    if (block) out.push({ ...mark, text: " " });
    const inner = runsOf(n.kids, next, titles);
    out.push(...inner);
    if (block && titles && isTitle(inner, nodes[i + 1])) {
      while (!out[out.length - 1].text.trim()) out.pop();                 // no space before the colon
      out.push({ ...mark, text: ":" });
    }
    if (block) out.push({ ...mark, text: " " });
  }
  return out;
}
const textOfRuns = runs => squeeze(runs.map(r => r.text).join("")).trim();
const textOf = node => textOfRuns(runsOf(node.kids));
/** True when the runs of a block are a title for the block after it: the block has text and does not end in a
    punctuation mark, and a block of text follows it. */
function isTitle(runs, after) {
  const said = textOfRuns(runs);
  return !!said && !ENDS_IN_MARK.test(said) && !!after && isBlockPiece(after) && !!textOf(after);
}
/** The first element with this tag under a node, or null. */
function firstTag(node, tag) {
  for (const k of node.kids || []) {
    const found = k.tag === tag ? k : firstTag(k, tag);
    if (found) return found;
  }
  return null;
}

/** Every piece of text under a node, controls included. */
function allText(node, out = []) {
  if (node.text !== undefined) out.push(node.text);
  else for (const k of node.kids) allText(k, out);
  return out;
}
/** The same, leaving out what is written inside a drawing. A sentence that the app shows only inside a drawing is not
    on the text page (a drawing is reduced to its short labels), so it has to count as not shown. */
function textOutsideDrawings(node, out = []) {
  if (node.text !== undefined) out.push(node.text);
  else if (node.tag !== "svg" && !boxDrawing(node)) for (const k of node.kids) textOutsideDrawings(k, out);
  return out;
}
/** The words inside a drawing, in order and once each. */
function drawingLabels(svg) {
  const labels = [];
  const visit = n => {
    if (n.text !== undefined) return;
    if (n.tag !== "text" && n.tag !== "title") { n.kids.forEach(visit); return; }
    const s = squeeze(allText(n).join("")).trim();
    if (/[A-Za-z]{2}/.test(s) && !PROMPT.test(s) && !labels.includes(s)) labels.push(s);
  };
  visit(svg);
  return labels;
}

/* ------------------------------------------------------------------ the tree as blocks */

/** Walk the tree of one rendered lesson and return its blocks, in reading order. */
function blocksOf(root) {
  const blocks = [];
  let sectionLevel = 1;                     // level of the heading the current text sits under

  function para(runs) {
    const s = textOfRuns(runs);
    if (s && !/^Step \d+ of \d+$/.test(s)) blocks.push({ t: "p", runs });      // "Step 2 of 7" is a counter of a player
  }
  function list(node, depth) {
    let at = 0;                              // the place of the item in its list, counted from 1
    for (const li of node.kids) {
      if (li.tag !== "li") continue;
      at++;
      let own = li.kids.filter(k => !isList(k));
      // a row of numbered steps draws its number in a box of its own, beside the text; an ordered list counts by itself
      if (node.tag === "ol" && own.length > 1 && own[0].tag && textOf(own[0]) === String(at) && isBlockPiece(own[1])) own = own.slice(1);
      const runs = runsOf(own);
      if (textOfRuns(runs)) blocks.push({ t: "li", ordered: node.tag === "ol", depth, runs });
      for (const k of li.kids) if (isList(k)) list(k, depth + 1);
    }
  }
  function table(node) {
    const rows = [];
    const visit = n => {
      for (const k of n.kids) {
        if (k.tag !== "tr") { if (k.kids) visit(k); continue; }
        const cells = k.kids.filter(c => c.tag === "td" || c.tag === "th");
        rows.push({ head: cells.some(c => c.tag === "th"), cells: cells.map(c => runsOf(c.kids, {}, false)) });
      }
    };
    visit(node);
    if (rows.length) blocks.push({ t: "table", rows });
  }
  /** A fold becomes a heading one level below what it sits in, then its content. */
  function fold(node, foldDepth) {
    const head = node.kids.find(k => k.attrs && k.attrs.role === "button");
    const body = node.kids.find(k => k.tag && hasClass(k, "kit-fold-body"));
    if (head) {
      const [title, hint] = head.kids.filter(k => k.tag === "span").map(textOf).filter(Boolean);
      const level = Math.min(6, sectionLevel + 1 + foldDepth);
      blocks.push({ t: "h", level, text: title + (hint ? " (" + hint + ")" : ""), id: (node.attrs.id || "").replace(/^fold-/, "") });
    }
    if (body) walk(body.kids, foldDepth + 1);
  }
  /** One card of a list of links: its title, linked, and the site it leads to when that is outside the app. */
  function linkCard(a) {
    const spans = a.kids.filter(k => k.tag === "span");
    const titleSpan = spans.find(s => /flex:1/.test(styleOf(s))) || spans[0];
    const title = titleSpan ? textOf(titleSpan) : "";
    const tail = spans.length ? textOf(spans[spans.length - 1]) : "";
    const runs = [{ text: title, href: a.attrs.href }];
    if (/\u2197$/.test(tail)) runs.push({ text: " (" + tail.replace(/\s*\u2197$/, "") + ")" });
    if (title) blocks.push({ t: "li", ordered: false, depth: 0, runs });
  }
  /** The heading that names a section: the first one in it that is not inside a nested section or fold. */
  function firstHeading(n) {
    for (const k of n.kids) {
      if (isHeading(k)) return k;
      if (k.tag === "section" || (k.tag && hasClass(k, "kit-fold"))) return null;
      if (k.kids) { const found = firstHeading(k); if (found) return found; }
    }
    return null;
  }
  function section(node) {
    const heading = firstHeading(node);
    if (heading && DROP_SECTIONS.has(textOf(heading))) return;
    if (heading) heading.sectionId = node.attrs.id || "";
    const keep = sectionLevel;
    walk(node.kids, 0);
    sectionLevel = keep;
  }
  function drawing(svg) {
    const labels = drawingLabels(svg);
    if (labels.length > 1) blocks.push({ t: "p", runs: [{ text: "In the drawing: " + labels.join("; ") + "." }] });
  }
  /** The captions of an animation, one list item each. A caption that starts with a number of its own ("1.", "1/6.",
      "2 of 3") makes the stack a plain list, decided once for the whole stack, so that no item is numbered twice. */
  function captions(node) {
    const items = node.kids.map(k => runsOf(k.kids)).filter(runs => textOfRuns(runs));
    const numbered = items.some(runs => /^\d/.test(textOfRuns(runs)));
    for (const runs of items) blocks.push({ t: "li", ordered: !numbered, depth: 0, runs });
  }
  /** A switch between views: one line that names its choices and the one the app starts on. What follows the line
      is often the text of that choice, but not always: a stack of captions under it holds one caption for every
      choice. So the line says where the app starts, and not what the page shows. A count shown inside a choice is
      left out. */
  function choices(node) {
    const label = b => textOfRuns(runsOf(b.kids.filter(k => !(k.tag && hasClass(k, "kit-seg-count")))));
    const buttons = node.kids.filter(k => k.tag === "button");
    const names = buttons.map(label).filter(Boolean);
    const on = buttons.find(b => b.attrs["aria-checked"] === "true");
    const shown = on && label(on) ? " The app starts on: " + label(on) + "." : "";
    if (names.length) blocks.push({ t: "p", runs: [{ text: "Choices in the app: " + names.join("; ") + "." + shown }] });
  }
  /** What the colors of a drawing mean: one line with its entries, which stand side by side in the app. */
  function legend(node) {
    const items = node.kids.map(textOf).filter(Boolean);
    if (items.length) para([{ text: "Legend: " + items.join("; ") + "." }]);
  }
  /** A box the reader types in or picks from: one line with the text of its label, without the control inside it.
      A box for text or a number also gives the value it starts with: the page prints what the app works out from it. */
  function input(node) {
    const own = textOf(node);
    const box = firstTag(node, "input");
    const start = box && box.attrs.value ? " It starts as: " + box.attrs.value + "." : "";
    if (own) blocks.push({ t: "p", runs: [{ text: "Input in the app: " + own + "." + start }] });
  }
  function walk(nodes, foldDepth) {
    let loose = [];                          // inline nodes waiting to become one paragraph
    const flush = () => { if (loose.length) { para(runsOf(loose)); loose = []; } };
    for (const n of nodes) {
      if (isInline(n)) { loose.push(n); continue; }
      flush();
      if (isLinkCard(n)) linkCard(n);
      // the button that opens a collapsible section holds the section's heading
      else if (n.tag === "button" && hasClass(n, "kit-sec-toggle")) walk(n.kids, foldDepth);
      else if (hasClass(n, "kit-seg")) choices(n);
      else if (hasClass(n, "kit-legend")) legend(n);
      else if (n.tag === "label") input(n);
      else if (SKIP.has(n.tag) || n.tag === "hr") continue;
      else if (n.tag === "svg") drawing(n);
      else if (boxDrawing(n)) para([{ text: "In the drawing: " + boxDrawing(n) }]);
      else if (isHeading(n)) {
        sectionLevel = Number(n.tag[1]);
        blocks.push({ t: "h", level: sectionLevel, text: textOf(n), id: n.sectionId || "" });
      } else if (n.tag === "p") para(runsOf(n.kids));
      else if (isList(n)) list(n, 0);
      else if (n.tag === "table") table(n);
      else if (n.tag === "pre") blocks.push({ t: "pre", text: allText(n).join("") });
      else if (isCaptionStack(n)) captions(n);
      else if (hasClass(n, "kit-fold")) { const keep = sectionLevel; fold(n, foldDepth); sectionLevel = keep; }
      else if (n.tag === "section") section(n);
      else if (n.kids.length && n.kids.every(isInline)) para(runsOf(n.kids));
      else walk(n.kids, foldDepth);
    }
    flush();
  }
  walk(root.kids, 0);
  return blocks;
}

/** The blocks without the named sections (each from its heading to the next heading of the same or a higher level). */
function withoutSections(blocks, ids) {
  const out = [];
  let skipLevel = 0;
  for (const b of blocks) {
    if (b.t === "h" && skipLevel && b.level <= skipLevel) skipLevel = 0;
    if (b.t === "h" && ids.includes(b.id)) skipLevel = b.level;
    if (!skipLevel) out.push(b);
  }
  return out;
}

/** The blocks as plain text, to count words. */
function blocksText(blocks) {
  const one = b => {
    if (b.t === "h" || b.t === "pre") return b.text;
    if (b.t === "table") return b.rows.map(r => r.cells.map(textOfRuns).join(" | ")).join("\n");
    return textOfRuns(b.runs);
  };
  return blocks.map(one).join("\n");
}

module.exports = { decode, parseHtml, blocksOf, withoutSections, blocksText, textOutsideDrawings, textOfRuns, squeeze, PROMPT };
