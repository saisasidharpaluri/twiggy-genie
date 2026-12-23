"use client";

import { useState } from "react";
import { AlertTriangle, Clock, MapPin, ShieldCheck } from "lucide-react";
import type { OrderPreviewDto } from "@/lib/schemas/commerce";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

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
    <Card className="border-orange-200 bg-orange-50/40 p-4 space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
            <ShieldCheck className="h-4 w-4 text-orange-600" />
            Order Preview — Confirm Before Placing
          </div>
          <p className="text-xs text-zinc-600">{preview.restaurantName}</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs font-medium text-zinc-700 border border-zinc-200">
          <Clock className="h-3 w-3" /> ~{preview.etaMinutes} min
        </span>
      </div>

      <div className="space-y-1 rounded-xl bg-white p-3 text-xs border border-zinc-100">
        {preview.items.map((item) => (
          <div key={item.id} className="flex justify-between text-zinc-700">
            <span>
              {item.quantity}× {item.dishName}
            </span>
            <span className="font-medium">₹{item.lineTotal}</span>
          </div>
        ))}
        <div className="my-1.5 border-t border-zinc-100" />
        <div className="flex justify-between text-zinc-500">
          <span>Subtotal</span>
          <span>₹{preview.subtotal}</span>
        </div>
        <div className="flex justify-between text-zinc-500">
          <span>Delivery Fee</span>
          <span>{preview.deliveryFee === 0 ? "FREE" : `₹${preview.deliveryFee}`}</span>
        </div>
        <div className="flex justify-between text-zinc-500">
          <span>Tax (5%)</span>
          <span>₹{preview.tax}</span>
        </div>
        <div className="flex justify-between pt-1 text-sm font-semibold text-zinc-900">
          <span>Total</span>
          <span>₹{preview.totalAmount.toLocaleString("en-IN")}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 text-xs text-zinc-600">
        <MapPin className="h-3.5 w-3.5 shrink-0" />
        <span>Deliver to: {preview.deliveryAddress}</span>
      </div>

      {preview.warnings.length > 0 && (
        <div className="space-y-1 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
          {preview.warnings.map((w, i) => (
            <div key={i} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}

      {preview.requiresHighValueReconfirm && (
        <label className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-900 cursor-pointer">
          <input
            type="checkbox"
            checked={secondConfirmChecked}
            onChange={(e) => setSecondConfirmChecked(e.target.checked)}
            className="mt-0.5 accent-orange-600"
          />
          <span>
            This order is above ₹{preview.highValueThresholdInr.toLocaleString("en-IN")}. I explicitly confirm placing an order for{" "}
            <strong>₹{preview.totalAmount.toLocaleString("en-IN")}</strong>.
          </span>
        </label>
      )}

      <div className="flex items-center justify-end gap-2">
        <Button variant="outline" size="sm" onClick={onDismiss} disabled={placing}>
          Cancel
        </Button>
        <Button
          size="sm"
          disabled={!canSubmit || placing}
          onClick={() => onConfirm(preview.confirmationId, secondConfirmChecked)}
        >
          {placing ? "Placing order…" : `Confirm & Pay ₹${preview.totalAmount.toLocaleString("en-IN")}`}
        </Button>
      </div>
    </Card>
  );
}
