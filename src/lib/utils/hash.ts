import { createHash, randomBytes } from "node:crypto";

export function sha256(input: string): string {
  return createHash("sha256").update(input, "utf8").digest("hex");
}

export function generateOpaqueToken(prefix = "twg", bytes = 24): string {
  return `${prefix}_${randomBytes(bytes).toString("base64url")}`;
}

export interface HashableCartItem {
  dishId: string;
  quantity: number;
  unitPrice: number;
}

/**
 * Computes a deterministic SHA-256 hash representing the exact contents of a cart.
 * Item order does not affect the hash; any change to restaurant, dish, quantity,
 * or unit price produces a different hash, invalidating stale confirmation IDs.
 */
export function computeCartHash(
  restaurantId: string,
  items: readonly HashableCartItem[]
): string {
  const canonical = [...items]
    .map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
    }))
    .sort((a, b) => a.dishId.localeCompare(b.dishId));

  return sha256(JSON.stringify({ restaurantId, items: canonical }));
}
