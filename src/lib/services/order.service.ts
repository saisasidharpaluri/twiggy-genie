import { and, asc, desc, eq } from "drizzle-orm";
import type { AuthenticatedUser } from "@/lib/auth/middleware";
import { db } from "@/lib/db";
import {
  cartItems,
  carts,
  dishes,
  orderEvents,
  orderItems,
  orders,
  restaurants,
} from "@/lib/db/schema";
import {
  assertDietCompatible,
  assertNoAllergens,
  assertRestaurantOpen,
} from "@/lib/guardrails";
import type { OrderDto, PlaceOrderInput } from "@/lib/schemas/commerce";
import { AppError } from "@/lib/schemas/errors";
import { computeCartHash } from "@/lib/utils/hash";
import { validateAndConsumeConfirmationTx } from "./confirmation.service";
import { canCancelOrder, syncOrderStatus } from "./simulator.service";

async function hydrateOrderDto(
  userId: string,
  orderId: string
): Promise<OrderDto> {
  await syncOrderStatus(orderId);

  const [orderRow] = await db
    .select({ order: orders, restaurantName: restaurants.name })
    .from(orders)
    .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
    .where(and(eq(orders.id, orderId), eq(orders.userId, userId)))
    .limit(1);

  if (!orderRow) {
    throw new AppError("NOT_FOUND", "Order not found.", 404);
  }

  const items = await db
    .select()
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));

  const events = await db
    .select()
    .from(orderEvents)
    .where(eq(orderEvents.orderId, orderId))
    .orderBy(asc(orderEvents.createdAt));

  const { order, restaurantName } = orderRow;
  return {
    id: order.id,
    restaurantId: order.restaurantId,
    restaurantName,
    confirmationId: order.confirmationId,
    status: order.status,
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    tax: order.tax,
    totalAmount: order.totalAmount,
    deliveryAddress: order.deliveryAddress,
    etaMinutes: order.etaMinutes,
    canCancel: canCancelOrder(order.status),
    placedAt: order.placedAt.toISOString(),
    cancelledAt: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    items: items.map((i) => ({
      dishId: i.dishId,
      dishName: i.dishName,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.unitPrice * i.quantity,
    })),
    events: events.map((e) => ({
      status: e.status,
      message: e.message,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}

export async function placeOrder(
  user: AuthenticatedUser,
  input: PlaceOrderInput
): Promise<OrderDto> {
  const placedOrderId = await db.transaction(async (tx) => {
    const [cart] = await tx
      .select()
      .from(carts)
      .where(eq(carts.userId, user.id))
      .limit(1);

    if (!cart || !cart.restaurantId) {
      throw new AppError(
        "CART_EMPTY",
        "Your cart is empty. Add items and call preview_order first.",
        400
      );
    }

    const rows = await tx
      .select({ item: cartItems, dish: dishes, restaurant: restaurants })
      .from(cartItems)
      .innerJoin(dishes, eq(cartItems.dishId, dishes.id))
      .innerJoin(restaurants, eq(dishes.restaurantId, restaurants.id))
      .where(eq(cartItems.cartId, cart.id));

    if (rows.length === 0) {
      throw new AppError(
        "CART_EMPTY",
        "Your cart is empty. Add items and call preview_order first.",
        400
      );
    }

    const restaurant = rows[0]!.restaurant;
    // Defense-in-depth re-checks inside the checkout transaction
    assertRestaurantOpen(restaurant);
    for (const { dish } of rows) {
      assertDietCompatible(user.diet, dish);
      assertNoAllergens(user.allergens, dish);
    }

    const currentCartHash = computeCartHash(
      restaurant.id,
      rows.map(({ item, dish }) => ({
        dishId: dish.id,
        quantity: item.quantity,
        unitPrice: dish.price,
      }))
    );

    const confirmation = await validateAndConsumeConfirmationTx(tx, {
      userId: user.id,
      confirmationId: input.confirmationId,
      currentCartHash,
      highValueConfirmed: input.highValueConfirmed ?? false,
    });

    // Delivery address ALWAYS comes from the authenticated user profile,
    // never from untrusted restaurant/menu data.
    const deliveryAddress = `${user.addressText}, ${user.city}`;

    const [createdOrder] = await tx
      .insert(orders)
      .values({
        userId: user.id,
        restaurantId: restaurant.id,
        confirmationId: confirmation.id,
        status: "PLACED",
        subtotal: confirmation.subtotal,
        deliveryFee: confirmation.deliveryFee,
        tax: confirmation.tax,
        totalAmount: confirmation.totalAmount,
        deliveryAddress,
        etaMinutes: confirmation.etaMinutes,
      })
      .returning({ id: orders.id });

    if (!createdOrder) {
      throw new AppError("INTERNAL_ERROR", "Failed to create order.", 500);
    }

    await tx.insert(orderItems).values(
      rows.map(({ item, dish }) => ({
        orderId: createdOrder.id,
        dishId: dish.id,
        dishName: dish.name,
        quantity: item.quantity,
        unitPrice: dish.price,
      }))
    );

    await tx.insert(orderEvents).values({
      orderId: createdOrder.id,
      status: "PLACED",
      message: "Order placed with restaurant.",
    });

    await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await tx
      .update(carts)
      .set({ restaurantId: null, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    return createdOrder.id;
  });

  return hydrateOrderDto(user.id, placedOrderId);
}

export async function listOrders(user: AuthenticatedUser): Promise<OrderDto[]> {
  const userOrders = await db
    .select({ id: orders.id })
    .from(orders)
    .where(eq(orders.userId, user.id))
    .orderBy(desc(orders.placedAt))
    .limit(25);

  const hydrated: OrderDto[] = [];
  for (const row of userOrders) {
    hydrated.push(await hydrateOrderDto(user.id, row.id));
  }
  return hydrated;
}

export async function trackOrder(
  user: AuthenticatedUser,
  orderId: string
): Promise<OrderDto> {
  return hydrateOrderDto(user.id, orderId);
}

export async function cancelOrder(
  user: AuthenticatedUser,
  orderId: string,
  reason?: string
): Promise<OrderDto> {
  const current = await hydrateOrderDto(user.id, orderId);

  if (!canCancelOrder(current.status)) {
    throw new AppError(
      "ORDER_NOT_CANCELLABLE",
      `Order cannot be cancelled once status is ${current.status}.`,
      409,
      { status: current.status }
    );
  }

  const now = new Date();
  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({ status: "CANCELLED", cancelledAt: now })
      .where(and(eq(orders.id, orderId), eq(orders.userId, user.id)));

    await tx.insert(orderEvents).values({
      orderId,
      status: "CANCELLED",
      message: reason
        ? `Order cancelled by user: ${reason}`
        : "Order cancelled by user.",
    });
  });

  return hydrateOrderDto(user.id, orderId);
}
