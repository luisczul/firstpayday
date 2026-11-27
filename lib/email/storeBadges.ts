// "Get the app" block with the App Store / Google Play badges, for email footers.
// Official badges as PNG (email clients don't render SVG), in public/badges, made by scripts/prepare-store-badges.mjs.
import { brand } from "@/lib/brand";
import { APP_STORE_URL, PLAY_STORE_URL, storeCopy } from "@/lib/stores";

const LANGS = ["en", "fr", "es", "pt"];

export function storeBadgesHtml(locale?: string): string {
  const lang = locale && LANGS.includes(locale) ? locale : "en";
  const t = storeCopy(lang);
  // Always the production host: preview deployments are behind Vercel auth, so images there wouldn't load.
  const img = (file: string) => `https://${brand.domain}/badges/${file}-${lang}.png`;
  const badge = (href: string, file: string, alt: string, width: number) =>
    `<a href="${href}" style="display:inline-block;margin:4px 4px 0 0;text-decoration:none"><img src="${img(file)}" alt="${alt}" width="${width}" height="40" style="display:block;border:0;height:40px;width:${width}px"></a>`;
  return (
    `<div style="text-align:center;margin-top:20px">` +
    `<p style="font-size:14px;font-weight:800;color:#3B2418;margin:0 0 8px">${t.getApp}</p>` +
    badge(APP_STORE_URL, "app-store", `${t.apple[0]} ${t.apple[1]}`.replace("' ", "'"), lang === "fr" ? 127 : 120) +
    badge(PLAY_STORE_URL, "google-play", `${t.google[0]} ${t.google[1]}`, lang === "en" ? 134 : 135) +
    `</div>`
  );
}
