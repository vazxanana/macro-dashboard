import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const match=source.match(/^([ \t]*)function trackingCaption\([^\n]*\{[\s\S]*?(?=^\1(?:async )?function \w+\()/m);
assert.ok(match,'Expected trackingCaption followed by another function in the same scope');
const caption=vm.runInNewContext(match[0]+'\ntrackingCaption');
const watch={title:'GBPUSD 4h',action:{trigger:'break',once:true,then:'retest'},pending:[],finished:'',tracking:true};
const pending=[{side:'A',price:110},{side:'V',price:90}];
function check(changes,status){
 const text=caption({...watch,...changes});
 assert.equal(typeof text,'string');
 assert.ok(text.includes(watch.title),text);
 assert.ok(text.includes(status),text);
 return text;
}

test('an armed one-shot chain names the chart and next trigger',()=>{
 check({},'Next break');
});

test('pending retests take priority over the next break and count additional levels',()=>{
 const single=check({pending:pending.slice(0,1)},'Retest A 110');
 assert.doesNotMatch(single,/Next break|\+\d/);
 const multiple=check({pending},'Retest A 110');
 assert.match(multiple,/\+1\b/);
 assert.doesNotMatch(multiple,/Next break/);
});

test('completed and expired watches do not display an outstanding trigger',()=>{
 for(const [finished,label] of [['Break and retest complete.','Complete'],['This watch expired.','Expired']]){
  const text=check({pending,finished},label);
  assert.doesNotMatch(text,/Next break|Retest A 110/);
 }
});

test('without a trigger the caption distinguishes automatic tracking from a fixed watch',()=>{
 check({action:null,tracking:true},'Tracking');
 check({action:null,tracking:false},'Watching');
});
