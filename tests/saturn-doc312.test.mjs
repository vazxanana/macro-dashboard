import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {worksheetAnswer}=window.AureumCompanionLibrary;
const sheet={worksheet:'London',sheetRows:[4,9,14],text:'Setup\tCondition\tIndicators\nBullish\tclose above 1\tEMA 20\nBearish\tclose below 1\tWMA 10'};
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>vm.runInNewContext('('+source.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0]+')',{window});
const row=fn('routineRowSection'),request=fn('citedRowRequest');
test('setup preview requests exclude execution, named pages and trailing instructions',()=>{
 for(const q of ['Preview this setup','Build a routine from that row','Could you turn the cited setup into a chart routine?'])assert.equal(request(q),true);
 for(const q of ['Run this setup','Preview the cited page','preview this setup and buy','build a routine from that row.xlsx'])assert.equal(request(q),false);
});
test('a cited setup only compiles its headings and verified row',()=>{
 const doc={...sheet,id:'book',revision:3};
 const citation={...worksheetAnswer(doc,'bearish'),setup:'bearish',worksheet:doc.worksheet,id:doc.id,revision:3};
 const result=row(citation,doc);
 assert.equal(result.label,'Row 14');
 assert.equal(result.text,'Setup\tCondition\tIndicators\nBearish\tclose below 1\tWMA 10');
 for(const patch of [{id:'other'},{worksheet:'Tokyo'},{revision:4},{sheetRows:[4,9,15]},{text:doc.text.replace('10','15')},{text:doc.text.replace('Bullish','Bearish')},{pageStarts:[[0,1]]}])
  assert.equal(row(citation,{...doc,...patch}),null);
 for(const patch of [{offset:0},{excerpt:'Bearish'},{setup:'bullish'},{row:9}])
  assert.equal(row({...citation,...patch},doc),null);
});
