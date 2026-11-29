"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { TxEditor } from "@/components/features/finance/tx-editor";
import { StudyEditor } from "@/components/features/knowledge/study-editor";
import { LogEditor } from "@/components/features/progress/log-editor";
import { TaskEditor } from "@/components/features/today/task-editor";
import type { ActivityLog, Task, Transaction, TxType } from "@/lib/types";

type Quick =
  | { kind: "task"; task?: Task | null; date?: string; isMinimum?: boolean }
  | { kind: "log"; log?: ActivityLog | null; trackId?: string | null; date?: string; title?: string }
  | { kind: "tx"; tx?: Transaction | null; type?: TxType; category?: string }
  | { kind: "study"; topicId?: string; courseId?: string };

const QuickCtx = createContext<((q: Quick) => void) | null>(null);

/** One place that owns the shared editors, so any page (or the AI) can open them. */
export function QuickActionsProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Quick | null>(null);
  const close = useCallback(() => setCurrent(null), []);
  const open = useCallback((q: Quick) => setCurrent(q), []);
  const value = useMemo(() => open, [open]);

  return (
    <QuickCtx.Provider value={value}>
      {children}
      <TaskEditor
        open={current?.kind === "task"}
        onClose={close}
        task={current?.kind === "task" ? current.task : null}
        defaults={current?.kind === "task" ? { date: current.date, isMinimum: current.isMinimum } : undefined}
      />
      <LogEditor
        open={current?.kind === "log"}
        onClose={close}
        log={current?.kind === "log" ? current.log : null}
        defaults={current?.kind === "log" ? { trackId: current.trackId, date: current.date, title: current.title } : undefined}
      />
      <TxEditor
        open={current?.kind === "tx"}
        onClose={close}
        tx={current?.kind === "tx" ? current.tx : null}
        defaults={current?.kind === "tx" ? { type: current.type, category: current.category } : undefined}
      />
      <StudyEditor
        open={current?.kind === "study"}
        onClose={close}
        defaults={current?.kind === "study" ? { topicId: current.topicId, courseId: current.courseId } : undefined}
      />
    </QuickCtx.Provider>
  );
}

export function useQuick() {
  const ctx = useContext(QuickCtx);
  if (!ctx) throw new Error("useQuick must be used inside QuickActionsProvider");
  return ctx;
}
