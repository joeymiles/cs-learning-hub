/* Words that open their meaning. A term of the glossary is marked where it stands in the text. A click on it opens a
   small card under it: what the letters stand for, the meaning in one line and a link to the entry. A second click, a
   click elsewhere or Escape closes the card, and only one is open at a time.
   This file marks the words and draws the card. Which words a page marks, and what they mean, comes from the shell
   (shell/words.ts), because the kit knows no glossary. Where the shell gives none (the text version, the quiz, the
   maps) text stays plain.
   The marks are made while the text is drawn. The lesson files hold none, and so neither do the things made from
   them: the text version, the search data and the lesson maps. */
import { Children, cloneElement, createContext, Fragment, isValidElement, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { createPortal } from "react-dom";

/** What a card says. full: what the letters stand for. href: where to read on; without it the card has no link. */
export type WordEntry = { id: string; name: string; full?: string; text: string; href?: string };
/** The words of one page. cut: takes a piece of text apart at them. captions: also mark the captions of the figures. Only
    where the figures wait while a card is open (figures.tsx): elsewhere a caption can be gone before its card is read. */
export type WordBook = { cut: (text: string) => (string | { text: string; word: WordEntry })[]; captions?: boolean };
export const WordsCtx = createContext<WordBook | null>(null);

/* A word is marked once in each section's own text, once in each fold's and once in each caption of a figure, where it
   first stands there: often enough to have one near, and not at every mention. Each of these is an area with a list of
   its own (the word, and the piece of text that marks it), so a mark does not depend on which folds happen to be open
   or on the step a figure has reached. */
type Area = Map<string, object>;
const AreaCtx = createContext<Area | null>(null);
/** plain: no marks here, because the text gives the meanings itself or is gone too soon. A fold inside is an area again. */
export function WordArea({ plain, children }: { plain?: boolean; children?: ReactNode }) {
  const [own] = useState<Area>(() => new Map());
  return <AreaCtx.Provider value={plain ? null : own}>{children}</AreaCtx.Provider>;
}

/** A piece of text with the words of the page marked in it. */
export function Words({ text }: { text: string }) {
  const book = useContext(WordsCtx), area = useContext(AreaCtx);
  const me = useRef<object>({}).current, [, again] = useState(0);
  const parts = useMemo(() => (book && area ? book.cut(text) : [text]), [book, area, text]);
  const mine = new Set<string>();
  const drawn = parts.map(p => {
    if (typeof p === "string") return p;
    const id = p.word.id, who = area!.get(id);
    if (mine.has(id) || (who && who !== me)) return p.text;
    area!.set(id, me);
    mine.add(id);
    return <Word key={id} word={p.word}>{p.text}</Word>;
  });
  // Let go of the words this text no longer holds, and of all of them when it leaves the page. This happens while the
  // page changes, but new text is drawn before that, when the old text still has its words. So new text looks again
  // right after, before anything shows. Text that did not change keeps its marks as they are: nothing lights up under
  // the reader's eyes when a choice further up changes.
  const held = useRef(mine);
  held.current = mine;
  useLayoutEffect(() => () => { area?.forEach((who, id) => { if (who === me && !held.current.has(id)) area.delete(id); }); }, [area, parts]);
  useLayoutEffect(() => () => { area?.forEach((who, id) => { if (who === me) area.delete(id); }); }, [area]);
  useLayoutEffect(() => { if (area && parts.some(p => typeof p !== "string" && !area.has(p.word.id))) again(n => n + 1); }, [area, parts]);
  return <>{drawn}</>;
}

/** The same for what a page draws itself, outside the kit's text blocks: its strings are marked, also those of a list, a
    fragment or a plain block (div). What has another element of its own (a bold word, a link) stays as it is. */
export function Marked({ children }: { children?: ReactNode }) {
  return <>{Children.map(children, c => {
    if (typeof c === "string") return <Words text={c} />;
    if (!isValidElement<{ children?: ReactNode }>(c) || (c.type !== Fragment && c.type !== "div")) return c;
    const inside = <Marked>{c.props.children}</Marked>;
    return c.type === "div" ? cloneElement(c, undefined, inside) : inside;
  })}</>;
}

/** Where the card stands: inside the part of the page that scrolls, so it moves with the text and no table cuts it off. */
type Place = { host: HTMLElement; top: number; left: number; width: number; tip: number };
const EDGE = 12, WIDEST = 380;
/** Closes the card that is open, if one is. */
let closeOpen: (() => void) | null = null;

function Word({ word, children }: { word: WordEntry; children: string }) {
  const el = useRef<HTMLSpanElement>(null), card = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState<Place | null>(null);
  const cardId = useId();
  const open = !!at;
  const place = (): Place | null => {
    const host = el.current?.closest<HTMLElement>(".drawer-body, .main");
    if (!el.current || !host) return null;
    // Of a word that runs over the end of a line, the piece on the last line counts: the card stands under it.
    const rects = el.current.getClientRects(), r = rects[rects.length - 1], b = host.getBoundingClientRect();
    // No card for a word that is out of sight: its text went away, or a wide table was moved on past it.
    const table = el.current.closest(".kit-table-wrap")?.getBoundingClientRect();
    if (!r || (table && (r.right <= table.left || r.left >= table.right))) return null;
    const width = Math.min(WIDEST, host.clientWidth - 2 * EDGE), x = r.left - b.left;
    const left = Math.round(Math.max(EDGE, Math.min(x - EDGE, host.clientWidth - width - EDGE)));
    return { host, top: Math.round(r.bottom - b.top + host.scrollTop + 9), left, width, tip: Math.round(Math.max(18, Math.min(x + Math.min(r.width, 60) / 2 - left, width - 18))) };
  };
  const toggle = () => setAt(open ? null : place());
  // Something above the word grew or shrank (an animation's text, the window): the card follows its word.
  const follow = () => setAt(was => {
    const now = was && place();
    return !was || !now ? null : now.top === was.top && now.left === was.left && now.width === was.width && now.tip === was.tip ? was : now;
  });
  useLayoutEffect(() => { if (open) follow(); });
  useEffect(() => {
    if (!at || !el.current || !card.current) return;
    const close = () => setAt(null);
    closeOpen?.();
    closeOpen = close;
    // The whole card comes into view, but the word never leaves it.
    const b = at.host.getBoundingClientRect(), bar = at.host.querySelector(".lesson-bar"), stuck = bar && getComputedStyle(bar).position === "sticky" ? bar.getBoundingClientRect().height : 0;
    const more = Math.min(card.current.getBoundingClientRect().bottom + EDGE - b.bottom, el.current.getBoundingClientRect().top - b.top - stuck - EDGE);
    if (more > 0) at.host.scrollBy({ top: more, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    // Said to a screen reader: the card opens after the word, and the keyboard stays on the word.
    const said = el.current.closest(".kit-page")?.querySelector(":scope > .word-said");
    if (said) said.textContent = `${word.name}: ${word.full ? word.full + ". " : ""}${word.text}`;
    const away = (e: Event) => { const n = e.target as Node; if (!card.current?.contains(n) && !el.current?.contains(n)) close(); };
    // Escape closes the card and nothing else: in the quiz's lesson panel it would also close the panel.
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      if (card.current?.contains(document.activeElement)) el.current?.focus();
      close();
    };
    const watch = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(follow);
    const page = el.current.closest(".kit-page");
    if (page) watch?.observe(page);
    document.addEventListener("click", away, true);
    document.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    window.addEventListener("keydown", key, true);
    return () => {
      if (closeOpen === close) closeOpen = null;
      if (said) said.textContent = "";
      watch?.disconnect();
      document.removeEventListener("click", away, true);
      document.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
      window.removeEventListener("keydown", key, true);
    };
  }, [open]);
  const click = () => {
    // The end of a selection that covers the word (a double click, a drag) asks for no meaning.
    const s = window.getSelection();
    if (s && !s.isCollapsed && el.current && s.containsNode(el.current, true)) return;
    toggle();
  };
  const press = (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); return; }
    // The card stands at the end of the page. Tab goes from the word to the link in it, and from the link on to
    // whatever follows the word.
    const link = open && e.key === "Tab" && !e.shiftKey ? card.current?.querySelector("a") : null;
    if (link) { e.preventDefault(); link.focus({ preventScroll: true }); }
  };
  const leave = (e: KeyboardEvent) => {
    if (e.key !== "Tab") return;
    el.current?.focus({ preventScroll: true });
    if (e.shiftKey) e.preventDefault(); else setAt(null);
  };
  return (
    <>
      <span ref={el} role="button" tabIndex={0} className="word" data-word={word.id} aria-expanded={open} aria-controls={open ? cardId : undefined} onClick={click} onKeyDown={press}>{children}</span>
      {at && createPortal(
        <div ref={card} id={cardId} className="word-card" role="note" aria-label={word.name} style={{ top: at.top, left: at.left, width: at.width, ["--tip" as string]: at.tip + "px" }}>
          <div className="word-head"><b>{word.name}</b>{word.full && <span>{word.full}</span>}</div>
          <div>{word.text}</div>
          {word.href && <a className="linkish" href={word.href} onKeyDown={leave}>Open in the glossary</a>}
        </div>, at.host)}
    </>
  );
}
