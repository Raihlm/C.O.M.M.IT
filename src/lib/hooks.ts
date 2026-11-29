"use client";

import { useSyncExternalStore } from "react";
import { todayKey } from "./utils";

/* Calendar day that rolls over at midnight. Only meaningful in the browser. */
function subscribeMinute(cb: () => void) {
  const id = setInterval(cb, 30_000);
  const onVis = () => document.visibilityState === "visible" && cb();
  document.addEventListener("visibilitychange", onVis);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onVis);
  };
}

export function useToday() {
  return useSyncExternalStore(subscribeMinute, todayKey, () => "");
}

/** Current hour (0-23), refreshed every 30s — for greetings and "evening review" prompts. */
export function useHour() {
  return useSyncExternalStore(subscribeMinute, () => new Date().getHours(), () => 12);
}
