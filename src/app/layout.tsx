import type { Metadata } from "next";
import "./globals.css";
import { TripProvider } from "@/context/TripContext";
import { ClerkProvider } from "@clerk/nextjs";
import { clerkAppearance } from "@/lib/auth/clerkAppearance";
import { AuthSync } from "@/components/AuthSync";
import { ApiTokenProvider } from "@/components/ApiTokenProvider";
import { AuthModalProvider } from "@/components/auth/AuthModalProvider";

export const metadata: Metadata = {
  title: "Travel Ready Tours - Plan Sri Lanka with Confidence",
  description:
    "Build your perfect Sri Lanka trip in 3 simple steps. We'll match you with the best stays, experiences, and guides.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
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
      </body>
    </html>
  );
}
