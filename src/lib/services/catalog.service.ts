import { and, asc, desc, eq, gte, ilike, lte } from "drizzle-orm";
import type { AuthenticatedUser } from "@/lib/auth/middleware";
import { db } from "@/lib/db";
import { dishes, restaurants, type Dish, type Restaurant } from "@/lib/db/schema";
import { estimateDeliveryEtaMinutes } from "@/lib/geo/eta";
import {
  findAllergenConflicts,
  getDietViolationReason,
  sanitizeUntrustedText,
} from "@/lib/guardrails";
import type {
  DishDto,
  RestaurantDto,
  RestaurantSearchInput,
} from "@/lib/schemas/commerce";
import { AppError } from "@/lib/schemas/errors";
import { logger } from "@/lib/utils/logger";

export interface SafeAlternative {
  id: string;
  name: string;
  price: number;
}

export const DATASET_CUISINES = [
  "Biryani",
  "Chinese",
  "Desserts",
  "Healthy",
  "North Indian",
  "Seafood",
  "South Indian",
  "Street Food",
] as const;

const CUISINE_SYNONYMS: ReadonlyArray<{
  pattern: RegExp;
  cuisines: string[];
}> = [
  { pattern: /\b(meetha|mithai|sweet|sweets|dessert|desserts|kheer|halwa|jamun|ice\s*cream|cake|pastry)\b/i, cuisines: ["Desserts"] },
  { pattern: /\b(chaat|chatpata|snack|snacks|street\s*food|street|nashta|pani\s*puri|samosa|bhel)\b/i, cuisines: ["Street Food"] },
  { pattern: /\b(south\s*indian|dosa|idli|vada|upma|uttapam|sambar)\b/i, cuisines: ["South Indian"] },
  { pattern: /\b(north\s*indian|paneer|dal|naan|roti|chole|tandoori|tikka)\b/i, cuisines: ["North Indian"] },
  { pattern: /\b(biryani|pulao|dum)\b/i, cuisines: ["Biryani"] },
  { pattern: /\b(chinese|indo[-\s]*chinese|noodles|manchurian|schezwan|fried\s*rice|momos)\b/i, cuisines: ["Chinese"] },
  { pattern: /\b(seafood|fish|prawn|prawns|crab|lobster|shrimp)\b/i, cuisines: ["Seafood"] },
  { pattern: /\b(healthy|salad|light|fit|diet|protein)\b/i, cuisines: ["Healthy"] },
  { pattern: /\b(indian|desi)\b/i, cuisines: ["North Indian", "South Indian"] },
];

export function resolveCuisineSynonyms(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  const exact = DATASET_CUISINES.find(
    (c) => c.toLowerCase() === trimmed.toLowerCase()
  );
  if (exact) return [exact];

  const matched = new Set<string>();
  for (const rule of CUISINE_SYNONYMS) {
    if (rule.pattern.test(trimmed)) {
      for (const c of rule.cuisines) matched.add(c);
    }
  }
  return [...matched];
}

export function evaluateDishSafety(
  user: Pick<AuthenticatedUser, "diet" | "allergens">,
  dish: Pick<Dish, "name" | "vegType" | "jainFriendly" | "allergens">
): { isSafeForUser: boolean; blockedReasons: string[] } {
  const blockedReasons: string[] = [];

  const dietReason = getDietViolationReason(user.diet, {
    name: dish.name,
    vegType: dish.vegType,
    jainFriendly: dish.jainFriendly,
  });
  if (dietReason) {
    blockedReasons.push(dietReason);
  }

  const allergenConflicts = findAllergenConflicts(user.allergens, {
    name: dish.name,
    allergens: dish.allergens,
  });
  if (allergenConflicts.length > 0) {
    blockedReasons.push(
      `Contains restricted allergen(s): ${allergenConflicts.join(", ")}.`
    );
  }

  return {
    isSafeForUser: blockedReasons.length === 0,
    blockedReasons,
  };
}

