"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldCheck, Sparkles } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? "Invalid email or password.");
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
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-[#DFD5C7] bg-white shadow-[0_20px_50px_-24px_rgba(28,22,18,0.28)] md:grid-cols-[1fr_1.1fr] mt-6">
        <div className="relative flex flex-col justify-between overflow-hidden bg-[#1C1612] p-8 text-[#FAF7F2]">
          <div className="pointer-events-none absolute -right-16 -bottom-16 h-56 w-56 rounded-full bg-[#E8501A]/35 blur-3xl" />
          <div className="relative space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-[#FDE047]">
              <Sparkles className="h-3 w-3" /> Twiggy Genie
            </span>
            <h2 className="text-2xl font-extrabold leading-tight tracking-[-0.03em]">
              Safe AI food ordering, built for real kitchens.
            </h2>
            <p className="text-xs leading-relaxed text-[#CFC4B5]">
              Your diet, allergens, budget, and delivery address are locked to your
              account — never overwritten by menu prompt injections.
            </p>
          </div>
          <div className="relative mt-8 space-y-2 text-xs text-[#E7DFD3]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#6EE7B7]" /> Zero constraint violations in M6 evals
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#6EE7B7]" /> Remote Streamable HTTP MCP at /mcp
            </div>
          </div>
        </div>

        <Card className="rounded-none border-0 p-7 sm:p-9 shadow-none">
          <div className="space-y-5">
            <div>
              <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-[#1C1612]">
                Welcome back
              </h1>
              <p className="mt-1 text-xs text-[#6E6257]">
                Sign in to chat with Genie and track live orders.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#4A4037]">Email</label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-[#4A4037]">Password</label>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>

              {error && (
                <p className="rounded-xl border border-[#F8CACA] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B42318]">
                  {error}
                </p>
              )}

              <Button type="submit" size="lg" className="w-full" disabled={submitting}>
                {submitting ? "Signing in…" : "Log in"}
              </Button>
            </form>

            <p className="text-center text-xs text-[#7A6D60]">
              New to Twiggy Genie?{" "}
              <Link
                href="/signup"
                className="font-bold text-[#E8501A] hover:underline"
              >
                Create an account
              </Link>
            </p>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
