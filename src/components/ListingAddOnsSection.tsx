"use client";

import { Puzzle, BedDouble } from "lucide-react";
import type { ListingAddOnResponse } from "@/lib/api/types";

interface ListingAddOnsSectionProps {
  generalAddOns: ListingAddOnResponse[];
  roomAddOns: Array<{
    roomId: string;
    roomName: string;
    addOns: ListingAddOnResponse[];
  }>;
}

function formatAddOnPrice(addOn: ListingAddOnResponse): string {
  if (addOn.base_currency === "USD") {
    return `$${addOn.price}`;
  }

  return `${addOn.base_currency} ${addOn.price}`;
}

function AddOnCard({
  addOn,
  label,
}: {
  addOn: ListingAddOnResponse;
  label?: string;
}) {
  return (
    <div className="rounded-[var(--radius-card)] border border-border bg-white p-4">
      <div className="flex items-start justify-between gap-3 min-w-0">
        <div className="min-w-0">
          {label && (
            <span
              className="inline-flex rounded-full bg-muted px-2.5 py-1 text-muted-foreground"
              style={{ fontSize: "0.6875rem", fontWeight: 500 }}
            >
              {label}
            </span>
          )}
          <p className={label ? "mt-2 break-words" : "break-words"} style={{ fontSize: "0.9375rem", fontWeight: 500 }}>
            {addOn.name}
          </p>
          {addOn.description && (
            <p
              className="mt-1 text-muted-foreground break-words"
              style={{ fontSize: "0.8125rem", lineHeight: 1.6 }}
            >
              {addOn.description}
            </p>
          )}
        </div>
        <p className="text-primary shrink-0" style={{ fontSize: "0.9375rem", fontWeight: 600 }}>
          {formatAddOnPrice(addOn)}
        </p>
      </div>
    </div>
  );
}

export function ListingAddOnsSection({
  generalAddOns,
  roomAddOns,
}: ListingAddOnsSectionProps) {
  return (
    <div className="bg-white rounded-[var(--radius-card)] border border-border p-6">
      <div className="flex items-center gap-2 mb-4 min-w-0">
        <Puzzle className="w-5 h-5 shrink-0 text-primary" />
        <h2 style={{ fontSize: "1.125rem", fontWeight: 500 }}>Add-ons</h2>
      </div>

      {generalAddOns.length > 0 && (
        <div>
          <p
            className="text-muted-foreground mb-3"
            style={{ fontSize: "0.8125rem", fontWeight: 500 }}
          >
            Available extras
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {generalAddOns.map((addOn) => (
              <AddOnCard key={addOn.id} addOn={addOn} label="Listing add-on" />
            ))}
          </div>
        </div>
      )}

      {roomAddOns.length > 0 && (
        <div className={generalAddOns.length > 0 ? "mt-6" : ""}>
          <p
            className="text-muted-foreground mb-3"
            style={{ fontSize: "0.8125rem", fontWeight: 500 }}
          >
            Room add-ons
          </p>
          <div className="space-y-4">
            {roomAddOns.map((group) => (
              <div key={group.roomId} className="rounded-xl bg-muted/40 p-4">
                <p
                  className="flex items-center gap-2 mb-3 min-w-0 break-words"
                  style={{ fontSize: "0.875rem", fontWeight: 500 }}
                >
                  <BedDouble className="w-4 h-4 shrink-0 text-primary" />
                  {group.roomName}
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {group.addOns.map((addOn) => (
                    <AddOnCard key={addOn.id} addOn={addOn} label="Room add-on" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
