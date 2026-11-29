"use client";

import {
  ArrowUpRight,
  Bot,
  BrainCircuit,
  CalendarCheck,
  Cpu,
  Cloud,
  Route,
  Sparkles,
  Target,
  Wallet,
  Wrench,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { OrbitHub, type OrbitNode } from "@/components/orbit/orbit-hub";
import { ArrowPill } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/card";
import { useI18n } from "@/lib/prefs";
import type { Persona } from "@/lib/types";
import { cn } from "@/lib/utils";
import { FadeUp, RevealText } from "./reveal-text";

const TOTAL = "06";

/* ───────────── 01 · About ───────────── */
export function AboutSection() {
  const { t } = useI18n();
  const a = t.landing.about;
  return (
    <section id="about" className="mx-auto max-w-[1240px] scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32">
      <div className="grid gap-10 md:grid-cols-[240px_1fr]">
        <SectionLabel label={a.label} index={`01—${TOTAL}`} />
        <div>
          <RevealText
            text={a.statement}
            className="max-w-4xl text-[clamp(1.55rem,3.1vw,2.6rem)] font-medium leading-[1.16] tracking-[-0.025em] text-ink"
          />
          <div className="mt-16 grid gap-10 sm:grid-cols-3 sm:gap-8">
            {a.stats.map((s, i) => (
              <FadeUp key={s.label} delay={i * 0.08}>
                <div className="border-t border-line pt-6">
                  <div className="text-[64px] font-normal leading-none tracking-[-0.05em] text-ink sm:text-[76px]">{s.value}</div>
                  <div className="mt-4 text-[15px] font-medium text-ink">{s.label}</div>
                  <p className="mt-1.5 max-w-[16rem] text-[13.5px] leading-relaxed text-ink-2">{s.sub}</p>
                </div>
              </FadeUp>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────── 02 · Modules (orbit) ───────────── */
const MODULE_IDS = ["today", "progress", "knowledge", "finance", "goals", "coach"] as const;
type ModuleId = (typeof MODULE_IDS)[number];
const MODULE_ICONS: Record<ModuleId, React.ReactNode> = {
  today: <CalendarCheck className="size-3.5" />,
  progress: <Route className="size-3.5" />,
  knowledge: <BrainCircuit className="size-3.5" />,
  finance: <Wallet className="size-3.5" />,
  goals: <Target className="size-3.5" />,
  coach: <Bot className="size-3.5" />,
};

export function ModulesSection() {
  const { t } = useI18n();
  const m = t.landing.modules;
  const [selected, setSelected] = useState<ModuleId>("today");
  const [auto, setAuto] = useState(true);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!auto || reduce) return;
    const id = setInterval(() => {
      setSelected((s) => MODULE_IDS[(MODULE_IDS.indexOf(s) + 1) % MODULE_IDS.length]);
    }, 3600);
    return () => clearInterval(id);
  }, [auto, reduce]);

  const nodes: OrbitNode[] = MODULE_IDS.map((id) => ({ id, label: m.items[id].name, icon: MODULE_ICONS[id] }));
  const idx = MODULE_IDS.indexOf(selected);

  return (
    <section id="modules" className="scroll-mt-20 px-2.5 sm:px-3">
      <div className="relative overflow-hidden rounded-[26px] border border-line bg-surface sm:rounded-[30px]">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_30%_55%,var(--accent-soft),transparent_60%)]" />
        <div className="relative mx-auto max-w-[1240px] px-5 py-20 sm:px-8 sm:py-28">
          <div className="grid gap-10 md:grid-cols-[240px_1fr]">
            <SectionLabel label={m.label} index={`02—${TOTAL}`} />
            <FadeUp>
              <h2 className="max-w-3xl text-balance text-[clamp(1.8rem,3.6vw,3rem)] font-medium leading-[1.08] tracking-[-0.03em] text-ink">
                {m.title}
              </h2>
            </FadeUp>
          </div>

          <div className="mt-10 grid items-center gap-8 lg:mt-6 lg:grid-cols-[1.25fr_1fr]">
            <div
              className="px-2 sm:px-8"
              onPointerEnter={() => setAuto(false)}
              onFocus={() => setAuto(false)}
            >
              <OrbitHub
                nodes={nodes}
                selected={selected}
                onSelect={(id) => {
                  setAuto(false);
                  setSelected(id as ModuleId);
                }}
                cubeSize={96}
              />
            </div>
            <div className="relative min-h-[220px]">
              <div className="micro mb-5 flex items-center gap-3 text-ink-3">
                <span className="tabular text-accent-text">{String(idx + 1).padStart(2, "0")}</span>
                <span className="h-px w-10 bg-line-strong" />
                <span>{m.hint}</span>
              </div>
              <AnimatePresence mode="wait">
                <motion.div
                  key={selected}
                  initial={{ opacity: 0, y: 12, filter: "blur(6px)" }}
                  animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                  exit={{ opacity: 0, y: -8, filter: "blur(6px)" }}
                  transition={{ duration: 0.4 }}
                >
                  <h3 className="flex items-center gap-3 text-[32px] font-medium tracking-[-0.03em] text-ink">
                    <span className="grid size-10 place-items-center rounded-full bg-accent text-accent-ink [&_svg]:size-4.5">
                      {MODULE_ICONS[selected]}
                    </span>
                    {m.items[selected].name}
                  </h3>
                  <p className="mt-4 max-w-md text-[16px] leading-relaxed text-ink-2">{m.items[selected].desc}</p>
                </motion.div>
              </AnimatePresence>
              <div className="mt-8 flex gap-1.5" aria-hidden>
                {MODULE_IDS.map((id) => (
                  <span
                    key={id}
                    className={cn("h-1 rounded-full transition-all duration-500", id === selected ? "w-8 bg-accent" : "w-3 bg-line-strong")}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────── 03 · Flow (molten card + accordion) ───────────── */
export function FlowSection() {
  const { t } = useI18n();
  const f = t.landing.flow;
  const [open, setOpen] = useState(0);
  return (
    <section id="flow" className="scroll-mt-20 px-2.5 pt-2.5 sm:px-3 sm:pt-3">
      <div className="relative overflow-hidden rounded-[26px] text-[#fff6ef] sm:rounded-[30px]">
        <div className="absolute inset-0 bg-[radial-gradient(130%_120%_at_0%_0%,#ff9a52_0%,#f0640f_26%,#9a3209_55%,#2b1006_85%,#140804_100%)]" />
        <div className="noise absolute inset-0 opacity-60 mix-blend-overlay" />
        <div className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-[#ffd2a8]/20 blur-3xl" />
        <div className="relative mx-auto grid max-w-[1240px] gap-12 px-5 py-20 sm:px-8 sm:py-24 md:grid-cols-[240px_1fr]">
          <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-0.5">
              <span className="font-serif text-[22px] leading-none">{f.label}</span>
              <span className="font-mono text-[11px] tracking-wider text-[#fff6ef]/60">(03—{TOTAL})</span>
            </div>
            <ArrowPill href="#auth" className="w-fit bg-[#fff6ef] text-[#2b1006]">
              {t.nav.start}
            </ArrowPill>
          </div>
          <div>
            <FadeUp>
              <h2 className="max-w-2xl text-balance text-[clamp(1.8rem,3.4vw,2.8rem)] font-medium leading-[1.1] tracking-[-0.03em]">
                {f.title}
              </h2>
            </FadeUp>
            <div className="mt-7 flex flex-wrap gap-2">
              {f.chips.map((c, i) => (
                <motion.span
                  key={c}
                  initial={{ opacity: 0, y: 8 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.04 }}
                  className="rounded-full bg-white/12 px-3.5 py-1.5 text-[13px] font-medium text-[#fff6ef]/90 ring-1 ring-white/15 backdrop-blur"
                >
                  {c}
                </motion.span>
              ))}
            </div>
            <ul className="mt-10 border-t border-white/20">
              {f.steps.map((s, i) => {
                const isOpen = open === i;
                return (
                  <li key={s.title} className="border-b border-white/20">
                    <button
                      onClick={() => setOpen(isOpen ? -1 : i)}
                      aria-expanded={isOpen}
                      className="group flex w-full items-start gap-5 py-6 text-left"
                    >
                      <span className="mt-2 w-8 shrink-0 font-mono text-[12px] text-[#fff6ef]/60">0{i + 1}</span>
                      <span className="flex-1">
                        <span className={cn("block text-[22px] font-medium tracking-[-0.02em] transition-opacity sm:text-[26px]", isOpen ? "opacity-100" : "opacity-75 group-hover:opacity-100")}>
                          {s.title}
                        </span>
                        <AnimatePresence initial={false}>
                          {isOpen && (
                            <motion.span
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                              className="block overflow-hidden"
                            >
                              <span className="block max-w-xl pt-3 text-[15px] leading-relaxed text-[#fff6ef]/80">{s.desc}</span>
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </span>
                      <span
                        className={cn(
                          "grid size-9 shrink-0 place-items-center rounded-full bg-[#fff6ef] text-[#2b1006] transition-transform duration-300",
                          isOpen ? "rotate-90" : "group-hover:-rotate-12",
                        )}
                      >
                        <ArrowUpRight className="size-4" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────── 04 · Coach personas ───────────── */
const PERSONAS: Persona[] = ["coach", "bestie", "mentor", "analyst"];

export function CoachSection() {
  const { t } = useI18n();
  const c = t.landing.coach;
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-card]");
    const w = card ? card.offsetWidth + 16 : el.clientWidth;
    setActive(Math.round(el.scrollLeft / w));
  };

  return (
    <section id="coach" className="mx-auto max-w-[1240px] scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32">
      <div className="grid gap-10 md:grid-cols-[240px_1fr]">
        <SectionLabel label={c.label} index={`04—${TOTAL}`} />
        <FadeUp>
          <h2 className="max-w-3xl text-balance text-[clamp(1.8rem,3.4vw,2.8rem)] font-medium leading-[1.1] tracking-[-0.03em] text-ink">
            {c.title}
          </h2>
        </FadeUp>
      </div>

      <div
        ref={scroller}
        onScroll={onScroll}
        className="-mx-5 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-4 [scrollbar-width:none] sm:-mx-8 sm:px-8 [&::-webkit-scrollbar]:hidden"
      >
        {/* engine card */}
        <div data-card className="relative flex w-[300px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-[22px] border border-line bg-surface p-6 sm:w-[320px]">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_0%_0%,var(--accent-soft),transparent_70%)]" />
          <div className="relative">
            <div className="flex items-baseline gap-1">
              <span className="text-[52px] font-normal leading-none tracking-[-0.05em] text-ink">2</span>
              <span className="text-[20px] text-ink-3">/ AI</span>
            </div>
            <p className="mt-2 text-[15px] font-medium text-ink">{c.engineTitle}</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">{c.engineDesc}</p>
          </div>
          <div className="relative mt-8 flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span className="grid size-8 place-items-center rounded-full bg-surface-3 text-ink-2"><Cloud className="size-4" /></span>
              <span className="grid size-8 place-items-center rounded-full bg-surface-3 text-ink-2"><Cpu className="size-4" /></span>
              <span className="grid size-8 place-items-center rounded-full bg-accent text-accent-ink"><Wrench className="size-4" /></span>
            </div>
            <p className="text-[12.5px] text-ink-3">{c.engineTools}</p>
          </div>
        </div>

        {PERSONAS.map((p) => (
          <div
            key={p}
            data-card
            className="flex w-[300px] shrink-0 snap-start flex-col justify-between rounded-[22px] border border-line bg-surface-2 p-6 sm:w-[340px]"
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-[15px] font-semibold text-ink">{t.coach.personas[p].name}</span>
                <Sparkles className="size-4 text-accent-text" aria-hidden />
              </div>
              <span className="text-[12.5px] text-ink-3">{c.personas[p].tagline}</span>
              <div className="relative mt-6 rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-3.5 text-[14.5px] leading-relaxed text-ink">
                {c.personas[p].sample}
              </div>
            </div>
            <div className="mt-6 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-surface-3 px-2.5 py-1 text-[11.5px] text-ink-2">C.O.M.M.IT AI</span>
              <span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11.5px] text-accent-text">{t.coach.personas[p].name}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 flex justify-center gap-1.5" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i} className={cn("h-1 rounded-full transition-all duration-500", i === active ? "w-8 bg-ink" : "w-2 bg-line-strong")} />
        ))}
      </div>
    </section>
  );
}

/* ───────────── 05 · CTA with a molten beam ───────────── */
export function CtaSection() {
  const { t } = useI18n();
  const c = t.landing.cta;
  return (
    <section className="px-2.5 sm:px-3">
      <div className="relative isolate overflow-hidden rounded-[26px] bg-[#0a0806] px-5 py-28 text-center text-[#f6f2ec] sm:rounded-[30px] sm:py-36">
        {/* beam */}
        <div className="pointer-events-none absolute inset-x-[-10%] top-[58%] h-24 -translate-y-1/2 -rotate-[4deg]">
          <div className="absolute inset-0 bg-[linear-gradient(90deg,transparent,#ff6a1a_18%,#ffd9b8_50%,#ff6a1a_82%,transparent)] bg-[length:200%_100%] opacity-80 blur-[2px] [animation:beam-flow_6s_linear_infinite]" />
          <div className="absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 bg-[linear-gradient(90deg,transparent,#fff3e6,transparent)] blur-[1px]" />
          <div className="absolute inset-0 bg-[#ff6a1a]/40 blur-3xl" />
        </div>
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_60%,rgba(255,106,26,0.25),transparent_60%)]" />
        <div className="noise pointer-events-none absolute inset-0 opacity-50" />
        <div className="relative mx-auto max-w-3xl">
          <span className="micro text-[#f6f2ec]/55">05—{TOTAL}</span>
          <h2 className="mt-4 text-balance text-[clamp(2.4rem,6vw,4.8rem)] font-medium leading-[0.98] tracking-[-0.045em]">{c.title}</h2>
          <p className="mx-auto mt-5 max-w-lg text-[16px] leading-relaxed text-[#f6f2ec]/70">{c.sub}</p>
          <div className="mt-9 flex justify-center">
            <ArrowPill href="#auth" className="bg-[#f6f2ec] text-[#140c07]">
              {c.button}
            </ArrowPill>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ───────────── footer ───────────── */
export function LandingFooter() {
  const { t } = useI18n();
  return (
    <footer className="mx-auto flex max-w-[1240px] flex-col items-start justify-between gap-4 px-5 pb-10 pt-6 sm:flex-row sm:items-center sm:px-8">
      <Logo />
      <span className="micro text-ink-3">{t.landing.footer}</span>
      <span className="text-[13px] text-ink-3">{t.brand.tagline}</span>
    </footer>
  );
}
