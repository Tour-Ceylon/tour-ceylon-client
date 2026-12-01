"use client";

import Image from "next/image";
import { Settings, UserRound } from "lucide-react";
import { motion } from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";
import { useClerk } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import { AccountBookings } from "@/components/account/AccountBookings";
import { MyRequests } from "@/components/account/MyRequests";
import { AccountWishlist } from "@/components/account/AccountWishlist";
import { AccountPageSkeleton } from "@/components/account/AccountPageSkeleton";
import { useRequireSignedIn } from "@/hooks/useRequireSignedIn";

const ACCOUNT_PATH = "/account";

/**
 * "My Account" — profile summary, booking history and wishlist for the
 * signed-in traveller.
 *
 * The page is gated client-side rather than relying on middleware: the Clerk
 * middleware matcher treats /api/v1/* as public and needs CLERK_SECRET_KEY to
 * gate anything server-side, which is absent in local dev — so a server-only
 * guard would silently pass. The two data sections fetch independently so a
 * slow or failing wishlist never blocks bookings from rendering.
 */
export function AccountPage() {
  const { user, isLoaded, isSignedIn } = useRequireSignedIn(ACCOUNT_PATH);
  const { openUserProfile } = useClerk();
  const reduced = useHydratedReducedMotion();

  // Clerk still resolving — hold the layout rather than flashing a redirect.
  if (!isLoaded) return <AccountPageSkeleton />;

  if (!isSignedIn) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-24 text-center">
        <p className="text-muted-foreground">Taking you to sign in…</p>
      </main>
    );
  }

  const displayName =
    user?.fullName ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    user?.username ||
    "Traveller";
  const email = user?.primaryEmailAddress?.emailAddress ?? null;

  const entrance = reduced
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      {/* ── Profile summary ── */}
      {/* Navy band with a gold hairline: the same pairing the site uses for
          its section headers, so this reads as the page's masthead rather than
          a generic white profile widget. */}
      <motion.header
        {...entrance}
        className="relative overflow-hidden rounded-3xl bg-primary p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7 shadow-xl"
      >
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-[color:var(--gold)]/60"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 size-56 rounded-full bg-[color:var(--gold)]/10 blur-2xl"
        />

        <div className="relative size-20 rounded-full overflow-hidden bg-[color:var(--navy-medium)] shrink-0 ring-2 ring-[color:var(--gold)]/40">
          {user?.imageUrl ? (
            <Image
              src={user.imageUrl}
              alt={displayName}
              fill
              sizes="80px"
              className="object-cover"
              unoptimized
            />
          ) : (
            <span className="absolute inset-0 flex items-center justify-center text-[color:var(--cream)]/60">
              <UserRound className="size-9" />
            </span>
          )}
        </div>

        <div className="relative flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-[color:var(--gold)]">
            My account
          </p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-primary-foreground mt-1.5 truncate">
            {displayName}
          </h1>
          {email && (
            <p className="text-sm text-[color:var(--cream)]/70 mt-1.5 truncate">
              {email}
            </p>
          )}
        </div>

        {/* Clerk already owns name / email / password / connected accounts —
            open its UserProfile modal instead of rebuilding that surface. */}
        <Button
          variant="outline"
          onClick={() => openUserProfile()}
          className="relative shrink-0 self-start sm:self-auto bg-transparent border-[color:var(--gold)]/50 text-[color:var(--cream)] hover:bg-[color:var(--gold)]/15 hover:text-[color:var(--cream)] hover:border-[color:var(--gold)]"
        >
          <Settings className="size-4" />
          Manage account
        </Button>
      </motion.header>

      {/* ── Requests (inquiries and transfers, FLOW-2 / FLOW-6) ── */}
      {email && (
        <motion.div
          {...entrance}
          transition={{ ...entrance.transition, delay: reduced ? 0 : 0.06 }}
          className="mt-12"
        >
          <MyRequests email={email} />
        </motion.div>
      )}

      {/* ── Bookings ── */}
      <motion.div
        {...entrance}
        transition={{ ...entrance.transition, delay: reduced ? 0 : 0.08 }}
        className="mt-12"
      >
        <AccountBookings />
      </motion.div>

      {/* Hairline rule rather than <Separator>: a faint navy line fading to
          nothing, which is how the site's long pages break sections. */}
      <div
        aria-hidden
        className="my-14 h-px bg-gradient-to-r from-primary/15 via-primary/10 to-transparent"
      />

      {/* ── Wishlist ── */}
      <motion.div
        {...entrance}
        transition={{ ...entrance.transition, delay: reduced ? 0 : 0.12 }}
      >
        <AccountWishlist />
      </motion.div>
    </main>
  );
}
