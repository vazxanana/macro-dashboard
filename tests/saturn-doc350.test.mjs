import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>src.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0];
const parse=new Function(fn('ruleFailureQuestion')+fn('documentDiagnosisRequest')+';return documentDiagnosisRequest')();
test('document diagnosis passes the selected setup to the reader and keeps the requested operation',()=>{
 const a=parse('Show the closest near miss for the bearish setup in Rules.xlsx');
 assert.equal(a.word,'bearish');
 assert.equal(a.query,'Rules.xlsx');
 assert.equal(a.action.failure.move,'closest');
 assert.equal(a.action.failure.word,undefined);
 const b=parse('Explain the latest near miss for row 14 in File dot X L S X');
 assert.equal(b.query,'File.xlsx');
 assert.equal(b.word,'row 14');
 assert.equal(b.action.failure.move,'latest');
 assert.equal(parse('Which rule failed most often for setup 2 in Guide.pdf?').word,'setup 2');
 assert.equal(parse('Find the closest RSI near miss across all setups in Rules.csv').coverage,'any');
 assert.equal(parse('Show near misses for both setups in Rules.docx').coverage,'either');
});
test('reject relative navigation without a prior selection, mixed commands and unsupported files',()=>{
 for(const q of ['Next closest near miss in Guide.pdf','Previous near miss in Guide.pdf','Show near misses for row 3 then sell in Rules.xlsx','Show near misses in Rules.xlsx then draw','Show near misses in Rules.exe','Show near misses'])assert.equal(parse(q),null,q);
});
