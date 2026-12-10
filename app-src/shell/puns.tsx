/* PKI puns: the dry lines of the app in one place, to flip through and take along.
   The general lines come from cases.json ("sayings"). Each incident case also has a closing line, and that one would
   give the case away, so it joins the pile only once its case is solved. Nothing is stored for this page. */
import { useState } from "react";
import { Page, Section, Button } from "../kit";
import { CASES, SAYINGS, isSolved } from "./cases";
import type { Boot } from "./main";

type Pun = { text: string; from: string };

function CopyLine({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = () => { navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); }).catch(() => {}); };
  return <button type="button" className="linkish" onClick={copy} aria-label={copied ? "Copied" : `Copy: ${text}`} aria-live="polite">{copied ? "Copied" : "Copy"}</button>;
}

export function PunsPage({ boot }: { boot: Boot }) {
  const earned: Pun[] = CASES.filter(c => isSolved(boot, c.id)).map(c => ({ text: c.said, from: `From the incident case "${c.short}"` }));
  const all: Pun[] = [...SAYINGS.map(text => ({ text, from: "" })), ...earned];
  const locked = CASES.length - earned.length;
  const [at, setAt] = useState(() => Math.floor(Math.random() * all.length));
  // another one at random, never the same line twice in a row
  const next = () => setAt(a => (all.length < 2 ? a : (a + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length));
  const pun = all[at % all.length];
  return (
    <Page title="PKI puns" summary="Dry lines from the field. Flip through, and take one with you.">
      <Section>
        <figure className="pun-card" id="pun-card" aria-live="polite">
          <blockquote>{pun.text}</blockquote>
          {pun.from && <figcaption>{pun.from}</figcaption>}
        </figure>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <Button label="Another" variant="primary" onClick={next} />
          <CopyLine text={pun.text} />
        </div>
        <p className="tb-note" style={{ margin: 0 }}>{`${all.length} lines.` + (locked ? ` ${locked} more appear here once you solve the incident case each one closes.` : " That is all of them.")}</p>
      </Section>
      <Section heading="All of them" id="all-puns" collapsible defaultOpen={false}>
        <ul className="pun-list">
          {all.map((p, i) => <li key={i}><span>{p.text}</span><CopyLine text={p.text} /></li>)}
        </ul>
      </Section>
    </Page>
  );
}
