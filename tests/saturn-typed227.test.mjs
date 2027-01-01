import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';

const panels=[{market:'xau',frame:'1h'},{market:'nq',frame:'15m'}];
const resolve=(q,targets=panels,active=1)=>tasks.typedDrawingUndo(q,targets,active);

test('typed undo preserves the requested scope and distinguishes one mark from many',()=>{
 for(const [q,index,kind,plural] of [
  ['remove the boxes from both charts',null,'box',true],
  ['remove the Fibonacci from Gold',0,'fib',false],
  ['remove the fibs on all open charts',null,'fib',true],
  ['remove the box on panel 2',1,'box',false],
  ['remove the trend lines from NQ',1,'trend',true],
  ['remove the supply and demand zones from Gold',0,'zones',true],
  ['remove the support and resistance from Gold',0,'sr',false],
  ['remove the key levels from NQ',1,'levels',true],
  ['remove the fair value gaps from NQ',1,'gaps',true],
  ['remove the liquidity maps from Gold',0,'liquidity',true],
  ['remove the box on the other chart',1,'box',false]
 ])assert.deepEqual(resolve(q),{index,kind,plural},q);
});

test('multi-panel references must identify an available unambiguous scope',()=>{
 const targets=[...panels,{market:'xau',frame:'15m'}];
 assert.deepEqual(resolve('remove the Fibonacci from Gold 15m',targets),{index:2,kind:'fib',plural:false});
 assert.deepEqual(resolve('remove the fibs on all open charts',targets),{index:null,kind:'fib',plural:true});
 for(const q of ['remove the Fibonacci from Gold','remove the boxes from both charts',
  'remove the box on panel 4','remove the Fibonacci from Bitcoin','remove the box on the other chart']){
  const result=resolve(q,targets);
  assert.ok(typeof result?.error==='string'&&result.error.trim(),q);
  assert.ok(!Object.hasOwn(result,'index'),q);
 }
});

test('unscoped, manual, conditional, mixed and negated requests do not select a drawing type',()=>{
 for(const q of ['remove the Fibonacci','remove the boxes','remove all drawings','undo those drawings',
  'draw a box on Gold','remove my manual box on panel 2','do not remove the box on panel 2',
  'remove the box on panel 2?','remove the Fibonacci from Gold then buy NQ',
  'remove the box on panel 2 and cancel orders','remove the box on panel 2 if price drops',
  'remove the box and Fibonacci from both charts'])
  assert.equal(resolve(q),null,q);
});

test('canonical drawing commands map to the correct type regardless of colour or lookback',()=>{
 for(const [command,kind] of [
  ['draw a blue box','box'],['draw a box over the last 20 candles','box'],
  ['draw purple fibonacci','fib'],['draw a trend line','trend'],['mark supply','supply'],
  ['mark demand','demand'],['mark supply and demand','zones'],['mark highs and lows','range'],
  ['mark support and resistance','sr'],['mark fair value gaps','gaps'],['draw key levels','levels'],
  ['mark liquidity','liquidity']
 ])assert.equal(tasks.drawingUndoKind(command),kind,command);
 for(const command of ['','add EMA 20','remove the box','draw a box then buy gold','do not draw fibonacci'])
  assert.equal(tasks.drawingUndoKind(command),null,command);
});

test('standalone levels, channels and extensions stay separate from related drawings',()=>{
 for(const [command,kind] of [
  ['draw fibonacci extensions','extensions'],['mark high','high'],['mark low','low'],
  ['mark support','support'],['mark resistance','resistance'],['mark liquidity sweeps','sweeps'],
  ['draw range midpoint','midpoint'],['mark market structure','structure'],['mark order blocks','blocks'],
  ['draw a regression channel','regression'],['draw a donchian channel','donchian']
 ]){
  assert.equal(tasks.drawingUndoKind(command),kind,command);
  const subject=command.replace(/^(?:mark|draw) (?:a )?/,'');
  assert.equal(resolve('remove the '+subject+' on panel 2')?.kind,kind,command);
 }
 assert.notEqual(resolve('remove the fib extension from Gold').kind,tasks.drawingUndoKind('draw fibonacci'));
});
