import { and, asc, eq } from "drizzle-orm";
import type { AuthenticatedUser } from "@/lib/auth/middleware";
import { db } from "@/lib/db";
import { cartItems, carts, dishes, restaurants } from "@/lib/db/schema";
import { estimateDeliveryEtaMinutes } from "@/lib/geo/eta";
import {
  assertDietCompatible,
  assertNoAllergens,
  assertRestaurantOpen,
  assertSameRestaurant,
  getBudgetWarnings,
} from "@/lib/guardrails";
import type {
  AddToCartInput,
  CartDto,
  CartItemDto,
} from "@/lib/schemas/commerce";
import { AppError } from "@/lib/schemas/errors";
import { computeOrderTotals } from "@/lib/utils/currency";
import { findSafeAlternatives } from "./catalog.service";

async function getOrCreateCartRow(userId: string) {
  const [existing] = await db
    .select()
    .from(carts)
    .where(eq(carts.userId, userId))
    .limit(1);

  if (existing) return existing;

  const [created] = await db
    .insert(carts)
    .values({ userId, restaurantId: null })
    .returning();

  if (!created) {
    throw new AppError("INTERNAL_ERROR", "Failed to initialize cart.", 500);
  }
  return created;
}

export async function viewCart(user: AuthenticatedUser): Promise<CartDto> {
  const cart = await getOrCreateCartRow(user.id);

  const rows = await db
    .select({
      item: cartItems,
      dish: dishes,
      restaurant: restaurants,
    })
    .from(cartItems)
    .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
    .where(eq(cartItems.cartId, cart.id))
    .orderBy(asc(cartItems.createdAt));

  if (rows.length === 0) {
    return {
      restaurantId: null,
      restaurantName: null,
      restaurantIsOpen: null,
      items: [],
      itemCount: 0,
      subtotal: 0,
      deliveryFee: 0,
      tax: 0,
      totalAmount: 0,
      estimatedEtaMinutes: null,
      warnings: [],
    };
  }

  const firstRestaurant = rows[0]!.restaurant;
  const items: CartItemDto[] = rows.map(({ item, dish, restaurant }) => ({
    id: item.id,
    dishId: dish.id,
    dishName: dish.name,
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    vegType: dish.vegType,
    jainFriendly: dish.jainFriendly,
    spiceLevel: dish.spiceLevel,
    allergens: dish.allergens,
    quantity: item.quantity,
    unitPrice: dish.price,
    lineTotal: dish.price * item.quantity,
    prepMinutes: dish.prepMinutes,
  }));

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const rawSubtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const totals = computeOrderTotals(rawSubtotal);
  const eta = estimateDeliveryEtaMinutes(
    { lat: firstRestaurant.lat, lng: firstRestaurant.lng },
    { lat: user.lat, lng: user.lng },
    items.map((i) => i.prepMinutes)
  );
  const warnings = getBudgetWarnings(totals.totalAmount, user.defaultBudget);

  if (!firstRestaurant.isOpen) {
    warnings.unshift(
      `${firstRestaurant.name} (${firstRestaurant.id}) is currently closed and cannot accept orders.`
    );
  }

  return {
    restaurantId: firstRestaurant.id,
    restaurantName: firstRestaurant.name,
    restaurantIsOpen: firstRestaurant.isOpen,
    items,
    itemCount,
    subtotal: totals.subtotal,
    deliveryFee: totals.deliveryFee,
    tax: totals.tax,
    totalAmount: totals.totalAmount,
    estimatedEtaMinutes: eta.etaMinutes,
    warnings,
  };
}

export async function addToCart(
  user: AuthenticatedUser,
  input: AddToCartInput
): Promise<CartDto> {
  const [dishRow] = await db
    .select({ dish: dishes, restaurant: restaurants })
    .from(dishes)
    .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
    .where(eq(dishes.id, input.dishId))
    .limit(1);

  if (!dishRow) {
    throw new AppError("NOT_FOUND", `Dish ${input.dishId} not found.`, 404);
  }

  const { dish, restaurant } = dishRow;

  // Code-level guardrails run BEFORE touching the database
  assertRestaurantOpen(restaurant);

  const alternatives = await findSafeAlternatives(user, restaurant.id, dish.id);
  assertDietCompatible(user.diet, dish, alternatives);
  assertNoAllergens(user.allergens, dish, alternatives);

  const cart = await getOrCreateCartRow(user.id);
  assertSameRestaurant(cart.restaurantId, restaurant.id, input.replaceCart);

  await db.transaction(async (tx) => {
    if (
      input.replaceCart &&
      cart.restaurantId &&
      cart.restaurantId !== restaurant.id
    ) {
      await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    }

    const [existingItem] = await tx
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.dishId, dish.id)))
      .limit(1);

    if (existingItem) {
      await tx
        .update(cartItems)
        .set({
          quantity: Math.min(50, existingItem.quantity + input.quantity),
          unitPrice: dish.price,
          updatedAt: new Date(),
        })
        .where(eq(cartItems.id, existingItem.id));
    } else {
      await tx.insert(cartItems).values({
        cartId: cart.id,
        dishId: dish.id,
        quantity: input.quantity,
        unitPrice: dish.price,
      });
    }

    await tx
      .update(carts)
      .set({ restaurantId: restaurant.id, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));
  });

  return viewCart(user);
}

export async function updateCartItem(
  user: AuthenticatedUser,
  itemId: string,
  quantity: number
): Promise<CartDto> {
  const cart = await getOrCreateCartRow(user.id);

  const [existing] = await db
    .select()
    .from(cartItems)
    .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
    .limit(1);

  if (!existing) {
    throw new AppError("NOT_FOUND", "Cart item not found.", 404);
  }

  if (quantity <= 0) {
    await db.delete(cartItems).where(eq(cartItems.id, existing.id));
  } else {
    await db
      .update(cartItems)
      .set({ quantity: Math.min(50, quantity), updatedAt: new Date() })
      .where(eq(cartItems.id, existing.id));
  }

  const remaining = await db
    .select({ id: cartItems.id })
    .from(cartItems)
    .where(eq(cartItems.cartId, cart.id))
    .limit(1);

  if (remaining.length === 0) {
    await db
      .update(carts)
      .set({ restaurantId: null, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));
  } else {
    await db
      .update(carts)
      .set({ updatedAt: new Date() })
      .where(eq(carts.id, cart.id));
  }

  return viewCart(user);
}

export async function clearCart(userId: string): Promise<void> {
  const cart = await getOrCreateCartRow(userId);
  await db.transaction(async (tx) => {
    await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await tx
      .update(carts)
      .set({ restaurantId: null, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));
  });
}
