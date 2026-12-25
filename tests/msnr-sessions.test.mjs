import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const src=readFileSync(new URL('../assets/desk-trades.js',import.meta.url),'utf8');
const render=runInNewContext(src.slice(src.indexOf('  function msnrSessions('),src.indexOf('  function draw(k)'))+'\nmsnrSessions',{
  fN:String,fR:n=>n.toFixed(2)+'R', SOP:{costed:(rs,on,desk)=>{
    assert.equal(on,true); assert.equal(desk,'msnr');
    return rs.map(r=>({...r,costR:r.fee,R:r.R-r.fee}));
  }}
});
test('MSNR comparison prices each closed scalp once and excludes other gold records',()=>{
 const rows=[{kind:'msnr-main',R:6,fee:.10},{kind:'msnr-main',R:-1,fee:.20},
 {kind:'msnr-main',R:null,fee:1},{kind:'msnr-other',R:3,fee:.12},
 {kind:'msnr-sop',R:12,fee:.25},{kind:'msnr-qm',R:11,fee:.12}];
 const table=render(rows).split('</table>')[0];
 for(const v of ['4.70R','4.40R','2.35R','2.88R','2.76R'])assert.ok(table.includes(v));
 assert.equal(rows[0].R,6);
});
test('Empty and unpriced rows show no spurious zero returns',()=>{
 for(const rows of [[],[{kind:'msnr-other',R:2,fee:0}]]){
 const html=render(rows).split('</table>')[0];
 assert.equal(html.split('—').length,7);
 assert.doesNotMatch(html,/NaN|Infinity/);
 }
});
