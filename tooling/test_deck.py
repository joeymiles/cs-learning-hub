"""Leitner schedule test with simulated dates (no server needed). Run: python3 tooling/test_deck.py"""
import datetime as dt, os, sys, tempfile, pathlib
tmp = tempfile.mkdtemp(prefix="cslh-deck-")
os.environ["CSLH_DATA_DIR"] = tmp
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "app"))
import server as S  # noqa: E402
S.init_db()
D = lambda n: dt.date(2027, 1, 1) + dt.timedelta(days=n)
def step(qid, ok, day, expect, due=None, box=None):
    with S.db() as con:
        got = S.apply_answer_to_deck(con, qid, ok, D(day))
        row = con.execute("SELECT box, due FROM deck WHERE qid=?", (qid,)).fetchone()
    assert got == expect, (qid, day, got, expect)
    if due is not None: assert row and row["due"] == D(due).isoformat(), (qid, day, dict(row) if row else None, D(due))
    if box is not None: assert row and row["box"] == box, (qid, day, dict(row))
    print(f"  day {day:>2} {'right' if ok else 'wrong':5} -> {got:9} " + (f"box {row['box']} due {row['due']}" if row else "(out of deck)"))
print("Happy path q1:")
step("q1", False, 0, "added", due=1, box=1)
step("q1", True, 0, "early", due=1, box=1)          # same-day correct: practice only
step("q1", True, 1, "box2", due=4, box=2)
step("q1", True, 3, "early", due=4, box=2)          # before due: no move
step("q1", True, 4, "box3", due=11, box=3)
step("q1", True, 11, "graduated")
with S.db() as con: assert con.execute("SELECT COUNT(*) FROM graduated WHERE qid='q1'").fetchone()[0] == 1
print("Reset path q2:")
step("q2", False, 0, "added", due=1, box=1)
step("q2", True, 1, "box2", due=4, box=2)
step("q2", False, 2, "reset", due=3, box=1)          # wrong anytime -> box 1, due tomorrow
step("q2", True, 5, "box2", due=8, box=2)            # late but correct: still moves up
print("Correct answer to a question never missed q3:")
step("q3", True, 0, "none")
print("deck_state with CSLH_TODAY:")
os.environ["CSLH_TODAY"] = D(8).isoformat()
st = S.deck_state(); print("  today", st["today"], "due", st["dueCount"], "items", [(i["qid"], i["box"], i["due"], i["isDue"]) for i in st["items"]], "graduated", st["graduated"])
assert st["dueCount"] == 1 and st["graduated"] == 1
print("ALL DECK TESTS PASSED")
