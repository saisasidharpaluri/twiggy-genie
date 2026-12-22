import type { Coordinates } from "./cities";

const EARTH_RADIUS_KM = 6371;
const AVG_DELIVERY_SPEED_KMH = 20;
const PICKUP_BUFFER_MINUTES = 3;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(origin: Coordinates, destination: Coordinates): number {
  const dLat = toRadians(destination.lat - origin.lat);
  const dLng = toRadians(destination.lng - origin.lng);
  const lat1 = toRadians(origin.lat);
  const lat2 = toRadians(destination.lat);

  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Number((EARTH_RADIUS_KM * c).toFixed(2));
}

export function estimateTravelMinutes(distanceKm: number): number {
  const safeDistance = Math.max(0, distanceKm);
  return Math.ceil((safeDistance / AVG_DELIVERY_SPEED_KMH) * 60) + PICKUP_BUFFER_MINUTES;
}

export function estimateDeliveryEtaMinutes(
  origin: Coordinates,
  destination: Coordinates,
  prepMinutes: number | readonly number[]
): { distanceKm: number; travelMinutes: number; etaMinutes: number } {
  const distanceKm = haversineKm(origin, destination);
  const travelMinutes = estimateTravelMinutes(distanceKm);
  const maxPrep =
    typeof prepMinutes === "number"
      ? prepMinutes
      : prepMinutes.length > 0
        ? Math.max(...prepMinutes)
        : 0;

  return {
    distanceKm,
    travelMinutes,
    etaMinutes: Math.max(0, Math.round(maxPrep)) + travelMinutes,
  };
}

/**
 * Checks whether a given HH:MM-HH:MM window includes the target time (handles overnight wrap).
 * Example: "18:00-02:00" returns true at 23:30 and 01:15, false at 10:00.
 */
export function isWithinOpenHours(openHours: string, now: Date = new Date()): boolean {
  const match = /^(\d{2}):(\d{2})-(\d{2}):(\d{2})$/.exec(openHours.trim());
  if (!match) return true;

  const startH = Number(match[1]);
  const startM = Number(match[2]);
  const endH = Number(match[3]);
  const endM = Number(match[4]);

  const startTotal = startH * 60 + startM;
  const endTotal = endH * 60 + endM;
  const currentTotal = now.getHours() * 60 + now.getMinutes();

  if (startTotal <= endTotal) {
    return currentTotal >= startTotal && currentTotal <= endTotal;
  }
  // Overnight wrap-around (e.g., 18:00-02:00)
  return currentTotal >= startTotal || currentTotal <= endTotal;
}
