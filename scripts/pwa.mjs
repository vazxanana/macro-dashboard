// Installable app, build step (scripts/build.sh, before stamp-assets.mjs). Usage: node scripts/pwa.mjs out
// 1. Every built page gets the app tags in its <head> (only the missing ones; the manifest and Apple icon links are normalised),
//    so the page sources need no hand edits: manifest, theme colour, iOS standalone tags, and /assets/pwa.js (registers sw.js;
//    stamp-assets then versions it like any asset).
// 2. out/sw.js gets VERSION = hash of everything the site serves (pages, assets, icons, manifest, offline page, the worker
//    itself), so any deploy that changes the site is a new worker and old caches go. Build env MX_SW_KILL=1 ships the kill switch.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ICON = '/icons/polaris-v1-apple-touch-icon.png';
// [find in <head>, tag, replace an existing one?]
const TAGS = [
  [/<link\b[^>]*\bhref=["'][^"']*\/assets\/mx-header-refinement\.css[^"']*["'][^>]*>/i, '<link rel="stylesheet" href="/assets/mx-header-refinement.css">', false],
  [/<link\b[^>]*\bhref=["'][^"']*\/assets\/mx-desk-glass\.css[^"']*["'][^>]*>/i, '<link rel="stylesheet" href="/assets/mx-desk-glass.css">', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/mx-header-refinement\.js[^"']*["'][^>]*>/i, '<script src="/assets/mx-header-refinement.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/mx-desk-glass\.js[^"']*["'][^>]*>/i, '<script src="/assets/mx-desk-glass.js" defer></script>', false],
  [/<link\b[^>]*\brel=["']manifest["'][^>]*>/i, '<link rel="manifest" href="/app.webmanifest">', true],
  [/<meta\b[^>]*\bname=["']theme-color["'][^>]*>/i, '<meta name="theme-color" content="#121315">', false],
  [/<link\b[^>]*\brel=["']apple-touch-icon["'][^>]*>/i, `<link rel="apple-touch-icon" href="${ICON}">`, true],
  [/<meta\b[^>]*\bname=["']apple-mobile-web-app-capable["'][^>]*>/i, '<meta name="apple-mobile-web-app-capable" content="yes">', false],
  [/<meta\b[^>]*\bname=["']mobile-web-app-capable["'][^>]*>/i, '<meta name="mobile-web-app-capable" content="yes">', false],
  [/<meta\b[^>]*\bname=["']apple-mobile-web-app-title["'][^>]*>/i, '<meta name="apple-mobile-web-app-title" content="Aureum Desk">', false],
  [/<meta\b[^>]*\bname=["']apple-mobile-web-app-status-bar-style["'][^>]*>/i, '<meta name="apple-mobile-web-app-status-bar-style" content="black">', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/pwa\.js[^"']*["'][^>]*>/i, '<script src="/assets/pwa.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/mx-ease\.js[^"']*["'][^>]*>/i, '<script src="/assets/mx-ease.js" defer></script>', false],   // reach and scrolling
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/desk-chat\.js[^"']*["'][^>]*>/i, '<script src="/assets/desk-chat.js" defer></script>', false],   // the owner's chat panel
  [/<link\b[^>]*\bhref=["'][^"']*\/assets\/companion\.css[^"']*["'][^>]*>/i, '<link rel="stylesheet" href="/assets/companion.css">', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/companion-neural\.js[^"']*["'][^>]*>/i, '<script src="/assets/companion-neural.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/companion-research\.js[^"']*["'][^>]*>/i, '<script src="/assets/companion-research.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/companion-avatar\.js[^"']*["'][^>]*>/i, '<script src="/assets/companion-avatar.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/companion-library\.js[^"']*["'][^>]*>/i, '<script src="/assets/companion-library.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/pet-desk\.js[^"']*["'][^>]*>/i, '<script src="/assets/pet-desk.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/pet-tasks\.js[^"']*["'][^>]*>/i, '<script src="/assets/pet-tasks.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/companion-more\.js[^"']*["'][^>]*>/i, '<script src="/assets/companion-more.js" defer></script>', false],   // speak, show a picture, search (25 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-market\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-market.js" defer></script>', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-voice\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-voice.js" defer></script>', false],   // accented trading words in live talk (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/companion-live\.js[^"']*["'][^>]*>/i, '<script src="/assets/companion-live.js" defer></script>', false],   // live talk (25 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/companion-session\.js[^"']*["'][^>]*>/i, '<script src="/assets/companion-session.js" defer></script>', false],   // a trading session with the pet (25 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-planner\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-planner.js" defer></script>', false],   // several chart parts in one message (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-mtf\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-mtf.js" defer></script>', false],   // a reading across timeframes (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-talk\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-talk.js" defer></script>', false],   // follow-ups and bad moments (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-recover\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-recover.js" defer></script>', false],   // "not that one", "why did that fail", "try again" (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-coach\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-coach.js" defer></script>', false],   // goals, habits and mistakes the person confirmed (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-strategy\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-strategy.js" defer></script>', false],   // rules from a Library document (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-indicators\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-indicators.js" defer></script>', false],   // indicators made from plain words (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-control\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-control.js" defer></script>', false],   // the chart and screen by words (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/saturn-proactive\.js[^"']*["'][^>]*>/i, '<script src="/assets/saturn-proactive.js" defer></script>', false],   // what the companion says unasked, from the reader's own context (29 Dec 2026)
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/global-companion\.js[^"']*["'][^>]*>/i, '<script src="/assets/global-companion.js" defer></script>', false],
  // Haze look: the reader's colour (Profile â†’ Colour) is on <html> before the first paint; blue when the reader has not chosen; sage needs no attribute
  [/<script\b[^>]*\bid=["']mx-tint["'][^>]*>/i, '<script id="mx-tint">try{var t=localStorage.getItem("mxTint")||"blue";if(/^(gold|blue|lilac|rose|red|black|pure|teal|copper|olive|plum|indigo|slate)$/.test(t))document.documentElement.dataset.tint=t}catch(e){}</script>', false],
  // light mode is the main one (owner, 3 Dec 2026: "the main one will be the white one"): a reader with no saved theme starts in
  // light, whatever the device says; a saved choice (Desk, Profile or a page's own switch) wins
  [/<script\b[^>]*\bid=["']mx-light["'][^>]*>/i, '<script id="mx-light">try{var p=JSON.parse(localStorage.getItem("msPrefs")||"{}")||{};if(!/^(dark|light|midnight|pro)$/.test(p.theme)){var R=document.documentElement;R.dataset.theme="light";delete R.dataset.themeAuto}}catch(e){document.documentElement.dataset.theme="light"}</script>', false],
  // the second theme (22 Dec 2026): the script sets data-look before the first paint when the reader chose it on the Profile
  [/<link\b[^>]*\bhref=["'][^"']*\/assets\/mx-deep\.css[^"']*["'][^>]*>/i, '<link rel="stylesheet" href="/assets/mx-deep.css">', false],
  [/<link\b[^>]*\bhref=["'][^"']*\/assets\/mx-liquid\.css[^"']*["'][^>]*>/i, '<link rel="stylesheet" href="/assets/mx-liquid.css">', false],
  [/<script\b[^>]*\bsrc=["'][^"']*\/assets\/mx-look\.js[^"']*["'][^>]*>/i, '<script src="/assets/mx-look.js"></script>', false],
];

// pages without the app tags: the two fallback pages, and the chart other websites put in a frame (its page is a chart and nothing
// else: no install, no chat panel, no companion, 23 Dec 2026)
export const NO_APP = /^(offline|404|embed)\.html$/;

// 23 Dec 2026: a data read that never answers gets a time limit (30 s to start answering, then 90 s for the rest) and fails, so its reader can ask again. One hung
// request froze every pane that shares it, also after the connection was back. First in the head: before any script that reads. Only GETs of the site's own data;
// saves, live streams (EventSource) and a request that brings its own signal are left alone.
export const NET = '<script id="mx-net">(function(){var F=window.fetch;if(!F||!window.AbortController)return;window.fetch=function(u,o){var own=false;try{if(typeof u==="string"&&!(o&&(o.signal||o.body||(o.method&&o.method!=="GET")))){var a=new URL(u,location.href);own=a.origin===location.origin&&/^\\/(cdata\\/|md\\/bars$|api\\/(me|status|profile|notify)$)/.test(a.pathname)}}catch(e){}if(!own)return F.apply(this,arguments);var c=new AbortController(),stop=function(){c.abort()},t=setTimeout(stop,3e4);return F.call(window,u,Object.assign({},o,{signal:c.signal})).then(function(r){clearTimeout(t);setTimeout(stop,9e4);return r},function(e){clearTimeout(t);throw e})}})()</script>';

// Returns the page with the app tags in its head; unchanged when there is no </head> or nothing is missing. Idempotent.
// Leave X Charts' on-demand scripts and the tester's own assistant intact.
// The version stamper also stamps inert script URLs inside these templates.
export function deferCompanion(html) {
  if (html.includes('data-companion-module')) return html;
  return html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i, head =>
    head.replace(/<script src="\/assets\/(pet-tasks|companion-live|companion-session|companion-more|saturn-planner|saturn-mtf|saturn-talk|saturn-coach|saturn-strategy|saturn-indicators|saturn-control|saturn-proactive|saturn-recover)\.js" defer><\/script>/g,
      (tag, name) => '<template data-companion-module="' + name + '">' + tag + '</template>'));
}
export function injectHead(html) {
  const end = html.search(/<\/head>/i);
  if (end < 0) return html;
  let head = html.slice(0, end);
  if (!/<script\b[^>]*\bid=["']mx-net["']/i.test(head)) { const m = /<meta\b[^>]*\bcharset=[^>]*>/i.exec(head) || /<head\b[^>]*>/i.exec(head); if (m) { const at = m.index + m[0].length; head = head.slice(0, at) + '\n' + NET + head.slice(at); } }
  const add = [];
  for (const [re, tag, replace] of TAGS) {
    if (re.test(head)) { if (replace) head = head.replace(re, tag); } else add.push(tag);
  }
  if (html.includes('id="v-profile"') && !head.includes('/assets/mx-profile-glass.css')) {
    add.push('<link rel="stylesheet" href="/assets/mx-profile-glass.css">');
  }
  if (html.includes('id="ms-u-body"') && !head.includes('/assets/owner-photos.js')) {
    add.push('<script defer src="/assets/owner-photos.js"></script>');
  }
  if (html.includes('id="ms-u-body"') && !head.includes('/assets/owner-users.css')) {
    add.push('<link rel="stylesheet" href="/assets/owner-users.css">');
  }
  if (html.includes('id="mk-grid"') && !head.includes('/assets/mx-markets-glass.css')) {
    add.push('<link rel="stylesheet" href="/assets/mx-markets-glass.css">');
  }
  if (!head.includes('/assets/mx-site-theme.css')) add.push('<link rel="stylesheet" href="/assets/mx-site-theme.css">');
  if (!head.includes('/assets/mx-site-theme.js')) add.push('<script defer src="/assets/mx-site-theme.js"></script>');
  if (!head.includes('/assets/aureum-suite.mjs')) add.push('<script type="module" src="/assets/aureum-suite.mjs"></script>');
  return head + (add.length ? `<!-- app tags: scripts/pwa.mjs -->\n${add.join('\n')}\n` : '') + html.slice(end);
}

const walk = (d) => fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]) : [];

// Hash of what the site serves. Data files (research/edge/*.json, veteran/*) are left out: their timestamps change every build.
export function siteVersion(out, swSource) {
  const rel = (f) => path.relative(out, f).split(path.sep).join('/');
  const files = walk(out).filter((f) => { const r = rel(f); return r !== 'sw.js' && (/\.html$/.test(r) || /^(assets|icons)\//.test(r) || /^(app\.webmanifest|pro\.webmanifest|manifest\.json|apple-touch-icon\.png)$/.test(r)); }).sort();
  const h = crypto.createHash('sha256').update(swSource);
  for (const f of files) h.update(rel(f) + '\0').update(fs.readFileSync(f)).update('\0');
  return h.digest('hex').slice(0, 12);
}

export function buildWorker(swSource, version, kill) {
  const a = /^const VERSION = '[^']*';$/m, b = /^const KILL = (?:true|false);$/m;
  if (!a.test(swSource) || !b.test(swSource)) throw new Error('pwa: sw.js has no VERSION / KILL line to stamp');
  return swSource.replace(a, `const VERSION = '${version}';`).replace(b, `const KILL = ${kill ? 'true' : 'false'};`);
}

// Only private app pages receive the build stamp and launch experience.
function privatePages(out, fn) {
  for (const file of walk(out)) {
    const rel = path.relative(out, file);
    if (!file.endsWith('.html') || rel.split(path.sep)[0] === 'welcome' || NO_APP.test(rel)) continue;
    const html = fs.readFileSync(file, 'utf8');
    const next = fn(html, rel);
    if (next !== html) fs.writeFileSync(file, next);
  }
}

export function stampOnly(out, env = process.env) {
  // Reset the embedded build number before hashing, including on repeated builds.
  out = path.resolve(out);
  privatePages(out, (html, rel) => {
    if (!html.includes('/assets/pwa.js')) return html;
    if (html.includes('data-polaris-build=')) return html.replace(/data-polaris-build="[^"]*"/, 'data-polaris-build=""');
    const charts = rel === 'charts-pro.html';
    const name = charts ? 'X Charts' : 'Aureum Desk';
    const mark = charts ? 'x-charts-silver' : 'aureum-gold';
    const launch = '<div id="pl-launch" class="pl-sky" aria-hidden="true" hidden><div class="pl-orbit"><img alt="" width="92" height="92" src="/assets/polaris/'+mark+'.svg"></div><strong>'+name+'</strong><span></span></div>';
    return html.replace(/<\/head>/i, '<link rel="stylesheet" href="/assets/polaris-centre.css"><script defer data-polaris-build="" data-twin-src="/assets/aureum-twin.mjs" data-twin-href="/assets/aureum-twin.css" data-href="/assets/polaris-brief.css" data-src="/assets/polaris-brief.js" src="/assets/polaris-centre.js"></script></head>')
      .replace(/<body\b[^>]*>/i, body => body + launch + '<script>(function(){try{var k="pl-launch-'+mark+'";if(self===top&&!sessionStorage.getItem(k)&&localStorage.getItem("pl-skip-'+mark+'")!=="1"){var l=document.getElementById("pl-launch");var dismiss=function(){l.hidden=true;removeEventListener("keydown",dismiss,true)};l.hidden=false;addEventListener("keydown",dismiss,true);setTimeout(dismiss,1800);sessionStorage.setItem(k,"1")}}catch(e){}})()</script>');
  });
  const src = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), kill = env.MX_SW_KILL === '1', version = siteVersion(out, src);
  privatePages(out, html => html.replace('data-polaris-build=""', 'data-polaris-build="'+version+'"'));
  fs.writeFileSync(path.join(out, 'sw.js'), buildWorker(src, version, kill)); return { version, kill };
}
export function run(out, env = process.env) {
  out = path.resolve(out);
  let pages = 0;
  for (const f of walk(out)) {
    if (!/\.html$/.test(f) || path.relative(out, f).split(path.sep)[0] === 'welcome' || NO_APP.test(path.relative(out, f))) continue;
    const s = fs.readFileSync(f, 'utf8'), t = deferCompanion(injectHead(s));
    if (t !== s) { fs.writeFileSync(f, t); pages++; }
  }
  // iOS asks for /apple-touch-icon.png on its own when a page has no link
  if (fs.existsSync(path.join(out, 'icons', 'apple-touch-icon.png'))) fs.copyFileSync(path.join(out, 'icons', 'apple-touch-icon.png'), path.join(out, 'apple-touch-icon.png'));
  const src = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
  const kill = env.MX_SW_KILL === '1';
  const version = siteVersion(out, src);
  fs.writeFileSync(path.join(out, 'sw.js'), buildWorker(src, version, kill));
  return { pages, version, kill };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv[3] === '--version-only') { const v = stampOnly(process.argv[2] || 'out'); console.log(`pwa: sw.js version ${v.version} `); process.exit(0); }
  const r = run(process.argv[2] || 'out');
  console.log(`pwa: app tags added to ${r.pages} pages, sw.js version ${r.version}${r.kill ? ' (KILL SWITCH ON: no caching, caches deleted)' : ''}`);
}
