"use client";

import { Trash2 } from "lucide-react";
import { useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useI18n } from "@/lib/prefs";
import type { Track, TrackCategory, TrackStatus } from "@/lib/types";
import { useResetOnOpen } from "@/lib/use-form";

const CATS: TrackCategory[] = ["work", "thesis", "study", "health", "personal", "other"];
const STATUSES: TrackStatus[] = ["active", "paused", "done"];

export function TrackEditor({ open, onClose, track }: { open: boolean; onClose: () => void; track?: Track | null }) {
  const { t } = useI18n();
  const f = t.progress.tracks.form;
  const store = useStore();
  const toast = useToast();
  const [form, setForm] = useResetOnOpen(open, () => ({
    name: track?.name ?? "",
    category: track?.category ?? ("work" as TrackCategory),
    status: track?.status ?? ("active" as TrackStatus),
    description: track?.description ?? "",
    goal: track?.goal ?? "",
    doneCriteria: track?.doneCriteria ?? "",
    stage: track?.stage ?? "",
    progress: String(track?.progress ?? 0),
    nextStep: track?.nextStep ?? "",
  }));
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm((s) => ({ ...s, [k]: e.target.value }));

  const save = () => {
    if (!form.name.trim()) return;
    const data: Omit<Track, "id"> = {
      name: form.name.trim(),
      category: form.category,
      status: form.status,
      description: form.description.trim() || undefined,
      goal: form.goal.trim() || undefined,
      doneCriteria: form.doneCriteria.trim() || undefined,
      stage: form.stage.trim() || undefined,
      progress: Math.max(0, Math.min(100, Math.round(Number(form.progress) || 0))),
      nextStep: form.nextStep.trim() || undefined,
    };
    if (track) store.update<Track>("tracks", track.id, data);
    else store.add<Track>("tracks", data);
    toast(t.common.saved, "success");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={track ? t.progress.tracks.edit : t.progress.tracks.new}
      footer={
        <>
          {track && (
            <Button
              variant="danger"
              className="mr-auto"
              icon={<Trash2 className="size-4" />}
              onClick={() => {
                if (!confirm(t.common.confirmDelete)) return;
                store.remove("tracks", track.id);
                onClose();
              }}
            >
              {t.common.delete}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button variant="primary" onClick={save} disabled={!form.name.trim()}>
            {t.common.save}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={f.name} className="sm:col-span-2">
          <Input autoFocus value={form.name} onChange={set("name")} />
        </Field>
        <Field label={f.category}>
          <Select value={form.category} onChange={set("category")}>
            {CATS.map((c) => (
              <option key={c} value={c}>
                {t.progress.tracks.categories[c]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={f.status}>
          <Select value={form.status} onChange={set("status")}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.progress.tracks.status[s]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={f.description} optional className="sm:col-span-2">
          <Textarea rows={2} value={form.description} onChange={set("description")} />
        </Field>
        <Field label={f.goal}>
          <Textarea rows={2} value={form.goal} onChange={set("goal")} />
        </Field>
        <Field label={f.doneCriteria}>
          <Textarea rows={2} value={form.doneCriteria} onChange={set("doneCriteria")} />
        </Field>
        <Field label={f.stage}>
          <Input value={form.stage} onChange={set("stage")} />
        </Field>
        <Field label={f.progress}>
          <Input type="number" min={0} max={100} value={form.progress} onChange={set("progress")} />
        </Field>
        <Field label={f.nextStep} className="sm:col-span-2">
          <Textarea rows={2} value={form.nextStep} onChange={set("nextStep")} />
        </Field>
      </div>
    </Modal>
  );
}
