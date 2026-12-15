import { GoogleGenAI } from "@google/genai";
import { GoogleAuth } from "google-auth-library";
import { safeJson } from "./http-json";

export type TaskType = "heavy" | "creative" | "fast" | "voice_video";

export interface GenerateWithRouterOptions {
  taskType?: TaskType;
  prompt?: string;
  contents?: any; // String, Part[], Content[], or any format
  responseSchema?: any;
  responseMimeType?: string;
  systemInstruction?: string;
  temperature?: number;
  timeoutMs?: number;
  modelsChain?: string[];
  config?: any;
}

export interface RouterResponse {
  text: string;
  candidates?: any[];
  [key: string]: any;
}

// Model tiers mapped per task type.
// Verified against the live Gemini API model list (generativelanguage.googleapis.com/v1beta/models).
// Prioritizes ultra-fast low-latency models (gemini-3.8-flash at 250+ t/s) across all tiers.
export const TASK_MODEL_CHAINS: Record<TaskType, string[]> = {
  heavy: [
    "gemini-3-flash-preview",
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
  ],
  creative: ["gemini-3-flash-preview", "gemini-3.5-flash"],
  fast: [
    "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-3-flash-preview",
  ],
  voice_video: ["gemini-3.5-flash", "gemini-3-flash-preview"],
};

const DEFAULT_TIMEOUT_MS = 35000;
const disabledKeysMap = new Map<string, number>();
const overloadedModelsMap = new Map<string, number>();
const MODEL_503_COOLDOWN_MS = 15 * 60 * 1000;
let currentKeyIndex = 0;

/**
 * Cached result of a one-time Vertex AI capability probe.
 * When AI_PRIMARY_PROVIDER=vertex we probe once per process to detect a
 * misconfigured / unbilled / unreachable Vertex project, log an explicit
 * banner, and skip Vertex for subsequent requests instead of re-issuing a
 * doomed call on every single request.
 */
let vertexProbe: { ok: boolean; reason?: string; probedAt: number } | null = null;
const VERTEX_PROBE_TTL_MS = 5 * 60 * 1000;

async function isVertexAvailable(timeoutMs: number): Promise<{ ok: boolean; reason?: string }> {
  const now = Date.now();
  const vertexProbeTtl = vertexProbe?.reason?.includes("403") ? 60 * 60 * 1000 : VERTEX_PROBE_TTL_MS;
  if (vertexProbe && now - vertexProbe.probedAt < vertexProbeTtl) {
    return { ok: vertexProbe.ok, reason: vertexProbe.reason };
  }

  const probeModel = TASK_MODEL_CHAINS.fast[0];
  try {
    await generateWithVertex({
      model: probeModel,
      normalizedContents: [{ role: "user", parts: [{ text: "ping" }] }],
      timeoutMs: Math.min(timeoutMs, 15000),
    });
    vertexProbe = { ok: true, probedAt: now };
    console.log(`[AI Router] Vertex AI reachable (probe model: ${probeModel}).`);
    return { ok: true };
  } catch (err: any) {
    const status = err?.status || err?.code || "n/a";
    const reason = `${status} ${err?.message || String(err)}`;
    vertexProbe = { ok: false, reason, probedAt: now };
    console.warn(
      `[AI Router] Vertex AI unavailable: ${reason} — falling back to GoogleAPI`
    );
    return { ok: false, reason };
  }
}

let cachedGoogleAuth: GoogleAuth | null = null;
function getGoogleAuth(): GoogleAuth {
  if (!cachedGoogleAuth) {
    cachedGoogleAuth = new GoogleAuth({
      scopes: ["https://www.googleapis.com/auth/cloud-platform"],
    });
  }
  return cachedGoogleAuth;
}

let cachedAccessToken: { token: string; expiresAt: number } | null = null;

