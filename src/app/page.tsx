"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/app-shell";
import { CartPanel } from "@/components/cart/cart-panel";
import { ChatPanel } from "@/components/chat/chat-panel";
import { useCart } from "@/hooks/use-cart";
import type { OrderPreviewDto } from "@/lib/schemas/commerce";
import type { ProfileDto } from "@/lib/schemas/profile";

export default function HomePage() {
  const [user, setUser] = useState<ProfileDto | null>(null);
  const [preview, setPreview] = useState<OrderPreviewDto | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  const { cart, setCart, loading, error, setError, updateItemQty, clear } =
    useCart(Boolean(user));

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setUser(data.user as ProfileDto);
        }
      })
      .catch(() => {});
  }, []);

  const handlePreviewOrder = async () => {
    setPreviewLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/orders/preview", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Failed to generate order preview.");
        return;
      }
      setPreview(data.preview as OrderPreviewDto);
    } finally {
      setPreviewLoading(false);
    }
  };

  return (
    <AppShell user={user}>
      {user ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <ChatPanel
            isAuthenticated
            onCartUpdate={(updated) => setCart(updated)}
            externalPreview={preview}
            onClearExternalPreview={() => setPreview(null)}
          />
          <div className="lg:h-[calc(100vh-8.5rem)] lg:min-h-[540px]">
            <CartPanel
              cart={cart}
              loading={loading}
              error={error}
              previewLoading={previewLoading}
              onChangeQty={updateItemQty}
              onClear={clear}
              onPreviewOrder={handlePreviewOrder}
            />
          </div>
        </div>
      ) : (
        <div className="mx-auto max-w-5xl">
          <ChatPanel
            isAuthenticated={false}
            onCartUpdate={(updated) => setCart(updated)}
            externalPreview={null}
            onClearExternalPreview={() => {}}
          />
        </div>
      )}
    </AppShell>
  );
}
