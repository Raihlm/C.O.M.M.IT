"use client";

import { Trash2 } from "lucide-react";
import { useCollection, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useI18n } from "@/lib/prefs";
import type { Task, Track } from "@/lib/types";
import { useResetOnOpen } from "@/lib/use-form";
import { cn, todayKey } from "@/lib/utils";

export function TaskEditor({
  open,
  onClose,
  task,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  task?: Task | null;
  defaults?: { date?: string; isMinimum?: boolean };
}) {
  const { t } = useI18n();
  const store = useStore();
  const toast = useToast();
  const { data: tracks } = useCollection<Track>("tracks");
  const [form, setForm] = useResetOnOpen(open, () => ({
    title: task?.title ?? "",
    date: task?.date ?? defaults?.date ?? todayKey(),
    isMinimum: task?.isMinimum ?? defaults?.isMinimum ?? false,
    trackId: task?.trackId ?? "",
    note: task?.note ?? "",
  }));

  const save = () => {
    if (!form.title.trim()) return;
    const data = {
      title: form.title.trim(),
      date: form.date || todayKey(),
      isMinimum: form.isMinimum,
      trackId: form.trackId || null,
      note: form.note.trim() || undefined,
    };
    if (task) store.update<Task>("tasks", task.id, data);
    else store.add<Task>("tasks", { ...data, done: false, source: "manual" });
    toast(t.common.saved, "success");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="sm"
      title={task ? t.common.edit : t.quickAdd.task}
      footer={
        <>
          {task && (
            <Button
              variant="danger"
              className="mr-auto"
              icon={<Trash2 className="size-4" />}
              onClick={() => {
                if (!confirm(t.common.confirmDelete)) return;
                store.remove("tasks", task.id);
                onClose();
              }}
            >
              {t.common.delete}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button variant="primary" onClick={save} disabled={!form.title.trim()}>
            {t.common.save}
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label="Task" htmlFor="task-title">
          <Input id="task-title" autoFocus value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t.progress.logForm.date} htmlFor="task-date">
            <Input id="task-date" type="date" value={form.date} onChange={(e) => setForm((s) => ({ ...s, date: e.target.value }))} />
          </Field>
          <Field label={t.progress.logForm.track} htmlFor="task-track">
            <Select id="task-track" value={form.trackId} onChange={(e) => setForm((s) => ({ ...s, trackId: e.target.value }))}>
              <option value="">{t.progress.logForm.noTrack}</option>
              {tracks
                .filter((tr) => tr.status === "active")
                .map((tr) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name}
                  </option>
                ))}
            </Select>
          </Field>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={form.isMinimum}
          onClick={() => setForm((s) => ({ ...s, isMinimum: !s.isMinimum }))}
          className={cn(
            "flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors",
            form.isMinimum ? "border-accent/50 bg-accent-soft" : "border-line bg-surface-2",
          )}
        >
          <span className={cn("mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors", form.isMinimum ? "bg-accent" : "bg-surface-3")}>
            <span className={cn("size-4 rounded-full bg-white shadow transition-transform", form.isMinimum && "translate-x-4")} />
          </span>
          <span>
            <span className="block text-[13.5px] font-medium text-ink">{t.today.plan.minimum}</span>
            <span className="block text-[12.5px] text-ink-2">{t.today.plan.minimumHint}</span>
          </span>
        </button>
        <Field label={t.finance.tx.note} optional>
          <Textarea rows={2} value={form.note} onChange={(e) => setForm((s) => ({ ...s, note: e.target.value }))} />
        </Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
