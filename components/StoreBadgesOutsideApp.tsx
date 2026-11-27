"use client";

import { useEffect, useState } from "react";
import { StoreBadges } from "@/components/StoreBadges";
import { inInstalledApp, storeCopy } from "@/lib/stores";

/** Store badges that only appear in a browser, never inside the installed or native app. */
export function StoreBadgesOutsideApp({
  lang,
  size = "sm",
  className = "",
  heading = false,
}: {
  lang?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Show a small "Get the app" line above the badges. */
  heading?: boolean;
}) {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(!inInstalledApp()), []);
  if (!show) return null;
  return (
    <div className={className} data-testid="store-badges">
      {heading ? <p className="mb-2 text-sm font-bold text-ink-soft">📲 {storeCopy(lang).getApp}</p> : null}
      <StoreBadges lang={lang} size={size} className={className.includes("justify-center") ? "justify-center" : ""} />
    </div>
  );
}
