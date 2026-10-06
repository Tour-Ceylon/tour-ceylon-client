"use client";

/* A Client Component on purpose: it passes `icon` to EmptyState, and a
   lucide icon is a forwardRef object, which React cannot serialise across
   the Server -> Client boundary. See the note on StateCard. */
import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/states";

/** 404. Uses the shared empty panel so a missing page looks like the rest. */
export default function NotFound() {
  return (
    <div className="min-h-screen bg-background flex items-center">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 w-full">
        <EmptyState
          icon={Compass}
          title="We can't find that page"
          description="The link may be out of date, or the page may have moved."
          actions={
            <Button
              asChild
              className="rounded-2xl h-14 px-10 font-black uppercase tracking-widest shadow-xl shadow-primary/20"
            >
              <Link href="/">Back to home</Link>
            </Button>
          }
        />
      </div>
    </div>
  );
}
