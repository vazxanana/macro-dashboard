import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const S=require('../assets/saturn-talk.js'),desk=require('../assets/pet-desk.js');

function fixture(start=1000){
  let at=start,answer='';
  const t=S.create({desk,now:()=>at});
  function read(market,text){
    const q=desk.called(market)+' price';
    t.hear();t.rewrite(q,answer);t.did(q,'read',{market,intent:'price'});
    answer=text;
  }
  function ask(q){
    t.hear();
    const r=t.rewrite(q,answer);
    assert.ok(r?.text&&!r?.ask);
    return answer=r.text;
  }
  return {ask,read,t,advance:ms=>{at+=ms;}};
}
const gold='Gold is 2,500.0, up 1.00% on the previous day’s close. Today’s range so far 2,450.0 – 2,510.0. OANDA mid price; days run on UTC.';
const silver='Silver is 31.000, down 2.25% on the previous day’s close. Today’s range so far 30.000 – 32.000. OANDA mid price; days run on UTC.';
function history(){
  const p=fixture();
  p.read('xau',gold);p.advance(1000);
  p.read('xag',silver);p.advance(1000);
  p.read('xau',gold.replace('2,500.0','2,507.0'));p.advance(1000);
  p.read('xau',gold.replace('2,500.0','2,503.0'));p.advance(1000);
  p.read('xau',gold.replace('2,500.0','2,509.0'));
  return p;
}
test('correct a comparison without losing the selected observation',()=>{
  const p=history();
  p.ask('were my saved quotes above 2503?');
  assert.match(p.ask('last matching quote'),/Display 4/);
  assert.match(p.ask('include equal prices'),/3 of 4.*at least 2503/s);
  assert.match(p.ask('this matching quote'),/Display 4/);
  assert.match(p.ask('which quote matches changed?'),/Added displays • 3.*Lost displays • none.*Still matching • 2, 4/s);
  assert.match(p.ask('no, I meant below'),/1 of 4.*no longer matches/s);
  assert.match(p.ask('undo quote correction'),/at least 2503/);
  assert.match(p.ask('why did that quote match?'),/Display 4.*above 2503/s);
  assert.match(p.ask('redo quote correction'),/below 2503/);
  assert.match(p.ask('why did display three match?'),/did not match.*equal to 2503/);
});
test('repair one edge, switch range polarity and branch after undo',()=>{
  const p=history();
  p.ask('were the displayed prices between 2503 and 2507?');
  assert.match(p.ask('change the upper edge to 2509'),/3 of 4.*between 2503 and 2509/s);
  assert.match(p.ask('actually, I meant the lower edge is 2500'),/4 of 4.*between 2500 and 2509/s);
  assert.match(p.ask('no, outside'),/0 of 4/);
  assert.match(p.ask('undo quote change'),/4 of 4/);
  assert.match(p.ask('make that 2502 to 2508'),/2 of 4/);
  assert.match(p.ask('redo quote change'),/No quote correction/);
  assert.match(p.ask('I meant below'),/single level/);
  assert.match(p.ask('change the lower bound to 2520'),/ascending/);
  assert.match(p.ask('repeat the quote check'),/between 2502 and 2508.*Checked displays.*Display 4/s);
});
test('hypotheticals retain selection, condition and redo history',()=>{
  const p=history();
  p.ask('were the displayed prices below 2509?');
  p.ask('first matching quote');
  p.ask('actually, above 2507');
  p.ask('undo quote correction');
  assert.match(p.ask('what if I meant above 2503?'),/Preview only.*2 of 4/s);
  assert.match(p.ask('this matching quote'),/below 2509.*Display 1/s);
  assert.match(p.ask('redo quote correction'),/above 2507/);
});
test('a corrected pair stays scoped and expires as a unit',()=>{
  const p=history();
  p.ask('list saved prices');
  p.ask('compare quotes one and four');
  p.ask('were those two displayed quotes above 2501?');
  assert.match(p.ask('I meant 2500'),/1 of 2/);
  assert.match(p.ask('include ties'),/2 of 2/);
  p.advance(296000);
  assert.match(p.ask('undo quote correction'),/expired/);
});
