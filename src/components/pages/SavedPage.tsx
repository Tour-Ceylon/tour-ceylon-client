"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { motion } from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";

import { AccountWishlist } from "@/components/account/AccountWishlist";
import { useRequireSignedIn } from "@/hooks/useRequireSignedIn";
import { AccountPageSkeleton } from "@/components/account/AccountPageSkeleton";

/**
 * /saved — the header's "Saved" destination.
 *
 * A dedicated route rather than an /account#saved anchor: AccountPage is a
 * single scrolling page with no tabs, and both of its sections load
 * asynchronously, so an anchor would scroll to a target that then moves as the
 * content settles. Here the wishlist IS the page, so there is nothing to scroll
 * to and no timing to get wrong. /account still renders the same component, so
 * there is one implementation of the section, not two.
 */
export function SavedPage() {
  const { isLoaded, isSignedIn } = useRequireSignedIn("/saved");
  const reduced = useHydratedReducedMotion();

  if (!isLoaded) return <AccountPageSkeleton />;

  if (!isSignedIn) {
    return (
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-24 text-center">
        <p className="text-muted-foreground">Taking you to sign in…</p>
      </main>
    );
  }

  const entrance = reduced
    ? { initial: { opacity: 1, y: 0 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0 } }
    : {
        initial: { opacity: 0, y: 12 },
        animate: { opacity: 1, y: 0 },
        transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <motion.div {...entrance}>
        <Link
          href="/account"
          className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-primary transition-colors no-underline mb-6"
        >
          <ChevronLeft className="size-3.5" />
          My account
        </Link>

        <AccountWishlist />
      </motion.div>
    </main>
  );
}
