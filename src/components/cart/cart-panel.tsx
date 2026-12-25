"use client";

import {
  AlertTriangle,
  Clock,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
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
      <div className="flex items-center justify-between border-b border-[#EFE8DD] bg-[#FAF7F2]/60 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1C1612] text-[#FAF7F2]">
            <ShoppingBag className="h-3.5 w-3.5" />
          </span>
          <div>
            <h2 className="text-sm font-bold tracking-[-0.01em] text-[#1C1612]">
              Live Cart
            </h2>
            <p className="text-[10px] font-medium text-[#8A7D70]">
              Synced across Genie & MCP
            </p>
          </div>
          {cart && cart.itemCount > 0 && (
            <span className="ml-1 rounded-full bg-[#E8501A] px-2 py-0.5 font-mono-num text-[11px] font-bold text-white">
              {cart.itemCount}
            </span>
          )}
        </div>
        {cart && cart.items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#7A6D60] transition-colors hover:bg-[#FEF2F2] hover:text-[#B42318] cursor-pointer"
          >
            <Trash2 className="h-3 w-3" /> Clear
          </button>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {error && (
          <div className="mb-3 rounded-xl border border-[#F8CACA] bg-[#FEF2F2] p-2.5 text-xs font-medium text-[#B42318]">
            {error}
          </div>
        )}

        {!cart || cart.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
            <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl border border-dashed border-[#D9CFC0] bg-[#FAF7F2] text-[#A89B8D]">
              <ShoppingBag className="h-6 w-6 stroke-[1.5]" />
            </div>
            <p className="text-sm font-bold text-[#1C1612]">Your plate is empty</p>
            <p className="mt-1 max-w-[200px] text-xs leading-relaxed text-[#7A6D60]">
              Ask Genie for something spicy or explore kitchens — safe dishes appear here live.
            </p>
          </div>
        ) : (
          <div className="flex flex-1 flex-col">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#EDE6DB] bg-[#FAF7F2] px-3 py-2 text-xs">
              <span className="truncate font-bold text-[#1C1612]">
                {cart.restaurantName}
              </span>
              {cart.estimatedEtaMinutes !== null && (
                <span className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[11px] font-semibold text-[#176B45]">
                  <Clock className="h-3 w-3" /> ~{cart.estimatedEtaMinutes}m
                </span>
              )}
            </div>

            {/* Free delivery progress */}
            <div className="mt-2.5 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 font-medium text-[#5C5147]">
                  <Sparkles className="h-3 w-3 text-[#E8501A]" />
                  {remainingForFree === 0
                    ? "Free delivery unlocked!"
                    : `Add ₹${remainingForFree} for free delivery`}
                </span>
                <span className="font-mono-num font-semibold text-[#8A7D70]">
                  {freeProgress}%
                </span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8DD]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    remainingForFree === 0 ? "bg-[#176B45]" : "bg-[#E8501A]"
                  }`}
                  style={{ width: `${freeProgress}%` }}
                />
              </div>
            </div>

            <div className="custom-scroll mt-2 flex-1 divide-y divide-[#F0E9DE] overflow-y-auto pr-1">
              {cart.items.map((item) => (
                <CartItemRow
                  key={item.id}
                  item={item}
                  onChangeQty={onChangeQty}
                />
              ))}
            </div>

            {cart.warnings.length > 0 && (
              <div className="mt-2 space-y-1 rounded-xl border border-[#F5DCB0] bg-[#FEF6E7] p-2.5 text-[11px] text-[#9A5207]">
                {cart.warnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{w}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="mt-3 space-y-1 border-t border-dashed border-[#D9CFC0] pt-3 text-xs">
              <div className="flex justify-between text-[#6E6257]">
                <span>Subtotal</span>
                <span className="font-mono-num">₹{cart.subtotal}</span>
              </div>
              <div className="flex justify-between text-[#6E6257]">
                <span>Delivery</span>
                <span className="font-mono-num">
                  {cart.deliveryFee === 0 ? (
                    <span className="font-semibold text-[#176B45]">FREE</span>
                  ) : (
                    `₹${cart.deliveryFee}`
                  )}
                </span>
              </div>
              <div className="flex justify-between text-[#6E6257]">
                <span>GST (5%)</span>
                <span className="font-mono-num">₹{cart.tax}</span>
              </div>
              <div className="flex items-baseline justify-between pt-1.5 text-sm font-extrabold text-[#1C1612]">
                <span>Total</span>
                <span className="font-mono-num text-base">
                  ₹{cart.totalAmount.toLocaleString("en-IN")}
                </span>
              </div>
            </div>

            <Button
              className="mt-3 w-full"
              size="lg"
              disabled={loading || previewLoading || cart.restaurantIsOpen === false}
              onClick={onPreviewOrder}
            >
              {previewLoading ? "Generating preview…" : "Preview & Checkout →"}
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}
