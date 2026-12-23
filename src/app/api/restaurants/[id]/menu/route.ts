import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getOptionalAuthUser,
  type AuthenticatedUser,
} from "@/lib/auth/middleware";
import { getCityCentroid } from "@/lib/geo/cities";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { getMenu } from "@/lib/services/catalog.service";

const querySchema = z.object({
  safeOnly: z.coerce.boolean().optional().default(false),
  maxPrice: z.coerce.number().int().positive().optional(),
  maxSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
  minSpiceLevel: z.coerce.number().int().min(0).max(5).optional(),
  query: z.string().trim().min(1).optional(),
});

function makeGuestContext(): AuthenticatedUser {
  const coords = getCityCentroid("Bengaluru");
  return {
    id: "00000000-0000-0000-0000-000000000000",
    email: "guest@twiggy.local",
    name: "Guest",
    diet: "nonveg",
    allergens: [],
    defaultBudget: 500,
    addressText: "Bengaluru Central",
    city: "Bengaluru",
    lat: coords.lat,
    lng: coords.lng,
    isEvalUser: false,
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const url = new URL(request.url);
    const parsed = querySchema.safeParse(
      Object.fromEntries(url.searchParams.entries())
    );

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid menu filter query parameters.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const user = (await getOptionalAuthUser(request)) ?? makeGuestContext();
    const result = await getMenu(user, {
      restaurantId: id,
      ...parsed.data,
    });

    return NextResponse.json({
      ...result,
      totalReturned: result.dishes.length,
    });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
