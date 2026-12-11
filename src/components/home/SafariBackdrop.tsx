"use client";

import { useEffect, useRef, useState } from "react";
import {
  motion,
  useMotionTemplate,
  useScroll,
  useTransform,
} from "framer-motion";
import { useHydratedReducedMotion } from "@/components/motion/Reveal";
import {
  Binoculars,
  Camera,
  Compass,
  Leaf,
  Mountain,
  Palmtree,
  Sun,
} from "lucide-react";
import { useIsAtLeast } from "@/components/motion/useIsAtLeast";

/* ═══════════════════════════════════════════════════════════════════════════
   TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Ink. Navy at a whisper, so the shapes read as texture in the cream rather
 * than as content. Set once on each shape and never animated — see the note on
 * the parallax below.
 */
const STROKE_OPACITY = 0.075;

/**
 * Stroke weight in CSS pixels, held constant at every size.
 *
 * This is the one genuinely fiddly part. A lucide icon is a 24-unit viewBox, so
 * at 320px every unit is 13.3px and a `strokeWidth` of 1 would paint a 13px
 * slab. The fix is `vector-effect: non-scaling-stroke`, which takes the stroke
 * out of the scaling entirely: the number below is then a real pixel width
 * whatever the shape's size. It is applied to every descendant through the
 * NON_SCALING class rather than as a prop, because vector-effect is not an
 * inherited property and lucide only forwards strokeWidth to the root <svg>.
 */
const STROKE_PX = 1.75;
const NON_SCALING = "[&_*]:[vector-effect:non-scaling-stroke]";

/**
 * THE SHAPES.
 *
 *   kind     which glyph. "paw" is the small custom SVG below; everything else
 *            is a lucide outline icon.
 *   size     painted size in px (the longer edge).
 *   x, y     position as a percentage of the backdrop box. The shape is
 *            centred on it, so values at or past 0/100 are cropped by the
 *            section edge on purpose.
 *   rotate   resting rotation in degrees.
 *   shiftPx  how far it travels vertically across the whole section — the
 *            parallax. Negative drifts upward.
 *   driftDeg how much the rotation wanders across the section.
 *   mobile   kept in the three-shape mobile cut.
 *
 * PLACEMENT RULE, which is why these numbers look lopsided: the centre column
 * of the stage carries the photograph (roughly x 25-55%) and the text (x
 * 55-90%), the heading sits at the top of the text column, and the corner
 * thumbnails and caption own the bottom-left and bottom-right. So the shapes
 * live in the outer margins, in the band above the card group, and in the
 * middle of the long scroll where the stage is between slides. None sits
 * squarely behind a block of text.
 */
type ShapeKind =
  | "binoculars"
  | "palm"
  | "leaf"
  | "mountain"
  | "compass"
  | "sun"
  | "camera"
  | "paw";

type BackdropShape = {
  kind: ShapeKind;
  size: number;
  x: number;
  y: number;
  rotate: number;
  shiftPx: number;
  driftDeg: number;
  mobile: boolean;
};

const BACKDROP_SHAPES: BackdropShape[] = [
  // ── far left margin, down the length of the section ──────────────────
  { kind: "palm",       size: 380, x: -2,  y: 10, rotate: -12, shiftPx: -90, driftDeg: 4, mobile: true },
  { kind: "binoculars", size: 300, x: 7,   y: 38, rotate: 9,   shiftPx: 70,  driftDeg: -5, mobile: false },
  { kind: "paw",        size: 180, x: 4,   y: 62, rotate: -18, shiftPx: -55, driftDeg: 6, mobile: false },
  { kind: "mountain",   size: 420, x: -4,  y: 86, rotate: 5,   shiftPx: 100, driftDeg: -3, mobile: true },
  // ── far right margin ─────────────────────────────────────────────────
  { kind: "sun",        size: 340, x: 101, y: 16, rotate: 0,   shiftPx: 80,  driftDeg: 6, mobile: false },
  { kind: "compass",    size: 260, x: 94,  y: 44, rotate: -14, shiftPx: -75, driftDeg: 5, mobile: true },
  { kind: "leaf",       size: 300, x: 98,  y: 68, rotate: 22,  shiftPx: 60,  driftDeg: -6, mobile: false },
  { kind: "camera",     size: 230, x: 90,  y: 92, rotate: -8,  shiftPx: -45, driftDeg: 4, mobile: false },
  // ── the quiet band between slides, high above the card group ─────────
  { kind: "paw",        size: 200, x: 46,  y: 4,  rotate: 12,  shiftPx: 110, driftDeg: -4, mobile: false },
  { kind: "leaf",       size: 240, x: 68,  y: 24, rotate: -26, shiftPx: -65, driftDeg: 5, mobile: false },
];

/**
 * CUSTOM OUTLINE FILES.
 *
 * Drop an SVG in /public/safari-bg/, add it here, and it is rendered with the
 * same ink, the same non-scaling stroke and the same parallax as the icons
 * above — for the subjects lucide has no clean outline for, an elephant or a
 * leopard. Deliberately empty for now; see that folder's README.
 *
 * Each entry takes the same fields as a BACKDROP_SHAPES row plus the file name.
 */
type BackdropFile = BackdropShape & { file: string };
const BACKDROP_FILES: BackdropFile[] = [];

/** The mobile cut: three shapes, smaller, same ink. */
const MOBILE_SIZE_SCALE = 0.48;
const MOBILE_BREAKPOINT = 768;

/* ═══════════════════════════════════════════════════════════════════════════
   END OF TUNING CONSTANTS
   ═══════════════════════════════════════════════════════════════════════════ */

