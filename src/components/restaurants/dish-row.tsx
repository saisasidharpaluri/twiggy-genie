"use client";

import { Clock, Flame, Plus, ShieldAlert } from "lucide-react";
import type { DishDto } from "@/lib/schemas/commerce";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              dish.vegType === "veg"
                ? "bg-emerald-600"
                : dish.vegType === "egg"
                  ? "bg-amber-500"
                  : "bg-red-600"
            }`}
          />
          <span className="text-sm font-medium text-zinc-900">{dish.name}</span>
          {dish.jainFriendly && <Badge variant="success">Jain</Badge>}
          {dish.spiceLevel > 0 && (
            <Badge variant={dish.spiceLevel >= 4 ? "warning" : "outline"}>
              <Flame className="h-3 w-3" /> {dish.spiceLevel}/5
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <span className="font-semibold text-zinc-800">₹{dish.price}</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> {dish.prepMinutes}m prep (~{dish.estimatedEtaMinutes}m ETA)
          </span>
          <span>★ {dish.rating}</span>
          {dish.allergens.length > 0 && (
            <span className="text-amber-700">
              Allergens: {dish.allergens.join(", ")}
            </span>
          )}
        </div>

        {!dish.isSafeForUser && dish.blockedReasons.length > 0 && (
          <p className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600">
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
      >
        <Plus className="h-3.5 w-3.5" /> Add
      </Button>
    </div>
  );
}
