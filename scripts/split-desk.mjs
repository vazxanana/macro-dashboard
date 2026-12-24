// A lighter Home (24 Dec 2026, number 9 of the owner's best ten). Usage: node scripts/split-desk.mjs out/index.html out/market-structure.html, right after hoist-styles.
// The Desk is one 2 MB page, and a page is downloaded again after every change. This step moves its long style blocks and scripts into files of
// their own under out/assets/desk/: they are versioned by stamp-assets, so a browser keeps each one until that one changes, and they come side by side.
// Order is everything: neighbouring <style> blocks of the head become ONE stylesheet at the place of the first, and a script of the body stays a plain blocking script
// at its own place, so the cascade and the order of execution are the same. The page sources stay as they are: edit market-structure.html, never these files.
import fs from 'node:fs';
import path from 'node:path';

// CSS without its comments and indentation; strings and url() are kept as they are
export function slim(css) {
  return css.replace(/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|url\([^"')]*\)|\/\*[\s\S]*?\*\/|\s*\n\s*/g, (m) => (m.startsWith('/*') ? '' : /^\s/.test(m) ? '\n' : m));
}
const OWN = new Set(['ms-mosha-css']);   // read by a script (assets/desk-trades.js `styles`): a file and a link of its own, with its id
const MIN = 9000;   // a shorter one is not worth a request
export function split(html) {
  const files = {}, end = html.search(/<\/head\s*>/i); if (end < 0) return { html, files };
  let n = 0;
  // the head: runs of <style> with nothing but white space and comments between them. A block with a media attribute stays where it is
  const TOK = /<!--[\s\S]*?-->|<(script|template)\b[^>]*>[\s\S]*?<\/\1\b[^>]*>|<style((?:\s+id="[^"]*")?)\s*>([\s\S]*?)<\/style\b[^>]*>|<[a-z][^>]*>|[^<\s][^<]*/gi, head = html.slice(0, end);
  const runs = []; let run = null, m;
  while ((m = TOK.exec(head))) { if (m[0].startsWith('<!--')) continue; if (m[3] == null) { run = null; continue; } const own = OWN.has((/id="([^"]*)"/.exec(m[2] || '') || [])[1]); if (!run || own) runs.push(run = { a: m.index, css: [], ids: [], own }); run.b = m.index + m[0].length; run.css.push(m[3]); const id = /id="([^"]*)"/.exec(m[2] || ''); if (id) run.ids.push(id[1]); if (own) run = null; }
  let out = '', at = 0;
  for (const r of runs) { const css = slim(r.css.join('\n')).trim() + '\n'; if (css.length < MIN) continue; const f = `desk-${++n}.css`; files[f] = css; out += head.slice(at, r.a) + `<link rel="stylesheet"${r.own ? ` id="${r.ids[0]}"` : ''} href="/assets/desk/${f}">`; at = r.b; }
  out += head.slice(at);
  // the body: long classic scripts without a type
  let k = 0; const body = html.slice(end).replace(/<!--[\s\S]*?-->|<script((?:\s+id="[^"]*")?)\s*>([\s\S]*?)<\/script\b[^>]*>|<script\b[^>]*>[\s\S]*?<\/script\b[^>]*>|<template\b[\s\S]*?<\/template\s*>/gi, (t, id, js) => {
    if (js == null || js.length < MIN) return t; const name = /id="ms-([^"]*)"/.exec(id || ''), f = name ? `desk-${name[1]}.js` : `desk-part-${++k}.js`; files[f] = js.trim() + '\n'; return `<script${id || ''} src="/assets/desk/${f}"></script>`;
  });
  return { html: out + body, files };
}
if (process.argv[1] && process.argv[1].endsWith('split-desk.mjs')) {
  const pages = process.argv.slice(2), dir = path.join(path.dirname(pages[0]), 'assets', 'desk'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  for (const p of pages) { const r = split(fs.readFileSync(p, 'utf8')); fs.writeFileSync(p, r.html); for (const [f, t] of Object.entries(r.files)) fs.writeFileSync(path.join(dir, f), t); console.log(`split-desk: ${path.basename(p)} ${Math.round(r.html.length / 1024)} KB, ${Object.keys(r.files).length} files`); }
}
