"use client";

import { useCollection, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { confidenceOf, nextReviewAt } from "@/lib/domain/knowledge";
import { useI18n } from "@/lib/prefs";
import type { Course, StudySession, Topic } from "@/lib/types";
import { useResetOnOpen } from "@/lib/use-form";
import { todayKey } from "@/lib/utils";
import { COL } from "@/lib/data/collections";

export function StudyEditor({
  open,
  onClose,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  defaults?: { topicId?: string; courseId?: string };
}) {
  const { t } = useI18n();
  const s = t.knowledge.study;
  const store = useStore();
  const toast = useToast();
  const { data: topics } = useCollection<Topic>(COL.topics);
  const { data: courses } = useCollection<Course>("courses");
  const [form, setForm] = useResetOnOpen(open, () => ({
    topicId: defaults?.topicId ?? "",
    courseId: defaults?.courseId ?? "",
    minutes: "30",
    units: "",
    notes: "",
    levelUp: false,
  }));

  const save = () => {
    const minutes = Math.max(0, Number(form.minutes) || 0);
    const units = Math.max(0, Number(form.units) || 0);
    if (!minutes && !units) return;
    const now = Date.now();
    const data: Omit<StudySession, "id"> = {
      date: todayKey(),
      topicId: form.topicId || null,
      courseId: form.courseId || null,
      minutes,
      units: units || undefined,
      notes: form.notes.trim() || undefined,
    };
    store.add<StudySession>(COL.studySessions, data);
    const topic = topics.find((x) => x.id === form.topicId);
    if (topic) {
      const confidence = form.levelUp ? Math.min(100, confidenceOf(topic) + 10) : confidenceOf(topic);
      store.update<Topic>(COL.topics, topic.id, {
        confidence,
        status: topic.status === "todo" ? "learning" : topic.status,
        lastStudiedAt: now,
        nextReviewAt: nextReviewAt(confidence, now),
        totalMinutes: (topic.totalMinutes ?? 0) + minutes,
        notes: data.notes ? [topic.notes, `${todayKey()}: ${data.notes}`].filter(Boolean).join("\n") : topic.notes,
      });
    }
    const course = courses.find((x) => x.id === form.courseId);
    if (course && units) {
      const doneUnits = Math.min(course.totalUnits, course.doneUnits + units);
      store.update<Course>(COL.courses, course.id, {
        doneUnits,
        lastProgressAt: now,
        status: doneUnits >= course.totalUnits ? "done" : course.status,
      });
    }
    toast(s.saved, "success");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={s.title}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button variant="primary" onClick={save}>
            {t.common.save}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={s.topic} htmlFor="st-topic">
          <Select id="st-topic" value={form.topicId} onChange={(e) => setForm((x) => ({ ...x, topicId: e.target.value }))}>
            <option value="">{s.none}</option>
            {topics.map((tp) => (
              <option key={tp.id} value={tp.id}>
                {tp.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={s.course} htmlFor="st-course">
          <Select id="st-course" value={form.courseId} onChange={(e) => setForm((x) => ({ ...x, courseId: e.target.value }))}>
            <option value="">{s.none}</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={s.minutes} htmlFor="st-min">
          <Input id="st-min" type="number" min={0} inputMode="numeric" value={form.minutes} onChange={(e) => setForm((x) => ({ ...x, minutes: e.target.value }))} />
        </Field>
        <Field label={s.units} optional htmlFor="st-units">
          <Input id="st-units" type="number" min={0} inputMode="numeric" value={form.units} onChange={(e) => setForm((x) => ({ ...x, units: e.target.value }))} />
        </Field>
        <Field label={s.notes} optional className="sm:col-span-2">
          <Textarea rows={3} value={form.notes} onChange={(e) => setForm((x) => ({ ...x, notes: e.target.value }))} />
        </Field>
        {form.topicId && (
          <label className="flex cursor-pointer items-center gap-2.5 text-[13.5px] text-ink-2 sm:col-span-2">
            <input
              type="checkbox"
              checked={form.levelUp}
              onChange={(e) => setForm((x) => ({ ...x, levelUp: e.target.checked }))}
              className="size-4 accent-[var(--accent)]"
            />
            {s.levelUp}
          </label>
        )}
      </div>
    </Modal>
  );
}
