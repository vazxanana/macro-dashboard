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
  const TYPOS=[[/\b(?:anlysis|analisis|analysys|anaylsis|analyis|anlyse|anaylse)\b/g,'analysis'],[/\b(?:mutli|multy|mulit|muti)\b/g,'multi'],[/\b(?:timframes?|timeframs?|time farmes?|timefrmaes?)\b/g,'timeframes'],
    [/\b(?:checj|chekc|chck)\b/g,'check'],[/\btop dwn\b|\btop donw\b|\btopdown\b/g,'top down'],[/\bglod\b/g,'gold'],[/\bsetpus?\b|\bsteups?\b/g,'setup']];
  // "daily down to 5 min" means every timeframe from one to the other
  const LADDER=['1w','1d','4h','1h','15m','5m'],ONE='(?:monthly|mn1?|hourly|weekly|w1|daily|d1|h4|4h|4 ?hours?(?:ly)?|h1|1h|hourly|m30|30m|30 ?min(?:ute)?s?|m15|15m|15 ?min(?:ute)?s?|m5|5m|5 ?min(?:ute)?s?|1 ?hour)';
  const RANGE=new RegExp('\\b'+ONE+'(?:(?: chart)?(?: all the way)? (?:down to|up to|through to|down through|through|thru|to) (?:the )?| ?[-–] ?)'+ONE+'\\b|\\bbetween (?:the )?'+ONE+' and (?:the )?'+ONE+'\\b');
  // "except the lower ones" does not say which: asked, never guessed
  const VAGUE=/\b(?:not|no|without|except(?: for)?|excluding|skip(?:ping)?|leave out|minus|drop)(?: on| including)?(?: the| any)? (?:(?:lower|higher|smaller|bigger|small|big)(?: (?:ones?|time ?frames?|tfs?))?\b|[lh]tfs?\b)/;
  // "not the weekly", "without the 15 minute or the 5 minute"
  const NOT=new RegExp('\\b(?:not|no|without|except(?: for)?|excluding|skip(?:ping)?|leave out|minus|drop)(?: on| including)?(?: the| a| any)? '+ONE+'(?: chart| time ?frame)?(?:(?: ?,| or| and| nor)(?: the)? '+ONE+'(?: chart| time ?frame)?)*','g');
  // the ideas a request can be built from
  const MTF=/\b(?:multi[ -]?(?:time[ -]?frames?|tfs?)|multiple (?:time[ -]?frames|tfs)|mtf|top[ -]?down|(?:all|every|each) (?:of )?(?:the |my )?(?:time[ -]?frames?|tfs?)|across (?:all |the |every )*(?:time[ -]?frames|tfs)|htfs?|ltfs?|(?:higher|lower|bigger) (?:time[ -]?frames?|tfs?)|(?:higher|lower) (?:one|ones)|(?:tf|time[ -]?frame) (?:alignment|agreement)|big picture.*small picture)\b/;
  const AGREE=/\b(?:agree|agrees|agreement|disagree|align|aligned|alignment|lined up|lines up|line up|lining up|same way|same direction|conflict|conflicting|clash|clashing|match|matching|confirm|confirms|confirming)\b/;
  const SETUP=/\bsetups?\b|\bworth taking\b/;
  const INVALID=/\b(?:invalidat\w*|no longer valid|(?:idea|reading|setup|it) (?:is |be )?(?:wrong|dead|off|void)|wrong|dead|kills?|breaks it|(?:setup|idea|it) (?:to )?fails?)\b/;
  const VERB=/\b(?:analy[sz]e|analysis|breakdown|break down|read|reading|look|check|picture|compare|vs|versus)\b/;
  // a question about the method is a lesson, not a request for a reading
  const LESSON=/^(?:so |and |hey |ok )*(?:(?:what(?:'s| is| are)|what does) (?:an? )|what(?:'s| is| are) (?:multi|mtf|top|htf|ltf|time[ -]?frame)(?![^?]*gold(?:\?|$))[^?]*(?:\?|$)|how (?:do|does|to|can|should|would) (?:(?:i|you|we|one) )?(?:do|perform|run|use|read|analy[sz]e)\b|teach|learn|define|definition)|\bworth (?:it|doing|learning|using|the (?:time|effort))\b/;
  // every other word of the request must be one of these, so a request about anything else is left to whoever owns it
  const WORDS=new Set(('a an the please pls plz can could would will you u me my i of on for in from across over at to with without and then also this that these those current chart market it its is are am be there any anything now right today '+
    'saturn hey hi ok okay so do run give gimme show get make want need let lets us go through work start analyse analyze analysis read reading check look looking break breaks down breakdown structure multi multiple mtf time timeframe timeframes frame frames tf tfs top higher lower bigger small big htf ltf all every each both '+
    'full quick proper complete setup setups entry entries set find got scan identify spot see where what whats how agree agrees agreement disagree align aligned alignment lined line lining up clash clashing conflict conflicting match matching confirm confirms confirming same way direction pointing compare vs versus between '+
    'trend bias phase picture doing bullish bearish but zone zones level levels invalidate invalidates invalidation wrong idea dead kill kills fail fails valid no longer off void needs happen happens know when '+
    'draw preview them should buy sell long short one ones worth taking based pair pairs yen next thing watch tell not or if m h d w with about they why which odd out again refresh rerun changed zoom say says does doing more lined lines no except excluding skip skipping leave minus drop through thru including smaller ltfs htfs').split(' '));
  // the request as words: typos put right, timeframes and markets taken out and named
  function words(text){
    const P=planner();if(!P||typeof text!=='string'||!text.trim()||text.length>240)return null;
    let raw=text.toLowerCase().replace(/[’‘]/g,"'");for(const [re,to] of TYPOS)raw=raw.replace(re,to);
    let q=P.normal(raw).replace(/~/g,'');
    const not=[];q=q.replace(NOT,m=>{for(const [id,re] of FRAMES){re.lastIndex=0;if(re.test(m)&&!not.includes(id))not.push(id);re.lastIndex=0;}if(/\b(?:monthly|mn1?)\b/.test(m))not.push('1M');return ' ';});
    const range=RANGE.test(q),found=[];for(const [id,re] of FRAMES){q=q.replace(re,()=>{if(!found.includes(id))found.push(id);return ' ';});}
    const monthly=/\b(?:monthly|mn1?)\b/.test(q);if(monthly){q=q.replace(/\b(?:monthly|mn1?)\b/g,' ');if(!found.includes('1w'))found.push('1w');}
    if(range&&found.length===2){const [a,b]=found.map(f=>SEC[f]).sort((x,y)=>x-y);for(const f of LADDER)if(SEC[f]>a&&SEC[f]<b&&!found.includes(f))found.push(f);}
    const T=P.lex(q),markets=[...new Set(T.filter(x=>x.t==='market').map(x=>x.k))];
    let rest=q;for(const x of T.filter(x=>x.t==='market').reverse())rest=rest.slice(0,x.i)+' '+rest.slice(x.i+x.s.length);
    const known=(rest.match(/[a-z0-9]+(?:'[a-z]+)?/g)||[]).every(w=>WORDS.has(w.replace(/'s$/,''))||w==="what's"||w==="let's"||w==="that's");
    return {q,found,markets,monthly,known,not,range,vague:VAGUE.test(q)};
  }
  const sorted=list=>list.slice().sort((a,b)=>SEC[b]-SEC[a]).slice(0,6);
  const without=(w,list)=>list.filter(f=>!w.not.includes(f));
  const asked=(w,found)=>({markets:w.markets,frames:sorted(without(w,found.length>1?found:found.length?[...new Set([...found,...DEFAULT])].slice(0,4):DEFAULT)),
    draw:/\b(?:draw|preview)\b|\bon (?:the|my) chart\b.*\bshow\b|\bshow\b.*\bon (?:the|my) chart\b/.test(w.q),order:/\b(?:buy|sell|long|short|entry|entries)\b/.test(w.q),...(w.monthly?{monthly:true}:{})});
  function intent(text){
    const w=words(text);if(!w||!w.known)return null;
    const {q,found,markets}=w;
    if(LESSON.test(q.trim())||/\b(?:same setup|chart set[ -]?up)\b/.test(q))return null;   // "same setup on silver" and "preview chart setup" are older chart commands
    // the planner's own question about its plan
    if(!markets.length&&/^(?:how do|do) (?:the |my |all )?(?:other |higher |bigger )?time ?frames (?:line up|lines up|agree|look|compare)[?.! ]*$/.test(q.trim()))return null;
    const mtf=MTF.test(q),setup=SETUP.test(q),agree=AGREE.test(q),verb=VERB.test(q),many=found.length>1,named=markets.length||found.length;
    const here=/\b(?:this|the|my|current) (?:chart|market)\b|\bstructure\b|\b(?:on|do|mtf) this\b/.test(q);
    const ok=mtf&&(named||here||verb||/^\W*(?:(?:do|run|give me|show me|can you do) )?(?:a |an )?(?:multi|mtf|top)/.test(q))
      ||setup&&(named||mtf||/\b(?:any|find|scan|got)\b.*\bsetups?\b.*\bfor me\b/.test(q))
      ||agree&&(many||/\btime[ -]?frames?\b|\btfs?\b/.test(q))
      ||INVALID.test(q)&&markets.length&&setup
      // two or more timeframes need a word that asks for a reading: a bare list or “compare” belongs to the older chart commands
      ||many&&markets.length<2&&(agree||/\b(?:analy[sz]e|analysis|breakdown|break down|read|reading|look|picture|go through|what about|down to)\b|\b(?:weekly|daily|h4|h1|4h|1h) to \b/.test(q+' ')||w.range)
      ||w.monthly&&/\bdown\b/.test(q)&&named
      ||verb&&markets.length<2&&/\b(?:analy[sz]e|analysis|breakdown|break down|read|reading)\b/.test(q)&&(markets.length||here);
    if(!ok||!found.length&&!without(w,DEFAULT).length)return null;
    if(!mtf&&!setup&&!agree&&!w.monthly&&found.length===1)return null;   // one timeframe alone is the desk's own reading
    return w.vague?{...asked(w,found),unclear:true}:asked(w,found);
  }
  /* What a short message means straight after a reading; null when it is about something else. */
  function follow(text,d){
    const w=words(text);if(!w||!w.known)return null;
    const q=w.q.replace(/[?.! ]+/g,' ').trim(),{found,markets}=w,read=d.reads.map(x=>x.f);
    if(LESSON.test(q)||/\b(?:buy|sell|close|move|stop loss|take profit)\b/.test(q)&&!INVALID.test(q))return null;
    const other=markets.length&&markets[0]!==d.market,market=markets.length?markets[0]:d.market;
    // every follow-up is answered from a new reading of the market it names, or of the one last read
    const re=(more,frames=read)=>({ask:{markets:markets.length?markets:[d.market],frames:sorted(without(w,[...new Set([...frames,...found])])),draw:false,order:false,...(w.monthly?{monthly:true}:{})},market,...more});
    const fresh=()=>re({},found.length>1?found:read);
    if(w.vague)return {unclear:true};
    if(w.not.length){const x=fresh();if(found.length>1)x.ask.frames=sorted(found);return x.ask.frames.length?x:null;}
    if(/\b(?:again|refresh|rerun)\b|\bwhat changed\b/.test(w.q)){const x=fresh();if(found.length>1)x.ask.frames=sorted(found);return {...x,changed:/\bchanged\b/.test(w.q)};}
    if(INVALID.test(q))return re({show:'wrong'});
    if(SETUP.test(q))return re({show:'setup',side:/\blong\b/.test(q)?'demand':/\bshort\b/.test(q)?'supply':null});
    if(!found.length&&/^(?:and |so |but |ok )*why(?: (?:do|is|are) (?:they|it|that|the time ?frames)(?: (?:disagree|agree|clash|conflict|aligned|not))*)?$|\b(?:odd one out|which (?:time ?frame|one) (?:is )?(?:the )?odd)\b/.test(q))return re({show:'agree',bare:true});
    if(AGREE.test(q)&&!/\byou\b|^i /.test(q))return re({show:'agree'});
    if(/\b(?:next thing|what (?:to|should i) watch|to watch)\b/.test(q))return re({show:'watch'});
    if(found.length===1&&/^(?:ok |so )?(?:and\b|what about|how about|what does|zoom|why|explain|more|tell me|show me the)/.test(q))return re({frame:found[0]});
    if(found.length&&/^(?:ok |so )?(?:and\b|what about|how about)/.test(q))return fresh();
    if(other&&(/^(?:ok |okay |so )?(?:and|now|same|what about|how about|then)\b/.test(q)||/^(?:ok |now )?(?:do|check|read)\b/.test(q)))return fresh();
    return null;
  }
  // ---------------------------------------------------------------- one timeframe (pure: closed candles in, facts out)
  function frameRead(closed,engine,price){
    const P=planner(),W=closed.slice(-LOOK);
    if(W.length<NEED)return {way:0,short:W.length};
    // `price`: the lowest timeframe's last closed price, so every timeframe is judged against the same one
    const A=engine(W,PIVOT),atr=P.trueRange(W).at(-1),last=W.at(-1),px=price??last.close,o={way:0,atr,price:px,asOf:last.time,zones:{},levels:{}};
    const gap=(lo,hi)=>px>hi?px-hi:px<lo?lo-px:0;
    for(const side of ['demand','supply']){const z=P.zones(W,side).sort((a,b)=>gap(a.low,a.high)-gap(b.low,b.high))[0];if(z)o.zones[side]={...z,away:gap(z.low,z.high)/atr,through:side==='demand'?px<z.low:px>z.high};}
    const L=P.levels(W),all=[...L.support,...L.resistance];for(const side of ['support','resistance']){const x=all.filter(x=>side==='support'?x.price<=px:x.price>px).sort((a,b)=>Math.abs(a.price-px)-Math.abs(b.price-px))[0];if(x)o.levels[side]=x;}
    if(!A.last){const S=P.swings(W).filter(x=>!x.running),h=S.filter(x=>x.kind==='high').at(-1),l=S.filter(x=>x.kind==='low').at(-1);if(h)o.high=h;if(l)o.low=l;return o;}
    const e=A.last,d=A.trend,prot=A.prot.p,ext=A.ext.p,span=Math.abs(ext-prot);
    return {...o,way:d,crossed:d>0?px<prot:px>prot,turned:!!e.structure,brokeAt:W[e.breakIdx].time,broke:e.level,prot,protAt:W[A.prot.i].time,swept:!!A.prot.swept,ext,extAt:W[A.ext.i].time,paused:!!A.ext.fixed,depth:span?Math.min(1,Math.max(0,(d>0?ext-px:px-ext)/span)):0};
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
      const h=R[i];if(!h.r.way||h.r.crossed)continue;
      const side=h.r.way>0?'demand':'supply',z=h.r.zones[side];if(!z||z.through)continue;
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
      L.push('• '+N+': '+way(r.way)+', '+(r.paused||r.depth>=0.5?'pulling back ('+Math.round(r.depth*100)+'% of the way from the '+(u?'high':'low')+' '+fmt(r.ext)+' of '+on(r.extAt)+' to the protected level)':'the move is still running ('+(u?'high ':'low ')+fmt(r.ext)+', '+on(r.extAt)+')')+'.');
      L.push('  Shown by: a close '+(u?'above ':'below ')+fmt(r.broke)+' on '+on(r.brokeAt)+(r.turned?', which turned it from '+way(-r.way):', a continuation break')+'.');
      L.push('  Invalid on '+an(N)+' close '+(u?'below ':'above ')+fmt(r.prot)+' (the swing '+(u?'low':'high')+' of '+on(r.protAt)+(r.swept?', moved by a wick with no close beyond':'')+').');
      if(r.crossed)L.push('  Already crossed: the last close '+fmt(r.price)+' is '+(u?'below':'above')+' it, though no '+N+' candle has closed there yet.');
    }else{
      L.push('• '+N+': no direction: no close has broken a swing in these candles.');
      if(r.high||r.low)L.push('  A close '+[r.high&&'above '+fmt(r.high.price),r.low&&'below '+fmt(r.low.price)].filter(Boolean).join(' or ')+' would give it one.');
    }
    for(const side of ['demand','supply']){const z=r.zones[side];if(z)L.push('  '+side[0].toUpperCase()+side.slice(1)+' '+fmt(z.low)+' to '+fmt(z.high)+': left on '+on(z.time)+' by '+z.push.toFixed(1)+' average candles, '+(z.visits?'visited '+z.visits+'× since':z.away?'not visited since':'no closed '+N+' candle had come back to it')+(z.through?', price is now '+(side==='demand'?'below':'above')+' it with no '+N+' close there yet.':z.away?', '+z.away.toFixed(1)+' average candles away.':', price is in it.'));else L.push('  No unbroken '+side+' zone in these candles.');}
    const l=['support','resistance'].filter(s=>r.levels[s]).map(s=>s+' '+fmt(r.levels[s].price)+' ('+r.levels[s].touches+' turns)');
    if(l.length)L.push('  Nearest '+l.join(', ')+'.');
    return L.join('\n');
  }
  function agreement(c,fmt){
    const names=a=>a.map(f=>LABEL[f]).join(', '),L=[];
    if(!c.up.length&&!c.down.length)L.push('None of them has a direction.');
    else if(!c.clash.length)L.push((c.up.length?names(c.up)+' up':names(c.down)+' down')+': no clash'+(c.none.length?'; '+names(c.none)+' has no direction.':'.'));
    else{L.push('They do not agree: '+[c.up.length&&names(c.up)+' up',c.down.length&&names(c.down)+' down',c.none.length&&names(c.none)+' no direction'].filter(Boolean).join('; ')+'.');
      for(const x of c.clash)L.push(LABEL[x.low.f]+' is going against '+LABEL[x.high.f]+'; the '+LABEL[x.high.f]+' reading holds until '+an(LABEL[x.high.f])+' close '+(x.high.r.way>0?'below ':'above ')+fmt(x.high.r.prot)+(x.high.r.crossed?' (price is already beyond it)':'')+'.');}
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
    const reads=await Promise.all(ask.frames.map(async f=>{const B=shown&&cx.interval()===f?chart:await rows(env,market,f);return {f,closed:B.filter(b=>b.time+SEC[f]<=ref)};}));
    const price=reads.slice().reverse().find(x=>x.closed.length)?.closed.at(-1).close;
    for(const x of reads)x.r=frameRead(x.closed,engine,price);
    const good=reads.filter(x=>x.r.short==null);
    if(!good.length)return {ok:false,text:'No timeframe of '+market.toUpperCase()+' has enough closed candles to read ('+NEED+' needed). Nothing is guessed.'};
    const low=good.at(-1),fmt=fmtOf(shown?cx:null,low.r.price),c=combine(reads),age=ref-(low.r.asOf+SEC[low.f]);
    const text=[market.toUpperCase()+(replay?' in the replay':'')+', closed candles only. Last close '+fmt(low.r.price)+' ('+LABEL[low.f]+' candle of '+stamp(low.r.asOf)+' UTC'+(age>4*SEC[low.f]?'; no newer candle has closed, the market may be shut or the feed behind':'')+').',
      reads.map(x=>block(x.f,x.r,fmt,ref)).join('\n'),'Agreement: '+agreement(c,fmt),'Setup:\n'+setupText(c,fmt,ref),
      'This is a reading of structure and zones, not a tested edge and not a trade instruction. Say “draw it” to preview the levels on the chart.'].join('\n\n');
    return {ok:true,text,data:{market,reads,combined:c,ref,fmt,price}};
  }
  // ---------------------------------------------------------------- drawing, through the planner's preview and approval
  const spec=data=>({market:data.market,frame:null,panel:null,dayOf:null,items:data.reads.filter(x=>x.r.short==null).map(x=>({kind:'mtf',frame:x.f,price:data.price,name:LABEL[x.f]+' reading levels'}))});
  // one planner part: the same reading worked out again on the planner's candles, so new candles are noticed before drawing
  function solve(it,B,o){
    const engine=typeof root.msAnalyze==='function'?root.msAnalyze:o.engine,r=engine?frameRead(B,engine,it.price):null,N=LABEL[it.frame];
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
  /* null = not mine; else {run}. A follow-up is only taken straight after a reading. */
  function turn(text,env){
    if(typeof text!=='string'||!env?.chartState)return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' '),s=STATE.get(env),live=s&&env.now()-s.at<TTL,P=planner();
    if(live){
      const d=s.data,f=DRAW.test(q)?(s.missed?null:{ask:{markets:[d.market],frames:d.reads.map(x=>x.f),draw:true,order:false},market:d.market,show:'draw'}):follow(text,d);
      // after a message I did not know, a bare "why" could be about anything
      if(f?.unclear)return {run:async()=>({ok:false,text:UNCLEAR})};
      if(f&&!(s.missed&&f.bare)){release(env);P.release(env);return answer(env,f.ask,{...f,before:f.changed?d:null});}
    }
    const ask=intent(text);
    if(!ask){
      // one message I do not know keeps the reading for a follow-up; a second one, or a new chart request, ends it
      if(s){if(s.missed||P.parse(text))release(env);else s.missed=true;}
      return null;
    }
    if(ask.unclear)return {run:async()=>({ok:false,text:UNCLEAR})};
    release(env);P.release(env);
    return answer(env,ask);
  }
  const head=d=>d.market.toUpperCase()+', read again now ('+stamp(d.ref)+' UTC, closed candles only)';
  const UNCLEAR='Which timeframes do you mean? Name the ones to read, for example “analyse gold daily and h4”. Nothing was read.';
  const wrong=d=>d.reads.filter(x=>x.r.short==null).map(x=>'• '+LABEL[x.f]+': '+(x.r.way?'a close '+(x.r.way>0?'below ':'above ')+d.fmt(x.r.prot)+(x.r.crossed?' (price is already beyond it)':''):'it has no direction to invalidate')+'.').join('\n')+'\nOnly a candle close of that timeframe counts, not a wick.';
  // the part of a reading a follow-up asked for
  function part(d,f){
    const c=d.combined;
    if(f.show==='wrong')return wrong(d);
    if(f.show==='agree')return agreement(c,d.fmt);
    if(f.show==='watch')return wrong(d)+'\n\nSetup:\n'+setupText(c,d.fmt,d.ref);
    if(f.show==='setup'){const only=a=>a.filter(x=>x.side===f.side);
      return (f.side?'Only the '+(f.side==='demand'?'long':'short')+' side. ':'')+'Setup:\n'+setupText(f.side?{...c,setups:only(c.setups),near:only(c.near)}:c,d.fmt,d.ref);}
    const x=d.reads.find(x=>x.f===f.frame);return block(x.f,x.r,d.fmt,d.ref);
  }
  function answer(env,ask,f){
    const P=planner(),before=f?.before;
    return {run:async()=>{try{
      const out=await read(env,ask);
      if(!out.ok)return f?{ok:false,text:(f.market||'').toUpperCase()+': '+out.text}:out;
      const d=out.data;STATE.set(env,{data:d,at:env.now()});
      if(f?.show==='draw'){STATE.delete(env);return await P.propose(env,spec(d));}
      if(f?.show||f?.frame)return {ok:true,text:head(d)+':\n'+part(d,f)};
      let lead=(ask.order?'I don’t tell you to buy or sell. Here is what the candles show.\n\n':'')+(ask.monthly?'I don’t read monthly candles here; the highest one read is Weekly.\n\n':'');
      if(before&&before.market===d.market){const moved=d.reads.flatMap(x=>{const was=before.reads.find(y=>y.f===x.f);return was&&was.r.way!==x.r.way?[LABEL[x.f]+' was '+way(was.r.way)+', now '+way(x.r.way)]:[];});
        lead+=d.market.toUpperCase()+' since '+stamp(before.ref)+' UTC: '+(moved.join('; ')||'no direction changed')+'.\n\n';}
      if(!ask.draw)return {ok:true,text:lead+out.text};
      STATE.delete(env);const plan=await P.propose(env,spec(d));
      return {ok:plan.ok,text:lead+out.text.replace(/ Say “draw it”[^.]*\./,'')+'\n\n'+plan.text};
    }catch{return {ok:false,text:'That reading failed. Nothing was drawn or changed.'};}}};
  }
  const api={intent,frameRead,combine,read,solve,spec,turn,release};
  root.AureumSaturnMtf=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
