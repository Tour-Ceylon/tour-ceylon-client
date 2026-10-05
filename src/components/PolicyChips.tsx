"use client";

import { ShieldCheck, Clock, Coffee, Car } from "lucide-react";

const policies = [
  { icon: ShieldCheck, label: "Free cancellation", color: "text-green-700 bg-green-50" },
  { icon: Clock, label: "Pay later", color: "text-blue-700 bg-blue-50" },
  { icon: Coffee, label: "Breakfast included", color: "text-amber-700 bg-amber-50" },
  { icon: Car, label: "Pickup included", color: "text-purple-700 bg-purple-50" },
];

export function PolicyChips({ items = ["Free cancellation", "Pay later"] }: { items?: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {policies
        .filter((p) => items.includes(p.label))
        .map((p) => (
          <span
            key={p.label}
            className={`inline-flex max-w-full items-center gap-1.5 px-2.5 py-1 rounded-full break-words ${p.color}`}
            style={{ fontSize: "0.75rem" }}
          >
            <p.icon className="w-3.5 h-3.5 shrink-0" />
            {p.label}
          </span>
        ))}
    </div>
  );
}
