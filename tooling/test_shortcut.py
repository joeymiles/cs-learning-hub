"""Shortcut policy (Windows paths mocked): create at first run, adopt ours, never clobber a foreign one,
refresh after the folder moves, don't nag after the user deletes it. Run: python3 tooling/test_shortcut.py"""
import os, sys, tempfile, pathlib, types
os.environ["CSLH_DATA_DIR"] = tempfile.mkdtemp(prefix="cslh-sc-")
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent / "app"))
import server as S  # noqa: E402

desk = pathlib.Path(tempfile.mkdtemp(prefix="desk-"))
S.IS_WINDOWS = True
S.desktop_dir = lambda: desk
S.init_db()
lnk = desk / "CS Learning Hub.lnk"
calls = {"create": 0}
stored_args = {"v": ""}

def fake_run(cmd, env=None, **kw):
    script = cmd[-1]
    if "CreateShortcut" in script and "$s.Save()" in script:         # create
        assert "-WindowStyle Hidden" in script and "powershell.exe" in script and "icon" not in script.lower().replace("iconlocation", "")
        assert "$s.IconLocation=$env:CSLH_ICO+',0'" in script and "WindowStyle=7" in script
        assert env["CSLH_ICO"].endswith("icon.ico") and env["CSLH_START"].endswith("start.ps1")
        lnk.write_text("lnk"); stored_args["v"] = f'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "{env["CSLH_START"]}"'
        calls["create"] += 1
        return types.SimpleNamespace(returncode=0, stdout="", stderr="")
    return types.SimpleNamespace(returncode=0, stdout=stored_args["v"], stderr="")   # read
S.subprocess.run = fake_run

def reset(): 
    S.set_settings({"shortcutOffered": False, "shortcutPath": "", "shortcutNotice": ""}); calls["create"] = 0
st = S.get_settings

# 1 fresh install: created + notice
reset(); S.ensure_shortcut()
assert lnk.exists() and calls["create"] == 1 and st()["shortcutNotice"] == "created" and st()["shortcutPath"] == str(lnk), st()
# 2 second launch: nothing re-created
S.set_settings({"shortcutNotice": ""}); S.ensure_shortcut()
assert calls["create"] == 1 and not st().get("shortcutNotice")
# 3 user deleted it: not nagged / not recreated
lnk.unlink(); S.ensure_shortcut(); assert not lnk.exists() and calls["create"] == 1
# 4 an installer-made shortcut already exists for this folder (settings empty): adopted silently, no notice
reset(); lnk.write_text("lnk"); stored_args["v"] = f'powershell.exe -File "{S.ROOT_DIR / "start.ps1"}"'
S.ensure_shortcut(); assert calls["create"] == 0 and st()["shortcutPath"] == str(lnk) and not st().get("shortcutNotice")
# 5 foreign shortcut with same name: left alone
reset(); stored_args["v"] = 'cmd.exe /c something-else'
S.ensure_shortcut(); assert calls["create"] == 0 and st()["shortcutNotice"] == "other"
# 6 ours from an earlier location (folder moved): refreshed
reset(); S.set_settings({"shortcutOffered": True, "shortcutPath": str(lnk)}); stored_args["v"] = r'powershell.exe -File "D:\old\start.ps1"'
S.ensure_shortcut(); assert calls["create"] == 1 and st()["shortcutNotice"] == "refreshed"
# 7 failure is reported, not raised
reset(); lnk.unlink()
S.subprocess.run = lambda *a, **k: types.SimpleNamespace(returncode=1, stdout="", stderr="boom")
S.ensure_shortcut(); assert st()["shortcutNotice"].startswith("shortcut creation failed"), st()
print("SHORTCUT POLICY OK (7 scenarios)")
