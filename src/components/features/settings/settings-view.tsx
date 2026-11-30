"use client";

import { Download, Monitor, Moon, PlugZap, Sparkles, Sun, Trash2, Upload, X } from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { PageHeader } from "@/components/app/page-header";
import { StarterDialog } from "@/components/features/dashboard/starter-dialog";
import { useAuth } from "@/components/providers/auth-provider";
import { useProfile, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Segmented } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AmountInput, Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { listOllamaModels } from "@/lib/ai/providers";
import { USER_COLLECTIONS } from "@/lib/data/defaults";
import type { BatchOp } from "@/lib/data/store";
import { useI18n, useTheme } from "@/lib/prefs";
import { PERSONAS, type AIProviderId, type BaseDoc, type Locale, type Persona, type ThemePref } from "@/lib/types";
import { downloadJSON, fmt, todayKey } from "@/lib/utils";
import { COL, messagesPath } from "@/lib/data/collections";

function Section({ title, children, desc }: { title: string; children: ReactNode; desc?: string }) {
  return (
    <Card className="grid gap-6 md:grid-cols-[220px_1fr]">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {desc && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">{desc}</p>}
      </div>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </Card>
  );
}

/** Text field that saves on blur. */
function SavedInput({ value, onSave, ...rest }: { value: string; onSave: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const [text, setText] = useState(value);
  const [synced, setSynced] = useState(value);
  if (value !== synced) {
    setSynced(value);
    setText(value);
  }
  return <Input value={text} onChange={(e) => setText(e.target.value)} onBlur={() => text.trim() !== value && onSave(text.trim())} {...rest} />;
}

export function SettingsView() {
  const { t, locale, setLocale } = useI18n();
  const { pref, setTheme } = useTheme();
  const { profile, updateProfile } = useProfile();
  const { user, mode } = useAuth();
  const store = useStore();
  const toast = useToast();
  const s = t.settings;
  const [about, setAbout] = useState(profile.aboutMe);
  const [aboutSynced, setAboutSynced] = useState(profile.aboutMe);
  if (profile.aboutMe !== aboutSynced) {
    setAboutSynced(profile.aboutMe);
    setAbout(profile.aboutMe);
  }
  const [budget, setBudget] = useState<number | null>(profile.dailyBudget);
  const [budgetSynced, setBudgetSynced] = useState(profile.dailyBudget);
  if (profile.dailyBudget !== budgetSynced) {
    setBudgetSynced(profile.dailyBudget);
    setBudget(profile.dailyBudget);
  }
  const [test, setTest] = useState<{ state: "idle" | "busy" | "ok" | "fail"; msg?: string; models?: string[] }>({ state: "idle" });
  const [starter, setStarter] = useState(false);
  const [wipe, setWipe] = useState(false);
  const [wipeText, setWipeText] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const testOllama = async () => {
    setTest({ state: "busy" });
    try {
      const models = await listOllamaModels(profile.ollamaUrl);
      setTest({ state: "ok", models, msg: fmt(s.ai.ok, { n: models.length }) });
    } catch (e) {
      setTest({ state: "fail", msg: fmt(s.ai.fail, { msg: (e as Error).message }) });
    }
  };

  const exportAll = async () => {
    const data: Record<string, BaseDoc[]> = {};
    for (const col of USER_COLLECTIONS) data[col] = await store.list(col);
    const chatMessages: Record<string, BaseDoc[]> = {};
    for (const c of data.chats ?? []) chatMessages[c.id] = await store.list(messagesPath(c.id));
    downloadJSON(`refract-export-${todayKey()}.json`, { app: "REFRACT", version: 1, exportedAt: new Date().toISOString(), data, chatMessages });
    toast(s.data.exported, "success");
  };

  const importAll = async (file: File) => {
    try {
      const json = JSON.parse(await file.text()) as { app?: string; data?: Record<string, BaseDoc[]>; chatMessages?: Record<string, BaseDoc[]> };
      if (json.app !== "REFRACT" || !json.data) throw new Error("bad file");
      const ops: BatchOp[] = [];
      for (const col of USER_COLLECTIONS) {
        for (const d of json.data[col] ?? []) {
          const { id, ...rest } = d;
          if (id) ops.push({ type: "set", path: col, id, data: rest as Record<string, unknown> });
        }
      }
      for (const [chatId, msgs] of Object.entries(json.chatMessages ?? {})) {
        for (const m of msgs) {
          const { id, ...rest } = m;
          if (id) ops.push({ type: "set", path: messagesPath(chatId), id, data: rest as Record<string, unknown> });
        }
      }
      await store.batch(ops);
      toast(fmt(s.data.imported, { n: ops.length }), "success");
    } catch {
      toast(s.data.importError, "error");
    }
  };

  const wipeAll = async () => {
    const ops: BatchOp[] = [];
    for (const col of USER_COLLECTIONS) {
      const docs = await store.list(col);
      for (const d of docs) {
        if (col === COL.meta) continue;
        if (col === COL.chats) for (const m of await store.list(messagesPath(d.id))) ops.push({ type: "delete", path: messagesPath(d.id), id: m.id });
        ops.push({ type: "delete", path: col, id: d.id });
      }
    }
    ops.push({ type: "set", path: COL.meta, id: "profile", data: { onboarded: false, memories: [] }, merge: true });
    await store.batch(ops);
    setWipe(false);
    setWipeText("");
    toast(s.data.wiped, "success");
  };

  return (
    <>
      <PageHeader index="07" label={s.label} title={s.label} />
      <div className="flex flex-col gap-5">
        <Section title={s.sections.profile}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={s.profile.displayName}>
              <SavedInput value={profile.displayName} onSave={(v) => v && updateProfile({ displayName: v })} />
            </Field>
            <Field label={s.profile.username}>
              <Input value={user?.username ? `@${user.username}` : (user?.email ?? "—")} disabled readOnly />
            </Field>
          </div>
          <Field label={s.profile.storage}>
            <p className="text-[13.5px] text-ink-2">{mode === "firebase" ? s.profile.firebase : s.profile.local}</p>
          </Field>
        </Section>

        <Section title={s.sections.appearance}>
          <Field label={t.common.language}>
            <Segmented
              value={locale}
              onChange={(v: Locale) => {
                setLocale(v);
                updateProfile({ locale: v });
              }}
              options={[
                { value: "id", label: "Bahasa Indonesia" },
                { value: "en", label: "English" },
              ]}
              className="self-start"
            />
          </Field>
          <Field label={t.common.themeLabel}>
            <Segmented
              value={pref}
              onChange={(v: ThemePref) => {
                setTheme(v);
                updateProfile({ theme: v });
              }}
              options={[
                { value: "dark", label: t.common.theme.dark, icon: <Moon className="size-3.5" /> },
                { value: "light", label: t.common.theme.light, icon: <Sun className="size-3.5" /> },
                { value: "system", label: t.common.theme.system, icon: <Monitor className="size-3.5" /> },
              ]}
              className="self-start"
            />
          </Field>
        </Section>

        <Section title={s.sections.ai}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={s.ai.provider}>
              <Segmented
                value={profile.aiProvider}
                onChange={(v: AIProviderId) => updateProfile({ aiProvider: v })}
                options={[
                  { value: "gemini", label: t.coach.providers.gemini },
                  { value: "ollama", label: t.coach.providers.ollama },
                ]}
                className="self-start"
              />
            </Field>
            <Field label={s.ai.persona}>
              <Select value={profile.persona} onChange={(e) => updateProfile({ persona: e.target.value as Persona })}>
                {PERSONAS.map((p) => (
                  <option key={p} value={p}>
                    {t.coach.personas[p].name} — {t.coach.personas[p].desc}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={s.ai.geminiModel}>
              <SavedInput value={profile.geminiModel} onSave={(v) => v && updateProfile({ geminiModel: v })} />
            </Field>
            <Field label={s.ai.ollamaModel}>
              <SavedInput value={profile.ollamaModel} onSave={(v) => v && updateProfile({ ollamaModel: v })} list="ollama-models" />
              <datalist id="ollama-models">
                {test.models?.map((m) => <option key={m} value={m} />)}
              </datalist>
            </Field>
            <Field label={s.ai.ollamaUrl} hint={s.ai.ollamaCors} className="sm:col-span-2">
              <div className="flex gap-2">
                <SavedInput value={profile.ollamaUrl} onSave={(v) => v && updateProfile({ ollamaUrl: v })} />
                <Button variant="secondary" className="h-11 shrink-0" onClick={testOllama} loading={test.state === "busy"} icon={<PlugZap className="size-4" />}>
                  {test.state === "busy" ? s.ai.testing : s.ai.test}
                </Button>
              </div>
              {test.msg && <p className={test.state === "ok" ? "text-[12.5px] text-good" : "text-[12.5px] text-bad"}>{test.msg}</p>}
              {test.models && test.models.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {test.models.map((m) => (
                    <button
                      key={m}
                      onClick={() => updateProfile({ ollamaModel: m })}
                      className={m === profile.ollamaModel ? "rounded-full bg-accent-soft px-2.5 py-1 text-[12px] text-accent-text" : "rounded-full bg-surface-3 px-2.5 py-1 text-[12px] text-ink-2 hover:text-ink"}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </Field>
          </div>
          <Field label={s.ai.aboutMe} hint={s.ai.aboutHint}>
            <Textarea rows={6} value={about} onChange={(e) => setAbout(e.target.value)} onBlur={() => about !== profile.aboutMe && updateProfile({ aboutMe: about })} />
          </Field>
          <Field label={s.ai.memories}>
            {profile.memories.length === 0 ? (
              <p className="text-[13px] text-ink-3">{s.ai.noMemories}</p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {profile.memories.map((m) => (
                  <li key={m} className="flex items-start gap-2 rounded-xl bg-surface-2 px-3 py-2 text-[13px] text-ink-2">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-accent-text" />
                    <span className="flex-1">{m}</span>
                    <button onClick={() => updateProfile({ memories: profile.memories.filter((x) => x !== m) })} className="text-ink-3 hover:text-bad" aria-label={t.common.delete}>
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Field>
        </Section>

        <Section title={s.sections.finance}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={s.finance.dailyBudget}>
              <div className="flex gap-2">
                <AmountInput value={budget} onChange={setBudget} className="flex-1" />
                <Button variant="secondary" className="h-11" disabled={!budget || budget === profile.dailyBudget} onClick={() => budget && updateProfile({ dailyBudget: budget })}>
                  {t.common.save}
                </Button>
              </div>
            </Field>
            <Field label={s.finance.currency}>
              <Input value="IDR — Rupiah" disabled readOnly />
            </Field>
            <Field label={s.finance.maxRisk} hint={s.finance.maxRiskHint} className="sm:col-span-2">
              <SavedInput
                type="number"
                min={0}
                max={100}
                inputMode="numeric"
                className="max-w-40"
                value={String(profile.maxRiskPct ?? 20)}
                onSave={(v) => {
                  const pct = Math.round(Number(v));
                  if (Number.isFinite(pct) && pct >= 0 && pct <= 100) updateProfile({ maxRiskPct: pct });
                }}
              />
            </Field>
          </div>
        </Section>

        <Section title={s.sections.data}>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<Download className="size-4" />} onClick={exportAll}>
              {s.data.export}
            </Button>
            <Button variant="secondary" icon={<Upload className="size-4" />} onClick={() => fileRef.current?.click()}>
              {s.data.import}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) importAll(f);
                e.target.value = "";
              }}
            />
            <Button variant="secondary" icon={<Sparkles className="size-4" />} onClick={() => setStarter(true)}>
              {s.data.starter}
            </Button>
            <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={() => setWipe(true)}>
              {s.data.wipe}
            </Button>
          </div>
        </Section>
      </div>

      <StarterDialog open={starter} onClose={() => setStarter(false)} />
      <Modal
        open={wipe}
        onClose={() => setWipe(false)}
        size="sm"
        title={s.data.wipe}
        description={s.data.wipeConfirm}
        footer={
          <>
            <Button variant="ghost" onClick={() => setWipe(false)}>
              {t.common.cancel}
            </Button>
            <Button variant="primary" className="bg-bad text-white hover:bg-bad/90" disabled={wipeText.trim().toUpperCase() !== s.data.wipeWord} onClick={wipeAll}>
              {t.common.delete}
            </Button>
          </>
        }
      >
        <Input autoFocus value={wipeText} onChange={(e) => setWipeText(e.target.value)} placeholder={s.data.wipeWord} />
      </Modal>
    </>
  );
}
