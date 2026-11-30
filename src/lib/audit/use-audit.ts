"use client";

import { useEffect, useMemo, useState } from "react";
import { useCollection, useProfile } from "@/components/providers/data-provider";
import { COL } from "../data/collections";
import { useToday } from "../hooks";
import type { Dict } from "../i18n/en";
import type { ActivityLog, Course, DayEntry, Locale, Task, Topic, Track } from "../types";
import { useFinanceData } from "../use-domain";
import { addDaysKey, fmt, formatIDR, formatNumber } from "../utils";
import { assembleAuditInput } from "./input";
import { runAudit, type AuditRun } from "./run";
import type { AuditFlag } from "./types";

/** Live audit of the signed-in user's data (Go engine when deployed, local engine otherwise). */
export function useAudit() {
  const today = useToday();
  const { profile } = useProfile();
  const finance = useFinanceData();
  const since = today ? addDaysKey(today, -59) : "";
  const days = useCollection<DayEntry>(COL.days);
  const logs = useCollection<ActivityLog>(COL.logs, { orderBy: ["date", "desc"], limit: 400 });
  const tasks = useCollection<Task>(today ? COL.tasks : null, { where: [["date", ">=", since]] });
  const topics = useCollection<Topic>(COL.topics);
  const courses = useCollection<Course>(COL.courses);
  const tracks = useCollection<Track>(COL.tracks);
  const loading = days.loading || logs.loading || tasks.loading || topics.loading || courses.loading || tracks.loading || finance.loading;

  const input = useMemo(() => {
    if (!today || loading) return null;
    return assembleAuditInput(
      {
        days: days.data,
        logs: logs.data,
        tasks: tasks.data,
        transactions: finance.txs,
        accounts: finance.portfolio.rows.map((r) => ({ account: r.account, value: r.value })),
        topics: topics.data,
        courses: courses.data,
        tracks: tracks.data,
      },
      profile,
      today,
    );
  }, [today, loading, days.data, logs.data, tasks.data, finance.txs, finance.portfolio.rows, topics.data, courses.data, tracks.data, profile]);

  const key = input ? JSON.stringify(input) : "";
  const [state, setState] = useState<{ key: string; run: AuditRun | null }>({ key: "", run: null });

  useEffect(() => {
    if (!input || !key) return;
    let cancelled = false;
    const id = setTimeout(() => {
      runAudit(input).then((run) => {
        if (!cancelled) setState({ key, run });
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(id);
    };
  }, [input, key]);

  return { run: state.run, pending: !state.run || state.key !== key };
}

/** Human-readable flag text in the current language. */
export function formatFlag(flag: AuditFlag, t: Dict, locale: Locale) {
  const p = flag.params;
  const cat = (k: unknown) => t.finance.categories[String(k) as keyof Dict["finance"]["categories"]] ?? String(k ?? "");
  const vars: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(p)) vars[k] = v;
  if (typeof p.amount === "number") vars.amount = formatIDR(p.amount, locale, { compact: true });
  if (typeof p.ratio === "number") vars.ratio = formatNumber(p.ratio, locale, 1);
  if ("category" in p) vars.category = cat(p.category) || "—";
  return fmt(t.audit.flags[flag.id], vars);
}
