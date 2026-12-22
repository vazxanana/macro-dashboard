// The Obsidian V3 market job (.github/workflows/obsidian-v3-demo.yml): reads the candles, decides at each 5-minute opening, and
// tells the site. It has no broker access: the site's order desk (council/obsidian-v3-order-desk.mjs, behind
// /api/obsidian-v3-feed) checks everything again on the account itself and sends the order.
// The log is public: states and timings only, never a market, a side, a price or an account.
import {pathToFileURL} from 'node:url';
import {cloudMarketReader,readCloudBootstrap,warmCloudTransport} from './obsidian-v3-cloud-shadow.mjs';
import {runTimedShadow} from './obsidian-v3-shadow-pump.mjs';
import {paperWindow} from './obsidian-v3-paper.mjs';

const STEP=300000, PATH='/api/obsidian-v3-feed';
export const SITES=['https://aureumdesk.co.uk','https://aureum.meridianx-cloudflare.workers.dev'];
const AUDIENCE='aureum-obsidian-v3';
// The identity GitHub signs for this running workflow (a few minutes long): asked anew for each line, never stored or printed.
export function githubIdentity({env=process.env,get=fetch}={}){
  const url=env.ACTIONS_ID_TOKEN_REQUEST_URL, pass=env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if(!url||!pass)throw Error('needs the workflow permission id-token: write');
  return async()=>{
    for(let n=0;;n++)try{
      const r=await get(`${url}&audience=${AUDIENCE}`,{headers:{authorization:`Bearer ${pass}`},signal:AbortSignal.timeout(2500)});
      const v=r.ok?(await r.json()).value:null;
      if(typeof v==='string'&&v)return `Bearer ${v}`;
      throw Error('no identity');
    }catch{if(n)throw Error('GitHub gave no identity');}
  };
}

// One opening's line to the site. Each message has one answer; a lost line is never retried with the same signal
// (the site also refuses a signal it has already claimed).
export function openLine({url,identity,WS=globalThis.WebSocket}){
  let ws, waiting=null, dead=null;
  const fail=e=>{dead=dead||e;const w=waiting;waiting=null;if(w){clearTimeout(w.timer);w.reject(dead);}};
  const up=new Promise((resolve,reject)=>{
    const t=setTimeout(()=>{fail(Error('line timed out'));reject(dead);try{ws?.close();}catch{}},4000);
    identity().then(authorization=>{
    if(dead)return;
    ws=new WS(url,{headers:{authorization,'user-agent':'aureum-council'}});
    ws.onopen=()=>{clearTimeout(t);resolve();};
    ws.onerror=()=>{clearTimeout(t);fail(Error('line failed'));reject(dead);};
    ws.onclose=()=>{clearTimeout(t);fail(Error('line closed'));reject(dead);};
    ws.onmessage=e=>{const w=waiting;waiting=null;if(!w)return;clearTimeout(w.timer);
      try{w.resolve(JSON.parse(e.data));}catch{w.reject(Error('bad answer'));}};
    }).catch(e=>{clearTimeout(t);fail(e);reject(e);});
  });
  up.catch(()=>{});
  return {async ask(m,ms){
    await up;if(dead)throw dead;if(waiting)throw Error('line busy');
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{waiting=null;reject(Error('no answer'));},ms);
      waiting={resolve,reject,timer};ws.send(JSON.stringify(m));
    });
  },close(){fail(Error('line closed'));try{ws?.close();}catch{}}};
}

// Links the pump's two hooks to the site: `preconnect` just before an opening, `deliver` with its outcome.
export function siteLink({line,clock=Date.now}){
  let current=null;
  return {
    preconnect(){
      const boundary=Math.ceil((clock()+1)/STEP)*STEP, l=line();
      current?.l.close();
      const ready=l.ask({t:'open',boundary},9000);ready.catch(()=>{});
      current={boundary,l,ready};
      return true;   // never waited for: the candles come first
    },
    async deliver({edge,result,paper,priceMs=null}){
      const c=current;current=null;
      if(c&&c.boundary!==edge){c.l.close();return {site:'not-connected'};}
      if(!c)return {site:'not-connected'};
      const out={};
      try{
        const r=await c.ready;
        if(r?.t!=='ready')throw Error('not ready');
        Object.assign(out,{site:'connected',accounts:r.accounts,ready:r.ready,...(r.reasons?.length?{reasons:r.reasons}:{})});
        if(result?.state==='candidate'){
          const a=await c.l.ask({t:'signal',signal:result.signal,until:result.until,priceMs,decidedMs:clock()-edge},12000);
          out.results=a?.t==='result'?a.results:'unknown';
        }
      }catch{out.site??='unavailable';if(result?.state==='candidate')out.results??='unknown';}
      try{const k=await c.l.ask({t:'keep'},25000);if(k?.t==='kept')out.kept=[k.open,k.closed,k.unfilled,k.failed];}catch{}
      // last, so that it can never delay an order: the paper trades of the V3 page
      if(paper)try{const p=await c.l.ask({t:'paper',...paperWindow(paper.picked,paper.through)},10000);out.page=p?.t==='saved'?'saved':'refused';}catch{out.page='not-saved';}
      c.l.close();
      return out;
    }
  };
}

async function pickSite(identity,own,get=fetch){
  let why='no answer';
  for(let n=0;n<4;n++,await new Promise(r=>setTimeout(r,5000)))for(const o of own?[String(own).replace(/\/+$/,'')]:SITES)try{
    const r=await get(o+PATH,{headers:{authorization:await identity(),'user-agent':'aureum-council'},signal:AbortSignal.timeout(10000)});
    if(r.ok&&(await r.json())?.ok===true)return o;
    why='answer '+r.status;
  }catch{}
  throw Error('the site does not take the V3 job ('+why+')');
}

async function main(){
  const [bootstrap,count='62']=process.argv.slice(2);
  if(!bootstrap||!/^\d{1,3}$/.test(count))throw Error('needs a bootstrap file');
  const identity=githubIdentity(), site=await pickSite(identity,process.env.SITE_ORIGIN), options=await readCloudBootstrap(bootstrap);
  const link=siteLink({line:()=>openLine({url:site.replace(/^http/,'ws')+PATH,identity})});
  const ctl=new AbortController(), stop=()=>ctl.abort();
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
  const report=r=>{const {market,ordersSent,...row}=r;console.log(JSON.stringify({...row,state:row.state==='shadow-signal'?'signal':row.state}));};
  const done=await runTimedShadow({...options,readCandles:cloudMarketReader(),report,maxOpenings:+count,signal:ctl.signal,prewarm:true,
    preconnect:()=>{link.preconnect();return warmCloudTransport();},deliver:link.deliver});
  report(done);
  if(done.state==='blocked')process.exitCode=2;
  setTimeout(()=>process.exit(),1000).unref();
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  main().catch(e=>{console.error('Obsidian V3 job stopped: '+String(e?.message||e).slice(0,120));process.exit(2);});
