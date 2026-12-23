import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { previewOrder } from "@/lib/services/confirmation.service";

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const preview = await previewOrder(user);
    return NextResponse.json({ preview }, { status: 201 });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
