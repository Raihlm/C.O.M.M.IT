"use client";

import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/prefs";
import { cn, formatDay, formatIDR } from "@/lib/utils";

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceStep(max: number, ticks = 4) {
  const raw = max / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw || 1));
  const n = raw / pow;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
}

/* ───────────── Daily spend: columns with the over-budget days emphasised ───────────── */
export function DailySpendChart({ data, budget }: { data: { key: string; amount: number }[]; budget: number }) {
  const { t, locale } = useI18n();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const H = 200;
  const TOP = 12;
  const XAXIS = 26;
  const LEFT = 52;
  const RIGHT = 8;
  const max = Math.max(budget, ...data.map((d) => d.amount), 1) * 1.12;
  const step = niceStep(max);
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const plotW = Math.max(0, width - LEFT - RIGHT);
  const slot = data.length ? plotW / data.length : 0;
  const barW = Math.max(2, Math.min(24, slot * 0.62));
  const y = (v: number) => TOP + H - (v / top) * H;
  const labelEvery = Math.max(1, Math.ceil(data.length / Math.max(1, Math.floor(plotW / 56))));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-4 text-[12px] text-ink-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-[var(--series-1)]" /> {t.finance.overview.overBudget}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-[3px] bg-[var(--deemph)]" /> {t.finance.overview.withinBudget}
        </span>
      </div>
      <div ref={ref} className="relative w-full" style={{ height: TOP + H + XAXIS }} onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={TOP + H + XAXIS} role="img" aria-label={t.finance.overview.daily}>
            {ticks.map((v) => (
              <g key={v}>
                <line x1={LEFT} x2={width - RIGHT} y1={y(v)} y2={y(v)} stroke={v === 0 ? "var(--axis)" : "var(--grid)"} strokeWidth={1} shapeRendering="crispEdges" />
                <text x={LEFT - 8} y={y(v)} dy="0.32em" textAnchor="end" className="fill-ink-3 text-[10.5px] tabular">
                  {formatIDR(v, locale, { compact: true }).replace("Rp ", "")}
                </text>
              </g>
            ))}
            {data.map((d, i) => {
              const x = LEFT + i * slot + (slot - barW) / 2;
              const h = TOP + H - y(d.amount);
              const over = d.amount > budget;
              const r = Math.min(4, barW / 2, h);
              const path =
                h <= 0
                  ? ""
                  : `M${x},${TOP + H} L${x},${TOP + H - h + r} Q${x},${TOP + H - h} ${x + r},${TOP + H - h} L${x + barW - r},${TOP + H - h} Q${x + barW},${TOP + H - h} ${x + barW},${TOP + H - h + r} L${x + barW},${TOP + H} Z`;
              return (
                <g key={d.key}>
                  {path && <path d={path} fill={over ? "var(--series-1)" : "var(--deemph)"} opacity={hover == null || hover === i ? 1 : 0.55} />}
                  {i % labelEvery === 0 && (
                    <text x={LEFT + i * slot + slot / 2} y={TOP + H + 17} textAnchor="middle" className="fill-ink-3 text-[10.5px]">
                      {formatDay(d.key, locale, "d MMM")}
                    </text>
                  )}
                  <rect x={LEFT + i * slot} y={TOP} width={slot} height={H} fill="transparent" onMouseEnter={() => setHover(i)} />
                </g>
              );
            })}
            {budget > 0 && (
              <g>
                <line x1={LEFT} x2={width - RIGHT} y1={y(budget)} y2={y(budget)} stroke="var(--ink-2)" strokeWidth={1} shapeRendering="crispEdges" />
                <text x={width - RIGHT} y={y(budget) - 6} textAnchor="end" className="fill-ink-2 text-[11px]" stroke="var(--surface-1)" strokeWidth={4} paintOrder="stroke" strokeLinejoin="round">
                  {t.finance.overview.budgetLine} · {formatIDR(budget, locale, { compact: true })}
                </text>
              </g>
            )}
          </svg>
        )}
        {hover != null && data[hover] && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line-strong bg-surface px-2.5 py-1.5 text-[12px] shadow-lg"
            style={{ left: LEFT + hover * slot + slot / 2, top: Math.max(0, y(data[hover].amount) - 48) }}
          >
            <div className="text-ink-3">{formatDay(data[hover].key, locale, "EEE, d MMM")}</div>
            <div className="font-medium text-ink tabular">{formatIDR(data[hover].amount, locale)}</div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────────── Ranked horizontal bars (one hue) ───────────── */
export function RankedBars({ rows, total }: { rows: { key: string; label: string; amount: number; count?: number }[]; total: number }) {
  const { locale } = useI18n();
  const max = Math.max(1, ...rows.map((r) => r.amount));
  return (
    <ul className="flex flex-col gap-3">
      {rows.map((r) => {
        const pct = total > 0 ? Math.round((r.amount / total) * 100) : 0;
        return (
          <li key={r.key} className="grid grid-cols-[minmax(84px,128px)_1fr] items-center gap-3" title={`${r.label}: ${formatIDR(r.amount, locale)}${r.count ? ` · ${r.count}×` : ""}`}>
            <span className="truncate text-[13px] text-ink-2">{r.label}</span>
            <span className="flex min-w-0 items-center gap-2.5">
              <span className="h-3 rounded-r-[4px] bg-[var(--series-1)]" style={{ width: `${Math.max(1.5, (r.amount / max) * 72)}%` }} />
              <span className="shrink-0 whitespace-nowrap text-[12px] text-ink tabular">
                {formatIDR(r.amount, locale, { compact: true })} <span className="text-ink-3">· {pct}%</span>
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ───────────── Tall segmented bar: one whole split into ≤ 6 parts ───────────── */
const SLOT_VARS = ["--series-1", "--series-2", "--series-3", "--series-4", "--series-5", "--series-6"];

export function AllocationBar({ parts }: { parts: { key: string; label: string; value: number; slot: number }[] }) {
  const { locale } = useI18n();
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (total <= 0) return null;
  return (
    <div>
      <div className="flex h-7 w-full gap-[2px] overflow-hidden" role="img" aria-label={parts.map((p) => `${p.label} ${Math.round((p.value / total) * 100)}%`).join(", ")}>
        {parts.map((p) => {
          const share = p.value / total;
          const pct = Math.round(share * 100);
          return (
            <div
              key={p.key}
              title={`${p.label}: ${formatIDR(p.value, locale)} (${pct}%)`}
              className="flex h-full items-center overflow-visible rounded-[4px] px-2"
              style={{ width: `${share * 100}%`, background: `var(${SLOT_VARS[p.slot % SLOT_VARS.length]})` }}
            >
              {share >= 0.1 && (
                <span className={cn("text-[11.5px] font-semibold tabular", p.slot % SLOT_VARS.length === 3 ? "text-[#0b0b0b]" : "text-white")}>{pct}%</span>
              )}
            </div>
          );
        })}
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-2 text-[12.5px]">
            <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: `var(${SLOT_VARS[p.slot % SLOT_VARS.length]})` }} />
            <span className="min-w-0 flex-1 truncate text-ink-2">{p.label}</span>
            <span className="shrink-0 text-ink tabular">{formatIDR(p.value, locale, { compact: true })}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
