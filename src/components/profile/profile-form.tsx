"use client";

import { useState } from "react";
import {
  DIET_VALUES,
  KNOWN_ALLERGENS,
  SUPPORTED_CITIES,
  type Diet,
  type ProfileDto,
} from "@/lib/schemas/profile";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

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
      setStatus({ kind: "ok", msg: "Profile saved. Guardrails updated immediately." });
      onSaved?.(data.profile as ProfileDto);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="p-6">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700">Full Name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700">Email</label>
            <Input value={initialProfile.email} disabled />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700">Diet</label>
            <select
              value={diet}
              onChange={(e) => setDiet(e.target.value as Diet)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            >
              {DIET_VALUES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700">
              Default Budget (₹)
            </label>
            <Input
              type="number"
              min={50}
              max={50000}
              value={defaultBudget}
              onChange={(e) => setDefaultBudget(e.target.value)}
              required
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-zinc-700">
            Allergens (hard-blocked in code)
          </label>
          <div className="flex flex-wrap gap-2">
            {KNOWN_ALLERGENS.map((a) => {
              const selected = allergens.includes(a);
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => toggleAllergen(a)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    selected
                      ? "border-red-300 bg-red-50 text-red-700"
                      : "border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
                  }`}
                >
                  {a.replace("_", " ")}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700">City</label>
            <select
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-sm text-zinc-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            >
              {SUPPORTED_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-700">
              Delivery Address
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
            className={`rounded-xl px-3 py-2 text-xs ${
              status.kind === "ok"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {status.msg}
          </p>
        )}

        <Button type="submit" disabled={saving}>
          {saving ? "Saving…" : "Save Profile"}
        </Button>
      </form>
    </Card>
  );
}
