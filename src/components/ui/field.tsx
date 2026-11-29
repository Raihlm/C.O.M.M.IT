"use client";

import { ChevronDown } from "lucide-react";
import {
  forwardRef,
  useId,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { useI18n } from "@/lib/prefs";
import { cn, formatIDR, formatNumber, parseAmount } from "@/lib/utils";

const control =
  "w-full rounded-xl border border-line bg-surface-2 px-3.5 text-[14px] text-ink placeholder:text-ink-3 transition-[border-color,box-shadow,background-color] duration-200 outline-none hover:border-line-strong focus:border-accent/70 focus:bg-surface focus:shadow-[0_0_0_4px_var(--accent-soft)] disabled:opacity-50";

export function Field({
  label,
  hint,
  error,
  children,
  className,
  htmlFor,
  optional,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
  htmlFor?: string;
  optional?: boolean;
}) {
  const { t } = useI18n();
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && (
        <label htmlFor={htmlFor} className="flex items-baseline gap-1.5 text-[13px] font-medium text-ink-2">
          {label}
          {optional && <span className="text-[11px] font-normal text-ink-3">({t.common.optional})</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-[12px] text-bad">{error}</p>
      ) : hint ? (
        <p className="text-[12px] leading-relaxed text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cn(control, "h-11", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(
  function Textarea({ className, rows = 3, ...rest }, ref) {
    return <textarea ref={ref} rows={rows} className={cn(control, "resize-y py-2.5 leading-relaxed", className)} {...rest} />;
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select(
  { className, children, ...rest },
  ref,
) {
  return (
    <div className="relative">
      <select ref={ref} className={cn(control, "h-11 cursor-pointer appearance-none pr-9", className)} {...rest}>
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
    </div>
  );
});

/** Free-text money input: accepts 25rb, 1,5jt, 75.000 … and previews the parsed value. */
export function AmountInput({
  value,
  onChange,
  id,
  autoFocus,
  placeholder,
  className,
}: {
  value: number | null;
  onChange: (n: number | null) => void;
  id?: string;
  autoFocus?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const { locale } = useI18n();
  const show = (v: number | null) => (v != null ? formatNumber(v, locale) : "");
  const [text, setText] = useState(() => show(value));
  const [lastValue, setLastValue] = useState(value);
  // Keep the text in sync when the value is changed from outside (e.g. form reset).
  if (value !== lastValue) {
    setLastValue(value);
    if (value !== parseAmount(text, locale)) setText(show(value));
  }
  const parsed = parseAmount(text, locale);
  return (
    <div className={cn("relative", className)}>
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[13px] text-ink-3">Rp</span>
      <input
        id={id}
        inputMode="decimal"
        autoComplete="off"
        autoFocus={autoFocus}
        placeholder={placeholder ?? "0"}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const n = parseAmount(e.target.value, locale);
          setLastValue(n);
          onChange(n);
        }}
        className={cn(control, "h-11 pl-10 pr-28 tabular")}
      />
      {parsed != null && text && (parsed >= 1e6 || String(parsed) !== text.replace(/[.,\s]/g, "")) && (
        <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[12px] text-ink-3 tabular">
          {formatIDR(parsed, locale, { compact: parsed >= 1e6 })}
        </span>
      )}
    </div>
  );
}

export function useFieldId() {
  return useId();
}
