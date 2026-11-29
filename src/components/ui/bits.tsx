"use client";

import { Check } from "lucide-react";
import { motion } from "motion/react";
import { useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ───────────── Segmented control ───────────── */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "md",
  ariaLabel,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode; icon?: ReactNode }[];
  className?: string;
  size?: "sm" | "md";
  ariaLabel?: string;
}) {
  const layoutId = useId();
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn("inline-flex items-center gap-0.5 rounded-full border border-line bg-surface-2 p-1", className)}
    >
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "relative inline-flex items-center gap-1.5 rounded-full font-medium transition-colors duration-200",
              size === "sm" ? "h-7 px-3 text-[12px]" : "h-8 px-3.5 text-[13px]",
              active ? "text-ink" : "text-ink-3 hover:text-ink-2",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-full border border-line-strong bg-surface shadow-sm"
                transition={{ type: "spring", stiffness: 500, damping: 38 }}
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {o.icon}
              {o.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────────── Chip ───────────── */
export function Chip({
  children,
  tone = "default",
  className,
  icon,
}: {
  children: ReactNode;
  tone?: "default" | "accent" | "good" | "warn" | "bad" | "outline";
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-full px-2.5 text-[11.5px] font-medium",
        tone === "default" && "bg-surface-3 text-ink-2",
        tone === "accent" && "bg-accent-soft text-accent-text",
        tone === "good" && "bg-good/12 text-good",
        tone === "warn" && "bg-warn/14 text-warn",
        tone === "bad" && "bg-bad/12 text-bad",
        tone === "outline" && "border border-line-strong text-ink-2",
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

/* ───────────── Meter: one ratio against a limit ───────────── */
export function Meter({
  value,
  max,
  className,
  tone = "accent",
  label,
  thin,
}: {
  value: number;
  max: number;
  className?: string;
  tone?: "accent" | "good" | "warn" | "bad" | "auto";
  label?: string;
  thin?: boolean;
}) {
  const ratio = max > 0 ? value / max : 0;
  const pct = Math.max(0, Math.min(1, ratio)) * 100;
  const resolved = tone === "auto" ? (ratio > 1 ? "bad" : ratio > 0.85 ? "warn" : "accent") : tone;
  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
      className={cn("relative w-full overflow-hidden rounded-full bg-track", thin ? "h-1.5" : "h-2", className)}
    >
      <motion.div
        className={cn(
          "absolute inset-y-0 left-0 rounded-full",
          resolved === "accent" && "bg-accent",
          resolved === "good" && "bg-good",
          resolved === "warn" && "bg-warn",
          resolved === "bad" && "bg-bad",
        )}
        initial={false}
        animate={{ width: `${pct}%` }}
        transition={{ type: "spring", stiffness: 120, damping: 24 }}
      />
    </div>
  );
}

/* ───────────── Round task checkbox ───────────── */
export function CheckCircle({
  checked,
  onChange,
  label,
  minimum,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  minimum?: boolean;
}) {
  return (
    <button
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative grid size-[22px] shrink-0 place-items-center rounded-full border-[1.5px] transition-all duration-200",
        checked
          ? "border-accent bg-accent text-accent-ink"
          : minimum
            ? "border-accent/70 hover:bg-accent-soft"
            : "border-line-strong hover:border-ink-3",
      )}
    >
      <motion.span initial={false} animate={{ scale: checked ? 1 : 0.4, opacity: checked ? 1 : 0 }}>
        <Check className="size-3.5" strokeWidth={3} />
      </motion.span>
    </button>
  );
}

/* ───────────── Stat tile ───────────── */
export function Stat({
  label,
  value,
  sub,
  className,
  emphasis,
}: {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  className?: string;
  emphasis?: boolean;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1", className)}>
      <span className="text-[12.5px] text-ink-2">{label}</span>
      <span
        className={cn(
          "truncate font-semibold tracking-tight text-ink",
          emphasis ? "text-[34px] leading-none sm:text-[40px]" : "text-[22px] leading-tight",
        )}
      >
        {value}
      </span>
      {sub && <span className="text-[12px] leading-snug text-ink-3">{sub}</span>}
    </div>
  );
}

/* ───────────── Empty state ───────────── */
export function Empty({ icon, children, action }: { icon?: ReactNode; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line-strong px-6 py-8 text-center">
      {icon && <div className="grid size-10 place-items-center rounded-full bg-surface-2 text-ink-3">{icon}</div>}
      <p className="max-w-xs text-[13px] leading-relaxed text-ink-2">{children}</p>
      {action}
    </div>
  );
}

/* ───────────── 1–5 scale picker (energy, mood) ───────────── */
export function ScalePicker({
  value,
  onChange,
  labels,
  ariaLabel,
}: {
  value: number | undefined;
  onChange: (v: number) => void;
  labels: string[];
  ariaLabel: string;
}) {
  return (
    <div role="radiogroup" aria-label={ariaLabel} className="grid grid-cols-5 gap-1.5">
      {labels.map((l, i) => {
        const v = i + 1;
        const active = value === v;
        return (
          <button
            key={l}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(v)}
            className={cn(
              "flex flex-col items-center gap-1 rounded-xl border px-1 py-2 text-[11px] transition-colors",
              active
                ? "border-accent/60 bg-accent-soft text-ink"
                : "border-line bg-surface-2 text-ink-3 hover:border-line-strong hover:text-ink-2",
            )}
          >
            <span className="flex items-end gap-[2px]" aria-hidden>
              {[1, 2, 3, 4, 5].map((b) => (
                <span
                  key={b}
                  className={cn("w-[3px] rounded-full", b <= v ? (active ? "bg-accent" : "bg-ink-3") : "bg-track")}
                  style={{ height: 4 + b * 2.5 }}
                />
              ))}
            </span>
            <span className="truncate">{l}</span>
          </button>
        );
      })}
    </div>
  );
}

/* ───────────── Skeleton line ───────────── */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn("relative overflow-hidden rounded-lg bg-surface-2", className)}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/[0.04] to-transparent" />
    </div>
  );
}
