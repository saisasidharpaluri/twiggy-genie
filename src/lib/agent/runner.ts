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

export function getConfiguredModel(): {
  provider: "groq" | "gemini";
  modelName: string;
  model: LanguageModelV1;
} {
  const configuredProvider = (process.env.LLM_PROVIDER || "").trim().toLowerCase();
  const groqKey = process.env.GROQ_API_KEY;
  const geminiKey =
    process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;

  const useGroq =
    configuredProvider === "groq" || (configuredProvider !== "gemini" && Boolean(groqKey));

  if (useGroq) {
    if (!groqKey) {
      throw new AppError(
        "INTERNAL_ERROR",
        "LLM_PROVIDER is set to groq, but GROQ_API_KEY is missing.",
        503
      );
    }
    const modelName = process.env.LLM_MODEL || "qwen/qwen3.8-27b";
    const groq = createGroq({ apiKey: groqKey });
    return { provider: "groq", modelName, model: groq(modelName) };
  }

  if (!geminiKey) {
    throw new AppError(
      "INTERNAL_ERROR",
      "No LLM API key configured. Set GROQ_API_KEY or GOOGLE_GENERATIVE_AI_API_KEY in .env.local.",
      503
    );
  }

  const modelName = process.env.LLM_MODEL || "gemini-2.5-flash-lite";
  const google = createGoogleGenerativeAI({ apiKey: geminiKey });
  return { provider: "gemini", modelName, model: google(modelName) };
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
  const { modelName, model } = getConfiguredModel();
  const { promptNote } = await loadAgentMemoryContext(user.id);
  const system = buildGenieSystemPrompt(user, promptNote);

  const ctx: AgentToolContext = {
    toolCalls: [],
    latestCart: null,
    latestPreview: null,
    latestOrder: null,
  };

  const result = await generateText({
    model,
    system,
    messages,
    tools: createGenieTools(user, ctx),
    maxSteps: 5,
    temperature: 0.2,
  });

  const usage = estimateUsageCost(
    modelName,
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
    model: modelName,
  };
}

/**
 * Streaming agent turn runner used by POST /api/chat (G1: streaming + visible tool trace).
 */
export async function streamGenieTurn(params: {
  user: AuthenticatedUser;
  conversationId: string;
  messages: CoreMessage[];
  emit: (event: GenieStreamEvent) => void;
}): Promise<GenieTurnResult> {
  const startedAt = Date.now();
  const { modelName, model } = getConfiguredModel();
  const { promptNote } = await loadAgentMemoryContext(params.user.id);
  const system = buildGenieSystemPrompt(params.user, promptNote);

  params.emit({
    type: "meta",
    conversationId: params.conversationId,
    model: modelName,
  });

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

  const result = streamText({
    model,
    system,
    messages: params.messages,
    tools: createGenieTools(params.user, ctx),
    maxSteps: 5,
    temperature: 0.2,
  });

  let fullText = "";
  for await (const delta of result.textStream) {
    fullText += delta;
    params.emit({ type: "token", text: delta });
  }

  const resolvedUsage = await result.usage;
  const usage = estimateUsageCost(
    modelName,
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
    model: modelName,
  };
}
