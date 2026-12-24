export type AccessGate = { enabled: boolean; code: string };

/** Absolute `/file` in the web app; relative to the page in the static APK / desktop copy. */
export function publicFile(name: string): string {
  const base = import.meta.env.BASE_URL || "/";
  if (base.startsWith(".")) return new URL(name, document.baseURI).href;
  const prefix = base.endsWith("/") ? base : `${base}/`;
  return `${prefix}${name}`;
}

export async function resolveAccessGate(): Promise<AccessGate> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 2000);
  try {
    const res = await fetch(publicFile("access-code.json"), { cache: "no-store", signal: ctrl.signal });
    if (!res.ok) return { enabled: false, code: "" };
    const json = (await res.json()) as { enabled?: unknown; code?: unknown };
    const code = typeof json.code === "string" ? json.code : "";
    return { enabled: Boolean(json.enabled) && code.length > 0, code };
  } catch {
    return { enabled: false, code: "" };
  } finally {
    clearTimeout(timer);
  }
}