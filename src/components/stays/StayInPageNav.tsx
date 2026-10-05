"use client";

import { DetailInPageNav, type InPageNavItem } from "@/components/detail/DetailInPageNav";

/** The stay detail page's sections, in the order they appear on the page. */
const NAV_ITEMS: readonly InPageNavItem[] = [
  { id: "overview",   label: "Overview"  },
  { id: "amenities",  label: "Amenities" },
  { id: "rooms",      label: "Rooms"     },
  { id: "reviews",    label: "Reviews"   },
  { id: "location",   label: "Location"  },
  { id: "policies",   label: "Policies"  },
  { id: "similar",    label: "Similar"   },
];

export function StayInPageNav() {
  return <DetailInPageNav items={NAV_ITEMS} />;
}
