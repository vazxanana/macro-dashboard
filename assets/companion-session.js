/* A trading session with the pet (25 Dec 2026, owner: "do it and publish", from "Saturn sits through your trading session with you"). He says how the day
   stands, keeps the limits the person sets, talks a trade through before it is taken, watches the person's own cTrader trades and speaks up. He only talks:
   nothing here places, sizes, changes or closes a trade. The trades come from the member's own linked accounts (api/ctrader-link.js `live`, or the owner's
   `obsidian-v3-all`), read only. A trade opened by a bot carries a label at the broker and is never counted as the person's. Results are said in percent of the
   account, never in money: what he says may be spoken by the voice service. The pure parts are exported for tests/companion-session.test.mjs. */
(function(root){
'use strict';
const node=typeof module==='object'&&module.exports,D=node?require('./pet-desk.js'):root.AureumPetDesk;if(!D)return;
const M=D.markets,DAY=864e5,LIFE=14*36e5,num=s=>+String(s).replace(/,/g,''),WORD={no:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,twelve:12,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,hundred:100,half:.5};
const clean=t=>String(t||'').toLowerCase().replace(/[’]/g,"'").replace(/\b(?:half a|a half) (?=per ?cent)/g,'0.5 ').replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|forty|fifty)\b/g,w=>WORD[w]).replace(/per ?cent/g,'%').replace(/\s+%/g,'%').replace(/[?!]+$|\.$/g,'').replace(/\s+/g,' ').trim();
const keyOf=s=>D.marketIn(String(s||'').toLowerCase()),nameOf=s=>{const k=keyOf(s);return k?M[k][0]:String(s||'a trade');},px=(k,v)=>Number(v).toLocaleString('en-US',{minimumFractionDigits:0,maximumFractionDigits:M[k]?M[k][2]:2});
const pc=v=>(Math.abs(v)<.005?'plus ':v<0?'minus ':'plus ')+Math.abs(v).toFixed(Math.abs(v)<1?2:1).replace(/\.?0+$/,'')+' percent',few=(n,w)=>n+' '+w+(n===1?'':'s');

