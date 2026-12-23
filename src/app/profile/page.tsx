"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
    <AppShell user={user}>
      <div className="mx-auto max-w-2xl space-y-4">
        <div>
          <h1 className="text-xl font-semibold text-zinc-900">
            Dietary & Delivery Profile
          </h1>
          <p className="text-sm text-zinc-500">
            Changes take effect immediately across both Genie chat and the MCP server.
          </p>
        </div>

        {loading ? (
          <Card className="p-6 text-sm text-zinc-500">Loading profile…</Card>
        ) : !user ? (
          <Card className="p-6 text-center space-y-3">
            <p className="text-sm text-zinc-600">
              Sign in to manage your dietary preferences and allergens.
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
