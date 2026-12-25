/* The Notes section: twenty lessons on crypto-notes, a public collection of research notes on cryptography, told in plain
   language. It has a map, stages and numbers of its own (NOTE_STAGES in registry.ts), so the mind map, the study path
   and the lesson numbers of the hub stay as they are.
   Three pages: the Notes map, drawn by buzan.tsx like every map of the app; and the people and the words of
   the lessons, gathered from the lessons themselves (notedata.ts). No page lists the lessons a second time: the map and
   the side menu do that, and each lesson links to its own notes. */
import { Page, Section, Text, LinkCards, Input, Table, useMemo, useState } from "../kit";
import { useRoom } from "../kit/figures";
import { BuzanMap, useMapColors } from "./buzan";
import { BRANCHES, stageBranches, STAGE_START, LESSON_KNOW_NOTE } from "../lessons/mindmap";
import { knowledge, resultsOf } from "./know";
import type { Boot } from "./main";
import type { QBank, QuizConfig } from "./quiz";
import { LESSONS, NOTE_STAGES, NOTE_ORDER, levelBlurb, noteNo } from "./registry";
import { NOTES_BEHIND, SOURCE_CARD } from "./notelist";
import { NOTE_PEOPLE, NOTE_TERMS } from "./notedata";
import type { NoteEntry } from "./notedata";

const used = new Set(NOTE_ORDER.flatMap(n => NOTES_BEHIND[n])).size;

export function NotesMap({ boot, questions, start }: { boot: Boot; questions: QBank | null; start: (c: QuizConfig) => void }) {
  const colors = useMapColors(boot);
  const know = useMemo(() => { if (!questions) return null; const r = resultsOf(boot); return knowledge(BRANCHES, questions.questions, r.stats, [...r.deck]); }, [questions, boot]);
  const branches = useMemo(() => stageBranches(NOTE_STAGES, know), [know]);
  return (
    <Page title="Notes map" width="wide" summary="Fresh research on cryptography, told in plain language: what each result says, why it matters, who is behind the ideas and how far to trust it.">
      <Section>
        <Text>Eight stages, in the order of their numbers. Each lesson takes one idea from crypto-notes, a public collection of research notes, and explains it from the start. New here? Begin with 1 and 2: they hold what the other lessons lean on.</Text>
        <LinkCards links={[SOURCE_CARD]} />
        <BuzanMap id="notes-map" label={`Notes map: ${NOTE_ORDER.length} lessons in ${NOTE_STAGES.length} stages`} center={["Crypto-notes"]} sub={`${NOTE_ORDER.length} lessons from ${used} notes`} branches={branches} rightN={4}
          below={{ id: "notes-people", label: "Who is who", href: "#/notes/people", aria: "Who is who: the people the lessons name. Open it." }}
          start={STAGE_START} colors={colors} knowNote={LESSON_KNOW_NOTE} everywhere="all Notes lessons" levelTip={k => levelBlurb(NOTE_ORDER[0], k)} boot={boot} questions={questions} startQuiz={start} />
      </Section>
    </Page>
  );
}

/** A list gathered from the lessons, with a box to narrow it: the people, or the words. On a phone the lessons stand
    under the name, so that the text next to it keeps its room. */
function Gathered({ entries, what, find, placeholder, section }: { entries: NoteEntry[]; what: [string, string]; find: string; placeholder: string; section: string }) {
  const [q, setQ] = useState(""), { box, w } = useRoom(), narrow = w < 520;
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = entries.filter(e => words.every(w => `${e.name} ${e.text}`.toLowerCase().includes(w)));
  const told = (e: NoteEntry) => <span key="in">{e.lessons.map((n, k) => <span key={n}>{k > 0 && ", "}<a href={`#/lesson/${n}?s=${section}`} className="linkish" style={{ whiteSpace: "nowrap" }}>{`Notes ${noteNo(n)}`}</a></span>)}</span>;
  return (
    <>
      <Input label={find} value={q} onChange={setQ} placeholder={placeholder} />
      <div ref={box}>
        {shown.length > 0 && (narrow
          ? <Table columns={what} rows={shown.map(e => [<span key="name">{e.name}<br /><span style={{ fontWeight: 400 }}>{told(e)}</span></span>, e.text])} />
          : <Table columns={[...what, "Told in"]} rows={shown.map(e => [e.name, e.text, told(e)])} />)}
      </div>
      {!shown.length && <Text>Nothing here matches that.</Text>}
    </>
  );
}

export function NotesPeople() {
  return (
    <Page title="Who is who" width="wide" summary={`${NOTE_PEOPLE.length} people from the Notes lessons: what each is known for, and the lessons that tell their part.`}>
      <Section>
        <Text>The notes mostly give surnames. Here is who the main people are, in order of surname. The collection names none of them as an author or a checker of the notes. Claude, who signs the notes, is an AI model and not a person: Notes 1 says more.</Text>
        <Gathered entries={NOTE_PEOPLE} what={["Person", "Known for"]} find="Find a person or a subject" placeholder="hash" section="who-is-who" />
      </Section>
    </Page>
  );
}

export function NotesWords() {
  return (
    <Page title="Words to know" width="wide" summary={`The ${NOTE_TERMS.length} key terms of the Notes lessons in one list, each with its meaning and the lessons that use it.`}>
      <Section>
        <Text>Every Notes lesson ends with its own key terms. This page holds them all, in alphabetical order. For certificates and PKI there is the Glossary under Mind map.</Text>
        <Gathered entries={NOTE_TERMS} what={["Word", "Meaning"]} find="Find a word" placeholder="lattice" section="key-terms" />
      </Section>
    </Page>
  );
}
