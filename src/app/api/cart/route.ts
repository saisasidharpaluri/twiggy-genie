import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { clearCart, viewCart } from "@/lib/services/cart.service";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const cart = await viewCart(user);
    return NextResponse.json({ cart });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireAuth(request);
    await clearCart(user.id);
    const cart = await viewCart(user);
    return NextResponse.json({ cart });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
