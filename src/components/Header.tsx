"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Heart, User, LogOut, Briefcase,
  Home, Navigation, Star, Car, X, Menu, Package, Luggage
} from "lucide-react";
import { useUser, UserButton, useClerk } from '@clerk/nextjs';
import { useAuthModal } from "@/components/auth/AuthModalProvider";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useTrip } from "@/context/TripContext";
import { cn } from "@/components/ui/utils";
import { Button } from "@/components/ui/button";

const navItems = [
  { label: "Packages", path: "/packages", icon: Package },
  { label: "Stays", path: "/browse?tab=stays", icon: Home },
  { label: "Safari", path: "/browse?tab=safaris", icon: Navigation },
  { label: "Experiences", path: "/browse?tab=experiences", icon: Star },
  { label: "Transport", path: "/browse?tab=transport", icon: Car },
];

/** scrollY past which the home page's transparent header turns solid. */
const SOLID_SCROLL_THRESHOLD = 80;

/** Below this scrollY the header always shows, regardless of direction. */
const ALWAYS_SHOW_SCROLL_Y = 80;

/** Scroll deltas smaller than this are noise — ignored so a shaky trackpad or
 *  a sub-pixel scroll-anchoring correction can't flicker the header. */
const HIDE_IGNORE_PX = 8;

/**
 * --header-offset: the header's height when it is visible, 0 when it is
 * hidden — read by every sticky element that pins flush under the header
 * (detail-page sub-navs, booking sidebars, the homepage's pinned panes; see
 * --navbar-pinned-top in globals.css, which now aliases this instead of a
 * flat --header-h) so they slide up and close the gap exactly when the
 * header does, from the same scroll handler that moves the header itself.
 */
function setHeaderOffsetVar(isHidden: boolean) {
  document.documentElement.style.setProperty(
    "--header-offset",
    isHidden ? "0px" : "var(--header-h)"
  );
}

function HeaderContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { isSignedIn, isLoaded } = useUser();
  const { openAuthModal } = useAuthModal();
  const clerk = useClerk();
  const router = useRouter();
  const activeTab = searchParams.get("tab");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  /* `isHydrated` flips true only after TripContext's own mount effect has
     restored the cart from localStorage (see TripContext.tsx) — reading
     cart.length before that would render "0" on the server and the
     client's first pass, then jump once localStorage loads, which is a
     hydration mismatch. Gating on isHydrated keeps server and first-paint
     client output identical; the badge appears a tick later, post-mount. */
  const { cart, isHydrated } = useTrip();
  const cartCount = isHydrated ? cart.length : 0;
  const cartBadgeLabel = cartCount > 9 ? "9+" : String(cartCount);

  /* Only the home page gets the transparent-over-hero treatment; every other
     page is solid navy from the very first paint (no flash, no transition to
     watch for) — see the .site-header--* classes in globals.css. */
  const isHome = pathname === "/";

  const [scrolledPastThreshold, setScrolledPastThreshold] = useState(false);

  /* Hide-on-scroll-down / show-on-scroll-up. */
  const [hidden, setHidden] = useState(false);

  /* Keyboard users: a Tab press can land focus inside the header even while
     it is (visually) slid away, since the transform that hides it does not
     remove its children from the tab order. onFocus/onBlur here are React's
     delegated focusin/focusout, which DO bubble, so one pair of handlers on
     the <header> covers every link and button inside it. The relatedTarget
     check on blur is what tells "focus moved to another control inside this
     header" (stay forced-open) apart from "focus left the header entirely"
     (let scrolling decide again). */
  const [focusWithin, setFocusWithin] = useState(false);
  const handleHeaderBlur = (event: React.FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocusWithin(false);
    }
  };

  const reducedMotion = Boolean(useReducedMotion());

  useEffect(() => {
    /* Forced open: the mobile menu is open, focus is inside the header, or
       the user has asked for reduced motion — in which case the header
       simply never slides away rather than only skipping the animation. None
       of these need a scroll listener: there is nothing left to decide. */
    const forceVisible = mobileMenuOpen || focusWithin || reducedMotion;

    if (forceVisible) {
      setHidden(false);
      setHeaderOffsetVar(false);
      if (isHome) {
        setScrolledPastThreshold(window.scrollY > SOLID_SCROLL_THRESHOLD);
      }
      return;
    }

    let rafId = 0;
    let ticking = false;
    /* The scrollY the hide/show decision was last anchored to — NOT updated
       on every frame, only when a decision is made. That is what lets small
       same-direction movements accumulate past HIDE_IGNORE_PX instead of
       each one individually resetting the comparison back to 0. */
    let anchorY = window.scrollY;

    const decide = () => {
      ticking = false;
      const y = window.scrollY;

      if (isHome) {
        setScrolledPastThreshold(y > SOLID_SCROLL_THRESHOLD);
      }

      if (y < ALWAYS_SHOW_SCROLL_Y) {
        anchorY = y;
        setHidden(false);
        setHeaderOffsetVar(false);
        return;
      }

      const delta = y - anchorY;
      if (Math.abs(delta) < HIDE_IGNORE_PX) return;

      anchorY = y;
      const goingDown = delta > 0;
      setHidden(goingDown);
      setHeaderOffsetVar(goingDown);
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      rafId = requestAnimationFrame(decide);
    };

    /* Adopts the current scroll position immediately — a page can load
       already scrolled (restoration, a hash link, a back-navigation), and
       SiteShell persists across client-side navigations rather than
       remounting Header, so without this a header left hidden on the page
       you navigated FROM would stay hidden on the page you land on, even
       though that page's own scroll position says it should be showing.
       Next.js can apply its own navigation scroll reset in a commit that
       lands just after this one, so a second read on the following frame is
       what lets the later, correct position win. */
    decide();
    const resyncFrame = requestAnimationFrame(decide);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(resyncFrame);
    };
    /* `pathname`, not just `isHome`: two non-home routes both leave isHome
       false, but each is a fresh page whose scroll position the effect must
       re-adopt — see the comment above. */
  }, [mobileMenuOpen, focusWithin, reducedMotion, isHome, pathname]);

  /* Solid whenever we're not on the home page, once scrolled past the
     threshold on the home page, OR whenever the mobile menu is open — a
     transparent panel over the hero is unreadable once it is full of nav
     links and buttons of its own. */
  const isSolid = !isHome || scrolledPastThreshold || mobileMenuOpen;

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
      className={cn(
        "site-header",
        isHome && "site-header--fixed",
        isSolid ? "site-header--solid" : "site-header--transparent",
        hidden && "site-header--hidden"
      )}
      style={{ height: "var(--header-h)" }}
      onFocus={() => setFocusWithin(true)}
      onBlur={handleHeaderBlur}
    >
      <div className="site-header-grid mx-auto h-full max-w-7xl px-4 sm:px-6">
        {/* Logo — left */}
        <Link href="/" className="flex items-center no-underline shrink-0 group">
          <Image
            src="/images/trt-logo.webp"
            alt="Travel Ready Tours"
            width={1196}
            height={778}
            priority
            className="h-11 lg:h-[52px] w-auto object-contain transition-transform group-hover:scale-105"
          />
        </Link>

        {/* Nav links — centre, desktop only (below lg they live in the mobile
            slide-down panel instead, unchanged). */}
        <nav
          className="hidden h-full lg:flex items-center justify-center gap-0.5"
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
        </nav>

        {/* Saved / notifications / auth — right */}
        <div className="flex items-center gap-1 shrink-0">
          {/* Trip cart — the shared TripContext cart, served by /cart. */}
          <Link
            href="/cart"
            id="cart-link"
            className="nav-util-btn relative hidden sm:flex items-center gap-1.5 no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--navy-dark)]"
            aria-label={`Trip cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
          >
            <Briefcase className="w-4 h-4" />
            <span className="hidden lg:inline">Trip</span>
            {cartCount > 0 && (
              <span
                className="nav-badge"
                style={{ background: "var(--gold)", color: "var(--navy-dark)" }}
              >
                {cartBadgeLabel}
              </span>
            )}
          </Link>

          {/* Saved — the signed-in user's wishlist, served by /saved.
              No badge: the count would have to come from the wishlist API on
              every page, and it is a different dataset from the local
              shortlist this button used to open. */}
          <Link
            href="/saved"
            id="saved-link"
            className="nav-util-btn relative hidden sm:flex items-center gap-1.5 no-underline"
            aria-label="Saved items"
          >
            <Heart className="w-4 h-4" />
            <span className="hidden lg:inline">Saved</span>
          </Link>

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

          {/* Auth */}
          <div className="flex items-center gap-1.5 ml-2">
            {!isLoaded && (
              <div className="w-20 h-8 bg-muted animate-pulse rounded"></div>
            )}

            {isLoaded && !isSignedIn && (
              <div className="hidden sm:flex items-center gap-1.5">
                <Button
                  type="button"
                  id="sign-in-btn"
                  variant="secondary"
                  surface="dark"
                  size="sm"
                  onClick={() => openAuthModal({ mode: 'sign-in' })}
                >
                  Sign in
                </Button>
                <Button
                  type="button"
                  id="sign-up-btn"
                  variant="primary"
                  surface="dark"
                  size="sm"
                  onClick={() => openAuthModal({ mode: 'sign-up' })}
                >
                  Sign up
                </Button>
              </div>
            )}

            {/* No per-surface `appearance` on the UserButton below, on
                purpose: the popover, its menu items and the avatar are all
                styled by the single config on <ClerkProvider>
                (src/lib/auth/clerkAppearance.ts). A local appearance prop
                would override it and let the two drift apart. Only the
                avatar size, which is specific to this header, stays local. */}
            {isLoaded && isSignedIn && (
              <UserButton
                appearance={{ elements: { userButtonAvatarBox: "w-9 h-9" } }}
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
      </div>

      {/* ── Mobile slide-down menu ── */}
      {mobileMenuOpen && (
        <div
          id="mobile-nav-panel"
          className="lg:hidden absolute top-full inset-x-0 z-50 border-t border-white/10 py-3 space-y-1 bg-primary/95 backdrop-blur-md shadow-2xl max-h-[calc(100vh-var(--header-h))] overflow-y-auto overscroll-contain"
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

            {/* Mobile Trip cart */}
            <Link
              href="/cart"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-4 py-3 rounded-lg no-underline text-muted-foreground hover:bg-primary/8 hover:text-primary transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--gold)]"
              aria-label={`Trip cart, ${cartCount} item${cartCount === 1 ? "" : "s"}`}
            >
              <Briefcase className="w-5 h-5" />
              <span className="font-medium">Trip</span>
              {cartCount > 0 && (
                <span
                  className="ml-auto w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold"
                  style={{ background: "var(--gold)", color: "var(--navy-dark)" }}
                >
                  {cartBadgeLabel}
                </span>
              )}
            </Link>

            {/* Mobile Saved */}
            <Link
              href="/saved"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-4 py-3 rounded-lg no-underline text-muted-foreground hover:bg-primary/8 hover:text-primary transition-all"
            >
              <Heart className="w-5 h-5" />
              <span className="font-medium">Saved</span>
            </Link>

            {/* Mobile Auth */}
            {isLoaded && !isSignedIn && (
              <div className="pt-3 border-t border-white/10 mt-3 space-y-2 sm:hidden">
                <Button
                  type="button"
                  variant="secondary"
                  surface="dark"
                  className="w-full"
                  onClick={() => { openAuthModal({ mode: 'sign-in' }); setMobileMenuOpen(false); }}
                >
                  <User className="w-4 h-4" />
                  Sign in
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  surface="dark"
                  className="w-full"
                  onClick={() => { openAuthModal({ mode: 'sign-up' }); setMobileMenuOpen(false); }}
                >
                  Sign up
                </Button>
              </div>
            )}

            {isLoaded && isSignedIn && (
              <div className="pt-3 border-t border-[rgba(10,25,47,0.08)] mt-3 sm:hidden">
                <Button
                  variant="secondary"
                  surface="dark"
                  className="w-full"
                  onClick={handleSignOut}
                >
                  <LogOut className="w-4 h-4" />
                  Sign out
                </Button>
              </div>
            )}

          </div>
        </div>
      )}
    </header>
  );
}

export function Header() {
  return <HeaderContent />;
}
