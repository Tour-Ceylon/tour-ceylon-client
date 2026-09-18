"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Heart, Globe, DollarSign, User, Compass, LogOut,
  Home, Navigation, Star, Car, X, ChevronDown, Briefcase, Package
} from "lucide-react";
import { useTrip } from "@/context/TripContext";
import { useUser, UserButton, useClerk } from '@clerk/nextjs';
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShortlistSheet } from "@/components/ShortlistSheet";
import { NotificationBell } from "@/components/notifications/NotificationBell";

const navItems = [
  { label: "Packages", path: "/packages", icon: Package },
  { label: "Stays", path: "/browse?tab=stays", icon: Home },
  { label: "Safari", path: "/browse?tab=safaris", icon: Navigation },
  { label: "Experiences", path: "/browse?tab=experiences", icon: Star },
  { label: "Transport", path: "/browse?tab=transport", icon: Car },
];

function HeaderContent() {
  const { shortlist, cart } = useTrip();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isSignedIn, isLoaded } = useUser();
  const { openAuthModal } = useAuthModal();
  const clerk = useClerk();
  const router = useRouter();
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
    if (pathname !== itemPath) return false;
    if (!itemQuery) return true;
    const params = new URLSearchParams(itemQuery);
    return params.get("tab") === activeTab;
  };

  return (
    <header className="nav-glass sticky top-0 z-50">
      {/* ── ROW 1: Brand + Utility actions ── */}
      <div className="nav-row-top">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-28">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-4 no-underline shrink-0 group">
            <img 
              src="https://res.cloudinary.com/dzpcned7u/image/upload/v1778790446/a1b65fc2-bf24-42b4-a5df-6af1cb9c7038_cyvk3h.png" 
              alt="Tour Ceylon Logo"
              className="h-16 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <span className="text-2xl font-black tracking-tighter text-foreground uppercase hidden sm:block">
              Travel Ready <span className="text-primary">Tours</span>
            </span>
          </Link>

          {/* Top-row right cluster */}
          <div className="flex items-center gap-1">

            {/* Language picker */}
            <button
              id="lang-picker"
              className="nav-util-btn hidden md:flex"
              aria-label="Change language"
            >
              <Globe className="w-4 h-4" />
              <span>EN</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {/* Currency picker */}
            <button
              id="currency-picker"
              className="nav-util-btn hidden md:flex"
              aria-label="Change currency"
            >
              <DollarSign className="w-4 h-4" />
              <span>USD</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {/* Trip Planner link */}
            <Link
              href="/cart"
              id="trip-planner-link"
              className="nav-util-btn relative hidden sm:flex items-center gap-1.5 no-underline"
            >
              <Briefcase className="w-4 h-4" />
              <span>Trip Planner</span>
              {cart.length > 0 && (
                <span className="nav-badge">{cart.length}</span>
              )}
            </Link>

            {/* Shortlist / Wishlist */}
            <button
              id="shortlist-btn"
              onClick={() => setShortlistOpen(true)}
              className="nav-util-btn relative hidden sm:flex"
              aria-label="Open shortlist"
            >
              <Heart className="w-4 h-4" />
              <span className="hidden lg:inline">Saved</span>
              {shortlist.length > 0 && (
                <span className="nav-badge">{shortlist.length}</span>
              )}
            </button>

            <ShortlistSheet open={shortlistOpen} onOpenChange={setShortlistOpen} />

            {/* Notifications */}
            <NotificationBell />

            {/* Auth - Always show buttons for debugging */}
            <div className="flex items-center gap-1.5 ml-2">
              {!isLoaded && (
                <div className="w-20 h-8 bg-muted animate-pulse rounded"></div>
              )}
              
              {isLoaded && !isSignedIn && (
                <>
                  <button
                    type="button"
                    id="sign-in-btn"
                    onClick={() => openAuthModal({ mode: 'sign-in' })}
                    className="px-4 py-2 text-sm font-medium text-foreground hover:text-primary transition-colors border border-border rounded-lg hover:bg-muted"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    id="sign-up-btn"
                    onClick={() => openAuthModal({ mode: 'sign-up' })}
                    className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                  >
                    Sign up
                  </button>
                </>
              )}

              {isLoaded && isSignedIn && (
                <UserButton
                  appearance={{
                    elements: {
                      avatarBox: "w-9 h-9 ring-2 ring-primary/20 border-2 border-white shadow-sm",
                      userButtonPopoverCard: "border border-border rounded-xl shadow-lg bg-card",
                      userButtonPopoverActionButton: "hover:bg-muted text-foreground",
                      userButtonPopoverActionButtonText: "text-foreground",
                      userButtonPopoverFooter: "hidden"
                    }
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ── ROW 2: Primary navigation links (desktop only) ── */}
      <div className="nav-row-bottom">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <nav className="hidden lg:flex items-center gap-0.5 h-11" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item.path);
              return (
                <Link
                  key={item.label}
                  href={item.path}
                  className={`nav-bottom-link ${active ? "nav-bottom-link--active" : ""}`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* ── Mobile slide-down menu ── */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-[rgba(10,25,47,0.1)] py-3 space-y-1 bg-white/95 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            {/* Nav links */}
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
                      ? "bg-primary text-white font-semibold"
                      : "text-muted-foreground hover:bg-primary/8 hover:text-primary"
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="font-medium">{item.label}</span>
                </Link>
              );
            })}

            {/* Mobile Trip Planner */}
            <Link
              href="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-4 py-3 rounded-lg no-underline text-muted-foreground hover:bg-primary/8 hover:text-primary transition-all"
            >
              <Briefcase className="w-5 h-5" />
              <span className="font-medium">Trip Planner</span>
              {cart.length > 0 && (
                <span className="ml-auto w-5 h-5 bg-primary text-white rounded-full flex items-center justify-center text-[10px] font-bold">
                  {cart.length}
                </span>
              )}
            </Link>

            {/* Mobile Saved */}
            <button
              onClick={() => { setShortlistOpen(true); setMobileMenuOpen(false); }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-muted-foreground hover:bg-primary/8 hover:text-primary transition-all"
            >
              <Heart className="w-5 h-5" />
              <span className="font-medium">Saved</span>
              {shortlist.length > 0 && (
                <span className="ml-auto w-5 h-5 bg-primary text-white rounded-full flex items-center justify-center text-[10px] font-bold">
                  {shortlist.length}
                </span>
              )}
            </button>

            {/* Mobile Auth */}
            {isLoaded && !isSignedIn && (
              <div className="pt-3 border-t border-[rgba(10,25,47,0.08)] mt-3 space-y-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => { openAuthModal({ mode: 'sign-in' }); setMobileMenuOpen(false); }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-border text-foreground hover:bg-muted font-medium transition-colors"
                >
                  <User className="w-4 h-4" />
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => { openAuthModal({ mode: 'sign-up' }); setMobileMenuOpen(false); }}
                  className="w-full px-4 py-3 rounded-lg bg-primary text-white hover:opacity-90 font-medium transition-all shadow-sm"
                >
                  Sign up
                </button>
              </div>
            )}

            {isLoaded && isSignedIn && (
              <div className="pt-3 border-t border-[rgba(10,25,47,0.08)] mt-3 sm:hidden">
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
            <div className="pt-3 border-t border-[rgba(10,25,47,0.08)] mt-3 grid grid-cols-2 gap-2 md:hidden">
              <button className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-border text-muted-foreground hover:bg-muted transition-colors">
                <Globe className="w-4 h-4" />
                <span>EN</span>
              </button>
              <button className="flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-border text-muted-foreground hover:bg-muted transition-colors">
                <DollarSign className="w-4 h-4" />
                <span>USD</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

export function Header() {
  return <HeaderContent />;
}
