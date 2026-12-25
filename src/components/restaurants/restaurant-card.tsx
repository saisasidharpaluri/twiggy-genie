"use client";

import { Clock, MapPin, ShieldCheck, Star } from "lucide-react";
import type { RestaurantDto } from "@/lib/schemas/commerce";
import { Badge } from "@/components/ui/badge";

const CUISINE_STYLE: Record<string, { bg: string; text: string; mono: string }> = {
  "South Indian": { bg: "bg-[#ECF7F1]", text: "text-[#145C3B]", mono: "SI" },
  "North Indian": { bg: "bg-[#FFF1EB]", text: "text-[#C93F10]", mono: "NI" },
  Biryani: { bg: "bg-[#FEF6E7]", text: "text-[#9A5207]", mono: "BR" },
  Chinese: { bg: "bg-[#FEF2F2]", text: "text-[#B42318]", mono: "CH" },
  "Street Food": { bg: "bg-[#FFF4E5]", text: "text-[#B54708]", mono: "SF" },
  Desserts: { bg: "bg-[#FDF2F8]", text: "text-[#9D174D]", mono: "DS" },
  Healthy: { bg: "bg-[#EFF8F3]", text: "text-[#176B45]", mono: "HL" },
  Seafood: { bg: "bg-[#EFF6FF]", text: "text-[#1D4ED8]", mono: "SF" },
};

export function RestaurantCard({
  restaurant,
  selected,
  onSelect,
}: {
  restaurant: RestaurantDto;
  selected?: boolean;
  onSelect: (id: string) => void;
}) {
  const tile = CUISINE_STYLE[restaurant.cuisine] ?? {
    bg: "bg-[#F3EDE3]",
    text: "text-[#5C5147]",
    mono: restaurant.cuisine.slice(0, 2).toUpperCase(),
  };

  return (
    <button
      type="button"
      onClick={() => onSelect(restaurant.id)}
      className="w-full text-left cursor-pointer group"
    >
      <div
        className={`rounded-2xl border p-4 transition-all duration-150 ${
          selected
            ? "border-[#E8501A] bg-white shadow-[0_12px_28px_-16px_rgba(232,80,26,0.45)] ring-2 ring-[#E8501A]/15"
            : "border-[#E9E1D5] bg-white hover:border-[#D3C6B4] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_-18px_rgba(28,22,18,0.28)]"
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-extrabold text-sm tracking-[-0.02em] ${tile.bg} ${tile.text}`}
          >
            {tile.mono}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold tracking-[-0.01em] text-[#1C1612] group-hover:text-[#E8501A] transition-colors">
                  {restaurant.name}
                </h3>
                <p className="text-[11px] font-medium text-[#7A6D60]">
                  {restaurant.cuisine} · {"₹".repeat(restaurant.priceBand)}
                  <span className="text-[#D9CFC0]">
                    {"₹".repeat(Math.max(0, 4 - restaurant.priceBand))}
                  </span>
                </p>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#176B45] px-2 py-0.5 font-mono-num text-[11px] font-bold text-white">
                <Star className="h-2.5 w-2.5 fill-white" /> {restaurant.rating}
              </span>
            </div>

            <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-[#6E6257]">
              {restaurant.description}
            </p>

            <div className="mt-2.5 flex flex-wrap items-center gap-2 text-[11px] text-[#7A6D60]">
              <Badge variant={restaurant.isOpen ? "success" : "danger"}>
                {restaurant.isOpen ? "Open" : "Closed"}
              </Badge>
              <span className="inline-flex items-center gap-1 font-mono-num">
                <Clock className="h-3 w-3" /> ~{restaurant.estimatedEtaMinutes}m
              </span>
              <span className="inline-flex items-center gap-1 font-mono-num">
                <MapPin className="h-3 w-3" /> {restaurant.distanceKm} km
              </span>
              {restaurant.untrustedContentSanitized && (
                <Badge variant="warning">
                  <ShieldCheck className="h-3 w-3" /> Sanitized
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}
