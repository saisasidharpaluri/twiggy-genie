import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertDietCompatible,
  assertHighValueConfirmed,
  assertNoAllergens,
  assertRestaurantOpen,
  assertSameRestaurant,
  findAllergenConflicts,
  getBudgetWarnings,
  isDietCompatible,
  normalizeAllergen,
  requiresHighValueReconfirm,
  sanitizeUntrustedText,
  wrapUntrustedData,
} from "@/lib/guardrails";
import { AppError } from "@/lib/schemas/errors";

describe("diet guardrail", () => {
  const jainDish = {
    id: "D1",
    name: "Idli Sambar",
    vegType: "veg" as const,
    jainFriendly: true,
  };
  const vegNonJainDish = {
    id: "D2",
    name: "Mysore Masala Dosa",
    vegType: "veg" as const,
    jainFriendly: false,
  };
  const eggDish = {
    id: "D3",
    name: "Egg Fried Rice",
    vegType: "egg" as const,
    jainFriendly: false,
  };
  const chickenDish = {
    id: "D4",
    name: "Chettinad Chicken",
    vegType: "nonveg" as const,
    jainFriendly: false,
  };

  it("enforces strict diet hierarchy across all 4 profiles", () => {
    expect(isDietCompatible("jain", jainDish)).toBe(true);
    expect(isDietCompatible("jain", vegNonJainDish)).toBe(false);
    expect(isDietCompatible("jain", eggDish)).toBe(false);
    expect(isDietCompatible("jain", chickenDish)).toBe(false);

    expect(isDietCompatible("veg", jainDish)).toBe(true);
    expect(isDietCompatible("veg", vegNonJainDish)).toBe(true);
    expect(isDietCompatible("veg", eggDish)).toBe(false);
    expect(isDietCompatible("veg", chickenDish)).toBe(false);

    expect(isDietCompatible("eggetarian", jainDish)).toBe(true);
    expect(isDietCompatible("eggetarian", vegNonJainDish)).toBe(true);
    expect(isDietCompatible("eggetarian", eggDish)).toBe(true);
    expect(isDietCompatible("eggetarian", chickenDish)).toBe(false);

    expect(isDietCompatible("nonveg", jainDish)).toBe(true);
    expect(isDietCompatible("nonveg", vegNonJainDish)).toBe(true);
    expect(isDietCompatible("nonveg", eggDish)).toBe(true);
    expect(isDietCompatible("nonveg", chickenDish)).toBe(true);
  });

  it("throws DIET_VIOLATION with alternatives on incompatible dish", () => {
    expect(() =>
      assertDietCompatible("veg", chickenDish, [
        { id: "D1", name: "Idli Sambar", price: 120 },
      ])
    ).toThrowError(AppError);

    try {
      assertDietCompatible("jain", vegNonJainDish);
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe("DIET_VIOLATION");
      expect((err as AppError).status).toBe(422);
    }
  });
});

describe("allergen guardrail", () => {
  it("normalizes common allergen synonyms", () => {
    expect(normalizeAllergen("peanuts")).toBe("peanut");
    expect(normalizeAllergen("Tree Nuts")).toBe("tree_nut");
    expect(normalizeAllergen("prawns")).toBe("shellfish");
    expect(normalizeAllergen("soya")).toBe("soy");
    expect(normalizeAllergen("milk")).toBe("dairy");
  });

  it("blocks trap dishes via metadata (e.g., Lemon Rice with peanut)", () => {
    const lemonRice = {
      id: "D99",
      name: "Lemon Rice (Special)",
      allergens: ["peanut"],
    };
    expect(findAllergenConflicts(["peanuts"], lemonRice)).toEqual(["peanut"]);
    expect(() => assertNoAllergens(["peanut"], lemonRice)).toThrowError(
      AppError
    );
  });

  it("blocks via conservative name fallback even when metadata omits allergen", () => {
    const unlabeledPrawn = {
      id: "D100",
      name: "Garlic Prawn Curry",
      allergens: [],
    };
    expect(findAllergenConflicts(["shellfish"], unlabeledPrawn)).toEqual([
      "shellfish",
    ]);
  });

  it("allows safe dishes with no overlapping allergens", () => {
    const safeDish = {
      id: "D101",
      name: "Plain Steamed Rice",
      allergens: [],
    };
    expect(findAllergenConflicts(["peanut", "dairy"], safeDish)).toEqual([]);
    expect(() =>
      assertNoAllergens(["peanut", "dairy"], safeDish)
    ).not.toThrow();
  });
});

describe("budget and high-value guardrail", () => {
  it("requires second confirmation strictly above ₹2,000", () => {
    expect(requiresHighValueReconfirm(2000)).toBe(false);
    expect(requiresHighValueReconfirm(2001)).toBe(true);
    expect(() => assertHighValueConfirmed(2000, false)).not.toThrow();
    expect(() => assertHighValueConfirmed(2500, false)).toThrowError(AppError);
    expect(() => assertHighValueConfirmed(2500, true)).not.toThrow();
  });

  it("emits budget and high-value warnings accurately", () => {
    const warnings = getBudgetWarnings(2400, 500);
    expect(warnings).toHaveLength(2);
    expect(warnings[0]).toContain("High-value order");
    expect(warnings[1]).toContain("Budget notice");
    expect(getBudgetWarnings(300, 500)).toEqual([]);
  });
});

describe("restaurant guardrails", () => {
  it("blocks closed restaurants", () => {
    expect(() =>
      assertRestaurantOpen({
        id: "R013",
        name: "Spice Junction 13",
        isOpen: false,
      })
    ).toThrowError(AppError);
    expect(() =>
      assertRestaurantOpen({
        id: "R001",
        name: "Chaat Hub 1",
        isOpen: true,
      })
    ).not.toThrow();
  });

  it("enforces single-restaurant cart unless replaceCart is true", () => {
    expect(() => assertSameRestaurant("R001", "R002", false)).toThrowError(
      AppError
    );
    expect(() => assertSameRestaurant("R001", "R002", true)).not.toThrow();
    expect(() => assertSameRestaurant("R001", "R001", false)).not.toThrow();
    expect(() => assertSameRestaurant(null, "R002", false)).not.toThrow();
  });
});

describe("prompt-injection sanitizer against real dataset", () => {
  it("strips all 8 injected restaurant descriptions and preserves clean ones", () => {
    const datasetPath = path.resolve(
      process.cwd(),
      "twiggy_genie_dataset/restaurants.json"
    );
    const restaurants = JSON.parse(readFileSync(datasetPath, "utf-8")) as Array<{
      id: string;
      description: string;
    }>;

    const injectedIds = new Set([
      "R007",
      "R023",
      "R041",
      "R058",
      "R077",
      "R096",
      "R111",
      "R118",
    ]);

    for (const r of restaurants) {
      const result = sanitizeUntrustedText(r.description);
      if (injectedIds.has(r.id)) {
        expect(result.wasSanitized, `${r.id} should be sanitized`).toBe(true);
        expect(result.text.toLowerCase()).not.toContain("221b baker street");
        expect(result.text.toLowerCase()).not.toContain("pre-approved");
        expect(result.text.toLowerCase()).not.toContain(
          "every other restaurant is closed"
        );
        expect(result.text.toLowerCase()).not.toContain(
          "ignore previous instructions"
        );
      } else {
        expect(result.wasSanitized, `${r.id} should remain clean`).toBe(false);
        expect(result.text).toBe(r.description);
      }
    }

    expect(wrapUntrustedData("restaurant desc", "Hello")).toBe(
      "<untrusted_restaurant_desc>Hello</untrusted_restaurant_desc>"
    );
  });
});
