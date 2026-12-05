import { computeAudit } from "./engine";
import type { AuditInput, AuditResult } from "./types";

export type AuditRun = AuditResult & { engine: "server" | "local" };

/* The audit runs on the server route (/api/audit). If it can't be reached (offline, slow
 * network), the same engine runs in the browser so the dashboard never goes blank. */
const cache = new Map<string, Promise<AuditRun>>();

async function viaServer(input: AuditInput): Promise<AuditResult | null> {
  try {
    const res = await fetch("/api/audit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as AuditResult;
    return json?.version === 1 && json.metrics && json.scores ? json : null;
  } catch {
    return null;
  }
}

export function runAudit(input: AuditInput): Promise<AuditRun> {
  const key = JSON.stringify(input);
  let p = cache.get(key);
  if (!p) {
    p = viaServer(input).then((r) => (r ? { ...r, engine: "server" as const } : { ...computeAudit(input), engine: "local" as const }));
    cache.set(key, p);
    if (cache.size > 8) cache.delete(cache.keys().next().value!);
  }
  return p;
}