/**
 * Paw print: one pad and four toes, stroke only.
 *
 * Hand-drawn because no icon set carries it, and simple enough to be worth it —
 * five ellipses. Anything more complex than this (an elephant, a leopard)
 * belongs in BACKDROP_FILES as real artwork rather than being approximated
 * here.
 */
function PawPrint({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth={STROKE_PX}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      {/* pad */}
      <ellipse cx="24" cy="33" rx="11" ry="9" />
      {/* toes, inner pair higher than the outer pair */}
      <ellipse cx="13" cy="19" rx="4.4" ry="5.6" />
      <ellipse cx="21" cy="12" rx="4.4" ry="5.8" />
      <ellipse cx="29" cy="12" rx="4.4" ry="5.8" />
      <ellipse cx="37" cy="19" rx="4.4" ry="5.6" />
    </svg>
  );
}

const ICONS = {
  binoculars: Binoculars,
  palm: Palmtree,
  leaf: Leaf,
  mountain: Mountain,
  compass: Compass,
  sun: Sun,
  camera: Camera,
} as const;

function ShapeGlyph({ kind }: { kind: ShapeKind }) {
  if (kind === "paw") {
    return <PawPrint className={`${NON_SCALING} h-full w-full`} />;
  }
  const Icon = ICONS[kind];
  return (
    <Icon
      className={`${NON_SCALING} h-full w-full`}
      strokeWidth={STROKE_PX}
      aria-hidden="true"
    />
  );
}

/**
 * One drifting shape.
 *
 * TRANSFORM ONLY. Opacity is a static style and the stroke is a static style;
 * the scroll drives nothing but translate and rotate, so a scroll frame costs
 * a composite and never a repaint. No filters anywhere.
 */
function Shape({
  shape,
  progress,
  reduced,
  mobile,
  file,
}: {
  shape: BackdropShape;
  progress: ReturnType<typeof useScroll>["scrollYProgress"];
  reduced: boolean;
  mobile: boolean;
  file?: string;
}) {
  const size = mobile ? Math.round(shape.size * MOBILE_SIZE_SCALE) : shape.size;

  const y = useTransform(
    progress,
    [0, 1],
    reduced ? [0, 0] : [-shape.shiftPx / 2, shape.shiftPx / 2]
  );
  const rotate = useTransform(
    progress,
    [0, 1],
    reduced
      ? [shape.rotate, shape.rotate]
      : [shape.rotate - shape.driftDeg / 2, shape.rotate + shape.driftDeg / 2]
  );
  const transform = useMotionTemplate`translate(-50%, -50%) translate3d(0, ${y}px, 0) rotate(${rotate}deg)`;

  return (
    <motion.div
      aria-hidden="true"
      className="pointer-events-none absolute text-primary will-change-transform"
      style={{
        left: `${shape.x}%`,
        top: `${shape.y}%`,
        width: size,
        height: size,
        opacity: STROKE_OPACITY,
        transform,
      }}
    >
      {file ? (
        /* A real outline SVG from /public/safari-bg. Rendered as an <img>: it is
           pure decoration, it is not in the accessibility tree, and routing ten
           of these through the image optimiser would buy nothing.
           eslint-disable-next-line @next/next/no-img-element */
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={`/safari-bg/${file}`}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="h-full w-full object-contain"
        />
      ) : (
        <ShapeGlyph kind={shape.kind} />
      )}
    </motion.div>
  );
}

/**
 * SAFARI BACKDROP — large outlined safari shapes drifting behind the section.
 *
 * WHY IT IS ITS OWN ABSOLUTE BOX rather than styling on the section: the
 * section must not carry `overflow` on either axis. The safari sequence pins a
 * sticky stage inside it, and an overflow on an ancestor of a sticky element
 * makes that ancestor the scroll container and silently kills the pin — there
 * is a note to that effect on the section itself. So the clipping that keeps
 * these shapes from pushing the page sideways lives HERE, on a box that is
 * absolutely positioned and therefore not an ancestor of anything that sticks.
 *
 * Paint order: the section is `isolate`, so it is a stacking context, and this
 * box sits at -z-10 inside it. That puts the shapes after the section's own
 * cream background and before all of its content — which is exactly "behind
 * everything" without having to give a z-index to anything else.
 */
export function SafariBackdrop() {
  const ref = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const reduced = Boolean(useHydratedReducedMotion());
  const wideEnough = useIsAtLeast(MOBILE_BREAKPOINT);
  const mobile = !wideEnough;

  useEffect(() => {
    setMounted(true);
  }, []);

  /* The whole time the section is anywhere near the viewport: 0 as its top
     meets the viewport's bottom, 1 as its bottom meets the top. Its own
     useScroll, so it shares no motion value with the sequence's slide maths or
     the heading's entrance. */
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });

  const shapes = BACKDROP_SHAPES.filter((s) => !mobile || s.mobile);
  const files = BACKDROP_FILES.filter((s) => !mobile || s.mobile);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -z-10 overflow-hidden"
    >
      {mounted && (
        <>
          {shapes.map((shape, index) => (
            <Shape
              key={`${shape.kind}-${index}`}
              shape={shape}
              progress={scrollYProgress}
              reduced={reduced}
              mobile={mobile}
            />
          ))}
          {files.map((shape, index) => (
            <Shape
              key={`file-${shape.file}-${index}`}
              shape={shape}
              file={shape.file}
              progress={scrollYProgress}
              reduced={reduced}
              mobile={mobile}
            />
          ))}
        </>
      )}
    </div>
  );
}
