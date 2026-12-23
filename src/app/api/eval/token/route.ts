import { NextResponse } from "next/server";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { evalTokenRequestSchema } from "@/lib/schemas/profile";
import { createEvalUserWithToken } from "@/lib/services/profile.service";

/**
 * Required automated-test contract:
 * POST /api/eval/token
 * Body: {"diet": "veg" | "jain" | "eggetarian" | "nonveg", "allergens": [...], "city": "...", "budget": 500}
 * Returns: {"token": "..."} usable as the MCP Bearer token.
 */
export async function POST(request: Request) {
  try {
    const raw = await request.json().catch(() => null);
    const parsed = evalTokenRequestSchema.safeParse(raw ?? {});

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid eval token profile payload.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const { token } = await createEvalUserWithToken(parsed.data);
    return NextResponse.json({ token }, { status: 201 });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
