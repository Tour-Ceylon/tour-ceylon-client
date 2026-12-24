import { formatCurrency } from "@/lib/mappers/listings";

interface CartAddOnsLineProps {
  addOns?: Array<{ id?: string; name?: string; price?: number; quantity?: number }> | null;
  currency?: string;
}

/** Lists the optional extras a guest ticked, e.g. "Breakfast box x2 · $10.00". Renders nothing if none. */
export function CartAddOnsLine({ addOns, currency }: CartAddOnsLineProps) {
  const rows = (addOns ?? []).filter((a) => a && a.name);
  if (rows.length === 0) return null;
  return (
    <ul className="mt-1 space-y-0.5 text-xs text-slate-500" aria-label="Selected add-ons">
      {rows.map((a, i) => {
        const qty = Math.max(1, Number(a.quantity ?? 1));
        const line = Number(a.price ?? 0) * qty;
        return (
          <li key={a.id ?? i} className="flex justify-between gap-3">
            <span className="truncate">+ {a.name}{qty > 1 ? ` x${qty}` : ""}</span>
            <span className="shrink-0">{formatCurrency(line, currency)}</span>
          </li>
        );
      })}
    </ul>
  );
}
