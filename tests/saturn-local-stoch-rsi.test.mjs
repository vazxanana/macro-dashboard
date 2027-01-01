import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const I=require('../assets/saturn-indicators.js');
const MS=require('../assets/ms-script.js');

function read(request){
  const parsed=I.parse('make an indicator '+request);
  assert.equal(parsed.ok,true,parsed.ask);
  return parsed.spec;
}

test('stochastic RSI smooths RSI against its own bounds and shares work across lines',()=>{
  const spec=read('of stochastic RSI 14, 12, 3, 2 with lines at 20 and 80');
  const {code,overlay}=I.build(spec);
  assert.equal(overlay,false);
  assert.deepEqual(spec.levels,[20,80]);
  assert.equal(code.match(/ta\.rsi\(/g).length,1);
  assert.equal(code.match(/ta\.stoch\(/g).length,1);
  const bars=Array.from({length:150},(_,i)=>{
    const close=100+Math.sin(i/4)*5+Math.cos(i/3);
    return {time:1700000000+i*60,high:close+4,low:close-1,open:close,close,volume:100};
  });
  const run=code=>{
    const result=MS.run('pine',code,bars);
    assert.ok(!result.error,result.error);
    return result.plots;
  };
  const [k,d]=run(code);
  const [r]=run(I.build(read('of RSI 14')).code);
  const raw=i=>{
    const range=r.v.slice(i-11,i+1),lo=Math.min(...range);
    return 100*(r.v[i]-lo)/(Math.max(...range)-lo);
  };
  const avg=i=>(raw(i)+raw(i-1)+raw(i-2))/3;
  for(let i=60;i<bars.length;i++){
    assert.ok(Math.abs(k.v[i]-avg(i))<1e-8);
    assert.ok(Math.abs(d.v[i]-(avg(i)+avg(i-1))/2)<1e-8);
  }
});

test('explicit line selection, confirmations and linked setting revisions',()=>{
  assert.equal(read('of stoch RSI %D 14 14 3 3').plots.length,1);
  assert.match(I.build(read('that marks when stoch RSI K 14 14 3 3 crosses above 20')).code,/barstate.isconfirmed/);
  const original=read('of stochrsi 14 14 3 3');
  const first=I.revise('set RSI length to 9',original).spec;
  const second=I.revise('change K smoothing to 1',first).spec;
  assert.deepEqual(second.plots.map(p=>[p.rsi,p.n,p.smooth,p.d]),[[9,14,1,3],[9,14,1,3]]);
  assert.equal(original.plots[0].rsi,14);
  assert.ok(I.revise('change 14 to 20',original).ask);
  assert.ok(I.revise('change D smoothing to 0',second).ask);
});

test('incomplete and unsafe settings require clarification before a draft',()=>{
  for(const args of ['','14 3 3','201 14 3 3','14 1 3 3','14 14 0 3','14 14 3 101'])
    assert.equal(I.parse('make an indicator of stoch RSI '+args).ok,false);
});
