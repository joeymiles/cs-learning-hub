const token = (document.querySelector('meta[name="cslh-token"]') as HTMLMetaElement | null)?.content || "";
export async function apiGet<T = any>(path: string): Promise<T> {
  const r = await fetch(path, { cache: "no-store" });
  if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
  return r.json();
}
export async function apiPost<T = any>(path: string, body: unknown = {}): Promise<T> {
  const r = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json", "X-CSLH-Token": token }, body: JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((data && (data as any).error) || `${path}: HTTP ${r.status}`);
  return data as T;
}
export function reportError(message: string) { apiPost("/api/client-log", { message }).catch(() => {}); }
