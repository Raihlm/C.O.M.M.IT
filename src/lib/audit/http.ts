import type { AuditInput } from "./types";

/* Shared request handling for the /api/audit and /api/metrics route handlers.
 * The audit is pure computation over the posted data: no secrets, no storage. */

const MAX_BODY = 1 << 20; // 1 MiB is plenty for 60 days of personal data
const MAX_WINDOW = 90;

const headers = { "Cache-Control": "no-store" };
const fail = (status: number, error: string) => Response.json({ error }, { status, headers });

function isDay(s: unknown): s is string {
  if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(`${s}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
const num = (v: unknown, fallback: number) => (typeof v === "number" && Number.isFinite(v) ? v : fallback);

/** Parses and normalizes the POSTed AuditInput, runs `fn` and returns its JSON. */
export async function serveAudit(req: Request, fn: (input: AuditInput) => unknown): Promise<Response> {
  const text = await req.text().catch(() => null);
  if (text == null) return fail(400, "invalid body");
  if (text.length > MAX_BODY) return fail(413, "body too large");

  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(text);
  } catch {
    return fail(400, "invalid JSON body");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fail(400, "invalid JSON body");
  if (!isDay(raw.today)) return fail(400, '"today" must be YYYY-MM-DD');

  const input: AuditInput = {
    today: raw.today,
    windowDays: Math.min(MAX_WINDOW, Math.max(0, num(raw.windowDays, 14))),
    dailyBudget: num(raw.dailyBudget, 0),
    maxRiskPct: num(raw.maxRiskPct, 20),
    days: list(raw.days),
    logs: list(raw.logs),
    doneDates: list(raw.doneDates),
    transactions: list(raw.transactions),
    accounts: list(raw.accounts),
    topics: list(raw.topics),
    courses: list(raw.courses),
    tracks: list(raw.tracks),
  };

  try {
    return Response.json(fn(input), { headers });
  } catch {
    return fail(500, "audit failed");
  }
}
