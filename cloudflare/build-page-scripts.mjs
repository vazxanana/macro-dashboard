import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

const hash = text => "'sha256-" + createHash('sha256').update(text.replace(/\r\n?/g, '\n')).digest('base64') + "'";
const actions = {
  'index.html': "this.parentNode.classList.add('ofl-off')",
  'market-structure.html': "this.parentNode.classList.add('ofl-off')",
  'backtest.html': 'print()'
};

// Only trusted checkout files are read. Never derive an allowlist from an HTTP response.
export function scriptPolicy(name, html) {
  const hashes = new Set();
  const blocks = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];
  if (blocks.length !== (html.match(/<\/script\s*>/gi) || []).length)
    throw new Error('Unmatched script tags in ' + name);
  for (const [, attrs, body] of blocks) {
    if (!/\ssrc\s*=/i.test(attrs) && body.trim()) hashes.add(hash(body));
  }
  const action = Object.hasOwn(actions, name) && actions[name];
  const attr = action && html.includes('onclick="' + action + '"') ? "'unsafe-hashes' " + hash(action) : "'none'";
  const fallback = html.includes('https://cdn.jsdelivr.net/npm/lightweight-charts@4.1.3/dist/lightweight-charts.standalone.production.js')
    ? ' https://cdn.jsdelivr.net/npm/lightweight-charts@4.1.3/dist/lightweight-charts.standalone.production.js' : '';
  // the Python runtime (16 Dec 2026): a page whose script tag marks data-py-runtime loads Pyodide from jsDelivr, a pinned version,
  // and WebAssembly needs 'wasm-unsafe-eval' (not 'unsafe-eval': no JavaScript eval is allowed)
  const py = /\sdata-py-runtime\b/i.test(html) ? " https://cdn.jsdelivr.net 'wasm-unsafe-eval'" : '';
  // Studio's noise removal (23 Dec 2026, assets/vendor/rnnoise): WebAssembly from this site's own files, no other host
  const wasm = !py && /\sdata-wasm\b/i.test(html) ? " 'wasm-unsafe-eval'" : '';
  // Cloudflare's own visitor counter (22 Dec 2026, owner: count the visitors). Cloudflare adds the tag to each page; it sets no cookie. Only
  // that one script's folder is allowed. The bot check it adds as inline code changes with each visit, so it cannot be named here and stays blocked
  const count = ' https://static.cloudflareinsights.com/beacon.min.js/';
  return "script-src 'self'" + count + fallback + py + wasm + [...hashes].map(h => ' ' + h).join('') + '; script-src-attr ' + attr;
}

export function build(dir = new URL('../out/', import.meta.url)) {
  const pages = {};
  for (const name of readdirSync(dir).filter(n => n.endsWith('.html')).sort()) {
    pages['/' + name] = scriptPolicy(name, readFileSync(new URL(name, dir), 'utf8'));
  }
  if (!pages['/index.html'] || !pages['/404.html']) throw new Error('Missing built pages');
  return pages;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL('./src/page-scripts.json', import.meta.url), JSON.stringify(build(), null, 2) + '\n');
}
