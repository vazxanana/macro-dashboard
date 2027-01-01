import test from 'node:test';
import assert from 'node:assert/strict';
import P from '../assets/saturn-proactive.js';

function fixture(){
 let t=new Date(2026,11,28,9).getTime(),reads=0,same=true;
 const disk=new Map([['ms-acct','{"u":"alice"}']]),rows=[];
 const add=(key,m,status)=>rows.push({key,at:new Date(t+m*60000).toISOString(),status});
 add('EUR|First',60);add('USD|Second',60);add('USD|Second',60);
 add('USD|Third',90);add('ALL|Global',100);add('EUR|Fifth',105);
 add('EUR|Sixth',120);add('USD|Seventh',121);
 add('EUR|Dropped',70,'postponed');add('JPY|Unrelated',90);add('USD|Late',241);
 const c=P.create({u:'alice',now:()=>t,store:()=>({getItem:k=>disk.get(k),setItem:(k,v)=>disk.set(k,v)}),
  desk:{key:k=>k,name:k=>k},world:{events:()=>{reads++;return rows;},alerts:()=>[],lines:()=>[],journal:()=>[]}});
 return {c,rows,disk,reads:()=>reads,advance:m=>t+=m*60000,move:()=>same=false,
  suggest:()=>c.suggest({market:'eurusd',sameChart:()=>same}),ask:q=>c.heard(q)?.text};
}
test('timeline pages use stable numbers from the original remark',async()=>{
 const p=fixture();
 assert.match(await p.suggest(),/7 matches/);
 const stored=[...p.disk];
 p.rows.length=0;
 const first=p.ask('show the release timeline');
 assert.match(first,/page 1 of 2.*UTC.*First.*Fifth/s);
 assert.doesNotMatch(first,/Dropped|Unrelated|Late|Sixth/);
 assert.match(p.ask('next release page'),/6\..*Sixth.*Seventh/s);
 assert.match(p.ask('next release page'),/Already on the last/);
 assert.match(p.ask('compare releases 7 and 6'),/Sixth.*one minute before.*Seventh/);
 assert.match(p.ask('previous timeline page'),/page 1 of 2/);
 assert.deepEqual([...p.disk],stored);
 assert.equal(p.reads(),1);
});
test('filtering and cross-release comparisons preserve the original countdown',async()=>{
 const p=fixture();await p.suggest();
 assert.match(p.ask('compare releases 1 and 2'),/timeline.*first/);
 const simultaneous=p.ask('only overlapping releases');
 assert.match(simultaneous,/First.*Second/s);
 assert.doesNotMatch(simultaneous,/Third|Global/);
 assert.match(p.ask('compare releases 1 and 2'),/scheduled together/);
 assert.match(p.ask('show USD events'),/Second.*Third.*Seventh/s);
 assert.match(p.ask('only JPY events'),/previous list is unchanged/);
 assert.match(p.ask('compare releases 1 with 2'),/Second.*30 minutes before.*Third/);
 assert.match(p.ask('only global releases'),/Global matches/);
 assert.match(p.ask('compare releases 1 and 1'),/two different release numbers/);
 p.advance(5);
 assert.match(p.ask('how long until it?'),/First.*55 minutes/);
});
test('the release list cannot outlive the original context',async()=>{
 for(const change of [p=>p.advance(10),p=>p.move(),p=>p.disk.delete('ms-acct'),p=>p.c.leaveTopic()]){
  const p=fixture();await p.suggest();
  assert.match(p.ask('list matching releases'),/First/);
  change(p);
  assert.equal(p.ask('next release page'),undefined);
  assert.equal(p.ask('compare releases 1 and 2'),undefined);
 }
});
