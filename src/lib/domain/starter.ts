import { addYears } from "date-fns";
import type { BatchOp } from "../data/store";
import type { Account, Course, DayEntry, Goal, Locale, Profile, Task, Topic, Track } from "../types";
import { dateKey, newId, todayKey } from "../utils";
import { nextReviewAt } from "./knowledge";
import { COL } from "@/lib/data/collections";

/** Starter setup derived from the owner's notes (REQUIREMENT.MD). Everything stays editable. */
export interface StarterOptions {
  profile: boolean;
  tracks: boolean;
  knowledge: boolean;
  finance: boolean;
  goals: boolean;
  today: boolean;
  bank: number;
  btc: number;
  usdt: number;
  debt: number;
  budget: number;
  target: number;
  years: number;
}

export const STARTER_DEFAULTS: StarterOptions = {
  profile: true,
  tracks: true,
  knowledge: true,
  finance: true,
  goals: true,
  today: true,
  bank: 7_000_000,
  btc: 1_000_000,
  usdt: 2_000_000,
  debt: 2_000_000_000,
  budget: 75_000,
  target: 5_000_000_000,
  years: 5,
};

const COPY = {
  id: {
    about:
      "Software engineer dengan pengalaman intern fullstack. Minat utama AI/ML, sedang ekspansi ke cybersecurity; langganan kelas AI & Cybersecurity di vinteclearning.com dan wajib menuntaskannya. Sedang mengerjakan skripsi. Belum kuat di arsitektur transformer, system design, dan DSA (baru bisa Two Sum pakai hash map); lebih suka belajar lewat case study dunia nyata daripada LeetCode. Target finansial: 5 miliar dalam ~5 tahun, dan ada utang sekitar 2 miliar. Kebiasaan boros: kopi dan makan di luar (sering >100rb/hari). Sesekali main Mobile Legends. Karakter: berintegritas, pemberani, risk taker, standar sangat tinggi (hampir perfeksionis), mengaku pemalas; kalau energi internal habis jadi autopilot dan susah istirahat.",
    tracks: [
      { name: "Kerjaan", category: "work", goal: "Progress kerjaan jelas setiap hari", doneCriteria: "Setiap hari kerja ada minimal 1 log dengan next step" },
      { name: "Skripsi", category: "thesis", goal: "Skripsi selesai dan sidang", doneCriteria: "Sidang lulus", stage: "Isi tahap sekarang (mis. Bab 3 — Metodologi)" },
      { name: "Kelas Cybersecurity — vinteclearning", category: "study", goal: "Tuntaskan seluruh modul kelas cybersecurity", doneCriteria: "Semua modul selesai + 1 proyek praktik" },
      { name: "Kelas AI — vinteclearning", category: "study", goal: "Tuntaskan seluruh modul kelas AI", doneCriteria: "Semua modul selesai + 1 proyek praktik" },
      { name: "Olahraga", category: "health", goal: "Olahraga rutin setelah pulang", doneCriteria: "Minimal 15 menit, 4x seminggu" },
    ],
    topics: [
      { name: "Fullstack web (React / Next.js)", domain: "Software Engineering", confidence: 60, status: "learning" },
      { name: "Struktur data & algoritma", domain: "Dasar Pemrograman", confidence: 20, status: "learning", notes: "Baru bisa Two Sum pakai hash map. Latihan pakai kasus nyata, bukan soal generik." },
      { name: "Arsitektur transformer", domain: "AI / ML", confidence: 15, status: "todo", parent: "Dasar machine learning" },
      { name: "Dasar machine learning", domain: "AI / ML", confidence: 35, status: "learning" },
      { name: "Dasar system design", domain: "System Design", confidence: 15, status: "todo" },
      { name: "Web security (OWASP Top 10)", domain: "Cybersecurity", confidence: 20, status: "learning" },
      { name: "Dasar jaringan komputer", domain: "Cybersecurity", confidence: 20, status: "todo" },
    ],
    courses: ["Kelas AI — vinteclearning", "Kelas Cybersecurity — vinteclearning"],
    accounts: { bank: "Rekening utama", btc: "Binance · BTC", usdt: "Binance · USDT", debt: "Utang" },
    goals: { networth: "5 Miliar dalam 5 tahun", debt: "Lunas utang" },
    tasks: ["Olahraga setelah pulang (min. 15 menit)", "Belajar 1 modul di vinteclearning", "Review malam + plan besok"],
    allowance: "Ngopi 1x (maks 25rb)",
  },
  en: {
    about:
      "Software engineer with a fullstack internship behind me. Main interest is AI/ML, now expanding into cybersecurity; subscribed to the AI and Cybersecurity classes on vinteclearning.com and must finish them. Working on my thesis. Not yet strong in transformer architecture, system design or DSA (can solve Two Sum with a hash map); prefer real-world case studies over LeetCode. Financial target: 5 billion IDR in about 5 years, with roughly 2 billion IDR of debt. Spending leaks: coffee and eating out (often over 100k/day). Plays Mobile Legends occasionally. Character: integrity, courage, risk taker, very high standards (near perfectionist), self-described lazy; slides into autopilot and struggles to rest when internal energy runs out.",
    tracks: [
      { name: "Work", category: "work", goal: "Clear progress at work every day", doneCriteria: "Every workday has at least one log with a next step" },
      { name: "Thesis", category: "thesis", goal: "Finish and defend the thesis", doneCriteria: "Defense passed", stage: "Set the current stage (e.g. Chapter 3 — Methodology)" },
      { name: "Cybersecurity class — vinteclearning", category: "study", goal: "Finish every module of the cybersecurity class", doneCriteria: "All modules done + one hands-on project" },
      { name: "AI class — vinteclearning", category: "study", goal: "Finish every module of the AI class", doneCriteria: "All modules done + one hands-on project" },
      { name: "Workout", category: "health", goal: "Work out after getting home", doneCriteria: "At least 15 minutes, 4× a week" },
    ],
    topics: [
      { name: "Fullstack web (React / Next.js)", domain: "Software Engineering", confidence: 60, status: "learning" },
      { name: "Data structures & algorithms", domain: "Programming Fundamentals", confidence: 20, status: "learning", notes: "Can solve Two Sum with a hash map. Practice with real cases, not generic puzzles." },
      { name: "Transformer architecture", domain: "AI / ML", confidence: 15, status: "todo", parent: "Machine learning fundamentals" },
      { name: "Machine learning fundamentals", domain: "AI / ML", confidence: 35, status: "learning" },
      { name: "System design fundamentals", domain: "System Design", confidence: 15, status: "todo" },
      { name: "Web security (OWASP Top 10)", domain: "Cybersecurity", confidence: 20, status: "learning" },
      { name: "Networking fundamentals", domain: "Cybersecurity", confidence: 20, status: "todo" },
    ],
    courses: ["AI class — vinteclearning", "Cybersecurity class — vinteclearning"],
    accounts: { bank: "Main account", btc: "Binance · BTC", usdt: "Binance · USDT", debt: "Debt" },
    goals: { networth: "5 billion in 5 years", debt: "Debt-free" },
    tasks: ["Work out after getting home (min. 15 minutes)", "Study 1 module on vinteclearning", "Evening review + plan tomorrow"],
    allowance: "1 coffee (max 25k)",
  },
} as const;

