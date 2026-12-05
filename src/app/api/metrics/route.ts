import { computeMetrics } from "@/lib/audit/engine";
import { serveAudit } from "@/lib/audit/http";

/** POST an AuditInput → raw AuditMetrics only (no scores or flags). */
export async function POST(req: Request) {
  return serveAudit(req, computeMetrics);
}
