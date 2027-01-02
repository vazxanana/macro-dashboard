import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {documentSetups:list,documentTableSetup:select}=window.AureumCompanionLibrary;
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const request=vm.runInNewContext('('+source.match(/^ function setupListRequest\([\s\S]*?^ \}/m)[0]+')');
test('list commands preserve the file and distinguish a reference to the current document',()=>{
 assert.equal(request('What setups are in London 2.pdf?').query,'London 2.pdf');
 assert.equal(request('Show me the setups in this file').current,true);
 assert.equal(request('List strategies from my Rules.xlsx').query,'Rules.xlsx');
 assert.equal(request('Run the setups in London.pdf'),null);
});
test('list table entries with exact locations and flag ambiguous names',()=>{
 const text='Setup\tCondition\tDrawing\nBullish\tclose above 1\tblue box\nBullish\tclose above 2\tFibonacci';
 assert.ok(list({text}).every(i=>i.duplicate));
 assert.equal(select(text,'bullish'),null);
 const items=list({text,worksheet:'London',sheetRows:[2,7,14]});
 assert.deepEqual([...items].map(i=>i.setup),[7,14]);
 assert.equal(items[1].location,'row 14');
 assert.equal(list({text,worksheet:'London'}).length,0);
});
test('PDF headings retain the original page indices and skip empty sections',()=>{
 const first='Timeframe: H4\nBullish setup\nDraw Fibonacci\n\n',second='Setup: London Reversal\nWMA 10\nSetup A';
 const items=list({text:first+second,pageStarts:[[0,1],[first.length,7]]});
 assert.deepEqual([...items].map(i=>[i.name,i.location]),[['Bullish','page 1'],['London Reversal','page 7']]);
 assert.equal(list({text:first+first}).length,0);
});
test('large CSV lists retain every record and its exact index',()=>{
 const rows=Array.from({length:600},(_,i)=>'London '+i+',close above 1,"EMA 20, RSI 14"');
 const items=list({text:['Setup,Condition,Indicators',...rows].join('\r\n')});
 assert.equal(items.length,600);
 assert.equal(items[599].location,'line 601');
 assert.equal(list({text:'Setup,Condition,Drawing\nName,only two'}).length,0);
});
test('list navigation is local to the displayed five and never interprets execution requests',()=>{
 const choose=vm.runInNewContext('('+source.match(/^ function setupListChoice\([\s\S]*?^ \}/m)[0]+')');
 assert.equal(choose('Show the next five'),'next');
 assert.equal(choose('Previous setups'),'previous');
 assert.equal(choose('Preview the second one'),1);
 for(const q of ['Run the first setup','Preview the third one and buy','second','Open the sixth one'])assert.equal(choose(q),null);
});
