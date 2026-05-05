"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Heart, Globe, DollarSign, User, Compass, LogOut,
  Home, Navigation, Star, Car, Users, Menu, X, ChevronDown, Briefcase, Package
} from "lucide-react";
import { useTrip } from "@/context/TripContext";
import { useUser, UserButton, useClerk } from '@clerk/nextjs';
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { useState } from "react";
import { ShortlistSheet } from "@/components/ShortlistSheet";

const navItems = [
  { label: "Packages", path: "/packages", icon: Package },
  { label: "Stays", path: "/browse?tab=stays", icon: Home },
  { label: "Safari", path: "/browse?tab=safaris", icon: Navigation },
  { label: "Experiences", path: "/browse?tab=experiences", icon: Star },
  { label: "Transport", path: "/browse?tab=transport", icon: Car },
  // { label: "Guides", path: "/browse?tab=guides", icon: Users },
];

function HeaderContent() {
  const { shortlist, cart } = useTrip();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isSignedIn, isLoaded } = useUser();
  const clerk = useClerk();
  const { openAuthModal } = useAuthModal();
  const activeTab = searchParams.get("tab");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shortlistOpen, setShortlistOpen] = useState(false);

  const handleSignOut = async () => {
    try {
      await clerk.signOut();
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  const isItemActive = (path: string) => {
    const [itemPath, itemQuery] = path.split("?");

    if (pathname !== itemPath) {
      return false;
    }

    if (!itemQuery) {
      return true;
    }

    const params = new URLSearchParams(itemQuery);
    return params.get("tab") === activeTab;
  };

  return (
    <header className="sticky top-0 z-50 bg-card/95 backdrop-blur-md border-b border-border shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2.5 no-underline shrink-0 group">
            <div className="w-9 h-9 bg-primary rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform shadow-sm">
              <Compass className="w-5 h-5 text-primary-foreground" />
            </div>
            <span className="text-foreground font-bold hidden md:block tracking-tight" style={{ fontSize: "1.125rem" }}>
              Travel Ready Tours
            </span>
            <span className="text-foreground font-bold md:hidden tracking-tight" style={{ fontSize: "1.125rem" }}>
              TRT
            </span>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item.path);

              return (
                <Link
                  key={item.label}
                  href={item.path}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg no-underline transition-all duration-200 ${
                    active
                      ? "bg-secondary text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="font-medium" style={{ fontSize: "0.875rem" }}>
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-2">
            {/* Language & Currency - Hidden on mobile */}
            <div className="hidden md:flex items-center gap-1">
              <button className="flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                <Globe className="w-4 h-4" />
                <span style={{ fontSize: "0.875rem" }}>EN</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button className="flex items-center gap-1.5 px-3 py-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
                <DollarSign className="w-4 h-4" />
                <span style={{ fontSize: "0.875rem" }}>USD</span>
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Wishlist */}
            <button 
              onClick={() => setShortlistOpen(true)}
              className="relative p-2.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            >
              <Heart className="w-5 h-5 transition-transform active:scale-95" />
              {shortlist.length > 0 && (
                <span className="absolute top-0 right-0 w-5 h-5 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-semibold shadow-sm" style={{ fontSize: "0.625rem" }}>
                  {shortlist.length}
                </span>
              )}
            </button>

            <ShortlistSheet open={shortlistOpen} onOpenChange={setShortlistOpen} />

            {/* Trip Planner */}
            <Link href="/cart" className="relative p-2.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground no-underline transition-colors">
              <Briefcase className="w-5 h-5" />
              {cart.length > 0 && (
                <span className="absolute top-0 right-0 w-5 h-5 bg-primary text-primary-foreground rounded-full flex items-center justify-center font-semibold shadow-sm" style={{ fontSize: "0.625rem" }}>
                  {cart.length}
                </span>
              )}
            </Link>

            {/* Auth Buttons */}
            {isLoaded && !isSignedIn && (
              <div className="hidden sm:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal({ mode: "sign-in" })}
                  className="px-4 py-2 rounded-lg text-foreground hover:bg-muted font-medium transition-colors"
                  style={{ fontSize: "0.875rem" }}
                >
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal({ mode: "sign-up" })}
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 font-medium transition-all shadow-sm"
                  style={{ fontSize: "0.875rem" }}
                >
                  Sign up
                </button>
              </div>
            )}

            {isLoaded && isSignedIn && (
              <div className="hidden sm:flex items-center gap-2">
                <UserButton
                  appearance={{
                    elements: {
                      avatarBox: "w-9 h-9 ring-2 ring-primary/20",
                      userButtonPopoverCard: "border border-border rounded-xl shadow-lg bg-card",
                      userButtonPopoverActionButton: "hover:bg-muted text-foreground",
                      userButtonPopoverActionButtonText: "text-foreground",
                      userButtonPopoverFooter: "hidden"
                    }
                  }}
                />
              </div>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg hover:bg-muted text-muted-foreground"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-border py-4 space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item.path);

              return (
                <Link
                  key={item.label}
                  href={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg no-underline transition-all ${
                    active
                      ? "bg-secondary text-primary"
                      : "text-muted-foreground hover:bg-muted hover:text-foreground"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="font-medium">
                    {item.label}
                  </span>
                </Link>
              );
            })}

            {/* Mobile Auth */}
            {isLoaded && !isSignedIn && (
              <div className="pt-4 border-t border-border mt-4 space-y-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => {
                    openAuthModal({ mode: "sign-in" });
                    setMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-border text-foreground hover:bg-muted font-medium transition-colors"
                >
                  <User className="w-4 h-4" />
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openAuthModal({ mode: "sign-up" });
                    setMobileMenuOpen(false);
                  }}
                  className="w-full px-4 py-3 rounded-lg bg-primary text-primary-foreground hover:opacity-90 font-medium transition-all shadow-sm"
                >
                  Sign up
                </button>
              </div>
            )}

            {isLoaded && isSignedIn && (
              <div className="pt-4 border-t border-border mt-4 sm:hidden">
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-border text-foreground hover:bg-muted font-medium transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </button>
              </div>
            )}

            {/* Mobile Language & Currency */}
            <div className="pt-4 border-t border-border mt-4 grid grid-cols-2 gap-2 md:hidden">
              <button className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                <Globe className="w-4 h-4" />
                <span>EN</span>
              </button>
              <button className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-border text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                <DollarSign className="w-4 h-4" />
                <span>USD</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}

export function Header() {
  return <HeaderContent />;
}
