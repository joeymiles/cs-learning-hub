/* Practice map: everything there is to practice with, on one map drawn by buzan.tsx like every map of the app.
   Quiz and Missed questions come first, then the incident cases: one branch per area (where the failure shows) and
   one pill per case. This is the one map of the cases; the Incident cases page is their list, and it hangs under the
   center here, as the Glossary does on the Mind map.
   The keywords of a quiz are what its setup page lets the reader choose, those of the missed deck are its boxes, and
   those of a case are the checks it holds, by name only: what a check shows stays in the case (see cases.tsx).
   The side menu lists the same groups under Practice map, with the same numbers and in the same order (main.tsx).
   It adds nothing of its own: every pill and every keyword opens a page that already exists. */
import { useMemo } from "react";
import { Page, Section, Text } from "../kit";
import { BuzanMap, GROUP_START, useMapColors } from "./buzan";
import type { MapBranch, MapItem, MapWord } from "./buzan";
import { CASES, casesByArea, solvedCount } from "./cases";
import { lessonQuestions, resultsOf, summarise } from "./know";
import type { Know, KnowState } from "./know";
import { isNote, lessonTag } from "./registry";
import type { Boot } from "./main";
import type { QBank, QuizConfig } from "./quiz";

/** What every quiz setup lets the reader choose, whatever the quiz is about. */
const FILTERS = [
  { label: "Difficulty", text: "Easy, medium or hard, or all of them." },
  { label: "Question format", text: "One kind, such as Multiple choice or Put in order, or all of them." },
  { label: "Length", text: "5, 10 or 20 questions, or all that match." },
];
/** The way of a missed question through its deck. */
const BOXES = [
  { label: "Box 1", text: "A missed question lands here and comes back after 1 day." },
  { label: "Box 2", text: "Right on its day: it comes back after 3 days." },
  { label: "Box 3", text: "Right again: it comes back after 7 days." },
  { label: "Mastered", text: "Right a third time: it leaves the deck. A wrong answer sends it back to box 1." },
];

/** What the legend of "What I know" says here, where a pill is a quiz, the missed deck or a case. */
const RESULTS: Record<KnowState, string> = {
  known: "Every question answered and none in your missed deck, or a case you have solved.",
  partly: "Some of the questions answered, with none missed.",
  missed: "At least one question is in your missed deck.",
  new: "No question answered yet, or a case you have not solved.",
  none: "There is no question to answer.",
};
/** A quiz names the lessons its questions come from, and for a case those would point to the cause. */
const LATER = { label: "Quiz once solved", why: "The quiz on a case takes questions from the lessons behind it. Those would give the cause away, so it comes once the case is solved." };

