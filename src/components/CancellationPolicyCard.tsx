"use client";

import { ShieldCheck } from "lucide-react";

interface CancellationPolicyCardProps {
  policy: string;
}

export function CancellationPolicyCard({
  policy,
}: CancellationPolicyCardProps) {
  return (
    <div className="rounded-[var(--radius-card)] border border-primary/15 bg-primary/5 p-4">
      <p
        className="flex items-center gap-2 text-primary min-w-0 break-words"
        style={{ fontSize: "0.875rem", fontWeight: 600 }}
      >
        <ShieldCheck className="h-4 w-4 shrink-0" />
        Cancellation policy
      </p>
      <p
        className="mt-2 text-foreground/80 break-words"
        style={{ fontSize: "0.875rem", lineHeight: 1.7 }}
      >
        {policy}
      </p>
    </div>
  );
}
