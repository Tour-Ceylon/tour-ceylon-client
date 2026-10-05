"use client";

import { useEffect, useState } from "react";
import { WifiOff, Gauge, RefreshCw } from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * Connection banners. Neither state existed anywhere in the codebase: going
 * offline simply produced failed fetches that surfaced as a generic error, and
 * a slow connection produced nothing at all — the page just sat there.
 *
 * A BANNER, NOT A PAGE. Both are recoverable and transient, so they announce
 * themselves above the content and leave whatever is already rendered on screen
 * reachable. Only a request that actually fails should take over the page, and
 * that is ErrorState's job.
 *
 * Mounted once in SiteShell, so every route gets them without opting in.
 */

/** Connection effective types the browser reports as poor, when it reports. */
const SLOW_TYPES = new Set(["slow-2g", "2g"]);

type NetworkConnection = {
  effectiveType?: string;
  saveData?: boolean;
  addEventListener?: (type: "change", cb: () => void) => void;
  removeEventListener?: (type: "change", cb: () => void) => void;
};

function getConnection(): NetworkConnection | undefined {
  if (typeof navigator === "undefined") return undefined;
  return (navigator as Navigator & { connection?: NetworkConnection })
    .connection;
}

/**
 * Online/offline plus a best-effort "this connection is poor" signal.
 *
 * `navigator.onLine` is the only reliable half: it is false only when the OS
 * says there is no network at all, which is exactly the "fully offline" case.
 * The slow signal comes from the Network Information API, which Safari and
 * Firefox do not implement — hence `isSlow` is advisory and never gates
 * anything, it only explains a wait the user is already experiencing.
 */
export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(true);
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    const syncOnline = () => setIsOnline(navigator.onLine);

    const connection = getConnection();
    const syncSpeed = () => {
      const c = getConnection();
      if (!c?.effectiveType) return;
      setIsSlow(SLOW_TYPES.has(c.effectiveType) || c.saveData === true);
    };

    syncOnline();
    syncSpeed();

    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);
    connection?.addEventListener?.("change", syncSpeed);

    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
      connection?.removeEventListener?.("change", syncSpeed);
    };
  }, []);

  return { isOnline, isSlow };
}

/**
 * True once `pending` has been true for longer than `afterMs`.
 *
 * For the case the Network Information API cannot see: the connection reports
 * fine, but this particular request is crawling. Feed it your own loading flag.
 */
export function useSlowRequest(pending: boolean, afterMs = 6000) {
  const [isSlow, setIsSlow] = useState(false);

  useEffect(() => {
    if (!pending) {
      setIsSlow(false);
      return;
    }
    const timer = setTimeout(() => setIsSlow(true), afterMs);
    return () => clearTimeout(timer);
  }, [pending, afterMs]);

  return isSlow;
}

function Banner({
  tone,
  icon: Icon,
  children,
  action,
}: {
  tone: "danger" | "warning";
  icon: typeof WifiOff;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "w-full border-b",
        tone === "danger"
          ? "bg-destructive/10 border-destructive/20 text-destructive"
          : "bg-accent/15 border-accent/30 text-accent-foreground"
      )}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-center gap-3 text-center">
        <Icon className="w-4 h-4 shrink-0" />
        <p className="text-[11px] font-black uppercase tracking-widest">
          {children}
        </p>
        {action}
      </div>
    </div>
  );
}

/** Shown while the device reports no network at all. */
export function NoInternetBanner() {
  return (
    <Banner
      tone="danger"
      icon={WifiOff}
      action={
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest underline underline-offset-4 hover:opacity-80"
        >
          <RefreshCw className="w-3.5 h-3.5" /> Retry
        </button>
      }
    >
      You are offline — some things won&apos;t load
    </Banner>
  );
}

/** Shown when the connection is poor but still working. */
export function SlowNetworkBanner() {
  return (
    <Banner tone="warning" icon={Gauge}>
      Slow connection — this may take a moment
    </Banner>
  );
}

/**
 * The pair, mounted once. Offline wins: if there is no connection at all,
 * saying it is also slow adds nothing.
 */
export function NetworkStatusBanners() {
  const { isOnline, isSlow } = useNetworkStatus();

  if (!isOnline) return <NoInternetBanner />;
  if (isSlow) return <SlowNetworkBanner />;
  return null;
}
