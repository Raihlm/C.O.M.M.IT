"use client";

import { useSyncExternalStore } from "react";
import { en, type Dict } from "./i18n/en";
import { id } from "./i18n/id";
import type { Locale, ThemePref } from "./types";

/* Theme + locale live in localStorage and are applied to <html> before paint by the
 * inline script in app/layout.tsx. These module-level stores keep React in sync. */

export const THEME_KEY = "refract-theme";
export const LOCALE_KEY = "refract-locale";

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function safeGet(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function safeSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const mq = window.matchMedia("(prefers-color-scheme: light)");
  const onMq = () => {
    if (readThemePref() === "system") applyTheme();
    listener();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY) applyTheme();
    if (e.key === LOCALE_KEY) applyLocale();
    if (e.key === THEME_KEY || e.key === LOCALE_KEY) listener();
  };
  mq.addEventListener("change", onMq);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    mq.removeEventListener("change", onMq);
    window.removeEventListener("storage", onStorage);
  };
}

/* ───────────── theme ───────────── */
export type ResolvedTheme = "dark" | "light";

export function readThemePref(): ThemePref {
  const v = safeGet(THEME_KEY);
  return v === "light" || v === "system" ? v : "dark";
}

function resolveTheme(p: ThemePref): ResolvedTheme {
  if (p === "system") return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  return p;
}

function applyTheme() {
  document.documentElement.setAttribute("data-theme", resolveTheme(readThemePref()));
}

export function setThemePref(p: ThemePref) {
  safeSet(THEME_KEY, p);
  applyTheme();
  emit();
}

export function useTheme() {
  const pref = useSyncExternalStore(subscribe, readThemePref, () => "dark" as ThemePref);
  const resolved = useSyncExternalStore(
    subscribe,
    () => resolveTheme(readThemePref()),
    () => "dark" as ResolvedTheme,
  );
  return { pref, resolved, setTheme: setThemePref };
}

/* ───────────── locale ───────────── */
export function readLocale(): Locale {
  return safeGet(LOCALE_KEY) === "en" ? "en" : "id";
}

function applyLocale() {
  document.documentElement.lang = readLocale();
}

export function setLocalePref(l: Locale) {
  safeSet(LOCALE_KEY, l);
  applyLocale();
  emit();
}

export const dictionaries: Record<Locale, Dict> = { en, id };

export function useI18n() {
  const locale = useSyncExternalStore(subscribe, readLocale, () => "id" as Locale);
  return { locale, t: dictionaries[locale], setLocale: setLocalePref };
}
