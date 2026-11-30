"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Logo } from "@/components/brand/logo";
import { LocaleToggle, ThemeToggle } from "@/components/prefs-toggles";
import { useAuth } from "@/components/providers/auth-provider";
import { useI18n } from "@/lib/prefs";
import { cn } from "@/lib/utils";

function Links({ className }: { className?: string }) {
  const { t } = useI18n();
  return (
    <nav className={cn("items-center gap-1 text-[14px]", className)}>
      {[
        ["#modules", t.nav.features],
        ["#flow", t.nav.flow],
        ["#coach", t.nav.coach],
      ].map(([href, label]) => (
        <a key={href} href={href} className="rounded-full px-3 py-1.5 transition-colors hover:bg-white/8">
          {label}
        </a>
      ))}
    </nav>
  );
}

function Cta({ inverse }: { inverse?: boolean }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const cls = cn(
    "inline-flex h-9 items-center rounded-full px-4 text-[13.5px] font-medium transition",
    inverse ? "bg-accent text-accent-ink hover:bg-accent-hover" : "bg-[#f6f2ec] text-[#140c07] hover:bg-white",
  );
  return user ? (
    <Link href="/dashboard" className={cls}>
      {t.nav.dashboard}
    </Link>
  ) : (
    <a href="#auth" className={cls}>
      {t.nav.start}
    </a>
  );
}

function subscribeScroll(cb: () => void) {
  window.addEventListener("scroll", cb, { passive: true });
  window.addEventListener("resize", cb);
  return () => {
    window.removeEventListener("scroll", cb);
    window.removeEventListener("resize", cb);
  };
}
/** True once the pinned hero story has scrolled away. */
const pastHero = () => {
  const hero = document.getElementById("top");
  const end = hero ? hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.9 : window.innerHeight * 0.75;
  return window.scrollY > end;
};

/** Nav inside the hero frame. */
export function LandingNav() {
  return (
    <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-4 px-5 py-5 text-[#f3efe9] sm:px-8 sm:py-6">
      <a href="#top" aria-label="REFRACT" className="[&_svg]:text-[#f3efe9]">
        <Logo className="text-[#f3efe9]" />
      </a>
      <Links className="hidden text-[#f3efe9]/80 lg:flex" />
      <div className="flex items-center gap-2">
        <LocaleToggle tone="onDark" className="hidden sm:inline-flex" />
        <ThemeToggle tone="onDark" />
        <Cta />
      </div>
    </header>
  );
}

/** Floating pill that appears once the hero scrolls away. Rendered at page level (outside the hero's stacking context). */
export function FloatingNav() {
  const floating = useSyncExternalStore(subscribeScroll, pastHero, () => false);
  return (
    <AnimatePresence>
      {floating && (
        <motion.div
          initial={{ y: -80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -80, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="fixed inset-x-0 top-3 z-50 flex justify-center px-3"
        >
          <div className="flex w-full max-w-3xl items-center justify-between gap-3 rounded-full border border-line-strong bg-surface/80 py-1.5 pl-4 pr-1.5 text-ink shadow-[0_20px_60px_-25px_rgba(0,0,0,0.55)] backdrop-blur-xl">
            <a href="#top" aria-label="REFRACT">
              <Logo />
            </a>
            <nav className="hidden items-center gap-1 text-[13.5px] text-ink-2 md:flex">
              <a href="#modules" className="rounded-full px-3 py-1.5 hover:bg-surface-2 hover:text-ink">
                <NavLabel k="features" />
              </a>
              <a href="#flow" className="rounded-full px-3 py-1.5 hover:bg-surface-2 hover:text-ink">
                <NavLabel k="flow" />
              </a>
              <a href="#coach" className="rounded-full px-3 py-1.5 hover:bg-surface-2 hover:text-ink">
                <NavLabel k="coach" />
              </a>
            </nav>
            <div className="flex items-center gap-1.5">
              <LocaleToggle className="hidden sm:inline-flex" />
              <Cta inverse />
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function NavLabel({ k }: { k: "features" | "flow" | "coach" }) {
  const { t } = useI18n();
  return <>{t.nav[k]}</>;
}
