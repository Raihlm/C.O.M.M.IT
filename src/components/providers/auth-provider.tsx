"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getAuthAdapter, type AppUser, type RegisterInput } from "@/lib/auth/adapters";

interface AuthState {
  user: AppUser | null;
  loading: boolean;
  mode: "firebase" | "local";
  signInGoogle: () => Promise<void>;
  signIn: (identifier: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  signOut: () => Promise<void>;
  getIdToken: () => Promise<string | null>;
}

const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const adapter = useMemo(() => getAuthAdapter(), []);
  const [state, setState] = useState<{ user: AppUser | null; loading: boolean }>({ user: null, loading: true });

  useEffect(() => adapter.onChange((user) => setState({ user, loading: false })), [adapter]);

  const value = useMemo<AuthState>(
    () => ({
      ...state,
      mode: adapter.mode,
      signInGoogle: () => adapter.signInGoogle(),
      signIn: (i, p) => adapter.signIn(i, p),
      register: (input) => adapter.register(input),
      signOut: () => adapter.signOut(),
      getIdToken: () => adapter.getIdToken(),
    }),
    [state, adapter],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
