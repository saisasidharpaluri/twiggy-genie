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

  const {
    cart,
    setCart,
    loading,
    error,
    setError,
    addItem,
    updateItemQty,
    clear,
  } = useCart(Boolean(user));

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

  const handleQuickAddDish = async (dishId: string): Promise<boolean> => {
    const result = await addItem(dishId, 1, false);
    if (!result.ok) {
      setError(result.error);
      return false;
    }
    return true;
  };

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
    <AppShell user={user} onProfileChange={setUser}>
      {user ? (
        <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
          <ChatPanel
            user={user}
            isAuthenticated
            onCartUpdate={(updated) => setCart(updated)}
            onQuickAddDish={handleQuickAddDish}
            externalPreview={preview}
            onClearExternalPreview={() => setPreview(null)}
          />
          <div className="lg:h-[calc(100vh-7.5rem)] lg:min-h-[560px]">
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
            user={null}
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
