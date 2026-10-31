"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/components/ui/utils";

/**
 * A full-screen photo viewer, shared by any detail page that has a gallery.
 *
 * WHY THE BLURRED BACKDROP. A lot of this catalogue's uploads are small —
 * 243x174, 255x156 — and the old page stretched whatever it had across a 21:9
 * hero, which turned a thumbnail into a blurry banner. This viewer refuses to
 * upscale: a photo is shown at its natural size at most, and a heavily blurred,
 * darkened copy of the same image fills the space behind it. A 243px-wide photo
 * then reads as a deliberate framed shot instead of a small picture lost in a
 * void.
 *
 * Mount it only while it is open — it locks body scroll and traps focus for as
 * long as it lives.
 */

export interface GalleryImage {
  id: string;
  url: string;
  /** Natural pixel size, when the API reported it. Caps how large we show it. */
  width?: number | null;
  height?: number | null;
  /**
   * The stored `alt_text`. Never rendered raw: in practice it holds upload
   * filenames ("2020-07-23.webp") and keyboard mash ("dadwadawd"). Pass it in
   * and `galleryCaption` decides whether it is worth showing.
   */
  rawAlt?: string | null;
}

const FILE_EXTENSION = /\.(jpe?g|png|webp|gif|avif|bmp|tiff?|svg|heic|heif)$/i;

/** Minimum length before a stored alt text is worth showing as a caption. */
const CAPTION_MIN_LENGTH = 12;

/**
 * Alt text we generate ourselves, because the stored alt text cannot be
 * trusted to describe anything.
 */
export function galleryAlt(title: string, index: number): string {
  return `${title} - photo ${index + 1}`;
}

/**
 * The stored alt text, but only when it looks like a human wrote a sentence:
 * it has a space, no file extension, and some length to it. Everything else
 * returns null and no caption is rendered.
 */
export function galleryCaption(rawAlt?: string | null): string | null {
  const text = (rawAlt ?? "").trim();
  if (text.length <= CAPTION_MIN_LENGTH) return null;
  if (!text.includes(" ")) return null;
  if (FILE_EXTENSION.test(text)) return null;
  return text;
}

/** True when a photo is too small to carry a large tile without being blown up. */
export function isLowResolution(photo: GalleryImage | undefined, minWidth = 400): boolean {
  if (!photo) return true;
  const width = Number(photo.width);
  if (!Number.isFinite(width) || width <= 0) return false; // unknown: give it the benefit of the doubt
  return width < minWidth;
}

const FOCUSABLE =
  'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

