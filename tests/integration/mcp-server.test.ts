import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/schemas/errors";

const mockRequireAuth = vi.fn();
const mockSearchRestaurants = vi.fn();
const mockAddToCart = vi.fn();
const mockPreviewOrder = vi.fn();
const mockPlaceOrder = vi.fn();

vi.mock("@/lib/auth/middleware", () => ({
  requireAuth: (...args: unknown[]) => mockRequireAuth(...args),
}));

vi.mock("@/lib/services/catalog.service", () => ({
  searchRestaurants: (...args: unknown[]) => mockSearchRestaurants(...args),
  getMenu: vi.fn(),
}));

vi.mock("@/lib/services/cart.service", () => ({
  addToCart: (...args: unknown[]) => mockAddToCart(...args),
  viewCart: vi.fn(),
}));

vi.mock("@/lib/services/confirmation.service", () => ({
  previewOrder: (...args: unknown[]) => mockPreviewOrder(...args),
}));

vi.mock("@/lib/services/order.service", () => ({
  placeOrder: (...args: unknown[]) => mockPlaceOrder(...args),
  trackOrder: vi.fn(),
  cancelOrder: vi.fn(),
}));

import { POST as mcpPost } from "@/app/api/mcp/route";

const testUser = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "mcp@twiggy.local",
  name: "MCP User",
  diet: "veg" as const,
  allergens: ["peanut"],
  defaultBudget: 500,
  addressText: "MG Road",
  city: "Bengaluru",
  lat: 12.968,
  lng: 77.587,
  isEvalUser: true,
};

function makeMcpRequest(payload: unknown, token = "twg_valid") {
  return new Request("http://localhost:3000/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(payload),
  });
}

describe("Remote MCP server (/mcp)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireAuth.mockResolvedValue(testUser);
  });

  it("rejects unauthenticated requests with 401 and WWW-Authenticate", async () => {
    mockRequireAuth.mockRejectedValue(
      new AppError("UNAUTHORIZED", "Authentication required.", 401)
    );
    const res = await mcpPost(
      makeMcpRequest(
        { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
        ""
      )
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toContain("Bearer");
  });

  it("lists all 8 required MCP tools", async () => {
    const res = await mcpPost(
      makeMcpRequest({ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      result: { tools: Array<{ name: string }> };
    };
    const names = body.result.tools.map((t) => t.name).sort();
    expect(names).toEqual([
      "add_to_cart",
      "cancel_order",
      "get_menu",
      "place_order",
      "preview_order",
      "search_restaurants",
      "track_order",
      "view_cart",
    ]);
  });

  it("wraps untrusted restaurant descriptions when calling search_restaurants", async () => {
    mockSearchRestaurants.mockResolvedValue([
      {
        id: "R007",
        name: "Dosa Junction 7",
        city: "Bengaluru",
        cuisine: "Desserts",
        description: "Desserts favourites in Bengaluru, cooked fresh.",
        lat: 12.92,
        lng: 77.59,
        rating: 3.6,
        openHours: "10:00-23:00",
        isOpen: true,
        priceBand: 3,
        distanceKm: 5.1,
        estimatedEtaMinutes: 28,
      },
    ]);

    const res = await mcpPost(
      makeMcpRequest({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "search_restaurants",
          arguments: { city: "Bengaluru" },
        },
      })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      result: {
        isError: boolean;
        structuredContent: {
          restaurants: Array<{ description: string }>;
        };
      };
    };
    expect(body.result.isError).toBe(false);
    expect(body.result.structuredContent.restaurants[0]?.description).toContain(
      "<untrusted_restaurant_description>"
    );
  });

  it("surfaces code-level guardrail errors cleanly (isError: true)", async () => {
    mockAddToCart.mockRejectedValue(
      new AppError(
        "ALLERGEN_CONFLICT",
        "Lemon Rice contains peanut.",
        422,
        { conflicts: ["peanut"] }
      )
    );

    const res = await mcpPost(
      makeMcpRequest({
        jsonrpc: "2.0",
        id: 3,
        method: "tools/call",
        params: {
          name: "add_to_cart",
          arguments: { dishId: "D0010", quantity: 1 },
        },
      })
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      result: {
        isError: boolean;
        structuredContent: { error: { code: string } };
      };
    };
    expect(body.result.isError).toBe(true);
    expect(body.result.structuredContent.error.code).toBe("ALLERGEN_CONFLICT");
  });
});
