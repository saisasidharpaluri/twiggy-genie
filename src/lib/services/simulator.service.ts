import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { orderEvents, orders } from "@/lib/db/schema";
import type { OrderStatus } from "@/lib/schemas/commerce";

export interface SimulatorStage {
  status: Exclude<OrderStatus, "CANCELLED">;
  afterSeconds: number;
  message: string;
}

/**
 * Deterministic timestamp-driven order lifecycle progression.
 * Survives serverless cold starts without fragile setTimeout timers.
 */
export const SIMULATOR_STAGES: readonly SimulatorStage[] = [
  { status: "PLACED", afterSeconds: 0, message: "Order placed with restaurant." },
  { status: "ACCEPTED", afterSeconds: 15, message: "Restaurant accepted your order." },
  { status: "PREPARING", afterSeconds: 40, message: "Chef is preparing your food." },
  {
    status: "OUT_FOR_DELIVERY",
    afterSeconds: 90,
    message: "Delivery partner picked up your order and is on the way.",
  },
  { status: "DELIVERED", afterSeconds: 150, message: "Order delivered. Enjoy your meal!" },
];

const STAGE_INDEX = new Map<OrderStatus, number>(
  SIMULATOR_STAGES.map((stage, idx) => [stage.status, idx])
);

export function getSimulatorSpeed(): number {
  const raw = Number(process.env.ORDER_SIMULATOR_SPEED ?? "1");
  return Number.isFinite(raw) && raw > 0 ? raw : 1;
}

export function canCancelOrder(status: OrderStatus): boolean {
  return (
    status === "PLACED" || status === "ACCEPTED" || status === "PREPARING"
  );
}

export function computeSimulatedOrderState(
  placedAt: Date,
  currentStatus: OrderStatus,
  now: Date = new Date(),
  speed: number = getSimulatorSpeed()
): OrderStatus {
  if (currentStatus === "CANCELLED" || currentStatus === "DELIVERED") {
    return currentStatus;
  }

  const safeSpeed = speed > 0 ? speed : 1;
  const elapsedSeconds =
    Math.max(0, (now.getTime() - placedAt.getTime()) / 1000) * safeSpeed;

  let derived: Exclude<OrderStatus, "CANCELLED"> = "PLACED";
  for (const stage of SIMULATOR_STAGES) {
    if (elapsedSeconds >= stage.afterSeconds) {
      derived = stage.status;
    }
  }

  return derived;
}

export function getMissingTransitions(
  currentStatus: OrderStatus,
  placedAt: Date,
  now: Date = new Date(),
  speed: number = getSimulatorSpeed()
): SimulatorStage[] {
  if (currentStatus === "CANCELLED" || currentStatus === "DELIVERED") {
    return [];
  }

  const targetStatus = computeSimulatedOrderState(
    placedAt,
    currentStatus,
    now,
    speed
  );
  const currentIdx = STAGE_INDEX.get(currentStatus) ?? 0;
  const targetIdx = STAGE_INDEX.get(targetStatus) ?? 0;

  if (targetIdx <= currentIdx) return [];
  return SIMULATOR_STAGES.slice(currentIdx + 1, targetIdx + 1);
}

/**
 * Persists any newly crossed simulated lifecycle transitions for an order.
 */
export async function syncOrderStatus(orderId: string): Promise<OrderStatus | null> {
  const [order] = await db
    .select()
    .from(orders)
    .where(eq(orders.id, orderId))
    .limit(1);

  if (!order) return null;

  const missing = getMissingTransitions(order.status, order.placedAt);
  if (missing.length === 0) return order.status;

  const finalStatus = missing[missing.length - 1]!.status;
  await db.transaction(async (tx) => {
    await tx
      .update(orders)
      .set({ status: finalStatus })
      .where(eq(orders.id, order.id));

    await tx.insert(orderEvents).values(
      missing.map((stage) => ({
        orderId: order.id,
        status: stage.status,
        message: stage.message,
      }))
    );
  });

  return finalStatus;
}
