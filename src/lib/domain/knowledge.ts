import type { Locale, Topic } from "../types";

/** Confidence (0–100) of a knowledge node; legacy 0–5 levels are upgraded on read. */
export function confidenceOf(t: Pick<Topic, "confidence" | "level">): number {
  if (typeof t.confidence === "number" && Number.isFinite(t.confidence)) return Math.max(0, Math.min(100, Math.round(t.confidence)));
  return Math.max(0, Math.min(100, Math.round((t.level ?? 0) * 20)));
}

/** Index into the 6 band labels: Unknown · Aware · Basics · Can apply · Proficient · Expert. */
export function bandOf(confidence: number) {
  if (confidence < 20) return 0;
  if (confidence < 40) return 1;
  if (confidence < 60) return 2;
  if (confidence < 80) return 3;
  if (confidence < 90) return 4;
  return 5;
}

/** Spaced review: the more confident you are, the longer until the next review. */
const REVIEW_DAYS = [1, 2, 4, 7, 14, 30];
export function nextReviewAt(confidence: number, from = Date.now()) {
  return from + REVIEW_DAYS[bandOf(confidence)] * 86_400_000;
}

export function isDue(t: Topic, now = Date.now()) {
  return t.status !== "todo" && t.status !== "mastered" && !!t.nextReviewAt && t.nextReviewAt <= now;
}

export function domainStats(topics: Topic[]) {
  const by = new Map<string, { domain: string; count: number; total: number }>();
  for (const t of topics) {
    const cur = by.get(t.domain) ?? { domain: t.domain, count: 0, total: 0 };
    cur.count += 1;
    cur.total += confidenceOf(t);
    by.set(t.domain, cur);
  }
  return [...by.values()]
    .map((d) => ({ ...d, avg: d.count ? d.total / d.count : 0 }))
    .sort((a, b) => b.avg - a.avg || b.count - a.count);
}

/** Topics arranged as a forest: roots grouped by domain (strongest domain first, matching
 *  domainStats), each root followed by its descendants (depth-first). */
export function skillTree(topics: Topic[]) {
  const ids = new Set(topics.map((t) => t.id));
  const children = new Map<string, Topic[]>();
  const roots: Topic[] = [];
  for (const t of topics) {
    const parent = t.parentId && ids.has(t.parentId) && t.parentId !== t.id ? t.parentId : null;
    if (parent) (children.get(parent) ?? children.set(parent, []).get(parent)!).push(t);
    else roots.push(t);
  }
  const rank = new Map(domainStats(topics).map((d, i) => [d.domain, i]));
  const order = (xs: Topic[]) => xs.sort((a, b) => confidenceOf(b) - confidenceOf(a) || a.name.localeCompare(b.name));
  const orderRoots = (xs: Topic[]) =>
    xs.sort((a, b) => (rank.get(a.domain) ?? 0) - (rank.get(b.domain) ?? 0) || confidenceOf(b) - confidenceOf(a) || a.name.localeCompare(b.name));
  const out: { topic: Topic; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (t: Topic, depth: number) => {
    if (seen.has(t.id)) return; // guards against accidental cycles
    seen.add(t.id);
    out.push({ topic: t, depth });
    for (const c of order(children.get(t.id) ?? [])) walk(c, depth + 1);
  };
  for (const r of orderRoots(roots)) walk(r, 0);
  // Anything left over sits in a cycle — show it at the top level rather than hiding it.
  for (const t of topics) if (!seen.has(t.id)) walk(t, 0);
  return out;
}

/** Ids of a node and all its descendants (a node can't be re-parented under any of these). */
export function descendantsOf(id: string, topics: Topic[]) {
  const out = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const t of topics) {
      if (t.parentId && out.has(t.parentId) && !out.has(t.id)) {
        out.add(t.id);
        grew = true;
      }
    }
  }
  return out;
}

export const PRESET_DOMAINS: Record<Locale, string[]> = {
  en: [
    "Software Engineering",
    "AI / ML",
    "Cybersecurity",
    "System Design",
    "Programming Fundamentals",
    "Finance & Accounting",
    "Economics",
    "Mathematics",
    "Physics",
    "Biology",
    "Health & Sports",
    "History",
  ],
  id: [
    "Software Engineering",
    "AI / ML",
    "Cybersecurity",
    "System Design",
    "Dasar Pemrograman",
    "Keuangan & Akuntansi",
    "Ekonomi",
    "Matematika",
    "Fisika",
    "Biologi",
    "Kesehatan & Olahraga",
    "Sejarah",
  ],
};