// ---- what the person says ----
function command(text){
 const q=clean(text).replace(/^(?:ok|okay|hey|please|saturn|hyperion|atassa)[, ]+/,'');
 if(/^(?:start|begin|open|let's start|let's begin)(?: (?:my|a|the|our|today's))? (?:trading )?session$|^(?:let's trade|trade with me|sit with me|watch my trades|stay with me)(?: today)?$/.test(q))return 'start';
 if(/^(?:end|finish|close|stop)(?: (?:my|the|our|today's))? (?:trading )?session$|^(?:i'm|i am|we're) done (?:trading|for (?:today|the day))$|^that's it for today$/.test(q))return 'end';
 if(/^(?:how (?:am i|are we|is (?:my|the) (?:day|session)) (?:doing|going)|how's (?:my|the) (?:day|session)(?: going)?|(?:my )?session(?: so far)?|where do i stand)(?: today| so far)?$/.test(q))return 'how';
 return null;
}
// "three trades, stop at minus 2 percent, half a percent a trade"; null when it holds no limit
function limits(text){
 const q=clean(text),out={};let m;
 if(/^(?:no|none|no limits?|skip|without(?: limits?)?|not today)$/.test(q))return {none:true};
 if(/^(?:the )?same(?: as (?:yesterday|last time|before))?$/.test(q))return {same:true};
 if((m=/\brisk(?:ing)? (?:of )?(\d+(?:\.\d+)?)%|(\d+(?:\.\d+)?)% (?:(?:risk )?(?:a|per|each) trade|risk)/.exec(q))){const v=num(m[1]||m[2]);if(v>0&&v<=10)out.risk=v;}
 const rest=m?q.replace(m[0],' '):q;
 if((m=/(\d+) (?:trades?|positions?)\b/.exec(rest))&&+m[1]>0&&+m[1]<=50)out.trades=+m[1];
 if((m=/(\d+(?:\.\d+)?)%/.exec(rest))&&+m[1]>0&&+m[1]<=50)out.loss=+m[1];
 return Object.keys(out).length?out:null;
}
// a trade the person is about to take. `bare`: in a session "buy gold, stop 5" is enough; elsewhere it has to be said as an intention
function idea(text,bare){
 const q=clean(text).replace(/(\d),(?=\d{3})/g,'$1'),side=/\b(?:buy|buying|long|go long)\b/.test(q)?'buy':/\b(?:sell|selling|short|shorting)\b/.test(q)?'sell':null,market=D.marketIn(q);
 if(!side||!market||/^(?:why|when|should|shall|can i|is it|what|how|argue|alert|tell|remind|talk me out|note|did|do|open|show)\b|\b(?:alert|backtest|headlines?|yesterday|last week|against)\b/.test(q))return null;
 if(!/\b(?:want to|wanna|would like to|i'd like to|going to|gonna|about to|thinking (?:of|about)|looking to|planning to|plan to|ready to|check (?:a|my|this) (?:trade|idea))\b/.test(q)&&!(bare&&/^(?:i(?:'m| am)? )?(?:buy|buying|sell|selling|long|short|going long|going short|go long|go short)\b/.test(q)))return null;
 return {market,side,...marks(q)};
}
const U='(?: ?(pips?|dollars?|points?|%))?';
function marks(q){
 const one=w=>{const m=new RegExp('\\b(?:'+w+')(?: ?loss| ?price)?(?: is| at| of| goes)?(?: at)? ?\\$? ?(\\d+(?:\\.\\d+)?)'+U).exec(q)||new RegExp('\\$? ?(\\d+(?:\\.\\d+)?)(?: |-)?(pips?|dollars?|points?)?(?: |-)(?:'+w+')\\b').exec(q);return m?{v:+m[1],u:(m[2]||'')[0]==='p'&&/^pip/.test(m[2])?'pip':m[2]||''}:null;};
 const out={},s=one('stop|sl'),t=one('target|tp|take profit|aim(?:ing)? for'),e=one('entry|enter|entering');if(s)out.stop=s;if(t)out.target=t;if(e&&e.v)out.entry=e.v;return out;
}
// a stop or target as it was said -> a price. A number near the price is one; on a currency pair a bare number is pips; else it is a distance
function level(k,x,at,dir){
 if(!x||!(x.v>0)||!(at>0)||x.u==='%')return null;
 if(!x.u&&Math.abs(x.v-at)/at<.2)return x.v;
 const fx=M[k][5]===100000,far=x.u==='pip'||(!x.u&&fx)?x.v*(M[k][3]||1):x.v;return far<at*.5?at+dir*far:null;
}

// ---- the person's trades: what changed since the last look, as sentences to say ----
function fresh(now,plan={}){return {on:true,at:now,plan,acc:{},open:{},closed:[],n:0,told:{},first:true};}
const own=S=>Object.values(S.open).filter(p=>p.mine).concat(S.closed.filter(p=>p.mine));
// the day in percent of the accounts traded, the worst kind of money first: live and demo, and two currencies, are never added together
function score(S){
 const G={};for(const p of [...Object.values(S.open),...S.closed]){if(!p.mine&&!p.closedAt&&p.base==null)continue;const a=S.acc[p.acc];if(!a||!(a.bal>0))continue;const g=G[(a.live?'live ':'demo ')+a.ccy]=G[(a.live?'live ':'demo ')+a.ccy]||{net:0,acc:new Set(),live:a.live};g.net+=p.net!=null?p.net:p.pnl!=null?p.pnl-(p.base||0)+(p.part||0):0;g.acc.add(p.acc);}
 const L=Object.values(G).map(g=>({live:g.live,pct:g.net/[...g.acc].reduce((s,x)=>s+S.acc[x].bal,0)*100})).sort((a,b)=>a.pct-b.pct);return L[0]||null;
}
function watch(S,accounts,now,onOverLimit,onReentry){
 const out=[],tell=(id,t)=>{if(S.told[id])return;S.told[id]=now;out.push(t);},cap=S.plan.trades,seen=new Set();
 for(const a of accounts||[]){
  if(!a||a.error||!Array.isArray(a.positions))continue;const A=String(a.id??a.key),known=S.acc[A];seen.add(A);
  if(!known){if(!(a.balance>0))continue;S.acc[A]={bal:a.balance,now:a.balance,live:a.live??a.kind==='live',ccy:a.currency||''};}else if(a.balance>0)known.now=a.balance;
  const here=new Set();
  for(const p of a.positions){
   if(p.bot)continue;const id=A+'|'+(p.id??p.ref);here.add(id);let o=S.open[id];
   if(!o){const mine=!!known||Date.parse(p.openedAt)>=S.at-2000;o=S.open[id]={acc:A,id:p.id??null,symbol:p.symbol,side:p.side,openedAt:p.openedAt||new Date(now).toISOString(),seen:now,mine,base:mine?0:null};if(mine){
     o.no=++S.n;
     if(cap&&o.no>cap&&o.id!=null&&Date.parse(p.openedAt)>=S.at&&Date.parse(p.openedAt)<=now)
       onOverLimit?.(o.no,cap);
    }}
   delete o.gone;o.symbol=p.symbol||o.symbol;o.entry=p.entry;o.sl=p.sl;o.tp=p.tp;
   if(p.units>0&&o.units>p.units*1.0001&&o.pnl!=null){const cut=o.pnl*(1-p.units/o.units);o.part=(o.part||0)+cut;if(o.base)o.base*=p.units/o.units;}
   if(p.units>0)o.units=p.units;if(p.pnl!=null){if(o.base==null)o.base=p.pnl;o.pnl=p.pnl;}if(p.atStop!=null){o.atStop=p.atStop;if(o.risk==null&&p.atStop<0)o.risk=-p.atStop;}
   const n=nameOf(o.symbol),dir=o.side==='sell'?-1:1;
   // a new trade: said once its figures are in (the broker needs a second or two)
   if(o.mine&&!o.said&&now-o.seen>=3000){
    o.said=true;const L=[(o.side==='sell'?'You sold ':'You bought ')+n+'.'],lost=S.closed.filter(x=>x.net<0).pop(),soon=lost&&Date.parse(o.openedAt)-lost.closedAt<10*6e4;
    if(cap&&o.no>cap)L.push('That is trade '+o.no+'. You said '+cap+' at most today.');else if(cap)L.push('Trade '+o.no+' of '+cap+'.');
    if(S.told.loss)L.push('You are past your loss limit for today.');
    if(onReentry){
      const opened=Date.parse(p.openedAt);
      const prior=S.closed.filter(x=>x.mine&&x.acc===A&&x.id!=null&&x.closedAt<=opened).pop();
      if(o.id!=null&&opened>=S.at&&opened<=now&&now-opened<10*6e4&&prior&&prior.net<0&&opened-prior.closedAt<10*6e4){
        const prompt=onReentry();if(prompt)L.push(prompt);
      }
    }else if(soon&&lost.risk&&o.risk>lost.risk*1.3)L.push('It is bigger than the one you just lost. That is how a bad day grows.');else if(soon)L.push('It came right after a loss. Is this your plan, or winning it back?');
    if(o.sl==null)L.push('It has no stop. Set one now.');else if(o.risk&&S.acc[A]){const r=o.risk/S.acc[A].bal*100;L.push('It risks '+pc(r).slice(5)+'.'+(S.plan.risk&&r>S.plan.risk*1.25?' You said '+pc(S.plan.risk).slice(5)+' a trade.':''));}
    out.push(L.join(' '));
   }
   if(o.said&&o.sl==null&&now-o.seen>150000)tell('bare'+id,n+' still has no stop. The loss has no limit until you set one.');
   if(p.price>0&&o.entry>0){
    const far=(to)=>to>0&&(to-o.entry)?(p.price-o.entry)/(to-o.entry):null,s=(o.sl-o.entry)*dir<0?far(o.sl):null,t=(o.tp-o.entry)*dir>0?far(o.tp):null;
    if(s!=null&&s>=.8)tell('sl'+id,n+' is close to your stop. Leave the stop where it is.');else if(s!=null&&s<.4)delete S.told['sl'+id];
    if(t!=null&&t>=.85)tell('tp'+id,n+' is close to your target.');
   }
  }
  // closed: gone from a full answer of its account, and still gone two seconds later
  for(const [id,o] of Object.entries(S.open)){
   if(o.acc!==A||here.has(id))continue;if(!o.gone){o.gone=now;continue;}if(now-o.gone<2000)continue;
   delete S.open[id];const net=o.pnl!=null?o.pnl-(o.base||0)+(o.part||0):null,c={...o,closedAt:now,net,pct:net!=null&&S.acc[A]?net/S.acc[A].bal*100:null};S.closed.push(c);
   const s=score(S);out.push(nameOf(o.symbol)+' is closed'+(c.pct!=null?', about '+pc(c.pct):'')+'.'+(S.closed.length>1&&s?' Your day is about '+pc(s.pct)+'.':'')+(cap&&S.n>=cap&&!Object.values(S.open).some(x=>x.mine)?' That was your last trade of the '+cap+' you allowed yourself.':''));
  }
 }
 const s=S.plan.loss&&score(S);
 if(s){if(s.pct<=-S.plan.loss)tell('loss','You are at '+pc(s.pct)+' today. That is the limit you set. You are done: close the charts.');else if(s.pct<=-.75*S.plan.loss)tell('near','Careful: you are at '+pc(s.pct)+', and your limit is '+pc(-S.plan.loss)+'.');}
 S.first=false;return out;
}
// a release ten minutes away, for the dollar, everybody, or a currency the person holds
function news(S,events,now){
 const held=Object.values(S.open).map(p=>keyOf(p.symbol)).filter(Boolean),cur=new Set(['USD','ALL',...held.flatMap(k=>M[k][5]===100000?[k.slice(0,3).toUpperCase(),k.slice(3).toUpperCase()]:[])]);
 const E=(Array.isArray(events)?events:[]).filter(e=>{const left=Date.parse(e&&e.at)-now;return left>0&&left<=10.5*6e4&&cur.has(String(e.key).split('|')[0])&&!S.told['n'+e.key+e.at];});if(!E.length)return [];
 E.forEach(e=>{S.told['n'+e.key+e.at]=now;});const names=[...new Set(held)].map(k=>M[k][0]);
 return [String(E[0].key).split('|').join(' ').replace(/^ALL /,'')+(E.length>1?' and '+few(E.length-1,'other release'):'')+' in '+Math.max(1,Math.round((Date.parse(E[0].at)-now)/6e4))+' minutes.'+(names.length?' You hold '+names.slice(0,2).join(' and ')+': decide now, keep it with its stop or take it off.':' Spreads widen, so wait for it.')];
}
// yesterday's high and low of the markets in play: said the first time price gets there
function levels(S,k,yday,price){
 const out=[];if(!yday||!(price>0))return out;S.side=S.side||{};
 for(const [w,v] of [['high',yday.high],['low',yday.low]]){const id=k+w,over=price>=v,was=S.side[id];S.side[id]=over;if(was!=null&&was!==over&&!S.told['l'+id]){S.told['l'+id]=1;out.push(M[k][0]+' is at yesterday’s '+w+', '+px(k,v)+'.');}}
 return out;
}
function said(plan){const L=[];if(plan.trades)L.push('at most '+few(plan.trades,'trade'));if(plan.loss)L.push('stop at '+pc(-plan.loss));if(plan.risk)L.push(pc(plan.risk).slice(5)+' a trade');return L.join(', ');}
function sum(S){
 const T=S.closed.filter(p=>p.mine),W=T.filter(p=>p.net>0).length,s=score(S),still=Object.values(S.open).filter(p=>p.mine).length,L=[];
 L.push(S.n?few(S.n,'trade')+' today'+(T.length?': '+W+' won, '+T.filter(p=>p.net<0).length+' lost':'')+(s?', about '+pc(s.pct):'')+'.':'You took no trade. Staying out is a decision too.');
 if(still)L.push(few(still,'trade')+' still open: check the stop before you go.');
 if(S.plan.trades&&S.n)L.push(S.n<=S.plan.trades?'You kept to your '+few(S.plan.trades,'trade')+'.':'You went '+(S.n-S.plan.trades)+' over your '+few(S.plan.trades,'trade')+'.');
 if(S.plan.loss&&S.n)L.push(S.told.loss?'You reached your loss limit.':'You stayed inside your loss limit.');
 return L.join(' ');
}
// the talk before a trade. `d`: {price, size (text or ''), against [..]}
function check(t,S,d){
 const k=t.market,dir=t.side==='sell'?-1:1,at=t.entry||d.price,stop=level(k,t.stop,at,-dir),target=level(k,t.target,at,dir),n=M[k][0],L=[];
 if(!(at>0))return {text:'I can’t read the price of '+n+' just now. Try again in a moment.'};
 if(S&&S.on){if(S.told.loss)L.push('First: you are past your loss limit for today. The answer is no trade.');else if(S.plan.trades&&S.n>=S.plan.trades)L.push('First: you already took '+S.n+' of your '+few(S.plan.trades,'trade')+'. The answer is no trade.');}
 if(!t.stop||!(stop>0))return {ask:'stop',text:L.concat((t.side==='sell'?'Selling ':'Buying ')+n+' around '+px(k,at)+'. Where is your stop?').join(' ')};
 if((at-stop)*dir<=0)return {ask:'stop',text:'A stop at '+px(k,stop)+' is on the winning side of a '+t.side+' at '+px(k,at)+'. Where is your stop?'};
 const r=Math.abs(at-stop),w=target?(target-at)*dir:0;
 L.push((t.side==='sell'?'Selling ':'Buying ')+n+' at '+px(k,at)+', stop '+px(k,stop)+(w>0?', target '+px(k,target)+'. You aim to win '+(w/r).toFixed(1).replace(/\.0$/,'')+' times what you risk'+(w<r?', which is too little.':'.'):'. You gave no target.'));
 if(d.size)L.push(d.size);
 if(d.against.length)L.push('Against it: '+d.against.slice(0,2).join(' '));else L.push('I found nothing against it in the trend, the levels or the calendar. That is not a reason to take it.');
 if(S&&S.on&&S.plan.trades&&S.n<S.plan.trades)L.push('It would be trade '+(S.n+1)+' of '+S.plan.trades+'.');
 L.push('It is your call.');return {text:L.join('\n'),stop,at};
}
const MOODS=['calm','confident','patient','unsure','fearful','greedy','rushed','revenge','bored','tired'],FEEL={scared:'fearful',afraid:'fearful',nervous:'fearful',relaxed:'calm',good:'calm',fine:'calm',hurried:'rushed',impatient:'rushed',angry:'revenge',exhausted:'tired',sure:'confident'};
const mood=t=>{const q=clean(t).split(/[^a-z]+/);return MOODS.find(m=>q.includes(m))||FEEL[q.find(w=>FEEL[w])]||null;};
const pure={command,limits,idea,marks,level,fresh,watch,score,news,levels,sum,check,mood,said};
if(node){module.exports=pure;return;}

/* H: {u, own, say(text), candles, price, events, memory(), talking(), change()} */
function mount(H){
 const KEY='aureum.pet.session.v1:'+H.u,LAST=KEY+':last',CT='ms-ct-sess-'+H.u;
 const get=k=>{try{return JSON.parse(localStorage.getItem(k)||'null');}catch{return null;}},put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v));}catch{}};
 const load=()=>{const s=get(KEY);return s&&s.on&&s.plan&&s.open&&Date.now()-s.at<LIFE?s:null;},linked=()=>{try{return localStorage.getItem(CT);}catch{return null;}};
 let ask=null,ctl=null,lead=false,gone=false,every=0,held=null,looked=0,reach='',recent=null,hint=false,beat=0,full='';   // ask: what the last sentence of his waits for
 const say=L=>L.forEach(t=>H.say(t));
 function take(list){const S=load();if(!S)return;const now=Date.now();if(now-looked<1000)return;looked=now;const L=watch(S,list,now,H.onOverLimit,H.onReentry);put(KEY,S);H.change();say(L);}
 // the live figures: the stream ends by itself after some minutes and is opened again; a failure waits longer each time
 async function feed(){
  let wait=1500;
  clearInterval(beat);beat=setInterval(()=>{if(recent)take(recent);},1500);   // a quiet market sends nothing: a new or a closed trade is still finished
  while(lead&&load()&&!gone){
   let got=false;ctl=new AbortController();const ways=[linked()&&{action:'live',session:linked()},H.own&&{action:'obsidian-v3-all'}].filter(Boolean);if(!ways.length){reach='none';H.change();return;}
   for(const body of ways)try{
    const r=await fetch('/api/ctrader-link',{method:'POST',credentials:'same-origin',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal});
    if(!r.ok||!/event-stream/.test(r.headers.get('content-type')||'')){reach=r.ok?'none':'lost';continue;}
    const rd=r.body.getReader(),dec=new TextDecoder();let text='';
    for(;;){const x=await rd.read();if(x.done)break;text+=dec.decode(x.value,{stream:true}).replace(/\r/g,'');const parts=text.split('\n\n');text=parts.pop();for(const p of parts){const m=/^data: (\{.*)$/m.exec(p);if(!m)continue;let j=null;try{j=JSON.parse(m[1]);}catch{}if(j&&Array.isArray(j.accounts)){got=true;reach='on';recent=j.accounts;take(recent);}}}
    break;
   }catch{if(!lead||gone)return;reach=got?reach:'lost';}
   recent=null;H.change();wait=got?1000:Math.min(60000,wait*2);await new Promise(ok=>setTimeout(ok,wait));
  }
 }
 async function round(){   // every half minute: the calendar and the levels
  if(!lead||!load())return;const ks=[...new Set(['xau',...Object.values(load().open).map(p=>keyOf(p.symbol)).filter(Boolean)])].slice(0,4),[ev,...px]=await Promise.all([H.events(),...ks.map(k=>H.price(k))]),S=load();if(!S||!lead)return;
  const L=news(S,ev,Date.now()),day=new Date().toISOString().slice(0,10);S.yday=S.yday&&S.yday.day===day?S.yday:{day};
  for(let i=0;i<ks.length;i++){const k=ks[i];if(!S.yday[k]){const b=await H.candles(k,'1d',4);const old=(b||[]).filter(x=>x.time*1000<Date.now()-864e5);if(old.length){const z=old[old.length-1];S.yday[k]={high:z.high,low:z.low};}}L.push(...levels(S,k,S.yday[k],px[i]));}
  const N=load();if(!N)return;N.yday=S.yday;N.side=S.side;for(const x in S.told)N.told[x]=N.told[x]||S.told[x];put(KEY,N);say(L);
 }
 // one tab watches, so nothing is said twice; the tab with the talk takes over
 function watchOn(take2){
  if(!load()||gone||lead)return;const run=()=>{lead=true;feed();round();clearInterval(every);every=setInterval(round,30000);return new Promise(ok=>{held=ok;});};
  if(!navigator.locks){run();return;}navigator.locks.request('aureum-pet-session:'+H.u,take2?{steal:true}:{},()=>{if(!load()||gone)return;return run();}).catch(()=>{drop();if(!gone&&load())setTimeout(()=>watchOn(),2000);});
 }
 function drop(){lead=false;recent=null;clearInterval(beat);ctl?.abort();clearInterval(every);held?.();held=null;}
 async function begin(){
  const S=fresh(Date.now(),{});put(KEY,S);ask={kind:'limits'};reach='';watchOn(true);H.change();
  const D2=root.AureumPetDesk,[b,ev,p]=await Promise.all([H.candles('xau','1d',5),H.events(),H.price('xau')]),old=(b||[]).filter(x=>x.time*1000<Date.now()-864e5).pop(),L=['Your session is on.'];
  if(p>0)L.push('Gold is at '+px('xau',p)+'.'+(old?' Yesterday it went between '+px('xau',old.low)+' and '+px('xau',old.high)+'.':''));
  const day=(ev||[]).filter(e=>{const t=Date.parse(e&&e.at);return t>Date.now()&&t<Date.now()+12*36e5&&/^(?:USD|ALL)\|/.test(e.key);}).sort((x,y)=>Date.parse(x.at)-Date.parse(y.at));
  L.push(day.length?'Next dollar news: '+String(day[0].key).split('|').join(' ').replace(/^ALL /,'')+' at '+new Date(day[0].at).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'})+(day.length>1?', and '+(day.length-1)+' more after it.':'.'):'I see no dollar news in the next twelve hours.');
  if(!linked()&&!H.own)L.push('I can’t see your trades: link cTrader in your Journal first. The news, the levels and your ideas I can follow.');
  L.push('How many trades at most today, and how much may you lose? For example: three trades, stop at two percent.');return L.join('\n');
 }
 async function keep(S,words){   // the feeling goes into the journal, on each of the day's own closed trades; what is written there already stays
  const T=S.closed.filter(p=>p.mine&&p.symbol);if(!T.length)return 0;let E=[];try{const r=await fetch('/api/trade-journal',{credentials:'same-origin',cache:'no-store'});if(!r.ok)return -1;E=(await r.json()).entries||[];}catch{return -1;}
  let n=0;const m=mood(words),line='Session: '+words.slice(0,600);
  for(const p of T.slice(0,20)){const a=S.acc[p.acc]||{},key=p.id&&/^\d+$/.test(p.id)&&/^\d+$/.test(p.acc)?p.acc+':'+p.id:null,was=key&&E.find(e=>e.key===key);
   const facts={src:key?'ct':'manual',...(key?{key}:{}),symbol:p.symbol,side:p.side,entry:p.entry,stop:p.sl,net:p.net,ccy:a.ccy,live:!!a.live,openedAt:p.openedAt,closedAt:new Date(p.closedAt).toISOString()},save=was?{...was,mood:was.mood||m,notes:(was.notes?was.notes+'\n':'')+line}:{...facts,mood:m,notes:line+(key?'':'\nThe result is read from the last price before it closed.')};
   try{const r=await fetch('/api/trade-journal',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({save})});if(r.ok)n++;}catch{}}
  return n||-1;
 }
 async function talk(t){
  const S=load(),price=await H.price(t.market),dir=t.side==='sell'?-1:1,at=t.entry||price,stop=level(t.market,t.stop,at,-dir),target=level(t.market,t.target,at,dir);let size='',against=[];
  if(at>0&&stop>0&&(at-stop)*dir>0){
   const mem=H.memory(),A=S?Object.values(S.acc).sort((a,b)=>b.live-a.live||b.now-a.now)[0]:null,account=A?A.now:mem.account,pct=S&&S.plan.risk||mem.pct||1,D2=root.AureumPetDesk;
   const got=await Promise.all([account&&(!A||A.ccy==='USD')?D2.answer({intent:'size',market:t.market,pct,account,move:Math.abs(at-stop)}).catch(()=>null):null,D2.against({market:t.market,side:t.side,entry:at,stop,target:target||0}).catch(()=>[])]);
   const lots=/([\d.,]+) (?:standard )?lots?\b/.exec(got[0]||'');size=/even 0\.01/.test(got[0]||'')?'Even the smallest size risks more than '+pc(pct).slice(5)+' of your account.':lots?'For '+pc(pct).slice(5)+' of your '+(A?(A.live?'live':'demo')+' account':'account')+' that is '+lots[1]+' lots.':account?'':'Tell me your account size and I work out the lots.';against=got[1]||[];
  }
  const r=check(t,S,{price,size,against});full=r.text;ask=r.ask?{kind:'stop',t}:null;return r.text;
 }
 // everything the person says comes past here first; null = not about the session
 async function answer(q){
  const c=command(q),S=load(),w=ask;
  if(c==='start'){if(S)return 'Your session is already on. '+sum(S);return begin();}
  if(c==='end'){if(!S)return 'No session is on. Say “start my session” to begin one.';const T=S.closed.some(p=>p.mine);put(LAST,{plan:S.plan});put(KEY,null);drop();H.change();ask=T?{kind:'feel',S}:null;return sum(S)+(T?' How did it feel? A few words, and I put them in your journal.':'');}
  if(c==='how')return S?sum(S)+(S.plan.trades||S.plan.loss?' Your limits: '+said(S.plan)+'.':''):null;
  hint=false;
  if(w&&w.kind==='feel'&&(/\?\s*$/.test(q)||/^(?:what|how|when|where|why|show|open|start|set|add|alert|remind|tell)\b/i.test(q.trim())))ask=null;
  else if(w&&w.kind==='feel'){ask=null;if(/^(?:no|skip|nothing|never ?mind|no thanks?)\b/i.test(q.trim()))return 'Okay. Rest well.';const n=await keep(w.S,q.trim());return n>0?'It is in your journal, on '+few(n,'trade')+'. Rest well.':'I couldn’t save that to your journal just now.';}
  if(w&&w.kind==='stop'){
   const x=marks(clean(/\b(?:stop|sl)\b/i.test(q)?q:'stop '+q).replace(/(\d),(?=\d{3})/g,'$1'));if(/^(?:no|none|no stop|i don'?t (?:have|use) (?:one|a stop))\b/i.test(q.trim())){ask=null;return 'Then I would leave it. A trade without a stop has no limit to what it can lose.';}
   if(x.stop&&q.split(' ').length<=12){ask=null;return talk({...w.t,...x});}ask=null;
  }
  const L=S&&(w&&w.kind==='limits'||/\b(?:my |the )?limits?\b|^(?:at most|max(?:imum)?) /i.test(q))&&!/\?$/.test(q.trim())&&!D.marketIn(clean(q))?limits(q):null;
  if(L){
   ask=null;if(L.none)return 'No limits, then. Say “my limit is three trades” if you change your mind.';let plan=L;if(L.same){plan=(get(LAST)||{}).plan;if(!plan||!said(plan)){ask={kind:'limits'};return 'I have no limits from last time. How many trades, and how much may you lose?';}}
   S.plan={...S.plan,...plan};delete S.told.loss;delete S.told.near;put(KEY,S);H.change();hint=true;return 'Okay: '+said(S.plan)+'. Before you enter, tell me: “I want to buy gold, stop five dollars”.';
  }
  const t=idea(q,!!S);if(t)return talk(t);
  return null;
 }
 const onStore=e=>{if(e.key!==KEY)return;H.change();if(!load())drop();else if(!lead)watchOn();};addEventListener('storage',onStore);
 if(get(KEY)&&!load())put(KEY,null);watchOn();
 return {answer,on:()=>!!load(),waiting:()=>!!ask||hint,whole:t=>!!full&&t===full,   // whole: a trade check is spoken to its end, the reasons against it come last
  lead:()=>watchOn(true),line(){const S=load();if(!S)return '';const s=score(S);return (S.plan.trades?S.n+' of '+few(S.plan.trades,'trade'):few(S.n,'trade'))+(s?' · '+(s.pct<0?'−':'+')+Math.abs(s.pct).toFixed(2)+'%':'')+(reach==='none'?' · cTrader not linked':reach==='lost'?' · reconnecting':'');},dispose(){gone=true;drop();removeEventListener('storage',onStore);}};
}
root.AureumCompanionSession={mount,...pure};
})(typeof window!=='undefined'?window:globalThis);
