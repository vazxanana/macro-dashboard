import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const librarySrc=readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8');
const library=new Function(librarySrc.match(/^function findDocumentSetup\([\s\S]*?^\}/m)[0]+';return {findDocumentSetup}')();
const reply=new Function(fn('highlightSetupReply')+';return highlightSetupReply')();
const items=[{name:'Bullish',setup:9},{name:'Bearish',setup:14},{name:'Bullish',setup:19}];
const parse=q=>reply(q,items,'Sheet 1',library);
test('highlight clarification accepts visible ordinals, physical rows and unique names',()=>{
 for(const q of ['second','the second one please','pick the 2nd setup','2'])assert.deepEqual(parse(q),{index:1});
 for(const q of ['Bearish','go with the bearish setup','row 14','use row 14 please'])assert.equal(parse(q).item,items[1]);
 for(const q of ['row 2','Bullish','the unknown setup'])assert.deepEqual(parse(q),{retry:true});
});
test('pending highlights do not swallow unrelated commands or run compound choices',()=>{
 for(const q of ['cancel','never mind','cancel highlights'])assert.deepEqual(parse(q),{cancel:true});
 for(const q of ['show the first setup','explain bearish','preview the second setup','row 14 and buy','second; draw','bearish then sell','next five','check all'])assert.equal(parse(q),null,q);
});
