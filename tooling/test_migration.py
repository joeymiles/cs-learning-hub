"""Question-id migration test: scheme 1 (old order) -> 2 (18 lessons) -> 3 (20 lessons, v1.2.0) -> 4 (21 lessons, v1.6.0), chained.
Run: python3 tooling/test_migration.py            (synthetic history)
     python3 tooling/test_migration.py <db-copy>  (also migrates a COPY of a real history file)"""
import json, os, shutil, sqlite3, sys, tempfile, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
tmp = tempfile.mkdtemp(prefix="cslh-mig-")
os.environ["CSLH_DATA_DIR"] = tmp
sys.path.insert(0, str(ROOT / "app"))
import server as S  # noqa: E402

spec = json.loads((ROOT / "app/content/qid-map-v2.json").read_text())
spec3 = json.loads((ROOT / "app/content/qid-map-v3.json").read_text())
spec4 = json.loads((ROOT / "app/content/qid-map-v4.json").read_text(encoding="utf-8"))
Q2, Q3, Q4 = spec["map"], spec3["map"], spec4["map"]
to4 = lambda q: Q4.get(q, q)
QMAP = {old: to4(Q3.get(new, new)) for old, new in Q2.items()}     # scheme 1 -> 4 (chained)
Q3TO4 = {old: to4(new) for old, new in Q3.items()}                 # scheme 2 -> 4 (chained)
bank_ids = {q["id"] for q in json.loads((ROOT / "app/content/questions.json").read_text(encoding="utf-8"))["questions"]}
assert len(Q2) == 102 and len(set(Q2.values())) == len(Q2), "v2 map is one-to-one"
assert len(Q3) == 54 and len(set(Q3.values())) == len(Q3), "v3 map is one-to-one"
assert len(Q4) == 8 and len(set(Q4.values())) == len(Q4) and spec4["topics"] == {}, "v4 map is one-to-one and moves no lesson number"
assert not (set(Q4) & bank_ids), "an id that was renamed away in v4 is retired: it must not be reused for another question"
assert not (set(Q4.values()) & set(Q4)), "v4 has no chained renames"
assert set(Q3TO4.values()) <= bank_ids and set(Q4.values()) <= bank_ids and set(QMAP.values()) <= bank_ids, "every old id maps to a question in the bank"

OLD_SCHEMA_ONLY = S.SCHEMA  # same tables; the old app simply had no qid_scheme setting

def old_db(path):
    con = sqlite3.connect(path); con.executescript(OLD_SCHEMA_ONLY)
    con.execute("INSERT INTO settings VALUES('quizLength', '\"10\"')")
    con.execute("INSERT INTO attempts(id, started_at, finished_at, mode, label, filters, total, correct, retake_of) VALUES(1,'2026-12-05T10:00:00','2026-12-05T10:05:00','topic','Lesson 13 · RSA vs ECC', ?, 3, 1, NULL)", (json.dumps({"topic": 13, "difficulty": "all"}),))
    con.execute("INSERT INTO attempts(id, started_at, finished_at, mode, label, filters, total, correct, retake_of) VALUES(2,'2026-12-05T11:00:00','2026-12-05T11:05:00','mixed','Mixed · all lessons', ?, 3, 2, NULL)", (json.dumps({"topic": None}),))
    items = [(1, 0, "p13-05", 0, "1"), (1, 1, "p13-06", 1, "2"), (1, 2, "p13-01", 0, "0"),
             (2, 0, "p12-01", 1, "3"), (2, 1, "p01-01", 0, "[1, 0, 2]"), (2, 2, "zz-unknown", 1, "true")]
    con.executemany("INSERT INTO attempt_items VALUES(?,?,?,?,?)", items)
    # p12-01 -> p01-01 and p01-01 -> p03-01: the overlap that needs the two-pass rename (deck.qid is a primary key)
    con.executemany("INSERT INTO deck VALUES(?,?,?,?,?,?)", [("p12-01", 2, "2026-12-08", "2026-12-04", "2026-12-05", 1),
                                                            ("p01-01", 1, "2026-12-06", "2026-12-05", "2026-12-05", 2),
                                                            ("p13-05", 1, "2026-12-06", "2026-12-05", "2026-12-05", 1)])
    con.executemany("INSERT INTO graduated VALUES(?,?)", [("p15-02", "2026-12-05T09:00:00"), ("p04-01", "2026-12-05T09:30:00")])
    con.commit(); con.close()

