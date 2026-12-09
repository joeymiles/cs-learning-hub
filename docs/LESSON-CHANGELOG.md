# CS Learning Hub · lesson changelog

Source: the 17 original PKI study Pages (HSMs, Java and EJBCA were added later), the PKI Mind Map and the Learning Hub, read on 5 Dec 2026.
The lessons were later edited on 5 Dec 2026 in a content scrub, described at the end. Everything below applies to the app copy in `app-src/`.

## 9 Dec 2026 · version 1.6.0: CS 18 split in two, CS 7 reordered, a lesson map on every lesson

Version 1.5.1 left three things as "larger than a fix". This version does them. There are now 21 lessons (20 study lessons and the glossary) and 202 questions.

- **CS 18 is split into CS 18 and a new CS 21.** The structure review found CS 18 was two lessons in one.
  - **CS 18 · Post-quantum cryptography: the threat, the algorithms, hybrid key exchange and timelines** keeps "In plain English", "Harvest now, decrypt later", "The NIST post-quantum standards", "Hybrid key exchange" and "Timelines". The "December 2026 headlines" section moved from second place to the end of the lesson. Its level is now Intermediate (it was Advanced because of the certificate half).
  - **CS 21 · Post-quantum certificates: the size problem, Merkle Tree Certificates, turducken and hash-based signatures** holds "The certificate size problem", "Merkle Tree Certificates (MTC)", "Embedded Alternate Issuer Certificates (turducken)" and "Stateful hash-based signatures: LMS and XMSS", moved word for word with their animations, key terms and sources. LMS and XMSS now come last, as the signature family for firmware. Level: Advanced.
  - **New text in CS 21:** an "In plain English" section (what the lesson is about, and what it uses from CS 3, 5, 7 and 18), two recap bullets (certificate size; LMS and XMSS) and a key term row for ML-DSA. Each is a restatement of sentences already in the lesson. Six pointer sentences changed so each half names the other where it leans on it (for example "CNSA 2.0 (CS 18)", "the next, harder step (CS 21)").
  - **Why 21 and not a renumbering:** the new lesson is numbered 21 so that no other lesson, link or question id changes. In the study path it is the last lesson of stage 8, "What comes next": CS 18, CS 19, then CS 21. The glossary stays CS 20.
  - **Pointers in other lessons** that were about certificate size, Merkle Tree Certificates, turducken or LMS and XMSS now say CS 21 (CS 2, 4, 7, 9, 12, 14, 19); those about the algorithms, hybrid key exchange, the headlines or the dates still say CS 18. Seven glossary entries moved to CS 21 (Downgrade attack, LAMPS / PLANTS, LMS, MTC, PQOOC, Turducken, XMSS).
  - **Mind map:** stage 8 has three lessons. CS 18 ("PQC basics") gains the keyword "2030, 2031, 2035"; CS 21 ("PQ certificates") has six keywords: Certificate size, Merkle Tree Certs, Inclusion proof, Turducken certs, Downgrade problem, LMS / XMSS.
  - **Quiz:** the eight questions on the moved sections are now lesson 21 questions with new ids (p18-05 to p18-12 became p21-01 to p21-08). Five new questions: four for CS 18 (the migration order, the bigger ClientHello of hybrid key exchange, the CNSA 2.0 dates, the 2 December joint statement) and one easy one for CS 21 (why post-quantum signatures are a size problem). CS 18 has 8 questions, CS 21 has 9. The ids p18-05 to p18-12 are retired and never reused; new CS 18 questions start at p18-13.
  - **Saved quiz progress is renamed once, not lost.** Desktop: on first start, history, the missed deck and the mastered list are renamed by `app/content/qid-map-v4.json` (the same mechanism as in 1.1.0 and 1.2.0). Web version: the same eight renames run in the browser when the app starts (new in this version; the web copy had no rename step before). They run on every start and do nothing once no old id is left, so a tab left open from before the update cannot leave old ids behind. Old attempts keep their label "Lesson 18".
