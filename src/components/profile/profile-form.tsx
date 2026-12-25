"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import {
  KNOWN_ALLERGENS,
  SUPPORTED_CITIES,
  type Diet,
  type ProfileDto,
} from "@/lib/schemas/profile";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

const DIET_OPTIONS: Array<{ value: Diet; label: string; desc: string; dot: string }> = [
  { value: "jain", label: "Jain", desc: "Strict Jain-friendly veg only", dot: "bg-[#176B45]" },
  { value: "veg", label: "Vegetarian", desc: "Plant & dairy only", dot: "bg-[#176B45]" },
  { value: "eggetarian", label: "Eggetarian", desc: "Veg plus egg dishes", dot: "bg-[#D97706]" },
  { value: "nonveg", label: "Non-veg", desc: "All dishes allowed", dot: "bg-[#B42318]" },
];

const BUDGET_PRESETS = [250, 400, 600, 1000];

export function ProfileForm({
  initialProfile,
  onSaved,
}: {
  initialProfile: ProfileDto;
  onSaved?: (profile: ProfileDto) => void;
}) {
  const [name, setName] = useState(initialProfile.name);
  const [diet, setDiet] = useState<Diet>(initialProfile.diet);
  const [allergens, setAllergens] = useState<string[]>(initialProfile.allergens);
  const [city, setCity] = useState(initialProfile.city);
  const [addressText, setAddressText] = useState(initialProfile.addressText);
  const [defaultBudget, setDefaultBudget] = useState(
    String(initialProfile.defaultBudget)
  );
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "err"; msg: string } | null>(
    null
  );

  const toggleAllergen = (a: string) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          diet,
          allergens,
          city,
          addressText,
          defaultBudget: Number(defaultBudget),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus({
          kind: "err",
          msg: data?.error?.message ?? "Failed to update profile.",
        });
        return;
      }
      setStatus({
        kind: "ok",
        msg: "Saved! Code-level guardrails now enforce your updated profile.",
      });
      onSaved?.(data.profile as ProfileDto);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6 sm:p-7">
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#4A4037]">Full name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#4A4037]">Account email</label>
            <Input value={initialProfile.email} disabled />
          </div>
        </div>

        {/* Visual diet selector */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#4A4037]">
            Dietary preference
          </label>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {DIET_OPTIONS.map((opt) => {
              const active = diet === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDiet(opt.value)}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    active
                      ? "border-[#1C1612] bg-[#FAF7F2] ring-2 ring-[#1C1612]/10"
                      : "border-[#E5DCCF] bg-white hover:border-[#CBBDA9]"
                  }`}
                >
                  <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${opt.dot}`} />
                  <div>
                    <div className="text-xs font-bold text-[#1C1612]">{opt.label}</div>
                    <div className="text-[11px] text-[#7A6D60]">{opt.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Allergen toggles */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#4A4037]">
            Allergens — hard-blocked in code
          </label>
          <div className="flex flex-wrap gap-2">
            {KNOWN_ALLERGENS.map((a) => {
              const selected = allergens.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition-all cursor-pointer ${
                    selected
                      ? "border-[#B42318] bg-[#B42318] text-white shadow-xs"
                      : "border-[#E5DCCF] bg-white text-[#5C5147] hover:bg-[#FAF7F2]"
                  }`}
                >
                  {selected ? `✕ ${a.replace("_", " ")}` : a.replace("_", " ")}
                </button>
              );
            })}
          </div>
        </div>

        {/* Budget + presets */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-[#4A4037]">
            Default budget (₹)
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-36">
              <Input
                type="number"
                min={50}
                max={50000}
                value={defaultBudget}
                onChange={(e) => setDefaultBudget(e.target.value)}
                required
                className="font-mono-num font-bold"
              />
            </div>
            {BUDGET_PRESETS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => setDefaultBudget(String(amt))}
                className={`rounded-full px-3 py-1.5 font-mono-num text-xs font-semibold cursor-pointer ${
                  Number(defaultBudget) === amt
                    ? "bg-[#E8501A] text-white"
                    : "bg-[#F3EDE3] text-[#5C5147] hover:bg-[#E7DFD3]"
                }`}
              >
                ₹{amt}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#4A4037]">Delivery city</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-[#E2D8C9] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1612] focus:border-[#E8501A] focus:outline-none"
            >
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#4A4037]">
              Delivery address
            </label>
            <Input
              value={addressText}
              onChange={(e) => setAddressText(e.target.value)}
              required
            />
          </div>
        </div>

        {status && (
          <p
            className={`inline-flex w-full items-center gap-2 rounded-xl px-3.5 py-2.5 text-xs font-medium ${
              status.kind === "ok"
                ? "border border-[#C6E8D5] bg-[#ECF7F1] text-[#145C3B]"
                : "border border-[#F8CACA] bg-[#FEF2F2] text-[#B42318]"
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" />
            {status.msg}
          </p>
        )}

        <Button type="submit" size="lg" disabled={saving}>
          {saving ? "Saving…" : "Save Safety Profile"}
        </Button>
      </form>
    </Card>
  );
}
