"use client";

import { Puzzle, BedDouble, Check, Minus, Plus } from "lucide-react";
import type { ListingAddOnResponse } from "@/lib/api/types";
import { formatCurrency } from "@/lib/mappers/listings";
import { cn } from "@/components/ui/utils";

export interface SelectedAddOn {
  id: string;
  name: string;
  price: number;
  quantity: number;
}

interface ListingAddOnsSectionProps {
  generalAddOns: ListingAddOnResponse[];
  roomAddOns: Array<{
    roomId: string;
    roomName: string;
    addOns: ListingAddOnResponse[];
  }>;
  selectedAddOns?: SelectedAddOn[];
  onChange?: (next: SelectedAddOn[]) => void;
}

function formatAddOnPrice(addOn: ListingAddOnResponse): string {
  return formatCurrency(addOn.price, addOn.base_currency);
}

function AddOnCard({
  addOn,
  label,
  interactive,
  selectedQty,
  onToggle,
  onQuantityChange,
}: {
  addOn: ListingAddOnResponse;
  label?: string;
  interactive: boolean;
  selectedQty: number;
  onToggle: () => void;
  onQuantityChange: (nextQty: number) => void;
}) {
  const isSelected = selectedQty > 0;

  if (!interactive) {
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

  return (
    <div
      className={cn(
        "rounded-[var(--radius-card)] border p-4 transition-all",
        isSelected
          ? "border-primary bg-primary/[0.03] shadow-sm"
          : "border-border bg-white hover:border-primary/40"
      )}
    >
      <div className="flex items-start justify-between gap-3 min-w-0">
        <button
          type="button"
          onClick={onToggle}
          className="flex items-start gap-3 text-left min-w-0 flex-1 cursor-pointer"
        >
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors",
              isSelected
                ? "bg-primary border-primary text-primary-foreground"
                : "border-border bg-card text-transparent"
            )}
          >
            <Check className="w-3.5 h-3.5 stroke-[3px]" />
          </span>
          <div className="min-w-0">
            {label && (
              <span
                className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-muted-foreground"
                style={{ fontSize: "0.6875rem", fontWeight: 500 }}
              >
                {label}
              </span>
            )}
            <p
              className={label ? "mt-1.5 break-words text-foreground" : "break-words text-foreground"}
              style={{ fontSize: "0.9375rem", fontWeight: 600 }}
            >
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
        </button>

        <div className="text-right shrink-0">
          <p className="text-primary" style={{ fontSize: "0.9375rem", fontWeight: 700 }}>
            {formatAddOnPrice(addOn)}
          </p>
          {isSelected && selectedQty > 1 && (
            <p className="text-[11px] font-semibold text-muted-foreground mt-0.5">
              {formatCurrency(addOn.price * selectedQty, addOn.base_currency)} total
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 pt-3 border-t border-border/60 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggle}
          className={cn(
            "text-xs font-semibold transition-colors cursor-pointer",
            isSelected ? "text-primary hover:text-destructive" : "text-primary hover:underline"
          )}
        >
          {isSelected ? "Added · Remove" : "+ Add to booking"}
        </button>

        {isSelected && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onQuantityChange(selectedQty - 1)}
              aria-label={`Decrease quantity for ${addOn.name}`}
              className="w-7 h-7 rounded-md bg-card border border-border text-foreground/80 hover:bg-muted flex items-center justify-center transition-colors cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-extrabold text-primary min-w-[24px] text-center">
              {selectedQty}
            </span>
            <button
              type="button"
              onClick={() => onQuantityChange(Math.min(20, selectedQty + 1))}
              aria-label={`Increase quantity for ${addOn.name}`}
              className="w-7 h-7 rounded-md bg-card border border-border text-foreground/80 hover:bg-muted flex items-center justify-center transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export function ListingAddOnsSection({
  generalAddOns,
  roomAddOns,
  selectedAddOns,
  onChange,
}: ListingAddOnsSectionProps) {
  const interactive = Array.isArray(selectedAddOns) && typeof onChange === "function";

  const selectedMap = new Map<string, SelectedAddOn>(
    (selectedAddOns ?? []).map((item) => [item.id, item])
  );

  const handleToggle = (addOn: ListingAddOnResponse) => {
    if (!onChange || !selectedAddOns) return;
    if (selectedMap.has(addOn.id)) {
      onChange(selectedAddOns.filter((item) => item.id !== addOn.id));
    } else {
      onChange([
        ...selectedAddOns,
        {
          id: addOn.id,
          name: addOn.name,
          price: Number(addOn.price) || 0,
          quantity: 1,
        },
      ]);
    }
  };

  const handleQuantityChange = (addOn: ListingAddOnResponse, nextQty: number) => {
    if (!onChange || !selectedAddOns) return;
    if (nextQty <= 0) {
      onChange(selectedAddOns.filter((item) => item.id !== addOn.id));
      return;
    }
    const clamped = Math.min(20, Math.floor(nextQty));
    if (selectedMap.has(addOn.id)) {
      onChange(
        selectedAddOns.map((item) =>
          item.id === addOn.id ? { ...item, quantity: clamped } : item
        )
      );
    } else {
      onChange([
        ...selectedAddOns,
        {
          id: addOn.id,
          name: addOn.name,
          price: Number(addOn.price) || 0,
          quantity: clamped,
        },
      ]);
    }
  };

  const firstCurrency =
    generalAddOns[0]?.base_currency ??
    roomAddOns[0]?.addOns[0]?.base_currency ??
    "LKR";
  const selectedTotal = (selectedAddOns ?? []).reduce(
    (sum, item) => sum + Number(item.price || 0) * Math.max(1, Number(item.quantity || 1)),
    0
  );

  return (
    <div className="bg-card rounded-[var(--radius-card)] border border-border p-6 md:p-8 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Puzzle className="w-5 h-5 shrink-0 text-primary" />
          <h2 className="text-xl font-bold text-foreground">Optional Add-ons</h2>
        </div>
        {interactive && (selectedAddOns?.length ?? 0) > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 text-primary px-3 py-1 text-xs font-bold">
            {selectedAddOns!.length} selected · +{formatCurrency(selectedTotal, firstCurrency)}
          </span>
        )}
      </div>

      {generalAddOns.length > 0 && (
        <div>
          <p
            className="text-muted-foreground mb-3"
            style={{ fontSize: "0.8125rem", fontWeight: 500 }}
          >
            {interactive ? "Select extras to include in your booking" : "Available extras"}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {generalAddOns.map((addOn) => (
              <AddOnCard
                key={addOn.id}
                addOn={addOn}
                label="Add-on"
                interactive={interactive}
                selectedQty={selectedMap.get(addOn.id)?.quantity ?? 0}
                onToggle={() => handleToggle(addOn)}
                onQuantityChange={(qty) => handleQuantityChange(addOn, qty)}
              />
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
                    <AddOnCard
                      key={addOn.id}
                      addOn={addOn}
                      label="Room add-on"
                      interactive={interactive}
                      selectedQty={selectedMap.get(addOn.id)?.quantity ?? 0}
                      onToggle={() => handleToggle(addOn)}
                      onQuantityChange={(qty) => handleQuantityChange(addOn, qty)}
                    />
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

/** Split a listing's active add-ons into the general ones and the per-room groups (stays). */
export function groupListingAddOns(
  addOns: ListingAddOnResponse[],
  roomNames: Map<string, string> = new Map()
): {
  generalAddOns: ListingAddOnResponse[];
  roomAddOns: Array<{ roomId: string; roomName: string; addOns: ListingAddOnResponse[] }>;
} {
  const active = addOns.filter((addOn) => addOn.is_active !== false);
  const generalAddOns = active.filter((addOn) => !addOn.room_id);
  const roomAddOns: Array<{ roomId: string; roomName: string; addOns: ListingAddOnResponse[] }> = [];
  for (const addOn of active) {
    if (!addOn.room_id) continue;
    const group = roomAddOns.find((g) => g.roomId === addOn.room_id);
    if (group) group.addOns.push(addOn);
    else
      roomAddOns.push({
        roomId: addOn.room_id,
        roomName: roomNames.get(addOn.room_id) ?? "Room add-ons",
        addOns: [addOn],
      });
  }
  return { generalAddOns, roomAddOns };
}

export function sumSelectedAddOns(selected: SelectedAddOn[]): number {
  return selected.reduce((sum, a) => sum + Number(a.price || 0) * Math.max(1, Number(a.quantity || 1)), 0);
}
