/* TypeScript audit engine — the reference implementation and offline fallback for the
 * Go engine (internal/audit/engine.go). Keep both in lock-step: same thresholds, same
 * rounding, same flag order. internal/audit/testdata/{input,expected}.json pins them. */
import { STALE_DAYS, type AuditFlag, type AuditInput, type AuditMetrics, type AuditResult, type AuditScores } from "./types";

const DAY = 86_400_000;

function utc(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}
function addDays(key: string, n: number) {
  const t = new Date(utc(key) + n * DAY);
  const p = (x: number) => String(x).padStart(2, "0");
  return `${t.getUTCFullYear()}-${p(t.getUTCMonth() + 1)}-${p(t.getUTCDate())}`;
}
function daysBetween(a: string, b: string) {
  return Math.round((utc(b) - utc(a)) / DAY);
}
const r = (x: number, places: number) => {
  const f = 10 ** places;
  return Math.round(x * f) / f;
};
const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const byCodeUnit = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

export function computeMetrics(input: AuditInput): AuditMetrics {
  const N = Math.max(1, Math.round(input.windowDays || 14));
  const today = input.today;
  const from = addDays(today, -(N - 1));
  const inWindow = (d: string) => d >= from && d <= today;

  /* ── activity ── */
  const active = new Set<string>();
  for (const l of input.logs) if (inWindow(l.date)) active.add(l.date);
  for (const d of input.doneDates) if (inWindow(d)) active.add(d);
  for (const d of input.days) if (d.reviewDone && inWindow(d.date)) active.add(d.date);

  const windowDays = input.days.filter((d) => inWindow(d.date));
  // Today only counts once it's reviewed — an open day hasn't missed its minimum yet.
  const minDays = windowDays.filter((d) => d.minimumTotal > 0 && (d.date !== today || d.reviewDone));
  const minimumHitRate = minDays.length ? r(avg(minDays.map((d) => Math.min(1, d.minimumDone / d.minimumTotal))), 3) : null;
  const reviews = windowDays.filter((d) => d.reviewDone).length;

  /* ── wellbeing ── */
  const hasEnergy = (d: { reviewDone: boolean; energy?: number }) => d.reviewDone && typeof d.energy === "number" && d.energy >= 1 && d.energy <= 5;
  const energyDays = windowDays.filter(hasEnergy);
  const avgEnergy = energyDays.length ? r(avg(energyDays.map((d) => d.energy!)), 2) : null;
  const reviewed = input.days.filter(hasEnergy).sort((a, b) => byCodeUnit(b.date, a.date));
  let lowEnergyStreak = 0;
  for (const d of reviewed) {
    if (d.energy! <= 2) lowEnergyStreak++;
    else break;
  }
  const lateLogs = input.logs.filter((l) => inWindow(l.date) && (l.hour >= 23 || l.hour < 4)).length;

  /* ── cashflow ── */
  const expenses = input.transactions.filter((t) => t.type === "expense" && inWindow(t.date));
  const totalExpense = expenses.reduce((s, t) => s + t.amount, 0);
  const byDay = new Map<string, number>();
  for (const t of expenses) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.amount);
  const spendDays = [...byDay.values()].filter((v) => v > 0).length;
  const daysOverBudget = input.dailyBudget > 0 ? [...byDay.values()].filter((v) => v > input.dailyBudget).length : 0;
  const daysOver100k = [...byDay.values()].filter((v) => v > 100_000).length;

  const wants = expenses.filter((t) => t.want);
  const leakTotal = wants.reduce((s, t) => s + t.amount, 0);
  const leakByCat = new Map<string, number>();
  for (const t of wants) leakByCat.set(t.category, (leakByCat.get(t.category) ?? 0) + t.amount);
  const topLeak = [...leakByCat.entries()].sort((a, b) => b[1] - a[1] || byCodeUnit(a[0], b[0]))[0];

  const low: number[] = [];
  const good: number[] = [];
  for (const d of energyDays) (d.energy! <= 2 ? low : good).push(byDay.get(d.date) ?? 0);
  const goodAvg = good.length ? avg(good) : 0;
  const lowEnergySpendRatio = low.length && good.length && goodAvg > 0 ? r(avg(low) / goodAvg, 2) : null;

  let assets = 0;
  let riskValue = 0;
  for (const a of input.accounts) {
    if (a.debt) continue;
    const v = Math.max(0, a.value);
    assets += v;
    if (a.risk) riskValue += v;
  }
  const riskInflow = input.transactions
    .filter((t) => t.type === "transfer" && t.toRisk && inWindow(t.date))
    .reduce((s, t) => s + t.amount, 0);

  /* ── knowledge ── */
  const stale = (last: string | undefined, days: number) => !last || daysBetween(last, today) >= days;
  const learning = input.topics.filter((t) => t.status === "learning" || t.status === "review");
  const staleTopics = learning.filter((t) => stale(t.lastStudied, STALE_DAYS.topics)).length;
  const abandonedCourses = input.courses
    .filter((c) => c.status === "active" && c.doneUnits < c.totalUnits && stale(c.lastProgress, STALE_DAYS.courses))
    .map((c) => c.name)
    .sort(byCodeUnit);
  const staleTracks = input.tracks
    .filter((t) => t.status === "active" && stale(t.lastActivity, STALE_DAYS.tracks))
    .map((t) => t.name)
    .sort(byCodeUnit);

  return {
    windowDays: N,
    activeDays: active.size,
    consistency: r(active.size / N, 3),
    minimumHitRate,
    minimumDays: minDays.length,
    reviews,
    reviewRate: r(reviews / N, 3),
    avgEnergy,
    lowEnergyStreak,
    lateLogs,
    totalExpense,
    avgDailySpend: Math.round(totalExpense / N),
    spendDays,
    daysOverBudget,
    daysOver100k,
    leakTotal,
    leakCount: wants.length,
    leakShare: totalExpense > 0 ? r(leakTotal / totalExpense, 3) : 0,
    topLeakCategory: topLeak ? topLeak[0] : null,
    lowEnergySpendRatio,
    assets,
    riskValue,
    riskShare: assets > 0 ? r(riskValue / assets, 3) : 0,
    riskInflow,
    topics: input.topics.length,
    avgConfidence: input.topics.length ? r(avg(input.topics.map((t) => t.confidence)), 1) : null,
    staleTopics,
    abandonedCourses,
    staleTracks,
  };
}

