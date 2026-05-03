"use client";

import { useRouter } from "next/navigation";
import { useTrip } from "@/context/TripContext";
import { MapPin, Clock, ArrowRight, Plus, RotateCcw, Shuffle } from "lucide-react";

const itinerary = [
  { day: 1, city: "Colombo", desc: "Arrive at CMB, explore the capital's markets and temples", stay: "City boutique hotel", travel: null },
  { day: 2, city: "Sigiriya", desc: "Climb the ancient rock fortress, visit Dambulla cave temple", stay: "Eco-lodge near ruins", travel: "3.5h drive from Colombo" },
  { day: 3, city: "Kandy", desc: "Temple of the Tooth, botanical gardens, cultural show", stay: "Lakeside guesthouse", travel: "2h drive from Sigiriya" },
  { day: 4, city: "Ella", desc: "Nine Arches Bridge, Little Adam's Peak, tea factory tour", stay: "Hillside cabin", travel: "4h scenic train ride" },
  { day: 5, city: "Yala", desc: "Morning & afternoon safari drives in Yala National Park", stay: "Safari lodge", travel: "3h drive from Ella" },
  { day: 6, city: "Mirissa", desc: "Whale watching excursion, beach afternoon", stay: "Beach villa", travel: "2h drive from Yala" },
  { day: 7, city: "Galle", desc: "Walk the Dutch fort, visit local artisan shops, sunset", stay: "Fort heritage stay", travel: "40min drive from Mirissa" },
];

export function TripPlanPage() {
  const router = useRouter();
  const { dates, travelers, pace, budget } = useTrip();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-12">
      {/* Header */}
      <div className="mb-8">
        <h1 style={{ fontSize: "1.75rem", fontWeight: 600 }}>Your trip plan</h1>
        <p className="text-muted-foreground mt-1" style={{ fontSize: "0.9375rem" }}>
          {dates.start} → {dates.end} · {travelers} traveler{travelers > 1 ? "s" : ""} · {pace} pace · {budget} budget
        </p>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap gap-2 mb-8">
        <button className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border hover:bg-muted" style={{ fontSize: "0.8125rem" }}>
          <Shuffle className="w-4 h-4" /> Swap destinations
        </button>
        <button className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border hover:bg-muted" style={{ fontSize: "0.8125rem" }}>
          <RotateCcw className="w-4 h-4" /> Adjust pace
        </button>
        <button className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-border hover:bg-muted" style={{ fontSize: "0.8125rem" }}>
          <Plus className="w-4 h-4" /> Add rest day
        </button>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        {/* Left: Itinerary */}
        <div className="lg:col-span-2">
          <div className="relative">
            {itinerary.map((item, idx) => (
              <div key={item.day} className="flex gap-4 mb-0">
                {/* Timeline */}
                <div className="flex flex-col items-center">
                  <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0" style={{ fontSize: "0.8125rem", fontWeight: 500 }}>
                    D{item.day}
                  </div>
                  {idx < itinerary.length - 1 && (
                    <div className="w-0.5 flex-1 bg-border min-h-8" />
                  )}
                </div>

                {/* Card */}
                <div className="bg-white rounded-2xl border border-border p-5 mb-4 flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <MapPin className="w-4 h-4 text-primary" />
                    <h3 style={{ fontSize: "1rem", fontWeight: 500 }}>{item.city}</h3>
                  </div>
                  <p className="text-muted-foreground mb-2" style={{ fontSize: "0.8125rem" }}>
                    {item.desc}
                  </p>
                  <div className="flex flex-wrap gap-3" style={{ fontSize: "0.75rem" }}>
                    <span className="text-primary bg-secondary px-2 py-0.5 rounded-full">
                      Stay: {item.stay}
                    </span>
                    {item.travel && (
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {item.travel}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right: Map + Summary */}
        <div className="space-y-6">
          {/* Map placeholder */}
          <div className="bg-muted rounded-2xl border border-border aspect-[4/3] flex items-center justify-center">
            <div className="text-center text-muted-foreground">
              <MapPin className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p style={{ fontSize: "0.875rem" }}>Interactive map</p>
              <p style={{ fontSize: "0.75rem" }}>Route visualization</p>
            </div>
          </div>

          {/* Travel time hints */}
          <div className="bg-white rounded-2xl border border-border p-5">
            <h3 className="mb-3" style={{ fontSize: "0.9375rem", fontWeight: 500 }}>Travel times</h3>
            <div className="space-y-2">
              {itinerary.filter(i => i.travel).map((i) => (
                <div key={i.day} className="flex justify-between" style={{ fontSize: "0.8125rem" }}>
                  <span className="text-muted-foreground">{itinerary[i.day - 2]?.city} → {i.city}</span>
                  <span>{i.travel}</span>
                </div>
              ))}
            </div>
          </div>

          {/* CTA */}
          <button
            onClick={() => router.push("/browse")}
            className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground flex items-center justify-center gap-2"
            style={{ fontWeight: 500 }}
          >
            Browse stays & experiences <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
