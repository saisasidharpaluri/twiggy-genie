export const DELIVERY_FEE_FLAT_INR = 29;
export const FREE_DELIVERY_THRESHOLD_INR = 499;
export const GST_RATE = 0.05;

export interface OrderTotals {
  subtotal: number;
  deliveryFee: number;
  tax: number;
  totalAmount: number;
}

export function formatInr(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

export function computeOrderTotals(subtotal: number): OrderTotals {
  const safeSubtotal = Math.max(0, Math.round(subtotal));
  if (safeSubtotal === 0) {
    return {
      subtotal: 0,
      deliveryFee: 0,
      tax: 0,
      totalAmount: 0,
    };
  }

  const deliveryFee =
    safeSubtotal >= FREE_DELIVERY_THRESHOLD_INR ? 0 : DELIVERY_FEE_FLAT_INR;
  const tax = Math.round(safeSubtotal * GST_RATE);
  const totalAmount = safeSubtotal + deliveryFee + tax;

  return {
    subtotal: safeSubtotal,
    deliveryFee,
    tax,
    totalAmount,
  };
}
