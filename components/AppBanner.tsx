"use client";

import { useEffect, useState } from "react";
import { AppleMark, PlayMark } from "@/components/StoreBadges";
import { brand } from "@/lib/brand";
import { detectStore, inInstalledApp, storeCopy, storeUrl, type Store } from "@/lib/stores";

const DISMISS_KEY = "fp.appBanner.dismissedAt";
const DISMISS_DAYS = 14;

/** Safari on iPhone/iPad shows Apple's own Smart App Banner (apple-itunes-app meta), so skip ours there. */
function isIosSafari(ua: string): boolean {
  return /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua);
}

/**
 * Top "get the app" banner on phones and tablets: Google Play on Android, the App Store on
 * iOS browsers other than Safari. Dismissible for two weeks; never shown inside the app.
 */
export function AppBanner({ lang = "en" }: { lang?: string }) {
  const [store, setStore] = useState<Store | null>(null);

  useEffect(() => {
    if (inInstalledApp()) return;
    const ua = navigator.userAgent;
    const s = detectStore(ua, navigator.maxTouchPoints);
    if (!s || (s === "apple" && isIosSafari(ua))) return;
    try {
      const at = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0);
      if (at && Date.now() - at < DISMISS_DAYS * 86_400_000) return;
    } catch {
      // Storage blocked: just show it.
    }
    setStore(s);
  }, []);

  if (!store) return null;
  const t = storeCopy(lang);
  const dismiss = () => {
    setStore(null);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  return (
    <div data-testid="app-banner" className="flex items-center gap-3 border-b border-line bg-card px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
      <button type="button" onClick={dismiss} aria-label={t.close} className="flex h-8 w-6 shrink-0 items-center justify-center text-lg text-ink-soft">
        ×
      </button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/icons/192" alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-xl ring-1 ring-line" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate font-bold text-ink">{brand.name}</p>
        <p className="flex items-center gap-1 truncate text-xs text-ink-soft">
          {store === "apple" ? <AppleMark className="h-3 w-3" /> : <PlayMark className="h-3 w-3" />}
          {t.bannerSub[store]}
        </p>
      </div>
      <a
        href={storeUrl(store)}
        target="_blank"
        rel="noopener"
        className="shrink-0 rounded-full bg-maple px-4 py-1.5 text-sm font-black text-white"
      >
        {t.bannerCta}
      </a>
    </div>
  );
}
