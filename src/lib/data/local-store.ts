import type { BaseDoc } from "../types";
import { applyQuery, DataStore, type BatchOp, type QueryOpts } from "./store";

const PREFIX = "refract:data:";

/** localStorage backend used when Firebase isn't configured ("local mode"). */
export class LocalStore extends DataStore {
  readonly kind = "local" as const;
  private cache = new Map<string, Map<string, BaseDoc>>();
  private watchers = new Map<string, Set<() => void>>();
  private onStorage = (e: StorageEvent) => {
    if (!e.key?.startsWith(this.keyPrefix)) return;
    const path = e.key.slice(this.keyPrefix.length);
    this.cache.delete(path);
    this.notify(path);
  };

  constructor(private uid: string) {
    super();
    if (typeof window !== "undefined") window.addEventListener("storage", this.onStorage);
  }

  private get keyPrefix() {
    return `${PREFIX}${this.uid}:`;
  }

  private load(path: string): Map<string, BaseDoc> {
    let m = this.cache.get(path);
    if (!m) {
      m = new Map();
      try {
        const raw = localStorage.getItem(this.keyPrefix + path);
        if (raw) for (const d of JSON.parse(raw) as BaseDoc[]) m.set(d.id, d);
      } catch (e) {
        console.warn("[local store] failed to read", path, e);
      }
      this.cache.set(path, m);
    }
    return m;
  }

  private persist(path: string) {
    const m = this.load(path);
    try {
      localStorage.setItem(this.keyPrefix + path, JSON.stringify([...m.values()]));
    } catch (e) {
      this.reportError(e);
    }
  }

  private notify(path: string) {
    const ws = this.watchers.get(path);
    if (!ws) return;
    queueMicrotask(() => ws.forEach((w) => w()));
  }

  private watch(path: string, fn: () => void) {
    let ws = this.watchers.get(path);
    if (!ws) this.watchers.set(path, (ws = new Set()));
    ws.add(fn);
    return () => ws!.delete(fn);
  }

  protected rawSubscribe(path: string, opts: QueryOpts | undefined, next: (docs: BaseDoc[]) => void) {
    const emit = () => next(applyQuery([...this.load(path).values()], opts).map((d) => ({ ...d })));
    queueMicrotask(emit);
    return this.watch(path, emit);
  }

  protected rawSubscribeDoc(path: string, id: string, next: (doc: BaseDoc | null) => void) {
    const emit = () => {
      const d = this.load(path).get(id);
      next(d ? { ...d } : null);
    };
    queueMicrotask(emit);
    return this.watch(path, emit);
  }

  async list<T extends BaseDoc>(path: string, opts?: QueryOpts): Promise<T[]> {
    return applyQuery([...this.load(path).values()] as T[], opts).map((d) => ({ ...d }));
  }

  async get<T extends BaseDoc>(path: string, id: string): Promise<T | null> {
    const d = this.load(path).get(id);
    return d ? ({ ...d } as T) : null;
  }

  protected async write(ops: BatchOp[]) {
    const touched = new Set<string>();
    for (const op of ops) {
      const m = this.load(op.path);
      if (op.type === "delete") m.delete(op.id);
      else {
        const prev = op.type === "update" || op.merge ? m.get(op.id) : undefined;
        m.set(op.id, { ...(prev ?? {}), ...op.data, id: op.id } as BaseDoc);
      }
      touched.add(op.path);
    }
    for (const p of touched) {
      this.persist(p);
      this.notify(p);
    }
  }

  /** Every collection path stored for this user (used by export / wipe). */
  paths(): string[] {
    const out: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(this.keyPrefix)) out.push(k.slice(this.keyPrefix.length));
    }
    return out;
  }
}
