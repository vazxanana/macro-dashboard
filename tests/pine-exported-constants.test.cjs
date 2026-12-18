'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../assets/ms-script.js');
const B=Array.from({length:12},(_,i)=>({time:1704067200+i*60,open:100+i,high:101+i,low:99+i,close:100+i,volume:20}));
const palette=`//@version=6
library("Constants")
const int PRIVATE = 4
export const int FAST = PRIVATE + 2
export const float SCALE = 1.5
export const color TINT = #324ffe
export const bool ON = true
export const string TITLE = "Fixture"
`;
const run=(src,libs={'fixture/Constants/1':palette})=>P.run('pine','//@version=6\nindicator("Exports")\n'+src,B,{librarySources:libs});
test('fundamental exported constants work in a constants-only library',()=>{
 const r=run('import fixture/Constants/1 as cfg\nplot(cfg.ON and str.length(cfg.TITLE)==7 ? cfg.FAST*cfg.SCALE : na, color=cfg.TINT)');
 assert.deepEqual(r.plots[0].v,Array(12).fill(9));
 assert.equal(r.plots[0].color,'#324ffe');
});
test('versions and transitive constants stay isolated from private and chart names',()=>{
 const nested='//@version=6\nlibrary("Wrapper")\nimport fixture/Constants/2 as cfg\nexport const float VALUE = cfg.FAST * cfg.SCALE\nexport pair() => VALUE + cfg.FAST';
 const r=run('import fixture/Constants/1 as a\nimport fixture/Wrapper/1 as b\nFAST=111\nplot(a.FAST)\nplot(b.VALUE)\nplot(b.pair())\nplot(FAST)',{'fixture/Constants/1':palette,'fixture/Constants/2':palette.replace('PRIVATE = 4','PRIVATE = 8'),'fixture/Wrapper/1':nested});
 assert.deepEqual(r.plots.map(p=>p.v[11]),[6,15,25,111]);
});
test('missing private constant, written exports and series initializers fail explicitly',()=>{
 assert.throws(()=>run('import fixture/Constants/1 as cfg\nplot(cfg.PRIVATE)'),/Library export not found/);
 assert.throws(()=>run('import fixture/Constants/1 as cfg\ncfg.FAST := 3\nplot(cfg.FAST)'),/Cannot reassign immutable library constant/);
 assert.throws(()=>run('import fixture/Constants/1 as cfg\nplot(cfg.FAST)',{'fixture/Constants/1':palette.replace('PRIVATE + 2','close')}),/immutable scalar constants/);
 assert.throws(()=>run('import fixture/Constants/1 as cfg\nplot(cfg.FAST)',{'fixture/Constants/1':palette.replace('int FAST','bool FAST')}),/does not match its declared type/);
});
