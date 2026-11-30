/* Domain types shared by every module of REFRACT.
 * All timestamps are epoch milliseconds; all calendar days are local "YYYY-MM-DD" keys. */

export type ID = string;

export interface BaseDoc {
  id: ID;
  createdAt?: number;
  updatedAt?: number;
}

export type Locale = "id" | "en";
export type ThemePref = "dark" | "light" | "system";
export const PERSONAS = ["bro", "coach", "mentor", "analyst"] as const;
export type Persona = (typeof PERSONAS)[number];
export type AIProviderId = "gemini" | "ollama";

/* ───────────── Profile (users/{uid}/meta/profile) ───────────── */
export interface Profile extends BaseDoc {
  displayName: string;
  username?: string;
  locale: Locale;
  theme: ThemePref;
  currency: "IDR";
  dailyBudget: number;
  /** Max share of assets allowed in high-risk holdings (crypto/investment), in %. */
  maxRiskPct: number;
  aiProvider: AIProviderId;
  persona: Persona;
  ollamaUrl: string;
  ollamaModel: string;
  geminiModel: string;
  aboutMe: string;
  memories: string[];
  onboarded: boolean;
}

/* ───────────── Progress: tracks + activity logs ───────────── */
export type TrackCategory = "work" | "thesis" | "study" | "health" | "personal" | "other";
export type TrackStatus = "active" | "paused" | "done";

export interface Track extends BaseDoc {
  name: string;
  category: TrackCategory;
  status: TrackStatus;
  description?: string; // background / context
  goal?: string; // what this track should achieve
  doneCriteria?: string; // definition of done
  stage?: string; // current phase, e.g. "Bab 3 — Metodologi"
  progress: number; // 0..100
  nextStep?: string; // where to continue next time
  lastCheckpoint?: string; // what was done last time
  lastActivityAt?: number;
}

export type LogResult = "achieved" | "partial" | "missed";

export interface ActivityLog extends BaseDoc {
  date: string;
  title: string;
  trackId?: ID | null;
  background?: string;
  goal?: string;
  successCriteria?: string; // bare minimum / feedback that decides success
  did?: string;
  result?: LogResult;
  obstacles?: string;
  wins?: string;
  events?: string;
  improvements?: string;
  nextStep?: string;
  minutes?: number;
  energy?: number; // 1..5
}

/* ───────────── Today: tasks + day entries ───────────── */
export interface Task extends BaseDoc {
  date: string;
  title: string;
  done: boolean;
  doneAt?: number | null;
  isMinimum: boolean; // part of the day's bare-minimum target
  trackId?: ID | null;
  note?: string;
  source?: "manual" | "ai" | "review" | "starter";
  /** Set by the evening review on unfinished tasks: copied to the next day, or let go. */
  carried?: boolean;
  dropped?: boolean;
}

export interface DayEntry extends BaseDoc {
  date: string; // also the document id
  intention?: string;
  allowances?: string[]; // what is allowed today ("boleh ngopi 1x")
  reviewDone?: boolean;
  reviewedAt?: number;
  wins?: string;
  obstacles?: string;
  events?: string;
  improvements?: string;
  notes?: string;
  energy?: number; // 1..5
  mood?: number; // 1..5
  score?: number; // % of minimum targets done when reviewed
}

/* ───────────── Knowledge ───────────── */
export type TopicStatus = "todo" | "learning" | "review" | "mastered";

/** A node in the knowledge skill tree. */
export interface Topic extends BaseDoc {
  name: string;
  domain: string;
  confidence: number; // 0..100 — honest self-rated (or AI-audited) confidence
  /** @deprecated legacy 0..5 mastery level; read through confidenceOf(). */
  level?: number;
  parentId?: ID | null; // parent node in the skill tree
  status: TopicStatus;
  notes?: string;
  resources?: string;
  lastStudiedAt?: number;
  nextReviewAt?: number;
  totalMinutes?: number;
}

export interface Course extends BaseDoc {
  name: string;
  platform?: string;
  url?: string;
  domain: string;
  totalUnits: number;
  doneUnits: number;
  status: "active" | "paused" | "done";
  lastProgressAt?: number; // last time a unit was completed (abandonment detection)
}

export interface StudySession extends BaseDoc {
  date: string;
  topicId?: ID | null;
  courseId?: ID | null;
  minutes: number;
  units?: number;
  notes?: string;
}

export interface CaseStudy extends BaseDoc {
  title: string;
  domain: string;
  problem: string;
  approach?: string;
  solution?: string;
  learned?: string;
  topicId?: ID | null; // the knowledge node this real-world case exercised
  status: "open" | "solved";
  source?: "manual" | "ai";
}

/* ───────────── Finance ───────────── */
export type AccountType = "cash" | "bank" | "ewallet" | "crypto" | "investment" | "debt";

export interface Holding {
  symbol: string; // BTC, ETH, USDT …
  qty: number;
}

export interface Account extends BaseDoc {
  name: string;
  type: AccountType;
  openingBalance: number; // IDR; debts are negative
  holdings?: Holding[];
  originalDebt?: number; // for debt accounts, positive principal
  archived?: boolean;
}

export type TxType = "expense" | "income" | "transfer";

export interface Transaction extends BaseDoc {
  date: string;
  type: TxType;
  amount: number; // always positive
  category: string;
  accountId?: ID | null;
  toAccountId?: ID | null;
  note?: string;
  /** Need vs want — "want" expenses feed the leak detector. Defaults by category. */
  intent?: "need" | "want";
}

export type GoalKind = "networth" | "savings" | "debt" | "custom";

export interface Goal extends BaseDoc {
  title: string;
  kind: GoalKind;
  target: number;
  current?: number; // manual progress for savings/custom goals
  deadline?: string;
  accountId?: ID | null; // linked debt account
  note?: string;
}

/* ───────────── AI chat ───────────── */
export interface ChatThread extends BaseDoc {
  title: string;
  persona: Persona;
  provider: AIProviderId;
  lastMessage?: string;
}

export interface ToolTrace {
  name: string;
  ok: boolean;
  summary?: string;
}

export interface ChatMessageDoc extends BaseDoc {
  role: "user" | "assistant";
  content: string;
  tools?: ToolTrace[];
  error?: boolean;
}
