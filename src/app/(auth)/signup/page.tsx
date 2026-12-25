"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  DIET_VALUES,
  KNOWN_ALLERGENS,
  SUPPORTED_CITIES,
  type Diet,
} from "@/lib/schemas/profile";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [diet, setDiet] = useState<Diet>("veg");
  const [allergens, setAllergens] = useState<string[]>([]);
  const [city, setCity] = useState("Bengaluru");
  const [addressText, setAddressText] = useState("");
  const [defaultBudget, setDefaultBudget] = useState("500");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleAllergen = (a: string) => {
    setAllergens((prev) =>
      prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          password,
          diet,
          allergens,
          city,
          addressText,
          defaultBudget: Number(defaultBudget),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Could not create account.");
        return;
      }
      router.push("/");
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell user={null}>
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-[#DFD5C7] bg-white shadow-[0_20px_50px_-24px_rgba(28,22,18,0.28)] md:grid-cols-[0.85fr_1.15fr] mt-4">
        <div className="relative flex flex-col justify-between overflow-hidden bg-[#1C1612] p-8 text-[#FAF7F2]">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-[#E8501A]/35 blur-3xl" />
          <div className="relative space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#FDE047]">
              <Sparkles className="h-3 w-3" /> Set up once
            </span>
            <h2 className="text-2xl font-extrabold leading-tight tracking-[-0.03em]">
              Build your personal food safety profile.
            </h2>
            <p className="text-xs leading-relaxed text-[#CFC4B5]">
              Every dish you add through Genie, the menu browser, or an external
              MCP assistant is verified against your exact diet &amp; allergens.
            </p>
          </div>
          <div className="relative mt-8 space-y-2.5 text-xs text-[#E7DFD3]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#6EE7B7]" /> Strict Jain, Veg, Egg &amp; Non-veg hierarchy
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#6EE7B7]" /> Hard blocks on 7 allergen categories
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#6EE7B7]" /> Explicit 2nd confirmation above ₹2,000
            </div>
          </div>
        </div>

        <Card className="rounded-none border-0 p-7 sm:p-8 shadow-none">
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-[#1C1612]">
                Create account
              </h1>
              <p className="mt-1 text-xs text-[#6E6257]">
                Takes 20 seconds — start ordering with Genie right away.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#4A4037]">Name</label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Asha Rao"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#4A4037]">Email</label>
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="asha@example.com"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#4A4037]">
                    Password
                  </label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    minLength={6}
                    placeholder="Min 6 characters"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#4A4037]">
                    Default Budget (₹)
                  </label>
                  <Input
                    type="number"
                    min={50}
                    max={50000}
                    value={defaultBudget}
                    onChange={(e) => setDefaultBudget(e.target.value)}
                    className="font-mono-num font-bold"
                    required
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#4A4037]">Diet</label>
                  <select
                    value={diet}
                    onChange={(e) => setDiet(e.target.value as Diet)}
                    className="w-full rounded-xl border border-[#E2D8C9] bg-white px-3.5 py-2.5 text-sm font-medium text-[#1C1612] focus:border-[#E8501A] focus:outline-none"
                  >
                    {DIET_VALUES.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#4A4037]">City</label>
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
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#4A4037]">
                  Delivery address
                </label>
                <Input
                  value={addressText}
                  onChange={(e) => setAddressText(e.target.value)}
                  placeholder="12th Main, Indiranagar"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#4A4037]">
                  Allergens (optional)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {KNOWN_ALLERGENS.map((a) => {
                    const selected = allergens.includes(a);
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() => toggleAllergen(a)}
                        className={`rounded-full border px-3 py-1 text-xs font-semibold capitalize cursor-pointer ${
                          selected
                            ? "border-[#B42318] bg-[#B42318] text-white"
                            : "border-[#E5DCCF] bg-white text-[#5C5147] hover:bg-[#FAF7F2]"
                        }`}
                      >
                        {a.replace("_", " ")}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <p className="rounded-xl border border-[#F8CACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B42318]">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? "Creating account…" : "Create account & start"}
              </Button>
            </form>

            <p className="text-center text-xs text-[#7A6D60]">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-bold text-[#E8501A] hover:underline"
              >
                Log in
              </Link>
            </p>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
