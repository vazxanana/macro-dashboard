import {test} from 'node:test';
import assert from 'node:assert/strict';
import {historyPage} from './helpers/setupHistory55.mjs';

const show='show my saved reversal setup',run='run my saved reversal setup';
async function ask(p,q){
 const result=await p.ask(q);
 assert.equal(result.ok,true,q+' — '+result.text);
 return result.text;
}
async function checkSaved(p){
 const settings=await ask(p,show);
 assert.match(settings,/supply/i);
 assert.match(settings,/\b5 (?:completed )?candles/i);
 assert.match(settings,/faster return/i);
}
async function saved(){
 const p=historyPage();
 p.bars[195].close=9;
 const preview=await ask(p,'compare the last two supply retests over five candles and trace the faster return');
 assert.match(preview,/trace marker 2/i);
 assert.equal(p.layers.length,0);
 await ask(p,'approve drawing');
 assert.equal(p.layers.length,1);
 const layer=p.layers[0];
 await ask(p,'remember this reversal setup');
 await checkSaved(p);
 assert.deepEqual(p.layers,[layer]);
 return p;
}

test('rerunning a saved reversal setup recalculates the winner on the new market before asking for approval',async()=>{
 const p=await saved();
 p.state.market='nas100';
 p.bars[184].close=11;
 p.bars[196].close=9;
 const original=structuredClone(p.bars),existing=p.layers.slice();
 const preview=await ask(p,run);
 assert.match(preview,/nas100/i);
 assert.match(preview,/within 5 completed candles.*historical supply/i);
 assert.match(preview,/trace marker 1.*approve drawing/i);
 assert.deepEqual(p.layers,existing);
 await ask(p,'approve drawing');
 assert.equal(p.layers.length,existing.length+1);
 p.paint();
 const labels=p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]);
 assert.ok(labels.includes('#1 low 9')&&labels.includes('#1 return 11'));
 assert.ok(!labels.some(label=>label.startsWith('#2 ')));
 assert.deepEqual(p.bars,original);
});

test('one-off demand and six-candle overrides leave the saved supply setup intact',async()=>{
 const p=await saved();
 p.bars[188].close=9;
 const existing=p.layers.slice();
 const preview=await ask(p,run+' for demand over six candles');
 assert.match(preview,/within 6 completed candles.*historical demand/i);
 assert.match(preview,/trace marker 2.*approve drawing/i);
 assert.deepEqual(p.layers,existing);
 await ask(p,'approve drawing');
 assert.equal(p.layers.length,existing.length+1);
 p.paint();
 const labels=p.ops.filter(x=>x[0]==='fillText').map(x=>x[1]);
 assert.ok(labels.includes('#2 high 11')&&labels.includes('#2 return 9'));
 await checkSaved(p);
 const standard=await ask(p,run);
 assert.match(standard,/within 5 completed candles.*historical supply/i);
 assert.match(standard,/already drawn.*trace marker 2.*no duplicate/i);
 assert.match(await ask(p,'which one returned first'),/marker 2 returned first/i);
 assert.equal((await p.ask('approve drawing')).ok,false);
 assert.equal(p.layers.length,existing.length+1);
});

test('one-off mode change is explained and can be saved then undone',async()=>{
 const p=await saved();
 await ask(p,'undo Saturn drawing');
 await ask(p,run+' and trace the larger reversal');
 const reuse=await ask(p,'what did you reuse');
 assert.match(reuse,/saved settings.*faster return.*this preview.*larger reversal/i);
 await ask(p,'approve drawing');
 await ask(p,'remember this reversal setup');
 assert.match(await ask(p,show),/larger reversal/i);
 await ask(p,'undo saved reversal setup change');
 await checkSaved(p);
 assert.equal((await p.ask('undo saved reversal setup change')).ok,false);
});
test('recovering an earlier pair never pins the historical rows in memory',async()=>{
 const p=historyPage();
 await p.ask('compare the last two supply retests over ten candles and trace both reversals');
 await ask(p,'use that pair');
 await ask(p,'approve drawing');
 await ask(p,'remember this reversal setup');
 assert.match(await ask(p,show),/supply.*10 candles.*both reversals/);
 await ask(p,'undo Saturn drawing');
 const fresh=await p.ask(run);
 assert.equal(fresh.ok,false);
 assert.match(fresh.text,/earlier pair/);
 assert.equal(p.layers.length,0);
});
