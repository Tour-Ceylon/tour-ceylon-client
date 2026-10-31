"use client";

import React, {
  forwardRef,
  useCallback,
  useMemo,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { ChevronLeft, ChevronRight, ImageOff, Images } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { ImageWithFallback } from "@/components/figma/ImageWithFallback";
import { PhotoGalleryLightbox, galleryAlt, type GalleryImage } from "./PhotoGalleryLightbox";

/**
 * THE gallery. One component for all four detail pages — stays, safari,
 * experiences and packages — each of which maps its own media into
 * `PhotoGalleryImage` and passes nothing else.
 *
 * WHAT IT REPLACED. Four different photo areas: a 21:9 hero plus fake category
 * tabs (filtered by `index % 2` and `index % 3`, on an API with no category
 * field), two near-identical thumbnail strips whose only effect was swapping
 * the hero image, and an Embla carousel. None of them could show a photo at a
 * sensible size, and a 243x174 upload stretched across a 21:9 banner was a
 * blurry mess.
 *
 * THE SHAPE. A large stage with a column of thumbnails beside it. Thumbnails
 * change the stage; the stage opens the lightbox. The thumbnail column holds at
 * most four slots, so a gallery of thirty does not become a wall of tiles — the
 * last slot counts the rest and opens the lightbox at them.
 */

export interface PhotoGalleryImage {
  id: string;
  url: string;
  /**
   * The stored alt text, if the page has one. Never rendered as visible text
   * or as an alt attribute: in this catalogue it holds upload filenames
   * ("2020-07-23.webp") and keyboard mash ("dadwadawd"). It is passed to the
   * lightbox, which shows it as a caption only if it reads like a sentence.
   */
  alt?: string | null;
  /** Natural pixel size when the page has it, so the lightbox can avoid upscaling. */
  width?: number | null;
  height?: number | null;
}

/** Lets a page open the gallery from somewhere else on it. */
export interface PhotoGalleryHandle {
  openLightbox: (index: number) => void;
}

/** Desktop frame height. */
const FRAME_HEIGHT = "h-[420px] lg:h-[460px]";

/** Thumbnails beside the stage, before the "+N more" card. */
const DESKTOP_SLOTS = 3;

/** Thumbnails in the mobile strip, before the "+N more" card. */
const MOBILE_SLOTS = 6;

/** Crossfade duration for a stage change, in milliseconds. */
const FADE_MS = 200;

/**
 * Where the thumbnail window starts.
 *
 * It sits at `anchor` — 1 on desktop, so the column lists the photos the stage
 * is *not* showing — and slides right only when the selection would fall off
 * the end of it. Photo 0 is the exception: the stage is already showing it, so
 * the window stays put rather than duplicating it into the column.
 */
function windowStart(total: number, slots: number, selected: number, anchor: number): number {
  if (slots <= 0) return anchor;
  const shifted = selected > anchor + slots - 1 ? selected - slots + 1 : anchor;
  return Math.min(shifted, Math.max(anchor, total - slots));
}

/** An image that fades up over a muted skeleton once it decodes. */
function FadeImage({
  src,
  alt,
  eager,
  className,
  skeleton = true,
}: {
  src: string;
  alt: string;
  eager?: boolean;
  className?: string;
  /** Off when something is already showing underneath — the outgoing photo
      during a stage crossfade, which a skeleton would otherwise hide. */
  skeleton?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);

  return (
    <>
      {skeleton && (
        <div className={cn("absolute inset-0 bg-muted", loaded && "opacity-0")} aria-hidden="true" />
      )}
      <ImageWithFallback
        src={src}
        alt={alt}
        loading={eager ? "eager" : "lazy"}
        decoding="async"
        onLoad={() => setLoaded(true)}
        className={cn(
          "absolute inset-0 h-full w-full object-cover transition-opacity",
          loaded ? "opacity-100" : "opacity-0",
          className
        )}
      />
    </>
  );
}

/** The cream pill that opens the lightbox. */
function OpenGalleryPill({
  total,
  onClick,
  className,
}: {
  total: number;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "absolute z-30 inline-flex items-center gap-2 rounded-full bg-card/90 px-4 py-2 text-xs font-bold text-primary shadow-lg backdrop-blur transition-all hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
        className
      )}
    >
      <Images className="w-4 h-4 shrink-0" />
      Open photo gallery
      <span className="sr-only"> — {total} photos</span>
    </button>
  );
}

