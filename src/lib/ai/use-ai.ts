"use client";

import { useMemo } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { useProfile, useStore } from "@/components/providers/data-provider";
import type { Dict } from "../i18n/en";
import { useI18n } from "../prefs";
import type { AIProviderId, Profile } from "../types";
import { fmt } from "../utils";
import { buildSystemPrompt } from "./persona";
import { AIError, completeJSON, type ProviderConfig } from "./providers";
import { runTool, type ToolContext } from "./tools";

export function useAI() {
  const { profile, updateProfile } = useProfile();
  const store = useStore();
  const { getIdToken } = useAuth();
  const { locale } = useI18n();
  return useMemo(() => {
    const cfg = (provider: AIProviderId = profile.aiProvider): ProviderConfig => ({ provider, profile, getIdToken });
    const toolCtx: ToolContext = { store, profile, updateProfile, locale };
    return { cfg, toolCtx, profile, locale };
  }, [profile, updateProfile, store, getIdToken, locale]);
}

export function aiErrorMessage(e: unknown, t: Dict, profile: Profile) {
  if (e instanceof AIError) {
    if (e.code === "no-key") return t.coach.errors.noKey;
    if (e.code === "ollama-unreachable") return fmt(t.coach.errors.ollamaDown, { url: profile.ollamaUrl });
    if (e.code === "aborted") return "";
    return fmt(t.coach.errors.generic, { msg: e.message });
  }
  return fmt(t.coach.errors.generic, { msg: (e as Error)?.message ?? String(e) });
}

const TASKS_SCHEMA = {
  type: "object",
  properties: {
    tasks: {
      type: "array",
      items: {
        type: "object",
        properties: { title: { type: "string" }, isMinimum: { type: "boolean" } },
        required: ["title", "isMinimum"],
      },
    },
  },
  required: ["tasks"],
};

/** Asks the model for a short, realistic task plan for `date`, grounded in today's overview. */
export async function suggestTasks(
  ai: ReturnType<typeof useAI>,
  opts: { date: string; note?: string; signal?: AbortSignal },
): Promise<{ title: string; isMinimum: boolean }[]> {
  const overview = await runTool("get_overview", {}, ai.toolCtx).catch(() => ({}));
  const tracks = await runTool("list_tracks", {}, ai.toolCtx).catch(() => []);
  const lang = ai.locale === "id" ? "Indonesian (casual)" : "English";
  const system = buildSystemPrompt({ profile: ai.profile, persona: ai.profile.persona, locale: ai.locale }) + "\n\nRespond with JSON only.";
  const prompt = `Propose the task plan for ${opts.date}.
Context (today's overview): ${JSON.stringify(overview)}
Active tracks: ${JSON.stringify(tracks)}
${opts.note ? `Extra notes from the user's review: ${opts.note}` : ""}
Rules: 3–6 tasks, each concrete and starting with a verb, written in ${lang}. Mark 1–3 as isMinimum (small enough to finish on a bad day). Continue unfinished minimum targets and tracks' next steps where it makes sense. If energy is low (≤2), keep it light and include real rest.`;
  const res = await completeJSON<{ tasks?: { title?: string; isMinimum?: boolean }[] }>(ai.cfg(), {
    system,
    prompt,
    schema: TASKS_SCHEMA,
    signal: opts.signal,
  });
  return (res.tasks ?? [])
    .filter((x) => typeof x.title === "string" && x.title.trim())
    .slice(0, 8)
    .map((x) => ({ title: x.title!.trim(), isMinimum: !!x.isMinimum }));
}
