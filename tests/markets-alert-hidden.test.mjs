// 23 Dec 2026: a price alert on the Markets page was only checked while the tab was in front
import { test } from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
const js = fs.readFileSync(new URL('../assets/markets.js', import.meta.url), 'utf8');
test('alerts are read every minute, hidden or not', () => assert.match(js, /AL\.poll = setInterval\(function \(\) \{ if \(ALERTS\.length\) alertPoll\(\); \}, 60000\)/));
test('the title says it in the background, and is given back on return', () => {
  const src = js.slice(js.indexOf('  function alertCue('), js.indexOf('  function alertCheck(')), doc = { hidden: true, title: 'Gold' }, AL = {};
  const f = new Function('document', 'window', 'AL', 'setInterval', 'clearInterval', src + '\nreturn { alertCue, alertSeen };')(doc, {}, AL, () => 1, () => {});
  f.alertCue('Gold is at or above 4,100'); f.alertCue('Silver is at or below 50'); assert.match(doc.title, /Silver is at or below 50/);
  f.alertSeen(); assert.match(doc.title, /Silver/, 'still away'); doc.hidden = false; f.alertSeen(); assert.equal(doc.title, 'Gold');
  f.alertCue('x'); assert.equal(doc.title, 'Gold', 'in front: the banner says it');
});
