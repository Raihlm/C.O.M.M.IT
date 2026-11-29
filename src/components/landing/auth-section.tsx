"use client";

import { Info, LogIn, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { GoogleG } from "@/components/brand/logo";
import { useAuth } from "@/components/providers/auth-provider";
import { Button, ButtonLink } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/bits";
import { AuthError, USERNAME_RE, normalizeUsername } from "@/lib/auth/adapters";
import { useI18n } from "@/lib/prefs";
import type { Dict } from "@/lib/i18n/en";
import { fmt } from "@/lib/utils";
import { FadeUp } from "./reveal-text";

function errorText(e: unknown, t: Dict) {
  const code = e instanceof AuthError ? e.code : (e as { code?: string })?.code;
  const map: Record<string, string> = {
    "auth/invalid-credential": t.auth.errors.invalidCredential,
    "auth/wrong-password": t.auth.errors.invalidCredential,
    "auth/user-not-found": t.auth.errors.invalidCredential,
    "auth/invalid-email": t.auth.errors.invalidCredential,
    "auth/username-taken": t.auth.errors.usernameTaken,
    "auth/weak-password": t.auth.errors.weakPassword,
    "auth/popup-closed-by-user": t.auth.errors.popupClosed,
    "auth/cancelled-popup-request": t.auth.errors.popupClosed,
    "auth/too-many-requests": t.auth.errors.tooMany,
    "auth/network-request-failed": t.auth.errors.network,
    "auth/operation-not-allowed": t.auth.errors.notAllowed,
    "local/google-unavailable": t.auth.errors.googleLocal,
  };
  return (code && map[code]) || t.auth.errors.generic;
}

export function AuthSection() {
  const { t } = useI18n();
  const auth = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<"login" | "register">("login");
  const [busy, setBusy] = useState<"google" | "form" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({ identifier: "", displayName: "", username: "", password: "", confirm: "" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const done = () => router.push("/dashboard");

  const google = async () => {
    setError(null);
    setBusy("google");
    try {
      await auth.signInGoogle();
      done();
    } catch (e) {
      setError(errorText(e, t));
    } finally {
      setBusy(null);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (tab === "register") {
      if (!form.displayName.trim()) return setError(t.auth.errors.nameRequired);
      if (!USERNAME_RE.test(normalizeUsername(form.username))) return setError(t.auth.errors.invalidUsername);
      if (form.password.length < 6) return setError(t.auth.errors.weakPassword);
      if (form.password !== form.confirm) return setError(t.auth.errors.mismatch);
    }
    setBusy("form");
    try {
      if (tab === "login") await auth.signIn(form.identifier, form.password);
      else await auth.register({ displayName: form.displayName.trim(), username: form.username, password: form.password });
      done();
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section id="auth" className="mx-auto max-w-[1240px] scroll-mt-24 px-5 py-24 sm:px-8 sm:py-32">
      <div className="grid gap-10 md:grid-cols-[240px_1fr]">
        <SectionLabel label={t.auth.label} index="06—06" />
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_440px]">
          <FadeUp>
            <h2 className="max-w-xl text-balance text-[clamp(1.8rem,3.6vw,3rem)] font-medium leading-[1.06] tracking-[-0.03em] text-ink">
              {t.auth.title}
            </h2>
            <p className="mt-4 max-w-md text-[16px] leading-relaxed text-ink-2">{t.auth.sub}</p>
            {auth.mode === "local" && (
              <p className="mt-6 flex max-w-md items-start gap-2.5 rounded-2xl border border-line bg-surface-2 px-4 py-3 text-[13px] leading-relaxed text-ink-2">
                <Info className="mt-0.5 size-4 shrink-0 text-accent-text" aria-hidden />
                {t.auth.localMode}
              </p>
            )}
          </FadeUp>

          <FadeUp delay={0.1}>
            <div className="rounded-[26px] border border-line bg-surface p-5 shadow-card sm:p-7">
              {auth.user ? (
                <div className="flex flex-col gap-5">
                  <p className="text-[15px] text-ink">{fmt(t.auth.loggedInAs, { name: auth.user.displayName || auth.user.username || "" })}</p>
                  <div className="flex flex-wrap gap-2">
                    <ButtonLink href="/dashboard" variant="primary" size="lg">
                      {t.auth.openDashboard}
                    </ButtonLink>
                    <Button size="lg" variant="ghost" onClick={() => auth.signOut()}>
                      {t.auth.signOut}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <Segmented
                    value={tab}
                    onChange={(v) => {
                      setTab(v);
                      setError(null);
                    }}
                    options={[
                      { value: "login", label: t.auth.login, icon: <LogIn className="size-3.5" /> },
                      { value: "register", label: t.auth.register, icon: <UserPlus className="size-3.5" /> },
                    ]}
                    className="w-full [&>button]:flex-1 [&>button]:justify-center"
                  />

                  <Button
                    variant="secondary"
                    size="lg"
                    className="mt-5 w-full"
                    onClick={google}
                    loading={busy === "google"}
                    icon={<GoogleG />}
                  >
                    {t.auth.google}
                  </Button>

                  <div className="my-5 flex items-center gap-3 text-[12px] text-ink-3">
                    <span className="h-px flex-1 bg-line" />
                    {t.auth.or}
                    <span className="h-px flex-1 bg-line" />
                  </div>

                  <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
                    {tab === "login" ? (
                      <Field label={t.auth.identifier} htmlFor="auth-id">
                        <Input id="auth-id" autoComplete="username" value={form.identifier} onChange={set("identifier")} required />
                      </Field>
                    ) : (
                      <>
                        <Field label={t.auth.displayName} htmlFor="auth-name">
                          <Input id="auth-name" autoComplete="nickname" value={form.displayName} onChange={set("displayName")} required />
                        </Field>
                        <Field label={t.auth.username} hint={t.auth.usernameHint} htmlFor="auth-username">
                          <Input
                            id="auth-username"
                            autoComplete="username"
                            autoCapitalize="none"
                            spellCheck={false}
                            value={form.username}
                            onChange={set("username")}
                            required
                          />
                        </Field>
                      </>
                    )}
                    <Field label={t.auth.password} hint={tab === "register" ? t.auth.passwordHint : undefined} htmlFor="auth-pw">
                      <Input
                        id="auth-pw"
                        type="password"
                        autoComplete={tab === "login" ? "current-password" : "new-password"}
                        value={form.password}
                        onChange={set("password")}
                        required
                      />
                    </Field>
                    {tab === "register" && (
                      <Field label={t.auth.confirm} htmlFor="auth-confirm">
                        <Input id="auth-confirm" type="password" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} required />
                      </Field>
                    )}
                    {error && (
                      <p role="alert" className="rounded-xl bg-bad/10 px-3.5 py-2.5 text-[13px] text-bad">
                        {error}
                      </p>
                    )}
                    <Button type="submit" variant="primary" size="lg" className="mt-1 w-full" loading={busy === "form"}>
                      {tab === "login" ? t.auth.submitLogin : t.auth.submitRegister}
                    </Button>
                  </form>
                </>
              )}
            </div>
          </FadeUp>
        </div>
      </div>
    </section>
  );
}
