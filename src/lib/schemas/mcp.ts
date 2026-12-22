import { z } from "zod";
import {
  addToCartInputSchema,
  cartDtoSchema,
  dishDtoSchema,
  orderDtoSchema,
  orderPreviewDtoSchema,
  placeOrderInputSchema,
  restaurantDtoSchema,
  restaurantSearchSchema,
} from "./commerce";

/**
 * Typed Zod input and output schemas for all 8 required MCP tools.
 * Shared verbatim by the remote MCP server (/mcp) and the Genie agent.
 */

export const searchRestaurantsInputSchema = restaurantSearchSchema;
export const searchRestaurantsOutputSchema = z.object({
  restaurants: z.array(restaurantDtoSchema),
  totalReturned: z.number().int(),
  note: z.string().optional(),
});

export const getMenuInputSchema = z.object({
  restaurantId: z.string().trim().min(1),
  safeOnly: z.boolean().optional().default(false),
  maxPrice: z.coerce.number().int().positive().optional(),
  maxSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
  minSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
  query: z.string().trim().min(1).optional(),
});
export const getMenuOutputSchema = z.object({
  restaurant: restaurantDtoSchema,
  dishes: z.array(dishDtoSchema),
  totalReturned: z.number().int(),
});

export const addToCartToolInputSchema = addToCartInputSchema;
export const addToCartToolOutputSchema = z.object({
  cart: cartDtoSchema,
  addedDishId: z.string(),
  addedQuantity: z.number().int(),
});

export const viewCartInputSchema = z.object({});
export const viewCartOutputSchema = cartDtoSchema;

export const previewOrderInputSchema = z.object({});
export const previewOrderOutputSchema = orderPreviewDtoSchema;

export const placeOrderToolInputSchema = placeOrderInputSchema;
export const placeOrderToolOutputSchema = z.object({
  order: orderDtoSchema,
});

export const trackOrderInputSchema = z.object({
  orderId: z.string().uuid(),
});
export const trackOrderOutputSchema = z.object({
  order: orderDtoSchema,
});

export const cancelOrderInputSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().trim().max(200).optional(),
});
export const cancelOrderOutputSchema = z.object({
  order: orderDtoSchema,
  cancelled: z.boolean(),
});

export const MCP_TOOL_NAMES = [
  "search_restaurants",
  "get_menu",
  "add_to_cart",
  "view_cart",
  "preview_order",
  "place_order",
  "track_order",
  "cancel_order",
] as const;

export type McpToolName = (typeof MCP_TOOL_NAMES)[number];
