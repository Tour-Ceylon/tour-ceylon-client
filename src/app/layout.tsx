import type { Metadata } from "next";
import "./globals.css";
import { TripProvider } from "@/context/TripContext";
import { ClerkProvider } from "@clerk/nextjs";
import { AuthSync } from "@/components/AuthSync";
import { ApiTokenProvider } from "@/components/ApiTokenProvider";
import { AuthModalProvider } from "@/components/auth/AuthModalProvider";
import { WishlistProvider } from "@/context/WishlistContext";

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
    <ClerkProvider
      signInFallbackRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
    >
      <html lang="en">
        <body>
          <TripProvider>
            <AuthModalProvider>
              <WishlistProvider>
                <ApiTokenProvider />
                <AuthSync />
                {children}
              </WishlistProvider>
            </AuthModalProvider>
          </TripProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
