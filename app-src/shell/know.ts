/* What the learner knows, for the "What I know" colors of the maps, worked out from their own quiz results.
   Two things the app already keeps are joined here and nothing new is stored: the questions each carry the lesson section
   (and fold) that explains them, and so does every keyword of the Mind map and the Notes map. A keyword's questions are
   the questions anchored on its part of the lesson. The Tool map asks for the parts its questions link to. */
import type { Q } from "./quiz";

export type KnowState = "known" | "partly" | "missed" | "new" | "none";
export const KNOW_ORDER: KnowState[] = ["known", "partly", "missed", "new", "none"];
export const KNOW_INFO: Record<KnowState, { name: string; blurb: string; color: string }> = {
  known: { name: "Known", blurb: "You have answered every question on this part and none is in your missed deck.", color: "var(--know-known)" },
  partly: { name: "Started", blurb: "You have answered some of the questions on this part, with none missed. Others are not tried yet.", color: "var(--know-partly)" },
  missed: { name: "Missed", blurb: "At least one question on this part is in your missed deck.", color: "var(--know-missed)" },
  new: { name: "Not tried", blurb: "You have not answered a question on this part yet.", color: "var(--know-new)" },
  none: { name: "No question", blurb: "The question bank has no question on this part.", color: "var(--know-none)" },
};

export type Know = { state: KnowState; qids: string[]; total: number; right: number; missed: number; untried: number };
type LeafLike = { s?: string; f?: string[] };
type Stats = Record<string, { correct: number; seen: number }>;

/** One state for a set of questions. A question counts as right once it has been answered and is not in the missed deck:
    it was never missed, or it was missed and then answered correctly often enough to leave the deck. */
export function summarise(qids: string[], stats: Stats, deck: Set<string>): Know {
  let right = 0, missed = 0;
  for (const id of qids) {
    if (deck.has(id)) missed++;
    else if (stats[id] && stats[id].seen > 0) right++;
  }
  const total = qids.length;
  const state: KnowState = !total ? "none" : missed ? "missed" : right === total ? "known" : right ? "partly" : "new";
  return { state, qids, total, right, missed, untried: total - right - missed };
}

/** The questions that belong to each keyword of one lesson. A question goes to the keyword whose fold holds it; when no
    keyword of its section points at that fold, it goes to every keyword of the section. */
export function keywordQuestions(n: number, leaves: LeafLike[], questions: Q[]): string[][] {
  const out: string[][] = leaves.map(() => []);
  for (const q of questions) {
    if (q.topic !== n) continue;
    const qf = q.anchor.folds || [];
    const cand = leaves.map((l, i) => i).filter(i => leaves[i].s === q.anchor.section);
    if (!cand.length) continue;
    const score = (i: number) => { const lf = leaves[i].f || []; return lf.every((x, k) => qf[k] === x) ? lf.length + 1 : 0; };
    const best = Math.max(...cand.map(score));
    for (const i of cand) if (score(i) === best) out[i].push(q.id);
  }
  return out;
}

export type LessonKnow = { lesson: Know; leaves: Know[] };

/** Knowledge for every lesson: index i is lesson i + 1, the same indexing as BRANCHES and LESSONS. */
export function knowledge(branches: { leaves: LeafLike[] }[], questions: Q[], stats: Stats, deckIds: string[]): LessonKnow[] {
  const deck = new Set(deckIds);
  return branches.map((b, i) => {
    const n = i + 1;
    const per = keywordQuestions(n, b.leaves, questions);
    return {
      lesson: summarise(questions.filter(q => q.topic === n).map(q => q.id), stats, deck),
      leaves: per.map(ids => summarise(ids, stats, deck)),
    };
  });
}

/** The questions of whole lessons. */
export const lessonQuestions = (ns: number[], questions: Q[]): string[] => questions.filter(q => ns.includes(q.topic)).map(q => q.id);

/** The questions on parts of lessons, each part given as a link gives it: the lesson, the section and, when the link
    opens folds, those folds. A question inside a deeper fold of such a part belongs to the part too. */
export function partQuestions(parts: { n: number; s: string; f?: string[] }[], questions: Q[]): string[] {
  return questions.filter(q => parts.some(p => q.topic === p.n && q.anchor.section === p.s && (p.f || []).every((x, k) => (q.anchor.folds || [])[k] === x))).map(q => q.id);
}

/** What the reader has done so far, in the form the functions here take. */
export const resultsOf = (boot: { stats?: Stats; deck?: { items: { qid: string }[] } }): { stats: Stats; deck: Set<string> } =>
  ({ stats: boot.stats || {}, deck: new Set(((boot.deck && boot.deck.items) || []).map(d => d.qid)) });

/** The questions to practice: the ones in the missed deck first, then the ones never tried. */
export function gapIds(k: Know, stats: Stats, deck: Set<string>): string[] {
  const missed = k.qids.filter(id => deck.has(id));
  const untried = k.qids.filter(id => !deck.has(id) && !(stats[id] && stats[id].seen > 0));
  return [...missed, ...untried];
}

export function knowText(k: Know): string {
  const q = (n: number) => `${n} question${n === 1 ? "" : "s"}`;
  if (k.state === "none") return "No question on this part yet";
  if (k.state === "new") return `Not tried: ${q(k.total)}`;
  if (k.state === "known") return `Known: ${k.right} of ${k.total} answered right`;
  if (k.state === "partly") return `Started: ${k.right} of ${k.total} answered right, none missed`;
  return `Missed: ${k.missed} in your missed deck, ${k.right} of ${k.total} right`;
}
