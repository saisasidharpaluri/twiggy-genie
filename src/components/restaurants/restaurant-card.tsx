"use client";

import { Clock, MapPin, Star } from "lucide-react";
import type { RestaurantDto } from "@/lib/schemas/commerce";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export function RestaurantCard({
  restaurant,
  selected,
  onSelect,
}: {
  restaurant: RestaurantDto;
  selected?: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onSelect(restaurant.id)}
      className="w-full text-left cursor-pointer"
    >
      <Card
        className={`p-4 transition-all hover:border-orange-300 ${
          selected ? "border-orange-500 ring-2 ring-orange-500/20" : ""
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-semibold text-zinc-900">
                {restaurant.name}
              </h3>
              <Badge variant={restaurant.isOpen ? "success" : "danger"}>
                {restaurant.isOpen ? "Open" : "Closed"}
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500">
              {restaurant.cuisine} · {"₹".repeat(restaurant.priceBand)}
            </p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
            <Star className="h-3 w-3 fill-emerald-600" /> {restaurant.rating}
          </span>
        </div>

        <p className="mt-2 line-clamp-2 text-xs text-zinc-600">
          {restaurant.description}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3" /> ~{restaurant.estimatedEtaMinutes} min
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3" /> {restaurant.distanceKm} km · {restaurant.city}
          </span>
          <span>{restaurant.openHours}</span>
        </div>
      </Card>
    </button>
  );
}