export function buildStarter(o: StarterOptions, locale: Locale): BatchOp[] {
  const c = COPY[locale];
  const ops: BatchOp[] = [];
  const now = Date.now();
  const today = todayKey();
  const set = (path: string, data: Record<string, unknown>, id = newId()) => {
    ops.push({ type: "set", path, id, data: { ...data, createdAt: now } });
    return id;
  };

  const profilePatch: Partial<Profile> = { onboarded: true };
  if (o.profile) profilePatch.aboutMe = c.about;
  if (o.finance) profilePatch.dailyBudget = o.budget;
  ops.push({ type: "set", path: COL.meta, id: "profile", data: profilePatch as Record<string, unknown>, merge: true });

  if (o.tracks) {
    for (const tr of c.tracks) {
      const data: Omit<Track, "id"> = {
        name: tr.name,
        category: tr.category,
        status: "active",
        goal: tr.goal,
        doneCriteria: tr.doneCriteria,
        stage: "stage" in tr ? tr.stage : undefined,
        progress: 0,
        lastActivityAt: now,
      };
      set("tracks", data as Record<string, unknown>);
    }
  }

  if (o.knowledge) {
    const topicIds = new Map<string, string>(c.topics.map((tp) => [tp.name, newId()]));
    for (const tp of c.topics) {
      const data: Omit<Topic, "id"> = {
        name: tp.name,
        domain: tp.domain,
        confidence: tp.confidence,
        parentId: "parent" in tp ? (topicIds.get(tp.parent) ?? null) : null,
        status: tp.status,
        notes: "notes" in tp ? tp.notes : undefined,
        nextReviewAt: tp.status === "learning" ? nextReviewAt(tp.confidence, now) : undefined,
        totalMinutes: 0,
      };
      set(COL.topics, data as Record<string, unknown>, topicIds.get(tp.name));
    }
    for (const name of c.courses) {
      const data: Omit<Course, "id"> = {
        name,
        platform: "vinteclearning.com",
        url: "https://vinteclearning.com",
        domain: name.toLowerCase().includes("cyber") ? "Cybersecurity" : "AI / ML",
        totalUnits: 10,
        doneUnits: 0,
        status: "active",
        lastProgressAt: now,
      };
      set("courses", data as Record<string, unknown>);
    }
  }

  let debtId: string | null = null;
  if (o.finance) {
    const acc = (data: Omit<Account, "id">) => set("accounts", data as Record<string, unknown>);
    acc({ name: c.accounts.bank, type: "bank", openingBalance: o.bank });
    acc({ name: c.accounts.btc, type: "crypto", openingBalance: o.btc, holdings: [] });
    acc({ name: c.accounts.usdt, type: "crypto", openingBalance: o.usdt, holdings: [] });
    if (o.debt > 0) debtId = acc({ name: c.accounts.debt, type: "debt", openingBalance: -o.debt, originalDebt: o.debt });
  }

  if (o.goals) {
    const deadline = dateKey(addYears(new Date(), o.years));
    const g = (data: Omit<Goal, "id">) => set("goals", data as Record<string, unknown>);
    g({ title: c.goals.networth, kind: "networth", target: o.target, deadline });
    if (o.debt > 0) g({ title: c.goals.debt, kind: "debt", target: o.debt, deadline, accountId: debtId });
  }

  if (o.today) {
    for (const title of c.tasks) {
      const data: Omit<Task, "id"> = { date: today, title, done: false, isMinimum: true, source: "starter" };
      set("tasks", data as Record<string, unknown>);
    }
    const day: Partial<DayEntry> = { date: today, allowances: [c.allowance] };
    ops.push({ type: "set", path: COL.days, id: today, data: day as Record<string, unknown>, merge: true });
  }

  return ops;
}