# 1) synthetic old history
old_db(S.DB_PATH)
r1 = S.init_db()
print("first start:", r1)
assert r1["status"] == "migrated" and r1["from"] == 1 and [s["scheme"] for s in r1["steps"]] == [2, 3, 4], r1
assert r1["steps"][0]["rows"] == {"attempt_items": 5, "deck": 3, "graduated": 2, "attempts": 1}, r1
assert r1["steps"][1]["rows"] == {"attempt_items": 0, "deck": 0, "graduated": 1, "attempts": 0}, r1  # p15-02 -> p18-02 -> p20-02
assert r1["steps"][2]["rows"] == {"attempt_items": 0, "deck": 0, "graduated": 0, "attempts": 0}, r1  # none of these ids moved to lesson 21
con = S.db()
items = [tuple(x) for x in con.execute("SELECT attempt_id, pos, qid, correct, given FROM attempt_items ORDER BY attempt_id, pos")]
assert items == [(1, 0, "p05-07", 0, "1"), (1, 1, "p02-05", 1, "2"), (1, 2, "p02-01", 0, "0"),
                 (2, 0, "p01-01", 1, "3"), (2, 1, "p03-01", 0, "[1, 0, 2]"), (2, 2, "zz-unknown", 1, "true")], items
deck = {r["qid"]: (r["box"], r["due"], r["misses"]) for r in con.execute("SELECT * FROM deck")}
assert deck == {"p01-01": (2, "2026-12-08", 1), "p03-01": (1, "2026-12-06", 2), "p05-07": (1, "2026-12-06", 1)}, deck
grad = sorted(r["qid"] for r in con.execute("SELECT qid FROM graduated"))
assert grad == ["p05-01", "p20-02"], grad
a1 = con.execute("SELECT label, filters FROM attempts WHERE id=1").fetchone()
assert a1["label"] == "Lesson 2 · RSA vs ECC" and json.loads(a1["filters"])["topic"] == 2, dict(a1)
a2 = con.execute("SELECT label, filters FROM attempts WHERE id=2").fetchone()
assert a2["label"] == "Mixed · all lessons", dict(a2)
assert con.execute("SELECT COUNT(*) FROM attempts").fetchone()[0] == 2 and con.execute("SELECT SUM(total), SUM(correct) FROM attempts").fetchone()[:] == (6, 3)
st = S.get_settings(); assert st["qid_scheme"] == 4 and st["quizLength"] == "10", st
assert [s["scheme"] for s in st["qid_migration"]["steps"]] == [2, 3, 4], st["qid_migration"]
con.close()
print("  history, deck, mastered list and attempt labels renamed; nothing lost")

# 2) idempotent: a second start changes nothing
before = (pathlib.Path(S.DB_PATH).read_bytes())
r2 = S.init_db(); print("second start:", r2)
assert r2["status"] == "already-current", r2
con = S.db(); assert [tuple(x) for x in con.execute("SELECT attempt_id, pos, qid, correct, given FROM attempt_items ORDER BY attempt_id, pos")] == items; con.close()
print("  idempotent")

# 3) fresh install: marker set, nothing to migrate, new ids never touched
fresh = tempfile.mkdtemp(prefix="cslh-mig-fresh-")
S.DATA_DIR = pathlib.Path(fresh); S.DB_PATH = S.DATA_DIR / "history.sqlite3"
r3 = S.init_db(); print("fresh install:", r3)
assert r3["status"] == "fresh"
with S.db() as con:
    con.execute("INSERT INTO deck VALUES('p12-01', 1, '2026-12-06', '2026-12-05', '2026-12-05', 1)")  # p12-01 is a NEW-scheme id here
r4 = S.init_db(); assert r4["status"] == "already-current"
with S.db() as con: assert con.execute("SELECT qid FROM deck").fetchone()[0] == "p12-01"
print("  fresh install marked current; new-scheme ids left alone")

# 4) failure mid-way rolls back completely
bad = tempfile.mkdtemp(prefix="cslh-mig-bad-")
S.DATA_DIR = pathlib.Path(bad); S.DB_PATH = S.DATA_DIR / "history.sqlite3"
old_db(S.DB_PATH)
orig_steps = S.QID_STEPS
broken = pathlib.Path(bad) / "broken-map.json"; spec2 = dict(spec3); spec2["map"] = {**spec3["map"], "p99-99": 7}; broken.write_text(json.dumps(spec2))  # int id fails AFTER the v2 step and real v3 renames ran
S.QID_STEPS = [orig_steps[0], (3, broken)]
try:
    S.init_db(); raise SystemExit("expected failure")
