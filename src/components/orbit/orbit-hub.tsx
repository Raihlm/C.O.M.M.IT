"use client";

import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Cube3D } from "@/components/brand/cube";
import { cn } from "@/lib/utils";

export interface OrbitNode {
  id: string;
  label: string;
  sub?: string;
  icon: ReactNode;
  alert?: boolean;
}

const VB = 600;
const C = VB / 2;
const RX = 232;
const RY = 88;
const ORBITS = [-30, 30, 90]; // tilt of each ellipse, degrees
// Six slots, clockwise from the top: [orbit, parametric angle]. They land on a perfect hexagon.
const SLOTS: [number, number][] = [
  [2, Math.PI],
  [0, 0],
  [1, 0],
  [2, 0],
  [0, Math.PI],
  [1, Math.PI],
];
const DURATIONS = [17, 23, 29];

function slotPoint(i: number) {
  const [orbit, t] = SLOTS[i % SLOTS.length];
  const phi = (ORBITS[orbit] * Math.PI) / 180;
  const x = RX * Math.cos(t);
  const y = RY * Math.sin(t);
  return { x: C + x * Math.cos(phi) - y * Math.sin(phi), y: C + x * Math.sin(phi) + y * Math.cos(phi), orbit };
}

const ellipsePath = `M ${-RX} 0 a ${RX} ${RY} 0 1 0 ${2 * RX} 0 a ${RX} ${RY} 0 1 0 ${-2 * RX} 0`;

