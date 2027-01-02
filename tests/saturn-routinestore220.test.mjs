import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tasks from '../assets/pet-tasks.js';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const make=vm.runInNewContext('('+src.match(/^ function chartRoutineStore\([^\n]*\{[\s\S]*?^ \}/m)[0]+')');
function fixture(){
 const data=new Map();
 const db={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const account=(u='alpha',allowed=true)=>(q,parse=tasks.chartRoutineIntent)=>make(u,()=>db,()=>allowed).handle(q,parse);
 return {data,db,account};
}
const body='add SMA 50 then draw purple Fibonacci then draw a blue box';
const save='save chart routine London: '+body,run='run chart routine london';
test('a named routine survives a fresh store and runs only on explicit request',()=>{
 const {account,data}=fixture(),ask=account();
 assert.match(ask(save).text,/Saved/);
 assert.deepEqual([...ask('list my chart routines').names],['London']);
 assert.match(ask('show chart routine London').text,/SMA 50/);
 assert.deepEqual(account()(run).intent,tasks.chartRoutineIntent(body));
 assert.match(ask('save chart routine london: draw a box').text,/already exists/);
 assert.deepEqual(ask(run).intent,tasks.chartRoutineIntent(body));
 assert.match(ask('update chart routine London: draw a blue box').text,/Updated/);
 assert.deepEqual(ask(run).intent,tasks.chartRoutineIntent('draw a blue box'));
 assert.match(ask('forget chart routine London').text,/Forgot/);
 assert.equal(data.size,0);
 assert.equal(ask(run).intent,undefined);
});
test('replay revalidates the command and recorded plan, and changing accounts disables access',()=>{
 const {data,account,db}=fixture(),ask=account();
 ask(save);
 assert.equal(account('beta')(run).intent,undefined);
 assert.equal(account('alpha',false)(run).intent,undefined);
 db.setItem('ms-acct',JSON.stringify({u:'beta'}));
 assert.equal(ask(run).intent,undefined);
 db.removeItem('ms-acct');
 const [key,raw]=[...data][0],rows=JSON.parse(raw);
 rows[0].command='draw a red box';
 db.setItem(key,JSON.stringify(rows));
 assert.equal(ask(run).intent,undefined);
 rows[0].command='buy gold';
 rows[0].plan='{}';
 db.setItem(key,JSON.stringify(rows));
 assert.equal(ask(run).intent,undefined);
 db.setItem(key,'not JSON');
 assert.equal(ask(run).intent,undefined);
});
test('malformed or prohibited requests never run or save partially',()=>{
 const {account,data}=fixture(),ask=account();
 for(const q of ['save chart routine A: draw a box then buy gold','save chart routine A: open Gold 1h and draw a box','save chart routine A: remove EMA','run chart routine London?','save chart routine bad/name: draw a box','save chart routine London']){
  assert.equal(ask(q)?.intent,undefined,q);
  assert.equal(data.size,0,q);
 }
 assert.equal(ask('draw a box'),null);
 for(let i=0;i<12;i++)assert.match(ask('save chart routine A'+i+': draw a box').text,/Saved/);
 assert.match(ask(save).text,/12 routines/);
});
