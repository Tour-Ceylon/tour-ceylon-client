"use client";

import { Suspense } from "react";
import { Header } from "@/components/Header";
import { HelpWidget } from "@/components/HelpWidget";

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <Suspense
        fallback={
          <div className="sticky top-0 z-50 h-[109px] bg-white border-b border-border" />
        }
      >
        <Header />
      </Suspense>
      <main>{children}</main>
      <HelpWidget />

      <footer className="border-t border-border bg-white py-10 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <h4
                className="mb-3 text-foreground"
                style={{ fontSize: "0.875rem", fontWeight: 500 }}
              >
                Travel Ready Tours
              </h4>
              <p
                className="text-muted-foreground"
                style={{ fontSize: "0.8125rem", lineHeight: 1.6 }}
              >
                Your trusted companion for exploring Sri Lanka. We curate
                authentic experiences with local expertise.
              </p>
            </div>
            <div>
              <h4
                className="mb-3 text-foreground"
                style={{ fontSize: "0.875rem", fontWeight: 500 }}
              >
                Explore
              </h4>
              <ul className="space-y-1.5">
                {["Stays", "Experiences", "Safaris", "Transport", "Guides"].map(
                  (item) => (
                    <li key={item}>
                      <span
                        className="text-muted-foreground hover:text-foreground cursor-pointer"
                        style={{ fontSize: "0.8125rem" }}
                      >
                        {item}
                      </span>
                    </li>
                  )
                )}
              </ul>
            </div>
            <div>
              <h4
                className="mb-3 text-foreground"
                style={{ fontSize: "0.875rem", fontWeight: 500 }}
              >
                Destinations
              </h4>
              <ul className="space-y-1.5">
                {[
                  "Colombo",
                  "Kandy",
                  "Ella",
                  "Galle",
                  "Sigiriya",
                  "Yala",
                ].map((item) => (
                  <li key={item}>
                    <span
                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                      style={{ fontSize: "0.8125rem" }}
                    >
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h4
                className="mb-3 text-foreground"
                style={{ fontSize: "0.875rem", fontWeight: 500 }}
              >
                Support
              </h4>
              <ul className="space-y-1.5">
                {[
                  "Help Center",
                  "Cancellation Policy",
                  "Contact Us",
                  "Privacy Policy",
                  "Terms of Service",
                ].map((item) => (
                  <li key={item}>
                    <span
                      className="text-muted-foreground hover:text-foreground cursor-pointer"
                      style={{ fontSize: "0.8125rem" }}
                    >
                      {item}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div
            className="border-t border-border mt-8 pt-6 text-center text-muted-foreground"
            style={{ fontSize: "0.75rem" }}
          >
            &copy; 2026 Travel Ready Tours. All rights reserved. This is a wireframe
            prototype.
          </div>
        </div>
      </footer>
    </div>
  );
}
