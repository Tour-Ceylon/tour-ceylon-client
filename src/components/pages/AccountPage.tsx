"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Settings, UserRound } from "lucide-react";
import { motion, useReducedMotion } from "framer-motion";
import { useClerk, useUser } from "@clerk/nextjs";

import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { AccountBookings } from "@/components/account/AccountBookings";
import { AccountWishlist } from "@/components/account/AccountWishlist";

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
  const { user, isLoaded, isSignedIn } = useUser();
  const { openUserProfile } = useClerk();
  const router = useRouter();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.replace(
        `/sign-in?redirectTo=${encodeURIComponent(ACCOUNT_PATH)}`
      );
    }
  }, [isLoaded, isSignedIn, router]);

  // Clerk still resolving — hold the layout rather than flashing a redirect.
  if (!isLoaded) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-12">
        <div className="animate-pulse space-y-4">
          <div className="h-28 bg-muted rounded-3xl" />
          <div className="h-8 w-48 bg-muted rounded-lg" />
          <div className="h-40 bg-muted rounded-2xl" />
        </div>
      </main>
    );
  }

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
      <motion.header
        {...entrance}
        className="bg-card rounded-3xl border border-border p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7"
      >
        <div className="relative size-20 rounded-full overflow-hidden bg-muted shrink-0 ring-2 ring-primary/15">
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
            <span className="absolute inset-0 flex items-center justify-center text-muted-foreground">
              <UserRound className="size-9" />
            </span>
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground opacity-70">
            My account
          </p>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground mt-1 truncate">
            {displayName}
          </h1>
          {email && (
            <p className="text-sm text-muted-foreground mt-1 truncate">{email}</p>
          )}
        </div>

        {/* Clerk already owns name / email / password / connected accounts —
            open its UserProfile modal instead of rebuilding that surface. */}
        <Button
          variant="outline"
          onClick={() => openUserProfile()}
          className="shrink-0 self-start sm:self-auto"
        >
          <Settings className="size-4" />
          Manage account
        </Button>
      </motion.header>

      {/* ── Bookings ── */}
      <motion.div
        {...entrance}
        transition={{ ...entrance.transition, delay: reduced ? 0 : 0.08 }}
        className="mt-12"
      >
        <AccountBookings />
      </motion.div>

      <Separator className="my-12" />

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
