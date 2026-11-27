// The native apps on the App Store and Google Play: links and badge wording, in one place
// for the public site, the parent app, the app banner and the emails.
import type { Locale } from "@/lib/i18n";

export const APP_STORE_ID = "6827221411";
export const PLAY_PACKAGE = "app.firstpayday.android";

export const APP_STORE_URL = `https://apps.apple.com/app/id${APP_STORE_ID}`;
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PLAY_PACKAGE}`;

export type Store = "apple" | "google";

export const storeUrl = (store: Store) => (store === "apple" ? APP_STORE_URL : PLAY_STORE_URL);

type StoreCopy = {
  /** Small line + big line on each badge. */
  apple: [string, string];
  google: [string, string];
  /** Heading next to the badges. */
  getApp: string;
  /** App banner: subtitle per store, and its button. */
  bannerSub: Record<Store, string>;
  bannerCta: string;
  close: string;
};

const COPY: Record<Locale, StoreCopy> = {
  en: {
    apple: ["Download on the", "App Store"],
    google: ["GET IT ON", "Google Play"],
    getApp: "Get the app",
    bannerSub: { apple: "Free on the App Store", google: "Free on Google Play" },
    bannerCta: "Get",
    close: "Close",
  },
  fr: {
    apple: ["Télécharger dans l'", "App Store"],
    google: ["DISPONIBLE SUR", "Google Play"],
    getApp: "Téléchargez l'app",
    bannerSub: { apple: "Gratuit sur l'App Store", google: "Gratuit sur Google Play" },
    bannerCta: "Obtenir",
    close: "Fermer",
  },
  es: {
    apple: ["Descárgalo en el", "App Store"],
    google: ["DISPONIBLE EN", "Google Play"],
    getApp: "Descarga la app",
    bannerSub: { apple: "Gratis en el App Store", google: "Gratis en Google Play" },
    bannerCta: "Obtener",
    close: "Cerrar",
  },
  pt: {
    apple: ["Baixar na", "App Store"],
    google: ["DISPONÍVEL NO", "Google Play"],
    getApp: "Baixe o app",
    bannerSub: { apple: "Grátis na App Store", google: "Grátis no Google Play" },
    bannerCta: "Obter",
    close: "Fechar",
  },
};

export function storeCopy(lang: string | undefined): StoreCopy {
  return COPY[(lang ?? "en") as Locale] ?? COPY.en;
}

/** Which store this browser belongs to (null on desktop). */
export function detectStore(ua: string, maxTouchPoints = 0): Store | null {
  if (/android/i.test(ua)) return "google";
  if (/iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && maxTouchPoints > 1)) return "apple";
  return null;
}

/** Already inside the installed web app or the native app: no need to offer a download. */
export function inInstalledApp(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true ||
    /\bFirstPaydayApp\//.test(navigator.userAgent)
  );
}