- **CS 7, sections reordered.** The lesson now runs: how a certificate is issued and logged, who sets the rules, DigiCert, Sectigo, the side-by-side comparison, platforms such as Cloudflare, managed PKI, and last "Which issuer for which job", which needs all of the above. Before, that animation came first and used CLM, X9, ADCS and managed PKI before they were introduced. No heading changed. The sentence that explains CLM and ACME moved to the first animation, where the terms are first used. The recap and key terms follow the new order, the recap gained a bullet for Certificate Transparency, and the key terms gained Precertificate. Mind map: two new CS 7 keywords, "Certificate Transparency" and "Root programs", so the map covers the half of the lesson that had none.
- **Lesson map (new).** Each of the 20 study lessons (not the glossary) has a "Lesson map" button in its toolbar. It opens a small mind map of that lesson: the lesson in the middle, and one numbered card per section with the section's opening sentence or two, its mind map keywords and the blocks that open and close inside it. Every card, keyword and fold is a link that opens that exact part of the lesson. The main mind map links to it ("Lesson map" beside "Open CS n lesson"). On a narrow window the cards stack in one column. Nothing in it is written by hand: it is generated at build time from the lesson text and the mind map keywords (`app-src/shell/lessonmapdata.ts`, written by `tooling/build_search_index.py`), so it follows every later edit of a lesson.
- **Checked in a local copy on 9 Dec 2026:** all 20 lesson maps open and every link in them names a section that exists; links land with the fold open, just below the toolbar; the new lesson is in the side menu, Home, the mind map, search, the quiz picker and Previous and Next; the rename was run on a copy of a real history file with test rows added and moved exactly the eight ids.
- **Independent review of this version (9 Dec 2026):** five reviewers read the change (the split as content, the quiz and facts, the wiring and the saved-progress rename, CS 7, the lesson map), and a second reader tried to disprove each finding. 27 of 37 held up and were fixed. The main ones: the new CS 21 introduction called Merkle Tree Certificates and turducken "two answers" to certificate size, but turducken answers a different problem and makes handshakes bigger; the CS 19 playbook used "MTC" and "LMS", which the split had moved to a later lesson; the web rename ran only once, so a tab left open across the update could leave old question ids behind; a new question repeated an existing one and was replaced; nine lesson map cards ended in the middle of a sentence and eight showed an instruction for an animation ("Press play") as their text; hiding the lesson map moved the text the reader was on.
- **Not run:** `tooling/e2e.mjs`, `tooling/test_migration.py` and `tooling/test_webstore.mjs` were updated for this version but not run; test runs are not allowed on the build PC.

## 9 Dec 2026 · version 1.5.1: the open items from the structure review

The structure review of 8 Dec left a list of content problems. This version works through that list. No lesson was added or removed, and the question count stays at 197.

- **Two places that disagreed, now agree:**
  - **CNSA 2.0 dates (CS 18 and CS 19).** CS 18 said national security systems must be on CNSA 2.0 "by 2031"; CS 19 said "full transition goal 2035". Both are right and mean different things, and both lessons now say so: new purchases from 1 Jan 2027, the CNSA 2.0 algorithms mandated by 31 Dec 2031 unless otherwise noted, and the whole move expected to be complete by 2035 (NSM-10). The per-category table in CS 18 is now marked as the original September 2022 schedule. Checked on 9 Dec 2026: the years are confirmed in NSA and NIAP documents that could be read; the NSA advisory and FAQ files themselves refused the fetch, so the day-level wording ("31 Dec", "unless otherwise noted") rests on secondary sources.
  - **What an SCT is (CS 4 and CS 7).** CS 4 called it "proof of logging"; CS 7 called it a log's signed promise to add the certificate. RFC 6962 section 3 says promise, so CS 4 now matches CS 7 and the glossary.
  - **Chrome and post-quantum X.509 certificates (CS 7, CS 18, CS 19).** Three lessons gave three wordings ("no immediate plan", "will not add", "may skip"). All three now give Chrome's position in its policy of 4 Dec 2026: it will not add them to the Chrome Root Store; the February 2026 announcement said "no immediate plan". CS 18 has both dates in its status table and a link to the policy.
- **Material that was taught twice now has one home, and the other place points to it:**
  - **The 200, 100 and 47-day schedule:** CS 11 is its home. The CS 19 section is now "The cost of 47 days (calculator)": the calculator stays, the repeated schedule table and ballot details are gone, and it points to CS 11. Link cards in CS 6 and CS 7 that sent readers to CS 19 for the schedule now go to CS 11.
  - **Mosca's theorem:** CS 18 explains it with the timeline for one set of data; CS 19 says so in one sentence and uses the same test to rank many systems. Both lessons call it Mosca's theorem (two places said "rule").
  - **The SSH certificate flow:** CS 16 animates how a certificate is issued and checked. CS 17 had the same six steps again; its second animation is now "Block a certificate (KRL)", which starts where CS 16 ends: the server's KRL check, adding a certificate to the list, pushing the list out, and the refused login.
  - **SSH key sprawl:** CS 16 keeps why it matters; the how (discovery, clean-up, tool types) is in CS 17, and CS 16 points there.
  - **The enrolment protocol table (SCEP, EST, CMP, ACME):** CS 13 is its home, and the table moved out of a second-level fold to its own fold "Enrollment protocols compared". CS 14 keeps its animated chooser and points to CS 13 for the comparison.
  - **CAA inside CS 6:** the fold under "Organization validation in practice" explained CAA again from the start. It now carries only the two-CA reminder and points to the CAA section.
- **CS 2, the empty "TLS 1.2 vs TLS 1.3" section is gone.** The comparison has been in CS 5 since the move; CS 2 kept a one-line section, a table-of-contents entry, a promise in its summary and two key terms for it, and CS 5's link card pointed back to CS 2. The "Cipher suite" key term moved to CS 5.
- **Five lessons renamed to match what they hold**, and every link card now uses the same name for each:
  - CS 6 · Validation: DV, OV and EV, domain control and CAA (menu and map: "Validation & CAA")
  - CS 7 · Public CAs: how public trust works, DigiCert and Sectigo
  - CS 13 · Automation: ACME, CLM platforms, vendor-hosted names and load balancers
  - CS 18 · Post-quantum cryptography: algorithms, timelines and new certificate formats
  - CS 19 · Crypto agility: inventory, automation and a post-quantum plan
