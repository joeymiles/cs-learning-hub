/* Key dates: the main dated rules in the lessons on one line, with today marked.
   The lessons give these dates where they belong (lifetimes in CS 11, validation in CS 6, post-quantum in CS 18 and so
   on). This page only gathers them: each entry restates one lesson sentence and links back to it. The data is
   app-src/content/dates.json; tooling/validate_data.py checks its fields and links.
   An entry without an exact day (a quarter, "about April", "after 2030") has a stand-in date for sorting and may have
   from and until, the first and last day of the period it names. isPast() is the one rule for "has this passed". */
import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import { Page, Section, Text, Callout, Segmented, useGrokTheme } from "../kit";
import { LESSONS } from "./registry";
import { go } from "./nav";
import type { Boot } from "./main";
import DATA from "../content/dates.json";

type Firm = "done" | "rule" | "plan";
export type DateItem = { id: string; date: string; from?: string; until?: string; shown: string; track: string; firm: Firm; title: string; what: string; who: string; n: number; s: string; f: string[] };
type Track = { key: string; name: string };

export const TRACKS = (DATA as unknown as { tracks: Track[] }).tracks;
export const DATE_ITEMS = ((DATA as unknown as { items: DateItem[] }).items).slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
const FIRM: Record<Firm, { name: string; blurb: string }> = {
  done: { name: "In force", blurb: "Already in force, or already happened." },
  rule: { name: "Adopted rule", blurb: "Adopted. It starts on this date, must be met by it, or follows from an adopted rule." },
  plan: { name: "Announced plan", blurb: "Announced or expected. Not a rule, and it can move." },
};

const dayNo = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86400000;
const exact = (shown: string) => /^\d{1,2} [A-Z][a-z]{2} \d{4}$/.test(shown);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const showDay = (iso: string) => `${Number(iso.slice(8, 10))} ${MONTHS[Number(iso.slice(5, 7)) - 1]} ${iso.slice(0, 4)}`;
const hrefOf = (it: DateItem) => `#/lesson/${it.n}?s=${it.s}` + (it.f.length ? `&f=${it.f.join(",")}` : "");

/** Has this entry passed? An entry that names a period has passed only after the period's last day. */
export function isPast(it: DateItem, today: string): boolean { return (it.until || it.date) < today; }
/** Is today inside the period the entry names (only entries without an exact day have one)? */
const isNow = (it: DateItem, today: string) => !exact(it.shown) && !!it.until && (it.from || it.date) <= today && today <= it.until;

/** "in 23 days", "about 4 months ago". Days are only counted for entries that carry an exact day. */
export function away(it: DateItem, today: string): string {
  const past = isPast(it, today);
  if (past && it.firm === "plan") return "planned date has passed: check the lesson";
  if (isNow(it, today)) return "around now";
  const d = Math.round(dayNo(past && it.until ? it.until : it.date) - dayNo(today));
  const n = Math.abs(d);
  const unit = (v: number, w: string) => `${v} ${w}${v === 1 ? "" : "s"}`;
  let span: string;
  if (exact(it.shown) && n === 0) return "today";
  if (exact(it.shown) && n <= 60) span = unit(n, "day");
  else if (n < 700) span = "about " + unit(Math.max(1, Math.round(n / 30.44)), "month");
  else span = "about " + unit(Math.round(n / 365.25), "year");
  return past ? `${span} ago` : `in ${span}`;
}

export function nextDate(today: string): DateItem | undefined { return DATE_ITEMS.find(it => !isPast(it, today) && !isNow(it, today)) || DATE_ITEMS.find(it => !isPast(it, today)); }

const RANGES = { all: { name: "The whole line", from: "2023-01-01", to: "2036-12-31" }, near: { name: "Around today", from: "2025-01-01", to: "2029-06-30" } };
type RangeKey = keyof typeof RANGES;
const W = 1200, LX = 196, PAD_R = 26, TOP = 44, LANE = 40, STEP = 16;

