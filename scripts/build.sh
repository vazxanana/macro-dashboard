#!/bin/sh
# Builds out/. Run it locally and commit out/ (CI fails when out/ is stale). The Cloudflare Worker serves the committed
# out/ (cloudflare/wrangler.jsonc assets); nothing builds it on deploy.
set -e
mkdir -p out
cp -r market-structure.html manifest.json app.webmanifest pro.webmanifest sw.js offline.html 404.html icon-192.png icon-512.png icons robots.txt assets out/
# Pine draft validation uses a single immutable Worker. Bundle its exact
# interpreter and candle adapter so a deployed worker has no late-load imports.
{
  printf '%s\n' '/* Built from the Pine interpreter, HTF adapter and preflight. */' 'globalThis.window=globalThis;'
  cat assets/ms-script.js assets/astraea-htf.js
  printf '\n%s\n' 'delete globalThis.window;'
  cat assets/astraea-pine-preflight.js
} > out/assets/astraea-pine-preflight-worker.js
# Pine Run uses the same interpreter and adapter, without network imports.
{
  printf '%s\n' '/* Built from the Pine interpreter, HTF adapter and run protocol. */' 'globalThis.window=globalThis;'
  cat assets/ms-script.js assets/astraea-htf.js
  printf '\n%s\n' 'delete globalThis.window;'
  cat assets/astraea-pine-run-worker.js
} > out/assets/astraea-pine-run-worker.js
# Sampled quote paper sessions use a versioned dedicated worker, never the UI thread.
{
  printf '%s\n' '/* Built from the Pine interpreter and Charts Pro quote-paper protocol. */' 'globalThis.window=globalThis;'
  cat assets/ms-script.js
  printf '\n%s\n' 'delete globalThis.window;'
  cat assets/cp-pine-paper-worker.js
} > out/assets/cp-pine-paper-worker.js


cp market-structure.html out/index.html
node scripts/hoist-styles.mjs out/market-structure.html out/index.html
cp edge-lab.html backtest.html macro-desk.html out/
cp live.html tester.html out/
cp markets.html out/
cp security.txt out/   # RFC 9116, also at /.well-known/security.txt (rewrite in vercel.json)
node scripts/charts-pro-page.mjs out   # charts-pro.html (/pro) + the Desk's drawing-tool styles (1 Dec 2026)
node research/edge/build.mjs out
node scripts/veteran-index.mjs out
node scripts/self-host-fonts.mjs out
node scripts/pwa.mjs out
node scripts/charts-pro-page.mjs out --manifest   # /pro installs as an app of its own
node scripts/pwa.mjs out --version-only   # the worker's version must hash the pages as the steps above left them
node scripts/stamp-assets.mjs out
