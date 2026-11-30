"use client";

import { startOfWeek } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import { useCollection, useProfile } from "@/components/providers/data-provider";
import {
  dailySpend,
  fetchPrices,
  goalProgress,
  monthKey,
  monthTotals,
  portfolio,
  recordedBalances,
  spendByCategory,
  spendOn,
  type Prices,
} from "./domain/finance";
import { confidenceOf, isDue } from "./domain/knowledge";
import { commitCounts, streakFrom } from "./domain/progress";
import { useToday } from "./hooks";
import type { Account, ActivityLog, Course, DayEntry, Goal, StudySession, Task, Topic, Track, Transaction } from "./types";
import { dateKey, parseKey } from "./utils";
import { COL } from "@/lib/data/collections";

/* ───────────── live prices ───────────── */
export function usePrices(symbols: string[]) {
  const key = [...new Set(symbols.map((s) => s.toUpperCase()))].sort().join(",");
  const [state, setState] = useState<{ key: string; prices: Prices | null; error: boolean }>({ key: "", prices: null, error: false });
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    const load = () =>
      fetchPrices(key.split(","))
        .then((prices) => !cancelled && setState({ key, prices, error: false }))
        .catch(() => !cancelled && setState((s) => ({ key, prices: s.key === key ? s.prices : null, error: true })));
    load();
    const id = setInterval(load, 60_000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [key]);
  return state.key === key ? state : { key, prices: null, error: false };
}

/* ───────────── finance ───────────── */
export function useFinanceData() {
  const today = useToday();
  const { profile } = useProfile();
  const accounts = useCollection<Account>("accounts");
  const txs = useCollection<Transaction>(COL.transactions, { orderBy: ["date", "desc"] });
  const goals = useCollection<Goal>("goals");
  const symbols = accounts.data.flatMap((a) => (a.type === "crypto" ? (a.holdings ?? []).map((h) => h.symbol) : []));
  const prices = usePrices(symbols);

  return useMemo(() => {
    const month = today ? monthKey(today) : "";
    const pf = portfolio(accounts.data, txs.data, prices.prices);
    const balances = recordedBalances(accounts.data, txs.data);
    const totals = monthTotals(txs.data, month);
    const spentToday = today ? spendOn(txs.data, today) : 0;
    const goalRows = goals.data.map((g) => ({
      goal: g,
      ...goalProgress(g, { netWorth: pf.netWorth, balances, accounts: accounts.data, today: today || dateKey(new Date()) }),
    }));
    return {
      loading: accounts.loading || txs.loading || goals.loading,
      today,
      month,
      accounts: accounts.data,
      txs: txs.data,
      goals: goals.data,
      prices,
      portfolio: pf,
      balances,
      totals,
      spentToday,
      budget: profile.dailyBudget,
      maxRiskPct: profile.maxRiskPct ?? 20,
      daily: today ? dailySpend(txs.data, today, 30) : [],
      byCategory: spendByCategory(txs.data, month),
      goalRows,
    };
  }, [today, accounts.data, accounts.loading, txs.data, txs.loading, goals.data, goals.loading, prices, profile.dailyBudget, profile.maxRiskPct]);
}

/* ───────────── progress / streak ───────────── */
export function useProgressData() {
  const today = useToday();
  const logs = useCollection<ActivityLog>(COL.logs, { orderBy: ["date", "desc"], limit: 400 });
  const doneTasks = useCollection<Task>("tasks", { where: [["done", "==", true]] });
  const days = useCollection<DayEntry>(COL.days);
  const tracks = useCollection<Track>("tracks");

  return useMemo(() => {
    const counts = commitCounts(logs.data, doneTasks.data, days.data);
    const weekStart = today ? dateKey(startOfWeek(parseKey(today), { weekStartsOn: 1 })) : "";
    const logsWeek = logs.data.filter((l) => l.date >= weekStart);
    const active = tracks.data
      .filter((tr) => tr.status === "active")
      .sort((a, b) => (b.lastActivityAt ?? 0) - (a.lastActivityAt ?? 0) || a.name.localeCompare(b.name));
    return {
      loading: logs.loading || tracks.loading,
      today,
      logs: logs.data,
      tracks: tracks.data,
      activeTracks: active,
      days: days.data,
      counts,
      streak: today ? streakFrom(counts, today) : 0,
      logsWeek,
      lastActivity: logs.data[0]?.createdAt ?? null,
    };
  }, [today, logs.data, logs.loading, doneTasks.data, days.data, tracks.data, tracks.loading]);
}

/* ───────────── knowledge ───────────── */
export function useKnowledgeData() {
  const today = useToday();
  const topics = useCollection<Topic>(COL.topics);
  const courses = useCollection<Course>("courses");
  const weekStart = today ? dateKey(startOfWeek(parseKey(today), { weekStartsOn: 1 })) : "0000-00-00";
  const sessions = useCollection<StudySession>(today ? COL.studySessions : null, { where: [["date", ">=", weekStart]] });
  return useMemo(() => {
    // "Due" is judged at the end of the current calendar day, so it only changes when the day does.
    const now = today ? parseKey(today).getTime() + 86_399_999 : 0;
    return {
      loading: topics.loading,
      topics: topics.data,
      courses: courses.data,
      sessionsWeek: sessions.data,
      minutesWeek: sessions.data.reduce((s, x) => s + (x.minutes || 0), 0),
      due: topics.data.filter((t) => isDue(t, now)),
      avgLevel: topics.data.length ? topics.data.reduce((s, t) => s + confidenceOf(t), 0) / topics.data.length : 0,
    };
  }, [today, topics.data, topics.loading, courses.data, sessions.data]);
}

/* ───────────── today ───────────── */
export function useTodayData() {
  const today = useToday();
  const tasks = useCollection<Task>(today ? "tasks" : null, { where: [["date", "==", today]] });
  return useMemo(() => {
    const items = [...tasks.data].sort(
      (a, b) => Number(a.done) - Number(b.done) || Number(b.isMinimum) - Number(a.isMinimum) || (a.createdAt ?? 0) - (b.createdAt ?? 0),
    );
    const minimum = items.filter((t) => t.isMinimum);
    return {
      loading: tasks.loading,
      today,
      tasks: items,
      done: items.filter((t) => t.done).length,
      minimumTotal: minimum.length,
      minimumDone: minimum.filter((t) => t.done).length,
    };
  }, [today, tasks.data, tasks.loading]);
}