except TypeError:
    pass
S.QID_STEPS = orig_steps
with S.db() as con:
    assert con.execute("SELECT qid FROM attempt_items WHERE attempt_id=1 AND pos=0").fetchone()[0] == "p13-05"
    assert con.execute("SELECT COUNT(*) FROM settings WHERE key='qid_scheme'").fetchone()[0] == 0
print("  a failed migration leaves the old history untouched")
r5 = S.init_db(); assert r5["status"] == "migrated", r5
print("  and the next start migrates it")

# 5) a history already on scheme 2 (v1.1.x) gets only the v3 step
v2dir = tempfile.mkdtemp(prefix="cslh-mig-v2-")
S.DATA_DIR = pathlib.Path(v2dir); S.DB_PATH = S.DATA_DIR / "history.sqlite3"
con = sqlite3.connect(S.DB_PATH); con.executescript(S.SCHEMA)
con.execute("INSERT INTO settings VALUES('qid_scheme', '2')")
con.execute("INSERT INTO attempts(id, started_at, finished_at, mode, label, filters, total, correct, retake_of) VALUES(1,'2026-12-05T10:00:00','2026-12-05T10:05:00','topic','Retake · Lesson 16 · PQC & MTC', ?, 4, 2, NULL)", (json.dumps({"topic": 16, "difficulty": "all"}),))
con.execute("INSERT INTO attempts(id, started_at, finished_at, mode, label, filters, total, correct, retake_of) VALUES(2,'2026-12-05T11:00:00','2026-12-05T11:05:00','topic','Lesson 9 · HSMs', ?, 1, 1, NULL)", (json.dumps({"topic": 9}),))
con.executemany("INSERT INTO attempt_items VALUES(?,?,?,?,?)", [(1, 0, "p16-03", 1, "0"), (1, 1, "p10-01", 0, "2"), (1, 2, "p18-01", 1, "[0, 1]"), (1, 3, "p12-01", 0, "1"), (2, 0, "p09-01", 1, "0")])
# p12-01 -> p13-01 while p13-01 -> p15-01: overlapping primary keys in the deck need the two-pass rename
con.executemany("INSERT INTO deck VALUES(?,?,?,?,?,?)", [("p12-01", 1, "2026-12-06", "2026-12-05", "2026-12-05", 1), ("p13-01", 2, "2026-12-09", "2026-12-05", "2026-12-05", 1), ("p09-02", 1, "2026-12-06", "2026-12-05", "2026-12-05", 1)])
con.executemany("INSERT INTO graduated VALUES(?,?)", [("p17-04", "2026-12-05T09:00:00")])
con.commit(); con.close()
r6 = S.init_db(); print("v1.1.x history:", r6)
assert r6["status"] == "migrated" and r6["from"] == 2 and [s["scheme"] for s in r6["steps"]] == [3, 4], r6
assert r6["rows"] == {"attempt_items": 4, "deck": 2, "graduated": 1, "attempts": 1}, r6
with S.db() as con:
    assert [r[0] for r in con.execute("SELECT qid FROM attempt_items ORDER BY attempt_id, pos")] == ["p18-03", "p11-01", "p20-01", "p13-01", "p09-01"]
    assert {r["qid"]: r["box"] for r in con.execute("SELECT * FROM deck")} == {"p13-01": 1, "p15-01": 2, "p09-02": 1}
    assert [r[0] for r in con.execute("SELECT qid FROM graduated")] == ["p19-04"]
    a = con.execute("SELECT label, filters FROM attempts WHERE id=1").fetchone()
    assert a["label"] == "Retake · Lesson 18 · PQC & MTC" and json.loads(a["filters"])["topic"] == 18, dict(a)
    b = con.execute("SELECT label, filters FROM attempts WHERE id=2").fetchone()
    assert b["label"] == "Lesson 9 · HSMs" and json.loads(b["filters"])["topic"] == 9, dict(b)
assert S.init_db()["status"] == "already-current"
print("  scheme-2 history migrated through schemes 3 and 4 (ids, deck overlap, mastered, labels, filters); idempotent")

