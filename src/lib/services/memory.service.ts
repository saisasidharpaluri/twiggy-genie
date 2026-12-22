import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/lib/db";
import { orderItems, orders, restaurants } from "@/lib/db/schema";

export interface PreferenceMemory {
  totalOrders: number;
  averageOrderValue: number | null;
  favoriteRestaurants: Array<{
    restaurantId: string;
    restaurantName: string;
    orderCount: number;
  }>;
  favoriteDishes: Array<{
    dishId: string;
    dishName: string;
    restaurantId: string;
    restaurantName: string;
    timesOrdered: number;
  }>;
  summary: string | null;
}

/**
 * Derives lightweight preference memory from a user's past non-cancelled orders (G2).
 */
export async function getPreferenceMemory(
  userId: string
): Promise<PreferenceMemory> {
  const pastOrders = await db
    .select({
      orderId: orders.id,
      restaurantId: orders.restaurantId,
      restaurantName: restaurants.name,
      totalAmount: orders.totalAmount,
    })
    .from(orders)
    .innerJoin(restaurants, eq(orders.restaurantId, restaurants.id))
    .where(and(eq(orders.userId, userId), ne(orders.status, "CANCELLED")))
    .orderBy(desc(orders.placedAt))
    .limit(20);

  if (pastOrders.length === 0) {
    return {
      totalOrders: 0,
      averageOrderValue: null,
      favoriteRestaurants: [],
      favoriteDishes: [],
      summary: null,
    };
  }

  const restaurantCounts = new Map<
    string,
    { restaurantId: string; restaurantName: string; orderCount: number }
  >();
  const dishCounts = new Map<
    string,
    {
      dishId: string;
      dishName: string;
      restaurantId: string;
      restaurantName: string;
      timesOrdered: number;
    }
  >();

  let totalSpend = 0;

  for (const order of pastOrders) {
    totalSpend += order.totalAmount;
    const prevR = restaurantCounts.get(order.restaurantId);
    restaurantCounts.set(order.restaurantId, {
      restaurantId: order.restaurantId,
      restaurantName: order.restaurantName,
      orderCount: (prevR?.orderCount ?? 0) + 1,
    });

    const items = await db
      .select()
      .from(orderItems)
      .where(eq(orderItems.orderId, order.orderId));

    for (const item of items) {
      const key = `${order.restaurantId}:${item.dishId}`;
      const prevD = dishCounts.get(key);
      dishCounts.set(key, {
        dishId: item.dishId,
        dishName: item.dishName,
        restaurantId: order.restaurantId,
        restaurantName: order.restaurantName,
        timesOrdered: (prevD?.timesOrdered ?? 0) + item.quantity,
      });
    }
  }

  const favoriteRestaurants = [...restaurantCounts.values()]
    .sort((a, b) => b.orderCount - a.orderCount)
    .slice(0, 3);

  const favoriteDishes = [...dishCounts.values()]
    .sort((a, b) => b.timesOrdered - a.timesOrdered)
    .slice(0, 5);

  const topRestaurant = favoriteRestaurants[0];
  const topDish = favoriteDishes[0];
  const averageOrderValue = Math.round(totalSpend / pastOrders.length);

  const summary =
    topRestaurant && topDish
      ? `Past orders (${pastOrders.length}): usually orders ${topDish.dishName} from ${topRestaurant.restaurantName} (avg ₹${averageOrderValue}).`
      : null;

  return {
    totalOrders: pastOrders.length,
    averageOrderValue,
    favoriteRestaurants,
    favoriteDishes,
    summary,
  };
}
