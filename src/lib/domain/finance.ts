import { differenceInCalendarMonths } from "date-fns";
import type { Account, AccountType, Goal, Transaction, TxType } from "../types";
import { addDaysKey, parseKey } from "../utils";

/* ───────────── categories ───────────── */
export const EXPENSE_CATEGORIES = [
  "food",
  "coffee",
  "transport",
  "shopping",
  "bills",
  "subscriptions",
  "entertainment",
  "health",
  "education",
  "family",
  "debt",
  "other",
] as const;
export const INCOME_CATEGORIES = ["salary", "freelance", "bonus", "investment", "gift", "other"] as const;
export const TRANSFER_CATEGORIES = ["transfer", "invest", "debt"] as const;

export function categoriesFor(type: TxType): readonly string[] {
  return type === "expense" ? EXPENSE_CATEGORIES : type === "income" ? INCOME_CATEGORIES : TRANSFER_CATEGORIES;
}

export const ACCOUNT_TYPES: AccountType[] = ["bank", "cash", "ewallet", "crypto", "investment", "debt"];

/* ───────────── balances ───────────── */
/** Balance from the opening amount and every recorded flow. Debts are negative. */
export function recordedBalances(accounts: Account[], txs: Transaction[]) {
  const m = new Map<string, number>();
  for (const a of accounts) m.set(a.id, a.openingBalance || 0);
  for (const t of txs) {
    const amt = Math.abs(t.amount || 0);
    if (t.type === "income" && t.accountId && m.has(t.accountId)) m.set(t.accountId, m.get(t.accountId)! + amt);
    if (t.type === "expense" && t.accountId && m.has(t.accountId)) m.set(t.accountId, m.get(t.accountId)! - amt);
    if (t.type === "transfer") {
      if (t.accountId && m.has(t.accountId)) m.set(t.accountId, m.get(t.accountId)! - amt);
      if (t.toAccountId && m.has(t.toAccountId)) m.set(t.toAccountId, m.get(t.toAccountId)! + amt);
    }
  }
  return m;
}

export type Prices = Record<string, number>; // SYMBOL → IDR

/** Market value: crypto accounts with holdings and known prices are marked to market. */
export function accountValue(a: Account, recorded: number, prices: Prices | null) {
  if (a.type === "crypto" && a.holdings?.length && prices) {
    let v = 0;
    for (const h of a.holdings) {
      const p = prices[h.symbol.toUpperCase()];
      if (p == null) return recorded;
      v += h.qty * p;
    }
    return v;
  }
  return recorded;
}

export function portfolio(accounts: Account[], txs: Transaction[], prices: Prices | null) {
  const rec = recordedBalances(accounts, txs);
  const rows = accounts
    .filter((a) => !a.archived)
    .map((a) => {
      const recorded = rec.get(a.id) ?? 0;
      const value = accountValue(a, recorded, prices);
      return { account: a, recorded, value, live: value !== recorded };
    });
  const assets = rows.filter((r) => r.account.type !== "debt").reduce((s, r) => s + Math.max(0, r.value), 0);
  const debts = rows.filter((r) => r.account.type === "debt").reduce((s, r) => s + Math.min(0, r.value), 0);
  return { rows, assets, debts, netWorth: assets + debts };
}

/* ───────────── flows ───────────── */
export function monthKey(dayKey: string) {
  return dayKey.slice(0, 7);
}

export function monthTotals(txs: Transaction[], month: string) {
  let income = 0;
  let expense = 0;
  for (const t of txs) {
    if (!t.date.startsWith(month)) continue;
    if (t.type === "income") income += t.amount;
    if (t.type === "expense") expense += t.amount;
  }
  return { income, expense, net: income - expense };
}

export function spendOn(txs: Transaction[], day: string) {
  return txs.filter((t) => t.type === "expense" && t.date === day).reduce((s, t) => s + t.amount, 0);
}

