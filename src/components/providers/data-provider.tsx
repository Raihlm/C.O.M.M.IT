"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";
import { PENDING_PROFILE_KEY } from "@/lib/auth/adapters";
import { COL } from "@/lib/data/collections";
import { DEFAULT_PROFILE } from "@/lib/data/defaults";
import { FirestoreStore } from "@/lib/data/firestore-store";
import { LocalStore } from "@/lib/data/local-store";
import type { DataStore, LiveState, QueryOpts } from "@/lib/data/store";
import { firebaseEnabled, getFirebase } from "@/lib/firebase/client";
import { readLocale, readThemePref, setLocalePref, setThemePref, useI18n } from "@/lib/prefs";
import { PERSONAS, type BaseDoc, type Profile } from "@/lib/types";
import { fmt } from "@/lib/utils";
import { useAuth } from "./auth-provider";
import { useToast } from "./toast-provider";

interface DataCtxValue {
  store: DataStore | null;
  profile: Profile;
  profileLoading: boolean;
  updateProfile: (patch: Partial<Profile>) => void;
}

const DataCtx = createContext<DataCtxValue | null>(null);

const EMPTY_LIST: LiveState<never[]> = { data: [], loading: true };
const EMPTY_DOC: LiveState<null> = { data: null, loading: true };
const noopSubscribe = () => () => {};

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const { t } = useI18n();
  const uid = user?.uid ?? null;

  const store = useMemo<DataStore | null>(() => {
    if (!uid) return null;
    return firebaseEnabled ? new FirestoreStore(getFirebase().db, uid) : new LocalStore(uid);
  }, [uid]);

  // Surface background write failures.
  const writeErrorText = t.common.writeError;
  useEffect(() => {
    if (!store) return;
    const off = store.onError((e) => toast(fmt(writeErrorText, { msg: e.message }), "error"));
    return () => {
      off();
    };
  }, [store, toast, writeErrorText]);

  const profileQuery = store ? store.liveDoc<Profile>(COL.meta, "profile") : null;
  const profileState = useSyncExternalStore(
    profileQuery ? profileQuery.subscribe : noopSubscribe,
    profileQuery ? profileQuery.getSnapshot : () => EMPTY_DOC as LiveState<Profile | null>,
    () => EMPTY_DOC as LiveState<Profile | null>,
  );

  // First sign-in: create the profile document.
  useEffect(() => {
    if (!store || !user || profileState.loading || profileState.data) return;
    let pending: { displayName?: string; username?: string } = {};
    try {
      pending = JSON.parse(sessionStorage.getItem(PENDING_PROFILE_KEY) || "{}");
      sessionStorage.removeItem(PENDING_PROFILE_KEY);
    } catch {}
    store.set<Profile>(COL.meta, "profile", {
      ...DEFAULT_PROFILE,
      displayName: pending.displayName || user.displayName || pending.username || "",
      username: pending.username || user.username || undefined,
      locale: readLocale(),
      theme: readThemePref(),
    });
  }, [store, user, profileState.loading, profileState.data]);

  // Apply the stored locale/theme once per session when the profile arrives.
  const synced = useRef<string | null>(null);
  useEffect(() => {
    const p = profileState.data;
    if (!p || !uid || synced.current === uid) return;
    synced.current = uid;
    if (p.locale && p.locale !== readLocale()) setLocalePref(p.locale);
    if (p.theme && p.theme !== readThemePref()) setThemePref(p.theme);
  }, [profileState.data, uid]);

  const profile = useMemo<Profile>(() => {
    const p: Profile = { ...DEFAULT_PROFILE, id: "profile", ...(profileState.data ?? {}), displayName: profileState.data?.displayName || user?.displayName || "" };
    // Profiles saved before the persona rename can carry an id that no longer exists.
    return PERSONAS.includes(p.persona) ? p : { ...p, persona: DEFAULT_PROFILE.persona };
  }, [profileState.data, user?.displayName]);

  const updateProfile = useCallback(
    (patch: Partial<Profile>) => {
      store?.set<Profile>(COL.meta, "profile", patch, { merge: true });
    },
    [store],
  );

  const value = useMemo(
    () => ({ store, profile, profileLoading: !!store && profileState.loading, updateProfile }),
    [store, profile, profileState.loading, updateProfile],
  );

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}

function useDataCtx() {
  const ctx = useContext(DataCtx);
  if (!ctx) throw new Error("Data hooks must be used inside DataProvider");
  return ctx;
}

export function useStore(): DataStore {
  const { store } = useDataCtx();
  if (!store) throw new Error("No signed-in user");
  return store;
}

export function useOptionalStore() {
  return useDataCtx().store;
}

export function useProfile() {
  const { profile, profileLoading, updateProfile } = useDataCtx();
  return { profile, loading: profileLoading, updateProfile };
}

export function useCollection<T extends BaseDoc>(path: string | null, opts?: QueryOpts): LiveState<T[]> {
  const { store } = useDataCtx();
  const q = store && path ? store.live<T>(path, opts) : null;
  return useSyncExternalStore(
    q ? q.subscribe : noopSubscribe,
    q ? q.getSnapshot : () => EMPTY_LIST as LiveState<T[]>,
    () => EMPTY_LIST as LiveState<T[]>,
  );
}

export function useDoc<T extends BaseDoc>(path: string | null, id: string | null): LiveState<T | null> {
  const { store } = useDataCtx();
  const q = store && path && id ? store.liveDoc<T>(path, id) : null;
  return useSyncExternalStore(
    q ? q.subscribe : noopSubscribe,
    q ? q.getSnapshot : () => EMPTY_DOC as LiveState<T | null>,
    () => EMPTY_DOC as LiveState<T | null>,
  );
}
