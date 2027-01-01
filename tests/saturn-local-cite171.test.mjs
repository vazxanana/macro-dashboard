import {test} from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
async function context(excerpts,indicators=['EMA 20','SMA 50']){
 const state={ready:true,market:'xau',frame:'1h',indicators};
 let view,allowed=true,calls=0;
 const reader=tasks.sourceReader({chartStudies:()=>state,allowed:()=>allowed,clock:()=>1000,storage:()=>null,paint:v=>view=v,
 lookup:async()=>{calls++;return {references:excerpts.map((excerpt,i)=>({file:'Source '+i,offset:0,excerpt:'Momentum '+excerpt}))}}});
 reader.handle('search my notes for momentum');await new Promise(resolve=>setImmediate(resolve));
 const button=label=>view.controls.find(c=>c.label===label)?.run;
 button('Check chart context')();
 return {state,reader,view:()=>view,button,calls:()=>calls,deny:()=>allowed=false};
}
const readings=['Gold H1 EMA 20 and EMA 35. Silver H1 EMA 80.','XAU/USD 1 hour EMA 20.','Gold H1 EMA 50.','Silver H1 EMA 20.'];
test('discuss a requested setting without borrowing numbers from another chart',async()=>{
 const p=await context(readings);
 const ask=q=>{assert.equal(p.reader.handle(q),true,q);return p.view();};
 const exact=ask('Which sources mention EMA 20?');
 assert.equal(exact.rows.length,2);
 assert.match(exact.status,/EMA 20 • 2 file labels/);
 const other=ask('Where do they disagree?');
 assert.equal(other.rows.length,2);
 assert.match(other.status,/EMA 35.*EMA 50.*does not establish a conflict/s);
 assert.doesNotMatch(other.status,/EMA 80/);
 assert.equal(ask('Which passages mention both?').rows.length,1);
 assert.equal(ask('Show all periods').rows.length,3);
 assert.equal(ask('Show the original setting').rows.length,2);
 assert.equal(p.calls(),1);
});
test('navigate within a filtered citation list and retire controls after changing the focus',async()=>{
 const p=await context(readings);
 p.reader.handle('show sources for EMA 20');
 const old=p.button('First chart citation');
 p.reader.handle('last chart citation');
 assert.match(p.view().status,/Chart citation 2 of 2/);
 old();assert.match(p.view().status,/Chart citation 2 of 2/);
 p.reader.handle('next chart citation');assert.match(p.view().status,/No further citation/);
 p.reader.handle('previous chart citation');assert.match(p.view().status,/Chart citation 1 of 2/);
 p.reader.handle('back to chart sources');assert.equal(p.view().rows.length,2);
 p.reader.handle('back to reading');assert.equal(p.view().rows.length,4);
});
test('a missing setting has no implied source and chart changes retire the comparison',async()=>{
 const p=await context(readings,[]);
 p.reader.handle('which files cite EMA 90 on this chart?');
 assert.equal(p.view().rows.length,0);assert.match(p.view().status,/No matching setting/);
 p.reader.handle('show other periods');assert.equal(p.view().rows.length,3);
 p.state.frame='4h';
 p.reader.handle('show all periods');assert.match(p.view().status,/chart changed/);
 assert.deepEqual(p.view().rows,[]);
 assert.equal(p.calls(),1);
});
