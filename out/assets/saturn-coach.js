/* What the companion keeps about a person: goals, habits and recurring mistakes, one list per account, on this device only.
   Nothing observed or guessed is kept before the person says yes; the person can see, correct, pause and forget all of it.
   It speaks up at most once a day, only about a kept line that fits what is on the screen now, says why, and can be switched
   off. A bot's trade is never the person's (assets/companion-session.js already leaves them out of the session). It only
   talks: nothing here places or changes an order, and nothing is sent anywhere. */
(function(root){
'use strict';
const DAY=864e5,WAIT=12e4,RECENT=6e5,MAX=20;
const TAGS={
 stop:/\bstop(?:s| ?loss| losses)?\b(?! (?:trading|chasing|revenge|over|taking|entering|buying|selling|looking|being))|\bsl\b/,
 chase:/\bchas(?:e|es|ed|ing)\b|\bfomo\b|\bjump(?:s|ed|ing)? in\b|\blate entr/,
 revenge:/\brevenge\b|\bwin(?:ning)? (?:it|my money) back\b|\bafter (?:a |i )?(?:loss|lose|losing)\b|\btilt/,
 overtrade:/\bover[- ]?trad|\btoo (?:many|much) trad|\btrade limit\b|\btoo often\b/,
 early:/\b(?:clos|exit|cut|tak)\w* (?:(?:my )?(?:winners?|profits?|trades?) )?(?:too )?early\b|\bcut\w* (?:my )?(?:winners?|profits?) short\b/,
 losers:/\b(?:add(?:s|ed|ing)? to (?:my )?los\w*|averag\w* down|hold\w* (?:my )?losers)\b/,
 size:/\boversiz|\btoo (?:big|much size|large)\b|\bposition size\b|\blot size\b|\brisk(?:ing)? too\b/,
 news:/\bnews\b|\bnfp\b|\bcpi\b|\bfomc\b|\brelease/,
 patience:/\bpatien|\bwait(?:ing)?\b|\bconfirmation\b|\brush/,
 plan:/\b(?:my|the) (?:trading )?plan\b|\bwithout a (?:plan|setup)\b|\bno setup\b/,
 journal:/\bjournal/
};
const MARKETS={xau:/\bgold\b|\bxau(?:usd)?\b/,nas100:/\bnasdaq\b|\bnas ?100\b|\bnq\b/,eurusd:/\beur ?\/? ?usd\b/,gbpusd:/\bgbp ?\/? ?usd\b|\bcable\b/,usdjpy:/\busd ?\/? ?jpy\b/,btcusd:/\bbitcoin\b|\bbtc\b/};
const tagsOf=t=>Object.keys(TAGS).filter(k=>TAGS[k].test(t));
const marketOf=t=>Object.keys(MARKETS).find(k=>MARKETS[k].test(t))||null;
const STOP=new Set('i a an the to of my me is are am and or in on at it that this do does did doing done keep keeps always often usually tend again today too with when after before for be being get getting stop start trade trades trading not no really very just about one some more'.split(' '));
const stem=w=>w.replace(/(?:ing|ed|es|s)$/,'').replace(/(.)\1$/,'$1').replace(/e$/,'');
const words=t=>new Set((t.toLowerCase().match(/[a-z0-9]+/g)||[]).filter(w=>w.length>1&&!STOP.has(w)).map(stem));
const clean=t=>String(t||'').replace(/[’]/g,"'").replace(/\s+/g,' ').trim().replace(/^(?:(?:ok(?:ay)?|hey|hi|please|saturn|hyperion|atassa)\b[,:]? *)+/i,'').replace(/[.!?]+$/,'').trim();
const fit=s=>typeof s==='string'&&s.length>1&&s.length<=160&&!/[\x00-\x1f<>]/.test(s);
const YES=/^(?:(?:yes|yeah|yep|yup|sure|ok|okay|absolutely|definitely|correct)(?:,? (?:yes|please|do|sure|thanks|go ahead|do it|do that|that'?s (?:right|correct|fine)|(?:remember|save|keep|count) (?:it|that|this)))*(?: please)?|(?:please )?(?:confirm|do it|do that|please do|go ahead|that'?s (?:right|correct)|(?:remember|save|keep|count) (?:it|that|this))(?: please)?)$/;
const NO=/^(?:(?:no|nah|nope)(?:,? (?:thanks?|thank you))?|(?:(?:no|nah|nope),? )?(?:leave it|skip it|forget it|don'?t(?: (?:remember|save|keep|count|store) (?:it|that|this))?|do not (?:remember|save|keep|store) (?:it|that|this)|(?:i'?d )?rather not)|not now|cancel|never ?mind)$/;
// words that take back what was just saved
const TAKEBACK=/^(?:(?:no,? )?(?:(?:please )?(?:remove|delete|scrap|drop|forget|erase) (?:that|it)|scratch that|take (?:that|it) back)|undo(?: that| it)?)$/;
const ACK=/^(?:yes|yeah|yep|ok|okay|cool|great|good|nice|thanks|thank you|got it)$/;
const GOAL_FIX=/^(?:no,? )?(?:(?:actually,? )?i meant(?: to)?|(?:change|rename|update) (?:that|this) goal to)[,:]? (.+)$/i;
const AMEND=/^(?:no,? )?(?:actually,? )?(?:make|change) (?:that|it) (?:to )?((?:\d+(?:\.\d+)?%?|one|two|three|four|five|six|ten)(?: (?:trades?|percent|%))?(?: (?:a|per) (?:day|week|session|trade))?)(?: instead)?$/i;
const NUMBER=/\b(?:\d+(?:\.\d+)?%?|one|two|three|four|five|six|ten)(?![\w.])/i;
function amend(old,v){
 if(!NUMBER.test(old))return null;
 const full=new RegExp(NUMBER.source+'(?: trades?)?(?: (?:a|per) (?:day|week|session|trade))?','i');
 return / /.test(v)?old.replace(full,v):old.replace(NUMBER,v);
}
// a plain "remember that …" about the person's own trading, not about how the screen looks
const TRADING=/\b(?:trad(?:e|es|ed|ing)|risk(?:ing)?|session|entr(?:y|ies)|winners?|losers?|setups?|leverage|scalp\w*)\b/i;
const SCREEN=/\b(?:chart|mode|theme|layout|indicators?|ema|rsi|macd|time ?frame|drawing|alert|dark|light|colou?r|watchlist)\b|\b(?:at|is) \d{3,}/i;
const JOKE=/\b(?:lol|haha|lmao|just kidding|joking|jk)\b/;
const NAME={goal:'goal',habit:'habit',mistake:'recurring mistake'};
// how often the coach may speak up by itself, in days between two messages
const EVERY={1:'once a day',3:'once every 3 days',7:'once a week'};
// words that name something on the screen, never a kept line
const THINGS=/\b(?:alerts?|drawings?|charts?|indicators?|layouts?|watchlist|rsi|ema|macd|lines?|zones?|levels?|orders?|positions?|notes?|files?|documents?|library|entry|entries at|screenshot|filter|theme)\b/;
const VAGUE=/^(?:the |my |a )?(?:stop(?: loss)?|sl|news|releases?|plan|journal|position size|lot size|risk|wait)$/;
// things worth doing: hard to do is the opposite of doing them
const HARD=/^(?:waiting|following|sticking|keeping|holding|journal\w*|using|setting|letting|being|taking profits?|cutting (?:my )?losses|stopping)\b/i;
const ORDINAL={first:0,second:1,third:2,fourth:3,fifth:4,last:-1};
// a statement about somebody else's trades, or the machine's, is never kept as the person's own
const OTHERS=/\b(?:the |my )?(?:bot|bots|council|obsidian|copier|algo|strategy|system)\b.{0,30}\b(?:did|keeps?|always|chas|mov|trad|clos|open|lost)|\b(?:he|she|they|my (?:friend|brother|sister|mate)) (?:keeps?|always|did|does|tends?|often)\b/;

function create({u,store,now=()=>Date.now(),other,forgetOther}){
 const KEY='aureum.saturn.coach.v1:'+u;
 let pending=null,last=null,shown=null,undo=null,count=0,listed=0,justSaved=null;
 // A bare correction only belongs to the immediately preceding goal save.
 // A referenced line from an older reminder is not sufficient evidence.
 const rememberSave=i=>{justSaved=i.kind==='goal'?{id:i.id,snapshot:JSON.stringify(i),at:now(),n:count}:null;};
 const day=()=>{const d=new Date(now());return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY);};
 const when=n=>new Date(n*DAY).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
 const blank=()=>({items:[],paused:false,quiet:false,length:'normal',tone:'plain',every:1,focus:0,next:1,told:0,declined:{}});
 // Consult the current account again after async work and on each tab.
 // A failed read cannot establish permission for an unsolicited message.
 function isPaused(){
  try{
   const raw=store().getItem(KEY);
   if(raw==null)return false;
   const saved=JSON.parse(raw);
   return !Array.isArray(saved?.items)||(saved.paused!==undefined&&saved.paused!==false);
  }catch{return true;}
 }
 function load(){
  const s=blank();
  try{const r=JSON.parse(store().getItem(KEY));if(r&&Array.isArray(r.items)){Object.assign(s,r);
   s.items=r.items.filter(i=>i&&NAME[i.kind]&&fit(i.text)&&Number.isInteger(i.id)).map(i=>({...i,days:(i.days||[]).filter(Number.isInteger),kept:(i.kept||[]).filter(Number.isInteger),works:fit(i.works)?i.works:''}));
   s.declined=r.declined&&typeof r.declined==='object'?r.declined:{};
   s.every=EVERY[r.every]?Number(r.every):1;s.focus=s.items.some(i=>i.id===r.focus)?r.focus:0;}}catch{}
  return s;
 }
 function save(s){try{store().setItem(KEY,JSON.stringify(s));return true;}catch{return false;}}
 const say=text=>({private:true,text});
 const failed=()=>say('I couldn’t save that on this device. Nothing changed.');
 const point=i=>{if(i)last={id:i.id,at:now()};return i;};
 const referred=s=>last&&now()-last.at<RECENT?s.items.find(i=>i.id===last.id):null;
 const line=(s,i,n)=>{const seen=i.days.filter(d=>d>day()-30).length,held=i.kept.filter(d=>d>day()-30).length;
  return n+'. '+NAME[i.kind]+' • “'+i.text+'” • you told me on '+when(i.at)+(seen?' • logged on '+seen+(seen===1?' day':' days')+' in 30':'')+(held?' • held on '+held+(held===1?' day':' days'):'')+(i.works?' • what helps: '+i.works:'')+(i.muted?' • no reminders':'');};
 const style=s=>(s.length==='short'?'short':'full')+(s.tone==='plain'?'':' and '+s.tone)+'; reminders '+(s.quiet?'off':'at most '+EVERY[s.every])+'; focus '+(s.items.find(i=>i.id===s.focus)?'on “'+s.items.find(i=>i.id===s.focus).text+'”':'none');
 const changed=s=>s.length!=='normal'||s.tone!=='plain'||s.every!==1||s.focus||s.quiet;
 const listing=(s,kind)=>{listed=now();const rows=s.items.map((i,n)=>[i,n+1]).filter(([i])=>!kind||i.kind===kind);return rows.map(([i,n])=>line(s,i,n)).join('\n');};
 function best(s,text){
  const t=tagsOf(text),w=words(text);
  const rows=s.items.map(i=>{const it=tagsOf(i.text),iw=words(i.text);return {i,score:t.filter(x=>it.includes(x)).length*3+[...w].filter(x=>iw.has(x)).length};}).filter(r=>r.score>0).sort((a,b)=>b.score-a.score);
  return rows.length&&rows[0].score!==rows[1]?.score?[rows[0].i]:rows.map(r=>r.i);
 }
 function keep(s,kind,text){
  if(s.paused)return say('My memory is paused, so I did not keep that. Say “resume memory” first.');
  if(!fit(text))return say('Keep it to one line of up to 160 characters.');
  const same=s.items.find(i=>i.text.toLowerCase()===text.toLowerCase());
  if(same){point(same);return say('I already have that as a '+NAME[same.kind]+'.');}
  if(s.items.length>=MAX)return say('I hold '+MAX+' lines, which is the limit. Say “what do you know about me” and forget one first.');
  const item={id:s.next++,kind,text,at:day(),days:[],kept:[],works:''};
  s.items.push(item);if(!save(s))return failed();
  point(item);undo={id:item.id,at:now(),what:'add',n:count};rememberSave(item);
  return say('Kept as a '+NAME[kind]+', on this device only: “'+text+'”.'+(s.items.length===1&&!s.quiet?' I may bring it up, at most '+EVERY[s.every]+', when it fits what you are doing. Say “stop reminders” to turn that off.':'')+' Say “forget that” to drop it.');
 }
 function propose(s,kind,text,why,key){
  if(s.paused)return null;
  if(!fit(text))return null;
  const have=s.items.find(i=>i.text.toLowerCase()===text.toLowerCase());
  if(have){point(have);return say('I already have “'+have.text+'” as a '+NAME[have.kind]+'.');}
  pending={type:'keep',kind,text,at:now(),key};
  shown={at:now(),why:why?why.trim():'you described something you do, and I ask before I keep it.'};
  return say((why||'')+'Should I remember “'+text+'” as a '+NAME[kind]+'? Say “yes” or “no”. Nothing is kept until you say yes.');
 }
 function proposeAll(s,list){
  if(s.paused)return keep(s,list[0].kind,list[0].text);
  if(!list.every(x=>fit(x.text)))return say('Keep each to one line of up to 160 characters.');
  pending={type:'keep',list,at:now()};shown={at:now(),why:'you described these about yourself, and I ask before I keep them.'};
  return say('Should I remember '+list.map(x=>'“'+x.text+'” as a '+NAME[x.kind]).join(' and ')+'? Say “yes” or “no”. Nothing is kept until you say yes.');
 }
 const ofKind=(s,kind)=>s.items.filter(i=>!kind||i.kind===kind||kind==='habit'&&i.kind==='mistake');
 function drop(s,hit){s.items=s.items.filter(i=>i!==hit);if(s.focus===hit.id)s.focus=0;last=shown=undo=null;return save(s)?say('Forgotten: “'+hit.text+'”.'):failed();}
 // only a sentence that names the saved lines deletes at once; any other wording is asked about first
 const NAMED=/\b(?:goals?|habits?|mistakes?|weakness(?:es)?|memory|memories|told you|you (?:saved|kept|know|remember(?:ed)?|noted|stored)|number \d+)\b|#\d|\bthat i |^(?:stop (?:remembering|keeping)|don'?t (?:remember|keep)) /;
 function remove(s,hit,said){
  if(NAMED.test(said))return drop(s,hit);
  point(hit);pending={type:'drop',id:hit.id,at:now()};
  return say('Should I forget “'+hit.text+'”? Say “yes” or “no”. It stays until you say yes.');
 }
 function dropMany(s,rows,what,said){
  if(!rows.length)return say('I hold no '+what+', so nothing was removed.');
  if(rows.length===1)return remove(s,rows[0],said);
  pending={type:'many',ids:rows.map(i=>i.id),at:now()};
  return say('This deletes '+rows.length+' lines and cannot be undone:\n'+rows.map(i=>'“'+i.text+'”').join('\n')+'\nSay “yes” to delete or “no” to keep.');
 }
 // which kept line "forget …" means; null leaves the sentence to the rest of the companion
 function forget(s,t,verb,said){
  // a "line" may be one on the chart: only "forget" or "erase" takes it to the memory
  if(/\blines?\b/.test(t)&&!/^(?:forget|erase)$/.test(verb)&&!NAMED.test(said))return null;
  let n;
  const none=what=>say('I hold no '+what+', so nothing was removed.');
  const which=rows=>say('More than one line fits. Say which number, like “forget number 1”:\n'+listing(s));
  const seen=now()-listed<RECENT;
  if(n=/^(?:(?:number|line|memory|item) |#)(\d+)$/.exec(t))return s.items[n[1]-1]?remove(s,s.items[n[1]-1],said):s.items.length?say('There is no number '+n[1]+', so nothing was removed.\n'+listing(s)):verb==='forget'?say('I hold nothing about you, so there is nothing to remove.'):null;
  if(/^(?:that|this|it)(?: one)?$/.test(t)){const i=referred(s);return i?remove(s,i,said):null;}
  if(n=/^(?:that|this|the|my) (goal|habit|mistake)$/.exec(t)){
   const rows=ofKind(s,n[1]),i=referred(s);
   if(i&&rows.includes(i))return remove(s,i,said);
   return rows.length===1?remove(s,rows[0],said):rows.length?which(rows):none(NAME[n[1]]+' of yours');
  }
  if(n=/^(?:all )?(?:of )?(?:my|the) (goals|habits|mistakes|weaknesses)$|^all (?:of )?(?:my |the )?(goals?|habits?|mistakes?)$/.exec(t)){
   const w=n[1]||n[2],kind=/goal/.test(w)?'goal':/habit/.test(w)?'habit':'mistake';
   return dropMany(s,ofKind(s,kind),NAME[kind]+' of yours',said);
  }
  if(/^(?:both(?: of (?:them|those))?|(?:all )?(?:of )?(?:them|those)(?: all)?|all of them)$/.test(t))return seen&&/^(?:forget|erase)$/.test(verb)&&s.items.length?dropMany(s,[...s.items],'line',said):null;
  if(n=/^(?:the |my )?(first|second|third|fourth|fifth|last|latest|newest) ?(one|line|thing|goal|habit|mistake)?(?: (?:i (?:told|gave) you|you (?:saved|kept)))?$/.exec(t)){
   const kind=NAME[n[2]]?n[2]:null,rows=kind?ofKind(s,kind):s.items;
   if(!kind&&!/you|line/.test(t)&&!(seen&&/^(?:forget|erase)$/.test(verb)))return null;
   const hit=rows.at(ORDINAL[n[1]]??-1);return hit?remove(s,hit,said):none(kind?NAME[kind]+' there':'line there');
  }
  if(/^(?:what (?:helps|works)(?: for me)?|the (?:tip|remedy))$/.test(t)){
   const i=referred(s)?.works?referred(s):s.items.filter(x=>x.works).length===1?s.items.find(x=>x.works):null;
   if(!i)return null;const old=i.works;
   if(!NAMED.test(said)){pending={type:'set',patch:{},works:i.id,done:'Removed “'+old+'”. The line itself stays.',at:now()};return say('Should I remove “'+old+'” from “'+i.text+'”? Say “yes” or “no”.');}
   i.works='';return save(s)?say('Removed “'+old+'” from “'+i.text+'”. The line itself stays.'):failed();
  }
  let kind=null,about=null;
  if(n=/^(?:the |my )?(goal|habit|mistake|line|one|thing) (?:about|on|with|of) (.+)$/.exec(t)){kind=n[1];about=n[2];}
  else if(n=/^(?:(?:what|the thing) (?:i (?:said|told you)|you (?:know|remember|kept|saved|have|noted)) (?:about|on) )(.+)$/.exec(t)){kind='what';about=n[1];}
  else if(n=/^(?:the|my|that) (.+?) (goal|habit|mistake|thing|one|line|memory)$/.exec(t)){kind=n[2];about=n[1];}
  else if(n=/^(?:that|the (?:fact|bit) that) i (.+)$/.exec(t)){kind='what';about=n[1];}
  // "the gold one" may be an alert or a drawing: a bare "one" or "thing" must name a behaviour
  if(about&&(!/^(?:one|thing)$/.test(kind)||tagsOf(about).length)){
   const rows=best(s,about.replace(/^my /,'')),same=NAME[kind]?rows.filter(i=>ofKind(s,kind).includes(i)):rows,hits=same.length?same:rows;
   if(hits.length===1)return remove(s,hits[0],said);
   if(hits.length)return which(hits);
   return NAME[kind]?none(NAME[kind]+' about '+about.replace(/^my /,'')):kind==='what'?none('line about '+about.replace(/^my /,'')):null;
  }
  // a topic or the line's own words: only a behaviour, never something on the screen
  if(about||THINGS.test(t)||VAGUE.test(t))return null;
  const exact=s.items.find(i=>i.text.toLowerCase()===t);if(exact)return remove(s,exact,said);
  const tags=tagsOf(t.replace(/^my /,''));if(!tags.length)return null;
  const hits=best(s,t.replace(/^my /,'')).filter(i=>tagsOf(i.text).some(x=>tags.includes(x)));
  if(hits.length===1)return remove(s,hits[0],said);
  if(hits.length)return which(hits);
  return verb==='forget'?none('line about '+t.replace(/^my /,'')):null;
 }
 function log(s,item,held){
  if(s.paused)return say('My memory is paused, so I did not log that. Say “resume memory” first.');
  const list=held?item.kept:item.days,today=day();point(item);
  if(list.includes(today))return say('Today is already counted for “'+item.text+'”. I count days, not times.');
  const other=held?item.days:item.kept,at=other.indexOf(today),cleared=at>=0;if(cleared)other.splice(at,1);
  list.push(today);while(list.length>60)list.shift();if(!save(s))return failed();
  undo={id:item.id,at:now(),what:held?'kept':'days',cleared,n:count};
  const n=list.filter(d=>d>today-14).length,tail=' Say “undo that” straight away if I have it wrong.';
  if(held)return say('Good. Counted today as held for “'+item.text+'”: '+n+(n===1?' day':' days')+' in the last 14.'+tail);
  return say('Noted for today against “'+item.text+'”: '+n+(n===1?' day':' days')+' in the last 14.'+(item.works?' Last time you said this helps: '+item.works+'.':s.length==='short'?'':' What would help you next time? Start with “what helps is…”.')+tail);
 }
 // what is on the screen and in the session now; only the person's own trades are read
 function facts(ctx){
  const S=ctx?.session,out={on:!!S,n:S?.n||0,limit:S?.plan?.trades||0,bare:false,loss:false};
  if(S){
   const mine=Object.values(S.open||{}).filter(p=>p.mine);
   out.bare=mine.some(p=>p.sl==null&&p.said&&now()-p.seen>150000);
   const c=(S.closed||[]).filter(p=>p.mine).pop();
   out.loss=!!c&&c.net<0&&now()-c.closedAt>=0&&now()-c.closedAt<RECENT;
  }
  return out;
 }
 const seenDays=i=>i.days.filter(d=>d>day()-14).length;
 const ranked=s=>[...s.items].sort((a,b)=>(b.id===s.focus)-(a.id===s.focus)||seenDays(b)-seenDays(a)||(b.helpful||0)-(a.helpful||0)||a.id-b.id);
 function advice(s,ctx,topic){
  const f=facts(ctx),pick=topic?best(s,topic)[0]:ranked(s)[0];
  if(!pick){
   if(topic)return null;
   const older=(other?.()||[]).filter(x=>x.startsWith('goal'));
   if(older.length)return say('From your older learning list:\n'+older.join('\n')+'\nTell me what gets in the way, like “I keep chasing entries”, and I will coach on that.');
   return say('You have not told me a goal or a mistake to work from, so I have nothing personal to coach on. Tell me one, like “I keep chasing entries” or “I want to wait for confirmation”.');
  }
  point(pick);shown={id:pick.id,at:now(),why:'you asked for coaching, and this is '+(topic?'the kept line that fits what you named':pick.id===s.focus?'the focus you chose':seenDays(pick)?'the one you logged most in 14 days':'the oldest line you gave me')+'. You told me on '+when(pick.at)+'.'};
  const n=seenDays(pick),L=[(s.tone==='gentle'?'No rush. ':'')+'Work on this: “'+pick.text+'”.'];
  if(s.length!=='short')L.push(n?'You logged it on '+n+(n===1?' day':' days')+' in the last 14.':'You have not logged it in the last 14 days; that may only mean it was not written down.');
  if(f.loss)L.push('Your last trade closed at a loss a few minutes ago.');
  else if(f.bare)L.push('One of your open trades has no stop.');
  else if(f.limit&&f.n>=f.limit)L.push('You are at '+f.n+' of your '+f.limit+' trades today.');
  L.push(pick.works?(s.tone==='direct'?'Do this: ':'What you said helps: ')+pick.works+'.':'What is one thing you will do about it? Start with “what helps is…”.');
  return say(L.join(s.length==='short'?' ':'\n'));
 }
 function wipe(){
  try{store().removeItem(KEY);}catch{return failed();}
  let also=true;try{if(forgetOther)also=forgetOther()!==false;}catch{also=false;}
  pending=last=shown=undo=null;
  return say('I forgot every goal, habit and mistake I kept about you, and my reminder and style settings.'+(also?'':' I couldn’t confirm clearing the older learning records.')+' Your trade journal, drawings and price alerts are not part of this and stay.');
 }
 // The owner also has an older goal list. Never reinterpret an invalid
 // index from a nonempty list as permission to edit a different record.
 function goalFallback(raw,reply){
  if(!reply?.private||reply.steps||!/\bgoals?\b/i.test(raw)||
     !/^(?:No current goals\.|No saved goals to remove\.|Choose a number from the current list\.)/.test(reply.text))return false;
  if(!ofKind(load(),'goal').length)return false;
  try{
   const legacy=JSON.parse(store().getItem('aureum.saturn.learning.v2:'+u)||'{}');
   return legacy.goals===undefined||Array.isArray(legacy.goals)&&!legacy.goals.length;
  }catch{return false;}
 }
 function turn(raw,ctx={}){
  const recent=justSaved;justSaved=null;
  const text=clean(raw),q=text.toLowerCase();
  if(!q||q.length>240)return null;
  const s=load();let m;
  const bare=v=>v.replace(/^to /i,'');
  const correction=GOAL_FIX.exec(text);
  if(correction&&(recent||pending?.type==='keep'&&pending.kind==='goal'&&!pending.list)){
   const proposal=pending;pending=null;
   const title=correction[1].trim();
   if(s.paused||!fit(title)||/[?\r\n]/.test(raw)||JOKE.test(q)||NO.test(title.toLowerCase())||
      /^(?:(?:gold|silver|bitcoin|btc|eth|eurusd|gbpusd|xauusd|nas ?100|us ?30|sp ?500)(?: (?:at )?)?)?(?:[\d.,]+(?:m|h|d|w| minutes?| hours?)?)?$/i.test(title)||
      /^(?:if|unless|maybe|cancel|forget|delete|remove|open|buy|sell|draw|place|set an? alert|show me)\b|\b(?:never ?mind|cancel that|don'?t change|do not change)\b/i.test(title))
    return say('I left your goals unchanged. Say “show goals” to check them.');
   if(proposal&&now()>=proposal.at&&now()-proposal.at<WAIT)return propose(s,'goal',title);
   const i=recent&&s.items.find(row=>row.id===recent.id);
   if(!i||now()<recent.at||now()-recent.at>=WAIT||count-recent.n>1||JSON.stringify(i)!==recent.snapshot)
    return say('That goal may have changed. Say “show goals” before renaming it.');
   if(s.items.some(row=>row!==i&&row.text.toLowerCase()===title.toLowerCase()))return say('That title is already saved. Nothing changed.');
   const old=i.text;i.text=title;
   if(!save(s))return failed();
   point(i);rememberSave(i);undo=null;
   return say('Changed “'+old+'” to “'+title+'”.');
  }
  if(pending){
   const p=pending;pending=null;
   if(now()-p.at<(p.key?RECENT:WAIT)){
    if(YES.test(q)){
     if(p.type==='wipe')return wipe();
     if(p.type==='goals'){
      const rows=ofKind(s,'goal');
      if(JSON.stringify(rows)!==p.snapshot)return say('Your goals changed. Please ask again. Nothing was removed.');
      s.items=s.items.filter(i=>i.kind!=='goal');if(!s.items.some(i=>i.id===s.focus))s.focus=0;last=shown=undo=null;
      return save(s)?say('Forgotten: '+rows.length+' coaching goal'+(rows.length===1?'':'s')+'.'):failed();
     }
     if(p.type==='many'){const n=s.items.length;s.items=s.items.filter(i=>!p.ids.includes(i.id));if(!s.items.some(i=>i.id===s.focus))s.focus=0;last=shown=undo=null;return save(s)?say('Forgotten: '+(n-s.items.length)+' lines.'):failed();}
     if(p.type==='drop'){const i=s.items.find(x=>x.id===p.id);return i?drop(s,i):say('That line is already gone.');}
     if(p.type==='set'){
      if(p.mute){const i=s.items.find(x=>x.id===p.mute);if(!i)return say('That line is already gone.');i.muted=true;}
      if(p.works){const i=s.items.find(x=>x.id===p.works);if(i)i.works='';}
      Object.assign(s,p.patch);return save(s)?say(p.done):failed();
     }
     if(p.list){const out=p.list.map(x=>keep(s,x.kind,x.text).text);undo=null;return say(out.join('\n'));}
     const r=keep(s,p.kind,p.text);
     if(p.key){const i=s.items.find(x=>x.text===p.text);if(i&&!i.days.includes(day())){i.days.push(day());save(s);}}
     return r;
    }
    if(NO.test(q)){
     if(p.key){s.declined[p.key]=day();save(s);}
     return say(p.type==='keep'?'Okay, I did not keep it.':p.type==='set'?'Okay, nothing changed.':'Nothing was deleted.');
    }
    if(p.type==='keep'&&!p.list){
     if((m=AMEND.exec(text))&&amend(p.text,m[1]))return propose(s,p.kind,amend(p.text,m[1]));
     if(m=/^yes,? (?:but )?((?:only|just|mainly|mostly|but) .+)$/i.exec(text))return propose(s,p.kind,p.text+', '+m[1].replace(/^but /i,''));
     if(m=/^(?:no,? )?(?:actually|it'?s|it is|more like)[,:]? (.+)$/i.exec(text))return propose(s,p.kind,m[1]);
    }
   }
  }
  // "no" or "don't save that" straight after a save takes it back
  if(undo&&undo.what==='add'&&now()-undo.at<WAIT&&(NO.test(q)||TAKEBACK.test(q))){
   const i=s.items.find(x=>x.id===undo.id);if(i)return drop(s,i);
  }
  const request=String(raw).trim().replace(/\s+/g,' ').replace(/^please /i,'').replace(/[.!]$/,'');
  if(m=/^(?:(?:forget|remove|delete) (?:my )?goal ([1-9]\d*)|rename (?:my )?goal ([1-9]\d*) to (.+))$/i.exec(request)){
   const i=s.items[Number(m[1]||m[2])-1];
   if(i?.kind!=='goal')return say('That number does not refer to a goal. Say “show goals” to check.');
   if(m[1])return drop(s,i);
   const v=m[3].trim();if(!fit(v))return say('Keep it to one line of up to 160 characters.');
   const old=i.text;i.text=v;point(i);return save(s)?say('Changed “'+old+'” to “'+v+'”.'):failed();
  }
  if(/^(?:forget|remove|delete) (?:all )?(?:my )?goals$/i.test(request)){
   const rows=ofKind(s,'goal');if(!rows.length)return say('No coaching goals to remove.');
   pending={type:'goals',snapshot:JSON.stringify(rows),at:now()};
   return say('Forget these coaching goals?\n'+listing(s,'goal')+'\nSay “yes” to remove them or “no” to keep them.');
  }
  if(/^(?:forget|remove|delete) (?:all )?(?:my )?goals?(?: \d+)?\?$/i.test(request))return say('Nothing removed. Give a goal number or ask to forget all my goals.');
  if(/^(?:show goals|my goals|list goals)$/i.test(text))return say(listing(s,'goal')||'No coaching goals to show.');
  // ---- seeing ----
  const cmd=q.replace(/^(?:(?:can|could|would|will) you |i(?: would|'d) like you to |i (?:want|need) you to |you can |just |go ahead and |please )+/,'');
  const mine=/^(?:what (?:do|have) you (?:know|remember(?:ed)?|learned|learnt|kept|got|have|saved?|stored?|noted)(?: (?:about|on) me)(?: so far)?|(?:show|list|read)(?: me)? (?:everything|all|what) (?:that )?you(?:'ve| have)? (?:know|remember(?:ed)?|kept|saved|stored|noted|have|got)(?: (?:about|on) me)?|(?:show|list|read)(?: me)? (?:my |your |the )?(?:coach(?:ing)? )?(?:memory|memories))$/.test(cmd);
  if(/^what (?:do|have) you (?:know|remember(?:ed)?|learned|learnt|kept|got|have|saved|stored|noted)(?: so far)?$|^what'?s in your memory$/.test(cmd)&&(s.items.length||!other)||mine){
   const rows=listing(s),extra=other?.()||[];
   const state=(s.paused?'\nMemory is paused.':'')+(changed(s)?'\nHow I coach you: '+style(s)+'.':'');
   if(!rows&&!extra.length)return say('Nothing yet. I keep only what you tell me or confirm.'+state);
   return say((rows?'What you told me or confirmed, kept on this device:\n'+rows:'I hold no goals or mistakes you gave me in these talks.')+(extra.length?'\nOlder learning records:\n'+extra.join('\n'):'')+state+'\nSay “forget number 1”, “change number 1 to …”, “pause memory” or “forget everything about me”.');
  }
  if(/^(?:how (?:do|are) you coach(?:ing)? me|(?:show(?: me)? |what are )?(?:my |the |your )?coach(?:ing)? (?:settings|style|preferences))$/.test(cmd))return say('How I coach you: '+style(s)+'. Say “shorter”, “be direct”, “remind me once a week”, “focus on number 1” or “reset coaching style”.');
  if(/^(?:reset|restore|default) (?:the |your |my )?coach(?:ing)? (?:style|settings|preferences)$|^reset how you coach me$/.test(cmd)){
   Object.assign(s,{length:'normal',tone:'plain',every:1,focus:0,quiet:false});s.items.forEach(i=>{i.muted=false;i.unhelpful=0;});
   return save(s)?say('Back to the start: '+style(s)+'. Your kept lines stay.'):failed();
  }
  if(m=/^(?:(?:what(?:'s| is| are| were)|show(?: me)?|list|tell me|remind me of) (?:all )?(?:of )?my (?:current |recurring |repeated |usual |biggest |trading )?(goals?|habits?|mistakes?|weakness(?:es)?)(?: again)?|what mistakes (?:do i (?:keep )?(?:make|making|repeat(?:ing)?)|have i (?:made|been making))|what am i working on)$/.exec(q)){
   const w=m[1]||(/mistake/.test(q)?'mistake':''),kind=/weak|mistake/.test(w)?'mistake':/habit/.test(w)?'habit':/goal/.test(w)?'goal':null;
   if(!s.items.length&&other)return null;
   const rows=s.items.map((i,n)=>ofKind(s,kind).includes(i)?line(s,i,n+1):null).filter(Boolean).join('\n');
   return say(rows||'I have no '+(kind?NAME[kind]:'line')+' of yours. I keep only what you tell me or confirm.');
  }
  if(m=/^(?:do you (?:remember|have) (?:anything|something) (?:about|on)|what did i (?:tell|say to) you about) (.+)$/.exec(q)){
   const rows=best(s,m[1]);
   if(rows.length)return say(rows.map(i=>line(s,i,s.items.indexOf(i)+1)).join('\n'));
   return tagsOf(m[1]).length||/^my /.test(m[1])?say('I have nothing kept about '+m[1]+'. I keep only what you tell me or confirm.'):null;
  }
  if(/^(?:when|which session|what session|what times?) do i (?:usually )?trade$/.test(q)){
   const rows=s.items.filter(i=>/\b(?:session|london|new york|asia\w*|morning|evening|\d ?[ap]m)\b/i.test(i.text));
   return rows.length?say(rows.map(i=>line(s,i,s.items.indexOf(i)+1)).join('\n')):null;
  }
  if(/^(?:why (?:did you (?:say|tell me|bring up|mention|show)(?: me)? (?:that|this|it)|(?:did|does) (?:that|this)(?: message| reminder)? (?:appear|come up|show up)|are you (?:saying|telling me) (?:that|this))|why (?:that|this) (?:reminder|message)|how do you know (?:that|this))$/.test(q)){
   if(shown&&now()-shown.at<36e5){const i=s.items.find(x=>x.id===shown.id);return say((i?'About “'+i.text+'”: ':'')+shown.why);}
   const i=referred(s);return i?say('“'+i.text+'” is there because you told me or confirmed it on '+when(i.at)+'.'):null;
  }
  // ---- controls ----
  if(/^(?:forget|delete|erase|wipe|clear) (?:everything|all)(?: (?:you (?:know|have|remember|kept|learned)))?(?: (?:about|on) me)?$|^(?:forget|delete|erase|wipe|clear) (?:all )?(?:my|your) (?:coach(?:ing)? )?memory(?: of me)?$/.test(cmd)||/^(?:forget|delete|erase|wipe|clear|remove|reset) (?:everything|all(?: of it)?|it all|whatever|anything|all the (?:things|data|stuff))(?: that)? (?:you(?:'ve| have)? (?:know|have|remember(?:ed)?|kept|learned|saved|stored|noted|got)(?: (?:about|on) me)?|(?:about|on) me)$|^(?:reset|remove) (?:your |the )?(?:coach(?:ing)? )?memory(?: of me)?$|^forget (?:all )?about me$/.test(cmd)){
   pending={type:'wipe',at:now()};return say('This deletes every goal, habit and mistake I keep about you on this device, and it cannot be undone. Say “yes” to delete or “no” to keep.');
  }
  if(/^(?:pause|freeze|switch off|turn off|disable|stop) (?:your |the |my |coach(?:ing)? )*memory$|^(?:stop|don'?t) (?:remember(?:ing)?|keep(?:ing)?|learn(?:ing)?|sav(?:e|ing)) (?:things|anything|stuff)(?: about me)?(?: for now)?$|^stop remembering(?: about me)?$/.test(q)){
   s.paused=true;return save(s)?say('Memory paused: I keep and count nothing new, and send no reminders. What I already hold stays until you forget it. Say “resume memory” to go on.'):failed();
  }
  if(/^(?:resume|start|switch on|turn on|enable|unpause) (?:your |the |my |coach(?:ing)? )*memory(?: again)?$|^(?:start remembering|you can remember)(?: things)?(?: again)?$/.test(q)){
   s.paused=false;return save(s)?say('Memory is on again. I still keep only what you tell me or confirm.'):failed();
  }
  if(/^(?:(?:stop|disable|turn off|switch off|mute|no more) (?:all |the |your |proactive |coach(?:ing)? )*(?:reminders|messages|nudges|check[- ]?ins|interruptions|reminding me|interrupting(?: me)?)|(?:don'?t|do not) (?:remind|interrupt|message) me(?: again| anymore)?)$/.test(q)&&!/check/.test(q)
   ||/^(?:(?:stop|quit) (?:coaching|nagging|lecturing|pestering|bugging|reminding)(?: me)?|(?:don'?t|do not) (?:coach|nag|lecture) me)(?: (?:about|with|on) (?:my )?(?:goals?|habits?|mistakes?|it|that|this))?(?: any ?more| again)?$/.test(q)){
   s.quiet=true;return save(s)?say('The coach’s own reminders are off: I will only coach when you ask. Session warnings have their own switches, so those are unchanged. Say “turn reminders on” to change that back.'):failed();
  }
  if(/^(?:turn|switch) (?:your |the |coach(?:ing)? )*reminders (?:back )?on$|^(?:turn on|switch on|enable|resume) (?:your |the |coach(?:ing)? )*reminders$|^(?:you can (?:remind|coach) me(?: again)?|(?:start|resume) coaching(?: me)?(?: again)?)$/.test(q)){
   s.quiet=false;return save(s)?say('Reminders are on: at most '+EVERY[s.every]+', about something you asked me to keep, with the reason.'):failed();
  }
  if(m=/^(?:(?:stop|quit) (?:reminding|nagging|coaching) me about|don'?t (?:remind|nag) me about|no more reminders about) (.+?)(?: any ?more| again)?$/.exec(q)){
   const hit=/^(?:that|this|it)$/.test(m[1])?referred(s):best(s,m[1]).length===1?best(s,m[1])[0]:null;
   if(!hit)return tagsOf(m[1]).some(t=>t!=='news')&&!best(s,m[1]).length?say('I hold nothing about '+m[1]+', so I will not remind you about it.'):null;
   hit.muted=true;return save(s)?say('No more reminders about “'+hit.text+'”. I still keep it; say “forget that” to delete it.'):failed();
  }
  // ---- correcting and forgetting ----
  if(/^undo(?: that| it)?$/.test(q)&&undo&&now()-undo.at<WAIT){
   const i=s.items.find(x=>x.id===undo.id),what=undo.what,cleared=undo.cleared;undo=null;
   if(!i)return null;
   if(what==='add')s.items=s.items.filter(x=>x!==i);
   else{i[what]=i[what].filter(d=>d!==day());if(cleared)i[what==='days'?'kept':'days'].push(day());}
   return save(s)?say(what==='add'?'Dropped “'+i.text+'”.':'Today’s entry for “'+i.text+'” is removed.'):failed();
  }
  if(/^(?:that|it) (?:wasn'?t|was not|doesn'?t count|does not count)(?: .*)?$|^(?:don'?t|do not) count (?:that|it|today)$/.test(q)){
   const i=referred(s);if(!i||!i.days.includes(day()))return null;
   i.days=i.days.filter(d=>d!==day());return save(s)?say('Today is no longer counted against “'+i.text+'”.'):failed();
  }
  if(m=/^(?:change|correct|edit|update|rename) (?:number |line |memory )?(\d+) (?:to|as)[: ]+(.+)$/i.exec(text)){
   const i=s.items[m[1]-1];if(!i)return null;
   const v=m[2].trim();if(!fit(v))return say('Keep it to one line of up to 160 characters.');
   const old=i.text;i.text=v;point(i);return save(s)?say('Changed “'+old+'” to “'+v+'”.'):failed();
  }
  if(m=/^(?:change|correct|edit|update) (?:my|the) (goal|habit|mistake) to[: ]+(.+)$/i.exec(text)){
   const rows=ofKind(s,m[1].toLowerCase()),r=referred(s),i=r&&rows.includes(r)?r:rows.length===1?rows[0]:null,v=m[2].trim();
   if(!i)return rows.length?say('More than one line fits. Say which number, like “change number 1 to …”:\n'+listing(s)):null;
   if(!fit(v))return say('Keep it to one line of up to 160 characters.');
   const old=i.text;i.text=v;point(i);return save(s)?say('Changed “'+old+'” to “'+v+'”.'):failed();
  }
  if(/^(?:that'?s|that is|this is|you'?re|you are) (?:wrong|not true|not right|incorrect|not me)$/.test(q)){
   const i=referred(s);if(!i)return null;
   return say('Then I should not rely on “'+i.text+'”. Say “forget that” to delete it, or “it’s actually …” to correct it.');
  }
  if(m=AMEND.exec(text)){
   const i=referred(s),bare=!/ /.test(m[1]);
   if(!i||s.paused||bare&&!(undo&&count-undo.n<=1))return null;
   const old=i.text,v=amend(old,m[1]);if(!v||!fit(v))return null;
   i.text=v;point(i);return save(s)?say('Changed “'+old+'” to “'+v+'”.'):failed();
  }
  if(m=/^(?:no[,.]? )?(?:that'?s (?:wrong|not right|not true)[,.]? )?(?:i (?:trade|do|mean|meant|said) |it'?s |it is )?(.+?),? not (.+)$/i.exec(text)){
   const i=referred(s);
   if(i&&!s.paused&&/^(?:no\b|that'?s )/.test(q)){
    const old=i.text,at=old.toLowerCase().indexOf(m[2].toLowerCase());
    if(at>=0){const v=old.slice(0,at)+m[1]+old.slice(at+m[2].length);if(!fit(v))return null;i.text=v;point(i);return save(s)?say('Changed “'+old+'” to “'+v+'”.'):failed();}
   }
  }
  if(m=/^(?:no,? )?(?:it'?s actually|actually it'?s|it should (?:say|be)|what i meant was)[,:]? (.+)$/i.exec(text)){
   const i=referred(s);if(!i||!fit(m[1]))return null;
   const old=i.text;i.text=m[1];return save(s)?say('Changed “'+old+'” to “'+m[1]+'”.'):failed();
  }
  // "delete number 1" alone is the notes' own command
  if(!/^(?:delete|remove|drop|erase) number \d+$/.test(cmd)){
   const tail='(?: (?:any ?more|please|for me|from (?:your |the )?(?:coach(?:ing)? )?(?:memory|list)))*$';
   if(m=new RegExp('^(forget|delete|remove|drop|erase|scrap|wipe|clear|get rid of|stop (?:tracking|remembering|keeping)|don\'?t (?:remember|keep|track)) (?:about )?(.+?)'+tail).exec(cmd)||new RegExp('^(take) (.+?) (?:off|out)(?: of)?(?: (?:your |the )?(?:memory|list))?'+tail).exec(cmd)){
    const r=forget(s,m[2],m[1],cmd);if(r)return r;
    if(/\b(?:your memory|told you|you (?:saved|kept|know|remember|stored|noted))\b/.test(cmd)&&!THINGS.test(m[2]))return say(s.items.length?'I could not tell which line you mean, so nothing was removed. Say “forget number 1”:\n'+listing(s):'I hold nothing about you, so there is nothing to remove.');
   }
  }
  // "I no longer do that" is asked about before anything is removed
  if(m=/^(?:i (?:no longer|don'?t|do not) (.+?) any ?more|i no longer (.+)|i(?:'ve| have)? (?:stopped|quit|fixed|beaten|solved|got over) (.+?)(?: now)?|(.+?) (?:is not|isn'?t) (?:a |an |my )?(?:problem|issue|habit|mistake|goal) (?:for me )?any ?more)$/.exec(q)){
   const what=(m[1]||m[2]||m[3]||m[4]).replace(/^my /,''),tags=tagsOf(what),hits=tags.length?best(s,what).filter(i=>tagsOf(i.text).some(x=>tags.includes(x))):[];
   if(hits.length===1&&!/^(?:that|this|the) .*(?:goal|habit)\b/.test(what)){point(hits[0]);pending={type:'drop',id:hits[0].id,at:now()};return say('Good to hear. Should I forget “'+hits[0].text+'”? Say “yes” or “no”. It stays until you say yes.');}
  }
  if(m=/^(?:i'?ve|i have|i) (?:dropped|given up(?: on)?|abandoned|scrapped|quit) ((?:that|this|the|my) (?:.+? )?(?:goal|habit)(?: (?:of|about) .+)?)$/.exec(q)){
   const r=forget(s,m[1],'forget',q);if(r)return r;
  }
  if(/^(?:that'?s|that is|it'?s|it is) (?:not (?:true|the case|me) (?:any ?more|now)|no longer (?:true|me))(?:[,;.]? (?:so )?(?:please )?(?:remove|delete|forget|drop) (?:it|that))?$/.test(q)){
   const i=referred(s);if(i)return remove(s,i,q);
  }
  // ---- how to talk, and what helped ----
  const coached=shown&&now()-shown.at<RECENT;
  // said outright, it is the person's confirmed choice; anything only inferred is asked first
  const often=/^(?:please )?(?:(?:only )?(?:remind|nudge|message) me|(?:send )?reminders?|check in(?: with me)?) (?:only |just |at most )?(once a week|weekly|once every (?:few|three|3) days|every (?:few|three|3) days|less often|less|once a day|daily|every day|more often|more)(?: please)?$/.exec(cmd);
  if(often&&(s.items.length||/reminder|check in/.test(cmd))){
   const w=often[1];s.every=/week/.test(w)?7:/few|three|3/.test(w)?3:/day|daily/.test(w)?1:/less/.test(w)?(s.every===1?3:7):(s.every===7?3:1);s.quiet=false;
   return save(s)?say('Reminders: at most '+EVERY[s.every]+(s.every===1&&/more/.test(w)?', which is the most I send':'')+'.'):failed();
  }
  if(/^(?:(?:stop|no more|don'?t) focus(?:ing)?(?: on .+)?|(?:clear|remove|drop) (?:the |my )?focus|no focus(?: now)?)$/.test(cmd)){
   if(!s.focus)return null;
   s.focus=0;return save(s)?say('No single focus now: any kept line that fits may come up.'):failed();
  }
  if(m=/^(?:(?:please )?(?:focus|concentrate)(?: mainly| only| just)? on|make (.+?) (?:the|my) focus$)(?: (.+?))?(?: (?:first|for now|this week|please))*$/.exec(cmd)){
   const t=m[1]||m[2]||'';let n,hits=[];
   if(THINGS.test(t))return null;
   if(n=/^(?:number |line |#)?(\d+)$/.exec(t))hits=s.items[n[1]-1]?[s.items[n[1]-1]]:[];
   else if(/^(?:that|this|it)(?: one)?$/.test(t))hits=referred(s)?[referred(s)]:[];
   else{const x=t.replace(/^(?:my|the) /,'').replace(/ (?:goal|habit|mistake|one)$/,'');const rows=['goal','habit','mistake'].includes(x)?ofKind(s,x):best(s,x);hits=rows;}
   if(hits.length===1){s.focus=hits[0].id;hits[0].muted=false;point(hits[0]);return save(s)?say('Focus set: “'+hits[0].text+'”. I coach on it first, and my own reminders are only about it until you say “clear my focus”.'):failed();}
   if(hits.length)return say('More than one line fits. Say “focus on number 1”:\n'+listing(s));
   if(s.items.length&&(tagsOf(t).length||/^(?:number|#|\d)/.test(t)))return say('I hold no line like that, so the focus is unchanged. Tell me it first, then ask me to focus on it.');
   return null;
  }
  if(m=/^(?:you can |please )?(?:remind|coach) me (?:about|on) (.+?) again$/.exec(cmd)){
   const rows=best(s,m[1].replace(/^my /,''));if(rows.length===1){rows[0].muted=false;rows[0].unhelpful=0;return save(s)?say('I may bring up “'+rows[0].text+'” again.'):failed();}
  }
  if(coached&&/^(?:(?:that'?s|that is|this is|you'?re reminding me) )?(?:too often|too frequent(?:ly)?)$|^(?:too many|fewer) (?:reminders|messages)$/.test(q)){
   if(s.every===7){pending={type:'set',patch:{quiet:true},done:'My own reminders are off.',at:now()};return say('I am already at once a week. Should I turn my own reminders off? Say “yes” or “no”.');}
   const every=s.every===1?3:7;pending={type:'set',patch:{every},done:'Reminders: at most '+EVERY[every]+'.',at:now()};
   return say('Should I remind you at most '+EVERY[every]+'? Say “yes” or “no”. Nothing changes until you say yes.');
  }
  if((m=/^(?:(?:you'?re|you are|that was|that'?s) (?:being )?(?:a bit |too )(harsh|blunt|soft|vague)|(don'?t sugar ?coat(?: it)?|no sugar ?coating|be (?:more )?encouraging|be (?:more )?strict(?:er)?|skip the (?:explanations?|preamble)))(?: with me| please)?$/.exec(q))&&(s.items.length||coached)){
   const w=m[1]||m[2];
   if(/sugar|strict|soft|vague/.test(w))s.tone='direct';else if(/skip/.test(w))s.length='short';else s.tone='gentle';
   return save(s)?say('Understood. My coaching will be '+(s.length==='short'?'short':'full')+(s.tone==='plain'?'':' and '+s.tone)+'.'):failed();
  }
  if(/^(?:(?:that|your) (?:advice|coaching|answer|reminder) (?:was|is) too long[,.;]? (?:please )?)?(?:please )?keep (?:it|things|your (?:coaching|answers?|replies|advice)) (?:short|brief)(?:er)?(?: from now on)?$|^(?:that|your) (?:advice|coaching) (?:was|is) too long$/.test(q)){
   s.length='short';return save(s)?say('Understood. My coaching will be short.'):failed();
  }
  if(m=/^(?:(?:when you coach me,? |from now on,? )(?:please )?(?:be )?|be |keep (?:it|your coaching) )(shorter|short|brief|briefer|gentler|gentle|kinder|softer|direct|more direct|blunt(?:er)?|more detailed|longer|normal)(?: with me| when you coach me)?$|^(too long|too harsh|too soft)$/.exec(q)){
   if(!coached&&!/coach|from now on/.test(q)&&!(referred(s))&&!(s.items.length&&/^be /.test(q)))return null;
   const w=m[1]||m[2];
   if(/short|brief|too long/.test(w))s.length='short';else if(/detail|longer/.test(w))s.length='normal';else if(/gent|kind|soft|harsh/.test(w)&&w!=='too soft')s.tone='gentle';else if(/direct|blunt|too soft/.test(w))s.tone='direct';else{s.length='normal';s.tone='plain';}
   return save(s)?say('Understood. My coaching will be '+(s.length==='short'?'short':'full')+(s.tone==='plain'?'':' and '+s.tone)+'.'):failed();
  }
  if(coached&&/^(?:that (?:helped|was (?:helpful|useful))|(?:very |that'?s )?(?:helpful|useful)|good (?:reminder|one|call))$/.test(q)){
   const i=s.items.find(x=>x.id===shown.id);if(!i)return null;
   i.helpful=(i.helpful||0)+1;i.unhelpful=0;if(!save(s))return failed();
   if(i.helpful===2&&s.focus!==i.id&&s.items.length>1){pending={type:'set',patch:{focus:i.id},done:'Focus set: “'+i.text+'”.',at:now()};return say('Good, that is twice. Should I make “'+i.text+'” your focus? Say “yes” or “no”.');}
   return say('Good. I will put this one first when more than one fits.');
  }
  if(coached&&/^(?:(?:that|it) (?:didn'?t|did not|doesn'?t|does not) help|(?:that (?:was|is) )?(?:not helpful|unhelpful|useless|annoying)|not useful|too much)$/.test(q)){
   const i=s.items.find(x=>x.id===shown.id);if(!i)return null;
   i.unhelpful=(i.unhelpful||0)+1;if(!save(s))return failed();
   if(i.unhelpful>=2&&!i.muted){pending={type:'set',patch:{},mute:i.id,done:'I will not bring up “'+i.text+'” by myself again. I still keep it.',at:now()};return say('That is twice. Should I stop bringing up “'+i.text+'” by myself? Say “yes” or “no”.');}
   return say('Noted. One more like that and I ask whether to stop bringing it up. What would help instead? Start with “what helps is…”.');
  }
  if(m=/^(?:what (?:helps|works)(?: for me)?(?: is)?|it helps (?:me )?(?:when|if|to)|what helped(?: me)? (?:was|is))[,:]? (.+)$/i.exec(text)){
   const i=referred(s)||(s.items.length===1?s.items[0]:null);
   if(s.paused)return say('My memory is paused, so I did not keep that.');
   if(!i)return s.items.length?say('Which line is that for? Say “coach me on …” first.'):null;
   if(!fit(m[1]))return say('Keep it to one line of up to 160 characters.');
   i.works=m[1];point(i);return save(s)?say('Kept with “'+i.text+'”: '+m[1]+'. I will say it back to you when this comes up.'):failed();
  }
  // ---- what happened today ----
  if(OTHERS.test(q))return null;
  if(/^(?:i )?(?:just )?(?:(?:broke|failed|missed|blew|slipped on) (?:it|that|my (?:goal|rule|plan|habit)s?)|(?:didn'?t|did not) (?:stick to|keep to|follow|hold to) (?:it|that|my (?:goal|rule|plan)s?))\b/.test(q)){
   const goals=ofKind(s,'goal'),r=referred(s),rows=r?[r]:goals.length===1?goals:s.items.length===1?s.items:[];
   if(rows.length===1)return log(s,rows[0],false);
   return s.items.length?say('Which one was it? Say “coach me on …”, then tell me again.\n'+listing(s)):null;
  }
  if(m=/^(?:i )?(?:did(?:n'?t| not) (?:do (?:it|that)|(chase|revenge trade|overtrade|move (?:my|the) stop|rush)(?: (?:a|any) trades?)?)|(?:stuck to|kept|followed|held to) (?:it|my (?:goal|plan|rule)s?)|managed (?:it|to wait)|waited for (?:it|confirmation))(?: today| this time| this session)?$/.exec(q)){
   const rows=m[1]?best(s,m[1]):referred(s)?[referred(s)]:s.items.length===1?s.items:[];
   if(rows.length===1)return log(s,rows[0],true);
   return s.items.length?say('Which one did you hold to? Say “coach me on …”, then tell me again.\n'+listing(s)):null;
  }
  const again=/^(?:i )?(?:(?:just )?did (?:it|that) again|made (?:the )?same mistake(?: again)?)(?: today)?$|^same mistake(?: again)?(?: today)?$/.test(q);
  const did=/^(?:i(?:'ve| have)?|today i|i just) (?!(?:want|need|will|might|should|can|would|am|keep|always|usually|often|tend)\b)(.+?)(?: again)?(?: today| just now)?$/.exec(q);
  if(again){
   const rows=referred(s)?[referred(s)]:s.items.filter(i=>i.kind!=='goal');
   if(rows.length===1)return log(s,rows[0],false);
   return s.items.length?say('Which one? Name it, like “I chased again”.\n'+listing(s)):say('I have nothing of yours to count it against. Tell me what happened, like “I keep moving my stop”.');
  }
  // moving a stop to lock in profit is not the mistake of moving it away
  if(did&&/\b(?:again|today|just)\b/.test(q)&&tagsOf(did[1]).length&&!/\b(?:break ?even|in(?:to)? profit|lock|trail)/.test(did[1])){
   const held=/^(?:never|avoided|resisted|managed not)\b|\bdid(?:n'?t| not) (?!wait|follow|stick|keep|journal|use|set)/.test(did[1]);
   const t=tagsOf(did[1]),rows=best(s,did[1]).filter(i=>tagsOf(i.text).some(x=>t.includes(x)));
   if(rows.length===1)return log(s,rows[0],held);
   if(rows.length>1)return say('That fits more than one line:\n'+listing(s));
   if(!held&&/\bagain\b/.test(q)){
    const usual={chase:'chasing entries',revenge:'revenge trading',overtrade:'overtrading',stop:'moving my stop',patience:'not waiting'};
    return propose(s,'mistake',did[1].includes(' ')?did[1]:usual[t[0]]||did[1],'You said it happened again, and I have no line for it. ');
   }
   return null;
  }
  // ---- new goals, habits and mistakes ----
  // nothing is saved without a yes unless the message itself says to remember or save it
  const tail=/[,;.]? (?:and |so )?(?:please )?(?:remember|save|keep|note) (?:that|this|it)$/i,told=tail.test(text),body=text.replace(tail,'');
  if(m=/^(?:please )?(?:remember|note|keep in mind|save)(?: that)?[,:]? (?:my (goal|habit|mistake|weakness)(?: is|:) ?)?((?:i|my) .+|.+)$/i.exec(body)){
   const v=m[2];
   // a plain "remember that …" stays a note unless it is about the person's own trading
   if(!m[1]&&(!/^(?:i|i'm|my)\b/i.test(v)||SCREEN.test(v)||!tagsOf(v.toLowerCase()).length&&!TRADING.test(v)&&!/\b(?:goal|habit|mistake|i (?:always|usually|keep|tend))\b/i.test(v)))return null;
   return keep(s,m[1]?(/weak|mistake/i.test(m[1])?'mistake':m[1].toLowerCase()):/\b(?:want|goal|trying|will)\b/i.test(v)?'goal':tagsOf(v.toLowerCase()).length?'mistake':'habit',v);
  }
  // a question or a joke is never taken as something about the person
  if(!/\?\s*$/.test(String(raw))&&!JOKE.test(q)){
  const offer=(kind,v)=>told?keep(s,kind,v):propose(s,kind,v);
  // said as a goal or a mistake outright: a paused memory is named
  const stated=(kind,v)=>told||s.paused?keep(s,kind,v):propose(s,kind,v);
  if(m=/^my goal is (.+?),? and my (mistake|habit|weakness) is (.+)$/i.exec(body)){
   const list=[{kind:'goal',text:bare(m[1])},{kind:m[2].toLowerCase()==='habit'?'habit':'mistake',text:bare(m[3])}];
   if(!told)return proposeAll(s,list);
   const out=list.map(x=>keep(s,x.kind,x.text).text);undo=null;return say(out.join('\n'));
  }
  if(m=/^(?:(?:my (?:biggest|main|worst|number one) |one of my (?:biggest |main |worst )?)(weakness(?:es)?|mistakes?|problems?|issues?|bad habits?) is|i (?:have (?:trouble|a problem|difficulty) (?:with )?|find it (?:hard|difficult) (?:not )?to |find myself |(?:keep on) )|(?:lately |recently )?i(?:'ve| have) been (?=(?:over|chas|revenge|add|averag|cut|clos|rush|jump|fomo|tilt)))(.+)$/i.exec(body)){
   // "hard not to move my stop" means it is moved; "hard to wait" means it is not waited for
   let v=bare(m[2].trim());
   if(/\bfind it (?:hard|difficult) to\b/i.test(body))v='finding it hard to '+v;
   else if(/^not /i.test(v))v=v.slice(4);
   else if(/\b(?:trouble|a problem|difficulty) (?!with\b)/i.test(body)&&HARD.test(v))v='trouble '+v;
   if(tagsOf(q).length)return offer('mistake',v);
  }
  if(m=/^(?:my (goal|habit|mistake|weakness|bad habit|problem) is|(add|new)(?: a| my)? (goal|habit|mistake)|(goal|habit|mistake) ?:)[: ]+(.+)$/i.exec(body)){
   const w=(m[1]||m[3]||m[4]).toLowerCase(),v=bare(m[5]);
   if(w==='problem'&&!tagsOf(v.toLowerCase()).length)return null;
   const kind=/weak|mistake|bad|problem/.test(w)?'mistake':w;
   return m[2]?.toLowerCase()==='add'?keep(s,kind,v):stated(kind,v);
  }
  if(m=/^(?:i (?:want|need|would like|'?d like) to|i'?m (?:trying|working) (?:to|on)|i am (?:trying|working) (?:to|on)|help me (?:to )?(?=be |get better))[ ]*((?:get better at|stop|start|improve|work on|be more|wait|stick|follow|keep|journal|only|never|not) ?.*)$/i.exec(body)){
   if(!tagsOf(m[1].toLowerCase()).length)return null;
   return offer('goal',m[1]);
  }
  // the behaviour said flatly is asked about like any other
  if(m=/^i (?:(?:sometimes|also|still) )?((?:revenge[- ]trade|over[- ]?trade|oversize|chase|move (?:my |the )?stop|rush (?:in|into)|add to (?:my )?losers|cut (?:my )?winners)\b.*)$/i.exec(body))return offer('mistake',m[1]);
  const habitOf=/^i (?:have|'ve got|got) a (?:bad )?(?:habit|tendency) (?:of|to) (.+)$/i.exec(body);
  if(habitOf)return offer('mistake',habitOf[1]);
  if(m=/^(?:i (?:keep|always|usually|often|tend to|can'?t (?:stop|help)|struggle (?:with|to))|i'?m (?:really )?bad at|my (?:issue|trouble) is) (.+)$/i.exec(body)){
   let v=m[1];
   if(/^i struggle to /i.test(body))v='struggling to '+v;
   else if(/^i'?m (?:really )?bad at /i.test(body)&&HARD.test(v))v='bad at '+v;
   if(!tagsOf(q).length&&!/\b(?:when|even though) i (?:shouldn'?t|should not)\b/.test(q))return null;
   return offer(/\b(?:always|usually|keep|tend)\b.*\b(?:journal|wait for|follow my|review)\b/i.test(q)?'habit':'mistake',v);
  }
  }
  // ---- coaching ----
  if(/^(?:coach me|what should i (?:work on|focus on|improve|practi[cs]e)(?: today| now| next| this week)?|give me (?:some )?coaching|how can you help me(?: today| now| right now)?)$/.test(q))return advice(s,ctx);
  if(m=/^(?:coach me on|help me (?:with|stop)|how (?:do|can) i stop) (.+)$/.exec(q)){
   const r=advice(s,ctx,m[1]);if(r)return r;
   return tagsOf(m[1]).length?say('You have not told me this is something you do, so I will not assume it. If it is, say “I keep '+m[1]+'” and I will ask before keeping it.'):null;
  }
  if(/^(?:how am i doing (?:with|on) (?:my )?(?:goals?|habits?|mistakes?)|am i (?:getting better|improving)(?: at (?:it|that|this))?|my progress|how are my goals going)(?: this week)?$/.test(q)){
   if(!s.items.length)return other?null:say('I have no goal or mistake of yours to measure yet.');
   const d=day(),n=(a,from,to)=>a.filter(x=>x>d-from&&x<=d-to).length;
   return say('Days you logged, last 7 against the 7 before:\n'+s.items.map(i=>'“'+i.text+'” • '+(i.kind==='goal'?'held '+n(i.kept,7,0)+' against '+n(i.kept,14,7)+(i.days.length?', broken '+n(i.days,7,0)+' against '+n(i.days,14,7):''):'happened '+n(i.days,7,0)+' against '+n(i.days,14,7)+(i.kept.length?', held '+n(i.kept,7,0)+' against '+n(i.kept,14,7):''))).join('\n')+'\nThis counts only what you told me. A quiet week is not proof of a change.');
  }
  return null;
 }
 // one message a day at most, and only when something kept fits what is happening; '' otherwise
 function suggest(ctx={}){
  const s=load(),d=day();
  if(s.paused||s.quiet||pending||d-s.told<s.every)return '';
  const f=facts(ctx),market=String(ctx.market||'');
  // something seen in the person's own trades that is not kept yet is asked about, never written down
  for(const [key,tag,hit,why,text] of [
   ['over','overtrade',f.limit&&f.n>f.limit,'you have '+f.n+' trades of your own this session against your limit of '+f.limit,'going over my trade limit'],
   ['bare','stop',f.bare,'one of your own open trades has had no stop for a few minutes','trading without a stop']]){
   if(!hit||s.items.some(i=>tagsOf(i.text).includes(tag))||d-(s.declined[key]??-99)<30)continue;
   s.told=d;if(!save(s))return '';
   return propose(s,'mistake',text,'I am asking because '+why+'. ',key).text+' Say “stop reminders” to stop messages like this.';
  }
  const rows=ranked(s).filter(i=>!i.muted&&(!s.focus||i.id===s.focus));
  for(const i of rows){
   const t=tagsOf(i.text),mk=marketOf(i.text.toLowerCase());
   const why=f.loss&&t.some(x=>['revenge','chase','overtrade','size'].includes(x))?'your last trade closed at a loss a few minutes ago':
    f.bare&&t.includes('stop')?'one of your open trades has no stop':
    f.limit&&f.n>=f.limit&&t.includes('overtrade')?'you are at '+f.n+' of your '+f.limit+' trades today':
    f.on&&!f.n&&(seenDays(i)>=2||i.kind==='goal')?'your session is on and you have not traded yet':
    mk&&mk===market?'the chart you are on is the market this line names':'';
   if(!why)continue;
   s.told=d;if(!save(s))return '';
   undo=null;point(i);shown={id:i.id,at:now(),why:'you told me on '+when(i.at)+', and '+why+'.'};
   return (s.tone==='gentle'?'A gentle reminder: ':'Reminder: ')+'“'+i.text+'”.'+(i.works?' You said this helps: '+i.works+'.':'')+'\nWhy now: '+why+', and you asked me to keep this on '+when(i.at)+'.'+(s.length==='short'?'':' Say “that helped”, “not helpful” or “stop reminders”.');
  }
  return '';
 }
 // every message passes here first: a yes or no answers only the question just before it
 function heard(raw){
  const q=clean(raw).toLowerCase();count++;
  if(!GOAL_FIX.test(q))justSaved=null;
  // the last change stays undoable through a "thanks", and can be reworded straight after
  if(undo&&!ACK.test(q)&&!NO.test(q)&&!TAKEBACK.test(q)&&!AMEND.test(q))undo=null;
  if(pending&&!YES.test(q)&&!NO.test(q)&&!AMEND.test(q)&&!(pending.kind==='goal'&&GOAL_FIX.test(q))&&!/^(?:(?:no,? )?(?:actually|it'?s|it is|more like)\b|yes,? (?:but |only |just ))/.test(q))pending=null;
 }
 // the talk was cleared: a question waiting for yes or no goes with it
 return {turn,suggest,heard,isPaused,goalFallback,asking:()=>!!pending,release(){pending=last=shown=undo=justSaved=null;}};
}
const api={create,tagsOf};
if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnCoach=api;
})(typeof window!=='undefined'?window:globalThis);
