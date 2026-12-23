import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { updateCartItemInputSchema } from "@/lib/schemas/commerce";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { updateCartItem } from "@/lib/services/cart.service";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { itemId } = await context.params;
    const raw = await request.json().catch(() => null);
    const parsed = updateCartItemInputSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid quantity payload.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const cart = await updateCartItem(user, itemId, parsed.data.quantity);
    return NextResponse.json({ cart });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ itemId: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { itemId } = await context.params;
    const cart = await updateCartItem(user, itemId, 0);
    return NextResponse.json({ cart });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
