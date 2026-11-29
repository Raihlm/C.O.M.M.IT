import type { DataStore } from "../data/store";
import { goalProgress, monthKey, monthTotals, recordedBalances, spendByCategory, spendOn } from "../domain/finance";
import { domainStats, isDue, nextReviewAt } from "../domain/knowledge";
import { commitCounts, streakFrom } from "../domain/progress";
import type {
  Account,
  ActivityLog,
  Course,
  DayEntry,
  Goal,
  Locale,
  LogResult,
  Profile,
  Task,
  Topic,
  TopicStatus,
  Track,
  Transaction,
  TxType,
} from "../types";
import { addDaysKey, todayKey } from "../utils";

/* Tools follow the MCP tool shape (name · description · JSON-Schema input) so the same
 * registry can later be exposed by a standalone MCP server. They run in the browser with
 * the signed-in user's permissions, so Firestore security rules still apply. */

export interface ToolContext {
  store: DataStore;
  profile: Profile;
  updateProfile: (patch: Partial<Profile>) => void;
  locale: Locale;
}

type JSONSchema = Record<string, unknown>;

export interface ToolSpec {
  name: string;
  description: string;
  inputSchema: JSONSchema;
}

interface ToolDef extends ToolSpec {
  run: (args: Record<string, unknown>, ctx: ToolContext) => Promise<unknown>;
}

const str = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });
const bool = (description: string) => ({ type: "boolean", description });
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", properties, required });

const s = (v: unknown) => (typeof v === "string" ? v.trim() : undefined);
const n = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() && !Number.isNaN(Number(v)) ? Number(v) : undefined);
const dateArg = (v: unknown) => {
  const x = s(v);
  return x && /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : undefined;
};

async function resolveTrack(ctx: ToolContext, args: Record<string, unknown>) {
  const id = s(args.trackId);
  const name = s(args.trackName)?.toLowerCase();
  if (!id && !name) return null;
  const tracks = await ctx.store.list<Track>("tracks");
  return tracks.find((t) => t.id === id) ?? tracks.find((t) => name && t.name.toLowerCase().includes(name)) ?? null;
}

const compactTask = (t: Task) => ({
  id: t.id,
  date: t.date,
  title: t.title,
  done: t.done,
  isMinimum: t.isMinimum,
  trackId: t.trackId ?? undefined,
  carriedToNextDay: t.carried || undefined,
  letGo: t.dropped || undefined,
});
const compactLog = (l: ActivityLog) => ({
  id: l.id,
  date: l.date,
  title: l.title,
  trackId: l.trackId ?? undefined,
  goal: l.goal,
  successCriteria: l.successCriteria,
  did: l.did,
  result: l.result,
  obstacles: l.obstacles,
  wins: l.wins,
  improvements: l.improvements,
  nextStep: l.nextStep,
  minutes: l.minutes,
  energy: l.energy,
});

