import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { addDays, differenceInCalendarDays, format, formatDistanceToNowStrict, parse } from "date-fns";
import { enUS, id as idLocale } from "date-fns/locale";
import type { Locale } from "./types";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/* ───────────── ids ───────────── */
const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
export function newId(len = 20): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return out;
}

/* ───────────── dates (local calendar keys) ───────────── */
export const dfLocale = (l: Locale) => (l === "id" ? idLocale : enUS);
export const dateKey = (d: Date) => format(d, "yyyy-MM-dd");
export const todayKey = () => dateKey(new Date());
export const parseKey = (k: string) => parse(k, "yyyy-MM-dd", new Date());
export const addDaysKey = (k: string, n: number) => dateKey(addDays(parseKey(k), n));
export const daysBetweenKeys = (a: string, b: string) => differenceInCalendarDays(parseKey(b), parseKey(a));

export function formatDay(k: string, locale: Locale, pattern = "EEE, d MMM") {
  return format(parseKey(k), pattern, { locale: dfLocale(locale) });
}

export function formatDate(ms: number, locale: Locale, pattern = "d MMM yyyy") {
  return format(new Date(ms), pattern, { locale: dfLocale(locale) });
}

export function relativeTime(ms: number, locale: Locale) {
  return formatDistanceToNowStrict(new Date(ms), { addSuffix: true, locale: dfLocale(locale) });
}

export function greetingKey(h = new Date().getHours()): "morning" | "afternoon" | "evening" | "night" {
  if (h < 4) return "night";
  if (h < 11) return "morning";
  if (h < 15) return "afternoon";
  if (h < 19) return "evening";
  return "night";
}

/* ───────────── money ───────────── */
const nfCache = new Map<string, Intl.NumberFormat>();
function nf(locale: Locale, opts: Intl.NumberFormatOptions) {
  const key = locale + JSON.stringify(opts);
  let f = nfCache.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale === "id" ? "id-ID" : "en-US", opts);
    nfCache.set(key, f);
  }
  return f;
}

/** "Rp 1.250.000" or compact "Rp 1,3 jt" / "Rp 1.3M". */
export function formatIDR(n: number, locale: Locale, opts: { compact?: boolean; sign?: boolean } = {}) {
  const abs = Math.abs(Math.round(n));
  const body = opts.compact && abs >= 10_000
    ? nf(locale, { notation: "compact", maximumFractionDigits: abs >= 1e9 ? 2 : 1 }).format(abs)
    : nf(locale, { maximumFractionDigits: 0 }).format(abs);
  const sign = n < 0 ? "−" : opts.sign && n > 0 ? "+" : "";
  return `${sign}Rp ${body}`;
}

export function formatNumber(n: number, locale: Locale, maxFrac = 0) {
  return nf(locale, { maximumFractionDigits: maxFrac }).format(n);
}

/**
 * Parses human amounts: "75000", "75.000", "62rb", "62k", "1,5jt", "2.5m", "5M".
 * In Indonesian "m"/"M" means miliar (1e9); in English "m" means million.
 */
export function parseAmount(input: string, locale: Locale): number | null {
  const s = input.toLowerCase().replace(/rp|idr|\s/g, "");
  if (!s) return null;
  const m = s.match(/^(-?[\d.,]+)([a-z]*)$/);
  if (!m) return null;
  const [, numRaw, suffix] = m;
  const mult: Record<string, number> = {
    "": 1, k: 1e3, rb: 1e3, ribu: 1e3,
    jt: 1e6, juta: 1e6, mio: 1e6, mn: 1e6,
    miliar: 1e9, milyar: 1e9, b: 1e9, bn: 1e9, t: 1e12, triliun: 1e12,
    m: locale === "id" ? 1e9 : 1e6,
  };
  if (!(suffix in mult)) return null;
  let n: number;
  if (suffix) n = parseFloat(numRaw.replace(",", "."));
  else n = parseFloat(numRaw.replace(/[.,]/g, ""));
  if (!Number.isFinite(n)) return null;
  return Math.round(n * mult[suffix]);
}

/* ───────────── misc ───────────── */
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
export const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

export function fmt(template: string, vars: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

export function groupBy<T, K extends string>(xs: T[], key: (x: T) => K): Record<K, T[]> {
  const out = {} as Record<K, T[]>;
  for (const x of xs) (out[key(x)] ??= []).push(x);
  return out;
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "U";
}

export function downloadJSON(filename: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