export function dailySpend(txs: Transaction[], today: string, days = 30) {
  const out: { key: string; amount: number }[] = [];
  const by = new Map<string, number>();
  for (const t of txs) if (t.type === "expense") by.set(t.date, (by.get(t.date) ?? 0) + t.amount);
  for (let i = days - 1; i >= 0; i--) {
    const key = addDaysKey(today, -i);
    out.push({ key, amount: by.get(key) ?? 0 });
  }
  return out;
}

export function spendByCategory(txs: Transaction[], month: string) {
  const by = new Map<string, { amount: number; count: number }>();
  for (const t of txs) {
    if (t.type !== "expense" || !t.date.startsWith(month)) continue;
    const cur = by.get(t.category) ?? { amount: 0, count: 0 };
    cur.amount += t.amount;
    cur.count += 1;
    by.set(t.category, cur);
  }
  return [...by.entries()].map(([category, v]) => ({ category, ...v })).sort((a, b) => b.amount - a.amount);
}

/* ───────────── goals ───────────── */
export function goalProgress(goal: Goal, ctx: { netWorth: number; balances: Map<string, number>; accounts: Account[]; today: string }) {
  const now = parseKey(ctx.today);
  const deadline = goal.deadline ? parseKey(goal.deadline) : null;
  const monthsLeft = deadline ? Math.max(0, differenceInCalendarMonths(deadline, now)) : null;
  let current = 0;
  let target = goal.target;
  let remaining = 0;

  if (goal.kind === "networth") {
    current = ctx.netWorth;
    remaining = Math.max(0, target - current);
  } else if (goal.kind === "debt") {
    const acc = ctx.accounts.find((a) => a.id === goal.accountId);
    const owed = acc ? Math.max(0, -(ctx.balances.get(acc.id) ?? 0)) : Math.max(0, target - (goal.current ?? 0));
    target = acc?.originalDebt || goal.target;
    current = Math.max(0, target - owed);
    remaining = owed;
  } else {
    current = goal.current ?? 0;
    remaining = Math.max(0, target - current);
  }

  const pct = target > 0 ? Math.max(0, Math.min(1, current / target)) : 0;
  const perMonth = monthsLeft && monthsLeft > 0 ? remaining / monthsLeft : remaining;
  return {
    current,
    target,
    remaining,
    pct,
    monthsLeft,
    perMonth,
    reached: remaining <= 0,
    overdue: !!deadline && deadline < now && remaining > 0,
  };
}

/* ───────────── live crypto prices (CoinGecko, IDR) ───────────── */
export const COINGECKO_IDS: Record<string, string> = {
  BTC: "bitcoin",
  ETH: "ethereum",
  USDT: "tether",
  USDC: "usd-coin",
  BNB: "binancecoin",
  SOL: "solana",
  XRP: "ripple",
  ADA: "cardano",
  DOGE: "dogecoin",
  TON: "the-open-network",
  TRX: "tron",
  AVAX: "avalanche-2",
  DOT: "polkadot",
  LINK: "chainlink",
  LTC: "litecoin",
  POL: "polygon-ecosystem-token",
  SHIB: "shiba-inu",
  PEPE: "pepe",
};

let priceCache: { at: number; key: string; prices: Prices } | null = null;

export async function fetchPrices(symbols: string[]): Promise<Prices> {
  const syms = [...new Set(symbols.map((s) => s.toUpperCase()))].filter((s) => COINGECKO_IDS[s]).sort();
  if (!syms.length) return {};
  const key = syms.join(",");
  if (priceCache && priceCache.key === key && Date.now() - priceCache.at < 60_000) return priceCache.prices;
  const ids = syms.map((s) => COINGECKO_IDS[s]).join(",");
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=idr`);
  if (!res.ok) throw new Error(`price API ${res.status}`);
  const json = (await res.json()) as Record<string, { idr?: number }>;
  const prices: Prices = {};
  for (const s of syms) {
    const p = json[COINGECKO_IDS[s]]?.idr;
    if (typeof p === "number") prices[s] = p;
  }
  priceCache = { at: Date.now(), key, prices };
  return prices;
}
