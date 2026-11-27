import { devices, expect, test } from "@playwright/test";

// "📲 Download app": the store on phones/tablets, both store badges on a computer.
const APP_STORE = "https://apps.apple.com/app/id6827221411";
const PLAY = "https://play.google.com/store/apps/details?id=app.firstpayday.android";

test("Download app on a computer shows both store badges; the page has badges, the Smart App Banner and a Play-first manifest", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Desktop Chrome"] });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveAttribute("content", "app-id=6827221411");
  await expect(page.locator(`main a[href="${APP_STORE}"]`).first()).toBeVisible();
  await expect(page.locator(`footer a[href="${PLAY}"]`)).toBeVisible();
  await expect(page.getByTestId("app-banner")).toHaveCount(0); // desktop: no banner

  await page.getByRole("button", { name: "Download app" }).click();
  const dialog = page.getByRole("dialog", { name: "Get the app" });
  await expect(dialog.locator(`a[href="${APP_STORE}"]`)).toBeVisible();
  await expect(dialog.locator(`a[href="${PLAY}"]`)).toBeVisible();
  // It covers the whole screen, above the header (not trapped inside the sticky header).
  expect(await dialog.evaluate((el) => el.parentElement === document.body && !el.closest("header"))).toBe(true);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);

  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.prefer_related_applications).toBe(true);
  expect(manifest.related_applications[0]).toMatchObject({ platform: "play", id: "app.firstpayday.android" });
  await ctx.close();
});

test("Android: app banner (in French on /fr) goes to Google Play and stays dismissed; the button opens Play", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  const page = await ctx.newPage();
  await page.goto("/fr");
  const banner = page.getByTestId("app-banner");
  await expect(banner).toContainText("Gratuit sur Google Play");
  await expect(banner.getByRole("link", { name: "Obtenir" })).toHaveAttribute("href", PLAY);

  await ctx.route("https://play.google.com/**", (r) => r.fulfill({ body: "store" }));
  const popup = ctx.waitForEvent("page");
  await page.getByRole("button", { name: "Télécharger l'app" }).click();
  await (await popup).waitForURL(/play\.google\.com/);

  await banner.getByRole("button", { name: "Fermer" }).click();
  await expect(banner).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Télécharger l'app" })).toBeVisible();
  await expect(page.getByTestId("app-banner")).toHaveCount(0);
  await ctx.close();
});

test("iPhone Safari: no custom banner (Apple's Smart App Banner does it); the button opens the App Store", async ({ browser }) => {
  const ctx = await browser.newContext({ ...devices["iPhone 13"] });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Download app" })).toBeVisible();
  await expect(page.getByTestId("app-banner")).toHaveCount(0);
  await ctx.route("https://apps.apple.com/**", (r) => r.fulfill({ body: "store" }));
  const popup = ctx.waitForEvent("page");
  await page.getByRole("button", { name: "Download app" }).click();
  await (await popup).waitForURL(/apps\.apple\.com/);
  await ctx.close();
});

test("the kids' board turns off the Smart App Banner", async ({ page }) => {
  await page.goto("/kids");
  await expect(page.locator('meta[name="apple-itunes-app"]')).toHaveCount(0);
});

test("the home-screen icon opens the right place: kids' board on a kids' tablet, parent admin otherwise", async ({ page, context }) => {
  const manifest = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifest.start_url).toBe("/start");
  await page.goto("/start");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  await context.addCookies([{ name: "kiosk_token", value: "any", url: page.url() }]);
  const res = await page.request.get("/start", { maxRedirects: 0 });
  expect(res.status()).toBe(307);
  expect(res.headers()["location"]).toMatch(/\/kids$/);
});