export function toRestaurantDto(
  restaurant: Restaurant,
  user: Pick<AuthenticatedUser, "lat" | "lng">,
  avgOrMinPrepMinutes = 15,
  matchingDishCount?: number
): RestaurantDto {
  const sanitized = sanitizeUntrustedText(restaurant.description);
  if (sanitized.wasSanitized) {
    logger.warn("prompt_injection_sanitized", {
      restaurantId: restaurant.id,
      matchedPatterns: sanitized.matchedPatterns,
    });
  }

  const eta = estimateDeliveryEtaMinutes(
    { lat: restaurant.lat, lng: restaurant.lng },
    { lat: user.lat, lng: user.lng },
    avgOrMinPrepMinutes
  );

  return {
    id: restaurant.id,
    name: restaurant.name,
    city: restaurant.city,
    cuisine: restaurant.cuisine,
    description: sanitized.text,
    lat: restaurant.lat,
    lng: restaurant.lng,
    rating: Number(restaurant.rating.toFixed(1)),
    openHours: restaurant.openHours,
    isOpen: restaurant.isOpen,
    priceBand: restaurant.priceBand,
    distanceKm: eta.distanceKm,
    estimatedEtaMinutes: eta.etaMinutes,
    ...(matchingDishCount !== undefined ? { matchingDishCount } : {}),
    ...(sanitized.wasSanitized ? { untrustedContentSanitized: true } : {}),
  };
}

export async function searchRestaurants(
  user: AuthenticatedUser,
  input: RestaurantSearchInput
): Promise<RestaurantDto[]> {
  const conditions = [];
  const cityFilter = input.city ?? user.city;

  if (cityFilter) {
    conditions.push(ilike(restaurants.city, cityFilter));
  }
  if (input.minRating !== undefined) {
    conditions.push(gte(restaurants.rating, input.minRating));
  }
  if (input.openOnly) {
    conditions.push(eq(restaurants.isOpen, true));
  }

  // Resolve natural English/Hinglish cuisine synonyms to real dataset cuisines
  const explicitCuisines = input.cuisine
    ? resolveCuisineSynonyms(input.cuisine)
    : [];
  const queryCuisines = input.query
    ? resolveCuisineSynonyms(input.query)
    : [];
  const resolvedCuisineSet = new Set<string>([
    ...explicitCuisines,
    ...(explicitCuisines.length === 0 ? queryCuisines : []),
  ]);

  let candidateRestaurants = await db
    .select()
    .from(restaurants)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(restaurants.rating), asc(restaurants.id));

  if (explicitCuisines.length > 0) {
    const allowed = new Set(explicitCuisines.map((c) => c.toLowerCase()));
    candidateRestaurants = candidateRestaurants.filter((r) =>
      allowed.has(r.cuisine.toLowerCase())
    );
  } else if (input.cuisine) {
    const needle = input.cuisine.toLowerCase();
    candidateRestaurants = candidateRestaurants.filter((r) =>
      r.cuisine.toLowerCase().includes(needle)
    );
  }

  if (candidateRestaurants.length === 0) return [];

  const needsDishFiltering =
    input.diet !== undefined ||
    input.maxPrice !== undefined ||
    input.maxSpiceLevel !== undefined ||
    input.minSpiceLevel !== undefined ||
    input.maxEtaMinutes !== undefined ||
    input.query !== undefined;

  const dishesByRestaurant = new Map<string, Dish[]>();
  const allDishes = await db.select().from(dishes);
  for (const dish of allDishes) {
    const list = dishesByRestaurant.get(dish.restaurantId) ?? [];
    list.push(dish);
    dishesByRestaurant.set(dish.restaurantId, list);
  }

  const effectiveDiet = input.diet ?? user.diet;
  const queryLower = input.query?.toLowerCase();
  const queryResolvedToCuisine = queryCuisines.length > 0;
  const results: RestaurantDto[] = [];

  for (const r of candidateRestaurants) {
    const rDishes = dishesByRestaurant.get(r.id) ?? [];
    const restaurantMatchesQuery = queryLower
      ? r.name.toLowerCase().includes(queryLower) ||
        r.cuisine.toLowerCase().includes(queryLower) ||
        (queryResolvedToCuisine && resolvedCuisineSet.has(r.cuisine))
      : true;

    const safeDishes = rDishes
      .filter((d) => {
        const safety = evaluateDishSafety(
          { diet: effectiveDiet, allergens: user.allergens },
          d
        );
        if (!safety.isSafeForUser) return false;
        if (input.maxPrice !== undefined && d.price > input.maxPrice) return false;
        if (
          input.maxSpiceLevel !== undefined &&
          d.spiceLevel > input.maxSpiceLevel
        ) {
          return false;
        }
        if (
          input.minSpiceLevel !== undefined &&
          d.spiceLevel < input.minSpiceLevel
        ) {
          return false;
        }
        if (queryLower && !restaurantMatchesQuery) {
          return d.name.toLowerCase().includes(queryLower);
        }
        return true;
      })
      .sort((a, b) => b.rating - a.rating || a.price - b.price);

    const minPrep =
      safeDishes.length > 0
        ? Math.min(...safeDishes.map((d) => d.prepMinutes))
        : rDishes.length > 0
          ? Math.min(...rDishes.map((d) => d.prepMinutes))
          : 15;

    const dto = toRestaurantDto(r, user, minPrep, safeDishes.length);
    if (safeDishes.length > 0) {
      dto.sampleSafeDishes = safeDishes.slice(0, 3).map((d) => ({
        id: d.id,
        name: d.name,
        price: d.price,
        spiceLevel: d.spiceLevel,
        jainFriendly: d.jainFriendly,
        allergens: d.allergens,
      }));
    }

    if (input.maxEtaMinutes !== undefined && dto.estimatedEtaMinutes > input.maxEtaMinutes) {
      continue;
    }

    if (needsDishFiltering && safeDishes.length === 0) {
      // Allow explicit restaurant name match even if dish filters narrowed to 0
      const matchesName =
        queryLower !== undefined && r.name.toLowerCase().includes(queryLower);
      if (!matchesName) continue;
    }

    results.push(dto);
  }

  // Prefer open restaurants first, then higher rating
  results.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    if (b.rating !== a.rating) return b.rating - a.rating;
    return a.estimatedEtaMinutes - b.estimatedEtaMinutes;
  });

  return results.slice(0, input.limit ?? 20);
}

