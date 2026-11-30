import { cn } from "@/lib/utils";

/** Prism glyph: a beam enters, bends through the prism and leaves split into amber and violet. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-6", className)} aria-hidden>
      <path d="M1.2 19.6 8.7 17.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" opacity="0.5" />
      <path d="M16 3.5 4 25.5h12Z" fill="currentColor" />
      <path d="M16 3.5 28 25.5H16Z" fill="currentColor" opacity="0.55" />
      <path d="M8.7 17.1 22.4 15.4" stroke="var(--accent)" strokeWidth="1.3" strokeLinecap="round" opacity="0.9" />
      <path d="M22.4 15.4 31 11.6" stroke="var(--accent)" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M23.1 16.7 31 19.3" stroke="var(--violet)" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, markClassName }: { className?: string; markClassName?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5 text-ink", className)}>
      <LogoMark className={markClassName} />
      <span className="font-mono text-[13px] font-medium tracking-[0.24em]">REFRACT</span>
    </span>
  );
}

/** Google "G" for the sign-in button (brand asset used per Google's sign-in guidelines). */
export function GoogleG({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-[18px]", className)} aria-hidden>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
