// The big pages carried their styles and scripts inside the page (the Desk: 2.1 MB, 570 KB compressed), so every visit downloaded all of it
// again: a page is revalidated, a file under /assets with ?v= is kept for a year. This step moves each large inline <style> and classic
// <script> of the built pages into /assets/pages/, at the same place in the page, so the order of rules and of scripts does not change
// (24 Dec 2026, owner: improvement 4 of 10). The source pages stay whole. Usage: node scripts/split-pages.mjs out   (before stamp-assets)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const PAGES = ['index.html', 'market-structure.html', 'macro-desk.html', 'backtest.html', 'live.html'];   // Astraea stays whole: its checks (scripts/audit/astraea-*) serve the page as one file
export const MIN = 6000;   // smaller blocks stay: a request of their own costs more than they weigh

// inside a <template> or a comment nothing is moved; a style of a <template> is not the page's
export function split(html, name, min = MIN) {
  const files = [], re = /<!--[\s\S]*?-->|<template\b[\s\S]*?<\/template>|<(style|script)\b([^>]*)>([\s\S]*?)<\/\1>/g;
  let n = 0;
  const page = html.replace(re, (all, tag, attrs, body) => {
    if (!tag || body.length < min) return all;
    if (tag === 'script' && (/\bsrc\s*=|\btype\s*=/.test(attrs) || /document\.currentScript|document\.write\s*\(/.test(body))) return all;
    if (tag === 'style' && /url\(\s*["']?(?!\/|data:|#|https?:|["']?\/)/.test(body)) return all;   // a relative address would change its meaning
    const file = `${name}-${String(++n).padStart(2, '0')}.${tag === 'style' ? 'css' : 'js'}`;
    files.push({ file, body: body.replace(/^\n/, '') });
    const a = attrs.trim() ? ' ' + attrs.trim() : '';
    return tag === 'style' ? `<link rel="stylesheet"${a} href="/assets/pages/${file}">` : `<script${a} src="/assets/pages/${file}"></script>`;
  });
  return { page, files };
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const out = process.argv[2] || 'out', dir = path.join(out, 'assets', 'pages');
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  let count = 0, kb = 0;
  for (const p of PAGES) {
    const f = path.join(out, p), r = split(fs.readFileSync(f, 'utf8'), p === 'index.html' || p === 'market-structure.html' ? 'desk' : p.replace('.html', ''));
    for (const x of r.files) { fs.writeFileSync(path.join(dir, x.file), x.body); kb += x.body.length / 1024; count++; }
    fs.writeFileSync(f, r.page);
  }
  console.log(`split-pages: ${count} blocks (${Math.round(kb)} KB) moved out of ${PAGES.length} pages`);
}
