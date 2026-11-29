import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-[22px] border border-line bg-surface p-5 shadow-card sm:p-6", className)}
      {...rest}
    />
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
  icon,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <div className={cn("mb-4 flex items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight text-ink">
          {icon}
          {title}
        </h2>
        {description && <p className="mt-1 text-[13px] leading-relaxed text-ink-2">{description}</p>}
      </div>
      {action && <div className="flex shrink-0 items-center gap-1">{action}</div>}
    </div>
  );
}

/** Mono uppercase micro label, DOSS-style. */
export function Micro({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn("micro text-ink-3", className)} {...rest} />;
}

/** Bloom-style section label: serif word + mono index. */
export function SectionLabel({ label, index, className }: { label: string; index?: string; className?: string }) {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <span className="font-serif text-[22px] leading-none text-ink">{label}</span>
      {index && <span className="font-mono text-[11px] tracking-wider text-ink-3">({index})</span>}
    </div>
  );
}
