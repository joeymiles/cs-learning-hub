"""Two guards in app/server.py that are pure functions, so they can be tested on any system:
static_target() refuses a file name before the file system is touched (on Windows a name that
starts with two slashes is a network path), and uninstall_blocker() says when a run must not hand
its folder to the uninstaller. Run: python3 tooling/test_server_guards.py"""
import os, sys, tempfile, pathlib
os.environ["CSLH_DATA_DIR"] = tempfile.mkdtemp(prefix="cslh-guard-")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "app"))
import server as S  # noqa: E402

# 1 names that never reach the file system
REFUSED = [
    "", "/x", "//attacker.example/share/x", "///attacker.example/share/x", "../server.py", "..", "a/../b",
    "a/./b", "a\\b", "\\\\attacker.example\\share\\x", "C:/x", "c:x", "app.js:stream", ".hidden", "a//b", "a/",
    "%2e%2e/x", "x y", "~x", "a/..", "a/.git",
    # a dot at the end (Windows drops it) and the names Windows keeps for devices, with or without an extension
    "app.js.", "index.html..", "nul.", "nul", "NUL.txt", "con", "con.html", "aux", "prn", "com1", "COM9.txt", "lpt1", "a/nul",
    # longer than 255 characters: refused before any part of it is looked at
    "/".join(["a"] * 200),
]
for name in REFUSED:
    assert S.static_target(name) is None, f"accepted: {name!r}"

# 2 plain names, also one folder down, stay inside app/static (the file need not exist). The last four only look
#   like device names.
ACCEPTED = ["app.js", "app.css", "icon.ico", "index.html", "_t/a.pem", "a.b-c_d/e.f", "console.js", "nullable.css", "com10.txt", "auxiliary/x"]
inside = S.STATIC_DIR.resolve()
for name in ACCEPTED:
    target = S.static_target(name)
    assert target is not None and inside in target.parents, f"refused or outside: {name!r} -> {target}"

# 3 the uninstall rule
root = pathlib.Path(tempfile.mkdtemp(prefix="cslh-root-")).resolve()
home_data = (root / "data").resolve()
assert S.uninstall_blocker(False, root, home_data) == "", "an installed copy with its own data folder may uninstall"
assert "nothing was deleted" in S.uninstall_blocker(True, root, home_data), "a serve-only run never uninstalls"
elsewhere = pathlib.Path(tempfile.mkdtemp(prefix="cslh-else-")).resolve()
assert "nothing was deleted" in S.uninstall_blocker(False, root, elsewhere), "data folder elsewhere: never uninstalls"
assert "nothing was deleted" in S.uninstall_blocker(True, root, elsewhere)

# 4 start_uninstall() obeys it: on Windows a blocked run answers as a preview and starts nothing
started = []
S.subprocess.Popen = lambda *a, **k: started.append(a)
S.IS_WINDOWS = True
S.STATE.no_window = True
answer = S.start_uninstall()
assert answer.get("preview") is True and "nothing was deleted" in answer.get("message", ""), answer
S.STATE.no_window = False          # this test run has CSLH_DATA_DIR set, so the second rule answers
answer = S.start_uninstall()
assert answer.get("preview") is True and "CSLH_DATA_DIR" in answer.get("message", ""), answer
assert started == [], "the uninstaller was started"
print(f"SERVER GUARDS OK ({len(REFUSED)} refused names, {len(ACCEPTED)} accepted, 4 uninstall cases, 2 hand-offs refused)")
