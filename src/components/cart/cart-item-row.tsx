"use client";

import { Minus, Plus, Trash2 } from "lucide-react";
import type { CartItemDto } from "@/lib/schemas/commerce";
import { Badge } from "@/components/ui/badge";

function DietMark({ vegType }: { vegType: CartItemDto["vegType"] }) {
  const color =
    vegType === "veg"
      ? "bg-[#176B45]"
      : vegType === "egg"
        ? "bg-[#D97706]"
        : "bg-[#B42318]";
  const ring =
    vegType === "veg"
      ? "border-[#176B45]"
      : vegType === "egg"
        ? "border-[#D97706]"
        : "border-[#B42318]";

  return (
    <span
      className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border-[1.5px] bg-white ${ring}`}
    >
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
    <div className="flex items-start justify-between gap-2.5 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center gap-2">
          <DietMark vegType={item.vegType} />
          <span className="truncate text-[13px] font-semibold text-[#1C1612]">
            {item.dishName}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 pl-5.5 text-[11px] text-[#7A6D60]">
          <span className="font-mono-num">₹{item.unitPrice} each</span>
          {item.jainFriendly && <Badge variant="success">Jain</Badge>}
          {item.spiceLevel >= 4 && <Badge variant="warning">Spicy</Badge>}
        </div>
      </div>

      <div className="flex flex-col items-end gap-1">
        <div className="inline-flex items-center overflow-hidden rounded-lg border border-[#E2D8C9] bg-[#FAF7F2]">
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => onChangeQty(item.id, item.quantity - 1)}
            className="flex h-6 w-6 items-center justify-center text-[#5C5147] transition-colors hover:bg-[#EFE8DD] cursor-pointer"
          >
            {item.quantity <= 1 ? (
              <Trash2 className="h-3 w-3 text-[#B42318]" />
            ) : (
              <Minus className="h-3 w-3" />
            )}
          </button>
          <span className="w-6 text-center font-mono-num text-xs font-bold text-[#1C1612]">
            {item.quantity}
          </span>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => onChangeQty(item.id, item.quantity + 1)}
            className="flex h-6 w-6 items-center justify-center text-[#176B45] transition-colors hover:bg-[#ECF7F1] cursor-pointer"
          >
            <Plus className="h-3 w-3" />
          </button>
        </div>
        <span className="font-mono-num text-xs font-bold text-[#1C1612]">
          ₹{item.lineTotal}
        </span>
      </div>
    </div>
  );
}
