import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

export type AiTaskType = "heavy" | "lite" | "vision" | "structured" | "tts";

export const LITE_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview"
];

export const REASONING_STRUCTURED_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash",
  "gemini-4-hydrogen"
];

export const VISION_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.8-flash"
];

export const TTS_MODELS = [
  "gemini-3.8-flash-tts"
];

export interface AiRouterParams {
  taskType?: AiTaskType;
  prompt?: string;
  contents?: any;
  config?: any;
  systemInstruction?: string;
  responseSchema?: any;
  modelChain?: string[];
  aiClient?: any;
  keyOverride?: string;
}

export interface AiRouterResponse {
  text: string;
  data?: any;
  modelUsed?: string;
  raw?: any;
}

let keyIndex = 0;
const disabledKeysMap = new Map<string, number>();

export function getApiKeysPool(): string[] {
  const envKeys = process.env.GEMINI_API_KEYS || process.env.GEMINI_API_KEY || "";
  return envKeys
    .replace(/^["']|["']$/g, "")
    .split(",")
    .map(k => k.trim().replace(/^["']|["']$/g, ""))
    .filter(Boolean);
}

export function getGenAIClient(keyOverride?: string): GoogleGenAI | null {
  const pool = getApiKeysPool();
  if (pool.length === 0) {
    return null;
  }
  const selectedKey = keyOverride || pool[keyIndex % pool.length];
  return new GoogleGenAI({
    apiKey: selectedKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function selectModelChain(taskType: AiTaskType = "lite", explicitChain?: string[]): string[] {
  if (explicitChain && explicitChain.length > 0) return explicitChain;
  switch (taskType) {
    case "heavy":
    case "structured":
      return REASONING_STRUCTURED_MODELS;
    case "vision":
      return VISION_MODELS;
    case "tts":
      return TTS_MODELS;
    case "lite":
    default:
      return LITE_MODELS;
  }
}

/**
 * Intelligent Multi-Model AI Router
 * Tiered dispatch based on task complexity (heavy vs lite vs vision)
 */
export async function aiRouter(params: AiRouterParams): Promise<AiRouterResponse> {
  const taskType = params.taskType || "lite";
  const modelsChain = selectModelChain(taskType, params.modelChain);
  const keysPool = getApiKeysPool();
  const totalKeys = Math.max(1, keysPool.length);
  const now = Date.now();

  let contents = params.contents;
  if (!contents && params.prompt) {
    contents = [{ parts: [{ text: params.prompt }] }];
  } else if (typeof contents === "string") {
    contents = [{ parts: [{ text: contents }] }];
  }

  const baseConfig: any = { ...(params.config || {}) };
  if (params.systemInstruction && !baseConfig.systemInstruction) {
    baseConfig.systemInstruction = params.systemInstruction;
  }
  if (params.responseSchema && !baseConfig.responseSchema) {
    baseConfig.responseSchema = params.responseSchema;
    if (!baseConfig.responseMimeType) {
      baseConfig.responseMimeType = "application/json";
    }
  }

  // If no API keys available or simulation environment
  if (keysPool.length === 0 && !params.aiClient) {
    console.warn(`[aiRouter] No GEMINI_API_KEY available. Returning structured simulation response for taskType=${taskType}`);
    return {
      text: "{}",
      data: {},
      modelUsed: "mock-simulation"
    };
  }

  let lastError: any = null;

  for (let keyStep = 0; keyStep < totalKeys; keyStep++) {
    const kIdx = (keyIndex + keyStep) % totalKeys;
    const activeKey = keysPool[kIdx];

    if (activeKey && disabledKeysMap.has(activeKey)) {
      const disabledUntil = disabledKeysMap.get(activeKey)!;
      if (now < disabledUntil) continue;
      disabledKeysMap.delete(activeKey);
    }

    const client = params.aiClient || (activeKey ? getGenAIClient(activeKey) : null);
    if (!client) continue;

    for (const model of modelsChain) {
      try {
        const isGen4 = model.startsWith("gemini-4-");
        const isReasoning = model === "gemini-3.8-flash" || model === "gemini-4-hydrogen" || model === "gemini-3-flash-preview";
        const reqConfig = { ...baseConfig };

        if (taskType === "heavy" || isReasoning || isGen4) {
          if (isGen4 && reqConfig.thinkingConfig && "thinkingBudget" in reqConfig.thinkingConfig) {
            const { thinkingBudget: _tb, ...restThinking } = reqConfig.thinkingConfig;
            reqConfig.thinkingConfig = restThinking;
          }
          if (!reqConfig.thinkingConfig) {
            reqConfig.thinkingConfig = { thinkingLevel: "LOW" };
          } else if (isGen4 && reqConfig.thinkingConfig.thinkingLevel === "MINIMAL") {
            reqConfig.thinkingConfig = { ...reqConfig.thinkingConfig, thinkingLevel: "LOW" };
          }
        }

        let timerId: ReturnType<typeof setTimeout> | undefined;
        const res = await Promise.race([
          client.models.generateContent({
            model,
            contents,
            config: reqConfig
          }),
          new Promise<never>((_, reject) => {
            timerId = setTimeout(
              () => reject(new Error(`aiRouter timeout after 60000ms on ${model}`)),
              60000
            );
          })
        ]).finally(() => {
          if (timerId) clearTimeout(timerId);
        });

        keyIndex = (kIdx + 1) % totalKeys;
        const resText = typeof res?.text === "string" ? res.text : (res?.text?.() || "");

        let parsedData: any = null;
        if (reqConfig.responseMimeType === "application/json" || /^\s*[\{\[]/.test(resText)) {
          try {
            const cleanJson = resText.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```\s*$/, "").trim();
            parsedData = JSON.parse(cleanJson);
          } catch {
            // keep parsedData null
          }
        }

        return {
          text: resText,
          data: parsedData,
          modelUsed: model,
          raw: res
        };
      } catch (err: any) {
        lastError = err;
        const msg = String(err?.message || err);
        console.warn(`[aiRouter] Model ${model} failed (key #${kIdx + 1}): ${msg.substring(0, 100)}`);
        if (msg.includes("402") || msg.includes("Prepayment") || msg.includes("Quota")) {
          if (activeKey) disabledKeysMap.set(activeKey, Date.now() + 5 * 60 * 1000);
          break;
        }
      }
    }
  }

  console.warn("[aiRouter] All models and keys exhausted or failed. Returning safe fallback.");
  return {
    text: "{}",
    data: {},
    modelUsed: "fallback-empty",
    raw: lastError
  };
}