export function computeScores(m: AuditMetrics, input: AuditInput): AuditScores {
  let activity: number | null = null;
  if (m.activeDays > 0 || m.minimumDays > 0 || m.reviews > 0) {
    const v = m.minimumHitRate === null ? 0.75 * m.consistency + 0.25 * m.reviewRate : 0.5 * m.consistency + 0.35 * m.minimumHitRate + 0.15 * m.reviewRate;
    activity = clamp(Math.round(100 * v), 0, 100);
  }

  let knowledge: number | null = null;
  if (m.topics > 0 && m.avgConfidence !== null) {
    const learning = input.topics.filter((t) => t.status === "learning" || t.status === "review").length;
    const staleRatio = learning > 0 ? m.staleTopics / learning : 0;
    knowledge = clamp(Math.round(0.7 * m.avgConfidence + 30 * (1 - staleRatio)) - 10 * m.abandonedCourses.length, 0, 100);
  }

  let cashflow: number | null = null;
  if (m.totalExpense > 0 || m.assets > 0) {
    let penalty = 0;
    if (input.dailyBudget > 0 && m.spendDays > 0) penalty += 35 * (m.daysOverBudget / m.spendDays);
    penalty += 30 * m.leakShare;
    const limit = input.maxRiskPct / 100;
    if (limit > 0 && m.riskShare > limit) {
      penalty += Math.min(25, (25 * (m.riskShare - limit)) / limit);
      if (m.riskInflow > 0) penalty += 10;
    }
    cashflow = clamp(Math.round(100 - penalty), 0, 100);
  }

  let wellbeing: number | null = null;
  if (m.avgEnergy !== null) {
    const v = ((m.avgEnergy - 1) / 4) * 100 - 10 * Math.max(0, m.lowEnergyStreak - 1) - 3 * m.lateLogs;
    wellbeing = clamp(Math.round(v), 0, 100);
  }

  const parts = [activity, knowledge, cashflow, wellbeing].filter((x): x is number => x !== null);
  const overall = parts.length ? Math.round(avg(parts)) : null;
  return { overall, activity, knowledge, cashflow, wellbeing };
}

