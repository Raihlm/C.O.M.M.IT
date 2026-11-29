"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Bot,
  BrainCircuit,
  CalendarCheck,
  GraduationCap,
  ListTodo,
  LogOut,
  Menu,
  NotebookPen,
  Orbit,
  Plus,
  Route,
  Settings,
  Wallet,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Logo, LogoMark } from "@/components/brand/logo";
import { LocaleToggle, ThemeToggle } from "@/components/prefs-toggles";
import { useAuth } from "@/components/providers/auth-provider";
import { useProfile } from "@/components/providers/data-provider";
import { useI18n } from "@/lib/prefs";
import { cn, initials } from "@/lib/utils";
import { QuickActionsProvider, useQuick } from "./quick-actions";

const NAV = [
  { href: "/dashboard", key: "dashboard", icon: Orbit },
  { href: "/today", key: "today", icon: CalendarCheck },
  { href: "/progress", key: "progress", icon: Route },
  { href: "/knowledge", key: "knowledge", icon: BrainCircuit },
  { href: "/finance", key: "finance", icon: Wallet },
  { href: "/coach", key: "coach", icon: Bot },
] as const;

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const label = (k: (typeof NAV)[number]["key"]) => (k === "coach" ? t.nav.coach : t.nav[k]);
  return (
    <nav className="flex flex-col gap-0.5">
      {NAV.map((item, i) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group relative flex h-10 items-center gap-3 rounded-xl px-3 text-[14px] transition-colors",
              active ? "bg-surface-2 text-ink" : "text-ink-2 hover:bg-surface-2/60 hover:text-ink",
            )}
          >
            {active && (
              <motion.span
                layoutId="nav-active"
                className="absolute inset-y-2 left-0 w-[3px] rounded-full bg-accent shadow-[0_0_12px_var(--accent-glow)]"
                transition={{ type: "spring", stiffness: 500, damping: 40 }}
              />
            )}
            <Icon className={cn("size-[18px] shrink-0", active ? "text-accent-text" : "text-ink-3 group-hover:text-ink-2")} />
            <span className="flex-1">{label(item.key)}</span>
            <span className="font-mono text-[10px] text-ink-3/70">0{i + 1}</span>
          </Link>
        );
      })}
    </nav>
  );
}

