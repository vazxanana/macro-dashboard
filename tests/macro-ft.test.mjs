// node --test tests/macro-ft.test.mjs — the Financial Times headlines on the macro side (owner, 5 Dec 2026): the strategist reads the
// FT's free RSS feeds into fc.press, apart from the central-bank wire; the daily report and the Macro desk show them as headlines only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as M from '../council/macro.mjs';
import { worldReport } from '../council/daily-report.mjs';

const NOW = Date.UTC(2026, 11, 5, 12, 0) / 1000;
const rss = (items) => `<?xml version="1.0"?><rss version="2.0"><channel><title>FT</title>${items.map(([t, l, d]) => `<item><title><![CDATA[${t}]]></title><link>${l}</link><pubDate>${new Date(d * 1000).toUTCString()}</pubDate></item>`).join('')}</channel></rss>`;

test('the FT feeds are the free global-economy and markets feeds, keyless', () => {
  assert.deepEqual(M.PRESS.map(([, u]) => u), ['https://www.ft.com/global-economy?format=rss', 'https://www.ft.com/markets?format=rss']);
  assert.ok(M.PRESS.every(([n]) => /^FT /.test(n)), 'each feed has its own source key, so one failing shows in the data health');
});

test('press list: last 3 days, newest first, one row per story across both feeds, at most 8', () => {
  const a = M.parseRss(rss([['Bond yields climb as traders trim rate-cut bets', 'https://www.ft.com/content/aaa', NOW - 3600], ['Gold hits record', 'https://www.ft.com/content/bbb', NOW - 7200], ['Old story', 'https://www.ft.com/content/ccc', NOW - 5 * 86400]]), 'FT');
  const b = M.parseRss(rss([['Gold hits record', 'https://www.ft.com/content/bbb?ftcamp=x', NOW - 7200], ['Dollar slips', 'https://www.ft.com/content/ddd', NOW - 600]]), 'FT');
  assert.equal(a[0].title, 'Bond yields climb as traders trim rate-cut bets', 'CDATA titles are read');
  const p = M.pressList(a.concat(b), NOW);
  assert.deepEqual(p.map((x) => x.title), ['Dollar slips', 'Bond yields climb as traders trim rate-cut bets', 'Gold hits record']);
  assert.ok(p.every((x) => x.src === 'FT' && !('policy' in x)), 'an FT headline is never a policy statement');
  const many = Array.from({ length: 20 }, (_, i) => ({ src: 'FT', title: 't' + i, link: 'https://www.ft.com/content/' + i, at: NOW - i * 60 }));
  assert.equal(M.pressList(many, NOW).length, 8);
});

test('the strategist keeps the FT apart from the central-bank wire and writes fc.press', () => {
  const src = fs.readFileSync(new URL('../council/macro.mjs', import.meta.url), 'utf8');
  assert.match(src, /data\.press\.push\(/); assert.match(src, /press: pressList\(data\.press, now\)/);
  assert.doesNotMatch(src, /const feeds = \[[^\n]*ft\.com/, 'the FT is not in the central-bank feed list');
});

test('daily report: up to four FT headlines of the last 30 hours, after the central banks', () => {
  const at = (h) => new Date((NOW - h * 3600) * 1000).toISOString();
  const fc = { regime: {}, news: [{ src: 'Fed', title: 'FOMC statement', at: at(2), policy: true }],
    press: [1, 2, 3, 4, 5].map((h) => ({ src: 'FT', title: 'Headline ' + h, at: at(h) })).concat([{ src: 'FT', title: 'Too old', at: at(40) }]) };
  const r = worldReport({ fc, vet: null, cal: [], now: NOW });
  const txt = JSON.stringify(r);
  assert.ok(txt.includes('Fed (policy): FOMC statement'));
  for (const h of [1, 2, 3, 4]) assert.ok(txt.includes('Financial Times: Headline ' + h), h);
  assert.ok(!txt.includes('Headline 5') && !txt.includes('Too old'));
  assert.ok(txt.indexOf('FOMC statement') < txt.indexOf('Financial Times: Headline 1'));
});

test('Macro desk: a Financial Times list, links to ft.com only, and the FT in the sources', () => {
  const page = fs.readFileSync(new URL('../macro-desk.html', import.meta.url), 'utf8');
  assert.match(page, /<h3>Financial Times <small>headlines; the articles need an FT subscription<\/small><\/h3><ul class="ev" id="press"><\/ul>/);
  assert.match(page, /var pr = fc && fc\.press \|\| \[\];/); assert.match(page, /\/\^https:\\\/\\\/www\\\.ft\\\.com\\\/\/\.test\(n\.link\)/);
  assert.match(page, /\['Financial Times', 'Continuous\./);
});
