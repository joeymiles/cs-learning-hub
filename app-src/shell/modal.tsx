import { createContext, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useGrokTheme } from "../kit";

/** safe: the action throws something away without the reader typing a word first, so the keyboard starts on Cancel. */
type ModalOpts = { title: string; body: ReactNode; confirmLabel?: string; cancelLabel?: string | null; danger?: boolean; requireText?: string; safe?: boolean };
type Toast = { id: number; text: string; tone?: "success" | "warning" | "danger" };
type Ctx = { confirm: (o: ModalOpts) => Promise<boolean>; toast: (text: string, tone?: Toast["tone"]) => void };
const ModalCtx = createContext<Ctx>({ confirm: async () => false, toast: () => {} });
export const useModal = () => useContext(ModalCtx);

export function ModalHost({ children }: { children: ReactNode }) {
  const t = useGrokTheme();
  const [m, setM] = useState<(ModalOpts & { resolve: (v: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const okRef = useRef<HTMLButtonElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const opener = useRef<HTMLElement | null>(null);       // what had the keyboard when the dialog opened; it gets it back
  const confirm = (o: ModalOpts) => new Promise<boolean>(resolve => { opener.current = document.activeElement as HTMLElement | null; setTyped(""); setM({ ...o, resolve }); });
  const toast = (text: string, tone?: Toast["tone"]) => { const id = Date.now() + Math.random(); setToasts(x => [...x, { id, text, tone }]); setTimeout(() => setToasts(x => x.filter(y => y.id !== id)), 3800); };
  const close = (v: boolean) => {
    if (!m) return;
    m.resolve(v); setM(null);
    const from = opener.current;
    setTimeout(() => { if (from && document.contains(from)) from.focus(); }, 0);
  };
  useEffect(() => {
    if (!m) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && m.cancelLabel !== null) close(false); };
    // A question belongs to the page it was asked on. When the address changes under it (Back, on a phone the usual
    // way to dismiss a dialog), it closes as cancelled and does not stay over another page.
    const onMove = () => { if (m.cancelLabel !== null) close(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", onMove);
    setTimeout(() => (m.safe && m.cancelLabel !== null ? cancelRef : okRef).current?.focus(), 30);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("hashchange", onMove); };
  }, [m]);
  const blocked = !!m?.requireText && typed.trim() !== m.requireText;
  return (
    <ModalCtx.Provider value={{ confirm, toast }}>
      {children}
      {m && (
        <div className="modal-scrim" role="presentation" onMouseDown={e => { if (e.target === e.currentTarget && m.cancelLabel !== null) close(false); }}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <h2 id="modal-title" style={{ ...t.font.heading2, margin: "0 0 10px", fontWeight: 640, color: m.danger ? t.text.danger : t.text.primary }}>{m.title}</h2>
            <div style={{ ...t.font.body2, color: t.text.primary, display: "flex", flexDirection: "column", gap: 10 }}>{m.body}</div>
            {m.requireText && (
              <label style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 14, ...t.font.label, color: t.text.secondary }}>
                Type {m.requireText} to confirm
                <input className="kit-field" value={typed} onChange={e => setTyped(e.target.value)} autoFocus />
              </label>
            )}
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 18, flexWrap: "wrap" }}>
              {m.cancelLabel !== null && <button ref={cancelRef} className="kit-btn kit-btn-quiet" onClick={() => close(false)}>{m.cancelLabel || "Cancel"}</button>}
              <button ref={okRef} className={"kit-btn " + (m.danger ? "kit-btn-danger" : "kit-btn-primary")} disabled={blocked} onClick={() => close(true)}>{m.confirmLabel || "OK"}</button>
            </div>
          </div>
        </div>
      )}
      <div className="toasts" aria-live="polite">
        {toasts.map(x => <div key={x.id} className={"toast " + (x.tone || "")}>{x.text}</div>)}
      </div>
    </ModalCtx.Provider>
  );
}
