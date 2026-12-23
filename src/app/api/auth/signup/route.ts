import { NextResponse } from "next/server";
import { setSessionCookie } from "@/lib/auth/session";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { signupSchema } from "@/lib/schemas/profile";
import { createUserAccount } from "@/lib/services/profile.service";

export async function POST(request: Request) {
  try {
    const raw = await request.json().catch(() => null);
    const parsed = signupSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid signup payload.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const user = await createUserAccount(parsed.data);
    await setSessionCookie(user.id);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
