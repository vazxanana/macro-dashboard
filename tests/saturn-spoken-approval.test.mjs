// Pure voice and conversation checks. No host, account or command executor.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const voice=require('../assets/saturn-voice.js');
const talk=require('../assets/saturn-talk.js');
const desk={
  marketIn:word=>({gold:'xau',silver:'xag'})[word],
  called:key=>({xau:'gold',xag:'silver'})[key]
};
function after(q,kind,intent){
  const t=talk.create({desk});
  t.hear();
  t.did(q,kind,intent);
  t.hear();
  return t;
}

for(const lead of ['proceed','apply it','sounds good','do that','go on then','don’t','no','do not','approve']){
  test('voice leaves the entire utterance intact after “'+lead+'”',()=>{
    const q=lead+', show gold h four';
    assert.equal(voice.fix(q),q);
  });
}

for(const prior of ['approved','confirmed','go ahead','do it','proceed','apply it','yes','approve','confirm']){
  test('a correction cannot replay “'+prior+'” on a new market',()=>{
    const result=after(prior,'do').rewrite('no, I meant silver');
    assert.equal(result?.ask,undefined);
  });
}

const afterPrice=()=>after('gold price','read',{market:'xau',intent:'price'});
for(const refusal of ['don’t','do not','never']){
  test('no market is filled into a refused alert after “'+refusal+'”',()=>{
    const result=afterPrice().rewrite(refusal+' alert me when it hits 2400');
    assert.equal(result?.ask,undefined);
  });
}

test('ordinary timeframe and affirmative alert requests still resolve',()=>{
  assert.equal(voice.fix('show gold h four'),'show gold 4 hour');
  assert.equal(afterPrice().rewrite('alert me when it hits 2400')?.ask,'alert me when gold hits 2400');
});

test('only an alert creation can seed another priced alert',()=>{
  for(const prior of ['confirm alert','cancel my alert','approve alert','delete alert']){
    assert.equal(after(prior,'do').rewrite('same for silver at 30')?.ask,undefined,prior);
  }
});

test('an unrelated sentence with a valid code stays intact',()=>{
  for(const q of ['we discussed gold h four','show gold h four to my neighbour','my goal is EMA to hundred']){
    assert.equal(voice.fix(q),q);
  }
});
