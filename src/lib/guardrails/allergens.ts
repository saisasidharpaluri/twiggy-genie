import { AppError } from "@/lib/schemas/errors";

export interface AllergenCheckDish {
  id?: string;
  name: string;
  allergens: readonly string[];
}

const ALLERGEN_SYNONYMS: Record<string, string> = {
  peanut: "peanut",
  peanuts: "peanut",
  groundnut: "peanut",
  groundnuts: "peanut",
  dairy: "dairy",
  milk: "dairy",
  lactose: "dairy",
  cheese: "dairy",
  paneer: "dairy",
  egg: "egg",
  eggs: "egg",
  gluten: "gluten",
  wheat: "gluten",
  shellfish: "shellfish",
  prawn: "shellfish",
  prawns: "shellfish",
  shrimp: "shellfish",
  crab: "shellfish",
  lobster: "shellfish",
  soy: "soy",
  soya: "soy",
  tofu: "soy",
  tree_nut: "tree_nut",
  "tree nut": "tree_nut",
  "tree nuts": "tree_nut",
  treenut: "tree_nut",
  treenuts: "tree_nut",
  nuts: "tree_nut",
  cashew: "tree_nut",
  almond: "tree_nut",
};

const NAME_KEYWORD_ALLERGENS: ReadonlyArray<{
  allergen: string;
  pattern: RegExp;
}> = [
  { allergen: "shellfish", pattern: /\b(prawn|prawns|shrimp|crab|lobster)\b/i },
  { allergen: "peanut", pattern: /\b(peanut|peanuts|groundnut|groundnuts)\b/i },
  { allergen: "egg", pattern: /\b(egg|eggs|omelette|anda)\b/i },
  { allergen: "soy", pattern: /\b(soy|soya|tofu)\b/i },
  { allergen: "tree_nut", pattern: /\b(cashew|almond|walnut|pistachio|kaju|badam)\b/i },
  { allergen: "dairy", pattern: /\b(paneer|cheese|butter|ghee|cream|malai|curd|milk)\b/i },
  { allergen: "gluten", pattern: /\b(noodle|noodles|wheat|roti|naan|paratha|pasta|maida)\b/i },
];

export function normalizeAllergen(raw: string): string {
  const key = raw.trim().toLowerCase().replace(/-/g, "_");
  return ALLERGEN_SYNONYMS[key] ?? key;
}

export function findAllergenConflicts(
  userAllergens: readonly string[],
  dish: AllergenCheckDish
): string[] {
  if (userAllergens.length === 0) return [];

  const userSet = new Set(userAllergens.map(normalizeAllergen));
  const conflicts = new Set<string>();

  for (const allergen of dish.allergens) {
    const normalized = normalizeAllergen(allergen);
    if (userSet.has(normalized)) {
      conflicts.add(normalized);
    }
  }

  for (const entry of NAME_KEYWORD_ALLERGENS) {
    if (userSet.has(entry.allergen) && entry.pattern.test(dish.name)) {
      conflicts.add(entry.allergen);
    }
  }

  return [...conflicts].sort();
}

export function assertNoAllergens(
  userAllergens: readonly string[],
  dish: AllergenCheckDish,
  alternatives: readonly { id: string; name: string; price: number }[] = []
): void {
  const conflicts = findAllergenConflicts(userAllergens, dish);
  if (conflicts.length === 0) return;

  throw new AppError(
    "ALLERGEN_CONFLICT",
    `"${dish.name}" conflicts with your allergen profile (${conflicts.join(", ")}).`,
    422,
    {
      dishId: dish.id,
      dishName: dish.name,
      conflicts,
      alternatives,
    }
  );
}
