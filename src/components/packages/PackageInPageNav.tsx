"use client";

import { DetailInPageNav, type InPageNavItem } from "@/components/detail/DetailInPageNav";

/** The package detail page's sections, in the order they appear on the page. */
const NAV_ITEMS: readonly InPageNavItem[] = [
  { id: "overview",    label: "Overview"  },
  { id: "route",       label: "Route" },
  { id: "itinerary",   label: "Itinerary"     },
  { id: "hotels",      label: "Hotels" },
  { id: "transport",   label: "Transport"   },
  { id: "inclusions",  label: "Inclusions"  },
  { id: "reviews",     label: "Reviews"  },
  { id: "faq",         label: "FAQ"   },
];

export function PackageInPageNav() {
  return <DetailInPageNav items={NAV_ITEMS} />;
}
