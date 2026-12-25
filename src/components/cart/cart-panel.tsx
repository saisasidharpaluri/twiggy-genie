"use client";

import { AlertTriangle, Clock, ShoppingBag, Trash2 } from "lucide-react";
import type { CartDto } from "@/lib/schemas/commerce";
import { FREE_DELIVERY_THRESHOLD_INR } from "@/lib/utils/currency";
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
  const remainingForFree = cart
    ? Math.max(0, FREE_DELIVERY_THRESHOLD_INR - cart.subtotal)
    : FREE_DELIVERY_THRESHOLD_INR;
  const freeProgress = cart
    ? Math.min(100, Math.round((cart.subtotal / FREE_DELIVERY_THRESHOLD_INR) * 100))
    : 0;

  return (
    <Card className="flex h-full flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-[#EFEFF2] bg-white px-4 py-3.5">
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4 text-[#FC8019]" />
          <h2 className="text-sm font-extrabold tracking-[-0.01em] text-[#02060C]">
            Your Cart
          </h2>
          {cart && cart.itemCount > 0 && (
            <span className="rounded-full bg-[#1BA672] px-2 py-0.5 font-mono-num text-[10.5px] font-bold text-white">
              {cart.itemCount}
            </span>
          )}
        </div>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#686B78] transition-colors hover:bg-[#FEF2F2] hover:text-[#C81E1E] cursor-pointer"
          >
            <Trash2 className="h-3 w-3" /> Clear
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {error && (
          <div className="mb-3 rounded-xl border border-[#FBD5D5] bg-[#FEF2F2] p-2.5 text-xs font-medium text-[#C81E1E]">
            {error}
          </div>
        )}

        {!cart || cart.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F6F6F8] text-[#A9ABB2]">
              <ShoppingBag className="h-6 w-6 stroke-[1.5]" />
            </div>
            <p className="text-sm font-extrabold text-[#02060C]">Cart is empty</p>
            <p className="mt-1 max-w-[210px] text-xs leading-relaxed text-[#686B78]">
              Tap <strong>+ ADD</strong> on any dish from Genie or browse restaurants.
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col">
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F8FA] px-3 py-2 text-xs border border-[#EFEFF2]">
              <span className="truncate font-extrabold text-[#02060C]">
                {cart.restaurantName}
              </span>
              {cart.estimatedEtaMinutes !== null && (
                <span className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[11px] font-bold text-[#1BA672]">
                  <Clock className="h-3 w-3" /> ~{cart.estimatedEtaMinutes}m
                </span>
              )}
            </div>

            <div className="mt-2.5 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[#3D4152]">
                  {remainingForFree === 0
                    ? "🎉 Free delivery unlocked!"
                    : `Add ₹${remainingForFree} for free delivery`}
                </span>
                <span className="font-mono-num font-bold text-[#686B78]">
                  {freeProgress}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFEFF2]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    remainingForFree === 0 ? "bg-[#1BA672]" : "bg-[#FC8019]"
                  }`}
                  style={{ width: `${freeProgress}%` }}
                />
              </div>
            </div>

            <div className="custom-scroll mt-2 flex-1 divide-y divide-[#F1F2F4] overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <CartItemRow
                  key={item.id}
                  item={item}
                  onChangeQty={onChangeQty}
                />
              ))}
            </div>

            {cart.warnings.length > 0 && (
              <div className="mt-2 space-y-1 rounded-xl border border-[#FCD9B3] bg-[#FFF5E8] p-2.5 text-[11px] text-[#B85A00]">
                {cart.warnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 space-y-1 border-t border-dashed border-[#D4D5D9] pt-3 text-xs">
              <div className="flex justify-between text-[#686B78]">
                <span>Item total</span>
                <span className="font-mono-num">₹{cart.subtotal}</span>
              </div>
              <div className="flex justify-between text-[#686B78]">
                <span>Delivery</span>
                <span className="font-mono-num">
                  {cart.deliveryFee === 0 ? (
                    <span className="font-bold text-[#1BA672]">FREE</span>
                  ) : (
                    `₹${cart.deliveryFee}`
                  )}
                </span>
              </div>
              <div className="flex justify-between text-[#686B78]">
                <span>GST (5%)</span>
                <span className="font-mono-num">₹{cart.tax}</span>
              </div>
              <div className="flex items-baseline justify-between pt-1.5 text-sm font-extrabold text-[#02060C]">
                <span>TO PAY</span>
                <span className="font-mono-num text-base">
                  ₹{cart.totalAmount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <Button
              variant="success"
              className="mt-3 w-full"
              size="lg"
              disabled={loading || previewLoading || cart.restaurantIsOpen === false}
              onClick={onPreviewOrder}
            >
              {previewLoading ? "Preparing preview…" : "PREVIEW & CHECKOUT →"}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
