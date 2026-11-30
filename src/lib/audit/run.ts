import { computeAudit } from "./engine";
import type { AuditInput, AuditResult } from "./types";

export type AuditRun = AuditResult & { engine: "go" | "local" };

/** The Go function lives at /api/audit on Vercel. In `next dev` it doesn't exist (unless
 * AUDIT_DEV_URL proxies to `go run ./tools/devserver`), so after one 404 we stay local. */
let goAvailable: boolean | null = null;
const cache = new Map<string, Promise<AuditRun>>();

async function viaGo(input: AuditInput): Promise<AuditResult | null> {
  if (goAvailable === false) return null;
  try {
    const res = await fetch("/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(4000),
    });
    if (res.status === 404 || res.status === 405) {
      goAvailable = false;
      return null;
    }
    if (!res.ok) return null;
    const json = (await res.json()) as AuditResult;
    if (json?.version !== 1 || !json.metrics || !json.scores) return null;
    goAvailable = true;
    return json;
  } catch {
    return null;
  }
}

export function runAudit(input: AuditInput): Promise<AuditRun> {
  const key = JSON.stringify(input);
  let p = cache.get(key);
  if (!p) {
    p = viaGo(input).then((go) => (go ? { ...go, engine: "go" as const } : { ...computeAudit(input), engine: "local" as const }));
    cache.set(key, p);
    if (cache.size > 8) cache.delete(cache.keys().next().value!);
  }
  return p;
}
