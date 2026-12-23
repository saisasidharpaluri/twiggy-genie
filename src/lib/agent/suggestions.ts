export type MealSlot =
  | "breakfast"
  | "lunch"
  | "snacks"
  | "dinner"
  | "late_night";

export interface TimeOfDayContext {
  slot: MealSlot;
  label: string;
  istHour: number;
  promptNote: string;
  chips: string[];
}

const SLOT_CONFIG: Record<
  MealSlot,
  Omit<TimeOfDayContext, "slot" | "istHour">
> = {
  breakfast: {
    label: "Breakfast picks",
    promptNote:
      "Current IST meal window is breakfast (06:00–10:59). When the user is open-ended, bias gently toward lighter, quick-prep South Indian or healthy breakfast options.",
    chips: [
      "Light breakfast under ₹200 in 25 mins",
      "Nashta chahiye under ₹250, mild spice",
      "Top rated open South Indian spots",
      "Something nice",
    ],
  },
  lunch: {
    label: "Lunch picks",
    promptNote:
      "Current IST meal window is lunch (11:00–14:59). When the user is open-ended, bias gently toward filling biryanis, thalis, bowls, or quick office lunches.",
    chips: [
      "Quick lunch under ₹300 in 30 mins",
      "Kuch teekha lunch ₹350 ke andar",
      "Show me top rated open restaurants nearby",
      "Something nice",
    ],
  },
  snacks: {
    label: "Evening snack picks",
    promptNote:
      "Current IST meal window is evening snacks (15:00–18:59). When the user is open-ended, bias gently toward street food, chaat, light bites, or desserts.",
    chips: [
      "Spicy evening snack under ₹250",
      "Shaam ke liye kuch chatpata ₹200 ke andar",
      "A dessert under ₹150",
      "Something nice",
    ],
  },
  dinner: {
    label: "Dinner picks",
    promptNote:
      "Current IST meal window is dinner (19:00–22:59). When the user is open-ended, bias gently toward comforting curries, biryanis, Chinese, or North Indian mains.",
    chips: [
      "Order something spicy under ₹300 in 30 minutes",
      "Kuch teekha dinner ₹300 ke andar",
      "Suggest a light dinner safe for my profile",
      "Something nice",
    ],
  },
  late_night: {
    label: "Late-night picks",
    promptNote:
      "Current IST meal window is late night (23:00–05:59). When the user is open-ended, prioritize open late-night restaurants (such as 18:00-02:00 hours) and quick comfort food.",
    chips: [
      "Late-night spicy bite under ₹350",
      "Raat ke liye kuch light aur jaldi aa jaye",
      "Show me open restaurants right now",
      "Something nice",
    ],
  },
};

export function getIstHour(date: Date = new Date()): number {
  const formatted = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    hour12: false,
  }).format(date);
  const parsed = Number(formatted);
  return Number.isFinite(parsed) ? parsed % 24 : 12;
}

export function resolveMealSlot(istHour: number): MealSlot {
  const hour = ((Math.floor(istHour) % 24) + 24) % 24;
  if (hour >= 6 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 15) return "lunch";
  if (hour >= 15 && hour < 19) return "snacks";
  if (hour >= 19 && hour < 23) return "dinner";
  return "late_night";
}

export function getTimeOfDayContext(
  date: Date = new Date()
): TimeOfDayContext {
  const istHour = getIstHour(date);
  const slot = resolveMealSlot(istHour);
  return {
    slot,
    istHour,
    ...SLOT_CONFIG[slot],
  };
}
