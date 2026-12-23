import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/middleware";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { updateProfileSchema } from "@/lib/schemas/profile";
import { getProfile, updateProfile } from "@/lib/services/profile.service";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const profile = await getProfile(user.id);
    return NextResponse.json({ profile });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireAuth(request);
    const raw = await request.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(raw);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid profile update payload.",
            details: { issues: parsed.error.flatten() },
          },
        },
        { status: 400 }
      );
    }

    const profile = await updateProfile(user.id, parsed.data);
    return NextResponse.json({ profile });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