/** The "n / total" pill. */
function PhotoCounter({
  current,
  total,
  className,
}: {
  current: number;
  total: number;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute z-20 rounded-full bg-[color:var(--navy-dark)]/70 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur",
        className
      )}
    >
      {current} / {total}
    </span>
  );
}

/** One thumbnail slot: a plain thumbnail, or the "+N more photos" card. */
function Thumbnail({
  photo,
  index,
  total,
  title,
  selected,
  overflowCount,
  onSelect,
  onOpenOverflow,
  className,
}: {
  photo: PhotoGalleryImage;
  index: number;
  total: number;
  title: string;
  selected: boolean;
  /** When set, this slot is the overflow card rather than a thumbnail. */
  overflowCount?: number;
  onSelect: (index: number) => void;
  onOpenOverflow: (index: number) => void;
  className?: string;
}) {
  const isOverflow = typeof overflowCount === "number" && overflowCount > 0;

  return (
    <div className={cn("group relative overflow-hidden rounded-2xl bg-muted", className)}>
      <FadeImage src={photo.url} alt={galleryAlt(title, index)} />

      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-0 transition-opacity duration-300",
          isOverflow
            ? "bg-[color:var(--navy-dark)]/70"
            : "bg-[color:var(--navy-dark)] opacity-0 group-hover:opacity-10"
        )}
      />

      {isOverflow && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-1 text-white"
        >
          <Images className="w-5 h-5" />
          <span className="text-xs font-bold">
            +{overflowCount} photo{overflowCount !== 1 ? "s" : ""}
          </span>
        </div>
      )}

      <button
        type="button"
        onClick={() => (isOverflow ? onOpenOverflow(index) : onSelect(index))}
        aria-label={
          isOverflow
            ? `Open photo gallery at photo ${index + 1} of ${total}`
            : `Show photo ${index + 1} of ${total}`
        }
        aria-current={!isOverflow && selected ? "true" : undefined}
        className={cn(
          "absolute inset-0 z-10 rounded-2xl transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent",
          /* The selection has to be obvious at a glance: it is the only bright,
             ringed tile in the column. */
          !isOverflow && selected
            ? "ring-2 ring-inset ring-accent opacity-100"
            : "opacity-80 hover:opacity-100"
        )}
      />
    </div>
  );
}

