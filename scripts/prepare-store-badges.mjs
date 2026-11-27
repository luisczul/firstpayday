// Turns the official store badges into what the site and emails use.
// Sources (download into one folder, then run: node scripts/prepare-store-badges.mjs <folder>):
//   Apple:  https://toolbox.marketingtools.apple.com/api/v2/badges/download-on-the-app-store/black/{en-us,fr-ca,es-mx,pt-br}
//           saved as apple-<code>.svg
//   Google: https://play.google.com/intl/en_us/badges/static/images/badges/{en,fr,es-419,pt-br}_badge_web_generic.png
//           saved as google-<code>.png
// Output in public/badges: app-store-<lang>.svg (web), app-store-<lang>.png (email, SVG doesn't work there),
// google-play-<lang>.png (trimmed of Google's transparent margin, for both).
// PW_CHROMIUM: optional path to an already-downloaded Chromium.
import { copyFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";

const src = process.argv[2];
if (!src) throw new Error("usage: node scripts/prepare-store-badges.mjs <folder with the official files>");
const LANGS = { en: ["en-us", "en"], fr: ["fr-ca", "fr"], es: ["es-mx", "es-419"], pt: ["pt-br", "pt-br"] };
const out = "public/badges";

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const page = await browser.newPage({ deviceScaleFactor: 4 });
for (const [lang, [apple, google]] of Object.entries(LANGS)) {
  const svgPath = join(src, `apple-${apple}.svg`);
  copyFileSync(svgPath, `${out}/app-store-${lang}.svg`);
  await page.setContent(`<body style="margin:0;background:transparent">${readFileSync(svgPath, "utf8")}</body>`);
  await page.locator("svg").first().screenshot({ path: `${out}/app-store-${lang}.png`, omitBackground: true });

  const png = readFileSync(join(src, `google-${google}.png`)).toString("base64");
  const trimmed = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement("canvas");
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(img, 0, 0);
    const { data } = ctx.getImageData(0, 0, c.width, c.height);
    let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (data[(y * c.width + x) * 4 + 3] > 8) {
          x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
        }
    const o = document.createElement("canvas");
    o.width = x1 - x0 + 1;
    o.height = y1 - y0 + 1;
    o.getContext("2d").drawImage(c, x0, y0, o.width, o.height, 0, 0, o.width, o.height);
    return o.toDataURL("image/png").split(",")[1];
  }, png);
  const { writeFileSync } = await import("node:fs");
  writeFileSync(`${out}/google-play-${lang}.png`, Buffer.from(trimmed, "base64"));
}
await browser.close();
console.log("badges ready");
