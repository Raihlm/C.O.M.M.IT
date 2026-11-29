import type { BaseDoc } from "../types";
import { newId } from "../utils";

/* A tiny document-store abstraction with two backends:
 *  - FirestoreStore  (Firebase configured)      → users/{uid}/{path}
 *  - LocalStore      (no Firebase, "local mode") → localStorage
 * Every path is relative to the signed-in user, e.g. "tasks" or "chats/abc/messages".
 * Writes are optimistic and fire-and-forget: listeners update immediately, failures
 * are reported through onError so the UI never hangs while offline. */

export type WhereOp = "==" | "!=" | "<" | "<=" | ">" | ">=" | "in";
export type Where = [field: string, op: WhereOp, value: unknown];
export interface QueryOpts {
  where?: Where[];
  orderBy?: [field: string, dir: "asc" | "desc"];
  limit?: number;
}

export type BatchOp =
  | { type: "set"; path: string; id: string; data: Record<string, unknown>; merge?: boolean }
  | { type: "update"; path: string; id: string; data: Record<string, unknown> }
  | { type: "delete"; path: string; id: string };

export interface LiveState<S> {
  data: S;
  loading: boolean;
  error?: string;
}

type Unsub = () => void;

/** Ref-counted, cached subscription that plugs straight into useSyncExternalStore. */
export class LiveQuery<S> {
  private state: LiveState<S>;
  private listeners = new Set<() => void>();
  private unsub: Unsub | null = null;
  private stopTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    initial: S,
    private start: (next: (value: S) => void, fail: (e: Error) => void) => Unsub,
  ) {
    this.state = { data: initial, loading: true };
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    if (this.stopTimer) {
      clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }
    if (!this.unsub) {
      this.unsub = this.start(
        (value) => {
          this.state = { data: value, loading: false };
          this.emit();
        },
        (e) => {
          console.error("[store]", e);
          this.state = { ...this.state, loading: false, error: e.message };
          this.emit();
        },
      );
    }
    return () => {
      this.listeners.delete(listener);
      if (this.listeners.size === 0) {
        this.stopTimer = setTimeout(() => {
          this.unsub?.();
          this.unsub = null;
          this.stopTimer = null;
        }, 20_000);
      }
    };
  };

  getSnapshot = () => this.state;

  private emit() {
    for (const l of this.listeners) l();
  }
}

export abstract class DataStore {
  abstract readonly kind: "firebase" | "local";
  private queries = new Map<string, LiveQuery<unknown>>();
  private errorHandlers = new Set<(e: Error) => void>();

  protected abstract rawSubscribe(
    path: string,
    opts: QueryOpts | undefined,
    next: (docs: BaseDoc[]) => void,
    fail: (e: Error) => void,
  ): Unsub;
  protected abstract rawSubscribeDoc(
    path: string,
    id: string,
    next: (doc: BaseDoc | null) => void,
    fail: (e: Error) => void,
  ): Unsub;

  abstract list<T extends BaseDoc>(path: string, opts?: QueryOpts): Promise<T[]>;
  abstract get<T extends BaseDoc>(path: string, id: string): Promise<T | null>;
  protected abstract write(ops: BatchOp[]): Promise<void>;

  live<T extends BaseDoc>(path: string, opts?: QueryOpts): LiveQuery<T[]> {
    const key = "q|" + path + "|" + JSON.stringify(opts ?? {});
    let q = this.queries.get(key) as LiveQuery<T[]> | undefined;
    if (!q) {
      q = new LiveQuery<T[]>([], (next, fail) =>
        this.rawSubscribe(path, opts, (docs) => next(docs as T[]), fail),
      );
      this.queries.set(key, q as LiveQuery<unknown>);
    }
    return q;
  }

  liveDoc<T extends BaseDoc>(path: string, id: string): LiveQuery<T | null> {
    const key = "d|" + path + "|" + id;
    let q = this.queries.get(key) as LiveQuery<T | null> | undefined;
    if (!q) {
      q = new LiveQuery<T | null>(null, (next, fail) =>
        this.rawSubscribeDoc(path, id, (doc) => next(doc as T | null), fail),
      );
      this.queries.set(key, q as LiveQuery<unknown>);
    }
    return q;
  }

