"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import {
  ArrowLeft,
  MapPin,
  Calendar,
  Check,
  Clock,
  Eye,
  ShieldCheck,
} from "lucide-react";
import { ApiError } from "@/lib/api/client";
import { getClientPackageById } from "@/lib/api/services";
import type { PackageResponse } from "@/lib/api/types";
import { formatCategoryLabel, normalizePackage } from "@/lib/mappers/packages";

export function PackageDetailPage() {
  const params = useParams();
  const id = params?.id as string;
  const router = useRouter();

  const [pkg, setPkg] = useState<PackageResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    const load = async () => {
      setIsLoading(true);
      setError(null);

      try {
        const data = await getClientPackageById(id);
        setPkg(data);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) {
          setError("This package is unavailable or inactive.");
        } else {
          setError(err instanceof Error ? err.message : "Failed to load package");
        }
        setPkg(null);
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, [id]);

  if (isLoading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center text-muted-foreground">
        Loading package details...
      </div>
    );
  }

  if (error || !pkg) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 text-center">
        <p className="text-destructive" style={{ fontSize: "1rem" }}>
          {error || "Package not found"}
        </p>
        <button
          onClick={() => router.push("/packages")}
          className="text-primary mt-3 hover:underline"
          style={{ fontSize: "0.875rem" }}
        >
          Back to packages
        </button>
      </div>
    );
  }

  const totalPrice = pkg.basePrice;
  const normalizedPackage = normalizePackage(pkg);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 md:py-10">
      <button
        onClick={() => router.push("/packages")}
        className="flex items-center gap-1.5 text-muted-foreground hover:text-foreground mb-6"
        style={{ fontSize: "0.875rem" }}
      >
        <ArrowLeft className="w-4 h-4" /> Back to packages
      </button>

      <div className="relative aspect-[21/9] rounded-2xl overflow-hidden bg-muted mb-8">
        <ImageWithFallback
          src={normalizedPackage.image}
          alt={normalizedPackage.imageAlt}
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
        <div className="absolute bottom-6 left-6 right-6">
          <span
            className="inline-block px-3 py-1 rounded-full bg-white/90 text-foreground mb-3"
            style={{ fontSize: "0.75rem", fontWeight: 500 }}
          >
            {formatCategoryLabel(pkg.category)}
          </span>
          <h1
            className="text-white mb-1"
            style={{ fontSize: "clamp(1.5rem, 3vw, 2rem)", fontWeight: 600 }}
          >
            {pkg.name}
          </h1>
          <p className="text-white/80 flex items-center gap-4" style={{ fontSize: "0.9375rem" }}>
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" /> {pkg.duration} day{pkg.duration > 1 ? "s" : ""}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" /> {pkg.route}
            </span>
          </p>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          <p className="text-foreground/80" style={{ fontSize: "0.9375rem", lineHeight: 1.7 }}>
            {pkg.description}
          </p>

          <div className="bg-secondary rounded-2xl p-6">
            <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
              What&apos;s included
            </h2>
            <div className="grid sm:grid-cols-2 gap-2">
              {pkg.includes.map((includeItem) => (
                <div
                  key={includeItem}
                  className="flex items-center gap-2"
                  style={{ fontSize: "0.875rem" }}
                >
                  <Check className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-secondary-foreground">{includeItem}</span>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h2 className="mb-4" style={{ fontSize: "1.125rem", fontWeight: 500 }}>
              Day-by-day itinerary
            </h2>
            <div className="space-y-3">
              {pkg.itinerary.map((day) => (
                <div key={day.day} className="bg-white rounded-xl border border-border p-4">
                  <div className="flex items-center gap-3 mb-2">
                    <div
                      className="w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center"
                      style={{ fontSize: "0.75rem", fontWeight: 500 }}
                    >
                      {day.day}
                    </div>
                    <span style={{ fontSize: "0.9375rem", fontWeight: 500 }}>{day.title}</span>
                  </div>
                  <p className="text-foreground/70" style={{ fontSize: "0.875rem", lineHeight: 1.6 }}>
                    {day.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="hidden lg:block">
          <div className="sticky top-24 bg-white rounded-2xl border border-border p-6 space-y-5">
            <div>
              <span className="text-muted-foreground" style={{ fontSize: "0.75rem" }}>
                Package price
              </span>
              <p className="text-primary" style={{ fontSize: "1.5rem", fontWeight: 600 }}>
                ${totalPrice}
                <span
                  className="text-muted-foreground"
                  style={{ fontSize: "0.875rem", fontWeight: 400 }}
                >
                  {" "}
                  / person
                </span>
              </p>
            </div>

            <div className="space-y-2 pt-3 border-t border-border">
              <div className="flex justify-between" style={{ fontSize: "0.8125rem" }}>
                <span className="text-muted-foreground">Duration</span>
                <span>{pkg.duration} day{pkg.duration > 1 ? "s" : ""}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: "0.8125rem" }}>
                <span className="text-muted-foreground">Status</span>
                <span>{pkg.isActive ? "Active" : "Inactive"}</span>
              </div>
            </div>

            <div className="rounded-xl border border-border bg-muted/40 p-4">
              <p className="flex items-center gap-2" style={{ fontSize: "0.875rem", fontWeight: 500 }}>
                <Eye className="w-4 h-4 text-primary" />
                View-only package
              </p>
              <p className="text-muted-foreground mt-2" style={{ fontSize: "0.75rem", lineHeight: 1.6 }}>
                Package booking is not available yet in the client API. Use browse listings for checkout.
              </p>
            </div>

            <button
              onClick={() => router.push("/browse")}
              className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
              style={{ fontWeight: 500 }}
            >
              <ShieldCheck className="w-4 h-4" />
              Browse bookable listings
            </button>

            <p className="text-muted-foreground flex items-center gap-1.5" style={{ fontSize: "0.75rem" }}>
              <Clock className="w-3.5 h-3.5" />
              Add-ons will be shown once client add-on data is exposed.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
