import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';

const settings={count:20,skip:0,side:undefined,split:true,aggregate:true,horizon:1,metric:null,exclude:false};
const key='aureum.saturn.learning.v2:owner';
function storage(){
 const records=new Map();
 const disk={getItem:k=>records.get(k),setItem:(k,v)=>records.set(k,v),removeItem:k=>records.delete(k)};
 const open=(user='owner')=>tasks.brain(user,()=>disk,()=>disk,()=>Date.UTC(2026,1,1));
 return {records,disk,open};
}
test('A reload restores only comparison fields and preserves unrelated goals',()=>{
 const {records,open}=storage(),b=open();
 assert.equal(b.retestPrefs('read'),null);
 assert.equal(b.retestPrefs('clear'),true);
 assert.equal(records.size,0);
 b.respond('my goal is to review candles');
 assert.equal(b.retestPrefs('save',{...settings,market:'private',bars:[1],answer:'secret'}),true);
 assert.doesNotMatch(records.get(key),/private|secret|"bars"/);
 const read=open().retestPrefs('read');
 assert.deepEqual(read,settings);
 read.count=1;
 assert.deepEqual(open().retestPrefs('read'),settings);
 open().respond('start learning');
 assert.deepEqual(open().retestPrefs('read'),settings);
 assert.equal(open().retestPrefs('clear'),true);
 assert.equal(open().retestPrefs('read'),null);
 assert.match(open().respond('my goals').text,/review candles/i);
});
test('Real task settings match a saved comparison after reload',async()=>{
 const {open}=storage();
 for(const side of [null,'just supply']){
  const p=historyPage();
  p.env.retestPrefs=open().retestPrefs;
  await p.ask('compare both retests over the last twenty candles after one candle');
  if(side)await p.ask(side);
  assert.ok((await p.ask('remember this comparison on this device')).ok);
  const q=historyPage();
  q.env.retestPrefs=open().retestPrefs;
  await q.ask('run my device comparison');
  assert.match((await q.ask('compare with my saved settings')).text,/matches your saved comparison/i);
 }
});
for(const command of ['forget habits','forget all learning'])test(command+' clears device settings',()=>{
 const {open}=storage();
 assert.equal(open().retestPrefs('save',settings),true);
 open().respond(command);
 assert.equal(open().retestPrefs('read'),null);
});
test('Reject unsafe settings on save and reload',()=>{
 const {records,open}=storage();
 const prefs=open().retestPrefs;
 for(const item of [{count:0},{count:201},{count:4.5},{skip:2},{skip:true},{side:'both'},{side:null},
  {horizon:0},{horizon:51},{horizon:'2'},{metric:'price'},{split:0},{aggregate:null},{exclude:1}]){
  const invalid={...settings,...item};
  assert.equal(prefs('save',invalid),false);
  records.set(key,JSON.stringify({retestPrefs:invalid}));
  assert.equal(open().retestPrefs('read'),false);
 }
 assert.equal(prefs('clear'),true);
 assert.equal(prefs('read'),null);
});
test('Denied identities and unavailable storage fail closed',()=>{
 const {disk,records,open}=storage();
 const owner=open().retestPrefs,guest=open('guest').retestPrefs;
 for(const mode of ['save','read','clear'])assert.equal(guest(mode,settings),false);
 assert.equal(records.size,0);
 assert.equal(owner('save',settings),true);
 disk.setItem=()=>{};
 assert.equal(owner('save',{...settings,count:200}),false);
 assert.equal(owner('clear'),false);
 disk.getItem=()=>{throw Error('denied');};
 for(const mode of ['save','read','clear'])assert.equal(owner(mode,settings),false);
});
test('The page bridge omits guest storage and checks owner identity on every access',()=>{
 const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
 const line=source.split('\n').find(x=>x.trim().startsWith('retestPrefs:'));
 const env={brain:null,identityReady:true,disposed:false};
 const bridge=()=>runInNewContext('({'+line+'}).retestPrefs',env);
 assert.equal(bridge(),undefined);
 env.brain=storage().open();
 const prefs=bridge();
 assert.equal(prefs('save',settings),true);
 env.identityReady=false;
 assert.equal(prefs('read'),false);
 env.identityReady=true;env.disposed=true;
 assert.equal(prefs('clear'),false);
});
