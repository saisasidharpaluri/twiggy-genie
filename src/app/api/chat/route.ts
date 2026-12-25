import type { CoreMessage } from "ai";
import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { streamGenieTurn, type GenieStreamEvent } from "@/lib/agent/runner";
import { requireAuth } from "@/lib/auth/middleware";
import { db } from "@/lib/db";
import { conversations, messages } from "@/lib/db/schema";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { logger } from "@/lib/utils/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const chatRequestSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1).max(2000),
});

export async function POST(request: Request) {
  let user;
  try {
    user = await requireAuth(request);
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return Response.json(body, { status });
  }

  const raw = await request.json().catch(() => null);
  const parsed = chatRequestSchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Please provide a non-empty message.",
          details: { issues: parsed.error.flatten() },
        },
      },
      { status: 400 }
    );
  }

  let conversationId = parsed.data.conversationId;
  if (conversationId) {
    const [existing] = await db
      .select({ id: conversations.id })
      .from(conversations)
      .where(
        and(
          eq(conversations.id, conversationId),
          eq(conversations.userId, user.id)
        )
      )
      .limit(1);
    if (!existing) {
      return Response.json(
        { error: { code: "NOT_FOUND", message: "Conversation not found." } },
        { status: 404 }
      );
    }
  } else {
    const title = parsed.data.message.slice(0, 60);
    const [created] = await db
      .insert(conversations)
      .values({ userId: user.id, title })
      .returning({ id: conversations.id });
    if (!created) {
      return Response.json(
        {
          error: {
            code: "INTERNAL_ERROR",
            message: "Failed to create conversation.",
          },
        },
        { status: 500 }
      );
    }
    conversationId = created.id;
  }

  // Persist user turn
  await db.insert(messages).values({
    conversationId,
    role: "user",
    content: parsed.data.message,
  });

  const historyRows = await db
    .select({ role: messages.role, content: messages.content })
    .from(messages)
    .where(eq(messages.conversationId, conversationId))
    .orderBy(asc(messages.createdAt));

  const coreMessages: CoreMessage[] = historyRows
    .filter((m) => m.role === "user" || m.role === "assistant")
    .slice(-20)
    .map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

  const activeConversationId = conversationId;
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (event: GenieStreamEvent) => {
        controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };

      try {
        const result = await streamGenieTurn({
          user,
          conversationId: activeConversationId,
          messages: coreMessages,
          emit,
        });

        await db.insert(messages).values({
          conversationId: activeConversationId,
          role: "assistant",
          content: result.text || "(Done)",
          toolCalls: result.toolCalls,
          usage: result.usage,
        });

        await db
          .update(conversations)
          .set({ updatedAt: new Date() })
          .where(eq(conversations.id, activeConversationId));
      } catch (err) {
        logger.error("chat_turn_failed", {
          conversationId: activeConversationId,
          message: err instanceof Error ? err.message : String(err),
        });
        const { body } = toErrorResponseBody(err);
        emit({ type: "error", message: body.error.message });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
    },
  });
}
