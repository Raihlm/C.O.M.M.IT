import { addDays, startOfWeek } from "date-fns";
import type { ActivityLog, DayEntry, Task } from "../types";
import { addDaysKey, dateKey, parseKey } from "../utils";

/** Commits per day = logs written + tasks finished + evening reviews. */
export function commitCounts(logs: ActivityLog[], tasks: Task[], days: DayEntry[]) {
  const m = new Map<string, number>();
  const bump = (k: string | undefined) => {
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  };
  for (const l of logs) bump(l.date);
  for (const t of tasks) if (t.done) bump(t.doneAt ? dateKey(new Date(t.doneAt)) : t.date);
  for (const d of days) if (d.reviewDone) bump(d.date);
  return m;
}

/** Consecutive committed days ending today (or yesterday, if today is still open). */
export function streakFrom(counts: Map<string, number>, today: string) {
  let cursor = (counts.get(today) ?? 0) > 0 ? today : addDaysKey(today, -1);
  let n = 0;
  while ((counts.get(cursor) ?? 0) > 0) {
    n++;
    cursor = addDaysKey(cursor, -1);
  }
  return n;
}

export function heatLevel(count: number) {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 6) return 3;
  return 4;
}

export interface HeatCell {
  key: string;
  count: number;
  level: number;
  future: boolean;
}

/** Week columns (Mon → Sun) covering the last `weeks` weeks up to today. */
export function heatmapWeeks(counts: Map<string, number>, today: string, weeks = 20): HeatCell[][] {
  const end = parseKey(today);
  const start = addDays(startOfWeek(end, { weekStartsOn: 1 }), -7 * (weeks - 1));
  const cols: HeatCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: HeatCell[] = [];
    for (let d = 0; d < 7; d++) {
      const day = addDays(start, w * 7 + d);
      const key = dateKey(day);
      const count = counts.get(key) ?? 0;
      col.push({ key, count, level: heatLevel(count), future: day > end });
    }
    cols.push(col);
  }
  return cols;
}

export function logsInRange(logs: ActivityLog[], from: string, to: string) {
  return logs.filter((l) => l.date >= from && l.date <= to);
}
