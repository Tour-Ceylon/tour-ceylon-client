"use client";

import { MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

/** UI-3: only real channels. The old "live chat" and "FAQs" buttons did nothing, and "24/7" was not true. */
const SUPPORT_EMAIL = "support@travelreadytours.com";

export function HelpWidget() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed bottom-6 right-6 z-50">
      {open && (
        <div className="mb-3 w-80 max-w-[calc(100vw-3rem)] bg-white rounded-2xl shadow-xl border border-border p-5 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-primary" style={{ fontSize: "1rem" }}>Need help?</h3>
            <button onClick={() => setOpen(false)} className="p-1 hover:bg-muted rounded-lg" aria-label="Close help">
              <X className="w-4 h-4 text-muted-foreground" />
            </button>
          </div>
          <p className="text-muted-foreground mb-4" style={{ fontSize: "0.875rem" }}>
            Email our team and we will reply as soon as we can, or check on a request you have already sent.
          </p>
          <div className="space-y-2">
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="block w-full py-2.5 rounded-xl bg-primary text-primary-foreground text-center"
              style={{ fontSize: "0.875rem" }}
            >
              Email {SUPPORT_EMAIL}
            </a>
            <Link
              href="/requests"
              onClick={() => setOpen(false)}
              className="block w-full py-2.5 rounded-xl border border-border text-foreground hover:bg-muted text-center"
              style={{ fontSize: "0.875rem" }}
            >
              Track or cancel a request
            </Link>
          </div>
        </div>
      )}
      <button
        onClick={() => setOpen(!open)}
        aria-label="Help"
        aria-expanded={open}
        className="w-14 h-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:shadow-xl transition-shadow flex items-center justify-center"
      >
        <MessageCircle className="w-6 h-6" />
      </button>
    </div>
  );
}
