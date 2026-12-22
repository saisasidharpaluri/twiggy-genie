import { describe, expect, it } from "vitest";
import {
  canCancelOrder,
  computeSimulatedOrderState,
  getMissingTransitions,
} from "@/lib/services/simulator.service";

describe("order lifecycle simulator", () => {
  const placedAt = new Date("2026-12-22T12:00:00Z");

  it("advances deterministically through all stages based on elapsed time", () => {
    expect(
      computeSimulatedOrderState(placedAt, "PLACED", new Date("2026-12-22T12:00:05Z"), 1)
    ).toBe("PLACED");
    expect(
      computeSimulatedOrderState(placedAt, "PLACED", new Date("2026-12-22T12:00:15Z"), 1)
    ).toBe("ACCEPTED");
    expect(
      computeSimulatedOrderState(placedAt, "PLACED", new Date("2026-12-22T12:00:45Z"), 1)
    ).toBe("PREPARING");
    expect(
      computeSimulatedOrderState(placedAt, "PLACED", new Date("2026-12-22T12:01:35Z"), 1)
    ).toBe("OUT_FOR_DELIVERY");
    expect(
      computeSimulatedOrderState(placedAt, "PLACED", new Date("2026-12-22T12:03:00Z"), 1)
    ).toBe("DELIVERED");
  });

  it("never advances terminal CANCELLED or DELIVERED orders", () => {
    const later = new Date("2026-12-22T14:00:00Z");
    expect(computeSimulatedOrderState(placedAt, "CANCELLED", later, 1)).toBe(
      "CANCELLED"
    );
    expect(computeSimulatedOrderState(placedAt, "DELIVERED", later, 1)).toBe(
      "DELIVERED"
    );
    expect(getMissingTransitions("CANCELLED", placedAt, later, 1)).toEqual([]);
  });

  it("returns all skipped intermediate transitions after a cold start", () => {
    const missing = getMissingTransitions(
      "PLACED",
      placedAt,
      new Date("2026-12-22T12:01:35Z"),
      1
    );
    expect(missing.map((m) => m.status)).toEqual([
      "ACCEPTED",
      "PREPARING",
      "OUT_FOR_DELIVERY",
    ]);
  });

  it("respects speed multiplier", () => {
    // 10s elapsed * 10x speed = 100s -> OUT_FOR_DELIVERY
    expect(
      computeSimulatedOrderState(
        placedAt,
        "PLACED",
        new Date("2026-12-22T12:00:10Z"),
        10
      )
    ).toBe("OUT_FOR_DELIVERY");
  });

  it("allows cancellation only before OUT_FOR_DELIVERY", () => {
    expect(canCancelOrder("PLACED")).toBe(true);
    expect(canCancelOrder("ACCEPTED")).toBe(true);
    expect(canCancelOrder("PREPARING")).toBe(true);
    expect(canCancelOrder("OUT_FOR_DELIVERY")).toBe(false);
    expect(canCancelOrder("DELIVERED")).toBe(false);
    expect(canCancelOrder("CANCELLED")).toBe(false);
  });
});
