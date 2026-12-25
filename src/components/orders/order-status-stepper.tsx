"use client";

import { Bike, Check, ChefHat, Home, ReceiptText } from "lucide-react";
import type { OrderStatus } from "@/lib/schemas/commerce";

const STEPS: Array<{
  key: Exclude<OrderStatus, "CANCELLED">;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: "PLACED", label: "Placed", Icon: ReceiptText },
  { key: "ACCEPTED", label: "Accepted", Icon: Check },
  { key: "PREPARING", label: "Preparing", Icon: ChefHat },
  { key: "OUT_FOR_DELIVERY", label: "On the way", Icon: Bike },
  { key: "DELIVERED", label: "Delivered", Icon: Home },
];

export function OrderStatusStepper({ status }: { status: OrderStatus }) {
  if (status === "CANCELLED") {
    return (
      <div className="rounded-xl border border-[#F8CACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-semibold text-[#B42318]">
        Order cancelled — no further updates will be sent.
      </div>
    );
  }

  const activeIdx = Math.max(
    0,
    STEPS.findIndex((s) => s.key === status)
  );

  return (
    <div className="flex items-start justify-between gap-1 py-1">
      {STEPS.map(({ key, label, Icon }, idx) => {
        const done = idx <= activeIdx;
        const current = idx === activeIdx && status !== "DELIVERED";
        return (
          <div key={key} className="flex flex-1 flex-col items-center gap-1.5">
            <div className="flex w-full items-center">
              <div
                className={`h-0.5 flex-1 rounded-full transition-colors ${
                  idx === 0
                    ? "bg-transparent"
                    : done
                      ? "bg-[#E8501A]"
                      : "bg-[#E5DCCF]"
                }`}
              />
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition-all ${
                  current
                    ? "border-[#E8501A] bg-[#E8501A] text-white shadow-[0_0_0_4px_rgba(232,80,26,0.16)]"
                    : done
                      ? "border-[#1C1612] bg-[#1C1612] text-white"
                      : "border-[#DFD5C7] bg-white text-[#B5A89B]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div
                className={`h-0.5 flex-1 rounded-full transition-colors ${
                  idx === STEPS.length - 1
                    ? "bg-transparent"
                    : idx < activeIdx
                      ? "bg-[#E8501A]"
                      : "bg-[#E5DCCF]"
                }`}
              />
            </div>
            <span
              className={`text-center text-[10px] font-semibold ${
                current
                  ? "text-[#C93F10]"
                  : done
                    ? "text-[#1C1612]"
                    : "text-[#9D8F82]"
              }`}
            >
              {label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
