"use client";

import { useRouter } from "next/navigation";
import { CheckCircle, Download, Headphones, Plane, Wifi, BookOpen } from "lucide-react";

export function ConfirmationPage() {
  const router = useRouter();
  const bookingRef = "LV-" + Math.random().toString(36).substring(2, 8).toUpperCase();

  const itinerary = [
    { day: 1, item: "Airport Pickup (CMB)", type: "Transport" },
    { day: 1, item: "Cinnamon Lakeside Colombo", type: "Stay" },
    { day: 2, item: "Sigiriya Eco Lodge", type: "Stay" },
    { day: 3, item: "Kandy Cultural Show", type: "Experience" },
    { day: 4, item: "Tea Factory Tour", type: "Experience" },
    { day: 5, item: "Yala National Park Safari", type: "Safari" },
    { day: 6, item: "Whale Watching Mirissa", type: "Experience" },
    { day: 7, item: "Galle Fort Heritage Inn", type: "Stay" },
  ];

  const nextActions = [
    { icon: Plane, title: "Add airport pickup", desc: "Get picked up at CMB airport" },
    { icon: Wifi, title: "Get eSIM info", desc: "Stay connected during your trip" },
    { icon: BookOpen, title: "Cultural etiquette", desc: "Tips for respectful travel" },
  ];

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 md:py-16">
      {/* Success */}
      <div className="text-center mb-10">
        <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
          <CheckCircle className="w-8 h-8 text-green-600" />
        </div>
        <h1 style={{ fontSize: "1.75rem", fontWeight: 600 }}>Booking confirmed!</h1>
        <p className="text-muted-foreground mt-2" style={{ fontSize: "0.9375rem" }}>
          Your Sri Lanka trip is all set. We&apos;ve sent a confirmation to your email.
        </p>
        <div className="inline-block mt-4 px-4 py-2 bg-muted rounded-xl">
          <span className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>Booking reference: </span>
          <span className="text-foreground" style={{ fontSize: "0.9375rem", fontWeight: 600 }}>{bookingRef}</span>
        </div>
      </div>

      {/* Itinerary Timeline */}
      <div className="bg-white rounded-2xl border border-border p-6 mb-6">
        <h2 className="mb-5" style={{ fontSize: "1.125rem", fontWeight: 500 }}>Itinerary summary</h2>
        <div className="space-y-3">
          {itinerary.map((item, idx) => (
            <div key={idx} className="flex items-center gap-4">
              <div className="w-8 h-8 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center shrink-0" style={{ fontSize: "0.75rem", fontWeight: 500 }}>
                D{item.day}
              </div>
              <div className="flex-1 flex items-center justify-between py-2 border-b border-border last:border-0">
                <span style={{ fontSize: "0.875rem" }}>{item.item}</span>
                <span className="text-muted-foreground px-2 py-0.5 bg-muted rounded-full" style={{ fontSize: "0.6875rem" }}>
                  {item.type}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Action buttons */}
      <div className="flex flex-wrap gap-3 mb-8">
        <button
          onClick={() => router.push("/")}
          className="flex-1 py-3 rounded-xl bg-primary text-primary-foreground flex items-center justify-center gap-2"
        >
          View Trips
        </button>
        <button className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2">
          <Download className="w-4 h-4" /> Download PDF
        </button>
        <button className="flex-1 py-3 rounded-xl border border-border hover:bg-muted flex items-center justify-center gap-2">
          <Headphones className="w-4 h-4" /> Contact support
        </button>
      </div>

      {/* Next best actions */}
      <div>
        <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>What&apos;s next?</h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {nextActions.map((action) => (
            <div
              key={action.title}
              className="bg-white rounded-2xl border border-border p-5 hover:shadow-md transition-shadow cursor-pointer"
            >
              <action.icon className="w-6 h-6 text-primary mb-3" />
              <h3 style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{action.title}</h3>
              <p className="text-muted-foreground mt-1" style={{ fontSize: "0.8125rem" }}>{action.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