  onError(handler: (e: Error) => void) {
    this.errorHandlers.add(handler);
    return () => this.errorHandlers.delete(handler);
  }

  protected reportError(e: unknown) {
    const err = e instanceof Error ? e : new Error(String(e));
    console.error("[store write]", err);
    for (const h of this.errorHandlers) h(err);
  }

  private run(ops: BatchOp[]) {
    return this.write(ops).catch((e) => {
      this.reportError(e);
      throw e;
    });
  }

  /* ── write API: returns immediately, persists in the background ── */

  newId(): string {
    return makeId();
  }

  add<T extends BaseDoc>(path: string, data: Omit<T, "id" | "createdAt" | "updatedAt">, id = makeId()): string {
    const now = Date.now();
    void this.run([{ type: "set", path, id, data: { ...stripUndefined(data), createdAt: now, updatedAt: now } }]).catch(() => {});
    return id;
  }

  set<T extends BaseDoc>(path: string, id: string, data: Partial<T>, opts: { merge?: boolean } = {}) {
    const now = Date.now();
    const payload: Record<string, unknown> = { ...stripUndefined(data), updatedAt: now };
    if (!opts.merge && payload.createdAt == null) payload.createdAt = now;
    delete payload.id;
    void this.run([{ type: "set", path, id, data: payload, merge: opts.merge }]).catch(() => {});
  }

  update<T extends BaseDoc>(path: string, id: string, patch: Partial<T>) {
    const payload: Record<string, unknown> = { ...stripUndefined(patch), updatedAt: Date.now() };
    delete payload.id;
    void this.run([{ type: "update", path, id, data: payload }]).catch(() => {});
  }

  remove(path: string, id: string) {
    void this.run([{ type: "delete", path, id }]).catch(() => {});
  }

  /** Awaitable batch (used by seeding/import where we want to know when it's done). */
  batch(ops: BatchOp[]): Promise<void> {
    const now = Date.now();
    const prepared = ops.map((op) =>
      op.type === "delete"
        ? op
        : { ...op, data: { ...stripUndefined(op.data), updatedAt: now, ...(op.type === "set" && !op.merge ? { createdAt: (op.data.createdAt as number) ?? now } : {}) } },
    ) as BatchOp[];
    return this.run(prepared);
  }
}

const makeId = () => newId();

export function stripUndefined<T extends object>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) if (v !== undefined) out[k] = v;
  return out;
}

/* ───────────── in-memory query evaluation (local mode) ───────────── */
function cmp(a: unknown, b: unknown): number {
  if (a === b) return 0;
  if (a == null) return -1;
  if (b == null) return 1;
  return (a as number | string) < (b as number | string) ? -1 : 1;
}

export function applyQuery<T extends BaseDoc>(docs: T[], opts?: QueryOpts): T[] {
  let out = docs;
  for (const [field, op, value] of opts?.where ?? []) {
    out = out.filter((d) => {
      const v = (d as unknown as Record<string, unknown>)[field];
      switch (op) {
        case "==": return v === value;
        case "!=": return v !== value;
        case "<": return v != null && cmp(v, value) < 0;
        case "<=": return v != null && cmp(v, value) <= 0;
        case ">": return v != null && cmp(v, value) > 0;
        case ">=": return v != null && cmp(v, value) >= 0;
        case "in": return Array.isArray(value) && value.includes(v);
      }
    });
  }
  if (opts?.orderBy) {
    const [field, dir] = opts.orderBy;
    const sign = dir === "desc" ? -1 : 1;
    out = [...out].sort(
      (a, b) => sign * cmp((a as unknown as Record<string, unknown>)[field], (b as unknown as Record<string, unknown>)[field]),
    );
  }
  if (opts?.limit) out = out.slice(0, opts.limit);
  return out;
}
