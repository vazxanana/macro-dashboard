// The command bar (12 Dec 2026): "/" or Ctrl+K, type a market, a view or a place, Enter goes there.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8'), html = fs.readFileSync(new URL('../markets.html', import.meta.url), 'utf8');
const grab = (re) => { const m = re.exec(js); assert.ok(m, String(re)); return m[0]; };
const CCY = { EUR: 1, USD: 1, JPY: 1, GBP: 1 };
const BY = {}; const MK = [
  ['eur', 'Euro', 'EUR', 'Major currencies', 'Index against the other major currencies'], ['usd', 'US dollar', 'USD', 'Major currencies', 'Index'], ['jpy', 'Japanese yen', 'JPY', 'Major currencies', 'Index'],
  ['xau', 'Gold', 'XAU', 'Metals', 'Spot gold in US dollars'], ['xag', 'Silver', 'XAG', 'Metals', 'Spot silver'], ['wtico', 'WTI crude', 'WTI', 'Energy', 'US crude oil'], ['bco', 'Brent crude', 'BRN', 'Energy', 'Brent crude oil'],
  ['nas100', 'Nasdaq 100', 'NQ', 'Indices', 'US tech index'], ['btc', 'Bitcoin', 'BTC', 'Crypto', 'Bitcoin in US dollars']
].map((r) => { const m = { k: r[0], name: r[1], tag: r[2], grp: r[3], desc: r[4] }; BY[m.k] = m; return m; });
const legacy = (k) => { k = String(k || '').toLowerCase(); if (BY[k]) return k; if (/^[a-z]{6}$/.test(k)) { const b = k.slice(0, 3).toUpperCase(), q = k.slice(3).toUpperCase(); if (CCY[b] && CCY[q]) return (b === 'USD' ? q : b).toLowerCase(); } return null; };
const src = grab(/  var CMD_ALIAS = [\s\S]*?\n  var CMD = /).replace(/\n  var CMD = $/, '');
const cmdFind = new Function('legacy', src + '\nreturn cmdFind;')(legacy);
const top = (q) => cmdFind(q, MK, BY)[0];

test('a market by its name, its code or a trader\'s word for it', () => {
  assert.equal(top('gold').k, 'xau'); assert.equal(top('XAU').k, 'xau'); assert.equal(top('btc').k, 'btc'); assert.equal(top('bitcoin').k, 'btc');
  assert.equal(top('oil').k, 'wtico'); assert.equal(top('brent').k, 'bco'); assert.equal(top('nasdaq').k, 'nas100'); assert.equal(top('yen').k, 'jpy'); assert.equal(top('dollar').k, 'usd');
});
test('a pair opens its non-dollar currency, as an old link does', () => {
  assert.equal(top('eurusd').k, 'eur'); assert.equal(top('usd/jpy').k, 'jpy'); assert.equal(top('EUR USD').k, 'eur');
});
test('a view or a place: monitor, a tab by its name or by what is in it, Charts Pro, the Macro desk', () => {
  assert.deepEqual([top('monitor').kind, top('mon').kind], ['mode', 'mode']); assert.equal(top('news').tab, 'nw'); assert.equal(top('levels').tab, 'te'); assert.equal(top('options').tab, 'nw');
  assert.equal(top('positioning').tab, 'fu'); assert.equal(top('pro').href, '/pro'); assert.equal(top('macro').href, '/macro-desk');
  assert.deepEqual([top('cal').kind, top('cal').focus, top('eco').focus], ['mode', 'mon-cal', 'mon-cal']); assert.equal(top('rates').focus, 'mon-rt'); assert.equal(top('yields').focus, 'mon-rt');
});
test('a partial name lists the markets that start with it; nothing matching gives nothing; an empty box lists the views', () => {
  const r = cmdFind('bre', MK, BY); assert.equal(r[0].k, 'bco');
  assert.deepEqual(cmdFind('zzzz', MK, BY), []); assert.ok(cmdFind('', MK, BY).length >= 5 && cmdFind('', MK, BY).every((x) => x.kind !== 'market'));
  assert.ok(cmdFind('c', MK, BY).length <= 8);
});
test('the page wires it: a button, "/" and Ctrl+K, a dialog with a combobox, Escape closes and gives the focus back', () => {
  assert.match(html, /id="cmd-open"/); assert.match(html, /id="cmd" role="dialog" aria-modal="true"/); assert.match(html, /id="cmd-q"[^>]*role="combobox"/); assert.match(html, /id="cmd-l" role="listbox"/);
  assert.match(js, /initMonitor\(\);\n    initCmd\(\);/); assert.match(js, /e\.key === '\/' && !typing/); assert.match(js, /e\.key === 'k' \|\| e\.key === 'K'/);
  assert.match(js, /e\.key === 'Escape'[\s\S]{0,60}cmdClose\(\)/); assert.match(js, /CMD\.from\.focus\(\)/);
});
