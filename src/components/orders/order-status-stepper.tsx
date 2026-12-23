"use client";

import type { OrderStatus } from "@/lib/schemas/commerce";

const STEPS: Array<{ key: Exclude<OrderStatus, "CANCELLED">; label: string }> = [
  { key: "PLACED", label: "Placed" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "PREPARING", label: "Preparing" },
  { key: "OUT_FOR_DELIVERY", label: "On the way" },
  { key: "DELIVERED", label: "Delivered" },
];

export function OrderStatusStepper({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
        This order was cancelled.
      </div>
    );
  }

  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === status)
  );

  return (
    <div className="flex items-center justify-between gap-1">
      {STEPS.map((step, idx) => {
        const done = idx <= activeIdx;
        return (
          <div key={step.key} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full items-center">
              <div
                className={`h-1 flex-1 rounded-full ${
                  idx === 0 ? "bg-transparent" : done ? "bg-orange-500" : "bg-zinc-200"
                }`}
              />
              <span
                className={`h-3 w-3 shrink-0 rounded-full border-2 ${
                  done
                    ? "border-orange-600 bg-orange-600"
                    : "border-zinc-300 bg-white"
                }`}
              />
              <div
                className={`h-1 flex-1 rounded-full ${
                  idx === STEPS.length - 1
                    ? "bg-transparent"
                    : idx < activeIdx
                      ? "bg-orange-500"
                      : "bg-zinc-200"
                }`}
              />
            </div>
            <span
              className={`text-center text-[10px] font-medium ${
                done ? "text-orange-700" : "text-zinc-400"
              }`}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
