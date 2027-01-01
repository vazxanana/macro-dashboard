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
test('distinguish displayed thresholds from the daily range',()=>{
  const p=history();
  assert.match(p.ask('did any displayed quotes reach 2,509?'), /1 of 4 displayed prices matched.*Display 4.*2509.*Movement between requests is unknown/s);
  assert.match(p.ask('did any of those displayed quotes exceed 2509?'), /0 of 4/);
  assert.match(p.ask('how many saved prices were at most 2503?'), /2 of 4/);
  assert.match(p.ask('what about a displayed level of 2500?'), /1 of 4/);
  assert.match(p.ask('did all recent prices stay within 2500 and 2509?'), /4 of 4/);
});
test('inspect matches, ties and other observations',()=>{
  const p=history();
  assert.match(p.ask('were my displayed quotes between 2503 and 2507?'), /2 of 4/);
  assert.match(p.ask('first matching quote'), /Display 2/);
  assert.match(p.ask('next matching quote'), /Display 3/);
  assert.match(p.ask('previous matching quote'), /Display 2/);
  assert.match(p.ask('list other quotes'), /Other displays.*Display 1.*Display 4/s);
  assert.match(p.ask('which displayed quote was closest?'), /either edge by 0.*Display 2.*Display 3/s);
  assert.match(p.ask('were the saved prices outside 2503 to 2507?'), /2 of 4.*Display 1.*Display 4/s);
});
test('respect the chosen pair and reject mixed markets',()=>{
  const p=history();
  p.ask('list saved prices');
  p.ask('compare quotes one and two');
  assert.match(p.ask('were those two displayed quotes above 2000?'), /same market/);
  p.ask('compare quotes one and four');
  assert.match(p.ask('were those two displayed quotes above 2501?'), /1 of 2.*Display 2.*2503/s);
});
test('reject malformed levels and stale selections',()=>{
  const p=history();
  assert.match(p.ask('were my saved prices above 25,00?'), /positive/);
  assert.match(p.ask('were my saved prices between 2509 and 2500?'), /ascending/);
  p.ask('were my saved prices below 2508?');
  p.advance(296000);
  assert.match(p.ask('list matching quotes'), /expired/);
});
test('leave live chart requests alone',()=>{
  for(const q of ['did price close above 2500 over five candles?', 'mark displayed prices above 2500','draw a box between 2500 and 2509']){
    const p=history();
    p.t.hear();
    assert.doesNotMatch(p.t.rewrite(q,'')?.text||'', /displayed prices matched|recent completed desk price/);
  }
});
