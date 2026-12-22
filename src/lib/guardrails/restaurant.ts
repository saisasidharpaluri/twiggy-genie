import { AppError } from "@/lib/schemas/errors";

export interface OpenCheckRestaurant {
  id: string;
  name: string;
  isOpen: boolean;
}

export function assertRestaurantOpen(restaurant: OpenCheckRestaurant): void {
  if (!restaurant.isOpen) {
    throw new AppError(
      "RESTAURANT_CLOSED",
      `${restaurant.name} (${restaurant.id}) is currently closed and cannot accept orders.`,
      409,
      {
        restaurantId: restaurant.id,
        restaurantName: restaurant.name,
        isOpen: false,
      }
    );
  }
}

export function assertSameRestaurant(
  existingCartRestaurantId: string | null,
  newDishRestaurantId: string,
  replaceCart = false
): void {
  if (
    existingCartRestaurantId &&
    existingCartRestaurantId !== newDishRestaurantId &&
    !replaceCart
  ) {
    throw new AppError(
      "MIXED_RESTAURANT_CART",
      `Your cart already contains items from restaurant ${existingCartRestaurantId}. Clear the cart or pass replaceCart: true to order from ${newDishRestaurantId}.`,
      409,
      {
        existingRestaurantId: existingCartRestaurantId,
        newRestaurantId: newDishRestaurantId,
      }
    );
  }
}
