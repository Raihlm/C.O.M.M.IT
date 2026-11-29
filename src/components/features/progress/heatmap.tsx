"use client";

import { useState } from "react";
import { heatmapWeeks } from "@/lib/domain/progress";
import { useI18n } from "@/lib/prefs";
import { cn, fmt, formatDay } from "@/lib/utils";

/** Commit graph: one hue (molten orange), light → dark = fewer → more commits. */
export function Heatmap({
  counts,
  today,
  weeks = 20,
  size = 13,
  gap = 3,
  legend = true,
  className,
}: {
  counts: Map<string, number>;
  today: string;
  weeks?: number;
  size?: number;
  gap?: number;
  legend?: boolean;
  className?: string;
}) {
  const { t, locale } = useI18n();
  const cols = heatmapWeeks(counts, today, weeks);
  const [hover, setHover] = useState<{ key: string; count: number; x: number; y: number } | null>(null);
  const total = cols.flat().reduce((s, c) => s + c.count, 0);
  const recent = cols.flat().filter((c) => !c.future).slice(-14);

  return (
    <div data-heat-root className={cn("relative", className)}>
      <div
        role="img"
        aria-label={`${t.progress.heatmap.title}: ${total}`}
        className="flex w-fit"
        style={{ gap }}
        onMouseLeave={() => setHover(null)}
      >
        {cols.map((col, ci) => (
          <div key={ci} className="flex flex-col" style={{ gap }}>
            {col.map((cell) => (
              <span
                key={cell.key}
                title={cell.future ? undefined : fmt(t.progress.heatmap.tooltip, { n: cell.count, date: formatDay(cell.key, locale, "EEE, d MMM") })}
                onMouseEnter={(e) => {
                  if (cell.future) return;
                  const parent = e.currentTarget.closest("[data-heat-root]")?.getBoundingClientRect();
                  const r = e.currentTarget.getBoundingClientRect();
                  setHover({ key: cell.key, count: cell.count, x: r.left - (parent?.left ?? 0) + r.width / 2, y: r.top - (parent?.top ?? 0) });
                }}
                className={cn("block rounded-[3px] transition-transform duration-150 hover:scale-125", cell.future && "opacity-0")}
                style={{
                  width: size,
                  height: size,
                  background: `var(--heat-${cell.level})`,
                  outline: cell.key === today ? "1.5px solid var(--ink-2)" : undefined,
                  outlineOffset: 1,
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0">
        {hover && (
          <div
            className="absolute z-10 -translate-x-1/2 -translate-y-[calc(100%+8px)] whitespace-nowrap rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[12px] text-ink shadow-lg"
            style={{ left: hover.x, top: hover.y }}
          >
            {fmt(t.progress.heatmap.tooltip, { n: hover.count, date: formatDay(hover.key, locale, "EEE, d MMM") })}
          </div>
        )}
      </div>
      {legend && (
        <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-3">
          <span>{t.progress.heatmap.less}</span>
          {[0, 1, 2, 3, 4].map((l) => (
            <span key={l} className="rounded-[3px]" style={{ width: 11, height: 11, background: `var(--heat-${l})` }} />
          ))}
          <span>{t.progress.heatmap.more}</span>
        </div>
      )}
      <ul className="sr-only">
        {recent.map((c) => (
          <li key={c.key}>{fmt(t.progress.heatmap.tooltip, { n: c.count, date: formatDay(c.key, locale, "EEE, d MMM") })}</li>
        ))}
      </ul>
    </div>
  );
}
