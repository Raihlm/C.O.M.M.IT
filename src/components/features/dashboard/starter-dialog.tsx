"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { AmountInput, Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { buildStarter, STARTER_DEFAULTS, type StarterOptions } from "@/lib/domain/starter";
import { useI18n } from "@/lib/prefs";
import { useResetOnOpen } from "@/lib/use-form";
import { cn } from "@/lib/utils";

const GROUPS = ["profile", "tracks", "knowledge", "finance", "goals", "today"] as const;

export function StarterDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale } = useI18n();
  const store = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [o, setO] = useResetOnOpen<StarterOptions>(open, () => ({ ...STARTER_DEFAULTS }));
  const set = <K extends keyof StarterOptions>(k: K, v: StarterOptions[K]) => setO((s) => ({ ...s, [k]: v }));

  const apply = async () => {
    setBusy(true);
    try {
      await store.batch(buildStarter(o, locale));
      toast(t.starter.applied, "success");
      onClose();
    } catch {
      /* the store already surfaced the error */
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={t.starter.title}
      description={t.starter.desc}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button variant="primary" onClick={apply} loading={busy}>
            {t.starter.apply}
          </Button>
        </>
      }
    >
      <div className="grid gap-2">
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            role="checkbox"
            aria-checked={o[g]}
            onClick={() => set(g, !o[g])}
            className={cn(
              "flex items-center gap-3 rounded-2xl border px-4 py-3 text-left text-[13.5px] transition-colors",
              o[g] ? "border-accent/50 bg-accent-soft text-ink" : "border-line bg-surface-2 text-ink-2",
            )}
          >
            <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border", o[g] ? "border-accent bg-accent text-accent-ink" : "border-line-strong")}>
              {o[g] && <Check className="size-3.5" strokeWidth={3} />}
            </span>
            {t.starter.groups[g]}
          </button>
        ))}
      </div>

      {(o.finance || o.goals) && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {o.finance && (
            <>
              <Field label={t.starter.fields.bank}>
                <AmountInput value={o.bank} onChange={(v) => set("bank", v ?? 0)} />
              </Field>
              <Field label={t.starter.fields.budget}>
                <AmountInput value={o.budget} onChange={(v) => set("budget", v ?? 0)} />
              </Field>
              <Field label={t.starter.fields.btc}>
                <AmountInput value={o.btc} onChange={(v) => set("btc", v ?? 0)} />
              </Field>
              <Field label={t.starter.fields.usdt}>
                <AmountInput value={o.usdt} onChange={(v) => set("usdt", v ?? 0)} />
              </Field>
              <Field label={t.starter.fields.debt}>
                <AmountInput value={o.debt} onChange={(v) => set("debt", v ?? 0)} />
              </Field>
            </>
          )}
          {o.goals && (
            <>
              <Field label={t.starter.fields.target}>
                <AmountInput value={o.target} onChange={(v) => set("target", v ?? 0)} />
              </Field>
              <Field label={t.starter.fields.years}>
                <Input type="number" min={1} max={30} value={o.years} onChange={(e) => set("years", Math.max(1, Number(e.target.value) || 1))} />
              </Field>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
