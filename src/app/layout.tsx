import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";
import { TripProvider } from "@/context/TripContext";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkAppearance } from "@/lib/auth/clerkAppearance";
import { AuthSync } from "@/components/AuthSync";
import { ApiTokenProvider } from "@/components/ApiTokenProvider";
import { AuthModalProvider } from "@/components/auth/AuthModalProvider";
import { SplashProvider } from "@/context/SplashContext";
import { SplashScreen } from "@/components/SplashScreen";
import { SplashReveal } from "@/components/SplashReveal";
import { HERO_POSTER_SRC } from "@/components/home/heroImages";

/* The site's two typefaces, loaded ONCE here rather than per-component (every
   homepage section used to instantiate its own Playfair_Display with the
   same --font-playfair variable name — nine copies of one font). Each
   becomes a CSS variable on <html> below; globals.css's --font-sans/
   --font-display theme tokens are the only things any component should
   reference. Weights/styles here are the union of what every former
   per-component instance asked for, so nothing in the rendered page changes. */
const inter = Inter({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
  variable: "--font-inter",
});

const playfairDisplay = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-playfair",
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : "https://trt.lk");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Travel Ready Tours - Plan Sri Lanka with Confidence",
  description:
    "Build your perfect Sri Lanka trip in 3 simple steps. Curated tour packages, boutique stays, wildlife safaris, authentic experiences, and private transfers.",
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon.ico",
  },
  openGraph: {
    type: "website",
    siteName: "Travel Ready Tours",
    title: "Travel Ready Tours — Plan Sri Lanka with Confidence",
    description:
      "Curated Sri Lanka tour packages, boutique stays, wildlife safaris, local experiences, and private chauffeur transfers.",
    images: [
      {
        url: "/images/og-share.jpg",
        width: 1200,
        height: 630,
        alt: "Travel Ready Tours — Explore Sri Lanka",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Travel Ready Tours — Plan Sri Lanka with Confidence",
    description:
      "Curated Sri Lanka tour packages, boutique stays, wildlife safaris, local experiences, and private chauffeur transfers.",
    images: ["/images/og-share.jpg"],
  },
};

/* Runs synchronously while <body> is still being parsed - i.e. before the
   browser's first paint - and does two unrelated jobs that both have to happen
   this early.

   1. SCROLL. history.scrollRestoration = "manual" is the actual fix for landing
      mid-page on a refresh. The homepage's pinned sections (SafariSequence,
      StaysShowcase) size their wrappers in vh, so the document is already
      thousands of pixels tall before any data arrives - which is precisely
      what lets the browser restore a deep scroll offset. Then the section
      loaders swap for real content, every height changes, and the restored
      offset no longer points where the user was. Telling the browser to stop
      restoring is the only reliable cure; doing it from a useEffect is too
      late, because restoration happens before React runs.
      Note the trade-off: the browser will no longer restore scroll on a
      cross-document back/forward either. Next's App Router handles that itself
      for in-app navigation, so what is given up is the native restore on a
      hard back from an external page.

   2. SPLASH. Reads sessionStorage and stamps data-trt-splash="show" on <html>
      only on the first load of a session, so globals.css can decide pre-paint
      whether the overlay is visible. sessionStorage, not localStorage: the flag
      must die with the tab, so a fresh tab gets the splash again while
      in-session navigation and refreshes do not. A throw (Safari private mode,
      storage blocked) leaves the attribute unset, which fails safe - no splash
      rather than a 2.9MB GIF on every page load. The scroll fix above is
      deliberately OUTSIDE that try/catch and outside the flag check: a repeat
      visitor who never sees the splash must still land at the top. */
const BOOT = `(function(){try{if("scrollRestoration" in history){history.scrollRestoration="manual";}window.scrollTo(0,0);}catch(e){}try{var k="trt-splash-shown";if(!sessionStorage.getItem(k)){sessionStorage.setItem(k,"1");document.documentElement.setAttribute("data-trt-splash","show");}}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${playfairDisplay.variable}`}
    >
      <head>
        {/* 2.9MB of GIF: give it the earliest possible start so the overlay
            never shows a blank frame over #091620. */}
        <link
          rel="preload"
          as="image"
          type="image/gif"
          href="/images/splashscreen.gif"
          fetchPriority="high"
        />
        {/* The hero's poster frame - the one thing behind the splash whose
            absence would be visible the instant the overlay dissolves. It is
            the video's `poster`, the whole background on a phone or under
            reduced motion, and the first frame the splash waits on (see
            ScrollHero's heroReady signal) - the video itself is deliberately
            NOT preloaded here: a <link rel="preload" as="video"> would compete
            with the poster and the splash GIF for bandwidth on the one thing
            that actually needs to arrive fast. */}
        <link
          rel="preload"
          as="image"
          href={HERO_POSTER_SRC}
          fetchPriority="high"
        />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <SplashProvider>
          {/* Mounted at the root, outside every other provider: it must paint
              on whichever route the session happens to start on, and it must
              not wait on Clerk/TripContext to resolve before covering the
              screen. */}
          <SplashScreen />
          <SplashReveal>
            {/* One appearance config for every Clerk surface - sign-in, sign-up,
                the UserButton popover and the Manage account modal all inherit it.
                See src/lib/auth/clerkAppearance.ts. */}
            <ClerkProvider
              appearance={clerkAppearance}
              signInFallbackRedirectUrl="/"
              signUpFallbackRedirectUrl="/"
            >
              <TripProvider>
                <AuthModalProvider>
                  <ApiTokenProvider />
                  <AuthSync />
                  {children}
                </AuthModalProvider>
              </TripProvider>
            </ClerkProvider>
          </SplashReveal>
        </SplashProvider>
      </body>
    </html>
  );
}
