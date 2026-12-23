"use client";

import { useState } from "react";
import { Clock, MapPin, Radio } from "lucide-react";
import { useOrderStream } from "@/hooks/use-order-stream";
import type { OrderDto } from "@/lib/schemas/commerce";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { OrderStatusStepper } from "./order-status-stepper";

export function OrderCard({
  initialOrder,
  onUpdated,
}: {
  initialOrder: OrderDto;
  onUpdated?: (order: OrderDto) => void;
}) {
  const { order, setOrder, connected } = useOrderStream(
    initialOrder.id,
    initialOrder
  );
  const [cancelling, setCancelling] = useState(false);

  const active = order ?? initialOrder;

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${active.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: "Cancelled by user from Orders page" }),
      });
      if (res.ok) {
        const data = await res.json();
        setOrder(data.order as OrderDto);
        onUpdated?.(data.order as OrderDto);
      }
    } finally {
      setCancelling(false);
    }
  };

  return (
    <Card className="p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-zinc-900">
              {active.restaurantName}
            </h3>
            <Badge
              variant={
                active.status === "CANCELLED"
                  ? "danger"
                  : active.status === "DELIVERED"
                    ? "success"
                    : "brand"
              }
            >
              {active.status.replaceAll("_", " ")}
            </Badge>
            {connected && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                <Radio className="h-3 w-3 animate-pulse" /> Live
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-500 font-mono">
            ID: {active.id.slice(0, 8)}… · {new Date(active.placedAt).toLocaleString()}
          </p>
        </div>

        <div className="text-right">
          <div className="text-sm font-semibold text-zinc-900">
            ₹{active.totalAmount.toLocaleString("en-IN")}
          </div>
          <div className="inline-flex items-center gap-1 text-xs text-zinc-500">
            <Clock className="h-3 w-3" /> ~{active.etaMinutes} min ETA
          </div>
        </div>
      </div>

      <OrderStatusStepper status={active.status} />

      <div className="space-y-1 rounded-xl bg-zinc-50 p-3 text-xs">
        {active.items.map((item, i) => (
          <div key={`${item.dishId}-${i}`} className="flex justify-between">
            <span>
              {item.quantity}× {item.dishName}
            </span>
            <span className="font-medium">₹{item.lineTotal}</span>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-zinc-500">
        <span className="inline-flex items-center gap-1">
          <MapPin className="h-3.5 w-3.5" /> {active.deliveryAddress}
        </span>
        {active.canCancel && (
          <Button
            variant="outline"
            size="sm"
            disabled={cancelling}
            onClick={handleCancel}
          >
            {cancelling ? "Cancelling…" : "Cancel Order"}
          </Button>
        )}
      </div>
    </Card>
  );
}
