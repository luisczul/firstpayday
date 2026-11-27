import type { MetadataRoute } from "next";
import { brand } from "@/lib/brand";
import { APP_STORE_URL, PLAY_PACKAGE, PLAY_STORE_URL } from "@/lib/stores";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: brand.name,
    short_name: brand.name,
    description: brand.tagline,
    id: "/",
    // Kids' tablet → board, parent phone → admin (see app/start/route.ts).
    start_url: "/start",
    scope: "/",
    display: "standalone",
    background_color: "#FBF3E4",
    theme_color: "#B8431F",
    // Point Android's install prompt at the Play Store app instead of the web app.
    related_applications: [
      { platform: "play", url: PLAY_STORE_URL, id: PLAY_PACKAGE },
      { platform: "itunes", url: APP_STORE_URL },
    ],
    prefer_related_applications: true,
    icons: [
      { src: "/icons/192", sizes: "192x192", type: "image/png" },
      { src: "/icons/512", sizes: "512x512", type: "image/png" },
      { src: "/icons/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
