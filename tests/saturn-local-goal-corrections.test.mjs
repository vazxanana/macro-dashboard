import {test} from 'node:test';
import assert from 'node:assert/strict';
import coach from '../assets/saturn-coach.js';

function fixture(){
 const data=new Map();
 let clock=10000000;
 const store=()=>({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
 const open=()=>coach.create({u:'member',store,now:()=>clock});
 const c=open(),ask=q=>{c.heard(q);return c.turn(q)?.text;};
 const titles=()=>JSON.parse(data.get('aureum.saturn.coach.v1:member')||'{"items":[]}').items.map(i=>i.text);
 return {c,ask,titles,open,advance:delta=>clock+=delta};
}
test('newly saved goal accepts chained corrections without boilerplate',()=>{
 const {ask,titles,open}=fixture();
 ask('I want to wait for confirmation');ask('yes');
 ask('actually, I meant to Journal daily');
 assert.deepEqual(titles(),['Journal daily']);
 ask('change that goal to Review London trades');
 assert.match(open().turn('show goals').text,/Review London trades/);
 assert.deepEqual(titles(),['Review London trades']);
});
test('rewording a pending proposal still needs consent',()=>{
 const {ask,titles}=fixture();
 ask('I want to wait for confirmation');
 assert.match(ask('actually I meant journal every day'),/Should I remember/);
 assert.deepEqual(titles(),[]);ask('yes');assert.deepEqual(titles(),['journal every day']);
});
test('clock expiry, reset and intervening turns discard the target',()=>{
 for(const end of [f=>f.advance(120000),f=>f.advance(-1),f=>f.c.release(),f=>f.c.heard('open gold'),f=>f.c.turn('hello')]){
  const f=fixture();f.ask('add goal Keep a journal');end(f);
  f.ask('change that goal to Review trades');
  assert.deepEqual(f.titles(),['Keep a journal']);
 }
});
test('another tab changing the goal invalidates a stale correction',()=>{
 const f=fixture();f.ask('add goal Keep a journal');
 f.open().turn('rename goal 1 to New title');
 f.ask('actually I meant another title');
 assert.deepEqual(f.titles(),['New title']);
});
test('do not silently edit on questions, jokes, commands, duplicates or withdrawals',()=>{
 for(const q of ['actually I meant open gold','actually I meant EURUSD','I meant gold at 2300','I meant 15m','change that goal to Maybe tomorrow','change that goal to Wait more?','actually I meant wait more lol','I meant never mind','actually I meant Daily review']){
  const f=fixture();f.ask('add goal Daily review');f.ask('add goal Wait for confirmation');f.ask(q);
  assert.deepEqual(f.titles(),['Daily review','Wait for confirmation'],q);
 }
});
test('a just-saved mistake is never a goal correction target',()=>{
 const f=fixture();f.ask('I keep chasing entries');f.ask('yes');
 const before=f.titles();f.ask('change that goal to Different words');
 assert.deepEqual(f.titles(),before);
});
