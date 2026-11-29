import type { Locale, Topic } from "../types";

export const MAX_LEVEL = 5;

/** Spaced review: the better you know a topic, the longer until the next review. */
const REVIEW_DAYS = [1, 2, 4, 7, 14, 30];
export function nextReviewAt(level: number, from = Date.now()) {
  const days = REVIEW_DAYS[Math.max(0, Math.min(MAX_LEVEL, Math.round(level)))];
  return from + days * 86_400_000;
}

export function isDue(t: Topic, now = Date.now()) {
  return t.status !== "todo" && t.status !== "mastered" && !!t.nextReviewAt && t.nextReviewAt <= now;
}

export function domainStats(topics: Topic[]) {
  const by = new Map<string, { domain: string; count: number; total: number }>();
  for (const t of topics) {
    const cur = by.get(t.domain) ?? { domain: t.domain, count: 0, total: 0 };
    cur.count += 1;
    cur.total += t.level;
    by.set(t.domain, cur);
  }
  return [...by.values()]
    .map((d) => ({ ...d, avg: d.count ? d.total / d.count : 0 }))
    .sort((a, b) => b.avg - a.avg || b.count - a.count);
}

export const PRESET_DOMAINS: Record<Locale, string[]> = {
  en: [
    "Software Engineering",
    "AI / ML",
    "Cybersecurity",
    "System Design",
    "Programming Fundamentals",
    "Mathematics",
    "Physics",
    "Biology",
    "Health",
    "Sports",
    "History",
    "Economics",
    "Accounting",
  ],
  id: [
    "Software Engineering",
    "AI / ML",
    "Cybersecurity",
    "System Design",
    "Dasar Pemrograman",
    "Matematika",
    "Fisika",
    "Biologi",
    "Kesehatan",
    "Olahraga",
    "Sejarah",
    "Ekonomi",
    "Akuntansi",
  ],
};
