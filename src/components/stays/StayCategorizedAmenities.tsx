"use client";

import { Wifi, Car, Coffee, Wind, Droplets, Tv, Lock, CookingPot, Shirt, Phone, Baby, PawPrint } from "lucide-react";

const AMENITY_CATEGORIES = [
  {
    title: "Connectivity",
    items: [
      { icon: Wifi,   label: "Free Wi-Fi in all rooms" },
      { icon: Tv,     label: "Flat-screen TV"          },
      { icon: Phone,  label: "In-room telephone"        },
    ],
  },
  {
    title: "Comfort & Climate",
    items: [
      { icon: Wind,     label: "Air conditioning" },
      { icon: Droplets, label: "Swimming pool"    },
      { icon: Shirt,    label: "Daily housekeeping" },
    ],
  },
  {
    title: "Dining",
    items: [
      { icon: Coffee,     label: "Breakfast available"      },
      { icon: CookingPot, label: "On-site restaurant"       },
      { icon: CookingPot, label: "Room service (24 hrs)"    },
    ],
  },
  {
    title: "Safety & Access",
    items: [
      { icon: Lock,    label: "Electronic key card access" },
      { icon: Car,     label: "Free parking on-site"       },
      { icon: Baby,    label: "Family rooms available"     },
    ],
  },
];

export function StayCategorizedAmenities() {
  return (
    <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
      <h2 className="text-xl font-bold text-slate-900 mb-6">Amenities</h2>
      <div className="grid sm:grid-cols-2 gap-8">
        {AMENITY_CATEGORIES.map((cat) => (
          <div key={cat.title}>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">{cat.title}</h3>
            <div className="space-y-3">
              {cat.items.map(({ icon: Icon, label }) => (
                <div key={label} className="flex items-center gap-3 text-slate-700">
                  <div className="w-8 h-8 rounded-lg bg-[#051f36]/5 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-[#051f36]/70" />
                  </div>
                  <span className="text-sm font-medium">{label}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
