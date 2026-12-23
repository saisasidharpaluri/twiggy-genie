import { desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db";
import { conversations } from "@/lib/db/schema";
import { toErrorResponseBody } from "@/lib/schemas/errors";

const createConversationSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
});

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);
    const items = await db
      .select()
      .from(conversations)
      .where(eq(conversations.userId, user.id))
      .orderBy(desc(conversations.updatedAt))
      .limit(30);

    return NextResponse.json({ conversations: items });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const raw = await request.json().catch(() => ({}));
    const parsed = createConversationSchema.safeParse(raw ?? {});

    const [created] = await db
      .insert(conversations)
      .values({
        userId: user.id,
        title: parsed.success && parsed.data.title
          ? parsed.data.title
          : "New Order Chat",
      })
      .returning();

    return NextResponse.json({ conversation: created }, { status: 201 });
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return NextResponse.json(body, { status });
  }
}
