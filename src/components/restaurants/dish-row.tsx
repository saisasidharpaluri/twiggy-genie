"use client";

import { Clock, Flame, Plus, ShieldAlert, Star } from "lucide-react";
import type { DishDto } from "@/lib/schemas/commerce";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function DietMark({ vegType }: { vegType: DishDto["vegType"] }) {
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

export function DishRow({
  dish,
  restaurantOpen,
  onAdd,
}: {
  dish: DishDto;
  restaurantOpen: boolean;
  onAdd: (dishId: string) => void;
}) {
  return (
    <div
      className={`flex items-start justify-between gap-4 py-4 transition-opacity ${
        dish.isSafeForUser ? "" : "opacity-75"
      }`}
    >
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-wrap items-center gap-2">
          <DietMark vegType={dish.vegType} />
          <span className="text-[14px] font-bold tracking-[-0.01em] text-[#1C1612]">
            {dish.name}
          </span>
          {dish.jainFriendly && <Badge variant="success">Jain</Badge>}
          {dish.spiceLevel > 0 && (
            <span
              className="inline-flex items-center gap-0.5 rounded-full bg-[#FAF7F2] px-2 py-0.5 text-[10px] font-semibold text-[#7A6D60] border border-[#EDE6DB]"
              title={`Spice level ${dish.spiceLevel} / 5`}
            >
              {Array.from({ length: Math.min(dish.spiceLevel, 5) }).map((_, i) => (
                <Flame
                  key={i}
                  className={`h-2.5 w-2.5 ${
                    dish.spiceLevel >= 4
                      ? "fill-[#E8501A] text-[#E8501A]"
                      : "fill-[#D97706] text-[#D97706]"
                  }`}
                />
              ))}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#6E6257]">
          <span className="font-mono-num text-sm font-extrabold text-[#1C1612]">
            ₹{dish.price}
          </span>
          <span className="inline-flex items-center gap-1 font-mono-num text-[11px]">
            <Star className="h-3 w-3 fill-[#D97706] text-[#D97706]" /> {dish.rating}
          </span>
          <span className="inline-flex items-center gap-1 font-mono-num text-[11px]">
            <Clock className="h-3 w-3" /> {dish.prepMinutes}m prep · ~{dish.estimatedEtaMinutes}m ETA
          </span>
          {dish.allergens.length > 0 && (
            <span className="rounded-md bg-[#FEF6E7] px-1.5 py-0.5 text-[10.5px] font-medium text-[#9A5207]">
              Contains: {dish.allergens.join(", ")}
            </span>
          )}
        </div>

        {!dish.isSafeForUser && dish.blockedReasons.length > 0 && (
          <p className="inline-flex items-center gap-1.5 rounded-lg border border-[#F8CACA] bg-[#FEF2F2] px-2.5 py-1 text-[11px] font-medium text-[#B42318]">
            <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
            {dish.blockedReasons.join(" ")}
          </p>
        )}
      </div>

      <Button
        size="sm"
        variant={dish.isSafeForUser && restaurantOpen ? "primary" : "outline"}
        disabled={!dish.isSafeForUser || !restaurantOpen}
        onClick={() => onAdd(dish.id)}
        className="shrink-0 min-w-[78px]"
      >
        <Plus className="h-3.5 w-3.5" /> Add
      </Button>
    </div>
  );
}
