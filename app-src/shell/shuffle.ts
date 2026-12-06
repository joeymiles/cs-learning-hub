/* Quiz randomisation (1.2.0). Everything here works on positions only; answers, scoring, History and the
   missed-question deck stay keyed by stable question ids and original option indexes. */
export type Rnd = () => number;

/** Fisher–Yates shuffle of a copy. */
export function shuffle<T>(a: readonly T[], rnd: Rnd = Math.random): T[] {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

export function sameOrder<T>(a: readonly T[] | null | undefined, b: readonly T[] | null | undefined): boolean {
  return !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Shuffle, but never return exactly `avoid` when that is possible (2+ items that are not all equal). */
export function shuffleAvoiding<T>(a: readonly T[], avoid: readonly T[] | null | undefined, rnd: Rnd = Math.random): T[] {
  let r = shuffle(a, rnd);
  if (a.length < 2 || !avoid || !sameOrder(r, avoid)) return r;
  for (let k = 0; k < 8 && sameOrder(r, avoid); k++) r = shuffle(a, rnd);
  if (sameOrder(r, avoid)) { const s = r.slice(1).concat(r[0]); if (!sameOrder(s, avoid)) r = s; }
  return r;
}

/** Starting rows for an "order" question: a permutation of 0..n-1 that is never already solved (n >= 2). */
export function startingOrder(n: number, rnd: Rnd = Math.random): number[] {
  const id = Array.from({ length: n }, (_, i) => i);
  return shuffleAvoiding(id, id, rnd);
}

/* Question order for each quiz start or retake. In-memory only (resets when the app closes). */
const LAST = new Map<string, string[]>();
const keyOf = (ids: readonly string[]) => ids.slice().sort().join("|");

/** Random order for this run, never the same order as `prev` (e.g. the attempt being retaken) or as the
    last run of the same set of questions in this session. */
export function runOrder(ids: readonly string[], prev?: readonly string[] | null, rnd: Rnd = Math.random): string[] {
  const k = keyOf(ids);
  const avoid = prev && prev.length === ids.length ? prev : LAST.get(k);
  const out = shuffleAvoiding(ids, avoid, rnd);
  if (prev && prev.length === ids.length && LAST.get(k) && sameOrder(out, LAST.get(k)) && ids.length > 2) {
    // also step away from the last in-session order when we can
    const again = shuffleAvoiding(ids, LAST.get(k), rnd);
    if (!sameOrder(again, prev)) { LAST.set(k, again); return again; }
  }
  LAST.set(k, out);
  return out;
}
export function _resetRunMemory() { LAST.clear(); }
