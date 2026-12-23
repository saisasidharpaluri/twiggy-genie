import { NextResponse } from "next/server";
import {
  getOptionalAuthUser,
  type AuthenticatedUser,
} from "@/lib/auth/middleware";
import { getCityCentroid, normalizeCityName } from "@/lib/geo/cities";
import { restaurantSearchSchema } from "@/lib/schemas/commerce";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { searchRestaurants } from "@/lib/services/catalog.service";

function makeGuestContext(cityParam: string | null): AuthenticatedUser {
  const city = normalizeCityName(cityParam ?? "Bengaluru");
  const coords = getCityCentroid(city);
  return {
    id: "00000000-0000-0000-0000-000000000000",
    email: "guest@twiggy.local",
    name: "Guest",
    diet: "nonveg",
    allergens: [],
    defaultBudget: 500,
    addressText: `${city} Central`,
    city,
    lat: coords.lat,
    lng: coords.lng,
    isEvalUser: false,
  };
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const params = Object.fromEntries(url.searchParams.entries());
    const parsed = restaurantSearchSchema.safeParse(params);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid restaurant search query parameters.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const user =
      (await getOptionalAuthUser(request)) ??
      makeGuestContext(url.searchParams.get("city"));
    const restaurants = await searchRestaurants(user, parsed.data);

    return NextResponse.json({
      restaurants,
      totalReturned: restaurants.length,
    });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