/** Atom-style hub: a 3D core with up to six modules orbiting on three tilted ellipses. */
export function OrbitHub({
  nodes,
  selected,
  onSelect,
  onCenterClick,
  centerLabel,
  centerActive,
  className,
  cubeSize = 104,
  compact,
}: {
  nodes: OrbitNode[];
  selected?: string | null;
  onSelect?: (id: string) => void;
  onCenterClick?: () => void;
  centerLabel?: ReactNode;
  centerActive?: boolean;
  className?: string;
  cubeSize?: number;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();
  const [hovered, setHovered] = useState<string | null>(null);
  // Scale the core with the stage so it never crowds the labels on small screens.
  const rootRef = useRef<HTMLDivElement>(null);
  const [stageW, setStageW] = useState(0);
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setStageW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const cube = stageW ? Math.round(Math.min(cubeSize, Math.max(46, stageW * 0.16))) : cubeSize;
  const small = stageW > 0 && stageW < 380;
  const focusId = hovered ?? selected ?? null;
  const focusOrbit = focusId ? slotPoint(nodes.findIndex((n) => n.id === focusId)).orbit : null;

  // Subtle pointer parallax for depth.
  const px = useMotionValue(0);
  const py = useMotionValue(0);
  const sx = useSpring(px, { stiffness: 60, damping: 18 });
  const sy = useSpring(py, { stiffness: 60, damping: 18 });
  const rotY = useTransform(sx, (v) => v * 9);
  const rotX = useTransform(sy, (v) => v * -7);

  return (
    <div
      ref={rootRef}
      className={cn("relative mx-auto aspect-square w-full max-w-[640px] select-none", className)}
      style={{ perspective: 1400 }}
      onPointerMove={(e) => {
        if (reduce) return;
        const r = e.currentTarget.getBoundingClientRect();
        px.set((e.clientX - r.left) / r.width - 0.5);
        py.set((e.clientY - r.top) / r.height - 0.5);
      }}
      onPointerLeave={() => {
        px.set(0);
        py.set(0);
      }}
    >
      <motion.div className="absolute inset-0" style={{ rotateX: rotX, rotateY: rotY, transformStyle: "preserve-3d" }}>
        <svg viewBox={`0 0 ${VB} ${VB}`} className="absolute inset-0 size-full overflow-visible" aria-hidden>
          <line x1={C} y1={C - RX - 30} x2={C} y2={C + RX + 30} stroke="currentColor" className="text-ink/10" strokeDasharray="3 6" />
          {ORBITS.map((deg, i) => {
            const active = focusOrbit === i;
            return (
              <g key={deg} transform={`translate(${C} ${C}) rotate(${deg})`}>
                <motion.path
                  d={ellipsePath}
                  fill="none"
                  stroke={active ? "var(--accent)" : "currentColor"}
                  className={active ? "" : "text-ink/25"}
                  strokeWidth={active ? 1.6 : 1}
                  initial={reduce ? false : { pathLength: 0, opacity: 0 }}
                  whileInView={{ pathLength: 1, opacity: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.6, delay: 0.15 * i, ease: [0.16, 1, 0.3, 1] }}
                />
                {!reduce && (
                  <g>
                    <circle r={7.5} fill="var(--surface-2)" stroke={active ? "var(--accent)" : "currentColor"} className={active ? "" : "text-ink/45"} strokeWidth={1.2} />
                    <path d="M -7.5 0 Q 0 3.2 7.5 0" fill="none" stroke="currentColor" className="text-ink/40" strokeWidth={0.9} />
                    <circle r={1.8} fill="var(--accent)" />
                    <animateMotion dur={`${DURATIONS[i]}s`} repeatCount="indefinite" path={ellipsePath} begin={`${-i * 4}s`} />
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* core */}
        <button
          type="button"
          onClick={onCenterClick}
          disabled={!onCenterClick}
          aria-label="Overview"
          aria-pressed={centerActive}
          className="group absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-3 rounded-3xl p-2 outline-none disabled:cursor-default"
        >
          <span className="transition-transform duration-500 group-hover:scale-105">
            <Cube3D size={cube} spinning={!reduce} intensity={centerActive ? 1.3 : 1} />
          </span>
        </button>
        {centerLabel && (
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 text-center" style={{ marginTop: cube * 0.82 + 10 }}>
            {centerLabel}
          </div>
        )}

        {/* module pills */}
        {nodes.slice(0, 6).map((n, i) => {
          const p = slotPoint(i);
          const isSel = selected === n.id;
          const isHot = hovered === n.id;
          return (
            <motion.button
              key={n.id}
              type="button"
              aria-pressed={isSel}
              onClick={() => onSelect?.(n.id)}
              onPointerEnter={() => setHovered(n.id)}
              onPointerLeave={() => setHovered(null)}
              onFocus={() => setHovered(n.id)}
              onBlur={() => setHovered(null)}
              initial={reduce ? false : { opacity: 0, scale: 0.85 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ delay: 0.5 + i * 0.14, type: "spring", stiffness: 260, damping: 22 }}
              className="absolute z-10 -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${(p.x / VB) * 100}%`, top: `${(p.y / VB) * 100}%` }}
            >
              <span
                className={cn(
                  "flex items-center gap-2 rounded-full border py-1 pl-1 backdrop-blur-md transition-all duration-300",
                  compact || small ? "pr-2.5" : "pr-3.5",
                  isSel
                    ? "border-accent/70 bg-surface-2 bg-[linear-gradient(var(--accent-soft),var(--accent-soft))] text-ink shadow-[0_0_0_4px_var(--accent-soft),0_12px_40px_-12px_var(--accent-glow)]"
                    : isHot
                      ? "border-line-strong bg-surface-2/95 text-ink"
                      : "border-line bg-surface-2/80 text-ink-2",
                )}
              >
                <span
                  className={cn(
                    "relative grid shrink-0 place-items-center rounded-full transition-colors",
                    compact || small ? "size-6" : "size-7",
                    isSel ? "bg-accent text-accent-ink" : "bg-surface-3 text-ink-2",
                  )}
                >
                  {n.icon}
                  {n.alert && !isSel && <span className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-accent ring-2 ring-surface-2" />}
                </span>
                <span className="flex flex-col items-start text-left leading-tight">
                  <span className={cn("font-medium", compact || small ? "text-[12px]" : "text-[13px]")}>{n.label}</span>
                  {n.sub && !compact && <span className={cn("text-ink-3 tabular", small ? "text-[10px]" : "text-[11px]")}>{n.sub}</span>}
                </span>
              </span>
            </motion.button>
          );
        })}
      </motion.div>
    </div>
  );
}