export function PhotoGalleryLightbox({
  photos,
  startIndex = 0,
  title,
  onClose,
}: {
  photos: GalleryImage[];
  /** Which photo to open on — the tile the user actually clicked. */
  startIndex?: number;
  /** Property name, used to build alt text and the dialog label. */
  title: string;
  onClose: () => void;
}) {
  const [index, setIndex] = useState(() =>
    Math.min(Math.max(0, startIndex), Math.max(0, photos.length - 1))
  );
  /* Drives the crossfade: cleared on every index change, set again on the next
     frame so the incoming photo fades up over the blurred backdrop. */
  const [shown, setShown] = useState(false);
  const [mounted, setMounted] = useState(false);

  const dialogRef = useRef<HTMLDivElement>(null);
  const thumbStripRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const touchStartX = useRef<number | null>(null);

  const total = photos.length;
  const photo = photos[index];

  const go = useCallback(
    (next: number) => {
      if (total === 0) return;
      setIndex(((next % total) + total) % total);
    },
    [total]
  );

  /* Portals need the DOM, and this component may render during SSR. */
  useEffect(() => setMounted(true), []);

  /* Remember who opened us so focus can go back there on close. */
  useEffect(() => {
    openerRef.current = document.activeElement as HTMLElement | null;
    return () => openerRef.current?.focus?.();
  }, []);

  /* Lock body scroll, restoring whatever was there before. */
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  /* Initial focus goes inside the dialog, so the focus trap has somewhere to
     start and screen readers announce the dialog rather than the page behind. */
  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  useEffect(() => {
    setShown(false);
    const frame = requestAnimationFrame(() => setShown(true));
    return () => cancelAnimationFrame(frame);
  }, [index]);

  /* Preload the neighbours so arrowing through does not flash. */
  useEffect(() => {
    if (total < 2) return;
    [index - 1, index + 1].forEach((neighbour) => {
      const target = photos[((neighbour % total) + total) % total];
      if (!target?.url) return;
      const image = new window.Image();
      image.src = target.url;
    });
  }, [index, photos, total]);

  /* Keep the active thumbnail in view as the index moves. */
  useEffect(() => {
    const strip = thumbStripRef.current;
    const active = strip?.querySelector<HTMLElement>('[data-active="true"]');
    active?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }, [index]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
      return;
    }
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(index - 1);
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(index + 1);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      go(0);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      go(total - 1);
      return;
    }
    if (event.key !== "Tab") return;

    /* Focus trap: Tab cycles within the dialog and never escapes to the page
       underneath, which is still there and still scrollable-by-focus. */
    const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === dialogRef.current)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const handleTouchEnd = (event: React.TouchEvent) => {
    const start = touchStartX.current;
    touchStartX.current = null;
    if (start === null) return;
    const delta = event.changedTouches[0].clientX - start;
    if (Math.abs(delta) < 40) return;
    go(delta > 0 ? index - 1 : index + 1);
  };

  /* Never bigger than the file actually is: the cap is the natural size, and
     the viewport only ever makes it smaller. */
  const imageStyle = useMemo<React.CSSProperties>(() => {
    const naturalWidth = Number(photo?.width);
    const naturalHeight = Number(photo?.height);
    return {
      maxWidth:
        Number.isFinite(naturalWidth) && naturalWidth > 0 ? `min(100%, ${naturalWidth}px)` : "100%",
      maxHeight:
        Number.isFinite(naturalHeight) && naturalHeight > 0
          ? `min(100%, ${naturalHeight}px)`
          : "100%",
    };
  }, [photo?.width, photo?.height]);

  if (!mounted || !photo) return null;

  const caption = galleryCaption(photo.rawAlt);

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} photo gallery`}
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className="fixed inset-0 z-[100] flex flex-col focus:outline-none"
    >
      {/* Backdrop. Clicking it closes. Deliberately not a button: the close
          button and Esc are the keyboard affordances, and a full-screen
          focusable element would just be a second stop in the focus trap. */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 bg-[color:var(--navy-dark)] opacity-95"
      />

      {/* Top bar: counter centred, close at the right. */}
      <div className="relative z-10 flex items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <span className="text-xs font-bold uppercase tracking-[0.2em] text-white/70 truncate">
          {title}
        </span>
        <span className="absolute left-1/2 -translate-x-1/2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-white backdrop-blur">
          {index + 1} / {total}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close photo gallery"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Stage */}
      <div
        className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-4 sm:px-16"
        /* The empty space around the photo is backdrop too, so a click there
           closes — but only when the click landed on this element itself and
           not on the photo or a control inside it. */
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
        onTouchStart={(event) => {
          touchStartX.current = event.touches[0].clientX;
        }}
        onTouchEnd={handleTouchEnd}
      >
        {/* The same photo, blurred and dimmed, filling the space behind the
            real one so a small image still looks framed rather than lost. */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={`blur-${photo.id}`}
            src={photo.url}
            alt=""
            className="h-full w-full scale-110 object-cover opacity-40 blur-2xl"
          />
        </div>

        <figure className="relative flex max-h-full min-h-0 flex-col items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={photo.id}
            src={photo.url}
            alt={galleryAlt(title, index)}
            style={imageStyle}
            className={cn(
              "min-h-0 rounded-xl object-contain shadow-2xl transition-opacity duration-200",
              shown ? "opacity-100" : "opacity-0"
            )}
          />
          {caption && (
            <figcaption className="max-w-xl text-center text-xs font-medium text-white/80">
              {caption}
            </figcaption>
          )}
        </figure>

        {total > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label="Previous photo"
              className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:left-4"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label="Next photo"
              className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white backdrop-blur transition-colors hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:right-4"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnail strip */}
      {total > 1 && (
        <div
          ref={thumbStripRef}
          className="relative z-10 flex gap-2 overflow-x-auto px-4 py-4 sm:justify-center sm:px-6"
        >
          {photos.map((item, itemIndex) => (
            <button
              key={item.id}
              type="button"
              data-active={itemIndex === index}
              onClick={() => go(itemIndex)}
              aria-label={`Show photo ${itemIndex + 1} of ${total}`}
              aria-current={itemIndex === index}
              className={cn(
                "h-14 w-20 shrink-0 overflow-hidden rounded-lg transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                itemIndex === index
                  ? "ring-2 ring-accent opacity-100"
                  : "opacity-50 hover:opacity-90"
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={item.url}
                alt=""
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}
