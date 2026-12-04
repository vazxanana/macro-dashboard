#!/bin/sh
# Builds out/. Run it locally and commit out/ (CI fails when out/ is stale). The Cloudflare Worker serves the committed
# out/ (cloudflare/wrangler.jsonc assets); nothing builds it on deploy.
set -e
mkdir -p out
cp -r market-structure.html manifest.json app.webmanifest pro.webmanifest sw.js offline.html icon-192.png icon-512.png icons robots.txt assets out/
cp market-structure.html out/index.html
node scripts/hoist-styles.mjs out/market-structure.html out/index.html
cp edge-lab.html backtest.html macro-desk.html out/
cp live.html out/
node scripts/charts-pro-page.mjs out   # charts-pro.html (/pro) + the Desk's drawing-tool styles (1 Dec 2026)
node scripts/equinox-page.mjs out   # equinox.html + the Desk's data reader, Mosha styles and replay card (23 Nov 2026)
node research/edge/build.mjs out
node scripts/veteran-index.mjs out
node scripts/self-host-fonts.mjs out
node scripts/pwa.mjs out
node scripts/charts-pro-page.mjs out --manifest   # /pro installs as an app of its own
node scripts/pwa.mjs out --version-only   # the worker's version must hash the pages as the steps above left them
node scripts/stamp-assets.mjs out
