"use client";

import { ArrowDown, MousePointerClick } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowPill } from "@/components/ui/button";
import { useI18n } from "@/lib/prefs";
import { LandingNav } from "./landing-nav";

const HeroScene = dynamic(() => import("./hero-scene"), { ssr: false, loading: () => null });

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** When each caption is on screen (matches the beam windows in hero-scene.tsx). */
const STEP_WINDOWS: [number, number][] = [
  [0.14, 0.36],
  [0.37, 0.58],
  [0.59, 0.8],
  [0.81, 1.01],
];

function StepCaption({ i, progress, title, desc }: { i: number; progress: MotionValue<number>; title: string; desc: string }) {
  const [a, b] = STEP_WINDOWS[i];
  const last = i === STEP_WINDOWS.length - 1;
  const opacity = useTransform(progress, last ? [a, a + 0.04] : [a, a + 0.04, b - 0.04, b], last ? [0, 1] : [0, 1, 1, 0]);
  const y = useTransform(progress, [a, a + 0.05], [18, 0]);
  return (
    <motion.div style={{ opacity, y }} className="pointer-events-none absolute inset-x-0 bottom-0">
      <div className="micro mb-3 text-[#ffb27a]">
        0{i + 1} / 04
      </div>
      <h3 className="text-[clamp(1.7rem,3.6vw,2.6rem)] font-medium leading-[1.02] tracking-[-0.03em] text-[#f6f2ec]">{title}</h3>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-[#f3efe9]/75">{desc}</p>
    </motion.div>
  );
}

function StoryRail({ progress, labels }: { progress: MotionValue<number>; labels: string[] }) {
  const fill = useTransform(progress, [0.03, 0.84], [0, 1]);
  const opacity = useTransform(progress, [0.08, 0.16], [0, 1]);
  return (
    <motion.div style={{ opacity }} className="pointer-events-none w-full max-w-md">
      <div className="relative h-px w-full bg-white/15">
        <motion.div style={{ scaleX: fill }} className="absolute inset-0 origin-left bg-gradient-to-r from-[#ff8a3d] to-[#a78bfa]" />
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2">
        {labels.map((l, i) => (
          <RailLabel key={l} i={i} label={l} progress={progress} />
        ))}
      </div>
    </motion.div>
  );
}

function RailLabel({ i, label, progress }: { i: number; label: string; progress: MotionValue<number> }) {
  const [a] = STEP_WINDOWS[i];
  const color = useTransform(progress, [a - 0.02, a + 0.02], ["rgba(243,239,233,0.4)", "rgba(246,242,236,1)"]);
  return (
    <motion.span style={{ color }} className="micro truncate">
      {label}
    </motion.span>
  );
}

export function Hero() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const trackRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const labelEls = useRef<(HTMLDivElement | null)[]>([]);
  const [visible, setVisible] = useState(true);
  const [count, setCount] = useState<number | null>(null);
  const [clicked, setClicked] = useState(false);
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ["start start", "end end"] });

  const headOpacity = useTransform(scrollYProgress, [0, 0.05, 0.13], [1, 1, 0]);
  const headY = useTransform(scrollYProgress, [0, 0.13], [0, -60]);
  const hintOpacity = useTransform(scrollYProgress, [0, 0.06], [1, 0]);
  const endCta = useTransform(scrollYProgress, [0.9, 0.97], [0, 1]);
  const storyShade = useTransform(scrollYProgress, [0.09, 0.16], [0, 1]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onReady = useCallback((n: number) => setCount((c) => c ?? n), []);
  const onLight = useCallback(() => {
    setCount((c) => (c ?? 0) + 1);
    setClicked(true);
  }, []);

  const steps = t.landing.hero.steps;
  const words1 = t.landing.hero.line1.split(" ");
  const words2 = t.landing.hero.line2.split(" ");

  return (
    <section ref={trackRef} id="top" className="relative" style={{ height: "340vh" }}>
      <div className="sticky top-0 h-[100svh] p-2.5 sm:p-3">
        <div ref={frameRef} className="relative isolate h-full min-h-[600px] overflow-hidden rounded-[26px] bg-[#0a0806] ring-1 ring-white/5 sm:rounded-[30px]">
          {/* 3D stage */}
          <div className="absolute inset-0 z-0">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_62%_78%,#3a1a0b_0%,#140b06_45%,#0a0806_75%)]" />
            <SceneBoundary>
              <HeroScene progress={scrollYProgress} labelEls={labelEls} onLight={onLight} onReady={onReady} paused={!visible} />
            </SceneBoundary>
          </div>

          {/* readability gradients */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-[#0a0806]/85 via-[#0a0806]/45 to-transparent" />
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-gradient-to-t from-[#0a0806]/90 via-[#0a0806]/40 to-transparent" />

          {/* pillar labels, positioned every frame by the 3D scene */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            {steps.map((s, i) => (
              <div
                key={s.title}
                ref={(el) => void (labelEls.current[i] = el)}
                className="absolute left-0 top-0 whitespace-nowrap rounded-full border border-white/15 bg-black/55 px-3 py-1 text-[12px] font-medium text-[#f6f2ec] opacity-0 backdrop-blur will-change-transform"
              >
                <span className="mr-1.5 font-mono text-[#ffb27a]">0{i + 1}</span>
                {s.title}
              </div>
            ))}
          </div>
          <motion.div
            style={{ opacity: storyShade }}
            className="pointer-events-none absolute bottom-0 left-0 h-[65%] w-full bg-[radial-gradient(ellipse_at_0%_100%,rgba(10,8,6,0.9),transparent_62%)] sm:w-[70%]"
          />

          <LandingNav />

          {/* headline — fades as the story starts */}
          <motion.div
            style={{ opacity: headOpacity, y: headY }}
            className="pointer-events-none absolute inset-x-0 top-[17%] flex flex-col items-center px-5 text-center sm:top-[19%]"
          >
            <motion.span
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.1 }}
              className="micro mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[#f3efe9]/70 backdrop-blur"
            >
              <span className="size-1.5 animate-[pulse-soft_2.4s_ease-in-out_infinite] rounded-full bg-accent" />
              {t.landing.hero.eyebrow}
            </motion.span>
            <h1 className="max-w-5xl text-balance text-[clamp(2.7rem,7.6vw,6.2rem)] font-medium leading-[0.94] tracking-[-0.045em] text-[#f6f2ec]">
              <span className="block">
                {words1.map((w, i) => (
                  <motion.span
                    key={`a${i}${w}`}
                    className="mr-[0.22em] inline-block"
                    initial={reduce ? false : { opacity: 0, y: "0.4em", filter: "blur(8px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.9, delay: 0.2 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {w}
                  </motion.span>
                ))}
              </span>
              <span className="block">
                {words2.map((w, i) => (
                  <motion.span
                    key={`b${i}${w}`}
                    className="mr-[0.22em] inline-block last:mr-0"
                    initial={reduce ? false : { opacity: 0, y: "0.4em", filter: "blur(8px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    transition={{ duration: 0.9, delay: 0.38 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                  >
                    {i === words2.length - 1 ? (
                      <span className="bg-gradient-to-r from-[#ffb27a] to-[#c4b5fd] bg-clip-text font-serif italic tracking-[-0.02em] text-transparent">{w}</span>
                    ) : (
                      w
                    )}
                  </motion.span>
                ))}
              </span>
            </h1>
            <motion.p
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.7 }}
              className="mt-6 max-w-xl text-pretty text-[15px] leading-relaxed text-[#f3efe9]/70 sm:text-[17px]"
            >
              {t.landing.hero.subtitle}
            </motion.p>
            <motion.div
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.9, delay: 0.85 }}
              className="pointer-events-auto mt-8 flex flex-wrap items-center justify-center gap-3"
            >
              <ArrowPill href="#auth" className="bg-[#f6f2ec] text-[#140c07]">
                {t.landing.hero.cta}
              </ArrowPill>
              <a
                href="#flow"
                className="inline-flex h-11 items-center rounded-full border border-white/15 bg-white/5 px-5 text-[15px] font-medium text-[#f3efe9]/85 backdrop-blur transition hover:bg-white/10"
              >
                {t.landing.hero.secondary}
              </a>
            </motion.div>
          </motion.div>

          {/* step captions (the laser story) */}
          <div className="pointer-events-none absolute bottom-24 left-5 right-5 h-[210px] sm:bottom-28 sm:left-8 sm:right-auto sm:w-[460px]">
            {steps.map((s, i) => (
              <StepCaption key={s.title} i={i} progress={scrollYProgress} title={s.title} desc={s.desc} />
            ))}
          </div>
          <motion.div style={{ opacity: endCta }} className="absolute bottom-24 right-5 hidden sm:bottom-28 sm:right-8 sm:block">
            <ArrowPill href="#auth" className="bg-[#f6f2ec] text-[#140c07]">
              {t.landing.hero.cta}
            </ArrowPill>
          </motion.div>

          {/* interaction hint */}
          <motion.div style={{ opacity: hintOpacity }} className="pointer-events-none absolute bottom-16 left-1/2 hidden -translate-x-1/2 md:block">
            <AnimatePresence>
              {!clicked && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ delay: 1.6 }}
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-[12px] text-[#f3efe9]/70 backdrop-blur"
                >
                  <MousePointerClick className="size-3.5 text-accent" aria-hidden />
                  {t.landing.hero.hint}
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>

          {/* meta row */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5 pb-5 text-[#f3efe9]/55 sm:px-8 sm:pb-6">
            <div className="hidden min-w-0 flex-1 sm:block">
              <StoryRail progress={scrollYProgress} labels={steps.map((s) => s.title)} />
            </div>
            <span className="micro flex items-center gap-2 tabular" aria-live="polite">
              {count != null && (
                <>
                  <span className="text-[#ffb27a]">{String(count).padStart(3, "0")}</span>
                  {t.landing.hero.counter}
                </>
              )}
            </span>
            <motion.a style={{ opacity: hintOpacity }} href="#about" className="micro pointer-events-auto inline-flex items-center gap-1.5 transition hover:text-[#f3efe9]">
              {t.landing.hero.story}
              <ArrowDown className="size-3" aria-hidden />
            </motion.a>
          </div>
        </div>
      </div>
    </section>
  );
}
