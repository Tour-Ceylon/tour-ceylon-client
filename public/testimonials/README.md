# testimonials

Avatar photographs for the homepage traveller reviews
(`src/components/home/TravelerReviews.tsx`).

## What a file should be

- **Square images**, at least **160 x 160** — they are painted at 40px, so 160
  covers a 4x display with room to spare.
- **JPG or WebP.**
- Cropped to the face, centred. The avatar is a 40px circle; anything further
  away than head-and-shoulders disappears at that size.
- Keep them small — a few KB each is plenty at this size.

## Wiring one up

Add the path to the review's `avatar` field in
`src/components/home/reviewsData.ts`:

```ts
{
  id: "chen-wildlife",
  // ...
  avatar: "/testimonials/michael-chen.jpg",
}
```

`avatar` is optional and every review currently omits it, so each card draws a
navy disc with the traveller's initials in gold instead. That is the designed
fallback, not a broken state — adding a photograph is an improvement, never a
fix.

Avatars are decorative (`alt=""`, `aria-hidden`): the traveller's name is right
beside them as text, so repeating it in alt text would just be read twice.
