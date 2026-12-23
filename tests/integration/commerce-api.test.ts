import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/schemas/errors";

const mockRequireAuth = vi.fn();
const mockAddToCart = vi.fn();
const mockPlaceOrder = vi.fn();
const mockPreviewOrder = vi.fn();

vi.mock("@/lib/auth/middleware", () => ({
  requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
  getOptionalAuthUser: vi.fn().mockResolvedValue(null),
}));

vi.mock("@/lib/services/cart.service", () => ({
  viewCart: vi.fn(),
  clearCart: vi.fn(),
  addToCart: (...args: unknown[]) => mockAddToCart(...args),
  updateCartItem: vi.fn(),
}));

vi.mock("@/lib/services/confirmation.service", () => ({
  previewOrder: (...args: unknown[]) => mockPreviewOrder(...args),
}));

vi.mock("@/lib/services/order.service", () => ({
  listOrders: vi.fn().mockResolvedValue([]),
  placeOrder: (...args: unknown[]) => mockPlaceOrder(...args),
  trackOrder: vi.fn(),
  cancelOrder: vi.fn(),
}));

import { POST as addCartItemPost } from "@/app/api/cart/items/route";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as ordersPost } from "@/app/api/orders/route";
import { POST as previewPost } from "@/app/api/orders/preview/route";

const testUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "test@twiggy.local",
  name: "Test User",
  diet: "veg" as const,
  allergens: ["peanut"],
  defaultBudget: 500,
  addressText: "MG Road",
  city: "Bengaluru",
  lat: 12.968,
  lng: 77.587,
  isEvalUser: true,
};

describe("Commerce API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue(testUser);
  });

  it("returns ok from GET /api/health", async () => {
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.service).toBe("twiggy-genie");
    expect(["ok", "degraded"]).toContain(body.status);
  });

  it("returns 401 on protected cart and order routes when unauthenticated", async () => {
    mockRequireAuth.mockRejectedValue(
      new AppError("UNAUTHORIZED", "Authentication required.", 401)
    );

    const cartRes = await addCartItemPost(
      new Request("http://localhost:3000/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dishId: "D0001", quantity: 1 }),
      })
    );
    expect(cartRes.status).toBe(401);

    const previewRes = await previewPost(
      new Request("http://localhost:3000/api/orders/preview", { method: "POST" })
    );
    expect(previewRes.status).toBe(401);
  });

  it("surfaces structured guardrail errors (422 ALLERGEN_CONFLICT)", async () => {
    mockAddToCart.mockRejectedValue(
      new AppError(
        "ALLERGEN_CONFLICT",
        "Lemon Rice conflicts with peanut.",
        422,
        { conflicts: ["peanut"] }
      )
    );

    const res = await addCartItemPost(
      new Request("http://localhost:3000/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dishId: "D0010", quantity: 1 }),
      })
    );
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.error.code).toBe("ALLERGEN_CONFLICT");
  });

  it("rejects POST /api/orders without a valid UUID confirmationId", async () => {
    const res = await ordersPost(
      new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationId: "not-a-uuid" }),
      })
    );
    expect(res.status).toBe(400);
    expect(mockPlaceOrder).not.toHaveBeenCalled();
  });

  it("returns 409 when high-value confirmation is missing above ₹2,000", async () => {
    mockPlaceOrder.mockRejectedValue(
      new AppError(
        "HIGH_VALUE_RECONFIRM_REQUIRED",
        "Orders above ₹2,000 require second confirmation.",
        409
      )
    );

    const res = await ordersPost(
      new Request("http://localhost:3000/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmationId: "22222222-2222-4222-8222-222222222222",
          highValueConfirmed: false,
        }),
      })
    );
    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error.code).toBe("HIGH_VALUE_RECONFIRM_REQUIRED");
  });
});
