import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function fixture(){
 let t=new Date(2026,11,28,9).getTime(),reads=0;
 const disk=new Map([['ms-acct','{"u":"alice"}']]);
 const events=[[35,'EUR|First'],[35,'USD|Second'],[60,'USD|Third'],[65,'EUR|Fourth'],[90,'ALL|Global'],[230,'USD|Sixth']]
  .map(([m,key])=>({key,at:new Date(t+m*60000).toISOString()}));
 const c=P.create({u:'alice',now:()=>t,store:()=>({getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)}),
  desk:{key:k=>k,name:k=>k},world:{events:()=>{reads++;return events;},alerts:()=>[],lines:()=>[],journal:()=>[]}});
 return {c,events,reads:()=>reads,advance:m=>t+=m*60000,suggest:()=>c.suggest({market:'eurusd'}),ask:q=>c.heard(q)?.text};
}
test('a moving half-hour boundary includes simultaneous scheduled releases exactly at the edge',async()=>{
 const p=fixture();await p.suggest();
 assert.match(p.ask('what is due in the next half hour?'),/No matches in this snapshot/);
 p.events.length=0;p.advance(5);
 const nearby=p.ask('which releases entered the 30 minute window?');
 assert.match(nearby,/2 scheduled.*First.*30 minutes.*Second/s);
 assert.doesNotMatch(nearby,/Third/);
 assert.match(p.ask('what is coming up next?'),/2 scheduled.*First.*Second/s);
 assert.match(p.ask('show events in the next hour'),/4 scheduled.*Fourth/s);
 assert.equal(p.reads(),1);
});
test('countdowns and time windows preserve page, filtered numbers and the original reminder',async()=>{
 const p=fixture();await p.suggest();
 assert.match(p.ask('when is release 3'),/timeline.*first/);
 p.ask('show the release timeline');p.ask('next release page');
 assert.match(p.ask('what is still upcoming'),/6 scheduled.*when is release 6/s);
 assert.match(p.ask('previous release page'),/page 1 of 2/);
 p.ask('only USD events');p.advance(7);
 assert.match(p.ask('show releases in the next 30 minutes'),/1 scheduled.*Second/s);
 assert.match(p.ask('when is event number two'),/Third.*53 minutes/);
 assert.match(p.ask('compare releases 1 and 2'),/Second.*Third/);
 assert.match(p.ask('when is it'),/First.*28 minutes/);
});
test('calendar coverage, bounds and original context expiry remain explicit',async()=>{
 const p=fixture();await p.suggest();p.advance(1);
 assert.match(p.ask('list events in the next four hours'),/calendar ends before this window/);
 assert.match(p.ask('list events in the next 241 minutes'),/1 to 240/);
 assert.match(p.ask('when is release 0'),/1 to 6/);
 p.advance(9);
 assert.equal(p.ask('what is still due'),undefined);
});
