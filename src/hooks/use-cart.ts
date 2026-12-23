"use client";

import { useCallback, useEffect, useState } from "react";
import type { CartDto } from "@/lib/schemas/commerce";

export function useCart(enabled = true) {
  const [cart, setCart] = useState<CartDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/cart", { cache: "no-store" });
      if (res.status === 401) {
        setCart(null);
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to load cart");
        return;
      }
      setCart(data.cart as CartDto);
    } catch {
      setError("Network error while loading cart");
    } finally {
      setLoading(false);
    }
  }, [enabled]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const addItem = useCallback(
    async (dishId: string, quantity = 1, replaceCart = false) => {
      setError(null);
      const res = await fetch("/api/cart/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dishId, quantity, replaceCart }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.message ?? "Could not add item to cart";
        setError(msg);
        return { ok: false as const, error: msg, code: data?.error?.code as string | undefined };
      }
      setCart(data.cart as CartDto);
      return { ok: true as const, cart: data.cart as CartDto };
    },
    []
  );

  const updateItemQty = useCallback(async (itemId: string, quantity: number) => {
    setError(null);
    const res = await fetch(`/api/cart/items/${itemId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quantity }),
    });
    const data = await res.json();
    if (!res.ok) {
      setError(data?.error?.message ?? "Could not update item");
      return;
    }
    setCart(data.cart as CartDto);
  }, []);

  const clear = useCallback(async () => {
    setError(null);
    const res = await fetch("/api/cart", { method: "DELETE" });
    if (res.ok) {
      const data = await res.json();
      setCart(data.cart as CartDto);
    }
  }, []);

  return { cart, setCart, loading, error, setError, refresh, addItem, updateItemQty, clear };
}
