"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useOptionalStore, useProfile } from "@/components/providers/data-provider";
import { useI18n, useTheme } from "@/lib/prefs";
import type { Locale, ThemePref } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Language switch. Persists to the profile when signed in. */
export function LocaleToggle({ className, tone = "app" }: { className?: string; tone?: "app" | "onDark" }) {
  const { locale, setLocale } = useI18n();
  const store = useOptionalStore();
  const { updateProfile } = useProfile();
  const change = (l: Locale) => {
    setLocale(l);
    if (store) updateProfile({ locale: l });
  };
  return (
    <div
      role="radiogroup"
      aria-label="Language"
      className={cn(
        "inline-flex h-9 items-center rounded-full p-1 text-[12px] font-semibold",
        tone === "onDark" ? "bg-white/8 text-[#f3efe9]/60 ring-1 ring-white/10 backdrop-blur" : "bg-surface-2 text-ink-3 ring-1 ring-line",
        className,
      )}
    >
      {(["id", "en"] as Locale[]).map((l) => (
        <button
          key={l}
          role="radio"
          aria-checked={locale === l}
          onClick={() => change(l)}
          className={cn(
            "h-7 rounded-full px-2.5 uppercase tracking-wider transition-colors",
            locale === l
              ? tone === "onDark"
                ? "bg-[#f6f2ec] text-[#140c07]"
                : "bg-surface text-ink shadow-sm ring-1 ring-line-strong"
              : tone === "onDark"
                ? "hover:text-[#f3efe9]"
                : "hover:text-ink-2",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

const ORDER: ThemePref[] = ["dark", "light", "system"];

/** Cycles dark → light → system. */
export function ThemeToggle({ className, tone = "app" }: { className?: string; tone?: "app" | "onDark" }) {
  const { pref, setTheme } = useTheme();
  const { t } = useI18n();
  const store = useOptionalStore();
  const { updateProfile } = useProfile();
  const next = ORDER[(ORDER.indexOf(pref) + 1) % ORDER.length];
  const Icon = pref === "dark" ? Moon : pref === "light" ? Sun : Monitor;
  return (
    <button
      onClick={() => {
        setTheme(next);
        if (store) updateProfile({ theme: next });
      }}
      aria-label={`${t.common.theme[pref]} → ${t.common.theme[next]}`}
      title={t.common.theme[pref]}
      className={cn(
        "grid size-9 place-items-center rounded-full transition-colors",
        tone === "onDark"
          ? "bg-white/8 text-[#f3efe9]/75 ring-1 ring-white/10 backdrop-blur hover:text-[#f3efe9]"
          : "bg-surface-2 text-ink-2 ring-1 ring-line hover:text-ink",
        className,
      )}
    >
      <Icon className="size-4" />
    </button>
  );
}
