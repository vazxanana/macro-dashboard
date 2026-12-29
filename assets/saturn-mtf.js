/* Saturn's reading across timeframes (V129): per timeframe the structure phase and what shows it, zones and levels with their evidence,
   where the timeframes agree or clash, what would invalidate each reading, and whether a setup can be named from that evidence.
   Closed candles only. The structure is the site's own engine (msAnalyze, the one the chart markup uses); zones and levels are the chart
   planner's (assets/saturn-planner.js), which also previews the drawings: nothing is drawn before "approve". Display only: a reading,
   not a tested edge, no probability, no order. The pure parts (intent, frameRead, combine) run in tests without a page. */
(function(root){
  'use strict';
  const planner=()=>root.AureumSaturnPlanner||(typeof require==='function'?require('./saturn-planner.js'):null);
  const SEC={'5m':300,'15m':900,'30m':1800,'1h':3600,'4h':14400,'1d':86400,'1w':604800};
  const LABEL={'5m':'M5','15m':'M15','30m':'M30','1h':'H1','4h':'H4','1d':'Daily','1w':'Weekly'};
  const DEFAULT=['1d','4h','1h','15m'],PIVOT=6,LOOK=600,NEED=60,NEAR=0.5,TTL=30*60e3;
  // ---------------------------------------------------------------- what is asked
  const FRAMES=[['1w',/\b(?:weekly|w1|1w)\b/g],['1d',/\b(?:daily|d1|1d)\b/g],['4h',/\b(?:h4|4h|4[ -]?hours?|4[ -]?hourly)\b/g],['1h',/\b(?:h1|1h|1[ -]?hour|hourly)\b/g],
    ['30m',/\b(?:m30|30m|30[ -]?min(?:ute)?s?)\b/g],['15m',/\b(?:m15|15m|15[ -]?min(?:ute)?s?)\b/g],['5m',/\b(?:m5|5m|5[ -]?min(?:ute)?s?)\b/g]];
  const MTF=/\b(?:multi[ -]?time[ -]?frames?|mtf|top[ -]?down|(?:across|on) (?:all |the |every )?(?:the )?time[ -]?frames|(?:all|every) (?:the )?time[ -]?frames?)\b/;
  const VERB=/\b(?:analy[sz]e|analysis|analyse|breakdown|break down|read|reading)\b/;
  const SETUP=/\b(?:(?:is|are) there|any|find|identify|look(?:ing)? for|spot|check for|do you see|can you see)\b.*\bset[ -]?ups?\b/;
  // every other word of the request must be one of these, so a request about anything else is left to whoever owns it
  const WORDS=new Set(('a an the please pls can could would will you u me my i of on for in across over at to with and then also this that these those current chart market it its is are be there any now right today '+
    'saturn hey hi ok okay do run give show get make want need let lets us analyse analyze analysis read reading check look looking break down breakdown structure multi mtf time timeframe timeframes frame frames tf top higher lower all every both '+
    'full quick proper complete setup setups set up ups find identify spot see where what whats how agree clash conflict trend direction bias phase zones zone levels level invalidation draw preview them should buy sell long short or entry entries down m h d w').split(' '));
  function intent(text){
    const P=planner();if(!P||typeof text!=='string'||!text.trim()||text.length>240)return null;
    let q=P.normal(text).replace(/~/g,'').replace(/’/g,"'");
    const found=[];for(const [id,re] of FRAMES){q=q.replace(re,()=>{if(!found.includes(id))found.push(id);return ' ';});}
    const T=P.lex(q),markets=[...new Set(T.filter(x=>x.t==='market').map(x=>x.k))];
    let rest=q;for(const x of T.filter(x=>x.t==='market').reverse())rest=rest.slice(0,x.i)+' '+rest.slice(x.i+x.s.length);
    if((rest.match(/[a-z0-9]+(?:'[a-z]+)?/g)||[]).some(w=>!WORDS.has(w.replace(/'s$/,''))&&w!=="what's"))return null;
    const mtf=MTF.test(q),verb=VERB.test(q),setup=SETUP.test(q);
    const about=markets.length||found.length>1||/\b(?:this|the|my|current) (?:chart|market)\b|\bstructure\b/.test(q);
    if(!(mtf&&(verb||markets.length||found.length||/^\W*(?:do |run |give me |show me )?(?:a |an )?(?:multi|mtf|top)/.test(q))||setup&&(markets.length||found.length||mtf)||verb&&about))return null;
    if(!mtf&&!setup&&found.length===1)return null;   // one timeframe alone is the desk's own reading
    let frames=found.length>1?found:found.length?[...new Set([...found,...DEFAULT])].slice(0,4):DEFAULT;
    frames=frames.slice().sort((a,b)=>SEC[b]-SEC[a]).slice(0,5);
    return {markets,frames,draw:/\b(?:draw|preview)\b|\bon (?:the|my) chart\b.*\bshow\b|\bshow\b.*\bon (?:the|my) chart\b/.test(q),order:/\b(?:buy|sell|long|short|entry|entries)\b/.test(q)};
  }
  // ---------------------------------------------------------------- one timeframe (pure: closed candles in, facts out)
  function frameRead(closed,engine){
    const P=planner(),W=closed.slice(-LOOK);
    if(W.length<NEED)return {way:0,short:W.length};
    const A=engine(W,PIVOT),atr=P.trueRange(W).at(-1),last=W.at(-1),px=last.close,o={way:0,atr,price:px,asOf:last.time,zones:{},levels:{}};
    const gap=(lo,hi)=>px>hi?px-hi:px<lo?lo-px:0;
    for(const side of ['demand','supply']){const z=P.zones(W,side).sort((a,b)=>gap(a.low,a.high)-gap(b.low,b.high))[0];if(z)o.zones[side]={...z,away:gap(z.low,z.high)/atr};}
    const L=P.levels(W);for(const side of ['support','resistance']){const x=L[side].slice().sort((a,b)=>Math.abs(a.price-px)-Math.abs(b.price-px))[0];if(x)o.levels[side]=x;}
    if(!A.last){const S=P.swings(W).filter(x=>!x.running),h=S.filter(x=>x.kind==='high').at(-1),l=S.filter(x=>x.kind==='low').at(-1);if(h)o.high=h;if(l)o.low=l;return o;}
    const e=A.last,d=A.trend,prot=A.prot.p,ext=A.ext.p,span=Math.abs(ext-prot);
    return {...o,way:d,turned:!!e.structure,brokeAt:W[e.breakIdx].time,broke:e.level,prot,protAt:W[A.prot.i].time,swept:!!A.prot.swept,ext,extAt:W[A.ext.i].time,paused:!!A.ext.fixed,depth:span?Math.min(1,Math.max(0,(d>0?ext-px:px-ext)/span)):0};
  }
  const an=n=>(/^[HM]\d/.test(n)?'an ':'a ')+n;   // "an H4 close", "a Daily close"
  const way=d=>d>0?'up':d<0?'down':'no direction';
  // when the current visit of a zone began, on the candles given; null when price is not in it on the last one
  function visitStart(B,z){let t=null;for(let i=B.length-1;i>=0;i--){if(B[i].low<=z.high&&B[i].high>=z.low)t=B[i].time;else break;}return t;}
  /* Agreement, clashes and the setup question, from the frame readings (highest first). Nothing here is scored. */
  function combine(reads){
    const R=reads.filter(x=>!x.r.short),up=R.filter(x=>x.r.way>0),down=R.filter(x=>x.r.way<0),none=R.filter(x=>!x.r.way),clash=[];
    for(let i=0;i<R.length;i++){const a=R[i],b=R.slice(i+1).find(x=>x.r.way);if(a.r.way&&b&&a.r.way!==b.r.way)clash.push({high:a,low:b});}
    const setups=[],near=[];
    for(let i=0;i<R.length-1;i++){
      const h=R[i];if(!h.r.way)continue;
      const side=h.r.way>0?'demand':'supply',z=h.r.zones[side];if(!z)continue;
      near.push({frame:h.f,side,z});
      if(z.away>NEAR)continue;
      const low=R.slice(i+1).at(-1),since=visitStart(low.closed,z),with_=low.r.way===h.r.way;
      const against=h.r.zones[side==='demand'?'supply':'demand'];
      setups.push({frame:h.f,side,z,lower:low.f,broke:with_,fresh:with_&&since!=null&&low.r.brokeAt>=since,inside:z.away===0,lowerAt:low.r.brokeAt,opposite:against&&against.away<=NEAR?against:null});
    }
    return {up:up.map(x=>x.f),down:down.map(x=>x.f),none:none.map(x=>x.f),clash,setups,near};
  }
  // ---------------------------------------------------------------- words
  const stamp=(t,ref)=>{const d=new Date(t*1000),year=ref!=null&&d.getUTCFullYear()!==new Date(ref*1000).getUTCFullYear();return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',...(year?{year:'numeric'}:{}),timeZone:'UTC'})+' '+d.toISOString().slice(11,16);};
  function block(f,r,fmt,ref){
    const N=LABEL[f],on=t=>stamp(t,ref);
    if(r.short!=null)return '• '+N+': not read, only '+r.short+' closed candles (needs '+NEED+').';
    const L=[];
    if(r.way){
      const u=r.way>0;
      L.push('• '+N+': '+way(r.way)+', '+(r.paused?'pulling back ('+Math.round(r.depth*100)+'% of the way from the '+(u?'high':'low')+' '+fmt(r.ext)+' of '+on(r.extAt)+' to the protected level)':'the move is still running ('+(u?'high ':'low ')+fmt(r.ext)+', '+on(r.extAt)+')')+'.');
      L.push('  Shown by: a close '+(u?'above ':'below ')+fmt(r.broke)+' on '+on(r.brokeAt)+(r.turned?', which turned it from '+way(-r.way):', a continuation break')+'.');
      L.push('  Invalid on '+an(N)+' close '+(u?'below ':'above ')+fmt(r.prot)+' (the swing '+(u?'low':'high')+' of '+on(r.protAt)+(r.swept?', moved by a wick with no close beyond':'')+').');
    }else{
      L.push('• '+N+': no direction: no close has broken a swing in these candles.');
      if(r.high||r.low)L.push('  A close '+[r.high&&'above '+fmt(r.high.price),r.low&&'below '+fmt(r.low.price)].filter(Boolean).join(' or ')+' would give it one.');
    }
    for(const side of ['demand','supply']){const z=r.zones[side];if(z)L.push('  '+side[0].toUpperCase()+side.slice(1)+' '+fmt(z.low)+' to '+fmt(z.high)+': left on '+on(z.time)+' by '+z.push.toFixed(1)+' average candles, '+(z.visits?'visited '+z.visits+'× since':'not visited since')+(z.away?', '+z.away.toFixed(1)+' average candles away.':', price is in it.'));else L.push('  No unbroken '+side+' zone in these candles.');}
    const l=['support','resistance'].filter(s=>r.levels[s]).map(s=>s+' '+fmt(r.levels[s].price)+' ('+r.levels[s].touches+' turns)');
    if(l.length)L.push('  Nearest '+l.join(', ')+'.');
    return L.join('\n');
  }
  function agreement(c,fmt){
    const names=a=>a.map(f=>LABEL[f]).join(', '),L=[];
    if(!c.up.length&&!c.down.length)L.push('None of them has a direction.');
    else if(!c.clash.length)L.push((c.up.length?names(c.up)+' up':names(c.down)+' down')+': no clash'+(c.none.length?'; '+names(c.none)+' has no direction.':'.'));
    else{L.push('They do not agree: '+[c.up.length&&names(c.up)+' up',c.down.length&&names(c.down)+' down',c.none.length&&names(c.none)+' no direction'].filter(Boolean).join('; ')+'.');
      for(const x of c.clash)L.push(LABEL[x.low.f]+' is going against '+LABEL[x.high.f]+'; the '+LABEL[x.high.f]+' reading holds until '+an(LABEL[x.high.f])+' close '+(x.high.r.way>0?'below ':'above ')+fmt(x.high.r.prot)+'.');}
    return L.join('\n');
  }
  function setupText(c,fmt,ref){
    if(c.setups.length)return c.setups.map(s=>'• '+LABEL[s.frame]+' '+way(s.side==='demand'?1:-1)+' with price '+(s.inside?'in':'at')+' its '+s.side+' '+fmt(s.z.low)+' to '+fmt(s.z.high)+'. '+
      (s.fresh?LABEL[s.lower]+' has broken '+way(s.side==='demand'?1:-1)+' since price got there ('+stamp(s.lowerAt,ref)+'): both pieces are present.':
       s.broke?LABEL[s.lower]+' already points that way, but its break ('+stamp(s.lowerAt,ref)+') is not from this visit: the confirming break is still missing.':
       'Still missing: '+an(LABEL[s.lower])+' break '+way(s.side==='demand'?1:-1)+'.')+
      (s.opposite?' Against it: an opposite zone is close too ('+fmt(s.opposite.low)+' to '+fmt(s.opposite.high)+').':'')).join('\n');
    if(!c.near.length)return 'None I can name: no higher timeframe has both a direction and an unbroken zone on its side.';
    const n=c.near.slice().sort((a,b)=>a.z.away-b.z.away)[0];
    return 'None now: price is not at a zone that goes with its timeframe. Nearest is the '+LABEL[n.frame]+' '+n.side+' '+fmt(n.z.low)+' to '+fmt(n.z.high)+', '+n.z.away.toFixed(1)+' average '+LABEL[n.frame]+' candles away.';
  }
  const fmtOf=(cx,px)=>{const d=px>500?1:px>20?2:5;return v=>{try{if(cx?.fmt)return String(cx.fmt(v));}catch{}return Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});};};
  async function rows(env,k,tf){let B=null;if(env.deskCan?.('rows'))try{B=await env.desk({do:'rows',k,tf,n:1200});}catch{}if(!Array.isArray(B)||!B.length)try{B=await env.candles?.(k,tf,1200);}catch{B=null;}
    return Array.isArray(B)?B.filter(b=>b&&[b.time,b.open,b.high,b.low,b.close].every(Number.isFinite)).sort((a,b)=>a.time-b.time):[];}
  const engineOf=env=>env.engine||(typeof root.msAnalyze==='function'?root.msAnalyze:null);
  /* Reads the candles and returns {ok, text, data}. Reads only. `ask` = {markets, frames}. */
  async function read(env,ask){
    const engine=engineOf(env);if(!engine)return {ok:false,text:'The structure reader is not loaded on this page. Open X Charts and ask again.'};
    const st=env.chartState?.();if(!st||st.ready===false)return {ok:false,text:'The chart is still loading. Try again in a moment.'};
    const cx=env.drawingChart?.(st);if(!cx)return {ok:false,text:'I can’t reach that chart. Try again in a moment.'};
    if(ask.markets.length>1)return {ok:false,text:'I read one market at a time. Which first: '+ask.markets.map(k=>k.toUpperCase()).join(' or ')+'?'};
    const market=ask.markets[0]||cx.market(),shown=cx.market()===market,replay=!!cx.replay?.();
    if(replay&&!shown)return {ok:false,text:'A replay is running on '+String(cx.market()).toUpperCase()+'. Close it before I read another market.'};
    const chart=(shown&&cx.bars?.()||[]).map(b=>({...b,time:b.time-(cx.TZ||0)}));
    const ref=replay&&chart.length?chart.at(-1).time+(SEC[cx.interval()]||cx.sec?.()||0):Math.floor(env.now()/1000);
    const reads=await Promise.all(ask.frames.map(async f=>{const B=shown&&cx.interval()===f?chart:await rows(env,market,f),closed=B.filter(b=>b.time+SEC[f]<=ref);return {f,closed,r:frameRead(closed,engine)};}));
    const good=reads.filter(x=>x.r.short==null);
    if(!good.length)return {ok:false,text:'No timeframe of '+market.toUpperCase()+' has enough closed candles to read ('+NEED+' needed). Nothing is guessed.'};
    const low=good.at(-1),fmt=fmtOf(shown?cx:null,low.r.price),c=combine(reads),age=ref-(low.r.asOf+SEC[low.f]);
    const text=[market.toUpperCase()+(replay?' in the replay':'')+', closed candles only. Last close '+fmt(low.r.price)+' ('+LABEL[low.f]+' candle of '+stamp(low.r.asOf)+' UTC'+(age>4*SEC[low.f]?'; no newer candle has closed, the market may be shut or the feed behind':'')+').',
      reads.map(x=>block(x.f,x.r,fmt,ref)).join('\n'),'Agreement: '+agreement(c,fmt),'Setup:\n'+setupText(c,fmt,ref),
      'This is a reading of structure and zones, not a tested edge and not a trade instruction. Say “draw it” to preview the levels on the chart.'].join('\n\n');
    return {ok:true,text,data:{market,reads,combined:c,ref,fmt}};
  }
  // ---------------------------------------------------------------- drawing, through the planner's preview and approval
  const spec=data=>({market:data.market,frame:null,panel:null,dayOf:null,items:data.reads.filter(x=>x.r.short==null).map(x=>({kind:'mtf',frame:x.f,name:LABEL[x.f]+' reading levels'}))});
  // one planner part: the same reading worked out again on the planner's candles, so new candles are noticed before drawing
  function solve(it,B,o){
    const engine=typeof root.msAnalyze==='function'?root.msAnalyze:o.engine,r=engine?frameRead(B,engine):null,N=LABEL[it.frame];
    if(!r||r.short!=null)return {blocked:'not enough closed candles to read it'};
    const out={lines:[],shapes:[],inds:[],levels:[]},said=[],end=B.at(-1).time;
    if(r.way){const text=N+(r.way>0?' invalid below':' invalid above');out.shapes.push({type:'hr',t1:r.protAt,p1:r.prot,col:r.way>0?'up':'dn',ls:'dash',w:2},{type:'x',t1:r.protAt,p1:r.prot,text,col:r.way>0?'up':'dn'});out.levels.push({name:text,price:r.prot});said.push('invalidation '+o.fmt(r.prot));}
    for(const side of ['demand','supply']){const z=r.zones[side];if(!z)continue;const col=side==='demand'?'up':'dn';out.shapes.push({type:'r',t1:z.time,p1:z.high,t2:end,p2:z.low,col},{type:'x',t1:z.time,p1:z.high,text:N+' '+side,col});out.levels.push({name:N+' '+side+' zone',price:(z.low+z.high)/2,low:z.low,high:z.high,edge:side==='demand'?z.high:z.low});said.push(side+' '+o.fmt(z.low)+' to '+o.fmt(z.high));}
    if(!out.shapes.length)return {blocked:'it has no direction and no unbroken zone to draw'};
    out.lines.push(N+': '+said.join(', ')+'.');return out;
  }
  // ---------------------------------------------------------------- the conversation
  const STATE=new WeakMap();
  const release=env=>STATE.delete(env);
  const DRAW=/^(?:(?:yes|ok|okay|please|and|now|can you|could you)[, ]+)*(?:draw|preview|show|mark|plot|put)(?: (?:it|that|this|these|those|them|the (?:levels|zones|reading|analysis)))?(?: (?:on|onto) (?:the |my )?chart)?(?: please)?[.!?]*$/;
  const WRONG=/^(?:and )?(?:what (?:would |will )?invalidates?(?: (?:it|that|this|them|the reading|each one))?|where (?:is|would) (?:it|that|the reading) (?:be )?wrong|what would change (?:it|that|the reading|your reading))[?.!]*$/;
  const AGREE=/^(?:and )?(?:(?:where )?do (?:they|the time ?frames) (?:agree|clash|conflict|line up)(?: (?:or|and) (?:agree|clash|conflict))?|where do (?:they|the time ?frames) (?:agree|clash|conflict))[?.!]*$/;
  const WHY=/^(?:and )?(?:why|explain|more on|tell me about|what about) (?:the )?(weekly|daily|h4|h1|m30|m15|m5)(?: one| reading| chart)?[?.!]*$/;
  /* null = not mine; else {run}. A follow-up is only taken straight after a reading. */
  function turn(text,env){
    if(typeof text!=='string'||!env?.chartState)return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' '),s=STATE.get(env),live=s&&env.now()-s.at<TTL,P=planner();
    const run=f=>({run:async()=>{try{return await f();}catch{return {ok:false,text:'That reading failed. Nothing was drawn or changed.'};}}});
    if(live){
      const d=s.data,good=d.reads.filter(x=>x.r.short==null);let m;
      if(DRAW.test(q)){release(env);return run(()=>P.propose(env,spec(d)));}
      if(WRONG.test(q))return run(async()=>({ok:true,text:'As read on '+stamp(d.ref)+' UTC:\n'+good.map(x=>'• '+LABEL[x.f]+': '+(x.r.way?'a close '+(x.r.way>0?'below ':'above ')+d.fmt(x.r.prot):'it has no direction to invalidate')+'.').join('\n')+'\nOnly a candle close of that timeframe counts, not a wick.'}));
      if(AGREE.test(q))return run(async()=>({ok:true,text:'As read on '+stamp(d.ref)+' UTC: '+agreement(d.combined,d.fmt)}));
      if((m=WHY.exec(q))){const x=d.reads.find(x=>LABEL[x.f].toLowerCase()===m[1]);if(x)return run(async()=>({ok:true,text:block(x.f,x.r,d.fmt,d.ref)+'\nAs read on '+stamp(d.ref)+' UTC.'}));}
    }
    const ask=intent(text);
    if(!ask){release(env);return null;}
    release(env);P.release(env);
    return run(async()=>{
      const out=await read(env,ask);if(!out.ok)return out;
      STATE.set(env,{data:out.data,at:env.now()});
      const lead=ask.order?'I don’t tell you to buy or sell. Here is what the candles show.\n\n':'';
      if(!ask.draw)return {ok:true,text:lead+out.text};
      release(env);const plan=await P.propose(env,spec(out.data));
      return {ok:plan.ok,text:lead+out.text.replace(/ Say “draw it”[^.]*\./,'')+'\n\n'+plan.text};
    });
  }
  const api={intent,frameRead,combine,read,solve,spec,turn,release};
  root.AureumSaturnMtf=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
