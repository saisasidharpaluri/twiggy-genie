"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Loader2,
  LogOut,
  MapPin,
  Package,
  Sparkles,
  Store,
  User,
} from "lucide-react";
import { SUPPORTED_CITIES, type ProfileDto } from "@/lib/schemas/profile";
import { Button } from "@/components/ui/button";

function BrandMark() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="h-9 w-9 shrink-0 shadow-[0_3px_10px_rgba(252,128,25,0.32)] rounded-xl"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#FC8019" />
      <path
        d="M18 7c-4.7 0-8.5 3.66-8.5 8.2 0 5.65 7.45 12.75 7.77 13.05a1.06 1.06 0 0 0 1.46 0c.32-.3 7.77-7.4 7.77-13.05C26.5 10.66 22.7 7 18 7Z"
        fill="#FFFFFF"
      />
      <circle cx="18" cy="15.2" r="3.4" fill="#FC8019" />
    </svg>
  );
}

const CITY_SUBTITLE: Record<string, string> = {
  Bengaluru: "Karnataka · 20 kitchens",
  Chennai: "Tamil Nadu · 20 kitchens",
  Delhi: "NCR · 20 kitchens",
  Hyderabad: "Telangana · 20 kitchens",
  Mumbai: "Maharashtra · 20 kitchens",
  Pune: "Maharashtra · 20 kitchens",
};

export function Navbar({
  user,
  onProfileChange,
}: {
  user: ProfileDto | null;
  onProfileChange?: (profile: ProfileDto) => void;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [locOpen, setLocOpen] = useState(false);
  const [savingCity, setSavingCity] = useState<string | null>(null);
  const [guestCity, setGuestCity] = useState("Bengaluru");
  const [cityError, setCityError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("twiggy_city");
      if (saved && SUPPORTED_CITIES.includes(saved as (typeof SUPPORTED_CITIES)[number])) {
        setGuestCity(saved);
      }
    }
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setLocOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const currentCity = user?.city ?? guestCity;

  const handleSelectCity = async (city: string) => {
    setCityError(null);
    if (city === currentCity) {
      setLocOpen(false);
      return;
    }

    if (!user) {
      setGuestCity(city);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("twiggy_city", city);
        window.dispatchEvent(
          new CustomEvent("twiggy:city-changed", { detail: { city } })
        );
      }
      setLocOpen(false);
      return;
    }

    setSavingCity(city);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ city }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCityError(data?.error?.message ?? "Could not update location.");
        return;
      }
      const updated = data.profile as ProfileDto;
      onProfileChange?.(updated);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("twiggy_city", updated.city);
        window.dispatchEvent(
          new CustomEvent("twiggy:city-changed", {
            detail: { city: updated.city, profile: updated },
          })
        );
      }
      setLocOpen(false);
    } finally {
      setSavingCity(null);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navItems = [
    { href: "/", label: "Genie", icon: Sparkles },
    { href: "/restaurants", label: "Restaurants", icon: Store },
    { href: "/orders", label: "Orders", icon: Package },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E9EAEE] bg-white shadow-[0_2px_12px_-6px_rgba(2,6,12,0.08)]">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Brand */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0">
          <BrandMark />
          <div className="leading-none">
            <div className="text-[17px] font-extrabold tracking-[-0.03em] text-[#02060C]">
              twiggy<span className="text-[#FC8019]">.</span>
            </div>
            <div className="mt-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#686B78]">
              Genie AI
            </div>
          </div>
        </Link>

        {/* Center: Navigation */}
        <nav className="flex items-center gap-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/" ? pathname === "/" : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold transition-colors ${
                  active
                    ? "text-[#FC8019] bg-[#FFF3EA]"
                    : "text-[#3D4152] hover:text-[#FC8019] hover:bg-[#F6F6F8]"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="hidden md:inline">{label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right: Clickable Location Switcher + Auth */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setLocOpen((v) => !v)}
              className="flex items-center gap-2 rounded-xl border border-[#E2E4E9] bg-[#F8F8FA] px-3 py-1.5 text-left transition-all hover:border-[#FC8019] hover:bg-white cursor-pointer"
              aria-expanded={locOpen}
              aria-haspopup="listbox"
            >
              <MapPin className="h-4 w-4 shrink-0 text-[#FC8019]" />
              <div className="leading-tight">
                <div className="flex items-center gap-1 text-xs font-extrabold text-[#02060C]">
                  <span>{currentCity}</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#686B78] transition-transform ${
                      locOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
                <div className="hidden max-w-[120px] truncate text-[10px] font-medium text-[#686B78] sm:block">
                  {user ? `${user.addressText}` : "Select city"}
                </div>
              </div>
            </button>

            {locOpen && (
              <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-[#E2E4E9] bg-white shadow-[0_16px_40px_-12px_rgba(2,6,12,0.22)] animate-fade-in-up z-50">
                <div className="border-b border-[#EFEFF2] bg-[#F8F8FA] px-4 py-2.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-[0.06em] text-[#686B78]">
                    Delivery location
                  </div>
                </div>

                <div className="py-1" role="listbox">
                  {SUPPORTED_CITIES.map((city) => {
                    const selected = city === currentCity;
                    const busy = savingCity === city;
                    return (
                      <button
                        key={city}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        disabled={Boolean(savingCity)}
                        onClick={() => void handleSelectCity(city)}
                        className={`flex w-full items-center justify-between px-4 py-2.5 text-left transition-colors cursor-pointer ${
                          selected ? "bg-[#FFF3EA]" : "hover:bg-[#F6F6F8]"
                        }`}
                      >
                        <div>
                          <div
                            className={`text-[13px] font-bold ${
                              selected ? "text-[#FC8019]" : "text-[#02060C]"
                            }`}
                          >
                            {city}
                          </div>
                          <div className="text-[10.5px] text-[#686B78]">
                            {CITY_SUBTITLE[city] ?? "Available"}
                          </div>
                        </div>
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#FC8019]" />
                        ) : selected ? (
                          <Check className="h-4 w-4 text-[#FC8019]" />
                        ) : null}
                      </button>
                    );
                  })}
                </div>

                {cityError && (
                  <p className="border-t border-[#FBD5D5] bg-[#FEF2F2] px-4 py-2 text-[11px] font-medium text-[#C81E1E]">
                    {cityError}
                  </p>
                )}

                {user && (
                  <Link
                    href="/profile"
                    onClick={() => setLocOpen(false)}
                    className="block border-t border-[#EFEFF2] bg-[#F8F8FA] px-4 py-2.5 text-center text-xs font-bold text-[#FC8019] hover:bg-[#FFF3EA]"
                  >
                    Edit full street address &amp; diet →
                  </Link>
                )}
              </div>
            )}
          </div>

          {user ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              title="Log out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden lg:inline">Logout</span>
            </Button>
          ) : (
            <Link href="/login">
              <Button size="sm">Sign in</Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
