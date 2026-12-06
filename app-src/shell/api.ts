import { webGet, webPost } from "./webstore";

/** True only on the static site (docs/index.html). The desktop window never sets this. */
export function isWebPage(): boolean {
  return typeof document !== "undefined" && document.documentElement?.dataset?.cslh === "web";
}

const token = (document.querySelector('meta[name="cslh-token"]') as HTMLMetaElement | null)?.content || "";
export async function apiGet<T = any>(path: string): Promise<T> {
  if (isWebPage()) return webGet<T>(path);
  const r = await fetch(path, { cache: "no-store" });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}
export async function apiPost<T = any>(path: string, body: unknown = {}): Promise<T> {
  if (isWebPage()) return webPost<T>(path, body);
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", "X-CSLH-Token": token }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data && (data as any).error) || `${path}: HTTP ${r.status}`);
  return data as T;
}
export function reportError(message: string) {
  if (isWebPage()) return;
  apiPost("/api/client-log", { message }).catch(() => {});
}
