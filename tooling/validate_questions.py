"""Validate app/content/questions.json.

For every question: the fields its type needs; an id of the shape pNN-NN that is unique, names the question's
own lesson and is not a retired id; a known difficulty; answers in range; a flow that exists; and an anchor
(section id plus fold slugs) that really exists in the lesson source.

Every fault is collected and printed with the id of its question, so one bad question never hides the rest.
The exit code is 1 when there is a fault. Run from the repository root: python tooling/validate_questions.py"""
import collections, json, pathlib, re, subprocess, sys

sys.dont_write_bytecode = True   # the import below must not leave a __pycache__ folder in tooling/
from build_search_index import lesson_numbers, retired_ids  # noqa: E402  (one definition of each rule, shared with the build)

root = pathlib.Path(__file__).resolve().parent.parent
bank = json.loads((root / "app/content/questions.json").read_text(encoding="utf-8"))
anchors = {int(k): (set(v["sections"]), set(v["folds"])) for k, v in json.loads(subprocess.check_output(["node", str(root / "tooling/anchors.cjs"), "--json"], cwd=root)).items()}

ID = re.compile(r"p(\d\d)-(\d\d)")
COMMON = ("topic", "difficulty", "type", "prompt", "explanation", "anchor")
# What each type of question needs besides the common fields.
BY_TYPE = {"mcq": ("choices", "answer"), "tf": ("answer",), "next": ("flow", "pauseAfter", "choices", "answer"),
           "chain": ("chain", "answer"), "match": ("pairs",), "order": ("items",)}
retired = retired_ids()
per_topic = collections.Counter(); per_type = collections.Counter(); per_diff = collections.Counter()


def faults(q, i):
    """The faults of one question, as a list of messages. i is its id."""
    out = []
    shape = ID.fullmatch(i)
    if not shape: out.append(f"{i}: the id must look like p03-07 (p, the lesson number in two digits, a hyphen, a running number in two digits)")
    if i in retired: out.append(f"{i}: this id is retired ({retired[i][0]} renamed it to {retired[i][1]}); give the question a number that was never used")
    ty = q.get("type")
    missing = [k for k in COMMON if k not in q] + [k for k in (BY_TYPE.get(ty, ()) if isinstance(ty, str) else ()) if k not in q]
    if "anchor" in q and not (isinstance(q["anchor"], dict) and "section" in q["anchor"]): missing.append("anchor.section")
    if missing: return out + [f"{i}: missing {k}" for k in missing]   # the checks below read these fields
    t = q["topic"]
    if not isinstance(t, int) or isinstance(t, bool): return out + [f"{i}: topic must be a lesson number"]
    per_topic[t] += 1; per_type[str(ty)] += 1; per_diff[str(q["difficulty"])] += 1
    if shape and int(shape.group(1)) != t: out.append(f"{i}: the id names lesson {int(shape.group(1))}, but the topic is {t}")
    if ty not in BY_TYPE: out.append(f"{i}: unknown type '{ty}'")
    if q["difficulty"] not in ("easy", "medium", "hard"): out.append(f"{i}: bad difficulty")
    if t not in anchors: return out + [f"{i}: topic {t} is not a lesson"]
    secs, folds = anchors[t]
    if q["anchor"]["section"] not in secs: out.append(f"{i}: section '{q['anchor']['section']}' not in lesson {t}")
    fl_ = q["anchor"].get("folds", [])
    if fl_:
        path = q["anchor"]["section"] + "/" + "/".join(fl_)
        if path not in folds: out.append(f"{i}: fold path '{path}' not in lesson {t}")
    if ty in ("mcq", "next"):
        if not (0 <= q["answer"] < len(q["choices"])) or len(q["choices"]) < 3: out.append(f"{i}: answer/choices")
        if len(set(q["choices"])) != len(q["choices"]): out.append(f"{i}: duplicate choices")
    if ty == "tf" and not isinstance(q["answer"], bool): out.append(f"{i}: tf answer must be bool")
    if ty == "next":
        fl = bank["flows"].get(q["flow"])
        if not fl: out.append(f"{i}: unknown flow {q['flow']}")
        elif not (1 <= q["pauseAfter"] < len(fl["steps"])): out.append(f"{i}: pauseAfter out of range")
        else:
            nxt = fl["steps"][q["pauseAfter"]]["label"]
            if q["choices"][q["answer"]] != nxt: out.append(f"{i}: correct choice '{q['choices'][q['answer']]}' != flow step '{nxt}'")
    if ty == "chain" and not (0 <= q["answer"] < len(q["chain"])): out.append(f"{i}: chain answer")
    if ty == "match":
        if len(q["pairs"]) < 3: out.append(f"{i}: match needs >=3 pairs")
        if len({p[1] for p in q["pairs"]}) != len(q["pairs"]): out.append(f"{i}: duplicate definitions")
    if ty == "order" and len(q["items"]) < 3: out.append(f"{i}: order needs >=3 items")
    return out


errs = []; ids = set()
if sorted(anchors) != lesson_numbers():
    errs.append(f"tooling/anchors.cjs read lessons {sorted(anchors)}, but app-src/lessons holds {lesson_numbers()}: change the lesson count in tooling/anchors.cjs")
for at, q in enumerate(bank["questions"], 1):
    i = q.get("id") if isinstance(q, dict) else None
    if not isinstance(i, str) or not i:
        errs.append(f"question {at} in the file: missing id"); continue
    if i in ids: errs.append(f"duplicate id {i}")
    ids.add(i)
    try:
        errs += faults(q, i)
    except (KeyError, TypeError, IndexError, AttributeError) as e:   # a value of the wrong kind: name the question and go on
        errs.append(f"{i}: could not be checked, {type(e).__name__}: {e}")
for fid, fl in bank["flows"].items():
    actors = {a["id"] for a in fl["actors"]}
    for s in fl["steps"]:
        if s["from"] not in actors or s["to"] not in actors: errs.append(f"flow {fid}: bad actor in step {s['label']}")
print(f"{len(bank['questions'])} questions · topics {dict(sorted(per_topic.items()))}")
print(f"types {dict(per_type)} · difficulty {dict(per_diff)}")
missing = [n for n in sorted(anchors) if per_topic[n] == 0]
if missing: errs.append(f"topics with no questions: {missing}")
if errs:
    print("ERRORS:"); [print("  " + e) for e in errs]; sys.exit(1)
print("questions.json OK")
