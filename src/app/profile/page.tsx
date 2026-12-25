"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { ProfileForm } from "@/components/profile/profile-form";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { ProfileDto } from "@/lib/schemas/profile";

export default function ProfilePage() {
  const [user, setUser] = useState<ProfileDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" })
      .then(async (res) => {
        if (res.ok) {
          const data = await res.json();
          setUser(data.user as ProfileDto);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <AppShell user={user} onProfileChange={setUser}>
      <div className="mx-auto max-w-2xl space-y-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#E8501A]">
            <ShieldCheck className="h-3.5 w-3.5" /> Safety vault
          </div>
          <h1 className="text-2xl font-extrabold tracking-[-0.03em] text-[#1C1612]">
            Dietary &amp; Delivery Profile
          </h1>
          <p className="text-xs text-[#6E6257] sm:text-sm">
            Every update applies instantly across Genie chat, REST API, and the remote MCP server.
          </p>
        </div>

        {loading ? (
          <Card className="p-8 text-center text-sm text-[#7A6D60]">
            Loading profile…
          </Card>
        ) : !user ? (
          <Card className="p-10 text-center space-y-3">
            <p className="text-sm font-bold text-[#1C1612]">
              Sign in to manage your dietary guardrails
            </p>
            <Link href="/login">
              <Button>Log in</Button>
            </Link>
          </Card>
        ) : (
          <ProfileForm initialProfile={user} onSaved={setUser} />
        )}
      </div>
    </AppShell>
  );
}
