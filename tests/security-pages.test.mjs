// Security pass: pages (10 Dec 2026, docs/notes/platform.md "Security pass: pages (10 Dec 2026)"). Each test pins one fix of
// the browser-side audit: a value that can come from another person, a pasted script, a shared file or an outside feed is
// escaped (or checked) before it reaches markup. Offline: the pages and scripts are read as text, pure parts are run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const bars = Array.from({ length: 80 }, (_, i) => ({ time: i * 60, open: 100 + i, high: 101 + i, low: 99 + i, close: 100.5 + i }));

test('member scripts: a colour that is not a plain colour never leaves the interpreter (Pine and MetaTrader)', () => {
  const S = require('../assets/ms-script.js');
  const pine = '//@version=5\nindicator("x")\nplot(close, "a", color="#\\"><img src=x onerror=alert(1)>")\nplot(open, "b", color=color.new(color.red, 50))\nplot(high, "c", color=#26a69a)\nhline(1, "h", color="rgba(\\"><svg onload=alert(2)>")';
  const r = S.run('pine', pine, bars);
  assert.equal(r.plots[0].color, null);
  assert.equal(r.plots[1].color, 'rgba(242,54,69,0.50)');
  assert.equal(r.plots[2].color, '#26a69a');
  assert.equal(r.hlines[0].color, null);
  const mql = '#property indicator_buffers 1\ndouble A[];\nint OnInit(){ SetIndexBuffer(0,A); SetIndexStyle(0,0,0,2,"red\\"><img src=x onerror=alert(3)>"); return 0; }\n'
    + 'int OnCalculate(const int rates_total,const int prev_calculated,const datetime &time[],const double &open[],const double &high[],const double &low[],const double &close[],const long &tick_volume[],const long &volume[],const int &spread[]){ for(int i=0;i<rates_total;i++) A[i]=close[i]; return rates_total; }';
  const m = S.run('mql', mql, bars);
  assert.ok(!/[<>"]/.test(String(m.plots[0].color)), 'an MQL colour with markup is dropped');
  for (const c of ['#fff', '#2962ff', '#2962ff80', 'rgba(1,2,3,0.5)', 'rgb(10, 20, 30)', 'orange']) assert.equal(S.safeCol(c), c);
  for (const c of ['#"><b>', 'red;background:url(x)', 'rgba(1,2,3)"x', 'expression(alert(1))', 'javascript:alert(1)', 42, null]) assert.equal(S.safeCol(c), null, String(c));
  // the shipped examples keep their colours
  for (const lang of ['pine', 'mql']) { const e = S.run(lang, S.EXAMPLES[lang], bars); assert.ok(e.plots.every((p) => p.color == null || S.safeCol(p.color) === p.color)); }
});

test('Charts Pro: an indicator colour is escaped in the legend\'s style attribute', () => {
  const js = read('assets/charts-pro.js');
  assert.equal((js.match(/style="--c:\$\{esc\(v\.color\)\}"/g) || []).length, 2);
  assert.ok(!/style="--c:\$\{v\.color\}"/.test(js));
});

test('drawings list: a text drawing\'s words are escaped', () => {
  const js = read('assets/ms-draw.js');
  assert.ok(js.includes("'“' + esc(String(d.text || '').slice(0, 24)) + '”'"));
  assert.ok(js.includes('<b>${esc(NAMES[d.type] || d.type)}</b>'));
});

test('ChronosTrade review charts: a text inside data-tip is escaped twice (the tooltip reads the attribute back as HTML)', () => {
  const js = read('assets/bt-review.js');
  assert.ok(js.includes('const tipTx = (s) => esc(esc(s));'));
  assert.ok(js.includes('data-tip="<b>${tipTx(r.k)}</b>'));
  assert.ok(js.includes('data-tip="<b>${tipTx(r.full || r.k)}</b>'));
  assert.ok(js.includes('data-tip="<b>${tipTx(o.label)}</b>'));
  assert.ok(!/data-tip="<b>\$\{esc\((r\.k|r\.full|o\.label)/.test(js));
  // what the tooltip ends up with: the attribute's decoded value is still escaped once
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const unAttr = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  assert.equal(unAttr(esc(esc('<img src=x onerror=alert(1)>'))), '&lt;img src=x onerror=alert(1)&gt;');
});

test('ChronosTrade: an imported session file is cleaned before the page draws it', () => {
  const html = read('backtest.html');
  const a = html.indexOf('const cleanSession = (s0) => {'), b = html.indexOf('return s; };', a);
  assert.ok(a > 0 && b > a, 'cleanSession is in the page');
  const cleanSession = new Function(html.slice(a, b + 'return s; };'.length) + '\nreturn cleanSession;')();
  assert.ok(/cleanSession\(JSON\.parse\(await f\.text\(\)\)\)/.test(html), 'the import goes through it');
  const png = 'data:image/png;base64,iVBORw0KGgo=';
  const evil = JSON.parse(JSON.stringify({
    id: 'x"><img src=x onerror=alert(1)>', sym: 'xau', tf: '5m', name: 'My <b>session</b> "one"',
    acct: { start: 100000, closed: [{ id: 1, side: 'buy"><svg onload=alert(2)>', tag: '<img src=x onerror=alert(3)>', note: 'didn\'t wait', R: 1.5 }] },
    shots: { a: png, b: 'javascript:alert(4)', c: 'x" onerror="alert(5)' },
  }).replace('"tf"', '"__proto__":{"polluted":true},"tf"'));
  const s = cleanSession(evil);
  assert.equal(s.id, undefined, 'an id that is not a plain word is dropped (the page makes a new one)');
  assert.equal(s.sym, 'xau');
  assert.equal(s.name, 'My ‹b›session‹/b› ”one”');
  assert.equal(s.acct.closed[0].side, 'buy”›‹svg onload=alert(2)›');
  assert.equal(s.acct.closed[0].tag, '‹img src=x onerror=alert(3)›');
  assert.equal(s.acct.closed[0].note, 'didn\'t wait');
  assert.equal(s.acct.closed[0].R, 1.5);
  assert.deepEqual(s.shots, { a: png });
  assert.equal({}.polluted, undefined);
  assert.ok(!Object.prototype.hasOwnProperty.call(s, '__proto__') || s.__proto__ === Object.prototype);
  assert.equal(cleanSession({ sym: '"><x', acct: {} }).sym, null, 'a market code with markup fails the import');
  const ok = cleanSession({ id: 's1abc', sym: 'eurusd', acct: { start: 5 } });
  assert.equal(ok.id, 's1abc'); assert.equal(ok.shots, undefined);
});

test('Macro desk: a central-bank news link must be http(s) before it becomes a link', () => {
  const html = read('macro-desk.html');
  assert.ok(html.includes("(n.link && /^https?:\\/\\//.test(n.link) ? '<a href=\"' + esc(n.link) + '\" rel=\"noopener\" target=\"_blank\">'"));
  assert.ok(!html.includes("(n.link ? '<a href=\"' + esc(n.link)"));
});

test('Desk: the account photo goes into <img> only as an image data address', () => {
  const html = read('market-structure.html');
  assert.ok(html.includes("photo = typeof ph0 === 'string' && /^data:image\\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(ph0) ? ph0 : null"));
  const re = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  assert.ok(re.test('data:image/jpeg;base64,/9j/4AAQ=='));
  assert.ok(!re.test('x" onerror="alert(1)'));
  assert.ok(!re.test('data:image/svg+xml;base64,PHN2Zz4='));
});

test('ICT desk: the tracker\'s size and break-even numbers are escaped where they enter markup', () => {
  const html = read('market-structure.html');
  assert.ok(html.includes('(skill §25)">${esc(x.size)}× size</span>'));
  assert.ok(html.includes(' · size ${esc(x.size)}×'));
  assert.ok(html.includes('break-even at +${esc(x.be)}R, '));
});

// the pages' large scripts and styles are files of their own in the built site (scripts/split-pages.mjs)
const built = (page) => read(`out/${page}.html`) + readdirSync(new URL('../out/assets/pages/', import.meta.url)).filter((f) => f.startsWith(page + '-')).map((f) => read('out/assets/pages/' + f)).join('\n');
test('the built site carries the fixes', () => {
  for (const f of ['assets/ms-script.js', 'assets/charts-pro.js', 'assets/ms-draw.js', 'assets/bt-review.js']) assert.equal(read('out/' + f), read(f), f);
  assert.ok(built('backtest').includes('const cleanSession = (s0) => {'));
  assert.ok(built('macro-desk').includes("(n.link && /^https?:\\/\\//.test(n.link) ?"));
});
