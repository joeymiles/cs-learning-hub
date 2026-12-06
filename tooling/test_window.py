"""Edge window flags: maximized, no fixed size. Run: python3 tooling/test_window.py"""
import os, sys, tempfile, pathlib
os.environ["CSLH_DATA_DIR"] = tempfile.mkdtemp(prefix="cslh-win-")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "app"))
import server as S  # noqa: E402
args = S.edge_window_args(r"C:\Path\msedge.exe", "http://127.0.0.1:47811/", pathlib.Path(r"C:\app\data\edge-profile"))
assert "--start-maximized" in args, args
assert not any(a.startswith("--window-size") for a in args), args
assert any(a.startswith("--app=http://127.0.0.1:47811/") for a in args), args
assert args[0].endswith("msedge.exe")
# start.ps1 (already-running path) must also maximize
ps = (pathlib.Path(__file__).resolve().parent.parent / "start.ps1").read_text(encoding="utf-8")
assert "--start-maximized" in ps
assert "--window-size" not in ps
print("EDGE WINDOW FLAGS OK:", " ".join(args[1:]))
