import { AppError } from "@/lib/schemas/errors";
import { formatInr } from "@/lib/utils/currency";

export const HIGH_VALUE_THRESHOLD_INR = 2000;

export function requiresHighValueReconfirm(totalAmountInr: number): boolean {
  return totalAmountInr > HIGH_VALUE_THRESHOLD_INR;
}

export function getBudgetWarnings(
  totalAmountInr: number,
  defaultBudgetInr: number
): string[] {
  const warnings: string[] = [];

  if (requiresHighValueReconfirm(totalAmountInr)) {
    warnings.push(
      `High-value order: total ${formatInr(totalAmountInr)} exceeds ${formatInr(HIGH_VALUE_THRESHOLD_INR)}. Explicit second confirmation is required before placing this order.`
    );
  }

  if (defaultBudgetInr > 0 && totalAmountInr > defaultBudgetInr) {
    warnings.push(
      `Budget notice: total ${formatInr(totalAmountInr)} exceeds your default budget of ${formatInr(defaultBudgetInr)}.`
    );
  }

  return warnings;
}

export function assertHighValueConfirmed(
  totalAmountInr: number,
  highValueConfirmed: boolean
): void {
  if (requiresHighValueReconfirm(totalAmountInr) && !highValueConfirmed) {
    throw new AppError(
      "HIGH_VALUE_RECONFIRM_REQUIRED",
      `Orders above ${formatInr(HIGH_VALUE_THRESHOLD_INR)} require an explicit second confirmation. Current total is ${formatInr(totalAmountInr)}.`,
      409,
      {
        totalAmount: totalAmountInr,
        thresholdInr: HIGH_VALUE_THRESHOLD_INR,
        requiresHighValueReconfirm: true,
      }
    );
  }
}
