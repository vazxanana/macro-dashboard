'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const {scan}=require('../assets/cp-pine-syntax');
test('editor syntax spans preserve exact source, escaped strings, line endings and token classes',()=>{
 const txt='//@version=6\r\nstrategy("Text \\"if\\" // still a string")\nif close > 1e-4\n\tplot(ta.sma(close, 25), color=#af1234ff) // <script/>\n';
 const result=scan(txt);
 assert.equal(result.map(x=>x.value).join(''),txt);
 for(const [value,kind] of [['//@version=6','directive'],['strategy','call'],['if','keyword'],['close','variable'],['1e-4','number'],['ta.sma','call'],['#af1234ff','number'],['// <script/>','comment']])
  assert.ok(result.some(x=>x.kind===kind&&x.value===value),value);
});
