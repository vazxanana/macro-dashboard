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
