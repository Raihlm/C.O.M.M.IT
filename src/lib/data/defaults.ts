import { COL } from "./collections";
import type { Profile } from "../types";

export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";
export const DEFAULT_OLLAMA_MODEL = "qwen3.5:latest";
export const DEFAULT_OLLAMA_URL = "http://localhost:11434";

export const DEFAULT_PROFILE: Omit<Profile, "id"> = {
  displayName: "",
  locale: "id",
  theme: "dark",
  currency: "IDR",
  dailyBudget: 100_000,
  maxRiskPct: 20,
  aiProvider: "gemini",
  persona: "bro",
  ollamaUrl: DEFAULT_OLLAMA_URL,
  ollamaModel: DEFAULT_OLLAMA_MODEL,
  geminiModel: DEFAULT_GEMINI_MODEL,
  aboutMe: "",
  memories: [],
  onboarded: false,
};

/** Collections owned by a user — used for export, import and wipe. */
export const USER_COLLECTIONS = Object.values(COL);