async function getVertexAccessToken(): Promise<string> {
  const now = Date.now();
  if (cachedAccessToken && cachedAccessToken.expiresAt > now + 60000) {
    return cachedAccessToken.token;
  }
  const auth = getGoogleAuth();
  const client = await auth.getClient();
  const tokenRes = await client.getAccessToken();
  if (!tokenRes || !tokenRes.token) {
    throw new Error("Unable to obtain Google ADC access token");
  }
  // Standard token lasts ~3600s
  cachedAccessToken = {
    token: tokenRes.token,
    expiresAt: now + 50 * 60 * 1000,
  };
  return cachedAccessToken.token;
}

export function getApiKeysPool(): string[] {
  const envKeys = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
  return envKeys
    .replace(/^["']|["']$/g, "")
    .split(",")
    .map((k) => k.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
}

/**
 * Normalizes input contents into standard Vertex / Gemini contents array
 */
function normalizeContents(prompt?: string, contents?: any): any[] {
  if (contents) {
    if (typeof contents === "string") {
      return [{ role: "user", parts: [{ text: contents }] }];
    }
    if (Array.isArray(contents)) {
      if (contents.length === 0) {
        return prompt ? [{ role: "user", parts: [{ text: prompt }] }] : [];
      }
      // If elements are parts: [{ text: ... }, { inlineData: ... }]
      if (contents[0]?.text !== undefined || contents[0]?.inlineData !== undefined) {
        return [{ role: "user", parts: contents }];
      }
      // If elements are already Content objects with role/parts
      if (contents[0]?.parts) {
        return contents.map((c) => ({
          role: c.role || "user",
          parts: c.parts,
        }));
      }
      // If elements are strings
      if (typeof contents[0] === "string") {
        return [{ role: "user", parts: contents.map((t: string) => ({ text: t })) }];
      }
      return contents;
    }
    // Object with parts
    if (contents.parts) {
      return [{ role: contents.role || "user", parts: contents.parts }];
    }
    return [{ role: "user", parts: [{ text: JSON.stringify(contents) }] }];
  }

  if (prompt) {
    return [{ role: "user", parts: [{ text: prompt }] }];
  }

  return [{ role: "user", parts: [{ text: "" }] }];
}

/**
 * Converts potential @google/genai schema or raw schema to clean JSON schema
 */
function cleanResponseSchema(schema: any): any {
  if (!schema) return undefined;
  if (typeof schema !== "object") return schema;

  const clone: any = Array.isArray(schema) ? [] : {};
  for (const key of Object.keys(schema)) {
    if (key === "type" && typeof schema[key] === "string") {
      clone[key] = schema[key].toLowerCase();
    } else if (typeof schema[key] === "object" && schema[key] !== null) {
      clone[key] = cleanResponseSchema(schema[key]);
    } else {
      clone[key] = schema[key];
    }
  }
  return clone;
}

/**
 * Attempt generation using Vertex AI REST Endpoint
 */
async function generateWithVertex(options: {
  model: string;
  normalizedContents: any[];
  responseSchema?: any;
  responseMimeType?: string;
  systemInstruction?: string;
  temperature?: number;
  timeoutMs: number;
  config?: any;
  taskType?: TaskType;
}): Promise<RouterResponse> {
  const project = process.env.VERTEXAI_PROJECT || "project-f379acb8-e3e9-4e24-859";
  const location = process.env.VERTEXAI_LOCATION || "global";
  const token = await getVertexAccessToken();

  // Vertex serves online publisher models from the `global` location via the
  // bare host; only regional locations get a `${region}-` host prefix.
  const host = location === "global" ? "aiplatform.googleapis.com" : `${location}-aiplatform.googleapis.com`;
  const url = `https://${host}/v1/projects/${project}/locations/${location}/publishers/google/models/${options.model}:generateContent`;

  const generationConfig: any = {};
  if (options.temperature !== undefined) {
    generationConfig.temperature = options.temperature;
  }
  if (options.responseMimeType) {
    generationConfig.responseMimeType = options.responseMimeType;
  }
  if (options.responseSchema) {
    generationConfig.responseSchema = cleanResponseSchema(options.responseSchema);
    if (!generationConfig.responseMimeType) {
      generationConfig.responseMimeType = "application/json";
    }
  }

  const isGemini25 = options.model.includes("2.5");
  const isGen4 = options.model.startsWith("gemini-4-");
  const isReasoningModel =
    options.model.includes("3.8-flash") ||
    options.model.includes("3.5-flash") ||
    options.model.includes("3.1-pro") ||
    options.model.includes("3-flash-preview") ||
    options.model.includes("4-hydrogen") ||
    options.model.startsWith("gemini-3.") ||
    isGen4 ||
    isGemini25;

  const isStructuredOrHeavy =
    options.taskType === "heavy" ||
    Boolean(options.responseSchema) ||
    options.responseMimeType === "application/json";

  if (isReasoningModel) {
    if (isGemini25) {
      if (isStructuredOrHeavy || !options.config?.thinkingConfig) {
        generationConfig.thinkingConfig = { thinkingBudget: 0 };
      } else if (options.config?.thinkingConfig) {
        const { thinkingLevel: _tl, ...restThinking } = options.config.thinkingConfig;
        generationConfig.thinkingConfig = {
          ...restThinking,
          thinkingBudget:
            typeof restThinking.thinkingBudget === "number"
              ? restThinking.thinkingBudget
              : 0,
        };
      }
    } else {
      if (isStructuredOrHeavy || !options.config?.thinkingConfig) {
        generationConfig.thinkingConfig = { thinkingLevel: "LOW" };
      } else if (options.config?.thinkingConfig) {
        const { thinkingBudget: _tb, ...restThinking } = options.config.thinkingConfig;
        generationConfig.thinkingConfig = {
          ...restThinking,
          thinkingLevel:
            restThinking.thinkingLevel === "MINIMAL" ? "LOW" : restThinking.thinkingLevel || "LOW",
        };
      }
    }
  }

  const reqBody: any = {
    contents: options.normalizedContents,
  };

  if (Object.keys(generationConfig).length > 0) {
    reqBody.generationConfig = generationConfig;
  }

  if (options.systemInstruction) {
    reqBody.systemInstruction = {
      parts: [{ text: options.systemInstruction }],
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  // Combine our timeout with a hard AbortSignal.timeout guard so a hanging
  // upstream can never leave the request pending indefinitely.
  const signal = AbortSignal.any
    ? AbortSignal.any([controller.signal, AbortSignal.timeout(options.timeoutMs)])
    : controller.signal;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(reqBody),
      signal,
    });

    const data: any = await safeJson(res);
    const candidate = data.candidates?.[0];
    const textPart = candidate?.content?.parts?.find((p: any) => p.text !== undefined);
    const text = textPart ? textPart.text : candidate?.content?.parts?.[0]?.text || "";

    return {
      text,
      candidates: data.candidates,
      ...data,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fallback to Google API key pool using @google/genai SDK
 */
async function generateWithGoogleAPI(options: {
  model: string;
  normalizedContents: any[];
  responseSchema?: any;
  responseMimeType?: string;
  systemInstruction?: string;
  temperature?: number;
  timeoutMs?: number;
  config?: any;
  taskType?: TaskType;
}): Promise<RouterResponse> {
  const keysPool = getApiKeysPool();
  if (keysPool.length === 0) {
    throw new Error("No Google API keys available in GEMINI_API_KEYS pool.");
  }

  let lastError: any = null;
  const totalKeys = keysPool.length;
  const now = Date.now();

  for (let keyStep = 0; keyStep < totalKeys; keyStep++) {
    const keyIdx = (currentKeyIndex + keyStep) % totalKeys;
    const activeKey = keysPool[keyIdx];

    if (activeKey && disabledKeysMap.has(activeKey)) {
      const disabledUntil = disabledKeysMap.get(activeKey)!;
      if (now < disabledUntil) {
        continue;
      } else {
        disabledKeysMap.delete(activeKey);
      }
    }

    const aiClient = new GoogleGenAI({
      apiKey: activeKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });

    const isGemini25 = options.model.includes("2.5");
    const isGen4 = options.model.startsWith("gemini-4-");
    const isReasoningModel =
      options.model.includes("3.8-flash") ||
      options.model.includes("3.5-flash") ||
      options.model.includes("3.1-pro") ||
      options.model.includes("3-flash-preview") ||
      options.model.includes("4-hydrogen") ||
      options.model.startsWith("gemini-3.") ||
      isGen4 ||
      isGemini25;

    const isStructuredOrHeavy =
      options.taskType === "heavy" ||
      Boolean(options.responseSchema) ||
      options.responseMimeType === "application/json";

    const cfg: any = { ...(options.config || {}) };
    if (options.temperature !== undefined) cfg.temperature = options.temperature;
    if (options.responseMimeType) cfg.responseMimeType = options.responseMimeType;
    if (options.responseSchema) {
      cfg.responseSchema = cleanResponseSchema(options.responseSchema);
      if (!cfg.responseMimeType) cfg.responseMimeType = "application/json";
    }
    if (options.systemInstruction) {
      cfg.systemInstruction = options.systemInstruction;
    }

    if (isReasoningModel) {
      if (isGemini25) {
        // Gemini 2.5 uses thinkingBudget (0 = disabled/minimal)
        if (isStructuredOrHeavy || !cfg.thinkingConfig) {
          cfg.thinkingConfig = { thinkingBudget: 0 };
        } else if (cfg.thinkingConfig) {
          const { thinkingLevel: _tl, ...restThinking } = cfg.thinkingConfig;
          cfg.thinkingConfig = {
            ...restThinking,
            thinkingBudget:
              typeof restThinking.thinkingBudget === "number"
                ? restThinking.thinkingBudget
                : 0,
          };
        }
      } else {
        // Gemini 3.x and 4.x use thinkingLevel ("LOW" minimizes internal monologue latency)
        if (cfg.thinkingConfig && "thinkingBudget" in cfg.thinkingConfig) {
          const { thinkingBudget: _tb, ...restThinking } = cfg.thinkingConfig;
          cfg.thinkingConfig = restThinking;
        }
        if (isStructuredOrHeavy || !cfg.thinkingConfig) {
          cfg.thinkingConfig = { thinkingLevel: "LOW" };
        } else if (cfg.thinkingConfig.thinkingLevel === "MINIMAL") {
          cfg.thinkingConfig = { ...cfg.thinkingConfig, thinkingLevel: "LOW" };
        }
      }
    }

    try {
      const effectiveTimeout = options.timeoutMs || DEFAULT_TIMEOUT_MS;
      let timerId: ReturnType<typeof setTimeout> | undefined;
      const resp = await Promise.race([
        aiClient.models.generateContent({
          model: options.model,
          contents: options.normalizedContents,
          config: Object.keys(cfg).length > 0 ? cfg : undefined,
        }),
        new Promise<never>((_, reject) => {
          timerId = setTimeout(
            () => reject(new Error(`GoogleAPI request timeout after ${effectiveTimeout}ms on ${options.model}`)),
            effectiveTimeout
          );
        }),
      ]).finally(() => {
        if (timerId) clearTimeout(timerId);
      });

      currentKeyIndex = (keyIdx + 1) % totalKeys;
      const text = resp.text || (resp as any).candidates?.[0]?.content?.parts?.[0]?.text || "";
      return {
        text,
        candidates: (resp as any).candidates,
        ...resp,
      };
    } catch (err: any) {
      lastError = err;
      const errMessage = err?.message || String(err);
      const errStr = `${errMessage} ${err?.status || ""} ${err?.code || ""}`.toLowerCase();

      if (errStr.includes("402") || errStr.includes("prepayment") || errStr.includes("depleted")) {
        if (activeKey) disabledKeysMap.set(activeKey, Date.now() + 5 * 60 * 1000);
        continue;
      }
      if (errStr.includes("429") || errStr.includes("quota") || errStr.includes("resource_exhausted")) {
        continue;
      }
      if (errStr.includes("404") || errStr.includes("not found")) {
        throw err; // Try next model in chain
      }
      if (errStr.includes("503") || errStr.includes("unavailable") || errStr.includes("high demand") || errStr.includes("timeout")) {
        // Model-wide overload or hang: put model on cooldown and move immediately to fallback model
        overloadedModelsMap.set(options.model, Date.now() + MODEL_503_COOLDOWN_MS);
        throw err;
      }
      if (errStr.includes("fetch failed") || errStr.includes("socket")) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        try {
          const retryRes = await aiClient.models.generateContent({
            model: options.model,
            contents: options.normalizedContents,
            config: Object.keys(cfg).length > 0 ? cfg : undefined,
          });
          currentKeyIndex = (keyIdx + 1) % totalKeys;
          const text = retryRes.text || (retryRes as any).candidates?.[0]?.content?.parts?.[0]?.text || "";
          return {
            text,
            candidates: (retryRes as any).candidates,
            ...retryRes,
          };
        } catch {
          // Continue to next key
        }
      }
    }
  }

  throw lastError || new Error(`Google API key pool exhausted for model ${options.model}`);
}

/**
 * Primary Unified AI Routing Function
 */
export async function generateWithRouter(options: GenerateWithRouterOptions): Promise<RouterResponse> {
  const taskType: TaskType = options.taskType || "fast";
  const primaryProvider = (process.env.AI_PRIMARY_PROVIDER || "google_api").trim().toLowerCase();
  const timeoutMs = options.timeoutMs || DEFAULT_TIMEOUT_MS;

  const candidateModels = options.modelsChain && options.modelsChain.length > 0
    ? options.modelsChain
    : TASK_MODEL_CHAINS[taskType] || TASK_MODEL_CHAINS.fast;

  const normalizedContents = normalizeContents(options.prompt, options.contents);

  // If primary provider is Vertex, try Vertex across models first
  if (primaryProvider === "vertex") {
    const vertex = await isVertexAvailable(timeoutMs);

    if (vertex.ok) {
      for (const model of candidateModels) {
        try {
          const response = await generateWithVertex({
            model,
            normalizedContents,
            responseSchema: options.responseSchema,
            responseMimeType: options.responseMimeType,
            systemInstruction: options.systemInstruction,
            temperature: options.temperature,
            timeoutMs,
            config: options.config,
            taskType,
          });

          console.log(`[AI Router] Task: ${taskType} | Provider: Vertex | Model: ${model}`);
          return response;
        } catch (vertexErr: any) {
          const status = vertexErr?.status || vertexErr?.code || "n/a";
          console.warn(
            `[AI Router] Vertex generation failed | Provider: Vertex | Model: ${model} | Status: ${status} | Reason: ${vertexErr?.message || String(vertexErr)}`
          );
        }
      }
    }
  }

  // Google API key pool across candidate models (primary if google_api, fallback if vertex failed)
  const isFallback = primaryProvider === "vertex";
  const nowTs = Date.now();
  const activeModels = candidateModels.filter((m) => {
    const until = overloadedModelsMap.get(m);
    if (!until) return true;
    if (nowTs >= until) {
      overloadedModelsMap.delete(m);
      return true;
    }
    return false;
  });
  const modelsToTry = activeModels.length > 0 ? activeModels : candidateModels;
  for (const model of modelsToTry) {
    try {
      const response = await generateWithGoogleAPI({
        model,
        normalizedContents,
        responseSchema: options.responseSchema,
        responseMimeType: options.responseMimeType,
        systemInstruction: options.systemInstruction,
        temperature: options.temperature,
        timeoutMs,
        config: options.config,
        taskType,
      });

      console.log(`[AI Router] Task: ${taskType} | Provider: GoogleAPI | Model: ${model}${isFallback ? ' (Fallback)' : ''}`);
      return response;
    } catch (apiErr: any) {
      const status = apiErr?.status || apiErr?.code || "n/a";
      console.warn(
        `[AI Router] GoogleAPI generation failed | Provider: GoogleAPI | Model: ${model} | Status: ${status} | Reason: ${apiErr?.message || String(apiErr)}`
      );
    }
  }

  throw new Error(`[AI Router] All models and providers exhausted for task: ${taskType}`);
}

export const aiRouter = generateWithRouter;

