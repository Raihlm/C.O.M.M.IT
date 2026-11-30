import { GoogleGenAI, type Content, type Part } from "@google/genai";
import { createRemoteJWKSet, jwtVerify } from "jose";

/* Server-side proxy to the Gemini API. The API key never reaches the browser.
 * When Firebase is configured, callers must send a valid Firebase ID token. */

type Msg =
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; toolCalls?: { id: string; name: string; args: Record<string, unknown> }[]; providerParts?: Part[] }
  | { role: "tool"; toolCallId: string; name: string; content: string };

interface Body {
  model?: string;
  system?: string;
  messages?: Msg[];
  tools?: { name: string; description: string; inputSchema: Record<string, unknown> }[];
  json?: { schema: Record<string, unknown> };
}

const DEFAULT_MODEL = process.env.GEMINI_MODEL || "gemini-3.1-flash-lite";
const PROJECT_ID = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

async function authorized(req: Request) {
  if (!PROJECT_ID) return true; // local mode: no Firebase, nothing to verify against
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return false;
  try {
    await jwtVerify(token, JWKS, { issuer: `https://securetoken.google.com/${PROJECT_ID}`, audience: PROJECT_ID });
    return true;
  } catch {
    return false;
  }
}

function toContents(messages: Msg[]): Content[] {
  const out: Content[] = [];
  const push = (role: "user" | "model", parts: Part[]) => {
    const last = out[out.length - 1];
    if (last && last.role === role) last.parts = [...(last.parts ?? []), ...parts];
    else out.push({ role, parts });
  };
  for (const m of messages) {
    if (m.role === "user") push("user", [{ text: m.content }]);
    else if (m.role === "assistant") {
      if (m.providerParts?.length) push("model", m.providerParts);
      else {
        const parts: Part[] = [];
        if (m.content) parts.push({ text: m.content });
        for (const c of m.toolCalls ?? []) parts.push({ functionCall: { id: c.id, name: c.name, args: c.args } });
        if (parts.length) push("model", parts);
      }
    } else {
      let response: Record<string, unknown>;
      try {
        const parsed = JSON.parse(m.content);
        response = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : { output: parsed };
      } catch {
        response = { output: m.content };
      }
      push("user", [{ functionResponse: { id: m.toolCallId, name: m.name, response } }]);
    }
  }
  return out;
}

/** Merge streamed text fragments, keeping parts that carry thought signatures intact. */
function mergeParts(parts: Part[]): Part[] {
  const out: Part[] = [];
  for (const p of parts) {
    const last = out[out.length - 1];
    const plainText = typeof p.text === "string" && !p.thought && !p.thoughtSignature && !p.functionCall;
    const lastPlain = last && typeof last.text === "string" && !last.thought && !last.thoughtSignature && !last.functionCall;
    if (plainText && lastPlain) last.text += p.text!;
    else out.push({ ...p });
  }
  return out;
}

export async function POST(req: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return Response.json({ error: "no-key", message: "GEMINI_API_KEY is not set" }, { status: 503 });
  if (!(await authorized(req))) return Response.json({ error: "unauthorized" }, { status: 401 });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return Response.json({ error: "bad-request" }, { status: 400 });
  }
  const messages = (body.messages ?? []).slice(-40);
  if (!messages.length) return Response.json({ error: "bad-request", message: "messages required" }, { status: 400 });

  const ai = new GoogleGenAI({ apiKey });
  const model = body.model?.trim() || DEFAULT_MODEL;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (ev: Record<string, unknown>) => controller.enqueue(encoder.encode(JSON.stringify(ev) + "\n"));
      const collected: Part[] = [];
      try {
        const res = await ai.models.generateContentStream({
          model,
          contents: toContents(messages),
          config: {
            systemInstruction: body.system,
            temperature: body.json ? 0.6 : 0.8,
            ...(body.json
              ? { responseMimeType: "application/json", responseJsonSchema: body.json.schema }
              : body.tools?.length
                ? {
                    tools: [
                      {
                        functionDeclarations: body.tools.map((t) => ({
                          name: t.name,
                          description: t.description,
                          parametersJsonSchema: t.inputSchema,
                        })),
                      },
                    ],
                  }
                : {}),
          },
        });
        for await (const chunk of res) {
          const parts = chunk.candidates?.[0]?.content?.parts ?? [];
          for (const p of parts) {
            collected.push(p);
            if (p.functionCall?.name) send({ t: "call", id: p.functionCall.id, name: p.functionCall.name, args: p.functionCall.args ?? {} });
            else if (typeof p.text === "string" && p.text && !p.thought) send({ t: "text", v: p.text });
          }
        }
        send({ t: "parts", parts: mergeParts(collected) });
        send({ t: "done" });
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        send({ t: "error", message: message.slice(0, 500) });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
  });
}
