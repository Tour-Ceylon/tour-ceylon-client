# safari-bg

Outline SVGs for the Safari section's background texture
(`src/components/home/SafariBackdrop.tsx`).

The backdrop already draws binoculars, a palm, a leaf, a mountain, a compass, a
sun, a camera and a paw print from lucide plus one small hand-drawn SVG. This
folder is for the subjects no icon set carries cleanly — an **elephant**, a
**leopard**, a **safari jeep**.

## Adding one

1. Drop the file in here, e.g. `elephant.svg`.
2. Add a row to `BACKDROP_FILES` at the top of `SafariBackdrop.tsx`:

   ```ts
   const BACKDROP_FILES: BackdropFile[] = [
     { file: "elephant.svg", kind: "paw", size: 400, x: 6, y: 52,
       rotate: -8, shiftPx: 80, driftDeg: 4, mobile: false },
   ];
   ```

   `kind` is ignored for a file row — the artwork replaces the glyph — but the
   type wants a value, so any of them will do. Every other field means exactly
   what it does for the built-in shapes; the comment on `BACKDROP_SHAPES`
   explains each one.

The array is empty right now, so nothing here is loaded until you add a row.

## What the file should be

- **Stroke only, no fill.** `fill="none"` and `stroke="currentColor"` on the
  paths, so the shape picks up the navy ink and the opacity the component sets.
  A file with baked-in colours will ignore both and look wrong.
- **A square-ish viewBox**, since the component paints into a square box with
  `object-contain`.
- **No `stroke-width` baked in if you can avoid it** — `1.75` is applied by the
  component, and `vector-effect: non-scaling-stroke` keeps it at 1.75 real
  pixels however large the shape is drawn.
- **Optimised**: run it through SVGO. These are decoration; none of them should
  be more than a few KB.
- **Simple outlines.** They sit at 7.5% opacity behind a photograph and a block
  of text, so detail is wasted — the silhouette is the whole of it.

Every shape is `aria-hidden` and `pointer-events: none`, so nothing added here
reaches the accessibility tree or intercepts a click.
