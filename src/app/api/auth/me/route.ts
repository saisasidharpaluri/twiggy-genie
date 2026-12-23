import { NextResponse } from "next/server";
import { getOptionalAuthUser } from "@/lib/auth/middleware";
import { toErrorResponseBody } from "@/lib/schemas/errors";

export async function GET(request: Request) {
  try {
    const user = await getOptionalAuthUser(request);
    if (!user) {
      return NextResponse.json({ user: null }, { status: 401 });
    }
    return NextResponse.json({ user });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
