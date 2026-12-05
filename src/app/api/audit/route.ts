import { computeAudit } from "@/lib/audit/engine";
import { serveAudit } from "@/lib/audit/http";

/** POST an AuditInput → full AuditResult (metrics, 0-100 scores, flags). */
export async function POST(req: Request) {
  return serveAudit(req, computeAudit);
}
