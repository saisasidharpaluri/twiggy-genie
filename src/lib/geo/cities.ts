export interface Coordinates {
  lat: number;
  lng: number;
}

/**
 * Default city centroids precomputed directly from twiggy_genie_dataset/restaurants.json.
 * Used when a user signs up or POST /api/eval/token supplies only a city name.
 */
export const CITY_CENTROIDS: Record<string, Coordinates> = {
  bengaluru: { lat: 12.96801, lng: 77.5871 },
  bangalore: { lat: 12.96801, lng: 77.5871 },
  chennai: { lat: 13.06893, lng: 80.27467 },
  delhi: { lat: 28.62248, lng: 77.21457 },
  "new delhi": { lat: 28.62248, lng: 77.21457 },
  hyderabad: { lat: 17.38923, lng: 78.48036 },
  mumbai: { lat: 19.05897, lng: 72.87822 },
  pune: { lat: 18.51159, lng: 73.87447 },
};

const DEFAULT_CENTROID: Coordinates = { lat: 12.96801, lng: 77.5871 };

export function normalizeCityName(city: string): string {
  const normalized = city.trim().toLowerCase();
  if (normalized === "bangalore") return "Bengaluru";
  if (normalized === "new delhi") return "Delhi";
  if (normalized === "bengaluru") return "Bengaluru";
  if (normalized === "chennai") return "Chennai";
  if (normalized === "delhi") return "Delhi";
  if (normalized === "hyderabad") return "Hyderabad";
  if (normalized === "mumbai") return "Mumbai";
  if (normalized === "pune") return "Pune";
  return city.trim();
}

export function getCityCentroid(city: string): Coordinates {
  return CITY_CENTROIDS[city.trim().toLowerCase()] ?? DEFAULT_CENTROID;
}
