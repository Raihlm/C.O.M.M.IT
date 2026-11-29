import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** DOSS-style header: mono index + label, then a large title. */
export function PageHeader({
  index,
  label,
  title,
  actions,
  className,
  children,
}: {
  index: string;
  label: string;
  title: ReactNode;
  actions?: ReactNode;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <header className={cn("mb-6 flex flex-col gap-4 sm:mb-8 md:flex-row md:items-end md:justify-between", className)}>
      <div className="min-w-0">
        <div className="micro flex items-center gap-2.5 text-ink-3">
          <span className="text-accent-text">{index}</span>
          <span className="h-px w-6 bg-line-strong" />
          <span>{label}</span>
        </div>
        <h1 className="mt-3 text-balance text-[clamp(1.7rem,3.2vw,2.5rem)] font-medium leading-[1.08] tracking-[-0.03em] text-ink">
          {title}
        </h1>
        {children}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
