"use client";

import { useCallback, useEffect, useState } from "react";
import { Search, ShieldCheck, Store } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { DishRow } from "@/components/restaurants/dish-row";
import { RestaurantCard } from "@/components/restaurants/restaurant-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCart } from "@/hooks/use-cart";
import type { DishDto, RestaurantDto } from "@/lib/schemas/commerce";
import { SUPPORTED_CITIES, type ProfileDto } from "@/lib/schemas/profile";

const CUISINES = [
  "All",
  "South Indian",
  "North Indian",
  "Biryani",
  "Chinese",
  "Street Food",
  "Desserts",
  "Healthy",
  "Seafood",
];

export default function RestaurantsPage() {
  const [user, setUser] = useState<ProfileDto | null>(null);
  const [city, setCity] = useState("Bengaluru");
  const [cuisine, setCuisine] = useState("All");
  const [query, setQuery] = useState("");
  const [openOnly, setOpenOnly] = useState(false);
  const [restaurants, setRestaurants] = useState<RestaurantDto[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [menuRestaurant, setMenuRestaurant] = useState<RestaurantDto | null>(null);
  const [dishes, setDishes] = useState<DishDto[]>([]);
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; msg: string } | null>(
    null
  );
  const { addItem } = useCart(Boolean(user));

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          const profile = data.user as ProfileDto;
          setUser(profile);
          setCity(profile.city);
        } else if (typeof window !== "undefined") {
          const saved = window.localStorage.getItem("twiggy_city");
          if (saved) setCity(saved);
        }
      })
      .catch(() => {});

    const onCityChanged = (evt: Event) => {
      const detail = (evt as CustomEvent<{ city?: string; profile?: ProfileDto }>).detail;
      if (detail?.profile) setUser(detail.profile);
      if (detail?.city) {
        setCity(detail.city);
        setSelectedId(null);
        setMenuRestaurant(null);
        setDishes([]);
      }
    };
    window.addEventListener("twiggy:city-changed", onCityChanged);
    return () => window.removeEventListener("twiggy:city-changed", onCityChanged);
  }, []);

  const loadRestaurants = useCallback(async () => {
    const params = new URLSearchParams({ city, limit: "30" });
    if (cuisine !== "All") params.set("cuisine", cuisine);
    if (query.trim()) params.set("query", query.trim());
    if (openOnly) params.set("openOnly", "true");

    const res = await fetch(`/api/restaurants?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setRestaurants(data.restaurants as RestaurantDto[]);
    }
  }, [city, cuisine, query, openOnly]);

  useEffect(() => {
    void loadRestaurants();
  }, [loadRestaurants]);

  const selectRestaurant = async (id: string) => {
    setSelectedId(id);
    setNotice(null);
    const res = await fetch(`/api/restaurants/${id}/menu`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setMenuRestaurant(data.restaurant as RestaurantDto);
      setDishes(data.dishes as DishDto[]);
    }
  };

  const handleAddDish = async (dishId: string) => {
    if (!user) {
      setNotice({
        kind: "err",
        msg: "Please log in first to add items to your cart.",
      });
      return;
    }
    const result = await addItem(dishId, 1, false);
    if (!result.ok) {
      setNotice({ kind: "err", msg: result.error });
      return;
    }
    setNotice({
      kind: "ok",
      msg: `Added ${dishId} to your cart! Head to Genie to preview & checkout.`,
    });
  };

  return (
    <AppShell
      user={user}
      onProfileChange={(updated) => {
        setUser(updated);
        setCity(updated.city);
      }}
    >
      <div className="space-y-5">
        {/* Editorial dark header banner */}
        <div className="relative overflow-hidden rounded-3xl bg-[#02060C] px-6 py-7 text-white sm:px-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#FC8019]/35 blur-3xl" />
          <div className="relative flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FF8552]">
                <Store className="h-3.5 w-3.5" /> Twiggy Catalogue
              </div>
              <h1 className="text-2xl font-extrabold tracking-[-0.03em] sm:text-3xl">
                Kitchens in {city}
              </h1>
              <p className="text-xs text-[#CFC4B5] sm:text-sm">
                Live Haversine ETAs, sanitized descriptions, and instant safety badges for your profile.
              </p>
            </div>
            <div className="flex items-center gap-5 text-xs">
              <div>
                <div className="font-mono-num text-lg font-extrabold text-white">
                  120
                </div>
                <div className="text-[#B8ABA0]">Kitchens</div>
              </div>
              <div className="h-7 w-px bg-white/15" />
              <div>
                <div className="font-mono-num text-lg font-extrabold text-white">
                  3,000
                </div>
                <div className="text-[#B8ABA0]">Dishes</div>
              </div>
              <div className="h-7 w-px bg-white/15" />
              <div>
                <div className="font-mono-num text-lg font-extrabold text-[#6EE7B7]">
                  8/8
                </div>
                <div className="text-[#B8ABA0]">Injections blocked</div>
              </div>
            </div>
          </div>
        </div>

        {/* Filter bar */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-xl border border-[#E2D8C9] bg-white px-3.5 py-2.5 text-sm font-semibold text-[#1C1612] focus:border-[#E8501A] focus:outline-none"
            >
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="absolute left-3.5 top-3 h-4 w-4 text-[#9D8F82]" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search kitchens, cuisines, or dishes…"
                className="pl-10"
              />
            </div>

            <label className="inline-flex items-center gap-2 rounded-xl border border-[#E2D8C9] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#1C1612] cursor-pointer hover:border-[#CBBDA9]">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => setOpenOnly(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#E8501A]"
              />
              Open now only
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {CUISINES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCuisine(c)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  cuisine === c
                    ? "bg-[#1C1612] text-[#FAF7F2] shadow-xs"
                    : "border border-[#E5DCCF] bg-white text-[#63584D] hover:bg-[#F3EDE3]"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>

        {notice && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
              notice.kind === "ok"
                ? "border-[#C6E8D5] bg-[#ECF7F1] text-[#145C3B]"
                : "border-[#F8CACA] bg-[#FEF2F2] text-[#B42318]"
            }`}
          >
            {notice.msg}
          </div>
        )}

        <div className="grid gap-5 lg:grid-cols-[400px_1fr]">
          <div className="custom-scroll space-y-2.5 max-h-[calc(100vh-14rem)] overflow-y-auto pr-1">
            {restaurants.map((r) => (
              <RestaurantCard
                key={r.id}
                restaurant={r}
                selected={selectedId === r.id}
                onSelect={selectRestaurant}
              />
            ))}
            {restaurants.length === 0 && (
              <Card className="p-8 text-center text-xs text-[#7A6D60]">
                No kitchens match your current filters.
              </Card>
            )}
          </div>

          <Card className="custom-scroll max-h-[calc(100vh-14rem)] overflow-y-auto p-5">
            {!menuRestaurant ? (
              <div className="flex h-72 flex-col items-center justify-center text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF7F2] border border-[#E9E1D5] text-[#9D8F82]">
                  <Store className="h-5 w-5" />
                </div>
                <p className="text-sm font-bold text-[#1C1612]">
                  Pick a kitchen to explore its menu
                </p>
                <p className="mt-1 text-xs text-[#7A6D60]">
                  Safe and blocked dishes are labeled live against your profile.
                </p>
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EFE8DD] pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-extrabold tracking-[-0.02em] text-[#1C1612]">
                        {menuRestaurant.name}
                      </h2>
                      <Badge variant={menuRestaurant.isOpen ? "success" : "danger"}>
                        {menuRestaurant.isOpen ? "Open" : "Closed"}
                      </Badge>
                      {menuRestaurant.untrustedContentSanitized && (
                        <Badge variant="warning">
                          <ShieldCheck className="h-3 w-3" /> Prompt injection sanitized
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-[#6E6257]">
                      {menuRestaurant.cuisine} · {menuRestaurant.openHours} · ~
                      {menuRestaurant.estimatedEtaMinutes} min ETA · {dishes.length} dishes
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-[#F0E9DE]">
                  {dishes.map((dish) => (
                    <DishRow
                      key={dish.id}
                      dish={dish}
                      restaurantOpen={menuRestaurant.isOpen}
                      onAdd={handleAddDish}
                    />
                  ))}
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
