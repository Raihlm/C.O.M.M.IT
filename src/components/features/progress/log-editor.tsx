"use client";

import { Trash2 } from "lucide-react";
import { useCollection, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { ScalePicker, Segmented } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { useI18n } from "@/lib/prefs";
import type { ActivityLog, LogResult, Track } from "@/lib/types";
import { useResetOnOpen } from "@/lib/use-form";
import { todayKey } from "@/lib/utils";
import { COL } from "@/lib/data/collections";

interface FormState {
  title: string;
  trackId: string;
  date: string;
  background: string;
  goal: string;
  successCriteria: string;
  did: string;
  result: LogResult | "";
  obstacles: string;
  wins: string;
  events: string;
  improvements: string;
  nextStep: string;
  minutes: string;
  energy: number | undefined;
  trackStage: string;
  trackProgress: string;
}

export function LogEditor({
  open,
  onClose,
  log,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  log?: ActivityLog | null;
  defaults?: { trackId?: string | null; date?: string; title?: string };
}) {
  const { t } = useI18n();
  const f = t.progress.logForm;
  const store = useStore();
  const toast = useToast();
  const { data: tracks } = useCollection<Track>("tracks");
  const activeTracks = tracks.filter((tr) => tr.status !== "done" || tr.id === log?.trackId);

  const [form, setForm] = useResetOnOpen<FormState>(open, () => {
    const trackId = log?.trackId ?? defaults?.trackId ?? "";
    const track = tracks.find((tr) => tr.id === trackId);
    return {
      title: log?.title ?? defaults?.title ?? "",
      trackId: trackId ?? "",
      date: log?.date ?? defaults?.date ?? todayKey(),
      background: log?.background ?? "",
      goal: log?.goal ?? "",
      successCriteria: log?.successCriteria ?? "",
      did: log?.did ?? "",
      result: log?.result ?? "",
      obstacles: log?.obstacles ?? "",
      wins: log?.wins ?? "",
      events: log?.events ?? "",
      improvements: log?.improvements ?? "",
      nextStep: log?.nextStep ?? "",
      minutes: log?.minutes != null ? String(log.minutes) : "",
      energy: log?.energy,
      trackStage: track?.stage ?? "",
      trackProgress: track ? String(track.progress ?? 0) : "",
    };
  });

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((s) => ({ ...s, [k]: v }));
  const selectedTrack = tracks.find((tr) => tr.id === form.trackId);

  const save = () => {
    if (!form.title.trim()) return;
    const data: Omit<ActivityLog, "id"> = {
      title: form.title.trim(),
      trackId: form.trackId || null,
      date: form.date || todayKey(),
      background: form.background.trim() || undefined,
      goal: form.goal.trim() || undefined,
      successCriteria: form.successCriteria.trim() || undefined,
      did: form.did.trim() || undefined,
      result: form.result || undefined,
      obstacles: form.obstacles.trim() || undefined,
      wins: form.wins.trim() || undefined,
      events: form.events.trim() || undefined,
      improvements: form.improvements.trim() || undefined,
      nextStep: form.nextStep.trim() || undefined,
      minutes: form.minutes ? Math.max(0, Number(form.minutes)) || undefined : undefined,
      energy: form.energy,
    };
    if (log) store.update<ActivityLog>(COL.logs, log.id, data);
    else store.add<ActivityLog>(COL.logs, data);

    if (selectedTrack) {
      const patch: Partial<Track> = { lastActivityAt: Date.now() };
      if (data.did) patch.lastCheckpoint = data.did;
      if (data.nextStep) patch.nextStep = data.nextStep;
      if (form.trackStage.trim() && form.trackStage.trim() !== (selectedTrack.stage ?? "")) patch.stage = form.trackStage.trim();
      const p = Number(form.trackProgress);
      if (form.trackProgress !== "" && Number.isFinite(p) && p !== selectedTrack.progress) patch.progress = Math.max(0, Math.min(100, Math.round(p)));
      store.update<Track>("tracks", selectedTrack.id, patch);
    }
    toast(t.common.saved, "success");
    onClose();
  };

  const remove = () => {
    if (!log || !confirm(t.common.confirmDelete)) return;
    store.remove(COL.logs, log.id);
    toast(t.common.deleted);
    onClose();
  };

  const section = (title: string) => (
    <div className="micro col-span-full mt-2 flex items-center gap-3 text-ink-3 first:mt-0">
      <span>{title}</span>
      <span className="h-px flex-1 bg-line" />
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={log ? t.progress.logs.edit : t.progress.logs.new}
      footer={
        <>
          {log && (
            <Button variant="danger" onClick={remove} icon={<Trash2 className="size-4" />} className="mr-auto">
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
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label={f.title} className="sm:col-span-2" htmlFor="log-title">
          <Input id="log-title" autoFocus placeholder={f.titlePh} value={form.title} onChange={(e) => set("title", e.target.value)} />
        </Field>
        <Field label={f.track} htmlFor="log-track">
          <Select
            id="log-track"
            value={form.trackId}
            onChange={(e) => {
              const tr = tracks.find((x) => x.id === e.target.value);
              setForm((s) => ({ ...s, trackId: e.target.value, trackStage: tr?.stage ?? "", trackProgress: tr ? String(tr.progress ?? 0) : "" }));
            }}
          >
            <option value="">{f.noTrack}</option>
            {activeTracks.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={f.date} htmlFor="log-date">
          <Input id="log-date" type="date" value={form.date} onChange={(e) => set("date", e.target.value)} />
        </Field>

        {section(f.sections.before)}
        <Field label={f.background} optional className="sm:col-span-2">
          <Textarea rows={2} placeholder={f.backgroundPh} value={form.background} onChange={(e) => set("background", e.target.value)} />
        </Field>
        <Field label={f.goal}>
          <Textarea rows={2} placeholder={f.goalPh} value={form.goal} onChange={(e) => set("goal", e.target.value)} />
        </Field>
        <Field label={f.successCriteria}>
          <Textarea rows={2} placeholder={f.successCriteriaPh} value={form.successCriteria} onChange={(e) => set("successCriteria", e.target.value)} />
        </Field>

        {section(f.sections.after)}
        <Field label={f.did} className="sm:col-span-2">
          <Textarea rows={3} placeholder={f.didPh} value={form.did} onChange={(e) => set("did", e.target.value)} />
        </Field>
        <Field label={f.result} className="sm:col-span-2">
          <Segmented
            value={(form.result || "none") as LogResult | "none"}
            onChange={(v) => set("result", v === "none" ? "" : v)}
            options={[
              { value: "achieved", label: f.results.achieved },
              { value: "partial", label: f.results.partial },
              { value: "missed", label: f.results.missed },
            ]}
            className="flex-wrap"
          />
        </Field>
        <Field label={f.obstacles} optional>
          <Textarea rows={2} value={form.obstacles} onChange={(e) => set("obstacles", e.target.value)} />
        </Field>
        <Field label={f.wins} optional>
          <Textarea rows={2} value={form.wins} onChange={(e) => set("wins", e.target.value)} />
        </Field>
        <Field label={f.events} optional>
          <Textarea rows={2} value={form.events} onChange={(e) => set("events", e.target.value)} />
        </Field>
        <Field label={f.improvements} optional>
          <Textarea rows={2} value={form.improvements} onChange={(e) => set("improvements", e.target.value)} />
        </Field>
        <Field label={f.minutes} optional>
          <Input type="number" min={0} inputMode="numeric" value={form.minutes} onChange={(e) => set("minutes", e.target.value)} />
        </Field>
        <Field label={f.energy} optional>
          <ScalePicker value={form.energy} onChange={(v) => set("energy", v)} labels={t.today.review.energyLabels} ariaLabel={f.energy} />
        </Field>

        {section(f.sections.checkpoint)}
        <Field label={f.nextStep} className="sm:col-span-2">
          <Textarea rows={2} placeholder={f.nextStepPh} value={form.nextStep} onChange={(e) => set("nextStep", e.target.value)} />
        </Field>
        {selectedTrack && (
          <>
            <Field label={f.trackStage} optional>
              <Input value={form.trackStage} onChange={(e) => set("trackStage", e.target.value)} />
            </Field>
            <Field label={f.trackProgress} optional>
              <Input type="number" min={0} max={100} value={form.trackProgress} onChange={(e) => set("trackProgress", e.target.value)} />
            </Field>
          </>
        )}
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
