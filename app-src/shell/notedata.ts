/* The people and the words of the Notes lessons, for the pages "Who is who" and "Words to know" and for the search.
   Each lesson lists its own (PEOPLE and TERMS); here every person and every word stands once, with the lessons that
   have it. Two lessons must describe the same person, or explain the same word, with the same text:
   tooling/build_text.cjs stops the build when they do not. */
import type { Person, Term } from "../kit/figures";
import { PEOPLE as P22, TERMS as T22 } from "../lessons/lesson22";
import { PEOPLE as P23, TERMS as T23 } from "../lessons/lesson23";
import { PEOPLE as P24, TERMS as T24 } from "../lessons/lesson24";
import { PEOPLE as P25, TERMS as T25 } from "../lessons/lesson25";
import { PEOPLE as P26, TERMS as T26 } from "../lessons/lesson26";
import { PEOPLE as P27, TERMS as T27 } from "../lessons/lesson27";
import { PEOPLE as P28, TERMS as T28 } from "../lessons/lesson28";
import { PEOPLE as P29, TERMS as T29 } from "../lessons/lesson29";
import { PEOPLE as P30, TERMS as T30 } from "../lessons/lesson30";
import { PEOPLE as P31, TERMS as T31 } from "../lessons/lesson31";
import { PEOPLE as P32, TERMS as T32 } from "../lessons/lesson32";
import { PEOPLE as P33, TERMS as T33 } from "../lessons/lesson33";
import { PEOPLE as P34, TERMS as T34 } from "../lessons/lesson34";
import { PEOPLE as P35, TERMS as T35 } from "../lessons/lesson35";
import { PEOPLE as P36, TERMS as T36 } from "../lessons/lesson36";
import { PEOPLE as P37, TERMS as T37 } from "../lessons/lesson37";
import { PEOPLE as P38, TERMS as T38 } from "../lessons/lesson38";
import { PEOPLE as P39, TERMS as T39 } from "../lessons/lesson39";
import { PEOPLE as P40, TERMS as T40 } from "../lessons/lesson40";
import { PEOPLE as P41, TERMS as T41 } from "../lessons/lesson41";

export const NOTE_PARTS: { n: number; people: Person[]; terms: Term[] }[] = [
  { n: 22, people: P22, terms: T22 },
  { n: 23, people: P23, terms: T23 },
  { n: 24, people: P24, terms: T24 },
  { n: 25, people: P25, terms: T25 },
  { n: 26, people: P26, terms: T26 },
  { n: 27, people: P27, terms: T27 },
  { n: 28, people: P28, terms: T28 },
  { n: 29, people: P29, terms: T29 },
  { n: 30, people: P30, terms: T30 },
  { n: 31, people: P31, terms: T31 },
  { n: 32, people: P32, terms: T32 },
  { n: 33, people: P33, terms: T33 },
  { n: 34, people: P34, terms: T34 },
  { n: 35, people: P35, terms: T35 },
  { n: 36, people: P36, terms: T36 },
  { n: 37, people: P37, terms: T37 },
  { n: 38, people: P38, terms: T38 },
  { n: 39, people: P39, terms: T39 },
  { n: 40, people: P40, terms: T40 },
  { n: 41, people: P41, terms: T41 },
];

export type NoteEntry = { name: string; text: string; lessons: number[] };
function gather(rows: [number, string, string][], key: (name: string) => string): NoteEntry[] {
  const all = new Map<string, NoteEntry>();
  for (const [n, name, text] of rows) {
    const had = all.get(name);
    if (had) had.lessons.push(n); else all.set(name, { name, text, lessons: [n] });
  }
  return [...all.values()].sort((a, b) => key(a.name).localeCompare(key(b.name)) || a.name.localeCompare(b.name));
}
/** "Ralph Merkle" sorts under Merkle. A name can carry its years: "Steven Rudich (1961 to 2024)". A "Van" or "De" with a
    capital belongs to the surname (Gilles Van Assche), and a small one does not (Leonardo de Moura). */
const surname = (name: string) => /(?:(?:Van|Von|De|Di) )?\S+$/.exec(name.replace(/ \([^)]*\)$/, ""))![0];
export const NOTE_PEOPLE: NoteEntry[] = gather(NOTE_PARTS.flatMap(p => p.people.map(x => [p.n, x.name, x.known] as [number, string, string])), surname);
export const NOTE_TERMS: NoteEntry[] = gather(NOTE_PARTS.flatMap(p => p.terms.map(x => [p.n, x[0], x[1]] as [number, string, string])), name => name.toLowerCase());
