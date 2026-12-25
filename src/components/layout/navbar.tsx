"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Package, Sparkles, Store, User } from "lucide-react";
import type { ProfileDto } from "@/lib/schemas/profile";
import { Button } from "@/components/ui/button";

function BrandMark() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="h-9 w-9 shrink-0 drop-shadow-[0_4px_10px_rgba(232,80,26,0.28)]"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="11" fill="#E8501A" />
      <path
        d="M9.5 20.5h17c0 4.97-3.81 8.5-8.5 8.5s-8.5-3.53-8.5-8.5Z"
        fill="#FFF7F2"
      />
      <path
        d="M18 7.5c.8 2.4 2.7 3.7 2.7 5.8a2.7 2.7 0 1 1-5.4 0c0-1.4.8-2.4 1.5-3.4-.2 1.2.4 1.8.8 1.8.2-1.5.4-2.8.4-4.2Z"
        fill="#FDE047"
      />
      <rect x="8.5" y="18.2" width="19" height="2.4" rx="1.2" fill="#FFF7F2" />
    </svg>
  );
}

const DIET_DOT: Record<string, string> = {
  jain: "bg-[#176B45]",
  veg: "bg-[#176B45]",
  eggetarian: "bg-[#D97706]",
  nonveg: "bg-[#DC2626]",
};

export function Navbar({ user }: { user: ProfileDto | null }) {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navItems = [
    { href: "/", label: "Genie", icon: Sparkles },
    { href: "/restaurants", label: "Kitchens", icon: Store },
    { href: "/orders", label: "Orders", icon: Package },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E9E1D5]/80 bg-[#FAF7F2]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 group">
          <BrandMark />
          <div className="leading-tight">
            <div className="text-[15px] font-extrabold tracking-[-0.03em] text-[#1C1612]">
              Twiggy <span className="text-[#E8501A]">Genie</span>
            </div>
            <div className="hidden text-[10px] font-semibold uppercase tracking-[0.09em] text-[#8A7D70] sm:block">
              MCP Food Ordering
            </div>
          </div>
        </Link>

        <nav className="flex items-center gap-1 rounded-full border border-[#E7DFD3] bg-white/80 p-1 shadow-[0_1px_2px_rgba(28,22,18,0.04)]">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                  active
                    ? "bg-[#1C1612] text-[#FAF7F2] shadow-xs"
                    : "text-[#63584D] hover:bg-[#F3EDE3] hover:text-[#1C1612]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/profile"
                className="hidden items-center gap-2 rounded-full border border-[#E5DCCF] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1612] transition-colors hover:border-[#D3C6B4] md:inline-flex"
              >
                <span
                  className={`h-2 w-2 rounded-full ${DIET_DOT[user.diet] ?? "bg-zinc-400"}`}
                />
                <span>{user.city}</span>
                <span className="text-[#CFC4B5]">·</span>
                <span className="capitalize text-[#6E6257]">{user.diet}</span>
              </Link>
              <Button variant="ghost" size="sm" onClick={handleLogout}>
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link href="/login">
                <Button variant="ghost" size="sm">
                  Log in
                </Button>
              </Link>
              <Link href="/signup">
                <Button size="sm">Get started</Button>
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
