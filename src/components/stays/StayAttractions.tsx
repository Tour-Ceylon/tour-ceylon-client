"use client";

import { Sparkles, MapPin, Clock, ArrowRight } from "lucide-react";

const NEARBY_ATTRACTIONS = [
  { name: "City Centre",      distance: "2.1 km", time: "8 min drive"  },
  { name: "International Airport", distance: "15 km", time: "25 min drive" },
  { name: "Beach / Waterfront",   distance: "3.4 km", time: "12 min drive" },
  { name: "Shopping Mall",    distance: "1.2 km", time: "5 min drive"  },
  { name: "Restaurant Strip", distance: "0.8 km", time: "3 min walk"   },
  { name: "Train Station",    distance: "4.0 km", time: "10 min drive" },
];

const LOVE_POINTS = [
  "Clean, modern rooms with premium bedding",
  "Attentive staff rated highly for friendliness",
  "Excellent central location for exploring",
  "Great value for the quality provided",
  "Quiet environment perfect for rest",
  "Delicious on-site breakfast options",
];

export function StayWhyLoveSection() {
  return (
    <div className="bg-white rounded-[var(--radius-card)] p-6 md:p-8 shadow-sm border border-slate-100">
      <div className="flex items-start sm:items-center gap-2 mb-6 min-w-0">
        <Sparkles className="w-5 h-5 shrink-0 mt-1 sm:mt-0 text-primary" />
        <h2 className="text-xl font-bold text-slate-900 min-w-0 break-words">Why Guests Love This Property</h2>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {LOVE_POINTS.map((point, i) => (
          <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
            <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-primary" />
            </div>
            <p className="text-sm font-medium text-slate-700 min-w-0 break-words">{point}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StayNearbySection() {
  return null;
}
