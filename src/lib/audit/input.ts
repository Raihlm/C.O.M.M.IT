import { COL } from "../data/collections";
import type { DataStore } from "../data/store";
import { recordedBalances } from "../domain/finance";
import { confidenceOf } from "../domain/knowledge";
import type { Account, ActivityLog, Course, DayEntry, Profile, Task, Topic, Track, Transaction } from "../types";
import { addDaysKey, dateKey, todayKey } from "../utils";
import type { AuditInput } from "./types";

export const AUDIT_WINDOW = 14;
const HISTORY_DAYS = 60;
const RISK_TYPES = new Set<Account["type"]>(["crypto", "investment"]);
const WANT_CATEGORIES = new Set(["coffee", "entertainment", "shopping"]);

/** Expenses default to "want" for discretionary categories; the user can override per transaction. */
export const defaultIntent = (category: string): "need" | "want" => (WANT_CATEGORIES.has(category) ? "want" : "need");
export const isWant = (t: Pick<Transaction, "type" | "category" | "intent">) =>
  t.type === "expense" && (t.intent ? t.intent === "want" : defaultIntent(t.category) === "want");
export const isRiskAccount = (a: Pick<Account, "type">) => RISK_TYPES.has(a.type);

const msToKey = (ms?: number) => (ms ? dateKey(new Date(ms)) : undefined);

export interface AuditRaw {
  days: DayEntry[];
  logs: ActivityLog[];
  tasks: Task[];
  transactions: Transaction[];
  accounts: { account: Account; value: number }[];
  topics: Topic[];
  courses: Course[];
  tracks: Track[];
}

/** Shapes the user's data into the compact, date-keyed payload both audit engines read. */
export function assembleAuditInput(raw: AuditRaw, profile: Pick<Profile, "dailyBudget" | "maxRiskPct">, today: string): AuditInput {
  const since = addDaysKey(today, -(HISTORY_DAYS - 1));
  const recent = <T extends { date: string }>(xs: T[]) => xs.filter((x) => x.date >= since && x.date <= today);

  const minimum = new Map<string, { total: number; done: number }>();
  for (const t of recent(raw.tasks)) {
    if (!t.isMinimum) continue;
    const m = minimum.get(t.date) ?? { total: 0, done: 0 };
    m.total += 1;
    if (t.done) m.done += 1;
    minimum.set(t.date, m);
  }
  const dayByDate = new Map(recent(raw.days).map((d) => [d.date, d]));
  const dates = [...new Set([...dayByDate.keys(), ...minimum.keys()])].sort();

  const riskIds = new Set(raw.accounts.filter((a) => isRiskAccount(a.account)).map((a) => a.account.id));

  return {
    today,
    windowDays: AUDIT_WINDOW,
    dailyBudget: profile.dailyBudget,
    maxRiskPct: profile.maxRiskPct ?? 20,
    days: dates.map((date) => {
      const d = dayByDate.get(date);
      const m = minimum.get(date);
      return {
        date,
        ...(typeof d?.energy === "number" ? { energy: d.energy } : {}),
        reviewDone: !!d?.reviewDone,
        minimumTotal: m?.total ?? 0,
        minimumDone: m?.done ?? 0,
      };
    }),
    logs: recent(raw.logs).map((l) => ({
      date: l.date,
      hour: l.createdAt ? new Date(l.createdAt).getHours() : 12,
      ...(l.minutes ? { minutes: l.minutes } : {}),
      ...(l.trackId ? { trackId: l.trackId } : {}),
    })),
    doneDates: raw.tasks
      .filter((t) => t.done)
      .map((t) => msToKey(t.doneAt ?? undefined) ?? t.date)
      .filter((d) => d >= since && d <= today)
      .sort(),
    transactions: recent(raw.transactions).map((t) => ({
      date: t.date,
      type: t.type,
      amount: Math.abs(t.amount),
      category: t.category,
      want: isWant(t),
      toRisk: t.type === "transfer" && !!t.toAccountId && riskIds.has(t.toAccountId),
    })),
    accounts: raw.accounts
      .filter((a) => !a.account.archived)
      .map((a) => ({ risk: isRiskAccount(a.account), debt: a.account.type === "debt", value: Math.round(a.value) })),
    topics: raw.topics.map((t) => {
      const last = msToKey(t.lastStudiedAt) ?? msToKey(t.createdAt);
      return { confidence: confidenceOf(t), status: t.status, ...(last ? { lastStudied: last } : {}) };
    }),
    courses: raw.courses.map((c) => {
      const last = msToKey(c.lastProgressAt) ?? msToKey(c.createdAt);
      return { name: c.name, status: c.status, doneUnits: c.doneUnits, totalUnits: c.totalUnits, ...(last ? { lastProgress: last } : {}) };
    }),
    tracks: raw.tracks.map((t) => {
      const last = msToKey(t.lastActivityAt) ?? msToKey(t.createdAt);
      return { name: t.name, status: t.status, ...(last ? { lastActivity: last } : {}) };
    }),
  };
}

/** Same payload, read straight from the store (used by the AI tools). Crypto is valued at its recorded balance. */
export async function auditInputFromStore(store: DataStore, profile: Pick<Profile, "dailyBudget" | "maxRiskPct">): Promise<AuditInput> {
  const today = todayKey();
  const since = addDaysKey(today, -(HISTORY_DAYS - 1));
  const [days, logs, tasks, transactions, accounts, topics, courses, tracks] = await Promise.all([
    store.list<DayEntry>(COL.days),
    store.list<ActivityLog>(COL.logs, { where: [["date", ">=", since]] }),
    store.list<Task>(COL.tasks, { where: [["date", ">=", since]] }),
    store.list<Transaction>(COL.transactions),
    store.list<Account>(COL.accounts),
    store.list<Topic>(COL.topics),
    store.list<Course>(COL.courses),
    store.list<Track>(COL.tracks),
  ]);
  const balances = recordedBalances(accounts, transactions);
  return assembleAuditInput(
    { days, logs, tasks, transactions, accounts: accounts.map((account) => ({ account, value: balances.get(account.id) ?? 0 })), topics, courses, tracks },
    profile,
    today,
  );
}
