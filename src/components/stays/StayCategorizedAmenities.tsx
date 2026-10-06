"use client";

import { Check } from "lucide-react";

interface StayCategorizedAmenitiesProps {
  amenities: string[];
}

export function StayCategorizedAmenities({ amenities }: StayCategorizedAmenitiesProps) {
  if (!amenities || amenities.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
      <h2 className="text-xl font-bold text-slate-900 mb-6">Amenities</h2>
      <div className="grid sm:grid-cols-2 gap-3">
        {amenities.map((amenity) => (
          <div key={amenity} className="flex items-center gap-3 text-slate-700 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#051f36]/5 flex items-center justify-center shrink-0">
              <Check className="w-4 h-4 text-[#051f36]/70" />
            </div>
            <span className="text-sm font-medium min-w-0 break-words">{amenity}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
