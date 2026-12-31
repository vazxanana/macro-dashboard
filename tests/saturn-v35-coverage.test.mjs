import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {studyCoverage}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const period=(t,n)=>({t,n});
test('Study coverage separates exact evidence, unmentioned visible periods, and alternatives in visible families',()=>{
 const families={ema:[20,50],sma:[20],wma:[],hma:[]};
 const snippets=[[period('ema',20),period('ema',20),period('ema',10)],[],[period('ema',10),period('ema',20),period('hma',20)]];
 assert.deepEqual(studyCoverage(families,snippets),{
  matched:[{t:'ema',n:20,rows:[1,3]}],unseen:[period('ema',50),period('sma',20)],other:[{t:'ema',n:10,rows:[1,3]}]
 });
});
test('Study coverage accepts only supported numeric periods and excludes untrusted metadata',()=>{
 const families={ema:[1,2,2,501,'20'],wma:[500],rsi:[20]};
 const snippets=[null,[null,{t:'ema',n:2,text:'private',rows:[77]},period('ema',1),period('ema',2.5),period('ema','20'),period('ema',501),period('wma',500),period('rsi',20)]];
 assert.deepEqual(studyCoverage(families,snippets),{
  matched:[{t:'ema',n:2,rows:[2]},{t:'wma',n:500,rows:[2]}],unseen:[],other:[]
 });
});
test('Study coverage handles absent evidence and empty charts',()=>{
 assert.deepEqual(studyCoverage({hma:[10]},null),{matched:[],unseen:[period('hma',10)],other:[]});
 assert.deepEqual(studyCoverage(null,[[period('ema',20)]]),{matched:[],unseen:[],other:[]});
});
