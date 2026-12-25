import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createGroq } from "@ai-sdk/groq";
import { generateText, streamText, type CoreMessage, type LanguageModelV1 } from "ai";
import type { AuthenticatedUser } from "@/lib/auth/middleware";
import type { StoredToolCall, StoredUsage } from "@/lib/db/schema";
import type { CartDto, OrderDto, OrderPreviewDto } from "@/lib/schemas/commerce";
import { AppError } from "@/lib/schemas/errors";
import { estimateUsageCost } from "./cost";
import { loadAgentMemoryContext } from "./memory";
import { buildGenieSystemPrompt } from "./system-prompt";
import { createGenieTools, type AgentToolContext } from "./tools";

export interface GenieTurnResult {
  text: string;
  toolCalls: StoredToolCall[];
  usage: StoredUsage;
  latencyMs: number;
  cart: CartDto | null;
  preview: OrderPreviewDto | null;
  order: OrderDto | null;
  model: string;
}

export interface ModelCandidate {
  provider: "groq" | "gemini";
  modelName: string;
  model: LanguageModelV1;
}

export function getModelCandidates(): ModelCandidate[] {
  const configuredProvider = (process.env.LLM_PROVIDER || "").trim().toLowerCase();
  const preferredModel = (process.env.LLM_MODEL || "").trim();
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;

  const candidates: ModelCandidate[] = [];
  const seen = new Set<string>();

  const pushCandidate = (
    provider: "groq" | "gemini",
    modelName: string,
    model: LanguageModelV1
  ) => {
    const key = `${provider}:${modelName}`;
    if (seen.has(key)) return;
    seen.add(key);
    candidates.push({ provider, modelName, model });
  };

  if (groqKey) {
    const groq = createGroq({ apiKey: groqKey });
    const groqOrder = [
      ...(configuredProvider !== "gemini" && preferredModel && !preferredModel.startsWith("gemini")
        ? [preferredModel]
        : []),
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "qwen/qwen3.8-27b",
    ];
    for (const name of groqOrder) {
      pushCandidate("groq", name, groq(name));
    }
  }

  if (geminiKey) {
    const google = createGoogleGenerativeAI({ apiKey: geminiKey });
    const geminiModel =
      preferredModel && preferredModel.startsWith("gemini")
        ? preferredModel
        : "gemini-2.5-flash-lite";
    pushCandidate("gemini", geminiModel, google(geminiModel));
  }

  if (candidates.length === 0) {
    throw new AppError(
      "INTERNAL_ERROR",
      "No LLM API key configured. Set GROQ_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY in .env.local.",
      503
    );
  }

  return candidates;
}

export function getConfiguredModel(): ModelCandidate {
  return getModelCandidates()[0]!;
}

function isRateLimitOrUnavailable(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|rate limit|quota|resource_exhausted|too many requests|overloaded|503/i.test(
    msg
  );
}

export type GenieStreamEvent =
  | { type: "meta"; conversationId: string; model: string }
  | { type: "token"; text: string }
  | { type: "tool_call"; toolCall: StoredToolCall }
  | { type: "tool_result"; toolCall: StoredToolCall }
  | { type: "preview"; preview: OrderPreviewDto }
  | { type: "cart"; cart: CartDto }
  | { type: "order"; order: OrderDto }
  | {
      type: "done";
      text: string;
      toolCalls: StoredToolCall[];
      usage: StoredUsage;
      latencyMs: number;
    }
  | { type: "error"; message: string };

/**
 * Non-streaming agent turn runner used by the M6 evaluation harness.
 */
