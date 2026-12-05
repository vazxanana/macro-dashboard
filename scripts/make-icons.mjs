// Draws the installable-app icons, the favicon PNGs and the link-preview card from the Aureum Desk mark
// (assets/aureum-mark.svg: a planet lit on its edge inside a tilted ring, no tile; docs/design/aureum-theme.md, section 2).
// 5 Dec 2026, owner: "The logo let it be plain, without that square": the favicon and the email logo are the plain mark; the app
// icons keep a navy tile drawn here (a phone's home screen needs an opaque square: iOS fills transparency with black) with the
// mark in silver on it, and the link-preview card shows the silver mark on graphite.
// Run by hand when the mark changes, then commit the PNGs (the build only copies them):
//   NODE_PATH=$(npm root -g) node scripts/make-icons.mjs
// Needs Playwright (a dev tool, not a site dependency). Background = the graphite theme's dark --au-bg, #121315.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const BG = '#121315';
const dir = path.join(ROOT, 'icons');
fs.mkdirSync(dir, { recursive: true });

// The mark's own parts, read from the SVG so the icons can never drift from it.
const SRC = fs.readFileSync(path.join(ROOT, 'assets', 'aureum-mark.svg'), 'utf8');
const pick = (re, what) => { const m = SRC.match(re); if (!m) throw new Error('aureum-mark.svg: no ' + what); return m[1]; };
const STYLE = pick(/(<style>[\s\S]*?<\/style>)/, 'style');
const DEFS = pick(/(<defs>[\s\S]*?<\/defs>)/, 'defs');
const VB = pick(/viewBox="([^"]+)"/, 'viewBox').split(/\s+/).map(Number);
const PLANET = pick(/id="aureum-planet"[^>]*\bd="([^"]+)"/, 'planet path');
const RING = pick(/id="aureum-ring"[^>]*\bd="([^"]+)"/, 'ring path');
const BODY = pick(/<\/defs>([\s\S]*?)<\/svg>/, 'drawing');

// The mark (its own viewBox) placed at x, y with side s. The silver colours need class "dk" on the root svg (head(size, true)):
// the gradients' stops are in <defs>, outside the drawing.
const glyph = (x, y, s, dark) => `<g${dark ? ' class="dk"' : ''} transform="translate(${x} ${y}) scale(${s / VB[2]}) translate(${-VB[0]} ${-VB[1]})">${BODY}</g>`;
// The app icons' tile, 512 units: the site's navy with a soft light at its top-left and a thin bright edge.
const TILE_DEFS = '<linearGradient id="t-g" x1="0" y1="0" x2="512" y2="512" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#2D4A8C"/><stop offset=".55" stop-color="#142243"/><stop offset="1" stop-color="#0A1226"/></linearGradient>'
  + '<radialGradient id="t-glow" cx="150" cy="96" r="330" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#B8CCFF" stop-opacity=".3"/><stop offset="1" stop-color="#B8CCFF" stop-opacity="0"/></radialGradient>';
