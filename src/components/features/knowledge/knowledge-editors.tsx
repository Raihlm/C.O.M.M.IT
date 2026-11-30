"use client";

import { Trash2 } from "lucide-react";
import { useCollection, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { bandOf, confidenceOf, descendantsOf, nextReviewAt, PRESET_DOMAINS } from "@/lib/domain/knowledge";
import { useI18n } from "@/lib/prefs";
import type { CaseStudy, Course, Topic, TopicStatus } from "@/lib/types";
import { useResetOnOpen } from "@/lib/use-form";
import { COL } from "@/lib/data/collections";

function useDomainOptions() {
  const { locale } = useI18n();
  const { data: topics } = useCollection<Topic>(COL.topics);
  const { data: courses } = useCollection<Course>("courses");
  return [...new Set([...topics.map((x) => x.domain), ...courses.map((x) => x.domain), ...PRESET_DOMAINS[locale]])].filter(Boolean);
}

function DomainField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useI18n();
  const options = useDomainOptions();
  const known = options.includes(value);
  return (
    <Field label={t.knowledge.topics.form.domain}>
      <div className="flex flex-col gap-2">
        <Select value={known ? value : "__custom"} onChange={(e) => onChange(e.target.value === "__custom" ? "" : e.target.value)}>
          {options.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
          <option value="__custom">{t.knowledge.topics.form.customDomain}</option>
        </Select>
        {!known && <Input value={value} placeholder={t.knowledge.topics.form.customDomain} onChange={(e) => onChange(e.target.value)} />}
      </div>
    </Field>
  );
}

function Footer({ onDelete, onCancel, onSave, canSave }: { onDelete?: () => void; onCancel: () => void; onSave: () => void; canSave: boolean }) {
  const { t } = useI18n();
  return (
    <>
      {onDelete && (
        <Button variant="danger" className="mr-auto" icon={<Trash2 className="size-4" />} onClick={onDelete}>
          {t.common.delete}
        </Button>
      )}
      <Button variant="ghost" onClick={onCancel}>
        {t.common.cancel}
      </Button>
      <Button variant="primary" onClick={onSave} disabled={!canSave}>
        {t.common.save}
      </Button>
    </>
  );
}

/* ───────────── Topic (skill-tree node) ───────────── */
export function TopicEditor({
  open,
  onClose,
  topic,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  topic?: Topic | null;
  defaults?: { parentId?: string; domain?: string };
}) {
  const { t, locale } = useI18n();
  const f = t.knowledge.topics.form;
  const store = useStore();
  const toast = useToast();
  const { data: topics } = useCollection<Topic>(COL.topics);
  const [form, setForm] = useResetOnOpen(open, () => {
    const parent = topics.find((x) => x.id === defaults?.parentId);
    return {
      name: topic?.name ?? "",
      domain: topic?.domain ?? parent?.domain ?? defaults?.domain ?? PRESET_DOMAINS[locale][0],
      parentId: topic?.parentId ?? defaults?.parentId ?? "",
      confidence: topic ? confidenceOf(topic) : 10,
      status: topic?.status ?? ("todo" as TopicStatus),
      notes: topic?.notes ?? "",
      resources: topic?.resources ?? "",
    };
  });
  // A node can't move under itself or one of its own descendants.
  const blocked = topic ? descendantsOf(topic.id, topics) : new Set<string>();
  const parentOptions = topics.filter((x) => x.domain === form.domain && !blocked.has(x.id));

  const save = () => {
    if (!form.name.trim() || !form.domain.trim()) return;
    const data = {
      name: form.name.trim(),
      domain: form.domain.trim(),
      parentId: parentOptions.some((x) => x.id === form.parentId) ? form.parentId : null,
      confidence: form.confidence,
      status: form.status,
      notes: form.notes.trim() || undefined,
      resources: form.resources.trim() || undefined,
    };
    if (topic)
      store.update<Topic>(COL.topics, topic.id, {
        ...data,
        ...(confidenceOf(topic) !== form.confidence ? { nextReviewAt: nextReviewAt(form.confidence) } : {}),
      });
    else store.add<Topic>(COL.topics, { ...data, totalMinutes: 0, nextReviewAt: form.status === "todo" ? undefined : nextReviewAt(form.confidence) });
    toast(t.common.saved, "success");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={topic ? t.knowledge.topics.edit : t.knowledge.topics.new}
      footer={
        <Footer
          canSave={!!form.name.trim() && !!form.domain.trim()}
          onCancel={onClose}
          onSave={save}
          onDelete={
            topic
              ? () => {
                  if (!confirm(t.common.confirmDelete)) return;
                  store.remove(COL.topics, topic.id);
                  onClose();
                }
              : undefined
          }
        />
      }
    >
      <div className="grid gap-4">
        <Field label={f.name}>
          <Input autoFocus value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <DomainField value={form.domain} onChange={(v) => setForm((s) => ({ ...s, domain: v, parentId: "" }))} />
          <Field label={f.parent}>
            <Select value={form.parentId} onChange={(e) => setForm((s) => ({ ...s, parentId: e.target.value }))}>
              <option value="">{f.root}</option>
              {parentOptions.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label={f.level} hint={f.levelHint}>
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={form.confidence}
              onChange={(e) => setForm((s) => ({ ...s, confidence: Number(e.target.value) }))}
              aria-label={f.level}
              className="h-2 flex-1 cursor-pointer accent-[var(--accent)]"
            />
            <span className="w-28 shrink-0 text-right">
              <span className="block text-[22px] font-semibold leading-none tracking-tight text-ink tabular">{form.confidence}</span>
              <span className="text-[11.5px] text-ink-3">{t.knowledge.levels[bandOf(form.confidence)]}</span>
            </span>
          </div>
        </Field>
        <Field label={f.status}>
          <Select value={form.status} onChange={(e) => setForm((s) => ({ ...s, status: e.target.value as TopicStatus }))}>
            {(["todo", "learning", "review", "mastered"] as TopicStatus[]).map((st) => (
              <option key={st} value={st}>
                {t.knowledge.status[st]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={f.notes} optional>
          <Textarea rows={3} value={form.notes} onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))} />
        </Field>
        <Field label={f.resources} optional>
          <Textarea rows={2} value={form.resources} onChange={(e) => setForm((s) => ({ ...s, resources: e.target.value }))} />
        </Field>
      </div>
    </Modal>
  );
}

/* ───────────── Course ───────────── */
export function CourseEditor({ open, onClose, course }: { open: boolean; onClose: () => void; course?: Course | null }) {
  const { t, locale } = useI18n();
  const f = t.knowledge.courses.form;
  const store = useStore();
  const toast = useToast();
  const [form, setForm] = useResetOnOpen(open, () => ({
    name: course?.name ?? "",
    platform: course?.platform ?? "",
    url: course?.url ?? "",
    domain: course?.domain ?? PRESET_DOMAINS[locale][1],
    totalUnits: String(course?.totalUnits ?? 10),
    doneUnits: String(course?.doneUnits ?? 0),
    status: course?.status ?? ("active" as Course["status"]),
  }));
  const save = () => {
    if (!form.name.trim()) return;
    const total = Math.max(1, Math.round(Number(form.totalUnits) || 1));
    const data: Omit<Course, "id"> = {
      name: form.name.trim(),
      platform: form.platform.trim() || undefined,
      url: form.url.trim() || undefined,
      domain: form.domain.trim() || "General",
      totalUnits: total,
      doneUnits: Math.min(total, Math.max(0, Math.round(Number(form.doneUnits) || 0))),
      status: form.status,
    };
    if (course) store.update<Course>("courses", course.id, data);
    else store.add<Course>("courses", data);
    toast(t.common.saved, "success");
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={course ? t.knowledge.courses.edit : t.knowledge.courses.new}
      footer={
        <Footer
          canSave={!!form.name.trim()}
          onCancel={onClose}
          onSave={save}
          onDelete={
            course
              ? () => {
                  if (!confirm(t.common.confirmDelete)) return;
                  store.remove("courses", course.id);
                  onClose();
                }
              : undefined
          }
        />
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={f.name} className="sm:col-span-2">
          <Input autoFocus value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} />
        </Field>
        <Field label={f.platform} optional>
          <Input value={form.platform} onChange={(e) => setForm((s) => ({ ...s, platform: e.target.value }))} />
        </Field>
        <Field label={f.url} optional>
          <Input type="url" value={form.url} onChange={(e) => setForm((s) => ({ ...s, url: e.target.value }))} />
        </Field>
        <div className="sm:col-span-2">
          <DomainField value={form.domain} onChange={(v) => setForm((s) => ({ ...s, domain: v }))} />
        </div>
        <Field label={f.totalUnits}>
          <Input type="number" min={1} value={form.totalUnits} onChange={(e) => setForm((s) => ({ ...s, totalUnits: e.target.value }))} />
        </Field>
        <Field label={f.doneUnits}>
          <Input type="number" min={0} value={form.doneUnits} onChange={(e) => setForm((s) => ({ ...s, doneUnits: e.target.value }))} />
        </Field>
        <Field label={f.status} className="sm:col-span-2">
          <Select value={form.status} onChange={(e) => setForm((s) => ({ ...s, status: e.target.value as Course["status"] }))}>
            {(["active", "paused", "done"] as Course["status"][]).map((s) => (
              <option key={s} value={s}>
                {t.knowledge.courses.status[s]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Modal>
  );
}

/* ───────────── Case study ───────────── */
export function CaseEditor({ open, onClose, item }: { open: boolean; onClose: () => void; item?: CaseStudy | null }) {
  const { t, locale } = useI18n();
  const f = t.knowledge.cases.form;
  const store = useStore();
  const toast = useToast();
  const { data: topics } = useCollection<Topic>(COL.topics);
  const [form, setForm] = useResetOnOpen(open, () => ({
    title: item?.title ?? "",
    domain: item?.domain ?? PRESET_DOMAINS[locale][3],
    problem: item?.problem ?? "",
    approach: item?.approach ?? "",
    solution: item?.solution ?? "",
    learned: item?.learned ?? "",
    topicId: item?.topicId ?? "",
    status: item?.status ?? ("open" as CaseStudy["status"]),
  }));
  const save = () => {
    if (!form.title.trim() || !form.problem.trim()) return;
    const data: Omit<CaseStudy, "id"> = {
      title: form.title.trim(),
      domain: form.domain.trim() || "General",
      problem: form.problem.trim(),
      approach: form.approach.trim() || undefined,
      solution: form.solution.trim() || undefined,
      learned: form.learned.trim() || undefined,
      topicId: form.topicId || null,
      status: form.status,
      source: item?.source ?? "manual",
    };
    if (item) store.update<CaseStudy>(COL.caseStudies, item.id, data);
    else store.add<CaseStudy>(COL.caseStudies, data);
    toast(t.common.saved, "success");
    onClose();
  };
  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={item ? t.knowledge.cases.edit : t.knowledge.cases.new}
      footer={
        <Footer
          canSave={!!form.title.trim() && !!form.problem.trim()}
          onCancel={onClose}
          onSave={save}
          onDelete={
            item
              ? () => {
                  if (!confirm(t.common.confirmDelete)) return;
                  store.remove(COL.caseStudies, item.id);
                  onClose();
                }
              : undefined
          }
        />
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={f.title}>
          <Input autoFocus value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} />
        </Field>
        <DomainField value={form.domain} onChange={(v) => setForm((s) => ({ ...s, domain: v }))} />
        <Field label={f.problem} className="sm:col-span-2">
          <Textarea rows={4} value={form.problem} onChange={(e) => setForm((s) => ({ ...s, problem: e.target.value }))} />
        </Field>
        <Field label={f.approach} optional>
          <Textarea rows={3} value={form.approach} onChange={(e) => setForm((s) => ({ ...s, approach: e.target.value }))} />
        </Field>
        <Field label={f.solution} optional>
          <Textarea rows={3} value={form.solution} onChange={(e) => setForm((s) => ({ ...s, solution: e.target.value }))} />
        </Field>
        <Field label={f.learned} optional className="sm:col-span-2">
          <Textarea rows={2} value={form.learned} onChange={(e) => setForm((s) => ({ ...s, learned: e.target.value }))} />
        </Field>
        <Field label={f.topic} optional>
          <Select value={form.topicId} onChange={(e) => setForm((s) => ({ ...s, topicId: e.target.value }))}>
            <option value="">—</option>
            {topics.map((x) => (
              <option key={x.id} value={x.id}>
                {x.domain} · {x.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status">
          <Select value={form.status} onChange={(e) => setForm((s) => ({ ...s, status: e.target.value as CaseStudy["status"] }))}>
            <option value="open">{t.knowledge.cases.status.open}</option>
            <option value="solved">{t.knowledge.cases.status.solved}</option>
          </Select>
        </Field>
      </div>
    </Modal>
  );
}
