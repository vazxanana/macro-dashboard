'use strict';
// Real browser, real shipped Python loader and Pyodide WASM; no mocked runtime.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve('out/assets');
const server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost');if(u.pathname==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><meta charset="utf-8"><script src="/assets/py-run.js"></script>');return;}const file=path.join(root,path.basename(u.pathname));if(!['/assets/py-run.js','/assets/py-worker.js'].includes(u.pathname)||!fs.existsSync(file)){res.statusCode=404;res.end();return;}res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(file));});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));let browser;
try{
 browser=await chromium.launch({headless:true});const page=await browser.newPage();await page.goto('http://127.0.0.1:'+server.address().port);
 const report=await page.evaluate(async()=>{
  const B=Array.from({length:50000},(_,i)=>{const c=100+Math.sin(i/17)*3+Math.sin(i/131)*5+i*.0001;return {time:1700006400+i*60,open:c-.1,high:c+.25,low:c-.25,close:c};});
  const results=[];
  async function check(name,fn){const t=performance.now();try{await fn();results.push({name,ok:true,ms:Math.round(performance.now()-t)});}catch(e){results.push({name,ok:false,error:String(e.message||e)});}}
  function verify(x,m){if(!x)throw Error(m);}
  async function reject(code,mode,pattern,bars=B.slice(0,50)){let caught;try{await CPPY.run(code,bars,mode);}catch(e){caught=e;}verify(caught&&pattern.test(caught.message),'Expected '+pattern+'; got '+(caught?.message||'success'));}
  const strategy=`from collections import deque
def signals(bars):
    window = deque(maxlen=20)
    fast = slow = None
    previous = 0
    for b in bars:
        c = b["close"]
        fast = c if fast is None else fast + 2/10*(c-fast)
        slow = c if slow is None else slow + 2/31*(c-slow)
        direction = 1 if fast > slow else -1
        signal = direction if len(window)==20 and direction != previous else 0
        previous = direction
        window.append(c)
        yield signal`;
  const indicator=`from collections import deque
def indicator(bars):
    q=deque(maxlen=20)
    total=0.0
    mean=[]; upper=[]; lower=[]
    for b in bars:
        if len(q)==20: total-=q[0]
        c=b["close"];q.append(c);total+=c
        if len(q)<20:
            mean.append(None);upper.append(None);lower.append(None);continue
        m=total/20
        sd=(sum((v-m)**2 for v in q)/20)**0.5
        mean.append(m);upper.append(m+2*sd);lower.append(m-2*sd)
    return {"overlay":True,"plots":[{"title":"Mean","values":mean},{"title":"Upper","values":upper},{"title":"Lower","values":lower}]}`;
  await check('50,000-candle Python generator strategy',async()=>{let x=await CPPY.run(strategy,B);verify(x.length===50000&&x.some(v=>v===1)&&x.some(v=>v===-1),'Incorrect signals');const prefix=await CPPY.run(strategy,B.slice(0,12345));verify(prefix.every((v,i)=>v===x[i]),'Future-data dependence');});
  await check('50,000-candle three-plot rolling indicator',async()=>{let x=await CPPY.run(indicator,B,'indicator');verify(x.plots.length===3&&x.plots.every(p=>p.values.length===50000),'Plot shape');verify(x.plots[0].values[18]===null&&Number.isFinite(x.plots[0].values[19]),'Warmup');let y=await CPPY.run(indicator,B.slice(0,1000),'indicator');verify(y.plots.every((p,j)=>p.values.every((v,i)=>v===x.plots[j].values[i])),'Indicator prefix mismatch');});
  await check('long pasted Python source executes without the old limit',async()=>{const code='# '+'x'.repeat(60000)+'\n'+strategy;let out=await CPPY.run(code,B.slice(0,1000));verify(out.length===1000,'Large source execution failed');});
  await check('wrong signal count',()=>reject('def signals(bars): return [0]','signals',/one value per candle/));
  await check('invalid signal value',()=>reject('def signals(bars): return [2]*len(bars)','signals',/-1, 0 or 1/));
  await check('infinite output generator bounded',()=>reject('def signals(bars):\n    while True: yield 1','signals',/one value per candle/));
  await check('nonfinite indicator',()=>reject('def indicator(bars): return {"plots":[{"values":[float("inf")]*len(bars)}]}','indicator',/finite numbers/));
  await check('oversized plot count',()=>reject('def indicator(bars): return {"plots":[{"values":[0]*len(bars)}]*17}','indicator',/too many plots/));
  await check('syntax and exception diagnostics',()=>reject('def signals(bars): raise ValueError("deliberate fixture error")','signals',/deliberate fixture error/));
  await check('queued jobs serialize',async()=>{let x=await Promise.all([CPPY.run('def signals(bars): return [1]*len(bars)',B.slice(0,100)),CPPY.run('def signals(bars): return [-1]*len(bars)',B.slice(0,100))]);verify(x[0].every(v=>v===1)&&x[1].every(v=>v===-1),'Queue crossed responses');});
  await check('infinite computation terminated and worker recovers',async()=>{await reject('def signals(bars):\n    while True: pass','signals',/15 seconds/);let x=await CPPY.run('def signals(bars): return [0]*len(bars)',B.slice(0,100));verify(x.length===100,'Worker recovery failed');});
  await check('cancel active and queued jobs',async()=>{let jobs=[CPPY.run('def signals(bars):\n    while True: pass',B.slice(0,100)),CPPY.run('def signals(bars): return [0]*len(bars)',B.slice(0,100))];let settled=Promise.allSettled(jobs);CPPY.cancel();let x=await settled;verify(x.every(r=>r.status==='rejected'&&/cancelled/.test(r.reason.message)),'Cancellation failed');});
  return results;
 });
 report.forEach(r=>console.log(JSON.stringify(r)));assert.ok(report.every(r=>r.ok),'Real Python runtime stress failure');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r));}})().catch(e=>{console.error(e);process.exitCode=1;});
