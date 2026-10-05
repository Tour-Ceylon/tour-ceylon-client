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
    <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
      <div className="flex items-start sm:items-center gap-2 mb-6 min-w-0">
        <Sparkles className="w-5 h-5 shrink-0 mt-1 sm:mt-0 text-[#051f36]" />
        <h2 className="text-xl font-bold text-slate-900 min-w-0 break-words">Why Guests Love This Property</h2>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        {LOVE_POINTS.map((point, i) => (
          <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100">
            <div className="w-5 h-5 rounded-full bg-[#051f36]/10 flex items-center justify-center shrink-0 mt-0.5">
              <div className="w-1.5 h-1.5 rounded-full bg-[#051f36]" />
            </div>
            <p className="text-sm font-medium text-slate-700 min-w-0 break-words">{point}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StayNearbySection() {
  return (
    <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
      <div className="flex items-start sm:items-center gap-2 mb-6 min-w-0">
        <MapPin className="w-5 h-5 shrink-0 mt-1 sm:mt-0 text-[#051f36]" />
        <h2 className="text-xl font-bold text-slate-900 min-w-0 break-words">Nearby Attractions</h2>
      </div>
      <div className="space-y-0 divide-y divide-slate-100">
        {NEARBY_ATTRACTIONS.map((place, i) => (
          <div key={i} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#051f36]/5 flex items-center justify-center shrink-0">
                <MapPin className="w-4 h-4 text-[#051f36]/60" />
              </div>
              <span className="text-sm font-semibold text-slate-800 min-w-0 break-words">{place.name}</span>
            </div>
            <div className="flex items-center gap-3 text-right shrink-0">
              <div>
                <div className="text-sm font-bold text-[#051f36]">{place.distance}</div>
                <div className="text-xs text-slate-500 flex items-center gap-1 justify-end whitespace-nowrap">
                  <Clock className="w-3 h-3 shrink-0" /> {place.time}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
