/* Audit engine contract. The Go functions in /api (audit.go, metrics.go) and the
 * TypeScript fallback in ./engine.ts implement exactly this shape; internal/audit/
 * testdata holds a fixture both are checked against. Dates are local "YYYY-MM-DD". */

export interface AuditDay {
  date: string;
  energy?: number; // 1..5 (from the evening review)
  reviewDone: boolean;
  minimumTotal: number;
  minimumDone: number;
}

export interface AuditLog {
  date: string;
  hour: number; // local hour the log was written (0..23)
  minutes?: number;
  trackId?: string;
}

export interface AuditTransaction {
  date: string;
  type: "expense" | "income" | "transfer";
  amount: number;
  category: string;
  want: boolean; // a "want" (leak candidate) rather than a need
  toRisk: boolean; // a transfer into a high-risk (crypto/investment) account
}

export interface AuditAccount {
  risk: boolean; // crypto/investment
  debt: boolean;
  value: number; // IDR, debts negative
}

export interface AuditTopic {
  confidence: number; // 0..100
  status: "todo" | "learning" | "review" | "mastered";
  lastStudied?: string;
}

export interface AuditCourse {
  name: string;
  status: "active" | "paused" | "done";
  doneUnits: number;
  totalUnits: number;
  lastProgress?: string;
}

export interface AuditTrack {
  name: string;
  status: "active" | "paused" | "done";
  lastActivity?: string;
}

export interface AuditInput {
  today: string;
  windowDays: number;
  dailyBudget: number;
  maxRiskPct: number;
  days: AuditDay[];
  logs: AuditLog[];
  doneDates: string[]; // one entry per finished task (the day it was finished)
  transactions: AuditTransaction[];
  accounts: AuditAccount[];
  topics: AuditTopic[];
  courses: AuditCourse[];
  tracks: AuditTrack[];
}

export interface AuditMetrics {
  windowDays: number;
  activeDays: number;
  consistency: number; // 0..1
  minimumHitRate: number | null; // 0..1
  minimumDays: number;
  reviews: number;
  reviewRate: number; // 0..1
  avgEnergy: number | null; // 1..5
  lowEnergyStreak: number;
  lateLogs: number;
  totalExpense: number;
  avgDailySpend: number;
  spendDays: number;
  daysOverBudget: number;
  daysOver100k: number;
  leakTotal: number;
  leakCount: number;
  leakShare: number; // 0..1
  topLeakCategory: string | null;
  lowEnergySpendRatio: number | null;
  assets: number;
  riskValue: number;
  riskShare: number; // 0..1
  riskInflow: number;
  topics: number;
  avgConfidence: number | null; // 0..100
  staleTopics: number;
  abandonedCourses: string[];
  staleTracks: string[];
}

export type Pillar = "activity" | "knowledge" | "cashflow" | "wellbeing";
export type Severity = "info" | "warn" | "critical";

export type FlagId =
  | "burnout_risk"
  | "late_nights"
  | "minimum_slipping"
  | "no_reviews"
  | "stale_tracks"
  | "spending_leak"
  | "over_budget"
  | "impulse_low_energy"
  | "high_risk_allocation"
  | "risk_inflow"
  | "abandoned_course"
  | "stale_topics";

export interface AuditFlag {
  id: FlagId;
  severity: Severity;
  pillar: Pillar;
  params: Record<string, number | string>;
}

export interface AuditScores {
  overall: number | null;
  activity: number | null;
  knowledge: number | null;
  cashflow: number | null;
  wellbeing: number | null;
}

export interface AuditResult {
  version: 1;
  metrics: AuditMetrics;
  scores: AuditScores;
  flags: AuditFlag[];
}

/** Thresholds shared by both engines. */
export const STALE_DAYS = { tracks: 7, topics: 14, courses: 14 } as const;
