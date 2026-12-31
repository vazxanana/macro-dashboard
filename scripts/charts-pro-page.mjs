import { fileURLToPath } from 'node:url';
// X Charts, build step (scripts/build.sh, after pwa.mjs). Usage: node scripts/charts-pro-page.mjs out
// out/charts-pro.html = charts-pro.html with (1) the Desk's drawing-tool styles (#ms-dr-css of market-structure.html) copied in,
// so the drawing layer (assets/ms-draw.js) has one source of styles, and (2) its own manifest (/pro.webmanifest), so /pro
// installs on a phone or desktop as an app of its own.
import fs from 'node:fs';
import path from 'node:path';

export function drawCss(ms) { return styleOf(ms, 'ms-dr-css'); }
// one of the Desk's style blocks by its id, copied as it is (the drawing tools' and, 4 Dec 2026, the paper account's)
function styleOf(ms, id) {
  const a = `<style id="${id}">`, i = ms.indexOf(a), j = ms.indexOf('</style>', i);
  if (i < 0 || j < 0) throw new Error(`charts-pro: #${id} missing in market-structure.html`);
  return a + ms.slice(i + a.length, j) + '</style>';
}
// the Desk's instrument table (@ms-inst marks: label, decimals, how a size is said), for the paper account: window.MS_INST
function instLib(ms) {
  const a = ms.indexOf('// @ms-inst:start'), b = ms.indexOf('// @ms-inst:end');
  if (a < 0 || b < a) throw new Error('charts-pro: the @ms-inst marks are missing in market-structure.html');
  const js = ms.slice(a, b); if (/<\/script/i.test(js)) throw new Error('charts-pro: the instrument table holds a closing script tag');
  return '<script id="ms-inst">\nwindow.MS_INST = (function () { \'use strict\';\n' + js + 'return INSTRUMENTS; })();\n</script>';
}
// (3, 4 Dec 2026) the Desk's structure engine (msAnalyze, msInternal, msCycle, msMosha, msNextSetup …: pure functions between the
// "@ms-engine" marks of market-structure.html), so the markups of assets/cp-markup.js read structure exactly as the Desk does
export function engine(ms) {
  const a = ms.indexOf('// @ms-engine:start'), b = ms.indexOf('// @ms-engine:end');
  if (a < 0 || b < a) throw new Error('charts-pro: the @ms-engine marks are missing in market-structure.html');
  const js = ms.slice(a, b); if (/<\/script/i.test(js)) throw new Error('charts-pro: the engine holds a closing script tag');
  return '<script id="ms-engine">\n' + js + '</script>';
}
// the Desk's indicator library (@ms-ind marks), wrapped so its helpers stay private: window.MS_IND_DEF, candle times in UTC (TZ 0)
function indLib(ms) {
  const a = ms.indexOf('// @ms-ind:start'), b = ms.indexOf('// @ms-ind:end');
  if (a < 0 || b < a) throw new Error('charts-pro: the @ms-ind marks are missing in market-structure.html');
  const js = ms.slice(a, b); if (/<\/script/i.test(js)) throw new Error('charts-pro: the indicator library holds a closing script tag');
  return '<script id="ms-ind">\nwindow.MS_IND_DEF = (function () { \'use strict\'; const TZ = 0;\n' + js + 'return IND_DEF; })();\n</script>';
}
export function page(src, ms) {
  const P = '<!-- @charts-pro:draw-css -->', E = '<!-- @charts-pro:engine -->'; if (!src.includes(P) || !src.includes(E)) throw new Error('charts-pro: placeholder missing');
  return src.replace(P, () => drawCss(ms) + '\n' + styleOf(ms, 'ms-pp-css') + '\n' + styleOf(ms, 'ms-sa-css')).replace(E, () => engine(ms) + '\n' + indLib(ms) + '\n' + instLib(ms));
}
// Keep account verification, appearance and chart inputs on the initial path.
// Templates preserve stamped URLs without competing with chart scripts.
export function deferPanels(html) {
  return html.replace(/<script\b[^>]*\bsrc="\/assets\/(?:aureum-suite\.mjs|desk-chat\.js|cp-fund\.js|companion-(?:neural|research|avatar|library)\.js|global-companion\.js)"[^>]*><\/script>/g,
    tag => '<template data-xc-panel>' + tag + '</template>');
}
export function manifest(html) {
  html = html.replace('/icons/polaris-v1-apple-touch-icon.png', '/icons/charts/polaris-v1-apple-touch-icon.png');
  let n = 0; html = html.replace(/<link\b[^>]*\brel=["']manifest["'][^>]*>/i, () => { n++; return '<link rel="manifest" href="/pro.webmanifest">'; })
    .replace(/<meta\b[^>]*\bname=["']apple-mobile-web-app-title["'][^>]*>/i, () => { n++; return '<meta name="apple-mobile-web-app-title" content="X Charts">'; });
  if (n !== 2) throw new Error(`charts-pro: expected 2 head changes, made ${n}`);
  return deferPanels(html);
}
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const out = path.resolve(process.argv[2] || 'out'), f = path.join(out, 'charts-pro.html');
  if (process.argv[3] === '--manifest') { fs.writeFileSync(f, manifest(fs.readFileSync(f, 'utf8'))); console.log('charts-pro: manifest'); }
  else { fs.writeFileSync(f, page(fs.readFileSync('charts-pro.html', 'utf8'), fs.readFileSync('market-structure.html', 'utf8'))); console.log('charts-pro: page built'); }
}
