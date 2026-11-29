import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  where,
  writeBatch,
  type Firestore,
  type Query,
  type QueryConstraint,
} from "firebase/firestore";
import type { BaseDoc } from "../types";
import { DataStore, type BatchOp, type QueryOpts } from "./store";

/** Firestore backend. Data lives under users/{uid}/… and is guarded by firestore.rules. */
export class FirestoreStore extends DataStore {
  readonly kind = "firebase" as const;

  constructor(
    private db: Firestore,
    private uid: string,
  ) {
    super();
  }

  private col(path: string) {
    return collection(this.db, "users", this.uid, ...path.split("/"));
  }

  private q(path: string, opts?: QueryOpts): Query {
    const cons: QueryConstraint[] = [];
    for (const [f, op, v] of opts?.where ?? []) cons.push(where(f, op, v));
    if (opts?.orderBy) cons.push(orderBy(opts.orderBy[0], opts.orderBy[1]));
    if (opts?.limit) cons.push(limit(opts.limit));
    const ref = this.col(path);
    return cons.length ? query(ref, ...cons) : ref;
  }

  protected rawSubscribe(path: string, opts: QueryOpts | undefined, next: (docs: BaseDoc[]) => void, fail: (e: Error) => void) {
    return onSnapshot(
      this.q(path, opts),
      (snap) => next(snap.docs.map((d) => ({ ...d.data(), id: d.id }))),
      fail,
    );
  }

  protected rawSubscribeDoc(path: string, id: string, next: (doc: BaseDoc | null) => void, fail: (e: Error) => void) {
    return onSnapshot(
      doc(this.col(path), id),
      (snap) => {
        // A "missing" answer from the local cache isn't authoritative — wait for the server,
        // otherwise first-run bootstrap code could overwrite data that exists remotely.
        if (!snap.exists() && snap.metadata.fromCache) return;
        next(snap.exists() ? { ...snap.data(), id: snap.id } : null);
      },
      fail,
    );
  }

  async list<T extends BaseDoc>(path: string, opts?: QueryOpts): Promise<T[]> {
    const snap = await getDocs(this.q(path, opts));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as T);
  }

  async get<T extends BaseDoc>(path: string, id: string): Promise<T | null> {
    const snap = await getDoc(doc(this.col(path), id));
    return snap.exists() ? ({ ...snap.data(), id: snap.id } as T) : null;
  }

  protected async write(ops: BatchOp[]) {
    // Firestore batches cap at 500 operations.
    for (let i = 0; i < ops.length; i += 450) {
      const batch = writeBatch(this.db);
      for (const op of ops.slice(i, i + 450)) {
        const ref = doc(this.col(op.path), op.id);
        if (op.type === "set") batch.set(ref, op.data, { merge: !!op.merge });
        else if (op.type === "update") batch.set(ref, op.data, { merge: true });
        else batch.delete(ref);
      }
      await batch.commit();
    }
  }
}
