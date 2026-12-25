"use client";

import { useState } from "react";
import { AlertTriangle, Clock, Lock, MapPin, ShieldCheck } from "lucide-react";
import type { OrderPreviewDto } from "@/lib/schemas/commerce";
import { Button } from "@/components/ui/button";

export function ConfirmationCard({
  preview,
  placing,
  onConfirm,
  onDismiss,
}: {
  preview: OrderPreviewDto;
  placing: boolean;
  onConfirm: (confirmationId: string, highValueConfirmed: boolean) => void;
  onDismiss: () => void;
}) {
  const [secondConfirmChecked, setSecondConfirmChecked] = useState(false);
  const canSubmit =
    !preview.requiresHighValueReconfirm || secondConfirmChecked;

  return (
    <div className="animate-fade-in-up overflow-hidden rounded-2xl border border-[#DFD5C7] bg-white shadow-[0_14px_38px_-18px_rgba(28,22,18,0.28)]">
      {/* Dark receipt header */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1C1612] px-4 py-3 text-[#FAF7F2]">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#E8501A] text-white">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs font-bold tracking-[-0.01em]">
              Confirm Order Preview
            </div>
            <div className="text-[11px] text-[#CFC4B5]">
              {preview.restaurantName}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 font-mono-num text-[11px] font-medium text-[#FAF7F2]">
            <Clock className="h-3 w-3 text-[#FDE047]" /> ~{preview.etaMinutes} min
          </span>
        </div>
      </div>

      {/* Receipt body */}
      <div className="space-y-3 p-4">
        <div className="space-y-1.5">
          {preview.items.map((item) => (
            <div
              key={item.id}
              className="flex items-baseline justify-between gap-3 text-xs"
            >
              <span className="text-[#2A221C]">
                <span className="font-mono-num font-semibold text-[#E8501A]">
                  {item.quantity}×
                </span>{" "}
                {item.dishName}
              </span>
              <span className="font-mono-num font-semibold text-[#1C1612]">
                ₹{item.lineTotal}
              </span>
            </div>
          ))}
        </div>

        {/* Perforated ticket divider */}
        <div className="border-t border-dashed border-[#D9CFC0]" />

        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-[#6E6257]">
            <span>Item subtotal</span>
            <span className="font-mono-num">₹{preview.subtotal}</span>
          </div>
          <div className="flex justify-between text-[#6E6257]">
            <span>Delivery fee</span>
            <span className="font-mono-num">
              {preview.deliveryFee === 0 ? (
                <span className="font-semibold text-[#176B45]">FREE</span>
              ) : (
                `₹${preview.deliveryFee}`
              )}
            </span>
          </div>
          <div className="flex justify-between text-[#6E6257]">
            <span>GST (5%)</span>
            <span className="font-mono-num">₹{preview.tax}</span>
          </div>
          <div className="flex items-baseline justify-between pt-2 text-sm font-extrabold text-[#1C1612]">
            <span>To pay</span>
            <span className="font-mono-num text-base">
              ₹{preview.totalAmount.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF7F2] px-3 py-2 text-[11px] text-[#5C5147] border border-[#EDE6DB]">
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#E8501A]" />
            <span className="truncate">{preview.deliveryAddress}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[10px] text-[#8A7D70]">
            <Lock className="h-3 w-3" /> {preview.confirmationId.slice(0, 8)}
          </span>
        </div>

        {preview.warnings.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-[#F5DCB0] bg-[#FEF6E7] p-3 text-xs text-[#9A5207]">
            {preview.warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {preview.requiresHighValueReconfirm && (
          <label className="flex items-start gap-2.5 rounded-xl border border-[#F8CACA] bg-[#FEF2F2] p-3 text-xs text-[#991B1B] cursor-pointer">
            <input
              type="checkbox"
              checked={secondConfirmChecked}
              onChange={(e) => setSecondConfirmChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#E8501A]"
            />
            <span>
              <strong>High-value safeguard:</strong> This order exceeds ₹
              {preview.highValueThresholdInr.toLocaleString("en-IN")}. I explicitly
              confirm paying{" "}
              <strong className="font-mono-num">
                ₹{preview.totalAmount.toLocaleString("en-IN")}
              </strong>
              .
            </span>
          </label>
        )}

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button variant="outline" size="sm" onClick={onDismiss} disabled={placing}>
            Cancel
          </Button>
          <Button
            size="sm"
            disabled={!canSubmit || placing}
            onClick={() => onConfirm(preview.confirmationId, secondConfirmChecked)}
          >
            {placing
              ? "Placing order…"
              : `Confirm & Pay ₹${preview.totalAmount.toLocaleString("en-IN")}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
