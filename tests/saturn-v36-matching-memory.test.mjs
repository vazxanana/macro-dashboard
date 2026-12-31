import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const {spaceContextKey}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const source=readFileSync(new URL('../assets/pet-tasks.js',import.meta.url),'utf8');
const body=source.match(/function matchingSpaceEvents\([^)]*\)\{[\s\S]*?\n  \}/)[0];
const match=runInNewContext(body+'\nmatchingSpaceEvents',{spaceContextKey});
const now=2000000,origin={market:'xau',frame:'1h'};
const stops=[{market:'xag',frame:'1h',matches:2},{market:'eurusd',frame:'30m',matches:1}];
const vote=(minGoals=2)=>({at:now,reserve:1,limit:5,minGoals,minPeriods:3,context:spaceContextKey(origin,stops,minGoals,3)});
test('All matching events preserve identity and order across different goals',()=>{
  const events=Array.from({length:7},(_,i)=>Object.freeze(vote(i%2+1)));
  const input=Object.freeze([events[0],null,...events.slice(1)]);
  const selected=match(input,origin,stops.toReversed(),now);
  assert.equal(selected.length,events.length);
  events.forEach((event,i)=>assert.equal(selected[i],event));
});
test('Invalid, expired and mismatched events cannot be undone for the current chart',()=>{
  const events=[{at:now-1800000},{at:now+1},{reserve:-1},{reserve:11},{limit:0},{limit:9},{minGoals:1},{context:null}]
    .map(change=>({...vote(),...change}));
  assert.equal(match(events,origin,stops,now).length,0);
  assert.equal(match([vote()],{...origin,frame:'30m'},stops,now).length,0);
  assert.equal(match(null,origin,stops,now).length,0);
});
