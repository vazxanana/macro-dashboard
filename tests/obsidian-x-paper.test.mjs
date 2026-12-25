import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const script=readFileSync(new URL('../assets/desk-trades.js',import.meta.url),'utf8');
const gold=runInNewContext(script.slice(script.indexOf('  const goldCut ='),script.indexOf('  async function syncGold'))+'\ngoldForward');
const cut=Date.UTC(2026,11,24)/1000;
const file=records=>({at:'2026-12-24T12:00:00Z',records});
const base=[{originalId:'prior',day:'2026-12-23',net:10}];
const trade={kind:'obsidian-g1',side:1,t:cut-900,entry:3500,stop:3490,target:3520,id:'a',status:'open'};
const done={...trade,endT:cut+600,status:'target',R:2,exit:3520};
test('X follows all three Original gold signals and excludes other markets',()=>{
  const rows=['obsidian-g1','obsidian-g2','obsidian-g3','obsidian-n2'].map((kind,i)=>({...trade,kind,id:String(i)}));
  const feed=gold(base,file(rows));
  assert.equal(feed.open.length,3);
  assert.equal(feed.closed.length,0);
  assert.ok(feed.open.every(r=>r.market==='xau' && r.weight===0.5));
});
test('Overnight close appears on UTC exit date exactly once, using month-opening risk after cost',()=>{
  const feed=gold(base,file([done,done,{...done,id:'prior'},{...done,id:'earlier',endT:cut-300}]));
  assert.equal(feed.open.length,0);
  assert.equal(feed.closed.length,1);
  assert.equal(feed.closed[0].day,'2026-12-24');
  assert.ok(Math.abs(feed.closed[0].net-0.5*1.97/1.10)<1e-10);
  assert.equal(gold(base,file([done])).closed[0].net,feed.closed[0].net);
});
test('A failed read never represents a flat book',()=>assert.throws(()=>gold(base,null)));

const combine=runInNewContext(script.slice(script.indexOf('  const goldCut ='),script.indexOf('  async function syncGold'))+'\ntrackerRows');
test('Shared Original and V3 signals count once at V3 risk and show on both desks',()=>{
  const v3={...done,id:'v3-a',market:'xau',stop:3490.0001};
  const result=combine(base,file([done]),file([v3]),file([]));
  assert.equal(result.closed.length,1);
  const r=result.closed[0];
  assert.ok(r.shared && r.originalGold && r.v3);
  assert.equal(r.weight,.25);
  assert.ok(Math.abs(r.net-.25*(2-.2/9.9999)/1.1)<1e-10);
});
test('New Nasdaq V3 entries remain open until an exit and True picks have independent sizing',()=>{
  const r={...trade,id:'v3-b',market:'nas100',kind:'obsidian-l8'};
  const pick={id:'p',t:cut+300,endT:cut+600,net:1,status:'time',market:'nas100',weight:200};
  const feed=combine([],file([trade]),file([r]),file([pick]));
  assert.equal(feed.open.length,2);
  assert.equal(feed.closed.length,1);
  assert.equal(feed.closed[0].net,1);
});
