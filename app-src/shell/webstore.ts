/* Browser-only progress for the static site. Mirrors the desktop server's Leitner schedule
   (app/server.py: LEITNER_GAPS, apply_answer_to_deck, save_attempt) and keeps it in localStorage.
   Lesson text and questions are not stored here; the build copies them from app-src and questions.json. */

import { QID_SCHEME, QID_RENAMES } from "./qidmap";

export const STORAGE_KEY = "cslh.web.v1";
// Which question-id scheme the saved progress uses. It has its own key, outside the saved state, so an older copy of
// the app that is still cached in a browser cannot drop it when it rewrites the state. No key means scheme 3: that
// is what every browser saved before version 1.6.0.
export const QID_KEY = "cslh.web.qid";
export const LEITNER_GAPS: Record<number, number> = { 1: 1, 2: 3, 3: 7 };
export const GRADUATE_AFTER_BOX = 3;

export type DeckRow = { qid: string; box: number; due: string; added_at: string; last_seen: string; misses: number };
export type Grad = { qid: string; at: string };
export type AttemptItem = { pos: number; qid: string; correct: number; given: string };
export type Attempt = {
  id: number; started_at: string; finished_at: string; mode: string; label: string;
  filters: string; total: number; correct: number; retake_of: number | null; items: AttemptItem[];
};
export type CaseMark = { solved: boolean; checks: number; tries: number; proven: boolean };
export type Settings = { theme?: string; quizLength?: string; mapMode?: string; cases?: Record<string, CaseMark> };

/** Keep only well-formed case marks: the saved text can come from an older or a damaged copy. */
export function cleanCases(v: unknown): Record<string, CaseMark> {
  const out: Record<string, CaseMark> = {};
  if (!v || typeof v !== "object") return out;
  for (const [k, m] of Object.entries(v as Record<string, any>)) {
    if (!/^[a-z0-9-]{1,60}$/.test(k) || !m || typeof m !== "object") continue;
    out[k] = { solved: !!m.solved, checks: Math.max(0, Math.min(99, Number(m.checks) || 0)), tries: Math.max(0, Math.min(99, Number(m.tries) || 0)), proven: m.proven !== false };
  }
  return out;
}
export type State = { v: 1; settings: Settings; attempts: Attempt[]; nextId: number; deck: DeckRow[]; graduated: Grad[] };

const APP_NAME = "CS Learning Hub";
const APP_FULL_NAME = "Cryptographic Services Learning Hub";

export function emptyState(): State {
  return { v: 1, settings: {}, attempts: [], nextId: 1, deck: [], graduated: [] };
}

export function addDays(iso: string, n: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error("bad date");
  const dt = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  dt.setUTCDate(dt.getUTCDate() + n);
  return dt.toISOString().slice(0, 10);
}

