import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {routeLessonKey}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source={market:'xau',frame:'1h'};
const stops=[{market:'xag',frame:'30m'},{market:'wtico',frame:'1h'}];

test('Lesson keys retain only canonical market and interval pairs',()=>{
  const extra={note:'private',families:{ema:[20]},toJSON(){throw Error('Do not serialize input objects');}};
  const key=routeLessonKey({...extra,...source},stops.map(({market,frame})=>({frame,...extra,market})));
  assert.equal(key,JSON.stringify({source,targets:stops}));
  assert.equal(key,routeLessonKey(source,stops));
  assert.notEqual(key,routeLessonKey(source,[...stops].reverse()));
  assert.notEqual(key,routeLessonKey({...source,frame:'4h'},stops));
});

test('Lesson keys allow one to four destinations including distinct intervals on the same market',()=>{
  const targets=['1m','1h','1d','1w'].map(frame=>({market:'xag',frame}));
  for(let i=1;i<=4;i++)assert.deepEqual(JSON.parse(routeLessonKey(source,targets.slice(0,i))).targets,targets.slice(0,i));
  for(const invalid of [null,[],[...targets,stops[1]],[stops[0],stops[0]],new Array(1)])assert.equal(routeLessonKey(source,invalid),null);
});

test('Lesson keys reject noncanonical names, object properties and malformed intervals at either end',()=>{
  for(const invalid of [null,{},...['gold','constructor','__proto__','xau and apply',['xau']].map(market=>({market,frame:'1h'})),
    ...['1 hour','3h','toString',['1h']].map(frame=>({market:'xau',frame}))]){
    assert.equal(routeLessonKey(invalid,stops),null);
    assert.equal(routeLessonKey(source,[invalid]),null);
  }
});
