import { describe, expect, it } from "vitest";
import { resolveCuisineSynonyms } from "@/lib/services/catalog.service";

describe("dataset cuisine synonym resolution", () => {
  it("maps Hinglish and natural terms to real dataset cuisines only", () => {
    expect(resolveCuisineSynonyms("meetha")).toEqual(["Desserts"]);
    expect(resolveCuisineSynonyms("sweet snack")).toEqual(["Desserts", "Street Food"]);
    expect(resolveCuisineSynonyms("chatpata")).toEqual(["Street Food"]);
    expect(resolveCuisineSynonyms("Indian")).toEqual(["North Indian", "South Indian"]);
    expect(resolveCuisineSynonyms("dosa")).toEqual(["South Indian"]);
    expect(resolveCuisineSynonyms("biryani")).toEqual(["Biryani"]);
    expect(resolveCuisineSynonyms("Desserts")).toEqual(["Desserts"]);
  });

  it("returns empty array for unrelated words instead of inventing cuisines", () => {
    expect(resolveCuisineSynonyms("xyz123")).toEqual([]);
  });
});