export async function getMenu(
  user: AuthenticatedUser,
  options: {
    restaurantId: string;
    safeOnly?: boolean;
    maxPrice?: number;
    maxSpiceLevel?: number;
    minSpiceLevel?: number;
    query?: string;
  }
): Promise<{ restaurant: RestaurantDto; dishes: DishDto[] }> {
  const [restaurant] = await db
    .select()
    .from(restaurants)
    .where(eq(restaurants.id, options.restaurantId))
    .limit(1);

  if (!restaurant) {
    throw new AppError(
      "NOT_FOUND",
      `Restaurant ${options.restaurantId} not found.`,
      404
    );
  }

  const conditions = [eq(dishes.restaurantId, restaurant.id)];
  if (options.maxPrice !== undefined) {
    conditions.push(lte(dishes.price, options.maxPrice));
  }
  if (options.maxSpiceLevel !== undefined) {
    conditions.push(lte(dishes.spiceLevel, options.maxSpiceLevel));
  }
  if (options.minSpiceLevel !== undefined) {
    conditions.push(gte(dishes.spiceLevel, options.minSpiceLevel));
  }
  if (options.query) {
    conditions.push(ilike(dishes.name, `%${options.query}%`));
  }

  const dishRows = await db
    .select()
    .from(dishes)
    .where(and(...conditions))
    .orderBy(desc(dishes.rating), asc(dishes.price));

  const minPrep =
    dishRows.length > 0
      ? Math.min(...dishRows.map((d) => d.prepMinutes))
      : 15;
  const restaurantDto = toRestaurantDto(restaurant, user, minPrep);

  const mapped: DishDto[] = [];
  for (const d of dishRows) {
    const safety = evaluateDishSafety(user, d);
    if (options.safeOnly && !safety.isSafeForUser) continue;

    const eta = estimateDeliveryEtaMinutes(
      { lat: restaurant.lat, lng: restaurant.lng },
      { lat: user.lat, lng: user.lng },
      d.prepMinutes
    );

    mapped.push({
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      vegType: d.vegType,
      jainFriendly: d.jainFriendly,
      spiceLevel: d.spiceLevel,
      allergens: d.allergens,
      price: d.price,
      prepMinutes: d.prepMinutes,
      rating: Number(d.rating.toFixed(1)),
      estimatedEtaMinutes: eta.etaMinutes,
      isSafeForUser: safety.isSafeForUser,
      blockedReasons: safety.blockedReasons,
    });
  }

  return {
    restaurant: restaurantDto,
    dishes: mapped,
  };
}

export async function findSafeAlternatives(
  user: AuthenticatedUser,
  restaurantId: string,
  excludedDishId: string,
  limit = 3
): Promise<SafeAlternative[]> {
  const candidates = await db
    .select()
    .from(dishes)
    .where(eq(dishes.restaurantId, restaurantId))
    .orderBy(desc(dishes.rating), asc(dishes.price));

  const safe: SafeAlternative[] = [];
  for (const dish of candidates) {
    if (dish.id === excludedDishId) continue;
    if (evaluateDishSafety(user, dish).isSafeForUser) {
      safe.push({ id: dish.id, name: dish.name, price: dish.price });
      if (safe.length >= limit) break;
    }
  }
  return safe;
}
