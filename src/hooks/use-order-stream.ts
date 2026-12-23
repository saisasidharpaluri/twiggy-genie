"use client";

import { useEffect, useState } from "react";
import type { OrderDto } from "@/lib/schemas/commerce";

/**
 * Subscribes to live simulated order lifecycle updates over SSE (G3).
 */
export function useOrderStream(orderId: string | null, initialOrder?: OrderDto) {
  const [order, setOrder] = useState<OrderDto | null>(initialOrder ?? null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (initialOrder) {
      setOrder(initialOrder);
    }
  }, [initialOrder]);

  useEffect(() => {
    if (!orderId) return;
    if (
      order?.status === "DELIVERED" ||
      order?.status === "CANCELLED"
    ) {
      setConnected(false);
      return;
    }

    const source = new EventSource(`/api/orders/${orderId}/stream`);
    setConnected(true);

    source.addEventListener("status", (evt) => {
      try {
        const parsed = JSON.parse((evt as MessageEvent<string>).data) as {
          order: OrderDto;
        };
        if (parsed.order) setOrder(parsed.order);
      } catch {
        // ignore malformed event
      }
    });

    source.addEventListener("done", () => {
      setConnected(false);
      source.close();
    });

    source.onerror = () => {
      setConnected(false);
      source.close();
    };

    return () => {
      setConnected(false);
      source.close();
    };
  }, [orderId, order?.status]);

  return { order, setOrder, connected };
}
