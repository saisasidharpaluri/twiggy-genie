"use client";

import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { DishRow } from "@/components/restaurants/dish-row";
import { RestaurantCard } from "@/components/restaurants/restaurant-card";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useCart } from "@/hooks/use-cart";
import type { DishDto, RestaurantDto } from "@/lib/schemas/commerce";
import { SUPPORTED_CITIES, type ProfileDto } from "@/lib/schemas/profile";

export default function RestaurantsPage() {
  const [user, setUser] = useState<ProfileDto | null>(null);
  const [city, setCity] = useState("Bengaluru");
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
        }
      })
      .catch(() => {});
  }, []);

  const loadRestaurants = useCallback(async () => {
    const params = new URLSearchParams({ city, limit: "30" });
    if (query.trim()) params.set("query", query.trim());
    if (openOnly) params.set("openOnly", "true");

    const res = await fetch(`/api/restaurants?${params.toString()}`, {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setRestaurants(data.restaurants as RestaurantDto[]);
    }
  }, [city, query, openOnly]);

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
      setNotice({ kind: "err", msg: "Please log in first to add items to your cart." });
      return;
    }
    const result = await addItem(dishId, 1, false);
    if (!result.ok) {
      setNotice({ kind: "err", msg: result.error });
      return;
    }
    setNotice({ kind: "ok", msg: `Added ${dishId} to your cart! View it on the Genie page.` });
  };

  return (
    <AppShell user={user}>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900">Restaurants</h1>
            <p className="text-sm text-zinc-500">
              Browse menus with live ETA, sanitized descriptions, and profile-aware safety flags.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900"
            >
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="relative w-56">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-400" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search name or cuisine…"
                className="pl-9"
              />
            </div>
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 cursor-pointer">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => setOpenOnly(e.target.checked)}
                className="accent-orange-600"
              />
              Open only
            </label>
          </div>
        </div>

        {notice && (
          <div
            className={`rounded-xl border px-3 py-2 text-xs ${
              notice.kind === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {notice.msg}
          </div>
        )}

        <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
          <div className="space-y-2.5 max-h-[calc(100vh-12rem)] overflow-y-auto pr-1">
            {restaurants.map((r) => (
              <RestaurantCard
                key={r.id}
                restaurant={r}
                selected={selectedId === r.id}
                onSelect={selectRestaurant}
              />
            ))}
            {restaurants.length === 0 && (
              <Card className="p-6 text-center text-xs text-zinc-500">
                No restaurants match your current filter.
              </Card>
            )}
          </div>

          <Card className="p-4 max-h-[calc(100vh-12rem)] overflow-y-auto">
            {!menuRestaurant ? (
              <div className="flex h-64 items-center justify-center text-sm text-zinc-500">
                Select a restaurant to view its menu and safety badges.
              </div>
            ) : (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-semibold text-zinc-900">
                        {menuRestaurant.name}
                      </h2>
                      <Badge variant={menuRestaurant.isOpen ? "success" : "danger"}>
                        {menuRestaurant.isOpen ? "Open" : "Closed"}
                      </Badge>
                      {menuRestaurant.untrustedContentSanitized && (
                        <Badge variant="warning">Injection sanitized</Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-zinc-500">
                      {menuRestaurant.cuisine} · {menuRestaurant.openHours} · ~{menuRestaurant.estimatedEtaMinutes} min ETA
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-zinc-100">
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
