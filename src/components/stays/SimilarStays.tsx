"use client";

import { Star, MapPin } from "lucide-react";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { formatCurrency } from "@/lib/mappers/listings";
import type { ListingResponse } from "@/lib/api/types";
import { useRouter } from "next/navigation";

interface SimilarStaysProps {
  currentId: string;
  similarListings: ListingResponse[];
}

export function SimilarStays({ currentId, similarListings }: SimilarStaysProps) {
  const router = useRouter();
  const items = similarListings.filter((l) => l.id !== currentId).slice(0, 3);

  if (items.length === 0) return null;

  return (
    <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-slate-100">
      <h2 className="text-xl font-bold text-slate-900 mb-6">Similar Stays Nearby</h2>
      <div className="grid sm:grid-cols-3 gap-4">
        {items.map((item) => {
          const price = item.from_price?.amount ?? 0;
          const currency = item.from_price?.currency ?? "USD";
          const rating = (item as any).average_rating ?? null;
          const image = ((item as any).media?.[0] as any)?.url ?? "";
          const imageAlt = item.title;
          return (
            <button
              key={item.id}
              onClick={() => router.push(`/detail/${item.id}`)}
              className="group text-left rounded-xl border border-slate-200 overflow-hidden hover:border-[#051f36]/30 hover:shadow-md transition-all"
            >
              <div className="h-40 overflow-hidden bg-slate-100">
                <ImageWithFallback
                  src={image}
                  alt={imageAlt}
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <h3 className="text-sm font-bold text-slate-900 leading-tight line-clamp-2">
                    {item.title}
                  </h3>
                  {rating !== null && (
                    <div className="flex items-center gap-1 bg-[#051f36] text-white px-1.5 py-0.5 rounded text-xs font-bold shrink-0">
                      {Number(rating).toFixed(1)}
                      <Star className="w-2.5 h-2.5 fill-white" />
                    </div>
                  )}
                </div>
                {(item as any).city && (
                  <div className="flex items-center gap-1 text-xs text-slate-500 font-medium mb-3">
                    <MapPin className="w-3 h-3 text-[#051f36]" />
                    {(item as any).city}
                  </div>
                )}
                <div className="flex items-baseline gap-1">
                  <span className="text-base font-extrabold text-[#051f36]">
                    {formatCurrency(price, currency)}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">/ night</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