function Line({ today, range, picked, onPick }: { today: string; range: RangeKey; picked: string; onPick: (id: string) => void }) {
  const t = useGrokTheme();
  const r = RANGES[range];
  const t0 = dayNo(r.from), t1 = dayNo(r.to);
  const x = (iso: string) => LX + ((dayNo(iso) - t0) / (t1 - t0)) * (W - LX - PAD_R);
  const inRange = (iso: string) => iso >= r.from && iso <= r.to;
  const years: number[] = [];
  for (let y = Number(r.from.slice(0, 4)); y <= Number(r.to.slice(0, 4)); y++) years.push(y);
  // Entries that fall on almost the same spot are stacked: level 0 on the line, then one step above, one below, two
  // above and so on. Each track is given the height its own stack needs, so no dot leaves its lane.
  let yAt = TOP;
  const lanes = TRACKS.map(tr => {
    const placed: { px: number; level: number }[] = [];
    const dots = DATE_ITEMS.filter(it => it.track === tr.key && inRange(it.date)).map(it => {
      const px = x(it.date);
      let level = 0;
      while (placed.some(p => p.level === level && Math.abs(p.px - px) < STEP + 1)) level++;
      placed.push({ px, level });
      return { it, px, off: (level % 2 ? -1 : 1) * Math.ceil(level / 2) * STEP };
    });
    const up = Math.max(0, ...dots.map(d => -d.off)), down = Math.max(0, ...dots.map(d => d.off));
    const mid = yAt + LANE / 2 + up;
    yAt += LANE + up + down;
    return { tr, dots, mid };
  });
  const H = yAt + 22;
  const tx = x(today);
  const key = (id: string) => (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(id); } };
  return (
    <div className="dates-line-wrap">
      <svg className="dates-line" viewBox={`0 0 ${W} ${H}`} width="100%" role="group" aria-label="Time line of the dated rules. Each dot is a date; the list below the line gives the same dates as text.">
        {inRange(today) && <rect x={LX} y={TOP - 14} width={Math.max(0, tx - LX)} height={H - TOP - 8} fill={t.fill.secondary} opacity={0.6} />}
        {years.map(y => {
          const yx = x(`${y}-01-01`);
          return (
            <g key={y} aria-hidden="true">
              <line x1={yx} y1={TOP - 14} x2={yx} y2={H - 22} stroke={t.border.weak} strokeWidth={1} />
              <text x={yx + 4} y={TOP - 20} fontSize={15} fill={t.text.secondary} fontFamily={t.font.family}>{y}</text>
            </g>
          );
        })}
        {lanes.map(({ tr, dots, mid }) => (
          <g key={tr.key} data-track={tr.key}>
            <line x1={LX} y1={mid} x2={W - PAD_R} y2={mid} stroke={t.border.default} strokeWidth={1} />
            <text x={LX - 12} y={mid + 5} textAnchor="end" fontSize={15} fill={t.text.primary} fontFamily={t.font.family}>{tr.name}</text>
            {dots.map(({ it, px, off }) => {
              const cy = mid + off;
              const on = it.id === picked;
              const past = isPast(it, today);
              const col = past ? t.text.secondary : t.text.accent;
              const open = it.firm === "plan";
              return (
                <g key={it.id} data-date={it.id} className="dates-dotg" role="button" tabIndex={0} aria-pressed={on} aria-label={`${it.shown}: ${it.title}`} style={{ cursor: "pointer" }} onClick={() => onPick(it.id)} onKeyDown={key(it.id)}>
                  <title>{`${it.shown}: ${it.title}`}</title>
                  <circle cx={px} cy={cy} r={8} fill="transparent" />
                  {on && <circle cx={px} cy={cy} r={10.5} fill="none" stroke={t.text.primary} strokeWidth={2} />}
                  <circle cx={px} cy={cy} r={5.5} fill={open ? t.bg.base : col} stroke={col} strokeWidth={2.5} strokeDasharray={open ? "3 2.5" : undefined} />
                </g>
              );
            })}
          </g>
        ))}
        {inRange(today) && (
          <g aria-hidden="true">
            <line x1={tx} y1={TOP - 30} x2={tx} y2={H - 20} stroke={t.text.primary} strokeWidth={2} />
            <text x={tx + (tx > W - 190 ? -6 : 6)} y={H - 5} textAnchor={tx > W - 190 ? "end" : "start"} fontSize={15} fontWeight={600} fill={t.text.primary} fontFamily={t.font.family}>{`Today, ${showDay(today)}`}</text>
          </g>
        )}
      </svg>
    </div>
  );
}

