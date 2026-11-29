"use client";

import { Plus, Trash2, X } from "lucide-react";
import { useCollection, useStore } from "@/components/providers/data-provider";
import { useToast } from "@/components/providers/toast-provider";
import { Button } from "@/components/ui/button";
import { AmountInput, Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { ACCOUNT_TYPES, COINGECKO_IDS } from "@/lib/domain/finance";
import { useI18n } from "@/lib/prefs";
import type { Account, AccountType, Goal, GoalKind, Holding } from "@/lib/types";
import { useResetOnOpen } from "@/lib/use-form";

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

/* ───────────── Account ───────────── */
export function AccountEditor({ open, onClose, account }: { open: boolean; onClose: () => void; account?: Account | null }) {
  const { t } = useI18n();
  const a = t.finance.accounts;
  const store = useStore();
  const toast = useToast();
  const [form, setForm] = useResetOnOpen(open, () => ({
    name: account?.name ?? "",
    type: account?.type ?? ("bank" as AccountType),
    opening: account ? Math.abs(account.openingBalance) : (null as number | null),
    holdings: (account?.holdings ?? []).map((h) => ({ symbol: h.symbol, qty: String(h.qty) })),
  }));

  const save = () => {
    if (!form.name.trim()) return;
    const amount = form.opening ?? 0;
    const holdings: Holding[] = form.holdings
      .map((h) => ({ symbol: h.symbol.trim().toUpperCase(), qty: Number(h.qty.replace(",", ".")) }))
      .filter((h) => h.symbol && Number.isFinite(h.qty) && h.qty > 0);
    const data: Omit<Account, "id"> = {
      name: form.name.trim(),
      type: form.type,
      openingBalance: form.type === "debt" ? -Math.abs(amount) : amount,
      holdings: form.type === "crypto" ? holdings : undefined,
      originalDebt: form.type === "debt" ? (account?.originalDebt ?? Math.abs(amount)) : undefined,
    };
    if (account) store.update<Account>("accounts", account.id, data);
    else store.add<Account>("accounts", data);
    toast(t.common.saved, "success");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={account ? a.edit : a.add}
      footer={
        <Footer
          canSave={!!form.name.trim()}
          onCancel={onClose}
          onSave={save}
          onDelete={
            account
              ? () => {
                  if (!confirm(t.common.confirmDelete)) return;
                  store.remove("accounts", account.id);
                  onClose();
                }
              : undefined
          }
        />
      }
    >
      <div className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={a.name}>
            <Input autoFocus value={form.name} onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))} />
          </Field>
          <Field label={a.type}>
            <Select value={form.type} onChange={(e) => setForm((s) => ({ ...s, type: e.target.value as AccountType }))}>
              {ACCOUNT_TYPES.map((ty) => (
                <option key={ty} value={ty}>
                  {a.types[ty]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label={form.type === "debt" ? a.originalDebt : a.opening} hint={a.openingHint}>
          <AmountInput value={form.opening} onChange={(v) => setForm((s) => ({ ...s, opening: v }))} />
        </Field>
        {form.type === "crypto" && (
          <Field label={a.holdings} hint={Object.keys(COINGECKO_IDS).join(" · ")}>
            <div className="flex flex-col gap-2">
              {form.holdings.map((h, i) => (
                <div key={i} className="flex gap-2">
                  <Input
                    value={h.symbol}
                    placeholder="BTC"
                    aria-label={a.symbol}
                    className="w-28 uppercase"
                    onChange={(e) => setForm((s) => ({ ...s, holdings: s.holdings.map((x, j) => (j === i ? { ...x, symbol: e.target.value } : x)) }))}
                  />
                  <Input
                    value={h.qty}
                    placeholder="0.0001"
                    inputMode="decimal"
                    aria-label={a.qty}
                    onChange={(e) => setForm((s) => ({ ...s, holdings: s.holdings.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)) }))}
                  />
                  <button
                    type="button"
                    onClick={() => setForm((s) => ({ ...s, holdings: s.holdings.filter((_, j) => j !== i) }))}
                    className="grid size-11 shrink-0 place-items-center rounded-xl text-ink-3 hover:bg-surface-2 hover:text-bad"
                    aria-label={t.common.delete}
                  >
                    <X className="size-4" />
                  </button>
                </div>
              ))}
              <Button
                size="sm"
                variant="secondary"
                className="self-start"
                icon={<Plus className="size-3.5" />}
                onClick={() => setForm((s) => ({ ...s, holdings: [...s.holdings, { symbol: "", qty: "" }] }))}
              >
                {a.addHolding}
              </Button>
            </div>
          </Field>
        )}
      </div>
    </Modal>
  );
}

/* ───────────── Goal ───────────── */
export function GoalEditor({ open, onClose, goal }: { open: boolean; onClose: () => void; goal?: Goal | null }) {
  const { t } = useI18n();
  const g = t.finance.goals;
  const store = useStore();
  const toast = useToast();
  const { data: accounts } = useCollection<Account>("accounts");
  const debts = accounts.filter((x) => x.type === "debt");
  const [form, setForm] = useResetOnOpen(open, () => ({
    title: goal?.title ?? "",
    kind: goal?.kind ?? ("networth" as GoalKind),
    target: goal?.target ?? (null as number | null),
    current: goal?.current ?? (null as number | null),
    deadline: goal?.deadline ?? "",
    accountId: goal?.accountId ?? debts[0]?.id ?? "",
  }));

  const save = () => {
    if (!form.title.trim() || !form.target) return;
    const data: Omit<Goal, "id"> = {
      title: form.title.trim(),
      kind: form.kind,
      target: form.target,
      current: form.kind === "savings" || form.kind === "custom" ? (form.current ?? 0) : undefined,
      deadline: form.deadline || undefined,
      accountId: form.kind === "debt" ? form.accountId || null : null,
    };
    if (goal) store.update<Goal>("goals", goal.id, data);
    else store.add<Goal>("goals", data);
    toast(t.common.saved, "success");
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? g.edit : g.add}
      footer={
        <Footer
          canSave={!!form.title.trim() && !!form.target}
          onCancel={onClose}
          onSave={save}
          onDelete={
            goal
              ? () => {
                  if (!confirm(t.common.confirmDelete)) return;
                  store.remove("goals", goal.id);
                  onClose();
                }
              : undefined
          }
        />
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={g.title} className="sm:col-span-2">
          <Input autoFocus value={form.title} onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))} />
        </Field>
        <Field label={g.kind}>
          <Select value={form.kind} onChange={(e) => setForm((s) => ({ ...s, kind: e.target.value as GoalKind }))}>
            {(["networth", "savings", "debt", "custom"] as GoalKind[]).map((k) => (
              <option key={k} value={k}>
                {g.kinds[k]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={g.deadline}>
          <Input type="date" value={form.deadline} onChange={(e) => setForm((s) => ({ ...s, deadline: e.target.value }))} />
        </Field>
        <Field label={g.target}>
          <AmountInput value={form.target} onChange={(v) => setForm((s) => ({ ...s, target: v }))} />
        </Field>
        {(form.kind === "savings" || form.kind === "custom") && (
          <Field label={g.current}>
            <AmountInput value={form.current} onChange={(v) => setForm((s) => ({ ...s, current: v }))} />
          </Field>
        )}
        {form.kind === "debt" && (
          <Field label={g.linkedDebt}>
            <Select value={form.accountId} onChange={(e) => setForm((s) => ({ ...s, accountId: e.target.value }))}>
              <option value="">—</option>
              {debts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>
    </Modal>
  );
}
