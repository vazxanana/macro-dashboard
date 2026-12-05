// Draws the installable-app icons, the favicon PNGs and the link-preview card from the Aureum Desk mark
// (assets/aureum-mark.svg: the site's navy tile, a dark planet lit on its edge inside a silver ring; docs/design/aureum-theme.md, section 2).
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
const DEFS = pick(/(<defs>[\s\S]*?<\/defs>)/, 'defs');
const RX = Number(pick(/id="aureum-tile"[^>]*\brx="([\d.]+)"/, 'tile radius'));
const PLANET = pick(/id="aureum-planet"[^>]*\bd="([^"]+)"/, 'planet path');
const RING = pick(/id="aureum-ring"[^>]*\bd="([^"]+)"/, 'ring path');
const BODY = pick(/<\/defs>([\s\S]*?)<\/svg>/, 'drawing');

// The mark (512 units) placed at x, y with side s: the SVG's own drawing, so the icons are the mark exactly.
const mark = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s / 512})">${BODY}</g>`;
const icon = (size, frac, bg) => {
  const s = size * frac, o = (size - s) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${DEFS}${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}${mark(o, o, s)}</svg>`;
};
// Notification badge (Android status bar): only the alpha channel counts, so a white tile with the planet and its ring cut out.
const badge = (size) => {
  const s = size * 0.86, o = (size - s) / 2, k = s / 512;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}"><mask id="m"><rect width="${size}" height="${size}" fill="#fff"/><path transform="translate(${o} ${o}) scale(${k})" fill="#000" d="${PLANET}"/><path transform="translate(${o} ${o}) scale(${k})" fill="none" stroke="#000" stroke-width="18" d="${RING}"/></mask><rect x="${o}" y="${o}" width="${s}" height="${s}" rx="${RX * k}" fill="#fff" mask="url(#m)"/></svg>`;
};

// Maskable icons keep the whole tile inside the 40 % safe circle: a square of side 0.56 reaches 0.396 at its corners
// (its rounded corners even less). The root icons are the old gold-terminal manifest's "any maskable" pair, so they follow it.
const ICONS = [
  // purpose "any": the tile on a transparent square (desktop docks / taskbars, shortcuts, notification icon)
  ['icons/icon-192.png', 192, icon(192, 0.88)],
  ['icons/icon-512.png', 512, icon(512, 0.88)],
  // purpose "maskable": full-bleed graphite, the tile inside the safe zone (Android crops to circle / squircle)
  ['icons/maskable-192.png', 192, icon(192, 0.56, BG)],
  ['icons/maskable-512.png', 512, icon(512, 0.56, BG)],
  // iOS home screen: opaque (iOS fills transparency with black), it rounds the corners itself
  ['icons/apple-touch-icon.png', 180, icon(180, 0.62, BG)],
  ['icons/favicon-32.png', 32, icon(32, 1)],
  ['icons/badge-96.png', 96, badge(96)],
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
<div class="wm">${SRC.replace(/<\?xml[^>]*>/, '')}<div class="t"><span class="au">Aureum</span><span class="dk">Desk</span></div></div>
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
