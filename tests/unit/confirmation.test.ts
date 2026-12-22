import { describe, expect, it } from "vitest";
import { computeOrderTotals, formatInr } from "@/lib/utils/currency";
import { computeCartHash, generateOpaqueToken, sha256 } from "@/lib/utils/hash";

describe("currency and order totals", () => {
  it("computes delivery fee, GST, and free delivery threshold accurately", () => {
    expect(computeOrderTotals(0)).toEqual({
      subtotal: 0,
      deliveryFee: 0,
      tax: 0,
      totalAmount: 0,
    });

    expect(computeOrderTotals(300)).toEqual({
      subtotal: 300,
      deliveryFee: 29,
      tax: 15,
      totalAmount: 344,
    });

    expect(computeOrderTotals(500)).toEqual({
      subtotal: 500,
      deliveryFee: 0,
      tax: 25,
      totalAmount: 525,
    });

    expect(formatInr(2450)).toBe("₹2,450");
  });
});

describe("confirmation hashing and tokens", () => {
  it("produces deterministic cart hashes independent of item order", () => {
    const hashA = computeCartHash("R001", [
      { dishId: "D0001", quantity: 2, unitPrice: 343 },
      { dishId: "D0005", quantity: 1, unitPrice: 286 },
    ]);
    const hashB = computeCartHash("R001", [
      { dishId: "D0005", quantity: 1, unitPrice: 286 },
      { dishId: "D0001", quantity: 2, unitPrice: 343 },
    ]);
    expect(hashA).toBe(hashB);
  });

  it("changes hash on any mutation to restaurant, quantity, or price", () => {
    const base = computeCartHash("R001", [
      { dishId: "D0001", quantity: 1, unitPrice: 343 },
    ]);
    const changedQty = computeCartHash("R001", [
      { dishId: "D0001", quantity: 2, unitPrice: 343 },
    ]);
    const changedRestaurant = computeCartHash("R002", [
      { dishId: "D0001", quantity: 1, unitPrice: 343 },
    ]);
    const changedPrice = computeCartHash("R001", [
      { dishId: "D0001", quantity: 1, unitPrice: 350 },
    ]);

    expect(changedQty).not.toBe(base);
    expect(changedRestaurant).not.toBe(base);
    expect(changedPrice).not.toBe(base);
  });

  it("generates unique opaque tokens whose SHA-256 hashes differ", () => {
    const t1 = generateOpaqueToken("twg");
    const t2 = generateOpaqueToken("twg");
    expect(t1.startsWith("twg_")).toBe(true);
    expect(t1).not.toBe(t2);
    expect(sha256(t1)).not.toBe(sha256(t2));
    expect(sha256(t1)).toHaveLength(64);
  });
});
