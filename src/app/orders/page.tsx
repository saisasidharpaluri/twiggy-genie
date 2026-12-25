"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Package } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { OrderCard } from "@/components/orders/order-card";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { OrderDto } from "@/lib/schemas/commerce";
import type { ProfileDto } from "@/lib/schemas/profile";

export default function OrdersPage() {
  const [user, setUser] = useState<ProfileDto | null>(null);
  const [orders, setOrders] = useState<OrderDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }),
      fetch("/api/orders", { cache: "no-store" }),
    ])
      .then(async ([meRes, ordersRes]) => {
        if (meRes.ok) {
          const data = await meRes.json();
          setUser(data.user as ProfileDto);
        }
        if (ordersRes.ok) {
          const data = await ordersRes.json();
          setOrders(data.orders as OrderDto[]);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell user={user} onProfileChange={setUser}>
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-[#1C1612]">
              Your Orders
            </h1>
            <p className="mt-0.5 text-xs text-[#6E6257] sm:text-sm">
              Deterministic timestamp simulator pushing live updates via SSE.
            </p>
          </div>
          <Link href="/">
            <Button size="sm">Order with Genie</Button>
          </Link>
        </div>

        {loading ? (
          <Card className="p-8 text-center text-sm text-[#7A6D60]">
            Loading your orders…
          </Card>
        ) : !user ? (
          <Card className="p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FAF7F2] border border-[#E9E1D5] text-[#9D8F82]">
              <Package className="h-5 w-5" />
            </div>
            <p className="text-sm font-bold text-[#1C1612]">
              Sign in to track your orders
            </p>
            <Link href="/login">
              <Button>Log in</Button>
            </Link>
          </Card>
        ) : orders.length === 0 ? (
          <Card className="p-10 text-center space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1EB] text-[#E8501A]">
              <Package className="h-5 w-5" />
            </div>
            <p className="text-base font-bold text-[#1C1612]">No orders yet</p>
            <p className="text-xs text-[#7A6D60]">
              Tell Genie what you&apos;re craving — live status will stream right here.
            </p>
            <Link href="/">
              <Button size="sm">Open Genie</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <OrderCard key={order.id} initialOrder={order} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
