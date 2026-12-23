"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import type { CartItemDto } from "@/lib/schemas/commerce";
import { Badge } from "@/components/ui/badge";

function DietDot({ vegType }: { vegType: CartItemDto["vegType"] }) {
  const color =
    vegType === "veg"
      ? "border-emerald-600 bg-emerald-600"
      : vegType === "egg"
        ? "border-amber-500 bg-amber-500"
        : "border-red-600 bg-red-600";
  const ring =
    vegType === "veg"
      ? "border-emerald-600"
      : vegType === "egg"
        ? "border-amber-500"
        : "border-red-600";

  return (
    <span className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-sm border ${ring}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
    </span>
  );
}

export function CartItemRow({
  item,
  onChangeQty,
}: {
  item: CartItemDto;
  onChangeQty: (itemId: string, qty: number) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-2 py-2.5">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-1.5">
          <DietDot vegType={item.vegType} />
          <span className="truncate text-sm font-medium text-zinc-900">
            {item.dishName}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1 text-[11px] text-zinc-500">
          <span>₹{item.unitPrice}</span>
          {item.jainFriendly && <Badge variant="success">Jain</Badge>}
          {item.spiceLevel >= 4 && <Badge variant="warning">Spicy</Badge>}
        </div>
      </div>

      <div className="flex flex-col items-end gap-1">
        <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white">
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => onChangeQty(item.id, item.quantity - 1)}
            className="p-1 text-zinc-600 hover:text-zinc-900 cursor-pointer"
          >
            {item.quantity <= 1 ? (
              <Trash2 className="h-3.5 w-3.5 text-red-500" />
            ) : (
              <Minus className="h-3.5 w-3.5" />
            )}
          </button>
          <span className="w-6 text-center text-xs font-semibold">
            {item.quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => onChangeQty(item.id, item.quantity + 1)}
            className="p-1 text-zinc-600 hover:text-zinc-900 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <span className="text-xs font-semibold text-zinc-900">
          ₹{item.lineTotal}
        </span>
      </div>
    </div>
  );
}