const tile = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s / 512})"><rect width="512" height="512" rx="132" fill="url(#t-g)"/><rect width="512" height="512" rx="132" fill="url(#t-glow)"/><rect x="8" y="8" width="496" height="496" rx="124" fill="none" stroke="#FFFFFF" stroke-opacity=".14" stroke-width="8"/></g>`;
const head = (size, dark) => `<svg xmlns="http://www.w3.org/2000/svg"${dark ? ' class="dk"' : ''} width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${STYLE}<defs>${TILE_DEFS}</defs>${DEFS}`;
// an app icon: the tile with side frac x size, the silver mark on it, on bg (or transparent)
const icon = (size, frac, bg) => {
  const s = size * frac, o = (size - s) / 2, g = s * 0.84;
  return `${head(size, true)}${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}${tile(o, o, s)}${glyph(o + (s - g) / 2, o + (s - g) / 2, g, true)}</svg>`;
};
// the plain mark on a transparent square (the favicon)
const plain = (size) => `${head(size)}${glyph(0, 0, size, false)}</svg>`;
// Notification badge (Android status bar): only the alpha channel counts, so the plain mark in white.
const badge = (size) => {
  const g = size * 0.92, o = (size - g) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><g transform="translate(${o} ${o}) scale(${g / VB[2]}) translate(${-VB[0]} ${-VB[1]})"><path fill="#fff" d="${PLANET}"/><path fill="none" stroke="#fff" stroke-width="22" d="${RING}"/></g></svg>`;
};

// Maskable icons keep the whole tile inside the 40 % safe circle: a square of side 0.56 reaches 0.396 at its corners
// (its rounded corners even less). The root icons are the old gold-terminal manifest's "any maskable" pair, so they follow it.
const ICONS = [
  // purpose "any": the navy tile with the silver mark, on a transparent square (desktop docks / taskbars, shortcuts, notification icon)
  ['icons/icon-192.png', 192, icon(192, 0.88)],
  ['icons/icon-512.png', 512, icon(512, 0.88)],
  // purpose "maskable": full-bleed graphite, the tile inside the safe zone (Android crops to circle / squircle)
  ['icons/maskable-192.png', 192, icon(192, 0.56, BG)],
  ['icons/maskable-512.png', 512, icon(512, 0.56, BG)],
  // iOS home screen: opaque (iOS fills transparency with black), it rounds the corners itself
  ['icons/apple-touch-icon.png', 180, icon(180, 0.62, BG)],
  ['icons/favicon-32.png', 32, plain(32)],   // the plain mark, as the SVG favicon
  ['icons/badge-96.png', 96, badge(96)],
  // 5 Dec 2026 (owner: "Png"): the logo itself as large transparent PNGs, no square: navy for light backgrounds, silver for dark
  ['icons/aureum-logo.png', 1024, plain(1024)],
  ['icons/aureum-logo-silver.png', 1024, `${head(1024, true)}${glyph(0, 0, 1024, true)}</svg>`],
  // the old gold-terminal manifest (manifest.json, "any maskable") and gold-trading.html's icon links
  ['icon-192.png', 192, icon(192, 0.56, BG)],
  ['icon-512.png', 512, icon(512, 0.56, BG)],
];

// Link-preview card, 1200 x 630: flat graphite, the mark and the wordmark as the spec draws it, one plain line.
// Figtree is the site's font (assets/fonts, SIL OFL; one font on every page since 5 Dec 2026), so the card does not depend on installed fonts.
const font = path.join(ROOT, 'assets', 'fonts', 'figtree-latin-8330490a.woff2');
const CARD = `<!doctype html><html><head><style>
@font-face { font-family: FigtreeCard; src: url("data:font/woff2;base64,${fs.readFileSync(font).toString('base64')}") format("woff2"); font-weight: 100 900; }
html, body { margin: 0; width: 1200px; height: 630px; background: ${BG}; }
body { display: grid; place-items: center; font-family: FigtreeCard, sans-serif; color: #ECEDEF; }
.c { display: flex; flex-direction: column; align-items: center; gap: 30px; }
.wm { display: flex; align-items: center; gap: 30px; }
.wm svg { width: 132px; height: 132px; display: block; }
.t { display: flex; align-items: baseline; gap: 26px; }
.au { font-size: 84px; font-weight: 600; letter-spacing: -.02em; }
.dk { font-size: 84px; font-weight: 300; letter-spacing: -.01em; color: #B4B8BF; }
.line { font-size: 30px; font-weight: 400; color: #8E939B; letter-spacing: .01em; }
.rule { width: 72px; height: 2px; background: #9DB4D3; border-radius: 2px; }
</style></head><body><div class="c">
<div class="wm">${SRC.replace(/<\?xml[^>]*>/, '').replace('<svg ', '<svg class="dk" ')}<div class="t"><span class="au">Aureum</span><span class="dk">Desk</span></div></div>
<div class="rule"></div><div class="line">A paper-trading desk</div></div></body></html>`;

// Email logo (18 Nov 2026, owner: "aureum should have a image or logo for email"): the mark and the wordmark on one line in
// the graphite ink, transparent, drawn at 3x so it is sharp on phones; the emails show it at 195 x 32 (api/signup.js).
// A PNG because most mail apps do not show SVG. Served at https://aureumdesk.co.uk/icons/email-logo.png.
const LOGO = `<!doctype html><html><head><style>
@font-face { font-family: FigtreeCard; src: url("data:font/woff2;base64,${fs.readFileSync(font).toString('base64')}") format("woff2"); font-weight: 100 900; }
html, body { margin: 0; background: transparent; }
.wm { display: inline-flex; align-items: center; gap: 30px; padding: 0; font-family: FigtreeCard, sans-serif; height: 96px; width: 585px; box-sizing: border-box; }
.wm svg { width: 96px; height: 96px; display: block; }
.au { font-size: 62px; font-weight: 600; letter-spacing: -.02em; color: #16181B; }
.dk { font-size: 62px; font-weight: 300; letter-spacing: -.01em; color: #6B7280; margin-left: 16px; }
</style></head><body><div class="wm">${SRC.replace(/<\?xml[^>]*>/, '')}<div><span class="au">Aureum</span><span class="dk">Desk</span></div></div></body></html>`;

const b = await chromium.launch();
const page = await b.newPage({ deviceScaleFactor: 1 });
for (const [name, s, markup] of ICONS) {
  await page.setViewportSize({ width: s, height: s });
  await page.setContent(`<html><body style="margin:0;background:transparent">${markup}</body></html>`);
  await page.locator('svg').screenshot({ path: path.join(ROOT, name), omitBackground: true });
  console.log(name);
}
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(CARD, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
if (!(await page.evaluate(() => document.fonts.check('700 76px FigtreeCard')))) throw new Error('card: Figtree did not load');
await page.screenshot({ path: path.join(dir, 'og-card.png') });
console.log('icons/og-card.png');
await page.setViewportSize({ width: 900, height: 96 });
await page.setContent(LOGO, { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
const lw = await page.evaluate(() => Math.ceil(document.querySelector('.wm').getBoundingClientRect().width));
await page.setViewportSize({ width: 648, height: 96 });
if (lw > 648) throw new Error('email logo wider than 648 px: ' + lw);
await page.locator('.wm').screenshot({ path: path.join(dir, 'email-logo.png'), omitBackground: true });
console.log('icons/email-logo.png', lw + ' x 96');
await b.close();
