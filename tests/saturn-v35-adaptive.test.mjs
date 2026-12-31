import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../assets/companion-live.js',import.meta.url),'utf8');
const body=source.match(/function adaptivePause\([^)]*\)\{[\s\S]*?\n\}/)[0];
const pause=runInNewContext(body+'\nadaptivePause');

test('Adaptive pause uses conservative defaults until three valid breaks',()=>{
  for(const gaps of [undefined,null,[],[60,1000,59,1001,-1,NaN,Infinity,'100',null]]){
    assert.equal(pause(gaps,1200),460);
    assert.equal(pause(gaps,1201),600);
  }
  assert.equal(pause([60,60,60],1200),280);
  assert.equal(pause([60,60,60],1201),420);
});
test('Adaptive pause uses the latest twelve valid breaks and preserves input order',()=>{
  const gaps=Object.freeze([900,900,900,900,...Array(10).fill(100),950,900,...Array(14).fill(50)]);
  assert.equal(pause(gaps,700),280);
  assert.equal(pause(gaps,5500),420);
  assert.equal(pause([...gaps,900],700),800);
  assert.equal(pause([...gaps,900],5500),900);
});
test('Adaptive pause models the upper percentile with extra time for longer utterances',()=>{
  const gaps=[150,180,200,210,900];
  assert.equal(pause(gaps,500),370);
  assert.equal(pause(gaps,1800),450);
  let short=0,long=0;
  for(let gap=60;gap<=1000;gap+=10){
    const history=[gap,gap,gap];
    const s=pause(history,500),l=pause(history,1800);
    assert.ok(s>=short&&s>=280&&s<=800);
    assert.ok(l>=long&&l>=420&&l<=900&&l>=s);
    short=s;long=l;
  }
});
