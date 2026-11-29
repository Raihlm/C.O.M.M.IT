"use client";

import { useState } from "react";

/** Form state that re-initialises every time a dialog opens (React's "adjust state on prop change" pattern). */
export function useResetOnOpen<T>(open: boolean, init: () => T) {
  const [state, setState] = useState<T>(init);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setState(init());
  }
  return [state, setState] as const;
}
