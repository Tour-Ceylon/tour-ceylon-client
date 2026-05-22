"use client";

import {
  Map,
  MapControls,
  MapMarker,
  MarkerContent,
} from "@/components/ui/map";

type MiniMapProps = {
  latitude: number;
  longitude: number;
};

export default function MiniMap({ latitude, longitude }: MiniMapProps) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  const googleMapsUrl = `https://www.google.com/maps?q=${latitude},${longitude}`;

  return (
    <div className="space-y-3">
      <div className="relative h-[200px] w-full overflow-hidden rounded-2xl border border-border">
        <Map center={[longitude, latitude]} zoom={13} theme="light">
          <MapControls position="top-right" showZoom />
          <MapMarker longitude={longitude} latitude={latitude}>
            <MarkerContent>
              <div className="relative h-5 w-5 rounded-full border-2 border-white bg-primary shadow-lg">
                <span className="absolute inset-0 animate-ping rounded-full bg-primary/30" />
              </div>
            </MarkerContent>
          </MapMarker>
        </Map>
      </div>

      <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/60 px-4 py-3">
        <p className="text-muted-foreground" style={{ fontSize: "0.8125rem" }}>
          Zoom or drag to explore the area around this listing.
        </p>
        <a
          href={googleMapsUrl}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 rounded-lg bg-primary px-3 py-2 text-primary-foreground transition-colors hover:bg-primary/90"
          style={{ fontSize: "0.8125rem" }}
        >
          Open in Google Maps
        </a>
      </div>
    </div>
  );
}
