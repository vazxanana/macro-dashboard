'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const run=(body,rows,opts={})=>MS.run('pine','//@version=6\nindicator("Rolling tools")\n'+body,rows.concat(Array(Math.max(0,5-rows.length)).fill(rows.at(-1))).map((row,i)=>{
  const [open,high,low,close]=Array.isArray(row)?row:[row,row,row,row];
  return {time:i*60,open,high,low,close};
}),{baseSec:60,...opts});
const plots=r=>r.plots.map(p=>p.v);
test('Keltner returns EMA basis and bands and switches between true and high-low range',()=>{
  const r=run('[b,u,l] = ta.kc(close, 2, 1)\n[c,v,w] = ta.kc(series=close,length=2,mult=1,useTrueRange=false)\nplot(b)\nplot(u)\nplot(l)\nplot(v)\nplot(w)',[[10,11,9,10],[14,15,13,14],[15,16,13,15]]);
  assert.deepEqual(plots(r).map(v=>v[0]),[null,null,null,null,null]);
  assert.deepEqual(plots(r).map(v=>v[1]),[12,null,null,14,10]);
  const eps=(a,b)=>assert.ok(Math.abs(a-b)<1e-12,[a,b]);
  const last=plots(r).map(v=>v[2]);
  [14,18,10,50/3,34/3].forEach((expected,i)=>eps(last[i],expected));
});
test('Keltner channel width is a ratio and yields na on a zero basis',()=>{
  assert.deepEqual(plots(run('plot(ta.kcw(close,1,2,false))',[[10,11,9,10],[0,2,0,0]])),[[0.8,null,null,null,null]]);
});
test('Center of gravity weights newest and oldest samples separately and skips na',()=>{
  assert.deepEqual(plots(run('s = bar_index == 1 ? na : close\nplot(ta.cog(s,2))',[2,99,4,8])),[[null,null,-8/6,-16/12,-24/16]]);
  assert.deepEqual(plots(run('plot(ta.cog(close,2))',[0,0])),[[null,null,null,null,null]]);
});
test('Series median supports even windows and preserves history across source holes',()=>{
  assert.deepEqual(plots(run('s = bar_index == 2 ? na : close\nplot(ta.median(s, 4))',[4,13,99,2,6,9])),[[null,null,null,null,5,7.5]]);
});
test('Series mode selects the smallest tied value and respects expanding series length',()=>{
  assert.deepEqual(plots(run('length = bar_index == 2 ? 2 : 4\nplot(ta.mode(source=close, length=length))',[9,1,9,1,7])),[[null,null,1,1,1]]);
});
test('Nearest-rank quantiles select a member, skip na, and clamp to sample endpoints',()=>{
  const script='s = bar_index == 2 ? na : close\nplot(ta.percentile_nearest_rank(s,4,60))\nplot(ta.percentile_nearest_rank(s,4,0))\nplot(ta.percentile_nearest_rank(s,4,100))';
  assert.deepEqual(plots(run(script,[10,20,99,30,40])),[[null,null,null,null,30],[null,null,null,null,10],[null,null,null,null,40]]);
});
test('Linear interpolation produces non-member quantiles and waits for a complete window',()=>{
  const script='s = bar_index == 2 ? na : close\nplot(ta.percentile_linear_interpolation(s,4,25))';
  assert.deepEqual(plots(run(script,[10,20,99,30,40,50,60])),[[null,null,null,null,null,null,35]]);
  assert.throws(()=>run('plot(ta.percentile_linear_interpolation(close,1,101))',[10]),/Percentile must be a number/);
});
test('Percent rank compares the current sample to preceding samples and counts ties',()=>{
  assert.deepEqual(plots(run('plot(ta.percentrank(close, 3))',[1,5,2,2,7])),[[null,null,null,200/3,100]]);
  assert.deepEqual(plots(run('s = bar_index == 2 ? na : close\nplot(ta.percentrank(s,2))',[2,3,4,5,6,7])),[[null,null,null,null,null,100]]);
});
