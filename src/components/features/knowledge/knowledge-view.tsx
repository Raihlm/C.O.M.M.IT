"use client";

import { BookOpen, ExternalLink, FlaskConical, GraduationCap, Pencil, Plus, Sparkles, Target } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { PageHeader } from "@/components/app/page-header";
import { useQuick } from "@/components/app/quick-actions";
import { COACH_PROMPT_KEY } from "@/components/features/dashboard/dashboard-view";
import { useCollection, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Chip, Empty, Meter, Stat } from "@/components/ui/bits";
import { Button, IconButton } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/field";
import { buildSystemPrompt } from "@/lib/ai/persona";
import { completeJSON } from "@/lib/ai/providers";
import { aiErrorMessage, useAI } from "@/lib/ai/use-ai";
import { COL } from "@/lib/data/collections";
import { bandOf, confidenceOf, domainStats, isDue, skillTree } from "@/lib/domain/knowledge";
import { useI18n } from "@/lib/prefs";
import type { CaseStudy, Course, Topic } from "@/lib/types";
import { useKnowledgeData } from "@/lib/use-domain";
import { cn, fmt, relativeTime } from "@/lib/utils";
import { CaseEditor, CourseEditor, TopicEditor } from "./knowledge-editors";

export function KnowledgeView() {
  const { t, locale } = useI18n();
  const k = useKnowledgeData();
  const store = useStore();
  const quick = useQuick();
  const router = useRouter();
  const { data: cases } = useCollection<CaseStudy>(COL.caseStudies, { orderBy: ["createdAt", "desc"] });
  const [domain, setDomain] = useState("");
  const [topicEd, setTopicEd] = useState<{ open: boolean; item: Topic | null; parentId?: string; domain?: string }>({ open: false, item: null });
  const [courseEd, setCourseEd] = useState<{ open: boolean; item: Course | null }>({ open: false, item: null });
  const [caseEd, setCaseEd] = useState<{ open: boolean; item: CaseStudy | null }>({ open: false, item: null });
  const [auditDomain, setAuditDomain] = useState("");

  const domains = domainStats(k.topics);
  const visible = domain ? k.topics.filter((x) => x.domain === domain) : k.topics;
  const tree = skillTree(visible);
  const caseCount = (id: string) => cases.filter((c) => c.topicId === id).length;
  const topicName = (id?: string | null) => k.topics.find((x) => x.id === id)?.name;
  const statement = k.topics.length
    ? fmt(t.knowledge.statement, { n: k.topics.length, d: domains.length, c: Math.round(k.avgLevel), due: k.due.length })
    : t.knowledge.statementEmpty;

  const startAudit = () => {
    const d = auditDomain || domains[0]?.domain || "Software Engineering";
    try {
      sessionStorage.setItem(COACH_PROMPT_KEY, fmt(t.knowledge.audit.prompt, { domain: d }));
    } catch {}
    router.push("/coach");
  };

  return (
    <>
      <PageHeader
        index="04"
        label={t.knowledge.label}
        title={statement}
        actions={
          <>
            <Button variant="secondary" icon={<GraduationCap className="size-4" />} onClick={() => quick({ kind: "study" })}>
              {t.knowledge.topics.logStudy}
            </Button>
            <Button variant="primary" icon={<Plus className="size-4" />} onClick={() => setTopicEd({ open: true, item: null, domain: domain || undefined })}>
              {t.knowledge.topics.new}
            </Button>
          </>
        }
      />

      {/* summary */}
      <Card className="mb-5 grid grid-cols-2 gap-6 lg:grid-cols-4">
        <Stat label={t.knowledge.summary.topics} value={k.topics.length} />
        <Stat label={t.knowledge.summary.avgLevel} value={`${Math.round(k.avgLevel)}/100`} sub={t.knowledge.levels[bandOf(k.avgLevel)]} />
        <Stat label={t.knowledge.summary.minutesWeek} value={`${k.minutesWeek} ${t.common.minutes}`} />
        <Stat label={t.knowledge.summary.due} value={<span className={k.due.length ? "text-accent-text" : undefined}>{k.due.length}</span>} />
      </Card>

      <div className="mb-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* domain confidence — meter list */}
        <Card>
          <CardHeader title={t.knowledge.domains.title} />
          {domains.length === 0 ? (
            <p className="text-[13px] text-ink-3">{t.knowledge.domains.empty}</p>
          ) : (
            <ul className="flex flex-col gap-3.5">
              {domains.map((d) => (
                <li key={d.domain}>
                  <button onClick={() => setDomain((cur) => (cur === d.domain ? "" : d.domain))} className="group w-full text-left" aria-pressed={domain === d.domain}>
                    <div className="flex items-baseline justify-between gap-3 text-[13.5px]">
                      <span className={cn("truncate", domain === d.domain ? "font-medium text-accent-text" : "text-ink")}>{d.domain}</span>
                      <span className="shrink-0 text-[12px] text-ink-3 tabular">
                        {Math.round(d.avg)} / 100 · {fmt(t.knowledge.domains.topicsCount, { n: d.count })}
                      </span>
                    </div>
                    <Meter value={d.avg} max={100} thin className="mt-1.5" label={d.domain} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* AI audit */}
        <Card className="relative overflow-hidden">
          <div className="pointer-events-none absolute -bottom-20 -right-10 size-56 rounded-full bg-accent/15 blur-3xl" />
          <CardHeader title={t.knowledge.audit.title} description={t.knowledge.audit.desc} icon={<Target className="size-4 text-accent-text" />} />
          <div className="relative flex flex-col gap-3">
            <Select value={auditDomain} onChange={(e) => setAuditDomain(e.target.value)} aria-label={t.knowledge.topics.form.domain}>
              <option value="">{domains[0]?.domain ?? "Software Engineering"}</option>
              {domains.slice(1).map((d) => (
                <option key={d.domain} value={d.domain}>
                  {d.domain}
                </option>
              ))}
            </Select>
            <Button variant="primary" className="self-start" icon={<Sparkles className="size-4" />} onClick={startAudit}>
              {t.knowledge.audit.cta}
            </Button>
          </div>
        </Card>
      </div>

      {/* skill tree */}
      <Card className="mb-5">
        <CardHeader
          title={t.knowledge.topics.title}
          action={
            <div className="w-48">
              <Select value={domain} onChange={(e) => setDomain(e.target.value)} className="h-9 text-[13px]" aria-label={t.knowledge.topics.allDomains}>
                <option value="">{t.knowledge.topics.allDomains}</option>
                {domains.map((d) => (
                  <option key={d.domain} value={d.domain}>
                    {d.domain}
                  </option>
                ))}
              </Select>
            </div>
          }
        />
        {tree.length === 0 ? (
          <Empty icon={<BookOpen className="size-4" />}>{t.knowledge.topics.empty}</Empty>
        ) : (
          <ul className="flex flex-col">
            {tree.map(({ topic: tp, depth }, i) => {
              const c = confidenceOf(tp);
              const due = isDue(tp);
              const n = caseCount(tp.id);
              // Compare with the previous *root*: a child may sit in another domain than its parent.
              const prevRoot = tree.slice(0, i).findLast((row) => row.depth === 0);
              const showDomain = !domain && depth === 0 && prevRoot?.topic.domain !== tp.domain;
              return (
                <li key={tp.id}>
                  {showDomain && <p className={cn("micro mb-1 px-1 text-ink-3", i > 0 && "mt-4")}>{tp.domain}</p>}
                  <div className="group flex items-center gap-3 rounded-xl py-2.5 pr-1 hover:bg-surface-2/60" style={{ paddingLeft: 4 + depth * 22 }}>
                    {depth > 0 && <span className="-ml-4 mb-6 h-5 w-3 shrink-0 self-center rounded-bl-md border-b border-l border-line-strong" aria-hidden />}
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-[14px] font-medium text-ink">{tp.name}</span>
                        <Chip tone={tp.status === "mastered" ? "good" : tp.status === "learning" ? "accent" : "default"}>{t.knowledge.status[tp.status]}</Chip>
                        {due && <Chip tone="warn">{t.knowledge.topics.due}</Chip>}
                        {n > 0 && <Chip tone="outline">{fmt(t.knowledge.topics.cases, { n })}</Chip>}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2.5">
                        <Meter value={c} max={100} thin className="max-w-[220px]" label={`${tp.name} ${c}/100`} />
                        <span className="shrink-0 text-[11.5px] text-ink-2 tabular">
                          {c} · {t.knowledge.levels[bandOf(c)]}
                        </span>
                        <span className="hidden truncate text-[11.5px] text-ink-3 md:inline">
                          {tp.lastStudiedAt ? fmt(t.knowledge.topics.lastStudied, { time: relativeTime(tp.lastStudiedAt, locale) }) : t.knowledge.topics.never}
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      <IconButton size="sm" label={t.knowledge.topics.logStudy} onClick={() => quick({ kind: "study", topicId: tp.id })}>
                        <GraduationCap className="size-4" />
                      </IconButton>
                      <IconButton size="sm" label={t.knowledge.topics.addChild} onClick={() => setTopicEd({ open: true, item: null, parentId: tp.id, domain: tp.domain })}>
                        <Plus className="size-4" />
                      </IconButton>
                      <IconButton size="sm" label={t.knowledge.topics.edit} onClick={() => setTopicEd({ open: true, item: tp })}>
                        <Pencil className="size-3.5" />
                      </IconButton>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* courses */}
        <Card>
          <CardHeader
            title={t.knowledge.courses.title}
            action={
              <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => setCourseEd({ open: true, item: null })}>
                {t.knowledge.courses.new}
              </Button>
            }
          />
          {k.courses.length === 0 ? (
            <Empty>{t.knowledge.courses.empty}</Empty>
          ) : (
            <ul className="flex flex-col gap-3">
              {k.courses.map((c) => (
                <li key={c.id} className="rounded-2xl border border-line p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-medium text-ink">{c.name}</p>
                      <p className="text-[12px] text-ink-3">
                        {c.platform ?? c.domain} · {t.knowledge.courses.status[c.status]}
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      {c.url && (
                        <a href={c.url} target="_blank" rel="noreferrer" className="grid size-8 place-items-center rounded-full text-ink-3 hover:bg-surface-2 hover:text-ink" aria-label={c.url}>
                          <ExternalLink className="size-3.5" />
                        </a>
                      )}
                      <IconButton size="sm" label={t.knowledge.courses.edit} onClick={() => setCourseEd({ open: true, item: c })}>
                        <Pencil className="size-3.5" />
                      </IconButton>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-3">
                    <Meter value={c.doneUnits} max={Math.max(1, c.totalUnits)} thin label={c.name} />
                    <span className="shrink-0 text-[12px] text-ink-2 tabular">{fmt(t.knowledge.courses.units, { done: c.doneUnits, total: c.totalUnits })}</span>
                    <Button
                      size="sm"
                      variant="secondary"
                      disabled={c.doneUnits >= c.totalUnits}
                      onClick={() => {
                        const doneUnits = Math.min(c.totalUnits, c.doneUnits + 1);
                        store.update<Course>(COL.courses, c.id, {
                          doneUnits,
                          lastProgressAt: Date.now(),
                          status: doneUnits >= c.totalUnits ? "done" : c.status,
                        });
                      }}
                    >
                      {t.knowledge.courses.plusOne}
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* real-world case log */}
        <Card>
          <CardHeader
            title={t.knowledge.cases.title}
            description={t.knowledge.cases.desc}
            action={
              <Button size="sm" variant="secondary" icon={<Plus className="size-3.5" />} onClick={() => setCaseEd({ open: true, item: null })}>
                {t.knowledge.cases.new}
              </Button>
            }
          />
          <GenerateCase />
          {cases.length === 0 ? (
            <div className="mt-4">
              <Empty icon={<FlaskConical className="size-4" />}>{t.knowledge.cases.empty}</Empty>
            </div>
          ) : (
            <ul className="mt-4 flex flex-col gap-2">
              {cases.map((c) => (
                <li key={c.id}>
                  <button onClick={() => setCaseEd({ open: true, item: c })} className="w-full rounded-2xl border border-line p-4 text-left transition hover:border-line-strong">
                    <div className="flex items-center justify-between gap-3">
                      <span className="truncate text-[14px] font-medium text-ink">{c.title}</span>
                      <Chip tone={c.status === "solved" ? "good" : "accent"}>{t.knowledge.cases.status[c.status]}</Chip>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-ink-2">{c.problem}</p>
                    <p className="mt-1.5 text-[11.5px] text-ink-3">
                      {c.domain}
                      {topicName(c.topicId) ? ` · ${topicName(c.topicId)}` : ""}
                      {c.source === "ai" ? " · AI" : ""}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <TopicEditor
        open={topicEd.open}
        topic={topicEd.item}
        defaults={{ parentId: topicEd.parentId, domain: topicEd.domain }}
        onClose={() => setTopicEd({ open: false, item: null })}
      />
      <CourseEditor open={courseEd.open} course={courseEd.item} onClose={() => setCourseEd({ open: false, item: null })} />
      <CaseEditor open={caseEd.open} item={caseEd.item} onClose={() => setCaseEd({ open: false, item: null })} />
    </>
  );
}

const CASE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    domain: { type: "string" },
    problem: { type: "string" },
    hints: { type: "string" },
  },
  required: ["title", "domain", "problem"],
};

function GenerateCase() {
  const { t } = useI18n();
  const ai = useAI();
  const store = useStore();
  const toast = useToast();
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!topic.trim()) return;
    setBusy(true);
    try {
      const lang = ai.locale === "id" ? "Indonesian (casual but clear)" : "English";
      const res = await completeJSON<{ title?: string; domain?: string; problem?: string; hints?: string }>(ai.cfg(), {
        system: buildSystemPrompt({ profile: ai.profile, persona: "mentor", locale: ai.locale }) + "\n\nRespond with JSON only.",
        prompt: `Create ONE realistic, real-world case study challenge about: "${topic.trim()}".
Tailor it to the user's background (fullstack engineer moving into AI/ML and cybersecurity). Use a concrete company scenario with numbers, constraints and a clear deliverable. Do NOT include the solution; "hints" may contain 2–3 short nudges. Write in ${lang}.`,
        schema: CASE_SCHEMA,
      });
      if (!res.title || !res.problem) throw new Error("empty");
      store.add<CaseStudy>(COL.caseStudies, {
        title: res.title,
        domain: res.domain || topic.trim(),
        problem: res.problem,
        approach: res.hints || undefined,
        status: "open",
        source: "ai",
      });
      setTopic("");
      toast(t.common.saved, "success");
    } catch (e) {
      const msg = aiErrorMessage(e, t, ai.profile);
      if (msg) toast(msg, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        run();
      }}
    >
      <Input value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t.knowledge.cases.generatePh} className="h-10 text-[13px]" />
      <Button type="submit" variant="primary" loading={busy} disabled={!topic.trim()} icon={<Sparkles className="size-3.5" />} className="h-10 shrink-0">
        <span className="hidden sm:inline">{t.knowledge.cases.generate}</span>
      </Button>
    </form>
  );
}
