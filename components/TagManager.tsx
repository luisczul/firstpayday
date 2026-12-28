"use client";

import { useEffect } from "react";

const GTM_ID = "GTM-5Q3ML937";

/**
 * Google Tag Manager, for the public marketing pages only (landing, pricing, guides, legal).
 * It is deliberately not in the root layout: the parent app, the kids' board and the control
 * panel never render it, and it does nothing inside the native apps. See the privacy page.
 */
export function TagManager() {
  useEffect(() => {
    const w = window as unknown as {
      dataLayer?: unknown[];
      FirstPaydayAndroid?: unknown;
      webkit?: { messageHandlers?: { pullRefresh?: unknown } };
    };
    // Inside the iOS / Android apps: no tags.
    if (w.FirstPaydayAndroid || w.webkit?.messageHandlers?.pullRefresh) return;
    if (document.getElementById("gtm-loader")) return;
    w.dataLayer = w.dataLayer || [];
    w.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
    const s = document.createElement("script");
    s.id = "gtm-loader";
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
    document.head.appendChild(s);
  }, []);
  return null;
}