export function localToday(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

export function localNow(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${localToday(now)}T${p(now.getHours())}:${p(now.getMinutes())}:${p(now.getSeconds())}`;
}

export function applyAnswer(deck: DeckRow[], graduated: Grad[], qid: string, correct: boolean, day: string): { deck: DeckRow[]; graduated: Grad[]; outcome: string } {
  const row = deck.find(r => r.qid === qid);
  if (!correct) {
    const due = addDays(day, LEITNER_GAPS[1]);
    if (row) {
      return {
        deck: deck.map(r => r.qid === qid ? { ...r, box: 1, due, last_seen: day, misses: r.misses + 1 } : r),
        graduated, outcome: "reset",
      };
    }
    return { deck: [...deck, { qid, box: 1, due, added_at: day, last_seen: day, misses: 1 }], graduated, outcome: "added" };
  }
  if (!row) return { deck, graduated, outcome: "none" };
  if (row.due > day) {
    return { deck: deck.map(r => r.qid === qid ? { ...r, last_seen: day } : r), graduated, outcome: "early" };
  }
  if (row.box >= GRADUATE_AFTER_BOX) {
    return { deck: deck.filter(r => r.qid !== qid), graduated: [...graduated, { qid, at: day }], outcome: "graduated" };
  }
  const nb = row.box + 1;
  const due = addDays(day, LEITNER_GAPS[nb]);
  return { deck: deck.map(r => r.qid === qid ? { ...r, box: nb, due, last_seen: day } : r), graduated, outcome: `box${nb}` };
}

/** Rename question ids in saved progress (history, the missed deck, the mastered list). Each id is looked up once in
 *  the map, so a new id that equals another old id cannot be renamed twice. Returns the text unchanged when it is not
 *  a saved state or nothing in it needs renaming. */
export function renameQids(raw: string, map: Record<string, string>): string {
  let v: any;
  try { v = JSON.parse(raw); } catch { return raw; }
  if (!v || typeof v !== "object" || !Array.isArray(v.attempts) || !Array.isArray(v.deck) || !Array.isArray(v.graduated)) return raw;
  let changed = 0;
  const to = (q: unknown): unknown => { if (typeof q === "string" && Object.prototype.hasOwnProperty.call(map, q)) { changed++; return map[q]; } return q; };
  for (const a of v.attempts) if (a && Array.isArray(a.items)) for (const it of a.items) if (it && typeof it === "object") it.qid = to(it.qid);
  // the deck holds one row per question: if a row with the new id is already there, it wins. The mastered list can
  // hold a question more than once (mastered, missed, mastered again), so its rows are only renamed, never dropped.
  const merge = (rows: any[]) => {
    const kept = new Set(rows.filter(r => r && !Object.prototype.hasOwnProperty.call(map, r.qid)).map(r => r.qid));
    const out: any[] = [];
    for (const r of rows) {
      if (!r || typeof r !== "object") continue;
      const next = to(r.qid);
      if (next !== r.qid) { if (kept.has(next)) continue; kept.add(next); r.qid = next; }
      out.push(r);
    }
    return out;
  };
  v.deck = merge(v.deck);
  for (const g of v.graduated) if (g && typeof g === "object") g.qid = to(g.qid);
  return changed ? JSON.stringify(v) : raw;
}

/** Bring saved progress up to the current question-id scheme. Called before the store first reads the state, on every
 *  start: a tab that was left open from before an update can still write old ids after another tab has renamed them, so
 *  the marker alone is not proof that no old id is left. Renaming again is safe because a retired id is never reused,
 *  and it does nothing when no old id is found. */
export function upgradeSavedIds(store: { getItem: (k: string) => string | null; setItem: (k: string, v: string) => void }): "current" | "renamed" | "marked" {
  const at = Number(store.getItem(QID_KEY) || "3");
  const raw = store.getItem(STORAGE_KEY);
  const next = raw ? renameQids(raw, QID_RENAMES) : raw;
  const renamed = !!raw && !!next && next !== raw;
  if (renamed) store.setItem(STORAGE_KEY, next as string);
  if (at < QID_SCHEME) store.setItem(QID_KEY, String(QID_SCHEME));
  return renamed ? "renamed" : at >= QID_SCHEME ? "current" : "marked";
}

export function loadState(raw: string | null): State {
  if (!raw) return emptyState();
  try {
    const v = JSON.parse(raw);
    if (!v || typeof v !== "object" || v.v !== 1 || !Array.isArray(v.attempts) || !Array.isArray(v.deck) || !Array.isArray(v.graduated)) return emptyState();
    const settings: Settings = {};
    if (v.settings && typeof v.settings === "object") {
      if (typeof v.settings.theme === "string") settings.theme = v.settings.theme;
      if (typeof v.settings.quizLength === "string") settings.quizLength = v.settings.quizLength;
      if (v.settings.mapMode === "know" || v.settings.mapMode === "level") settings.mapMode = v.settings.mapMode;
      if (v.settings.cases && typeof v.settings.cases === "object") settings.cases = cleanCases(v.settings.cases);
    }
    const nextId = Number.isInteger(v.nextId) && v.nextId > 0 ? v.nextId : 1;
    return { v: 1, settings, attempts: v.attempts, nextId, deck: v.deck, graduated: v.graduated };
  } catch {
    return emptyState();
  }
}

function deckView(state: State, day: string) {
  const items = state.deck.map(r => ({ ...r, isDue: r.due <= day }))
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.qid < b.qid ? -1 : a.qid > b.qid ? 1 : 0));
  return {
    today: day, items, dueCount: items.filter(i => i.isDue).length, graduated: state.graduated.length,
    schedule: { gaps: LEITNER_GAPS, graduateAfterBox: GRADUATE_AFTER_BOX },
  };
}

function questionStats(state: State): Record<string, { correct: number; seen: number }> {
  const stats: Record<string, { correct: number; seen: number }> = {};
  for (const a of state.attempts) {
    for (const it of a.items || []) {
      const s = stats[it.qid] || { correct: 0, seen: 0 };
      s.correct += it.correct ? 1 : 0;
      s.seen += 1;
      stats[it.qid] = s;
    }
  }
  return stats;
}

function bootstrap(state: State, day: string, version: string) {
  return {
    app: APP_NAME, fullName: APP_FULL_NAME, version, dataDir: "", dbPath: "", rootDir: "",
    settings: state.settings, windows: false, today: day, deck: deckView(state, day), stats: questionStats(state),
  };
}

type ItemIn = { qid?: unknown; correct?: unknown; given?: unknown };

function saveAttempt(state: State, body: Record<string, unknown>, day: string, finishedAt: string): { state: State; result: { id: number; correct: number; total: number; deck: Record<string, string> } } {
  const items = body.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > 500) throw new Error("items must be a non-empty list");
  const mode = String(body.mode ?? "mixed").slice(0, 40);
  const label = String(body.label ?? "").slice(0, 200);
  let filters = "{}";
  try { filters = JSON.stringify(body.filters ?? {}).slice(0, 2000); }
  catch { throw new Error("filters must be JSON"); }
  const started = String(body.startedAt || finishedAt).slice(0, 40);
  const retakeOf = typeof body.retakeOf === "number" && Number.isInteger(body.retakeOf) ? body.retakeOf : null;
  const clean: AttemptItem[] = [];
  for (let pos = 0; pos < items.length; pos++) {
    const it = items[pos] as ItemIn;
    const qid = String(it?.qid ?? "").slice(0, 40);
    if (!qid) throw new Error("missing qid");
    let given = "null";
    try { given = JSON.stringify(it.given ?? null).slice(0, 1000); }
    catch { given = "null"; }
    clean.push({ pos, qid, correct: it.correct ? 1 : 0, given });
  }
  let deck = state.deck;
  let graduated = state.graduated;
  const outcomes: Record<string, string> = {};
  for (const it of clean) {
    const step = applyAnswer(deck, graduated, it.qid, !!it.correct, day);
    deck = step.deck; graduated = step.graduated; outcomes[it.qid] = step.outcome;
  }
  const correct = clean.reduce((n, it) => n + it.correct, 0);
  const id = state.nextId;
  const attempt: Attempt = {
    id, started_at: started, finished_at: finishedAt, mode, label, filters,
    total: clean.length, correct, retake_of: retakeOf, items: clean,
  };
  return {
    state: { ...state, deck, graduated, nextId: id + 1, attempts: [...state.attempts, attempt] },
    result: { id, correct, total: clean.length, deck: outcomes },
  };
}

export type Store = {
  get: (path: string, day: string) => unknown;
  post: (path: string, body: unknown, day: string) => unknown;
};

export function createStore(opts: { load: () => string | null; save: (raw: string) => void; version: string; now?: () => string }): Store {
  const read = () => loadState(opts.load());
  const write = (s: State) => opts.save(JSON.stringify(s));
  const now = () => (opts.now ? opts.now() : localNow());
  return {
    get(path: string, day: string) {
      const state = read();
      if (path === "/api/bootstrap") return bootstrap(state, day, opts.version);
      if (path === "/api/deck") return deckView(state, day);
      if (path === "/api/attempts") {
        const attempts = [...state.attempts].sort((a, b) => b.id - a.id).slice(0, 1000)
          .map(({ items: _items, ...rest }) => rest);
        return { attempts };
      }
      if (path.startsWith("/api/attempts/")) {
        const id = Number(path.slice("/api/attempts/".length));
        const a = state.attempts.find(x => x.id === id);
        if (!a) { const err = new Error("not found"); (err as Error & { status: number }).status = 404; throw err; }
        return { ...a, items: [...a.items].sort((x, y) => x.pos - y.pos) };
      }
      throw new Error(`${path}: HTTP 404`);
    },
    post(path: string, body: unknown, day: string) {
      const b = body && typeof body === "object" ? body as Record<string, unknown> : {};
      const state = read();
      if (path === "/api/attempts") {
        const saved = saveAttempt(state, b, day, now());
        write(saved.state);
        return saved.result;
      }
      if (path === "/api/settings") {
        const settings = { ...state.settings };
        if (typeof b.theme === "string") settings.theme = b.theme;
        if (typeof b.quizLength === "string") settings.quizLength = b.quizLength;
        if (b.mapMode === "know" || b.mapMode === "level") settings.mapMode = b.mapMode;
        if (b.cases && typeof b.cases === "object") settings.cases = cleanCases(b.cases);
        write({ ...state, settings });
        return settings;
      }
      if (path === "/api/history/clear") {
        if (b.confirm !== "RESET" && b.confirm !== "CLEAR") throw new Error("confirmation missing");
        const kept = { ...state.settings };
        delete kept.cases;      // solved marks on incident cases are progress too
        write({ ...state, settings: kept, attempts: [], deck: [], graduated: [], nextId: state.nextId });
        return { ok: true };
      }
      if (path === "/api/client-log") return { ok: true };
      if (path === "/api/quit" || path === "/api/uninstall" || path === "/api/shortcut") throw new Error("Not available on the web version");
      throw new Error(`${path}: HTTP 404`);
    },
  };
}

declare const __CSLH_VERSION__: string;

function bundleVersion(): string {
  return typeof __CSLH_VERSION__ === "string" ? __CSLH_VERSION__ : "";
}

let browser: Store | null = null;
const memoryFallback = { raw: null as string | null };

function browserStore(): Store {
  if (!browser) {
    try { upgradeSavedIds(localStorage); } catch { /* storage is not available (private mode): nothing saved to rename */ }
    browser = createStore({
      version: bundleVersion(),
      load: () => {
        try { return localStorage.getItem(STORAGE_KEY); }
        catch { return memoryFallback.raw; }
      },
      save: (raw) => {
        memoryFallback.raw = raw;
        try { localStorage.setItem(STORAGE_KEY, raw); }
        catch { /* private mode: this tab still keeps the write */ }
      },
    });
  }
  return browser;
}

export async function webGet<T>(path: string): Promise<T> {
  if (path === "/questions.json") {
    const r = await fetch(new URL("questions.json", document.baseURI).href, { cache: "no-store" });
    if (!r.ok) throw new Error(`questions.json: HTTP ${r.status}`);
    return r.json();
  }
  return browserStore().get(path, localToday()) as T;
}

export async function webPost<T>(path: string, body: unknown): Promise<T> {
  return browserStore().post(path, body, localToday()) as T;
}