const TOOLS: ToolDef[] = [
  {
    name: "get_overview",
    description:
      "Snapshot of today: tasks and bare-minimum targets, allowances, review status, spending vs daily budget, streak, active tracks with their next step, and knowledge topics due for review. Call this first for planning, reviews or check-ins.",
    inputSchema: obj({}),
    async run(_a, ctx) {
      const today = todayKey();
      const monthStart = `${monthKey(today)}-01`;
      const [tasks, day, txs, logs, doneTasks, days, tracks, topics] = await Promise.all([
        ctx.store.list<Task>("tasks", { where: [["date", "==", today]] }),
        ctx.store.get<DayEntry>("days", today),
        ctx.store.list<Transaction>("transactions", { where: [["date", ">=", monthStart]] }),
        ctx.store.list<ActivityLog>("logs", { orderBy: ["date", "desc"], limit: 300 }),
        ctx.store.list<Task>("tasks", { where: [["done", "==", true]] }),
        ctx.store.list<DayEntry>("days"),
        ctx.store.list<Track>("tracks"),
        ctx.store.list<Topic>("topics"),
      ]);
      const counts = commitCounts(logs, doneTasks, days);
      const minimum = tasks.filter((t) => t.isMinimum);
      return {
        today,
        localTime: new Date().toTimeString().slice(0, 5),
        tasks: {
          total: tasks.length,
          done: tasks.filter((t) => t.done).length,
          minimumTotal: minimum.length,
          minimumDone: minimum.filter((t) => t.done).length,
          items: tasks.map(compactTask),
        },
        day: day ? { intention: day.intention, allowances: day.allowances ?? [], reviewDone: !!day.reviewDone, energy: day.energy, mood: day.mood } : null,
        money: {
          spentToday: spendOn(txs, today),
          dailyBudget: ctx.profile.dailyBudget,
          spentThisMonth: monthTotals(txs, monthKey(today)).expense,
        },
        streakDays: streakFrom(counts, today),
        logsToday: logs.filter((l) => l.date === today).length,
        activeTracks: tracks
          .filter((t) => t.status === "active")
          .map((t) => ({ id: t.id, name: t.name, stage: t.stage, progress: t.progress, nextStep: t.nextStep, lastActivityAt: t.lastActivityAt ? new Date(t.lastActivityAt).toISOString().slice(0, 10) : null })),
        topicsDueForReview: topics.filter((t) => isDue(t)).map((t) => t.name),
      };
    },
  },
  {
    name: "list_tasks",
    description: "List tasks for a date or a date range (YYYY-MM-DD). Defaults to today.",
    inputSchema: obj({ date: str("Single day YYYY-MM-DD"), from: str("Range start YYYY-MM-DD"), to: str("Range end YYYY-MM-DD") }),
    async run(a, ctx) {
      const date = dateArg(a.date);
      const from = dateArg(a.from);
      const to = dateArg(a.to);
      const tasks = from || to
        ? await ctx.store.list<Task>("tasks", { where: [["date", ">=", from ?? "0000-00-00"], ["date", "<=", to ?? "9999-12-31"]], orderBy: ["date", "asc"] })
        : await ctx.store.list<Task>("tasks", { where: [["date", "==", date ?? todayKey()]] });
      return tasks.slice(0, 60).map(compactTask);
    },
  },
  {
    name: "create_tasks",
    description:
      "Create one or more tasks for a day. Mark 1–3 of them as bare-minimum targets (isMinimum: true) — small enough to finish even on a bad day. Optionally link a task to a track by trackId or trackName.",
    inputSchema: obj(
      {
        date: str("Day YYYY-MM-DD"),
        tasks: {
          type: "array",
          items: obj(
            {
              title: str("Short, concrete task"),
              isMinimum: bool("Part of the day's bare minimum"),
              trackId: str("Optional track id"),
              trackName: str("Optional track name"),
              note: str("Optional note"),
            },
            ["title"],
          ),
        },
      },
      ["date", "tasks"],
    ),
    async run(a, ctx) {
      const date = dateArg(a.date) ?? todayKey();
      const list = Array.isArray(a.tasks) ? (a.tasks as Record<string, unknown>[]) : [];
      const created: string[] = [];
      for (const t of list.slice(0, 12)) {
        const title = s(t.title);
        if (!title) continue;
        const track = await resolveTrack(ctx, t);
        const data: Omit<Task, "id"> = { date, title, done: false, isMinimum: !!t.isMinimum, trackId: track?.id ?? null, note: s(t.note), source: "ai" };
        ctx.store.add<Task>("tasks", data);
        created.push(title);
      }
      return { date, created };
    },
  },
  {
    name: "update_task",
    description: "Update a task: mark done/undone, rename, move to another date, or toggle bare-minimum.",
    inputSchema: obj(
      { id: str("Task id"), done: bool("Done state"), title: str("New title"), date: str("Move to YYYY-MM-DD"), isMinimum: bool("Bare-minimum flag") },
      ["id"],
    ),
    async run(a, ctx) {
      const id = s(a.id);
      if (!id) throw new Error("id required");
      const patch: Partial<Task> = {};
      if (typeof a.done === "boolean") {
        patch.done = a.done;
        patch.doneAt = a.done ? Date.now() : null;
      }
      if (s(a.title)) patch.title = s(a.title);
      if (dateArg(a.date)) patch.date = dateArg(a.date);
      if (typeof a.isMinimum === "boolean") patch.isMinimum = a.isMinimum;
      ctx.store.update<Task>("tasks", id, patch);
      return { id, updated: Object.keys(patch) };
    },
  },
  {
    name: "list_logs",
    description: "Activity logs from the last N days (default 7), optionally for one track. Includes goals, what was done, obstacles, wins and next steps.",
    inputSchema: obj({ days: num("How many days back (default 7)"), trackId: str("Optional track id") }),
    async run(a, ctx) {
      const days = Math.min(90, Math.max(1, n(a.days) ?? 7));
      const from = addDaysKey(todayKey(), -days + 1);
      let logs = await ctx.store.list<ActivityLog>("logs", { where: [["date", ">=", from]], orderBy: ["date", "desc"] });
      if (s(a.trackId)) logs = logs.filter((l) => l.trackId === s(a.trackId));
      return logs.slice(0, 40).map(compactLog);
    },
  },
  {
    name: "create_log",
    description:
      "Write an activity log. Fields mirror the user's template: background, goal, successCriteria (bare minimum), did, result (achieved|partial|missed), obstacles, wins, events, improvements and nextStep. Linking a track updates its checkpoint.",
    inputSchema: obj(
      {
        title: str("Activity title"),
        date: str("YYYY-MM-DD, default today"),
        trackId: str("Optional track id"),
        trackName: str("Optional track name"),
        background: str("Short context"),
        goal: str("What should be achieved"),
        successCriteria: str("Bare minimum that counts as success"),
        did: str("What was actually done"),
        result: { type: "string", enum: ["achieved", "partial", "missed"] },
        obstacles: str("Obstacles"),
        wins: str("Wins / progress"),
        events: str("Unique events"),
        improvements: str("What to improve"),
        nextStep: str("Where to continue next time"),
        minutes: num("Duration in minutes"),
        energy: num("Energy 1-5"),
      },
      ["title"],
    ),
    async run(a, ctx) {
      const title = s(a.title);
      if (!title) throw new Error("title required");
      const track = await resolveTrack(ctx, a);
      const result = s(a.result) as LogResult | undefined;
      const log: Omit<ActivityLog, "id"> = {
        date: dateArg(a.date) ?? todayKey(),
        title,
        trackId: track?.id ?? null,
        background: s(a.background),
        goal: s(a.goal),
        successCriteria: s(a.successCriteria),
        did: s(a.did),
        result: result && ["achieved", "partial", "missed"].includes(result) ? result : undefined,
        obstacles: s(a.obstacles),
        wins: s(a.wins),
        events: s(a.events),
        improvements: s(a.improvements),
        nextStep: s(a.nextStep),
        minutes: n(a.minutes),
        energy: n(a.energy),
      };
      const id = ctx.store.add<ActivityLog>("logs", log);
      if (track) {
        ctx.store.update<Track>("tracks", track.id, {
          lastActivityAt: Date.now(),
          lastCheckpoint: log.did ?? track.lastCheckpoint,
          nextStep: log.nextStep ?? track.nextStep,
        });
      }
      return { id, track: track?.name ?? null };
    },
  },
  {
    name: "list_tracks",
    description: "Long-running tracks (work, thesis, courses, health…) with stage, progress %, last checkpoint and next step.",
    inputSchema: obj({ includeInactive: bool("Include paused/done tracks") }),
    async run(a, ctx) {
      const tracks = await ctx.store.list<Track>("tracks");
      return tracks
        .filter((t) => a.includeInactive || t.status === "active")
        .map((t) => ({ id: t.id, name: t.name, category: t.category, status: t.status, stage: t.stage, progress: t.progress, goal: t.goal, doneCriteria: t.doneCriteria, lastCheckpoint: t.lastCheckpoint, nextStep: t.nextStep }));
    },
  },
  {
    name: "update_track",
    description: "Update a track's stage, progress (0-100), next step, goal or status (active|paused|done).",
    inputSchema: obj(
      { id: str("Track id"), stage: str("Current stage"), progress: num("0-100"), nextStep: str("Next step"), goal: str("Goal"), status: { type: "string", enum: ["active", "paused", "done"] } },
      ["id"],
    ),
    async run(a, ctx) {
      const id = s(a.id);
      if (!id) throw new Error("id required");
      const patch: Partial<Track> = {};
      if (s(a.stage)) patch.stage = s(a.stage);
      if (n(a.progress) != null) patch.progress = Math.max(0, Math.min(100, Math.round(n(a.progress)!)));
      if (s(a.nextStep)) patch.nextStep = s(a.nextStep);
      if (s(a.goal)) patch.goal = s(a.goal);
      const st = s(a.status);
      if (st === "active" || st === "paused" || st === "done") patch.status = st;
      ctx.store.update<Track>("tracks", id, patch);
      return { id, updated: Object.keys(patch) };
    },
  },
  {
    name: "get_finance_summary",
    description:
      "Money snapshot: today's spend vs daily budget, this month's income/expense/net and top categories, the last 7 days of spending, account balances (recorded values, crypto not marked to market), net worth, goals with monthly pace, and recent transactions.",
    inputSchema: obj({ month: str("YYYY-MM, default current month") }),
    async run(a, ctx) {
      const today = todayKey();
      const month = s(a.month)?.match(/^\d{4}-\d{2}$/) ? s(a.month)! : monthKey(today);
      const [txs, accounts, goals] = await Promise.all([
        ctx.store.list<Transaction>("transactions", { orderBy: ["date", "desc"] }),
        ctx.store.list<Account>("accounts"),
        ctx.store.list<Goal>("goals"),
      ]);
      const balances = recordedBalances(accounts, txs);
      const netWorth = accounts.filter((x) => !x.archived).reduce((sum, x) => sum + (balances.get(x.id) ?? 0), 0);
      const last7 = Array.from({ length: 7 }, (_, i) => {
        const key = addDaysKey(today, -6 + i);
        return { date: key, spent: spendOn(txs, key) };
      });
      return {
        currency: "IDR",
        today: { spent: spendOn(txs, today), dailyBudget: ctx.profile.dailyBudget },
        month: { month, ...monthTotals(txs, month), byCategory: spendByCategory(txs, month).slice(0, 8) },
        last7Days: last7,
        accounts: accounts.filter((x) => !x.archived).map((x) => ({ id: x.id, name: x.name, type: x.type, balance: balances.get(x.id) ?? 0 })),
        netWorthRecorded: netWorth,
        goals: goals.map((g) => {
          const p = goalProgress(g, { netWorth, balances, accounts, today });
          return { title: g.title, kind: g.kind, target: p.target, current: Math.round(p.current), pct: Math.round(p.pct * 100), deadline: g.deadline, monthsLeft: p.monthsLeft, neededPerMonth: Math.round(p.perMonth) };
        }),
        recent: txs.slice(0, 12).map((t) => ({ date: t.date, type: t.type, amount: t.amount, category: t.category, note: t.note })),
      };
    },
  },
  {
    name: "add_transaction",
    description:
      "Record money movement in IDR. type: expense | income | transfer. Expense categories: food, coffee, transport, shopping, bills, subscriptions, entertainment, health, education, family, debt, other. Income: salary, freelance, bonus, investment, gift, other. Transfer: transfer, invest, debt.",
    inputSchema: obj(
      {
        type: { type: "string", enum: ["expense", "income", "transfer"] },
        amount: num("Positive amount in IDR"),
        category: str("Category key"),
        accountName: str("Optional account name (from)"),
        toAccountName: str("Optional destination account for transfers"),
        note: str("Note"),
        date: str("YYYY-MM-DD, default today"),
      },
      ["type", "amount", "category"],
    ),
    async run(a, ctx) {
      const type = s(a.type) as TxType;
      const amount = Math.abs(n(a.amount) ?? 0);
      if (!["expense", "income", "transfer"].includes(type) || !amount) throw new Error("valid type and amount required");
      const accounts = await ctx.store.list<Account>("accounts");
      const find = (name?: string) => (name ? accounts.find((x) => x.name.toLowerCase().includes(name.toLowerCase())) : undefined);
      const from = find(s(a.accountName)) ?? accounts.find((x) => x.type === "bank" || x.type === "cash");
      const to = find(s(a.toAccountName));
      const tx: Omit<Transaction, "id"> = {
        date: dateArg(a.date) ?? todayKey(),
        type,
        amount,
        category: s(a.category) || "other",
        accountId: from?.id ?? null,
        toAccountId: type === "transfer" ? (to?.id ?? null) : null,
        note: s(a.note),
      };
      const id = ctx.store.add<Transaction>("transactions", tx);
      return { id, account: from?.name ?? null };
    },
  },
  {
    name: "list_knowledge",
    description: "The knowledge map: topics with mastery level 0-5 and status, per-domain averages, courses with unit progress, and topics due for spaced review.",
    inputSchema: obj({ domain: str("Optional domain filter") }),
    async run(a, ctx) {
      const [topics, courses] = await Promise.all([ctx.store.list<Topic>("topics"), ctx.store.list<Course>("courses")]);
      const d = s(a.domain)?.toLowerCase();
      const ts = d ? topics.filter((t) => t.domain.toLowerCase().includes(d)) : topics;
      return {
        levels: "0 unknown · 1 aware · 2 basics · 3 can apply · 4 proficient · 5 expert",
        domains: domainStats(ts).map((x) => ({ domain: x.domain, topics: x.count, avgLevel: Number(x.avg.toFixed(1)) })),
        topics: ts.map((t) => ({ id: t.id, name: t.name, domain: t.domain, level: t.level, status: t.status, notes: t.notes, due: isDue(t) })),
        courses: courses.map((c) => ({ id: c.id, name: c.name, done: c.doneUnits, total: c.totalUnits, status: c.status })),
      };
    },
  },
  {
    name: "upsert_topic",
    description: "Create or update a knowledge topic (matched by id or name). Use after audits to set the mastery level (0-5) and status (todo|learning|review|mastered).",
    inputSchema: obj(
      { id: str("Topic id"), name: str("Topic name"), domain: str("Domain"), level: num("0-5"), status: { type: "string", enum: ["todo", "learning", "review", "mastered"] }, notes: str("Notes") },
      ["name"],
    ),
    async run(a, ctx) {
      const topics = await ctx.store.list<Topic>("topics");
      const name = s(a.name);
      const existing = topics.find((t) => t.id === s(a.id)) ?? topics.find((t) => name && t.name.toLowerCase() === name.toLowerCase());
      const level = n(a.level) != null ? Math.max(0, Math.min(5, Math.round(n(a.level)!))) : undefined;
      const st = s(a.status) as TopicStatus | undefined;
      const status = st && ["todo", "learning", "review", "mastered"].includes(st) ? st : undefined;
      if (existing) {
        const patch: Partial<Topic> = {};
        if (level != null) {
          patch.level = level;
          patch.nextReviewAt = nextReviewAt(level);
        }
        if (status) patch.status = status;
        if (s(a.domain)) patch.domain = s(a.domain);
        if (s(a.notes)) patch.notes = [existing.notes, s(a.notes)].filter(Boolean).join("\n");
        ctx.store.update<Topic>("topics", existing.id, patch);
        return { id: existing.id, updated: Object.keys(patch) };
      }
      if (!name) throw new Error("name required");
      const id = ctx.store.add<Topic>("topics", {
        name,
        domain: s(a.domain) || "General",
        level: level ?? 0,
        status: status ?? "todo",
        notes: s(a.notes),
        nextReviewAt: nextReviewAt(level ?? 0),
        totalMinutes: 0,
      });
      return { id, created: true };
    },
  },
  {
    name: "save_day_review",
    description:
      "Save the evening review for a day (default today): wins, obstacles, unique events, improvements, energy 1-5, mood 1-5. Optionally set tomorrow's allowances (what they're allowed to do/enjoy).",
    inputSchema: obj({
      date: str("YYYY-MM-DD"),
      wins: str("Wins and progress"),
      obstacles: str("Obstacles"),
      events: str("Unique events"),
      improvements: str("What to improve"),
      energy: num("1-5"),
      mood: num("1-5"),
      allowancesTomorrow: { type: "array", items: { type: "string" } },
    }),
    async run(a, ctx) {
      const date = dateArg(a.date) ?? todayKey();
      const patch: Partial<DayEntry> = { date, reviewDone: true, reviewedAt: Date.now() };
      for (const k of ["wins", "obstacles", "events", "improvements"] as const) if (s(a[k])) patch[k] = s(a[k]);
      if (n(a.energy) != null) patch.energy = Math.max(1, Math.min(5, Math.round(n(a.energy)!)));
      if (n(a.mood) != null) patch.mood = Math.max(1, Math.min(5, Math.round(n(a.mood)!)));
      ctx.store.set<DayEntry>("days", date, patch, { merge: true });
      if (Array.isArray(a.allowancesTomorrow)) {
        const tomorrow = addDaysKey(date, 1);
        ctx.store.set<DayEntry>("days", tomorrow, { date: tomorrow, allowances: (a.allowancesTomorrow as unknown[]).map(String).slice(0, 8) }, { merge: true });
      }
      return { date, saved: Object.keys(patch) };
    },
  },
  {
    name: "remember",
    description: "Save one durable fact about the user (preference, constraint, recurring pattern) to long-term memory.",
    inputSchema: obj({ fact: str("One short sentence") }, ["fact"]),
    async run(a, ctx) {
      const fact = s(a.fact);
      if (!fact) throw new Error("fact required");
      const memories = [...(ctx.profile.memories ?? []).filter((m) => m !== fact), fact].slice(-30);
      ctx.updateProfile({ memories });
      return { saved: fact, total: memories.length };
    },
  },
];

export const TOOL_SPECS: ToolSpec[] = TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema }));
export const TOOL_NAMES = TOOLS.map((t) => t.name);

export async function runTool(name: string, args: Record<string, unknown>, ctx: ToolContext) {
  const tool = TOOLS.find((t) => t.name === name);
  if (!tool) throw new Error(`Unknown tool: ${name}`);
  return tool.run(args ?? {}, ctx);
}
