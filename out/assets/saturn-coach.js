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
const REPORT_DATE=/^(?:(?:no|actually|sorry),? )?(?:i meant|that was|it was|that happened|it happened) (yesterday|today)(?:,? not (today|yesterday))?$/;
const RETRACT=/^(?:don'?t|do not) count (?:that|it|today)$|^(?:that|it) (?:doesn'?t|does not) count$|^(?:that|it) (?:wasn'?t|was not) (?:me|my trade|my report)$/;
// Corrections describe one existing report. Do not infer a new entry from
// a negation, an arbitrary "that wasn't ..." or a partial topic match.
function reportResult(q){
 const outcome=/^(?:(?:no|actually|sorry),? )?(?:i meant|that was|it was|count (?:that|it) as|mark (?:that|it) as|change (?:that|the last report) to) (?:a )?(hold|held|success|slip|miss)(?:,? not (?:a )?(hold|held|success|slip|miss))?(?: (today|yesterday))?$/.exec(q);
 const held=w=>/^(?:hold|held|success)$/.test(w);
 if(outcome)return {held:held(outcome[1]),invalid:!!outcome[2]&&held(outcome[1])===held(outcome[2]),date:outcome[3]};
 const said=/^(?:(?:no|actually|sorry),? (?:i meant )?|i meant )i (?:actually )?(stuck to it|kept it|followed it|broke it|slipped|missed it|chased|overtraded|revenge traded|rushed|did(?:n'?t| not) (?:chase|overtrade|revenge trade|rush|stick to it|follow it))(?: (today|yesterday))?$/.exec(q);
 if(!said)return null;
 const phrase=said[1];
 return {held:/^(?:stuck|kept|followed|did(?:n'?t| not) (?:chase|overtrade|revenge trade|rush))/.test(phrase),topic:tagsOf(phrase)[0],date:said[2]};
}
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

const forgetTail='(?: (?:any ?more|please|for me|from (?:your |the )?(?:coach(?:ing)? )?(?:memory|list)))*$';
const forgetRequest=new RegExp('^(forget|delete|remove|drop|erase|scrap|wipe|clear|get rid of|stop (?:tracking|remembering|keeping)|don\'?t (?:remember|keep|track)) (?:about )?(.+?)'+forgetTail);
const takeOffList=new RegExp('^(take) (.+?) (?:off|out)(?: of)?(?: (?:your |the )?(?:memory|list))?'+forgetTail);
function create({u,store,now=()=>Date.now(),other,forgetOther}){
 const KEY='aureum.saturn.coach.v1:'+u;
 let pending=null,last=null,shown=null,undo=null,count=0,listed=0,justSaved=null,basis=null,pausedReflection=null;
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
 function load(strict=false){
  const s=blank();
  try{const r=JSON.parse(store().getItem(KEY));if(r&&Array.isArray(r.items)){Object.assign(s,r);
   s.items=r.items.filter(i=>i&&NAME[i.kind]&&fit(i.text)&&Number.isInteger(i.id)).map(i=>({...i,days:(i.days||[]).filter(Number.isInteger),kept:(i.kept||[]).filter(Number.isInteger),works:fit(i.works)?i.works:''}));
   s.declined=r.declined&&typeof r.declined==='object'?r.declined:{};
   s.every=EVERY[r.every]?Number(r.every):1;s.focus=s.items.some(i=>i.id===r.focus)?r.focus:0;}}catch{if(strict)return null;}
  return s;
 }
 // Routing an unrelated sentence should never open private memory. Load on
 // first field access, including a write-only preference change, so saves
 // still serialize the full record. No snapshot survives the synchronous turn.
 function turnRecord(){
  let loaded=false;
  const ensure=target=>{
   if(!loaded){Object.assign(target,load());loaded=true;}
   return target;
  };
  return new Proxy(Object.create(null),{
   get:(target,key)=>ensure(target)[key],
   set(target,key,value){ensure(target)[key]=value;return true;},
   ownKeys:target=>Reflect.ownKeys(ensure(target))
  });
 }
 function save(s){try{store().setItem(KEY,JSON.stringify(s));return true;}catch{return false;}}
 const say=text=>({private:true,text});
 const failed=()=>say('I couldn’t save that on this device. Nothing changed.');
 const point=i=>{if(i)last={id:i.id,at:now(),goalText:i.kind==='goal'?i.text:null,pointTurn:count,pointText:i.text};return i;};
 const referred=s=>last&&now()-last.at<RECENT?s.items.find(i=>i.id===last.id):null;
 const line=(s,i,n)=>{const {slips,held:kept}=reviewDays(i,day(),30),seen=slips.length,held=kept.length;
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
 const matchesKind=(i,kind)=>!kind||i.kind===kind||kind==='habit'&&i.kind==='mistake';
 const ofKind=(s,kind)=>s.items.filter(i=>matchesKind(i,kind));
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
 // A historical edit addresses an existing report by the global memory
 // number. Bind the date and contents at preview, even for relative dates.
 const correctionReply=/^(?:confirm (?:the )?correction|cancel (?:the )?correction|(?:show|review|repeat) (?:the )?correction)$/;
 function correctionChoice(q){
  if(pending?.type!=='reportEdit')return null;
  if(/^(?:use|choose|preview) (?:that|the) (?:alternative|other correction)$/.test(q))return {mode:'use'};
  if(/^(?:keep|restore) (?:the )?(?:original|current) correction$/.test(q))return {mode:q.includes('original')?'original':'keep'};
  if(/^(?:undo (?:the )?correction edit|previous correction|go back to (?:the )?previous correction)$/.test(q))return {mode:'back'};
  if(/^(?:show|compare|explain) (?:the )?(?:correction options|possible outcomes|alternative correction)$/.test(q))return {mode:'options'};
  if(/^(?:show (?:the )?(?:affected week|weekly impact)|would (?:this|that) change (?:my )?weekly target)$/.test(q))return {mode:'week'};
  if(/^(?:show (?:the )?(?:last 30 days|30[ -]day impact)|would (?:this|that) change (?:my )?30[ -]day record)$/.test(q))return {mode:'month'};
  if(/^(?:(?:can|could) i still (?:reach|meet|hit) (?:the |my )?(?:weekly )?(?:target|goal)(?: this week)?|how many (?:more )?days (?:do|would) i (?:still )?need|show (?:the )?remaining target)$/.test(q))return {mode:'forecast',view:'target'};
  if(/^(?:show (?:me )?(?:the |a )?(?:remaining days|realistic schedule|revised schedule|open dates)|when (?:could i finish|would i need to start))$/.test(q))return {mode:'forecast',view:'schedule'};
  if(/^(?:which dates (?:are unclear|need checking|could still change that)|show (?:the )?(?:unresolved dates|uncertain days))$/.test(q))return {mode:'forecast',view:'unclear'};
  const skip=/^(?:what if i (?:skip|miss)|could i skip|leave out) (today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?: this week)?$/.exec(q);
  if(skip)return {mode:'forecast',view:'schedule',skip:skip[1]};
  if(/^(?:show (?:the |my )?(?:current streak|active run)|what (?:would|will) my current streak be)$/.test(q))return {mode:'forecast',view:'active'};
  if(/^(?:show (?:the )?(?:repeat pattern|repeated runs|repeat dates)|would (?:this|that) change (?:my |the )?(?:repeat pattern|recurring mistakes))$/.test(q))return {mode:'forecast',view:'repeat'};
  if(/^(?:show (?:the |my )?(?:recovery pattern|recovery dates|next[ -]day recoveries)|how often (?:did|would) i recover)$/.test(q))return {mode:'forecast',view:'recovery'};
  if(/^(?:show (?:the )?(?:weekday impact|same weekdays)|would (?:this|that) change (?:my |the )?weekday pattern)$/.test(q))return {mode:'forecast',view:'weekday'};
  if(/^(?:show (?:the |my )?(?:report coverage|reporting gaps|missing dates)|how complete (?:are (?:my |the )?reports|would (?:my |the )?reports be))$/.test(q))return {mode:'forecast',view:'coverage'};
  const nav=/^(?:(?:show|find|check) (?:the )?)?(first|next|previous|last) (?:conflict|conflicting report)$/.exec(q);
  if(nav)return {mode:'conflict',move:nav[1]};
  const change=/^(?:(?:actually|sorry|no),? )?(?:(what if (?:i|we) (?:used|chose|marked)|i meant|use|make it|change (?:it|the correction) to|correct) )(today|yesterday|[1-9]\d? days? ago|\d{4}-\d{2}-\d{2}|that (?:day|date|report)|the selected (?:day|date|report)|met|missed|avoided|slipped|slip|unreported|unknown)(?: (?:to |as )?(met|missed|avoided|slipped|slip|unreported|unknown))?(?: instead)?$/.exec(q);
  if(change)return {mode:'change',trial:change[1].startsWith('what if'),label:change[2],target:change[3]};
  return null;
 }
 const reportDate=(label,today)=>label==='today'?today:label==='yesterday'?today-1:label.endsWith(' ago')?today-parseInt(label,10):Date.parse(label+'T00:00:00Z')/DAY;
 const isoReport=d=>new Date(d*DAY).toISOString().slice(0,10);
 function correctionDraft(item,n,label,target,today){
  const date=reportDate(label,today);
  if(!Number.isInteger(date)||label.includes('-')&&isoReport(date)!==label||!Number.isInteger(item.at)||date<item.at||date>today)
   return {error:'Choose a real date between the start of tracking and today.'};
  const goal=item.kind==='goal',positive=goal?'met':'avoided',negative=goal?'missed':'slip';
  const result=target==='slipped'?'slip':target==='unknown'?'unreported':target;
  if(![positive,negative,'unreported'].includes(result))return {error:'Choose “'+positive+'”, “'+negative+'” or “unreported”.'};
  const good=item.kept.includes(date),bad=item.days.includes(date);
  if(!good&&!bad)return {error:'There is no report for that date to correct.'};
  const old=good&&bad?'conflicting reports':good?positive:negative;
  if(result===old)return {error:'That outcome is already recorded.'};
  const field=result===positive?'kept':result===negative?'days':null;
  if(field&&!item[field].includes(date)&&item[field].length>=60)return {error:'This change would displace another stored day.'};
  return {date,field,result,summary:item.kind+' '+n+' “'+item.text+'” on '+isoReport(date)+' • '+old+' → '+result+'.'};
 }
 function correctionPeriod(item,p,week){
  const start=week?p.date-(weekday(p.date)+6)%7:p.today-29,end=week?Math.min(p.today,start+6):p.today;
  if(p.date<start)return 'The edited report is outside the last 30 days. Those totals stay unchanged.';
  const target=week&&item.kind==='goal'&&weeklyDays(item.text);
  const first=Math.max(start,item.at),goal=item.kind==='goal';
  const count=after=>{
   let yes=0,no=0,unknown=0,conflict=0;
   for(let t=first;t<=end;t++){
    const change=after&&t===p.date;
    const good=change?p.field==='kept':item.kept.includes(t),bad=change?p.field==='days':item.days.includes(t);
    if(good&&bad)conflict++;else if(good)yes++;else if(bad)no++;else unknown++;
   }
   const need=target?Math.max(0,target-yes):null;
   return yes+(goal?' met, ':' avoided, ')+no+(goal?' missed, ':' slips, ')+unknown+' unreported, '+conflict+' conflicting'+
    (target?' · '+(need?need+' short of '+target+' recorded days':'target reached on recorded days'):'');
  };
  return isoReport(first)+' to '+isoReport(end)+' • '+count(false)+' → '+count(true)+'. Gaps and conflicts count toward neither outcome.'+
   (target?' This uses the current weekly goal wording.':'');
 }
 function correctionView(q){
  if(/^(?:what (?:would|will) (?:that|this|it) change|how would (?:that|this|it) affect (?:my )?(?:progress|reports|numbers)|(?:show|explain|preview) (?:me )?(?:the )?(?:correction )?impact)$/.test(q))return 'impact';
  if(/^(?:would (?:that|this|it) (?:break|change|extend) (?:my |the )?streak|(?:show|compare|explain) (?:the |my )?(?:affected )?streaks?)$/.test(q))return 'runs';
  if(/^(?:how (?:would|does) (?:that|this|it) (?:affect|change) (?:my )?repeats|(?:show|explain|compare) (?:the )?(?:affected |adjacent )?(?:pairs|transitions|repeats))$/.test(q))return 'links';
  const nav=/^(?:(?:show|inspect|review) (?:the )?)?(previous|next|first|last|original|selected|corrected) (report|day|date)$/.exec(q);
  return nav&&{move:nav[1],recorded:nav[2]==='report'};
 }
 // Compare the same saved dates and never treat an unreported day as success.
 // The only changes to adjacent-day transitions can be on either side of the edit.
 function correctionEvidence(item,p,view){
  const goal=item.kind==='goal',good=goal?'met':'avoided',bad=goal?'missed':'slip';
  const stamp=d=>new Date(d*DAY).toISOString().slice(0,10);
  const positive=new Set(item.kept),negative=new Set(item.days);
  const dates=[...new Set([...positive,...negative])].filter(d=>d>=item.at&&d<=p.today).sort((a,b)=>a-b);
  const status=(d,after=false)=>{
   if(d<item.at||d>p.today)return 'outside tracking';
   if(after&&d===p.date)return p.field==='kept'?good:p.field==='days'?bad:'unreported';
   return positive.has(d)?negative.has(d)?'conflicting':good:negative.has(d)?bad:'unreported';
  };
  const clear=x=>x===good||x===bad;
  const snapshot=after=>{
   let yes=0,no=0,conflicts=0,longGood=0,longBad=0,size=0,prev;
   for(const d of dates){
    const value=status(d,after);
    if(value===good)yes++;
    if(value===bad)no++;
    if(value==='conflicting')conflicts++;
    size=clear(value)?prev===d-1&&status(prev,after)===value?size+1:1:0;
    if(value===good)longGood=Math.max(longGood,size);
    if(value===bad)longBad=Math.max(longBad,size);
    prev=d;
   }
   return {yes,no,conflicts,longGood,longBad};
  };
  const before=snapshot(false),after=snapshot(true);
  const total=x=>x.yes+' '+good+', '+x.no+' '+bad+(!goal&&x.no!==1?'s':'')+', '+x.conflicts+' conflicting';
  const delta='Saved dates through '+stamp(p.today)+' • '+total(before)+' → '+total(after)+'.';
  if(view==='brief')return delta;
  const rows=['Preview only • '+p.summary];
  if(view==='impact'){
   rows.push(delta,'Clear reports • '+(before.yes+before.no)+' → '+(after.yes+after.no)+'. Conflicting and unreported days count toward neither outcome.');
   rows.push('Say “show affected streaks”, “show adjacent pairs” or “previous report”.');
  }else if(view==='runs'){
   const local=after=>{
    const value=status(p.date,after);
    if(!clear(value))return value+' breaks continuity';
    let from=p.date,to=p.date;
    while(status(from-1,after)===value)from--;
    while(status(to+1,after)===value)to++;
    return value+' on '+(to-from+1)+' consecutive '+(to===from?'day':'days')+' ('+stamp(from)+' to '+stamp(to)+')';
   };
   rows.push('At the edited date • '+local(false)+' → '+local(true)+'.',
    'Longest recorded runs in days • '+good+' '+before.longGood+' → '+after.longGood+', '+bad+' '+before.longBad+' → '+after.longBad+'. Gaps and conflicts split runs.');
  }else if(view==='links'){
   const pair=(d,after)=>{
    const a=status(d,after),b=status(d+1,after);
    if(!clear(a)||!clear(b))return 'unknown ('+a+', '+b+')';
    return a===bad?b===bad?'repeat':'recovery':b===bad?'setback':'maintained';
   };
   for(const d of [p.date-1,p.date])if(d>=item.at&&d<p.today)
    rows.push(stamp(d)+' to '+stamp(d+1)+' • '+pair(d,false)+' → '+pair(d,true)+'.');
   if(rows.length===1)rows.push('No adjacent day is within tracking yet.');
   rows.push('These are consecutive daily reports. Unknown pairs do not establish a repeat or a recovery.');
  }else{
   const current=p.cursor??p.date,back=view.move==='previous';
   const d=view.move==='first'?(view.recorded?dates[0]:item.at):view.move==='last'?(view.recorded?dates.at(-1):p.today):
    !back&&view.move!=='next'?p.date:view.recorded?back?dates.slice().reverse().find(t=>t<current):dates.find(t=>t>current):current+(back?-1:1);
   if(d==null||d<item.at||d>p.today)rows.push('No such date within tracking. I kept your position.');
   else{
    p.cursor=d;
    rows.push(stamp(d)+' • '+status(d)+(d===p.date?' → '+status(d,true):' (unchanged)')+'.');
    if(view.recorded&&Math.abs(d-current)>1)rows.push('The two dates are '+Math.abs(d-current)+' days apart.');
   }
   rows.push('Only '+stamp(p.date)+' is queued for correction. Say “previous day”, “next report” or “original date”.');
  }
  rows.push('Nothing changed. Say “confirm correction” or “cancel correction”.');
  return rows.join('\n');
 }
 // Reconstruct one alternative at a time. The trial is never stacked on the
 // pending correction, and neither reconstruction is passed to save().
 function correctionForecast(item,p,choice){
  const d=p.today,goal=item.kind==='goal',target=goal&&weeklyDays(item.text),view=choice.view;
  const variants=[{name:'Saved',row:item}];
  for(const [name,option] of [['Preview',p],['Alternative',p.trial]]){
   if(!option)continue;
   const row={...item};
   for(const field of ['days','kept']){
    row[field]=item[field].filter(t=>t!==option.date);
    if(field===option.field)row[field].push(option.date);
   }
   variants.push({name:name+' ('+isoReport(option.date)+' '+option.result+')',row});
  }
  const lines=['“'+item.text+'” • through '+isoReport(d)+'.'];
  const list=dates=>dates.length?[...dates].sort((a,b)=>a-b).map(isoReport).join(', '):'none';
  const good=goal?'met':'avoided',bad=goal?'missed':'slip';
  const finish=()=>lines.concat('Nothing changed.'+(p.hold?' Confirmation paused.':'')).join('\n');
  if(['target','schedule','unclear'].includes(view)){
   const monday=d-(weekday(d)+6)%7,sunday=monday+6;
   if(!target&&view!=='unclear'){
    lines.push(goal?'I need a weekly target in days, such as “review the checklist three days a week”. I cannot infer it from trades or sessions.':
      'A recurring mistake has no weekly target. Ask “show repeat pattern” or “show recovery dates”.');
    return finish();
   }
   lines.push('Current week • '+isoReport(monday)+' to '+isoReport(sunday)+(target?' • target '+target+' days.':'.'));
   if(p.date<monday)lines.push('The preview changes an earlier week. This week stays the same.');
   for(const {name,row} of variants){
    const {held,gaps,conflicts}=weekEvidence(row,monday,d);
    const need=Math.max(0,target-held.length),open=sunday-d+Number(gaps.includes(d));
    const past=gaps.filter(t=>t<d),unresolved=past.length+conflicts.length;
    if(view==='unclear'){
      lines.push(name+' • past gaps '+list(past)+' • conflicting '+list(conflicts)+(gaps.includes(d)?' • today is still open.':'.'));
      continue;
    }
    if(view==='schedule'){
      lines.push(name+' • '+weeklyPace({d,sunday,need,gaps,conflicts,skip:choice.skip}));
      continue;
    }
    const status=!need?'target reached':need<=open?'reachable on open dates alone':
      need<=open+unresolved?'also needs '+(need-open)+' unresolved days verified as met':
      'short by '+(need-open-unresolved)+' even if all unresolved days were met';
    lines.push(name+' • '+held.length+' met, '+need+' needed, '+open+' open • '+status+'.');
   }
   lines.push('Only unreported today and future dates are open. A missing past report is neither a miss nor a new chance.');
   return finish();
  }
  if(view==='active'){
   for(const {name,row} of variants){
    const yes=new Set(row.kept),no=new Set(row.days);
    const state=t=>t<item.at?'outside tracking':yes.has(t)?no.has(t)?'conflict':good:no.has(t)?bad:'gap';
    const end=state(d)==='gap'?d-1:d,value=state(end);
    if(value!==good&&value!==bad){lines.push(name+' • no verified current run ('+value+').');continue;}
    let start=end;
    while(state(start-1)===value)start--;
    lines.push(name+' • '+value+' on '+(end-start+1)+' consecutive '+(end===start?'day':'days')+' • '+isoReport(start)+' to '+isoReport(end)+(end<d?' • today unreported.':'.'));
   }
   lines.push('A gap or a conflict breaks the recorded run.');
   return finish();
  }
  const start=Math.max(item.at,d-27);
  lines.push('Recorded window • '+isoReport(start)+' to '+isoReport(d)+'.');
  if(p.date<start)lines.push('The proposed date is outside this window.');
  const weekdaysToCheck=[...new Set([p,p.trial].filter(Boolean).map(x=>weekday(x.date)))];
  for(const {name,row} of variants){
   const {slips,held,conflicts,missing}=reviewDays(row,d,28),negative=new Set(slips),positive=new Set(held);
   if(view==='coverage'){
    lines.push(name+' • '+(slips.length+held.length)+' of '+(d-start+1)+' clear • gaps '+list(missing)+' • conflicts '+list(conflicts)+'.');
   }else if(view==='weekday'){
    for(const index of weekdaysToCheck){
     const dates=[];
     for(let t=start;t<=d;t++)if(weekday(t)===index)dates.push(t);
     const hits=dates.filter(t=>negative.has(t)),clear=dates.filter(t=>negative.has(t)||positive.has(t));
     lines.push(name+' • '+weekdays[index]+' • '+hits.length+' '+bad+(!goal&&hits.length!==1?'s':'')+' out of '+clear.length+' clear, '+(dates.length-clear.length)+' unclear • '+list(hits)+'.'+
      (clear.length<2?' Too few clear reports to infer a weekday pattern.':''));
    }
   }else{
    const recovery=view==='recovery',events=[],runs=[];
    let known=0,unresolved=0;
    for(const t of slips){
     if(t===d)continue;
     if(!negative.has(t+1)&&!positive.has(t+1)){unresolved++;continue;}
     known++;
     if((recovery?positive:negative).has(t+1))events.push(t+1);
     if(!recovery&&negative.has(t+1)&&!negative.has(t-1))runs.push(t);
    }
    const label=recovery?events.length===1?'next-day recovery':'next-day recoveries':events.length===1?'next-day repeat':'next-day repeats';
    lines.push(name+' • '+events.length+' '+label+' out of '+known+' clear follow-ups • '+list(events)+'.'+
     (recovery?'':' Distinct repeated runs '+runs.length+'.')+' Unclear next days '+unresolved+'.'+(negative.has(d)?' Today has no next-day evidence yet.':'')+
     (!known?' No clear follow-up to assess.':''));
   }
  }
  lines.push('Only reported dates count. These comparisons do not establish a cause.');
  return finish();
 }
 function reviseCorrection(raw,item,p,choice){
  pending=p;
  const mode=choice.mode,question=/[?？\r\n]/.test(raw);
  const current={date:p.date,field:p.field,result:p.result,summary:p.summary};
  if(mode==='forecast')return say(correctionForecast(item,p,choice));
  const hold=message=>{
   p.hold=true;p.trial=null;
   return say(message+' Nothing changed. Confirmation paused. Give a corrected date and result or say “keep current correction”.');
  };
  if(mode==='conflict'){
   const conflicts=[...new Set(item.days)].filter(t=>t>=item.at&&t<=p.today&&item.kept.includes(t)).sort((a,b)=>a-b);
   const cursor=p.cursor??p.date;
   const date=choice.move==='first'?conflicts[0]:choice.move==='last'?conflicts.at(-1):
    choice.move==='next'?conflicts.find(t=>t>cursor):conflicts.reverse().find(t=>t<cursor);
   if(date==null){delete p.cursor;return say('No such conflicting report. The correction still refers to '+isoReport(p.date)+'. Nothing changed.');}
   p.cursor=date;
   return say(isoReport(date)+' • both outcomes were recorded for “'+item.text+'”. The correction still refers to '+isoReport(p.date)+'. Say “correct that report to '+(item.kind==='goal'?'met':'avoided')+'” to preview a change.');
  }
  if(mode==='week'||mode==='month'){
   const period=option=>option.summary+'\n'+correctionPeriod(item,{...option,today:p.today},mode==='week');
   return say('Preview only • '+period(p)+(p.trial?'\nAlternative • '+period(p.trial):'')+'\nNothing changed.'+(p.hold?' Confirmation paused.':''));
  }
  if(mode==='options'){
   const alternatives=(item.kind==='goal'?['met','missed','unreported']:['avoided','slip','unreported']).map(result=>{
    const draft=correctionDraft(item,p.n,isoReport(p.date),result,p.today);
    return result+' • '+(draft.error||correctionEvidence(item,{...draft,today:p.today},'brief'));
   });
   return say(['Current preview • '+p.summary,...alternatives,p.trial?'Alternative • '+p.trial.summary:'',
    'Nothing changed.'+(p.hold?' Confirmation paused.':'')].filter(Boolean).join('\n'));
  }
  let next;
  if(mode==='change'){
   const outcome=/^(?:met|missed|avoided|slipped|slip|unreported|unknown)$/.test(choice.label);
   if(outcome&&choice.target)return hold('Choose a single outcome.');
   const selected=/^(?:that |the selected )/.test(choice.label);
   if(selected&&p.cursor==null)return hold('Inspect a specific report first.');
   const label=outcome?isoReport(p.date):selected?isoReport(p.cursor):choice.label;
   next=correctionDraft(item,p.n,label,outcome?choice.label:choice.target||p.result,p.today);
   if(next.error)return hold(next.error);
  }else if(mode==='use')next=p.trial;
  else if(mode==='original')next=p.initial||current;
  else if(mode==='back')next=p.previous;
  else next=current;
  if(!next)return hold('No such correction is available.');
  if(question||choice.trial){
   if(mode==='change'){p.trial=next;p.hold=true;}
   return say('Alternative only • '+next.summary+' '+correctionEvidence(item,{...next,today:p.today},'brief')+
    ' Nothing changed.'+(p.trial?' Say “use that alternative” or “keep current correction”.':''));
  }
  if(next.summary!==current.summary){p.initial??=current;p.previous=current;}
  Object.assign(p,next,{cursor:next.date,hold:false,trial:null});
  return say('Preview • '+p.summary+' '+correctionEvidence(item,p,'brief')+' Nothing changed. Say “confirm correction” or “cancel correction”.');
 }
 function editReport(raw,q,s){
  const change=/^(?:correct|fix|change|amend) (?:my |the )?(?:(?:report|progress|entry) for )?(goal|mistake) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten) (?:report |entry )?(?:for |on )?(today|yesterday|[1-9]\d? days? ago|\d{4}-\d{2}-\d{2}) (?:to|as) (met|missed|avoided|slipped|slip|unreported|unknown)$/.exec(q);
  const confirm=/^confirm (?:the )?correction$/.test(q);
  if(change){
   pending=null;
   if(s.paused)return say('Memory is paused. Nothing changed.');
   const [,kind,number,label,target]=change;
   const n=Number(number)||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(number);
   const item=s.items[n-1],today=day();
   if(item?.kind!==kind||s.items.filter(i=>i.id===item.id).length!==1)
    return say('Use the '+kind+' number in “show memory”. Nothing changed.');
   const draft=correctionDraft(item,n,label,target,today);
   if(draft.error)return say(draft.error+' Nothing changed.');
   const proposed={type:'reportEdit',n,...draft,today,at:now(),snapshot:JSON.stringify(s.items)};
   const {summary}=draft;
   const impact=correctionEvidence(item,proposed,'brief');
   if(/[?？\r\n]/.test(raw))return say('That would change '+summary+' '+impact+' Nothing queued.');
   pending=proposed;
   return say('Preview • '+summary+' '+impact+' Say “show impact”, “confirm correction” or “cancel correction”.');
  }
  if(pending?.type!=='reportEdit')return confirm?say('No current correction to confirm. Nothing changed.'):null;
  const p=pending,choice=correctionChoice(q);
  pending=null;
  if(NO.test(q)||/^cancel (?:the )?correction$/.test(q))return say('Correction cancelled. Nothing changed.');
  const view=correctionView(q);
  if(!view&&!choice&&!correctionReply.test(q)&&!YES.test(q))return null;
  if(s.paused||day()!==p.today||now()<p.at||now()-p.at>=WAIT||JSON.stringify(s.items)!==p.snapshot)
   return say('That correction expired or your records changed. Nothing changed.');
  if(choice)return reviseCorrection(raw,s.items[p.n-1],p,choice);
  if(view){
   pending=p;
   const text=correctionEvidence(s.items[p.n-1],p,view);
   return say(p.hold?text.replace('Say “confirm correction” or “cancel correction”.','Confirmation paused. Choose an outcome first.'):text);
  }
  if(p.hold){
   pending=p;
   return say('Confirmation paused. Nothing changed. Current preview • '+p.summary+(p.trial?'\nAlternative • '+p.trial.summary:'')+
    '\nSay “keep current correction”'+(p.trial?' or “use that alternative”':'')+' before confirming.');
  }
  if(!confirm||/[?？\r\n]/.test(raw)){
   pending=p;
   return say('Preview • '+p.summary+' Nothing changed. Say “confirm correction” to apply it.');
  }
  const item=s.items[p.n-1],before={days:item.days,kept:item.kept};
  for(const key of ['days','kept']){
   item[key]=item[key].filter(d=>d!==p.date);
   if(p.field===key)item[key].push(p.date);
   item[key].sort((a,b)=>a-b);
  }
  if(!save(s))return failed();
  basis=last=shown=null;
  undo={what:'reportEdit',id:item.id,date:p.date,before,snapshot:JSON.stringify(item),at:now(),n:count};
  return say('Corrected '+p.summary+' Say “undo that” immediately to restore the original report.');
 }
 function log(s,item,held,date=day(),move=null){
  if(s.paused)return say('My memory is paused, so I did not log that. Say “resume memory” first.');
  const today=day(),label=date===today?'today':date===today-1?'yesterday':when(date);
  if(date<item.at)return say('I started tracking “'+item.text+'” on '+when(item.at)+'. I left earlier days unchanged.');
  const before={days:item.days,kept:item.kept},source=move?.original||before;
  const what=held?'kept':'days',other=held?'days':'kept';
  if(move&&move.date!==date&&(source[what].includes(date)||source[other].includes(date)))
   return say('There is already a report for '+label+'. I left both days unchanged. You can still undo the last entry.');
  if(before[what].includes(date)&&!before[other].includes(date)){
   point(item);
   return say(label[0].toUpperCase()+label.slice(1)+' is already counted for “'+item.text+'”. I count days, not times.');
  }
  item[other]=source[other].filter(d=>d!==date);
  item[what]=[...new Set([...source[what],date])].sort((a,b)=>a-b).slice(-60);
  if(!save(s))return failed();
  point(item);
  rememberBasis('checkin',[{n:s.items.indexOf(item)+1,stamp:basisStamp(item)}]);
  basis.date=date;
  undo={id:item.id,at:now(),what,date,before,original:source,snapshot:JSON.stringify(item),n:count};
  const n=reviewDays(item,today,14)[held?'held':'slips'].length,tail=' Say “undo that” straight away if I have it wrong.';
  if(held)return say('Good. Counted '+label+' as held for “'+item.text+'”: '+n+(n===1?' day':' days')+' in the last 14.'+tail);
  return say('Noted for '+label+' against “'+item.text+'”: '+n+(n===1?' day':' days')+' in the last 14.'+(item.works?' Last time you said this helps: '+item.works+'.':s.length==='short'?'':' What would help you next time? Start with “what helps is…”.')+tail);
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
 // Count reported calendar days, ignoring duplicate and future records.
 const dates=(entries,end,width)=>[...new Set(entries.filter(d=>d>end-width&&d<=end))].sort((a,b)=>b-a);
 const seenDays=i=>reviewDays(i,day(),14).slips.length;
 // Conflicting reports are unknown. Neither a gap nor a duplicate should extend a streak.
 function reported(i,d){
  const {slips,held}=reviewDays(i,d,14);
  return {slips,held};
 }
 // Calendar keys already encode local dates. Use UTC here so daylight saving
 // never shifts a stored report onto the neighbouring weekday.
 const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const weekday=d=>new Date(d*DAY).getUTCDay();
 function weekdayEvidence(i,d,index){
  if(i.kind!=='mistake'||!Number.isInteger(i.at))return null;
  const first=d-1-(weekday(d-1)-index+7)%7;
  const sample=[0,1,2,3].map(n=>first-7*n).filter(x=>x>=i.at);
  const slips=[],held=[],unknown=[];
  for(const x of sample){
   const missed=i.days.includes(x),kept=i.kept.includes(x);
   (missed===kept?unknown:missed?slips:held).push(x);
  }
  const name=weekdays[index],clear=slips.length+held.length;
  const label=slips.length+' of '+clear+' reported '+name+(clear===1?'':'s');
  return {name,index,slips,held,unknown,label,recurs:slips.length>=2&&slips.length>held.length};
 }
 // Compare each saved mistake with itself. Adding unrelated mistakes would
 // give disproportionate weight to days when several things were logged.
 function weekdayOverview(s,q){
  const request=/^(?:(?:show|review|compare) (?:the |my )?weekday patterns? for|(?:on )?(?:which|what) (?:week)?days? do i (?:repeat|make)) (?:my )?mistake (?:number )?#?([1-9]\d*)$/.exec(q);
  const survey=/^(?:which (?:week)?days do i (?:slip|make mistakes|repeat mistakes)(?: (?:the )?most)?|(?:show|review) (?:my )?mistakes by weekday)$/.test(q);
  const all=/^(?:show (?:me )?all (?:7|seven) days|(?:compare|show) (?:all )?weekdays|which days should i watch for that mistake)$/.test(q);
  const compare=/^compare (monday|tuesday|wednesday|thursday|friday|saturday|sunday)s? (?:and|with|vs\.?|versus) (monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?$/.exec(q);
  const next=/^(?:when (?:is|are) (?:the |those )?next (?:one|ones|repeat days)|what should i watch for next week)$/.test(q);
  const prior=last?.weekdayReview,d=day();
  if(!request&&!survey&&(!(all||compare||next)||!prior||prior.day!==d||count-prior.turn>1||now()<last.at||now()-last.at>=RECENT))return null;
  if(s.paused){last=null;return say('Coaching memory is paused. Resume it to compare weekday reports.');}
  const evidence=i=>[1,2,3,4,5,6,0].map(index=>weekdayEvidence(i,d,index)).filter(Boolean);
  const repeat=rows=>rows.filter(e=>e.recurs).sort((a,b)=>b.slips.length-a.slips.length);
  const leaders=rows=>rows.filter(e=>e.slips.length===rows[0]?.slips.length);
  const summary=rows=>leaders(rows).map(e=>e.label).join(' and ');
  const scope='I compared the last four completed occurrences of each weekday since tracking began. Missing and conflicting reports don’t count.';
  const remember=(i,index)=>{point(i);last.weekdayReview={index,turn:count,day:d,text:i.text,saved:i.at};};
  if(survey){
   const list=[];
   s.items.forEach((i,n)=>{
    if(i.kind!=='mistake')return;
    const rows=repeat(evidence(i));
    if(rows.length)list.push({i,n:n+1,rows});
   });
   if(!list.length){last=null;return say('No recurring weekday yet. I look for two or more reported slips and more slips than avoided days for the same mistake. '+scope);}
   if(list.length===1)remember(list[0].i,list[0].rows[0].index);
   else last=null;
   return say(['Most reported slip days for each recurring mistake',...list.map(({i,n,rows})=>n+'. “'+i.text+'” — '+summary(rows)+'.'),
    scope,'For details say “show weekday patterns for mistake '+list[0].n+'”.'].join('\n'));
  }
  const i=request?s.items[Number(request[1])-1]:referred(s);
  if(request&&i?.kind!=='mistake'){last=null;return say('That number does not identify a saved mistake. Say “show my mistakes” to check the numbers.');}
  if(!request&&(!i||i.kind!=='mistake'||i.text!==prior.text||prior.saved!==undefined&&i.at!==prior.saved))return null;
  const rows=evidence(i),repeated=repeat(rows);
  if(!rows.length){last=null;return say('I need a tracking start date before I can compare weekdays.');}
  const focus=repeated[0]||rows.find(e=>e.slips.length+e.held.length)||rows[0];
  remember(i,focus.index);
  if(next){
   if(!repeated.length)return say('There are no recurring weekdays to flag for “'+i.text+'”.');
   const start=q.endsWith('next week')?d+7-(weekday(d)+6)%7:d+1;
   const dates=repeated.map(e=>({e,t:start+(e.index-weekday(start)+7)%7})).sort((a,b)=>a.t-b.t);
   remember(i,dates[0].e.index);
   return say(['Upcoming dates for “'+i.text+'”',...dates.map(({e,t})=>e.name+' '+when(t)+' — previously '+e.label+'.'),
    ...(i.works?['You said this helps — '+i.works+'.']:[]),'These are calendar dates, not predictions. No reminder was set.'].join('\n'));
  }
  const detail=e=>e.name+' — '+(e.slips.length+e.held.length+e.unknown.length?
    e.slips.length+(e.slips.length===1?' slip':' slips')+(e.slips.length?' ('+e.slips.map(when).join(', ')+')':'')+
    ', '+e.held.length+' avoided, '+e.unknown.length+' unknown.':'no completed dates since tracking began.');
  if(compare){
   const [a,b]=compare.slice(1).map(word=>rows.find(e=>e.name.toLowerCase()===word));
   if(a===b)return say('Name two different days to compare.');
   remember(i,a.index);
   const total=e=>e.slips.length+e.held.length;
   const result=!total(a)||!total(b)?'I need at least one clear report for each day.':
    a.slips.length===b.slips.length?'Both have the same number of reported slips.':
    (a.slips.length>b.slips.length?a:b).name+' has more reported slips.';
   return say(['“'+i.text+'”',detail(a),detail(b),result+(total(a)!==total(b)?' Report counts differ.':''),scope].join('\n'));
  }
  return say(['“'+i.text+'”',repeated.length?'Most reported slips among recurring days — '+summary(repeated)+'.':
   'No clear repeat. I need two reported slips and more slips than avoided days.',...rows.map(detail),scope,
   'Ask “what about '+focus.name+'?” for dates or compare two days by name.'].join('\n'));
 }
 function weekdayReview(s,q){
  const ask=/^(?:what|which) mistakes? (?:do i (?:repeat|make)|recur|repeat|happen) (?:on )?(today|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?)$/.exec(q);
  const detail=/^(?:which (?:weekday )?dates (?:did you count|was that)|show (?:me )?(?:the )?weekday evidence|how many (?:reports|days) were missing|what helped (?:on those days|with that mistake))$/.test(q);
  const next=/^(?:and|what about|how about) (?:on )?(mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?)$/.exec(q);
  const prior=last?.weekdayReview;
  if(!ask&&(!(detail||next)||!prior||now()<last.at||now()-last.at>=RECENT||count-prior.turn>1||prior.day!==day()))return null;
  if(s.paused)return say('Coaching memory is paused. Resume it to review weekday reports.');
  const d=day(),word=ask?.[1]||next?.[1];
  const index=!word?prior.index:word==='today'?weekday(d):weekdays.findIndex(x=>x.toLowerCase()===word.replace(/s$/,''));
  let item,ev;
  if(ask){
   const matches=ranked(s).map(i=>({i,e:weekdayEvidence(i,d,index)})).filter(x=>x.e?.recurs)
    .sort((a,b)=>b.e.slips.length-a.e.slips.length||a.e.held.length-b.e.held.length);
   if(!matches.length){last=null;return say('No clear repeat across the last four completed '+weekdays[index]+'s. I need at least two reported slips and more slips than avoided days. Missing or conflicting reports don’t count.');}
   item=matches[0].i;ev=matches[0].e;
   if(matches.length>1){
    point(item);last.weekdayReview={index,turn:count,day:d,text:item.text,saved:item.at};
    return say(matches.map(({i,e})=>'“'+i.text+'” on '+e.label+'.').join('\n')+'\nOnly the last four completed '+ev.name+'s count. Missing and conflicting reports are unknown. Ask for weekday evidence for the first mistake.');
   }
  }else{
   item=referred(s);
   if(!item||item.text!==prior.text||item.kind!=='mistake'||item.at!==prior.saved)return null;
   ev=weekdayEvidence(item,d,index);
   if(!ev)return null;
  }
  point(item);last.weekdayReview={index,turn:count,day:d,text:item.text,saved:item.at};
  const datesOf=xs=>xs.map(when).join(', ')||'none';
  const lines=['“'+item.text+'” — '+(ev.slips.length+ev.held.length?ev.label:'no clear reports for '+ev.name)+' in the last four completed weeks.',
   'Reported slips — '+datesOf(ev.slips)+'. Avoided — '+datesOf(ev.held)+'.',
   'Missing or conflicting since saving — '+datesOf(ev.unknown)+'.'];
  if(!ev.recurs)lines.push('Too little evidence for a recurring weekday pattern.');
  if(item.works)lines.push('You said this helps — '+item.works+'. I don’t know which days you used it.');
  return say(lines.join('\n'));
 }
 // Reports are per calendar day. A number of sessions or trades cannot be
 // reconstructed from those records, even if the goal also mentions a week.
 function weeklyDays(text){
  const q=clean(text).toLowerCase();
  const match=/^(.+?) (?:at least )?([1-7]|one|two|three|four|five|six|seven) days? (?:a week|per week|each week|every week|weekly)$/.exec(q);
  if(!match||/\b(?:no|not|never|avoid|skip|stop|instead|except|under|over|exactly|maximum|most|more than|less than|up to|only|or|to|days?|week|weekly|times?)$|(?:\d|one|two|three|four|five|six|seven)\s*(?:-|–|—|\bor\b|\bto\b)$/.test(match[1])||
     /\b(?:not|never|don't|limit|maximum|at most|no more|up to|fewer than|days?|weeks?|weekly|times?)\b/.test(match[1]))return null;
  return Number(match[2])||['','one','two','three','four','five','six','seven'].indexOf(match[2]);
 }
 // Only unreported today and future dates are open. Past gaps may change
 // the evidence, but never turn them into future chances or assumed misses.
 function weeklyPace({d,sunday,need,gaps,conflicts,skip}){
  const label=t=>weekdays[weekday(t)]+' '+when(t);
  if(sunday<d)return 'That week is over. Ask “what about this week?” for a new plan.';
  if(!need)return 'The weekly target is already met. No extra days are required.';
  let omit=null;
  if(skip){
   const index=weekdays.findIndex(w=>w.toLowerCase()===skip);
   omit=skip==='today'?d:skip==='tomorrow'?d+1:sunday-6+(index+6)%7;
   if(omit<d||omit>sunday)return 'That date is outside the rest of this week. Choose today through Sunday.';
   if(omit===d&&!gaps.includes(d))return 'Today already has a report. Check “show weekly evidence” before replacing it.';
  }
  const open=[];
  for(let t=d;t<=sunday;t++)if(t!==omit&&(t>d||gaps.includes(t)))open.push(t);
  const lines=[];
  if(omit!==null)lines.push('Leaving out '+label(omit)+' for this example. No reports changed.');
  if(open[0]===d)lines.push('Today is still open and unconfirmed.');
  const spare=open.length-need;
  if(spare<0){
   lines.push('You need '+need+' more, but only '+open.length+' open '+(open.length===1?'day remains':'days remain')+'.');
   const unclear=[...gaps.filter(t=>t<d),...conflicts].sort((a,b)=>a-b);
   if(unclear.length>=-spare)lines.push('That would also require '+(-spare)+' confirmed '+(spare===-1?'day':'days')+' from unresolved reports — '+unclear.map(when).join(', ')+'.');
   else lines.push('The available dates fall short by '+(-spare-unclear.length)+' even if all unresolved reports count.');
  }else{
   lines.push(spare?'You can leave '+spare+' open '+(spare===1?'day':'days')+' unused.':'Every open day would count toward the target. You need them all.');
   lines.push('Earliest possible finish — '+label(open[need-1])+'. Latest possible start — '+label(open[spare])+'.');
   lines.push('One possible schedule — '+open.slice(0,need).map(label).join(', ')+'.');
  }
  return lines.join('\n');
 }
 // Compare the same weekdays, separately for each entry. A missing Monday
 // in one week excludes both Mondays for that entry, never for other entries.
 function compareDebriefs(rows,monday,end,filter,detail){
  const lines=['Weekly debrief comparison · '+when(monday-7)+' to '+when(end-7)+' → '+when(monday)+' to '+when(end),
   'Only weekdays with one clear report in each week count.'];
  const selected=detail?rows.filter(r=>r.n===Number(detail[2])&&r.i.kind===detail[1]):rows;
  if(!selected.length)return say('Choose a goal or mistake number from this debrief.');
  for(const r of selected){
   const {i,goal}=r;
   const status=t=>{
    if(t<i.at)return 'before tracking';
    const good=i.kept.includes(t),bad=i.days.includes(t);
    return good&&bad?'conflicting':good?(goal?'met':'avoided'):bad?(goal?'missed':'slip'):'unreported';
   };
   const positive=goal?'met':'avoided',pairs=[],excluded=[];
   for(let t=monday;t<=end;t++){
    const before=status(t-7),after=status(t);
    const row={before,after,label:weekdays[weekday(t)]+' · '+when(t-7)+' '+before+' → '+when(t)+' '+after};
    const clear=value=>['met','missed','avoided','slip'].includes(value);
    (clear(before)&&clear(after)?pairs:excluded).push(row);
   }
   const n=pairs.length,old=pairs.filter(p=>p.before===positive).length,recent=pairs.filter(p=>p.after===positive).length;
   const changes=pairs.filter(p=>p.before!==p.after),up=changes.filter(p=>p.after===positive).length;
   const text=n?(goal?'goal met':'mistake avoided')+' on '+old+' → '+recent+' of '+n+' matched '+(n===1?'weekday':'weekdays')+
    '. '+up+' improved, '+(changes.length-up)+' worsened, '+(n-changes.length)+' unchanged.':'no matched weekdays.';
   lines.push(r.title+' — '+text+(excluded.length?' '+excluded.length+' excluded.':''));
   if(detail||filter){
    const show=filter==='gaps'?excluded:filter==='changes'?changes:filter==='matched'?pairs:[...pairs,...excluded];
    lines.push(...(show.length?show.map(p=>p.label):[filter==='gaps'?'No exclusions.':filter==='changes'?'No confirmed changes.':'No comparable dates.']));
   }
  }
  if(!detail&&!filter)lines.push('Ask “which weekdays changed?”, “show excluded weekdays” or “show dates for '+rows[0].i.kind+' '+rows[0].n+'”.');
  return say(lines.join('\n'));
 }
 // A local calendar week, with one outcome per saved item per date.
 // Never infer a cause from a goal and mistake occurring on the same day.
 function personalDebrief(s,q){
  const request=/^(?:(?:show|give|read)(?: me)? )?(?:my |a |the )?(?:personal |coaching )?weekly debrief(?: for (this|last) week)?$|^(?:debrief|review) (?:my )?(goals and mistakes|mistakes and goals)(?: (this|last) week)?$/.exec(q);
  const prior=last?.debrief,d=day();
  const direct=/^(?:compare (?:my |the )?weekly debriefs|compare (?:my )?(?:goals and mistakes|mistakes and goals) (?:this week (?:with|to) last week|week over week)|(?:show (?:me )?)?(?:my )?week[- ]over[- ]week debrief)$/.test(q);
  const compare=/^(?:compare (?:it |that |this )?(?:with|to) (?:the (?:previous week|week before)|last week)|what changed since last week)$/.test(q);
  const filter=prior?.comparison&&(/^(?:which (?:weekdays|days) changed|show (?:the )?changed weekdays)$/.test(q)?'changes':
   /^(?:show (?:the )?excluded weekdays|which weekdays were excluded)$/.test(q)?'gaps':
   /^(?:show (?:the )?matched weekdays|which weekdays did you compare)$/.test(q)?'matched':null);
  const week=/^(?:what about|how about|show me) (this|last) week$/.exec(q);
  const detail=/^(?:show|give|read|explain)(?: me)? (?:the )?(?:debrief )?(?:dates|reports|evidence) for (goal|mistake) (?:number )?#?([1-9]\d*)$/.exec(q);
  const byDay=/^(?:what happened (?:on )?|show (?:me )?)(monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?:'s reports)?$/.exec(q);
  const next=/^(?:why (?:that|this) (?:step|suggestion)|what should i focus on next|what is my next step)$/.test(q);
  if(!request&&!direct&&(!(week||detail||byDay||next||compare||filter)||!prior||prior.day!==d||count-prior.turn>1||now()<last.at||now()-last.at>=RECENT))return null;
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to see your debrief.');}
  const identity=JSON.stringify([s.focus,s.items.map(i=>[i.id,i.kind,i.at,i.text,i.days,i.kept,i.works])]);
  if(!request&&!direct&&identity!==prior.identity){last=null;return say('Your reports or focus changed. Ask for a fresh weekly debrief.');}
  const previous=!direct&&!(compare&&q.endsWith('last week'))&&(request?request[1]||request[3]:week?.[1]||prior.week)==='last';
  const monday=d-(weekday(d)+6)%7-(previous?7:0),end=Math.min(d,monday+6);
  const rows=[];
  s.items.forEach((i,index)=>{
   if(!['goal','mistake'].includes(i.kind)||!Number.isInteger(i.at)||i.at>end)return;
   const goal=i.kind==='goal',dates={positive:[],negative:[],unknown:[],conflict:[]};
   for(let t=Math.max(i.at,monday);t<=end;t++){
    const good=i.kept.includes(t),bad=i.days.includes(t);
    dates[good&&bad?'conflict':good?'positive':bad?'negative':'unknown'].push(t);
   }
   const target=goal?weeklyDays(i.text):null;
   rows.push({i,n:index+1,title:(goal?'Goal ':'Mistake ')+(index+1)+' “'+i.text+'”',goal,dates,target});
  });
  const heading='Personal debrief · '+when(monday)+' to '+when(end);
  if(!rows.length){last=null;return say(heading+'\nNo goals or mistakes with a confirmed tracking date by then.');}
  last={at:now(),debrief:{day:d,turn:count,identity,week:previous?'last':'this'}};
  if(direct||compare||filter||detail&&prior?.comparison){
   last.debrief.comparison=true;
   return compareDebriefs(rows,monday,end,filter,detail);
  }
  const names=r=>[r.goal?'Met':'Avoided',r.goal?'Missed':'Slip','No report','Conflicting'];
  const list=a=>a.map(when).join(', ')||'none';
  if(detail){
   const r=rows.find(x=>x.n===Number(detail[2])&&x.i.kind===detail[1]);
   if(!r)return say('Use the goal or mistake number from the weekly debrief.');
   return say([heading,r.title,...Object.values(r.dates).map((a,j)=>names(r)[j]+' — '+list(a))].join('\n'));
  }
  if(byDay){
   const t=monday+(weekdays.findIndex(w=>w.toLowerCase()===byDay[1])+6)%7;
   if(t>end)return say(when(t)+' is still ahead. There are no reports to review yet.');
   const lines=rows.filter(r=>r.i.at<=t).map(r=>r.title+' — '+names(r)[Object.values(r.dates).findIndex(a=>a.includes(t))]+'.');
   return say(when(t)+'\n'+(lines.join('\n')||'Tracking had not started for these items.'));
  }
  // Prefer the user's explicitly selected focus. Past weeks only invite review.
  const ordered=rows.slice().sort((a,b)=>Number(b.i.id===s.focus)-Number(a.i.id===s.focus));
  function action(){
   for(const r of ordered){
    const {i,title,dates,target}=r;
    if(dates.conflict.length)return title+' has conflicting reports for '+when(dates.conflict.at(-1))+'. Check that date before counting it.';
    if(!r.goal&&dates.negative.length&&i.works)return title+' was reported on '+when(dates.negative.at(-1))+'. Review what you said helps — '+i.works+'.';
    if(!previous&&target&&dates.positive.length<target){
     const need=target-dates.positive.length,open=monday+6-d+Number(dates.unknown.includes(d));
     if(need<=open)return title+' needs '+need+' more confirmed '+(need===1?'day':'days')+'. Ask “can I still reach goal '+r.n+' this week?” for possible dates.';
    }
    if(dates.negative.length)return 'Review '+title+' on '+when(dates.negative.at(-1))+', its latest reported '+(r.goal?'miss':'slip')+' that week.';
    if(!previous&&dates.unknown.includes(d)&&(!target||dates.positive.length<target))return 'Check in on '+title+'. There is no report for today yet.';
   }
   return 'Review the dates for '+ordered[0].title+' before changing your plan. Unreported days are unknown.';
  }
  const step='Next step — '+action();
  if(next)return say(heading+'\n'+step);
  const summary=rows.map(r=>{
   const {positive,negative,unknown,conflict}=r.dates;
   const good=r.target?positive.length+' of '+r.target+' target days confirmed':positive.length+(r.goal?' met':' avoided');
   return r.title+' — '+good+', '+negative.length+(r.goal?' missed':negative.length===1?' slip':' slips')+', '+unknown.length+' unreported, '+conflict.length+' conflicting.';
  });
  return say([heading,...summary,step,'Ask “show dates for '+rows[0].i.kind+' '+rows[0].n+'” or “what happened on Monday?”'].join('\n'));
 }
 function weekEvidence(goal,monday,d){
  const first=Math.max(monday,goal.at),end=Math.min(monday+6,d),held=[],missed=[],gaps=[],conflicts=[];
  for(let date=first;date<=end;date++){
   const met=goal.kept.includes(date),slipped=goal.days.includes(date);
   (met&&slipped?conflicts:met?held:slipped?missed:gaps).push(date);
  }
  return {first,end,held,missed,gaps,conflicts};
 }
 // Reapply today's target to the same completed weeks. Earlier goal wording
 // is not versioned, so this is a comparison, never a historical score edit.
 // Compare weeks at the start of the same weekday. Never use the later
 // outcome to decide whether an earlier week is a match.
 function paceEvidence(goal,d,target){
  const offset=(weekday(d)+6)%7,monday=d-offset;
  const prefix=start=>weekEvidence(goal,start,start+offset-1);
  const clear=w=>!w.gaps.length&&!w.conflicts.length;
  const current=prefix(monday),eligible=goal.at<=monday&&clear(current),rows=[];
  for(let start=monday-28;start<monday;start+=7){
   const before=prefix(start),full=weekEvidence(goal,start,start+6);
   const reason=start<goal.at?'tracking began later':!clear(before)?'unclear early reports':
    !eligible?'current start unavailable':before.held.length!==current.held.length?'different starting count':'';
   const outcome=full.held.length>=target?'met':7-full.missed.length<target?'missed':'uncertain';
   rows.push({start,before,full,reason,outcome,later:full.held.filter(x=>x>=start+offset)});
  }
  const matches=rows.filter(r=>!r.reason),today=weekEvidence(goal,monday,d);
  const open=6-offset+Number(today.gaps.includes(d)),need=Math.max(0,target-today.held.length);
  return {current,eligible,rows,matches,today,open,need,offset};
 }
 function paceRequest(q){
  const open=/^(?:compare (?:my |this )?(?:weekly )?pace|show (?:me )?similar weeks|find (?:weeks with )?(?:the )?same start) for (?:my )?(?:weekly )?goal (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(open)return {n:Number(open[1])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(open[1])};
  if(!last?.pace)return null;
  if(/^(?:show|repeat|explain) (?:the |those )?(?:similar weeks|pace matches)$/.test(q))return {view:'matches'};
  if(/^(?:why were weeks excluded|show (?:the )?pace exclusions)$/.test(q))return {view:'exclusions'};
  if(/^(?:which days helped|show (?:the )?remaining day patterns)$/.test(q))return {view:'days'};
  if(/^(?:use|map|try) (?:that|this|the same) (?:week|pattern|schedule)(?: this week)?$/.test(q))return {view:'map'};
  const pick=/^(?:show |inspect |explain )?(?:the )?(first|last|next|previous|current) (?:(met|missed|uncertain) )?(?:similar|matching) week$/.exec(q);
  if(pick)return {view:'pick',move:pick[1],filter:pick[2]};
  return null;
 }
 function paceReview(s,req){
  const prior=last?.pace,d=day(),t=now(),n=req.n||prior.n,goal=s.items[n-1];
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused.');}
  if(!req.n&&(prior.day!==d||t<prior.at||t-prior.at>=WAIT||count-prior.turn>1||basisStamp(goal)!==prior.stamp)){
   last=null;return say('That pace review expired or the reports changed. Ask for a new pace comparison.');
  }
  const target=goal?.kind==='goal'&&weeklyDays(goal.text);
  if(!target||!Number.isInteger(goal.at)||goal.at>d)return say('Choose a saved goal with one weekly day target.');
  const {current,eligible,rows,matches,today,open,need,offset}=paceEvidence(goal,d,target);
  const state=req.n?{n,day:d,stamp:basisStamp(goal),at:t}:{...prior};
  if(req.n)point(goal);
  state.turn=count;last.pace=state;
  const dates=arr=>arr.map(when).join(', ')||'none';
  const lines=['Goal '+n+' • “'+goal.text+'”. '+today.held.length+' of '+target+' confirmed. '+need+' still needed, '+open+' open dates.'];
  if(!eligible)lines.push('No reliable starting comparison. '+(goal.at>d-offset?'Tracking began after Monday.':
   'Missing • '+dates(current.gaps)+'. Conflicting • '+dates(current.conflicts)+'.'));
  else lines.push('Before '+weekdays[weekday(d)]+' • '+current.held.length+' confirmed. '+matches.length+' matching weeks among the last four. Same count, possibly different days.');
  const describe=r=>when(r.start)+' • '+r.outcome+' • '+r.full.held.length+' confirmed, at most '+(7-r.full.missed.length)+'.';
  if(req.view==='exclusions'){
   for(const r of rows.filter(r=>r.reason))lines.push(when(r.start)+' • '+r.reason+(r.reason==='unclear early reports'?
    '. Missing • '+dates(r.before.gaps)+'. Conflicting • '+dates(r.before.conflicts):'')+'.');
   if(matches.length===4)lines.push('No weeks excluded.');
  }else if(!matches.length)lines.push('Say “show pace exclusions” for details.');
  else if(req.view==='days'){
   for(let j=offset;j<7;j++){
    const held=matches.filter(r=>r.full.held.includes(r.start+j)).length;
    const missed=matches.filter(r=>r.full.missed.includes(r.start+j)).length;
    lines.push(weekdays[weekday(d+j-offset)]+' • '+held+' confirmed, '+missed+' missed, '+(matches.length-held-missed)+' unclear.');
   }
   lines.push('These are reports, not evidence that a particular weekday caused success.');
  }else if(req.view==='pick'||req.view==='map'){
   const filter=req.filter||(['next','previous'].includes(req.move)?state.filter:null);
   const options=matches.filter(r=>!filter||r.outcome===filter);
   const selected=req.move==='first'?options[0]:req.move==='last'?options.at(-1):
    req.move==='next'?options.find(r=>r.start>(state.start??-Infinity)):
    req.move==='previous'?options.slice().reverse().find(r=>r.start<(state.start??Infinity)):options.find(r=>r.start===state.start);
   if(!selected)return say('No matching week there. Selection unchanged. Try “first matching week”.');
   state.start=selected.start;
   if(req.move&&req.move!=='current')state.filter=filter;
   lines.push(describe(selected),'Later confirmations • '+dates(selected.later)+'. Missing • '+dates(selected.full.gaps)+'. Conflicting • '+dates(selected.full.conflicts)+'.');
   if(req.view==='map'){
    const mapped=selected.later.map(x=>d+x-selected.start-offset).filter(x=>x>d||today.gaps.includes(x)).slice(0,need);
    lines.push(!need?'Your target is already confirmed.':'Same weekday options • '+dates(mapped)+'. '+(need-mapped.length)+' more needed beyond those dates.');
    if(need&&goal.works)lines.push('You said “'+goal.works+'” helps. Would it fit this week?');
    lines.push('No reports or reminders changed.');
   }else lines.push('Try “map that week”.');
  }else lines.push(...matches.map(describe),'Try “first matching week”, “which days helped?” or “show pace exclusions”.');
  return say(lines.join('\n'));
 }
 function weeklyHistoryRequest(q){
  const open=/^(?:how (?:often|many weeks) did i (?:meet|hit|reach|keep)|(?:show|review|compare) (?:my )?(?:weekly history|past weeks|last four weeks|last 4 weeks) for) (?:my )?(?:weekly )?goal (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)(?: (?:over|in) (?:the )?(?:last |past )?(?:four|4) (?:completed )?weeks)?$/.exec(q);
  if(open)return {n:Number(open[1])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(open[1])};
  if(!last?.weeklyHistory)return null;
  const trial=/^(?:what if (?:i aimed for|my target (?:was|were)|it (?:was|were)|i tried)|what about|try|compare (?:it )?with) ([a-z]+|\d+) days?(?: (?:a|per|each) week| weekly)?(?: instead)?$/.exec(q);
  if(trial)return {trial:Number(trial[1])||'zero one two three four five six seven'.split(' ').indexOf(trial[1])};
  if(/^(?:what if i aimed for|try) one (more|fewer|less) day(?: a week)?$/.test(q))return {by:q.includes('more')?1:-1};
  if(/^(?:back to|use|restore|show) (?:the |my )?(?:original|saved) (?:weekly )?target$/.test(q))return {reset:true};
  if(/^(?:which weeks (?:would )?change(?:d)?|compare (?:it )?(?:with|to) (?:the |my )?(?:saved|original) target)$/.test(q))return {view:'compare'};
  if(/^(?:when did i (?:hit|reach|meet) (?:it|the target)|show (?:the )?target dates)$/.test(q))return {view:'timing'};
  if(/^(?:which reports (?:would|could) (?:matter|change (?:it|the result))|show (?:the )?uncertain weeks)$/.test(q))return {view:'missing'};
  if(/^(?:compare (?:all )?weekly targets|show (?:all )?(?:the )?target options)$/.test(q))return {view:'options'};
  const pick=/^(?:(?:show|explain|review) (?:me )?(?:the )?)?(first|last|latest|previous|next|current) (?:(met|successful|missed|uncertain|changed) )?week(?: in (?:the |this )?review)?$/.exec(q);
  if(pick&&(pick[2]||q.includes('review')||last.weeklyHistory.selected!=null&&!/^(?:last|next|previous) week$/.test(q)))
   return {view:'pick',move:pick[1],filter:pick[2]==='successful'?'met':pick[2]};
  return null;
 }
 function weeklyHistory(s,req){
  const prior=last?.weeklyHistory,n=req.n||prior.n,d=day(),t=now(),goal=s.items[n-1];
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused.');}
  if(!req.n&&(prior.day!==d||t<prior.at||t-prior.at>=WAIT||count-prior.turn>1||basisStamp(goal)!==prior.stamp)){
   last=null;return say('That comparison expired or the reports changed. Ask for a new weekly history.');
  }
  const original=goal?.kind==='goal'&&weeklyDays(goal.text);
  if(!original||!Number.isInteger(goal.at)||goal.at>d){
   last=null;return say('Choose a saved goal with one weekly day target, like “journal three days a week”. Say “show goals” for its number.');
  }
  const monday=d-(weekday(d)+6)%7,rows=[];
  for(let start=monday-28;start<monday;start+=7){
   if(start<goal.at)continue;
   const week=weekEvidence(goal,start,d);
   rows.push({...week,min:week.held.length,max:7-week.missed.length});
  }
  if(!rows.length){last=null;return say('No full Monday to Sunday week since this goal was saved. The current week and partial weeks are excluded.');}
  const state=req.n?{n,at:t,day:d,stamp:basisStamp(goal),target:original}:{...prior};
  state.turn=count;
  last={at:state.at,weeklyHistory:state};
  const target=req.reset?original:req.by?state.target+req.by:req.trial??state.target;
  if(!Number.isInteger(target)||target<1||target>7)return say('Try 1 to 7 days per week. Your comparison is unchanged.');
  if(target!==state.target){delete state.selected;delete state.filter;}
  state.target=target;
  const status=(w,k=target)=>w.min>=k?'met':w.max<k?'missed':'uncertain';
  const duration=k=>k+' day'+(k===1?'':'s');
  const range=w=>when(w.first)+' – '+when(w.end);
  const dates=days=>days.map(when).join(', ')||'none';
  const totals=k=>{
   const num=name=>rows.filter(w=>status(w,k)===name).length;
   return num('met')+' met, '+num('missed')+' missed, '+num('uncertain')+' uncertain';
  };
  const changed=w=>status(w)!==status(w,original);
  const lines=['Goal '+n+' “'+goal.text+'” • '+(target===original?'Saved target':'Trial target')+' '+duration(target)+' per week.',
    rows.length+' of the last 4 completed weeks tracked from Monday. '+totals(target)+'.'];
  if(req.view==='options'){
   for(let k=1;k<=7;k++)lines.push(duration(k)+' • '+totals(k)+(k===original?' (saved)':k===target?' (trial)':'')+'.');
  }else if(req.view==='compare'){
   lines.push('Saved '+duration(original)+' → '+(target===original?'same target':'trial '+duration(target))+'.');
   for(const w of rows.filter(changed))lines.push(range(w)+' • '+status(w,original)+' → '+status(w)+'.');
   if(!rows.some(changed))lines.push('No weeks changed classification.');
  }else if(req.view==='timing'){
   for(const w of rows.filter(w=>status(w)==='met')){
    const date=w.held[target-1];
    lines.push(range(w)+' • confirmed by '+weekdays[weekday(date)]+' '+when(date)+
      ([...w.gaps,...w.conflicts].some(x=>x<date)?'. Earlier reports are incomplete.':'.'));
   }
   if(!rows.some(w=>status(w)==='met'))lines.push('No week has enough clear reports to confirm this target.');
  }else if(req.view==='missing'){
   for(const w of rows.filter(w=>status(w)==='uncertain')){
    const need=target-w.min;
    lines.push(range(w)+' • '+need+' more confirmed '+(need===1?'day':'days')+' needed. Missing • '+dates(w.gaps)+'. Conflicting • '+dates(w.conflicts)+'.');
   }
   if(!rows.some(w=>status(w)==='uncertain'))lines.push('Unknown days cannot change these weekly outcomes.');
  }else if(req.view==='pick'){
   const filter=req.filter||state.filter,ids=rows.map((w,i)=>(!filter||(filter==='changed'?changed(w):status(w)===filter))?i:-1).filter(i=>i>=0);
   const i=req.move==='first'?ids[0]:req.move==='next'?ids.find(x=>x>(state.selected??-1)):
     req.move==='previous'?ids.slice().reverse().find(x=>x<(state.selected??rows.length)):
     req.move==='current'?ids.includes(state.selected)?state.selected:undefined:ids.at(-1);
   if(i==null)return say('No matching week in that direction. The selection is unchanged.');
   state.selected=i;state.filter=filter;
   const w=rows[i];
   lines.push(range(w)+' • '+status(w)+'. Confirmed days '+w.min+', at most '+w.max+'.',
     'Met • '+dates(w.held)+'. Missed • '+dates(w.missed)+'.','Missing • '+dates(w.gaps)+'. Conflicting • '+dates(w.conflicts)+'.');
   if(goal.works&&status(w)==='missed')lines.push('For your next check-in, you said this helps — '+goal.works+'.');
  }else{
   for(const w of rows)lines.push(range(w)+' • '+status(w)+' • '+w.min+' confirmed, at most '+w.max+'.');
   if(s.length!=='short')lines.push('Try “first missed week”, “which reports would matter?” or “what if I aimed for one more day?”');
  }
  lines.push('Applied to the same recorded weeks. Missing and conflicting days are unknown. Nothing saved.');
  return say(lines.join('\n'));
 }
 // Weekday exclusions are scenario inputs only. Never convert them into
 // missed reports or roll an expired weekday into the following week.
 function availableWeek(q,d,sunday,prior){
  const direct=/^(?:plan|rank|compare|prioriti[sz]e) (?:my )?weekly goals (?:without|excluding|if i (?:miss|skip)|if i'm (?:busy|unavailable)(?: on)?) (.+)$/.exec(q);
  const replace=/^(?:what if i (?:skip|miss)|what if i'm (?:busy|unavailable)(?: on)?|i'm (?:busy|unavailable)(?: on)?|exclude|skip) (.+)$/.exec(q);
  const add=/^(?:also (?:skip|exclude)|add(?= .+ to (?:my )?unavailable days$)) (.+?)(?: to (?:my )?unavailable days)?$/.exec(q);
  const undo=/^(?:make (.+) available(?: again)?|(?:restore|bring back) (.+))$/.exec(q);
  const reset=/^(?:clear (?:the |my )?(?:excluded|unavailable) days|use all (?:remaining )?days again)$/.test(q);
  if(!direct&&!replace&&!add&&!undo&&!reset)return null;
  if(reset)return {days:[]};
  const input=direct?.[1]||replace?.[1]||add?.[1]||undo[1]||undo[2];
  if(!direct&&!/\b(?:today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)\b/.test(input))return null;
  const dates=new Set(direct||replace?[]:prior?.days||[]);
  const tokens=input.split(/\s*,\s*(?:and )?| and /);
  for(const token of tokens){
   const index=weekdays.findIndex(w=>w.toLowerCase()===token);
   const weekend=/^(?:the )?weekend$/.test(token);
   if(index<0&&!weekend&&token!=='today'&&token!=='tomorrow')return {direct,error:'Name each day separately, for example “Friday and Sunday”.'};
   const t=token==='today'?d:token==='tomorrow'?d+1:sunday-6+(index+6)%7;
   if(!weekend&&(t<d||t>sunday))return {direct,error:'Choose dates between today and Sunday. I cannot change a past week or include next week.'};
   for(const day of weekend?[sunday-1,sunday].filter(x=>x>=d):[t]){
    if(undo)dates.delete(day);else dates.add(day);
   }
  }
  return {direct,days:[...dates].sort((a,b)=>a-b)};
 }
 // Rank only goals achievable on remaining open days. A shortfall that
 // depends on unconfirmed history deserves a separate review.
 function weeklyPriorities(s,q){
  const ask=/^(?:(?:prioriti[sz]e|rank|compare) (?:my )?weekly goals(?: by (?:urgency|spare days))?|which (?:weekly )?goals? (?:has|have) (?:the )?(?:least|fewest) (?:spare days|days to spare)|which (?:of my )?(?:weekly )?goals? should i (?:focus on|prioriti[sz]e|do first)(?: this week)?|which (?:weekly )?goals? can i still (?:meet|reach|hit) this week)$/.test(q);
  const prior=last?.priorities,d=day(),monday=d-(weekday(d)+6)%7,sunday=monday+6;
  const risk=/^(?:(?:which (?:of my )?(?:weekly )?goals? (?:is|are) (?:most )?at risk|which (?:of my )?(?:weekly )?goals? (?:might i miss|could i miss)|show (?:me )?(?:my )?at[- ]risk (?:weekly )?goals)(?: this week)?|rank (?:my )?weekly goals by risk)$/.test(q);
  const riskFollow=/^(?:which (?:ones?|of those) (?:is|are) (?:most )?at risk|what(?:'s| is) at risk)$/.test(q);
  const detail=/^(?:why|explain|what about|how about|break down|show (?:me )?(?:the )?evidence for) (?:my )?goal (?:number )?#?([1-9]\d*)$/.exec(q);
  const reason=/^(?:why (?:that one|is (?:it|that goal) at risk)|how did you work that out|show (?:me )?the dates for (?:it|that one)|how many days does (?:it|that one) need)$/.test(q);
  const rescue=/^(?:which (?:one |single )?day (?:should|could|can) i (?:free up|bring back|restore)|which day would (?:help|make the (?:biggest|most) difference)(?: the most)?|what if i (?:free up|restore) one day)$/.test(q);
  const live=prior&&prior.day===d&&count-prior.turn<=1&&now()>=last.at&&now()-last.at<RECENT;
  const scenario=availableWeek(q,d,sunday,prior),fresh=ask||scenario?.direct||risk&&!live;
  const calendar=/^(?:show (?:me )?(?:the |my )?(?:combined |weekly )?schedule|plan (?:them|all my goals) together)$/.test(q);
  const review=/^(?:which (?:goals|reports) need (?:checking|review)|show (?:me )?(?:the )?unresolved (?:reports|dates)|what needs checking)$/.test(q);
  const today=/^(?:which (?:ones|goals) need (?:me )?today|what (?:needs doing|must i do) today|which (?:ones|goals) (?:can|could) wait)$/.test(q);
  const explain=/^(?:why (?:that goal|those goals|that order)|show (?:me )?(?:the )?priority (?:dates|evidence)|which goals are tied)$/.test(q);
  const plan=/^(?:plan (?:for )?(?:the )?(?:top|most urgent|first) goal|plan (?:for )?goal (?:number )?#?([1-9]\d*))$/.exec(q);
  if(!fresh&&(!(review||today||explain||plan||calendar||scenario||risk||riskFollow||detail||reason||rescue)||!live))return null;
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to compare weekly goals.');}
  const identity=JSON.stringify(s.items.map(i=>i.kind==='goal'?[i.id,i.text,i.at,i.kept,i.days]:null));
  if(!fresh&&identity!==prior.identity){last=null;return say('Your goal reports changed. Ask “rank my weekly goals” for a fresh comparison.');}
  if(scenario?.error){last=null;return say(scenario.error+' Ask “plan my weekly goals without Friday and Sunday” with the intended dates. No reports changed.');}
  const days=scenario?.days||(fresh?[]:prior.days),rows=[],excluded=[];
  s.items.forEach((goal,index)=>{
   if(goal.kind!=='goal')return;
   const n=index+1,target=weeklyDays(goal.text);
   if(!target||!Number.isInteger(goal.at)||goal.at>d){excluded.push(n);return;}
   const {held,missed,gaps,conflicts}=weekEvidence(goal,monday,d);
   const need=Math.max(0,target-held.length),available=gaps.includes(d)&&!days.includes(d),slots=[];
   for(let t=d;t<=sunday;t++)if((t>d||available)&&!days.includes(t))slots.push(t);
   const open=slots.length,spare=open-need;
   const past=gaps.filter(t=>t<d),unresolved=past.length+conflicts.length;
   rows.push({n,label:'Goal '+n+' “'+goal.text+'”',target,held,missed,need,available,open,spare,past,conflicts,unresolved,slots});
  });
  if(!rows.length){last=null;return say('I need a goal with a clear weekly day count and tracking date, such as “journal three days a week”.');}
  const active=rows.filter(r=>r.need&&r.spare>=0).sort((a,b)=>a.spare-b.spare||a.n-b.n);
  const leaders=active.filter(r=>r.spare===active[0]?.spare);
  const list=xs=>xs.map(r=>'Goal '+r.n).join(', ')||'none';
  const dates=xs=>xs.map(when).join(', ')||'none';
  last={at:now(),priorities:{day:d,turn:count,identity,days}};
  const note=days.length?'Unavailable in this example — '+dates(days)+'. Existing reports still count.':'Using all remaining days.';
  if(risk||riskFollow){
   const lines=[note,'Based on confirmed days through '+when(d)+', with the weekly deadline on '+when(sunday)+'.'];
   const groups=[
    ['Cannot reach the target even if unresolved days count',rows.filter(r=>r.spare+r.unresolved<0)],
    ['Need past or conflicting reports checked to stay in reach',rows.filter(r=>r.spare<0&&r.spare+r.unresolved>=0)],
    ['Need every remaining open day on current reports',active.filter(r=>!r.spare)],
    ['Have spare days',active.filter(r=>r.spare>0)],
    ['Target met',rows.filter(r=>!r.need)]
   ];
   for(const [label,group] of groups)if(group.length)lines.push(label+' — '+list(group)+'.');
   if(excluded.length)lines.push('No clear weekly target or tracking date — goal numbers '+excluded.join(', ')+'.');
   const urgent=groups.slice(0,3).find(([,group])=>group.length)?.[1]||[];
   if(urgent.length===1)last.priorities.focus=urgent[0].n;
   if(urgent.length)lines.push('Ask “why goal '+urgent[0].n+'?” to see the dates.');
   return say(lines.join('\n'));
  }
  if(detail||reason){
   const r=rows.find(row=>row.n===(detail?Number(detail[1]):prior.focus));
   if(!r)return say('Which goal do you mean? Choose a number from this comparison — '+list(rows)+'.');
   last.priorities.focus=r.n;
   const lines=[r.label,note,r.held.length+' of '+r.target+' confirmed. '+r.need+' more needed, '+r.open+' open.',
    'Confirmed — '+dates(r.held)+'. Reported misses — '+dates(r.missed)+'.',
    'Earlier unreported dates — '+dates(r.past)+'. Conflicting dates — '+dates(r.conflicts)+'.',
    'Open dates — '+dates(r.slots)+'.'];
   if(!r.need)lines.push('Already met.');
   else if(r.spare>=0)lines.push(r.spare+' spare. Latest start '+when(r.slots[r.spare])+'.');
   else if(-r.spare<=r.unresolved)lines.push('Even using every open date, I still need '+(-r.spare)+' more confirmed from unresolved reports.');
   else lines.push('Even counting every unresolved report and open date leaves a shortfall of '+(-r.spare-r.unresolved)+'.');
   return say(lines.join('\n'));
  }
  if(rescue){
   if(!days.length)return say('No days are excluded in this comparison. Nothing needs restoring.');
   // A reported or disputed today is not an extra opportunity, even if it
   // appears on the user's hypothetical list of unavailable days.
   const options=days.map(t=>{
    const gains=rows.filter(r=>r.need&&(t!==d||!r.held.includes(d)&&!r.missed.includes(d)&&!r.conflicts.includes(d)));
    return {t,reachable:gains.filter(r=>r.spare===-1),buffer:gains.filter(r=>!r.spare),closer:gains.filter(r=>r.spare< -1)};
   });
   const rank=(a,b)=>b.reachable.length-a.reachable.length||b.buffer.length-a.buffer.length||b.closer.length-a.closer.length;
   options.sort(rank);
   const top=options[0],best=options.filter(x=>rank(top,x)===0);
   if(!top.reachable.length&&!top.buffer.length&&!top.closer.length)return say('Restoring one date would not change which goals are short or have no spare days. Your plan is unchanged.');
   return say([best.length>1?'Equally helpful options — '+dates(best.map(x=>x.t))+'.':'Most helpful date — '+when(top.t)+'.',
    'Back in reach on open days alone — '+list(top.reachable)+'.',
    'Gain a spare day — '+list(top.buffer)+'.',
    'One day closer but still short on open days — '+list(top.closer)+'.',
    'This is a comparison only. Say “make '+weekdays[weekday(top.t)]+' available again” to revise the example.'].join('\n'));
  }
  if(plan){
   if(!plan[1]&&leaders.length!==1)return say(leaders.length?'Tied — '+list(leaders)+'. Choose a number, for example “plan goal '+leaders[0].n+'”.':'No single reachable goal remains. Ask “which reports need checking?”');
   const n=plan[1]?Number(plan[1]):leaders[0].n;
   if(!rows.some(r=>r.n===n))return say('Choose a weekly goal from this comparison — '+list(rows)+'.');
   last.priorities.focus=n;
   if(days.length){
    const r=rows.find(row=>row.n===n);
    return say([note,r.label,!r.need?'Already met.':r.spare>=0?'One possible schedule — '+dates(r.slots.slice(0,r.need))+'.':
     'Needs '+r.need+' days with only '+r.open+' open. '+(r.unresolved>=-r.spare?'Check unresolved dates — '+dates([...r.past,...r.conflicts])+'.':'Even resolving the gaps would leave a shortfall.')].join('\n'));
   }
   const comparison=last.priorities,reply=weeklyProgress(s,'can i still reach goal '+n);
   if(last?.weekly)last.priorities=comparison;
   return reply;
  }
  const lines=['Weekly goals through Sunday '+when(sunday)+'. Each goal is counted separately.'];
  if(days.length||scenario)lines.push(note+' Nothing scheduled or logged.');
  if(calendar){
   lines.push('One possible schedule for reachable goals. Several goals can share a date. I have no time estimates for them.');
   for(let t=d;t<=sunday;t++){
    const picks=active.filter(r=>r.slots.slice(0,r.need).includes(t));
    if(picks.length)lines.push(weekdays[weekday(t)]+' '+when(t)+' — '+list(picks)+'.');
   }
  }else if(today&&days.includes(d)){
   lines.push('Today is excluded. No new activity is assumed for today.');
  }else if(today){
   lines.push('Need today to stay achievable on open days — '+list(active.filter(r=>r.available&&!r.spare))+'.',
    (days.includes(d+1)?'Can wait for the next available day':'Can wait until tomorrow')+' — '+list(active.filter(r=>r.available&&r.spare>0))+'.',
    'Already reported today and still reachable — '+list(active.filter(r=>!r.available))+'.');
  }else if(review){
   const uncertain=rows.filter(r=>r.need&&r.unresolved);
   if(!uncertain.length)lines.push('No unresolved past or conflicting reports on unfinished goals.');
   for(const r of uncertain)lines.push(r.label+' — past dates without reports '+dates(r.past)+'. Conflicting dates '+dates(r.conflicts)+'.');
  }else{
   lines.push(leaders.length?(leaders.length>1?'Tied for fewest spare days — ':'Fewest spare days — ')+list(leaders)+'.':'No remaining goal is reachable on open days alone.');
   for(const r of active){
    lines.push(r.label+' — '+r.need+' more needed, '+r.open+' open, '+r.spare+' spare. Latest start '+when(r.slots[r.spare])+'.');
    if(explain)lines.push('Confirmed — '+dates(r.held)+'. Today '+(days.includes(d)?'is excluded':r.available?'is open':'is already reported')+'.');
   }
  }
  for(const r of rows.filter(r=>r.spare<0)){
   const shortage=-r.spare;
   lines.push(r.label+' — '+(shortage<=r.unresolved?'needs '+shortage+' confirmed from unresolved reports even if every open day counts.':
    'short by '+(shortage-r.unresolved)+' even if all unresolved reports and open days count.'));
  }
  const complete=rows.filter(r=>!r.need);
  if(complete.length)lines.push('Already met — '+list(complete)+'.');
  if(excluded.length)lines.push('No clear weekly day count or tracking date — goal numbers '+excluded.join(', ')+'.');
  if(ask&&s.length!=='short')lines.push('Ask “what needs doing today?” or “which reports need checking?”');
  return say(lines.join('\n'));
 }
 function weeklyProgress(s,q){
  const ask=/^(?:show (?:me )?(?:my )?weekly progress (?:for|on)|check (?:my )?weekly target for|am i on track (?:for|with)|how many (?:more )?days do i need for|did i meet) (?:my )?goal (?:number )?#?([1-9]\d*)(?: (this|last) week)?$/.exec(q);
  const review=/^(?:review|check|how am i doing (?:on|with)) (?:my )?goal (?:number )?#?([1-9]\d*) (this|last) week$/.exec(q);
  const switchWeek=/^(?:and|what about|how about) (last|this) week$/.exec(q);
  const detail=/^(?:which days (?:did you count|are missing|are unreported)|show (?:me )?(?:the )?weekly evidence|how many (?:more )?days (?:do i need|are left))$/.test(q);
  const plan=/^(?:can i still (?:meet|reach|hit)|plan the rest of (?:the|this) week for|when can i (?:finish|reach)) (?:my )?goal (?:number )?#?([1-9]\d*)(?: this week)?$/.exec(q);
  const off=/^(?:what if i (?:miss|skip)|can i skip|can i take(?= \w+ off$)) (today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?: off)?$/.exec(q);
  const pace=plan||off||/^(?:can i still (?:make it|meet it|reach it|hit it|catch up)|how many days can i (?:miss|skip)|when (?:can i finish|do i need to start)|which days (?:can|should) i use|plan the rest of (?:this|the) week)$/.test(q);
  const prior=last?.weekly,request=ask||review||plan,d=day();
  if(!request&&(!(switchWeek||detail||pace)||!prior||prior.day!==d||count-prior.turn>1||now()<last.at||now()-last.at>=RECENT))return null;
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to check weekly targets.');}
  const goal=request?s.items[Number(request[1])-1]:referred(s);
  if(goal?.kind!=='goal'||!request&&(goal.text!==last.goalText||goal.at!==prior.saved)){
   last=null;
   return say('Choose a saved coaching goal by number. Say “show goals” to check.');
  }
  const target=weeklyDays(goal.text);
  if(!target){
   if(review&&review[2]==='this')return null;
   last=null;
   return say('I can count reported days for a goal like “journal three days a week”. I need one clear weekly day target.');
  }
  if(!Number.isInteger(goal.at)||goal.at>d)return say('I can’t verify when tracking began for this goal.');
  const previous=(request?.[2]||switchWeek?.[1]||(request||q==='plan the rest of this week'?'this':prior.week))==='last';
  const monday=d-(weekday(d)+6)%7-(previous?7:0),sunday=monday+6;
  const {first,end,held,missed,gaps,conflicts}=weekEvidence(goal,monday,d),remaining=Math.max(0,sunday-d);
  point(goal);last.weekly={turn:count,week:previous?'last':'this',day:d,saved:goal.at};
  const lines=['“'+goal.text+'”','Monday '+when(monday)+' to Sunday '+when(sunday)+'.'];
  if(first>end)return say(lines.join('\n')+'\nTracking had not started that week.');
  if(first>monday)lines.push('Tracking began '+when(first)+'. Earlier days are excluded.');
  const need=Math.max(0,target-held.length);
  lines.push(held.length+' of '+target+' target days confirmed. '+missed.length+' reported misses, '+gaps.length+' unreported, '+conflicts.length+' conflicting.');
  if(pace)return say(lines.join('\n')+'\n'+weeklyPace({d,sunday,need,gaps,conflicts,skip:off?.[1]}));
  if(!need)lines.push('You reached your weekly target.');
  else if(remaining>=need)lines.push('You need '+need+' more confirmed '+(need===1?'day':'days')+'. '+remaining+' calendar '+(remaining===1?'day remains':'days remain')+' after today.');
  else if(gaps.length+conflicts.length||first>monday)lines.push('I can’t confirm the target from the available reports. '+need+' more confirmed '+(need===1?'day is':'days are')+' needed, with '+remaining+' future days this week.');
  else lines.push(remaining?'The remaining calendar days alone cannot cover the gap.':'The reported days fell short of the weekly target.');
  if(detail){
   const list=xs=>xs.map(when).join(', ')||'none';
   lines.push('Held — '+list(held)+'.','Missed — '+list(missed)+'.','Unreported — '+list(gaps)+'.','Conflicting — '+list(conflicts)+'.');
  }else if(s.length!=='short')lines.push('Ask “show weekly evidence” or “'+(!previous&&need?'plan the rest of the week':'what about '+(previous?'this':'last')+' week?')+'”');
  return say(lines.join('\n'));
 }
 // Goal numbers use the full memory list, even if other kinds are hidden.
 // Compare two goals only where both have an unambiguous report on the same day.
 function goalPairQuestion(q){
  if(/^(?:when did (?:my |the )?goals diverge|which days did i (?:meet|keep) only one(?: goal)?|show (?:me )?(?:the )?(?:split days|split dates|goal differences))$/.test(q))return 'split';
  if(/^(?:which days (?:were excluded|did you leave out)|show (?:me )?(?:the )?(?:excluded dates|goal comparison gaps))$/.test(q))return 'gaps';
  if(/^what happened (?:the day after|after) (?:a split|i missed both)$/.test(q))return q.includes('missed both')?'missed':'after';
  if(/^did i (?:meet|keep) both (?:goals )?the next day$/.test(q))return 'repeat';
  if(/^(?:how (?:do|can) i (?:keep|meet) both goals|(?:practi[cs]e|rehearse) both goals)$/.test(q))return 'practice';
  return /^(?:practi[cs]e|rehearse) (?:the )?(first|second) goal$/.exec(q)?.[1];
 }
 function goalPairFollowup(s,mode){
  const prior=last.goalPair,d=day(),a=s.items[prior.i],b=s.items[prior.j];
  if(s.paused||isPaused()||!a||!b||prior.a!==basisStamp(a)||prior.b!==basisStamp(b)){
   last=null;return say('The saved comparison changed or is unavailable. Compare the goals again.');
  }
  if(mode==='repeat')mode=prior.window||'after';
  const start=Math.max(d-13,...[a.at,b.at].filter(Number.isInteger)),left=reviewDays(a,d,14),right=reviewDays(b,d,14);
  const status=x=>{
   if(left.conflicts.includes(x)||right.conflicts.includes(x))return 'conflict';
   if(left.missing.includes(x)||right.missing.includes(x))return 'missing';
   return left.held.includes(x)?right.held.includes(x)?'both':'first':right.held.includes(x)?'second':'neither';
  };
  const days=Array.from({length:d-start+1},(_,i)=>d-i);
  const group=k=>days.filter(x=>status(x)===k);
  const first=group('first'),second=group('second'),both=group('both'),neither=group('neither');
  const list=xs=>xs.map(when).join(', ')||'none';
  const lines=['First — “'+a.text+'”. Second — “'+b.text+'”.'];
  if(mode==='split'){
   prior.window='after';
   lines.push('Only the first held — '+list(first)+'.','Only the second held — '+list(second)+'.');
   if(first.length+second.length)lines.push('Ask “what happened after a split?” or “how can I keep both goals?”');
  }else if(mode==='gaps'){
   lines.push('Conflicting reports — '+list(group('conflict'))+'.','Incomplete reports — '+list(group('missing'))+'.',
    'Only days since both goals were saved in the last 14 days count. Conflicts take priority over gaps.');
  }else if(mode==='after'||mode==='missed'){
   prior.window=mode;
   const selected=mode==='missed'?neither:days.filter(x=>['first','second'].includes(status(x)));
   const completed=selected.filter(x=>x<d);
   const next=k=>completed.filter(x=>status(x+1)===k);
   const clear=completed.length-next('conflict').length-next('missing').length;
   lines.push(mode==='missed'?'After both goals were missed.':'After exactly one goal was met.');
   if(!selected.length)lines.push('No matching days with clear reports in the last 14 days.');
   else{
    lines.push(clear?'Both held on '+next('both').length+' of '+clear+' clearly reported following days.':'No clear following days yet.');
    for(const [key,label] of [['both','Both held'],['first','First only'],['second','Second only'],['neither','Both missed'],['conflict','Conflicting'],['missing','Incomplete']]){
     const xs=next(key);
     if(xs.length)lines.push(label+' — '+xs.map(x=>when(x)+' → '+when(x+1)).join(', ')+'.');
    }
    if(selected.includes(d))lines.push('Today has no following day yet.');
   }
  }else{
   const focus=mode==='first'?a:mode==='second'?b:null;
   const missed=focus===a?second:focus===b?first:days.filter(x=>['first','second'].includes(status(x)));
   const contrast=missed[0]??neither[0];
   if(!both.length||contrast==null)lines.push('I need a day when both goals held and a clear contrasting day to rehearse this.');
   else{
    const which=status(contrast);
    lines.push('On '+when(both[0])+' both held. On '+when(contrast)+' '+(which==='neither'?'both were missed':'only the '+which+' held')+'. What changed?');
    for(const item of focus?[focus]:[a,b]){
     if(item.works)lines.push('For “'+item.text+'” you said “'+item.works+'” helps. When could you use it?');
     else lines.push('What is the first small action you can take for “'+item.text+'”?');
    }
    lines.push('No report was added.');
   }
  }
  prior.turn=count;
  return say(lines.join('\n'));
 }
 function goalReview(s,q){
  const pair=/^compare (?:my )?goals? #?([1-9]\d*) (?:with|and|to|vs) (?:my )?(?:goal )?#?([1-9]\d*)$/.exec(q);
  const one=/^(?:review|check|show (?:my )?progress (?:on|for)|how am i doing (?:on|with)|how did i do (?:on|with)|am i improving (?:on|with)) (?:(?:my )?goal (?:number )?#?([1-9]\d*)|(?:that|this) goal)(?: lately| this week)?$/.exec(q);
  const evidence=/^(?:which days did i (keep|meet|miss|break) (?:it|that goal|this goal)|show (?:me )?(?:the )?(?:dates|reports) for (?:this|that) goal)$/.exec(q);
  if(!pair&&!one&&!evidence)return null;
  const goal=n=>s.items[Number(n)-1]?.kind==='goal'?s.items[Number(n)-1]:null;
  const number=pair?.[1]||one?.[1],a=number?goal(number):referred(s);
  if(!number&&(!a||a.kind!=='goal'||last.at>now()||last.goalText!==a.text)){
   if(evidence&&q.endsWith(' it'))return null;
   return say('Which saved coaching goal? Say “show goals”, then “review goal 2” using its number.');
  }
  const b=pair&&goal(pair[2]);
  if(!a||pair&&(!b||a===b)){
   last=null;
   return say(pair?'Choose two different coaching goal numbers from “show goals”.':'That number is not a coaching goal. Say “show goals” to check.');
  }
  const d=day(),r=reported(a,d),lines=[];
  const list=days=>days.length?days.map(when).join(', '):'none reported';
  const label=i=>'“'+i.text+'”';
  if(pair){
   last=null;
   if(s.paused||isPaused())return say('Coaching memory is paused. Resume it to compare reports.');
   last={at:now(),goalPair:{i:Number(pair[1])-1,j:Number(pair[2])-1,a:basisStamp(a),b:basisStamp(b),day:d,turn:count}};
   const other=reported(b,d),both=[...r.held,...r.slips].filter(x=>other.held.includes(x)||other.slips.includes(x)).sort((x,y)=>y-x);
   if(!both.length)return say('I have no days in the last 14 with clear reports for both goals. Ask “which days were excluded?”');
   lines.push('Last 14 days — '+both.length+' shared '+(both.length===1?'day':'days')+' with clear reports.');
   for(const [i,results] of [[a,r],[b,other]]){
    const held=both.filter(x=>results.held.includes(x));
    lines.push(label(i)+' — held on '+held.length+' of '+both.length+'.');
   }
   lines.push('Both held — '+list(both.filter(x=>r.held.includes(x)&&other.held.includes(x)))+'.',
    'Both missed — '+list(both.filter(x=>r.slips.includes(x)&&other.slips.includes(x)))+'.',
    'Days with missing or conflicting reports were left out.');
   if(s.length!=='short')lines.push('Ask “when did my goals diverge?” or “what happened after I missed both?”');
   return say(lines.join('\n'));
  }
  point(a);
  const conflict=dates(a.days,d,14).filter(x=>a.kept.includes(x));
  lines.push(label(a));
  if(evidence){
   lines.push('Last 14 days.');
   if(!evidence[1]||/keep|meet/.test(evidence[1]))lines.push('Held — '+list(r.held)+'.');
   if(!evidence[1]||/miss|break/.test(evidence[1]))lines.push('Missed — '+list(r.slips)+'.');
  }else{
   const week=end=>{
    const held=dates(r.held,end,7).length,missed=dates(r.slips,end,7).length;
    return {held,total:held+missed};
   };
   const recent=week(d),prior=week(d-7);
   const summary=w=>w.total?'held on '+w.held+' of '+w.total+' reported '+(w.total===1?'day':'days'):'no clear reports';
   lines.push('Last 7 days — '+summary(recent)+'.','Previous 7 days — '+summary(prior)+'.');
   if(Math.min(recent.total,prior.total)<2)lines.push('Too few reported days to compare weeks.');
   else{
    const diff=recent.held*prior.total-prior.held*recent.total;
    lines.push('You met this goal on '+(diff>0?'a larger':diff<0?'a smaller':'the same')+' share of reported days.');
   }
   if(a.works&&r.slips.length&&r.slips[0]>(r.held[0]??-Infinity))lines.push('You said this helps — '+a.works+'.');
   if(s.length!=='short')lines.push('Ask “which days did I miss it?”, “which mistakes recur when I miss it?” or “compare it to my baseline”.');
  }
  if(conflict.length)lines.push('Conflicting reports excluded — '+list(conflict)+'.');
  lines.push('Unreported days are unknown.');
  return say(lines.join('\n'));
 }
 // One named pair, including days when a slip was explicitly avoided. Keep
 // both references together so a follow-up cannot accidentally log either one.
 function nextGoalQuestion(q){
  if(/^(?:what happened (?:to (?:my |the )?goal )?(?:the )?next day|did i (?:meet|keep) (?:my |the |that )?goal (?:the )?(?:next|following) day|compare next[- ]day goal outcomes)$/.test(q))return 'both';
  if(/^(?:what about|what happened|how did i do) (?:the (?:next |following )?day )?after (?:a slip|i slipped|that mistake)$/.test(q))return 'slip';
  if(/^(?:what about|what happened|how did i do) (?:the (?:next |following )?day )?after (?:avoiding (?:it|the mistake)|i avoided (?:it|the mistake)|avoidance)$/.test(q))return 'avoid';
  if(/^(?:show|list)(?: me)? (?:the )?next[- ]day (?:goal )?(?:evidence|dates|reports)$/.test(q))return 'dates';
  if(/^(?:did i bounce back|when did i get back on track|show (?:the )?goal recoveries)$/.test(q))return 'recover';
  if(/^(?:did i stay on track|show (?:the )?goal carryover)$/.test(q))return 'stay';
  return null;
 }
 function nextGoalReview(g,m,start,d,mode){
  const status=(item,t)=>item.kept.includes(t)?item.days.includes(t)?'conflict':'kept':item.days.includes(t)?'miss':'missing';
  const clear=x=>x==='kept'||x==='miss';
  const lines=['“'+m.text+'” → “'+g.text+'” the following calendar day. '+when(start)+' to '+when(d)+'.'];
  const events=[];
  for(let t=d;t>=start;t--){
   const mistake=status(m,t);
   if(!clear(mistake))continue;
   events.push({t,mistake,before:status(g,t),after:t===d?'pending':status(g,t+1)});
  }
  const base=mode==='recover'?'miss':mode==='stay'?'kept':null;
  if(base)lines.push(base==='miss'?'Only days when you also missed the goal.':'Only days when you also met the goal.');
  const dates=rows=>rows.map(x=>when(x.t)+' → '+when(x.t+1)).join(', ');
  for(const [key,title] of [['miss','After a slip'],['kept','After avoidance']]){
   if(mode==='slip'&&key==='kept'||mode==='avoid'&&key==='miss')continue;
   const anchors=events.filter(x=>x.mistake===key&&(!base||x.before===base));
   const paired=anchors.filter(x=>clear(x.after)),held=paired.filter(x=>x.after==='kept');
   lines.push(title+' — '+(paired.length?'goal met on '+held.length+' of '+paired.length+' following days.':'no clear next-day goal reports.'));
   if(mode==='dates'||base){
    if(held.length)lines.push('Met — '+dates(held)+'.');
    const missed=paired.filter(x=>x.after==='miss');
    if(missed.length)lines.push('Missed — '+dates(missed)+'.');
   }
   for(const [k,label] of [['missing','Missing goal report'],['conflict','Conflicting goal reports'],['pending','Following day pending']]){
    const rows=anchors.filter(x=>x.after===k);
    if(rows.length)lines.push(label+' — '+dates(rows)+'.');
   }
  }
  lines.push('Only explicit mistake reports count. These dates cannot establish a cause.');
  if(!base&&mode!=='dates')lines.push('Ask “show next-day goal evidence”, “did I bounce back?” or “did I stay on track?”');
  return say(lines.join('\n'));
 }
 function pairedWeekQuestion(q,active){
  const start=/^(?:compare|match|review) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten) (?:with|and|to|vs) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten) (?:by weekday|on (?:the )?(?:same|matched) weekdays)$/.exec(q);
  if(start&&start[1]!==start[3]){
   const number=x=>Number(x)||['','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(x);
   return {view:'overview',gn:number(start[start[1]==='goal'?2:4]),mn:number(start[start[1]==='goal'?4:2])};
  }
  if(/^(?:compare|match|review) (?:them |those reports |the pair )?(?:by weekday|on (?:the )?(?:same|matched) weekdays)$/.test(q))return {view:'overview'};
  if(!active)return null;
  const plan=/^(?:(?:give me|make|show me|suggest|plan) )?(?:a |the |my )?(?:paired |weekday )?(check[- ]in|recovery plan)(?: for (?:this|that|the selected) pair| for (?:matched )?pair (?:number )?([1-9]\d?))?$/.exec(q);
  if(plan)return {view:'plan',step:plan[1]==='recovery plan'?'reset':'full',id:Number(plan[2])};
  if(/^(?:how (?:can|do) i use (?:that|this) pair|turn (?:this|that) pair into a plan)$/.test(q))return {view:'plan',step:'full'};
  if(active.plan){
   if(/^(?:what did i (?:actually )?(?:log|report|record)(?: on (?:that|this) weekday)?|show (?:my |the )?(?:previous|earlier|past) (?:attempts|check[- ]ins|weekday reports)|review (?:the )?last four (?:attempts|reports))$/.test(q))return {view:'plan',history:'overview'};
   if(/^(?:compare (?:my |the )?(?:latest|last) (?:attempt|report|check[- ]in) (?:with|to) (?:the |my )?(?:earlier|previous) (?:one|ones|attempts|reports)|how did (?:the |my )?latest (?:attempt|report) compare|did i improve on that weekday)$/.test(q))return {view:'plan',history:'compare'};
   if(/^(?:did i (?:follow|use|stick to) (?:the |that |this )?(?:plan|tip|cue)|did (?:the |that |this )?(?:plan|tip|cue) work)$/.test(q))return {view:'plan',history:'limits'};
   if(active.plan.report!=null){
    const pick=/^(?:show |inspect |explain )?(?:the )?(?:(first|latest|last|previous|next|older|newer) (?:weekday )?(?:report|attempt)|(?:weekday )?(?:report|attempt) (?:number )?([1-4]))$/.exec(q);
    if(pick)return {view:'plan',history:'pick',direction:pick[1],slot:Number(pick[2])};
    if(/^(?:what happened (?:after (?:that|this) (?:report|attempt)|the (?:next|following) day)|show (?:the )?following day)$/.test(q))return {view:'plan',history:'after'};
    if(/^(?:what (?:reports|dates) (?:are|were) missing|show (?:the )?(?:incomplete|excluded) (?:weekday )?reports)$/.test(q))return {view:'plan',history:'gaps'};
   }
   if(/^(?:what if i slip|what if it happens again|show (?:the )?reset step)$/.test(q))return {view:'plan',step:'reset'};
   if(/^(?:how do i prepare|show (?:the )?first step|before i start)$/.test(q))return {view:'plan',step:'prepare'};
   if(/^(?:how (?:do|should) i (?:score|evaluate) (?:it|that)|what should i record|show (?:the )?last step)$/.test(q))return {view:'plan',step:'review'};
   if(/^(?:why that plan|what is (?:this|that) plan based on|show (?:the )?plan evidence)$/.test(q))return {view:'plan',step:'why'};
   if(/^(?:make (?:it|that) shorter|short version|one line)$/.test(q))return {view:'plan',step:'short'};
   if(/^(?:next|previous) (?:check[- ]in|plan) step$/.test(q))return {view:'plan',move:q.split(' ')[0]};
   if(/^(?:end|close|stop) (?:the )?(?:paired |weekday )?(?:check[- ]in|recovery plan)$/.test(q))return {view:'plan',step:'end'};
  }
  if(/^(?:which (?:pairs|weekdays) were excluded|show (?:the )?unmatched pairs)$/.test(q))return {view:'excluded'};
  if(/^(?:show (?:the )?exceptions|when did i (?:still )?meet (?:it|the goal) despite slipping)$/.test(q))return {view:'exceptions'};
  if(/^(?:did (?:the )?order matter|which came first|compare (?:the )?order)$/.test(q))return {view:'order'};
  const pick=/^(?:show |explain |inspect |what about )?(?:the )?(?:(first|last|next|previous) (?:matched )?pair|(?:matched )?pair (?:number )?([1-9]\d?)|(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?)$/.exec(q);
  if(pick)return {view:'detail',move:pick[1],id:Number(pick[2]),weekday:pick[3]};
  return null;
 }
 // Compare non-overlapping blocks so no day contributes to two pairs.
 function pairedWeeks(g,m,d,request,prior,focus){
  const report=(item,t,yes,no)=>t<item.at?'before tracking':item.kept.includes(t)?item.days.includes(t)?'conflict':yes:item.days.includes(t)?no:'missing';
  const observation=t=>({t,g:report(g,t,'met','missed'),m:report(m,t,'avoided','slip')});
  const clear=x=>['met','missed'].includes(x.g)&&['slip','avoided'].includes(x.m);
  const pairs=[],excluded=[];
  for(let block=0;block<2;block++)for(let n=1;n<=7;n++){
   const b=observation(d-block*14-n),a=observation(b.t-7);
   const row={a,b,name:weekdays[weekday(a.t)]};
   if(!clear(a)||!clear(b)||a.m===b.m){excluded.push(row);continue;}
   pairs.push({...row,id:pairs.length+1,slip:a.m==='slip'?a:b,avoid:a.m==='avoided'?a:b});
  }
  const desc=x=>when(x.t)+' '+x.m+' / goal '+x.g;
  const line=p=>(p.id?'Pair '+p.id+' · ':'')+p.name+' · '+desc(p.a)+' → '+desc(p.b)+'.';
  const met=(rows,key)=>rows.filter(p=>p[key].g==='met').length;
  const summary=rows=>rows.length?'Goal met on '+met(rows,'avoid')+' of '+rows.length+' avoidance days and '+met(rows,'slip')+' of '+rows.length+' slip days.':'No matching pairs.';
  const lines=['“'+g.text+'” and “'+m.text+'” · '+when(d-28)+' to '+when(d-1)+'.'];
  focus.week=true;
  focus.index=request.gn?undefined:prior?.index;
  if(request.view==='plan'){
   if(request.step==='end')return say('Closed the check-in. No progress was recorded or reminder set.');
   const p=pairs[(request.id||focus.index||(!prior?.weekday&&pairs.length===1?1:0))-1];
   if(!p)return say(pairs.length?'Choose one matched pair from 1 to '+pairs.length+' first. Try “check-in for pair 1”.':
    'There is no matched pair for a check-in. A comparison needs clear goal and mistake reports on both dates.');
   focus.index=p.id;
   const stages=['prepare','reset','review'];
   let cursor=prior?.plan?.id===p.id?prior.plan.cursor:0;
   if(stages.includes(request.step))cursor=stages.indexOf(request.step);
   else if(request.step==='full')cursor=0;
   focus.plan={id:p.id,cursor};
   if(request.history){
    // This is a retrospective on recorded outcomes only. The optional plan
    // has no saved completion flag. Keep calendar slots stable across gaps.
    const target=d+((weekday(p.a.t)-weekday(d)+7)%7||7);
    const lastClosed=target-7<d?target-7:target-14;
    const slots=[3,2,1,0].map(n=>observation(lastClosed-n*7));
    const complete=slots.filter(clear),latest=complete.at(-1);
    const row=x=>'Report '+(slots.indexOf(x)+1)+' · '+desc(x)+'.';
    const history=['Pair '+p.id+' · Last four completed '+p.name+'s for “'+g.text+'” and “'+m.text+'”.'];
    const previous=prior.plan.report??slots.indexOf(latest);
    focus.plan.report=previous;
    if(request.history==='limits'){
     history.push('I can’t verify that you followed this plan or used a cue. The suggested check-in is for '+when(target)+'.',row(latest));
    }else if(request.history==='compare'){
     focus.plan.report=slots.indexOf(latest);
     const earlier=complete.slice(0,-1);
     const count=(field,value)=>earlier.filter(x=>x[field]===value).length+' of '+earlier.length;
     history.push('Latest complete · '+row(latest),'Earlier complete reports · '+earlier.map(x=>when(x.t)).join(', ')+'.',
      'Goal · '+latest.g+' most recently, met on '+count('g','met')+' earlier dates.',
      'Mistake · '+latest.m+' most recently, avoided on '+count('m','avoided')+' earlier dates.');
     if(latest!==slots[3])history.push('A more recent weekday lacks a clear pair. '+row(slots[3]));
     history.push('One comparison cannot establish a trend.');
    }else if(request.history==='gaps'){
     const gaps=slots.filter(x=>!clear(x));
     history.push(gaps.length?'Excluded from the comparison.':'Both outcomes are clear on all four dates.',...gaps.map(row));
    }else if(request.history==='after'){
     const selected=slots[previous],next=selected.t+1;
     history.push(row(selected),next>=d?'The following day is still open. I excluded today.':'Following calendar day · '+desc(observation(next))+'.');
    }else if(request.history==='pick'){
     const index=request.slot?request.slot-1:({first:0,last:3,latest:3,previous:previous-1,older:previous-1,next:previous+1,newer:previous+1})[request.direction];
     if(!slots[index])history.push('Choose report 1 to 4. I kept your position.');
     else{
      focus.plan.report=index;
      history.push(row(slots[index]),clear(slots[index])?'Both outcomes were reported.':'Excluded from the comparison. Both outcomes need one clear report.',
       'Ask “what happened after that report?”');
     }
    }else{
     focus.plan.report=slots.indexOf(latest);
     history.push(...slots.map(row),complete.length+' of 4 weekdays have two clear outcomes.',
      'Try “compare my latest report with earlier ones”, “show report 2” or “show incomplete reports”.');
    }
    history.push('Reports do not show whether you used the plan. Nothing recorded.');
    return say(history.join('\n'));
   }
   if(request.move){
    const next=cursor+(request.move==='next'?1:-1);
    if(!stages[next])return say('You are at the '+(next<0?'first':'last')+' check-in step. I kept your position.');
    focus.plan.cursor=cursor=next;
   }
   const step=request.step||stages[cursor];
   const target=d+((weekday(p.a.t)-weekday(d)+7)%7||7);
   const title='Pair '+p.id+' · Optional check-in for '+p.name+', '+when(target)+'.';
   const prep=g.works?'You said “'+g.works+'” helps with “'+g.text+'”. Pick one visible sign you did it.':
    'Write down the smallest observable action that counts toward “'+g.text+'”.';
   const reset=m.works?'You said “'+m.works+'” helps with “'+m.text+'”. Decide when to try it.':
    'If you notice “'+m.text+'”, pause and name one step you can still take toward “'+g.text+'”.';
   const contrast=p.slip.g==='met'?
    'You met the goal on '+when(p.slip.t)+' despite the slip. What part of that routine could you repeat?':
    p.avoid.g==='met'?'You met the goal on '+when(p.avoid.t)+'. Which part could you still do after a slip?':
    'You missed the goal on both dates. What got in the way even on '+when(p.avoid.t)+' when you avoided the mistake?';
   const review='Score “'+g.text+'” as met, missed or unknown. Separately, was “'+m.text+'” avoided, reported or unknown? Leave unknowns blank.';
   const parts=['1. Before you start · '+prep,'2. If you slip · '+reset+' '+contrast,'3. At the end · '+review];
   const body=step==='why'?[line(p),contrast,'These reports cannot show what caused the outcome or whether you used a saved tip.']:
    step==='short'?['Pick one action for “'+g.text+'”, pause if you notice “'+m.text+'”, then check both outcomes separately.']:
    step==='full'?[...parts,'Try “what did I actually log?”, “next check-in step” or “short version”.']:[parts[cursor]];
   return say([title,...body,'No reminder set or progress recorded.'].join('\n'));
  }else if(request.view==='excluded'){
   lines.push(excluded.length+' excluded pairs.',...excluded.map(p=>line(p)+(clear(p.a)&&clear(p.b)?' Same mistake outcome.':'')));
  }else if(request.view==='exceptions'){
   const rows=pairs.filter(p=>p.slip.g==='met');
   lines.push(rows.length+' pairs where you met the goal despite a slip.',...rows.map(line));
  }else if(request.view==='order'){
   lines.push('Slip first · '+summary(pairs.filter(p=>p.a.m==='slip')),'Avoidance first · '+summary(pairs.filter(p=>p.a.m==='avoided')));
  }else if(request.weekday){
   const matches=p=>p.name.toLowerCase()===request.weekday;
   const matching=pairs.filter(matches);
   focus.weekday=request.weekday;
   focus.index=matching.length===1?matching[0].id:undefined;
   lines.push(summary(pairs.filter(matches)),...pairs.filter(matches).map(line),...excluded.filter(matches).map(p=>'Excluded · '+line(p)));
  }else if(request.view==='detail'){
   const id=request.id||({first:1,last:pairs.length,next:(focus.index??0)+1,previous:(focus.index??pairs.length+1)-1})[request.move];
   const p=pairs[id-1];
   if(p){focus.index=p.id;lines.push(line(p),p.a.g===p.b.g?'Goal outcome unchanged.':'Goal outcome changed from '+p.a.g+' to '+p.b.g+'.');}
   else lines.push(pairs.length?'Choose a pair from 1 to '+pairs.length+'. I kept your position.':'No matched pairs to inspect.');
  }else{
   const only=key=>pairs.filter(p=>p.avoid.g!==p.slip.g&&p[key].g==='met').length;
   lines.push('I paired the same weekdays one week apart in two separate fortnights. Each pair needs a reported slip and an avoidance with clear goal outcomes.',
    pairs.length+' of 14 pairs matched. '+summary(pairs));
   if(pairs.length)lines.push('Goal met only on avoidance day · '+only('avoid')+'. Only on slip day · '+only('slip')+'. Same result · '+pairs.filter(p=>p.a.g===p.b.g).length+'.',line(pairs[0]));
   lines.push('Try “show unmatched pairs”, “what about Mondays?” or “show pair 1”.'+(pairs.length?' For a practical next step, say “check-in for pair 1”.':''));
  }
  lines.push('These reports cannot establish cause and effect.');
  return say(lines.join('\n'));
 }
 function pairedReview(s,q){
  const match=/^(?:compare|cross-check|cross check) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d*) (?:with|and|to|vs) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d*)(?: (?:over|in) the last (7|14|seven|fourteen) days)?$/.exec(q);
  if(match&&match[1]===match[3])return null;
  const prior=last?.pairReview,d=day();
  const week=pairedWeekQuestion(q,prior?.week&&prior);
  const details=/^(?:show (?:me )?(?:the )?(?:paired dates|shared dates|paired reports)|which days did i (?:meet|keep) (?:it|the goal) despite (?:a slip|that mistake)|which days did i miss (?:it|the goal) despite avoiding (?:it|that mistake))$/.test(q);
  const gaps=/^(?:which (?:dates|days) (?:were excluded|did you leave out)|show (?:me )?(?:the )?(?:excluded dates|unpaired days))$/.test(q);
  const window=/^(?:and |what about |how about )?(?:the )?last (7|14|seven|fourteen) days$/.exec(q);
  const next=nextGoalQuestion(q);
  if(!match&&!week?.gn&&(!(details||gaps||window||next||week)||!prior||prior.day!==d||count-prior.turn>1||now()<last.at||now()-last.at>=RECENT))return null;
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to compare reports.');}
  const gn=match?Number(match[1]==='goal'?match[2]:match[4]):week?.gn||prior.gn;
  const mn=match?Number(match[1]==='mistake'?match[2]:match[4]):week?.mn||prior.mn;
  const g=s.items[gn-1],m=s.items[mn-1];
  const identity=JSON.stringify([basisStamp(g),basisStamp(m)]);
  if(g?.kind!=='goal'||m?.kind!=='mistake'||g.id===m.id||!match&&!week?.gn&&prior.identity!==identity){
   last=null;
   return say('Choose a current goal number and a different mistake number from “show memory”. For example, “compare goal 1 with mistake 3”.');
  }
  if(![g,m].every(i=>Number.isInteger(i.at)&&i.at<=d)){
   last=null;return say('I need valid tracking dates for both entries before comparing them.');
  }
  const width=match?.[5]||window?.[1],span=width?(/^(?:7|seven)$/.test(width)?7:14):match||week?.gn?14:prior.span;
  const start=Math.max(g.at,m.at,d-span+1),paired=[],missing=[],conflicts=[];
  last={at:now(),pairReview:{gn,mn,identity,day:d,turn:count,span}};
  if(week)return pairedWeeks(g,m,d,week,prior,last.pairReview);
  if(next)return nextGoalReview(g,m,start,d,next);
  for(let t=d;t>=start;t--){
   const goal=g.kept.includes(t),miss=g.days.includes(t),slip=m.days.includes(t),avoid=m.kept.includes(t);
   if(goal&&miss||slip&&avoid)conflicts.push(t);
   else if(!goal&&!miss||!slip&&!avoid)missing.push(t);
   else paired.push({t,goal,slip});
  }
  const list=days=>days.map(when).join(', ')||'none';
  const lines=['Goal '+gn+' “'+g.text+'” and mistake '+mn+' “'+m.text+'”',
   when(start)+' to '+when(d)+' — '+paired.length+' of '+(d-start+1)+' days with clear reports for both.'];
  if(gaps){
   lines.push('Conflicting reports — '+list(conflicts)+'.','Missing one or both reports — '+list(missing)+'.',
    'Dates before both entries were tracked are outside this comparison.');
  }else if(!paired.length){
   lines.push('No shared reports to compare. An unreported mistake does not count as avoided.');
  }else{
   const rows=slip=>paired.filter(x=>x.slip===slip);
   for(const slip of [true,false]){
    const group=rows(slip),met=group.filter(x=>x.goal).length;
    lines.push((slip?'Reported slip':'Reported avoidance')+' — '+(group.length?'goal met on '+met+' of '+group.length+(group.length===1?' day.':' days.'):'no paired dates.'));
   }
   if(details||s.length!=='short'){
    for(const [goal,slip,label] of [[false,true,'Missed with a slip'],[true,true,'Met despite a slip'],
     [true,false,'Met and avoided'],[false,false,'Missed despite avoidance']]){
     if(q.startsWith('which days did i miss')&&(goal||slip))continue;
     if(/^which days did i (?:meet|keep)/.test(q)&&(!goal||!slip))continue;
     lines.push(label+' — '+list(rows(slip).filter(x=>x.goal===goal).map(x=>x.t))+'.');
    }
   }
   lines.push('These reports cannot show cause and effect.');
  }
  if(!gaps&&(conflicts.length||missing.length))lines.push('I excluded '+conflicts.length+' conflicting and '+missing.length+' incomplete days. Ask “which days were excluded?”');
  if(match&&s.length!=='short')lines.push('Ask “did I meet the goal the next day?” to check what followed each slip or avoidance.');
  if(match&&s.length!=='short')lines.push('Or say “compare them by weekday” to match reports over four completed weeks.');
  return say(lines.join('\n'));
 }
 // Compare only explicit reports. For next-day reviews a gap in the journal
 // never moves a mistake back onto the day after a goal report.
 function goalMistakes(s,q,drill=false){
  const request=/^(?:which|what) mistakes? (?:do i (?:repeat|make)|did i (?:repeat|make)|recur|repeat|come back|happen) (when|on days|the day after) i (miss|missed|break|broke|meet|met|keep|kept) (?:(?:my )?goal (?:number )?#?([1-9]\d*)|that goal|this goal|it)$/.exec(q);
  const follow=/^(?:and|what about|how about) (?:on )?(?:the )?(next day|following day|same day|days i (?:kept|met) it|days i missed it)$/.exec(q);
  if(!request&&!follow)return null;
  const prior=last?.goalPattern;
  if(!request&&(!prior||now()<last.at||now()-last.at>=RECENT||count-prior.turn>1))return null;
  if(s.paused)return say('Coaching memory is paused. I won’t use your reports for a suggestion.');
  const goal=request?.[3]?s.items[Number(request[3])-1]:referred(s);
  if(!goal||goal.kind!=='goal'||!request?.[3]&&(last.at>now()||last.goalText!==goal.text)){
   if(!request||request[0].endsWith(' it'))return null;
   return say('Choose a saved coaching goal from “show goals”, for example “which mistakes recur when I miss goal 2?”');
  }
  const held=request?/^(?:meet|met|keep|kept)$/.test(request[2]):follow[1].startsWith('days i ')?!follow[1].includes('missed'):prior.held;
  const offset=request?Number(request[1]==='the day after'):follow[1].startsWith('days i ')?prior.offset:Number(follow[1]!=='same day');
  point(goal);last.goalPattern={held,offset,turn:count};
  const today=day(),g=reported(goal,today),market=marketOf(goal.text.toLowerCase());
  const selected=(held?g.held:g.slips).filter(x=>x+offset<=today);
  const opposite=(held?g.slips:g.held).filter(x=>x+offset<=today);
  const state=held?'met':'missed',otherState=held?'missed':'met';
  const timing=offset?'the day after':'on the day';
  const lines=['“'+goal.text+'” — mistakes '+timing+' you '+state+' this goal in the last 14 days.'];
  if(selected.length<2)return say(lines[0]+'\nI need at least two clear goal reports with '+(offset?'a following calendar day':'that outcome')+' before looking for repeats.');
  const rows=[];
  for(const item of s.items){
   if(item.kind!=='mistake'||market&&marketOf(item.text.toLowerCase())!==market)continue;
   const m=reported(item,today);
   const matching=days=>{
    const present=days.filter(x=>m.slips.includes(x+offset));
    const avoided=days.filter(x=>m.held.includes(x+offset));
    return {present,avoided,total:present.length+avoided.length};
   };
   const same=matching(selected);
   if(same.present.length>=2)rows.push({item,same,other:matching(opposite)});
  }
  rows.sort((a,b)=>b.same.present.length-a.same.present.length||b.same.present[0]-a.same.present[0]);
  if(!rows.length)lines.push('No mistake has two matching reports. Missing or conflicting days do not count as avoidance.');
  else{
   const limit=s.length==='short'?1:3;
   for(const {item,same,other} of rows.slice(0,limit)){
    const dates=same.present.map(x=>offset?when(x)+' → '+when(x+1):when(x));
    lines.push('“'+item.text+'” — '+same.present.length+' of '+same.total+' paired days. '+dates.join(', ')+'.');
    if(other.total)lines.push('When you '+otherState+' the goal — '+other.present.length+' of '+other.total+' paired days.');
   }
   if(rows.length>limit)lines.push('Showing '+limit+' of '+rows.length+' repeated mistakes.');
   const first=rows[0];
   const goalNumber=s.items.indexOf(goal)+1;
   const choices=rows.slice(0,drill?1:limit).map(({item,same,other})=>({n:s.items.indexOf(item)+1,same,other}));
   rememberBasis('coach',[goalNumber,...choices.map(x=>x.n)].map(n=>({n,stamp:basisStamp(s.items[n-1])})));
   basis.link={goalNumber,choices,held,offset};
   if(drill)return pairedPractice(s,basis,'drill');
   if(first.item.works)lines.push('For “'+first.item.text+'” you said this helps — '+first.item.works+'.');
   lines.push('Only clear reports for both count. These dates cannot establish a cause.');
   lines.push('Say “practise that pattern”'+(choices.length>1?' or “practise the second one”':'')+'.');
  }
  if(s.length!=='short')lines.push(offset?'Ask “what about the same day?”':'Ask “what about the next day?”');
  return say(lines.join('\n'));
 }
 // A frequent mistake may be just as common on successful days. Compare
 // paired rates and remove each kind of observation once before prioritising.
 function priorityRequest(q,at){
  const direct=/^(?:which (?:recurring |repeated )?mistake should i (?:work on|focus on|practi[cs]e|tackle) first (?:for|to help with)|rank (?:my )?(?:recurring )?mistakes for|what should i (?:work on|focus on) first for) (?:my )?goal (?:number )?#?([1-9]\d?)$/.exec(q);
  if(direct)return {n:+direct[1]};
  if(last?.goalPattern?.turn===at-1&&now()>=last.at&&now()-last.at<RECENT&&/^(?:which (?:one|mistake) should i (?:focus on|work on|tackle|practi[cs]e) first|rank (?:them|those mistakes) by (?:rate|priority))$/.test(q))return {context:true};
  return null;
 }
 function mistakePriority(s,req){
  basis=null;
  if(s.paused||isPaused())return say('Coaching memory is paused. Resume it before comparing mistakes.');
  const goal=req.n?s.items[req.n-1]:referred(s),today=day();
  if(goal?.kind!=='goal'||req.context&&goal.text!==last.goalText||!Number.isInteger(goal.at)||goal.at>today)
   return say('Choose a current goal number from “show goals” so I can compare the reports.');
  const goalNumber=s.items.indexOf(goal)+1,offset=req.context?last.goalPattern.offset:0;
  const g=reported(goal,today),market=marketOf(goal.text.toLowerCase());
  const lines=['“'+goal.text+'” · last 14 days · '+(offset?'mistakes on the following calendar day':'same-day mistakes')+'.'];
  const rows=[],sparse=[],unstable=[],flat=[];
  for(const [i,item] of s.items.entries()){
   if(item.kind!=='mistake'||market&&marketOf(item.text.toLowerCase())!==market)continue;
   if(!Number.isInteger(item.at)||item.at>today){sparse.push(item.text);continue;}
   const m=reported(item,today);
   const pair=days=>{
    const present=days.filter(d=>m.slips.includes(d+offset));
    const avoided=days.filter(d=>m.held.includes(d+offset));
    return {present,avoided,total:present.length+avoided.length};
   };
   const same=pair(g.slips),other=pair(g.held);
   const a=same.present.length,b=other.present.length,x=same.total,y=other.total;
   if(x<2||y<2||a<2){sparse.push(item.text);continue;}
   if(a*y<=b*x){flat.push(item.text);continue;}
   // Removing a missed-day slip or a met-day avoidance gives the two
   // smallest possible differences. Cross-products preserve exact ties.
   const floors=[[(a-1)*y-b*(x-1),(x-1)*y],[a*(y-1)-b*x,x*(y-1)]];
   const [num,den]=floors.sort(([a,b],[c,d])=>a*d-c*b)[0];
   if(num<=0){unstable.push(item.text);continue;}
   rows.push({n:i+1,same,other,num,den,gap:(a*y-b*x)/(x*y)});
  }
  rows.sort((a,b)=>b.num*a.den-a.num*b.den||a.n-b.n);
  const choices=rows.slice(0,s.length==='short'?1:3);
  if(!rows.length)lines.push('No clear first choice from these reports.');
  else{
   const top=rows.filter(r=>r.num*rows[0].den===rows[0].num*r.den);
   if(top.length>1)lines.push('Tied for first — '+top.map(r=>'mistake '+r.n).join(', ')+'.');
   lines.push('I ranked by the smallest gap left after removing any single paired day.');
   for(const r of choices){
    const rate=x=>x.present.length+' of '+x.total;
    lines.push('Mistake '+r.n+' “'+s.items[r.n-1].text+'” — you reported a slip '+rate(r.same)+' times when you missed the goal and '+rate(r.other)+' when you met it. Gap '+(r.gap*100).toFixed(1)+' percentage points, at least '+(Math.floor(1000*r.num/r.den)/10)+' with one day removed.');
   }
   rememberBasis('coach',[goalNumber,...rows.map(c=>c.n)].map(n=>({n,stamp:basisStamp(s.items[n-1])})));
   basis.link={goalNumber,choices:rows,held:false,offset,priorityStamp:JSON.stringify(s.items.map(basisStamp))};
   lines.push('The reports can’t establish a cause. Say “practise the first one” or “show the paired dates”.'+
    (rows.length>1?' Say “compare the top two” or “rank all on shared dates”.':'')+
    (rows.length>choices.length?' Say “show the full ranking” for all '+rows.length+'.':''));
  }
  if(unstable.length)lines.push('Removing one day could erase the gap — '+unstable.join(', ')+'.');
  if(flat.length)lines.push('No higher slip rate on missed goal days — '+flat.join(', ')+'.');
  if(sparse.length)lines.push('Need two paired reports per outcome and two slips linked to missed goals — '+sparse.join(', ')+'.');
  if(!rows.length&&!sparse.length&&!flat.length&&!unstable.length)lines.push('No saved mistakes match this goal’s market.');
  return say(lines.join('\n'));
 }
 function practiceCue(item){
  return ({chase:'What confirmation were you waiting for before you felt rushed?',revenge:'What did you notice just after the previous outcome?',overtrade:'Where would you check your session limit?',size:'Where would you compare the size with your written plan?',journal:'What detail would make the journal entry checkable?',patience:'What would count as confirmation in your notes?'})[tagsOf(item.text.toLowerCase())[0]]||'What was the earliest sign you could recognise?';
 }
 function pairRequest(q){
  if(/^(?:what happened (?:the )?(?:next day|day after(?: that| both)?)|did i (?:avoid|repeat) both (?:the )?next day|how often did both repeat the next day)$/.test(q))return 'after';
  if(/^(?:show (?:me )?(?:the )?(?:next day|following day) (?:dates|evidence|reports)|which days did both repeat the next day)$/.test(q))return 'evidence';
  if(/^(?:how (?:do|can) i (?:avoid both|break (?:this|that|the) pattern)|(?:practi[cs]e|rehearse|give me a drill for) (?:this |that |the )?(?:pair|both mistakes|overlap))$/.test(q))return 'pair';
  return /^(?:focus on|practi[cs]e|rehearse) (?:just )?(?:the )?(first|second) (?:one|mistake)$/.exec(q)?.[1];
 }
 // Anchor each comparison on a day when both were reported. An incomplete
 // day immediately afterwards is never replaced by the next journal entry.
 function pairExercise(mode,lines,a,b,d,both,first,second,neither,conflicts,missing){
  if(!both.length){lines.push('There are no clear reports of both mistakes on the same day.');return;}
  if(mode==='after'||mode==='evidence'){
   const groups=[['Both repeated',both],['Only the first repeated',first],['Only the second repeated',second],['Both avoided',neither],['Conflicting reports',conflicts,true],['Incomplete reports',missing,true]];
   const rows=groups.map(([label,dates,excluded])=>({label,excluded,days:both.filter(t=>dates.includes(t+1))}));
   const total=rows.reduce((n,r)=>r.excluded?n:n+r.days.length,0);
   lines.push(total?'Clear reports for both mistakes on the following day — '+total+' of '+both.filter(t=>t<d).length+'.':'No following day has clear reports for both mistakes.');
   for(const {label,days,excluded} of rows){
    if(!days.length&&(!total||excluded))continue;
    lines.push(label+' — '+days.length+(mode==='evidence'&&days.length?' ('+days.map(t=>when(t)+' → '+when(t+1)).join(', ')+')':'')+'.');
   }
   if(both.includes(d))lines.push('Today’s pair has no following day yet.');
   if(mode==='after')lines.push('Say “show next day evidence” for the dates.');
   if(both.length>=2)lines.push('Say “practise this pair” to review both mistakes.');
   return;
  }
  if(both.length<2){lines.push('I need two shared days to practise a recurring pair. I found one on '+when(both[0])+'.');return;}
  const focus=mode==='first'?a:mode==='second'?b:null;
  const contrast=focus===a?second[0]:focus===b?first[0]:neither[0];
  lines.push('Review '+when(both[0])+' and '+when(both[1])+', when you reported both mistakes.');
  if(contrast!=null)lines.push('Compare '+when(contrast)+', when you avoided '+(focus?'“'+focus.text+'” but reported the other mistake':'both mistakes')+'. What was different?');
  else lines.push(focus?'No clear day isolates that change. Compare the two shared days instead.':'No clear day shows both avoided. Compare the two shared days instead.');
  for(const i of focus?[focus]:[a,b]){
   lines.push('“'+i.text+'” — '+practiceCue(i));
   if(i.works)lines.push('You said “'+i.works+'” helps. When would you use it?');
  }
  lines.push('Choose one cue to watch for next time. No report was added.');
  if(!focus)lines.push('Say “focus on the first mistake” or “focus on the second mistake”.');
 }
 function mistakeSequenceQuestion(q,prior){
  const start=/^(?:does|did|how often did) (?:my )?mistake (?:number )?#?([a-z]+|[1-9]\d?) (?:follow|happen (?:the day )?after|come (?:the day )?after) (?:my )?mistake (?:number )?#?([a-z]+|[1-9]\d?)(?: (?:on )?the next day)?$/.exec(q);
  if(start){
   const n=x=>Number(x)||['','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(x);
   if(n(start[1])>0&&n(start[2])>0)return {pair:[n(start[2]),n(start[1])]};
  }
  if(!prior)return null;
  if(/^(?:does|did|how often did) (?:the )?second (?:mistake )?(?:follow|happen (?:the day )?after) (?:the )?first(?: one| mistake)?$/.test(q))return {};
  if(/^(?:does|did|how often did) (?:the )?first (?:mistake )?(?:follow|happen (?:the day )?after) (?:the )?second(?: one| mistake)?$/.test(q))return {reverse:true};
  if(!prior.sequence)return null;
  if(/^(?:what about (?:the )?(?:reverse|other way around)|reverse (?:that|the) sequence)$/.test(q))return {reverse:!prior.sequence.reverse};
  if(/^(?:show (?:the )?(?:sequence dates|sequence evidence)|when did that sequence happen)$/.test(q))return {view:'dates'};
  if(/^(?:show (?:the )?(?:sequence exceptions|broken sequences)|when did i avoid the second one)$/.test(q))return {view:'exceptions'};
  if(/^(?:which (?:sequence )?(?:pairs|dates) were excluded|show (?:the )?sequence gaps)$/.test(q))return {view:'gaps'};
  if(/^(?:how (?:can|do) i (?:break|interrupt) (?:that|this|the) sequence|practi[cs]e that sequence)$/.test(q))return {view:'practice'};
  const pick=/^(?:(?:show|inspect|explain) (?:the )?)?(?:(first|last|latest|next|previous|this) sequence|sequence (?:number )?([1-9]\d?))$/.exec(q);
  return pick?{view:'pick',pick:pick[1]||Number(pick[2])}:null;
 }
 // Only the source on day t and the target on t+1 are required. Never
 // bridge an unreported day or treat an empty diary as an avoidance.
 function mistakeSequence(a,b,d,request,prior,focus){
  const reverse=request.view?prior.sequence.reverse:!!request.reverse;
  const [source,target]=reverse?[b,a]:[a,b];
  const status=(item,t)=>{
   if(t<item.at)return 'before tracking';
   const slip=item.days.includes(t),avoid=item.kept.includes(t);
   return slip&&avoid?'conflict':slip?'slip':avoid?'avoided':'missing';
  };
  const clear=x=>x==='slip'||x==='avoided';
  const rows=[],excluded=[];
  for(let t=d-14;t<=d-2;t++){
   const x=status(source,t),y=status(target,t+1);
   (clear(x)&&clear(y)?rows:excluded).push({t,x,y});
  }
  const slips=rows.filter(r=>r.x==='slip'),avoids=rows.filter(r=>r.x==='avoided');
  const hits=slips.filter(r=>r.y==='slip'),exceptions=slips.filter(r=>r.y==='avoided');
  const controls=avoids.filter(r=>r.y==='slip');
  const row=r=>when(r.t)+' '+r.x+' → '+when(r.t+1)+' '+r.y;
  const lines=['“'+source.text+'” → “'+target.text+'” the following day · '+when(d-14)+' to '+when(d-1)+'.'];
  const state=focus.sequence={reverse,index:request.view?prior.sequence.index:undefined};
  if(request.view==='pick'||request.view==='practice'){
   const k=request.pick,idx=k==='first'?0:k==='last'||k==='latest'?hits.length-1:k==='next'?(state.index??-1)+1:
    k==='previous'?(state.index??hits.length)-1:typeof k==='number'?k-1:state.index??hits.length-1;
   if(!hits[idx])lines.push(hits.length?'No such sequence. I kept your position.':'No clear sequence to inspect.');
   else{
    state.index=idx;
    lines.push('Sequence '+(idx+1)+' of '+hits.length+' · '+row(hits[idx])+'.');
    if(request.view==='practice'){
     const contrast=exceptions.slice().sort((x,y)=>Math.abs(x.t-hits[idx].t)-Math.abs(y.t-hits[idx].t))[0];
     if(contrast)lines.push('Contrast '+row(contrast)+'. What did you do differently the following day?');
     lines.push('Before the next session, ask yourself “'+practiceCue(target)+'”');
     if(target.works)lines.push('You said “'+target.works+'” helps with the second mistake. When would you use it?');
     lines.push('No report was added.');
    }
   }
  }else if(request.view){
   const list=request.view==='gaps'?excluded:request.view==='exceptions'?exceptions:hits;
   lines.push(list.length?list.map((r,i)=>(i+1)+'. '+row(r)).join('\n'):'No matching dates.');
  }else{
   const tally=(title,n,total)=>title+' — '+(total?n+' of '+total+' next days with the second mistake.':'no clear pairs.');
   lines.push(tally('After a reported slip',hits.length,slips.length),tally('After reported avoidance',controls.length,avoids.length));
   if(Math.min(slips.length,avoids.length)<2)lines.push('Too few clear pairs to compare the two rates.');
   else{
    const difference=hits.length*avoids.length-controls.length*slips.length;
    lines.push('The second mistake was reported '+(difference>0?'more often':difference<0?'less often':'equally often')+' after a slip compared with avoidance.');
   }
   lines.push(excluded.length+' of 13 day pairs excluded. Ask “show sequence gaps” or “what about the reverse?”');
   if(hits.length)lines.push('Try “show sequence dates” or “how can I break that sequence?”');
  }
  lines.push('Only completed days count. Reports can overlap and do not establish cause.');
  return say(lines.join('\n'));
 }
 // Compare only dates where both mistakes had one unambiguous outcome.
 // An entry in one diary never implies avoidance in the other.
 function mistakePair(s,q){
  const match=/^(?:compare|review|check) (?:my )?mistakes? (?:number )?#?([1-9]\d*) (?:and|with|vs|to) (?:mistake )?(?:number )?#?([1-9]\d*)$/.exec(q);
  const choose=/^(?:explain|review|show|break down) (?:the )?(?:overlap|pair) (?:number )?#?([1-9]\d*)$/.exec(q);
  const dates=/^(?:show (?:me )?(?:the )?(?:overlap dates|shared dates|pair breakdown)|when did (?:they|both) happen together|which days did (?:only one happen|i avoid both))$/.test(q);
  const trend=/^(?:is (?:the |that |their )?overlap (?:improving|changing|getting worse)|compare (?:their |the )?overlap (?:by week|week by week)|are they happening together (?:more|less)(?: often)?)$/.test(q);
  const gaps=/^(?:which days were excluded|show (?:the )?(?:excluded days|missing days|conflicting dates))$/.test(q);
  const prior=last?.mistakePair,d=day();
  const exercise=pairRequest(q),sequence=mistakeSequenceQuestion(q,prior);
  const direct=match||sequence?.pair;
  if(!direct&&(!(choose||dates||trend||gaps||exercise||sequence)||!prior||prior.day!==d||count-prior.turn>1||now()<last.at||now()-last.at>=RECENT))return null;
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to compare reports.');}
  const pairs=sequence?.pair?[sequence.pair]:match?[[+match[1],+match[2]]]:prior.pairs;
  const index=direct?0:choose?+choose[1]-1:prior.index;
  const identity=JSON.stringify(pairs.map(pair=>pair.map(n=>s.items[n-1])));
  if(!direct&&identity!==prior.identity){last=null;return say('The reports changed. Ask for a fresh comparison of your mistakes.');}
  if(!pairs[index]){
   last={at:now(),mistakePair:{...prior,turn:count}};
   return say('Choose one of the listed pairs, for example “explain pair 1”.');
  }
  const [a,b]=pairs[index].map(n=>s.items[n-1]);
  if(a?.kind!=='mistake'||b?.kind!=='mistake'||a.id===b.id){
   last=null;return say('Choose two different mistake numbers from “show memory”.');
  }
  if(![a,b].every(i=>Number.isInteger(i.at)&&i.at<=d)){
   last=null;return say('I need valid tracking dates for both mistakes.');
  }
  last={at:now(),mistakePair:{pairs,identity,index,day:d,turn:count}};
  if(sequence)return mistakeSequence(a,b,d,sequence,prior,last.mistakePair);
  const start=Math.max(d-13,a.at,b.at),both=[],first=[],second=[],neither=[],conflicts=[],missing=[];
  for(let t=d;t>=start;t--){
   const x=a.days.includes(t),y=b.days.includes(t),u=a.kept.includes(t),v=b.kept.includes(t);
   if(x&&u||y&&v)conflicts.push(t);
   else if(!x&&!u||!y&&!v)missing.push(t);
   else (x&&y?both:x?first:y?second:neither).push(t);
  }
  const clear=[...both,...first,...second,...neither];
  const lines=['First “'+a.text+'” and second “'+b.text+'” · '+when(start)+' to '+when(d)+'.'];
  const describe=(label,days)=>label+' — '+(days.length?days.map(when).join(', '):'none')+'.';
  if(exercise){
   pairExercise(exercise,lines,a,b,d,both,first,second,neither,conflicts,missing);
  }else if(gaps){
   lines.push(describe('Conflicting reports',conflicts),describe('One or both reports missing',missing));
  }else if(trend){
   const week=end=>({total:clear.filter(t=>t>end-7&&t<=end).length,shared:both.filter(t=>t>end-7&&t<=end).length});
   const recent=week(d),previous=week(d-7);
   const summary=w=>w.total?w.shared+' of '+w.total+' paired days':'no paired days';
   lines.push('Last 7 days — '+summary(recent)+'. Previous 7 days — '+summary(previous)+'.');
   if(Math.min(recent.total,previous.total)<2)lines.push('Too few paired reports to compare weeks.');
   else{
    const delta=recent.shared*previous.total-previous.shared*recent.total;
    lines.push('Both happened on '+(delta>0?'a larger':delta<0?'a smaller':'the same')+' share of paired days in the last 7 days.');
   }
  }else{
   lines.push(clear.length?'Both happened on '+both.length+' of '+clear.length+' paired days.':'No paired days with clear reports.');
   if(clear.length)lines.push(describe('Both happened',both),describe('Only the first',first),describe('Only the second',second),describe('Both avoided',neither));
   lines.push('Ask “are they happening together less often?” or “which days were excluded?”');
   if(s.length!=='short')lines.push('For next-day patterns, ask “does the second follow the first?”');
   if(both.length)lines.push('Ask “what happened the next day?”'+(both.length>=2?' or say “practise this pair”.':''));
  }
  if(!gaps&&!exercise)lines.push('Excluded '+missing.length+' incomplete and '+conflicts.length+' conflicting days.');
  lines.push('The reports do not establish order or cause.');
  return say(lines.join('\n'));
 }
 function sharedMistakes(s){
  last=null;
  if(s.paused||isPaused())return say('Coaching memory is paused. Resume it to compare reports.');
  const d=day(),rows=s.items.filter(i=>i.kind==='mistake'&&Number.isInteger(i.at)).map(i=>({i,days:reported(i,d).slips.filter(t=>t>=i.at)}));
  const pairs=[];
  for(const [j,a] of rows.entries())for(const b of rows.slice(j+1)){
   const overlap=a.days.filter(x=>b.days.includes(x));
   if(overlap.length>=2)pairs.push({a,b,overlap});
  }
  if(!pairs.length)return say('I need both mistakes reported on at least two shared days in the last 14 days to call it a pattern.');
  pairs.sort((a,b)=>b.overlap.length-a.overlap.length||b.overlap[0]-a.overlap[0]);
  const lines=['Mistakes you reported on the same days in the last 14 days.'];
  const shown=pairs.slice(0,s.length==='short'?1:3),refs=shown.map(({a,b})=>[s.items.indexOf(a.i)+1,s.items.indexOf(b.i)+1]);
  last={at:now(),mistakePair:{pairs:refs,index:refs.length===1?0:null,day:d,turn:count,identity:JSON.stringify(shown.map(({a,b})=>[a.i,b.i]))}};
  for(const [j,{a,b,overlap}] of shown.entries()){
   lines.push('Pair '+(j+1)+' · “'+a.i.text+'” and “'+b.i.text+'” on '+overlap.length+' shared days'+
    (s.length==='short'?'':' ('+overlap.map(when).join(', ')+')')+'.');
  }
  lines.push('I can’t tell which came first or whether one caused the other.');
  lines.push('Say “explain pair 1” for the dates and reports behind it.');
  return say(lines.join('\n'));
 }
 // A later report of avoidance closes one group of slips, even when several
 // slips precede it. Missing dates cannot establish when behaviour changed.
 function recoveryFollowup(q){
  if(/^what about (?:a|one) week$/.test(q))return {mode:'summary',width:7,switchOnly:true};
  const window=/^(?:(?:did (?:my |the )?recoveries (?:hold|last)|did i slip again|how often did i slip again)(?: (?:for|within|over|in) (?:the next )?(one|three|seven|1|3|7) days?)?|what about (one|three|seven|1|3|7) days?)$/.exec(q);
  if(window){
   const token=window[1]||window[2];
   return {mode:'summary',width:({one:1,three:3,seven:7})[token]||Number(token)||null,switchOnly:!!window[2]};
  }
  if(/^(?:show (?:me )?(?:the )?(?:repeat slip|relapse|post recovery|post-recovery) (?:dates|evidence|timeline)|which recoveries held)$/.test(q))return {mode:'dates'};
  if(/^(?:which recovery lasted longest|what was my longest run after recovery)$/.test(q))return {mode:'longest'};
  if(/^(?:how (?:do|can) i (?:avoid slipping again|make (?:it|my recovery) last)|(?:practi[cs]e|rehearse) (?:my |the )?recovery)$/.test(q))return {mode:'practice'};
  return null;
 }
 // One start per completed slip interval. The avoidance that closed the
 // interval isn't one of the following days. Never bridge a gap for a run.
 function afterRecovery(lines,item,d,groups,state,mode,width){
  const rows=groups.filter(g=>g.end!=null).map(({end})=>{
   let run=0;
   while(end+run<d&&state(end+run+1)==='avoided')run++;
   const missing=[],conflict=[];
   let repeat;
   for(let t=end+1;t<=Math.min(d,end+width);t++){
    const status=state(t);
    if(status==='slip'){repeat=t;break;}
    if(status==='unknown')missing.push(t);
    if(status==='conflict')conflict.push(t);
   }
   return {end,run,repeat,missing,conflict,pending:repeat==null&&end+width>d};
  });
  if(!rows.length){lines.push('No reported avoidance after a clear slip yet. I need one before checking what followed.');return;}
  const duration=n=>n+' day'+(n===1?'':'s');
  if(mode==='longest'){
   const best=Math.max(...rows.map(r=>r.run));
   if(!best){lines.push('No recovery has a clear avoidance report on the very next day.');return;}
   lines.push('Longest uninterrupted run of reported avoidance after recovery — '+duration(best)+'.');
   for(const r of rows.filter(r=>r.run===best)){
    const stop=r.end+best+1;
    const reason=stop>d?'through today':({unknown:'no report',conflict:'conflicting reports',slip:'reported slip'})[state(stop)]+' on '+when(stop);
    lines.push('Recovered on '+when(r.end)+' → '+when(r.end+1)+' to '+when(stop-1)+' ('+reason+').');
   }
   return;
  }
  const held=rows.filter(r=>r.run>=width),repeats=rows.filter(r=>r.repeat!=null);
  const pending=rows.filter(r=>r.pending),unclear=rows.length-held.length-repeats.length-pending.length;
  lines.push('Following '+duration(width)+' after each reported recovery, excluding the recovery day.',
   'Avoided every day — '+held.length+'. Reported another slip — '+repeats.length+'. Incomplete or conflicting — '+unclear+'. Still in progress — '+pending.length+'.');
  if(mode==='dates'){
   for(const r of rows.reverse()){
    const detail=r.repeat!=null?'another slip reported on '+when(r.repeat):r.pending?'still in progress':r.run>=width?'avoided every day through '+when(r.end+width):'unclear';
    lines.push(when(r.end)+' → '+detail+'.'+(r.missing.length?' No report on '+r.missing.map(when).join(', ')+'.':'')+
     (r.conflict.length?' Conflicting reports on '+r.conflict.map(when).join(', ')+'.':''));
   }
  }else if(mode==='practice'){
   const repeated=repeats.at(-1),clear=held.at(-1);
   if(!repeated&&!clear){lines.push('I need a reported repeat or a fully documented run to build this exercise.');return;}
   if(repeated)lines.push('Think back to '+when(repeated.end)+' and the next reported slip on '+when(repeated.repeat)+'.');
   if(clear)lines.push((repeated?'Compare that with':'Think back to')+' the clear run after '+when(clear.end)+' through '+when(clear.end+width)+'. What would you repeat?');
   lines.push(practiceCue(item));
   if(item.works)lines.push('You said “'+item.works+'” helps. When would you use it next time?');
  }else lines.push('Try “show repeat slip dates”, “which recovery lasted longest?” or “how can I avoid slipping again?”');
 }
 function slipRecovery(s,q){
  const request=/^(?:how (?:quickly|fast) do i (?:recover|bounce back) (?:from|after)|how long (?:until i avoid|does it take me to recover from)|(?:show|review) (?:my )?recovery (?:after|for|from)) (?:my )?mistake (?:number )?#?([1-9]\d*)$/.exec(q);
  const general=/^(?:how (?:quickly|fast) do i (?:recover|bounce back) after (?:a slip|a mistake|slipping)|show (?:my )?slip recovery)$/.test(q);
  const evidence=/^(?:show (?:me )?(?:the )?recovery (?:dates|evidence|timeline)|when did i avoid it again)$/.test(q);
  const tomorrow=/^(?:what (?:happened|happens) (?:on )?the day after (?:a slip|each slip|i slipped)|did i avoid it the next day)$/.test(q);
  const latest=/^(?:what about (?:the|my) last slip|how long since (?:the|my) last slip)$/.test(q);
  const prior=last?.recovery,d=day();
  const after=recoveryFollowup(q);
  if(!request&&!general&&(!(evidence||tomorrow||latest||after)||!prior||prior.day!==d||count-prior.turn>1||now()<last.at||now()-last.at>=RECENT||after?.switchOnly&&!prior.width))return null;
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to review slip reports.');}
  const mistakes=s.items.filter(i=>i.kind==='mistake');
  if(general&&mistakes.length!==1){
   last=null;
   return say(!mistakes.length?'No saved mistakes to review.':'Which mistake? Say “show recovery for mistake” followed by its number.\n'+
    mistakes.map(i=>(s.items.indexOf(i)+1)+'. '+i.text).join('\n'));
  }
  const n=general?s.items.indexOf(mistakes[0])+1:request?Number(request[1]):prior.n;
  const i=s.items[n-1],identity=JSON.stringify([i?.id,i?.text,i?.at]);
  if(i?.kind!=='mistake'||!Number.isInteger(i.at)||i.at>d||!request&&!general&&identity!==prior.identity){
   last=null;return say('Choose a current mistake number from “show memory” and ask for its recovery dates again.');
  }
  if(after&&basisStamp(i)!==prior.stamp){last=null;return say('Those reports changed. Ask for a fresh recovery review.');}
  const start=Math.max(d-29,i.at),slips=new Set(i.days),avoided=new Set(i.kept);
  const state=t=>slips.has(t)?avoided.has(t)?'conflict':'slip':avoided.has(t)?'avoided':'unknown';
  const groups=[],all=[];
  let open=null;
  for(let t=start;t<=d;t++){
   const status=state(t);
   if(status==='slip'){
    if(!open){open={days:[],unknown:[],conflict:[]};groups.push(open);}
    open.days.push(t);all.push(t);
   }else if(open){
    if(status==='avoided'){open.end=t;open=null;}
    else open[status].push(t);
   }
  }
  const lines=['Mistake '+n+' “'+i.text+'” · '+when(start)+' to '+when(d)];
  if(!all.length){last=null;return say(lines[0]+'\nNo clear slip reports in this window.');}
  const width=after?(after.width||prior.width||3):null;
  last={at:now(),recovery:{n,identity,turn:count,day:d,width,stamp:basisStamp(i)}};
  const days=xs=>xs.map(when).join(', ')||'none';
  const duration=x=>x+' day'+(x===1?'':'s');
  if(after){
   afterRecovery(lines,i,d,groups,state,after.mode,width);
  }else if(tomorrow){
   const by={slip:[],avoided:[],unknown:[],conflict:[]};
   for(const t of all)if(t<d)by[state(t+1)].push(t+1);
   lines.push('Calendar days immediately after a reported slip',
    'Avoided — '+days(by.avoided)+'.','Another slip — '+days(by.slip)+'.',
    'No report — '+days(by.unknown)+'.','Conflicting reports — '+days(by.conflict)+'.');
   if(slips.has(d)&&!avoided.has(d))lines.push('Tomorrow is still ahead, so today’s slip is excluded.');
  }else if(latest){
   const t=all.at(-1),end=groups.at(-1).end;
   lines.push('Latest reported slip — '+when(t)+(t===d?' (today).':' ('+duration(d-t)+' ago).'),
    end==null?'No clear avoidance report since then.':'Next reported avoidance — '+when(end)+', '+duration(end-t)+' later.');
   if(end==null&&i.works)lines.push('You said this helps — '+i.works+'.');
  }else{
   const gaps=groups.filter(g=>g.end!=null).map(g=>g.end-g.days[0]).sort((a,b)=>a-b);
   if(gaps.length){
    const mid=Math.floor(gaps.length/2),median=(gaps[mid]+gaps[Math.floor((gaps.length-1)/2)])/2;
    lines.push((gaps.length===1?'One interval — ':'Median across '+gaps.length+' intervals — ')+duration(median)+' from the first reported slip to the next reported avoidance.');
   }
   if(open)lines.push('No clear avoidance report yet after '+when(open.days[0])+'. This open interval is excluded.');
   lines.push('Repeated slips before one avoidance count together. Gaps between reports do not tell me when you recovered.');
   if(evidence){
    for(const g of groups.slice().reverse()){
     lines.push('Slips on '+days(g.days)+' → '+(g.end==null?'still open':'avoided on '+when(g.end)+' ('+duration(g.end-g.days[0])+')')+'.');
     if(g.unknown.length)lines.push('No report — '+days(g.unknown)+'.');
     if(g.conflict.length)lines.push('Conflicting reports — '+days(g.conflict)+'.');
    }
   }else lines.push('Ask “show recovery dates” or “what happened the day after each slip?”'+(gaps.length?' Try “did I slip again within three days?”':''));
  }
  return say(lines.join('\n'));
 }
 // Only adjacent completed days within a single window can establish a
 // transition. A gap, the split between periods and today are never bridged.
 // Count clear days *between* two slips. A partial interval since the
 // latest slip and a gap in reporting cannot establish a repeat interval.
 function spacingRequest(q,at){
  q=q.replace(/^(?:can|could|would) you (?:please )?/,'');
  const start=/^(?:how (?:long|many days) (?:do i (?:usually )?go |are there )?between (?:slips|misses|repeats)|(?:compare|review|show) (?:my |the )?(?:time|gaps|days) between (?:slips|misses|repeats)|are (?:my )?(?:slips|misses|repeats) getting (?:farther|further) apart) (?:for|on) (?:my )?(mistake|goal) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(start)return {kind:start[1],n:Number(start[2])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(start[2])};
  if(last?.spacing?.turn!==at-1)return null;
  if(/^(?:show|list) (?:me )?(?:the |my )?(?:repeat intervals|gaps between (?:slips|misses|repeats)|completed gaps)$/.test(q))return {view:q.endsWith('completed gaps')?'complete':'all'};
  if(/^(?:which gaps (?:were excluded|did you skip)|show (?:the )?(?:excluded|incomplete) (?:gaps|intervals))$/.test(q))return {view:'excluded'};
  if(/^(?:how (?:long|many days) since (?:my |the )?last (?:slip|miss|repeat)|what about (?:the |my )?current gap|am i past my usual gap)$/.test(q))return {view:'open'};
  if(/^(?:are (?:they|my slips|my misses|the gaps) getting (?:further apart|farther apart|longer)|compare (?:the |my )?(?:recent|latest) gaps)$/.test(q))return {view:'trend'};
  if(/^(?:how (?:can|do) i (?:extend|stretch) (?:that|this|the) gap|help me (?:extend|stretch) (?:that|this|the) gap)$/.test(q))return {view:'practice'};
  const select=/^(?:(?:show|review|inspect|explain) (?:me )?)?(?:the |my )?(?:(longest|shortest|latest|previous|next) gap|gap (?:number )?([1-9]\d?))$/.exec(q);
  return select?{view:'detail',select:select[1]||Number(select[2])}:null;
 }
 function spacingReview(s,req){
  const d=day(),t=now(),prior=last?.spacing;
  const stale=()=>{last=null;return say('Choose a current number from “show memory” and ask “show gaps between slips for mistake 1” or “show gaps between misses for goal 2”.');};
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to compare reports.');}
  if(!Number.isFinite(t)||!req.n&&(!prior||prior.day!==d||t<last.at||t-last.at>=RECENT))return stale();
  const n=req.n||prior.n,i=s.items[n-1];
  if(!i||!Number.isInteger(i.at)||i.at>d||(req.n?i.kind!==req.kind:basisStamp(i)!==prior.stamp))return stale();
  const goal=i.kind==='goal',bad=goal?'miss':'slip',good=goal?'met':'avoided';
  const {slips,held,missing,conflicts}=reviewDays(i,d,56);
  const interval=(left,end,open=false)=>{
   const inside=x=>left<x&&x<=(open?end:end-1);
   const absent=missing.filter(inside),mixed=conflicts.filter(inside);
   return {left,end,days:held.filter(inside),absent,mixed,clear:!(absent.length+mixed.length)};
  };
  const gaps=slips.slice(1).map((left,k)=>interval(left,slips[k]));
  const complete=gaps.filter(g=>g.clear),excluded=gaps.filter(g=>!g.clear);
  const current=slips.length?interval(slips[0],d,true):null;
  const median=rows=>{
   const values=rows.map(r=>r.days.length).sort((a,b)=>a-b),k=Math.floor(values.length/2);
   return values.length%2?values[k]:(values[k-1]+values[k])/2;
  };
  const span=g=>when(g.left)+' → '+when(g.end);
  const days=n=>n+' day'+(n===1?'':'s');
  const dates=arr=>arr.slice().reverse().map(when).join(', ');
  const issues=g=>[g.absent.length?'missing '+dates(g.absent):'',g.mixed.length?'conflicting '+dates(g.mixed):''].filter(Boolean).join(' • ');
  const describe=(g,k)=>'Gap '+(k+1)+' • '+span(g)+' • '+(g.clear?days(g.days.length)+' on track':issues(g));
  let index=req.n?0:prior.index;
  const lines=['“'+i.text+'” • '+when(Math.max(d-55,i.at))+' to '+when(d)+'.'];
  const trend=()=>{
   if(complete.length<4)return 'I need four complete gaps to compare two groups of at least two.';
   const size=Math.floor(complete.length/2),recent=median(complete.slice(0,size)),earlier=median(complete.slice(-size));
   return 'Median days on track between reports of a '+bad+' • earliest '+size+' gaps '+earlier+', latest '+size+' gaps '+recent+
    (recent===earlier?' (unchanged).':recent>earlier?' (longer).':' (shorter).')+(complete.length%2?' I left out the middle gap for equal groups.':'')+' This describes your reports only.';
  };
  if(!req.view){
   lines.push(slips.length+' clear '+bad+(slips.length===1?'':goal?'es':'s')+'. '+complete.length+' complete gaps, '+excluded.length+' excluded. I count days on track strictly between two reported '+(goal?'misses':'slips')+'.');
   if(complete.length)lines.push('Median across complete gaps • '+days(median(complete))+'. '+describe(complete[0],gaps.indexOf(complete[0]))+'.');
   lines.push(trend(),'Ask “show repeat intervals”, “which gaps were excluded?” or “what about my current gap?”');
  }else if(req.view==='trend')lines.push(trend());
  else if(req.view==='open'){
   if(!current)lines.push('No clear '+bad+' in this window to measure from.');
   else{
    lines.push('Last reported '+bad+' • '+when(current.left)+'. '+days(current.days.length)+' on track since then. This interval is still open.');
    if(!current.clear)lines.push('I can’t confirm a continuous run • '+issues(current)+'.');
    else if(complete.length>=2){
     const mid=median(complete);
     lines.push('So far you are '+(current.days.length>mid?'above':current.days.length<mid?'below':'at')+' the median of '+days(mid)+' for completed gaps. This doesn’t predict another '+bad+'.');
    }
   }
  }else if(req.view==='practice'){
   lines.push(i.works?'You said this helps • '+i.works:practiceCue(i),'Before your next attempt, choose one sign to watch for. Afterwards, record whether you '+(goal?'met or missed the goal':'avoided or repeated the mistake')+'.');
  }else if(req.view==='detail'){
   const key=req.select;
   if(key==='longest'||key==='shortest'){
    const size=Math[key==='longest'?'max':'min'](...complete.map(g=>g.days.length));
    const ties=complete.filter(g=>g.days.length===size);
    if(ties.length>1)lines.push('Tied gaps • '+ties.map(g=>gaps.indexOf(g)+1).join(', ')+'. Showing the latest.');
    index=gaps.indexOf(ties[0]);
   }else index=key==='latest'?0:key==='previous'?index+1:key==='next'?index-1:key-1;
   if(!gaps[index]){
    lines.push(!complete.length&&['longest','shortest'].includes(key)?'No complete gap to rank.':'No such gap. Gap 1 is the most recent interval when available.');
    index=prior.index;
   }else{
    const g=gaps[index];
    lines.push(describe(g,index)+'.');
    if(g.days.length)lines.push((goal?'Goal met':'Mistake avoided')+' • '+dates(g.days)+'.');
    if(!g.clear)lines.push('The unconfirmed dates could hide another '+bad+'. I excluded this interval.');
    else if(!g.days.length)lines.push('The two reports were on consecutive dates.');
   }
  }else{
   const rows=req.view==='all'?gaps:req.view==='complete'?complete:excluded;
   lines.push(...(rows.length?rows.map(g=>describe(g,gaps.indexOf(g))):[req.view==='all'?'I need two clear reports of a '+bad+' to form a gap.':req.view==='complete'?'No complete intervals.':'No excluded intervals.']));
  }
  point(i);last.spacing={n,index,stamp:basisStamp(i),turn:count,day:d};
  return say(lines.join('\n'));
 }
 function habitShiftQuestion(q){
  q=q.replace(/^(?:can|could|would) you (?:please )?/,'');
  const number=token=>Number(token)||['','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(token);
  const depth=/^(?:show|compare|review) (?:my )?(?:next[- ]day results by streak length|streak outcomes|streak checkpoints)(?: (?:for|on) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten))?$/.exec(q);
  if(depth)return {view:'checkpoints',...(depth[1]?{kind:depth[1],n:number(depth[2])}:{})};
  const checkpoint=/^(?:what (?:happened|about) after|show (?:me )?(?:the )?results after) (one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\d?) (?:straight |consecutive )?(slips?|miss(?:es)?|days? on track|days? off track)$/.exec(q);
  if(checkpoint)return {view:'checkpoint',length:number(checkpoint[1]),held:checkpoint[2].endsWith('on track')};
  if(/^(?:have i been here before|compare (?:my |the )?(?:current|latest) streak|what usually happens after a streak like this)$/.test(q))return {view:'similar'};
  if(/^(?:show (?:the )?(?:missing|excluded) streak outcomes|which streak outcomes were excluded)$/.test(q))return {view:'incomplete'};
  if(/^(?:compare (?:the )?(?:different|opposite) outcomes|what can i try at that point)$/.test(q))return {view:'contrast'};
  const matched=/^(?:show|review|compare) (?:my )?(?:repeats (?:and|vs|versus) setbacks|next[- ]day results by weekday|repeat rates by weekday) (?:for|on) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(matched)return {kind:matched[1],n:number(matched[2]),view:'matchedPairs'};
  if(/^(?:compare repeats (?:and|vs|versus) setbacks|compare (?:the )?same weekdays|show (?:the )?matched pairs|do i (?:slip|miss) more after (?:a slip|a miss|missing|slipping))$/.test(q))return {view:'matchedPairs'};
  if(/^(?:show (?:the )?unmatched weekdays|which weekdays (?:were excluded|couldn['’]?t you match))$/.test(q))return {view:'unmatchedPairs'};
  const detail=/^(?:what about|show|explain|inspect) (?:the )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?(?: pairs)?$/.exec(q);
  if(detail)return {view:'weekdayPairs',weekday:weekdays.findIndex(w=>w.toLowerCase()===detail[1])};
  const runs=/^(?:show|review|compare|find) (?:me )?(?:my )?(?:(?:mistake|slip|miss|repeat) )?(?:runs|streaks) (?:for|on) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(runs)return {kind:runs[1],n:number(runs[2]),view:'runs'};
  if(/^(?:show (?:me )?(?:the |my )?(?:repeat |slip |miss )?streaks|were (?:they|those) (?:all )?(?:one|the same) streak|how many separate (?:runs|streaks))$/.test(q))return {view:'runs'};
  const run=/^(?:(?:show|explain|inspect|review) (?:me )?)?(?:the |my )?(?:(latest|last|first|next|previous|longest) streak|streak (?:number )?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten))$/.exec(q);
  if(run)return {view:'run',select:run[1]||number(run[2])};
  if(/^(?:what (?:happened|came) (?:before|after) (?:that|the) streak|what broke (?:that|the) streak)$/.test(q))return {view:'run'};
  if(/^(?:how (?:do|can) i (?:break|interrupt|stop) (?:that|this|the) streak|help me break (?:that|this|the) streak)$/.test(q))return {view:'break'};
  const start=/^(?:compare|show|review) (?:my )?(?:next[- ]day (?:patterns|results|habits)|habit consistency|repeat rates|follow[- ]through) (?:for|on) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(start)return {kind:start[1],n:number(start[2])};
  const period=/^(?:compare|use|what about) (?:the )?(?:two )?(7|14|seven|fourteen)[ -]day (?:windows|periods)$/.exec(q);
  if(period)return {width:['7','seven'].includes(period[1])?7:14};
  if(/^(?:show (?:the )?(?:repeat dates|repeat slips|repeat misses)|when did i (?:repeat it|miss twice))$/.test(q))return {view:'repeat'};
  if(/^(?:show (?:the )?(?:bounce[- ]backs|bounce[- ]back dates)|when did i bounce back)$/.test(q))return {view:'recover'};
  if(/^(?:show (?:the )?carryover dates|when did i stay on track)$/.test(q))return {view:'kept'};
  if(/^(?:show (?:the )?(?:setbacks|setback dates)|when did i fall off track)$/.test(q))return {view:'lost'};
  if(/^(?:show (?:the )?(?:excluded pairs|missing pairs)|which pairs did you exclude)$/.test(q))return {view:'excluded'};
  if(/^(?:repeat (?:the )?(?:habit comparison|next[- ]day comparison)|show (?:the )?follow[- ]through again)$/.test(q))return {view:'summary'};
  return null;
 }
 function habitShift(s,request){
  const d=day(),t=now(),prior=last?.habitShift;
  const stale=()=>{last=null;return say('The reports or selection changed. Ask for a new next-day comparison.');};
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to compare your reports.');}
  if(!request.n&&(!prior||prior.day!==d||prior.turn!==count-1||t<last.at||t-last.at>=RECENT))return stale();
  const n=request.n||prior.n,i=s.items[n-1];
  if(!i||!Number.isInteger(i.at)||i.at>d||!Number.isFinite(t)||request.n&&i.kind!==request.kind){
   last=null;return say('Choose a saved goal or mistake with a tracking date. Say “show memory” for its number.');
  }
  const stamp=basisStamp(i);
  if(!request.n&&stamp!==prior.stamp)return stale();
  const goal=i.kind==='goal',width=request.n?14:request.width||prior.width;
  const view=request.view||(request.n?'summary':request.width&&['run','break'].includes(prior.view)?'runs':prior.view);
  const positive=goal?'met':'avoided',negative=goal?'missed':'slip';
  const held=new Set(i.kept),missed=new Set(i.days);
  const status=x=>x<i.at?'before tracking':held.has(x)?missed.has(x)?'conflicting':positive:missed.has(x)?negative:'missing';
  const clear=x=>x===positive||x===negative;
  const window=end=>{
   const start=end-width+1,rows={repeat:[],recover:[],kept:[],lost:[],excluded:[]};
   for(let x=start;x<end;x++){
    const a=status(x),b=status(x+1);
    const key=!clear(a)||!clear(b)?'excluded':a===positive?(b===positive?'kept':'lost'):(b===positive?'recover':'repeat');
    rows[key].push(when(x)+' '+a+' → '+when(x+1)+' '+b);
   }
   return {...rows,start,end};
  };
  const a=window(d-width-1),b=window(d-1);
  const lines=[(goal?'Goal ':'Mistake ')+n+' “'+i.text+'” · two '+width+'-day periods ending yesterday.'];
  if(['checkpoints','checkpoint','similar','incomplete','contrast'].includes(view)){
   // A report following a gap can be halfway through a run. Only a clear
   // switch establishes its first day. One run can reach several checkpoints.
   const rows=[],uncertain=[];
   let start=null;
   for(let x=a.start;x<=b.end;x++){
    const state=status(x),before=status(x-1);
    if(!clear(state)){start=null;continue;}
    if(x>a.start&&clear(before)&&state!==before)start=x;
    const next=x===b.end?'today excluded':status(x+1);
    if(start===null){uncertain.push(x);continue;}
    rows.push({start,end:x,length:x-start+1,held:state===positive,next});
   }
   const label=r=>r.length+' '+(r.held?'day'+(r.length===1?'':'s')+' on track':
    goal?r.length===1?'miss':'misses':r.length===1?'slip':'slips');
   const describe=r=>when(r.start)+(r.end===r.start?'':' to '+when(r.end))+' → '+when(r.end+1)+' '+r.next;
   const outcome=r=>r.next===positive?(r.held?'stayed on track':'recovered'):(r.held?'setback':'repeated');
   const latest=rows.find(r=>r.end===b.end);
   const pick=view==='similar'?latest:view==='checkpoint'&&request.length?request:
    view==='checkpoint'||view==='contrast'?prior.pick:null;
   const selected=pick?{length:pick.length,held:pick.held}:null;
   const matching=p=>rows.filter(r=>r.length===p.length&&r.held===p.held);
   const summary=p=>{
    const hits=matching(p),known=hits.filter(r=>clear(r.next)),good=known.filter(r=>r.next===positive);
    return 'After '+label(p)+' · '+(known.length?(p.held?'stayed on track':'recovered')+' '+good.length+' of '+known.length+' times':'no clear next-day reports')+
     (hits.length>known.length?' ('+(hits.length-known.length)+' excluded)':'')+'.';
   };
   lines.push('I counted across both periods, starting each streak only after a clear switch in your reports.');
   if(view==='checkpoints'){
    const groups=rows.filter((r,j)=>matching(r)[0]===r).sort((u,v)=>Number(u.held)-Number(v.held)||u.length-v.length);
    for(const p of groups)lines.push(summary(p));
    if(!groups.length)lines.push('No confirmed streak starts in these reports.');
    lines.push('One streak can reach several lengths. Try “what happened after two '+(goal?'misses':'slips')+'?”, “compare my current streak” or “show excluded streak outcomes”.');
   }else if(view==='incomplete'){
    const excluded=rows.filter(r=>!clear(r.next));
    for(const r of excluded)lines.push(label(r)+' · '+describe(r)+'.');
    if(uncertain.length)lines.push('Unknown streak length on '+uncertain.map(when).join(', ')+'. The previous outcome was unclear or outside the review.');
    if(!excluded.length&&!uncertain.length)lines.push('No reported streak days excluded.');
   }else if(!selected){
    lines.push(view==='similar'?'I cannot establish a streak through yesterday. Yesterday was '+status(b.end)+'.':'Choose a streak length first. Try “what happened after two days on track?”');
   }else{
    if(view==='similar')lines.push('Through yesterday · '+label(selected)+'. I left today out.');
    const matches=matching(selected);
    lines.push(summary(selected));
    if(view==='contrast'){
     const good=matches.filter(r=>r.next===positive).at(-1),bad=matches.filter(r=>r.next===negative).at(-1);
     if(good&&bad){
      for(const r of [good,bad])lines.push(outcome(r)+' · '+describe(r)+'.');
      lines.push('What did you do differently on '+when(good.end+1)+' compared with '+when(bad.end+1)+'?');
     }else lines.push('I need both outcomes at that length to contrast two examples.');
     lines.push(i.works?'Your saved tactic is “'+i.works+'”. What would remind you to try it at that point?':practiceCue(i));
    }else{
     for(const r of matches)lines.push(describe(r)+' ('+(clear(r.next)?outcome(r):'excluded')+').');
     if(matches.length)lines.push('Ask “compare opposite outcomes” to review two examples.');
    }
   }
   lines.push('These reports cannot explain why it happened or predict the next day.');
   last={at:request.n?t:last.at,habitShift:{n,width,view,stamp,turn:count,day:d,pick:selected}};
   return say(lines.join('\n'));
  }
  if(['matchedPairs','unmatchedPairs','weekdayPairs'].includes(view)){
   // Match on the weekday of the outcome, not the preceding report.
   const groups=weekdays.map(name=>({name,afterMiss:[],afterHeld:[],excluded:[]}));
   for(const w of [a,b])for(let x=w.start+1;x<=w.end;x++){
    const prev=status(x-1),today=status(x),g=groups[weekday(x)];
    g[!clear(prev)||!clear(today)?'excluded':prev===negative?'afterMiss':'afterHeld'].push({x,prev,today});
   }
   const selected=request.weekday??(!request.n?prior.weekday:undefined);
   const afterMiss=goal?'after a miss':'after a slip',afterHeld=goal?'after meeting the goal':'after avoidance';
   const countBad=rows=>rows.filter(r=>r.today===negative).length;
   const fraction=rows=>rows.length?countBad(rows)+' of '+rows.length:'no clear pairs';
   const describe=g=>g.name+' · '+afterMiss+' — '+fraction(g.afterMiss)+'. '+afterHeld+' — '+fraction(g.afterHeld)+'.';
   const matched=g=>g.afterMiss.length&&g.afterHeld.length;
   lines.push((goal?'Missed days':'Slip days')+' grouped by the weekday of the second day in each pair.');
   if(view==='weekdayPairs'){
    const g=groups[selected];
    lines.push(describe(g));
    const rows=[...g.afterMiss,...g.afterHeld,...g.excluded].sort((u,v)=>u.x-v.x);
    for(const r of rows)lines.push(when(r.x-1)+' '+r.prev+' → '+when(r.x)+' '+r.today+
      (!clear(r.prev)||!clear(r.today)?' (excluded)':r.today===negative?r.prev===negative?' (repeat)':' (setback)':r.prev===negative?' (bounce-back)':' (stayed on track)'));
    if(!rows.length)lines.push('No pair ends on this weekday inside either period.');
    if(!matched(g))lines.push('I need a clear example after each previous outcome to match this weekday.');
   }else if(view==='unmatchedPairs'){
    const skipped=groups.filter(g=>!matched(g));
    if(!skipped.length)lines.push('All seven weekdays have both previous outcomes.');
    for(const g of skipped)lines.push(describe(g)+' '+g.excluded.length+' unclear pairs.');
   }else{
    const used=groups.filter(matched);
    lines.push(...used.map(describe));
    if(used.length<2)lines.push('Too few matched weekdays. I need at least two weekdays with clear pairs after both previous outcomes.');
    else{
     // There are at most four observations per weekday, so integer twelfths preserve ties.
     const average=field=>used.reduce((sum,g)=>sum+12*countBad(g[field])/g[field].length,0);
     const x=average('afterMiss'),y=average('afterHeld');
     const pct=k=>Number((100*k/(12*used.length)).toFixed(1));
     lines.push('Weighting each of '+used.length+' matched weekdays equally, the observed share was '+pct(x)+'% '+afterMiss+' and '+pct(y)+'% '+afterHeld+'.',
      x===y?'The two shares were equal.':'The share was '+pct(Math.abs(x-y))+' percentage points '+(x>y?'higher':'lower')+' '+afterMiss+'.');
    }
    lines.push('Ask “show unmatched weekdays” or “explain Mondays”.');
   }
   lines.push('Pairs can share a day. I skip the boundary between periods and unclear reports. These observations cannot establish a cause or predict your next day.');
   last={at:request.n?t:last.at,habitShift:{n,width,view,stamp,turn:count,day:d,weekday:selected}};
   return say(lines.join('\n'));
  }
  if(['runs','run','break'].includes(view)){
   // The comparison deliberately excludes the split pair. A continuous
   // run still crosses that boundary, so show how its pair counts reconcile.
   const runs=[];
   for(let x=a.start;x<=b.end;x++){
    if(status(x)!==negative)continue;
    if(runs.at(-1)?.end===x-1)runs.at(-1).end=x;
    else runs.push({start:x,end:x});
   }
   const repeated=runs.filter(r=>r.end>r.start);
   const size=r=>r.end-r.start+1;
   const best=Math.max(0,...repeated.map(size));
   const description=(r,j)=>'Streak '+(j+1)+' · '+when(r.start)+' to '+when(r.end)+' · '+size(r)+' days'+
    (size(r)===best?' (longest observed)':'')+(r.start<b.start&&r.end>=b.start?' · crosses the split':'')+'.';
   const adjacent=x=>x<a.start?'outside the review':x>b.end?'today excluded':when(x)+' '+status(x);
   let index=request.n||request.width?null:prior.index;
   const singles=runs.length-repeated.length;
   lines.push(repeated.length+' streak'+(repeated.length===1?'':'s')+' of two or more consecutive '+(goal?'missed days':'slip days')+'. '+singles+' single day'+(singles===1?'':'s')+' observed.');
   if(view==='runs'||!repeated.length){
    lines.push(...repeated.map(description));
    lines.push('The comparison counts '+a.repeat.length+' earlier and '+b.repeat.length+' recent repeat pairs. A streak of three days gives two pairs unless one crosses the split. The streak view joins consecutive days across that split.');
    if(repeated.length)lines.push('Try “show the latest streak” or “explain streak one”.');
   }else{
    const pick=request.select;
    if(index==null&&(pick==='next'||pick==='previous'||!pick&&repeated.length>1)){
     lines.push('Choose a streak first. Say “show the latest streak” or give its number.');
    }else{
     const j=typeof pick==='number'?pick-1:pick==='first'?0:pick==='longest'?repeated.findLastIndex(r=>size(r)===best):
      pick==='previous'?index-1:pick==='next'?index+1:pick?repeated.length-1:index??repeated.length-1;
     const r=repeated[j];
     if(!r)lines.push('Choose a streak from 1 to '+repeated.length+'.');
     else{
      index=j;
      lines.push(description(r,j),'Day before — '+adjacent(r.start-1)+'. Day after — '+adjacent(r.end+1)+'.');
      if(pick==='longest'&&repeated.filter(x=>size(x)===best).length>1)lines.push('Tied for longest. Showing the most recent tie.');
      if(view==='break'){
       lines.push('Think back to '+when(r.start)+' before the repeat on '+when(r.start+1)+'. '+practiceCue(i));
       if(r.end<b.end&&status(r.end+1)===positive)lines.push('You reported “'+positive+'” on '+when(r.end+1)+'. What changed that day?');
       if(i.works)lines.push('You said “'+i.works+'” helps. Where could you use that before the next repeat?');
       lines.push('Try writing one cue and one action to take when you notice it.');
      }else lines.push('Try “how can I break that streak?”');
     }
    }
   }
   lines.push('Only reported days count. Missing or conflicting days interrupt the evidence. They don’t prove recovery. Try “show streak outcomes” to compare what followed different streak lengths.');
   last={at:request.n?t:last.at,habitShift:{n,width,view,stamp,turn:count,day:d,index}};
   return say(lines.join('\n'));
  }
  const title={repeat:goal?'Repeated misses':'Repeated slips',recover:'Bounce-backs',kept:'Stayed on track',lost:'Setbacks',excluded:'Excluded pairs'};
  for(const w of [a,b]){
   lines.push((w===a?'Earlier':'Recent')+' · '+when(w.start)+' to '+when(w.end));
   if(view!=='summary'){
    lines.push(title[view]+' — '+w[view].length+'.',...w[view]);
   }else{
    const afterMiss=w.repeat.length+w.recover.length,afterHeld=w.kept.length+w.lost.length;
    lines.push(afterMiss?title.repeat+' — '+w.repeat.length+' of '+afterMiss+'. Bounce-backs — '+w.recover.length+'.':'No clear pairs after a '+(goal?'miss':'slip')+'.',
     afterHeld?'Stayed on track — '+w.kept.length+' of '+afterHeld+'. Setbacks — '+w.lost.length+'.':'No clear pairs after '+(goal?'meeting the goal':'avoidance')+'.',
     w.excluded.length+' excluded pairs.');
   }
  }
  if(view==='summary'){
   for(const [key,other,label] of [['repeat','recover','Repeat rate'],['kept','lost','Carryover rate']]){
    const x=a[key].length+a[other].length,y=b[key].length+b[other].length;
    if(Math.min(x,y)<2){lines.push(label+' — too few pairs to compare. I need at least two applicable pairs per period.');continue;}
    const delta=100*(b[key].length/y-a[key].length/x);
    lines.push(label+(delta?' was '+Number(Math.abs(delta).toFixed(1))+' percentage points '+(delta>0?'higher':'lower')+'.':' was unchanged.'));
   }
   lines.push('Try “show repeat dates”, “show streaks”, “show bounce-backs”, “show carryover dates”, “show setbacks” or “show excluded pairs”.',
    'Say “use '+(width===14?'seven':'fourteen')+' day windows” to change the comparison or “compare repeats and setbacks” to match weekdays.');
  }
  lines.push('Only adjacent days within each period count. Pairs can share a day. Missing and conflicting reports are excluded.');
  last={at:request.n?t:last.at,habitShift:{n,width,view,stamp,turn:count,day:d}};
  return say(lines.join('\n'));
 }
 // Compare a recent week against the preceding four weeks for the same
 // tracked item. Keep the matched-weekday view separate from the pooled rate.
 // Vary only unresolved dates within the original tracking windows. A case
 // shown here is arithmetic, never a check-in or a proposed report edit.
 function baselineSensitivity(lines,recent,base,positive,negative,view,previous,d){
  const unclear=x=>[...x.missing,...x.conflict].sort((a,b)=>b-a);
  const sizes=[recent,base].map(x=>x.total+unclear(x).length);
  const names=['Recent','Earlier'];
  const clear=recent.total>=2&&base.total>=4;
  const direction=n=>n>0?'higher':n<0?'lower':'unchanged';
  const diff=(a,n,b,m)=>a*m-b*n;
  const current=diff(recent.yes.length,recent.total,base.yes.length,base.total);
  const scenarios=[];
  for(const [period,x] of [recent,base].entries()){
   for(const date of unclear(x)){
    const n=recent.total+Number(period===0),m=base.total+Number(period===1);
    const outcomes=[1,0].map(ok=>{
     const a=recent.yes.length+(period===0?ok:0),b=base.yes.length+(period===1?ok:0);
     const score=diff(a,n,b,m);
     return {score,summary:a+' of '+n+' recent versus '+b+' of '+m+' earlier'};
    });
    const comparable=n>=2&&m>=4;
    const changes=clear&&outcomes.some(o=>Math.sign(o.score)!==Math.sign(current));
    scenarios.push({date,period,conflict:x.conflict.includes(date),outcomes,comparable,changes});
   }
  }
  lines.push('Hypothetical only. No reports changed.');
  if(view==='summary'){
   for(const [j,x] of [recent,base].entries()){
    const n=sizes[j],unknown=unclear(x).length;
    if(n)lines.push(names[j]+' coverage • '+x.total+' of '+n+' clear. '+positive+' could range from '+x.yes.length+' to '+(x.yes.length+unknown)+' of '+n+'.');
   }
   if(!sizes[1])lines.push('No earlier tracking dates to compare.');
   else if(sizes[0]<2||sizes[1]<4)lines.push('Even a complete record would be too short to compare.');
   else{
    const lo=diff(recent.yes.length,sizes[0],sizes[1]-base.no.length,sizes[1]);
    const hi=diff(sizes[0]-recent.no.length,sizes[0],base.yes.length,sizes[1]);
    const conclusion=Math.sign(lo)===Math.sign(hi)?'Every complete scenario gives the same comparison • '+direction(lo)+'.':
     'Possible recent comparisons range from '+direction(lo)+' to '+direction(hi)+'.';
    lines.push(conclusion+' These limits allow every unreported or conflicting day to resolve either way.');
   }
   if(clear){
    const pivotal=scenarios.filter(x=>x.changes).length;
    lines.push(pivotal+' individual date'+(pivotal===1?'':'s')+' could change the comparison independently.');
   }
   else lines.push('The current comparison needs at least two recent and four earlier clear days.');
   if(scenarios.length)lines.push('Try “review baseline gaps”, “show pivotal dates” or “review baseline conflicts”.');
   else lines.push('All tracked dates have a clear report.');
   return previous;
  }
  const move=['next','previous','last','first'].includes(view);
  const filter=move?previous?.filter||'all':view;
  const list=scenarios.filter(r=>filter==='pivotal'?r.changes:filter==='conflicts'?r.conflict:filter==='missing'?!r.conflict:true);
  if(!list.length){
   lines.push(filter==='pivotal'&&!clear?'There is no supported comparison to change yet.':'No dates in that group. Your selection is unchanged.');
   return previous;
  }
  const index=view==='next'?(previous?.index??-1)+1:view==='previous'?(previous?.index??list.length)-1:view==='last'?list.length-1:0;
  const row=list[index];
  if(!row){lines.push('No further date in this group. Your selection is unchanged.');return previous;}
  lines.push(names[row.period]+' • '+when(row.date)+(row.date===d?' (today, still open)':'')+' • '+(row.conflict?'conflicting':'unreported')+' • date '+(index+1)+' of '+list.length+'.');
  row.outcomes.forEach((o,j)=>lines.push('If '+(j?negative:positive).toLowerCase()+' • '+o.summary+' • '+(row.comparable?direction(o.score):'still too few clear days')+'.'));
  if(!clear&&row.comparable)lines.push('This one report would meet the minimum for comparison.');
  if(row.changes)lines.push('This date alone could change the comparison.');
  lines.push('Check your own record before deciding. Leave it unresolved if unsure. Say “next baseline gap” to continue.');
  return {filter,index};
 }
 function baselineReview(s,q){
  const start=/^(?:show|check|review|explain|what(?:'s| is)) (?:my |the )?(?:personal )?baseline (?:for|on) (?:my )?(goal|mistake) (?:number )?#?([1-9]\d*)$/.exec(q)||
   /^compare (?:my )?(goal|mistake) (?:number )?#?([1-9]\d*) (?:with|to|against) (?:my |the )?(?:baseline|usual rate|previous four weeks)$/.exec(q);
  const ref=/^(?:compare (?:it|that|this|that goal|that mistake) (?:with|to|against) (?:my |the )?(?:baseline|usual rate)|how (?:does that|do i) compare (?:with|to) (?:my )?(?:baseline|usual rate))$/.test(q);
  const prior=last?.baseline;
  const evidence=/^(?:show|list|which) (?:me )?(?:the )?(?:baseline dates|baseline reports|dates behind (?:that|the) baseline|days counted toward (?:my |the )?baseline)$/.test(q);
  const missed=/^(?:what was excluded|what did you leave out|which days (?:were excluded|are missing)|show (?:the )?excluded days)$/.test(q);
  const matched=/^(?:compare (?:only )?(?:matching|the same) weekdays|match (?:the )?weekdays|what about (?:the )?same weekdays)$/.test(q);
  const summary=/^(?:show (?:the |my )?baseline again|go back to (?:the |my )?baseline)$/.test(q);
  const sensitivity=/^(?:could (?:the )?(?:missing days|missing reports|gaps|conflicts) change (?:that|this|the comparison|my baseline)|how reliable is (?:that|my|the) baseline|show (?:the )?baseline (?:uncertainty|limits|coverage))$/.test(q)?'summary':
   /^(?:show|review) (?:the )?(?:pivotal dates|dates that could change (?:the |my )?baseline)$/.test(q)?'pivotal':
   /^(?:show|review) (?:the )?baseline conflicts$/.test(q)?'conflicts':
   /^(?:review|show) (?:the )?unreported baseline dates$/.test(q)?'missing':
   /^review (?:the )?baseline gaps$/.test(q)?'all':
   /^(first|last|next|previous) baseline (?:gap|example|date)$/.exec(q)?.[1];
  if(!start&&!ref&&!(prior&&(evidence||missed||matched||summary||sensitivity)))return null;
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused. Resume it to review your reports.');}
  const d=day(),t=now();
  const stale=()=>{last=null;return say('Choose a current number from “show memory” and ask “show my baseline for mistake 1” or “show my baseline for goal 2”.');};
  if(!start&&(!last||t<last.at||t-last.at>=RECENT||prior&&(prior.day!==d||count-prior.turn>1)))return stale();
  const i=start?s.items[Number(start[2])-1]:referred(s);
  if(!i||!['goal','mistake'].includes(i.kind)||!Number.isInteger(i.at)||i.at>d||
     start&&start[1]!==i.kind||ref&&(/\bgoal\b/.test(q)&&i.kind!=='goal'||/\bmistake\b/.test(q)&&i.kind!=='mistake'))return stale();
  const stamp=JSON.stringify([i.id,i.kind,i.at,i.text,i.days,i.kept]);
  if(!start&&(prior?stamp!==prior.stamp:last.pointText!==i.text||count-last.pointTurn>1))return stale();
  const goal=i.kind==='goal',positive=goal?'Met':'Avoided',negative=goal?'Missed':'Happened';
  const classify=(lo,hi)=>{
   const yes=[],no=[],missing=[],conflict=[];
   for(let x=Math.max(lo,i.at);x<=hi;x++){
    const a=i.kept.includes(x),b=i.days.includes(x);
    (a&&b?conflict:a?yes:b?no:missing).push(x);
   }
   return {yes,no,missing,conflict,total:yes.length+no.length,lo:Math.max(lo,i.at),hi};
  };
  const recent=classify(d-6,d),base=classify(d-34,d-7);
  const lines=['“'+i.text+'” · '+positive.toLowerCase()+' on reported days.'];
  const list=xs=>xs.map(when).join(', ')||'none';
  const rate=x=>x.total?x.yes.length+' of '+x.total+' ('+Math.round(100*x.yes.length/x.total)+'%)':'no clear reports';
  const period=(name,x)=>{
   if(x.lo>x.hi){lines.push(name+' — tracking had not started.');return;}
   lines.push(name+' · '+when(x.lo)+' to '+when(x.hi)+' — '+rate(x)+'.');
   if(evidence)lines.push(positive+' — '+list(x.yes)+'.',negative+' — '+list(x.no)+'.');
   if(missed)lines.push('Missing — '+list(x.missing)+'.','Conflicting — '+list(x.conflict)+'.');
  };
  period('Last 7 days',recent);period('Earlier baseline',base);
  let cursor=start?undefined:prior?.cursor;
  if(sensitivity){
   cursor=baselineSensitivity(lines,recent,base,positive,negative,sensitivity,cursor,d);
  }else if(matched){
   const values=[];
   for(const x of [...recent.yes,...recent.no].sort((a,b)=>a-b)){
    const same=y=>weekday(y)===weekday(x),yes=base.yes.filter(same).length,n=yes+base.no.filter(same).length;
    const kept=recent.yes.includes(x);
    lines.push(weekdays[weekday(x)]+' · '+when(x)+' '+(kept?positive:negative).toLowerCase()+' — '+(n?yes+' of '+n+' earlier':'no earlier report')+'.');
    // Each weekday has 1–4 older observations. Twelfths preserve exact ties.
    if(n)values.push((Number(kept)*n-yes)*(12/n));
   }
   if(values.length<2)lines.push('Too few matching weekdays to compare.');
   else{
    const sum=values.reduce((a,b)=>a+b,0);
    lines.push('Giving each of the '+values.length+' matching weekdays equal weight, your recent share was '+(sum>0?'higher':sum<0?'lower':'the same')+'.');
   }
  }else if(!evidence&&!missed){
   if(recent.total<2||base.total<4)lines.push('Too few reports to compare. I need two recent and four earlier reported days.');
   else{
    const diff=recent.yes.length*base.total-base.yes.length*recent.total;
    const delta=Math.abs(diff*100/(recent.total*base.total));
    lines.push(diff?'Your recent share was '+Number(delta.toFixed(1))+' percentage points '+(diff>0?'higher':'lower')+'.':'Your recent share was unchanged.');
   }
   lines.push('The baseline uses up to four earlier weeks. Missing and conflicting days are excluded. Ask “compare matching weekdays” or “show baseline dates”.');
   if([recent,base].some(x=>x.missing.length||x.conflict.length))lines.push('Ask “could missing days change that?” to check the limits.');
  }
  last={id:i.id,at:start||!prior?t:last.at,goalText:goal?i.text:null,baseline:{stamp,day:d,turn:count,cursor}};
  return say(lines.join('\n'));
 }
 function mistakeProgress(s,topic){
  const items=s.items.filter(i=>i.kind==='mistake');
  const tags=tagsOf(topic),market=marketOf(topic);
  const ref=/^(?:it|that|this|that mistake|this mistake)$/.test(topic);
  if(!ref&&(!tags.length||/\b(?:goals?|habits?|yesterday|last (?:month|week|year)|today|tomorrow|since|and then)\b/.test(topic)))return null;
  const rows=ref?items.filter(i=>i===referred(s)):best({items:items.filter(i=>
   (!market||marketOf(i.text)===market)&&tags.every(t=>tagsOf(i.text).includes(t)))},topic);
  if(!rows.length)return null;
  if(rows.length>1){
   last=null;
   return say('Which mistake do you mean? Name the topic and market.\n'+rows.map(i=>'“'+i.text+'”').join('\n'));
  }
  const i=point(rows[0]),d=day(),{slips,held}=reported(i,d);
  if(!slips.length&&!held.length)return say('I have no clear reports for “'+i.text+'” in the last 14 days.');
  const week=end=>{
   const yes=dates(held,end,7).length,no=dates(slips,end,7).length;
   return {yes,total:yes+no};
  };
  const recent=week(d),prior=week(d-7);
  const detail=w=>w.total?'happened on '+(w.total-w.yes)+' of '+w.total+' reported '+(w.total===1?'day':'days')+', avoided on '+w.yes:'no reports';
  const lines=['“'+i.text+'”','Last 7 days — '+detail(recent)+'.','Previous 7 days — '+detail(prior)+'.'];
  if(Math.min(recent.total,prior.total)<2)lines.push('Too few reported days to compare weeks.');
  else{
   const delta=recent.yes*prior.total-prior.yes*recent.total;
   lines.push('You avoided it on '+(delta>0?'a larger share of':delta<0?'a smaller share of':'the same share of')+' reported days. Missing days are unknown.');
  }
  const latest=Math.max(slips[0]??-Infinity,held[0]??-Infinity),avoided=latest===held[0];
  let run=1;
  while((avoided?held:slips).includes(latest-run))run++;
  lines.push('Last report on '+when(latest)+' — '+(avoided?'avoided':'happened')+(run>1?' for '+run+' consecutive days':'')+'.');
  if(!avoided&&i.works)lines.push('You said this helps — '+i.works+'.');
  if(s.length!=='short')lines.push('For a longer comparison ask “compare it to my baseline”.');
  return say(lines.join('\n'));
 }
 // Reconstruct the exact windows the coach displayed. A date with both
 // outcomes is neither a success nor a slip until the person corrects it.
 function reviewDays(i,d,width){
  const start=Number.isInteger(i.at)?Math.max(i.at,d-width+1):d-width+1;
  const a=new Set(i.days.filter(n=>n>=start&&n<=d)),b=new Set(i.kept.filter(n=>n>=start&&n<=d));
  const out={slips:[],held:[],conflicts:[],missing:[]};
  for(let n=d;n>=start;n--){
   const bucket=a.has(n)?b.has(n)?'conflicts':'slips':b.has(n)?'held':'missing';
   out[bucket].push(n);
  }
  return out;
 }
 const basisStamp=i=>i&&JSON.stringify([i.id,i.kind,i.text,i.at,i.days,i.kept,i.works]);
 // The continuation menu needs only an identity and a deadline. Do not
 // expose the report, consume a turn or renew the practice deadline here.
 function pausedReview(){
  const prior=pausedReflection;
  if(!prior)return null;
  const age=now()-prior.at;
  if(!Number.isFinite(age)||age<0||age>=WAIT||prior.day!==day())return null;
  const record=load(true);
  if(!record||record.paused!==false||prior!==pausedReflection||
    prior.refs.some(r=>basisStamp(record.items[r.n-1])!==r.stamp))return null;
  return {token:prior.token,remainingMs:WAIT-age};
 }
 function pausedProgress(token){
  if(!token||pausedReview()?.token!==token)return null;
  const n=pausedReflection.question;
  return Number.isInteger(n)&&n>=0&&n<3?'Question '+(n+1)+' of 3. '+(3-n)+' remaining including this one.':null;
 }
 function rememberBasis(kind,refs){
  basis=refs.length?{turn:count,at:now(),day:day(),kind,refs}:null;
 }
 // Practice follow-ups keep only the selected report and a question number.
 // A reflection is for the reader. It never creates a new check-in.
 function linkedRequest(q){
  return /^(?:(?:give me |suggest )?(?:a |one )?(?:practice plan|practice drill|drill) for (?:the )?(?:recurring |repeated )?mistakes? (?:linked to|with|for|around) (?:my )?goal|practi[cs]e (?:the )?(?:recurring |repeated )?mistakes? (?:linked to|with|for|around) (?:my )?goal) (?:number )?#?([1-9]\d?)$/.exec(q);
 }
 // Reconstruct both sides from the records used by the current exercise.
 // The requested date always identifies the goal day, even in next-day mode.
 function pairedEvidence(q){
  if(/^(?:does (?:one|a single) (?:date|day|report) (?:drive|explain) (?:that|this|the pattern)|how sensitive is (?:that|this|the comparison) to one (?:day|date)|which dates change the comparison)$/.test(q))return {mode:'influence'};
  if(/^(?:does one weekday drive (?:this|that|the pattern)|which weekdays change the comparison|check the pattern without each weekday)$/.test(q))return {mode:'weekdayInfluence'};
  const omit=/^(?:what if (?:i|we) (?:skip|leave out|exclude)|compare without|leave out) (today|yesterday|(?:[1-9]|[12]\d|3[01]) (?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec)|monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?(?: from the comparison)?$/.exec(q);
  if(omit)return {mode:'omit',which:omit[1]};
  const change=/^what if (?:i|we) (avoided it|slipped|met the goal|missed the goal) (?:on )?(today|yesterday|(?:[1-9]|[12]\d|3[01]) (?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec))$/.exec(q);
  if(change)return {mode:'simulate',which:change[2],change:change[1]};
  if(/^(?:could (?:the )?(?:missing|unknown|unreported) (?:mistakes?|reports?|days?) (?:change|reverse) (?:that|this|the pattern|the comparison)|show (?:the )?(?:paired|goal comparison) (?:bounds|limits))$/.test(q))return {mode:'range'};
  if(/^(?:what if (?:i )?(?:avoided it|avoided the mistake) (?:on )?(?:all )?(?:the )?missing days|what if (?:they|those) were all avoidances)$/.test(q))return {mode:'safeTrial'};
  if(/^(?:what if (?:i )?(?:slipped|made the mistake|it happened) (?:on )?(?:all )?(?:the )?missing days|what if (?:they|those) were all slips)$/.test(q))return {mode:'slipTrial'};
  if(/^(?:which (?:missing|unknown) (?:report|day|date) (?:matters most|should i (?:check|review) first)|what should i check first in (?:the|those) gaps)$/.test(q))return {mode:'checkGap'};
  if(/^(?:which dates did you count|show (?:me )?(?:the )?(?:paired dates|paired reports|date breakdown)|break down (?:the |those )?paired days)$/.test(q))return {mode:'all'};
  if(/^(?:which (?:days|dates|reports) (?:were (?:left out|excluded)|did you exclude)|show (?:the )?(?:excluded days|excluded dates|unpaired days))$/.test(q))return {mode:'excluded'};
  if(/^(?:which (?:reports|dates|days) (?:conflicted|were conflicting)|show (?:the )?(?:conflicts|conflicting dates|conflicting reports))$/.test(q))return {mode:'conflicts'};
  if(/^(?:which (?:reports|days|dates) (?:are|were) missing|show (?:the )?(?:missing days|missing reports|missing dates))$/.test(q))return {mode:'missing'};
  if(/^(?:when did i avoid (?:it|that mistake)|show (?:the )?(?:avoided days|avoidance dates))$/.test(q))return {mode:'avoided'};
  if(/^(?:compare (?:the |both )?goal outcomes|show (?:the )?opposite outcome|what about the opposite outcome)$/.test(q))return {mode:'contrast'};
  const one=/^(?:what (?:about|happened on)|explain|why (?:was|wasn't|did you exclude|did you count)) (today|yesterday|(?:[1-9]|[12]\d|3[01]) (?:jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec))(?: (?:counted|excluded))?$/.exec(q);
  return one?{mode:'date',which:one[1]}:null;
 }
 // Keep goal outcomes fixed. Only vary unresolved mistake reports on
 // tracked, elapsed days. The extrema are independent across the two groups.
 function pairedUncertainty(lines,rows,mode){
  const group=outcome=>{
   const set=rows.filter(r=>r.g===outcome);
   const unknown=set.filter(r=>r.m==='missing'||r.m==='conflicts');
   const paired=set.filter(r=>r.paired);
   const slips=paired.filter(r=>r.m==='slips').length,total=paired.length+unknown.length;
   return {name:outcome==='held'?'met':'missed',unknown,slips,total,known:paired.length,max:slips+unknown.length};
  };
  const missed=group('slips'),met=group('held'),groups=[missed,met];
  lines.push('Only clear goal days count. Missing or conflicting mistake reports are unknown. Future days and dates before tracking are excluded.');
  const trial=mode==='safeTrial'||mode==='slipTrial';
  if(trial)lines.push('What if every unknown mistake report was '+(mode==='safeTrial'?'an avoidance?':'a slip?'));
  const rate=(n,t)=>n+' of '+t;
  const value=g=>mode==='slipTrial'?g.max:g.slips;
  for(const g of groups){
   const title='Goal '+g.name+' — ';
   if(!g.total){lines.push(title+'no eligible dates.');continue;}
   const count=trial?rate(value(g),g.total):!g.unknown.length?rate(g.slips,g.total):
    g.slips+' to '+g.max+' of '+g.total;
   lines.push(title+count+' slips ('+g.known+' clear pairs, '+g.unknown.length+' unknown).');
  }
  if(!missed.total||!met.total)lines.push('I can’t compare the two outcomes without eligible dates for both.');
  else if(mode==='checkGap'){
   // Resolving one unknown reduces its group's range by exactly 1 / total.
   const open=groups.filter(g=>g.unknown.length).sort((a,b)=>a.total-b.total);
   if(open.length){
    const size=open[0].total;
    const candidates=open.filter(g=>g.total===size).flatMap(g=>g.unknown).sort((a,b)=>b.n-a.n);
    const first=candidates[0];
    lines.push('Check '+first.detail,'Either clear answer narrows the range of possible differences by '+Number((100/size).toFixed(1))+' percentage points.'+
      (candidates.length>1?' These dates have equal impact, newest first — '+candidates.map(r=>r.label).join(', ')+'.':''),
      'Check your notes for the mistake outcome. Leave it unknown if you’re unsure.');
   }else lines.push('No unresolved mistake report on an eligible goal day.');
  }else if(trial){
   const diff=value(missed)*met.total-value(met)*missed.total;
   lines.push(diff?'In this scenario the slip rate is higher when the goal was '+(diff>0?'missed.':'met.'):'The rates tie in this scenario.');
  }else{
   const low=missed.slips*met.total-met.max*missed.total,high=missed.max*met.total-met.slips*missed.total;
   lines.push(low>0||high<0?'The slip rate stays higher when the goal was '+(low>0?'missed.':'met.'):
    low===0&&high===0?'The rates are equal.':low===0||high===0?'The rates could tie, but the order cannot reverse.':
    'Either outcome could have the higher slip rate.');
   if(groups.some(g=>g.unknown.length))lines.push('Ask “which missing report should I check first?”');
  }
  lines.push('This comparison cannot establish a cause. No reports changed.');
  return say(lines.join('\n'));
 }
 function pairedInfluence(lines,rows,request,today){
  const paired=rows.filter(r=>r.paired);
  const weekdays=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
  const weekday=r=>weekdays[((r.n+4)%7+7)%7];
  const summarize=set=>{
   const count=g=>{
    const group=set.filter(r=>r.g===g);
    return {n:group.length,slips:group.filter(r=>r.m==='slips').length};
   };
   const a=count('slips'),b=count('held');
   const sign=a.n&&b.n?Math.sign(a.slips*b.n-b.slips*a.n):null;
   const outcome=sign===null?'comparison unavailable':sign===0?'rates tied':sign>0?'higher slip rate when missed':'higher slip rate when met';
   const rate=x=>x.n?x.slips+' of '+x.n:'no clear pairs';
   return {sign,text:'Goal missed — '+rate(a)+'. Goal met — '+rate(b)+'. '+outcome+'.'};
  };
  const original=summarize(paired);
  lines.push('Recorded slips • '+original.text);
  const finish=()=>{
   lines.push('Only clear paired reports count. These checks cannot establish cause or predict the next day. No reports changed.');
   return say(lines.join('\n'));
  };
  if(request.mode==='simulate'||request.mode==='omit'){
   const key=request.which.replace(/sept$/,'sep');
   const chosen=rows.filter(r=>key==='today'?r.n===today:key==='yesterday'?r.n===today-1:
    weekday(r)===key||when(r.n).toLowerCase().replace(/sept$/,'sep')===key);
   const included=chosen.filter(r=>r.paired);
   if(!included.length){
    lines.push(chosen.length?'No clear pair to change. '+chosen.map(r=>r.detail).join(' '):'Choose a goal date within the last 14 days.');
    return finish();
   }
   const change=request.change;
   const patch=change?.includes('goal')?{g:change==='met the goal'?'held':'slips'}:{m:change==='slipped'?'slips':'held'};
   const trial=summarize(change?paired.map(r=>included.includes(r)?{...r,...patch}:r):paired.filter(r=>!included.includes(r)));
   lines.push((change?'If you '+change+' for ':'Without ')+included.map(r=>r.label).join(', ')+' • '+trial.text);
   if(original.sign!==null&&trial.sign!==null)lines.push(original.sign===trial.sign?'The ordering stays the same.':
    !trial.sign?'The difference disappears.':!original.sign?'The tie breaks.':'The ordering reverses.');
   return finish();
  }
  if(original.sign===null){
   lines.push('I need a clear pair for both goal outcomes before checking what drives the difference.');
   return finish();
  }
  const byWeekday=request.mode==='weekdayInfluence',groups=new Map();
  for(const row of paired){
   const key=byWeekday?weekday(row):row.label;
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(row);
  }
  const effects=new Map();
  for(const [key,group] of groups){
   const after=summarize(paired.filter(r=>!group.includes(r)));
   const effect=after.sign===null?'Leaves one outcome empty':after.sign===original.sign?'Same ordering':
    !after.sign?'Produces a tie':!original.sign?'Breaks the tie':'Reverses the ordering';
   if(!effects.has(effect))effects.set(effect,[]);
   effects.get(effect).push(key);
  }
  lines.push(byWeekday?'Leaving out each goal weekday in turn, across both weeks.':'Leaving out one goal date at a time.');
  for(const [effect,labels] of effects)lines.push(effect+' • '+labels.join(', ')+'.');
  lines.push('Ask “compare without '+(byWeekday?weekday(paired[0]):when(paired[0].n))+'” for the counts.');
  return finish();
 }
 function evidenceDates(goal,item,link,request,today){
  const a=reviewDays(goal,today,14),b=reviewDays(item,today,14);
  const {held,offset}=link;
  const status=(report,n)=>n>today?'pending':Object.keys(report).find(k=>report[k].includes(n))||'early';
  const labels={missing:'missing',conflicts:'conflicting reports',early:'before tracking',pending:'following day pending'};
  const clear=v=>v==='held'||v==='slips';
  const rows=[];
  for(let n=today;n>=today-13;n--){
   const g=status(a,n),m=status(b,n+offset);
   const paired=clear(g)&&clear(m);
   const label=when(n)+(offset?' → '+when(n+1):'');
   rows.push({n,g,m,paired,label,detail:label+' — goal '+(labels[g]||(g==='held'?'met':'missed'))+', mistake '+(labels[m]||(m==='held'?'avoided':'reported'))+'.'});
  }
  const lines=['“'+goal.text+'” and “'+item.text+'” · last 14 days.'];
  if(offset)lines.push('Goal day → following calendar day. Ask about the goal date.');
  const {mode,which}=request;
  if(['influence','weekdayInfluence','omit','simulate'].includes(mode))return pairedInfluence(lines,rows,request,today);
  if(['range','safeTrial','slipTrial','checkGap'].includes(mode))return pairedUncertainty(lines,rows,mode);
  if(mode==='date'){
   const key=n=>when(n).toLowerCase().replace(/sept$/,'sep');
   const row=rows.find(r=>which==='today'?r.n===today:which==='yesterday'?r.n===today-1:key(r.n)===which.replace(/sept$/,'sep'));
   if(!row)return say('Choose a goal date within the last 14 days, for example “what about yesterday?”');
   lines.push(row.detail,row.paired?((row.g==='held')===held?'Counted in the selected outcome.':'Counted in the opposite goal outcome.'):'Excluded from both outcome counts.');
  }else if(mode==='all'||mode==='contrast'){
   for(const hit of [held,!held]){
    const paired=rows.filter(r=>r.paired&&(r.g==='held')===hit);
    const slips=paired.filter(r=>r.m==='slips'),safe=paired.filter(r=>r.m==='held');
    lines.push('Goal '+(hit?'met':'missed')+' — '+(paired.length?slips.length+' of '+paired.length+' paired days with a reported slip.':'no clear pairs.'));
    if(mode==='all'||hit!==held){
     if(slips.length)lines.push('Reported — '+slips.map(r=>r.label).join(', ')+'.');
     if(safe.length)lines.push('Avoided — '+safe.map(r=>r.label).join(', ')+'.');
    }
   }
   lines.push('Each date counts once. These reports cannot establish a cause. Ask “which days were excluded?”');
  }else{
   // Do not turn days without either entry into a list of inferred outcomes.
   const uncertain=rows.filter(r=>[r.g,r.m].some(v=>clear(v)||v==='conflicts'));
   const hits=uncertain.filter(r=>mode==='avoided'?r.paired&&r.m==='held':mode==='excluded'?!r.paired:r.g===mode||r.m===mode);
   lines.push(...hits.map(r=>r.detail));
   if(!hits.length)lines.push(mode==='avoided'?'No explicit paired avoidance reports.':'No matching exclusions on dates with a recorded outcome.');
   if(mode!=='avoided')lines.push('Dates without either report are omitted. Missing or conflicting entries are unknown.');
  }
  return say(lines.join('\n'));
 }
 function rankedFollowup(q){
  if(/^(?:rank|compare) (?:all|all ranked mistakes|them all|all mistakes) on (?:the )?(?:same|shared|common) (?:dates|days)$/.test(q))return {rank:'common'};
  if(/^(?:which dates did (?:they all|all mistakes) share|show (?:the )?shared ranking dates)$/.test(q))return {rank:'commonDates'};
  if(/^(?:what limits (?:the )?shared dates|which mistake limits (?:the )?comparison|show (?:the )?ranking gaps)$/.test(q))return {rank:'commonGaps'};
  if(/^(?:does the same mistake always lead|how stable is (?:the |that )?shared ranking|which dates change the leader)$/.test(q))return {rank:'commonStability'};
  const omit=/^(?:what if (?:i|we) (?:drop|leave out)|compare without|rank without) mistake (?:number )?#?(\d+) (?:on|from) (?:the )?(?:shared|common) (?:dates|days|ranking)$/.exec(q);
  if(omit)return {rank:'common',omit:+omit[1]};
  if(/^(?:show (?:me )?(?:the )?(?:full|whole) ranking|list all ranked mistakes|back to the ranking)$/.test(q))return {rank:'list'};
  if(/^(?:compare (?:the )?(?:top|first) (?:2|two)|why (?:the )?first (?:over|instead of) (?:the )?second)$/.test(q))return {rank:'compare',a:0,b:1};
  const pair=/^compare (?:mistakes? )?#?(\d+) (?:with|and|vs) (?:mistake )?#?(\d+)(?: on (?:the )?same (?:days|dates))?$/.exec(q);
  if(pair)return {rank:'compare',ids:[+pair[1],+pair[2]]};
  if(/^(?:which days (?:did they differ|were different|did only one happen)|show (?:me )?(?:the )?(?:differences by date|different days))$/.test(q))return {rank:'diff'};
  if(/^(?:when did (?:they )?both (?:happen|occur)|show (?:me )?(?:the )?shared slips)$/.test(q))return {rank:'both'};
  if(/^(?:which dates? (?:matter|matters) most|what if (?:we|i) (?:drop|remove) (?:a|one) day|how stable is (?:that|this|it))$/.test(q))return {rank:'stress'};
  const pick=/^(what about|explain|focus on|practi[cs]e|work on) (?:the )?(?:(first|second|third|last|next|previous) (?:one|mistake)|mistake (?:number )?#?(\d+))$/.exec(q);
  if(pick)return {rank:'pick',which:pick[2],id:pick[3]&&+pick[3],drill:/^(?:practi[cs]e|work on)$/.test(pick[1])};
  return null;
 }
 function inspectRanking(s,prior,action){
  const {choices,goalNumber,offset,index=0,comparison}=prior.link;
  basis={...prior,turn:count};
  const title='“'+s.items[goalNumber-1].text+'” · '+(offset?'goal date → following day':'same day');
  const label=r=>'Mistake '+r.n+' “'+s.items[r.n-1].text+'”';
  const stamp=d=>when(d)+(offset?' → '+when(d+1):'');
  const show=ds=>ds.map(stamp).join(', ')||'none';
  const percent=v=>(100*v).toFixed(1)+' percentage points';
  const at=id=>choices.findIndex(r=>r.n===id);
  const invalid=()=>say('Choose from the ranked mistake numbers '+choices.map(r=>r.n).join(', ')+'. Your previous selection is unchanged.');
  if(action.rank.startsWith('common')){
   if(action.omit!=null&&at(action.omit)<0)return invalid();
   const pool=choices.filter(r=>r.n!==action.omit);
   if(pool.length<2)return say('I need two ranked mistakes after exclusions to compare shared dates. Your selection is unchanged.');
   const sides=['same','other'],reports=(r,k)=>[...r[k].present,...r[k].avoided];
   const common=(rows,k)=>reports(rows[0],k).filter(d=>rows.every(r=>reports(r,k).includes(d))).sort((a,b)=>b-a);
   const [missed,met]=sides.map(k=>common(pool,k));
   const lines=[title,'Shared dates across '+pool.length+' ranked mistakes'+(action.omit!=null?' without mistake '+action.omit+' for this question':'')+'.',
    'Goal missed — '+missed.length+'. Goal met — '+met.length+'. Only dates with a clear report for every included mistake count.'];
   if(action.rank==='commonDates'){
    lines.push('Missed — '+show(missed)+'.','Met — '+show(met)+'.');
    for(const r of pool)lines.push(label(r)+' — '+(r.same.total+r.other.total-missed.length-met.length)+' paired dates outside this comparison.');
   }else if(action.rank==='commonGaps'){
    for(const r of pool){
     const rest=pool.filter(x=>x!==r);
     const [a,b]=sides.map(k=>common(rest,k).filter(d=>!reports(r,k).includes(d)));
     lines.push(label(r)+' — dates missing only this clear report. Goal missed — '+show(a)+'. Goal met — '+show(b)+'.');
    }
    lines.push('Dates missing multiple reports cannot be recovered by dropping just one mistake.');
   }else if(missed.length<2||met.length<2)lines.push('Too few shared dates. I need two per goal outcome. Ask “what limits the shared dates?”');
   else{
    const order=(x,y)=>pool.map(r=>{
     const a=x.filter(d=>r.same.present.includes(d)).length,b=y.filter(d=>r.other.present.includes(d)).length;
     return {r,a,b,score:a*y.length-b*x.length};
    }).sort((a,b)=>b.score-a.score);
    const ranked=order(missed,met);
    const leaders=list=>list.filter(x=>x.score===list[0].score);
    const top=leaders(ranked);
    lines.push('Ordered by the difference in reported slip rates on shared dates. The original ranking still uses each mistake’s own dates.');
    if(action.rank==='commonStability'){
     if(Math.min(missed.length,met.length)<3)lines.push('I need three shared dates per outcome to remove any one and keep two per outcome.');
     else{
      const signature=list=>leaders(list).map(x=>x.r.n).sort((a,b)=>a-b).join(', ');
      const changes=[];
      for(const d of [...missed,...met]){
       const next=order(missed.filter(x=>x!==d),met.filter(x=>x!==d));
       if(signature(next)!==signature(ranked)||Math.sign(next[0].score)!==Math.sign(ranked[0].score))
        changes.push('Without '+stamp(d)+' — '+(next[0].score>0?'highest gap for '+signature(next):'no positive gap')+'.');
      }
      lines.push(...(changes.length?changes:['The leading group and gap sign stay the same after removing any one shared date.']));
     }
    }else for(const {r,a,b,score} of ranked)lines.push(label(r)+' — missed '+a+' of '+missed.length+', met '+b+' of '+met.length+'. Gap '+percent(score/(missed.length*met.length))+'.');
    lines.push(top[0].score<=0?'No higher slip rate on missed days in this comparison.':top.length>1?'Tied for largest gap — '+top.map(x=>x.r.n).join(', ')+'.':
     'Largest gap — '+label(top[0].r)+'. Say “practise mistake '+top[0].r.n+'” for the full recorded drill.');
   }
   lines.push('This comparison cannot establish cause. No reports or practice selections changed.');
   return say(lines.join('\n'));
  }
  if(action.rank==='list')return say([title,...choices.map((r,i)=>(i+1)+'. '+label(r)+' — gap '+percent(r.gap)+
   (i&&choices[i-1].num*r.den===choices[i-1].den*r.num?' · tied on the one-day check':'')+(i===index?' · selected':'')),
   'Use the saved mistake number to practise one.'].join('\n'));
  if(action.rank==='pick'){
   const j=action.id!=null?at(action.id):({first:0,second:1,third:2,last:choices.length-1,next:index+1,previous:index-1})[action.which];
   if(!choices[j])return invalid();
   basis={...basis,kind:'coach',link:{...prior.link,index:j},selected:choices[j].n};
   delete basis.question;delete basis.alternative;delete basis.match;delete basis.matchPrompts;
   if(action.drill)return pairedPractice(s,basis,'drill');
   const r=choices[j];
   return say([title,label(r)+' — '+(j+1)+' of '+choices.length+'.',
    'Reported slips when the goal was missed — '+r.same.present.length+' of '+r.same.total+'. When met — '+r.other.present.length+' of '+r.other.total+'.',
    'Gap '+percent(r.gap)+'. Say “which dates matter most?” or “practise that one”.'].join('\n'));
  }
  if(action.rank==='stress'){
   const r=choices[index],critical=[];
   for(const side of [r.same,r.other])for(const d of [...side.present,...side.avoided]){
    const a=r.same.present.length-Number(r.same.present.includes(d)),x=r.same.total-Number(side===r.same);
    const b=r.other.present.length-Number(r.other.present.includes(d)),y=r.other.total-Number(side===r.other);
    if((a*y-b*x)*r.den===x*y*r.num)critical.push(d);
   }
   return say([title,label(r)+' — gap '+percent(r.gap)+'.',
    'The smallest gap after leaving out one paired date is '+percent(r.num/r.den)+'.',
    'Any one of these dates gives that result — '+show(critical.sort((a,b)=>b-a))+'.',
    'This checks sensitivity to one date. No reports changed.'].join('\n'));
  }
  const indices=action.ids?action.ids.map(at):action.rank==='compare'?[action.a,action.b]:comparison||[0,1];
  const [a,b]=indices.map(i=>choices[i]);
  if(!a||!b||a===b)return invalid();
  basis.link={...prior.link,comparison:indices};
  const lines=[title,label(a)+' vs '+label(b)];
  const sides=['same','other'].map(key=>{
   const dates=r=>[...r[key].present,...r[key].avoided];
   const first=dates(a),second=dates(b);
   const shared=first.filter(d=>second.includes(d)).sort((x,y)=>y-x);
   const left=d=>a[key].present.includes(d),right=d=>b[key].present.includes(d);
   const single=first.length+second.length-2*shared.length;
   lines.push('Goal '+(key==='same'?'missed':'met')+' — '+shared.length+' common date'+(shared.length===1?'':'s')+'. '+single+' date'+(single===1?'':'s')+' had only one usable mistake report.');
   if(action.rank==='both')lines.push('Both slips — '+show(shared.filter(d=>left(d)&&right(d)))+'.');
   else if(action.rank==='diff'){
    lines.push('Only mistake '+a.n+' — '+show(shared.filter(d=>left(d)&&!right(d)))+'.',
     'Only mistake '+b.n+' — '+show(shared.filter(d=>!left(d)&&right(d)))+'.');
   }else lines.push('Slips on common dates — mistake '+a.n+' • '+shared.filter(left).length+', mistake '+b.n+' • '+shared.filter(right).length+'.');
   return {n:shared.length,diff:shared.filter(left).length-shared.filter(right).length};
  });
  if(action.rank==='compare'){
   const [x,y]=sides;
   if(Math.min(x.n,y.n)<2)lines.push('Too few shared dates to compare gaps. I need at least two for each goal outcome.');
   else{
    const delta=x.diff*y.n-y.diff*x.n;
    lines.push(delta?'On the shared dates, mistake '+(delta>0?a.n:b.n)+' has a larger slip-rate gap by '+percent(Math.abs(delta)/(x.n*y.n))+'.':'The slip-rate gaps tie on shared dates.');
   }
   lines.push('The original order uses each mistake’s own paired days and its smallest remaining gap. Say “which days did they differ?” or “when did both happen?”');
  }
  return say(lines.join('\n'));
 }
 function matchedPracticeRequest(q,selected){
  if(/^(?:find (?:me )?(?:a |the )?(?:fair|matched|like for like) comparison|compare (?:a )?slip (?:and|with) (?:an )?avoidance|compare days with the same goal outcome)$/.test(q))return {match:'nearest'};
  if(/^(?:match (?:by|the same) weekday|compare (?:the )?same weekdays?|find a weekday match)$/.test(q))return {match:'weekday'};
  if(/^(?:compare|match) (?:only )?(?:the )?days (?:when |where )?i (met|missed) (?:my |the |that )?goal$/.test(q))return {match:q.includes('i met')?'met':'missed'};
  if(!selected)return null;
  const move=/^(first|last|next|previous) (?:matched pair|comparison pair|matched example)$/.exec(q);
  if(move)return {match:move[1]};
  if(/^(?:why (?:these|those) (?:dates|two days)|why (?:this|that) match)$/.test(q))return {match:'why'};
  if(/^(?:practi[cs]e|rehearse|walk me through) (?:this|that|the) (?:matched pair|match|comparison)$/.test(q))return {match:'start'};
  return null;
 }
 // Compare one recorded slip with one explicit avoidance. Keep the goal
 // outcome fixed, including when the mistake was tracked a day later.
 function matchedPractice(prior,action,choice,goal,item,position){
  const {held,offset}=prior.link;
  const fresh=['nearest','weekday','met','missed'].includes(action);
  const scope=fresh?action:prior.match.scope;
  const met=scope==='met'||scope!=='missed'&&held;
  const group=met===held?choice.same:choice.other;
  const pairs=group.present.flatMap(slip=>group.avoided.map(safe=>({slip,safe,gap:Math.abs(slip-safe)})))
   .filter(p=>scope!=='weekday'||p.gap===7)
   .sort((a,b)=>a.gap-b.gap||b.slip-a.slip||b.safe-a.safe);
  const outcome=met?'met':'missed';
  if(!pairs.length){
   delete basis.match;
   return say('No '+(scope==='weekday'?'same-weekday ':'')+'match with the goal '+outcome+'. I need both a reported slip and an explicit avoidance. Missing reports don’t count. Say “show paired dates”.');
  }
  const idx=fresh||action==='first'?0:action==='last'?pairs.length-1:prior.match.index+(action==='next'?1:action==='previous'?-1:0);
  if(!pairs[idx])return say('There is no further matched example in that direction. I kept your selection.');
  const {slip,safe,gap}=pairs[idx];
  basis.match={scope,index:idx};
  const describe=n=>when(n)+(offset?' → '+when(n+1):'');
  const summary='Match '+(idx+1)+' of '+pairs.length+' • “'+goal.text+'” was '+outcome+' both times.\n“'+item.text+'” — slip '+describe(slip)+', avoided '+describe(safe)+'.';
  if(action==='start'){
   pausedReflection=null;
   basis={...basis,kind:'practice',link:{...prior.link,index:position},selected:choice.n,question:0,
    matchPrompts:[summary+'\n'+practiceCue(item)+' Check each date separately.',
     'Compare your notes from '+when(slip+offset)+' and '+when(safe+offset)+'. '+(item.works?'On which day did you actually use “'+item.works+'”?':'What did you do differently before the decision?'),
     'Name one cue you can check next time. How will you record “'+goal.text+'” separately from “'+item.text+'”'+(offset?' the following day':'')+'?']};
   delete basis.alternative;
   return say('Reflection 1 of 3 • '+basis.matchPrompts[0]+' Say “next question” or “pause reflection”.');
  }
  return say([summary,offset?'Goal day → next day’s mistake report.':'Both reports refer to the same calendar day in each example.',
   'The examples are '+gap+(gap===1?' day':' days')+' apart.'+(gap===7?' Same weekday.':''),
   'I sorted by smallest gap, then most recent slip and avoidance. Examples can reuse dates. They don’t establish a cause.',
   'Say “practise this match”'+(idx+1<pairs.length?' or “next matched pair”':'')+'.'].join('\n'));
 }
 function pairedPractice(s,prior,action){
  if(action?.rank)return inspectRanking(s,prior,action);
  const {choices,goalNumber,held,offset}=prior.link;
  const position=action==='first'?0:action==='second'?1:action==='third'?2:prior.link.index??0;
  basis={...prior,turn:count};
  if(!choices[position])return say('That result wasn’t in the pattern review. Choose one of the '+choices.length+' shown.');
  const {n,same,other}=choices[position],goal=s.items[goalNumber-1],item=s.items[n-1];
  if(typeof action?.match==='string')return matchedPractice(prior,action.match,choices[position],goal,item,position);
  if(action?.mode)return evidenceDates(goal,item,prior.link,action,prior.day);
  const date=t=>when(t)+(offset?' → '+when(t+1):'');
  const status=held?'met':'missed',opposite=held?'missed':'met';
  const subject='“'+goal.text+'” and “'+item.text+'”';
  const cue=practiceCue(item);
  const latest=date(same.present[0]),contrast=same.avoided[0]??other.avoided[0];
  const contrastState=same.avoided.length?status:opposite;
  const evidence='Goal '+status+' on '+same.total+' paired days. You reported the mistake '+(offset?'the following day ':'that day ')+same.present.length+' times — '+same.present.map(date).join(', ')+'.';
  if(['drill','first','second','third'].includes(action)){
   pausedReflection=null;
   basis={...basis,kind:'practice',link:{...prior.link,index:position},selected:n};
   delete basis.question;delete basis.alternative;delete basis.match;delete basis.matchPrompts;
   return say(['Practice for '+subject,evidence,'Review '+latest+'. '+cue,
    item.works?'Rehearse your saved reminder — “'+item.works+'”. Check whether you actually used it.':'Complete one sentence in your notes — “When I notice that cue, I will …”',
    'Check the goal and the mistake separately. The dates do not show a cause. Say “show the paired dates”, “compare those days” or “walk me through it”.'].join('\n'));
  }
  if(action==='why')return say([subject,evidence,other.total?'Goal '+opposite+' — '+other.present.length+(other.present.length===1?' slip':' slips')+' on '+other.total+(other.total===1?' paired day.':' paired days.'):'No clear paired reports for the opposite goal outcome.',
   'I used the last 14 days and counted each date once. Missing and conflicting reports were excluded. This does not establish a cause.'].join('\n'));
  if(action==='compare'){
   if(contrast==null)return say('No paired avoidance report for '+subject+'. Compare the two reported slips on '+latest+' and '+date(same.present[1])+'. What was similar just before each one?');
   return say([subject,latest+' — goal '+status+', slip reported.',date(contrast)+' — goal '+contrastState+', mistake avoided.',
    offset?'Each pair shows the goal day followed by the next day’s mistake report.':'Both outcomes in each pair were reported on the same day.',
    'Which cue differed? Check your notes before drawing a conclusion.'].join('\n'));
  }
  if(action==='alternative'){
   delete basis.question;delete basis.matchPrompts;basis.alternative=true;
   return say('Try a two-column review of '+subject+'. For '+latest+', write one observable fact about each outcome. Which one could you check earlier next time?');
  }
  const prompts=prior.matchPrompts||(prior.alternative?['What shows that you '+status+' “'+goal.text+'” on '+when(same.present[0])+'?',
    'What recorded fact shows “'+item.text+'” on '+when(same.present[0]+offset)+'?','How could you check each outcome independently next time?']:
   ['Recall '+latest+' for '+subject+'. '+cue,
    item.works?'What tells you whether you used “'+item.works+'”?':contrast!=null?'On '+date(contrast)+' you avoided the mistake. What changed?':'What did you notice on the other reported slip, '+date(same.present[1])+'?',
    'Which reminder will you rehearse, and what separate evidence will you check for “'+goal.text+'”?']);
  const index=action==='start'?0:prior.question+(action==='next'?1:action==='back'?-1:0);
  if(index>=prompts.length){basis=null;return say('Reflection complete. No report was added.');}
  basis.question=Math.max(0,index);
  return say('Reflection '+(basis.question+1)+' of 3 • '+prompts[basis.question]+(action==='start'?' Think it through privately. Say “next question”, “pause reflection” or “end reflection”.':''));
 }
 function combinedDrillRequest(q,active){
  const create=/^(?:plan|build|give me|make|start) (?:me )?(?:a )?(?:(\d+|one|two|three|five|ten)[ -](minutes?|seconds?) )?(?:practice plan|drill|rehearsal) for (?:this comparison|these mistakes|both mistakes|both)$/.exec(q);
  const change=active&&/^(what if i have|make (?:it|the drill)|i only have|use) (\d+|one|two|three|five|ten)[ -](minutes?|seconds?)$/.exec(q);
  const duration=(n,unit)=>(Number(n)||({one:1,two:2,three:3,five:5,ten:10})[n]||0)*(unit.startsWith('minute')?60:1);
  if(create)return {start:true,seconds:create[1]?duration(create[1],create[2]):120};
  if(!active)return null;
  if(change)return {seconds:duration(change[2],change[3]),trial:change[1].startsWith('what if')};
  const focus=/^(what if i (?:practise|practice)|focus on|practi[cs]e|switch to) (?:only |just )?(?:the )?(first|second|both) mistakes?(?: instead)?$/.exec(q);
  if(focus)return {focus:focus[2],trial:focus[1].startsWith('what if')};
  const mode=new Map([
   ['why this order','why'],['why this drill','why'],['swap the cues','swap'],['reverse the drill','swap'],
   ['undo drill change','undo'],['restore the original drill','reset'],['show the full drill','all'],
   ['next drill step','next'],['previous drill step','previous'],['repeat this step','repeat'],
   ['walk me through it','walk'],['start the drill','walk'],['cancel the drill','cancel'],['end the drill','cancel']
  ]).get(q);
  return mode?{mode}:null;
 }
 function combinedDrill(req,previous,rows,items,offset){
  const [g]=items,counts=[1,2].map(bit=>rows.filter(r=>r.miss&&(r.group&bit)).length);
  const order=counts[1]>counts[0]?[2,1]:[1,2];
  const original={seconds:req.seconds,focus:'both',reverse:false,index:0};
  const session=req.start?{original,plan:original,history:[]}:previous;
  const keep=message=>({session:previous,message});
  if(req.mode==='cancel')return {session:null,message:'Drill closed. No outcome recorded.'};
  if(req.seconds!=null&&(!Number.isInteger(req.seconds)||req.seconds<30||req.seconds>600))
   return keep('Choose 30 seconds to 10 minutes. The current comparison is unchanged.');
  let plan={...session.plan},history=session.history;
  const edit=req.seconds!=null||req.focus||req.mode==='swap'||req.mode==='reset';
  if(req.mode==='undo'){
   if(!history.length)return keep('No earlier drill change to undo.');
   plan=history.at(-1);history=history.slice(0,-1);
  }else if(edit&&!req.start){
   if(req.mode==='swap'&&plan.focus!=='both')return keep('Choose both mistakes before swapping the cues.');
   if(req.mode==='reset')plan={...session.original};
   else{
    if(req.seconds!=null)plan.seconds=req.seconds;
    if(req.focus)plan.focus=req.focus;
    if(req.mode==='swap')plan.reverse=!plan.reverse;
    plan.index=0;
   }
   if(!req.trial&&JSON.stringify(plan)!==JSON.stringify(session.plan))history=[...history,session.plan].slice(-8);
  }
  const picks=plan.focus==='both'?(plan.reverse?[...order].reverse():order):[plan.focus==='first'?1:2];
  const check=Math.floor(plan.seconds/3),remaining=plan.seconds-check;
  const steps=picks.map((k,i)=>{
   const item=items[k],bad=rows.find(r=>r.miss&&(r.group&k)),good=rows.find(r=>!r.miss&&!(r.group&k));
   const example=bad?'Recall '+bad.span+' when this was reported and the goal was missed. ':'Imagine the first warning sign. ';
   const tactic=item.works?'Your saved cue • '+item.works+'. Say when you would use it.':practiceCue(item)+' Name one action you could take at that point.';
   const seconds=Math.floor(remaining/picks.length)+(i<remaining%picks.length?1:0);
   return seconds+'s • “'+item.text+'”. '+example+tactic+(good?' Contrast '+good.span+', when you avoided it and met the goal.':'');
  });
  steps.push(check+'s • “'+g.text+'”. Name one observable sign you can check '+(offset?'the next day':'the same day')+' to decide whether you met this goal.');
  if(req.mode==='walk')plan.index=0;
  if(req.mode==='next'||req.mode==='previous'){
   const index=plan.index+(req.mode==='next'?1:-1);
   if(index<0||index>=steps.length)return keep(index<0?'You are at the first step.':'That was the final step. No outcome recorded.');
   plan.index=index;
  }
  const lines=[(req.trial?'Preview only • ':'')+plan.seconds+' seconds of practice. No timer started or reports changed.'];
  if(req.mode==='why'){
   lines.push('Goal misses alongside each report • first '+counts[0]+', second '+counts[1]+'. A day with both counts toward both totals.',
    picks.length===1?'You selected one mistake.':plan.reverse?'You reversed the suggested order.':counts[0]===counts[1]?'Tied counts. I kept your original order.':'The higher count comes first as a rehearsal prompt.');
  }else if(['walk','next','previous','repeat'].includes(req.mode))lines.push('Step '+(plan.index+1)+' of '+steps.length+' • '+steps[plan.index]);
  else lines.push(...steps.map((step,i)=>(i+1)+'. '+step),'Say “walk me through it”, “make it 60 seconds” or “why this order”.');
  return {session:req.trial?previous:{...session,plan,history},message:lines.join('\n')};
 }
 function combinedGoalRequest(q,at){
  const command=q.replace(/^(?:can|could|would) you (?:please )?/,'');
  const start=/^(?:compare|check|review|break down) (?:my )?goal (?:number )?#?(\w+) (?:against|with|by) (?:my )?mistakes? (?:number )?#?(\w+) and (?:mistake )?#?(\w+)$/.exec(command);
  if(start){
   const ids=start.slice(1).map(v=>/^[1-9]\d?$/.test(v)?Number(v):'zero one two three four five six seven eight nine ten'.split(' ').indexOf(v));
   if(ids.every(n=>n>0))return {ids};
  }
  if(last?.combinedGoal?.turn!==at-1)return null;
  const drill=combinedDrillRequest(command,last.combinedGoal.drill);
  if(drill)return {drill};
  const timing=/^(?:compare|use|show|try) (?:the )?(same day|next day|following day)(?: goal)?(?: results| outcomes)?$/.exec(command);
  if(timing)return {offset:timing[1]==='same day'?0:1};
  const period=/^(?:use|show|compare) (?:the )?last (7|14|28|56) days$/.exec(command);
  if(period)return {width:Number(period[1])};
  const detail=/^(?:show|list|explain) (?:me )?(?:the )?(both|first only|second only|neither|excluded|missed goal|met goal) (?:dates|days|reports)$/.exec(command);
  if(detail)return {detail:detail[1]};
  const contrast=/^(?:isolate|compare|check) (?:the )?(first|second) mistake(?: separately)?$/.exec(command);
  if(contrast)return {compare:contrast[1]};
  if(/^(?:show all combinations|compare both with neither|how did they compare|show the breakdown)$/.test(command))return {};
  if(/^(?:what can i practice|how can i avoid both|help me practise both|help me practice both)$/.test(command))return {practice:true};
  return null;
 }
 function combinedGoalReview(s,req){
  const t=now(),d=day(),prior=last?.combinedGoal;
  const reject=message=>{last=null;return say(message);};
  if(s.paused||isPaused())return reject('Coaching memory is paused. Resume it to compare reports.');
  const ids=req.ids||prior.ids,items=ids.map(n=>s.items[n-1]);
  const stamp=JSON.stringify(items.map(basisStamp));
  if(!req.ids&&(prior.stamp!==stamp||prior.day!==d||!(t>=prior.at&&t-prior.at<RECENT)))
   return reject('The comparison is out of date. Choose current numbers from “show memory”.');
  const [g,a,b]=items;
  if(g?.kind!=='goal'||a?.kind!=='mistake'||b?.kind!=='mistake'||new Set(items.map(i=>i.id)).size!==3||
     items.some(i=>!Number.isInteger(i.at)||i.at>d))
   return reject('Choose a goal and two different tracked mistakes from “show memory”. Try “compare goal 1 with mistakes 2 and 3”.');
  const width=req.width??(req.ids?56:prior.width),offset=req.offset??(req.ids?0:prior.offset);
  const first=Math.max(d-width+1,g.at,a.at+offset,b.at+offset);
  const names=['Neither','First only','Second only','Both'],rows=[],excluded=[];
  const reports=items.map(i=>({bad:new Set(i.days),good:new Set(i.kept)}));
  for(let date=d;date>=first;date--){
   const issues=[],flags=reports.map(({bad,good},k)=>{
    const day=date-(k?offset:0),flag=bad.has(day);
    if(flag===good.has(day))issues.push(['goal','first','second'][k]+(flag?' conflicting':' missing'));
    return flag;
   });
   const span=offset?when(date-1)+' → '+when(date):when(date);
   if(issues.length)excluded.push(span+' • '+issues.join(', '));
   else rows.push({span,miss:flags[0],group:Number(flags[1])+2*Number(flags[2])});
  }
  const groups=names.map((name,k)=>{
   const days=rows.filter(r=>r.group===k),miss=days.filter(r=>r.miss).length,n=days.length;
   return {n,miss,line:name+' • '+(n?miss+' of '+n+' goals missed ('+Math.round(miss*100/n)+'%)':'no complete reports')};
  });
  const contrast=(x,y)=>{
   const u=groups[x],v=groups[y],label=names[x]+' vs '+names[y].toLowerCase();
   if(Math.min(u.n,v.n)<3)return label+' • need three clear dates in each group to compare rates.';
   const delta=Math.round((u.miss/u.n-v.miss/v.n)*1000)/10;
   return label+' • '+(delta===0?'same rounded miss rate.':Math.abs(delta)+' percentage points '+(delta>0?'higher':'lower')+' miss rate.');
  };
  const lines=['Goal “'+g.text+'”. First “'+a.text+'”. Second “'+b.text+'”.',
   (offset?'Mistake reports → next day’s goal':'Same day')+' • '+(first>d?'no shared dates yet':when(first)+' to '+when(d)+' by goal date')+
   ' • '+rows.length+' complete, '+excluded.length+' excluded.'];
  let drill=req.ids||req.width!=null||req.offset!=null?null:prior.drill;
  if(req.drill){
   const outcome=combinedDrill(req.drill,drill,rows,items,offset);
   drill=outcome.session;lines.push(outcome.message);
  }else if(req.detail){
   const selected=req.detail==='excluded'?excluded:rows.filter(r=>req.detail==='met goal'?!r.miss:req.detail==='missed goal'?r.miss:
    names[r.group].toLowerCase()===req.detail).map(r=>r.span+' • '+names[r.group]+' • goal '+(r.miss?'missed':'met'));
   lines.push(...(selected.length?selected:['No matching dates.']));
  }else if(req.practice){
   const slip=rows.find(r=>r.group===3&&r.miss),held=rows.find(r=>r.group===0&&!r.miss);
   if(slip&&held)lines.push('Compare '+slip.span+' (both, goal missed) with '+held.span+' (neither, goal met). What changed in your routine?');
   else lines.push('There is no clear pair of contrasting examples yet. Rehearse both cues before your next attempt.');
   lines.push('First • '+(a.works||practiceCue(a)),'Second • '+(b.works||practiceCue(b)),'Try “plan a two minute drill for both mistakes”.');
  }else{
   lines.push(...groups.map(g=>g.line));
   if(req.compare){
    const x=req.compare==='first'?1:2;
    lines.push('Holding the other mistake fixed • '+contrast(x,0),contrast(3,3-x));
   }else lines.push(contrast(3,0));
   lines.push('Try “isolate the first mistake”, “show excluded dates”, “compare next day outcomes” or “how can I avoid both?”');
  }
  lines.push('These are reported outcomes only. They cannot establish cause.');
  last={at:t,combinedGoal:{day:d,turn:count,ids,stamp,width,offset,drill,at:req.ids?t:prior.at}};
  return say(lines.join('\n'));
 }
 // Count each uninterrupted run once. The rehearsal focuses on the first
 // repeat, where a different response could have interrupted that run.
 // Only explicit answers belong to the temporary worksheet. Ordinary chat
 // and report commands remain outside it, even while a question is active.
 function drillDraftRequest(q,at){
  if(basis?.kind!=='repeatDrill'||basis.turn+1!==at)return null;
  const answer=/^(?:(?:my (?:drill )?(answer|cue|warning sign|difference|pause point|check|next action|action|obstacle|backup) is\b|change (?:my |the )?(cue|difference|check|action|next action|obstacle|backup) to\b|(?:drill )?answer:)\s*)(.*)$/i.exec(q);
  if(answer)return {view:'edit',field:(answer[1]||answer[2]||'answer').toLowerCase(),value:answer[3]};
  const erase=/^(?:clear|remove|forget) (?:my |the )?(cue|difference|check|action|next action|obstacle|backup|drill answers)$/i.exec(q);
  if(erase)return {view:'erase',field:erase[1].toLowerCase()};
  if(/^(?:show|review|read|recap) (?:my |the )?(?:drill answers|drill plan|next action|practice answers)$/i.test(q))return {view:'review'};
  if(/^(?:what(?:'s| is) missing|check my (?:drill plan|next action)|is my (?:plan|next action) specific enough)$/i.test(q))return {view:'check'};
  if(/^(?:undo (?:my |the )?(?:last )?(?:drill edit|drill answer|answer change))$/i.test(q))return {view:'undo'};
  if(/^(?:use|try) my saved (?:reminder|tactic)(?: as (?:my |the )?(?:next )?action)?$/i.test(q))return {view:'reminder'};
  if(/^(?:rehearse|practi[cs]e) (?:my |the )?(?:next action|drill plan)$/i.test(q))return {view:'rehearse'};
  return null;
 }
 function repeatDrillRequest(q,at){
  const draft=drillDraftRequest(q,at);
  if(draft)return draft;
  q=q.replace(/^(?:can|could|would) you (?:please )?/,'');
  const start=/^(?:help me break (?:the |my )?(?:cycle|streak)|(?:start|plan|give me) (?:a |the )?repeat drill|rehearse (?:stopping|breaking) (?:the |a )?repeat) for (?:my )?mistake (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(start)return {n:Number(start[1])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(start[1])};
  if(!['practice','repeatDrill'].includes(basis?.kind)||basis.turn+1!==at||basis.link||basis.refs.length!==1)return null;
  if(/^(?:help me break (?:the |this |my )?(?:cycle|streak)|(?:start|plan|give me) (?:a |the )?repeat drill)$/.test(q))return {view:'open'};
  if(!basis.run)return null;
  if(/^(?:show|list) (?:my |the )?(?:slip runs|repeat runs)$/.test(q))return {view:'list'};
  if(/^(?:which days did you skip|show (?:the )?run exclusions)$/.test(q))return {view:'excluded'};
  if(/^(?:what broke the cycle|compare (?:this|that) run|show (?:the )?recovery example|what was different|compare them)$/.test(q))return {view:'contrast'};
  if(/^(?:why|why (?:this|that) run|how did you choose (?:that|this) example)$/.test(q))return {view:'why'};
  if(/^(?:walk me through it|start (?:the )?rehearsal|one question at a time)$/.test(q))return {view:'start'};
  if(/^(?:end|stop|cancel) (?:the |this )?(?:repeat drill|rehearsal|practice|reflection)$/.test(q))return {view:'stop'};
  const select=/^(?:(?:show|review|rehearse) (?:the )?)?(?:(older|newer|latest|longest|previous|next|same) (?:slip |repeat )?run|run (?:number )?([1-9]\d?))$/.exec(q);
  if(select)return {view:'select',move:select[1]||Number(select[2])};
  if(basis.run.step&&/^(?:next(?: question)?|continue|go on|previous(?: question)?|go back|back|repeat(?: the question)?|say that again)$/.test(q))
   return {view:'step',delta:/^(?:next|continue|go on)/.test(q)?1:/^(?:previous|go back|back)/.test(q)?-1:0};
  return null;
 }
 function repeatDrill(s,req){
  const prior=basis,d=day(),t=now(),n=req.n||prior.refs[0].n;
  basis=null;
  if(req.view==='stop')return say('Repeat drill ended. No report was added.');
  if(s.paused||isPaused())return say('Coaching memory is paused.');
  const i=s.items[n-1];
  if(!req.n&&(prior.day!==d||!(t>=prior.at&&t-prior.at<WAIT)||prior.refs[0].stamp!==basisStamp(i)))
   return say('The drill expired or your reports changed. Start a fresh repeat drill.');
  if(i?.kind!=='mistake'||!Number.isInteger(i.at)||i.at>d||s.items.filter(x=>x.id===i.id).length!==1)
   return say('Choose a saved mistake number from “show memory” for a repeat drill.');
  const {slips,held,missing,conflicts}=reviewDays(i,d-1,28);
  const runs=[];
  for(const day of slips){
   const newest=runs[runs.length-1];
   if(newest&&day===newest.start-1){newest.start=day;newest.length++;}
   else runs.push({start:day,end:day,length:1});
  }
  const repeats=runs.filter(r=>r.length>=2);
  const head='“'+i.text+'” • '+Math.min(28,d-i.at)+' completed days reviewed.';
  if(!repeats.length)return say([head,'No consecutive slip days confirmed. '+slips.length+' clear slip days. Missing and conflicting reports cannot connect two days.',
   slips.length>=2?'Compare '+when(slips[1])+' with '+when(slips[0])+'. What cue did you notice both times?':practiceCue(i)].join('\n'));
  let {pos=0,step=0,notes={},before=null}=req.n||req.view==='open'?{}:prior.run;
  const keep=()=>{
   basis={kind:'repeatDrill',at:req.n?t:prior.at,turn:count,day:d,refs:[{n,stamp:basisStamp(i)}],run:{pos,step,notes,before}};
  };
  const label=(r,k)=>'Run '+(k+1)+' • '+when(r.start)+' to '+when(r.end)+' ('+r.length+' days)';
  if(req.view==='select'){
   const move=req.move;
   const target=typeof move==='number'?move-1:move==='longest'?repeats.indexOf(repeats.reduce((a,b)=>a.length>=b.length?a:b)):
    move==='latest'?0:move==='same'?pos:pos+(['older','next'].includes(move)?1:-1);
   if(!repeats[target]){keep();return say('No such run. Still on run '+(pos+1)+' of '+repeats.length+'.');}
   if(pos!==target){notes={};before=null;}
   pos=target;step=0;
  }
  const r=repeats[pos],repeat=r.start+1;
  const recovery=held.filter(x=>slips.includes(x-1)&&(x<r.start||x-1>r.end))
   .sort((a,b)=>Number((b-repeat)%7===0)-Number((a-repeat)%7===0)||Math.abs(a-repeat)-Math.abs(b-repeat))[0];
  const contrast=recovery==null?'No separate slip followed by an avoidance was reported.':
   when(recovery-1)+' was a slip, then you avoided it on '+when(recovery)+((recovery-repeat)%7===0?' (same weekday as the repeat).':'.');
  const cue=i.works?'Rehearse your saved reminder “'+i.works+'”. The reports don’t show whether you used it.':practiceCue(i);
  const draftReply=text=>{keep();return say(text);};
  const prompts=['Think of '+when(r.start)+'. What was the first sign you might repeat the mistake on '+when(repeat)+'?',
   contrast+' '+(recovery==null?'Where could you have paused on '+when(repeat)+'?':'What did you do differently on '+when(recovery)+' compared with '+when(repeat)+'?'),
   cue+' What observable sign will you check next time?'];
  const plan=()=>[
   label(r,pos)+' • temporary answers only.',
   notes.cue?'Your cue • '+notes.cue:'',
   notes.difference?(recovery==null?'Possible pause • ':'What you noticed • ')+notes.difference:'',
   notes.action?'Your next action • '+notes.action:'',
   notes.check?'Your check • '+notes.check:'',
   notes.obstacle?'Possible obstacle • '+notes.obstacle:'',
   notes.backup?'Backup • '+notes.backup:'',
   'Nothing saved. Say “change my action to …” or “clear my drill answers”.'
  ].filter(Boolean).join('\n');
  const gap=()=>!notes.cue?'Name a visible trigger. Say “my cue is …”.':
   !notes.action?'Choose one action you can take when you notice “'+notes.cue+'”. Say “my next action is …”.':
   /^(?:i (?:will|should) )?(?:be better|try harder|focus|do better|be careful|be patient|stay disciplined|avoid it|stop doing it)$/i.test(notes.action)||
   notes.action.toLowerCase()===notes.cue.toLowerCase()?'Replace the action with a specific first move someone could observe. Say “change my action to …”.':
   !notes.check||notes.check.toLowerCase()===notes.action.toLowerCase()?'How will you know you did it? Say “my check is …” with a separate piece of evidence.':
   notes.obstacle&&!notes.backup?'If “'+notes.obstacle+'” gets in the way, what smaller step could you take? Say “my backup is …”.':
   notes.backup&&!notes.obstacle?'When would you switch to the backup? Say “my obstacle is …”.':
   notes.backup&&notes.backup.toLowerCase()===notes.action.toLowerCase()?'Your backup repeats the same action. Say “change my backup to …” with a smaller step.':'';
  if(req.view==='review')return draftReply(plan()+(gap()?'\n'+gap():''));
  if(req.view==='check')return draftReply(gap()||'You named a trigger, an action and a check. Say “rehearse my next action” to try them together.');
  if(req.view==='rehearse')return draftReply(gap()||'Imagine noticing “'+notes.cue+'”. Rehearse “'+notes.action+'”. '+
   (notes.obstacle?'If “'+notes.obstacle+'” gets in the way, try “'+notes.backup+'”. ':'')+
   'Then look for “'+notes.check+'”. No result recorded.'+(notes.obstacle?'':' What could make that hard? Say “my obstacle is …”.'));
  if(req.view==='undo'){
   if(!before)return draftReply('There is no drill edit to undo.');
   ({notes,step}=before);before=null;
   return draftReply('Last edit undone. '+plan());
  }
  if(req.view==='erase'&&req.field==='drill answers'){
   notes={};before=null;step=0;
   return draftReply('Temporary drill answers and undo history cleared. Saved reports are unchanged.');
  }
  if(['edit','erase','reminder'].includes(req.view)){
   const key=req.view==='reminder'?'action':req.field==='answer'?['','cue','difference','check'][step]:
    ({'next action':'action','warning sign':'cue','pause point':'difference'})[req.field]||req.field;
   if(!key)return draftReply('Which part is that for? Say “my cue is …”, “my next action is …” or “my check is …”.');
   if(req.view==='reminder'&&!i.works)return draftReply('There is no saved reminder for this mistake. Say “my next action is …”.');
   const value=req.view==='reminder'?i.works:req.value;
   if(req.view!=='erase'&&(!fit(value)||value.length>120||/[\u202a-\u202e\u2066-\u2069]|https?:|@|\b(?:password|passcode|api key|secret key|card number)\b/i.test(value)||req.invalid))
    return draftReply('Use one short line of 2 to 120 characters without sensitive details. Your draft is unchanged.');
   before={notes,step};notes={...notes};
   if(req.view==='erase'){delete notes[key];before=null;return draftReply(plan());}
   notes[key]=value;
   if(step&&key===['','cue','difference','check'][step]&&step<3){
    step++;
    return draftReply('Temporary answer only. Question '+step+' of 3. '+prompts[step-1]+' Say “my answer is …” or “next question”.');
   }
   return draftReply(plan()+'\n'+(gap()||'Say “rehearse my next action”.'));
  }
  if(req.view==='start')step=1;
  if(req.view==='step')step=Math.max(1,step+req.delta);
  if(step>3)return say('Repeat drill complete. No report was added.');
  keep();
  if(req.view==='list')return say([head,...repeats.map(label),'Selected run '+(pos+1)+'. Each run counts once, newest first.'].join('\n'));
  if(req.view==='why')return say([label(r,pos),'I start with the newest run unless you choose another. '+when(repeat)+' was its first confirmed repeat.',
   'For comparison I look outside this run for a slip followed by an avoidance. I prefer the same weekday, then the closest date.',contrast].join('\n'));
  if(req.view==='excluded')return say(['Today is still open. Unreported dates and conflicts break a run.',
   'Missing • '+(missing.map(when).join(', ')||'none'),'Conflicting • '+(conflicts.map(when).join(', ')||'none'),
   'Isolated slips • '+(runs.filter(x=>x.length===1).map(x=>when(x.start)).join(', ')||'none')].join('\n'));
  if(req.view==='contrast')return say([label(r,pos),contrast,recovery==null?'What would have counted as avoiding it on '+when(repeat)+'?':
   'Compare '+when(repeat)+' with '+when(recovery)+'. What changed before the decision? The reports cannot establish a cause.'].join('\n'));
  if(step){
   return say('Run '+(pos+1)+' • question '+step+' of 3. '+prompts[step-1]+(step===1?' Think privately or say “my answer is …”. Answers stay in this drill. Say “next question” to skip.':''));
  }
  return say([head,label(r,pos)+' • '+repeats.length+' confirmed '+(repeats.length===1?'run.':'runs.'),
   'Practise the pause between '+when(r.start)+' and the first repeat on '+when(repeat)+'. '+cue,
   'Say “walk me through it”, “what broke the cycle” or “show my slip runs”.'].join('\n'));
 }
 function practiceRequest(q,at=count){
  const run=repeatDrillRequest(q,at);
  if(run)return {run};
  const combined=combinedGoalRequest(q,at);
  if(combined)return {combined};
  const spacing=spacingRequest(q,at);
  if(spacing)return {spacing};
  if(basis?.link?.priorityStamp&&basis.turn+1===at){
   const review=rankedFollowup(q);
   if(review)return review;
  }
  const priority=priorityRequest(q,at);
  if(priority)return {priority};
  const week=pairedWeekQuestion(q,last?.pairReview?.week&&last.pairReview);
  if(week&&(week.gn||last?.pairReview?.turn===at-1&&now()>=last.at&&now()-last.at<RECENT&&last.pairReview.day===day()))return 'nextGoalReview';
  const shift=habitShiftQuestion(q);
  if(shift&&(shift.n||last?.habitShift?.turn===at-1))return 'habitShift';
  if(last?.pairReview?.turn===at-1&&now()>=last.at&&now()-last.at<RECENT&&last.pairReview.day===day()&&nextGoalQuestion(q))return 'nextGoalReview';
  if(last?.goalPair?.turn===at-1&&now()>=last.at&&now()-last.at<RECENT&&last.goalPair.day===day()&&goalPairQuestion(q))return 'goalPair';
  if(last?.recovery?.turn===at-1&&now()>=last.at&&now()-last.at<RECENT&&last.recovery.day===day()){
   const follow=recoveryFollowup(q);
   if(follow&&(!follow.switchOnly||last.recovery.width))return 'afterRecovery';
  }
  const sequence=mistakeSequenceQuestion(q,last?.mistakePair);
  if(sequence?.pair||last?.mistakePair?.turn===at-1&&now()>=last.at&&now()-last.at<RECENT&&last.mistakePair.day===day()&&(sequence||pairRequest(q)))return 'pairExercise';
  if(linkedRequest(q))return 'linked';
  if(basis?.link&&basis.turn+1===at){
   const match=matchedPracticeRequest(q,basis.match);
   if(match)return match;
   const choice=/^(?:practi[cs]e|work on|give me a drill for) (?:the |this |that )?(first|second|third)? ?(?:one|pattern|mistake)$/.exec(q);
   if(choice)return choice[1]||'drill';
   if(/^(?:compare those days|compare the paired days)$/.test(q))return 'compare';
   const evidence=pairedEvidence(q);
   if(evidence)return evidence;
   if(q==='how do you know')return 'why';
   if(/^(?:what should i practi[cs]e|give me a practice drill)$/.test(q))return 'drill';
  }
  if(/^(?:resume|continue|return to|pick up) (?:my |the |that )?(?:paused |guided )?reflection$/.test(q))
   return basis?.kind==='practice'&&basis.turn+1===at&&Number.isInteger(basis.question)?'repeat':'resume';
  if(pausedReflection){
   if(/^(?:discard|cancel|end|stop|forget) (?:my |the |that )?(?:paused )?reflection$/.test(q))return 'discard';
   if(/^(?:where (?:did i leave off|was i) (?:in|with) (?:my |the )?reflection|how long (?:is left|do i have) to resume (?:my |the )?reflection)$/.test(q))return 'position';
  }
  if(basis?.kind!=='practice'||basis.turn+1!==at)return null;
  if(/^(?:why|why (?:that|this)(?: (?:one|step|drill|exercise|practice|suggestion))?|why did you (?:suggest|choose) (?:that|this))$/.test(q))return 'why';
  if(/^(?:show me|compare (?:those two|them|the two days|the reports)|what was different|which days should i compare)$/.test(q))return 'compare';
  if(/^(?:something else|what else|another (?:way|exercise|drill|idea)|(?:give me |suggest )?(?:an alternative|a different (?:exercise|drill|step)))$/.test(q))return 'alternative';
  if(/^(?:walk me through (?:it|that|this)|guide me|start (?:the )?(?:practice|reflection)|one question at a time)$/.test(q))return 'start';
  if(!Number.isInteger(basis.question))return null;
  if(/^(?:pause|hold|park) (?:the |my |this )?(?:guided )?reflection$/.test(q))return 'pause';
  if(/^(?:next(?: question)?|continue|go on)$/.test(q))return 'next';
  if(/^(?:previous(?: question)?|go back|back)$/.test(q))return 'back';
  if(/^(?:repeat(?: the question)?|say that again)$/.test(q))return 'repeat';
  if(/^(?:end|finish|stop|cancel)(?: the)? (?:reflection|practice|exercise)$/.test(q))return 'end';
  return null;
 }
 function practiceStep(s,q){
  const direct=/^(?:give me |show me |suggest )?(?:a |one |the |my )?(?:next step|practice plan|practice step|practice drill) for (?:my )?(goal|mistake|habit) (?:number )?#?([1-9]\d?)$/.exec(q);
  const follow=basis&&basis.turn+1===count&&/^(?:what (?:should|can) i (?:do|practi[cs]e) (?:next|next time|about that)|give me (?:a |one )?(?:practice drill|next step|practice step)|how can i (?:work on|practi[cs]e) (?:that|this|it))$/.test(q);
  const pick=basis?.practicePick&&basis.turn+1===count&&/^(?:the )?(?:(?:number|item|(goal|mistake|habit)) )?#?([1-9]\d?)$/.exec(q);
  const action=practiceRequest(q);
  if(action?.run)return repeatDrill(s,action.run);
  if(action?.combined)return combinedGoalReview(s,action.combined);
  if(action?.spacing)return spacingReview(s,action.spacing);
  if(action?.priority)return mistakePriority(s,action.priority);
  if(action==='habitShift')return habitShift(s,habitShiftQuestion(q));
  if(action==='nextGoalReview')return pairedReview(s,q);
  if(action==='goalPair')return goalPairFollowup(s,goalPairQuestion(q));
  if(action==='afterRecovery')return slipRecovery(s,q);
  if(action==='pairExercise')return mistakePair(s,q);
  if(action==='linked'){
   basis=null;
   return goalMistakes(s,'which mistakes recur when i miss goal '+linkedRequest(q)[1],true);
  }
  if(!direct&&!follow&&!pick&&!action)return null;
  // A paused exercise has no claim on bare "next", "back" or "continue".
  // Its original evidence deadline remains in force throughout the detour.
  const parked=['resume','discard','position'].includes(action);
  const prior=parked?pausedReflection:basis;
  if(parked&&!prior)return say('There is no paused reflection. Start a practice step to begin one.');
  if(parked)pausedReflection=null;
  if(action==='discard')return say('Discarded the paused reflection. No report was added.');
  basis=null;
  if(action==='end')return say('Reflection ended. No report was added.');
  if(s.paused)return say('Coaching memory is paused. I won’t use your reports for a suggestion.');
  const d=day();
  if(!direct&&(prior.day!==d||now()<prior.at||now()-prior.at>=WAIT||prior.link?.priorityStamp&&prior.link.priorityStamp!==JSON.stringify(s.items.map(basisStamp))||prior.refs.some(r=>basisStamp(s.items[r.n-1])!==r.stamp)))
   return say('That review changed or expired. Ask for a fresh list before choosing a practice step.');
  if(action==='pause'||action==='position'){
   pausedReflection=action==='pause'?{...prior,token:Object.freeze(Object.create(null))}:prior;
   const seconds=Math.max(0,Math.ceil((WAIT-(now()-prior.at))/1000));
   return say('Reflection paused at question '+(prior.question+1)+' of 3. Say “resume reflection” within '+seconds+' seconds or “discard reflection”. No report was added.');
  }
  if(!direct&&prior?.link&&!pick)return pairedPractice(s,prior,action||'drill');
  const n=direct?Number(direct[2]):pick?Number(pick[2]):prior.selected??(prior.refs.length===1?prior.refs[0].n:null);
  const i=s.items[n-1];
  if(direct&&(!i||!matchesKind(i,direct[1])))return say('Check the number on your saved list before choosing a practice step.');
  if(!direct&&(!prior.refs.some(r=>r.n===n)||pick&&pick[1]&&!matchesKind(i,pick[1]))){
   basis={...prior,turn:count,practicePick:true};
   return say('Which item should we work on? Say its number.\n'+prior.refs.map(r=>r.n+'. '+s.items[r.n-1].text).join('\n'));
  }
  const {slips,held,conflicts}=reviewDays(i,d,7);
  const date=direct?null:prior.date;
  const selected=Number.isInteger(date)?date:Math.max(slips[0]??-Infinity,held[0]??-Infinity,conflicts[0]??-Infinity);
  const goal=i.kind==='goal',good=held.includes(selected),missed=slips.includes(selected);
  if(action){
   basis={...prior,turn:count};
   const subject='“'+i.text+'”',success=goal?'met the goal':'avoided the pattern',slip=goal?'missed the goal':'reported a slip';
   const outcome=t=>when(t)+' — you '+(held.includes(t)?success:slip)+'.';
   const other=(good?slips:held).find(t=>t<selected)??(good?slips:held)[0];
   const conflict=conflicts.includes(selected),clear=good||missed;
   if(action==='why'){
    if(conflict)return say('You reported both outcomes for '+subject+' on '+when(selected)+'. That is why I suggested checking the date first.');
    if(!clear)return say('I found no clear outcome for '+subject+' in the last seven days. A missing report tells me nothing about success or failure.');
    if(prior.alternative)return say(outcome(selected)+' '+(good?'The exercise helps you identify what you could repeat even when time is tight.':'A pause point gives you a specific moment to practise. Only you can say what led to that report.'));
    return say(subject+' • '+outcome(selected)+' '+(i.works?'You saved “'+i.works+'” as a tactic. Your report does not say whether you used it.':
     good?'I suggested recalling what you did so you can decide whether to repeat it.':
     held.some(t=>t<selected)?'You also logged a clear success on an earlier day. Comparing the two can give you a specific question to check.':
     'I suggested looking for a cue because there is no earlier clear success to compare in this seven-day window.'));
   }
   if(action==='compare'){
    if(!clear)return say(conflict?'Resolve the conflicting marks for '+when(selected)+' before comparing that day.':'I need a clear report for '+subject+' before comparing days.');
    if(other==null)return say(outcome(selected)+' No opposite outcome was clearly reported in the same seven days. I left missing and conflicting dates out.');
    return say([subject,outcome(selected),outcome(other),'What did you do differently just before each one? The reports only tell me the outcomes.'].join('\n'));
   }
   if(action==='alternative'){
    delete basis.question;
    basis.alternative=true;
    return say(subject+' • '+(conflict?'Reconstruct '+when(selected)+' from your notes. Were both outcomes about the same event? Leave the date unresolved if you cannot tell.':
     !clear?'Set one yes-or-no question for your next check-in. What would you be able to point to if you '+success+'?':
     good?'Imagine the same situation with less time. What is the smallest part of your routine you could still repeat?':
     'Work backwards from the report on '+when(selected)+'. Where was the last moment you could have paused? Pick one visible reminder for that moment.'));
   }
   const prompts=conflict?['Which event on '+when(selected)+' were you thinking of?','Do the two reports refer to that same event?','Which outcome can you support from your notes? Leave it open if you are unsure.']:
    !clear?['What would count as a clear success for '+subject+'?','What cue could remind you to check that?','What one fact will you record at the next check-in?']:
    prior.alternative?(good?['What did you have time for on '+when(selected)+'?','Which part could you shorten without losing its purpose?','What would the shorter version look like next time?']:
     ['Think back to '+when(selected)+'. What was the last decision before the slip?','Where could a reminder have been visible?','What should that reminder say?']):
    [outcome(selected)+' What happened just beforehand?',
     i.works?'Did you use “'+i.works+'” that day? What did you notice?':other!=null?outcome(other)+' What differed between the two days?':'What was the first sign you noticed?',
     good?'What small action would you choose to repeat next time?':'When that cue appears again, what will you do first?'];
   const index=action==='start'?0:prior.question+(action==='next'?1:action==='back'?-1:0);
   if(index>=prompts.length){basis=null;return say('Reflection complete. No report was added.');}
   basis.question=Math.max(0,index);
   return say('Reflection '+(basis.question+1)+' of '+prompts.length+' • '+prompts[basis.question]+
    (action==='start'?' Think it through privately. Say “next question”, “pause reflection” or “end reflection”.':''));
  }
  const lines=['Practice for “'+i.text+'”'];
  if(i.kind==='mistake'&&s.length!=='short'&&slips.some(x=>x<d&&slips.includes(x-1)))
   lines.push('You logged slips on consecutive days. Say “help me break the cycle” to rehearse that moment.');
  if(conflicts.includes(selected))lines.push('You reported both outcomes on '+when(selected)+'. Check which one happened before using that day as evidence.');
  else if(!good&&!missed)lines.push('No clear report in the last 7 days. Write down one observable sign that you '+(goal?'met this goal':'avoided this pattern')+' before your next check-in.');
  else{
   lines.push('You reported '+(good?(goal?'meeting the goal':'avoiding it'):(goal?'missing the goal':'a slip'))+' on '+when(selected)+'.');
   if(good)lines.push(i.works?'Did your saved tactic help that day? You wrote “'+i.works+'”. Check before repeating it.':'Name one thing you did just beforehand that you could repeat next time.');
   else if(i.works)lines.push('Rehearse your own reminder once before the next session — “'+i.works+'”.');
   else{
    const priorGood=held.find(t=>t<selected);
    lines.push(priorGood?'Compare it with '+when(priorGood)+', when you reported '+(goal?'meeting the goal':'avoiding it')+'. Write down one difference you can repeat.':'Name the first cue you noticed. Finish this sentence — “When I notice that cue, I will …”');
   }
  }
  if(s.length!=='short')lines.push('Last 7 days • '+held.length+(goal?' met, ':' avoided, ')+slips.length+(goal?' missed.':' slips.')+' Ask “how do you know?” for the dates or “walk me through it” for a reflection.');
  point(i);
  pausedReflection=null;
  rememberBasis('practice',[{n,stamp:basisStamp(i)}]);
  if(!direct){basis.at=prior.at;basis.date=prior.date;}
  return say(lines.join(s.length==='short'?' ':'\n'));
 }
 function explainBasis(s,q){
  if(!basis)return null;
  const named=/^(?:show|read|explain)(?: me)? (?:the )?(?:memory|pattern|goal) evidence for (?:number |item |goal |mistake )?#?([1-9]\d?)$/.exec(q);
  const general=/^(?:how do you know(?: that| this)?|what (?:are you basing that on|makes you say that)|which dates did you count|show (?:me )?(?:the )?(?:memory|pattern|goal) evidence)$/.test(q);
  const pick=/^(?:the )?(?:(?:number|item|goal|mistake) )?#?([1-9]\d?)$/.exec(q);
  const prior=basis;
  basis=null;
  if(count!==prior.turn+1||!general&&!named&&!(prior.picking&&pick))return null;
  if(prior.kind==='practice'&&s.paused)return say('Coaching memory is paused. I won’t use your reports for a suggestion.');
  const d=day(),elapsed=now()-prior.at;
  if(elapsed<0||elapsed>=WAIT||d!==prior.day||prior.refs.some(r=>basisStamp(s.items[r.n-1])!==r.stamp))
   return say('That memory review is out of date. Ask for the list again before checking the evidence.');
  const request=named||pick;
  const n=request?Number(request[1]):prior.selected??(prior.refs.length===1?prior.refs[0].n:null);
  const only=/\b(goal|mistake) (?:evidence|#?\d)/.exec(q)?.[1];
  const choices=only?prior.refs.filter(r=>s.items[r.n-1].kind===only):prior.refs;
  if(!choices.length)return say('That list didn’t include a '+only+'. Ask for the right list first.');
  if(!choices.some(r=>r.n===n)){
   basis={...prior,turn:count,picking:true};
   return say('Which saved item did you mean? Say its number.\n'+choices.map(({n})=>n+'. '+s.items[n-1].text).join('\n'));
  }
  const i=s.items[n-1],mistake=i.kind==='mistake',pattern=prior.kind==='pattern';
  const rows=['“'+i.text+'” • '+(Number.isInteger(i.at)&&i.at>0&&i.at<=d?'You told me or confirmed it on '+when(i.at)+'.':'No verified save date.')];
  const datesOf=xs=>xs.map(when).join(', ')||'none';
  const width=prior.kind==='practice'?7:['coach','checkin'].includes(prior.kind)?14:30;
  const windows=pattern?[['Last 7 days',d,7],['Previous 7 days',d-7,7]]:[['Last '+width+' days',d,width]];
  for(const [title,end,width] of windows){
   const {slips,held,conflicts,missing}=reviewDays(i,end,width);
   rows.push(title+' • '+(i.kind==='goal'?'missed':'reported')+' — '+datesOf(slips)+'. '+(mistake?'Avoided':'Kept')+' — '+datesOf(held)+'.');
   if(conflicts.length)rows.push('Excluded conflicting reports — '+datesOf(conflicts)+'.');
   if(missing.length)rows.push('Unreported days since tracking began in this window — '+missing.length+'.');
   if(pattern&&end===d)rows.push(slips.length>=2?'I called it repeated because you reported it on at least two distinct days.':'Fewer than two separate reported days. That is too little to call it repeated.');
  }
  rows.push('Only your own reports count. Silence tells me nothing about what happened.');
  basis={...prior,turn:count,selected:n,picking:false};
  return say(rows.join('\n'));
 }
 // Compare yesterday and the day before with completed three-day windows.
 // Today's report never supplies its own comparison or an assumed outcome.
 function twoDayEvidence(i,d,choice){
  const {slips,held,conflicts}=reviewDays(i,d-1,30);
  const state=t=>t<i.at?'before saving':slips.includes(t)?'slip':held.includes(t)?'avoided':conflicts.includes(t)?'conflicting':'missing';
  const a=choice?.[0]||state(d-2),b=choice?.[1]||state(d-1),clear=x=>x==='slip'||x==='avoided';
  const matches=[],other=[];
  if(clear(a)&&clear(b)){
   for(let t=d-1;t>=Math.max(i.at+2,d-28);t--){
    const first=state(t-2);
    if(!clear(first)||state(t-1)!==b)continue;
    (first===a?matches:other).push({t,outcome:state(t)});
   }
  }
  // A long run can create several overlapping triples. Use separated
  // examples when deciding whether to volunteer a reminder.
  const distinct=[];
  for(const x of matches)if(x.outcome==='slip'&&(!distinct.length||distinct.at(-1)-x.t>=3))distinct.push(x.t);
  const repeated=matches.filter(x=>x.outcome==='slip').length;
  return {a,b,matches,other,repeated,ready:clear(a)&&clear(b),
   promote:distinct.length>=3&&2*repeated>matches.length};
 }
 function twoDayRequest(q){
  const map=/^(?:what (?:usually )?(?:came|happened) before (?:my )?(?:slips|repeats) (?:on|for)|(?:compare|show|review) (?:all |my )?(?:four |4 )?(?:two|2)[ -]day patterns for) (?:my )?mistake (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(map)return {view:'map',n:Number(map[1])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(map[1])};
  const open=/^(?:review|check|compare|show) (?:my |the )?(?:last )?(?:two|2)[ -]day pattern for (?:my )?mistake (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(open)return {n:Number(open[1])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(open[1])};
  if(!last?.twoDay)return null;
  if(/^(?:show|compare|review) (?:all |the )?(?:four |4 )?(?:two|2)[ -]day patterns$/.test(q))return {view:'map'};
  if(/^(?:which pattern (?:came before|had) (?:the )?most (?:slips|repeats)|most common lead[ -]?up)$/.test(q))return {view:'frequent'};
  if(/^(?:what (?:was|got) left out|show (?:the )?(?:two|2)[ -]day exclusions|which days were excluded)$/.test(q))return {view:'excluded'};
  const choice=/^(?:open|select|explain|inspect|show) (?:two[ -]day )?pattern (?:number )?([1-4]|one|two|three|four)$/.exec(q);
  if(choice)return {view:'select',choice:Number(choice[1])||['','one','two','three','four'].indexOf(choice[1])};
  if(/^(?:back to|use|show) (?:my |the )?(?:actual|latest|current) (?:two[ -]day )?pattern$/.test(q))return {view:'actual'};
  if(/^(?:what if (?:all )?(?:the )?unknown days (?:were|went) (?:either way|badly|well)|show (?:the )?pattern (?:bounds|limits))$/.test(q))return {view:'bounds'};
  if(/^(?:show (?:only )?(?:the )?(?:non[ -]?overlapping|separate) examples|remove overlapping examples)$/.test(q))return {view:'separate'};
  if(/^(?:include overlapping examples|show all examples)$/.test(q))return {view:'every'};
  if(/^(?:find|show|compare)(?: me)? (?:the |a )?(?:nearest|closest) (?:opposite outcome|counterexample|counter example)$/.test(q))return {view:'contrast'};
  if(/^(?:show|explain) (?:the |my )?(?:two|2)[ -]day (?:matches|evidence|dates|pattern)$/.test(q))return {view:'dates'};
  if(/^(?:does the day before matter|compare (?:the )?other (?:two|2)[ -]day pattern)$/.test(q))return {view:'other'};
  if(/^(?:how (?:can|do) i (?:avoid|prevent) a repeat|rehearse (?:the |this )?(?:two|2)[ -]day pattern)$/.test(q))return {view:'practice'};
  const pick=/^(?:show )?(first|last|next|previous) (matching|avoided|repeat|unknown) example$/.exec(q);
  if(pick)return {view:'pick',move:pick[1],kind:pick[2]};
  return null;
 }
 function twoDayReview(s,req){
  const d=day(),prior=last?.twoDay,n=req.n||prior.n,i=s.items[n-1];
  if(s.paused||isPaused()){last=null;return say('Coaching memory is paused.');}
  if(!req.n&&(prior.day!==d||now()<prior.at||now()-prior.at>=WAIT||count-prior.turn>1||basisStamp(i)!==prior.stamp)){
   last=null;return say('That review expired or the reports changed. Ask for a fresh two-day pattern.');
  }
  if(i?.kind!=='mistake'||!Number.isInteger(i.at)||i.at>d){
   last=null;return say('Choose a saved mistake number from “show memory”.');
  }
  const saved=req.n?{n,at:now(),day:d,stamp:basisStamp(i)}:prior;
  saved.turn=count;
  last={at:saved.at,twoDay:saved};
  const describe=rows=>{
   const number=k=>rows.filter(x=>x.outcome===k).length;
   return rows.length+' matches • '+number('slip')+' slipped, '+number('avoided')+' avoided, '+number('missing')+' missing, '+number('conflicting')+' conflicting.';
  };
  // Fix the numbering regardless of frequency. A date belongs to one group
  // only when both preceding calendar days have unambiguous reports.
  const groups=[['slip','slip'],['slip','avoided'],['avoided','slip'],['avoided','avoided']];
  const heading='Mistake '+n+' “'+i.text+'”';
  if(['map','frequent','excluded'].includes(req.view)){
   const rows=groups.map(pair=>twoDayEvidence(i,d,pair));
   const placed=new Set(rows.flatMap(x=>x.matches.map(m=>m.t)));
   const {slips,held,conflicts}=reviewDays(i,d-1,30);
   const excluded=[];
   for(let t=Math.max(d-28,i.at+2);t<d;t++)if(!placed.has(t))excluded.push(t);
   const lines=[heading+' • previous two days → outcome, last 30 completed days.'];
   if(req.view==='excluded'){
    lines.push('Outcome dates without two clear preceding reports • '+(excluded.length||'none')+'.');
    for(const t of excluded){
     const gaps=[t-2,t-1].filter(x=>!slips.includes(x)&&!held.includes(x));
     lines.push(when(t)+' • '+gaps.map(x=>when(x)+(conflicts.includes(x)?' conflicting':' missing')).join(', ')+'.');
    }
   }else{
    const top=Math.max(...rows.map(x=>x.repeated));
    const ids=rows.flatMap((x,j)=>x.repeated===top?[j+1]:[]);
    if(req.view==='frequent')lines.push(!top?'No clear slips with two known preceding days.':
     (ids.length>1?'Tied patterns '+ids.join(', '):'Pattern '+ids[0])+' • '+top+' recorded '+(top===1?'slip':'slips')+'. Counts depend on how often each pattern occurred.');
    rows.forEach((x,j)=>lines.push((j+1)+'. '+x.a+' → '+x.b+' • '+describe(x.matches)));
    lines.push(excluded.length+' outcome dates lacked two clear prior reports. Dates before tracking and today are excluded.');
   }
   lines.push('Windows can overlap. These reports cannot establish cause. Try “open pattern three” or “show two-day exclusions”.');
   return say(lines.join('\n'));
  }
  if(req.choice||req.view==='actual'){
   saved.choice=req.choice;saved.separate=false;delete saved.t;
  }
  const pair=groups[saved.choice-1];
  const {a,b,matches:all,other,ready}=twoDayEvidence(i,d,pair);
  const title=heading+' • '+(pair?'pattern '+saved.choice+' • '+a+' → '+b:when(d-2)+' '+a+' → '+when(d-1)+' '+b)+'.';
  if(!ready)return say(title+' I need a clear report on both days to compare this pattern. Try “show all two-day patterns”.');
  if(req.view==='separate'||req.view==='every'){saved.separate=req.view==='separate';delete saved.t;}
  // Choose by date before examining outcomes so favorable reports cannot
  // displace equally eligible missing or conflicting observations.
  const sample=rows=>{
   const kept=[];
   for(const x of rows)if(!saved.separate||!kept.length||kept.at(-1).t-x.t>=3)kept.push(x);
   return kept;
  };
  const matches=sample(all);
  const example=x=>when(x.t-2)+' '+a+' → '+when(x.t-1)+' '+b+' → '+when(x.t)+' '+x.outcome;
  const lines=[title];
  if(saved.separate)lines.push('Non-overlapping examples • newest first, '+(all.length-matches.length)+' overlapping windows left out.');
  if(req.view==='bounds'){
   const known=matches.filter(x=>x.outcome==='slip'||x.outcome==='avoided');
   const slips=known.filter(x=>x.outcome==='slip').length,unknown=matches.length-known.length;
   if(!matches.length)return say(title+' No matching dates to bound.');
   lines.push(slips+(slips===1?' slip':' slips')+' among '+known.length+' clear '+(known.length===1?'outcome':'outcomes')+'. '+unknown+' unknown.',
    'If all unknowns were avoided or all were slips, the total would span '+slips+' to '+(slips+unknown)+' of '+matches.length+'. Nothing was changed.');
   return say(lines.join('\n'));
  }
  if(req.view==='contrast'){
   const current=matches.find(x=>x.t===saved.t);
   if(!current||!['slip','avoided'].includes(current.outcome))return say('Choose a clear example first. Try “first repeat example” or “first avoided example”.');
   const opposite=current.outcome==='slip'?'avoided':'slip';
   const contrast=matches.filter(x=>x.outcome===opposite&&Math.abs(x.t-current.t)>=3)
    .sort((x,y)=>Math.abs(x.t-current.t)-Math.abs(y.t-current.t)||y.t-x.t)[0];
   if(!contrast)return say('No separate example with the opposite outcome for this pattern. Your selection is unchanged.');
   lines.push(example(current),example(contrast),'Same preceding reports, different outcomes. What did you do differently on '+when(opposite==='avoided'?contrast.t:current.t)+'?');
   if(i.works)lines.push('You saved “'+i.works+'”. Did you use it on either day?');
   return say(lines.join('\n'));
  }
  if(req.view==='practice'){
   const success=matches.find(x=>x.outcome==='avoided');
   if(success)lines.push('You avoided it on '+when(success.t)+' after the same pattern. What helped that day?');
   lines.push(practiceCue(i));
   if(i.works)lines.push('Your saved idea is “'+i.works+'”. When would you use it? I don’t know whether you used it on those dates.');
  }else if(req.view==='pick'){
   const options=matches.filter(x=>req.kind==='matching'||(req.kind==='unknown'?['missing','conflicting'].includes(x.outcome):x.outcome===(req.kind==='repeat'?'slip':'avoided')));
   const x=req.move==='first'?options.at(-1):req.move==='last'?options[0]:
    req.move==='next'?options.filter(x=>x.t>(saved.t??-Infinity)).at(-1):options.find(x=>x.t<(saved.t??Infinity));
   if(!x)return say('No '+req.move+' '+req.kind+' example. The selection is unchanged.');
   saved.t=x.t;
   lines.push(example(x)+'.');
  }else{
   lines.push('Earlier outcomes in the last 30 completed days • '+describe(matches));
   if(req.view==='other')lines.push('With a different first day • '+(a==='slip'?'avoided':'slip')+' → '+b+' • '+describe(sample(other)));
   if(['dates','select','separate','every'].includes(req.view))lines.push(...matches.map(example));
   lines.push((saved.separate?'':'Windows can overlap. ')+'Missing or conflicting reports are unknown. This doesn’t predict today.');
   if(!req.view)lines.push('Try “show two-day matches”, “does the day before matter?” or “how can I avoid a repeat?”');
  }
  return say(lines.join('\n'));
 }
 function patterns(s){
  const d=day();
  const all=s.items.filter(i=>i.kind==='mistake').map(i=>{
   const current=reviewDays(i,d,7);
   return {i,recent:current.slips,prior:reviewDays(i,d-7,7).slips,held:current.held};
  });
  const repeated=all.filter(r=>r.recent.length>=2).sort((a,b)=>
   b.recent.length-a.recent.length||b.recent[0]-a.recent[0]||a.i.id-b.i.id);
  rememberBasis('pattern',(repeated.length?repeated:all).map(({i})=>({n:s.items.indexOf(i)+1,stamp:basisStamp(i)})));
  if(!repeated.length){
   const single=all.some(r=>r.recent.length===1);
   return say('No repeated mistake logged on two separate days in the last 7 days. '+
    (single?'A single day is too little to establish a pattern.':'I only count days you report.'));
  }
  const lines=['Repeated mistakes in the last 7 days, based on your own reports.'];
  for(const {i,recent,prior,held} of repeated){
   const evidence=s.length==='short'?'':' ('+recent.map(when).join(', ')+')';
   lines.push('“'+i.text+'” on '+recent.length+' days'+evidence+', compared with '+prior.length+' in the previous 7 days.'+
    (held.length?' You also reported avoiding it on '+held.length+(held.length===1?' day.':' days.'):'')+
    (i.works?' You said this helps: '+i.works+'.':''));
  }
  lines.push('Unreported days don’t tell me whether it happened.');
  return say(lines.join('\n'));
 }
 function ranked(s){
  const {focus,items}=s;
  if(items.length<2)return items.slice();
  const today=day(),counts=new Map(items.map(i=>[i,reviewDays(i,today,14).slips.length]));
  return items.slice().sort((a,b)=>(b.id===focus)-(a.id===focus)||counts.get(b)-counts.get(a)||(b.helpful||0)-(a.helpful||0)||a.id-b.id);
 }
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
  if(!s.paused)rememberBasis('coach',[{n:s.items.indexOf(pick)+1,stamp:basisStamp(pick)}]);
  if(s.length!=='short')L.push(n?'You logged it on '+n+(n===1?' day':' days')+' in the last 14.':'You have not logged it in the last 14 days; that may only mean it was not written down.');
  if(f.loss)L.push('Your last trade closed at a loss a few minutes ago.');
  else if(f.bare)L.push('One of your open trades has no stop.');
  else if(f.limit&&f.n>=f.limit)L.push('You are at '+f.n+' of your '+f.limit+' trades today.');
  L.push(pick.works?(s.tone==='direct'?'Do this: ':'What you said helps: ')+pick.works+'.':'What is one thing you will do about it? Start with “what helps is…”.');
  return say(L.join(s.length==='short'?' ':'\n'));
 }
 // A goal outcome does not establish whether the person tried their tactic.
 // Keep their retrospective answers separate from the saved coaching record.
 let tactic=null;
 function tacticRequest(q){
  const open=/^(?:review|check|compare) (?:my |the )?(?:saved )?tactic(?: use)? for (?:my )?(goal|mistake) (?:number )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(q);
  if(open)return {kind:open[1],n:Number(open[2])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(open[2])};
  const after=/^(?:did i (?:use|try) (?:it|my tactic|the tactic)|(?:compare|show|review) (?:my )?tactic use) after (?:a |an |each )?(setbacks?|miss(?:es)?|slips?|success(?:es)?|good days?)$/.exec(q);
  if(after)return {after:/^(?:success|good)/.test(after[1])?'success':'setback'};
  const browse=/^(first|next|last|previous|current) (?:tactic )?(?:(used|skipped|unanswered|missing|conflicting|clear|all) )?follow[ -]?up day$/.exec(q);
  if(browse)return {afterMove:browse[1],group:browse[2]};
  const context=/^(show follow-up coverage|compare follow-up outcomes|select the follow-up day|select the preceding day|rehearse that follow-up|why was that day excluded|show follow-up gaps)$/.exec(q);
  if(context)return {afterAction:context[1]};
  const move=/^(first|next|previous|last|current) (?:tactic |tactic review )(?:day|date|example)$/.exec(q);
  if(move)return {move:move[1]};
  const pick=/^(?:show|review|select) tactic (?:day|date) (today|yesterday|\d{4}-\d\d-\d\d)$/.exec(q);
  if(pick)return {pick:pick[1]};
  const use=/^(?:(?:no|actually),? )?(?:i )?(used|tried|did not use|didn't use|skipped) (?:it|the tactic|my tactic)(?: that day)?$/.exec(q);
  if(use)return {mark:['used','tried'].includes(use[1])?'used':'skipped'};
  if(/^(?:not sure|i can't remember|clear tactic answer)$/.test(q))return {mark:'unknown'};
  const action=/^(undo tactic answer|redo tactic answer|show tactic results|show tactic gaps|show unanswered days|show all tactic days|compare tactic days|next tactic pair|previous tactic pair|plan my next attempt|close tactic review)$/.exec(q);
  return action?{action:action[1]}:null;
 }
 // Tactic use belongs to the following calendar day. Never bridge an
 // unreported date, or treat an unanswered question as a skipped tactic.
 function tacticAfter(r,req,info){
  const {head,label,status,outcome,success,setback,item,d}=info;
  const {report}=r;
  if(req.after)r.after={mode:req.after,group:'all',date:null};
  const cursor=r.after;
  if(!cursor)return say('Ask “did I use it after a setback?” or “show tactic use after a success” first.');
  const positive=cursor.mode==='success',name=positive?success:setback;
  const starts=positive?report.held:report.slips;
  const pairs=starts.filter(x=>x<d).map(x=>{
   const date=x+1;
   const group=report.conflicts.includes(date)?'conflicting':report.missing.includes(date)?'missing':
    status(date)==='unknown'?'unanswered':status(date);
   return {date,group,clear:group!=='missing'&&group!=='conflicting'};
  });
  const eligible=pairs.filter(x=>x.clear);
  const withMark=key=>pairs.filter(x=>x.group===key);
  const used=withMark('used'),skipped=withMark('skipped'),known=used.length+skipped.length;
  const coverage='After “'+name+'” • '+pairs.length+' next calendar days. '+used.length+' used, '+skipped.length+' skipped, '+
   withMark('unanswered').length+' unanswered, '+withMark('missing').length+' missing, '+withMark('conflicting').length+' conflicting.';
  const caution=[starts.includes(d)?'Today has no following day yet.':'',pairs.some(x=>x.date===d)?'Today is still open.':'Temporary self-reports cannot establish cause.'].filter(Boolean).join(' ');
  const action=req.afterAction;
  if(req.after||action==='show follow-up coverage'){
   const limits=eligible.length?'Across '+eligible.length+' clear days, use could total '+used.length+' to '+(used.length+eligible.length-known)+' depending on unanswered days.':'No clear follow-up reports yet.';
   return say([head,coverage,limits,caution,'Try “first follow-up day”, “show follow-up gaps” or “compare follow-up outcomes”.'].join('\n'));
  }
  if(action==='show follow-up gaps'){
   const dates=['unanswered','missing','conflicting'].map(key=>key+' • '+(withMark(key).map(x=>when(x.date)).join(', ')||'none'));
   return say([coverage,...dates,'Only clear reports can receive a temporary tactic answer.',caution].join('\n'));
  }
  if(action==='compare follow-up outcomes'){
   const group=(key,list)=>key+' • '+(list.length?list.filter(x=>outcome(x.date)===success).length+' of '+list.length+' '+success:'no answered days');
   return say([head,coverage,group('Used',used),group('Skipped',skipped),
    !used.length||!skipped.length?'A comparison needs answers in both groups.':'The groups may differ in other ways.',caution].join('\n'));
  }
  const group=req.group||(req.afterMove==='first'?'all':cursor.group);
  const pool=group==='all'?pairs:group==='clear'?eligible:withMark(group);
  const move=req.afterMove;
  const chosen=move==='first'?pool[0]:move==='last'?pool.at(-1):
   move==='next'?pool.find(x=>cursor.date==null||x.date<cursor.date):
   move==='previous'?pool.findLast(x=>cursor.date==null||x.date>cursor.date):
   pairs.find(x=>x.date===cursor.date);
  if(!chosen||req.group&&!pool.includes(chosen))return say('No follow-up there. Your selection is unchanged. Try “first follow-up day”.');
  const {date,clear}=chosen;
  if(move){cursor.date=date;cursor.group=group;cursor.needsTarget=true;}
  const context=label(date-1)+' → '+(clear?label(date):when(date)+' • '+chosen.group+' report')+'.';
  if(action==='select the preceding day'||action==='select the follow-up day'){
   const target=action==='select the preceding day'?date-1:date;
   if(!r.days.includes(target))return say(context+' Only clear reports can receive an answer. Your tactic day is unchanged.');
   r.gaps=false;r.selected=target;cursor.needsTarget=false;
   return say('Selected '+label(target)+'. Say “I used it” or “I skipped it”. Answers are temporary.');
  }
  if(action==='why was that day excluded'){
   const why={missing:'No outcome was recorded for the next day.',conflicting:'Both outcomes were recorded on the next day.',
    unanswered:'The outcome is clear, but you have not said whether you used the tactic.'};
   return say(context+' '+(why[chosen.group]||'This day is included in the '+chosen.group+' group.'));
  }
  if(action==='rehearse that follow-up'){
   const cue=chosen.group==='skipped'?'What could remind you before the next attempt?':
    chosen.group!=='used'?'What will you record so you can tell whether you tried it?':
    outcome(date)===success?'What made it easier to use the tactic that day?':'You used it and still reported “'+setback+'”. What got in the way?';
   return say([head,context,cue,'Try “After a day marked '+name+', my next cue is ___. Then I will '+item.works+'.”'].join('\n'));
  }
  return say([head,context,'Newest first. Say “select the follow-up day” to answer about it or “rehearse that follow-up”.',caution].join('\n'));
 }
 function tacticReview(s,q,raw){
  const req=tacticRequest(q);
  if(!req||!req.kind&&!tactic)return null;
  const {action}=req;
  if(action==='close tactic review'){tactic=null;return say('Temporary answers cleared. Saved reports are unchanged.');}
  const t=now(),d=day(),n=req.n||tactic.n,item=s.items[n-1];
  const stop=text=>{tactic=null;return say(text);};
  if(s.paused||isPaused())return stop('Coaching memory is paused.');
  if(req.kind){
   if(!item||item.kind!==req.kind||!Number.isInteger(item.at)||item.at>d||s.items.filter(i=>i.id===item.id).length!==1)return stop('Check the number and type in “show memory”.');
   if(!item.works)return stop('There is no saved tactic for “'+item.text+'”. Tell me what helps before comparing tactic use.');
   const report=reviewDays(item,d,14),days=[...report.held,...report.slips].sort((a,b)=>b-a);
   if(!days.length)return stop('No clear outcome reports in the last 14 days. Missing or conflicting days cannot show tactic use.');
   tactic={n,stamp:basisStamp(item),d,at:t,days,report,selected:days[0],answers:new Map(),back:[],ahead:[]};
  }
  const r=tactic;
  if(t<r.at||t-r.at>=WAIT||r.d!==d||basisStamp(item)!==r.stamp)
   return stop('This review expired or your record changed. Start a new tactic review.');
  const {days,report,answers}=r,goal=item.kind==='goal',success=goal?'met':'avoided',setback=goal?'missed':'happened';
  const outcome=x=>report.held.includes(x)?success:setback;
  const status=x=>answers.get(x)||'unknown';
  const label=x=>when(x)+(x===d?' (today, still open)':'')+' • '+outcome(x)+' • tactic '+status(x);
  const unknown=()=>days.filter(x=>!answers.has(x));
  const head='“'+item.text+'” • your tactic “'+item.works+'”.';
  const refuse='No such clear day in this review. Your selection is unchanged.';
  const counts=type=>{
   const a=days.filter(x=>status(x)===type);
   return type+' • '+a.filter(x=>report.held.includes(x)).length+' of '+a.length+' '+success;
  };
  const summary=()=>[head,counts('used')+', '+counts('skipped')+'. '+unknown().length+' unanswered.',
   'Temporary answers only. These counts cannot tell us what caused an outcome.'].join('\n');
  if(req.after||req.afterMove||req.afterAction)return tacticAfter(r,req,{head,label,status,outcome,success,setback,item,d});
  if(action==='show tactic results')return say(summary()+'\nTry “compare tactic days”, “did I use it after a setback?” or “plan my next attempt”.');
  if(action==='show tactic gaps')return say(['Unanswered • '+(unknown().map(when).join(', ')||'none'),
   'Missing reports • '+(report.missing.map(when).join(', ')||'none'),'Conflicting reports • '+(report.conflicts.map(when).join(', ')||'none')].join('\n'));
  if(action==='plan my next attempt'){
   const exception=days.find(x=>status(x)==='used'&&outcome(x)===setback);
   const positive=days.find(x=>status(x)==='used'&&outcome(x)===success);
   return say([head,exception!=null?'On '+when(exception)+' you tried it and still reported “'+setback+'”. What got in the way?':
    positive!=null?'On '+when(positive)+' you tried it and reported “'+success+'”. What cue could you repeat?':
    'Pick one cue you can notice before the next attempt.',
    'Rehearse “When I notice ___, I will '+item.works+'.” Afterwards note separately whether you tried it and whether '+(goal?'you met the goal.':'the mistake happened.')].join('\n'));
  }
  if(['compare tactic days','next tactic pair','previous tactic pair'].includes(action)){
   const pairs=[];
   for(const used of days.filter(x=>status(x)==='used'))for(const skipped of days.filter(x=>status(x)==='skipped'))
    pairs.push({used,skipped,same:weekday(used)===weekday(skipped)});
   if(!pairs.length)return say('I need one day you used it and one you skipped it. Say “show unanswered days”.');
   pairs.sort((a,b)=>Number(b.same)-Number(a.same)||Math.abs(a.used-a.skipped)-Math.abs(b.used-b.skipped));
   const pos=action==='compare tactic days'?0:action==='next tactic pair'?(r.pair??-1)+1:(r.pair??pairs.length)-1;
   if(!pairs[pos])return say('No pair there. I kept the current example.');
   r.pair=pos;const {used,skipped,same}=pairs[pos];
   return say([head,'Pair '+(pos+1)+' of '+pairs.length+' • '+(same?'same weekday':'different weekdays')+'.',label(used),label(skipped),
    'Same weekdays come first, then closer dates. Days can appear in several pairs. What else differed?'].join('\n'));
  }
  let note='';
  if(req.mark||action==='undo tactic answer'||action==='redo tactic answer'){
   if(req.mark&&r.after?.needsTarget)return say('Which date do you mean? Say “select the preceding day” or “select the follow-up day” first. No answer changed.');
   if(/[?\r\n]/.test(raw))return say('No answer changed. '+label(r.selected)+'.');
   if(req.mark){
    if(status(r.selected)===req.mark)return say('Already marked. '+label(r.selected)+'.');
    r.back.push({date:r.selected,before:status(r.selected),after:req.mark});r.ahead=[];
    if(r.back.length>30)r.back.shift();
   }
   const reverse=action==='undo tactic answer',edit=req.mark?r.back.at(-1):(reverse?r.back:r.ahead).pop();
   if(!edit)return say('No tactic answer to '+(reverse?'undo.':'redo.'));
   if(!req.mark)(reverse?r.ahead:r.back).push(edit);
   const value=reverse?edit.before:edit.after;
   if(value==='unknown')answers.delete(edit.date);else answers.set(edit.date,value);
   r.selected=edit.date;r.pair=undefined;r.gaps=false;note='Temporary only. ';
  }
  if(action==='show unanswered days'||action==='show all tactic days'){
   const gaps=action==='show unanswered days';
   if(gaps&&!unknown().length)return say('All clear days have an answer. Say “show tactic results”.');
   r.gaps=gaps;r.selected=(gaps?unknown():days)[0];
  }
  if(req.pick){
   const selected=days.find(x=>req.pick==='today'?x===d:req.pick==='yesterday'?x===d-1:new Date(x*DAY).toISOString().slice(0,10)===req.pick);
   if(selected==null)return say(refuse);
   r.selected=selected;r.gaps=false;
  }
  const pool=r.gaps?unknown():days;
  if(req.move){
   const i=pool.indexOf(r.selected),j={first:0,last:pool.length-1,current:i,next:i+1,previous:i-1}[req.move];
   if(pool[j]==null)return say(refuse);
   r.selected=pool[j];
  }
  if(r.after)r.after.needsTarget=false;
  return say([head,note+'Day '+(pool.indexOf(r.selected)+1)+' of '+pool.length+' • newest first. '+label(r.selected)+'.',
   req.kind?'Answers are temporary for two minutes. Say “I used it”, “I skipped it” or “next tactic day”.':
   'Try “next tactic day”, “show tactic results” or “close tactic review”.'].join('\n'));
 }
 // Learn literal corrections in this conversation only. A repeated substitution
 // is a reason to offer a comparison, never permission to rewrite other lines.
 let wording=null;
 const wordingCommand=/^(?:show wording history|why this wording|preview (?:matching|goal|habit) wording|exclude line [1-9]\d? from wording|review wording changes|apply reviewed wording|cancel wording preview|undo wording change|redo wording change|forget wording history)$/;
 function wordingDiff(change){
  const a=change.before.split(' '),b=change.after.split(' ');
  let l=0,r=0;
  while(l<a.length&&a[l]===b[l])l++;
  while(r<a.length-l&&r<b.length-l&&a.at(-1-r)===b.at(-1-r))r++;
  const from=a.slice(l,a.length-r),to=b.slice(l,b.length-r);
  if(!from.length||!to.length||Math.max(from.length,to.length)>4||!l&&!r)return null;
  return {from:from.join(' '),to:to.join(' ')};
 }
 function wordingPattern(w){
  const recent=w.past.filter(group=>group.length===1&&!group[0].suggested).map(group=>group[0]);
  const pair=recent.length&&wordingDiff(recent.at(-1));
  if(!pair)return null;
  const ids=new Set(recent.filter(row=>{
   const p=wordingDiff(row);return p&&p.from===pair.from&&p.to===pair.to;
  }).map(r=>r.id));
  return ids.size>=2?{...pair,ids}:null;
 }
 function wordingCurrent(s){
  const age=wording?now()-wording.at:NaN;
  return age>=0&&age<WAIT&&!s.paused&&new Set(s.items.map(i=>i.id)).size===s.items.length&&wording.snapshot===JSON.stringify(s.items);
 }
 function renameLine(s,i,v,raw){
  if(s.paused||/[?？\r\n]/.test(raw)||!fit(v))return say('I left the saved wording unchanged.');
  if(s.items.some(row=>row!==i&&row.text.toLowerCase()===v.toLowerCase()))return say('That wording is already saved. Nothing changed.');
  const old=i.text;
  if(old===v)return say('That wording is already saved. Nothing changed.');
  const w=wordingCurrent(s)?wording:{at:now(),past:[]};
  i.text=v;
  if(!save(s))return failed();
  point(i);undo=null;
  const track=['goal','habit'].includes(i.kind);
  wording=track?{at:w.at,past:[...w.past,[{id:i.id,before:old,after:v}]].slice(-10),future:[],snapshot:JSON.stringify(s.items)}:null;
  const hint=wording&&wordingPattern(wording)?' I noticed that wording change on separate lines. Say “preview matching wording” to check other goals and habits.':'';
  return say('Changed “'+old+'” to “'+v+'”.'+hint);
 }
 function wordingTurn(s,q,raw){
  if(q==='forget wording history'&&!/[?？]/.test(raw)){wording=null;return say('Cleared the temporary wording history. Your saved lines are unchanged.');}
  if(!wordingCurrent(s)){wording=null;return say('No current wording history. Check your saved lines again.');}
  const w=wording,question=/[?？]/.test(raw);
  const describe=g=>g.map(r=>(s.items.findIndex(i=>i.id===r.id)+1)+'. “'+r.before+'” → “'+r.after+'”').join('\n');
  const preview=g=>say('Wording preview only\n'+describe(g)+'\nOnly these titles would change. Reports, reminders and focus stay attached. Say “apply reviewed wording” or “cancel wording preview”.');
  if(q==='show wording history')return say((w.past.map(describe).join('\n')||'No changes left to undo.')+'\n'+w.future.length+' changes available to redo. History lasts two minutes from the first edit.');
  if(q==='why this wording'||q.startsWith('preview ')){
   const p=wordingPattern(w);
   if(!p)return say('I need the same wording correction on two different saved goals or habits. Nothing changed.');
   const reason='You changed “'+p.from+'” to “'+p.to+'” on '+p.ids.size+' separate lines. I only compare whole words with matching capitalization.';
   if(q==='why this wording')return say(reason);
   w.draft=null;
   const rows=[];
   for(const i of s.items){
    if(!['goal','habit'].includes(i.kind)||p.ids.has(i.id)||!(q.includes('matching')||q.includes(i.kind)))continue;
    const parts=i.text.split(' '),n=p.from.split(' ').length;
    const positions=parts.map((_,k)=>k).filter(k=>parts.slice(k,k+n).join(' ')===p.from);
    if(positions.length!==1)continue;
    parts.splice(positions[0],n,p.to);
    const after=parts.join(' ');
    if(fit(after))rows.push({id:i.id,before:i.text,after,suggested:true});
   }
   if(!rows.length)return say(reason+' No other unambiguous lines in this scope.');
   w.draft=rows;
   return preview(rows);
  }
  if(q==='cancel wording preview'&&!question){w.draft=null;return say('Preview closed. No saved lines changed.');}
  const reverse=q==='undo wording change',redo=q==='redo wording change';
  const group=reverse?w.past.at(-1):redo?w.future.at(-1):w.draft;
  if(!group)return say('No matching edit or preview. Nothing changed.');
  if(q==='review wording changes'||question)return reverse||redo?
    say('This would '+(reverse?'undo':'redo')+' the following change.\n'+describe(group)+'\nNothing changed.'):preview(group);
  if(q.startsWith('exclude ')){
   const id=s.items[+q.match(/\d+/)[0]-1]?.id;
   if(!group.some(r=>r.id===id))return say('Choose a line from the preview. Nothing changed.');
   w.draft=group.filter(r=>r.id!==id);
   if(!w.draft.length){w.draft=null;return say('No lines remain in the preview. Nothing changed.');}
   return preview(w.draft);
  }
  if(!reverse&&!redo&&q!=='apply reviewed wording')return say('No changes made.');
  const items=s.items.map(i=>{
   const r=group.find(row=>row.id===i.id);
   return r?{...i,text:reverse?r.before:r.after}:i;
  });
  if(new Set(items.map(i=>i.text.toLowerCase())).size!==items.length)return say('That would duplicate a saved line. Nothing changed.');
  s.items=items;
  if(!save(s))return failed();
  if(reverse)w.future.push(w.past.pop());
  else{if(redo)w.future.pop();else w.future=[];w.past=[...w.past,group].slice(-10);}
  w.snapshot=JSON.stringify(items);w.draft=null;last=undo=shown=null;
  return say((reverse?'Undid':redo?'Redid':'Applied')+' wording for '+group.length+' saved line'+(group.length===1?'':'s')+'. '+(reverse?'Say “redo wording change” to restore.':'Say “undo wording change” to revert.'));
 }
 function wipe(){
  wording=null;
  tactic=null;
  pausedReflection=null;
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
 // An explicit calendar review. Never infer an avoidance from silence, or
 // describe two same-day reports as an ordered sequence.
 function clusterRequest(raw){
  const direct=clusterIntent(raw);
  if(direct||!last?.clusters||count-last.clusters.turn>1||typeof raw!=='string')return direct;
  // The microphone transcriber has no account context. Resolve abbreviated
  // follow-ups here, while the private review still owns the conversation.
  const spoken=root.AureumSaturnVoice?.spokenCoach?.(raw,command=>!!clusterIntent(command));
  return spoken?clusterIntent(spoken):null;
 }
 function clusterIntent(raw){
  const q=clean(raw).toLowerCase().replace(/？$/,'').replace(/^(?:can|could) you /,'');
  const start=/^(?:when (?:did|do) (?:my )?mistakes (?:pile up|cluster|happen together)|(?:show|review|find)(?: me)? (?:my )?(?:days with (?:multiple|several) mistakes|mistake clusters)|when did i make (?:multiple|several) mistakes)(?: (?:in |over )?(?:the )?last (7|14|28) days)?$/.exec(q);
  if(start)return {start:true,width:Number(start[1]||28)};
  if(!last?.clusters||count-last.clusters.turn>1)return null;
  const compare=/^(?:am i improving|are (?:my )?(?:mistakes happening together|clusters happening) less often|compare (?:the )?(?:cluster rates|last (7|14|28) days (?:with|against) (?:the )?(?:previous|prior) (?:period|\1 days))|how (?:has|did) (?:the |my )?pattern change)$/.exec(q);
  if(compare)return {trend:'summary',span:Number(compare[1])||last.clusters.trend||Math.max(7,last.clusters.width/2)};
  if(last.clusters.trend){
   if(/^(?:use|compare) (?:only |just )?(?:the )?(?:selected|current) cluster(?: mistakes)?$/.test(q))return {trend:'summary',subset:true};
   if(/^(?:use|compare) all (?:my )?(?:saved |tracked )?mistakes$/.test(q))return {trend:'summary',subset:false};
   const inspect=/^(?:show|review|explain) (?:weekday )?match (?:number )?(\d{1,2})$/.exec(q);
   if(inspect)return {trend:'inspect',match:+inspect[1]};
   const filters={
    dates:/^(?:list|show) (?:the )?(?:matched dates|weekday matches)$/,
    excluded:/^(?:which dates were excluded|show (?:the )?(?:excluded matches|unmatched dates))$/,
    roster:/^(?:what did you compare|which mistakes did you (?:include|compare)|show comparison rules)$/,
    items:/^(?:which mistakes (?:changed|improved|got worse)|break it down by mistake)$/,
    better:/^(?:which days improved|show (?:the )?improvements)$/,
    worse:/^(?:which days got worse|show (?:the )?setbacks)$/,
    persistent:/^(?:show repeated clusters|which days had clusters both times)$/,
    goals:/^(?:compare (?:my )?goals too|how did my goals change)$/,
    sensitivity:/^(?:is that (?:just )?one day|how sensitive is that|does one day change that)$/,
    plan:/^(?:what should i practise next|suggest a practice step)$/,
    close:/^(?:back to (?:the )?clusters|close (?:the )?comparison)$/
   };
   for(const [trend,re] of Object.entries(filters))if(re.test(q))return {trend};
  }
  const pair=/^(?:show|explain|review) (?:the )?(?:dates for )?(?:repeated |cluster )pair ([1-5])$/.exec(q);
  if(pair)return {view:'common',pair:+pair[1]};
  const select=/^(?:show|review|open) (?:cluster|day) (?:number )?(\d{1,2}|one|two|three|four|five)$/.exec(q);
  if(select)return {select:Number(select[1])||['','one','two','three','four','five'].indexOf(select[1])};
  const window=/^(?:use|try|what about|show)(?: the)? last (7|14|28) days$/.exec(q);
  if(window)return {width:+window[1]};
  const options={
   list:/^(?:list|show|repeat) (?:the )?(?:cluster dates|clusters)$/,
   older:/^(?:older|previous) cluster$/,newer:/^(?:newer|next) cluster$/,
   worst:/^(?:which day had the most mistakes|show (?:the )?largest cluster)$/,
   common:/^(?:which (?:mistakes|pair) (?:repeated|came up most|showed up together)|show repeated pairs)$/,
   goals:/^(?:how did (?:my )?goals go|which goals did i miss|show (?:my )?goals) (?:that day|on that day)$/,
   after:/^(?:what happened (?:the )?next day|did i recover the next day)$/,
   before:/^(?:what happened (?:the )?day before|what came before that)$/,
   gaps:/^(?:what (?:is|was) missing|show (?:the )?(?:gaps|excluded days))$/,
   practice:/^(?:help me avoid (?:that|a repeat)|how (?:do|can) i avoid (?:that|a repeat)|what can i practise)$/,
   stop:/^(?:close|end|stop) (?:the )?cluster review$/
  };
  for(const [view,re] of Object.entries(options))if(re.test(q))return {view};
  return null;
 }
 // Compare the same weekdays and the same saved lines on both sides.
 // A missing report can otherwise turn a two-mistake day into an apparent improvement.
 function clusterTrend(items,today,span,req,subset){
  const start=today-2*span;
  const tracked=subset||items.filter(i=>i.kind==='mistake');
  const roster=tracked.filter(i=>Number.isInteger(i.at)&&i.at<=start);
  const label=i=>'“'+i.text+'”';
  const head=(subset?'Selected cluster only • ':'')+when(start)+'–'+when(start+span-1)+' vs '+when(start+span)+'–'+when(today-1)+' • '+roster.length+' mistakes tracked throughout.';
  if(req.trend==='roster')return say(head+'\n'+(roster.map(label).join(', ')||'None')+'. '+(tracked.length-roster.length)+
   ' excluded because they lack a full tracking window. I match weekdays and require clear reports for every included mistake on both dates. A cluster needs at least two slips.');
  if(roster.length<2)return say(head+' I need two mistakes saved by '+when(start)+'. '+(span>7?'Try “compare last 7 days with previous 7 days”.':'Keep separate daily reports for both.'));
  const evidence=new Map(items.map(i=>[i,reviewDays(i,today-1,2*span)]));
  const status=(i,d)=>{
   const e=evidence.get(i);
   return e.held.includes(d)?0:e.slips.includes(d)?1:e.conflicts.includes(d)?'conflicting':'missing';
  };
  const read=d=>{
   const slips=[],gaps=[];
   for(const i of roster){
    const value=status(i,d);
    if(value===1)slips.push(i);
    else if(value!==0)gaps.push(label(i)+' '+value);
   }
   return {d,slips,gaps,cluster:slips.length>=2};
  };
  const pairs=Array.from({length:span},(_,j)=>{
   const a=read(start+j),b=read(start+j+span);
   return {a,b,n:j+1,ok:!a.gaps.length&&!b.gaps.length,delta:Number(b.cluster)-Number(a.cluster)};
  });
  const matched=pairs.filter(p=>p.ok),missing=pairs.filter(p=>!p.ok);
  const coverage=matched.length+' of '+span+' weekday matches have complete reports.';
  const dates=p=>'Match '+p.n+' • '+when(p.a.d)+' → '+when(p.b.d);
  const count=p=>dates(p)+' • '+p.a.slips.length+' → '+p.b.slips.length+' slips';
  if(req.trend==='inspect'){
   const p=pairs[req.match-1];
   if(!p)return say('Choose a match from 1 to '+span+'.');
   const describe=x=>when(x.d)+' • reported slips '+(x.slips.map(label).join(', ')||'none')+(x.gaps.length?' • '+x.gaps.join(', '):'');
   return say(dates(p)+(p.ok?' • included':' • excluded')+'\n'+describe(p.a)+'\n'+describe(p.b));
  }
  if(req.trend==='excluded')return say(coverage+'\n'+(missing.map(p=>dates(p)+' • '+(p.a.gaps.length+p.b.gaps.length)+' missing or conflicting reports').join('\n')||'No matches excluded.')+
   (missing.length?' Say “explain match '+missing[0].n+'” for details.':''));
  if(!matched.length)return say(head+'\n'+coverage+' I can’t judge a change. Ask “show excluded matches”.');
  const choose={dates:()=>true,better:p=>p.delta<0,worse:p=>p.delta>0,persistent:p=>p.a.cluster&&p.b.cluster};
  if(choose[req.trend]){
   const selected=matched.filter(choose[req.trend]);
   return say(coverage+' Changes here mean crossing the two-slip threshold.\n'+(selected.map(count).join('\n')||'No matches in that group.'));
  }
  const totals=i=>{
   const valid=matched.filter(p=>[p.a,p.b].every(x=>Number.isInteger(status(i,x.d))));
   const sum=side=>valid.reduce((n,p)=>n+status(i,p[side].d),0);
   return {i,n:valid.length,a:sum('a'),b:sum('b')};
  };
  if(req.trend==='items'||req.trend==='goals'){
   const goals=req.trend==='goals',lines=goals?items.filter(i=>i.kind==='goal'):roster;
   return say((goals?'Missed goals':'Reported slips')+' on matched dates with clear reports for each line\n'+
    (lines.map(totals).map(r=>label(r.i)+' • '+(r.n?r.a+' → '+r.b+' across '+r.n+' pairs':'no clear pairs')).join('\n')||'No saved goals.'));
  }
  if(req.trend==='plan'){
   const candidate=roster.map(totals).filter(r=>r.b>=2).sort((x,y)=>(y.b-y.a)-(x.b-x.a)||y.b-x.b)[0];
   if(!candidate)return say('No single mistake repeated on two recent matched dates. Keep reporting both slips and avoidances before picking a pattern.');
   return say(label(candidate.i)+' • '+candidate.a+' → '+candidate.b+' slips across '+candidate.n+' pairs. '+
    (candidate.i.works?'Practise your saved tactic “'+candidate.i.works+'”.':'Pick a cue just before this mistake and rehearse one alternative.')+
    ' Record what happened next time. No reminder or report was saved.');
  }
  const a=matched.filter(p=>p.a.cluster).length,b=matched.filter(p=>p.b.cluster).length;
  if(req.trend==='sensitivity'){
   if(matched.length<2)return say('There is only one matched pair. Removing it leaves no comparison.');
   const fragile=matched.filter(p=>Math.sign(b-a-p.delta)!==Math.sign(b-a));
   return say(fragile.length?'The direction or tie changes if you leave out any one of these matches individually.\n'+fragile.map(count).join('\n'):
    'Leaving out any one matched pair keeps the same direction or tie. That doesn’t establish a cause.');
  }
  return say(head+'\n'+coverage+' Cluster days went from '+a+' to '+b+' over those matches. '+
   (matched.length<3?'Too few matches to judge a pattern.':a===b?'The counts are equal.':b<a?'Fewer on the matched days.':'More on the matched days.')+
   ' This describes logged days only. Try “show matched dates”, “which mistakes changed?” or “does one day change that?”');
 }
 function clusterReview(s,req){
  const t=now(),today=day(),prior=last?.clusters;
  const stop=text=>{last=null;return say(text);};
  if(req.view==='stop')return stop('Closed the review. No reports changed.');
  if(s.paused||isPaused())return stop('Coaching memory is paused. I won’t read your reports.');
  const items=s.items.filter(i=>['mistake','goal'].includes(i.kind)),mistakes=items.filter(i=>i.kind==='mistake');
  const stamp=JSON.stringify(items.map(basisStamp));
  if(!req.start&&(!prior||t<prior.at||t-prior.at>=RECENT||prior.day!==today||prior.stamp!==stamp))
   return stop('That review expired or your reports changed. Ask “when did my mistakes pile up?” again.');
  if(mistakes.length<2)return stop('I need two separately saved mistakes to check for same-day reports.');
  const width=req.width||prior.width,start=today-width;
  const states=new Map(items.map(i=>[i,reviewDays(i,today-1,width+1)]));
  const state=(i,d)=>{
   if(d>=today)return 'still open';
   const r=states.get(i);
   return r.slips.includes(d)?'slip':r.held.includes(d)?'avoided':r.conflicts.includes(d)?'conflict':r.missing.includes(d)?'missing':'before saving';
  };
  const days=[];
  for(let d=today-1;d>=start;d--){
   const active=mistakes.filter(i=>state(i,d)!=='before saving');
   if(active.length<2)continue;
   days.push({d,slips:active.filter(i=>state(i,d)==='slip'),gaps:active.filter(i=>state(i,d)==='missing'),conflicts:active.filter(i=>state(i,d)==='conflict')});
  }
  const rows=days.filter(r=>r.slips.length>=2);
  const header='Last '+width+' completed days • '+rows.length+' days with at least two reported mistakes. '+days.length+' days had two or more saved mistakes to check.';
  const save=(index,trend,subset)=>{last={at:req.start?t:prior.at,clusters:{index,trend,subset,stamp,day:today,width,turn:count,at:req.start?t:prior.at}};};
  let index=req.width?0:prior.index;
  if(req.trend&&req.trend!=='close'){
   const span=req.span||prior.trend;
   const subset=req.subset??prior.subset;
   if(subset&&!rows[index]){
    save(index,span,false);
    return say('No selected cluster in this window. The comparison still covers all eligible mistakes.');
   }
   save(index,span,subset);
   return clusterTrend(items,today,span,req,subset?rows[index].slips:null);
  }
  if(req.view==='gaps'){
   const missing=days.filter(r=>r.gaps.length),mixed=days.filter(r=>r.conflicts.length);
   const dates=arr=>arr.map(r=>when(r.d)).join(', ')||'none';
   save(index);
   return say(header+'\nMissing reports on '+dates(missing)+'. Conflicting reports on '+dates(mixed)+'. '+(width-days.length)+' days had fewer than two saved mistakes. Gaps never count as avoided. Two clear slips still count even if another report is missing.');
  }
  if(!rows.length){save(0);return say(header+' Missing reports don’t establish a clean day. Ask “show gaps” or widen the review to the last 28 days.');}
  if(req.select!=null)index=req.select-1;
  if(req.view==='older')index++;
  if(req.view==='newer')index--;
  if(req.view==='worst')index=rows.reduce((best,r,j)=>r.slips.length>rows[best].slips.length?j:best,0);
  if(!rows[index]){save(prior.index);return say('Choose a cluster from 1 to '+rows.length+'. Your selection is unchanged.');}
  save(index);
  const row=rows[index],label=i=>'“'+i.text+'”',title='Cluster '+(index+1)+' • '+when(row.d)+' • '+row.slips.length+' reported mistakes';
  if(req.view==='list')return say(header+'\n'+rows.map((r,j)=>(j+1)+'. '+when(r.d)+' • '+r.slips.length).join('\n'));
  if(req.view==='common'){
   const pairs=[];
   mistakes.forEach((a,j)=>mistakes.slice(j+1).forEach(b=>{
    const together=rows.filter(r=>r.slips.includes(a)&&r.slips.includes(b));
    if(together.length>=2)pairs.push({a,b,together});
   }));
   pairs.sort((a,b)=>b.together.length-a.together.length);
   if(req.pair){
    const p=pairs[req.pair-1];
    if(!p)return say('That repeated pair isn’t on the list. Ask “show repeated pairs” for the available choices.');
    const joint=days.filter(r=>[p.a,p.b].every(i=>['slip','avoided'].includes(state(i,r.d))));
    const neither=joint.filter(r=>!r.slips.includes(p.a)&&!r.slips.includes(p.b));
    return say(label(p.a)+' + '+label(p.b)+' • both reported on '+p.together.length+' of '+joint.length+' days with two clear outcomes. Both avoided on '+neither.length+
     ', just one mistake on '+(joint.length-neither.length-p.together.length)+'.\n'+p.together.map(r=>'Cluster '+(rows.indexOf(r)+1)+' • '+when(r.d)).join('\n'));
   }
   return say(!pairs.length?'No pair was reported together on two different days in this window.':
    'Repeated pairs by reported days, up to five. This doesn’t establish order or cause. Say “show repeated pair 1” for dates.\n'+pairs.slice(0,5).map((p,i)=>(i+1)+'. '+label(p.a)+' + '+label(p.b)+' • '+p.together.length+' days, latest '+when(p.together[0].d)).join('\n'));
  }
  if(req.view==='goals'){
   const goals=items.filter(i=>i.kind==='goal'&&state(i,row.d)!=='before saving');
   return say(title+'\n'+(goals.map(i=>label(i)+' • '+({slip:'missed',avoided:'met'}[state(i,row.d)]||state(i,row.d))).join('\n')||'No saved goal covered that date.'));
  }
  if(['after','before'].includes(req.view)){
   const d=row.d+(req.view==='after'?1:-1);
   return say(title+'\n'+when(d)+(d===today?' is still open. I’ll leave it out of the comparison.':' • same mistakes only\n'+row.slips.map(i=>label(i)+' • '+state(i,d)).join('\n')));
  }
  if(req.view==='practice'){
   const pick=row.slips.slice().sort((a,b)=>Number(!!b.works)-Number(!!a.works)||rows.filter(r=>r.slips.includes(b)).length-rows.filter(r=>r.slips.includes(a)).length)[0];
   return say(title+'\nPick one moment to rehearse for '+label(pick)+'. '+(pick.works?'Try your saved tactic “'+pick.works+'”.':'Name the first cue you noticed and one thing you could do differently.')+' No reminder or report was saved.');
  }
  return say(header+'\n'+title+(req.view==='worst'?' (most reported, latest if tied)':'')+'\n'+row.slips.map(label).join(', ')+
   '. Same date only, no order inferred. Try “am I improving?”, “list clusters”, “show repeated pairs”, “which goals did I miss that day?” or “what happened the next day?”');
 }
 function turn(raw,ctx={}){
  const recent=justSaved;justSaved=null;
  const text=clean(raw),q=text.toLowerCase();
  const draft=drillDraftRequest(text,count);
  if(draft)return repeatDrill(turnRecord(),{...draft,invalid:/[\r\n]/.test(raw)});
  if(!q||q.length>240)return null;
  const s=turnRecord();let m;
  const clusters=clusterRequest(raw);
  if(clusters){pending=null;return clusterReview(s,clusters);}
  if(wordingRequest(raw)){pending=null;return wordingTurn(s,q.replace(/？$/,''),raw);}
  const reportEdit=editReport(raw,q,s);
  if(reportEdit)return reportEdit;
  const trial=tacticReview(s,q,raw);
  if(trial)return trial;
  const twoDay=twoDayRequest(q);
  if(twoDay)return twoDayReview(s,twoDay);
  const pace=paceRequest(q);
  if(pace)return paceReview(s,pace);
  const history=weeklyHistoryRequest(q);
  if(history)return weeklyHistory(s,history);
  const practice=practiceStep(s,q);
  if(practice)return practice;
  if(q==='which dates did you count'&&last?.weekdayReview){
   const detail=weekdayReview(s,q);
   if(detail)return detail;
  }
  const proof=explainBasis(s,q);
  if(proof)return proof;
  const bare=v=>v.replace(/^to /i,'');
  const resultFix=reportResult(q);
  const correction=!resultFix&&!REPORT_DATE.test(q)&&GOAL_FIX.exec(text);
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
   const prior=i.text,result=renameLine(s,i,title,raw);
   if(prior!==title&&i.text===title&&wordingCurrent(s))rememberSave(i);
   return result;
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
   return renameLine(s,i,v,raw);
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
  const baseline=baselineReview(s,cmd);if(baseline)return baseline;
  const debrief=personalDebrief(s,cmd);if(debrief)return debrief;
  const priorities=weeklyPriorities(s,cmd);if(priorities)return priorities;
  const weekly=weeklyProgress(s,cmd);if(weekly)return weekly;
  const overview=weekdayOverview(s,cmd);if(overview)return overview;
  const byWeekday=weekdayReview(s,cmd);if(byWeekday)return byWeekday;
  const mistakeComparison=mistakePair(s,cmd);if(mistakeComparison)return mistakeComparison;
  const paired=pairedReview(s,cmd);if(paired)return paired;
  const recovery=slipRecovery(s,cmd);if(recovery)return recovery;
  const related=goalMistakes(s,cmd);if(related)return related;
  const review=goalReview(s,cmd);if(review)return review;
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
   const refs=[];
   const rows=s.items.map((i,n)=>{
    if(!matchesKind(i,kind))return null;
    refs.push({n:n+1,stamp:basisStamp(i)});
    return line(s,i,n+1);
   }).filter(Boolean).join('\n');
   rememberBasis('list',refs);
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
   pausedReflection=null;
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
  const dateFix=REPORT_DATE.exec(q);
  if(undo?.what==='reportEdit'&&!/^undo(?: that| it)?$/.test(q)&&!ACK.test(q))undo=null;
  if(undo?.before&&(resultFix||dateFix||RETRACT.test(q)||/^undo(?: that| it)?$/.test(q))){
   const i=s.items.find(x=>x.id===undo.id);
   if(!i||s.paused||now()<undo.at||now()-undo.at>=WAIT||JSON.stringify(i)!==undo.snapshot){
    undo=null;return say('I can’t confirm the last report is still current. Nothing changed.');
   }
   if(/[?\r\n]/.test(raw))return say('Nothing changed. Tell me the correction directly.');
   if(resultFix){
    const {held,topic,date,invalid}=resultFix;
    const topics=tagsOf(i.text.toLowerCase());
    if(invalid||topic&&(topics.length!==1||topics[0]!==topic))
     return say('That doesn’t match the last report. Nothing changed. Please name the outcome and day again.');
    const target=date?day()-Number(date==='yesterday'):undo.date;
    if(target===undo.date&&held===(undo.what==='kept'))
     return say('That’s already recorded as '+(held?'held':'a slip')+' on '+when(target)+'. Nothing changed.');
    return log(s,i,held,target,undo);
   }
   if(q.endsWith(' count today')&&undo.date!==day())return say('The last report wasn’t for today. Nothing changed.');
   if(dateFix){
    const target=day()-Number(dateFix[1]==='yesterday');
    if(target===undo.date||dateFix[1]===dateFix[2]||dateFix[2]&&undo.date!==day()-Number(dateFix[2]==='yesterday'))
     return say('That does not change the last report to a different day. Nothing changed.');
    return log(s,i,undo.what==='kept',target,undo);
   }
   Object.assign(i,undo.before);
   if(!save(s))return failed();
   const date=undo.date;undo=null;
   return say('Undid the report for “'+i.text+'” on '+when(date)+'.');
  }
  if(/^undo(?: that| it)?$/.test(q)&&undo&&now()-undo.at<WAIT){
   const i=s.items.find(x=>x.id===undo.id);undo=null;
   if(!i)return null;
   s.items=s.items.filter(x=>x!==i);
   return save(s)?say('Dropped “'+i.text+'”.'):failed();
  }
  if(resultFix||RETRACT.test(q))return null;
  if(m=/^(?:change|correct|edit|update|rename) (?:number |line |memory )?(\d+) (?:to|as)[: ]+(.+)$/i.exec(text)){
   const i=s.items[m[1]-1];if(!i)return null;
   const v=m[2].trim();if(!fit(v))return say('Keep it to one line of up to 160 characters.');
   return renameLine(s,i,v,raw);
  }
  if(m=/^(?:change|correct|edit|update) (?:my|the) (goal|habit|mistake) to[: ]+(.+)$/i.exec(text)){
   const rows=ofKind(s,m[1].toLowerCase()),r=referred(s),i=r&&rows.includes(r)?r:rows.length===1?rows[0]:null,v=m[2].trim();
   if(!i)return rows.length?say('More than one line fits. Say which number, like “change number 1 to …”:\n'+listing(s)):null;
   if(!fit(v))return say('Keep it to one line of up to 160 characters.');
   return renameLine(s,i,v,raw);
  }
  if(/^(?:that'?s|that is|this is|you'?re|you are) (?:wrong|not true|not right|incorrect|not me)$/.test(q)){
   const i=referred(s);if(!i)return null;
   return say('Then I should not rely on “'+i.text+'”. Say “forget that” to delete it, or “it’s actually …” to correct it.');
  }
  if(m=AMEND.exec(text)){
   const i=referred(s),bare=!/ /.test(m[1]);
   if(!i||s.paused||bare&&!(undo&&count-undo.n<=1))return null;
   const old=i.text,v=amend(old,m[1]);if(!v||!fit(v))return null;
   return renameLine(s,i,v,raw);
  }
  if(m=/^(?:no[,.]? )?(?:that'?s (?:wrong|not right|not true)[,.]? )?(?:i (?:trade|do|mean|meant|said) |it'?s |it is )?(.+?),? not (.+)$/i.exec(text)){
   const i=referred(s);
   if(i&&!s.paused&&/^(?:no\b|that'?s )/.test(q)){
    const old=i.text,at=old.toLowerCase().indexOf(m[2].toLowerCase());
    if(at>=0){const v=old.slice(0,at)+m[1]+old.slice(at+m[2].length);if(!fit(v))return null;return renameLine(s,i,v,raw);}
   }
  }
  if(m=/^(?:no,? )?(?:it'?s actually|actually it'?s|it should (?:say|be)|what i meant was)[,:]? (.+)$/i.exec(text)){
   const i=referred(s);if(!i||!fit(m[1]))return null;
   return renameLine(s,i,m[1],raw);
  }
  // "delete number 1" alone is the notes' own command
  if(!/^(?:delete|remove|drop|erase) number \d+$/.test(cmd)){
   if(m=forgetRequest.exec(cmd)||takeOffList.exec(cmd)){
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
  // A topic match alone says nothing about who did it, or whether it happened.
  // Keep future goals available to the goal reader below without counting them.
  const report=!/[?]/.test(raw)&&!JOKE.test(q)&&
   !/\b(?:if|unless|whether|suppose|imagine|might|would|could|should|will|tomorrow|maybe|perhaps|almost|nearly|hypothetically|going to|about to|plan(?:ning|ned)? to|intend(?:ed)? to|want(?:ed)? to|hope(?:d)? to|he|she|they|someone|somebody|my (?:friend|brother|sister|mate|colleague|partner))\b/.test(q);
  // Accept a single explicit calendar day. Never silently roll an older or
  // mixed-day story into the current coaching record.
  const yesterday=/\byesterday\b/.test(q);
  const mixedDate=/\b(?:last (?:night|week|month|year|session)|(?:days?|weeks?|months?|hours?) ago|(?:on |last )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday))\b/.test(q);
  const unsupportedDate=mixedDate||yesterday&&(!/^(?:yesterday,? )| yesterday$/.test(q)||/\b(?:today|now|this (?:time|session)|before yesterday)\b/.test(q));
  const canLog=report&&!unsupportedDate&&!/\b(?:but|except|instead|although|and (?:then )?i)\b/.test(q);
  const reportDay=day()-Number(yesterday);
  const reportText=yesterday?q.replace(/^yesterday,? /,'today ').replace(/ yesterday$/,' today'):q;
  // Recognize a single concrete trade-time detail, never an arbitrary second clause.
  const breachText=reportText.replace(/,? (?:i )?took (?:one|a trade) at (?:0?[1-9]|1[0-2])(?::[0-5]\d)? ?(?:am|pm)$/,'');
  if(canLog&&/^(?:today )?(?:i )?(?:just )?(?:(?:broke|failed|missed|blew|slipped on) (?:it|that|my (?:goal|rule|plan|habit)s?)|(?:didn'?t|did not) (?:stick to|keep to|follow|hold to) (?:it|that|my (?:goal|rule|plan)s?))(?: today| again| again today| this session| this time)?$/.test(breachText)){
   const goals=ofKind(s,'goal'),r=referred(s),rows=r?[r]:goals.length===1?goals:s.items.length===1?s.items:[];
   if(rows.length===1)return log(s,rows[0],false,reportDay);
   return s.items.length?say('Which one was it? Say “coach me on …”, then tell me again.\n'+listing(s)):null;
  }
  if(canLog&&(m=/^(?:today )?(?:i )?(?:just )?(?:did(?:n'?t| not) (?:do (?:it|that)|(chase|revenge trade|overtrade|move (?:my|the) stop|rush)(?: (?:a|any) trades?)?)|(?:stuck to|kept|followed|held to) (?:it|my (?:goal|plan|rule)s?)|managed (?:it|to wait)|waited for (?:it|(confirmation)))(?: today| this time| this session)?$/.exec(reportText))){
   const rows=m[1]||m[2]?best(s,m[1]||m[2]):referred(s)?[referred(s)]:s.items.length===1?s.items:[];
   if(rows.length===1)return log(s,rows[0],true,reportDay);
   return s.items.length?say('Which one did you hold to? Say “coach me on …”, then tell me again.\n'+listing(s)):null;
  }
  const again=/^(?:today )?(?:i )?(?:(?:just )?did (?:it|that) again|made (?:the )?same mistake(?: again)?)(?: today)?$|^same mistake(?: again)?(?: today)?$/.test(reportText);
  const did=canLog&&/^(?:today )?i(?:'ve| have)? (?:just )?(?!(?:want|need|will|might|should|can|would|am|keep|always|usually|often|tend)\b)(.+?)(?: again)?(?: today| just now)?$/.exec(reportText);
  if(canLog&&again){
   const rows=referred(s)?[referred(s)]:s.items.filter(i=>i.kind!=='goal');
   if(rows.length===1)return log(s,rows[0],false,reportDay);
   return s.items.length?say('Which one? Name it, like “I chased again”.\n'+listing(s)):say('I have nothing of yours to count it against. Tell me what happened, like “I keep moving my stop”.');
  }
  // moving a stop to lock in profit is not the mistake of moving it away
  if(did&&/\b(?:again|today|just)\b/.test(reportText)&&tagsOf(did[1]).length&&!/\b(?:break ?even|in(?:to)? profit|lock|trail)/.test(did[1])){
   const held=/^(?:never|avoided|resisted|managed not|waited for (?:the )?confirmation|was patient|stayed patient|followed my plan|stuck to my plan|journal(?:ed|led)|kept my journal|respected my trade limit|did(?:n'?t| not) (?:chase|rush|overtrade|revenge trade|move (?:my|the) stop|jump in|add to my losers))\b/.test(did[1]);
   const slip=/^(?:chased|jumped in|rushed|over[- ]?traded|revenge[- ]?traded|moved (?:my|the) stop|widened (?:my|the) stop|took too many trades|(?:closed|exited|cut|took) .*?(?:early|short)|added to (?:my )?los\w*|averaged down|oversized|risked too|traded (?:without|during|the news|after a loss)|broke|ignored|skipped|missed|forgot|failed to|did(?:n'?t| not) (?:wait|follow|stick|keep|journal|use|set))\b/.test(did[1]);
   if(!held&&!slip||/\b(?:but|except|instead|although)\b/.test(did[1]))return null;
   const t=tagsOf(did[1]),rows=best(s,did[1]).filter(i=>tagsOf(i.text).some(x=>t.includes(x)));
   if(rows.length===1)return log(s,rows[0],held,reportDay);
   if(rows.length>1)return say('That fits more than one line:\n'+listing(s));
   if(!yesterday&&!held&&/\bagain\b/.test(reportText)){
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
  if(/^(?:(?:what|which) (?:of my |my )?mistakes? (?:happen together|occur together|go together|do i (?:make|repeat) together|overlap)|(?:show|review) (?:me )?my overlapping mistakes)(?: lately| in the last (?:14|fourteen) days)?$/.test(q))return sharedMistakes(s);
  if(m=/^(?:how am i doing (?:with|on)|am i (?:getting better|improving) (?:at|with|on)|(?:show me )?my progress (?:on|with)) (?:my )?(.+?)(?: this week| lately)?$/.exec(q)){
   const detail=mistakeProgress(s,m[1]);if(detail)return detail;
  }
  if(/^(?:what patterns? (?:do you see|have you noticed) in my (?:trading )?mistakes|(?:which|what) mistakes? (?:keeps? coming back|keeps? happening|did i repeat|have i repeated)|(?:show|review|summari[sz]e) (?:me )?my mistake patterns?)(?: this week| lately| in the last (?:7|seven) days)?$/.test(q))return patterns(s);
  if(/^(?:coach me|what should i (?:work on|focus on|improve|practi[cs]e)(?: today| now| next| this week)?|give me (?:some )?coaching|how can you help me(?: today| now| right now)?)$/.test(q))return advice(s,ctx);
  if(m=/^(?:coach me on|help me (?:with|stop)|how (?:do|can) i stop) (.+)$/.exec(q)){
   const r=advice(s,ctx,m[1]);if(r)return r;
   return tagsOf(m[1]).length?say('You have not told me this is something you do, so I will not assume it. If it is, say “I keep '+m[1]+'” and I will ask before keeping it.'):null;
  }
  if(q==='how am i doing this week'||/^(?:how am i doing (?:with|on) (?:my )?(?:goals?|habits?|mistakes?)|am i (?:getting better|improving)(?: at (?:it|that|this))?|my progress|how are my goals going)(?: this week)?$/.test(q)){
   if(!s.items.length)return other?null:say('I have no goal or mistake of yours to measure yet.');
   const d=day(),rows=s.items.map(i=>{
    const current=reviewDays(i,d,7),previous=reviewDays(i,d-7,7);
    const pair=field=>current[field].length+' against '+previous[field].length;
    const goal=i.kind==='goal',conflicts=current.conflicts.length+previous.conflicts.length;
    const summary=goal?'held '+pair('held')+(i.days.length?', broken '+pair('slips'):''):
     'happened '+pair('slips')+(i.kept.length?', held '+pair('held'):'');
    return '“'+i.text+'” • '+summary+(conflicts?' • conflicting days excluded — '+conflicts:'');
   });
   return say('Days you logged, last 7 against the 7 before:\n'+rows.join('\n')+'\nThis counts only what you told me. A quiet week is not proof of a change.');
  }
  return null;
 }
 // one message a day at most, and only when something kept fits what is happening; '' otherwise
 function suggest(ctx={}){
  if(pending)return '';
  const s=load(),d=day();
  if(s.paused||s.quiet||d-s.told<s.every)return '';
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
  const candidates=[];
  for(const i of rows){
   if(Number.isInteger(i.at)&&i.at>d)continue;
   const t=tagsOf(i.text),mk=marketOf(i.text.toLowerCase());
   if(mk&&market&&mk!==market)continue;
   const immediate=f.loss&&t.some(x=>['revenge','chase','overtrade','size'].includes(x))?'your last trade closed at a loss a few minutes ago':
    f.bare&&t.includes('stop')?'one of your open trades has no stop':
    f.limit&&f.n>=f.limit&&t.includes('overtrade')?'you are at '+f.n+' of your '+f.limit+' trades today':'';
   if(!immediate&&i.kept.includes(d))continue;
   const weekly=!immediate&&i.kind==='goal'&&Number.isInteger(i.at)&&weeklyDays(i.text);
   if(weekly){
    const pace=paceEvidence(i,d,weekly);
    if(!pace.need||i.days.includes(d)||pace.need>pace.open)continue;
    if(pace.need===pace.open&&pace.eligible&&(!mk||mk===market)&&(f.on&&!f.n||mk&&mk===market)){
     candidates.push({i,pace,priority:1.8,why:'you have '+pace.today.held.length+' of '+weekly+' confirmed this week. '+(pace.open===1?'Today is the last day to reach your target':'You need all '+pace.open+' remaining days, including today')});
     continue;
    }
   }
   const recent=i.kind==='mistake'?reported(i,d).slips.filter(x=>x>d-7).length:0;
   const pattern=!immediate&&!i.days.includes(d)&&(!mk||mk===market)&&(f.on&&!f.n||mk&&mk===market)?
    weekdayEvidence(i,d,weekday(d)):null;
   const sequence=!immediate&&i.kind==='mistake'&&Number.isInteger(i.at)&&!i.days.includes(d)&&
    (!mk||mk===market)&&(f.on&&!f.n||mk&&mk===market)?twoDayEvidence(i,d):null;
   if(sequence?.promote){
    candidates.push({i,sequence,priority:1.75,why:'after '+sequence.a+' → '+sequence.b+
     ', you reported a slip on '+sequence.repeated+' of '+sequence.matches.length+' matching follow-up days in the last 30 completed days. Today may differ'});
    continue;
   }
   if(pattern?.recurs){
    const gaps=pattern.unknown.length;
    candidates.push({i,pattern,priority:1.5,why:'it’s '+pattern.name+' and you logged this on '+pattern.label+
     ' in the previous four weeks'+(gaps?' ('+gaps+' missing or conflicting)':'')+'. Today may be different'});
    continue;
   }
   const reason=immediate||(f.on&&!f.n&&(seenDays(i)>=2||i.kind==='goal')?'your session is on and you have not traded yet':
    mk&&mk===market?'the chart you are on is the market this line names':'');
   if(!reason)continue;
   const why=reason+(recent>=2?', and you reported this on '+recent+' days in the last 7 days':'');
   candidates.push({i,why,priority:immediate?2:recent>=2?1:0});
  }
  if(candidates.length){
   const {i,why,pattern,sequence,pace}=candidates.sort((a,b)=>b.priority-a.priority)[0];
   s.told=d;if(!save(s))return '';
   undo=null;point(i);shown={id:i.id,at:now(),why:'you told me on '+when(i.at)+', and '+why+'.'};
   rememberBasis('coach',[{n:s.items.indexOf(i)+1,stamp:basisStamp(i)}]);
   if(pace){
    last.pace={n:s.items.indexOf(i)+1,day:d,stamp:basisStamp(i),at:now(),turn:count};
    return (s.tone==='gentle'?'A gentle reminder — ':'Reminder — ')+'“'+i.text+'”. '+why[0].toUpperCase()+why.slice(1)+'. '+
      (i.works?'You said “'+i.works+'” helps. ':'')+(pace.matches.length?'Say “show similar weeks” or “stop reminders”.':'Say “stop reminders” to pause these messages.');
   }
   if(sequence){
    last.twoDay={n:s.items.indexOf(i)+1,at:now(),day:d,stamp:basisStamp(i),turn:count};
    return (s.tone==='gentle'?'A gentle reminder — ':'Reminder — ')+'“'+i.text+'”. '+why[0].toUpperCase()+why.slice(1)+'. '+
      (i.works?'You said “'+i.works+'” helps. ':practiceCue(i)+' ')+'Say “show two-day matches” or “stop reminders”.';
   }
   if(pattern){
    last.weekdayReview={index:pattern.index,turn:count,day:d,text:i.text,saved:i.at};
    return (s.tone==='gentle'?'A gentle reminder — ':'Reminder — ')+'“'+i.text+'”. '+why[0].toUpperCase()+why.slice(1)+'.'+
      (i.works?' You said this helps — '+i.works+'.':'')+(s.length==='short'?'':' Say “show weekday evidence” or “stop reminders”.');
   }
   return (s.tone==='gentle'?'A gentle reminder: ':'Reminder: ')+'“'+i.text+'”.'+(i.works?' You said this helps: '+i.works+'.':'')+'\nWhy now: '+why+', and you asked me to keep this on '+when(i.at)+'.'+(s.length==='short'?'':' Say “that helped”, “not helpful” or “stop reminders”.');
  }
  return '';
 }
 // every message passes here first: a yes or no answers only the question just before it
 function heard(raw){
  const q=clean(raw).toLowerCase().replace(/？$/,'');count++;
  if(wording){
   const age=now()-wording.at;
   if(!(age>=0&&age<WAIT)||/^(?:forget|pause|stop learning|delete|remove)\b/.test(q))wording=null;
   else if(!wordingCommand.test(q))wording.draft=null;
  }
  if(tactic&&!tacticRequest(q))tactic=null;
  if(pausedReflection&&!practiceRequest(q)){
   const elapsed=now()-pausedReflection.at;
   if(elapsed<0||elapsed>=WAIT||pausedReflection.day!==day())pausedReflection=null;
  }
  if(basis&&count>basis.turn+1)basis=null;
  if(!GOAL_FIX.test(q))justSaved=null;
  // the last change stays undoable through a "thanks", and can be reworded straight after
  if(undo&&!ACK.test(q)&&!NO.test(q)&&!TAKEBACK.test(q)&&!AMEND.test(q)&&!(undo.before&&(REPORT_DATE.test(q)||RETRACT.test(q)||reportResult(q))))undo=null;
  if(pending?.type==='reportEdit'&&!correctionReply.test(q)&&!correctionView(q)&&!correctionChoice(q)&&!YES.test(q)&&!NO.test(q))pending=null;
  if(pending?.type!=='reportEdit'&&pending&&!YES.test(q)&&!NO.test(q)&&!AMEND.test(q)&&!(pending.kind==='goal'&&GOAL_FIX.test(q))&&!/^(?:(?:no,? )?(?:actually|it'?s|it is|more like)\b|yes,? (?:but |only |just ))/.test(q))pending=null;
 }
 // the talk was cleared: a question waiting for yes or no goes with it
 const ownsTactic=q=>{const req=tacticRequest(q);return !!(req&&(req.kind||tactic));};
 const wordingRequest=raw=>wordingCommand.test(clean(raw).toLowerCase().replace(/？$/,''));
 const ownsPractice=raw=>!!correctionChoice(clean(raw).toLowerCase())||!!clusterRequest(raw)||wordingRequest(raw)||!!practiceRequest(clean(raw).toLowerCase(),count+1)||ownsTactic(clean(raw).toLowerCase())||!!twoDayRequest(clean(raw).toLowerCase())||!!weeklyHistoryRequest(clean(raw).toLowerCase())||!!paceRequest(clean(raw).toLowerCase());
 const practiceFollowup=raw=>correctionChoice(clean(raw).toLowerCase())||clusterRequest(raw)||wordingRequest(raw)||practiceRequest(clean(raw).toLowerCase())||ownsTactic(clean(raw).toLowerCase())||twoDayRequest(clean(raw).toLowerCase())||weeklyHistoryRequest(clean(raw).toLowerCase())||paceRequest(clean(raw).toLowerCase())?turn(raw):null;
 return {turn,suggest,heard,isPaused,goalFallback,ownsPractice,practiceFollowup,pausedReview,pausedProgress,asking:()=>!!pending,release(){pending=last=shown=undo=justSaved=basis=pausedReflection=tactic=wording=null;}};
}
const api={create,tagsOf};
if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnCoach=api;
})(typeof window!=='undefined'?window:globalThis);
