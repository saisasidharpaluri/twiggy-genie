import { describe, expect, it } from "vitest";
import {
  getIstHour,
  getTimeOfDayContext,
  resolveMealSlot,
} from "@/lib/agent/suggestions";
import { buildGenieSystemPrompt } from "@/lib/agent/system-prompt";

describe("time-of-day suggestions", () => {
  it("maps IST hours across all 5 meal slots including late-night wrap-around", () => {
    expect(resolveMealSlot(7)).toBe("breakfast");
    expect(resolveMealSlot(12)).toBe("lunch");
    expect(resolveMealSlot(17)).toBe("snacks");
    expect(resolveMealSlot(20)).toBe("dinner");
    expect(resolveMealSlot(23)).toBe("late_night");
    expect(resolveMealSlot(2)).toBe("late_night");
  });

  it("converts UTC timestamps accurately to IST (UTC+5:30)", () => {
    // 02:30 UTC -> 08:00 IST (breakfast)
    const utcMorning = new Date("2026-12-23T02:30:00Z");
    expect(getIstHour(utcMorning)).toBe(8);
    expect(getTimeOfDayContext(utcMorning).slot).toBe("breakfast");

    // 18:30 UTC -> 00:00 IST (late_night)
    const utcMidnight = new Date("2026-12-23T18:30:00Z");
    expect(getIstHour(utcMidnight)).toBe(0);
    expect(getTimeOfDayContext(utcMidnight).slot).toBe("late_night");
  });

  it("includes both English and Hinglish chips for every slot", () => {
    const sampleTimes = [
      "2026-12-23T03:00:00Z", // breakfast
      "2026-12-23T07:00:00Z", // lunch
      "2026-12-23T11:30:00Z", // snacks
      "2026-12-23T14:30:00Z", // dinner
      "2026-12-23T19:00:00Z", // late_night
    ];

    for (const iso of sampleTimes) {
      const ctx = getTimeOfDayContext(new Date(iso));
      expect(ctx.chips.length).toBeGreaterThanOrEqual(3);
      expect(ctx.promptNote.length).toBeGreaterThan(20);
      expect(ctx.chips.join(" ")).toMatch(/ke andar|chahiye|ke liye/i);
    }
  });

  it("injects meal-time context and Hinglish instructions into Genie prompt", () => {
    const prompt = buildGenieSystemPrompt(
      {
        id: "11111111-1111-4111-8111-111111111111",
        email: "user@example.com",
        name: "Asha",
        diet: "veg",
        allergens: ["peanut"],
        defaultBudget: 400,
        addressText: "Indiranagar",
        city: "Bengaluru",
        lat: 12.968,
        lng: 77.587,
        isEvalUser: false,
      },
      "No past completed orders yet for this user.",
      new Date("2026-12-23T14:30:00Z") // 20:00 IST dinner
    );

    expect(prompt).toContain("dinner (19:00–22:59)");
    expect(prompt).toContain("HINGLISH");
    expect(prompt).toContain("peanut");
    expect(prompt).toContain("₹2,000");
  });
});
