"use client";

import { MessageCircle, X } from "lucide-react";
import { useState } from "react";

export function HelpWidget() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {open && (
        <div className="mb-3 w-80 bg-white rounded-2xl shadow-xl border border-border p-5 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-primary" style={{ fontSize: "1rem" }}>Need help?</h3>
            <button onClick={() => setOpen(false)} className="p-1 hover:bg-muted rounded-lg">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
          <p className="text-muted-foreground mb-4" style={{ fontSize: "0.875rem" }}>
            Our travel experts are available 24/7 to help you plan the perfect Sri Lanka trip.
          </p>
          <div className="space-y-2">
            <button className="w-full py-2.5 rounded-xl bg-primary text-primary-foreground" style={{ fontSize: "0.875rem" }}>
              Start live chat
            </button>
            <button className="w-full py-2.5 rounded-xl border border-border text-foreground hover:bg-muted" style={{ fontSize: "0.875rem" }}>
              Email support
            </button>
            <button className="w-full py-2.5 rounded-xl border border-border text-foreground hover:bg-muted" style={{ fontSize: "0.875rem" }}>
              Browse FAQs
            </button>
          </div>
        </div>
      )}
      <button
        onClick={() => setOpen(!open)}
        className="w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl transition-shadow flex items-center justify-center"
      >
        <MessageCircle className="w-6 h-6" />
      </button>
    </div>
  );
}
