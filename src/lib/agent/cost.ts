import type { StoredUsage } from "@/lib/db/schema";

interface ModelPricing {
  inputPerMillionUsd: number;
  outputPerMillionUsd: number;
}

const MODEL_PRICING_USD: Record<string, ModelPricing> = {
  // Groq models
  "openai/gpt-oss-120b": { inputPerMillionUsd: 0.15, outputPerMillionUsd: 0.6 },
  "openai/gpt-oss-20b": { inputPerMillionUsd: 0.075, outputPerMillionUsd: 0.3 },
  "qwen/qwen3.8-27b": { inputPerMillionUsd: 0.1, outputPerMillionUsd: 0.4 },
  // Gemini models
  "gemini-2.5-flash-lite": { inputPerMillionUsd: 0.1, outputPerMillionUsd: 0.4 },
  "gemini-2.5-flash": { inputPerMillionUsd: 0.15, outputPerMillionUsd: 0.6 },
  "gemini-2.0-flash": { inputPerMillionUsd: 0.1, outputPerMillionUsd: 0.4 },
  "gemini-1.5-flash": { inputPerMillionUsd: 0.075, outputPerMillionUsd: 0.3 },
  "gemini-2.5-pro": { inputPerMillionUsd: 1.25, outputPerMillionUsd: 10.0 },
};

const DEFAULT_PRICING: ModelPricing = {
  inputPerMillionUsd: 0.15,
  outputPerMillionUsd: 0.6,
};

export function estimateUsageCost(
  model: string,
  promptTokens: number,
  completionTokens: number
): StoredUsage {
  const pricing = MODEL_PRICING_USD[model] ?? DEFAULT_PRICING;
  const safePrompt = Number.isFinite(promptTokens) && promptTokens > 0 ? promptTokens : 0;
  const safeCompletion =
    Number.isFinite(completionTokens) && completionTokens > 0 ? completionTokens : 0;

  const estimatedCostUsd = Number(
    (
      (safePrompt / 1_000_000) * pricing.inputPerMillionUsd +
      (safeCompletion / 1_000_000) * pricing.outputPerMillionUsd
    ).toFixed(6)
  );

  return {
    promptTokens: safePrompt,
    completionTokens: safeCompletion,
    totalTokens: safePrompt + safeCompletion,
    estimatedCostUsd,
  };
}
