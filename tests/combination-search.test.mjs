import test from 'node:test';
import assert from 'node:assert/strict';
import {resample,read,side,walk,look,picked,checked,stats} from '../research/edge/combination-search/run.mjs';
const b=(k,open,high,low,close=open)=>({time:k*300,open,high,low,close});
test('walk: stop first, gap at its opening, target, time limit',()=>{
  assert.deepEqual(walk([b(0,100,130,80)],0,1,10,2,9000),[-1,300]);
  assert.deepEqual(walk([b(0,100,101,99),b(1,85,86,84)],0,1,10,2,9000),[-1.5,600]);
  assert.deepEqual(walk([b(0,100,101,99),b(1,85,86,79)],0,-1,10,2,9000),[2,600]);
  assert.deepEqual(walk([b(0,100,101,99),b(1,105,106,104)],0,1,10,0,300),[0.5,300]);
  assert.equal(walk([b(0,100,101,99)],0,1,10,2,9000),null);
});
test('a candle is closed before its signal is entered',()=>{
  const Q=resample([b(0,1,2,1,2),b(5,2,3,2,3),b(6,3,4,3,4)],1800);
  assert.equal(Q.length,2);assert.equal(Q[0].next,2);assert.equal(Q[0].c,3);
});
test('signals: a break of the last 20 and its failure are opposite sides',()=>{
  const flat=Array.from({length:30},(_,i)=>({t:i,o:100,h:101,l:99,c:100})),D=read(flat);
  assert.equal(side([...flat,{o:100,h:103,l:100,c:102}],D,30,'break20'),1);
  assert.equal(side([...flat,{o:100,h:103,l:100,c:100}],D,30,'failed20'),-1);
});
test('the marks find a real edge and refuse a one-sided one',()=>{
  const make=(edge,y)=>Array.from({length:400},(_,i)=>({t:Date.UTC(y,0,1)/1000+i*400000,s:i%2?1:-1,R:edge(i)}));
  assert.ok(picked(look(make(i=>i%4<2?1.4:-1,2014),2014,2020)));
  assert.ok(!picked(look(make(i=>i%2?0.9:-0.1,2014),2014,2020)));
  assert.ok(checked(look(make(i=>i%4<2?1.4:-1,2020),2020,2026)));
  assert.equal(stats([1,1]).t,0);
});
