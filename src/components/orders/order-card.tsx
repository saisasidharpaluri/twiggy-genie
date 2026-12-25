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
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EFE8DD] bg-[#FAF7F2]/60 px-5 py-3.5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold tracking-[-0.01em] text-[#1C1612]">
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
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#176B45]">
                <Radio className="h-3 w-3 animate-pulse" /> Live SSE
              </span>
            )}
          </div>
          <p className="mt-0.5 font-mono-num text-[11px] text-[#8A7D70]">
            #{active.id.slice(0, 8)} · {new Date(active.placedAt).toLocaleString()}
          </p>
        </div>

        <div className="text-right">
          <div className="font-mono-num text-base font-extrabold text-[#1C1612]">
            ₹{active.totalAmount.toLocaleString("en-IN")}
          </div>
          <div className="inline-flex items-center gap-1 font-mono-num text-[11px] text-[#6E6257]">
            <Clock className="h-3 w-3" /> ~{active.etaMinutes} min ETA
          </div>
        </div>
      </div>

      <div className="space-y-4 p-5">
        <OrderStatusStepper status={active.status} />

        <div className="space-y-1.5 rounded-xl border border-[#EDE6DB] bg-[#FAF7F2] p-3 text-xs">
          {active.items.map((item, i) => (
            <div
              key={`${item.dishId}-${i}`}
              className="flex justify-between gap-2 text-[#2A221C]"
            >
              <span>
                <span className="font-mono-num font-semibold text-[#E8501A]">
                  {item.quantity}×
                </span>{" "}
                {item.dishName}
              </span>
              <span className="font-mono-num font-semibold text-[#1C1612]">
                ₹{item.lineTotal}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6E6257]">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-[#E8501A]" /> {active.deliveryAddress}
          </span>
          {active.canCancel && (
            <Button
              variant="outline"
              size="sm"
              disabled={cancelling}
              onClick={handleCancel}
            >
              {cancelling ? "Cancelling…" : "Cancel order"}
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
