import { requireAuth } from "@/lib/auth/middleware";
import { toErrorResponseBody } from "@/lib/schemas/errors";
import { trackOrder } from "@/lib/services/order.service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const POLL_INTERVAL_MS = 3000;
const MAX_STREAM_DURATION_MS = 180_000;

/**
 * Server-Sent Events (SSE) endpoint pushing live simulated order updates (G3).
 * Uses timestamp-driven syncOrderStatus on each tick so it works reliably on
 * serverless platforms as well as long-lived Node servers.
 */
export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  let user;
  try {
    user = await requireAuth(request);
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return Response.json(body, { status });
  }

  const { id } = await context.params;

  // Verify order exists and belongs to this user before opening stream
  try {
    await trackOrder(user, id);
  } catch (err) {
    const { status, body } = toErrorResponseBody(err);
    return Response.json(body, { status });
  }

  const encoder = new TextEncoder();
  const startedAt = Date.now();

  const stream = new ReadableStream({
    async start(controller) {
      let lastStatus: string | null = null;
      let closed = false;

      const sendEvent = (event: string, data: unknown) => {
        if (closed) return;
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
        );
      };

      const closeStream = () => {
        if (closed) return;
        closed = true;
        try {
          controller.close();
        } catch {
          // already closed
        }
      };

      request.signal.addEventListener("abort", closeStream);

      const tick = async (): Promise<boolean> => {
        if (closed || request.signal.aborted) return true;
        try {
          const order = await trackOrder(user, id);
          if (order.status !== lastStatus) {
            lastStatus = order.status;
            sendEvent("status", { order });
          } else {
            sendEvent("heartbeat", { status: order.status });
          }

          if (order.status === "DELIVERED" || order.status === "CANCELLED") {
            sendEvent("done", { status: order.status });
            return true;
          }
        } catch {
          sendEvent("error", { message: "Failed to refresh order status." });
          return true;
        }

        return Date.now() - startedAt >= MAX_STREAM_DURATION_MS;
      };

      const shouldStop = await tick();
      if (shouldStop) {
        closeStream();
        return;
      }

      const interval = setInterval(async () => {
        const stop = await tick();
        if (stop) {
          clearInterval(interval);
          closeStream();
        }
      }, POLL_INTERVAL_MS);

      request.signal.addEventListener("abort", () => clearInterval(interval));
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
