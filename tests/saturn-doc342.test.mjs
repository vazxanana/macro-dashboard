import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const parse=new Function(['historyFocusRequest','setupExplanationRequest','documentHighlightRequest'].map(fn).join('\n')+'\nreturn documentHighlightRequest')();
test('resolve library targets and keep explicit candle limits',()=>{
 assert.deepEqual(parse('Show the last five matches for the bearish setup in Rules.xlsx'),{action:{filter:'match',limit:5},word:'bearish',query:'Rules.xlsx'});
 assert.deepEqual(parse('Highlight the last 3 lost matches for row 14 in Rules dot X L S X'),{action:{filter:'lost',limit:3},word:'row 14',query:'Rules.xlsx'});
 assert.equal(parse('Could you mark conflicts for setup 2 in Method.pdf on my chart?').word,'Setup 2');
 assert.equal(parse('Show matches in My Notes.docx').query,'My Notes.docx');
 assert.equal(parse('Show misses for the bullish setup').word,'bullish');
});
test('do not capture unrelated, mixed or invalid requests',()=>{
 for(const q of ['Show matches','Highlight this candle','Show the last 51 matches in Rules.pdf','Show matches for row 3 then buy','Mark matches in Rules.xlsx and place an order','Show matches for setup 2 in Method.exe','Show matches for the bullish setup; sell'])assert.equal(parse(q),null,q);
});
