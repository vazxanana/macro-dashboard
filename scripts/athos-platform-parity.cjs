'use strict';
// External reference parity: compare independently exported, normalized results.
// Do not synthesize platform reference data from the Aureum engine.
const fs=require('node:fs'),assert=require('node:assert/strict');
const platforms=new Set(['aureumdesk','tradingview','ctrader']);
const fields=['entryTime','exitTime','side','entryPrice','exitPrice','quantity','netPnl'];
const requiredSettings=['symbol','timeframe','timezone','from','to','initialBalance','commission','spread','slippage','fillModel','currency','positionSizing'];
function verify(doc,platform){
 assert.ok(doc&&doc.platform===platform&&platforms.has(platform),'Unexpected platform');
 assert.match(doc.candlesSha256,/^[a-f0-9]{64}$/,'Missing SHA-256 of common normalized candle file');
 assert.match(doc.strategySha256,/^[a-f0-9]{64}$/,'Missing SHA-256 of common strategy specification');
 assert.ok(doc.settings&&typeof doc.settings==='object');
 for(const k of requiredSettings)assert.ok(Object.hasOwn(doc.settings,k)&&doc.settings[k]!=null,'Missing setting: '+k);
 assert.ok(Array.isArray(doc.trades)&&doc.trades.length>0,'Non-empty trade list required');
 for(const t of doc.trades){
  for(const k of fields)assert.ok(Object.hasOwn(t,k),'Missing trade field: '+k);
  assert.ok(Number.isSafeInteger(t.entryTime)&&Number.isSafeInteger(t.exitTime)&&t.exitTime>=t.entryTime,'Use UTC epoch milliseconds');
  assert.ok(['long','short'].includes(t.side),'Invalid side');
  for(const k of fields.slice(3))assert.ok(Number.isFinite(t[k]),'Non-finite trade field: '+k);
  assert.ok(t.quantity>0,'Quantity must be positive');
 }
}
function compare(a,b,platform,tol={price:1e-8,quantity:1e-8,pnl:0.01}){
 verify(a,'aureumdesk');verify(b,platform);
 assert.equal(a.candlesSha256,b.candlesSha256,'Different market-data fingerprint');
 assert.equal(a.strategySha256,b.strategySha256,'Different strategy fingerprint');
 assert.deepEqual(a.settings,b.settings,'Execution settings do not match');
 for(const key of ['price','quantity','pnl'])assert.ok(Number.isFinite(tol[key])&&tol[key]>=0,'Invalid tolerance');
 const differences=[];
 if(a.trades.length!==b.trades.length)differences.push({field:'tradeCount',actual:a.trades.length,reference:b.trades.length});
 for(let i=0;i<Math.min(a.trades.length,b.trades.length);i++){
  const x=a.trades[i],y=b.trades[i];
  for(const k of fields){
   const epsilon=k==='entryPrice'||k==='exitPrice'?tol.price:k==='quantity'?tol.quantity:k==='netPnl'?tol.pnl:null;
   if(epsilon===null?x[k]!==y[k]:Math.abs(x[k]-y[k])>epsilon)
    differences.push({trade:i+1,field:k,actual:x[k],reference:y[k]});
  }
 }
 const sum=d=>d.trades.reduce((s,t)=>s+t.netPnl,0);
 const actualPnl=sum(a),referencePnl=sum(b);
 if(Math.abs(actualPnl-referencePnl)>tol.pnl)differences.push({field:'totalNetPnl',actual:actualPnl,reference:referencePnl});
 return {platform,passed:differences.length===0,actualTrades:a.trades.length,referenceTrades:b.trades.length,actualPnl,referencePnl,differences};
}
if(require.main===module){
 try{
  const paths=process.argv.slice(2);
  if(paths.length!==3)throw Error('Usage: node scripts/athos-platform-parity.cjs aureum.json tradingview.json ctrader.json');
  const [a,t,c]=paths.map(p=>JSON.parse(fs.readFileSync(p,'utf8')));
  const results=[compare(a,t,'tradingview'),compare(a,c,'ctrader')];
  console.log(JSON.stringify({results},null,2));
  if(results.some(r=>!r.passed))process.exitCode=1;
 }catch(e){console.error(e.message);process.exitCode=1;}
}
module.exports={compare};
