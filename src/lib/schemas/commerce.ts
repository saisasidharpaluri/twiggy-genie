import { z } from "zod";
import { dietSchema } from "./profile";

export const VEG_TYPES = ["veg", "egg", "nonveg"] as const;
export const vegTypeSchema = z.enum(VEG_TYPES);
export type VegType = z.infer<typeof vegTypeSchema>;

export const ORDER_STATUSES = [
  "PLACED",
  "ACCEPTED",
  "PREPARING",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
] as const;
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const restaurantSearchSchema = z.object({
  city: z.string().trim().min(1).optional(),
  cuisine: z.string().trim().min(1).optional(),
  query: z.string().trim().min(1).optional(),
  diet: dietSchema.optional(),
  maxPrice: z.coerce.number().int().positive().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  maxEtaMinutes: z.coerce.number().int().positive().optional(),
  maxSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
  minSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
  openOnly: z.coerce.boolean().optional().default(false),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});
export type RestaurantSearchInput = z.infer<typeof restaurantSearchSchema>;

export const restaurantDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  city: z.string(),
  cuisine: z.string(),
  description: z.string(),
  lat: z.number(),
  lng: z.number(),
  rating: z.number(),
  openHours: z.string(),
  isOpen: z.boolean(),
  priceBand: z.number().int(),
  distanceKm: z.number(),
  estimatedEtaMinutes: z.number().int(),
  matchingDishCount: z.number().int().optional(),
  sampleSafeDishes: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        price: z.number().int(),
        spiceLevel: z.number().int(),
        jainFriendly: z.boolean(),
        allergens: z.array(z.string()),
      })
    )
    .optional(),
  untrustedContentSanitized: z.boolean().optional(),
});
export type RestaurantDto = z.infer<typeof restaurantDtoSchema>;

export const dishDtoSchema = z.object({
  id: z.string(),
  restaurantId: z.string(),
  name: z.string(),
  vegType: vegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int().min(0).max(5),
  allergens: z.array(z.string()),
  price: z.number().int().positive(),
  prepMinutes: z.number().int().positive(),
  rating: z.number(),
  estimatedEtaMinutes: z.number().int(),
  isSafeForUser: z.boolean(),
  blockedReasons: z.array(z.string()),
});
export type DishDto = z.infer<typeof dishDtoSchema>;

export const addToCartInputSchema = z.object({
  dishId: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).max(50).default(1),
  replaceCart: z.boolean().optional().default(false),
});
export type AddToCartInput = z.infer<typeof addToCartInputSchema>;

export const updateCartItemInputSchema = z.object({
  quantity: z.coerce.number().int().min(0).max(50),
});
export type UpdateCartItemInput = z.infer<typeof updateCartItemInputSchema>;

export const cartItemDtoSchema = z.object({
  id: z.string(),
  dishId: z.string(),
  dishName: z.string(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  vegType: vegTypeSchema,
  jainFriendly: z.boolean(),
  spiceLevel: z.number().int(),
  allergens: z.array(z.string()),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().positive(),
  lineTotal: z.number().int().positive(),
  prepMinutes: z.number().int().positive(),
});
export type CartItemDto = z.infer<typeof cartItemDtoSchema>;

export const cartDtoSchema = z.object({
  restaurantId: z.string().nullable(),
  restaurantName: z.string().nullable(),
  restaurantIsOpen: z.boolean().nullable(),
  items: z.array(cartItemDtoSchema),
  itemCount: z.number().int(),
  subtotal: z.number().int(),
  deliveryFee: z.number().int(),
  tax: z.number().int(),
  totalAmount: z.number().int(),
  estimatedEtaMinutes: z.number().int().nullable(),
  warnings: z.array(z.string()),
});
export type CartDto = z.infer<typeof cartDtoSchema>;

export const orderPreviewDtoSchema = z.object({
  confirmationId: z.string().uuid(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  deliveryAddress: z.string(),
  items: z.array(cartItemDtoSchema),
  subtotal: z.number().int(),
  deliveryFee: z.number().int(),
  tax: z.number().int(),
  totalAmount: z.number().int(),
  etaMinutes: z.number().int(),
  requiresHighValueReconfirm: z.boolean(),
  highValueThresholdInr: z.number().int(),
  expiresAt: z.string(),
  warnings: z.array(z.string()),
});
export type OrderPreviewDto = z.infer<typeof orderPreviewDtoSchema>;

export const placeOrderInputSchema = z.object({
  confirmationId: z.string().uuid(),
  highValueConfirmed: z.boolean().optional().default(false),
});
export type PlaceOrderInput = z.infer<typeof placeOrderInputSchema>;

export const orderItemDtoSchema = z.object({
  dishId: z.string(),
  dishName: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: z.number().int().positive(),
  lineTotal: z.number().int().positive(),
});

export const orderEventDtoSchema = z.object({
  status: orderStatusSchema,
  message: z.string(),
  createdAt: z.string(),
});

export const orderDtoSchema = z.object({
  id: z.string().uuid(),
  restaurantId: z.string(),
  restaurantName: z.string(),
  confirmationId: z.string().uuid(),
  status: orderStatusSchema,
  subtotal: z.number().int(),
  deliveryFee: z.number().int(),
  tax: z.number().int(),
  totalAmount: z.number().int(),
  deliveryAddress: z.string(),
  etaMinutes: z.number().int(),
  canCancel: z.boolean(),
  placedAt: z.string(),
  cancelledAt: z.string().nullable(),
  items: z.array(orderItemDtoSchema),
  events: z.array(orderEventDtoSchema),
});
export type OrderDto = z.infer<typeof orderDtoSchema>;
