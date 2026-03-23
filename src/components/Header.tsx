"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Heart, ShoppingCart, Globe, DollarSign, User, Menu, X, Compass,
} from "lucide-react";
import { useTrip } from "@/context/TripContext";
import { useState } from "react";
import { useUser, UserButton } from '@clerk/nextjs';

const navItems = [
  // { label: "Plan a Trip", path: "/" },
  { label: "Packages", path: "/packages" },
  { label: "Stays", path: "/browse?tab=stays" },
  { label: "Experiences", path: "/browse?tab=experiences" },
  { label: "Safaris", path: "/browse?tab=safaris" },
  { label: "Transport", path: "/browse?tab=transport" },
  { label: "Guides", path: "/browse?tab=guides" },
];

export function Header() {
  const { shortlist, cart } = useTrip();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { isSignedIn, isLoaded } = useUser();

  return (
    <header className="sticky top-0 z-50 bg-white border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {/* Top bar */}
        <div className="flex items-center justify-between h-16">
          <Link href="/" className="flex items-center gap-2 no-underline">
            <Compass className="w-7 h-7 text-primary" />
            <span className="text-primary" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
              LankaVoyage
            </span>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const isActive =
                pathname === item.path ||
                (item.path === "/" && pathname === "/");
              return (
                <Link
                  key={item.label}
                  href={item.path}
                  className={`px-3 py-2 rounded-lg no-underline transition-colors ${
                    isActive
                      ? "bg-secondary text-secondary-foreground"
                      : "text-foreground/70 hover:bg-muted"
                  }`}
                  style={{ fontSize: "0.875rem" }}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-2">
            <button className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-muted text-foreground/70" style={{ fontSize: "0.8125rem" }}>
              <Globe className="w-4 h-4" /> EN
            </button>
            <button className="hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-muted text-foreground/70" style={{ fontSize: "0.8125rem" }}>
              <DollarSign className="w-4 h-4" /> USD
            </button>

            <Link href="/browse" className="relative p-2 rounded-lg hover:bg-muted text-foreground/70 no-underline">
              <Heart className="w-5 h-5" />
              {shortlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-primary text-primary-foreground rounded-full flex items-center justify-center" style={{ fontSize: "0.625rem" }}>
                  {shortlist.length}
                </span>
              )}
            </Link>

            <Link href="/cart" className="relative p-2 rounded-lg hover:bg-muted text-foreground/70 no-underline">
              <ShoppingCart className="w-5 h-5" />
              {cart.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-primary text-primary-foreground rounded-full flex items-center justify-center" style={{ fontSize: "0.625rem" }}>
                  {cart.length}
                </span>
              )}
            </Link>

            {isLoaded && !isSignedIn && (
              <div className="hidden sm:flex items-center gap-2">
                <Link 
                  href="/sign-in"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-foreground/70 no-underline transition-colors"
                  style={{ fontSize: "0.8125rem" }}
                >
                  <User className="w-4 h-4" /> Sign in
                </Link>
                <Link 
                  href="/sign-up"
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 no-underline transition-colors"
                  style={{ fontSize: "0.8125rem" }}
                >
                  Sign up
                </Link>
              </div>
            )}
            {isLoaded && isSignedIn && (
              <div className="hidden sm:block">
                <UserButton 
                  appearance={{
                    elements: {
                      avatarBox: "w-8 h-8",
                      userButtonPopoverCard: "border border-border rounded-lg shadow-sm bg-card",
                      userButtonPopoverActionButton: "hover:bg-muted text-foreground",
                      userButtonPopoverActionButtonText: "text-foreground text-sm",
                      userButtonPopoverFooter: "hidden"
                    }
                  }}
                />
              </div>
            )}

            <button
              className="lg:hidden p-2 rounded-lg hover:bg-muted"
              onClick={() => setMobileOpen(!mobileOpen)}
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile nav */}
        {mobileOpen && (
          <div className="lg:hidden pb-4 border-t border-border pt-3">
            <nav className="flex flex-col gap-1">
              {navItems.map((item) => (
                <Link
                  key={item.label}
                  href={item.path}
                  onClick={() => setMobileOpen(false)}
                  className="px-3 py-2.5 rounded-lg no-underline text-foreground/80 hover:bg-muted"
                  style={{ fontSize: "0.9375rem" }}
                >
                  {item.label}
                </Link>
              ))}
              <div className="flex gap-2 mt-2 px-3">
                <button className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-foreground/70" style={{ fontSize: "0.8125rem" }}>
                  <Globe className="w-4 h-4" /> EN
                </button>
                <button className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-border text-foreground/70" style={{ fontSize: "0.8125rem" }}>
                  <DollarSign className="w-4 h-4" /> USD
                </button>
                {isLoaded && !isSignedIn && (
                  <Link 
                    href="/sign-in"
                    onClick={() => setMobileOpen(false)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground no-underline transition-colors"
                    style={{ fontSize: "0.8125rem" }}
                  >
                    <User className="w-4 h-4" /> Sign in
                  </Link>
                )}
                {isLoaded && isSignedIn && (
                  <UserButton 
                    appearance={{
                      elements: {
                        avatarBox: "w-7 h-7",
                        userButtonPopoverCard: "border border-border rounded-lg shadow-sm bg-card",
                        userButtonPopoverActionButton: "hover:bg-muted text-foreground",
                        userButtonPopoverActionButtonText: "text-foreground text-sm",
                        userButtonPopoverFooter: "hidden"
                      }
                    }}
                  />
                )}
              </div>
            </nav>
          </div>
        )}
      </div>
    </header>
  );
}
