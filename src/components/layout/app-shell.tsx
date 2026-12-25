import type { ProfileDto } from "@/lib/schemas/profile";
import { Navbar } from "./navbar";

export function AppShell({
  user,
  children,
}: {
  user: ProfileDto | null;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        {children}
      </main>
    </div>
  );
}
