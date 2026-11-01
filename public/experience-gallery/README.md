# experience-gallery

Photographs for the homepage **Experience Gallery** (`src/components/home/ExperienceGallery.tsx`).

Drop twelve files in here, named `01.jpg` through `12.jpg`. The captions and alt
text that go with each number live in
`src/components/home/experienceGalleryData.ts` — match the photo to the caption,
not the other way round.

## What each photo needs to be

- **12 photos**, named `01` … `12`.
- **JPG, WebP or AVIF.** The filenames in the data file say `.jpg`; if you use
  another format, change the extension there to match.
- **About 1600px on the long side.** Larger is wasted — the biggest a card is
  ever painted is roughly 600px wide, and Next's image optimiser serves a
  downscaled copy.
- **A mix of portrait (4:5) and landscape (3:2).** The layout alternates between
  the two on purpose, and which card gets which is fixed in the component's
  `CARD_LAYOUT` table. Card numbers 1, 3, 5, 7, 9, 11 are drawn portrait and
  2, 4, 6, 8, 10, 12 landscape — feeding a landscape photo into a portrait slot
  will crop it to the middle.
- **A similar colour grade across the set.** They are seen four or five at a
  time, drifting past each other against a navy ground, so a single photo graded
  differently reads as a mistake rather than as variety.
- **Under 300KB each after optimisation.**

## Until the photos are here

Nothing breaks and nothing is fetched from the internet. Each card falls back to
a bright colour gradient — teal, sunset, tea green, gold, coral — carrying its
caption, so the cards stay clearly visible against the navy and the motion can
be judged before the real photographs arrive. The same fallback covers any
single photo that fails to load later.

---

## icons/

The ten glossy markers that rise between the card waves go in
`public/experience-gallery/icons/` as `01.png` through `10.png`.

- **Transparent PNG, about 256x256.** They are painted between 72 and 120px on
  a desktop and 49 to 80px on a phone, so 256 is enough for a retina screen.
- The subject order is fixed in `EXPERIENCE_GALLERY_ICONS`:
  `01` elephant, `02` tea leaf, `03` hill train, `04` palm tree, `05` island,
  `06` camera, `07` compass, `08` temple, `09` auto rickshaw, `10` wave.
- A glossy 3D render reads best here — these sit on a dark navy ground with a
  soft white/gold glow behind them.

**Until they are here**, each marker renders its emoji large on a glossy
translucent disc. That is the designed fallback, not a broken state, so the
scene is complete with the folder empty.
