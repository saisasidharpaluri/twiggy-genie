import { describe, expect, it } from "vitest";
import { getCityCentroid, normalizeCityName } from "@/lib/geo/cities";
import {
  estimateDeliveryEtaMinutes,
  estimateTravelMinutes,
  haversineKm,
  isWithinOpenHours,
} from "@/lib/geo/eta";

describe("city centroids", () => {
  it("normalizes aliases and returns valid coordinates for all 6 cities", () => {
    expect(normalizeCityName("bangalore")).toBe("Bengaluru");
    expect(normalizeCityName("New Delhi")).toBe("Delhi");
    expect(getCityCentroid("Bengaluru").lat).toBeCloseTo(12.968, 2);
    expect(getCityCentroid("Mumbai").lng).toBeCloseTo(72.878, 2);
    expect(getCityCentroid("Hyderabad").lat).toBeCloseTo(17.389, 2);
    expect(getCityCentroid("Chennai").lng).toBeCloseTo(80.274, 2);
    expect(getCityCentroid("Pune").lat).toBeCloseTo(18.511, 2);
    expect(getCityCentroid("Delhi").lat).toBeCloseTo(28.622, 2);
  });
});

describe("ETA calculation", () => {
  it("returns 0 km for identical coordinates and positive distance otherwise", () => {
    const blr = getCityCentroid("Bengaluru");
    expect(haversineKm(blr, blr)).toBe(0);

    const dist = haversineKm(blr, { lat: 13.04221, lng: 77.61355 });
    expect(dist).toBeGreaterThan(5);
    expect(dist).toBeLessThan(12);
  });

  it("computes travel time and ETA using max prep minutes", () => {
    expect(estimateTravelMinutes(0)).toBe(3);
    expect(estimateTravelMinutes(10)).toBe(33); // 10km @ 20km/h = 30m + 3m buffer

    const eta = estimateDeliveryEtaMinutes(
      { lat: 12.96801, lng: 77.5871 },
      { lat: 12.96801, lng: 77.5871 },
      [10, 22, 15]
    );
    expect(eta.distanceKm).toBe(0);
    expect(eta.travelMinutes).toBe(3);
    expect(eta.etaMinutes).toBe(25);
  });
});

describe("open hours handling", () => {
  it("handles standard daytime windows", () => {
    expect(isWithinOpenHours("10:00-23:00", new Date("2026-12-22T12:30:00"))).toBe(true);
    expect(isWithinOpenHours("10:00-23:00", new Date("2026-12-22T08:00:00"))).toBe(false);
    expect(isWithinOpenHours("10:00-23:00", new Date("2026-12-22T23:30:00"))).toBe(false);
  });

  it("handles overnight wrap-around windows (18:00-02:00)", () => {
    expect(isWithinOpenHours("18:00-02:00", new Date("2026-12-22T22:00:00"))).toBe(true);
    expect(isWithinOpenHours("18:00-02:00", new Date("2026-12-22T01:15:00"))).toBe(true);
    expect(isWithinOpenHours("18:00-02:00", new Date("2026-12-22T12:00:00"))).toBe(false);
  });
});
