// The "Liquid" theme and the Journal in its layout (23 Dec 2026): account default, the other looks untouched; the journal's sums on made-up trades.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { injectHead } from '../scripts/pwa.mjs';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), J = createRequire(import.meta.url)('../assets/ms-tj.js');

test('every style rule of Liquid needs data-look="liquid"', () => {
  const css = read('assets/mx-liquid.css').replace(/\/\*[\s\S]*?\*\//g, '').replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})+\s*\}/g, '').replace(/@media[^{]+\{/g, '');
  const sel = [...css.matchAll(/(?:^|\})\s*([^{}]+)\{/g)].map((m) => m[1].trim()); assert.ok(sel.length > 10);
  for (const s of sel) assert.match(s, /^html[^ ,]*\[data-look="liquid"\]/, s);
});
function run(saved, theme = 'light', glass, account = {u:'member',role:'viewer'}, stored = theme) {
  const store = new Map(saved ? [['mxLook', saved]] : []), R = { dataset: { theme, ...(glass ? { glass: '' } : {}) }, style: {} }, fonts = [];
  if (stored) store.set('msPrefs', JSON.stringify({theme:stored}));
  const ctx = { document: { documentElement: R, querySelector: () => null, fonts: { add: (f) => fonts.push(f) } }, location: { reload: () => { ctx.reloaded = 1; } }, addEventListener: () => {},
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) }, window: {MS_ACCT:account} };
  ctx.FontFace = ctx.window.FontFace = function (n) { this.n = n; }; vm.runInNewContext(read('assets/mx-look.js'), ctx);
  return { R, store, look: ctx.window.mxLook, fonts, ctx };
}
test('Liquid keeps the reader\'s light or dark, and loads only its own typeface', () => {
  for (const t of ['light', 'dark']) { const r = run('liquid', t); assert.equal(r.R.dataset.look, 'liquid'); assert.equal(r.R.dataset.theme, t); assert.ok(r.fonts.length === 2 && r.fonts.every((f) => f.n === 'DM Sans')); }
  assert.equal(run('liquid', 'dark', true).R.dataset.look, 'liquid', 'the pages made of glass wear Liquid too while it is on'); assert.equal(run('standard', 'dark', true).R.dataset.look, undefined, 'solid dark is separate from Deep water');
});
test('picking Liquid preserves dark mode and keeps the other settings', () => {
  const r = run('standard', 'dark'); r.store.set('msPrefs', '{"theme":"dark","x":1}'); r.look.set('liquid');
  assert.equal(r.look.get(), 'liquid'); assert.deepEqual(JSON.parse(r.store.get('msPrefs')), { theme: 'dark', x: 1 }); assert.ok(r.ctx.reloaded);
  r.look.set('standard'); assert.equal(r.store.get('mxLook:member'), 'standard');
});
test('the text colours of Liquid are readable on its cards, light and dark', () => {
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const blocks = [...read('assets/mx-liquid.css').matchAll(/html:root:root:root\[data-look="liquid"\](?::is\([^)]*\))? \{([^}]*)\}/g)].map((m) => m[1]); assert.equal(blocks.length, 2);
  for (const b of blocks) { const v = (k) => new RegExp(`--au-${k}: (#[0-9a-f]{6})`).exec(b)[1]; for (const k of ['ink', 'ink-2', 'ink-3', 'gain', 'loss', 'warn', 'info']) assert.ok(cr(v(k), v('surface')) >= 4.5, `${k} ${cr(v(k), v('surface')).toFixed(2)}`); }
});
test('every page gets the stylesheet, the Profile offers it and the companion can switch to it', () => {
  const h = injectHead('<html><head></head><body></body></html>'); assert.equal((h.match(/mx-liquid\.css/g) || []).length, 1); assert.equal((injectHead(h).match(/mx-liquid\.css/g) || []).length, 1);
  assert.match(read('market-structure.html'), /data-mx-look="liquid"/); assert.match(read('assets/pet-tasks.js'), /value: 'liquid'/);
});