function Row({ it, today }: { it: DateItem; today: string }) {
  const href = hrefOf(it);
  const tr = TRACKS.find(x => x.key === it.track);
  // An adopted rule whose date has passed is in force. A plan whose date has passed stays a plan: the page cannot know.
  const firm: Firm = it.firm === "rule" && isPast(it, today) ? "done" : it.firm;
  return (
    <li className="dates-row" data-date-row={it.id}>
      <div className="dates-when"><span className="dates-day">{it.shown}</span><span className="dates-away">{away(it, today)}</span></div>
      <div className="dates-body">
        <div className="dates-title">{it.title}</div>
        <div className="dates-what">{it.what}</div>
        <div className="dates-meta">
          <span className={"dates-firm " + firm} title={FIRM[firm].blurb}>{FIRM[firm].name}</span>
          <span>{tr ? tr.name : ""}</span>
          <span>{it.who}</span>
          <a href={href} onClick={e => { if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); go(href); }}>{`CS ${it.n} · ${LESSONS[it.n - 1].short}`}</a>
        </div>
      </div>
    </li>
  );
}

export function DatesPage({ boot, pick = "", nonce = 0 }: { boot: Boot; pick?: string; nonce?: number }) {
  const today: string = boot.today || (boot.deck && boot.deck.today) || new Date().toISOString().slice(0, 10);
  const next = nextDate(today);
  const [range, setRange] = useState<RangeKey>("all");
  const [track, setTrack] = useState("all");
  const [picked, setPicked] = useState(next ? next.id : DATE_ITEMS[DATE_ITEMS.length - 1].id);
  // A link from the side search names one date (#/dates?d=<id>): show that one, and bring it into view, each time the
  // link is used (the nonce changes even when the address does not).
  useEffect(() => {
    if (!pick || !DATE_ITEMS.some(it => it.id === pick)) return;
    setPicked(pick);
    const id = setTimeout(() => document.getElementById("dates-picked")?.scrollIntoView({ block: "center" }), 60);
    return () => clearTimeout(id);
  }, [pick, nonce]);
  const sel = DATE_ITEMS.find(it => it.id === picked);
  const shown = DATE_ITEMS.filter(it => track === "all" || it.track === track);
  const ahead = shown.filter(it => !isPast(it, today));
  const behind = shown.filter(it => isPast(it, today)).reverse();
  const count = (key: string) => DATE_ITEMS.filter(it => key === "all" || it.track === key).length;
  return (
    <Page title="Key dates: one calendar for the whole field" width="wide" summary="The main dated rules in the lessons on one line, with today marked. The lessons give each date where it belongs; this page puts them side by side so you can see what is already in force and what comes next.">
      <Section>
        {next && <Callout tone="info" lead={`Next: ${next.shown}, ${away(next, today)}`}>{`${next.title}. ${next.what}`}</Callout>}
        <div className="dates-controls">
          <Segmented options={(Object.keys(RANGES) as RangeKey[]).map(k => ({ value: k, label: RANGES[k].name }))} value={range} onChange={v => setRange(v as RangeKey)} />
          <span className="dates-key"><span className="dates-dot done" aria-hidden="true" />Past<span className="dates-dot rule" aria-hidden="true" />Coming, adopted<span className="dates-dot plan" aria-hidden="true" />A plan only</span>
        </div>
        <Line today={today} range={range} picked={picked} onPick={setPicked} />
        {sel && (
          <div className="dates-picked" id="dates-picked" aria-live="polite">
            <ul className="dates-list"><Row it={sel} today={today} /></ul>
          </div>
        )}
        <Text>Choose a dot to read it here; the list below has every date. The dates are the ones the lessons give, checked when each lesson was written. Rules change, so confirm a date with your CA before you plan around it.</Text>
      </Section>
      <Section heading="All dates">
        <Segmented options={[{ value: "all", label: "All", count: count("all") }, ...TRACKS.map(tr => ({ value: tr.key, label: tr.name, count: count(tr.key) }))]} value={track} onChange={setTrack} />
        <h3 className="dates-h">{`Coming up (${ahead.length})`}</h3>
        {ahead.length ? <ul className="dates-list" id="dates-ahead">{ahead.map(it => <Row key={it.id} it={it} today={today} />)}</ul> : <Text>Nothing with a later date in this group.</Text>}
        <h3 className="dates-h">{`Earlier dates (${behind.length})`}</h3>
        {behind.length ? <ul className="dates-list" id="dates-behind">{behind.map(it => <Row key={it.id} it={it} today={today} />)}</ul> : <Text>Nothing earlier in this group.</Text>}
      </Section>
    </Page>
  );
}
