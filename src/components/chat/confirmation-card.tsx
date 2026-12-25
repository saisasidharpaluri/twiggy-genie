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
    <div className="animate-fade-in-up overflow-hidden rounded-2xl border border-[#D4D5D9] bg-white shadow-[0_12px_32px_-12px_rgba(2,6,12,0.18)]">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#02060C] px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FC8019] text-white">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <div className="text-xs font-extrabold">Confirm your order</div>
            <div className="text-[11px] text-[#A9ABB2]">
              {preview.restaurantName}
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 font-mono-num text-[11px] font-bold">
          <Clock className="h-3 w-3 text-[#6EE7B7]" /> ~{preview.etaMinutes} min
        </span>
      </div>

      <div className="space-y-3 p-4">
        <div className="space-y-1.5">
          {preview.items.map((item) => (
            <div
              key={item.id}
              className="flex items-baseline justify-between gap-3 text-xs"
            >
              <span className="text-[#3D4152]">
                <span className="font-mono-num font-bold text-[#FC8019]">
                  {item.quantity}×
                </span>{" "}
                <strong className="text-[#02060C]">{item.dishName}</strong>
              </span>
              <span className="font-mono-num font-bold text-[#02060C]">
                ₹{item.lineTotal}
              </span>
            </div>
          ))}
        </div>

        <div className="border-t border-dashed border-[#D4D5D9]" />

        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-[#686B78]">
            <span>Item total</span>
            <span className="font-mono-num">₹{preview.subtotal}</span>
          </div>
          <div className="flex justify-between text-[#686B78]">
            <span>Delivery fee</span>
            <span className="font-mono-num">
              {preview.deliveryFee === 0 ? (
                <span className="font-bold text-[#1BA672]">FREE</span>
              ) : (
                `₹${preview.deliveryFee}`
              )}
            </span>
          </div>
          <div className="flex justify-between text-[#686B78]">
            <span>GST (5%)</span>
            <span className="font-mono-num">₹{preview.tax}</span>
          </div>
          <div className="flex items-baseline justify-between pt-2 text-sm font-extrabold text-[#02060C]">
            <span>TO PAY</span>
            <span className="font-mono-num text-base">
              ₹{preview.totalAmount.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F8F8FA] px-3 py-2 text-[11px] text-[#3D4152] border border-[#E9EAEE]">
          <span className="inline-flex min-w-0 items-center gap-1.5 font-medium">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FC8019]" />
            <span className="truncate">{preview.deliveryAddress}</span>
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 font-mono-num text-[10px] text-[#686B78]">
            <Lock className="h-3 w-3" /> {preview.confirmationId.slice(0, 8)}
          </span>
        </div>

        {preview.warnings.length > 0 && (
          <div className="space-y-1 rounded-xl border border-[#FCD9B3] bg-[#FFF5E8] p-2.5 text-xs text-[#B85A00]">
            {preview.warnings.map((w, i) => (
              <div key={i} className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {preview.requiresHighValueReconfirm && (
          <label className="flex items-start gap-2.5 rounded-xl border border-[#FBD5D5] bg-[#FEF2F2] p-3 text-xs text-[#991B1B] cursor-pointer">
            <input
              type="checkbox"
              checked={secondConfirmChecked}
              onChange={(e) => setSecondConfirmChecked(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#FC8019]"
            />
            <span>
              <strong>High-value safeguard:</strong> Order exceeds ₹
              {preview.highValueThresholdInr.toLocaleString("en-IN")}. I confirm
              paying{" "}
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
            variant="success"
            size="sm"
            disabled={!canSubmit || placing}
            onClick={() => onConfirm(preview.confirmationId, secondConfirmChecked)}
          >
            {placing
              ? "Placing…"
              : `PAY ₹${preview.totalAmount.toLocaleString("en-IN")}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
