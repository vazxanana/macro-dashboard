import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const js=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const get=name=>vm.runInNewContext('('+js.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0]+')');
const request=get('routinePageRequest'),section=get('routinePageSection');
const text='Note\n\nEMA 20\n\nRSI 14\n\nSMA 99';
const pages=[[0,1],[6,3],[14,4],[22,5]];
test('page-qualified names preserve strategy digits and extensions',()=>{
 for(const q of ['pages 3–4 of Gold 2.pdf','pages 3 through 4 from my file Gold 2.pdf','pages 3 to 4 in Gold 2.pdf']){
  assert.deepEqual({...request(q)},{name:'Gold 2.pdf',from:3,to:4});
 }
 assert.deepEqual({...request('page 3 of Gold 2.pdf')},{name:'Gold 2.pdf',from:3,to:3});
 assert.equal(request('Gold 2.pdf'),null);
});
test('a selected page range cannot include instructions from neighbouring pages',()=>{
 assert.deepEqual({...section(pages,text,3,4)},{label:'Pages 3–4',text:'EMA 20\n\nRSI 14'});
 assert.equal(section(pages,text,4,4).text,'RSI 14');
 assert.equal(section(pages,text,5,5).text,'SMA 99');
});
test('missing, reversed, unindexed or overlong selections never fall back to the whole document',()=>{
 for(const [from,to] of [[0,1],[1,3],[3,1],[4,6],[1,51],[2,2]]){
  assert.ok(section(pages,text,from,to).error);
 }
 assert.ok(section(null,text,1,1).error);
 assert.ok(section([[0,1]],'x'.repeat(32001),1,1).error);
});
