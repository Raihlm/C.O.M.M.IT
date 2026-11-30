"use client";

import { Trash2 } from "lucide-react";
import { useCollection, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Segmented } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { AmountInput, Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { defaultIntent } from "@/lib/audit/input";
import { categoriesFor } from "@/lib/domain/finance";
import { useI18n } from "@/lib/prefs";
import type { Account, Transaction, TxType } from "@/lib/types";
import { useResetOnOpen } from "@/lib/use-form";
import { cn, todayKey } from "@/lib/utils";
import { COL } from "@/lib/data/collections";

export function TxEditor({
  open,
  onClose,
  tx,
  defaults,
}: {
  open: boolean;
  onClose: () => void;
  tx?: Transaction | null;
  defaults?: { type?: TxType; category?: string; accountId?: string };
}) {
  const { t } = useI18n();
  const f = t.finance.tx;
  const store = useStore();
  const toast = useToast();
  const { data: accounts } = useCollection<Account>(COL.accounts);
  const usable = accounts.filter((a) => !a.archived);

  const [form, setForm] = useResetOnOpen(open, () => {
    const type = tx?.type ?? defaults?.type ?? "expense";
    const category = tx?.category ?? defaults?.category ?? categoriesFor(type)[0];
    const fallbackAcc = usable.find((a) => a.type === "bank" || a.type === "cash" || a.type === "ewallet")?.id ?? "";
    return {
      type,
      amount: tx?.amount ?? (null as number | null),
      category,
      intent: tx?.intent ?? defaultIntent(category),
      intentTouched: !!tx?.intent,
      accountId: tx?.accountId ?? defaults?.accountId ?? fallbackAcc,
      toAccountId: tx?.toAccountId ?? "",
      date: tx?.date ?? todayKey(),
      note: tx?.note ?? "",
      error: "" as string,
    };
  });

  const setType = (type: TxType) =>
    setForm((s) => ({ ...s, type, category: categoriesFor(type).includes(s.category) ? s.category : categoriesFor(type)[0] }));

  const save = () => {
    if (!form.amount || form.amount <= 0) {
      setForm((s) => ({ ...s, error: f.invalidAmount }));
      return;
    }
    const data: Omit<Transaction, "id"> = {
      type: form.type,
      amount: Math.round(form.amount),
      category: form.category,
      accountId: form.accountId || null,
      toAccountId: form.type === "transfer" ? form.toAccountId || null : null,
      date: form.date || todayKey(),
      note: form.note.trim() || undefined,
      intent: form.type === "expense" ? form.intent : undefined,
    };
    if (tx) store.update<Transaction>(COL.transactions, tx.id, data);
    else store.add<Transaction>(COL.transactions, data);
    toast(t.common.saved, "success");
    onClose();
  };

  const remove = () => {
    if (!tx || !confirm(t.common.confirmDelete)) return;
    store.remove(COL.transactions, tx.id);
    toast(t.common.deleted);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={tx ? f.edit : f.add}
      footer={
        <>
          {tx && (
            <Button variant="danger" onClick={remove} icon={<Trash2 className="size-4" />} className="mr-auto">
              {t.common.delete}
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button variant="primary" onClick={save}>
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
        <Segmented
          value={form.type}
          onChange={setType}
          options={(["expense", "income", "transfer"] as TxType[]).map((v) => ({ value: v, label: f.types[v] }))}
          className="self-start"
        />
        <Field label={f.amount} hint={f.amountHint} error={form.error || undefined} htmlFor="tx-amount">
          <AmountInput id="tx-amount" autoFocus value={form.amount} onChange={(v) => setForm((s) => ({ ...s, amount: v, error: "" }))} />
        </Field>
        <Field label={f.category}>
          <div className="flex flex-wrap gap-1.5">
            {categoriesFor(form.type).map((c) => (
              <button
                type="button"
                key={c}
                onClick={() => setForm((s) => ({ ...s, category: c, intent: s.intentTouched ? s.intent : defaultIntent(c) }))}
                aria-pressed={form.category === c}
                className={cn(
                  "h-8 rounded-full border px-3 text-[12.5px] transition-colors",
                  form.category === c
                    ? "border-accent/60 bg-accent-soft text-ink"
                    : "border-line bg-surface-2 text-ink-2 hover:border-line-strong",
                )}
              >
                {t.finance.categories[c as keyof typeof t.finance.categories] ?? c}
              </button>
            ))}
          </div>
        </Field>
        {form.type === "expense" && (
          <Field label={t.finance.intent.label}>
            <Segmented
              value={form.intent}
              onChange={(v) => setForm((s) => ({ ...s, intent: v, intentTouched: true }))}
              options={[
                { value: "need", label: t.finance.intent.need },
                { value: "want", label: t.finance.intent.want },
              ]}
              className="self-start"
            />
          </Field>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={form.type === "transfer" ? f.from : f.account} htmlFor="tx-acc">
            <Select id="tx-acc" value={form.accountId} onChange={(e) => setForm((s) => ({ ...s, accountId: e.target.value }))}>
              <option value="">—</option>
              {usable.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          {form.type === "transfer" ? (
            <Field label={f.to} htmlFor="tx-to">
              <Select id="tx-to" value={form.toAccountId} onChange={(e) => setForm((s) => ({ ...s, toAccountId: e.target.value }))}>
                <option value="">—</option>
                {usable
                  .filter((a) => a.id !== form.accountId)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </Select>
            </Field>
          ) : (
            <Field label={f.date} htmlFor="tx-date">
              <Input id="tx-date" type="date" value={form.date} onChange={(e) => setForm((s) => ({ ...s, date: e.target.value }))} />
            </Field>
          )}
        </div>
        {form.type === "transfer" && (
          <Field label={f.date} htmlFor="tx-date2">
            <Input id="tx-date2" type="date" value={form.date} onChange={(e) => setForm((s) => ({ ...s, date: e.target.value }))} />
          </Field>
        )}
        <Field label={f.note} optional htmlFor="tx-note">
          <Input id="tx-note" value={form.note} onChange={(e) => setForm((s) => ({ ...s, note: e.target.value }))} />
        </Field>
        <button type="submit" className="hidden" />
      </form>
    </Modal>
  );
}