export function computeFlags(m: AuditMetrics, input: AuditInput): AuditFlag[] {
  const flags: AuditFlag[] = [];
  const N = m.windowDays;
  const limit = input.maxRiskPct / 100;
  const names = (xs: string[]) => xs.slice(0, 3).join(", ");

  if (m.lowEnergyStreak >= 2)
    flags.push({ id: "burnout_risk", severity: m.lowEnergyStreak >= 3 ? "critical" : "warn", pillar: "wellbeing", params: { n: m.lowEnergyStreak } });
  if (m.lateLogs >= 3) flags.push({ id: "late_nights", severity: "warn", pillar: "wellbeing", params: { n: m.lateLogs, d: N } });
  if (m.minimumDays >= 3 && m.minimumHitRate !== null && m.minimumHitRate < 0.5)
    flags.push({
      id: "minimum_slipping",
      severity: m.minimumHitRate < 0.25 ? "critical" : "warn",
      pillar: "activity",
      params: { pct: Math.round(m.minimumHitRate * 100), d: N },
    });
  if (N >= 7 && m.activeDays > 0 && m.reviewRate < 0.3) flags.push({ id: "no_reviews", severity: "warn", pillar: "activity", params: { n: m.reviews, d: N } });
  if (m.staleTracks.length) flags.push({ id: "stale_tracks", severity: "info", pillar: "activity", params: { names: names(m.staleTracks), days: STALE_DAYS.tracks } });
  if (m.totalExpense > 0 && m.leakShare >= 0.25)
    flags.push({
      id: "spending_leak",
      severity: m.leakShare >= 0.4 ? "critical" : "warn",
      pillar: "cashflow",
      params: { pct: Math.round(m.leakShare * 100), amount: m.leakTotal, category: m.topLeakCategory ?? "" },
    });
  if (input.dailyBudget > 0 && m.spendDays >= 3 && m.daysOverBudget / m.spendDays >= 0.5)
    flags.push({ id: "over_budget", severity: "warn", pillar: "cashflow", params: { n: m.daysOverBudget, d: m.spendDays } });
  if (m.lowEnergySpendRatio !== null && m.lowEnergySpendRatio >= 1.3)
    flags.push({ id: "impulse_low_energy", severity: "warn", pillar: "cashflow", params: { ratio: m.lowEnergySpendRatio } });
  if (limit > 0 && m.riskShare > limit)
    flags.push({
      id: "high_risk_allocation",
      severity: m.riskShare > 2 * limit ? "critical" : "warn",
      pillar: "cashflow",
      params: { pct: Math.round(m.riskShare * 100), limit: input.maxRiskPct },
    });
  if (limit > 0 && m.riskInflow > 0 && m.riskShare > limit)
    flags.push({ id: "risk_inflow", severity: "warn", pillar: "cashflow", params: { amount: m.riskInflow, d: N } });
  if (m.abandonedCourses.length)
    flags.push({ id: "abandoned_course", severity: "warn", pillar: "knowledge", params: { names: names(m.abandonedCourses), days: STALE_DAYS.courses } });
  if (m.staleTopics >= 3) flags.push({ id: "stale_topics", severity: "info", pillar: "knowledge", params: { n: m.staleTopics, days: STALE_DAYS.topics } });
  return flags;
}

export function computeAudit(input: AuditInput): AuditResult {
  const metrics = computeMetrics(input);
  return { version: 1, metrics, scores: computeScores(metrics, input), flags: computeFlags(metrics, input) };
}
