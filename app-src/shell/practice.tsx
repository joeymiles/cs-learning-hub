/* Practice map: everything there is to practise with, on one map drawn like the mind map and the Tool map: numbered
   branches read clockwise from the top right, one pill per item, and a pill has the colour of its level.
   Quiz and Missed questions come first, then the incident cases: one branch per area (where the failure shows) and
   one pill per case. This is the one map of the cases; the Incident cases page is their list, and it hangs under the
   centre here, as the Glossary does on the mind map.
   The side menu lists the same groups under Practice map, with the same numbers and in the same order (main.tsx).
   It adds nothing of its own: every pill opens a page that already exists. */
import { Page, Section, Text } from "../kit";
import { BuzanMap, EVERY_LEVEL_FILL } from "./buzan";
import type { BuzanBranch } from "./buzan";
import { CASES, casesByArea, solvedCount } from "./cases";
import { LEVEL_INFO, LEVEL_KEYS } from "./registry";
import type { Boot } from "./main";
import type { QBank } from "./quiz";

/** What the legend says about a pill that is not tied to one level. */
const EVERY_LEVEL = { name: "Every level", blurb: "A quiz draws on every lesson, so it has no single level." };

export function PracticeMap({ boot, questions }: { boot: Boot; questions: QBank | null }) {
  const total = questions ? questions.questions.length : 0;
  const due = boot.deck?.dueCount || 0;
  const solved = solvedCount(boot);
  const areas = casesByArea(boot);
  const review = due ? `Review ${due} due now` : "Review missed questions";
  const branches: BuzanBranch[] = [
    { id: "quiz", name: "Quiz", ask: "What do I remember?", items: [
      { id: "quiz-mixed", label: "Mixed quiz", color: EVERY_LEVEL_FILL, href: "#/quiz", aria: `Mixed quiz. Every level${total ? `, ${total} questions in the bank` : ""}. Open the quiz setup.` },
      { id: "quiz-lesson", label: "Quiz one lesson", color: EVERY_LEVEL_FILL, href: "#/quiz?topic=1", aria: "Quiz one lesson. Every level. Open the quiz setup and pick the lesson." },
      { id: "quiz-missed", label: "Quiz missed only", color: EVERY_LEVEL_FILL, href: "#/quiz?mode=missed", aria: "Quiz missed only. Every level. Open the quiz setup with only the questions you missed." },
    ] },
    { id: "missed", name: "Missed questions", ask: "What did I get wrong?", items: [
      { id: "missed-deck", label: review, color: EVERY_LEVEL_FILL, href: "#/missed", aria: `${review}. Missed questions, every level. Open the review.` },
    ] },
    // One branch per area of incident cases, one pill per case. A solved case says so on its pill, and the second
    // line of the branch counts them. A branch says where a failure shows, never why (see cases.tsx).
    ...areas.map(a => ({
      id: a.id, name: a.name, ask: `Incident cases · ${a.solved} of ${a.cases.length} solved`,
      items: a.cases.map(c => ({
        id: c.id, label: c.solved ? `${c.short} · solved` : c.short, color: LEVEL_INFO[c.level].color, href: `#/cases/${c.id}`,
        aria: `Incident case: ${c.short}. ${LEVEL_INFO[c.level].name} level. ${c.solved ? "Solved" : "Not solved yet"}. Open this case.`,
      })),
    })),
  ];
  // only the levels that are on the map
  const levels = LEVEL_KEYS.filter(k => CASES.some(c => c.level === k));
  return (
    <Page title="Practice map" width="wide" summary="Everything to practise with: the quiz, the questions you missed and the incident cases.">
      <Section>
        <Text>Pick how to practise. A quiz asks what you remember. An incident case gives you a failure and asks what broke.</Text>
        <div className="lv-legend" id="practice-legend">
          <span>Colour: the level</span>
          {levels.map(k => <span key={k} className="lv-chip" data-level={k} title={LEVEL_INFO[k].blurb}>{LEVEL_INFO[k].name}</span>)}
          <span className="lv-chip" data-level="all" title={EVERY_LEVEL.blurb}>{EVERY_LEVEL.name}</span>
        </div>
        <BuzanMap id="practice-map" label={`Practice map: the quiz, the missed questions and the ${CASES.length} incident cases in ${areas.length} areas`} centre="Practice" sub={`${solved} of ${CASES.length} cases solved`} branches={branches} rightN={3}
          below={{ id: "cases-page", label: "Incident cases", href: "#/cases", aria: "Incident cases. The list of every case, and how the cases work. Open it." }}
          note="The map needs a wider window. The links below lead to the same pages." />
        {/* shown by CSS only where the map is hidden (760px and below) */}
        <p className="buzan-links" id="practice-links">
          <a href="#/quiz">Mixed quiz</a>
          <a href="#/quiz?topic=1">Quiz one lesson</a>
          <a href="#/quiz?mode=missed">Quiz missed only</a>
          <a href="#/missed">{`Missed questions · ${due} due now`}</a>
          <a href="#/cases">{`Incident cases · ${solved} of ${CASES.length} solved`}</a>
        </p>
      </Section>
    </Page>
  );
}