- **Glossary links:** 26 entries changed so that each one links only to lessons that explain the term. Ten pointed at a lesson that never uses the term (for example RA to CS 11, VA to CS 12, JKS to CS 13); others gained the lesson that does explain it (CSR to CS 4 and CS 10, KEM to CS 1, SCT to CS 4). CMS and PKCS#8 were explained in no lesson: CS 4's format table now has both, and names the older PKCS#1 key file. CS 4 also spells out ASN.1 where it first uses it.
- **New build check, `tooling/validate_glossary.py`:** fails the build when a glossary entry lists a lesson in which the term never appears. It checks presence only; whether a lesson explains a term well still needs a reader.
- **Also changed:** CS 7 had two "proof" wordings for an SCT and both now say promise; the CS 19 mind map keyword "47-day schedule" is now "Cost of 47 days"; CS 18's related link for Certificate Transparency goes to CS 7 instead of CS 12; CS 19 has a link card to CS 11; three quiz questions point to the renamed section and fold; CS 16's certificate check step now names the KRL, as its quiz question already did; question p18-02's explanation no longer says browsers "have not forbidden" post-quantum certificates.
- **Independent review of this version (9 Dec 2026):** four reviewers read the change (facts against primary sources, leftovers and broken pointers, the reader's view, and every glossary link), and a second reader tried to disprove each finding. 24 of 37 held up, several of them the same point found twice, and all were fixed. The main ones: "exceptions included" for the 2035 date had no source and is gone, and 2035 is worded as what NSA expects, not as a third mandate; one sentence turned Chrome's policy into the outcome for the whole public web; CS 15 still said "Mosca's rule"; the new PKCS#8 row showed only the header of an unencrypted key; the new SSH animation used "serial" and "key ID" before saying what they are; the glossary check could wrongly pass three entries (a one-word part of a split expansion, and KEM inside ML-KEM); four more glossary entries gained the lesson that explains them (AIA and CDP to CS 8, PKCS#12 to CS 10, CRQC to CS 2). Not confirmed by any reviewer: whether NSA's per-category table of 2022 is still current, because NSA's own files refuse automated fetches.
- **Still open:** the end-to-end script (`tooling/e2e.mjs`) was updated for these changes but has not been run; it needs its Linux sandbox. Not changed, because they are larger than a fix: the order of sections inside CS 7, splitting CS 18 into two lessons, and a per-lesson mini map.

## 8 Dec 2026 · version 1.5.0: CAA records, persistent validation, a vendor-hosted name, more quiz questions

- **Structure review and regrouping (8 Dec 2026):** five independent readers went through all 20 lessons for order, level, scope and repeated material (not facts). What was built from it:
  - **Eight study stages replace the three number-range levels.** Start here (CS 3, 1) · Certificates in use (CS 4, 5, 2) · Buying from a vendor (CS 6, 7, 15) · Running certificates (CS 11, 12, 13) · Where keys live (CS 9, 10) · SSH (CS 16, 17) · Running your own CA (CS 8, 14) · What comes next (CS 18, 19). Stages and the lessons inside them are in study order: each lesson comes after the ones its text relies on. Lesson numbers did not change.
  - **One level per lesson** (Entry, Beginner, Intermediate, Advanced), judged from what the visible text needs the reader to know. Before, a lesson's level was its number range, which put CS 6 and CS 7 under Beginner and CS 15 and CS 16 under Advanced. Levels show as a colour plus the level word; in the narrow side menu that is the word's first letter, with the full word in the tooltip.
  - **Mind map:** eight numbered branches, read clockwise from the top right, with three steps: the whole field, one stage (its lessons and keywords), one lesson (each keyword explained). Left-side stages are drawn mirrored at every step.
  - **Sidebar and Home:** lessons are grouped by stage; Home has the eight-stage study path in place of the 8-day path.
  - **Mind map, one drawing with a moving camera:** opening a stage or a lesson no longer swaps to a different picture. The camera glides to the stage while its lessons spread apart and their keywords fan out, then to the lesson while its keywords spread and their one-line meanings fade in. Going back plays the same motion in reverse. The drawing is sized once to the window and keeps that size, so nothing on the page moves or jumps.
  - **Mind map keywords open the right part of the lesson:** each of the 122 keywords now names the lesson section that explains it, and for 35 of them the fold to open. Before, every keyword opened the top of the lesson. Search results for mind map keywords go to the same place. A new build check (`tooling/validate_mindmap.py`) fails the build if a keyword points at a section or fold that no longer exists.
  - **Lesson links land below the toolbar:** a link to a section (from the mind map, search or a quiz question) used to scroll the section heading underneath the sticky lesson toolbar, so the heading was hidden. It now stops just below the toolbar.
  - **Previous and Next on a lesson page** follow the study path (stage by stage, glossary last), not the lesson numbers.
  - **Independent review of this build (8 Dec 2026):** seven reviewers went through the changes and a second reviewer tried to disprove each finding; 25 held up and were fixed. The main ones: the "Zoom to" box now shows where a move is heading instead of its half-way state; on short screens the map is never taller than the window; stages take clicks again as soon as they reappear; the browser's Back button returns to the stage or lesson you left the map from; keyboard focus follows each move and hidden parts are hidden from screen readers too; nine keywords open a more exact place; the keyword Ed25519 moved from CS 16 to CS 17, where it is explained, and CS 16 gained "Trust on first use"; CS 6 and CS 7 now say what CLM and ACME are at first use; CS 13 explains ARI beside EAB.
  - **Pre-commit notes (8 Dec 2026):** quiz question p08-03 states the client-authentication condition of ESC1 again; p05-01 asks which of the listed messages comes next, because TLS 1.3 sends EncryptedExtensions first; the CS 11 summary says "eight steps" so it is not mixed up with the eight study stages; the side menu shows each level as a letter as well as a colour.
  - **CS 3** is labelled "Keys, CAs and trust" in menus and on the map (its title still starts "Foundations").
  - **CS 7, new section "Platforms that get certificates for you (Cloudflare)":** Cloudflare is a platform that obtains certificates from public CAs, not a public CA. Checked against Cloudflare's documentation on 8 Dec 2026. One new question (p07-11), 197 in total. New glossary entry CDN.
  - **Mind map, CS 7 keywords:** the Comodo detail moved under Sectigo; new keywords "DigiCert and X9" and "Cloudflare (a platform)".
  - **Not done in 1.5.0, fixed in 1.5.1 (above):** lessons that have outgrown their titles (CS 6, 7, 13, 18, 19), material taught twice (the lifetime schedule in CS 11 and CS 19, the SSH certificate flow in CS 16 and CS 17, the Mosca calculation in CS 18 and CS 19), two places that disagree (the CNSA 2.0 end date in CS 18 and CS 19, the meaning of SCT in CS 4 and CS 7), the empty "TLS 1.2 vs TLS 1.3" section in CS 2, and glossary entries that point to a lesson that does not explain the term.
- **CS 6, new section "CAA records: who may issue for your domain":** the issue, issuewild and iodef tags, how a CA climbs from the requested name to find the record, and a small walk-through where you pick a name and see which of two CAs may issue. It explains why listing a vendor's CA widens who can issue, and what a CNAME, the record's TTL and account binding (RFC 8657) change.
- **CS 6, domain control validation:** a fourth animated method, the persistent TXT record (Baseline Requirements 3.2.2.4.22, ballot SC-088, in force since 10 Nov 2025), with a table comparing it to a token-based TXT record and a note on where the risk moves.
- **CS 13, new section "Worked example: a vendor hosts your subdomain":** vendor-managed certificate against bring your own certificate, the bring-your-own path animated step by step, a checklist (private key, CAA, renewal, scope, exit), and what to do if the vendor's CA is allowed to issue. No company names.
- **Glossary:** new entry CNAME; CAA and DCV entries have more detail.
- **Mind map:** CS 6 gains "Persistent TXT" and "CAA" as separate keywords; CS 13 gains "Vendor-hosted names".
- **Mind map, zoom:** stages on the left half of the map are drawn mirrored at every zoom step, with the name on the right and keywords to its left. Before, the picture flipped sides at the moment the zoom ended.
- **Quiz:** 71 new questions, 197 in total (was 126). Every lesson now has between 8 and 16 except CS 20 with 7. They fill sections that had none (Diffie-Hellman, randomness, common certificate mistakes, the Java renewal steps, inventory fields, EJBCA protocols and signing, the X9 checklist, bastions) and add about 30 scenario questions of the kind "this broke, what is the likely cause". 18 of them cover the new CAA, persistent validation and vendor-hosted material.
- **Critic review of all 20 lessons, the mind map and the 196 questions that existed then (8 Dec 2026; question p07-11 was added afterwards and checked in the independent review above):** four independent reviewers checked facts against primary sources where they could be fetched, question quality and plain language. 134 of their 145 findings were applied. The main corrections:
  - **CS 6 and CS 13, CAA on a vendor-hosted name:** a name that is a CNAME cannot hold its own CAA record, so "put the record on the one subdomain" only works when the name is not a CNAME. The lessons and question p06-10 now say so. CS 13 also says that bringing your own certificate does not by itself stop the vendor from getting one, and that CAA is checked each time a certificate is issued.
  - **CS 6, email validation is being retired** (ballot SC-090): CAs should not use it since 15 Mar 2026 and must not from 15 Mar 2028. Multi-perspective checks need enough perspectives to agree, not every one.
  - **CS 3, Firefox:** since version 120 it also trusts roots added to the operating system store. Ed25519 is not allowed in public TLS certificates (CS 3 now agrees with CS 2).
  - **CS 1:** old TLS CBC suites did have a MAC; the padding-oracle attacks came from MAC-then-encrypt.
  - **CS 10:** the 128-bit AES cap ended with Java 8 update 8u161 as well as JDK 9.
  - **CS 12:** OCSP answers are as fresh as the signed response (hours to days), not near real time.
  - **CS 13, CS 14 and the glossary:** CMP is now RFC 9810, which replaced RFC 4210 and RFC 9480. CS 14: RFC 9654 is the OCSP nonce extension, not must-staple.
  - **CS 9:** a copied key lets a thief sign new things; it does not forge what was already signed.
  - **CS 16 and CS 17:** the SSH host key arrives during key exchange; the hybrid signature key type is `mldsa44-ed25519`.
  - **Questions:** p15-06 asked which certificate was the problem while keying a different one; it now asks where validation fails. About 25 questions had a correct choice that stood out by length or wording, or silly wrong choices; these were rewritten. Several anchors now open the section that teaches the answer.
  - **Plain language:** idioms and jargon replaced ("critical path", "fire drill", "crown jewel", "stood up"), and acronyms spelled out where a page used them without explaining them (CLM, CNSA, ADCS, AIA, CBOM, ICA). New glossary entry: TOFU.
- **Raised by the review but left unchanged because no source could be read:** the NSA advisory date and details (the NSA site refused the reviewers), the BR version cited in CS 9, one FIPS 140-2 date that NIST's own page gives two ways, the Merkle Tree Certificate experiment figures in CS 18, and one NIST link in CS 19.
- Facts for the new sections were checked on 8 Dec 2026 against the CA/Browser Forum ballot page and Baseline Requirements, RFC 8659 and RFC 8657.

## 7 Dec 2026 · version 1.4.0: topic search in the sidebar

- **Search topics:** a search box at the top of the sidebar, on every page, in the desktop and web versions. Press `/` to jump to it. It searches lesson titles, section headings, glossary entries and mind map keywords, and it forgives typos ("merkel tree", "fips140").
- **Results** are grouped as Lessons, Sections, Glossary and Mind map, best match first. Use the arrow keys and Enter, or click. A section result opens its lesson at that section; a glossary result opens the glossary with that entry shown and open.
- **Not searched yet:** the full text of the lessons. Search covers titles, headings, glossary entries and mind map keywords.
- **Mind map:** zooming into a branch, or going back to the full map, now brings the top of the map into view. Before, a reader who had scrolled down to click a lower branch was left looking below the zoomed view.

## 7 Dec 2026 · version 1.3.2: Home shows your practice straight away

- **Home, missed deck tile:** the big number is now how many questions are in the missed deck (it used to be only those due today, which is 0 right after a quiz because a missed question first comes due the next day). The line under it says how many are due today and when the next ones come due.
- **Home, question bank tile:** also shows how many quizzes you have taken.
- **Home, mastered tile:** the line under the number now says mastering takes 3 correct reviews in a row over 11 days.

## 6 Dec 2026 · version 1.3.1: animation touch-ups, mind map without the Replay growth button

- **Mind map:** the "Replay growth" button is removed. The map still grows once when the page opens.
- **CS 9, signing demo:** the signature now leaves a line behind it on its way to "Anyone checking", the same as the request line from the application to the HSM.
- **CS 9, tamper demo:** the probe is drawn whole inside the picture and its label travels with it (it used to start half off the right edge, with the label fixed far below). The alarm ring stays inside the picture.
- **CS 12, revocation timeline:** the moving "after revocation" label switches to the left of its marker past the middle, so it no longer slides off the right edge.

## 6 Dec 2026 · version 1.3.0: steady pages under animations, lessons numbered CS 1 to CS 20

- **No more jumping:** the caption box under each animation changed height as its text went from one line to two or three, which moved everything below it every couple of seconds. Each caption now reserves the height of its tallest text up front (all flow players, the HSM, Java, Diffie-Hellman, ACME and EJBCA demos, and the quiz flow).
- **Lesson labels:** lessons are numbered "CS 1" to "CS 20" (Cryptographic Services) instead of "PKI 1" to "PKI 20", in titles, cross-references, the mind map and the glossary. PKI as a term (public key infrastructure) is unchanged. Question ids (`pNN-NN`) and quiz history are unchanged. Older entries below keep the "PKI n" labels they were written with.

## 6 Dec 2026 · version 1.2.3: mind map names match the app

- **Centre:** the map covers more than certificates (crypto basics, HSMs, Java, SSH keys, post-quantum), so its centre now reads "Cryptographic Services" with "PKI · keys · certificates" under it, and the page title is "Cryptographic Services Mind Map · the whole field at a glance". The Home card says "Start here: the mind map".
- **Branch names** now match the sidebar: Foundations (was Keys & trust), DV / OV / EV (was Validation), Public CAs (was CAs & MPKI), Microsoft ADCS (was ADCS), Automation & ACME (was Automation & load balancers), SSH keys & certs (was SSH).
- **X9 Financial PKI** is capitalised the same way in the sidebar and on Home as everywhere else.

## 6 Dec 2026 · version 1.2.2: mind map zoom shows every keyword

- **Mind map:** the zoomed view of a branch was a fixed height that fits six keywords, so HSMs (eight) and PQC & MTC (seven) lost their last rows. The view now grows with the number of keywords.

## 5 Dec 2026 · version 1.2.1: visual tidy-up (no lesson text or question changes)

- **Sidebar:** lessons sit inside their level behind a thin guide line, with plain numerals instead of grey squares. The pushpin is gone. The level holding the lesson on screen opens by itself (still nothing is remembered between launches).
- **One drawn chevron** replaces the mixed triangle carets in the sidebar, section headings and folds. Notes no longer carry a symbol before their title, and buttons are words only.
- **Top bar:** shows where you are (level / lesson) instead of repeating the app name. Dark theme and About are text links, Quit is a quiet outlined button, and Uninstall lives on the About page only.
- **Home:** practice tiles show a large figure with a short label; each learning-path day lists its lessons as numbered links; the mind-map card has a hairline border. Buttons use an 8px corner; capsules are kept for tabs and filters.
- **Folds:** grey guide lines at every level; only the innermost open fold is blue.
- **Step diagrams:** a step that the right-hand actor does alone now puts its label to the left of the lifeline, so it is no longer cut off at the edge (all 15 lesson players and the quiz player).
- **Quiz:** answers are labelled "Your answer" and "Correct answer" in words; feedback is a ruled note instead of a filled block, with one Try again button and a lesson link. Put-in-order rows drag by the whole row (by the number on touch), with Up and Down shown on the active row. Results and History line up ordering and matching answers in two columns with the wrong rows in red.
- **About and settings:** paths are in a fixed-width font with a Copy link; Theme and Desktop shortcut are settings rows; Clear quiz history and Uninstall are grouped under Danger zone.
- Not updated: `tooling/e2e.mjs` still expects the old top bar, pushpin and learning-path buttons.

## 5 Dec 2026 · version 1.2.0: Java and EJBCA lessons, turducken certificates, levels, shuffled quizzes

**New order (20 lessons).** Two lessons were added and later lessons moved down. New number = old number:
1–9 unchanged · **10 Java and cryptography = new** · 11 Lifecycle = 10 · 12 Revocation = 11 · 13 Automation & ACME = 12 · **14 EJBCA = new** · 15 X9 = 13 · 16 SSH keys = 14 · 17 SSH lifecycle = 15 · 18 PQC & MTC = 16 · 19 Crypto agility = 17 · 20 Glossary = 18.
Titles, "PKI n" cross-references, Related pages, the mind map, the Learning Hub and the study Pages all use the new numbers.

- **New lesson 10 · Java and cryptography: JCA, JCE, keystores** (ported from its Page): providers and engine classes, where the JCA/JCE names come from (JDK 9 and later), keystores and truststores, `cacerts` and `keytool`, and renewing a certificate in a Java keystore. Animations: provider lookup, the truststore demo and the renewal step player.
- **New lesson 14 · EJBCA: an open-source CA platform** (ported from its Page, concepts only, no lab): CA, RA and VA, the two profiles, Community vs Enterprise, enrolment protocols, HSMs, SignServer, EJBCA next to ADCS, post-quantum readiness. Animations: issuance step player with a protocol switch, edition toggle, protocol chooser and the ADCS comparison.
- **Lesson 18 (PQC & MTC): new section "Embedded Alternate Issuer Certificates (“turducken”)"** with three animations (peel the certificate for old, upgraded and classical-roots-removed clients; the downgrade race; issue, use and retire step player) and drill-down folds on the downgrade problem, how it is packed, and why it is temporary. Sources and key terms added.
- **Mind map:** new Java crypto and EJBCA branches; a turducken leaf on PQC & MTC.
- **Glossary (lesson 20):** new terms Bouncy Castle, cacerts, Certificate profile, Downgrade attack, EJBCA, End entity, End entity profile, Engine class, Keystore / truststore, keytool, LAMPS / PLANTS, PQOOC, Provider, SignServer, SunPKCS11, Turducken, VA. Page links follow the new numbers; JCE / JCA, JKS, RA, SCEP, EST, CMP, MTC and SCT also link to the new lessons.
- **Lessons grouped by level** in the sidebar and on Home: Beginner 1–7, Intermediate 8–14, Advanced 15–19 (the glossary stays pinned on its own). The whole Lessons section and each group collapse and expand; every group starts collapsed each time the app opens and nothing is remembered between launches. The level mapping lives in one place (`LEVELS` in `app-src/shell/registry.ts`).
- **Quiz shuffling:** every quiz start and every retake uses a new random question order and never repeats the exact order of the attempt before (2+ questions). Multiple-choice options, match terms and match meanings are shuffled; an order question never starts already in the correct order. Scoring, History, the missed deck and the first-answer rule stay keyed by question id and original option index. Tests: `tooling/test_shuffle.mjs` and the end-to-end run.
- **Questions:** 14 new (Java 5, EJBCA 4, turducken 5), 126 in all. Ids of lessons that moved follow the new numbers; on first start, version 1.2.0 renames ids in saved history, the missed deck and the mastered list (plus "Lesson N ·" quiz labels and lesson filters) with `app/content/qid-map-v3.json`, after `qid-map-v2.json` if an older history still needs it. It runs once, in one transaction.
- **Home:** 8-day learning path covering lessons 1–20.

## 5 Dec 2026 · version 1.1.1: Try again only after a wrong answer, drag hint spacing

- **Try again** is shown only when the checked answer is wrong, on all six question formats. A correct answer, including a successful practice retry, no longer offers Try again. A wrong practice retry still does. Only the first answer still counts toward the score, History and the missed deck.
- **Put in order** drag-and-drop: the hint now has its own space above the list. The floating drag preview and the blue drop line stay inside the list area, so they no longer cover the hint when a row is dragged to the top.

## 5 Dec 2026 · version 1.1.0: new lesson order, HSM lesson, quiz upgrades

**New order (for newcomers).** Lessons were renumbered. New number = old number:
1 Crypto basics = 12 · 2 RSA vs ECC = 13 · 3 Foundations = 1 · 4 X.509 = 2 · 5 TLS/mTLS = 4 · 6 DV/OV/EV = 9 · 7 Public CAs = 11 · 8 ADCS = 6 · **9 HSMs = new** · 10 Lifecycle = 3 · 11 Revocation = 5 · 12 Automation = 8 · 13 X9 = 10 · 14 SSH = 7 · 15 SSH lifecycle = 16 · 16 PQC/MTC = 14 · 17 Crypto agility = 17 · 18 Glossary = 15.
Titles, "PKI n" cross-references, Related pages, the mind map, the Learning Hub path and the study Pages all use the new numbers. The per-lesson table further down keeps the **original** numbering it was written in.

- **New lesson 9 · HSMs: where private keys live** (ported from its Page): what an HSM is vs a TPM or smart card, key ceremonies and M-of-N quorum, FIPS 140-3 and Common Criteria, PKCS#11/KSP/KMIP, backup vs high availability, cloud HSM and KMS, post-quantum readiness. 10 new questions and an animated key-ceremony flow. Mind map: new HSMs branch.
- **TLS 1.2 vs TLS 1.3** comparison (with its animation) moved from RSA vs ECC into lesson 5, TLS and mTLS. RSA vs ECC keeps a one-line pointer. Its quiz question moved with it (now p05-07; the RSA vs ECC lesson has 5 questions, TLS has 7).
- **Glossary** is the last lesson and is also pinned at the top of the sidebar. New terms: CAVP, CC / EAL, CMVP, JCE / JCA, KMIP, KSP, TPM; HSM, PKCS#11, FIPS 140-3, KMS, LMS and XMSS now also link to lesson 9.
- **Question ids** follow the new lesson numbers (`pNN-kk`). On first start, version 1.1.0 renames ids in your saved history, missed deck and mastered list (and "Lesson N ·" quiz labels) using `app/content/qid-map-v2.json`. It runs once, in one transaction, and never deletes anything.
- **Quiz:** drag-and-drop for "Put in order" questions (mouse and touch, arrows kept), and **Try again** on every format (practice only; the first answer is the one that counts).

## Changes for every lesson

- **Runs offline.** The lesson code is the original Page code, compiled against a local copy of the page kit (`app-src/kit`). No CDN or network call is needed to show a lesson.
- **Every animation and interactive demo kept.** No animation was removed, shortened or simplified. That covers the step players, chain walk, certificate explorer, lifecycle loop, lifetime bars, hierarchy, load-balancer diagram, two-trust-worlds, issuer routing, toy RSA, curve addition, the TLS 1.2 vs 1.3 race, Mosca calculator, Merkle tree, size bars, SSH sprawl, the playbook timeline and the glossary flashcards.
- **Drill-down folds kept** at the same depth. Every fold now has an address, so the quiz can open the exact fold that explains an answer: `#/lesson/N?s=<section>&f=<fold>,<child fold>`.
- **Links between Pages** now open the matching lesson inside the app instead of a web page.
- **Lesson toolbar added:** Expand all, Collapse all, Quiz on this lesson, and previous/next lesson.
- **Bug fix (all animations):** the very first animation frame could get a slightly negative time step. On PKI 3 this sometimes crashed the lifecycle loop (stage index -1) when the lesson opened. Every animation clock now treats a negative first step as zero. Speed, timing and appearance are unchanged.
- **Plain-English summary first:** each lesson already opened with "In plain English". That order is kept.
- **External source links** (RFCs, CA/B Forum, NIST and so on) still point to the public sites. They open in a separate browser window and need internet.

## Per lesson

| Lesson | Changes |
|---|---|
| PKI 1 · Foundations | Clarity: changed "What one key locks, only the other can unlock" to "what the private key signs, anyone can check with the public key; what someone encrypts to the public key, only the private key can open". The old line is only true for RSA; ECC keys sign and agree on keys but are not used for RSA-style encryption. Privacy: the chain animation leaf now uses the placeholder `www.example.com` instead of a real domain. |
| PKI 2 · X.509 anatomy | Accuracy: the Key Usage row now says Key Encipherment only matters for RSA key transport in TLS 1.2, and that ECDSA keys and TLS 1.3 servers need Digital Signature only. |
| PKI 3 · Lifecycle | No content changes. SC-081v3 dates and the O2/Ericsson 2018 outage were re-checked. |
| PKI 4 · TLS and mTLS | No content changes. The Chrome serverAuth-only date (15 Mar 2027) and the DigiCert clientAuth dates (1 Oct 2025 default off, 1 Mar 2027 removed) were re-checked by web search on 5 Dec 2026. |
| PKI 5 · Revocation | No content changes. The Let's Encrypt OCSP dates (URLs dropped 7 May 2025, responders off 6 Aug 2025) were re-checked. |
| PKI 6 · ADCS | No content changes. |
| PKI 7 · SSH | No content changes. |
| PKI 8 · Automation, ACME, CLM platforms and load balancers | Vendor-neutral: the load-balancer material now describes generic TLS settings and objects. See the scrub section below. |
| PKI 9 · DV / OV / EV | Neutral wording: the sentence about using two particular public CAs now reads "If you use both…". |
| PKI 10 · X9 Financial PKI | Privacy: example hosts changed to `www.bank.example` / `mq.bank.example`. Examples of financial-market infrastructure are generic. |
| PKI 11 · Public CAs | Neutral wording: the page summary reads "Two of the largest public CAs, DigiCert and Sectigo". |
| PKI 12 · Crypto basics | Neutral wording: the "Say it in plain words" line says real RSA keys are 2048 bits or larger, and names the label `sha256WithRSAEncryption`. |
| PKI 13 · RSA vs ECC | No content changes. |
| PKI 14 · PQC and MTC | No content changes. The Dec 2026 headline material and its sources are kept exactly as written on the Page. |
| PKI 15 · Glossary | Added two missing entries that other lessons and the quiz use: **MPIC** (Multi-Perspective Issuance Corroboration, required since 15 Mar 2025, ballot SC-067) and **MPKI** (Managed PKI). | Two plain-English questions were added to the quiz on 5 Dec 2026 (so the glossary has six like every other lesson).
| PKI 16 · SSH key lifecycle | No content changes. |
| PKI 17 · Crypto agility | No content changes. |
| Mind map | Branch labels say "PKI N" instead of "Page N". Clicking a branch still plays the original zoom. The zoomed view adds an **Open PKI N lesson** button, and its centre pill and keywords open the lesson. Every outline section has an **Open lesson** button. The "Page links" leaf now reads "Lesson links". |
| Home (from the Learning Hub page) | The animated 17-branch tile and the lesson cards are kept. A **Your practice** panel was added (quiz attempts, due cards, missed deck). The study path became 7 days so it covers lessons 12–17, which were added after the hub's 5-day path was written. The hub's own embedded copies of PKI 1–11 were not ported because the standalone lessons are newer and contain every animation the hub had. |

## Not changed on purpose

- Dated 2026 facts that only the Pages' cited sources support (for example NIST IR 8547 final, the December 2026 NSA advisory, Chrome MTC phases and the RSA-896 record) were kept as written. I did not re-verify each one. The quiz avoids depending on them, apart from NIST IR 8547's 2030/2035 dates.

## Content scrub, 5 Dec 2026

- **Vendor-neutral.** Everything that named a specific load-balancer product now says "load balancer", "TLS-terminating load balancer" or "reverse proxy". The diagram uses generic "Front-end TLS" and "Back-end TLS" settings. The PKI 8 section is titled "Load balancers and certificates (animated)".
- **Neutral wording.** Phrases that assumed one particular organization, group or internal setup were rewritten in neutral terms ("certificate managers", "your CA", "in practice"). Headings were renamed where they implied a team ("Key sprawl: why it matters", "A phased PQC playbook", "Say it in plain words"). The titles of PKI 8 and PKI 17 no longer name a vendor product or a specific setting.
- **Examples are generic.** Real company names appear only as public industry facts (public CAs, standards bodies, news sources), not as anyone's own setup. A health-records example was replaced by "Long-retention archive". Example domains use `example.com`, `bank.example` and private IP ranges.
- **Quiz.** Lesson anchors were updated for renamed headings. Two plain-English glossary questions were added (HNDL and SNI). Ids are now `pNN-01` to `pNN-06` with no gaps: `p02-07` became `p02-06` and `p10-04b` became `p10-06`.
