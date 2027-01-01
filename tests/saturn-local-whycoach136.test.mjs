import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-coach.js';

function fixture(multi=false){
 const d=Date.UTC(2026,11,18)/86400000;
 let now=new Date(2026,11,18,12).getTime();
 const data={length:'short',items:[
  {id:9,kind:'goal',text:'Read notes',at:d-20,days:[d-4],kept:[d-2]},
  {id:12,kind:'mistake',text:'Chasing entries',at:d-30,days:[d,d,d-1,d-2,d-8,d+1],kept:[d-2,d-3]}
 ]};
 if(multi)data.items.push({...data.items[0],id:15,text:'Review losses'});
 const c=C.create({u:'alex',now:()=>now,store:()=>({getItem:()=>JSON.stringify(data),setItem:()=>assert.fail('no writes')})});
 return {data,d,c,tick:n=>now+=n,ask(q){c.heard(q);return c.turn(q)?.text||'';}};
}

test('pattern explanation reconciles two windows and conflicting dates',()=>{
 const f=fixture();
 assert.match(f.ask('show my mistake patterns'),/Chasing entries.*2 days.*1 in the previous/);
 const proof=f.ask('How do you know?');
 for(const re of [/reported — 18 Dec, 17 Dec/,/Avoided — 15 Dec/,/Excluded conflicting reports — 16 Dec/,/Previous 7 days.*10 Dec/,/at least two distinct days/])assert.match(proof,re);
 assert.doesNotMatch(proof,/19 Dec/);
});

test('goal explanation gives saved date and both outcomes',()=>{
 const f=fixture();
 f.ask('show my goals');
 const proof=f.ask('What are you basing that on?');
 for(const re of [/28 Nov/,/missed — 14 Dec/,/Kept — 16 Dec/])assert.match(proof,re);
});

test('clarification keeps original numbering and only offers items in view',()=>{
 const f=fixture(true);
 f.ask('show my goals');
 const prompt=f.ask('how do you know?');
 assert.match(prompt,/3\. Review losses/);
 assert.doesNotMatch(prompt,/Chasing/);
 const answer=f.ask('number 3');
 assert.match(answer,/Review losses/);
 assert.doesNotMatch(answer,/Read notes/);
});

test('unrelated questions and clearing conversation end evidence context',()=>{
 const f=fixture();
 f.ask('show my goals');
 assert.equal(f.ask('how do you know gold will rise?'),'');
 assert.equal(f.ask('how do you know?'),'');
 f.ask('show my goals');
 f.c.release();
 assert.equal(f.ask('how do you know?'),'');
});

test('clarification does not extend the two minute limit',()=>{
 const f=fixture(true);
 f.ask('show my goals');
 f.tick(100000);
 f.ask('how do you know?');
 f.tick(20000);
 assert.match(f.ask('number 3'),/out of date/);
});

test('replaced memories are never exposed in a follow-up',()=>{
 const f=fixture();
 f.ask('show my goals');
 f.data.items[0].text='Confidential';
 const answer=f.ask('how do you know?');
 assert.match(answer,/out of date/);
 assert.doesNotMatch(answer,/Confidential/);
});

test('reports before tracking and duplicates do not establish repetition',()=>{
 const f=fixture();
 f.data.items[1].at=f.d;
 assert.match(f.ask('show my mistake patterns'),/No repeated mistake/);
 const answer=f.ask('which dates did you count?');
 assert.match(answer,/Fewer than two/);
 assert.doesNotMatch(answer,/17 Dec|16 Dec|10 Dec/);
});
