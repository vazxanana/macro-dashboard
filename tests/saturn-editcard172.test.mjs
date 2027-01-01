import test from 'node:test';
import assert from 'node:assert/strict';
import {panel} from './helpers/saturn-review-panel.mjs';

const yes=()=>true;
const key='K'.repeat(43);
const second='B'.repeat(43);
function setup(rest=false){
  const p=panel(), t=p.trades[rest?0:2], c=t.copies[0];
  const review=(changes=rest?{entry:94,stop:89,target:113}:{stop:105,target:85})=>
    p.run({action:'modify',ticket:t.ticket,...changes});
  p.state.results=[{key,state:'moved',price:rest?94:100,lots:rest?0.23:0.15,stop:rest?89:105,target:rest?113:85}];
  return {...p,t,c,review};
}
for(const rest of [true,false]){
  const kind=rest?'pending':'open';
  test(kind+' edit confirms exact original and requested levels only once',async()=>{
    const {review,t,c,state}=setup(rest);
    const r=await review();
    assert.ok(r.review?.valid(),r.text);
    const text=r.review.lines.join(' ');
    assert.match(text,rest?/entry 94.*stop 89.*target 113/:/stop 105.*target 85/);
    if(rest)assert.match(text,/recalculated/);
    assert.equal(state.writes.length,0);
    const first=r.review.execute(yes);
    await r.review.execute(yes);
    assert.match(await first,/Verified changes on 1 of 1/);
    const {key:account,...before}=c;
    assert.deepEqual(state.writes,[{trade:t.ticket,action:'chart-manage',act:'edit',expectedKeys:[account],
      expectedEdit:{[account]:before},...(rest?{entry:94,stop:89,target:113}:{stop:105,target:85})}]);
    assert.equal(r.review.valid(),false);
    assert.ok((await review()).review,'a fresh review can open after submission');
  });

  test(kind+' edit cannot submit a stale snapshot or a change invalidated by price',async()=>{
    for(const change of [p=>p.c.stop++,p=>p.c.price++,p=>p.c.target++,p=>p.c.lots++,
      p=>p.c.state=rest?'open':'resting',p=>p.state.accounts[0].kind='live',
      p=>p.state.px=rest?93:106,p=>p.cell.stale=true,p=>p.state.expired=true]){
      const p=setup(rest),r=await p.review();
      change(p);
      await r.review.execute(yes);
      assert.equal(p.state.writes.length,0,String(change));
    }
  });
  test(kind+' edit never confirms missing, malformed or changed levels',async()=>{
    for(const patch of [{stop:undefined},{price:93},{target:null},{lots:0},{key:second},{state:'same'},
      {why:'rejected'},...(!rest?[{lots:0.3}]:[])]){
      const p=setup(rest),r=await p.review();
      Object.assign(p.state.results[0],patch);
      assert.match(await r.review.execute(yes),/Check Open and cTrader/);
      assert.equal(p.state.writes.length,1);
    }
  });

  test(kind+' dismiss clears only its own editor',async()=>{
    const p=setup(rest),r=await p.review();
    r.review.release();
    assert.equal(r.review.valid(),false);
    const next=await p.review();
    r.review.release();
    assert.ok(next.review.valid());
    assert.equal(p.state.writes.length,0);
  });
}

test('reviewed stop edit verifies a second copy already at the requested stop',async()=>{
  const p=setup();
  p.t.copies.push({...p.c,key:second,stop:105});
  p.state.accounts.push({key:second,tail:'4567',kind:'demo'});
  p.state.results[0].target=90;
  p.state.results.push({...p.state.results[0],key:second,state:'same'});
  const r=await p.review({stop:105});
  assert.match(await r.review.execute(yes),/Verified changes on 2 of 2/);
  assert.equal(p.state.writes[0].expectedEdit[second].stop,105);
  assert.equal(Object.hasOwn(p.state.writes[0],'target'),false);
});

test('reviewed target removal is explicit and does not alter the stop',async()=>{
  const p=setup(),r=await p.review({target:null});
  assert.match(r.review.lines.join(' '),/target remove/);
  Object.assign(p.state.results[0],{stop:110,target:null});
  assert.match(await r.review.execute(yes),/Verified changes/);
  assert.equal(p.state.writes[0].target,null);
  assert.equal(Object.hasOwn(p.state.writes[0],'stop'),false);
});
