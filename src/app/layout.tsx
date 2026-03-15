import type { Metadata } from "next";
import "./globals.css";
import { TripProvider } from "@/context/TripContext";
import { PackageProvider } from "@/context/PackageContext";
import { ClerkProvider } from '@clerk/nextjs';
import { AuthSync } from '@/components/AuthSync';

export const metadata: Metadata = {
  title: "LankaVoyage - Plan Sri Lanka with Confidence",
  description:
    "Build your perfect Sri Lanka trip in 3 simple steps. We'll match you with the best stays, experiences, and guides.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>
          <PackageProvider>
            <TripProvider>
              <AuthSync />
              {children}
            </TripProvider>
          </PackageProvider>
        </body>
      </html>
    </ClerkProvider>
  );
}
