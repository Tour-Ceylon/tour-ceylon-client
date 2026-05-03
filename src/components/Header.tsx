"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Heart, ShoppingCart, Globe, DollarSign, User, Compass, LogOut,
} from "lucide-react";
import { useTrip } from "@/context/TripContext";
import { useUser, UserButton, useClerk } from '@clerk/nextjs';
import { useAuthModal } from "@/components/auth/AuthModalProvider";

const navItems = [
  // { label: "Plan a Trip", path: "/" },
  { label: "Packages", path: "/packages" },
  { label: "Stays", path: "/browse?tab=stays" },
  { label: "Experiences", path: "/browse?tab=experiences" },
  { label: "Safaris", path: "/browse?tab=safaris" },
  { label: "Transport", path: "/browse?tab=transport" },
  // { label: "Guides", path: "/browse?tab=guides" }, hide guides for now since we don't have any listings
];

function HeaderContent() {
  const { shortlist, cart } = useTrip();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isSignedIn, isLoaded } = useUser();
  const clerk = useClerk();
  const { openAuthModal } = useAuthModal();
  const activeTab = searchParams.get("tab");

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
    <header className="sticky top-0 z-50 bg-white border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 no-underline shrink-0">
            <Compass className="w-7 h-7 text-primary" />
            <span className="text-primary" style={{ fontSize: "1.25rem", fontWeight: 600 }}>
              Travel Ready Tours
            </span>
          </Link>

          <div className="flex items-center justify-end gap-1.5 flex-wrap">
            <button className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-muted text-foreground/70 shrink-0" style={{ fontSize: "0.75rem" }}>
              <Globe className="w-4 h-4" /> EN
            </button>
            <button className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-muted text-foreground/70 shrink-0" style={{ fontSize: "0.75rem" }}>
              <DollarSign className="w-4 h-4" /> USD
            </button>

            <Link href="/browse" className="relative p-2 rounded-lg hover:bg-muted text-foreground/70 no-underline shrink-0">
              <Heart className="w-5 h-5" />
              {shortlist.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-primary text-primary-foreground rounded-full flex items-center justify-center" style={{ fontSize: "0.625rem" }}>
                  {shortlist.length}
                </span>
              )}
            </Link>

            <Link href="/cart" className="relative p-2 rounded-lg hover:bg-muted text-foreground/70 no-underline shrink-0">
              <ShoppingCart className="w-5 h-5" />
              {cart.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-primary text-primary-foreground rounded-full flex items-center justify-center" style={{ fontSize: "0.625rem" }}>
                  {cart.length}
                </span>
              )}
            </Link>

            {isLoaded && !isSignedIn && (
              <div className="flex items-center gap-2 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={() => openAuthModal({ mode: "sign-in" })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-foreground/70 no-underline transition-colors whitespace-nowrap"
                  style={{ fontSize: "0.75rem" }}
                >
                  <User className="w-4 h-4" /> Sign in
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal({ mode: "sign-up" })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 no-underline transition-colors whitespace-nowrap"
                  style={{ fontSize: "0.75rem" }}
                >
                  Sign up
                </button>
              </div>
            )}
            {isLoaded && isSignedIn && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-foreground/70 transition-colors whitespace-nowrap"
                  style={{ fontSize: "0.75rem" }}
                  title="Sign out for testing"
                >
                  <LogOut className="w-4 h-4" /> Sign out
                </button>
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
          </div>
        </div>

        <div className="border-t border-border mt-3 pt-3">
          <nav className="flex items-center gap-1 overflow-x-auto pb-1">
            {navItems.map((item) => (
              <Link
                key={item.label}
                href={item.path}
                className={`px-3 py-2 rounded-lg no-underline transition-colors whitespace-nowrap shrink-0 ${
                  isItemActive(item.path)
                    ? "bg-secondary text-secondary-foreground"
                    : "text-foreground/70 hover:bg-muted"
                }`}
                style={{ fontSize: "0.875rem" }}
              >
                {item.label}
              </Link>
            ))}

            {!isLoaded && (
              <div
                className="ml-auto text-muted-foreground shrink-0"
                style={{ fontSize: "0.75rem" }}
              >
                Loading profile...
              </div>
            )}

            {isLoaded && !isSignedIn && (
              <div className="ml-auto flex items-center gap-2 shrink-0 md:hidden">
                <button
                  type="button"
                  onClick={() => openAuthModal({ mode: "sign-in" })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border hover:bg-muted text-foreground/70 no-underline transition-colors whitespace-nowrap"
                  style={{ fontSize: "0.75rem" }}
                >
                  <User className="w-4 h-4" /> Sign in
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal({ mode: "sign-up" })}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 no-underline transition-colors whitespace-nowrap"
                  style={{ fontSize: "0.75rem" }}
                >
                  Sign up
                </button>
              </div>
            )}

            {isLoaded && isSignedIn && (
              <div className="ml-auto shrink-0 md:hidden">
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
          </nav>
        </div>
      </div>
    </header>
  );
}

export function Header() {
  return <HeaderContent />;
}

