"use client";

import { ArrowDown, MousePointerClick } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowPill } from "@/components/ui/button";
import { useI18n } from "@/lib/prefs";
import { LandingNav } from "./landing-nav";

const HeroScene = dynamic(() => import("./hero-scene"), {
  ssr: false,
  loading: () => null,
});

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Hero() {
  const { t } = useI18n();
  const reduce = useReducedMotion();
  const frameRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [count, setCount] = useState<number | null>(null);
  const [clicked, setClicked] = useState(false);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { threshold: 0.02 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const onReady = useCallback((n: number) => setCount((c) => c ?? n), []);
  const onCommit = useCallback(() => {
    setCount((c) => (c ?? 0) + 1);
    setClicked(true);
  }, []);

  const words1 = t.landing.hero.line1.split(" ");
  const words2 = t.landing.hero.line2.split(" ");

  return (
    <section className="relative p-2.5 sm:p-3" id="top">
      <div
        ref={frameRef}
        className="relative isolate h-[calc(100svh-20px)] min-h-[620px] overflow-hidden rounded-[26px] bg-[#0a0806] ring-1 ring-white/5 sm:h-[calc(100svh-24px)] sm:rounded-[30px]"
      >
        {/* 3D stage */}
        <div className="absolute inset-0">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_62%_78%,#3a1a0b_0%,#140b06_45%,#0a0806_75%)]" />
          <SceneBoundary>
            <HeroScene onCommit={onCommit} onReady={onReady} paused={!visible} />
          </SceneBoundary>
        </div>

        {/* readability gradients */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[55%] bg-gradient-to-b from-[#0a0806]/85 via-[#0a0806]/45 to-transparent" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#0a0806]/90 to-transparent" />

        <LandingNav />

        {/* headline */}
        <div className="pointer-events-none absolute inset-x-0 top-[17%] flex flex-col items-center px-5 text-center sm:top-[19%]">
          <motion.span
            initial={reduce ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="micro mb-6 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-[#f3efe9]/70 backdrop-blur"
          >
            <span className="size-1.5 animate-[pulse-soft_2.4s_ease-in-out_infinite] rounded-full bg-accent" />
            {t.landing.hero.eyebrow}
          </motion.span>
          <h1 className="max-w-5xl text-balance text-[clamp(2.9rem,8.2vw,6.6rem)] font-medium leading-[0.92] tracking-[-0.045em] text-[#f6f2ec]">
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
                    <span className="font-serif italic tracking-[-0.02em] text-[#ffb27a]">{w}</span>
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
        </div>

        {/* interaction hint + counter */}
        <div className="pointer-events-none absolute bottom-16 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 sm:bottom-20">
          <AnimatePresence>
            {!clicked && (
              <motion.span
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ delay: 1.6 }}
                className="hidden items-center gap-2 rounded-full border border-white/10 bg-black/30 px-3 py-1.5 text-[12px] text-[#f3efe9]/70 backdrop-blur md:inline-flex"
              >
                <MousePointerClick className="size-3.5 text-accent" aria-hidden />
                {t.landing.hero.hint}
              </motion.span>
            )}
          </AnimatePresence>
        </div>

        {/* DOSS-style meta row */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 px-5 pb-5 text-[#f3efe9]/55 sm:px-8 sm:pb-6">
          <span className="micro hidden sm:inline">{t.landing.hero.metaLeft}</span>
          <span className="micro flex items-center gap-2 tabular" aria-live="polite">
            {count != null && (
              <>
                <span className="text-[#ffb27a]">{String(count).padStart(3, "0")}</span>
                {t.landing.hero.counter}
              </>
            )}
          </span>
          <a href="#about" className="micro pointer-events-auto inline-flex items-center gap-1.5 transition hover:text-[#f3efe9]">
            {t.landing.hero.scroll}
            <ArrowDown className="size-3" aria-hidden />
          </a>
        </div>
      </div>
    </section>
  );
}
