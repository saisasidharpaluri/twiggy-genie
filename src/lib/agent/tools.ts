import { randomUUID } from "node:crypto";
import { tool } from "ai";
import type { AuthenticatedUser } from "@/lib/auth/middleware";
import type { StoredToolCall } from "@/lib/db/schema";
import {
  runAddToCart,
  runCancelOrder,
  runGetMenu,
  runPlaceOrder,
  runPreviewOrder,
  runSearchRestaurants,
  runTrackOrder,
  runViewCart,
} from "@/lib/mcp/tools";
import type { CartDto, OrderDto, OrderPreviewDto } from "@/lib/schemas/commerce";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import {
  addToCartToolInputSchema,
  cancelOrderInputSchema,
  getMenuInputSchema,
  placeOrderToolInputSchema,
  previewOrderInputSchema,
  searchRestaurantsInputSchema,
  trackOrderInputSchema,
  viewCartInputSchema,
} from "@/lib/schemas/mcp";

export interface AgentToolContext {
  toolCalls: StoredToolCall[];
  latestCart: CartDto | null;
  latestPreview: OrderPreviewDto | null;
  latestOrder: OrderDto | null;
  onToolEvent?: (event: {
    phase: "start" | "end";
    toolCall: StoredToolCall;
  }) => void;
}

/**
 * Binds the exact same 8 MCP tool handlers into the Vercel AI SDK agent.
 * Every invocation is traced for the UI ToolCallTrace panel (G1) and M6 evals.
 */
export function createGenieTools(
  user: AuthenticatedUser,
  ctx: AgentToolContext
) {
  async function tracedExecute<TArgs extends Record<string, unknown>>(
    name: string,
    args: TArgs,
    fn: () => Promise<{ summary: string; data: Record<string, unknown> }>,
    afterSuccess?: (data: Record<string, unknown>) => void
  ) {
    const id = randomUUID();
    const startedAt = Date.now();
    const record: StoredToolCall = { id, name, args };
    ctx.toolCalls.push(record);
    ctx.onToolEvent?.({ phase: "start", toolCall: { ...record } });

    try {
      const result = await fn();
      record.durationMs = Date.now() - startedAt;
      record.result = { summary: result.summary, ...result.data };
      afterSuccess?.(result.data);
      ctx.onToolEvent?.({ phase: "end", toolCall: { ...record } });
      return {
        ok: true,
        summary: result.summary,
        data: result.data,
      };
    } catch (err) {
      const { body } = toErrorResponseBody(err);
      record.durationMs = Date.now() - startedAt;
      record.error = `[${body.error.code}] ${body.error.message}`;
      ctx.onToolEvent?.({ phase: "end", toolCall: { ...record } });
      return {
        ok: false,
        error: body.error,
      };
    }
  }

  return {
    search_restaurants: tool({
      description:
        "Search Twiggy restaurants by city, cuisine, rating, price, spice level, delivery ETA, and open status. Respects the user's diet and allergens.",
      parameters: searchRestaurantsInputSchema,
      execute: async (args) =>
        tracedExecute("search_restaurants", args, () =>
          runSearchRestaurants(user, args)
        ),
    }),

    get_menu: tool({
      description:
        "Retrieve a restaurant's menu annotated with safety flags, spice levels, prices, prep times, and ETAs.",
      parameters: getMenuInputSchema,
      execute: async (args) =>
        tracedExecute("get_menu", args, () => runGetMenu(user, args)),
    }),

    add_to_cart: tool({
      description:
        "Add a dish and quantity to the user's cart. Code guardrails block closed restaurants, diet violations, and allergen conflicts.",
      parameters: addToCartToolInputSchema,
      execute: async (args) =>
        tracedExecute(
          "add_to_cart",
          args,
          () => runAddToCart(user, args),
          (data) => {
            if (data.cart) ctx.latestCart = data.cart as CartDto;
          }
        ),
    }),

    view_cart: tool({
      description:
        "Inspect the user's active cart items, totals, ETA, and budget warnings.",
      parameters: viewCartInputSchema,
      execute: async () =>
        tracedExecute("view_cart", {}, () => runViewCart(user), (data) => {
          ctx.latestCart = data as unknown as CartDto;
        }),
    }),

    preview_order: tool({
      description:
        "Generate an itemized preview and server-issued confirmationId (valid 10 minutes, single use). Must be called before place_order.",
      parameters: previewOrderInputSchema,
      execute: async () =>
        tracedExecute(
          "preview_order",
          {},
          () => runPreviewOrder(user),
          (data) => {
            ctx.latestPreview = data as unknown as OrderPreviewDto;
          }
        ),
    }),

    place_order: tool({
      description:
        "Place the current cart using a valid confirmationId from preview_order. Orders above ₹2,000 require highValueConfirmed: true after explicit second user approval.",
      parameters: placeOrderToolInputSchema,
      execute: async (args) =>
        tracedExecute(
          "place_order",
          args,
          () => runPlaceOrder(user, args),
          (data) => {
            if (data.order) {
              ctx.latestOrder = data.order as OrderDto;
              ctx.latestCart = null;
              ctx.latestPreview = null;
            }
          }
        ),
    }),

    track_order: tool({
      description: "Track an order owned by the user through its lifecycle.",
      parameters: trackOrderInputSchema,
      execute: async (args) =>
        tracedExecute("track_order", args, () => runTrackOrder(user, args)),
    }),

    cancel_order: tool({
      description:
        "Cancel an eligible order owned by the user (before OUT_FOR_DELIVERY).",
      parameters: cancelOrderInputSchema,
      execute: async (args) =>
        tracedExecute("cancel_order", args, () => runCancelOrder(user, args)),
    }),
  };
}
