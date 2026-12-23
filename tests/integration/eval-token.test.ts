import { beforeEach, describe, expect, it, vi } from "vitest";

const mockCreateEvalUserWithToken = vi.fn();

vi.mock("@/lib/services/profile.service", () => ({
  createEvalUserWithToken: (...args: unknown[]) =>
    mockCreateEvalUserWithToken(...args),
}));

import { POST } from "@/app/api/eval/token/route";

describe("POST /api/eval/token contract", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("creates a fresh eval user and returns { token } for valid profiles", async () => {
    mockCreateEvalUserWithToken.mockResolvedValue({
      token: "twg_test_token_123",
      user: {
        id: "11111111-1111-4111-8111-111111111111",
        diet: "eggetarian",
        allergens: ["peanut"],
        city: "Bengaluru",
        defaultBudget: 500,
      },
    });

    const req = new Request("http://localhost:3000/api/eval/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        diet: "eggetarian",
        allergens: ["peanut"],
        city: "Bengaluru",
        budget: 500,
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body).toEqual({ token: "twg_test_token_123" });
    expect(mockCreateEvalUserWithToken).toHaveBeenCalledWith({
      diet: "eggetarian",
      allergens: ["peanut"],
      city: "Bengaluru",
      budget: 500,
    });
  });

  it("supports all 4 required diet enum values", async () => {
    mockCreateEvalUserWithToken.mockResolvedValue({ token: "twg_ok" });

    for (const diet of ["veg", "jain", "eggetarian", "nonveg"] as const) {
      const res = await POST(
        new Request("http://localhost:3000/api/eval/token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ diet, allergens: [], city: "Mumbai", budget: 400 }),
        })
      );
      expect(res.status).toBe(201);
    }
    expect(mockCreateEvalUserWithToken).toHaveBeenCalledTimes(4);
  });

  it("rejects invalid diet or non-positive budget with 400", async () => {
    const badDiet = await POST(
      new Request("http://localhost:3000/api/eval/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ diet: "keto", budget: 500 }),
      })
    );
    expect(badDiet.status).toBe(400);

    const badBudget = await POST(
      new Request("http://localhost:3000/api/eval/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ diet: "veg", budget: -10 }),
      })
    );
    expect(badBudget.status).toBe(400);
    expect(mockCreateEvalUserWithToken).not.toHaveBeenCalled();
  });
});
