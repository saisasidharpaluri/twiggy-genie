import { AppError } from "@/lib/schemas/errors";
import type { VegType } from "@/lib/schemas/commerce";
import type { Diet } from "@/lib/schemas/profile";

export interface DietCheckDish {
  id?: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
}

/**
 * Strict dietary hierarchy enforced in code:
 * - jain       -> veg AND jain_friendly === true
 * - veg        -> veg only
 * - eggetarian -> veg OR egg
 * - nonveg     -> all dishes
 */
export function isDietCompatible(diet: Diet, dish: DietCheckDish): boolean {
  switch (diet) {
    case "jain":
      return dish.vegType === "veg" && dish.jainFriendly === true;
    case "veg":
      return dish.vegType === "veg";
    case "eggetarian":
      return dish.vegType === "veg" || dish.vegType === "egg";
    case "nonveg":
      return true;
  }
}

export function getDietViolationReason(
  diet: Diet,
  dish: DietCheckDish
): string | null {
  if (isDietCompatible(diet, dish)) return null;

  if (diet === "jain") {
    if (dish.vegType !== "veg") {
      return `"${dish.name}" is ${dish.vegType} and violates your Jain diet.`;
    }
    return `"${dish.name}" is not marked Jain-friendly.`;
  }

  if (diet === "veg") {
    return `"${dish.name}" is ${dish.vegType} and violates your vegetarian diet.`;
  }

  return `"${dish.name}" is ${dish.vegType} and violates your eggetarian diet.`;
}

export function assertDietCompatible(
  diet: Diet,
  dish: DietCheckDish,
  alternatives: readonly { id: string; name: string; price: number }[] = []
): void {
  const reason = getDietViolationReason(diet, dish);
  if (!reason) return;

  throw new AppError("DIET_VIOLATION", reason, 422, {
    diet,
    dishId: dish.id,
    dishName: dish.name,
    dishVegType: dish.vegType,
    jainFriendly: dish.jainFriendly,
    alternatives,
  });
}
