import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as fbSignOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { firebaseEnabled, getFirebase } from "../firebase/client";
import { newId } from "../utils";

export interface AppUser {
  uid: string;
  displayName: string;
  email?: string | null;
  username?: string | null;
  photoURL?: string | null;
}

export interface RegisterInput {
  displayName: string;
  username: string;
  password: string;
}

export interface AuthAdapter {
  mode: "firebase" | "local";
  onChange(cb: (user: AppUser | null) => void): () => void;
  signInGoogle(): Promise<void>;
  signIn(identifier: string, password: string): Promise<void>;
  register(input: RegisterInput): Promise<void>;
  signOut(): Promise<void>;
  getIdToken(): Promise<string | null>;
}

export class AuthError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
export const normalizeUsername = (u: string) => u.trim().toLowerCase();

/** Username-only accounts are backed by a non-routable synthetic email (RFC 2606 ".invalid"). */
const USERNAME_DOMAIN = "users.refract.invalid";
const usernameToEmail = (u: string) => `${normalizeUsername(u)}@${USERNAME_DOMAIN}`;
const emailToUsername = (email?: string | null) =>
  email && email.endsWith("@" + USERNAME_DOMAIN) ? email.slice(0, -USERNAME_DOMAIN.length - 1) : null;

/** Lets the profile bootstrap pick up the name typed during registration. */
export const PENDING_PROFILE_KEY = "refract:pending-profile";
function rememberPendingProfile(displayName: string, username: string) {
  try {
    sessionStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify({ displayName, username }));
  } catch {}
}

/* ───────────── Firebase ───────────── */
function toAppUser(u: User): AppUser {
  const username = emailToUsername(u.email);
  return {
    uid: u.uid,
    displayName: u.displayName || username || u.email?.split("@")[0] || "",
    email: username ? null : u.email,
    username,
    photoURL: u.photoURL,
  };
}

function wrap(e: unknown): AuthError {
  const code = (e as { code?: string })?.code;
  return new AuthError(code || "auth/unknown");
}

class FirebaseAuthAdapter implements AuthAdapter {
  mode = "firebase" as const;

  onChange(cb: (user: AppUser | null) => void) {
    const { auth } = getFirebase();
    return onAuthStateChanged(auth, (u) => cb(u ? toAppUser(u) : null));
  }

  async signInGoogle() {
    const { auth } = getFirebase();
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await signInWithPopup(auth, provider);
    } catch (e) {
      throw wrap(e);
    }
  }

  async signIn(identifier: string, password: string) {
    const { auth } = getFirebase();
    const id = identifier.trim();
    const email = id.includes("@") ? id : usernameToEmail(id);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (e) {
      throw wrap(e);
    }
  }

  async register({ displayName, username, password }: RegisterInput) {
    const { auth } = getFirebase();
    rememberPendingProfile(displayName, normalizeUsername(username));
    try {
      const cred = await createUserWithEmailAndPassword(auth, usernameToEmail(username), password);
      await updateProfile(cred.user, { displayName });
    } catch (e) {
      const err = wrap(e);
      throw err.code === "auth/email-already-in-use" ? new AuthError("auth/username-taken") : err;
    }
  }

  async signOut() {
    await fbSignOut(getFirebase().auth);
  }

  async getIdToken() {
    const u = getFirebase().auth.currentUser;
    return u ? u.getIdToken() : null;
  }
}

/* ───────────── Local mode (no Firebase) ───────────── */
interface LocalUserRec {
  uid: string;
  username: string;
  displayName: string;
  salt: string;
  hash: string;
}
const USERS_KEY = "refract:local:users";
const SESSION_KEY = "refract:local:session";

async function sha256(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

class LocalAuthAdapter implements AuthAdapter {
  mode = "local" as const;
  private listeners = new Set<(u: AppUser | null) => void>();

  private users(): Record<string, LocalUserRec> {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY) || "{}");
    } catch {
      return {};
    }
  }

  private current(): AppUser | null {
    const uid = localStorage.getItem(SESSION_KEY);
    if (!uid) return null;
    const rec = Object.values(this.users()).find((u) => u.uid === uid);
    return rec ? { uid, displayName: rec.displayName, username: rec.username } : null;
  }

  private emit() {
    const u = this.current();
    this.listeners.forEach((l) => l(u));
  }

  onChange(cb: (user: AppUser | null) => void) {
    this.listeners.add(cb);
    queueMicrotask(() => cb(this.current()));
    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_KEY) cb(this.current());
    };
    window.addEventListener("storage", onStorage);
    return () => {
      this.listeners.delete(cb);
      window.removeEventListener("storage", onStorage);
    };
  }

  async signInGoogle() {
    throw new AuthError("local/google-unavailable");
  }

  async signIn(identifier: string, password: string) {
    const rec = this.users()[normalizeUsername(identifier)];
    if (!rec || (await sha256(rec.salt + password)) !== rec.hash) throw new AuthError("auth/invalid-credential");
    localStorage.setItem(SESSION_KEY, rec.uid);
    this.emit();
  }

  async register({ displayName, username, password }: RegisterInput) {
    const uname = normalizeUsername(username);
    const all = this.users();
    if (all[uname]) throw new AuthError("auth/username-taken");
    const salt = newId(16);
    const rec: LocalUserRec = { uid: "local-" + newId(12), username: uname, displayName, salt, hash: await sha256(salt + password) };
    all[uname] = rec;
    localStorage.setItem(USERS_KEY, JSON.stringify(all));
    rememberPendingProfile(displayName, uname);
    localStorage.setItem(SESSION_KEY, rec.uid);
    this.emit();
  }

  async signOut() {
    localStorage.removeItem(SESSION_KEY);
    this.emit();
  }

  async getIdToken() {
    return null;
  }
}

let adapter: AuthAdapter | null = null;
export function getAuthAdapter(): AuthAdapter {
  if (!adapter) adapter = firebaseEnabled ? new FirebaseAuthAdapter() : new LocalAuthAdapter();
  return adapter;
}