export const PhotoGallery = forwardRef<PhotoGalleryHandle, {
  images: PhotoGalleryImage[];
  /** Property or package name. Builds every alt string: "<title> - photo N". */
  title: string;
  className?: string;
}>(function PhotoGallery({ images, title, className }, ref) {
  const total = images.length;

  const [selected, setSelected] = useState(0);
  /** The outgoing photo, kept under the incoming one for the crossfade. */
  const [previous, setPrevious] = useState<number | null>(null);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const mobileStripRef = useRef<HTMLDivElement>(null);

  const select = useCallback(
    (next: number) => {
      if (total === 0) return;
      const index = ((next % total) + total) % total;
      setSelected((current) => {
        if (current === index) return current;
        setPrevious(current);
        return index;
      });
    },
    [total]
  );

  useImperativeHandle(ref, () => ({
    openLightbox: (index: number) => {
      if (total === 0) return;
      const clamped = Math.min(Math.max(0, index), total - 1);
      select(clamped);
      setLightboxIndex(clamped);
    },
  }));

  /* Clear the outgoing layer once the incoming one has faded in. */
  useEffect(() => {
    if (previous === null) return;
    const timer = setTimeout(() => setPrevious(null), FADE_MS + 40);
    return () => clearTimeout(timer);
  }, [previous, selected]);

  /* Identity of the photo set by content, not by array reference: a page that
     maps its media inline hands us a fresh array on every render, and keying
     effects off that would reset the selection constantly. */
  const signature = useMemo(() => images.map((image) => image.id).join("|"), [images]);

  /* A different set of photos means a different gallery. */
  useEffect(() => {
    setSelected(0);
    setPrevious(null);
  }, [signature]);

  /* Preload the neighbours so stepping through the stage does not flash. */
  const neighbourUrls = useMemo(() => {
    if (total < 2) return [] as string[];
    return [selected - 1, selected + 1]
      .map((neighbour) => images[((neighbour % total) + total) % total]?.url)
      .filter((url): url is string => Boolean(url));
  }, [selected, images, total]);

  useEffect(() => {
    neighbourUrls.forEach((url) => {
      const image = new window.Image();
      image.src = url;
    });
  }, [neighbourUrls]);

  /* Keep the selected mobile thumbnail in view. */
  useEffect(() => {
    const active = mobileStripRef.current?.querySelector<HTMLElement>('[data-active="true"]');
    active?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [selected]);

  const handleStageKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      select(selected - 1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      select(selected + 1);
    }
  };

  const touchStartX = useRef<number | null>(null);
  const handleTouchEnd = (event: React.TouchEvent) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null || total < 2) return;
    const delta = event.changedTouches[0].clientX - start;
    if (Math.abs(delta) < 40) return;
    select(selected + (delta > 0 ? -1 : 1));
  };

  /* Empty gallery: a placeholder of the same size, and nothing to open.
     Several listings in this catalogue genuinely have no photos, so this is a
     normal state rather than an error. */
  if (total === 0) {
    return (
      <div
        className={cn(
          "flex flex-col items-center justify-center gap-3 rounded-3xl border border-border bg-background shadow-sm",
          "aspect-[4/3] md:aspect-auto md:h-[420px] lg:h-[460px]",
          className
        )}
      >
        <ImageOff className="w-9 h-9 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-bold text-muted-foreground">Photos coming soon</p>
      </div>
    );
  }

  const stagePhoto = images[selected];
  const previousPhoto = previous !== null ? images[previous] : null;

  /* Desktop: 1 photo is stage-only; otherwise the column takes up to three
     thumbnails, plus an overflow card when photos remain beyond them. */
  const desktopSlots = total === 1 ? 0 : Math.min(total - 1, DESKTOP_SLOTS);
  const desktopStart = windowStart(total, desktopSlots, selected, 1);
  const desktopThumbs = images.slice(desktopStart, desktopStart + desktopSlots);
  const desktopHidden = Math.max(0, total - (desktopStart + desktopSlots));

  const mobileSlots = Math.min(total, MOBILE_SLOTS);
  const mobileStart = windowStart(total, mobileSlots, selected, 0);
  const mobileThumbs = images.slice(mobileStart, mobileStart + mobileSlots);
  const mobileHidden = Math.max(0, total - (mobileStart + mobileSlots));

  const lightboxImages = useMemo<GalleryImage[]>(
    () =>
      images.map((image) => ({
        id: image.id,
        url: image.url,
        width: image.width,
        height: image.height,
        rawAlt: image.alt,
      })),
    [images]
  );

  const stageOverlays = (
    <>
      {total > 1 && (
        /* Arrows keep out of the photograph until the stage is hovered or
           focused, so the image is not permanently furnished with chrome. */
        <div className="opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-within:opacity-100">
          <button
            type="button"
            onClick={() => select(selected - 1)}
            aria-label="Previous photo"
            className="absolute left-3 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => select(selected + 1)}
            aria-label="Next photo"
            className="absolute right-3 top-1/2 z-30 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      )}
      <OpenGalleryPill
        total={total}
        onClick={() => setLightboxIndex(selected)}
        className="bottom-4 left-4"
      />
      <PhotoCounter current={selected + 1} total={total} className="bottom-4 right-4" />
    </>
  );

  /* The stage: the outgoing photo underneath, the incoming one fading over it,
     and a button covering both. */
  const stage = (
    <>
      {previousPhoto && (
        <ImageWithFallback
          key={`previous-${previousPhoto.id}`}
          src={previousPhoto.url}
          alt=""
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
      <FadeImage
        key={stagePhoto.id}
        src={stagePhoto.url}
        alt={galleryAlt(title, selected)}
        eager
        skeleton={!previousPhoto}
        className="duration-200"
      />
      <button
        type="button"
        onClick={() => setLightboxIndex(selected)}
        onKeyDown={handleStageKeyDown}
        aria-label={`Open photo ${selected + 1} of ${total} in full screen`}
        className="absolute inset-0 z-10 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      />
    </>
  );

  return (
    <div className={cn("min-w-0", className)}>
      {/* ── Desktop ─────────────────────────────────────────────────────── */}
      <div
        className={cn(
          "hidden md:grid gap-2 overflow-hidden rounded-3xl border border-border shadow-lg shadow-primary/5",
          FRAME_HEIGHT,
          desktopSlots > 0 ? "grid-cols-[72%_minmax(0,1fr)]" : "grid-cols-1"
        )}
      >
        <div className="group relative overflow-hidden bg-muted">
          {stage}
          {stageOverlays}
        </div>

        {desktopSlots > 0 && (
          <div className="grid min-h-0 gap-2" style={{ gridTemplateRows: `repeat(${desktopThumbs.length}, minmax(0, 1fr))` }}>
            {desktopThumbs.map((photo, offset) => {
              const index = desktopStart + offset;
              const isLast = offset === desktopThumbs.length - 1;
              return (
                <Thumbnail
                  key={photo.id}
                  photo={photo}
                  index={index}
                  total={total}
                  title={title}
                  selected={index === selected}
                  overflowCount={isLast && desktopHidden > 0 ? desktopHidden : undefined}
                  onSelect={select}
                  onOpenOverflow={(overflowIndex) => setLightboxIndex(overflowIndex)}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* ── Mobile ──────────────────────────────────────────────────────── */}
      <div className="md:hidden">
        <div
          className="group relative aspect-[4/3] overflow-hidden rounded-3xl border border-border bg-muted shadow-lg shadow-primary/5"
          onTouchStart={(event) => {
            touchStartX.current = event.touches[0].clientX;
          }}
          onTouchEnd={handleTouchEnd}
        >
          {stage}
          <OpenGalleryPill
            total={total}
            onClick={() => setLightboxIndex(selected)}
            className="bottom-3 left-3"
          />
          <PhotoCounter current={selected + 1} total={total} className="bottom-3 right-3" />
        </div>

        {total > 1 && (
          <div
            ref={mobileStripRef}
            className="mt-2 flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            {mobileThumbs.map((photo, offset) => {
              const index = mobileStart + offset;
              const isLast = offset === mobileThumbs.length - 1;
              return (
                <div key={photo.id} data-active={index === selected} className="shrink-0 snap-start">
                  <Thumbnail
                    photo={photo}
                    index={index}
                    total={total}
                    title={title}
                    selected={index === selected}
                    overflowCount={isLast && mobileHidden > 0 ? mobileHidden : undefined}
                    onSelect={select}
                    onOpenOverflow={(overflowIndex) => setLightboxIndex(overflowIndex)}
                    className="h-20 w-28"
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {lightboxIndex !== null && (
        <PhotoGalleryLightbox
          photos={lightboxImages}
          startIndex={lightboxIndex}
          title={title}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
});