# 5b) a history on scheme 3 (v1.2.0 to v1.5.x) gets only the v4 step: lesson 18 questions that moved to lesson 21
v3dir = tempfile.mkdtemp(prefix="cslh-mig-v3-")
S.DATA_DIR = pathlib.Path(v3dir); S.DB_PATH = S.DATA_DIR / "history.sqlite3"
con = sqlite3.connect(S.DB_PATH); con.executescript(S.SCHEMA)
con.execute("INSERT INTO settings VALUES('qid_scheme', '3')")
con.execute("INSERT INTO attempts(id, started_at, finished_at, mode, label, filters, total, correct, retake_of) VALUES(1,'2026-12-08T10:00:00','2026-12-08T10:05:00','topic','Lesson 18 · PQC & MTC', ?, 4, 1, NULL)", (json.dumps({"topic": 18}),))
con.executemany("INSERT INTO attempt_items VALUES(?,?,?,?,?)", [(1, 0, "p18-05", 0, "1"), (1, 1, "p18-03", 1, "0"), (1, 2, "p18-12", 0, "2"), (1, 3, "p18-10", 0, "[0, 1, 2]")])
con.executemany("INSERT INTO deck VALUES(?,?,?,?,?,?)", [("p18-07", 1, "2026-12-10", "2026-12-08", "2026-12-08", 1), ("p18-03", 2, "2026-12-11", "2026-12-08", "2026-12-08", 1), ("p18-12", 1, "2026-12-10", "2026-12-08", "2026-12-08", 2)])
con.executemany("INSERT INTO graduated VALUES(?,?)", [("p18-06", "2026-12-08T09:00:00")])
con.commit(); con.close()
r7 = S.init_db(); print("v1.5.x history:", r7)
assert r7["status"] == "migrated" and r7["from"] == 3 and [s["scheme"] for s in r7["steps"]] == [4], r7
assert r7["rows"] == {"attempt_items": 3, "deck": 2, "graduated": 1, "attempts": 0}, r7
with S.db() as con:
    assert [tuple(r) for r in con.execute("SELECT qid, given FROM attempt_items ORDER BY pos")] == [("p21-01", "1"), ("p18-03", "0"), ("p21-08", "2"), ("p21-06", "[0, 1, 2]")]
    assert {r["qid"]: r["box"] for r in con.execute("SELECT * FROM deck")} == {"p21-03": 1, "p18-03": 2, "p21-08": 1}
    assert [r[0] for r in con.execute("SELECT qid FROM graduated")] == ["p21-02"]
    a = con.execute("SELECT label, filters FROM attempts WHERE id=1").fetchone()
    assert a["label"] == "Lesson 18 · PQC & MTC" and json.loads(a["filters"])["topic"] == 18, dict(a)   # lesson numbers did not move
assert S.init_db()["status"] == "already-current"
print("  scheme-3 history migrated to scheme 4 only (ids in history, deck and mastered list; labels untouched); idempotent")

# 6) optional: a COPY of a real history file
if len(sys.argv) > 1:
    src = pathlib.Path(sys.argv[1])
    live = tempfile.mkdtemp(prefix="cslh-mig-live-")
    shutil.copy2(src, pathlib.Path(live) / "history.sqlite3")
    S.DATA_DIR = pathlib.Path(live); S.DB_PATH = S.DATA_DIR / "history.sqlite3"
    c = sqlite3.connect(S.DB_PATH)
    cnt = lambda c: {t: c.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0] for t in ("attempts", "attempt_items", "deck", "graduated")}
    pre = cnt(c); pre_ids = sorted(r[0] for r in c.execute("SELECT qid FROM attempt_items")); c.close()
    r = S.init_db()
    c = sqlite3.connect(S.DB_PATH); post = cnt(c)
    post_ids = sorted(r[0] for r in c.execute("SELECT qid FROM attempt_items"))
    unknown = sorted({q for (q,) in c.execute("SELECT qid FROM attempt_items UNION SELECT qid FROM deck UNION SELECT qid FROM graduated") if q not in bank_ids})
    c.close()
    print("live copy:", {"before": pre, "after": post, "result": r, "ids_not_in_bank_after": unknown})
    assert pre == post, "row counts must not change"
    chain = {1: QMAP, 2: Q3TO4, 3: Q4}.get(r.get("from"), {})      # the renames this copy needed, by the scheme it was on
    assert sorted(chain.get(q, q) for q in pre_ids) == post_ids or r["status"] != "migrated"
    assert not unknown, unknown
print("migration tests passed")
