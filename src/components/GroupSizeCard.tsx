"use client";

import { Users } from "lucide-react";

interface GroupSizeCardProps {
  groupSize: number;
}

export function GroupSizeCard({ groupSize }: GroupSizeCardProps) {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-muted/40 p-4">
      <p
        className="flex items-center gap-2 text-foreground min-w-0 break-words"
        style={{ fontSize: "0.875rem", fontWeight: 600 }}
      >
        <Users className="h-4 w-4 shrink-0 text-primary" />
        Group size
      </p>
      <p
        className="mt-2 text-foreground/80"
        style={{ fontSize: "0.875rem", lineHeight: 1.7 }}
      >
        Up to {groupSize} {groupSize === 1 ? "person" : "people"}
      </p>
    </div>
  );
}
