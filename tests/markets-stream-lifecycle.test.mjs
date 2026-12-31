import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const js = readFileSync(new URL('../assets/markets.js',import.meta.url),'utf8');

test('Markets keeps one visible quote feed, respects alerts and rejects old quotes',()=>{
  const window = new EventTarget(), document = new EventTarget();
  const feeds = [], S = {k:'xau'}, ALERTS=[];
  const EventSource = class {
    constructor(){ feeds.push(this); }
    close(){ this.closed = true; }
  };
  const stream=runInNewContext(js.slice(js.indexOf('  var quoteVersion'),js.indexOf('  function paintLive()'))+';stream',
    {window,document,S,ALERTS,BY:{xau:{}},EventSource,isCry:()=>false,num:Number.isFinite,paintQuote(){},liveBar(){}});
  const visible = on => { document.hidden = !on; document.dispatchEvent(new Event('visibilitychange')); };
  const event = (b,a,t)=>({data:JSON.stringify({b,a,t})});
  stream('xau');
  const late=feeds[0].onmessage;
  late(event(10,12,100)); assert.equal(S.last,11);
  visible(false); assert.ok(feeds[0].closed);
  visible(true); visible(true); assert.equal(feeds.length,2);
  late(event(14,16,101)); assert.equal(S.last,11);
  feeds[1].onmessage(event(13,15,99)); assert.equal(S.last,11);
  feeds[1].onmessage(event(15,13,102)); assert.equal(S.last,11);
  feeds[1].onmessage(event(15,17,103)); assert.equal(S.last,16);
  ALERTS.push({k:'xau'}); visible(false); assert.ok(!feeds[1].closed);
  window.dispatchEvent(new Event('pagehide')); assert.ok(feeds[1].closed);
});
