import { useGrokTheme } from "../kit";
import { useModal } from "./modal";
import { apiPost } from "./api";
import type { Boot } from "./main";

/** Quit and Uninstall, Quit is in the top bar; Uninstall is on the About page. Both confirm in the app's own modal. */
export function useAppActions(boot: Boot) {
  const t = useGrokTheme();
  const { confirm, toast } = useModal();

  const quit = async () => {
    const ok = await confirm({ title: "Quit CS Learning Hub?", confirmLabel: "Quit", body: <span>The app window closes and the local server stops. Your history is already saved.</span> });
    if (!ok) return;
    try { await apiPost("/api/quit"); } catch { /* server may already be gone */ }
    document.body.innerHTML = ""; document.title = "CS Learning Hub";
    setTimeout(() => window.close(), 100);
  };

  const uninstall = async () => {
    const ok = await confirm({
      title: "Uninstall CS Learning Hub?", danger: true, requireText: "UNINSTALL", confirmLabel: "Uninstall and delete",
      body: <>
        <span>This closes the app and permanently deletes:</span>
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>The app folder and everything in it, the source included: <code>{boot.rootDir}</code></li>
          <li>Your quiz history and missed-question deck (everything in <code>{boot.dataDir}</code>)</li>
          <li>The Desktop shortcut this app created{boot.settings.shortcutPath ? <>: <code>{boot.settings.shortcutPath}</code></> : null}</li>
        </ul>
        <span style={{ color: t.text.danger, fontWeight: 600 }}>Your quiz history cannot be recovered after this.</span>
        <span>Python and Microsoft Edge are not touched. This app did not install any other tools, so there is nothing else to remove.</span>
      </>,
    });
    if (!ok) return;
    try {
      const r = await apiPost("/api/uninstall", { confirm: "UNINSTALL" });
      if (r.preview) { toast(r.message, "warning"); return; }
      document.body.innerHTML = ""; setTimeout(() => window.close(), 150);
    } catch (e) { toast(String((e as Error).message), "danger"); }
  };

  return { quit, uninstall };
}
