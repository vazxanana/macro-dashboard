import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'},{market:'btc',frame:'5m'}];
const parse=(q,grid=panels)=>tasks.saveDrawingRequest(q,grid);

test('saving drawing history distinguishes latest matching, original and current drawings',()=>{
 for(const [q,source,kind,order,name] of [
  ['save the earlier box from Bitcoin as Range',2,'box','latest','Range'],
  ['save the previous box from BTC as NY-1',2,'box','latest','NY-1'],
  ['save the original Fibonacci from Nasdaq as My Fib',1,'fib','first','My Fib'],
  ['save the first Fibonacci from NQ as Morning Setup',1,'fib','first','Morning Setup'],
  ['save the last box from panel 3 as Range',2,'box','current','Range'],
  ['save the box from Gold as London AM',0,'box','current','London AM']
 ])assert.deepEqual(parse(q),{source,kind,order,name,plural:false},q);
});

test('whole-panel and typed plural requests preserve their different scopes and name casing',()=>{
 assert.deepEqual(parse('save the drawings from panel 2 as London'),{
  source:1,kind:null,order:'current',name:'London',plural:true
 });
 assert.deepEqual(parse('save the boxes from Nasdaq as NQ Ranges'),{
  source:1,kind:'box',order:'current',name:'NQ Ranges',plural:true
 });
});

test('ambiguous or unavailable panels cannot silently supply the wrong setup',()=>{
 const grid=[...panels,{market:'btc',frame:'1h'}];
 for(const q of ['save the earlier box from Bitcoin as Range','save the last box from panel 5 as Range',
  'save the original Fibonacci from NQ 1h as My Fib','save the drawings from ES as London']){
  const result=parse(q,grid);
  assert.ok(result?.error,q);
  assert.equal(Object.hasOwn(result,'source'),false,q);
 }
 assert.deepEqual(parse('save the earlier box from Bitcoin 1h as Hourly BTC',grid),{
  source:3,kind:'box',order:'latest',name:'Hourly BTC',plural:false
 });
});

test('unscoped, unrelated, negated or mixed requests cannot save chart routines',()=>{
 for(const q of ['save the box as London','save the earlier Fibonacci as My Fib','save that as Range',
  'copy the box from Bitcoin to Gold','do not save the last box from panel 3 as Range',
  'save the drawings from panel 2 as London?','save the earlier box from Bitcoin as Range then buy NQ',
  'save the original Fibonacci from Nasdaq as My Fib and cancel orders','save the box from Gold as Range then clear drawings'])
  assert.equal(parse(q),null,q);
});
