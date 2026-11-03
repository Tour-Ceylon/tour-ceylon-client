"use client";

import { Check } from "lucide-react";

const defaultSteps = ["Trip Cart", "Traveler Info", "Payment Method", "Confirmation"];

export function Stepper({ current = 0, steps = defaultSteps }: { current: number; steps?: string[] }) {
  return (
    <div className="flex items-center justify-center gap-0 w-full max-w-xl mx-auto">
      {steps.map((step, i) => (
        <div key={step} className="flex items-center flex-1 last:flex-none">
          <div className="flex flex-col items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-colors ${
                i < current
                  ? "bg-primary border-primary text-primary-foreground"
                  : i === current
                  ? "border-primary text-primary bg-white"
                  : "border-border text-muted-foreground bg-white"
              }`}
              style={{ fontSize: "0.75rem" }}
            >
              {i < current ? <Check className="w-4 h-4" /> : i + 1}
            </div>
            <span
              className={`mt-1.5 text-center leading-tight sm:whitespace-nowrap ${
                i <= current ? "text-foreground" : "text-muted-foreground"
              }`}
              style={{ fontSize: "0.6875rem" }}
            >
              {step}
            </span>
          </div>
          {i < steps.length - 1 && (
            <div
              className={`flex-1 h-0.5 mx-2 mt-[-1rem] ${
                i < current ? "bg-primary" : "bg-border"
              }`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
