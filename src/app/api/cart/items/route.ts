import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { addToCartInputSchema } from "@/lib/schemas/commerce";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { addToCart } from "@/lib/services/cart.service";

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const raw = await request.json().catch(() => null);
    const parsed = addToCartInputSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid add-to-cart payload.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const cart = await addToCart(user, parsed.data);
    return NextResponse.json({ cart }, { status: 201 });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
