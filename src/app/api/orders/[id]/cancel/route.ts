import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/middleware";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { cancelOrder } from "@/lib/services/order.service";

const cancelBodySchema = z.object({
  reason: z.string().trim().max(200).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth(request);
    const { id } = await context.params;
    const raw = await request.json().catch(() => ({}));
    const parsed = cancelBodySchema.safeParse(raw ?? {});

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid cancel order payload.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const order = await cancelOrder(user, id, parsed.data.reason);
    return NextResponse.json({ order, cancelled: true });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
