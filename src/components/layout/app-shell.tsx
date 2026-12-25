import type { ProfileDto } from "@/lib/schemas/profile";
import { Navbar } from "./navbar";

export function AppShell({
  user,
  onProfileChange,
  children,
}: {
  user: ProfileDto | null;
  onProfileChange?: (profile: ProfileDto) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F8]">
      <Navbar user={user} onProfileChange={onProfileChange} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        {children}
      </main>
    </div>
  );
}
