import { describe, expect, it } from "vitest";
import { detectStore } from "@/lib/stores";
import { storeBadgesHtml } from "./storeBadges";

describe("store badges", () => {
  it("links both stores with production-hosted, localized images", () => {
    const html = storeBadgesHtml("fr");
    expect(html).toContain("https://apps.apple.com/app/id6827221411");
    expect(html).toContain("https://play.google.com/store/apps/details?id=app.firstpayday.android");
    expect(html).toContain("https://firstpayday.app/badges/app-store-fr.png");
    expect(html).toContain("Téléchargez l'app");
  });
  it("falls back to English", () => {
    expect(storeBadgesHtml("de")).toContain("google-play-en.png");
    expect(storeBadgesHtml()).toContain("Get the app");
  });
  it("detects the store from the user agent", () => {
    expect(detectStore("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe("google");
    expect(detectStore("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)")).toBe("apple");
    expect(detectStore("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5)).toBe("apple"); // iPadOS
    expect(detectStore("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0)).toBeNull();
  });
});
