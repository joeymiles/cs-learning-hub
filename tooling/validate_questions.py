"""Validate app/content/questions.json: schema, unique ids, answers in range, flows exist,
and every anchor (section id + fold slugs) really exists in the target lesson source."""
import json, re, sys, unicodedata, pathlib, collections
root = pathlib.Path(__file__).resolve().parent.parent
bank = json.loads((root / "app/content/questions.json").read_text(encoding="utf-8"))

def slug(s):
    s = unicodedata.normalize("NFKD", s.lower())
    s = "".join(c for c in s if not ("\u0300" <= c <= "\u036f"))
    s = re.sub(r"&[a-z]+;", "", s)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s[:80]

import subprocess
anchors = {int(k): (set(v["sections"]), set(v["folds"])) for k, v in json.loads(subprocess.check_output(["node", str(root / "tooling/anchors.cjs"), "--json"], cwd=root)).items()}

errs = []; ids = set(); per_topic = collections.Counter(); per_type = collections.Counter(); per_diff = collections.Counter()
for q in bank["questions"]:
    i = q.get("id")
    if i in ids: errs.append(f"duplicate id {i}")
    ids.add(i)
    for k in ("topic", "difficulty", "type", "prompt", "explanation", "anchor"):
        if k not in q: errs.append(f"{i}: missing {k}")
    t = q["topic"]; per_topic[t] += 1; per_type[q["type"]] += 1; per_diff[q["difficulty"]] += 1
    if q["difficulty"] not in ("easy", "medium", "hard"): errs.append(f"{i}: bad difficulty")
    secs, folds = anchors.get(t, (set(), set()))
    if q["anchor"]["section"] not in secs: errs.append(f"{i}: section '{q['anchor']['section']}' not in lesson {t}")
    fl_ = q["anchor"].get("folds", [])
    if fl_:
        path = q["anchor"]["section"] + "/" + "/".join(fl_)
        if path not in folds: errs.append(f"{i}: fold path '{path}' not in lesson {t}")
    ty = q["type"]
    if ty in ("mcq", "next"):
        if not (0 <= q["answer"] < len(q["choices"])) or len(q["choices"]) < 3: errs.append(f"{i}: answer/choices")
        if len(set(q["choices"])) != len(q["choices"]): errs.append(f"{i}: duplicate choices")
    if ty == "tf" and not isinstance(q["answer"], bool): errs.append(f"{i}: tf answer must be bool")
    if ty == "next":
        fl = bank["flows"].get(q["flow"])
        if not fl: errs.append(f"{i}: unknown flow {q['flow']}")
        elif not (1 <= q["pauseAfter"] < len(fl["steps"])): errs.append(f"{i}: pauseAfter out of range")
        else:
            nxt = fl["steps"][q["pauseAfter"]]["label"]
            if q["choices"][q["answer"]] != nxt: errs.append(f"{i}: correct choice '{q['choices'][q['answer']]}' != flow step '{nxt}'")
    if ty == "chain" and not (0 <= q["answer"] < len(q["chain"])): errs.append(f"{i}: chain answer")
    if ty == "match":
        if len(q["pairs"]) < 3: errs.append(f"{i}: match needs >=3 pairs")
        if len({p[1] for p in q["pairs"]}) != len(q["pairs"]): errs.append(f"{i}: duplicate definitions")
    if ty == "order" and len(q["items"]) < 3: errs.append(f"{i}: order needs >=3 items")
for fid, fl in bank["flows"].items():
    actors = {a["id"] for a in fl["actors"]}
    for s in fl["steps"]:
        if s["from"] not in actors or s["to"] not in actors: errs.append(f"flow {fid}: bad actor in step {s['label']}")
print(f"{len(bank['questions'])} questions · topics {dict(sorted(per_topic.items()))}")
print(f"types {dict(per_type)} · difficulty {dict(per_diff)}")
missing = [n for n in range(1, 21) if per_topic[n] == 0]
if missing: errs.append(f"topics with no questions: {missing}")
if errs:
    print("ERRORS:"); [print("  " + e) for e in errs]; sys.exit(1)
print("questions.json OK")
