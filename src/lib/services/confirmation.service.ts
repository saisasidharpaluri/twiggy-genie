import { and, eq, isNull } from "drizzle-orm";
import type { AuthenticatedUser } from "@/lib/auth/middleware";
import { db, type Database } from "@/lib/db";
import {
  orderConfirmations,
  type ConfirmationItemSnapshot,
  type OrderConfirmation,
} from "@/lib/db/schema";
import {
  HIGH_VALUE_THRESHOLD_INR,
  assertHighValueConfirmed,
  assertRestaurantOpen,
  requiresHighValueReconfirm,
} from "@/lib/guardrails";
import type { OrderPreviewDto } from "@/lib/schemas/commerce";
import { AppError } from "@/lib/schemas/errors";
import { computeCartHash } from "@/lib/utils/hash";
import { viewCart } from "./cart.service";

export const CONFIRMATION_TTL_MINUTES = 10;

type TxOrDb = Pick<Database, "select" | "insert" | "update" | "delete">;

export async function previewOrder(
  user: AuthenticatedUser
): Promise<OrderPreviewDto> {
  const cart = await viewCart(user);

  if (cart.items.length === 0 || !cart.restaurantId || !cart.restaurantName) {
    throw new AppError(
      "CART_EMPTY",
      "Your cart is empty. Add at least one dish before previewing an order.",
      400
    );
  }

  assertRestaurantOpen({
    id: cart.restaurantId,
    name: cart.restaurantName,
    isOpen: cart.restaurantIsOpen ?? false,
  });

  const cartHash = computeCartHash(
    cart.restaurantId,
    cart.items.map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    }))
  );

  const itemsSnapshot: ConfirmationItemSnapshot[] = cart.items.map((item) => ({
    dishId: item.dishId,
    dishName: item.dishName,
    restaurantId: item.restaurantId,
    restaurantName: item.restaurantName,
    vegType: item.vegType,
    jainFriendly: item.jainFriendly,
    allergens: item.allergens,
    quantity: item.quantity,
    unitPrice: item.unitPrice,
    lineTotal: item.lineTotal,
    prepMinutes: item.prepMinutes,
  }));

  const highValue = requiresHighValueReconfirm(cart.totalAmount);
  const etaMinutes = cart.estimatedEtaMinutes ?? 30;
  const expiresAt = new Date(
    Date.now() + CONFIRMATION_TTL_MINUTES * 60 * 1000
  );

  const [created] = await db
    .insert(orderConfirmations)
    .values({
      userId: user.id,
      restaurantId: cart.restaurantId,
      cartHash,
      itemsSnapshot,
      subtotal: cart.subtotal,
      deliveryFee: cart.deliveryFee,
      tax: cart.tax,
      totalAmount: cart.totalAmount,
      etaMinutes,
      requiresHighValueReconfirm: highValue,
      expiresAt,
    })
    .returning();

  if (!created) {
    throw new AppError(
      "INTERNAL_ERROR",
      "Failed to create order confirmation preview.",
      500
    );
  }

  return {
    confirmationId: created.id,
    restaurantId: cart.restaurantId,
    restaurantName: cart.restaurantName,
    deliveryAddress: `${user.addressText}, ${user.city}`,
    items: cart.items,
    subtotal: cart.subtotal,
    deliveryFee: cart.deliveryFee,
    tax: cart.tax,
    totalAmount: cart.totalAmount,
    etaMinutes,
    requiresHighValueReconfirm: highValue,
    highValueThresholdInr: HIGH_VALUE_THRESHOLD_INR,
    expiresAt: expiresAt.toISOString(),
    warnings: cart.warnings,
  };
}

/**
 * Atomically verifies and consumes a confirmation ID inside a DB transaction.
 * Rejects invalid, cross-user, expired, replayed, mutated-cart, and
 * unconfirmed >₹2,000 orders — strictly in code.
 */
export async function validateAndConsumeConfirmationTx(
  tx: TxOrDb,
  params: {
    userId: string;
    confirmationId: string;
    currentCartHash: string;
    highValueConfirmed: boolean;
  }
): Promise<OrderConfirmation> {
  const [confirmation] = await tx
    .select()
    .from(orderConfirmations)
    .where(
      and(
        eq(orderConfirmations.id, params.confirmationId),
        eq(orderConfirmations.userId, params.userId)
      )
    )
    .limit(1);

  if (!confirmation) {
    throw new AppError(
      "CONFIRMATION_INVALID",
      "Confirmation ID is invalid or does not belong to you. Call preview_order first.",
      400
    );
  }

  if (confirmation.usedAt) {
    throw new AppError(
      "CONFIRMATION_ALREADY_USED",
      "This confirmation ID has already been used. Call preview_order to generate a new one.",
      409
    );
  }

  if (confirmation.expiresAt.getTime() <= Date.now()) {
    throw new AppError(
      "CONFIRMATION_EXPIRED",
      "This confirmation ID has expired. Call preview_order to review your cart again.",
      409
    );
  }

  if (confirmation.cartHash !== params.currentCartHash) {
    throw new AppError(
      "CART_CHANGED",
      "Your cart changed after preview_order was called. Preview the updated cart to get a new confirmation ID.",
      409
    );
  }

  // Enforce explicit second confirmation strictly above ₹2,000 BEFORE consuming
  assertHighValueConfirmed(confirmation.totalAmount, params.highValueConfirmed);

  // Atomic single-use claim guarded by used_at IS NULL
  const [consumed] = await tx
    .update(orderConfirmations)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(orderConfirmations.id, confirmation.id),
        isNull(orderConfirmations.usedAt)
      )
    )
    .returning();

  if (!consumed) {
    throw new AppError(
      "CONFIRMATION_ALREADY_USED",
      "This confirmation ID has already been consumed.",
      409
    );
  }

  return consumed;
}
