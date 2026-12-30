"use client";

import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { EmptyState, ErrorState } from "@/components/states";
import { AccountCardSkeletonList } from "@/components/account/AccountPageSkeleton";
import { RefundWarning, RequestCard } from "@/components/account/RequestCard";
import { cancelInquiry, cancelTransportBooking, getMyReviews, listMyInquiries, listMyTransportBookings } from "@/lib/api/services";
import type { EligibleReviewBooking } from "@/lib/api/types";
import { inquiryRow, transferRow, type RequestRow } from "@/lib/account/requestRows";
import { Inbox } from "lucide-react";

/**
 * "My requests" for a signed-in traveller: booking requests (which /bookings/me never
 * showed, FLOW-2) and transfers, each with its status and a cancel button (FLOW-6).
 */
export function MyRequests({ email }: { email: string }) {
  const [rows, setRows] = useState<RequestRow[] | null>(null);
  const [eligibleByRef, setEligibleByRef] = useState<Record<string, EligibleReviewBooking[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [refundWarnings, setRefundWarnings] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError(null);
    const [inquiries, transfers, myReviews] = await Promise.allSettled([
      listMyInquiries(),
      listMyTransportBookings(),
      getMyReviews(),
    ]);
    if (inquiries.status === "rejected" && transfers.status === "rejected") {
      setError(inquiries.reason instanceof Error ? inquiries.reason.message : "We couldn't load your requests.");
      setRows([]);
      return;
    }
    const all = [
      ...(inquiries.status === "fulfilled" ? inquiries.value.map(inquiryRow) : []),
      ...(transfers.status === "fulfilled" ? transfers.value.map(transferRow) : []),
    ];
    setRows(all);
    if (myReviews.status === "fulfilled") {
      const grouped: Record<string, EligibleReviewBooking[]> = {};
      for (const item of myReviews.value.eligible_bookings || []) {
        const key = (item.booking_reference || "").trim().toUpperCase();
        if (!key) continue;
        grouped[key] = grouped[key] || [];
        grouped[key].push(item);
      }
      setEligibleByRef(grouped);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function handleCancel(row: RequestRow) {
    if (row.kind === "transfer") {
      const { refund_warning } = await cancelTransportBooking(row.reference, email);
      if (refund_warning) setRefundWarnings((prev) => ({ ...prev, [row.reference]: refund_warning }));
    } else {
      await cancelInquiry(row.reference, email);
    }
    await load();
  }

  return (
    <section aria-labelledby="my-requests-heading">
      <h2 id="my-requests-heading" className="text-2xl font-black tracking-tight mb-1">
        My Bookings
      </h2>
      <p className="text-sm text-muted-foreground mb-5">
        Your confirmed bookings, pending trips, and transfers in one place.
      </p>

      {rows === null && <AccountCardSkeletonList />}
      {/* A reload can drop a transfer from the list; its warning must not go with it. */}
      {Object.entries(refundWarnings)
        .filter(([reference]) => !rows?.some((row) => row.reference === reference))
        .map(([reference, message]) => (
          <div key={reference} className="mb-3">
            <RefundWarning reference={reference} message={message} />
          </div>
        ))}
      {error && (
        <ErrorState
          title="We couldn't load your bookings"
          description={error}
          actions={
            <Button onClick={load} variant="outline" size="sm">
              Try again
            </Button>
          }
        />
      )}
      {rows !== null && !error && rows.length === 0 && (
        <EmptyState
          icon={Inbox}
          title="No bookings yet"
          description="Once you confirm a stay, safari, experience, tour, or transfer, it will appear here."
        />
      )}
      {rows !== null && rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((row) => (
            <RequestCard
              key={`${row.kind}-${row.reference}`}
              row={row}
              email={row.email || email}
              onCancel={handleCancel}
              refundWarning={refundWarnings[row.reference]}
              reviewItems={eligibleByRef[(row.reference || "").trim().toUpperCase()] || []}
              onReviewSubmitted={load}
            />
          ))}
        </div>
      )}
    </section>
  );
}
