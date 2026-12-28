import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deferCompanion } from '../scripts/pwa.mjs';

test('only optional head modules become inert, once', () => {
  const tag = '<script src="/assets/pet-tasks.js" defer></script>';
  const html = '<head>' + tag + '<script src="/assets/global-companion.js" defer></script></head>' + tag;
  const expected = html.replace(tag, '<template data-companion-module="pet-tasks">' + tag + '</template>');
  assert.equal(deferCompanion(deferCompanion(html)), expected);
});

const charts = readFileSync(new URL('../assets/charts-pro.js', import.meta.url), 'utf8');
test('chart cache evicts old histories without truncating active panes', () => {
  const body = charts.match(/const CACHE = new Map\(\), barBudget[\s\S]*?\n  }/)[0];
  for (const mobile of [true, false]) {
    const { CACHE, keep } = Function('matchMedia','narrowQuery', body + ';return { CACHE, keep }')(() => ({matches:mobile}), '(max-width: 700px)');
    const pane = Array(15000).fill(1);
    for (let i=0; i<80; i++) keep(i,pane);
    assert.equal(CACHE.size,mobile ? 3 : 8);
    assert.equal(CACHE.get(79).length,12000);
    assert.equal(pane.length,15000);
  }
});

test('simultaneous candle reads share transport and isolate mutable bars', async () => {
  const body = charts.match(/const pendingBars=new Map\(\);[\s\S]*?\n  }/)[0];
  let count=0;
  const bars=Function('C','MD','fetch','recordFeed',body+';return bars')(
    {tfOk:()=>true,TF:{},CRYPTO:new Set()},'/',async()=>({ok:++count>1,json:()=>[{close:3}]}),(_,__,rows)=>rows);
  const read=()=>bars('xau','1h','n=50');
  await assert.rejects(read());
  const [a,b]=await Promise.all([read(),read()]);
  a[0].close=9;
  assert.equal(b[0].close,3);
  assert.equal(count,2);
});
