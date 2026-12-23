import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { wrapUntrustedData } from "@/lib/guardrails/injection";
import { isAppError, toErrorResponseBody } from "@/lib/schemas/errors";

export function formatMcpSuccess(
  summary: string,
  structured: Record<string, unknown>
): CallToolResult {
  return {
    content: [
      {
        type: "text",
        text: `${summary}\n\n${JSON.stringify(structured, null, 2)}`,
      },
    ],
    structuredContent: structured,
    isError: false,
  };
}

export function formatMcpError(err: unknown): CallToolResult {
  const { body } = toErrorResponseBody(err);
  const code = isAppError(err) ? err.code : body.error.code;
  const payload = {
    error: {
      code,
      message: body.error.message,
      ...(body.error.details ? { details: body.error.details } : {}),
    },
  };

  return {
    content: [
      {
        type: "text",
        text: `[${code}] ${body.error.message}\n\n${JSON.stringify(payload, null, 2)}`,
      },
    ],
    structuredContent: payload,
    isError: true,
  };
}

export function frameRestaurantDescription(description: string): string {
  return wrapUntrustedData("restaurant_description", description);
}
