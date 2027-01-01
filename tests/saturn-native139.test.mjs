import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const BT=createRequire(import.meta.url)('../assets/backtest-engine.js');
const source=readFileSync('assets/ms-draw.js','utf8');
function open(store){
  const window={BT};
  const document={readyState:'loading',addEventListener(){},getElementById(){},querySelector(){}};
  const localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)};
  runInNewContext(source,{window,document,localStorage,addEventListener(){},setInterval(){},setTimeout(){},requestAnimationFrame(){}});
  return window.MSDraw;
}
const level=price=>({type:'h',price});
test('native Saturn clear preserves an identical manual level and another market after reload and undo',()=>{
  const store=new Map([['ms-dr-btc',JSON.stringify([level(100)])]]);
  let draw=open(store);
  const added=draw.apply('btc',[level(100),{type:'r',t1:1,p1:100,t2:2,p2:110}],[]);
  assert.equal(added.added.length,2);
  assert.equal(added.added[0],JSON.stringify(level(100)));
  draw.apply('eth',[level(200)],[]);
  draw=open(store);
  assert.equal(draw.clearSaturn('btc').removed,2);
  assert.equal(JSON.stringify(draw.saved('btc')),JSON.stringify([level(100)]));
  assert.equal(draw.saved('eth').length,1);
  assert.equal(draw.clearSaturn('btc').removed,0);
  assert.ok(draw.undo());
  assert.equal(draw.saved('btc').length,3);
  assert.equal(draw.clearSaturn('btc').removed,2);
});
test('native Saturn clear leaves edited, alerted, locked and fired levels alone',()=>{
  const draw=open(new Map());
  draw.apply('btc',[1,2,3,4,5].map(level),[]);
  const levels=draw.saved('btc');
  levels[0].price=9;
  levels[1].alert=true;
  levels[2].lock=true;
  levels[3].fired=123;
  const receipt=draw.clearSaturn('btc');
  assert.equal(receipt.removed,1);
  assert.equal(receipt.kept,4);
  assert.equal(draw.saved('btc').length,4);
  draw.view({});
  assert.equal(draw.clearSaturn('btc'),null);
});
test('chart driver verifies current market and panel before clearing',async()=>{
  const code=readFileSync('assets/charts-pro.js','utf8');
  const start=code.indexOf('async clearSaturnLines(');
  const end=code.indexOf('async unmark()',start);
  const calls=[];
  const ctx={S:{cells:[{k:'btc'}],act:0},drawn:[['btc',100],['eth',200]],fail:m=>{throw Error(m)},window:{MSDraw:{clearSaturn(k){calls.push(k);return {removed:1}}}}};
  const driver=runInNewContext('({'+code.slice(start,end)+'})',ctx);
  await assert.rejects(driver.clearSaturnLines({k:'btc',panel:2}),/changed/);
  await assert.rejects(driver.clearSaturnLines({k:'eth',panel:1}),/changed/);
  assert.deepEqual(calls,[]);
  assert.equal((await driver.clearSaturnLines({k:'btc',panel:1})).removed,1);
  assert.deepEqual(calls,['btc']);
  assert.deepEqual(ctx.drawn,[['eth',200]]);
});
test('undoing a Saturn line never selects an identical manual line first',()=>{
 const store=new Map([['ms-dr-btc',JSON.stringify([level(100)])]]);
 const draw=open(store),manual=draw.saved('btc')[0];
 const receipt=draw.apply('btc',[level(100)],[]);
 draw.apply('btc',[],receipt.added);
 assert.equal(draw.saved('btc').length,1);
 assert.equal(draw.saved('btc')[0],manual);
 assert.equal(draw.isSaturn(manual),false);
});