/** quizTopic: the lesson last quizzed by itself, so that this map's pill and the menu's entry of the same name open the same page. */
export function PracticeMap({ boot, questions, quizTopic = 1, start }: { boot: Boot; questions: QBank | null; quizTopic?: number; start: (c: QuizConfig) => void }) {
  const colors = useMapColors(boot);
  const solved = solvedCount(boot);
  const areas = useMemo(() => casesByArea(boot), [boot]);
  const branches = useMemo((): MapBranch[] => {
    const bank = questions ? questions.questions : null, r = resultsOf(boot), due = boot.deck?.dueCount || 0;
    const know = (ids: string[] | null): Know | undefined => (ids ? summarise(ids, r.stats, r.deck) : undefined);
    // The mixed quiz opens on the study lessons, so its pill counts their questions.
    const study = know(bank && bank.filter(q => !isNote(q.topic)).map(q => q.id));
    const one = know(bank && lessonQuestions([quizTopic], bank));
    // an empty deck has no result: it is not a part of the lessons that lacks questions
    const deck = know(bank && bank.filter(q => r.deck.has(q.id)).map(q => q.id)), missed = deck && deck.total ? deck : undefined;
    const inDeck = deck && (missed ? `${missed.total} in the deck, ${due} due now` : "No missed question");
    const quiz = (id: string, label: string, href: string, words: MapWord[], k: Know | undefined, says: string | undefined): MapItem => ({
      id, label, name: label, hint: `${label}. This is what you can choose before it starts.`, level: "all", href, open: "Open quiz setup →", enter: "open quiz setup ›",
      words: [...words, ...FILTERS.map(f => ({ ...f, href }))], know: k, says,
    });
    const group = (n: number, name: string, what: string) => ({ name, title: `Group ${n} · ${name}`, back: `Back to group ${n}`, hint: `Group ${n} · ${name}. ${what}` });
    const topic = `#/quiz?topic=${quizTopic}`, again = "#/quiz?mode=missed";
    return [
      { id: "quiz", ...group(1, "Quiz", "Click a quiz to see what you can choose."), ask: "What do I remember?", holds: "3 quizzes", items: [
        quiz("quiz-mixed", "Mixed quiz", "#/quiz", [
          { label: "Study lessons", text: "Questions from across the study lessons.", href: "#/quiz" },
          { label: "Notes lessons", text: "Questions from across the Notes lessons. A mixed quiz takes one or the other, never both.", href: "#/quiz?from=notes" },
        ], study, study && `${study.right} of ${study.total} study questions right`),
        quiz("quiz-lesson", "Quiz one lesson", topic, [{ label: "The lesson", text: "Any one lesson, from the study lessons or from Notes.", href: topic }], one, one && `${lessonTag(quizTopic)}: ${one.right} of ${one.total} questions right`),
        quiz("quiz-missed", "Quiz missed only", again, [
          { label: "Due now", text: "Missed questions whose day has come. A right answer moves a question up one box.", href: again },
          { label: "Whole deck", text: "Every missed question, due or not. A right answer before its day moves nothing up.", href: again },
        ], missed, inDeck),
      ] },
      { id: "missed", ...group(2, "Missed questions", "Click the pill to see how the deck brings a question back."), ask: "What did I get wrong?", holds: "1 deck", items: [{
        id: "missed-deck", label: due ? `Missed deck · ${due} due now` : "Missed deck", name: "Missed deck", hint: "Missed deck. A question you missed comes back until you know it.", level: "all", href: "#/missed",
        open: "Open missed questions →", enter: "open missed questions ›", words: BOXES.map(x => ({ ...x, href: "#/missed" })), know: missed, says: inDeck,
      }] },
      // One branch per area of incident cases, one pill per case. A solved case says so on its pill, and the second
      // line of the branch counts them. A branch says where a failure shows, never why (see cases.tsx).
      ...areas.map((a, i): MapBranch => ({
        id: a.id, ...group(i + 3, a.name, "Click a case to see the checks it holds."), ask: `Incident cases · ${a.solved} of ${a.cases.length} solved`, holds: `${a.cases.length} cases`,
        items: a.cases.map(c => ({
          id: c.id, label: c.solved ? `${c.short} · solved` : c.short, name: c.short, hint: `${c.short}. These are the checks you can open in this case. What each one shows is in the case.`,
          level: c.level, href: `#/cases/${c.id}`, open: "Open this case →", enter: "open case ›", words: c.checks.map(k => ({ label: k.short, text: k.label, href: `#/cases/${c.id}` })),
          // a case is solved or it is not; the quiz on its gaps takes the lessons the case names, once it is solved
          know: bank ? { state: c.solved ? "known" as const : "new" as const, qids: [], total: 1, right: c.solved ? 1 : 0, missed: 0, untried: c.solved ? 0 : 1 } : undefined,
          says: c.solved ? "Solved" : "Not solved yet", quiz: bank && c.solved ? lessonQuestions(c.lessons, bank) : [], later: c.solved ? undefined : LATER,
        })),
      })),
    ];
  }, [boot, questions, quizTopic, areas]);
  return (
    <Page title="Practice map" width="wide" summary="Everything to practice with: the quiz, the questions you missed and the incident cases.">
      <Section>
        <Text>Pick how to practice. A quiz asks what you remember. An incident case gives you a failure and asks what broke.</Text>
        <BuzanMap id="practice-map" label={`Practice map: the quiz, the missed questions and the ${CASES.length} incident cases in ${areas.length} areas`} center={["Practice"]} sub={`${solved} of ${CASES.length} cases solved`} branches={branches} rightN={3}
          below={{ id: "cases-page", label: "Incident cases", href: "#/cases", aria: "Incident cases. The list of every case, and how the cases work. Open it." }}
          start={GROUP_START} colors={colors} knowNote="The numbers above count pills. The bar on a quiz shows its questions: right answers first, then missed ones. A question counts as right once you have answered it and it is not in your missed deck. A case counts as known once you have solved it. Its quiz comes only then, because the lessons behind a case would give the cause away."
          everywhere="the whole Practice map" knowTip={k => RESULTS[k]} boot={boot} questions={questions} startQuiz={start} />
      </Section>
    </Page>
  );
}
