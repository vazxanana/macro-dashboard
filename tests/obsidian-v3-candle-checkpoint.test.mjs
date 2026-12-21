import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {makeCandleCheckpoint} from '../council/obsidian-v3-candle-checkpoint.mjs';
const through=1797810600, market='xau', source='oanda-unsmoothed-mid-m5';
const bar=time=>({time,open:100,high:101,low:99,close:100,volume:1,complete:true});
const rows=Array.from({length:3100},(_,i)=>bar(through-(3100-i)*300));
function make(t){
 const sqlite=new DatabaseSync(':memory:');t.after(()=>sqlite.close());
 const d1={prepare(sql){const s=sqlite.prepare(sql);
  const run=(...a)=>({meta:{changes:s.run(...a).changes}});
  return {run,bind:(...a)=>({run:()=>run(...a),first:()=>s.get(...a),all:()=>({results:s.all(...a)})})};}};
 return {sqlite,d1};
}
test('checkpoint survives restarts and dedups exact overlap without persisting non-price fields',async t=>{
 const {d1}=make(t), db=await makeCandleCheckpoint(d1);
 await db.append({market,source,asOf:through,rows:rows.map(b=>({...b,signalId:'not-part-of-raw-feed'}))});
 const restart=await makeCandleCheckpoint(d1);
 assert.deepEqual((await restart.readPrefix({market,from:rows[0].time,through})).rows,rows);
 await restart.append({market,source,asOf:through+300,rows:[rows.at(-1),bar(through)]});
 const n=await db.readPrefix({market,from:rows[0].time,through:through+300});
 assert.deepEqual(n.rows,[...rows,bar(through)]);
});
test('checkpoint refuses mismatched source, revisions, future bars, corruption and stale tail',async t=>{
 const {d1,sqlite}=make(t),db=await makeCandleCheckpoint(d1), save=x=>db.append({market,source,asOf:through,rows,...x});
 await assert.rejects(()=>save({source:'retrospective-deal-export'}));
 await assert.rejects(()=>save({rows:[bar(through)]}));
 await save({});
 await assert.rejects(()=>save({rows:[{...rows.at(-1),volume:10}]}),/revised/);
 await assert.rejects(()=>db.readPrefix({market,from:rows[0].time,through:through+300}),/tail/);
 sqlite.exec("UPDATE obsidian_v3_raw_candle_pages SET sha='incomplete'");
 await assert.rejects(()=>db.readPrefix({market,from:rows[0].time,through}),/integrity/);
});
