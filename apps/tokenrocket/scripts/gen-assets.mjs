// ported from carmacars apps/carmacars/scripts/gen-assets.mjs
// The store app's icon, splash and store graphics, drawn from the site's own rocket mark (public/icon.svg) on the
// site's black, and the name in the site's display font on the Play Store feature graphic. Rendered with the web app's
// Playwright.
//
//   node scripts/gen-assets.mjs        writes assets/ (the inputs of `npx capacitor-assets generate`, which makes every
//                                      iOS and Android size once the native projects exist) and the Play Store graphics
//
// Outputs: assets/icon-only.png (1024, iOS), assets/icon-foreground.png and icon-background.png (1024, Android adaptive),
// assets/splash.png and splash-dark.png (2732), assets/notification/drawable-*/ic_stat_tokenrocket.png (Android status
// bar, white on transparent), store/android/play-icon-512.png and store/android/feature-graphic.png (1024 x 500).
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const APP = new URL('../', import.meta.url);
const WEB = new URL('../../../', import.meta.url);
const { chromium } = createRequire(new URL('package.json', WEB))('@playwright/test');
const font = readFileSync(new URL('src/fonts/space-grotesk-latin-wght-normal.woff2', WEB)).toString('base64');
const BLACK = '#0A0A0A';
// the rocket of public/icon.svg (180 by 180) without its rounded square, so the stores can apply their own mask
const ICON = readFileSync(new URL('public/icon.svg', WEB), 'utf8');
const ROCKET = ICON.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<rect [^>]*\/>/, '').replace(/font-family="[^"]*"/, 'font-family="Brand"');
// a white silhouette for the Android status bar: every fill white, the dark cut-outs left transparent
const MONO = ROCKET.replace(/<!--[^]*?-->/g, '').replace(/<(circle|text|ellipse)[^]*?(\/>|<\/text>)/g, '').replace(/fill="#[0-9a-fA-F]{6}"/g, 'fill="#FFFFFF"');
const square = (size, pad, { bg = BLACK, mono = false } = {}) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100">
  ${bg ? `<rect width="100" height="100" fill="${bg}"/>` : ''}
  <g transform="translate(${pad} ${pad}) scale(${(100 - 2 * pad) / 180})">${mono ? MONO : ROCKET}</g></svg>`;
const feature = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">
  <rect width="1024" height="500" fill="${BLACK}"/>
  <g transform="translate(150 110) scale(1.5)">${ROCKET}</g>
  <text x="440" y="250" font-family="Brand" font-weight="700" font-size="84" fill="#FFFFFF">TokenRocket</text>
  <text x="444" y="310" font-family="Brand" font-weight="500" font-size="30" fill="#a3a3a3">Web3 launch and growth services</text></svg>`;

const out = [
  ['assets/icon-only.png', square(1024, 6)],
  ['assets/icon-foreground.png', square(1024, 20, { bg: null })],
  ['assets/icon-background.png', `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><rect width="1024" height="1024" fill="${BLACK}"/></svg>`],
  ['assets/splash.png', square(2732, 38)],
  ['assets/splash-dark.png', square(2732, 38)],
  ...[['mdpi', 24], ['hdpi', 36], ['xhdpi', 48], ['xxhdpi', 72], ['xxxhdpi', 96]].map(([d, px]) =>
    [`assets/notification/drawable-${d}/ic_stat_tokenrocket.png`, square(px, 0, { bg: null, mono: true })]),
  ['store/android/play-icon-512.png', square(512, 6)],
  ['store/android/feature-graphic.png', feature]
];

// CHROME_PATH: a Chrome to use when Playwright's own browser of this version is not installed
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage();
for (const [file, svg] of out) {
  const w = Number(/width="(\d+)"/.exec(svg)[1]), h = Number(/height="(\d+)"/.exec(svg)[1]);
  mkdirSync(new URL(file.replace(/[^/]+$/, ''), APP), { recursive: true });
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><head><style>@font-face{font-family:Brand;font-weight:300 700;src:url(data:font/woff2;base64,${font}) format("woff2")}
    html,body{margin:0;background:transparent}svg{display:block}</style></head><body>${svg}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('body > svg').screenshot({ path: new URL(file, APP).pathname, omitBackground: !svg.includes(`fill="${BLACK}"`) });
}
await browser.close();
console.log('wrote', out.map((o) => o[0]).join(', '));