export async function runGenieTurn(
  user: AuthenticatedUser,
  messages: CoreMessage[]
): Promise<GenieTurnResult> {
  const startedAt = Date.now();
  const candidates = getModelCandidates();
  const { promptNote } = await loadAgentMemoryContext(user.id);
  const system = buildGenieSystemPrompt(user, promptNote);

  let lastError: unknown;
  for (const candidate of candidates) {
    const ctx: AgentToolContext = {
      toolCalls: [],
      latestCart: null,
      latestPreview: null,
      latestOrder: null,
    };
    try {
      const result = await generateText({
        model: candidate.model,
        system,
        messages,
        tools: createGenieTools(user, ctx),
        maxSteps: 5,
        maxRetries: 0,
        temperature: 0.2,
      });

      const usage = estimateUsageCost(
        candidate.modelName,
        result.usage?.promptTokens ?? 0,
        result.usage?.completionTokens ?? 0
      );

      return {
        text: result.text,
        toolCalls: ctx.toolCalls,
        usage,
        latencyMs: Date.now() - startedAt,
        cart: ctx.latestCart,
        preview: ctx.latestPreview,
        order: ctx.latestOrder,
        model: candidate.modelName,
      };
    } catch (err) {
      lastError = err;
      if (!isRateLimitOrUnavailable(err)) throw err;
    }
  }

  throw lastError ?? new AppError("INTERNAL_ERROR", "All LLM models are busy.", 503);
}

/**
 * Streaming agent turn runner used by POST /api/chat (G1: streaming + visible tool trace).
 * Sets maxRetries: 0 and falls back instantly across healthy Groq/Gemini models
 * so a 429 Retry-After header can never stall the live chat UI.
 */
export async function streamGenieTurn(params: {
  user: AuthenticatedUser;
  conversationId: string;
  messages: CoreMessage[];
  emit: (event: GenieStreamEvent) => void;
}): Promise<GenieTurnResult> {
  const startedAt = Date.now();
  const candidates = getModelCandidates();
  const { promptNote } = await loadAgentMemoryContext(params.user.id);
  const system = buildGenieSystemPrompt(params.user, promptNote);

  let lastError: unknown;
  for (const candidate of candidates) {
    const ctx: AgentToolContext = {
      toolCalls: [],
      latestCart: null,
      latestPreview: null,
      latestOrder: null,
      onToolEvent: ({ phase, toolCall }) => {
        params.emit({
          type: phase === "start" ? "tool_call" : "tool_result",
          toolCall,
        });
        if (phase === "end" && ctx.latestCart) {
          params.emit({ type: "cart", cart: ctx.latestCart });
        }
        if (phase === "end" && ctx.latestPreview) {
          params.emit({ type: "preview", preview: ctx.latestPreview });
        }
        if (phase === "end" && toolCall.name === "place_order" && ctx.latestOrder) {
          params.emit({ type: "order", order: ctx.latestOrder });
        }
      },
    };

    try {
      const result = streamText({
        model: candidate.model,
        system,
        messages: params.messages,
        tools: createGenieTools(params.user, ctx),
        maxSteps: 5,
        maxRetries: 0,
        temperature: 0.2,
      });

      let fullText = "";
      let metaSent = false;
      for await (const part of result.fullStream) {
        if (part.type === "error") {
          throw part.error;
        }
        if (!metaSent) {
          metaSent = true;
          params.emit({
            type: "meta",
            conversationId: params.conversationId,
            model: candidate.modelName,
          });
        }
        if (part.type === "text-delta") {
          fullText += part.textDelta;
          params.emit({ type: "token", text: part.textDelta });
        }
      }

      if (!metaSent) {
        params.emit({
          type: "meta",
          conversationId: params.conversationId,
          model: candidate.modelName,
        });
      }

      const resolvedUsage = await result.usage;
      const usage = estimateUsageCost(
        candidate.modelName,
        resolvedUsage?.promptTokens ?? 0,
        resolvedUsage?.completionTokens ?? 0
      );
      const latencyMs = Date.now() - startedAt;

      params.emit({
        type: "done",
        text: fullText,
        toolCalls: ctx.toolCalls,
        usage,
        latencyMs,
      });

      return {
        text: fullText,
        toolCalls: ctx.toolCalls,
        usage,
        latencyMs,
        cart: ctx.latestCart,
        preview: ctx.latestPreview,
        order: ctx.latestOrder,
        model: candidate.modelName,
      };
    } catch (err) {
      lastError = err;
      if (ctx.toolCalls.length > 0 || !isRateLimitOrUnavailable(err)) {
        throw err;
      }
    }
  }

  throw lastError ?? new AppError("INTERNAL_ERROR", "All LLM models are currently rate-limited. Please retry in a few seconds.", 503);
}
