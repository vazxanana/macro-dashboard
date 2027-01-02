import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const match=src.match(/^ function drawingPreferenceStore\([^\n]*\{[\s\S]*?^ \}/m);
assert.ok(match);
const create=vm.runInNewContext('('+match[0]+')');
function fixture(){
 const data=new Map();
 const db={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 const account=(user,allowed=true)=>create(user,()=>db,()=>allowed);
 return {account,db,data};
}
test('persists only explicit palette choices, separates users and forgets one or all',()=>{
 const {account,data}=fixture(),a=account('alpha');
 assert.equal(a.handle('draw a red box'),null);
 assert.equal(data.size,0);
 assert.match(a.handle('always draw boxes in blue and Fibonacci in purple'),/Saved/);
 assert.deepEqual({...account('alpha').read()},{box:'blue',fib:'purple'});
 assert.deepEqual({...account('beta').read()},{});
 assert.match(a.handle('show my drawing colors'),/Fibonacci in purple/);
 a.handle('forget my box colour');
 assert.deepEqual({...a.read()},{fib:'purple'});
 a.handle('forget my drawing colours');
 assert.equal(data.size,0);
});
test('understands paired zones and compound drawing names without partial changes',()=>{
 const a=fixture().account('alpha');
 a.handle('Saturn, always mark red supply and green demand.');
 a.handle('always draw support and resistance in teal, highs and lows in gray and trend lines in gold');
 const expected={supply:'red',demand:'green',sr:'teal',range:'grey',trend:'gold'};
 assert.deepEqual({...a.read()},expected);
 for(const q of ['always draw boxes in red and demand in fake','always draw blue boxes and red boxes','do not always draw purple demand','always draw supply in purple then buy gold','always draw demand in blue?']){
  a.handle(q);
  assert.deepEqual({...a.read()},expected);
 }
});
test('storage faults, account switches, page-only mode and malformed records do not leak or overwrite colours',()=>{
 const {account,db,data}=fixture(),a=account('alpha');
 a.handle('always draw blue boxes');
 const key=[...data.keys()][0];
 db.setItem('ms-acct',JSON.stringify({u:'beta'}));
 assert.deepEqual({...a.read()},{});
 a.handle('forget my drawing colours');
 db.removeItem('ms-acct');
 assert.deepEqual({...a.read()},{box:'blue'});
 assert.deepEqual({...account('alpha',false).read()},{});
 db.setItem(key,'{"box":"bad","fib":"red","unknown":"blue"}');
 assert.deepEqual({...a.read()},{fib:'red'});
 db.setItem(key,'{');
 assert.deepEqual({...a.read()},{});
 const fail=create('alpha',()=>{throw Error();},()=>true);
 assert.deepEqual({...fail.read()},{});
 assert.match(fail.handle('always draw red boxes'),/couldn’t/);
});