function QuickAddMenu({ compact, block }: { compact?: boolean; block?: boolean }) {
  const { t } = useI18n();
  const open = useQuick();
  const [show, setShow] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!show) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setShow(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setShow(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [show]);

  const items = [
    { label: t.quickAdd.task, icon: ListTodo, run: () => open({ kind: "task" }) },
    { label: t.quickAdd.log, icon: NotebookPen, run: () => open({ kind: "log" }) },
    { label: t.quickAdd.expense, icon: ArrowUpRight, run: () => open({ kind: "tx", type: "expense" }) },
    { label: t.quickAdd.income, icon: ArrowDownLeft, run: () => open({ kind: "tx", type: "income" }) },
    { label: t.quickAdd.study, icon: GraduationCap, run: () => open({ kind: "study" }) },
  ];

  return (
    <div ref={ref} className={cn("relative", block && "w-full")}>
      <button
        onClick={() => setShow((v) => !v)}
        aria-expanded={show}
        aria-haspopup="menu"
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full bg-accent font-medium text-accent-ink shadow-[0_10px_30px_-12px_var(--accent-glow)] transition hover:bg-accent-hover",
          compact ? "size-9 justify-center" : "h-10 px-4 text-[13.5px]",
          block && "w-full justify-center",
        )}
        aria-label={t.nav.quickAdd}
      >
        <Plus className={cn("size-4 transition-transform", show && "rotate-45")} />
        {!compact && t.nav.quickAdd}
      </button>
      <AnimatePresence>
        {show && (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "absolute top-12 z-50 w-56 overflow-hidden rounded-2xl border border-line-strong bg-surface p-1.5 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.7)]",
              block ? "left-0 origin-top-left" : "right-0 origin-top-right",
            )}
          >
            {items.map((it) => (
              <button
                key={it.label}
                role="menuitem"
                onClick={() => {
                  setShow(false);
                  it.run();
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13.5px] text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <it.icon className="size-4 text-ink-3" />
                {it.label}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function UserCard() {
  const { t } = useI18n();
  const { user, signOut, mode } = useAuth();
  const { profile } = useProfile();
  const router = useRouter();
  const name = profile.displayName || user?.displayName || user?.username || "";
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-line bg-surface-2/60 p-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-[12px] font-semibold text-ink">{initials(name)}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-ink">{name}</span>
        <span className="block truncate text-[11.5px] text-ink-3">{mode === "local" ? t.common.localMode : user?.username ? `@${user.username}` : user?.email}</span>
      </span>
      <Link href="/settings" className="grid size-8 place-items-center rounded-full text-ink-3 transition hover:bg-surface-3 hover:text-ink" aria-label={t.nav.settings} title={t.nav.settings}>
        <Settings className="size-4" />
      </Link>
      <button
        onClick={async () => {
          await signOut();
          router.replace("/");
        }}
        className="grid size-8 place-items-center rounded-full text-ink-3 transition hover:bg-surface-3 hover:text-bad"
        aria-label={t.nav.signOut}
        title={t.nav.signOut}
      >
        <LogOut className="size-4" />
      </button>
    </div>
  );
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-bg">
      <div className="flex flex-col items-center gap-4">
        <LogoMark className="size-10 animate-[pulse-soft_1.6s_ease-in-out_infinite] text-ink" />
        <span className="micro text-ink-3">C.O.M.M.IT</span>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [drawer, setDrawer] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    if (!loading && !user) router.replace("/#auth");
  }, [loading, user, router]);

  if (loading || !user) return <Splash />;

  return (
    <QuickActionsProvider>
      <div className="min-h-dvh bg-bg">
        {/* desktop sidebar */}
        <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col border-r border-line bg-bg px-4 pb-4 pt-6 lg:flex">
          <Link href="/" className="mb-7 px-2" aria-label="C.O.M.M.IT">
            <Logo />
          </Link>
          <div className="mb-6">
            <QuickAddMenu block />
          </div>
          <div className="micro mb-2 px-3 text-ink-3">{t.nav.menu}</div>
          <NavLinks />
          <div className="mt-auto flex flex-col gap-3">
            <div className="flex items-center gap-2 px-1">
              <LocaleToggle />
              <ThemeToggle />
            </div>
            <UserCard />
          </div>
        </aside>

        {/* mobile top bar */}
        <div className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur-xl lg:hidden">
          <button onClick={() => setDrawer(true)} className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2" aria-label={t.nav.menu}>
            <Menu className="size-5" />
          </button>
          <Link href="/dashboard" aria-label="C.O.M.M.IT">
            <Logo />
          </Link>
          <QuickAddMenu compact />
        </div>

        <AnimatePresence>
          {drawer && (
            <div className="fixed inset-0 z-50 lg:hidden">
              <motion.div className="absolute inset-0 bg-black/55" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={{ type: "spring", stiffness: 380, damping: 38 }}
                className="absolute inset-y-0 left-0 flex w-[280px] flex-col bg-bg px-4 pb-4 pt-5"
              >
                <div className="mb-6 flex items-center justify-between px-2">
                  <Logo />
                  <button onClick={() => setDrawer(false)} className="grid size-9 place-items-center rounded-full text-ink-2 hover:bg-surface-2" aria-label={t.common.close}>
                    <X className="size-5" />
                  </button>
                </div>
                <NavLinks onNavigate={() => setDrawer(false)} />
                <div className="mt-auto flex flex-col gap-3">
                  <div className="flex items-center gap-2 px-1">
                    <LocaleToggle />
                    <ThemeToggle />
                  </div>
                  <UserCard />
                </div>
              </motion.aside>
            </div>
          )}
        </AnimatePresence>

        {/* content */}
        <div className="lg:pl-[248px]">
          <main key={pathname} className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-5 sm:px-6 lg:px-8 lg:pt-9">
            {children}
          </main>
        </div>
      </div>
    </QuickActionsProvider>
  );
}