const T = (net, day, o = {}) => ({ symbol: 'XAUUSD', side: 'buy', net, ccy: 'USD', closedAt: new Date(2026, 11, day, 12).toISOString(), ...o });
test('days and weeks: the money of one currency only, weeks from Monday, newest first', () => {
  const rows = [T(100, 14), T(-40, 14), T(9, 20, { ccy: 'EUR' }), T(5, 20), T(null, 21), T(-7, 21)];   // 14 Dec 2026 is a Monday, 20 Dec a Sunday
  const w = J.periods(rows, J.weekKey, 'USD'); assert.deepEqual(w.map((p) => [p.k, p.n, p.counted, p.net]), [['2026-12-21', 2, 1, -7], ['2026-12-14', 4, 3, 65]]);
  const d = J.periods(rows, J.dayKey, 'USD'); assert.deepEqual(d.map((p) => p.k), ['2026-12-21', '2026-12-20', '2026-12-14']); assert.deepEqual([d[2].wins, d[2].losses, d[2].best, d[2].worst], [1, 1, 100, -40]);
  assert.equal(J.periods([T(null, 1)], J.dayKey, 'USD')[0].net, null, 'no result is not a zero'); assert.deepEqual(J.curve(rows, 'USD').at(-1), 58);
});
test('money at risk comes from the trade\'s own money a point, or is not shown', () => {
  assert.equal(J.riskOf({ side: 'buy', entry: 100, exit: 110, stop: 95, gross: 50 }), 25); assert.equal(J.riskOf({ side: 'sell', entry: 100, exit: 110, stop: 105, gross: -50 }), 25);
  assert.equal(J.riskOf({ side: 'buy', entry: 100, exit: 100, stop: 95, gross: 0 }), null); assert.equal(J.riskOf({ side: 'buy', entry: 100, exit: 110, gross: 50 }), null); assert.equal(J.riskOf({ side: 'buy', entry: 100, exit: 110, stop: 105, gross: 50 }), null, 'a stop on the wrong side');
});
test('the broker\'s names find our candles, an unknown one finds none', () => {
  for (const [n, k] of [['XAUUSD', 'xau'], ['XAUUSD.r', 'xau'], ['USTEC', 'nas100'], ['US100.cash', 'nas100'], ['GER40', 'de40'], ['EURUSDm', 'eurusd'], ['EUR/USD', 'eurusd'], ['AAPL.US', null], ['constructor', null], ['', null]]) assert.equal(J.mktOf(n), k, n);
  const S = createRequire(import.meta.url)('../api/_oanda.js').SYM; for (const k of new Set([...read('assets/ms-tj.js').matchAll(/const ALIAS = \{([\s\S]*?)\};/g)][0][1].match(/: '([a-z0-9]+)'/g).map((x) => x.slice(3, -1)))) assert.ok(S[k], k);
});
test('the journal says plainly what the chart does not know', () => { const s = read('assets/ms-tj.js'); assert.match(s, /The dot is where the trade closed\. Candles:/); assert.match(s, /No candles here for/); assert.equal(J.gradeOf(5)[0], 'A+'); assert.equal(J.gradeOf(null), null); });
test('the ink and the smoke load with Liquid only, and can be switched off', () => {
  const fx = read('assets/mx-liquid-fx.js'), look = read('assets/mx-look.js'), css = read('assets/mx-liquid.css'), page = read('market-structure.html');
  assert.match(look, /mx-liquid-fx\.js/); assert.doesNotMatch(page, /mx-liquid-fx\.js/, 'no page loads it by itself');
  assert.match(fx, /prefers-reduced-motion/); assert.match(fx, /mxInk/); assert.match(page, /id="ms-pf-ink"/); assert.match(css, /#lq-fx \{[^}]*pointer-events: none/);
  assert.match(css, /:not\(\.chartc\):not\(:has\(canvas\)\) \{ -webkit-backdrop-filter/, 'no blur on a card that holds a chart');
});
test('a card that is dark on purpose keeps its own colour under the glass (white figures on the Live page)', () => {
  const css = read('assets/mx-liquid.css'), lists = css.match(/#hs-wk\)[^ ,{]*/g); assert.equal(lists.length, 4);
  for (const l of lists) assert.match(l, /:not\(\.live-hero\)/);
  const page = read('live.html'); assert.match(page, /class="card live-hero" aria-label="All accounts, totals"/); assert.match(page, /#main \{ max-width:2200px; \}/);
});
test('Astraea, the Studio and the Toolbox wear Liquid while it is on, and look as before without it', () => {
  const css = read('assets/mx-liquid.css'), sets = css.slice(css.indexOf('the pages made of glass')), block = (m) => sets.slice(sets.indexOf(`body[data-astraea-mode="${m}"] {`)).split('}')[0];
  for (const [f, m] of [['assets/astraea-glass.css', 'glass'], ['assets/astraea-hydrogen.css', 'hydrogen']]) {
    const s = read(f), names = new Set([...s.matchAll(/var\(--n-([0-9a-f]{6}),#([0-9a-f]{6})\)/g)].map((x) => { assert.equal(x[1], x[2]); return x[1]; }));
    assert.ok(names.size > 10);
    for (const n of names) if (!block(m).includes(`--n-${n}:`)) { const c = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16)); assert.ok(Math.max(...c) - Math.min(...c) <= 28 || new RegExp(`background[^;]*${n}`).test(s), `${f}: #${n} keeps its hue in Liquid`); }
  }
  assert.doesNotMatch(read('assets/mx-look.js'), /saved\(\) === 'liquid' && !own/);
  assert.match(read('studio.html'), /R\.dataset\.look === 'liquid'/); assert.match(read('assets/astraea-appearance.js'), /liquid&&glass\(\)/);
  const box = read('toolbox.html'), names = new Set([...box.matchAll(/var\((--tb-[a-z0-9]+),/g)].map((x) => x[1]));
  for (const side of ['[data-glass] {', '[data-glass][data-theme="light"] {']) { const b = sets.slice(sets.indexOf(side)).split('}')[0]; for (const n of names) assert.ok(b.includes(n + ':'), `${n} is set on ${side}`); }
});

test('one\'s own Liquid: the accent, the glass and a picture leave the text readable, and nothing changes until something is chosen', () => {
  const r = run('liquid', 'light'), V = r.ctx.window.mxLiquid.vars, num = (s) => s.match(/[\d.]+/g).map(Number);
  const lum = (c) => { const a = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }, over = (top, a, under) => under.map((v) => top * a + v * (1 - a));
  assert.deepEqual(Object.keys(V({}, false)), ['--lq-a']); for (const bad of ['red', '#12', 5, '#2f6bff;x']) assert.deepEqual(Object.keys(V({ ink: bad }, true)), ['--lq-a']);
  for (const dark of [false, true]) for (const ink of ['#2f6bff', '#c08a1e', '#ffff00', '#000000', '#ffffff', '#d6446f']) {
    const v = V({ ink }, dark); assert.ok(cr(num(v['--au-accent']), dark ? [28, 29, 31] : [228, 230, 231]) >= 4.5, ink); assert.ok(cr(num(v['--lq-fill']), num(v['--lq-fill-ink'])) >= 4.3, ink + ' button');
  }
  // the hardest pictures (all black, all white, both) with the clearest glass: the quiet inks on a card, and on the picture itself
  for (const [lo, hi] of [[0, 0], [0, 255], [255, 255], [60, 120]]) for (const dark of [false, true]) {
    const v = V({ bg: 'own', lo, hi, glass: 100 }, dark), p = over(dark ? 0 : 255, +v['--lq-veil'], [dark ? hi : lo, dark ? hi : lo, dark ? hi : lo]), card = over(dark ? 17 : 250, +v['--lq-a'] - .04, p);
    assert.ok(cr(dark ? [233, 234, 236] : [22, 24, 26], card) >= 4.5, `card ${lo} ${hi} ${dark}`); assert.ok(cr(dark ? [233, 234, 236] : [22, 24, 26], p) >= 4.4, `page ${lo} ${hi} ${dark}`);
  }
  assert.ok(+V({}, false)['--lq-a'] < .3, 'clear glass'); const m = read('assets/mx-liquid-mine.js'); assert.doesNotMatch(m, /fetch\(/, 'the picture never leaves the device'); assert.match(read('market-structure.html'), /id="ms-pf-liq" hidden/);
});

test('Solid dark defaults for members and Liquid Glass is a separate saved choice', () => {
  for (const role of ['viewer','reviewer','owner']) {
    const r = run(null,'dark',false,{u:'alex',role});
    assert.equal(r.R.dataset.look,undefined);
    assert.equal(r.look.get(),'standard');
    r.look.set('liquid');
    assert.equal(r.store.get('mxLook:alex'),'liquid');
    r.look.solid('dark');
    assert.equal(r.store.get('mxMode:alex'),'dark');
    assert.equal(r.store.get('mxLook:alex'),'standard');
    assert.equal(r.look.get(),'standard');
  }
  for (const guest of [null,{u:'guest',role:'public'}]) {
    const r = run('liquid','light',false,guest);
    assert.equal(r.look,undefined);
    assert.equal(r.R.dataset.look,undefined);
    assert.equal(r.store.get('mxLook'),'liquid');
  }
  assert.equal(run('deep').look.get(),'deep');
});

test('members start dark even on light devices, without changing guest mode', () => {
  for (const role of ['owner','reviewer','viewer']) {
    const account = {u:'demo',role};
    assert.equal(run(null,'light',false,account,null).R.dataset.theme,'dark');
    for (const t of ['dark','light','midnight','pro']) assert.equal(run(null,'light',false,account,t).R.dataset.theme,t);
  }
  assert.equal(run(null,'light',false,null,null).R.dataset.theme,'light');
});
