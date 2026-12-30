import type { ReactNode } from "react";
import { format, parseISO } from "date-fns";
import { Briefcase, Clock, Route, Users } from "lucide-react";

export interface TransportSummaryData {
  pickup?: string;
  destination?: string;
  /** yyyy-MM-dd */
  date?: string;
  /** HH:mm */
  time?: string;
  vehicleName?: string;
  vehicleImage?: string;
  passengers?: number;
  luggage?: number;
  distanceKm?: number | null;
  durationMinutes?: number | null;
  total?: number | null;
  /** Part of the total; listed under it when above zero. */
  surcharges?: number;
  /** Set once a fare is saved: shows the exact amount in this currency. */
  currency?: string;
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const usdExact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

export const formatUsd = (value: number) => usd.format(value);
export const formatUsdExact = (value: number) => usdExact.format(value);
export const formatMoney = (value: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(value);

/** Date-only strings are parsed in local time; `new Date("2026-10-20")` is UTC
 *  midnight and renders as the previous day for anyone west of Greenwich. */
function formatDay(value?: string) {
  if (!value) return null;
  const parsed = parseISO(value);
  return Number.isNaN(parsed.getTime()) ? null : format(parsed, "EEE, d MMM yyyy");
}

function formatDuration(minutes?: number | null) {
  if (!minutes || minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const rest = Math.round(minutes % 60);
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3 first:pt-0 last:pb-0">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-right text-sm font-semibold text-foreground">{children}</dd>
    </div>
  );
}

/**
 * The one transfer summary used on the transport page, the contact step and the
 * payment step, so the trip looks the same wherever it is shown. Pass `children`
 * for the call to action that belongs under the total.
 */
export function TransportSummaryCard({
  data,
  children,
  id,
}: {
  data: TransportSummaryData;
  children?: ReactNode;
  id?: string;
}) {
  const departure = formatDay(data.date);
  const duration = formatDuration(data.durationMinutes);
  const hasTotal = typeof data.total === "number" && data.total > 0;

  return (
    <aside
      id={id}
      aria-label="Transfer summary"
      className="scroll-mt-[var(--navbar-pinned-anchor)] overflow-hidden rounded-3xl border border-border border-t-4 border-t-accent bg-card shadow-sm"
    >
      <div className="bg-primary p-6 text-primary-foreground">
        <h3 className="text-lg font-black tracking-tight text-balance text-primary-foreground">Your Transfer</h3>

        <ol className="relative mt-5 space-y-5 pl-7 before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-px before:bg-primary-foreground/25">
          <li className="relative">
            <span aria-hidden className="absolute -left-7 top-1 h-3.5 w-3.5 rounded-full border-2 border-accent bg-primary" />
            <span className="block text-xs text-primary-foreground/70">Pickup</span>
            <span className="block font-semibold leading-snug">{data.pickup || "Choose a pickup point"}</span>
          </li>
          <li className="relative">
            <span aria-hidden className="absolute -left-7 top-1 h-3.5 w-3.5 rounded-full bg-accent" />
            <span className="block text-xs text-primary-foreground/70">Drop-off</span>
            <span className="block font-semibold leading-snug">{data.destination || "Choose a destination"}</span>
          </li>
        </ol>

        {(data.distanceKm || duration) && (
          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-sm text-primary-foreground/85">
            {data.distanceKm ? (
              <span className="inline-flex items-center gap-1.5">
                <Route className="h-4 w-4 text-accent" aria-hidden /> {data.distanceKm} km
              </span>
            ) : null}
            {duration ? (
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-4 w-4 text-accent" aria-hidden /> {duration}
              </span>
            ) : null}
          </div>
        )}
      </div>

      <dl className="divide-y divide-border/70 px-6 py-5">
        <Row label="Pickup time">
          {departure ? (
            <>
              {departure}
              {data.time ? <span className="block font-normal text-muted-foreground">{data.time}</span> : null}
            </>
          ) : (
            "Not set"
          )}
        </Row>
        <Row label="Vehicle">
          {data.vehicleName ? (
            <span className="flex items-center justify-end gap-3">
              {data.vehicleImage ? (
                <img
                  src={data.vehicleImage}
                  alt=""
                  width={48}
                  height={36}
                  loading="lazy"
                  className="h-9 w-12 rounded-lg object-cover"
                />
              ) : null}
              {data.vehicleName}
            </span>
          ) : (
            "Not chosen yet"
          )}
        </Row>
        <Row label="Party">
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Users className="h-4 w-4 text-muted-foreground" aria-hidden /> {data.passengers ?? 0}
              <span className="sr-only"> passengers</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Briefcase className="h-4 w-4 text-muted-foreground" aria-hidden /> {data.luggage ?? 0}
              <span className="sr-only"> bags</span>
            </span>
          </span>
        </Row>
      </dl>

      <div className="space-y-4 border-t border-border bg-muted/60 px-6 py-5">
        <div className="flex items-baseline justify-between gap-4">
          <span className="text-sm font-semibold text-foreground">Total</span>
          <span className="text-right">
            <span className="text-3xl font-black tracking-tight text-primary tabular-nums">
              {!hasTotal ? "—" : data.currency ? formatMoney(data.total!, data.currency) : formatUsd(data.total!)}
            </span>
            <span className="block text-xs text-muted-foreground">{data.currency || "USD"}, tolls included</span>
            {hasTotal && !!data.surcharges && data.surcharges > 0 && (
              <span className="block text-xs text-muted-foreground">
                Includes {formatMoney(data.surcharges, data.currency || "USD")} surcharges
              </span>
            )}
          </span>
        </div>
        {children}
      </div>
    </aside>
  );
}
