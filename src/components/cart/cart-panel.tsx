"use client";

import { AlertTriangle, Clock, ShoppingBag, Trash2 } from "lucide-react";
import type { CartDto } from "@/lib/schemas/commerce";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CartItemRow } from "./cart-item-row";

export function CartPanel({
  cart,
  loading,
  error,
  previewLoading,
  onChangeQty,
  onClear,
  onPreviewOrder,
}: {
  cart: CartDto | null;
  loading?: boolean;
  error?: string | null;
  previewLoading?: boolean;
  onChangeQty: (itemId: string, qty: number) => void;
  onClear: () => void;
  onPreviewOrder: () => void;
}) {
  return (
    <Card className="flex h-full flex-col p-4">
      <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-orange-600" />
          <h2 className="text-sm font-semibold text-zinc-900">Live Cart</h2>
          {cart && cart.itemCount > 0 && (
            <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-semibold text-orange-700">
              {cart.itemCount}
            </span>
          )}
        </div>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-red-600 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {!cart || cart.items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-10 text-center text-zinc-400">
          <ShoppingBag className="mb-2 h-8 w-8 stroke-1" />
          <p className="text-sm font-medium text-zinc-600">Your cart is empty</p>
          <p className="mt-1 text-xs text-zinc-500">
            Ask Genie to find dishes or browse restaurants.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="mt-3 flex items-center justify-between rounded-xl bg-zinc-50 px-3 py-2 text-xs">
            <span className="font-medium text-zinc-800 truncate">
              {cart.restaurantName}
            </span>
            {cart.estimatedEtaMinutes !== null && (
              <span className="inline-flex items-center gap-1 text-zinc-600 shrink-0">
                <Clock className="h-3.5 w-3.5" /> ~{cart.estimatedEtaMinutes} min
              </span>
            )}
          </div>

          <div className="mt-2 flex-1 divide-y divide-zinc-100 overflow-y-auto">
            {cart.items.map((item) => (
              <CartItemRow
                key={item.id}
                item={item}
                onChangeQty={onChangeQty}
              />
            ))}
          </div>

          {cart.warnings.length > 0 && (
            <div className="mt-2 space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
              {cart.warnings.map((w, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-3 space-y-1 border-t border-zinc-100 pt-3 text-xs">
            <div className="flex justify-between text-zinc-500">
              <span>Subtotal</span>
              <span>₹{cart.subtotal}</span>
            </div>
            <div className="flex justify-between text-zinc-500">
              <span>Delivery</span>
              <span>{cart.deliveryFee === 0 ? "FREE" : `₹${cart.deliveryFee}`}</span>
            </div>
            <div className="flex justify-between text-zinc-500">
              <span>Tax (5%)</span>
              <span>₹{cart.tax}</span>
            </div>
            <div className="flex justify-between pt-1 text-sm font-semibold text-zinc-900">
              <span>Total</span>
              <span>₹{cart.totalAmount.toLocaleString("en-IN")}</span>
            </div>
          </div>

          <Button
            className="mt-3 w-full"
            disabled={loading || previewLoading || cart.restaurantIsOpen === false}
            onClick={onPreviewOrder}
          >
            {previewLoading ? "Generating preview…" : "Preview Order"}
          </Button>
        </div>
      )}
    </Card>
  );
}
