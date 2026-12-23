"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
    <AppShell user={user}>
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold text-zinc-900">Your Orders</h1>
            <p className="text-sm text-zinc-500">
              Live status updates stream automatically via Server-Sent Events.
            </p>
          </div>
          <Link href="/">
            <Button size="sm">New Order with Genie</Button>
          </Link>
        </div>

        {loading ? (
          <Card className="p-6 text-sm text-zinc-500">Loading orders…</Card>
        ) : !user ? (
          <Card className="p-6 text-center space-y-3">
            <p className="text-sm text-zinc-600">Sign in to view and track your orders.</p>
            <Link href="/login">
              <Button>Log in</Button>
            </Link>
          </Card>
        ) : orders.length === 0 ? (
          <Card className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-zinc-700">No orders yet</p>
            <p className="text-xs text-zinc-500">
              Ask Genie to find something delicious matching your profile.
            </p>
            <Link href="/">
              <Button size="sm">Open Genie Chat</Button>
            </Link>
          </Card>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <OrderCard key={order.id} initialOrder={order} />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
