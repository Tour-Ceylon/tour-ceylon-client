"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Heart, Globe, DollarSign, User, Compass, LogOut,
  Home, Navigation, Star, Car, X, Menu, ChevronDown, Briefcase, Package, Luggage
} from "lucide-react";
import { useTrip } from "@/context/TripContext";
import { useUser, UserButton, useClerk } from '@clerk/nextjs';
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShortlistSheet } from "@/components/ShortlistSheet";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { motion } from "framer-motion";
import { useNavbarMetrics } from "@/components/hero/HeroScrollContext";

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

  /* Shared with the hero pill — see HeroScrollContext. Never call useScroll here:
     a second observer would drift a frame behind the pill's dock offset.

     useNavbarMetrics, never the context directly: Header hydrates inside its own
     <Suspense> boundary, so the mounted gate has to belong to THIS component.
     All three heights below come from it, so the whole navbar flips from its
     static SSR values to the live ones on one signal, in one render. */
  const { navTopRowHeight, navCategoryRowHeight, navLiveHeight } =
    useNavbarMetrics();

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
    <header
      className="sticky top-0 z-50 pointer-events-none"
      style={{ height: "var(--navbar-height)" }}
    >
      {/* The painted shell. Its height is scroll-driven while the <header> above
          keeps reserving the static --navbar-height, so nothing below the navbar
          shifts as it shrinks — which is what keeps the hero's scroll ruler (and
          therefore this very value) stable. */}
      <motion.div
        className="nav-glass pointer-events-auto relative"
        style={{ height: navLiveHeight }}
      >
      {/* ── ROW 1: Brand + Utility actions ── */}
      <div className="nav-row-top">
        <motion.div
          className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between"
          style={{ height: navTopRowHeight }}
        >

          {/* Logo */}
          <Link href="/" className="flex items-center gap-4 no-underline shrink-0 group">
            <img 
              src="https://res.cloudinary.com/dzpcned7u/image/upload/v1778790446/a1b65fc2-bf24-42b4-a5df-6af1cb9c7038_cyvk3h.png" 
              alt="Tour Ceylon Logo"
              className="h-16 w-auto object-contain transition-transform group-hover:scale-105"
            />
            <span className="text-2xl font-black tracking-tighter text-primary-foreground uppercase hidden sm:block">
              Travel Ready <span className="text-accent">Tours</span>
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

            {/* Hamburger — the only way into the panel below lg. */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-nav-panel"
              aria-label={mobileMenuOpen ? "Close menu" : "Open menu"}
              className="lg:hidden size-11 -mr-1 shrink-0 flex items-center justify-center rounded-xl text-primary-foreground/80 hover:text-accent hover:bg-white/8 transition-colors"
            >
              {mobileMenuOpen ? (
                <X className="w-5 h-5" />
              ) : (
                <Menu className="w-5 h-5" />
              )}
            </button>

            {/* Auth - Always show buttons for debugging */}
            <div className="flex items-center gap-1.5 ml-2">
              {!isLoaded && (
                <div className="w-20 h-8 bg-muted animate-pulse rounded"></div>
              )}
              
              {isLoaded && !isSignedIn && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    id="sign-in-btn"
                    onClick={() => openAuthModal({ mode: 'sign-in' })}
                    className="px-4 py-2 text-sm font-medium text-primary-foreground/80 hover:text-accent transition-colors border border-primary-foreground/25 rounded-lg hover:bg-white/8"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    id="sign-up-btn"
                    onClick={() => openAuthModal({ mode: 'sign-up' })}
                    className="px-4 py-2 text-sm font-medium bg-accent text-accent-foreground rounded-lg hover:bg-accent/90 transition-colors shadow-md"
                  >
                    Sign up
                  </button>
                </div>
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
                >
                  {/* Clerk's own "Manage account" covers credentials and
                      profile, so this is labelled for what is actually behind
                      it — the traveller's bookings and saved items — rather
                      than repeating "account". */}
                  <UserButton.MenuItems>
                    <UserButton.Link
                      href="/account"
                      label="My trips & saved"
                      labelIcon={<Luggage className="w-4 h-4" />}
                    />
                  </UserButton.MenuItems>
                </UserButton>
              )}
            </div>
          </div>
        </motion.div>
      </div>

      {/* ── ROW 2: Primary navigation links (desktop only) ── */}
      <div className="nav-row-bottom bg-[#0a1628]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <motion.nav
            className="hidden lg:flex items-center gap-0.5"
            style={{ height: navCategoryRowHeight }}
            aria-label="Main navigation"
          >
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
          </motion.nav>
        </div>
      </div>

      {/* ── Mobile slide-down menu ── */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-panel"
          className="lg:hidden absolute top-full inset-x-0 z-50 border-t border-white/10 py-3 space-y-1 bg-primary/95 backdrop-blur-md shadow-2xl max-h-[calc(100vh-var(--navbar-height))] overflow-y-auto overscroll-contain"
        >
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
                      ? "bg-accent text-accent-foreground font-semibold"
                      : "text-primary-foreground/70 hover:bg-white/8 hover:text-accent"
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
              <div className="pt-3 border-t border-white/10 mt-3 space-y-2 sm:hidden">
                <button
                  type="button"
                  onClick={() => { openAuthModal({ mode: 'sign-in' }); setMobileMenuOpen(false); }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg border border-primary-foreground/25 text-primary-foreground/80 hover:bg-white/8 font-medium transition-colors"
                >
                  <User className="w-4 h-4" />
                  Sign in
                </button>
                <button
                  type="button"
                  onClick={() => { openAuthModal({ mode: 'sign-up' }); setMobileMenuOpen(false); }}
                  className="w-full px-4 py-3 rounded-lg bg-accent text-accent-foreground hover:opacity-90 font-medium transition-all shadow-sm"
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
      </motion.div>
    </header>
  );
}

export function Header() {
  return <HeaderContent />;
}
