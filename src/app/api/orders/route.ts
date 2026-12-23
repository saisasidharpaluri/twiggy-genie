import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { placeOrderInputSchema } from "@/lib/schemas/commerce";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { listOrders, placeOrder } from "@/lib/services/order.service";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const orders = await listOrders(user);
    return NextResponse.json({ orders });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const raw = await request.json().catch(() => null);
    const parsed = placeOrderInputSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message:
              "Invalid place-order payload. A valid confirmationId UUID from preview_order is required.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const order = await placeOrder(user, parsed.data);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
