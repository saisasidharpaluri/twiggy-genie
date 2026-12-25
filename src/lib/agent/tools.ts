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

function compactForLlm(name: string, data: Record<string, unknown>) {
  if (name === "search_restaurants" && Array.isArray(data.restaurants)) {
    return {
      total: data.totalReturned,
      restaurants: (data.restaurants as Array<Record<string, unknown>>)
        .slice(0, 5)
        .map((r) => ({
          id: r.id,
          name: r.name,
          cuisine: r.cuisine,
          rating: r.rating,
          open: r.isOpen,
          eta: r.estimatedEtaMinutes,
          matches: r.matchingDishCount,
          dishes: Array.isArray(r.sampleSafeDishes)
            ? (r.sampleSafeDishes as Array<Record<string, unknown>>).map((d) => ({
                id: d.id,
                name: d.name,
                price: d.price,
                spice: d.spiceLevel,
              }))
            : undefined,
          ...(r.untrustedContentSanitized ? { sanitized: true } : {}),
        })),
    };
  }
  if (name === "get_menu" && Array.isArray(data.dishes)) {
    const rest = data.restaurant as Record<string, unknown> | undefined;
    const dishes = data.dishes as Array<Record<string, unknown>>;
    return {
      restaurant: rest
        ? { id: rest.id, name: rest.name, open: rest.isOpen, eta: rest.estimatedEtaMinutes }
        : undefined,
      total: dishes.length,
      dishes: dishes.slice(0, 8).map((d) => ({
        id: d.id,
        name: d.name,
        price: d.price,
        veg: d.vegType,
        jain: d.jainFriendly,
        spice: d.spiceLevel,
        allergens: d.allergens,
        safe: d.isSafeForUser,
      })),
    };
  }
  return data;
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
        data: compactForLlm(name, result.data),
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
        "Search real catalog restaurants & sample safe dishes. Valid cuisines ONLY: Biryani|Chinese|Desserts|Healthy|North Indian|Seafood|South Indian|Street Food. (meetha/sweet→Desserts, chaat/snack→Street Food).",
      parameters: searchRestaurantsInputSchema,
      execute: async (args) =>
        tracedExecute("search_restaurants", args, () =>
          runSearchRestaurants(user, args)
        ),
    }),

    get_menu: tool({
      description: "Get restaurant menu with safety flags, spice, price, ETA.",
      parameters: getMenuInputSchema,
      execute: async (args) =>
        tracedExecute("get_menu", args, () => runGetMenu(user, args)),
    }),

    add_to_cart: tool({
      description:
        "Add dish to cart (blocks closed restaurants, diet & allergen violations).",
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
      description: "View active cart, totals, ETA, warnings.",
      parameters: viewCartInputSchema,
      execute: async () =>
        tracedExecute("view_cart", {}, () => runViewCart(user), (data) => {
          ctx.latestCart = data as unknown as CartDto;
        }),
    }),

    preview_order: tool({
      description: "Preview cart & issue confirmationId (required before place_order).",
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
        "Place order with confirmationId from preview_order (highValueConfirmed:true required above ₹2,000).",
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
      description: "Track order status.",
      parameters: trackOrderInputSchema,
      execute: async (args) =>
        tracedExecute("track_order", args, () => runTrackOrder(user, args)),
    }),

    cancel_order: tool({
      description: "Cancel order before OUT_FOR_DELIVERY.",
      parameters: cancelOrderInputSchema,
      execute: async (args) =>
        tracedExecute("cancel_order", args, () => runCancelOrder(user, args)),
    }),
  };
}
