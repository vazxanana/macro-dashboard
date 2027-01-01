/* What the companion says without being asked, from the reader's own context (29 Dec 2026). It fills only the gaps the older
   voices leave: the half-hour release heads-up (assets/pet-desk.js), price alerts that fire and reminders (assets/pet-tasks.js),
   the coach's kept goals and mistakes (assets/saturn-coach.js) and the session's limits (assets/companion-session.js) stay theirs.
   Three remarks, each naming the fact it comes from: the price is near one of the reader's own alerts on the open chart; a
   release later today can move a market they have an alert on, or the open one; their trade journal holds a lesson or a repeated
   note on the open market. One a day at most, never on a day the coach has already spoken. Words switch it off and it stays off.
   It reads this device and the site's own market and journal reads, sends nothing anywhere, and only talks. */
(function(root){
'use strict';
const DAY=864e5,RECENT=6e5,SOON=30*6e4,LATER=4*36e5,FRESH=30*DAY;
const KEYS={alert:'price alert',news:'release',journal:'journal'};
const q0=(t,keepNow=false)=>String(t||'').replace(/[’]/g,"'").replace(/\s+/g,' ').trim().toLowerCase()
 .replace(/^(?:(?:ok(?:ay)?|hey|hi|please|pls|just|now|saturn|hyperion|atassa|(?:can|could|will|would) you|i (?:want|need) you to|i'd like you to)\b[,:]? *)+/,'')
 .replace(/[.!?]+$/,'').replace(/(?:[, ]+(?:please|pls|any ?more|again|for now|now|to me|saturn|hyperion|atassa))+$/,tail=>keepNow&&/\bnow\b/.test(tail)?' now':'').trim();
const KIND='(?:(?:proactive|unprompted|context(?:ual)?) )?(?:remarks?|tips?|suggestions?|observations?|comments?|commentary|volunteering|speaking up)';
const STOP='(?:stop|quit|disable|turn off|switch off|shut off|mute|kill|no more|cancel|end)';
const THE='(?:(?:all|the|your|these|those|with|of|giving me|sending me) )*';
const NOUN='(?:'+KIND+'|proactive(?: (?:mode|stuff|messages|alerts|notes|features?|intelligence|heads[- ]?ups?))?|unprompted (?:messages|alerts|notes|stuff|heads[- ]?ups?))';
// about these remarks in so many words: answered here
const OFF=new RegExp('^(?:'+STOP+' '+THE+NOUN+'(?: (?:me|things|stuff|anything|off))?'
 +'|(?:turn|switch|shut) '+THE+NOUN+' off|'+NOUN+' off'
 +'|(?:stop|quit) being (?:so )?(?:proactive|chatty)'
 +'|(?:stop|quit|no more) (?:(?:giving|offering|sending|showing)(?: me)? (?:(?:any|more|your|these|those|the) )*'+NOUN+'|comment(?:ing|s)\\b.*|mention(?:ing)?\\b.*|bring(?:ing)? up\\b.*|(?:telling|warning|updating|alerting|notifying)(?: me)? (?:about|of|on)\\b.*)'
 +'|(?:don\'?t|do not) (?:(?:mention|comment on|bring up)\\b.*|(?:tell|warn|update|alert|notify)(?: me)? (?:about|of|on)\\b.*|(?:give|offer|send|show)(?: me)? (?:(?:any|more|your) )*'+NOUN+')'
 +'|(?:don\'?t|do not|stop) (?:volunteer(?:ing)?(?: (?:things|stuff|anything|information))?|(?:speak(?:ing)?|talk(?:ing)?) (?:up )?(?:first|unprompted|unless (?:i ask|asked|spoken to))|tell(?:ing)? me (?:things|stuff|anything) (?:unprompted|unasked|unless i ask|i didn\'?t ask (?:for|about)))'
 +'|only (?:speak|talk|answer) when (?:i ask|asked|spoken to|i talk to you))$');
// general "be quiet" words mean other things too (the voice, reminders, heads-ups): this goes quiet and lets them answer
const ALSO=new RegExp('^(?:shut up|shush|hush|zip it|be quiet|quiet(?: down| please)?|silence|leave me (?:alone|be|in peace)|stfu'
 +'|'+STOP+' '+THE+'(?:(?:coach(?:ing)?) )?(?:reminders|messages|nudges|check[- ]?ins|interruptions|notifications|heads[- ]?ups?|session heads[- ]?ups?)(?: off)?'
 +'|mute(?: yourself)?|(?:stop|enough) (?:it )?with (?:the )?(?:remarks|tips|suggestions|comments|messages)'
 +'|(?:stop|quit|no more) (?:talking|messaging|bothering|disturbing|interrupting|pinging|contacting|reminding|nagging|pestering|bugging|annoying|chatting|popping up)\\b.*'
 +'|(?:don\'?t|do not) (?:talk to|remind|interrupt|message|bother|disturb|ping|contact|nag|annoy) me\\b.*)$');
const ON=new RegExp('^(?:(?:turn|switch) (?:(?:your|the) )?'+KIND+' (?:back )?on|(?:turn|switch) (?:on|back on) (?:(?:your|the) )?'+KIND+'|(?:enable|resume|start) (?:(?:your|the) )?'+KIND+'|'+KIND+' (?:back )?on|(?:you can )?(?:start )?(?:volunteer(?:ing)?|speak(?:ing)? up))$');
const ALSO_ON=/^(?:(?:turn|switch) (?:(?:your|the) )?reminders (?:back )?on|(?:turn on|switch on|enable|resume) (?:(?:your|the) )?reminders)$/;
const DISMISS=/^(?:dismiss(?: (?:it|that))?|(?:that(?:'s| is| was)? )?(?:not helpful|unhelpful|not useful|useless|annoying)|that didn'?t help|(?:don'?t|do not|stop) (?:tell(?:ing)? me|say(?:ing)?|show(?:ing)?(?: me)?|bring(?:ing)? up) (?:that|this|these|those)(?: (?:kind of )?(?:thing|things|one|ones))?|stop that)$/;
const WHY=/^(?:why (?:did you (?:say|tell me|bring up|mention)(?: me)? (?:that|this|it)|are you (?:saying|telling me) (?:that|this)|that)|how do you know (?:that|this)|where (?:is that from|did (?:that|this) come from))$/;
// Only a direct follow-up to a delivered price remark owns these questions.
const alertQuestion=q=>
 /^(?:why|explain) (?:this|that|the) (?:price )?alert(?: (?:right )?now)?$/.test(q)||
 /^why (?:right )?now$/.test(q)||
 /^why did you (?:alert me|(?:mention|flag) (?:this|that) alert|pick (?:this|that) (?:one|alert))(?: (?:right )?now)?$/.test(q)||
 /^how (?:close|far away) (?:is|was) (?:it|the price|this alert|that alert)$/.test(q)||
 /^how far (?:is|was) (?:it|the price) from (?:my|the|that) alert$/.test(q)||
 /^what(?:'s| is| was) the (?:price )?gap$/.test(q);
const alertComparison=q=>{
 const numbered=q.replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g,w=>String(['','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(w)));
 const bounds=/^(?:(?:show|check|list|find|count|compare|review) (?:me )?(?:my |the )?|which (?:of my )?|how many (?:of my )?)?(?:(?:watched |alert )?(?:alerts|levels|targets)(?: are)? (?:between|from)|alert band(?: from)?) ([+\-\d.,]+) (?:and|to|through) ([+\-\d.,]+)$/.exec(numbered);
 const parse=v=>{
   if(!/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,10})?$/.test(v))return null;
   const raw=v.replace(/,/g,''),n=Number(raw);
   return n>0&&Number(n.toPrecision(12))===n&&n.toFixed((raw.split('.')[1]||'').length)===raw?n:null;
 };
 if(bounds)return {update:'band',bounds:bounds.slice(1).map(parse)};
 const edge=/^(?:(?:no|actually|sorry),? )?(?:(what if|what about) |(?:change|use|move|make|set|i meant) )(?:the )?(?:(?:watched |alert )?band )?(upper|lower|top|bottom)(?: edge| limit| bound)? (?:of (?:the |that )?alert band )?(?:(?:to|at|was|were|is) )?([+\-\d.,]+)(?: instead)?$/.exec(numbered);
 if(edge)return {update:'band',change:/^(upper|top)$/.test(edge[2])?'hi':'lo',edge:parse(edge[3]),hypothetical:!!edge[1]};
 const revise=/^(?:(?:no|actually|sorry),? )?(?:(compare|what if|what about) |(?:i meant|change|use|make|set|switch to) )(?:(?:the |that )?alert band (?:to |with |was )?)?(?:from |between )?([+\-\d.,]+) (?:and|to|through) ([+\-\d.,]+)(?: instead)?$/.exec(numbered);
 if(revise)return {update:'band',change:'both',replacement:revise.slice(2).map(parse),hypothetical:!!revise[1]};
 if(/^(?:compare (?:the |my )?(?:last two |both )?alert bands|what changed (?:in|between) (?:the |those )?alert bands?)$/.test(q))
  return {update:'band',compare:true};
 if(/^(?:undo (?:the |that )?alert band (?:edit|change)|restore (?:the )?previous alert band|switch (?:the )?alert bands)$/.test(q))
  return {update:'band',swap:true};
 if(/^(?:which (?:watched )?(?:levels|targets|alerts) (?:are |were )?(?:in both (?:alert )?bands|(?:added to|removed from) (?:the |those )?alert bands?))$/.test(q))
  return {update:'band',compare:true,group:q.includes('in both')?'shared':q.includes('added')?'added':'removed'};
 if(/^(?:show|repeat|review|explain) (?:my |the |that )?alert band$/.test(q))return {update:'band'};
 if(/^(?:where (?:was|is) (?:the )?(?:quote|price) (?:relative to|in) (?:the |that )?alert band|did (?:price|the quote|it) (?:enter|leave|cross|touch) (?:the |that )?alert band|compare (?:the )?alert band quotes)(?: since (?:the )?(previous|last|original) (?:quote|check|recheck))?$/.test(q))
  return {update:'band',movement:true,prior:/since (?:the )?(previous|last) /.test(q)};
 if(/^(?:which (?:watched )?(?:levels|targets|alerts) (?:sit |are )?(?:just )?outside (?:the |that )?alert band|show (?:the )?alert band neighbours)$/.test(q))return {update:'band',neighbors:true};
 const bandPick=/^(?:(?:show|inspect|explain|why) (?:the )?)?(?:(first|last|next|previous|this|closest|nearest|furthest) )?(?:alert )?band (?:target|level|alert)(?: (?:number )?(\d{1,4}))?$/.exec(numbered);
 if(bandPick)return {update:'band',focus:true,move:bandPick[1],id:bandPick[2]===undefined?undefined:+bandPick[2]};
 if(/^(?:(?:recheck|refresh|update) (?:the |my |those )?(?:nearby alerts|alert distances|alert gaps|nearby levels)|(?:is|has) (?:that|the) alert (?:gotten |getting )?closer)(?: now)?$/.test(q))return {update:'fetch'};
 if(/^(?:show|read|repeat) (?:the |my )?(?:alert update|alert recheck|updated alert distances)$/.test(q))return {update:'summary'};
 const attention=/^(?:which (?:of my )?(?:watched )?(?:alerts?|targets?|levels?) (?:needs? (?:my )?attention|should i (?:check|review) first)|(?:show|rank|review) (?:me )?(?:my |the )?(?:alert priorities|watched targets|alert shortlist))(?: (?:right )?now)?(?: by (gap|distance|percentage))?$/.exec(q);
 if(attention)return {update:'attention',sort:attention[1]==='percentage'?'percentage':'gap'};
 const ranks=/^(?:compare (?:the |my )?(?:last 2 )?alert (?:priorities|shortlists|rankings)|(?:show|explain) (?:the |my )?alert (?:rank|priority) changes|what changed (?:in|on) (?:my |the )?alert shortlist|why did (?:the |my )?alert priorities change)(?: by (percentage|gap|distance))?$/.exec(numbered);
 if(ranks)return {update:'ranks',sort:ranks[1]};
 const rankFilter=/^which (?:alerts|targets|levels) (entered|joined|left|dropped out of|moved up|moved down|stayed tied|held their rank)(?: (?:in |on )?(?:the |my )?(?:alert )?shortlist)?(?: by (percentage|gap|distance))?$/.exec(q);
 if(rankFilter)return {update:'ranks',filter:rankFilter[1],sort:rankFilter[2]};
 const change=/^(?:(?:why|inspect|explain|show) )?(?:(first|last|previous|next|this|that) )?(?:alert )?(?:priority|rank) change(?: (?:number )?(\d{1,4}))?$/.exec(numbered);
 if(change)return {update:'rankFocus',move:change[1],id:change[2]===undefined?undefined:+change[2]};
 if(/^(?:how (?:old|fresh) (?:is|was) (?:the |that )?(?:alert quote|quote|alert recheck)|when was (?:that|the) quote (?:checked|updated))$/.test(q))return {update:'age'};
 if(/^(?:which (?:alerts|levels|targets) (?:are|were) closest on each side (?:now|after the recheck)|show (?:me )?(?:the )?updated (?:alert )?bracket)$/.test(q))return {update:'attention',sort:'sides'};
 const focus=/^(?:show |explain |why )?(next|previous|this|that|first|last) (?:watched target|shortlisted alert|alert priority)$/.exec(q);
 if(focus)return {update:'focus',move:focus[1]};
 const priority=/^(?:show |explain |why )?(?:shortlisted alert|alert priority|watched target) (?:number )?(\d{1,4})$/.exec(numbered);
 if(priority)return {update:'focus',id:+priority[1]};
 if(/^compare (?:the |my )?last 2 alert rechecks$/.test(numbered))return {update:'history'};
 const history=/^(?:show|read)(?: me)? (?:the )?gap history for (?:alert|level) (?:number )?(\d{1,4})$/.exec(numbered);
 if(history)return {update:'history',id:+history[1]};
 const trend=/^which (?:alerts|levels) (kept getting closer|kept moving away|reversed direction|(?:got closer|moved away|stayed the same distance) since the (?:previous|prior) recheck)$/.exec(q);
 if(trend)return {update:'history',trend:trend[1]};
 const currentPair=/^compare (?:nearby )?(?:alerts|levels) (\d{1,4}) (?:and|with|to) (\d{1,4}) (?:now|after the recheck|at the new quote)$/.exec(numbered);
 if(currentPair)return {update:'pair',ids:[+currentPair[1],+currentPair[2]]};
 const distanceChange=/^which (?:alerts|levels) (got closer|moved away|entered the cutoff|left the cutoff|changed sides|are at target|are nearby now|stayed the same distance)$/.exec(q);
 if(distanceChange)return {update:distanceChange[1]};
 const level=/^(?:how (?:close|far away) is|what changed (?:for|at)) (?:alert|level) (\d{1,4})(?: now)?$/.exec(numbered);
 if(level)return {update:'inspect',id:+level[1]};
 if(/^(?:show|list|read)(?: me)? (?:the |my )?(?:numbered nearby alerts|nearby alert (?:list|ranking)|all nearby (?:alerts|levels))$/.test(q))return 'rank';
 const page=/^(?:show (?:me )?(?:the )?)?(first|last|next|previous) (?:nearby )?alert page$/.exec(q);
 if(page)return {page:page[1]};
 const pair=/^(?:compare|how far apart (?:are|were)) (?:nearby )?(?:alerts|levels) (\d{1,4}) (?:and|with|to) (\d{1,4})$/.exec(numbered);
 if(pair)return {pair:[+pair[1],+pair[2]]};
 const inspect=/^(?:explain|inspect|why|what about) (?:nearby )?(?:alert|level) (?:number )?(\d{1,4})$/.exec(numbered);
 if(inspect)return {inspect:+inspect[1]};
 const rerank=/^(?:sort|rerank|reorder) (?:them|those|this list|that list) by (distance|percentage|gap)$/.exec(q);
 if(rerank)return {sort:rerank[1]};
 if(/^(?:which (?:nearby )?(?:alerts|levels) (?:bracketed|surrounded) (?:the )?(?:price|quote)|show (?:me )?the closest (?:alert|level) on each side)$/.test(q))return {bracket:true};
 if(/^(?:(?:what|which) other (?:price )?(?:alerts|levels) (?:were (?:close|nearby|eligible)|did you (?:consider|check))|were there (?:any )?other (?:nearby |close )?alerts|what else was (?:close|nearby)|show (?:me )?(?:the )?other nearby alerts)$/.test(q))return 'others';
 if(/^(?:rank|compare|list|show)(?: me)? (?:the |my |these |those )?(?:nearby |closest |eligible )?(?:price )?(?:alerts|alert levels) (?:by (?:gap|distance|percentage)|from closest to furthest)$/.test(q))return /gap|distance/.test(q)?'distance':'rank';
 if(/^(?:what|which) (?:alert|level) was (?:next|second closest|next closest)$/.test(q))return 'second';
 if(/^(?:how did you (?:rank|compare) (?:them|the alerts)|why (?:use |by )?percentage|how close (?:does|did) an alert (?:need|have) to be|what (?:was|is) the (?:alert )?cutoff)$/.test(q))return 'method';
 const side=/^(?:(?:what|which) (?:nearby )?(?:alerts|levels) were|were (?:any|there any) (?:alerts|levels)) (above|below)(?: (?:the )?(?:price|quote|close))?$/.exec(q);
 return side?.[1];
};
const num=(v)=>{const n=Number(v);return Number.isFinite(n)&&n>0?n:null;};
const fmt=(p,ref=p)=>p.toLocaleString('en-GB',{minimumFractionDigits:ref>=50?1:4,maximumFractionDigits:ref>=1000?1:ref>=50?2:5});   // a distance is written like its price
const hours=ms=>{const m=Math.round(ms/6e4);return m<60?m+' minutes':Math.floor(m/60)+'h'+(m%60?' '+m%60+'m':'');};
const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const date=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const legs=k=>/^(?:eur|gbp|aud|nzd|usd|cad|chf|jpy){2}$/.test(k)?[k.slice(0,3).toUpperCase(),k.slice(3).toUpperCase()]:k==='de40'?['EUR']:k==='uk100'?['GBP']:k==='jp225'?['JPY']:['USD'];
const eventActive=row=>row&&!row.cancelled&&!row.canceled&&!row.postponed&&row.active!==false&&
 !/^(?:cancelled|canceled|postponed|released|tentative|delayed|rescheduled)$/i.test(String(row.status||'').trim());
const newsQuestion=q=>{
 const horizon=/^(?:(?:show|list)(?: me)? (?:the )?(?:releases|events)|what(?:'s| is) (?:due|coming up)|(?:which|what) (?:releases|events) are (?:still )?(?:due|coming up)) (?:in|within) (?:the )?next (half hour|hour|an hour|(?:\d{1,3}|one|two|three|four|thirty|sixty|ninety) (?:minutes?|mins?|hours?|hrs?))$/.exec(q);
 if(horizon){
  const [n,unit]=horizon[1].split(' ');
  return {minutes:n==='half'?30:n==='hour'||n==='an'?60:(({one:1,two:2,three:3,four:4,thirty:30,sixty:60,ninety:90})[n]??Number(n))*(unit.startsWith('h')?60:1)};
 }
 if(/^(?:what(?:'s| is) (?:still upcoming|still due|coming up next|the next (?:release|event))|(?:show|list)(?: me)? (?:the )?(?:upcoming|remaining) (?:events|releases)|which (?:events|releases) are (?:still )?(?:upcoming|left|remaining))$/.test(q))return {upcoming:/next/.test(q)?'next':'all'};
 if(/^(?:what(?:'s| is) (?:new )?in the (?:next )?(?:half hour|30 minute) window|which (?:events|releases) (?:have )?(?:entered|moved into) the (?:next )?(?:half hour|30 minute) window)$/.test(q))return {minutes:30};
 const countdown=/^(?:how (?:long|much time) (?:until|to|before)|when is|countdown (?:to|for)) (?:release|event) (?:number )?(\d{1,4}|one|two|three|four|five)$/.exec(q);
 if(countdown)return {number:({one:1,two:2,three:3,four:4,five:5})[countdown[1]]??Number(countdown[1])};
 if(/^(?:show|list|read)(?: me)? (?:the |my )?(?:release (?:timeline|schedule|agenda)|matching (?:releases|events)|all matching (?:releases|events))$/.test(q))return {filter:'all'};
 if(/^(?:show (?:me )?(?:only )?|only )(?:the )?(?:overlapping|simultaneous) (?:releases|events)$/.test(q))return {filter:'overlaps'};
 const currency=/^(?:show (?:me )?(?:only )?|only )(?:the )?(eur|usd|gbp|jpy|chf|cad|aud|nzd|global) (?:events|releases)$/.exec(q);
 if(currency)return {filter:currency[1]==='global'?'ALL':currency[1].toUpperCase()};
 const nav=/^(next|previous|first|last) (?:release|calendar|timeline) page$/.exec(q);
 if(nav)return {page:nav[1]};
 const gap=/^(?:compare|how (?:long|much time) between) (?:releases|events) (\d{1,4}) (?:and|with|to) (\d{1,4})$/.exec(q);
 if(gap)return {pair:[+gap[1],+gap[2]]};
 if(/^(?:why (?:this|that|the) (?:release|event|news)|why (?:is|does) (?:that|this|it|that release|this event) (?:relevant|matter)(?: to me)?|(?:which|what) (?:market|alert|currency) (?:matched|is that for|is this for)|why did you (?:pick|flag|mention) (?:that|this) (?:release|event))$/.test(q))return 'reason';
 if(/^(?:how (?:long|much time) (?:is )?(?:left|until (?:it|then|that|the release))|when is (?:it|that|the release)|what time is (?:it|that|the release)(?: (?:in utc|here|in my time))?)$/.test(q))return 'time';
 if(/^(?:what else (?:is due|comes out|is out)(?: at the same time| then)?|(?:which|what) (?:events|releases) (?:overlap|are due together))$/.test(q))return 'together';
 if(/^(?:what(?:'s| is) (?:due )?after (?:that|it|the release)|what(?:'s| is) the next (?:release|event) after that)$/.test(q))return 'after';
};

/* u: the account; store(): this device; desk: {key(text) -> market or null, name(k)}; world: {alerts() -> [{u,k,p,d}], lines() -> [{u,k,p}],
   candles(k,tf,n), events(), journal() -> entries} */
const moods=['revenge','rushed','greedy','fearful','bored','tired'];
const knownMoods=new Set([...moods,'patient','calm','confident','unsure']);
// This review lives only as long as the delivered remark. Keep a projection
// of the displayed window, never the journal rows, IDs, amounts or free text.
function markReview(market,label,plan,original,now,older=[],tiedEnd=false){
 let marks=original,shown=false,focus=null;
 const history=[];
 const numbers=['one','two','three','four','five'];
 const index=word=>/^[1-5]$/.test(word)?Number(word)-1:numbers.indexOf(word);
 const included=()=>marks.filter(x=>!x.out);
 const hits=()=>included().filter(x=>x.match===true);
 const status=x=>x.match==null?'unmarked':x.match?label:plan?'plan followed':'different mood';
 const footer='Review only. Your journal is unchanged.';
 function summary(){
  const n=hits().length,rows=included(),unknown=rows.filter(x=>x.match==null).length;
  return market+' review — '+n+' of '+rows.length+' included entries marked “'+label+'”. '+
   (unknown?unknown+' unmarked. ':'')+(n>=3?'This still meets the three-mark threshold.':'This falls below the three-mark threshold.');
 }
 function list(){
  shown=true;focus=null;
  return [summary(),...marks.map((x,i)=>(i+1)+'. '+x.when+' — '+status(x)+(x.out?' (excluded)':'')+
    (x.match!==original[i].match?' (originally '+status(original[i])+')':'')),
    'To check your own benchmark, try “compare plan adherence with 80%”.',
    'Say “what happened after a match”, “compare close gaps”, “compare mood and plan”, “exclude entry 2 from this review” or “undo review change”. '+footer].join('\n');
 }
 function describe(x){
  const i=marks.indexOf(x);
  return 'entry '+(i+1)+' ('+x.when+', '+status(x)+(x.match!==original[i].match?', edited in review':'')+')';
 }
 function next(prompt,offset=0,skip=null){
  // Prefer a different matching entry before repeating one with a new contrast.
  const matching=hits(),other=included().filter(x=>x.match===false);
  if(!matching.length){focus=null;return 'No matching marks remain in this review. Check any missing marks before drawing a conclusion.';}
  if(offset>=matching.length*Math.max(1,other.length))return 'No more examples in these entries. Say “what should I compare?” to start again.';
  const a=matching[offset%matching.length],b=other[Math.floor(offset/matching.length)];
  if(skip&&((skip.a===a&&skip.b===b)||(skip.a===b&&skip.b===a)))return next(prompt,offset+1,skip);
  focus={a,b,offset,skip};
  if(b)return 'Compare '+describe(a)+' with '+describe(b)+'. '+
   (prompt||(plan?'Which planned step differed?':'What was different just before those entries?'));
  return 'Review '+describe(a)+'. '+(prompt||(plan?'Which step did you skip?':'What happened just before that feeling?'));
 }
 function whyEntry(x){
  if(!x)return 'Choose an entry from 1 to '+marks.length+'.';
  const reason=x.out?'was excluded from this review':x.match==null?'has no mark, so it adds no match':
   x.match?'matches “'+label+'”':'provides a known contrast to “'+label+'”';
  return 'Review '+describe(x)+' '+reason+'.';
 }
 function compare(){
  const {a,b}=focus;
  if(focus.spacing)return spacingText();
  if(focus.sequence)return sequenceText();
  if(focus.context)return contrastText();
  if(!b)return describe(a)+' is a match. No included entry has a known opposite mark. '+(plan?'Compare it with its original plan.':'Review what happened before that feeling.');
  const difference=a.match===b.match?'They have the same mark for this pattern.':'Only entry '+(marks.indexOf(a.match?a:b)+1)+' matches “'+label+'”.';
  return market+' — '+describe(a)+' and '+describe(b)+'. '+difference+
   (a.when===b.when?' The displayed close times tie.':'')+' The marks alone cannot explain the cause or the trade results.';
 }
 // Use only known pairs from the same displayed entries. A correction to
 // “not a match” cannot tell us which other mood the user experienced.
 function linked(x){
  const mood=plan?x.mood:x.match===true?label:x.match===false&&x.mood!==label?x.mood:null;
  const missed=plan?x.match:x.missed;
  return {x,mood,missed,n:marks.indexOf(x)+1};
 }
 function contrastText(){
  const {a,b,context}=focus,first=linked(a),second=linked(b);
  const detail=r=>'entry '+r.n+' ('+r.x.when+', '+r.mood+', plan '+(r.missed?'missed':'followed')+')';
  return market+' — '+detail(first)+' and '+detail(second)+'. '+(plan?
   'Same recorded mood. Which step did you follow in the second example?':
   'Same plan mark. What felt different between those entries?')+
   ' Pair '+(context.pos+1)+' of '+context.pairs.length+'. These marks cannot establish cause. '+footer;
 }
 function selectContrast(pairs,pos){
  if(!pairs.length)return 'No included entries have opposite pattern marks and the same known '+(plan?'mood':'plan mark')+'.';
  if(!pairs[pos])return 'No more pairs in that direction. The current pair is unchanged.';
  const [a,b]=pairs[pos];
  focus={a,b,context:{pairs,pos}};
  return contrastText();
 }
 function linkedReview(q){
  const contrast=/^(?:show|find|compare|give me) (?:me )?(?:a |the )?(?:matched pair|same mood pair|same plan pair|entries with the same (?:mood|plan mark))$/.test(q);
  const detail=/^(?:show|explain|list)(?: me)? (?:the )?(?:missing (?:marks|pairs)|incomplete entries|unpaired entries)$/.test(q);
  const subset=/^(?:which (?:entries|trades) (?:were|felt) |how often did i (?:follow|miss|stick to) (?:my |the )?plan (?:when|while) (?:i (?:felt|was) )?)([a-z]+)$/.exec(q);
  if(subset&&!knownMoods.has(subset[1]))return null;
  if(!contrast&&!detail&&!subset&&!/^(?:(?:show|compare|link|break down)(?: me)? (?:my |the )?(?:moods? (?:and|with|vs) (?:my |the )?plan|plan (?:and|by|vs) mood|plan adherence by mood)|(?:which|what) moods? (?:came up|did i (?:mark|record)) when i (?:missed|followed) (?:my |the )?plan)$/.test(q))return null;
  shown=true;
  const rows=included().map(linked),full=rows.filter(r=>r.mood&&r.missed!=null);
  const missing=rows.filter(r=>!r.mood||r.missed==null);
  const note=(history.length?'Temporary review edits included. ':'')+footer;
  if(subset&&q.startsWith('which ')){
   const same=rows.filter(r=>r.mood===subset[1]);
   return [same.length+' included entries marked “'+subset[1]+'”.',...same.map(r=>'Entry '+r.n+' — '+r.x.when+
    (r.missed==null?', plan unmarked.':r.missed?', plan missed.':', plan followed.')),note].join('\n');
  }
  if(detail)return [missing.length+' incomplete entries.',...missing.map(r=>'Entry '+r.n+' — missing '+
   [!r.mood&&'exact mood',r.missed==null&&'plan mark'].filter(Boolean).join(' and ')+'.'),note].join('\n');
  if(contrast){
   if(plan&&q.includes('same plan')||!plan&&q.includes('same mood'))return 'For this pattern ask for a '+(plan?'same mood':'same plan')+' pair.';
   const pairs=[];
   for(const a of full)for(const b of full)if(a.x.match===true&&b.x.match===false&&
     (plan?a.mood===b.mood:a.missed===b.missed))pairs.push([a.x,b.x]);
   return selectContrast(pairs,0);
  }
  const groups=subset?[subset[1]]:[...new Set(full.map(r=>r.mood))];
  const lines=[market+' — '+full.length+' of '+rows.length+' included entries have both marks.'];
  const ids=list=>list.length?' (entries '+list.map(r=>r.n).join(', ')+')':'';
  for(const mood of groups){
   const set=full.filter(r=>r.mood===mood),yes=set.filter(r=>!r.missed),no=set.filter(r=>r.missed);
   if(!set.length){lines.push(mood+' — no complete entries.');continue;}
   if(q.includes('when i missed')&&!no.length||q.includes('when i followed')&&!yes.length)continue;
   lines.push(mood+' — followed '+yes.length+' of '+set.length+ids(yes)+', missed '+no.length+ids(no)+'.');
  }
  if(lines.length===1)lines.push('No complete entries match that question.');
  if(missing.length)lines.push('Ask “show incomplete entries” to see what was left out.');
  lines.push('These marks cannot explain why. Try “show a matched pair”. '+note);
  return lines.join('\n');
 }
 function sequenceText(){
  const {a,b,sequence:{pos,items}}=focus;
  const type=items[pos].type;
  const context=plan?'Mood marks':'Plan marks';
  const field=x=>plan?linked(x).mood||'unknown':x.missed==null?'unknown':x.missed?'missed':'followed';
  const question=plan?
   ({repeat:'Which planned step was missed both times, if any?',break:'What helped you follow the plan on the second entry?',start:'What got in the way of following the plan on the second entry?',clear:'Which check did you keep using?'})[type]:
   ({repeat:'What was happening before both entries?',break:'What changed before the second mood mark?',start:'What did you notice just before this mood showed up?',clear:'What differed from entries marked “'+label+'”?'})[type];
  return [market+' • '+type+' • pair '+(pos+1)+' of '+items.length+'.',describe(a)+' → '+describe(b)+'.',
   context+' in order — '+field(a)+' → '+field(b)+'.',question,
   (history.length?'Temporary edits included. ':'')+'Close order alone cannot establish cause. '+footer].join('\n');
 }
 // Use actual closing instants. Local clock labels can repeat on a daylight-saving change.
 function adjacentPairs(){
  return marks.slice(1).map((a,i)=>{
   const b=marks[i],reason=a.out||b.out?'excluded entry':a.tied||b.tied?'tied close time':
    a.match==null||b.match==null?'missing mark':null;
   const type=reason?null:a.match?b.match?'repeat':'break':b.match?'start':'clear';
   return {a,b,type,reason,from:i+2,to:i+1,ms:b.closed-a.closed};
  });
 }
 const gapName=ms=>{
  const m=Math.floor(ms/60000),h=Math.floor(m/60),s=ms%60000/1000;
  return [h?h+'h':'',m%60?m%60+'m':'',s?s+'s':''].filter(Boolean).join(' ')||'0s';
 };
 function spacingText(){
  const {a,b,spacing:{items,pos,limit}}=focus,p=items[pos];
  const prompt=plan?(b.match?'Which planned check could you name before the next decision?':'Which plan check did you keep on the later entry?'):
   (b.match?'What cue could help you notice “'+label+'” earlier?':'What felt different before the later entry?');
  return [market+' • gap '+(pos+1)+' of '+items.length+' • '+gapName(p.ms)+' between closes'+
   (limit?' ('+(p.ms<=limit?'within ':'over ')+gapName(limit)+')':'')+'.',
   describe(a)+' → '+describe(b)+'. '+(p.type==='repeat'?'Matching mark repeated.':p.type==='break'?'Mark switched away.':
    p.type==='start'?'Mark appeared.':'Neither entry matched.'),
   prompt,(history.length?'Temporary edits included. ':'')+'Close spacing cannot show time spent waiting between trades. '+footer].join('\n');
 }
 function spacingReview(q){
  const cursor=focus?.spacing;
  if(cursor&&/^(?:next|another|previous) (?:example|pair|one)$/.test(q))q=q.startsWith('previous')?'previous gap':'next gap';
  const summary=/^(?:show|review|compare|list) (?:my |the )?(?:journal |trade )?(?:close gaps|closing gaps|time between closes|close spacing)$/.test(q);
  const split=/^(?:compare (?:closes|close gaps|entries|trades) (?:within|up to)|split (?:close )?gaps at|what if (?:the )?(?:gap|cutoff) (?:was|were)) (\w+) (minutes?|hours?)(?: apart)?$/.exec(q);
  const pick=/^(?:(?:show|inspect|review) (?:me )?(?:the )?)?(first|last|next|previous|shortest|longest|current) (?:(short|long|repeat|break|matching) )?(?:close |journal )?gap$/.exec(q);
  const named=/^(?:show |explain |how long was )?(?:the )?(?:close )?gap (before|after) (?:entry|trade) (?:number )?(\w+)$/.exec(q);
  const compareFocus=cursor&&/^(?:how (?:far apart|long between closes)|why (?:those two|that gap)|what should i check next)$/.test(q);
  if(!summary&&!split&&!pick&&!named&&!compareFocus)return null;
  if(compareFocus)return spacingText();
  shown=true;
  const pairs=adjacentPairs(),valid=pairs.filter(x=>x.type&&x.ms>0);
  const note=(history.length?'Temporary edits included. ':'')+'Consecutive recorded closes only. Pairs can share entries. This cannot establish cause or time out of a position. '+footer;
  if(!valid.length)return 'No usable consecutive close gaps. Say “show sequence gaps” for exclusions. '+note;
  let limit=cursor?.limit;
  if(split){
   const n=/^[1-9]\d{0,3}$/.test(split[1])?Number(split[1]):({one:1,two:2,three:3,four:4,five:5,six:6,ten:10,fifteen:15,twenty:20,thirty:30,sixty:60})[split[1]];
   if(!Number.isInteger(n)||n<1||n*(split[2].startsWith('h')?60:1)>1440)return 'Choose a close gap from 1 minute to 24 hours.';
   limit=n*(split[2].startsWith('h')?3600000:60000);
  }
  if(summary||split){
   const group=(title,items)=>{
    if(!items.length)return title+' • no usable pairs in this group.';
    const repeatable=items.filter(p=>p.a.match);
    return title+' • '+items.filter(p=>p.b.match).length+' of '+items.length+' later marks matched. '+
     (repeatable.length?'The mark repeated after '+repeatable.filter(p=>p.b.match).length+' of '+repeatable.length+' matching starts.':'No matching starts.');
   };
   const lines=[market+' • “'+label+'” • '+valid.length+' of '+pairs.length+' close gaps usable.'];
   if(limit)lines.push(group('Within '+gapName(limit),valid.filter(x=>x.ms<=limit)),group('Over '+gapName(limit),valid.filter(x=>x.ms>limit)));
   else lines.push(group('All gaps',valid));
   lines.push(...valid.map(p=>'Entry '+p.from+' → '+p.to+' • '+gapName(p.ms)+' • '+p.type+'.'));
   const preview=split&&q.startsWith('what if');
   if(preview)lines.push('Hypothetical only. Previous selection unchanged.');
   else if(!cursor||split){
    const pos=Math.max(0,valid.findIndex(x=>x.a===focus?.a&&x.b===focus?.b));
    focus={a:valid[pos].a,b:valid[pos].b,spacing:{items:valid,pos,limit}};
   }
   lines.push(limit?'Try “first short gap” or “longest repeat gap”.':'Try “compare closes within 15 minutes” or “shortest close gap”.',note);
   return lines.join('\n');
  }
  let filter=pick?.[2]||'all',move=pick?.[1];
  if(named){
   const n=index(named[2])+1;
   if(!n||n>marks.length)return 'Choose a review entry from 1 to '+marks.length+'.';
   const p=pairs.find(x=>(named[1]==='after'?x.from:x.to)===n);
   if(!p)return 'No adjacent entry in that direction.';
   if(p.reason)return 'Gap skipped • '+p.reason+'. '+note;
   focus={a:p.a,b:p.b,spacing:{items:valid,pos:valid.indexOf(p),limit}};
   return spacingText();
  }
  if(!pick[2]&&cursor&&['next','previous','current'].includes(move))filter=cursor.filter||'all';
  if(['short','long'].includes(filter)&&!limit)return 'Choose a cutoff first. Try “compare closes within 15 minutes”.';
  const items=valid.filter(p=>filter==='short'?p.ms<=limit:filter==='long'?p.ms>limit:
   filter==='matching'?p.b.match:filter==='all'||filter===p.type);
  if(!items.length)return 'No matching close gap in this view. Selection unchanged.';
  const current=items.findIndex(p=>p.a===focus?.a&&p.b===focus?.b);
  let pos=move==='first'?0:move==='last'?items.length-1:move==='previous'?(current<0?items.length:current)-1:move==='next'?current+1:current;
  let ties='';
  if(move==='shortest'||move==='longest'){
   const target=(move==='shortest'?Math.min:Math.max)(...items.map(x=>x.ms));
   pos=items.findIndex(x=>x.ms===target);
   const count=items.filter(x=>x.ms===target).length;
   if(count>1)ties=count+' gaps tied. Showing the most recent. ';
  }
  if(!items[pos])return 'No close gap there. Selection unchanged.';
  focus={a:items[pos].a,b:items[pos].b,spacing:{items,pos,limit,filter}};
  return ties+spacingText();
 }
 function sequenceReview(q){
  const summary=/^(?:what (?:usually )?(?:happened|happens|came|comes) (?:next |right )?after (?:a match|that mark|this pattern|a missed plan|i missed (?:my |the )?plan)|(?:show|review|compare) (?:the |my )?(?:journal transitions|consecutive entries|entry sequence|pattern sequence))$/.test(q);
  if(summary&&!plan&&q.includes('plan'))return 'This review follows the mood “'+label+'”. Say “show consecutive entries” to review that mark.';
  const gaps=/^(?:show|explain|list) (?:the )?(?:skipped transitions|sequence gaps|excluded transitions)$/.test(q);
  const pick=/^(?:(?:show|find|review) (?:me )?(?:the |a )?)?(?:(first|last|next|previous|another) )?(repeat|break|start|clear|consecutive|journal|transition) (?:pair|example)$/.exec(q);
  const named=/^(?:what (?:happened|came) (before|after)|which (?:entry|trade) (followed|preceded)) (?:entry|trade) (?:number )?(\w+)$/.exec(q);
  const cursor=focus?.sequence;
  const move=cursor&&/^(?:show (?:me )?(?:the )?)?(first|last|next|previous|another) (?:example|pair|one)$/.exec(q);
  const why=cursor&&/^(?:why (?:those two|that pair|those entries)|what should i look for|what should i ask myself)$/.test(q);
  if(!summary&&!gaps&&!pick&&!named&&!move&&!why)return null;
  if(why)return 'These entries closed consecutively in the snapshot, with distinct close times and both marks known. '+sequenceText();
  shown=true;
  // Newest first in storage. Never join entries across an excluded, tied or unmarked row.
  const pairs=adjacentPairs();
  const valid=pairs.filter(p=>p.type),skipped=pairs.filter(p=>p.reason);
  const note=(history.length?'Temporary edits included. ':'')+footer;
  if(gaps)return [skipped.length+' skipped transitions.',...skipped.map(p=>'Entry '+p.from+' → '+p.to+' • '+p.reason+'.'),note].join('\n');
  if(summary){
   const n=t=>valid.filter(p=>p.type===t).length;
   const after=n('repeat')+n('break');
   return [market+' • “'+label+'” • '+valid.length+' of '+pairs.length+' adjacent pairs usable.',
    after?'After a match, '+n('repeat')+' repeated and '+n('break')+' switched away.':'No known next mark after a match.',
    'After other marks, '+n('start')+' switched to this mark and '+n('clear')+' stayed outside it.',
    skipped.length+' skipped. The newest entry has no later observation here. Pairs can share entries.',
    'Try “show a repeat pair”, “show a break pair” or “show sequence gaps”. '+note].join('\n');
  }
  let items=valid,filter=pick?.[2],pos=0;
  if(named){
   const n=index(named[3])+1,after=named[1]==='after'||named[2]==='followed';
   if(!n||n>marks.length)return 'Choose an original entry from 1 to '+marks.length+'.';
   const p=pairs.find(x=>(after?x.from:x.to)===n);
   if(!p)return 'No '+(after?'later':'earlier')+' entry in this review.';
   if(p.reason)return 'I skipped entry '+p.from+' → '+p.to+' • '+p.reason+'. '+note;
   pos=items.indexOf(p);
  }else{
   const direction=move?.[1]||pick?.[1];
   if(move)filter=cursor.filter;
   if(!['repeat','break','start','clear'].includes(filter))filter='all';
   if(filter!=='all')items=valid.filter(p=>p.type===filter);
   if(!items.length)return 'No usable '+(filter==='all'?'transition':filter)+' pair. Say “show sequence gaps” to inspect skipped entries.';
   const current=cursor&&(cursor.filter||'all')===filter?cursor.pos:undefined;
   pos=direction==='last'?items.length-1:direction==='previous'?(current??items.length)-1:
    direction==='next'||direction==='another'?(current??-1)+1:0;
  }
  if(!items[pos])return 'No pair there. I kept your selection.';
  const {a,b}=items[pos];
  focus={a,b,sequence:{items,pos,filter:filter||'all'}};
  return sequenceText();
 }
 function followPair(q){
  const pair=/^compare (?:entries|trades|entry|trade) (\w+) (?:and|with|to|vs) (?:(?:entry|trade) )?(\w+)$/.exec(q);
  if(pair){
   focus=null;
   if(!shown)return 'Choose two entry numbers from this review.\n'+list();
   const a=marks[index(pair[1])],b=marks[index(pair[2])];
   if(!a||!b||a===b)return 'Choose two different entry numbers from 1 to '+marks.length+'.';
   if(a.out||b.out||a.match==null||b.match==null)return 'Choose two included entries with known marks. '+whyEntry([a,b].find(x=>x.out||x.match==null));
   focus={a,b,offset:null};
   return compare();
  }
  const named=/^(?:why (?:did you (?:choose|pick|count|include|skip|exclude) )?|explain )(?:(?:the )?(?:entry|trade) (?:number )?)(\w+)$/.exec(q);
  if(named){
   const x=marks[index(named[1])];
   if(!shown&&(!focus||!x||x!==focus.a&&x!==focus.b))return 'Here are the entry numbers for this review.\n'+list();
   return whyEntry(x);
  }
  if(!focus)return null;
  if(focus.context){
   const {pairs,pos}=focus.context;
   if(/^(?:(?:show|give) me )?(?:the )?(?:next|another|previous|first|last) (?:matched )?(?:example|pair|one)$/.test(q))
    return selectContrast(pairs,/previous/.test(q)?pos-1:/first/.test(q)?0:/last/.test(q)?pairs.length-1:pos+1);
   if(/^(?:why (?:those two|that pair|those entries|that one)|how did you (?:pick|choose) (?:them|those two|that one))$/.test(q))
    return 'I held the recorded '+(plan?'mood':'plan mark')+' constant and looked for opposite marks for “'+label+'”. '+contrastText();
  }
  if(/^(?:show me|compare (?:them|those(?: two)?|these two|the two|both)|what (?:changed|was different|is different)|what(?:'s| is) the difference)$/.test(q))return compare();
  if(/^(?:why (?:those two|that pair|those entries|that one)|how did you (?:pick|choose) (?:them|those two|that one))$/.test(q)){
   const {a,b,offset}=focus;
   return (offset===null?'You chose this pair. ':'I used the included marks in the review. ')+whyEntry(a)+(b?' '+whyEntry(b):' No contrasting mark is available.');
  }
  const which=/^(?:why|explain|show me) (?:the )?(first|second) (?:one|entry|trade)$/.exec(q);
  if(which)return which[1]==='first'?whyEntry(focus.a):focus.b?whyEntry(focus.b):'I have only one entry in focus.';
  if(/^(?:(?:show|give) me )?(?:another (?:example|pair|one)|(?:the )?next (?:example|pair))$/.test(q))
   return focus.offset===null?next(null,0,focus):next(null,focus.offset+1,focus.skip);
  return null;
 }
 // Keep close-time context inside the short-lived review. A busy afternoon
 // can contain many marks without being a pattern repeated across days.
 const periods=['overnight','morning','afternoon','evening'];
 const bounds=['00:00–05:59','06:00–11:59','12:00–17:59','18:00–23:59'];
 const dayNames=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const period=t=>periods[Math.floor(new Date(t).getHours()/6)];
 const days=rows=>new Set(rows.map(x=>new Date(x.closed).toDateString())).size;
 function contextHint(){
  const p=period(now()),n=days(hits().filter(x=>period(x.closed)===p));
  return n>=2?' Matches in this local time window span '+n+' dates. Ask “what about this time of day?”':'';
 }
 function timingReview(q){
  const all=/^(?:(?:show|compare|group|break down) (?:my |the )?(?:matches|entries|marks|pattern)(?: by)?|compare) (time of day|times of day|days of the week|weekdays and weekends|weekdays|dates)$/.exec(q);
  const selected=/^(?:what about|how about|show(?: me)?|does (?:it|this|that) (?:happen|show up)(?: more)?)(?: in| on| during| at)? (?:the )?(this time of day|this weekday|overnight|mornings?|afternoons?|evenings?|weekends?|weekdays?|sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?)$/.exec(q);
  const repeated=/^(?:is (?:this|it|that) (?:all )?(?:from )?(?:just )?one day|how many (?:different |distinct )?(?:days|dates) (?:did (?:it|that|this) (?:happen|show up)|were (?:those|there))|did (?:it|that|this) repeat across days)$/.test(q);
  if(!all&&!selected&&!repeated)return null;
  const rows=included(),matching=hits(),at=now();
  const note=(history.length?'Temporary edits included. ':'')+'Local close times only. These few entries cannot predict what happens next. '+footer;
  const count=items=>{
   const known=items.filter(x=>x.match!=null),yes=known.filter(x=>x.match),unknown=items.length-known.length;
   return (known.length?yes.length+' of '+known.length+' marked':'no known marks')+
    (unknown?', '+unknown+' unmarked':'')+(yes.length?' • matching '+(yes.length===1?'entry ':'entries ')+yes.map(x=>marks.indexOf(x)+1).join(', ')+' across '+days(yes)+(days(yes)===1?' date':' dates'):'');
  };
  const title=market+' • “'+label+'” • ';
  if(repeated||all?.[1]==='dates'){
   const dates=[...new Set(rows.map(x=>new Date(x.closed).toDateString()))];
   return title+matching.length+(matching.length===1?' match':' matches')+' across '+days(matching)+' distinct local '+(days(matching)===1?'date':'dates')+'.\n'+
    dates.map(d=>d+' — '+count(rows.filter(x=>new Date(x.closed).toDateString()===d))).join('\n')+'\n'+note;
  }
  const pick=selected?.[1].replace(/s$/,'');
  const target=pick==='this time of day'?period(at):pick==='this weekday'?dayNames[new Date(at).getDay()].toLowerCase():pick;
  const byPeriod=target?periods.includes(target):all[1].endsWith('of day');
  const weekend=target?['weekday','weekend'].includes(target):all[1]==='weekdays and weekends';
  const group=t=>byPeriod?period(t):weekend?([0,6].includes(new Date(t).getDay())?'weekend':'weekday'):dayNames[new Date(t).getDay()].toLowerCase();
  const name=g=>g[0].toUpperCase()+g.slice(1)+(byPeriod?' ('+bounds[periods.indexOf(g)]+')':'');
  const subset=g=>rows.filter(x=>group(x.closed)===g);
  if(!target){
   const groups=byPeriod?periods:weekend?['weekday','weekend']:dayNames.map(s=>s.toLowerCase());
   return title+'by '+all[1]+'.\n'+groups.filter(g=>subset(g).length).map(g=>name(g)+' — '+count(subset(g))).join('\n')+'\n'+note;
  }
  const inside=subset(target),outside=rows.filter(x=>group(x.closed)!==target);
  const line=items=>items.length?count(items):'no included entries';
  const enough=items=>days(items)>=2&&items.every(x=>x.match!=null);
  let comparison='I need complete marks on at least two dates in each group to compare shares.';
  if(enough(inside)&&enough(outside)){
   const share=items=>items.filter(x=>x.match).length/items.length;
   const delta=share(inside)-share(outside);
   comparison=delta===0?'The marked shares were equal.':'The marked share was '+(delta>0?'higher':'lower')+' in the selected group by '+Number((Math.abs(delta)*100).toFixed(1))+' percentage points.';
  }
  return title+name(target)+' — '+line(inside)+'.\nOther closes — '+line(outside)+'.\n'+comparison+' '+note;
 }
 // A user-selected benchmark belongs only to this review. Read the current
 // projection again after every edit, without loading or changing the journal.
 let target=null;
 function goalReview(q,question){
  const goal=/^(?:compare (?:my )?plan adherence (?:with|against|to)|(?:set|change) (?:my |the )?(?:review target|plan adherence target) to|(?:my )?(?:review target|plan adherence goal) is) (\d{1,3}) ?(?:%|percent|per cent)$/.exec(q);
  const trial=/^(?:what if (?:my |the )?(?:target|goal) (?:were|was)|what about|how about|make (?:it|that)) (\d{1,3}) ?(?:%|percent|per cent)$/.exec(q);
  const clear=/^(?:clear|forget|remove) (?:my |the )?review target$/.test(q);
  const status=/^(?:(?:show|review) (?:my |the )?review target|how close am i to (?:my |the )?(?:review )?target|am i (?:meeting|hitting) (?:my |the )?(?:review )?target)$/.test(q);
  const evidence=/^(?:which entries (?:count|counted) (?:toward|towards|for) (?:my |the )?target|show (?:the )?target evidence)$/.test(q);
  const dates=/^(?:check|compare|show) (?:my |the )?(?:review )?target by (?:day|date)$/.test(q);
  const next=/^what if i (follow|miss) (?:my |the )?plan (?:on|for) (?:the )?next (?:(one|two|three|four|five|[1-5]) )?(?:entries|entry|trades?|marks?)$/.exec(q);
  const path=/^how many (?:more )?(?:followed marks|plan follows|entries|marks) (?:would i need|do i need|to reach (?:my |the )?target)$/.test(q);
  const count=/^(?:how many (?:can i miss|do i need to follow) (?:in|of) (?:the )?next five|what would (?:my |the )?target mean (?:over|for) (?:the )?next five)$/.test(q);
  if(!goal&&!status&&!clear&&!(target&&(trial||evidence||dates||next||path||count)))return null;
  if(clear){
   if(question)return 'Clearing the review target would leave your marks and saved goals alone. Nothing changed.';
   target=null;return 'Review target cleared. Your saved goals are unchanged. '+footer;
  }
  const pct=goal||trial?Number((goal||trial)[1]):target;
  if(!pct||pct>100)return 'Choose a review target from 1% to 100%. For example, “set my review target to 80%”. Nothing changed.';
  const preview=!!(goal||trial)&&(question||q.startsWith('what ')||q.startsWith('how '));
  if(!preview)target=pct;
  const rows=included().map(linked);
  const note=(history.length?'Temporary edits included. ':'')+(preview?'Comparison only. The review target is unchanged. ':'')+footer;
  const header=market+' • '+pct+'% plan adherence • this review only.';
  const needed=n=>Math.ceil(n*pct/100);
  const follow=r=>r.missed===false,unknown=r=>r.missed==null;
  const report=items=>{
   const n=items.length,k=items.filter(follow).length,m=items.filter(unknown).length,min=needed(n);
   const rate=x=>Number((100*x/n).toFixed(1))+'%';
   return k+' of '+n+' followed'+(m?', '+m+' unmarked ('+rate(k)+' to '+rate(k+m)+')':' ('+rate(k)+')')+'. '+
    (k>=min?'Target met.':k+m<min?'Below target.':'Undecided until missing marks are checked.')+' Needs '+min+' of '+n+'.';
  };
  if(evidence){
   shown=true;
   const ids=items=>items.map(r=>r.n).join(', ')||'none';
   return [header,'Followed • '+ids(rows.filter(follow)),'Missed • '+ids(rows.filter(r=>r.missed===true)),
    'Unmarked • '+ids(rows.filter(unknown)),'Excluded • '+ids(marks.map(linked).filter(r=>r.x.out)),note].join('\n');
  }
  if(dates){
   const groups=new Map();
   for(const r of rows){
    const key=new Date(r.x.closed).toDateString();
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(r);
   }
   return [header,...Array.from(groups,([day,set])=>day+' • '+report(set)),'Each local date is a separate check.',note].join('\n');
  }
  if(count)return [header,'Across five new marks, at least '+needed(5)+' would need to say followed. At most '+(5-needed(5))+' could say missed. This is a calculation, not a recommendation to trade.',note].join('\n');
  if(next||path){
   const window=n=>[...Array.from({length:n},()=>({missed:next?.[1]==='miss'})),...rows].slice(0,5);
   const tied=n=>n<5&&rows.length>5-n&&rows[4-n].x.closed===rows[5-n].x.closed;
   if(path){
    if(rows.some(unknown))return header+' Check the unmarked entries first. Say “show target evidence”. '+note;
    for(let n=0;n<=5;n++){
     if(tied(n))return header+' Tied closes make the rolling cutoff unclear. Ask about five new marks instead. '+note;
     const items=window(n);
     if(items.filter(follow).length>=needed(items.length))return [header,n?'First qualifying window after '+n+' hypothetical followed marks.':'Already meets the target.',
      report(items),'I keep up to five entries, dropping the oldest first. This is a scenario, not a trade count to aim for.',note].join('\n');
    }
   }
   if(!next[2]&&/(?:entries|trades|marks)$/.test(q))return 'Choose one to five hypothetical entries. '+note;
   const n=index(next[2]||'one')+1;
   if(tied(n))return header+' Tied closes make the rolling cutoff unclear. '+note;
   const displaced=rows.slice(5-n).map(r=>r.n);
   return [header,'Hypothetical only • '+n+' new '+(next[1]==='miss'?'missed':'followed')+' marks. '+report(window(n)),
    'Original entries leaving the five-entry window • '+(displaced.join(', ')||'none')+'.',note].join('\n');
  }
  return [header,report(rows),'Ask “show target evidence”, “check my target by day” or “how many more followed marks do I need?”.',note].join('\n');
 }
 // Historical comparisons are a projection of the same journal read. Never
 // refill excluded rows or attach journal IDs and free text to the review.
 let windowSize=0;
 function progressReview(q,question){
  const open=/^(?:show|check|compare|review)(?: me)? (?:my |the )?(?:pattern progress|progress on this pattern|journal progress|progress windows)$/.test(q);
  const size=/^(?:compare (?:the |my )?(?:last|latest|newest) |use (?:groups of |windows of )?)(two|three|four|five|\d{1,2})(?: trades| entries| marks)?(?: (?:with|to|against) (?:the )?(?:previous|prior|preceding)(?: (two|three|four|five|\d{1,2}))?(?: trades| entries)?)?(?: instead)?$/.exec(q);
  const explicit=size&&(windowSize||/\b(?:windows|groups|previous|prior|preceding)\b/.test(q));
  const windows=/^(?:which (?:windows|group sizes) (?:can i compare|are available)|show (?:the )?available progress windows)$/.test(q);
  const evidence=/^(?:show|list|read)(?: me)? (?:the )?(progress evidence|(?:earlier|previous|latest|recent) group|missing progress marks|progress matches|progress exceptions)$/.exec(q);
  const sensitivity=/^(?:could (?:missing|unknown) marks (?:change|reverse) (?:this|that|the result)|show (?:the )?progress (?:range|bounds)|how certain is (?:the |this )?change)$/.test(q);
  const reflect=/^(?:give me (?:a |one )?progress (?:question|exercise)|what (?:can|should) i (?:reflect on|learn from this comparison)|compare (?:the )?exceptions)$/.test(q);
  const trial=/^what if (?:all |the |all the )?(?:missing|unknown) marks (?:were |are )?(matches|non[- ]matches|different|matched|matched only (?:before|after))$/.exec(q);
  const clear=/^(?:close|end|clear) (?:this |my |the )?progress comparison$/.test(q);
  const repeat=/^(?:repeat|show) (?:the |my )?progress comparison$/.test(q);
  if(!open&&!explicit&&!windows&&!(windowSize&&(evidence||sensitivity||reflect||trial||clear||repeat)))return null;
  if(clear){
   if(question)return 'That would close the comparison only. Nothing changed.';
   windowSize=0;return 'Progress comparison closed. '+footer;
  }
  if(history.length)return 'Restore the original marks before comparing progress. Temporary changes are separate from the recorded entries.';
  const all=original.concat(older);
  const tied=i=>i===all.length?tiedEnd:all[i-1]?.closed===all[i]?.closed;
  const sizes=[2,3,4,5].filter(n=>all.length>=n*2&&!tied(n)&&!tied(n*2));
  const options=sizes.length?'Comparable group sizes • '+sizes.join(', ')+'.':'No two groups of at least two entries have clear time boundaries.';
  if(windows||!sizes.length)return options+' I use consecutive groups without splitting equal close times.';
  const count=w=>numbers.indexOf(w)+1||Number(w);
  const n=explicit?count(size[1]):open?sizes.at(-1):windowSize;
  if(explicit&&size[2]&&n!==count(size[2]))return 'Choose two groups of the same size. '+options;
  if(!sizes.includes(n))return (n<2||n>5?'Choose a size from two to five.':n*2>all.length?'I need '+(n*2)+' entries but have '+all.length+'.':'That would split entries with the same close time.')+' '+options;
  windowSize=n;
  const newer=all.slice(0,n),before=all.slice(n,n*2);
  const stats=items=>{
   const hits=items.filter(r=>r.match===true).length,missing=items.filter(r=>r.match==null).length;
   return {hits,missing,high:hits+missing};
  };
  const a=stats(before),b=stats(newer);
  const header=market+' • “'+label+'” • two groups of '+n+'. ';
  const limits='Only the recorded marks are compared. They cannot establish cause or trading results.';
  if(evidence){
   const mode=evidence[1],list=(name,group)=>{
    const rows=group.filter(r=>mode==='missing progress marks'?r.match==null:mode==='progress matches'?r.match===true:mode==='progress exceptions'?r.match===false:true);
    return name+' • '+(rows.map(r=>r.when+' — '+(r.match==null?'unknown':r.match?'match':'different')).join(', ')||'none');
   };
   return [header+'Newest first within each group.',...(/latest|recent/.test(mode)?[]:[list('Earlier',before)]),
    ...(/earlier|previous/.test(mode)?[]:[list('Latest',newer)]),footer].join('\n');
  }
  const result=(old,current)=>current===old?'The counts are equal.':Math.abs(current-old)+' '+(current<old?'fewer':'more')+' matching '+(Math.abs(current-old)===1?'entry':'entries')+'.';
  if(trial){
   const old=/^(?:matches|matched|matched only before)$/.test(trial[1])?a.high:a.hits;
   const current=/^(?:matches|matched|matched only after)$/.test(trial[1])?b.high:b.hits;
   return header+'Hypothetical only • earlier '+old+', latest '+current+'. '+result(old,current)+' '+footer;
  }
  if(reflect){
   const first=before.find(x=>x.match===true),later=newer.find(x=>x.match===false);
   const fallback=before.find(x=>x.match===false),again=newer.find(x=>x.match===true);
   const pair=first&&later?[first,later]:fallback&&again?[fallback,again]:null;
   if(!pair)return header+'I need a known match and a different mark in opposite groups for a contrast. Which detail would you want to record next time?';
   const describe=r=>r.when+' ('+(r.match?'match':'different')+')';
   return header+'Compare '+describe(pair[0])+' with '+describe(pair[1])+'. '+
    (plan?'Which planned step differed, and what would help you notice it earlier?':'What happened just before each entry, and what did you notice first?')+' '+footer;
  }
  const gap=a.missing+b.missing,low=b.hits-a.high,high=b.high-a.hits;
  const certainty=!gap?result(a.hits,b.hits):high<0?'Fewer matches even if every missing recent mark matched.':
   low>0?'More matches even if every missing earlier mark matched.':'The missing marks leave the direction uncertain.';
  if(sensitivity)return header+(gap?'Possible change in matches • '+low+' to '+high+'. ':'All marks are known. ')+certainty+' '+limits;
  const report=s=>s.hits+' of '+n+' matched'+(s.missing?' ('+s.missing+' unknown)':'');
  return header+'Earlier • '+report(a)+'. Latest • '+report(b)+'. '+certainty+' '+limits+
   ' Ask “show progress evidence” or “give me a progress question”.';
 }
 function respond(q,question){
  // Keep the original five-versus-five trend question on its existing route.
  const comparison=/^compare the last five (?:to|with) (?:the )?(?:previous|prior) (?:five|5)(?: trades)?$/.test(q)?null:progressReview(q,question);
  if(comparison)return comparison;
  const benchmark=goalReview(q,question);
  if(benchmark)return benchmark;
  const timing=timingReview(q);
  if(timing)return timing;
  const spacing=spacingReview(q);
  if(spacing)return spacing;
  const seq=sequenceReview(q);
  if(seq)return seq;
  const linkedAnswer=linkedReview(q);
  if(linkedAnswer)return linkedAnswer;
  const paired=followPair(q);
  if(paired)return paired;
  focus=null;
  if(/^(?:(?:show|list|review|read)(?: me)? (?:the |those |my )?(?:journal marks|marks|entries you counted|review entries|pattern evidence)|which entries counted)$/.test(q))return list();
  if(/^(?:does (?:that|it|this|the pattern) still count|does (?:that|it|this) still qualify|how many (?:marks|matches) (?:are left|remain))$/.test(q))return summary();
  if(/^(?:why three marks|how sensitive is (?:that|this|it)|would one (?:change|correction|mistake) (?:matter|change (?:that|this|it)))$/.test(q)){
   const n=hits().length;
   return 'I flag three matching marks in up to five recent entries. This is a review prompt, not a prediction. '+
    (n>=3?'Changing '+(n-2)+' matching '+(n===3?'mark':'marks')+' to a non-match would put this below the threshold.':
      included().length<3?'Fewer than three entries are included.':'It would take '+(3-n)+' more matching '+(n===2?'mark':'marks')+' to reach that threshold.');
  }
  if(/^(?:what (?:should|can) i compare|which (?:two )?entries should i (?:compare|review)|give me a review question)$/.test(q))return next();
  if(/^(?:undo (?:the |my )?(?:last )?review (?:change|edit|correction)|restore (?:the )?original (?:marks|review))$/.test(q)){
   if(question||!history.length)return question?'Ask directly to change the review. '+footer:'No review edits to undo. '+footer;
   if(q.startsWith('restore')){marks=original;history.length=0;}
   else marks=history.pop();
   return list();
  }
  const select=/^(exclude|skip|include|restore|put back) (?:entry|trade) (?:number )?(\w+)(?: (?:from|in|to) (?:this|the) review)?$/.exec(q);
  const change=/^(?:for (?:this|the) review,? )?(?:mark|count|correct) (?:entry|trade) (?:number )?(\w+) (?:as|to) (followed|plan followed|missed|plan not followed|unmarked|a match|not a match)(?: in (?:this|the) review)?$/.exec(q);
  if(!select&&!change)return null;
  if(!shown)return 'Use the numbers in this review and repeat the correction.\n'+list();
  if(question)return 'Ask directly to change the review. '+footer;
  const i=index(select?select[2]:change[1]);
  if(!marks[i])return 'Choose entry 1 to '+marks.length+' from the original review.';
  const old=marks[i],row={...old};
  if(select?.[1]==='restore')Object.assign(row,original[i]);
  else if(select)row.out=['exclude','skip'].includes(select[1]);
  else{
   if(!plan&&/followed|missed/.test(change[2]))return 'This review is about “'+label+'”. Use “a match”, “not a match” or “unmarked”.';
   if(old.out)return 'Include entry '+(i+1)+' before correcting its mark.';
   row.match=change[2]==='unmarked'?null:['followed','plan followed','not a match'].includes(change[2])?false:true;
  }
  if(row.out===old.out&&row.match===old.match)return 'That entry is already counted that way. '+summary();
  if(row.out&&included().length===1)return 'Keep at least one entry in the review. '+footer;
  if(history.length===10)return 'Restore the original marks before making more review changes. '+footer;
  history.push(marks);
  marks=marks.slice();marks[i]=row;
  return list();
 }
 const resume=()=>focus?summary()+'\n'+compare()+'\n'+footer:list();
 const progress=()=>included().length+' of '+marks.length+' entries included. '+history.length+' temporary edits.'+(focus?' Comparing entries.':'');
 return {respond,summary,next,list,resume,progress,contextHint,edited:()=>history.length>0};
}
function create({u,store,desk,world,now=()=>Date.now()}){
 const KEY='aureum.saturn.proactive.v1:'+u;
 let pauseList=null,spacingPage=null;
 let last=null,heldReview=null,reviewToken=null,asleep=false,generation=0,decision=null,feedbackPage=null,heldFeedback=null;
 const day=()=>{const d=new Date(now());return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY);};
 const legacySettings=new WeakSet();
 const load=(strict=false,allowNew=false)=>{const s={quiet:false,off:{},day:0,told:{},mine:[]};try{const raw=store().getItem(KEY),r=JSON.parse(raw);if(r&&typeof r==='object'&&!Array.isArray(r)){Object.assign(s,r);if(!Object.hasOwn(r,'mine'))legacySettings.add(s);}else if(strict&&!(allowNew&&raw===null))return null;}catch{if(strict)return null;}
  if(!s.off||typeof s.off!=='object')s.off={};if(!s.told||typeof s.told!=='object')s.told={};if(!Array.isArray(s.mine))s.mine=[];return s;};
 const save=s=>{try{
  // Avoid adding an empty ownership list to older settings during an unrelated edit.
  if(Array.isArray(s.mine)&&!s.mine.length&&legacySettings.has(s)){
   const {mine,...rest}=s;s=rest;
  }
  store().setItem(KEY,JSON.stringify(s));return true;}catch{return false;}};
 const pendingUntil=(s,k)=>{const t=s.snoozes?.[k];return Number.isSafeInteger(t)&&t>now()?t:0;};
 const paused=s=>Number.isSafeInteger(s.resumeDay)&&s.resumeDay>day()||!!pendingUntil(s,'all');
 const excluded=(s,k)=>s.off[k]||!!pendingUntil(s,k);
 const priority=s=>Object.hasOwn(KEYS,s.first)?s.first:null;
 // These are explicit, market-specific ordering preferences. Silence, opens,
 // journal edits and general praise never count as feedback. Store no message
 // content or prices. Explicit global priority always has the first slot.
 const marketKey=k=>typeof k==='string'&&/^[a-z0-9._/-]{1,40}$/i.test(k);
 function ratings(s,t=now()){
  const seen=new Set(),out=[];
  if(!Array.isArray(s.remarkOrder))return out;
  for(const r of s.remarkOrder.slice(0,60)){
   if(!marketKey(r?.market)||typeof r.kind!=='string'||!Object.hasOwn(KEYS,r.kind)||
      ![1,-1].includes(r.direction)||!Number.isSafeInteger(r.at)||t<r.at||t-r.at>=FRESH)continue;
   const id=r.market+'|'+r.kind;
   if(seen.has(id))continue;
   seen.add(id);out.push({market:r.market,kind:r.kind,direction:r.direction,at:r.at});
  }
  return out;
 }
 // Explicit spacing feedback is scoped to a single market and topic. It
 // never affects delivery of a fired alert or schedules a new notification.
 function marketSpacing(s){
  const rows=[],seen=new Set(),t=now(),today=day();
  for(const r of Array.isArray(s.marketSpacing)?s.marketSpacing.slice(0,60):[]){
   if(!marketKey(r?.market)||typeof r.kind!=='string'||!Object.hasOwn(KEYS,r.kind)||
      !Number.isSafeInteger(r.at)||r.at>t||t-r.at>=FRESH||
      !Number.isInteger(r.days)||r.days<2||r.days>30||
      !Number.isSafeInteger(r.last)||r.last>today||today-r.last>31)continue;
   const id=r.market+'|'+r.kind;
   if(seen.has(id))continue;
   seen.add(id);
   rows.push({market:r.market,kind:r.kind,days:r.days,last:r.last,at:r.at});
  }
  return rows;
 }
 function spacingDetail(r){
  const left=r.last+r.days-day(),end=new Date(now());
  end.setHours(0,0,0,0);end.setDate(end.getDate()+left);
  const expiry=r.at+FRESH;
  const status=left<=0?'Spacing allows it today.':expiry<end.getTime()?'The rule expires before the next spacing window.':
    'Spacing blocks this topic for '+left+' more local day'+(left===1?'':'s')+', until '+date(end.getTime())+'.';
  return KEYS[r.kind]+' remarks on '+desk.name(r.market)+' — at least '+r.days+' calendar days apart. '+status+
    ' Expires '+date(expiry)+' at '+clock(expiry)+' local time.';
 }
 function spacingReasons(s,r){
  const pause=pendingUntil(s,r.kind),limit=topicBudget(s,r.kind);
  const reasons=[s.muted&&'This device is muted.',s.quiet&&'Unprompted remarks are off.',paused(s)&&'All remarks are temporarily paused.',
    quietWindow(s),s.off[r.kind]&&'This topic is disabled.',pause&&'This topic is snoozed until '+date(pause)+' at '+clock(pause)+'.',
    s.day===day()&&'Today’s daily slot is already used.',limit?.full&&limit.text].filter(Boolean);
  return (reasons.length?'Other limits — '+reasons.join(' '):'No other general or topic limit is blocking it right now.')+
    ' A fresh eligible source is still required. No reminder is scheduled.';
 }
 function spacingReview(s,rows,filter='all',start=0,at=now(),undo=null){
  const visible=rows.filter(r=>filter==='all'||filter===r.kind||
    (filter==='blocked'&&r.last+r.days>day())||(filter==='available'&&r.last+r.days<=day()));
  const size=5;
  start=Math.max(0,Math.min(start,Math.floor((visible.length-1)/size)*size));
  const page=visible.slice(start,start+size);
  spacingPage={at,day:day(),key:JSON.stringify(rows),filter,start,page,undo};
  const lines=page.map((r,i)=>(start+i+1)+'. '+spacingDetail(r));
  if(!page.length)lines.push(rows.length?'No rules match this spacing filter.':'No active market remark spacing.');
  if(visible.length>size)lines.push('Page '+(start/size+1)+' of '+Math.ceil(visible.length/size)+'. Say “next spacing page” or “previous spacing page”.');
  if(page.length)lines.push('Other limits still apply. Try “explain spacing '+(start+1)+'”, “set spacing '+(start+1)+' to 7 days” or “remove spacing '+(start+1)+'”.');
  if(undo)lines.push('Say “undo spacing edit” to restore the prior rule.');
  return {text:lines.join('\n')};
 }
 function spacingCommand(q,raw,recent,view){
  const filter=/^(?:show|list) (?:my |the )?(blocked|available|journal|news|release|price alert|alert) market spacing$/.exec(q);
  const move=/^(next|previous|first) spacing page$/.exec(q);
  const edit=/^(explain|show|remove|clear|set|change|preview) (?:market )?spacing (?:rule |number )?(\d{1,2}|one|two|three|four|five)(?: (?:to |at )?(\d{1,2}|two|three|five|seven|ten|fourteen|thirty) days)?$/.exec(q);
  const restore=/^undo (?:that |the |my )?(?:market )?spacing edit$/.test(q);
  const often=/^(?:that(?:'s| is| was) too often|too often|you (?:mention|suggest|show) (?:this|that) too often|this (?:remark|suggestion) is too repetitive)$/.test(q);
  const set=/^(?:space (?:these|those|similar) (?:remarks|suggestions) (\w+) days apart|(?:only )?(?:mention|show|suggest) (?:this|that)(?: once)? every (\w+) days|(?:only )?(?:mention|show|suggest) (?:this|that) (once a week|weekly|every other day)) (?:on|for) this (?:market|chart)$/.exec(q);
  const list=/^(?:show|list|explain) (?:my |the )?market (?:remark |suggestion )?spacing$/.test(q);
  const clear=/^(?:clear|forget|reset) (all market (?:remark |suggestion )?spacing|spacing for this (?:remark|suggestion))$/.exec(q);
  const undo=/^undo (?:that |the |my )?(?:market |remark |suggestion )?spacing(?: change)?$/.test(q);
  if(!set&&!often&&!list&&!clear&&!undo&&!filter&&!move&&!edit&&!restore||often&&!recent)return null;
  if(!here())return {text:'Sign back in to manage remark spacing.'};
  const s=load(true,true),trial=/[?？]/.test(raw)||/\b(?:can|could|would|will) you\b/i.test(raw);
  if(!s)return {text:'I couldn’t read your preferences. Nothing changed.'};
  const rows=marketSpacing(s),all=clear?.[1].startsWith('all');
  const name=r=>KEYS[r.kind]+' remarks on '+desk.name(r.market);
  const describe=spacingDetail;
  if(list||filter)return spacingReview(s,rows,!filter?'all':['blocked','available'].includes(filter[1])?filter[1]:topicName(filter[1]));
  const persist=next=>{
   if(next.length)s.marketSpacing=next;else delete s.marketSpacing;
   if(!here()||!save(s))return false;
   generation++;
   return true;
  };
  const failed={text:'I couldn’t save that spacing on this device. Nothing changed.'};
  if(move||edit||restore){
   if(!view||view.day!==day()||now()<view.at||now()-view.at>=120000||view.key!==JSON.stringify(rows))
    return {text:'Say “show market spacing” to confirm the current numbers. Nothing changed.'};
   spacingPage=view;
   if(move){
    const start=move[1]==='first'?0:view.start+(move[1]==='next'?5:-5);
    return spacingReview(s,rows,view.filter,start,view.at,view.undo);
   }
   let next,summary;
   if(restore){
    if(!view.undo)return {text:'No spacing edit to undo in this review.'};
    next=view.undo;
    if(marketSpacing({marketSpacing:next}).length!==next.length)return {text:'A previous rule expired. Nothing changed.'};
    summary='Restore the preceding spacing settings.';
   }else{
    const number=x=>({one:1,two:2,three:3,four:4,five:5,seven:7,ten:10,fourteen:14,thirty:30}[x]??Number(x));
    const row=view.page[number(edit[2])-view.start-1];
    if(!row)return {text:'Use a rule number on the displayed spacing page. Nothing changed.'};
    const i=rows.findIndex(r=>r.market===row.market&&r.kind===row.kind);
    if(i<0)return {text:'Review the current spacing rules first.'};
    if(['show','explain'].includes(edit[1])&&!edit[3])return {text:describe(row)+' '+spacingReasons(s,row)};
    if(['remove','clear'].includes(edit[1])&&!edit[3]){
     next=rows.filter((_,j)=>j!==i);
     summary='Remove spacing for '+name(row)+'. '+spacingReasons(s,row);
    }else if(['set','change','preview'].includes(edit[1])&&edit[3]){
     const days=number(edit[3]);
     if(days<2||days>30)return {text:'Choose 2 to 30 calendar days. Nothing changed.'};
     if(days===row.days)return {text:'Already set. '+describe(row)};
     next=rows.slice();next[i]={...row,days};
     summary='Interval '+row.days+' → '+days+' days. '+describe(next[i])+' '+spacingReasons(s,row);
    }else return {text:'Specify one interval or one removal. Nothing changed.'};
   }
   if(trial||edit?.[1]==='preview')return {text:'Preview only. '+summary+' Nothing changed.'};
   if(!persist(next))return failed;
   const updated=spacingReview(s,next,view.filter,view.start,view.at,restore?null:rows);
   return {text:(restore?'Restored the prior spacing settings. ':'Saved. '+summary+' ')+'Original expiry dates are unchanged.\n'+updated.text};
  }
  if(all){
   if(trial)return {text:'That would clear '+rows.length+' market spacing rules. Nothing changed.'};
   if(!persist([]))return failed;
   if(last){delete last.spacingEdit;delete last.spacingAtDelivery;}
   return {text:'Cleared all market spacing. Topic limits and priority settings are unchanged.'};
  }
  if(!recent||!marketKey(recent.market)||recent.day!==day()||s.day!==day()||s.told[recent.id]!==recent.day||
     blocked(s)||excluded(s,recent.kind)||recent.valid&&!recent.valid(s))
    return {text:'I need a recent, active suggestion on this market. Nothing changed.'};
  const {market,kind}=recent,match=r=>r.market===market&&r.kind===kind,prior=rows.find(match);
  if(often){
   const next=[3,7,14,30].find(n=>n>(prior?.days||0));
   return {text:(prior?describe(prior):'No market spacing is set for '+name(recent)+'.')+' '+
    (next?'Say “only mention this every '+next+' days on this market” for a 30-day preference.':'This is already the longest interval.')+' Nothing changed.'};
  }
  const priorEdit=recent.spacingEdit;
  if(undo&&!priorEdit)return {text:'There is no recent spacing change to undo.'};
  if(JSON.stringify(prior)!==JSON.stringify(priorEdit?priorEdit.current:recent.spacingAtDelivery))
   return {text:'The spacing changed or expired. Check “show market spacing”. Nothing changed.'};
  const value=set?.[1]||set?.[2],days=set?.[3]?set[3]==='every other day'?2:7:
   ({two:2,three:3,four:4,five:5,seven:7,ten:10,fourteen:14,thirty:30}[value]??Number(value));
  if(set&&(!Number.isInteger(days)||days<2||days>30))return {text:'Choose a spacing of 2 to 30 calendar days. Nothing changed.'};
  const current=undo?priorEdit.prior:clear?undefined:{market,kind,days,last:recent.day,at:now()};
  if(prior?.days===current?.days&&!undo)return {text:(prior?describe(prior):'No matching spacing rule.')+' Nothing changed.'};
  const next=rows.filter(r=>!match(r));
  if(current)next.unshift(current);
  if(next.length>60)return {text:'There are already 60 market spacing rules. Nothing changed.'};
  const detail=current?describe(current):'Remove spacing for '+name(recent)+'.';
  if(trial)return {text:'Preview only. '+detail+' Nothing changed.'};
  if(!persist(next))return failed;
  recent.spacingEdit=undo?null:{prior:priorEdit?priorEdit.prior:prior,current};
  return {text:(undo?'Undid the spacing change. ':'Saved on this device. ')+detail+' Fired alerts and reminders are unchanged.'+(undo?'':' Say “undo spacing” to reverse it.')};
 }
 function ranking(s,market){
  const fixed=priority(s),local=s.ignoreRemarkOrder?[]:ratings(s).filter(x=>x.market===market);
  const score=k=>fixed===k?2:local.find(x=>x.kind===k)?.direction||0;
  const order=Object.keys(KEYS).sort((a,b)=>score(b)-score(a));
  return {fixed,local,order,key:JSON.stringify([fixed,!!s.ignoreRemarkOrder,local])};
 }
 const orderNames=rank=>rank.order.map(k=>KEYS[k]).join(', ');
 function rationale(rank){
  const lines=[];
  if(rank.fixed)lines.push('You put '+KEYS[rank.fixed]+' first across markets.');
  for(const r of rank.local)lines.push('For '+desk.name(r.market)+' you asked for '+(r.direction>0?'more':'fewer')+' '+KEYS[r.kind]+' remarks.'+
   (rank.fixed===r.kind?' The global priority wins.':''));
  return lines.join(' ');
 }
 // Numbered edits refer to the displayed list, never to a recent remark or
 // another tab's reordered preferences. A correction keeps the old deadline.
 const pageSize=6;
 const listKey=(s,rows)=>JSON.stringify([rows,!!s.ignoreRemarkOrder,priority(s)]);
 function showFeedback(s,rows,page=0,at=now(),undo=null){
  heldFeedback=null;
  const pages=Math.max(1,Math.ceil(rows.length/pageSize));
  const start=Math.max(0,Math.min(page,pages-1))*pageSize;
  feedbackPage={key:listKey(s,rows),at,start,undo};
  const lines=rows.length?[(s.ignoreRemarkOrder?'Paused. Say “resume remark feedback”. ':'')+'Your market preferences on this device expire after 30 days.',
   ...rows.slice(start,start+pageSize).map((r,i)=>(start+i+1)+'. '+desk.name(r.market)+' — '+KEYS[r.kind]+(r.direction>0?' earlier':' later')+
    ' until '+date(r.at+FRESH)+' at '+clock(r.at+FRESH)+' local time.'),
   'Say “explain feedback '+(start+1)+'”, “move feedback '+(start+1)+' earlier” or “reset feedback '+(start+1)+'”.',
   'Say “clear remark feedback” to forget them.']:['No active market feedback for proactive remarks.'];
  if(pages>1)lines.push('Page '+(start/pageSize+1)+' of '+pages+'. Say “next feedback page” or “previous feedback page”.');
  if(rows.length)lines.push('Try “preview feedback '+(start+1)+' '+(rows[start].direction>0?'later':'earlier')+(rows[start+1]?' and '+(start+2)+' '+(rows[start+1].direction>0?'later':'earlier'):'')+'” to compare before saving.');
  if(undo)lines.push('Say “undo preference edit” to restore the previous setting.');
  if(rows.length>=3)lines.push('Ask “which feedback differs across markets?” to check for exceptions.');
  if(rows.length||undo)lines.push('Say “pause feedback review” to keep your place while changing topics.');
  return {text:lines.join('\n')};
 }
 // Park only an explicit review, never the setting that controls whether
 // feedback affects suggestions. Keep both original expiry clocks intact.
 function feedbackSnapshot(view){
  if(!view||!signedIn())return null;
  const s=load(true),t=now(),elapsed=t-view.at;
  if(!s||!Number.isFinite(elapsed)||elapsed<0||elapsed>=120000)return null;
  const rows=ratings(s,t);
  if((!rows.length&&!view.undo)||view.key!==listKey(s,rows))return null;
  const originals=view.undo?.rows||rows;
  if(ratings({remarkOrder:originals},t).length!==originals.length)return null;
  const remainingMs=Math.min(120000-elapsed,...originals.map(r=>r.at+FRESH-t));
  return {s,rows,remainingMs};
 }
 function pausedFeedback(){
  const held=heldFeedback;
  if(!held)return null;
  const snapshot=feedbackSnapshot(held.view);
  if(held!==heldFeedback)return null;
  if(!snapshot){heldFeedback=null;return null;}
  return {remainingMs:snapshot.remainingMs,token:held.token};
 }
 function feedbackReviewCommand(q,raw){
  const m=/^(pause|hold|resume|continue|return to|go back to|discard|end|cancel) (?:the |my |this |that )?(?:paused )?(?:(?:remark |suggestion )?feedback (?:review|list)|preference review)$/.exec(q);
  if(!m)return null;
  const held=heldFeedback,view=held?.view||feedbackPage;
  const snapshot=feedbackSnapshot(view);
  if(!snapshot||held!==heldFeedback||(!held&&feedbackPage!==view)){
   if(held===heldFeedback)heldFeedback=null;
   if(feedbackPage===view)feedbackPage=null;
   return {text:'No current feedback review. Say “show remark feedback” to see the latest list.'};
  }
  if(/[?？]/.test(raw))return {text:'The feedback review is '+(held?'paused':'open')+'. Ask directly to change it.'};
  if(['discard','end','cancel'].includes(m[1])){
   feedbackPage=heldFeedback=null;
   return {text:'Discarded the feedback review. Saved preferences are unchanged.'};
  }
  if(['pause','hold'].includes(m[1])){
   if(!held)heldFeedback={view,token:Object.freeze(Object.create(null))};
   feedbackPage=null;
   return {text:'Feedback review paused on page '+(view.start/pageSize+1)+'. Say “resume feedback review” within '+Math.ceil(snapshot.remainingMs/1000)+' seconds. Suggestion settings are unchanged.'};
  }
  if(!held)return {text:'No current paused feedback review. This feedback review is already open.'};
  const result=showFeedback(snapshot.s,snapshot.rows,view.start/pageSize,view.at,view.undo);
  if(view.trial){
   feedbackPage.trial=view.trial;
   result.text+='\n'+tryFeedback('show feedback preview','',feedbackPage).text;
  }
  return result;
 }
 // Match the suggestion gates without touching quotes, journal data or alerts.
 // Comparing a preference is never permission to fetch a new suggestion.
 function feedbackAvailability(s){
  const quiet=quietWindow(s),used=s.day===day(),pausedAll=!!blocked(s);
  const topics=Object.keys(KEYS),muted=topics.filter(k=>excluded(s,k));
  const caps=topics.map(k=>[k,topicBudget(s,k)]).filter(([,cap])=>cap?.full);
  const eligible=k=>!muted.includes(k)&&!caps.some(([topic])=>topic===k);
  const reasons=[];
  if(pausedAll)reasons.push('General remarks are paused.');
  if(quiet)reasons.push(quiet);
  if(used)reasons.push('Today’s remark has already been delivered.');
  if(muted.length)reasons.push('Muted or snoozed — '+muted.map(k=>KEYS[k]).join(', ')+'.');
  for(const [,cap] of caps)reasons.push(cap.text);
  const first=rank=>pausedAll||quiet||used?null:rank.order.find(eligible)||null;
  return {first,reasons,signature:JSON.stringify([day(),reasons])};
 }
 // A trial contains displayed row numbers and directions only. Rebuild the
 // ranking from the current account on every turn, including confirmation.
 // A page contains at most six edits. Inspect the subsets together, since
 // two individually dispensable changes may still need one of them kept.
 function minimalFeedback(s,rows,trial,availability,full){
  const entries=trial.edits.slice().sort(([a],[b])=>a-b);
  const markets=[...new Set(entries.map(([i])=>rows[i].market))];
  const outcome=keep=>{
   const changes=new Map(keep);
   const remarkOrder=rows.flatMap((r,i)=>!changes.has(i)?[r]:changes.get(i)?[{...r,direction:changes.get(i)}]:[]);
   return markets.map(m=>{
    const rank=ranking({...s,remarkOrder},m);
    return full?orderNames(rank):KEYS[availability.first(rank)]||null;
   });
  };
  const goal=outcome(entries),same=other=>other.every((x,i)=>x===goal[i]);
  if(!full&&goal.some(x=>!x))return {text:['No first topic is eligible right now. Try “fewest edits for the full order”.',...availability.reasons].join('\n')};
  let size=entries.length,choices=[];
  for(let mask=0;mask<(1<<entries.length);mask++){
   const subset=entries.filter((_,i)=>mask&(1<<i));
   if(subset.length>size||!same(outcome(subset)))continue;
   if(subset.length<size){size=subset.length;choices=[];}
   choices.push(subset);
  }
  const lines=[full?'Matching the proposed full priority order.':'Matching the first eligible topic only. Later choices may differ.',
   ...markets.map((m,i)=>desk.name(m)+' • '+goal[i]+'.')];
  if(!size)lines.push('No edits needed. Your current preferences already give that result. Say “discard feedback preview” to leave them unchanged.');
  else{
   const required=entries.filter(([i])=>choices.every(set=>set.some(([n])=>n===i)));
   lines.push('Minimum • '+size+' of '+entries.length+' edits. Required in every minimum option • '+(required.map(([i])=>i+1).join(', ')||'none')+'.');
   choices.forEach((set,i)=>lines.push('Option '+(i+1)+' • keep feedback '+set.map(([n])=>n+1).join(', ')+'.'));
   if(size<entries.length)lines.push('Say “use feedback option 1” for a smaller preview. Omitted items keep their saved settings.');
  }
  return {text:lines.concat('The original preview is unchanged. Nothing saved.').join('\n'),choices:size&&size<entries.length?choices:null};
 }
 function tryFeedback(q,raw,view){
  const minimum=/^(?:show |find |what are )?(?:the )?(?:fewest|minimum) (?:feedback )?(?:edits|changes) (?:for|to keep) (?:the |that )?(first topic|first eligible topic|full order|whole order)$/.exec(q);
  const choose=/^(?:use|choose|select) feedback option (?:number )?(\d{1,2}|one|two|three|four|five|six)$/.exec(q);
  const restore=/^(?:restore|bring back) (?:the |my )?(?:full|original) feedback preview$/.test(q);
  const cmd=/^(show|compare|apply|discard|cancel) (?:the |my |that )?(?:remark )?feedback preview$/.exec(q);
  const request=/^(preview|try|what if i (?:move|set)|revise|correct) (?:remark )?feedback (.+)$/.exec(q);
  const impact=/^(?:what would i hear first|would (?:this|that) change what i hear first|which markets would change first|explain (?:the )?feedback impact)$/.test(q);
  const narrow=/^(?:narrow|limit) (?:the )?feedback preview to (?:markets (?:that change|with a new first topic)|(?:the )?market (?:of|for) (?:item |feedback )?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten))$/.exec(q);
  if(!cmd&&!request&&!narrow&&!choose&&!restore&&!((impact||minimum)&&view?.trial))return null;
  const snap=feedbackSnapshot(view);
  const expired={text:'Say “show remark feedback” for the current list. No changes saved.'};
  if(!snap||!here())return expired;
  feedbackPage=view;
  const {s,rows}=snap,trial=view.trial;
  const action=cmd?.[1],question=/[?？]/.test(raw);
  const patch=request&&['revise','correct'].includes(request[1]);
  if((cmd||patch||narrow||choose||restore)&&!trial)return {text:'No current feedback preview. Preview the numbered preferences first.'};
  if(minimum||choose||restore){
   const availability=feedbackAvailability(s);
   if(trial.signature!==availability.signature){
    delete view.trial;
    return {text:'Topic availability changed. Preview the preferences again. Nothing saved.'};
   }
   if(minimum){
    const result=minimalFeedback(s,rows,trial,availability,minimum[1].endsWith('order'));
    trial.choices=result.choices;
    return {text:result.text};
   }
   const index=choose&&(/^\d+$/.test(choose[1])?+choose[1]-1:'one two three four five six'.split(' ').indexOf(choose[1]));
   const selected=restore?trial.original:trial.choices?.[index];
   if(!selected)return {text:restore?'No larger feedback preview to restore.':'Ask for “fewest edits for the first topic” and choose a listed option. Nothing changed.'};
   if(question)return {text:'Would include feedback '+selected.map(([i])=>i+1).join(', ')+'. The preview is unchanged.'};
   view.trial={edits:selected,signature:trial.signature,original:restore?null:trial.original||trial.edits};
   return tryFeedback('show feedback preview','',view);
  }
  if(!question&&(action==='discard'||action==='cancel')){
   delete view.trial;
   return {text:'Feedback preview discarded. The displayed preferences and undo option are unchanged.'};
  }
  const edits=new Map(cmd||patch||narrow||impact?trial.edits:[]);
  if(request){
   delete view.trial;
   const seen=new Set();
   for(const part of request[2].split(/,\s*(?:and )?| and /)){
    const m=/^(?:feedback )?(?:number |item )?#?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten) (?:to )?(earlier|later|original|reset)$/.exec(part);
    if(!m)return {text:'Give each feedback number and “earlier”, “later”, “reset” or “original”. No preview retained.'};
    const i=/^\d+$/.test(m[1])?+m[1]-1:'one two three four five six seven eight nine ten'.split(' ').indexOf(m[1]);
    if(i<view.start||i>=view.start+pageSize||!rows[i]||seen.has(i))
     return {text:'Use each number once from this feedback page. No preview retained.'};
    seen.add(i);
    const direction=({earlier:1,later:-1,reset:0,original:rows[i].direction})[m[2]];
    if(direction===rows[i].direction)edits.delete(i);else edits.set(i,direction);
   }
  }
  if(!edits.size)return {text:'These choices match the original preferences. No preview pending.'};
  const project=()=>rows.flatMap((r,i)=>!edits.has(i)?[r]:edits.get(i)?[{...r,direction:edits.get(i)}]:[]);
  const {first,reasons,signature}=feedbackAvailability(s);
  const proposed={...s,remarkOrder:project()};
  const changed=market=>first(ranking(s,market))!==first(ranking(proposed,market));
  if(narrow&&!question){
   delete view.trial;
   const ref=narrow[1],idx=ref&&(/^\d+$/.test(ref)?+ref-1:'one two three four five six seven eight nine ten'.split(' ').indexOf(ref));
   if(ref&&(idx<view.start||idx>=view.start+pageSize||!rows[idx]))return {text:'Choose a number on this page. No preview retained.'};
   for(const i of edits.keys()){
    const market=rows[i].market;
    if(ref?market!==rows[idx].market:!changed(market))edits.delete(i);
   }
   if(!edits.size)return {text:['No proposed changes meet that condition. Nothing saved or pending.',...reasons].join('\n')};
  }
  const next=project();
  const indices=[...edits.keys()].sort((a,b)=>a-b);
  const lines=['Feedback preview only. Original expiry dates stay in place.'];
  if(narrow&&question)lines.push('To narrow this preview, give a direct instruction. All proposed choices remain.');
  for(const i of indices){
   const r=rows[i],direction=edits.get(i);
   lines.push((i+1)+'. '+desk.name(r.market)+' — '+KEYS[r.kind]+' • '+(r.direction>0?'earlier':'later')+' → '+(direction>0?'earlier':direction<0?'later':'reset to default')+'.');
  }
  for(const market of new Set(indices.map(i=>rows[i].market))){
   const before=ranking(s,market),after=ranking({...s,remarkOrder:next},market);
   lines.push(desk.name(market)+' • current order — '+orderNames(before)+'.');
   if(s.ignoreRemarkOrder)lines.push('Feedback paused. If resumed — '+orderNames(ranking({...s,ignoreRemarkOrder:false,remarkOrder:next},market))+'.');
   else lines.push(orderNames(before)===orderNames(after)?'Order unchanged.':'Proposed order — '+orderNames(after)+'.');
   if(after.fixed)lines.push('Global priority stays first — '+KEYS[after.fixed]+'.');
   if(market===rows[indices[0]].market)lines.push(...reasons);
   const current=first(before),candidate=first(after);
   if(candidate){
    lines.push('First if all remaining topics qualify — '+KEYS[candidate]+'. Daily limits still apply.');
    lines.push(current===candidate?'The first eligible topic stays the same.':'First eligible topic changes from '+KEYS[current]+' to '+KEYS[candidate]+'.');
   }else lines.push('No topic is available right now. Reordering cannot override a pause or limit.');
  }
  if(action==='apply'&&!question){
   const latest=feedbackSnapshot(view);
   if(!latest||!here()||feedbackPage!==view||view.trial!==trial){feedbackPage=null;return expired;}
   if(trial.signature!==signature||signature!==feedbackAvailability(latest.s).signature){
    delete view.trial;return {text:'Topic availability changed. Preview the preferences again. Nothing saved.'};
   }
   if(next.length)latest.s.remarkOrder=next;else delete latest.s.remarkOrder;
   if(!save(latest.s))return {text:'Could not save these preferences. The preview is still available.'};
   resetRemark();
   const i=indices[0];
   const result=showFeedback(latest.s,next,Math.floor(i/pageSize),view.at,{i,rows,row:rows[i],group:indices.length});
   return {text:'Saved '+indices.length+' preference '+(indices.length===1?'change':'changes together')+'. No topic or limit changed.\n'+result.text};
  }
  view.trial={edits:[...edits],signature,original:request||narrow||trial?.signature!==signature?null:trial?.original};
  if(view.trial.original)lines.push('Say “restore the full feedback preview” to bring back the omitted changes.');
  if(indices.length>1)lines.push('Ask for “fewest edits for the first topic” or “fewest edits for the full order”.');
  if(new Set(indices.map(i=>rows[i].market)).size>1)lines.push('Say “narrow feedback preview to markets with a new first topic” or “narrow feedback preview to the market of item '+(indices[0]+1)+'”.');
  lines.push('Say “revise feedback '+(indices[0]+1)+' original” to leave that preference alone, “apply feedback preview” to save or “discard feedback preview”.');
  return {text:lines.join('\n')};
 }
 // Use one explicit setting per market. Leave the setting being reviewed
 // out of its own comparison and never infer a vote from skipped remarks.
 function peerFeedback(q,view){
  const overview=/^(?:which feedback differs across markets|show (?:my )?(?:feedback exceptions|cross-market feedback))$/.test(q);
  const item=/^(compare|explain|preview aligning) feedback (?:item )?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?: (?:with|across) (?:my |the )?other markets)?$/.exec(q);
  const batch=q==='preview aligning feedback exceptions';
  if(!overview&&!batch&&(!item||item[1]==='explain'&&!q.endsWith('other markets')))return null;
  const snap=feedbackSnapshot(view);
  if(!snap||!here())return {text:'Say “show remark feedback” for the current list. Nothing changed.'};
  feedbackPage=view;
  const {s,rows}=snap;
  const index=item&&(/^\d+$/.test(item[2])?+item[2]-1:'one two three four five six seven eight nine ten'.split(' ').indexOf(item[2]));
  if(item&&(index<view.start||index>=view.start+pageSize||!rows[index]))return {text:'Choose a feedback number from this page. Nothing changed.'};
  const lines=['Saved feedback across markets. Each other market counts once for the same topic.'];
  const edits=[];
  for(let i=view.start;i<Math.min(rows.length,view.start+pageSize);i++){
   if(item&&i!==index)continue;
   const r=rows[i],peers=rows.filter(p=>p.kind===r.kind&&p.market!==r.market);
   const opposite=peers.filter(p=>p.direction!==r.direction);
   const days=new Set(opposite.map(p=>new Date(p.at).toDateString()));
   const earlier=peers.filter(p=>p.direction===1).length;
   const toward=r.direction===1?'later':'earlier';
   const agrees=opposite.length<peers.length/2;
   const reason=peers.length<2?'Too few other markets.':agrees?'Most agree with this setting.':
    opposite.length*2===peers.length?'Even split.':opposite.length*3<peers.length*2?'Mixed preferences below two thirds.':
    days.size<2?'The opposing settings come from a single day.':'Possible exception. Other markets lean '+toward+'.';
   lines.push((i+1)+'. '+desk.name(r.market)+' • '+KEYS[r.kind]+' '+(r.direction===1?'earlier':'later')+'. Other markets — '+earlier+' earlier, '+(peers.length-earlier)+' later. '+reason);
   if(item){
    lines.push(opposite.length+' opposing settings across '+days.size+' local days. Dates reflect the original saves. Corrections retain those dates.');
    for(const p of peers.slice(0,6))lines.push(desk.name(p.market)+' • '+(p.direction>0?'earlier':'later')+' • '+date(p.at)+'.');
    if(peers.length>6)lines.push('Showing six of '+peers.length+' other markets. All counted.');
   }
   if(opposite.length*3>=peers.length*2&&days.size>=2)edits.push((i+1)+' '+toward);
  }
  if(s.ignoreRemarkOrder)lines.push('Feedback is paused.');
  if(priority(s))lines.push('Your global first topic still takes priority.');
  if(!edits.length)return {text:lines.concat('No sustained exception to preview here. Nothing changed.').join('\n')};
  lines.push('A market can have its own preference. Preview requires at least two thirds of other markets pointing the other way across at least two local days.');
  if(batch||item?.[1]==='preview aligning'){
   if(view.trial)return {text:lines.concat('Finish or discard the existing feedback preview first.').join('\n')};
   const preview=tryFeedback('preview feedback '+edits.join(' and '),'',view);
   return {text:lines.concat(preview.text).join('\n')};
  }
  lines.push('Try “preview aligning feedback '+(item?index+1:'exceptions')+'” for this '+(item?'item':'page')+'. No changes saved.');
  return {text:lines.join('\n')};
 }
 function editFeedback(q,raw,view){
  const peers=peerFeedback(q.replace(/？$/,''),view);
  if(peers)return peers;
  const proposal=tryFeedback(q.replace(/？$/,''),raw,view);
  if(proposal)return proposal;
  const page=/^(next|previous|first|last) (?:remark )?feedback page$/.exec(q);
  const edit=/^(explain|show|remove|reset|clear|move|change|set) (?:remark |suggestion )?feedback (?:item |number )?#?(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?: (?:to )?(earlier|later))?$/.exec(q);
  const undo=/^undo (?:the |my )?(?:last )?preference edit$/.test(q);
  if(!page&&!edit&&!undo)return null;
  const expired={text:'Say “show remark feedback” for the current list. Nothing changed.'};
  if(!view||!here()||now()<view.at||now()-view.at>=120000)return expired;
  const s=load(),rows=ratings(s);
  if(view.key!==listKey(s,rows))return expired;
  feedbackPage=view;
  if(page){
   const current=view.start/pageSize,end=Math.max(0,Math.ceil(rows.length/pageSize)-1);
   const to=({first:0,last:end,previous:current-1,next:current+1})[page[1]];
   if(to<0||to>end)return {text:'No further preferences in that direction. The displayed numbers still apply.'};
   return showFeedback(s,rows,to,view.at,view.undo);
  }
  if(undo&&!view.undo)return {text:'There is no preference edit to undo in this review.'};
  const i=undo?view.undo.i:Number(edit[2])-1;
  const index=Number.isNaN(i)?'one two three four five six seven eight nine ten'.split(' ').indexOf(edit[2]):i;
  if(!undo&&(index<view.start||index>=view.start+pageSize||!rows[index]))return {text:'Choose a feedback number on this page. Nothing changed.'};
  const row=undo?view.undo.row:rows[index],label=desk.name(row.market)+' — '+KEYS[row.kind];
  const describe=edit&&['show','explain'].includes(edit[1]);
  const move=edit&&['move','change','set'].includes(edit[1]);
  if(edit&&move!==!!edit[3])return {text:'Choose “earlier”, “later” or reset the preference. Nothing changed.'};
  const before=ranking(s,row.market);
  if(describe){
   const reason=s.ignoreRemarkOrder?'Market feedback is paused.':priority(s)===row.kind?'The global first choice takes precedence.':
    blocked(s)||excluded(s,row.kind)?'The current remark settings prevent this topic from appearing.':'The order applies only when a topic is eligible.';
   return {text:label+' is set to appear '+(row.direction===1?'earlier':'later')+'. '+reason+' Order on this market — '+orderNames(before)+'.'};
  }
  if(/[?？]/.test(raw))return {text:'State the edit directly to change a preference. Nothing changed.'};
  let next,change;
  if(undo){
   next=view.undo.rows;
   change=view.undo.group>1?'Restored all '+view.undo.group+' preferences.':'Restored '+label+'.';
  }else{
   next=rows.slice();
   if(move){
    const direction=edit[3]==='earlier'?1:-1;
    if(row.direction===direction)return {text:label+' is already set that way. Nothing changed.'};
    next[index]={...row,direction};
    change='Moved '+label+' '+edit[3]+'. The original expiry is unchanged.';
   }else{
    next.splice(index,1);
    change='Removed only '+label+'.';
   }
  }
  const latest=load(true);
  if(!latest||!here()||feedbackPage!==view||view.key!==listKey(latest,ratings(latest))||now()<view.at||now()-view.at>=120000||ratings({remarkOrder:next}).length!==next.length){
   feedbackPage=null;return expired;
  }
  if(next.length)latest.remarkOrder=next;else delete latest.remarkOrder;
  if(!save(latest))return {text:'I couldn’t save the edit on this device. Nothing changed.'};
  resetRemark();
  const after=ranking(latest,row.market);
  const refreshed=showFeedback(latest,next,Math.floor(index/pageSize),view.at,undo?null:{i:index,rows,row});
  return {text:[change,orderNames(before)===orderNames(after)?'The effective order is unchanged.':'Order on this market — '+orderNames(after)+'.',refreshed.text].join('\n')};
 }
 function feedback(q,raw,recent){
  const set=/^(?:(?:show|give|send) me )?(more|less|fewer) (?:like (?:this|that)|(?:remarks|suggestions|tips) like (?:this|that))(?: (?:on|for) this (?:market|chart))?$/.exec(q);
  const undo=/^undo (?:my |that |the )?(?:last )?(?:remark|suggestion) feedback$/.test(q);
  const clear=/^(?:forget|clear|reset) (?:all |my |all my )?(?:proactive |remark |suggestion )feedback$/.test(q);
  const toggle=/^(pause|resume) (?:my )?(?:proactive |remark |suggestion )feedback$/.exec(q);
  const list=/^(?:show|list) (?:me )?(?:my |all )?(?:proactive |remark |suggestion )feedback$/.test(q);
  const why=/^(?:why (?:this|that) (?:order|priority|suggestion first|remark first)|why did you (?:pick|choose) (?:this|that) first|what was the suggestion order)$/.test(q);
  if(!set&&!undo&&!clear&&!list&&!why&&!toggle)return null;
  if(!recent&&(set&&!/\b(?:chart|market|suggestions|remarks|tips)\b/.test(q)||why))return null;
  if(!here())return {text:'Sign back in to manage suggestion preferences.'};
  const s=load(),rows=ratings(s);
  if(list)return showFeedback(s,rows);
  if(/[?？]/.test(raw)&&!why)return {text:'Give a direct instruction to change suggestion preferences. Nothing changed.'};
  const persist=items=>{
   if(items.length)s.remarkOrder=items.slice(0,60);else delete s.remarkOrder;
   return here()&&save(s);
  };
  const failed={text:'I couldn’t save that preference on this device. Nothing changed.'};
  if(toggle){
   if(toggle[1]==='pause')s.ignoreRemarkOrder=true;else delete s.ignoreRemarkOrder;
   if(!persist(rows))return failed;
   resetRemark();
   return {text:(s.ignoreRemarkOrder?'Market feedback paused. Say “resume remark feedback” to use it again.':'Market feedback resumed.')+' Original expiry dates and topic settings are unchanged.'};
  }
  if(clear){
   if(!persist([]))return failed;
   resetRemark();
   return {text:'Cleared market feedback. Global priority, snoozes, disabled topics and daily limits are unchanged.'};
  }
  if(!recent||s.day!==day()||recent.day!==day()||s.told[recent.id]!==recent.day||blocked(s)||excluded(s,recent.kind)||
   recent.valid&&!recent.valid())return {text:'I need a recent, active suggestion on this chart. Nothing changed.'};
  if(why){
   const rank=recent.ranking;
   return {text:['The priority order was '+orderNames(rank)+'.',rationale(rank)||'That was the default order.',
    'I stopped at the first eligible topic, '+KEYS[recent.kind]+'.'].join(' ')};
  }
  const market=recent.market,kind=recent.kind;
  if(s.ignoreRemarkOrder)return {text:'Market feedback is paused. Say “resume remark feedback” to use it again.'};
  if(!marketKey(market))return {text:'That remark was not tied to an open market. I kept your preferences unchanged.'};
  const same=x=>x.market===market&&x.kind===kind;
  const prior=rows.find(same),beforeOrder=ranking(s,market);
  if(undo&&(!recent.feedback||JSON.stringify(prior)!==JSON.stringify(recent.feedback.current)))
   return {text:'There is no matching recent feedback to undo. Nothing changed.'};
  if(!undo&&beforeOrder.key!==(recent.feedback?.key||recent.ranking.key))
   return {text:'The order changed after this suggestion. Check “show remark feedback” before changing it again.'};
  const current=undo?recent.feedback.prior:{market,kind,direction:set[1]==='more'?1:-1,at:now()};
  if(!undo&&prior?.direction===current.direction)return {text:'That preference is already saved. I kept its original expiry.'};
  const next=rows.filter(r=>!same(r));
  if(current)next.unshift(current);
  if(!persist(next))return failed;
  const rank=ranking(s,market);
  recent.feedback=undo?null:{prior:recent.feedback?recent.feedback.prior:prior,current,key:rank.key};
  const unchanged=orderNames(beforeOrder)===orderNames(rank);
  return {text:[undo?'Undid that feedback.':'Saved for 30 days on this device.',
    (unchanged?'The order stays the same on ':'Next check on ')+desk.name(market)+' — '+orderNames(rank)+'.',
    rationale(rank),'Only eligible topics can appear, at most once a day.',undo?'':'Say “undo remark feedback” to take that back.'].filter(Boolean).join(' ')};
 }
 const blocked=s=>s.muted||s.quiet||paused(s);
 // Each slot belongs to its starting weekday. Compare wall-clock minutes
 // instead of adding elapsed hours across local daylight-saving changes.
 const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 const minuteLabel=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 function parseMinute(input){
  const m=/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(input);
  if(!m)return null;
  const h=Number(m[1]),min=Number(m[2]||0);
  if(min>=60||(m[3]?h<1||h>12:h>=24||!m[2]))return null;
  return (m[3]?h%12+(m[3]==='pm'?12:0):h)*60+min;
 }
 function quietSlots(s){
  return weekdays.map((_,i)=>{
   const slot=s.remarkHours?.[i];
   return Array.isArray(slot)&&slot.length===2&&slot.every(n=>Number.isInteger(n)&&n>=0&&n<1440)&&slot[0]!==slot[1]?slot:null;
  });
 }
 function quietWindow(s,date=new Date(now())){
  if(!s.remarkHours)return '';
  const slots=quietSlots(s),today=date.getDay(),minute=date.getHours()*60+date.getMinutes();
  let end=-1;
  // Yesterday's overnight slot may meet or overlap today's slot.
  for(let d=-1;d<=7;d++){
   const slot=slots[(today+d+7)%7];
   if(!slot)continue;
   const [a,b]=slot,start=d*1440+a,stop=d*1440+b+(a>b?1440:0);
   if(start>Math.max(minute,end))break;
   if(stop>minute)end=Math.max(end,stop);
  }
  return end<0?'':'Quiet hours are active until '+weekdays[(today+Math.floor(end/1440))%7]+' '+minuteLabel(end%1440)+' local time.';
 }
 const suppress=s=>blocked(s)||!!quietWindow(s);
 function describeHours(s){
  const groups=new Map();
  quietSlots(s).forEach((slot,i)=>{
   if(!slot)return;
   const [a,b]=slot,key=minuteLabel(a)+' to '+minuteLabel(b)+(a>b?' the next day':'');
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(weekdays[i]);
  });
  if(!groups.size)return 'No recurring quiet hours for proactive remarks.';
  const rules=Array.from(groups,([time,days])=>(days.length===7?'Every day':days.join(', '))+' from '+time);
  return 'Proactive quiet hours in local time. '+rules.join('. ')+'. '+(quietWindow(s)||'Outside quiet hours now.');
 }
 function scheduleHours(q,raw){
  const show=/^(?:show|list|what are|when are) (?:me )?(?:my |the )?(?:proactive |remark |suggestion )?quiet hours$/.test(q);
  const action=/^(set|change|clear|remove|cancel) (?:my |the )?(?:proactive |remark |suggestion )?quiet hours(?: (.*))?$/.exec(q);
  if(!show&&!action)return null;
  if(!here())return {text:'Sign back in to check quiet hours.'};
  const s=load(true,true);
  if(!s)return {text:'I couldn’t read your proactive settings. Nothing changed.'};
  if(show)return {text:describeHours(s)+' Try “set quiet hours from 10 pm to 7 am on weekdays”.'};
  const clear=/^(clear|remove|cancel)$/.test(action[1]);
  const part=/^(?:(?:from )?(\d{1,2}(?::\d{2})? ?(?:am|pm)?) (?:to|until) (\d{1,2}(?::\d{2})? ?(?:am|pm)?) *)?(?:(?:on |for )?(every day|daily|weekdays|weekends|sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?))?$/.exec(action[2]||'');
  const a=parseMinute(part?.[1]),b=parseMinute(part?.[2]);
  if(!part||(clear?!!part[1]:a===null||b===null||a===b))
   return {text:'Use two different times, such as “set quiet hours from 22:00 to 07:00 on weekdays”, or “clear quiet hours on Fridays”. Nothing changed.'};
  const scope=part[3]||'daily',slots=quietSlots(s);
  weekdays.forEach((name,i)=>{
   if(scope==='daily'||scope==='every day'||scope==='weekdays'&&i>0&&i<6||scope==='weekends'&&(i===0||i===6)||scope.replace(/s$/,'')===name.toLowerCase())
    slots[i]=clear?null:[a,b];
  });
  if(slots.some(Boolean))s.remarkHours=slots;else delete s.remarkHours;
  if(String(raw).includes('?'))return {text:'Preview only. '+describeHours(s)+' Nothing changed.'};
  if(!here()||!save(s))return {text:'I couldn’t save quiet hours on this device. Nothing changed.'};
  generation++;
  return {text:describeHours(s)+' Only unsolicited remarks and preview hints follow this schedule. Fired alerts, scheduled reminders and daily limits are unchanged.'};
 }
 const topicName=t=>t==='journal'?'journal':t==='news'||t==='release'?'news':'alert';
 // Keep only short-lived reason codes. An explanation must never repeat journal
 // contents, replay a price check, or turn a settings question into a new search.
 // Use the existing delivery ledger rather than logging new personal data.
 // Local day numbers keep rolling limits stable over daylight-saving changes.
 function topicBudget(s,k){
  const cap=s.topicCaps?.[k];
  if(!Array.isArray(cap)||cap.length!==2)return null;
  const [limit,period]=cap;
  if(!Number.isInteger(limit)||!Number.isInteger(period)||limit<1||period>30||limit>=period)return null;
  const today=day(),starts=k==='journal'?['pattern:','lesson:']:[k+':'];
  starts.push('topicDay:'+k+':');
  const dates=[...new Set(Object.entries(s.told).filter(([id,d])=>starts.some(prefix=>id.startsWith(prefix))&&
    Number.isSafeInteger(d)&&d<=today&&d>today-period).map(([,d])=>d))].sort((a,b)=>b-a);
  const full=dates.length>=limit;
  const wait=full?dates[limit-1]+period-today:0;
  const next=new Date(now());next.setHours(0,0,0,0);next.setDate(next.getDate()+wait);
  return {limit,period,full,text:KEYS[k]+' • '+dates.length+' used, limit '+limit+' in '+period+' rolling local days. '+
   (full?'Next room on '+date(next.getTime())+'.':(limit-dates.length)+' remaining.')};
 }
 function budgetSummary(s){
  return Object.keys(KEYS).map(k=>topicBudget(s,k)?.text).filter(Boolean).join(' ');
 }
 function budgetCommand(q,raw){
  const request=q.replace(/^(?:give me |show me )?(?:at most|no more than) /,'limit ')
    .replace(/^(?:limit )?(?:my )?((?:price alert|alert|news|release|journal) (?:remarks?|tips?|suggestions?)|(?:remarks|tips|suggestions) like (?:this|that)) to (?:at most )?(\w+) /,'limit $2 $1 ');
  const set=/^limit (\w+) (?:(price alert|alert|news|release|journal) (?:remarks?|tips?|suggestions?)|(?:remarks|tips|suggestions) like (this|that)) (?:in|every|per|a) (?:(\w+) )?(week|days?)$/.exec(request);
  const space=/^space (?:(price alert|alert|news|release|journal) (?:remarks|tips|suggestions)|(?:remarks|tips|suggestions) like (this|that)) (\w+) days apart$/.exec(q);
  const clear=/^(?:clear|remove|reset) (?:my |the )?(?:(all|price alert|alert|news|release|journal) )?(?:remark|suggestion|topic) limits?$/.exec(q);
  const list=/^(?:show|list|explain) (?:me )?(?:my |the )?(?:(price alert|alert|news|release|journal) )?(?:remark|suggestion|topic) limits?$/.exec(q);
  if(!set&&!space&&!clear&&!list)return null;
  if(!here())return {text:'Sign back in to manage remark limits.'};
  const s=load(true,true);
  if(!s)return {text:'I couldn’t read your preferences. Nothing changed.'};
  const name=set?.[2]||space?.[1]||clear?.[1]||list?.[1];
  const relative=set?.[3]||space?.[2];
  if(relative&&(!last||last.day!==day()||s.told[last.id]!==last.day||blocked(s)||excluded(s,last.kind)||last.valid&&!last.valid(s)))
   return {text:'Name the topic or ask after a recent suggestion on this chart. Nothing changed.'};
  const k=relative?last.kind:name&&name!=='all'?topicName(name):null;
  const describe=()=>((k?topicBudget(s,k)?.text:budgetSummary(s))||'No extra '+(k?KEYS[k]+' ':'')+'remark limit.')+
   ' Across markets on this device. The daily allowance and other pauses still apply.';
  if(list)return {text:describe()};
  const caps={};
  for(const key of Object.keys(KEYS))if(topicBudget(s,key))caps[key]=s.topicCaps[key];
  if(clear){
   if(k)delete caps[k];
   else if(name==='all')for(const key of Object.keys(caps))delete caps[key];
   else return {text:'Name the topic or say “clear all remark limits”. Nothing changed.'};
  }else{
   const number=n=>/^\d{1,2}$/.test(n)?Number(n):n==='thirty'?30:n==='twenty'?20:['','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen'].indexOf(n);
   const limit=space?1:number(set[1]),period=space?number(space[3]):set[5]==='week'?(set[4]?0:7):number(set[4]||'');
   if(limit<1||period>30||limit>=period)return {text:'Choose 2 to 30 days and a positive limit smaller than the number of days. Nothing changed.'};
   caps[k]=[limit,period];
  }
  if(Object.keys(caps).length)s.topicCaps=caps;else delete s.topicCaps;
  if(String(raw).includes('?'))return {text:'Preview only. '+describe()+' Nothing changed.'};
  if(!here()||!save(s))return {text:'I couldn’t save your remark limits on this device. Nothing changed.'};
  generation++;decision=null;
  return {text:describe()+' Fired alerts and scheduled reminders are unchanged.'};
 }
 function explainDecision(q){
  const match=/^(?:why (?:no|aren't i getting|am i not getting|didn't i get|did i not get|have i not received|haven't i received)|what happened to|how (?:do|can) i (?:get|resume)) (?:any |my |a )?(price alert|alert|news|release|journal|proactive) (?:remarks?|tips?|suggestions?|nudges?)(?: today| back)?$/.exec(q);
  const order=/^(?:why (?:did you (?:choose|pick|show)|show)|why) (?:a |the )?(price alert|alert|release|news|journal) (?:remark|tip|suggestion|nudge) (?:instead of|before|over) (?:a |the )?(price alert|alert|release|news|journal)(?: remarks?| tips?| suggestions?| nudges?)?$/.exec(q);
  if(!match&&!order)return null;
  if(!here())return {text:'Sign back in to check proactive remarks.'};
  const s=load(),all=match?.[1]==='proactive',k=all?null:topicName(order?.[2]||match[1]);
  const t=now(),today=day(),lines=[];
  if(decision&&(decision.day!==today||t<decision.at||t-decision.at>=RECENT||decision.sameChart&&!decision.sameChart()))decision=null;
  const check=decision;
  if(order&&(!check?.choice||check.choice!==topicName(order[1])||check.choice===k||s.day!==today)){
   return {text:'I don’t have a recent matching choice on this chart to compare.'};
  }
  const reasons={
   noChart:'I need an open market chart for that check.',
   noTarget:'I couldn’t verify an active alert on this chart.',
   quote:'The latest price was missing, stale or dated in the future.',
   range:'I couldn’t verify a recent quote and a usable daily range together.',
   distance:'No verified target was on the required side within a quarter of the usual daily range.',
   repeat:'The closest qualifying level was already mentioned in the last seven calendar days.',
   calendar:'I couldn’t read the release calendar.',
   noMatch:'I found no new matching release more than 30 minutes and at most four hours away today.',
   noMarket:'I needed an open chart or a verified alert to match against releases.',
   entries:'I couldn’t read the journal.',
   noEntries:'I found no recent closed entries for the open market in the last 30 days.',
   noLesson:'I found no new eligible lesson or repeated pattern among the latest five entries.',
   uncertainMarks:'I found inconsistent copies of a journal entry. I left the disputed fields unknown and found no clear pattern or lesson to share.',
   tiedMarks:'Several entries closed together across the latest-five cutoff. I couldn’t verify a repeated pattern without choosing between conflicting marks.',
   tiedLesson:'Several trades share the latest close time, so I couldn’t identify one last trade for a lesson.',
   patternPaused:'A matching journal pattern is paused on this market. Say “show pattern snoozes” to see when it returns.',
   capped:'This topic reached your rolling limit at that check.',
   spaced:'You asked for more time between these remarks on this market. Say “show market spacing” for the remaining time.',
   skipped:'This topic was paused or disabled at that check.',
   later:'I stopped after the first eligible topic. I didn’t check that topic.',
   interrupted:'The check stopped before I reached this topic.',
   busy:'The conversation was busy when a remark was ready.',
   stale:'The source changed or expired before delivery.',
   storage:'I couldn’t record the daily limit on this device, so I held the remark back.'
  };
  if(check&&!check.coach){
   lines.push('At '+clock(check.at)+' local time the priority order was '+check.order.map(x=>KEYS[x]).join(', ')+'.');
   if(check.ranking?.local.length||check.ranking?.fixed)lines.push(rationale(check.ranking));
   if(check.ranking){
    const current=ranking(s,check.market);
    if(current.key!==check.ranking.key){
     lines.push('The preferences have changed or expired since that check. Current order — '+orderNames(current)+'.');
     if(s.ignoreRemarkOrder)lines.push('Market feedback is paused.');
     if(current.fixed||current.local.length)lines.push(rationale(current));
    }
    const top=current.order[0],spacing=marketSpacing(s);
    const unavailable=key=>excluded(s,key)||topicBudget(s,key)?.full||
     spacing.some(r=>r.market===check.market&&r.kind===key&&r.last+r.days>today);
    if((current.fixed===top||current.local.some(r=>r.kind===top&&r.direction>0))&&
       unavailable(top)){
     const fallback=current.order.find(key=>!unavailable(key));
     lines.push('Putting '+KEYS[top]+' first does not override its pause or limit. '+
      (fallback?'The next topic by settings is '+KEYS[fallback]+'. It still needs an eligible match and an open daily slot.':'No other topic is enabled within its limit.'));
    }
   }
   if(check.choice)lines.push('I selected the '+KEYS[check.choice]+' remark.');
   for(const key of all?check.order:[k]){
    const message=reasons[check.reasons[key]];
    if(message)lines.push(KEYS[key]+' — '+message);
   }
  }
  if(s.muted)lines.push('Proactive remarks are muted on this device.');
  const quiet=quietWindow(s);
  if(quiet)lines.push(quiet+' Say “show quiet hours” for the weekly schedule.');
  if(s.quiet)lines.push('All remarks are off. Say “lift the general remark pause” to keep individual settings.');
  for(const key of ['all',...(all?Object.keys(KEYS):[k])]){
   const name=key==='all'?'All':KEYS[key];
   if(key!=='all'&&topicBudget(s,key)?.full)lines.push(topicBudget(s,key).text);
   if(key!=='all'&&s.off[key])lines.push(name+' remarks are off. Say “resume '+name+' remarks”.');
   else{
    let until=pendingUntil(s,key);
    if(key==='all'&&Number.isSafeInteger(s.resumeDay)&&s.resumeDay>today){
     const d=new Date(t);d.setHours(0,0,0,0);d.setDate(d.getDate()+s.resumeDay-today);until=Math.max(until,d.getTime());
    }
    if(until)lines.push(name+' remarks are snoozed until '+date(until)+' at '+clock(until)+' local time. Say “cancel '+(key==='all'?'remark':name)+' snooze”.');
   }
  }
  if(s.day===today)lines.push('Today’s one remark is already used. The allowance resets at local midnight.');
  else if(check?.coach)lines.push('The coach already spoke today. I wait until the next local day.');
  if(!lines.length)lines.push('I have no recent check on this chart. The current settings allow this topic, but a relevant match is still needed.');
  return {text:lines.join(' ')};
 }
 function preferences(q){
  const status=/^(?:show (?:me )?(?:my )?proactive (?:settings|preferences|snoozes)|which (?:proactive )?remarks are (?:on|enabled|snoozed)|why are (?:my )?proactive remarks off|when (?:will|do) (?:my )?(?:(?:journal|news|release|price alert|alert|proactive) )?(?:remarks|tips|suggestions|nudges) resume)$/.test(q);
  const topic=/^(pause|stop|mute|disable|resume|enable|unmute|turn on|turn off|prioriti[sz]e) (?:my |the )?(price alert|alert|news|release|journal) (?:remarks|suggestions|tips|nudges)$/.exec(q);
  const snooze=/^(?:pause|snooze|mute) (?:my |the )?(?:(price alert|alert|news|release|journal|proactive) (?:remarks|suggestions|tips|nudges)|(?:remarks|suggestions|tips|nudges)|(that|this)(?: (?:remark|suggestion|tip|nudge))?) (?:for (\d{1,4}|an?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty five|sixty) (minutes?|mins?|hours?|hrs?|days?)|(until tomorrow|today|for today|for a week|for half an hour))$/.exec(q);
  const resume=/^(?:end|cancel) (?:the |my )?(?:(price alert|alert|news|release|journal) (?:remarks? )?|(?:proactive |remarks? ))snooze$/.exec(q);
  const standard=/^(?:reset (?:my )?(?:proactive |remark )priority|use (?:the )?default remark order)$/.test(q);
  if(!(status||topic||snooze||resume||standard))return null;
  if(!here())return {text:'Please sign back in before checking proactive settings.'};
  const s=load();
  const summary=()=>{
   const until=k=>{const t=pendingUntil(s,k);return t?'snoozed until '+date(t)+' at '+clock(t)+' local time':'';};
   const settings=Object.keys(KEYS).map(k=>KEYS[k]+' '+(s.off[k]?'off':until(k)||'on')).join(', ');
   const remaining=s.resumeDay-day();
   const wait=paused(s)?(until('all')?' All remarks '+until('all')+'.':remaining===1?' Snoozed until tomorrow.':' Snoozed for '+remaining+' calendar days including today.')+' Say “cancel remark snooze” to end it.':'';
   const preferred=priority(s);
   return (s.muted||s.quiet?'All proactive remarks are off. ':'')+'Topic settings — '+settings+'.'+wait+
    (preferred?' First choice when enabled — '+KEYS[preferred]+'.':' Default order — price alert, release, journal.')+
    (s.ignoreRemarkOrder?' Market feedback is paused. Say “resume remark feedback”.':ratings(s).length?' Market preferences also apply. Say “show remark feedback”.':'')+
    (s.day===day()?' Today’s remark has already been used.':' At most one remark per day.')+
    (s.remarkHours?' '+describeHours(s):'')+(s.topicCaps?' '+budgetSummary(s):'');
  };
  if(status)return {text:summary()};
  if(!s.snoozes||typeof s.snoozes!=='object'||Array.isArray(s.snoozes))s.snoozes={};
  if(snooze){
   const [,name,relative,count,unit,phrase]=snooze;
   if(relative&&(!last||s.told[last.id]!==last.day||blocked(s)||excluded(s,last.kind)))return null;
   const key=relative?last.kind:name&&name!=='proactive'?topicName(name):'all';
   if(key!=='all'&&s.off[key])return {text:'Those remarks are already off. Say “resume '+KEYS[key]+' remarks” to enable them.'};
   const n=count?({a:1,an:1,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,fifteen:15,twenty:20,thirty:30,'forty five':45,sixty:60}[count]??Number(count)):phrase==='for a week'?7:1;
   const minutes=phrase==='for half an hour'?30:unit&&!unit.startsWith('day')?n*(unit.startsWith('h')?60:1):null;
   if(minutes!==null){
    if(minutes<1||minutes>30*1440)return {text:'Choose a snooze between one minute and 30 days.'};
    s.snoozes[key]=now()+minutes*60000;
    if(key==='all')delete s.resumeDay;
   }else{
    if(n<1||n>30)return {text:'Choose 1 to 30 calendar days for the snooze.'};
    if(key==='all'){s.resumeDay=day()+n;delete s.snoozes.all;}
    else{
     const midnight=new Date(now());
     midnight.setHours(0,0,0,0);
     midnight.setDate(midnight.getDate()+n);
     s.snoozes[key]=midnight.getTime();
    }
   }
  }else if(resume){
   if(resume[1])delete s.snoozes[topicName(resume[1])];
   else{delete s.resumeDay;delete s.snoozes.all;}
  }
  else if(standard){delete s.first;if(ratings(s).length)s.ignoreRemarkOrder=true;}
  else{
   const kind=topicName(topic[2]);
   if(topic[1].startsWith('prioriti'))s.first=kind;
   else if(['resume','enable','unmute','turn on'].includes(topic[1])){delete s.off[kind];delete s.snoozes[kind];}
   else s.off[kind]=true;
  }
  if(!here()||!save(s))return {text:'I couldn’t save that preference on this device.'};
  resetRemark();
  return {text:summary()+' Fired alerts and scheduled reminders are unchanged.'};
 }
 // Capture each shared source on its first successful read. The companion sets up
 // petWorld after create(), so a failed initial read must never mean an empty list.
 const before=new Set(),ready=new Set(),created=new Map();
 // Browser alert rows have no account field. Only Saturn's successful write
 // path can supply a session receipt. A storage event cannot create one.
 function matches(a,b){
  return a&&b&&a.id===b.id&&a.k===b.k&&a.p===b.p&&a.d===b.d&&
   (!Object.hasOwn(a,'u')||a.u===u)&&!a.muted&&!a.fired&&!a.paused&&a.active!==false;
 }
 function recordCreatedAlerts(added){
  if(!here()||!Array.isArray(added))return;
  try{
   const rows=world.alerts();
   for(const a of added){
    if(!a?.id||typeof a.id!=='string'||!Number.isFinite(a.p)||a.p<=0||!['a','b'].includes(a.d))continue;
    const same=rows.filter(b=>b?.id===a.id);
    if(same.length===1&&matches(same[0],a))created.set(a.id,{id:a.id,k:a.k,p:a.p,d:a.d});
   }
  }catch{created.clear();}
 }
 function items(){
  const out=[];
  for(const source of ['alerts','lines']){
   try{
    const rows=world[source]();if(!Array.isArray(rows)){if(source==='alerts')created.clear();continue;}
    const price=source==='alerts',first=!ready.has(source);
    if(price)for(const [id,entry] of created){
     const same=rows.filter(a=>a?.id===id);
     if(same.length!==1||!matches(same[0],entry))created.delete(id);
    }
    for(const a of rows){
     if(!a||!num(a.p)||typeof a.k!=='string')continue;
     const m=desk.key(a.k);if(!m)continue;
     // Older price claims could include the entire browser list after a failed read.
     const id=price?'a2|'+a.k+'|'+a.p+'|'+(a.id||''):'l|'+a.k+'|'+a.p;
     if(first)before.add(id);
     // A list delta can come from another tab or account. Neither a delta
     // nor a stored ID can substitute for the current row's owner.
     const session=price&&created.has(a.id);
     if((!session&&a.u!==u)||a.muted||a.fired||a.paused||a.active===false)continue;
     if(a.d!==undefined&&a.d!=='a'&&a.d!=='b')continue;
     out.push({id,m,p:+a.p,d:a.d,session,from:price?'your price alert':'the alert you put on a chart line'});
    }
    ready.add(source);
   }catch{if(source==='alerts')created.clear();}
  }
  return out;
 }
 items();
 if(!ready.has('alerts'))queueMicrotask(items);
 function signedIn(){
  try{
   if(typeof u==='string'&&u.trim()&&JSON.parse(store().getItem('ms-acct')||'null')?.u===u)return true;
  }catch{}
  return false;
 }
 function here(){
  if(signedIn())return true;
  last=null;heldReview=null;decision=null;feedbackPage=null;heldFeedback=null;pauseList=null;spacingPage=null;created.clear();
  return false;
 }
 function claim(){
  if(!here())return;
  const fresh=items().filter(x=>!x.session&&!before.has(x.id));if(!fresh.length)return;
  const s=load(),add=fresh.map(x=>x.id).filter(id=>!s.mine.includes(id));
  if(add.length&&here()){s.mine=s.mine.concat(add).slice(-200);save(s);}
 }
 const ask=async f=>{try{return await f();}catch{return null;}};
 function mine(k){
  if(!here())return [];
  const own=load().mine;
  return items().filter(x=>(x.session||own.includes(x.id))&&(x.from==='your price alert'||x.m===k));
 }
 // Optional synchronous snapshot from an authenticated, account-scoped provider.
 // Never derive this from browser alerts or push sync signatures. Only nearAlert
 // consumes it, and provider IDs never enter the device ownership list.
 function accountLevels(k){
  try{
   if(!here())return [];
   const snapshot=world.accountAlerts?.(u);
   if(snapshot?.u!==u||snapshot.muted||!Array.isArray(snapshot.alerts))return [];
   return snapshot.alerts.filter(a=>a&&a.u===u&&a.active===true&&a.muted===false&&!a.paused&&!a.fired&&
    typeof a.id==='string'&&a.id.trim()&&a.k===k&&Number.isFinite(a.p)&&a.p>0&&['a','b'].includes(a.d))
    .map(a=>({account:true,id:a.id,p:a.p,d:a.d,from:'your price alert'}));
  }catch{return [];}
 }
 // Keep provider and device IDs in separate namespaces, even for directed rows.
 const present=(row,rows)=>rows.some(x=>x.id===row.id&&x.p===row.p&&x.d===row.d&&x.m===row.m);
 const valid=(row,k)=>present(row,row.account?accountLevels(k):mine(k));
 async function nearAlert(s,k,skip){
  const rows=accountLevels(k).concat(mine(k).filter(a=>a.m===k));if(!rows.length)return skip('noTarget');
  const m1=await ask(()=>world.candles(k,'1m',2));
  const b=m1?.at?.(-1);
  const quoteOK=row=>Number.isFinite(row?.time)&&row.time>0&&
    (typeof row.close==='number'||typeof row.close==='string'&&row.close.trim()!=='')&&!!num(row.close);
  if(!here()||!quoteOK(b))return skip('quote');
  const quoteTime=b.time*1000,close=Number(b.close);
  const fresh=()=>{const age=now()-quoteTime;return age>=0&&age<RECENT;};
  if(!fresh())return skip('quote');
  const d1=await ask(()=>world.candles(k,'1d',15));
  if(!here()||!fresh()||!Array.isArray(d1)||d1.length<6)return skip('range');
  const days=d1.slice(0,-1);
  if(days.some(c=>!Number.isFinite(c?.high)||!Number.isFinite(c?.low)||c.high<c.low))return skip('range');
  const usual=days.reduce((x,c)=>x+(c.high-c.low),0)/days.length;
  if(!Number.isFinite(usual)||usual<=0)return skip('range');
  // Recheck for removal, mute or a changed account while candles were loading.
  const current=rows.some(r=>r.account)?accountLevels(k):[];
  const shared=rows.some(r=>!r.account)?mine(k):[];
  const eligible=rows.filter(r=>present(r,r.account?current:shared)&&
   (!r.d||(r.d==='a'?close<r.p:close>r.p)));
  // Keep the range gate and spoken gap in price units. Rank by the fraction
  // of each target still to go, retaining the first eligible row on ties.
  let a=null,nearby=[];
  for(const row of eligible){
   const away=Math.abs(row.p-close);
   if(away<=0||away>usual/4)continue;
   const candidate={...row,away};
   nearby.push(candidate);
   if(!a||away/row.p<a.away/a.p)a=candidate;
  }
  if(!a)return skip('distance');
  const id='alert:'+k+':'+a.p;if(s.told[id]&&day()-s.told[id]<7)return skip('repeat');
  // Use the delivered quote, even if the feed later mutates its candle object.
  const reason='When I mentioned it, '+desk.name(k)+' was at '+fmt(close)+', '+fmt(a.away,close)+
   (close<a.p?' below ':' above ')+a.from+' at '+fmt(a.p)+'. The gap was within one quarter of the average daily range ('+
   fmt(usual,close)+' over '+days.length+' days). It was the closest eligible alert by percentage of its target price.';
  // A second question is about this snapshot only. An edited or removed
  // candidate drops out permanently, even if the same ID later reappears.
  let levelView,previous,updated,inFlight,shortlist,rankView,bandView,priorBand,rankSort='gap',failed=false;
  // Keep a separate quote for explicit requests. Never reorder the original
  // list or interpret two quote endpoints as a notification receipt.
  let tracked=eligible.filter(row=>row.p!==close);
  function recheck(recent){
   if(inFlight)return {text:'Still checking. Say “show the alert update” in a moment.',pending:inFlight};
   const ready=()=>{
    if(last!==recent||!here()||!fresh()||now()<recent.at||recent.sameChart&&!recent.sameChart())return false;
    const state=load();
    return !blocked(state)&&!excluded(state,'alert')&&state.told[id]===recent.day&&recent.valid()&&last===recent;
   };
   const finish=bars=>{
    if(!ready())return null;
    const bar=Array.isArray(bars)?bars.at(-1):null,time=bar?.time*1000;
    if(!quoteOK(bar)||!Number.isFinite(time)||time<(updated?.time??quoteTime)||time>now()||now()-time>=RECENT){
     failed=true;
     return {text:'I couldn’t verify a current quote. The original alert list is unchanged. Say “recheck nearby alerts” to retry.'};
    }
    if(updated&&now()<updated.checked){failed=true;return {text:'The device clock moved back. Say “recheck nearby alerts” after correcting it.'};}
    previous=updated;
    if(bandView)bandView.index=null;
    if(priorBand)priorBand.index=null;
    shortlist=null;
    rankView=null;
    updated={time,price:Number(bar.close),checked:now()};
    failed=false;
    const text=compare({update:'summary',ready:true});
    return text&&ready()?{text}:null;
   };
   try{
    const bars=world.candles(k,'1m',2);
    if(!bars?.then)return finish(bars);
    let timer;
    const timeout=new Promise(resolve=>{timer=setTimeout(()=>resolve(null),10000);});
    inFlight=Promise.race([bars,timeout]).catch(()=>null).then(finish).catch(()=>null)
     .finally(()=>{clearTimeout(timer);inFlight=null;});
    return {text:'Checking the latest quote. Say “show the alert update” in a moment.',pending:inFlight};
   }catch{return finish(null);}
  }
  function compare(mode){
   const account=tracked.some(x=>x.account)?accountLevels(k):[];
   const device=tracked.some(x=>!x.account)?mine(k):[];
   tracked=tracked.filter(x=>present(x,x.account?account:device));
   nearby=nearby.filter(x=>present(x,x.account?account:device));
   if(!nearby.includes(a)||!fresh()||!here())return null;
   const precise=n=>n.toLocaleString('en-GB',{maximumSignificantDigits:12});
   const intro=desk.name(k)+' at the original quote of '+precise(close)+' ('+clock(quoteTime)+' device time). ';
   const cutoff='I checked active targets still on the requested side, within '+precise(usual/4)+' of that quote, a quarter of the average daily range.';
   if(mode==='method')return intro+cutoff+' I divided each gap by its target price. A smaller percentage ranked first, even if the absolute gap was larger.';
   const unique=[...new Map(nearby.map(x=>[x.p,x])).values()];
   if(mode.update){
    if(mode.change&&!bandView&&mode.implicitBand)return null;
    if(inFlight&&!mode.ready)return 'The quote is still loading. Say “show the alert update” in a moment.';
    if(updated&&(now()<updated.checked||now()<updated.time||now()-updated.time>=RECENT))failed=true;
    if(failed||!updated)return 'Say “recheck nearby alerts” to get a fresh comparison.';
    const {price,time}=updated,threshold=usual/4;
    const header=desk.name(k)+' — '+precise(close)+' at '+clock(quoteTime)+' → '+precise(price)+' at '+clock(time)+
      ' device time.'+(time===quoteTime?' Same minute candle.':'')+' Original cutoff '+precise(threshold)+'. ';
    // A line and a directed alert can share a price. Keep the level eligible
    // if any surviving source still accepts the new side of the quote.
    const undirected=new Set(tracked.filter(x=>!x.d).map(x=>x.p));
    const rows=[...new Map(tracked.map(x=>[x.p,x])).values()].map(x=>{
     const prior=Math.abs(x.p-close),gap=Math.abs(x.p-price),was=prior<=threshold;
     const opposite=(x.p>close)!==(x.p>price)&&gap!==0;
     const inside=gap>0&&gap<=threshold&&(undirected.has(x.p)||!opposite);
     return {p:x.p,prior,gap,was,inside,opposite};
    });
    const detail=x=>precise(x.p)+' — gap '+precise(x.prior)+' → '+precise(x.gap)+
     (x.gap===0?' (at target)':x.opposite?' (opposite side)':x.gap===x.prior?' (unchanged)':x.gap<x.prior?' (closer)':' (farther)');
    const caution=' These quotes do not confirm an alert fired.';
    if(mode.update==='band'){
     if(bandView&&bandView.size!==tracked.length){
      priorBand=bandView=null;
      if(!mode.bounds)return 'The watched levels changed. Give the alert band prices again to rebuild the list.';
     }
     const ordered=rows.slice().sort((a,b)=>a.p-b.p);
     const members=b=>ordered.filter(r=>r.p>=b.lo&&r.p<=b.hi);
     const valid=b=>b.lo&&b.hi&&b.hi>b.lo;
     const describe=b=>precise(b.lo)+' to '+precise(b.hi);
     function compareBands(a,b,heading){
      const left=members(a),right=members(b);
      const shared=left.filter(r=>right.includes(r)),removed=left.filter(r=>!right.includes(r)),added=right.filter(r=>!left.includes(r));
      const list=(label,group)=>label+' ('+group.length+') — '+(group.length?group.slice(0,8).map(r=>precise(r.p)).join(', ')+(group.length>8?' (first eight)':''):'none')+'.';
      const lower=Math.max(a.lo,b.lo),upper=Math.min(a.hi,b.hi);
      const overlap=lower>upper?'No overlap.':lower===upper?'Shared edge '+precise(lower)+'.':'Overlap '+precise(lower)+' to '+precise(upper)+' inclusive.';
      const contains=b=>price>=b.lo&&price<=b.hi;
      const where=contains(a)?contains(b)?'both':'the first only':contains(b)?'the second only':'neither';
      const groups={shared:list('Shared',shared),added:list('Only in second',added),removed:list('Only in first',removed)};
      return header+heading+' '+describe(a)+' → '+describe(b)+'. '+overlap+' Width '+precise(a.hi-a.lo)+' → '+precise(b.hi-b.lo)+
       '. Current checked quote is in '+where+'. '+(mode.group?groups[mode.group]:Object.values(groups).join(' '))+
       ' Same surviving watch set and quote. No alert changed.'+caution;
     }
     if(mode.change||mode.swap||mode.compare){
      if(!bandView)return 'Name the alert band first. Try “show watched levels between 90 and 110”.';
      if((mode.swap||mode.compare)&&!priorBand)return 'I need two different alert bands first.';
      if(mode.compare)return compareBands(priorBand,bandView,'Previous and current bands.');
      if(mode.swap){
       [bandView,priorBand]=[priorBand,bandView];
       return compareBands(priorBand,bandView,'Restored the previous band filter.');
      }
      const next=mode.replacement?{lo:mode.replacement[0],hi:mode.replacement[1]}:{lo:bandView.lo,hi:bandView.hi,[mode.change]:mode.edge};
      if(!valid(next))return 'Give two distinct positive prices, lower first. Your band and selection are unchanged.';
      if(mode.hypothetical)return compareBands(bandView,next,'Hypothetical comparison. Your selection is unchanged.');
      if(next.lo===bandView.lo&&next.hi===bandView.hi)return 'That is already your alert band. Your selection is unchanged.';
      const selected=bandView.index==null?null:members(bandView)[bandView.index];
      const index=selected?members(next).indexOf(selected):-1;
      priorBand=bandView;
      bandView={...next,size:tracked.length,index:index<0?null:index};
      const selection=!selected?'':index<0?' The selected level is outside the new band. Choose another target.':
       ' Kept '+precise(selected.p)+' as band target #'+(index+1)+'.';
      return compareBands(priorBand,bandView,'Updated band filter.')+selection+' Say “restore the previous alert band” to go back.';
     }
     if(mode.bounds){
      const [lo,hi]=mode.bounds;
      if(!lo||!hi||lo>=hi){
       priorBand=bandView=null;
       return 'Give two different positive prices, lower first, with up to 12 significant digits. Try “show watched levels between 90 and 110”.';
      }
      if(bandView&&(bandView.lo!==lo||bandView.hi!==hi))priorBand=bandView;
      bandView={lo,hi,size:tracked.length,index:null};
     }
     if(!bandView)return 'Name the alert band first. Try “show watched levels between 90 and 110”.';
     const {lo,hi}=bandView;
     const title='Alert band '+precise(lo)+' to '+precise(hi)+' inclusive. ';
     const sorted=ordered;
     const inside=sorted.filter(r=>lo<=r.p&&r.p<=hi);
     const place=n=>n<lo?precise(lo-n)+' below':n>hi?precise(n-hi)+' above':n===lo?'on the lower edge':n===hi?'on the upper edge':'inside';
     const state=r=>!r.gap?'at quote':r.inside?'nearby':r.opposite&&!undirected.has(r.p)?'opposite side':'outside cutoff';
     const item=(r,i)=>'#'+(i+1)+' '+precise(r.p)+' — '+state(r);
     const scope=' Only surviving levels from the original watch set are counted.';
     if(mode.movement){
      if(mode.prior&&(!previous||previous.checked>updated.checked||now()-previous.time>=RECENT))
       return 'I need two recent successful checks. Say “recheck nearby alerts” again.';
      const old=mode.prior?previous:{price:close,time:quoteTime};
      const span=precise(old.price)+' at '+clock(old.time)+' ('+place(old.price)+') → '+precise(price)+' at '+clock(time)+' ('+place(price)+') device time. ';
      const opposite=old.price<lo&&price>hi||old.price>hi&&price<lo;
      const start=lo<=old.price&&old.price<=hi,end=lo<=price&&price<=hi;
      const result=opposite?'Quotes on opposite sides.':start===end?'Both quotes '+(end?'in the band.':'outside on the same side.'):
       end?'Only the later quote is in the band.':'Only the earlier quote is in the band.';
      return desk.name(k)+' • '+title+span+result+(old.time===time?' Same minute candle.':'')+
       ' The path between quotes is unknown.'+caution;
     }
     if(mode.neighbors){
      const below=sorted.filter(r=>r.p<lo).at(-1),above=sorted.find(r=>r.p>hi);
      const edge=(r,n)=>r?precise(r.p)+' ('+precise(Math.abs(r.p-n))+' from the edge)':'none recorded';
      return header+title+'Nearest below — '+edge(below,lo)+'. Nearest above — '+edge(above,hi)+'.'+scope+caution;
     }
     if(mode.focus){
      if(!inside.length)return header+title+'No watched levels in this band.'+scope;
      const {move,id}=mode;
      let i,ties='';
      if(move&&id!==undefined)return 'Use either a band number or a direction.';
      if(['closest','nearest','furthest'].includes(move)){
       const best=inside.reduce((v,r)=>move==='furthest'?Math.max(v,r.gap):Math.min(v,r.gap),inside[0].gap);
       const tied=inside.filter(r=>precise(r.gap)===precise(best));
       i=inside.indexOf(tied[0]);
       if(tied.length>1)ties=' '+tied.length+' tied at displayed precision. Showing the lowest price.';
      }else if(id!==undefined)i=id-1;
      else if(move==='first'||move==='last')i=move==='first'?0:inside.length-1;
      else{
       if(bandView.index==null)return 'Say “first band target” or give a band number after the recheck.';
       i=bandView.index+(move==='next'?1:move==='previous'?-1:0);
      }
      const r=inside[i];
      if(!r)return 'Choose a band target from 1 to '+inside.length+'. I kept your position.';
      bandView.index=i;
      return header+title+item(r,i)+'. '+detail(r)+'. From lower edge '+precise(r.p-lo)+', from upper edge '+precise(hi-r.p)+'.'+ties+caution;
     }
     if(mode.bounds)bandView.index=inside.length?0:null;
     return header+title+inside.length+' distinct watched levels, '+inside.filter(r=>r.inside).length+' nearby. Quote '+place(price)+'. '+
      (inside.length?inside.slice(0,5).map(item).join(' • ')+'. '+(inside.length>5?'First five shown. ':'')+'Try “closest band target”. ':
       'Try “show alert band neighbours”. ')+'Say “compare alert band quotes” for movement or give a different upper edge to compare filters.'+scope+caution;
    }
    if(mode.update==='ranks'||mode.update==='rankFocus'){
     if(!previous||previous.checked>updated.checked||now()-previous.time>=RECENT)
      return 'I need two recent successful checks. Say “recheck nearby alerts” again.';
     const focus=mode.update==='rankFocus';
     if(focus&&(!rankView||rankView.size!==tracked.length)){
      rankView=null;
      return 'Say “compare alert priorities” to get current change numbers.';
     }
     // Reconstruct both rankings over the same surviving sources, never over
     // removed levels. Positions use competition ranks at displayed precision.
     const sort=focus?rankView.sort:mode.sort||rankSort;
     const pct=sort==='percentage',by=pct?'percentage of target':'absolute gap';
     function ranked(quote){
      const list=rows.map(({p})=>{
       const gap=Math.abs(p-quote),metric=pct?100*(gap/p):gap;
       const side=undirected.has(p)||(p>close)===(p>quote);
       const out=!gap?'at target':!side?'opposite side':gap>threshold?'outside cutoff':'';
       return {p,metric,shown:precise(metric),out};
      }).sort((a,b)=>a.metric-b.metric);
      let index=0,leader;
      for(const r of list){
       if(r.out)continue;
       index++;
       if(!leader||leader.shown!==r.shown)leader={shown:r.shown,rank:index,size:0};
       r.group=leader;
       leader.size++;
      }
      return new Map(list.map(r=>[r.p,r]));
     }
     const before=ranked(previous.price),after=ranked(price);
     const label=r=>r.out||(r.group.size>1?'tied ':'')+'#'+r.group.rank;
     const show=r=>label(r)+' ('+r.shown+(pct?'%':'')+')';
     const delta=Array.from(after.values()).map(b=>{
      const a=before.get(b.p);
      const kind=a.out?'entered':b.out?'left':a.group.rank>b.group.rank?'moved up':a.group.rank<b.group.rank?'moved down':'held their rank';
      return {a,b,kind,changed:label(a)!==label(b)||a.group?.size!==b.group?.size};
     }).filter(({a,b})=>!a.out||!b.out);
     const headline=desk.name(k)+' by '+by+' for still watched targets. Previous quote '+precise(previous.price)+' → '+precise(price)+
      (previous.time===time?' (same minute candle). ':'. ')+'Cutoff '+precise(threshold)+' in price units. ';
     const line=({a,b},i)=>(i+1)+'. '+precise(a.p)+' — '+show(a)+' → '+show(b);
     if(focus){
      const i=mode.id!==undefined?mode.id-1:mode.move==='first'?0:mode.move==='last'?rankView.order.length-1:
       rankView.index+(mode.move==='next'?1:mode.move==='previous'?-1:0);
      const row=delta.find(d=>d.a.p===rankView.order[i]);
      if(!row)return 'Choose an alert rank change from 1 to '+rankView.order.length+'. I kept your position.';
      rankView.index=i;
      const {a,b}=row;
      let reason;
      if(a.out||b.out)reason=a.out?'Previously '+a.out+', now inside the cutoff on an eligible side.':
       b.out==='opposite side'?'The quote is now on the opposite side of the directed target.':
       b.out==='at target'?'The quote equals the target, so it has no remaining gap to rank.':'The new gap exceeds '+precise(threshold)+'.';
      else{
       const ahead=(x,y)=>!!x.group&&x.group.rank<y.group.rank;
       const gained=delta.filter(d=>ahead(d.a,a)&&!ahead(d.b,b));
       const lost=delta.filter(d=>!ahead(d.a,a)&&ahead(d.b,b));
       const levels=list=>list.slice(0,3).map(d=>precise(d.a.p)).join(', ')+(list.length>3?' and '+(list.length-3)+' more':'');
       reason=[gained.length?'No longer ahead — '+levels(gained)+'.':'',lost.length?'Now ahead — '+levels(lost)+'.':'',
        'Tied peers at displayed precision '+(a.group.size-1)+' → '+(b.group.size-1)+'.'].filter(Boolean).join(' ');
      }
      return headline+line(row,i)+'. '+reason+caution;
     }
     const filter=({'joined':'entered','dropped out of':'left'})[mode.filter]||mode.filter;
     const selected=delta.filter(d=>!filter?d.changed:filter==='stayed tied'?d.a.group?.size>1&&d.b.group?.size>1:d.kind===filter);
     rankSort=sort;
     rankView=selected.length?{order:selected.map(d=>d.a.p),size:tracked.length,index:0,sort}:null;
     return headline+(selected.length?selected.slice(0,4).map(line).join('. ')+'. '+
      (selected.length>4?'Showing 4 of '+selected.length+'. ':'')+'Try “explain alert rank change one”.':
      filter?'No matching priority movements.':'No shortlist membership, rank or tie-count changes.')+caution;
    }
    if(mode.update==='age'||mode.update==='attention'||mode.update==='focus'){
     const age=Math.floor((now()-time)/1000),since=Math.floor((now()-updated.checked)/1000);
     const timing='Minute candle timestamp '+clock(time)+' device time, '+age+' seconds ago. Checked '+since+' seconds ago.'+
      (time===(previous?.time??quoteTime)?' Same minute candle as the preceding reading.':'')+' The timestamp is not the time of the last trade.';
     if(mode.update==='age')return timing+' Say “recheck nearby alerts” for another quote.';
     const intro=desk.name(k)+' at '+precise(price)+'. '+timing+' ';
     const near=rows.filter(r=>r.inside);
     const pct=r=>r.gap/r.p;
     const describe=r=>detail(r)+' • '+precise(100*pct(r))+'% of target, '+(r.p>price?'above':'below')+' the quote'+
      (!r.was?' (entered cutoff)':'');
     if(mode.update==='focus'){
      if(!shortlist)return 'Say “show my alert shortlist” first. Each recheck starts a new selection.';
      const byPrice=new Map(near.map(r=>[r.p,r]));
      const list=shortlist.order.map(p=>byPrice.get(p));
      if(list.some(r=>!r)){
       shortlist=null;
       return 'The watched targets changed. Say “show my alert shortlist” to rebuild it.';
      }
      const i=mode.id!==undefined?mode.id-1:mode.move==='first'?0:mode.move==='last'?list.length-1:
        shortlist.index+(mode.move==='next'?1:mode.move==='previous'?-1:0);
      const r=list[i];
      if(!r)return 'Choose a shortlisted alert from 1 to '+list.length+'. I kept your position.';
      shortlist.index=i;
      const mid=previous&&Math.abs(previous.price-r.p);
      const movement=previous?' Previous recheck gap '+precise(mid)+' → '+precise(r.gap)+
        (precise(mid)===precise(r.gap)?' (unchanged).':r.gap<mid?' (closer).':' (farther).'):' Only one successful recheck so far.';
      return intro+'Shortlisted alert '+(i+1)+' of '+list.length+' by '+shortlist.by+'. '+describe(r)+
        '. Original cutoff '+precise(threshold)+'.'+movement+caution;
     }
     const hits=rows.filter(r=>!r.gap);
     const crossed=rows.filter(r=>r.opposite&&!r.inside);
     const facts=(hits.length?'At target in this quote — '+precise(hits[0].p)+'. ':'')+
      (crossed.length?crossed.length+' opposite-side '+(crossed.length===1?'target excluded. ':'targets excluded. '):'');
     const metric=mode.sort==='percentage'?pct:r=>r.gap;
     near.sort((a,b)=>metric(a)-metric(b));
     if(mode.sort==='sides'){
      const side=(label,r)=>label+' — '+(r?describe(r):'none nearby');
      return intro+facts+side('Below',near.find(r=>r.p<price))+'. '+side('Above',near.find(r=>r.p>price))+'.'+caution;
     }
     if(!near.length){shortlist=null;return intro+facts+'No remaining target is nearby on an eligible side.'+caution;}
     const by=mode.sort==='percentage'?'percentage of target':'absolute gap';
     rankSort=mode.sort;
     shortlist={order:near.map(r=>r.p),index:0,by};
     const tied=near.filter(r=>precise(metric(r))===precise(metric(near[0]))).length;
     return intro+facts+'Nearby targets from the original watch list by '+by+'. '+
      (tied>1?tied+' tied for closest at displayed precision. ':'')+
      near.slice(0,3).map((r,i)=>(i+1)+'. '+describe(r)).join('. ')+'. '+
      (near.length>3?'Showing 3 of '+near.length+'. ':'')+'Try “explain shortlisted alert one”.'+
      (previous?' Say “compare alert priorities” for rank changes.':'')+caution;
    }
    if(mode.update==='history'&&(!previous||previous.checked>updated.checked||now()-previous.time>=RECENT))
     return 'I need two recent successful checks. Say “recheck nearby alerts” again.';
    if(mode.update==='inspect'||mode.update==='pair'||mode.update==='history'&&mode.id!==undefined){
     if(!levelView)return 'Say “show all nearby alerts” first to number the original levels.';
     if(levelView.list.some(x=>!unique.some(y=>y.p===x.p))){levelView=null;return 'The levels changed. Say “show all nearby alerts” for new numbers.';}
     if(mode.update==='pair'){
      const [i,j]=mode.ids,[x,y]=mode.ids.map(n=>rows.find(r=>r.p===levelView.list[n-1]?.p));
      if(!x||!y||i===j)return 'Choose two different numbers from the current '+levelView.list.length+' levels.';
      const leader=(a,b)=>a===b?'tie':'level '+(a<b?i:j);
      const describe=(n,r)=>'Level '+n+' — '+detail(r)+(r.inside?' (nearby)':r.gap===0?'':' (outside nearby selection)')+'. ';
      return header+describe(i,x)+describe(j,y)+'Smaller gap now — '+leader(x.gap,y.gap)+
       '. Smaller percentage of target — '+leader(x.prior/x.p,y.prior/y.p)+' originally, '+leader(x.gap/x.p,y.gap/y.p)+' now.'+caution;
     }
     const row=rows.find(x=>x.p===levelView.list[mode.id-1]?.p);
     if(!row)return 'Choose a level from 1 to '+levelView.list.length+'.';
     if(mode.update==='inspect')return header+detail(row)+'.'+caution;
    }
    if(mode.update==='history'){
     const lead=desk.name(k)+' gaps (original → previous → latest). Quotes '+precise(close)+' → '+precise(previous.price)+' → '+precise(price)+
      (previous.time===time?' (both checks used the same minute candle). ':'. ');
     const selected=mode.id===undefined?rows:rows.filter(r=>r.p===levelView.list[mode.id-1].p);
     const list=selected.map(r=>{
      const mid=Math.abs(r.p-previous.price);
      const movement=(a,b)=>precise(a)===precise(b)?0:Math.sign(b-a);
      return {...r,mid,first:movement(r.prior,mid),last:movement(mid,r.gap)};
     }).filter(r=>{
      if(!mode.trend)return true;
      if(mode.trend==='reversed direction')return r.first*r.last===-1;
      if(mode.trend==='kept getting closer')return r.first===-1&&r.last===-1;
      if(mode.trend==='kept moving away')return r.first===1&&r.last===1;
      return r.last===(mode.trend.startsWith('got closer')?-1:mode.trend.startsWith('moved away')?1:0);
     });
     const describe=r=>precise(r.p)+' — gap '+precise(r.prior)+' → '+precise(r.mid)+' → '+precise(r.gap)+
      (r.gap===0?' (at target)':r.last<0?' (closer)':r.last>0?' (farther)':' (unchanged)');
     return lead+(mode.trend?list.length+(list.length===1?' matching target. ':' matching targets. '):'')+list.slice(0,6).map(describe).join('. ')+(list.length>6?' (first six shown)':'')+caution;
    }
    if(mode.update==='summary'){
     const target=rows.find(x=>x.p===a.p);
     if(!target)return null;
     const active=rows.filter(x=>x.inside).sort((x,y)=>x.gap/x.p-y.gap/y.p);
     return header+'Original target '+detail(target)+'. '+(active.length?'Nearest by percentage among the original active targets — '+precise(active[0].p)+'.':'No original active target remains nearby on the requested side.')+
      caution+' Try “which alerts got closer?” or “which alerts entered the cutoff?” Say “show my alert shortlist” to rank nearby targets.';
    }
    const list=rows.filter(x=>mode.update==='got closer'?x.gap<x.prior:mode.update==='moved away'?x.gap>x.prior:
     mode.update==='changed sides'?x.opposite:mode.update==='are at target'?x.gap===0:
     mode.update==='are nearby now'?x.inside:mode.update==='stayed the same distance'?x.gap===x.prior:
     mode.update==='entered the cutoff'?!x.was&&x.gap<=threshold:x.was&&x.gap>threshold);
    return header+list.length+(list.length===1?' target ':' targets ')+mode.update+'. '+list.slice(0,6).map(detail).join('. ')+(list.length>6?' (first six shown)':'')+caution;
   }
   const describe=x=>{
    const pct=100*x.away/x.p;
    return precise(x.p)+' ('+precise(x.away)+(x.p>close?' above':' below')+', '+(pct<0.0001?'<0.0001':pct.toFixed(4))+'% of target)';
   };
   const rank=(rows,gap)=>rows.slice().sort((x,y)=>gap?x.away-y.away:x.away/x.p-y.away/y.p);
   if(mode.bracket){
    const ordered=rank(unique,true),lo=ordered.find(x=>x.p<close),hi=ordered.find(x=>x.p>close);
    return intro+'Closest on each side — '+(lo?describe(lo):'no verified level below')+' and '+(hi?describe(hi):'no verified level above')+'.'+
     (lo&&hi?' They were '+precise(hi.p-lo.p)+' apart.':'');
   }
   if(typeof mode==='object'){
    if(!levelView)return 'Say “show all nearby alerts” first to see the numbered levels from the original quote.';
    // Never shift an existing number to another target after a removal.
    const levels=new Set(unique.map(x=>x.p));
    if(levelView.list.some(x=>!levels.has(x.p))){
     levelView=null;
     return 'The eligible levels changed. Say “show all nearby alerts” for new numbers.';
    }
    const {list}=levelView;
    if(mode.pair){
     const [i,j]=mode.pair,[x,y]=[list[i-1],list[j-1]];
     if(!x||!y||i===j)return 'Choose two different numbers from the current '+list.length+' levels.';
     const winner=(v,w)=>v===w?'tie':'level '+(v<w?i:j);
     return intro+'Level '+i+' — '+describe(x)+'. Level '+j+' — '+describe(y)+'. They were '+precise(Math.abs(x.p-y.p))+
      ' apart. Smaller absolute gap — '+winner(x.away,y.away)+'. Smaller percentage of target — '+winner(x.away/x.p,y.away/y.p)+'.';
    }
    if(mode.inspect!==undefined){
     const x=list[mode.inspect-1];
     if(!x)return 'Choose a level from 1 to '+list.length+'.';
     const margin=usual/4-x.away;
     return intro+'Level '+mode.inspect+' — '+describe(x)+'. Its gap was '+(margin?precise(margin)+' inside':'exactly at')+' the cutoff of '+precise(usual/4)+
      '. Among all '+unique.length+' verified levels, it ranked '+(unique.filter(y=>y.away/y.p<x.away/x.p).length+1)+
      ' by percentage and '+(unique.filter(y=>y.away<x.away).length+1)+' by absolute gap.';
    }
    if(mode.sort){
     const gap=mode.sort!=='percentage';
     levelView={...levelView,list:rank(list,gap),gap,page:0};
    }
    if(mode.page){
     const last=Math.ceil(list.length/5)-1;
     const index=({first:0,last,next:levelView.page+1,previous:levelView.page-1})[mode.page];
     if(index<0||index>last)return 'Already on the '+(index<0?'first':'last')+' alert page. The list is unchanged.';
     levelView.page=index;
    }
   }else{
    const gap=mode==='distance',ranked=rank(unique,gap);
    const list=mode==='others'?ranked.filter(x=>x.p!==a.p):mode==='second'?ranked.slice(1,2):
     mode==='above'?ranked.filter(x=>x.p>close):mode==='below'?ranked.filter(x=>x.p<close):ranked;
    if(!list.length)return intro+'I can’t verify another nearby target'+(['above','below'].includes(mode)?' '+mode+' that quote':'')+' from that check. '+cutoff;
    levelView={list,gap,page:0,mode};
   }
   const {list,gap,page}=levelView,start=page*5;
   const title=levelView.mode==='second'?'Next verified target by percentage':gap?'By absolute gap':'By percentage of target';
   return intro+title+' — '+list.slice(start,start+5).map((x,i)=>(start+i+1)+'. '+describe(x)).join(', ')+'.'+
    (list.length>5?' Page '+(page+1)+' of '+Math.ceil(list.length/5)+' • '+list.length+' distinct levels.'+(start+5<list.length?' Say “next alert page”.':''):'')+
    (gap&&list.some(x=>x.p===a.p)&&list[0].p!==a.p?' The reminder used percentage distance, so its order differed.':'')+
    (list.length>1?' Try “compare alerts 1 and 2”.':'')+' Say “recheck nearby alerts” for a new quote.';
  }
  return {kind:'alert',id,reason,compare,recheck,valid:()=>fresh()&&valid(a,k),text:desk.name(k)+' is at '+fmt(close)+', '+fmt(a.away,close)+' from '+a.from+' at '+fmt(a.p)+'. A normal day covers about '+fmt(usual,close)+'.'+
    (nearby.some(x=>x.p!==a.p)?' Say “show all nearby alerts” to compare levels.':''),
   why:a.from+' at '+fmt(a.p)+' on the chart you have open, and the last '+days.length+' daily candles.'};
 }
 async function release(s,k,skip){
  const initial=mine(k);if(!initial.length&&!k)return skip('noMarket');
  const E=await ask(()=>world.events());if(!Array.isArray(E)||!here())return skip('calendar');
  const current=mine(k),rows=initial.filter(row=>present(row,current));
  const checked=now(),today=new Date(checked).toDateString();
  const inWindow=(t,at)=>t-at>SOON&&t-at<=LATER&&new Date(t).toDateString()===new Date(at).toDateString();
  const due=[],seen=new Set();
  for(const row of E){
   if(!eventActive(row)||typeof row.at!=='string'||typeof row.key!=='string'||row.key.length>300||/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(row.key))continue;
   const t=Date.parse(row.at),[currency,title]=row.key.split('|').map(x=>x.trim());
   if(!title||!inWindow(t,checked))continue;
   const label=(currency==='ALL'?'':currency+' ')+title,identity=t+'|'+label.toLowerCase();
   if(seen.has(identity))continue;
   seen.add(identity);
   const hit=m=>!!m&&(currency==='ALL'||legs(m).includes(currency));
   due.push({t,currency,label,hit,key:row.key,chart:hit(k)});
  }
  // Across simultaneous releases, prefer a match on the chart being viewed.
  due.sort((a,b)=>a.t-b.t||Number(b.chart)-Number(a.chart));
  for(const e of due){
   const a=e.chart?rows.find(r=>r.m===k):rows.find(r=>e.hit(r.m)),m=a?a.m:e.chart?k:null;if(!m)continue;
   const id='news:'+e.key+':'+e.t;if(s.told[id])continue;
   const fact=a?'you have '+(a.from==='your price alert'?'a price alert':'an alert line')+' on '+desk.name(m)+' at '+fmt(a.p):'you have the '+desk.name(m)+' chart open';
   const related=due.filter(x=>x.hit(m)&&x.t>=e.t);
   const link=e.currency==='ALL'?'The calendar marks it for all markets.':legs(m).length===2?
    e.currency+' is one side of '+desk.name(m)+'.':desk.name(m)+' is grouped with '+e.currency+' releases on the desk.';
   const reason='I mentioned '+e.label+' because '+fact+'. '+link+' This is a calendar match, not a forecast.';
   // A numbered view never moves the original reminder. “When is it?”
   // always refers to the remark. Only explicit numbers compare entries.
   let view;
   function agenda(mode){
    const end=checked+LATER;
    const header=desk.name(m)+' calendar checked at '+clock(checked)+' local · from the flagged release to '+(new Date(end).toDateString()===today?clock(end)+' local':'local midnight')+'. ';
    const time=x=>clock(x.t)+' local ('+new Date(x.t).toISOString().slice(11,16)+' UTC)';
    // Recompute time remaining, not the source list. A temporary time
    // window must never change the meaning of a previously spoken number.
    if(mode.upcoming||mode.minutes!==undefined||mode.number!==undefined){
     const at=now(),window=mode.minutes;
     if(!Number.isFinite(at)||at<checked)return 'The device clock changed. I can’t verify the countdown.';
     if(window!==undefined&&!(window>=1&&window<=240))return 'Choose a window from 1 to 240 minutes.';
     if(!view&&mode.number!==undefined)return 'Say “show the release timeline” first to see numbered matches.';
     if(!view)view={rows:related,page:0,filter:'All matches'};
     const line=(x,i)=>i+'. '+x.label+' scheduled for '+time(x)+' · in '+hours(x.t-at);
     const intro=header+view.filter+' at '+clock(at)+' local. ';
     if(mode.number!==undefined){
      const x=view.rows[mode.number-1];
      if(!x)return 'Choose a release number from 1 to '+view.rows.length+'.';
      return intro+line(x,mode.number)+'.';
     }
     const cutoff=window===undefined?end:at+window*60000;
     const beyond=cutoff>end||new Date(cutoff).toDateString()!==today;
     const matches=[];
     for(const [index,x] of view.rows.entries()){
      if(x.t<=at)continue;
      if(x.t>cutoff||mode.upcoming==='next'&&matches.length&&x.t!==matches[0].x.t)break;
      matches.push({x,index});
     }
     const scope=window===undefined?(mode.upcoming==='next'?'Next scheduled time':'Upcoming'):'Next '+window+' min';
     const notes=window!==undefined&&beyond?' The saved calendar ends before this window does.':'';
     return intro+scope+' · '+(matches.length?matches.length+' scheduled.':'No matches in this snapshot.')+notes+
      matches.slice(0,5).map(({x,index})=>'\n'+line(x,index+1)).join('')+
      (matches.length>5?'\nShowing the first five. Ask “when is release '+(matches[5].index+1)+'?” for the next one.':'');
    }
    if(!view&&!mode.filter)return 'Say “show the release timeline” first to see numbered matches.';
    if(mode.pair){
     const [a,b]=mode.pair.map(n=>view.rows[n-1]);
     if(!a||!b||a===b)return 'Choose two different release numbers from the current list of '+view.rows.length+'.';
     const [early,late]=a.t<=b.t?[a,b]:[b,a];
     const delta=late.t-early.t;
     const gap=delta<60000?'less than a minute':(delta%60000?'about ':'')+(Math.round(delta/60000)===1?'one minute':hours(delta));
     return header+early.label+' at '+time(early)+(delta?' was scheduled '+gap+' before '+late.label+' at '+time(late):' and '+late.label+' were scheduled together')+'.';
    }
    if(mode.filter){
     const counts=new Map();
     for(const x of related)counts.set(x.t,(counts.get(x.t)||0)+1);
     const f=mode.filter,rows=related.filter(x=>f==='all'||(f==='overlaps'?counts.get(x.t)>1:x.currency===f));
     if(!rows.length)return header+'No '+(f==='overlaps'?'simultaneous':f==='ALL'?'global':f)+' matches in this snapshot.'+(view?' The previous list is unchanged.':'');
     view={rows,page:0,filter:f==='all'?'All matches':f==='overlaps'?'Simultaneous matches':f==='ALL'?'Global matches':f+' matches'};
    }
    const pages=Math.ceil(view.rows.length/5);
    const page=mode.page?({first:0,last:pages-1,previous:view.page-1,next:view.page+1})[mode.page]:0;
    if(page<0||page>=pages)return 'Already on the '+(page<0?'first':'last')+' release page. The list is unchanged.';
    view.page=page;
    const start=page*5;
    return [header+view.filter+' · page '+(page+1)+' of '+pages+'.',
     ...view.rows.slice(start,start+5).map((x,i)=>(start+i+1)+'. '+time(x)+' — '+x.label),
     ...(page+1<pages?['Say “next release page”.']:[]),
     ...(view.rows.length>1?['Try “compare releases 1 and 2” or “what’s due in the next hour?”']:[])].join('\n');
   }
   const follow=mode=>{
    if(mode==='reason')return reason;
    const intro='From the calendar checked at '+clock(checked)+' device time, ';
    if(typeof mode==='object')return agenda(mode);
    if(mode==='time')return intro+e.label+' was scheduled for '+clock(e.t)+' on this device ('+new Date(e.t).toISOString().slice(11,16)+' UTC), in '+hours(e.t-now())+'.';
    const time=mode==='after'?related.find(x=>x.t>e.t)?.t:e.t;
    const others=related.filter(x=>x!==e&&x.t===time);
    if(!others.length)return intro+'I saw no other matching release for '+desk.name(m)+(mode==='after'?' later in the four-hour window.':' at that time.');
    return intro+'other matches for '+desk.name(m)+' at '+clock(time)+' — '+others.slice(0,5).map(x=>x.label).join(', ')+(others.length>5?' and '+(others.length-5)+' more':'')+'.';
   };
   return {kind:'news',id,reason,follow,deliverable:()=>inWindow(e.t,now()),
    valid:()=>new Date(now()).toDateString()===today&&e.t>now()&&(!a||valid(a,k)),
    text:e.label+' is due at '+clock(e.t)+' (in '+hours(e.t-now())+'), and '+fact+'.'+(related.length>1?' Say “show the release timeline” for '+related.length+' matches.':''),why:'the desk’s release calendar, and because '+fact+'.'};
  }
  return skip('noMatch');
 }
 function patternFor(history,s,k,field,audit){
  const plan=field==='plan',label=plan?'plan not followed':field;
  const key=k+':'+field,cutoff=s.patternReset?.[key];
  const eligible=Number.isSafeInteger(cutoff)?history.filter(e=>Date.parse(e.closedAt)>cutoff):history;
  const rows=eligible.slice(0,5),prior=eligible.slice(5,10);
  // A tied group can span either cutoff. Keep a field only when every
  // candidate for that slot agrees, including entries beyond the tenth.
  const disputed=new Set();
  for(const boundary of [5,10]){
   if(eligible.length<=boundary)continue;
   const at=Date.parse(eligible[boundary].closedAt);
   if(at!==Date.parse(eligible[boundary-1].closedAt))continue;
   const same=eligible.filter(e=>Date.parse(e.closedAt)===at);
   for(const name of ['plan','mood']){
    if(!same.some(e=>e[name]!==same[0][name]))continue;
    if(boundary===5){
     audit.tied=true;
     disputed.add(name);
     for(let i=0;i<rows.length;i++)if(Date.parse(rows[i].closedAt)===at)rows[i]={...rows[i],[name]:null};
    }else for(let i=0;i<prior.length;i++)if(Date.parse(prior[i].closedAt)===at)prior[i]={...prior[i],[name]:null};
   }
  }
  const known=e=>plan?['yes','no'].includes(e.plan):knownMoods.has(e.mood);
  const matches=e=>plan?e.plan==='no':e.mood===field;
  const marked=rows.filter(matches);
  if(marked.length<3)return null;
  // Two explicitly different recent marks can change the coaching question.
  // Missing fields and simultaneous closes do not establish a change in order.
  const changed=rows.slice(0,2).every(e=>known(e)&&!matches(e))&&Date.parse(rows[1].closedAt)>Date.parse(rows[2].closedAt);
  const said=marked.length+' of your last '+rows.length+' '+desk.name(k)+' trades are marked “'+label+'”';
  const missing=rows.filter(e=>!known(e)).length;
  const tips=plan?'Which step in the original plan was hardest to follow?':'What happened just before you felt that way?';
  const recent=changed?(plan?'Your two most recent entries say you followed the plan.':'Your two most recent mood marks were different from “'+label+'”.'):'';
  const next=changed?'What did you do differently?':tips;
  let trend='I need two groups of five trades with complete marks and a clear time boundary to compare “'+label+'”.';
  if(prior.length===5&&!missing&&prior.every(known)&&Date.parse(rows[4].closedAt)>Date.parse(prior[0].closedAt)){
   const before=prior.filter(matches).length,after=marked.length;
   trend='On '+desk.name(k)+', “'+label+'” appeared on '+before+' of the previous five entries and '+after+' of the latest five. '+
    (before===after?'The count stayed the same.':before>after?'That mark was less frequent.':'That mark was more frequent.')+
    ' This compares journal marks, not trade outcomes.';
  }
  const when=marked.map(e=>date(e.closedAt)+' at '+clock(e.closedAt)).join(', ');
  const reason='When I checked, '+said+'. Matching close times on this device — '+when+'.'+
   (missing?' Missing marks — '+missing+'. I didn’t count those as matches.':'')+
   (disputed.has(plan?'plan':'mood')?' Close times tied across the latest five. I left conflicting marks unknown.':'')+
   (rows.some(e=>audit.conflicts.has(e.id??e.key))?' Copies of an entry disagreed. I excluded disputed fields.':'')+
   ' This only describes the entries I saw in the last 30 days.';
  const review=markReview(desk.name(k),label,plan,rows.map((e,i)=>{
   const sinceReset=f=>!(Date.parse(e.closedAt)<=s.patternReset?.[k+':'+f]);
   const tied=[eligible[i-1],eligible[i+1]].some(other=>other&&Date.parse(other.closedAt)===Date.parse(e.closedAt));
   return {when:date(e.closedAt)+' at '+clock(e.closedAt),closed:Date.parse(e.closedAt),match:known(e)?matches(e):null,out:false,tied,
    mood:knownMoods.has(e.mood)&&sinceReset(e.mood)?e.mood:null,
    missed:sinceReset('plan')&&['yes','no'].includes(e.plan)?e.plan==='no':null};
  }),now,prior.map(e=>({when:date(e.closedAt)+' at '+clock(e.closedAt),closed:Date.parse(e.closedAt),match:known(e)?matches(e):null})),
   !!eligible[10]&&Date.parse(eligible[9].closedAt)===Date.parse(eligible[10].closedAt));
  const flags=rows.map(e=>known(e)?matches(e):null);
  return {key,label,changed,reason,next,trend,review,flags,text:changed?recent+' Earlier, three were marked “'+label+'” on '+desk.name(k)+'.':said+'.'};
 }
 // A pattern pause is narrower than disabling the journal topic. Retain only
 // the canonical market, mark type and expiry. Never persist a review or text.
 function patternPauses(s){
  const t=now(),out=new Map();
  if(Array.isArray(s.patternPauses))for(const row of s.patternPauses){
   if(!marketKey(row?.market)||!['plan',...moods].includes(row.field)||!Number.isSafeInteger(row.until)||row.until<=t)continue;
   out.set(row.market+':'+row.field,{market:row.market,field:row.field,until:row.until});
  }
  return out;
 }
 // A saved interest may break a tie between independently supported marks.
 // Never pass saved text to the desk, copy it to a review or count it as evidence.
 const linkModes={all:'eligible saved topics',focus:'only your chosen coaching focus',recent:'only repeated goal misses or mistakes',off:'journal marks only'};
 const linkMode=s=>s.journalLinks===undefined?'all':typeof s.journalLinks==='string'&&Object.hasOwn(linkModes,s.journalLinks)?s.journalLinks:'off';
 const linkPaused=s=>s.journalLinksUntil!==undefined&&(!Number.isSafeInteger(s.journalLinksUntil)||s.journalLinksUntil>now());
 function journalLinkSettings(q,raw){
  const status=/^(?:show|explain|review)(?: me)? (?:my |the )?journal (?:personalisation|personalization|coaching links|tie breakers)$/.test(q);
  const choose=/^(?:use|try|preview) (?:my )?(only my focus|only repeated reports|saved topics|journal marks only|my focus only|repeated reports only) (?:for|in) journal (?:suggestions|patterns|remarks)$/.exec(q);
  const toggle=/^(pause|disable|turn off|resume|enable|turn on) (?:my |the )?journal (?:coaching links|personali[sz]ation)(?: for (a week|one day|[1-9]\d? days?))?$/.exec(q);
  if(!status&&!choose&&!toggle)return null;
  if(!here())return {text:'Sign back in to check journal preferences.'};
  const s=load(true,true);
  if(!s)return {text:'I couldn’t read the journal preferences. Nothing changed.'};
  const description=()=>linkPaused(s)?'paused'+(Number.isSafeInteger(s.journalLinksUntil)?' until '+date(s.journalLinksUntil)+' at '+clock(s.journalLinksUntil):'')+
   ' (underlying preference • '+linkModes[linkMode(s)]+')':linkModes[linkMode(s)];
  if(status)return {text:'Journal tie breakers • '+description()+'. Only patterns with at least three matching marks and equal recent status can use coaching context. '+
   'Say “use only my focus for journal suggestions”, “use only repeated reports for journal suggestions”, “use saved topics for journal suggestions” or “pause journal coaching links for a week”.'};
  if(toggle?.[2]){
   const days=toggle[2]==='a week'?7:toggle[2]==='one day'?1:parseInt(toggle[2],10);
   if(toggle[1]!=='pause'||days>30)return {text:'Use “pause journal coaching links” for 1 to 30 days. Nothing changed.'};
   s.journalLinksUntil=now()+days*DAY;
  }else if(toggle?.[1]==='pause'){
   s.journalLinksUntil=null;
  }else if(toggle?.[1]==='resume'){
   if(s.journalLinksUntil===undefined)return {text:'No journal coaching pause is active. Say “show journal coaching links” to check the preference.'};
   delete s.journalLinksUntil;
  }else{
   const mode=choose?choose[1].includes('focus')?'focus':choose[1].includes('repeated')?'recent':choose[1]==='journal marks only'?'off':'all':
    /^(?:pause|disable|turn off)$/.test(toggle[1])?'off':'all';
   if(mode==='all')delete s.journalLinks;else s.journalLinks=mode;
   delete s.journalLinksUntil;
  }
  const reply='Journal tie breakers • '+description()+'.';
  if(/[?？]/.test(raw)||/^(?:try|preview) /.test(q))return {text:'Preview only. '+reply+' Nothing changed.'};
  if(!here()||!save(s))return {text:'I couldn’t save that preference here. Nothing changed.'};
  generation++;
  if(last?.kind==='journal')last=null;
  heldReview=null;
  return {text:reply+' Saved on this device. Journal entries, coaching records and reminder limits are unchanged.'};
 }
 function journalPriority(patterns,k,s){
  const mode=linkMode(s);
  if(patterns.length<2||patterns[0].changed!==patterns[1].changed||mode==='off'||linkPaused(s)||!here())return '';
  try{
   const c=JSON.parse(store().getItem('aureum.saturn.coach.v1:'+u)),today=day();
   if(!Array.isArray(c?.items)||c.items.length>20||c.paused||c.quiet||
      ![1,3,7].includes(c.every??1)||!Number.isSafeInteger(c.told??0)||today-(c.told??0)<(c.every??1))return '';
   const marks={plan:/\b(?:my plan|the plan|trading plan|trade plan|without a plan)\b/,
    rushed:/\brush(?:ed|ing)?\b/,revenge:/\brevenge\b/,greedy:/\bgreed(?:y)?\b/,
    fearful:/\bfear(?:ful)?\b/,bored:/\bbored(?:om)?\b/,tired:/\btired(?:ness)?\b/};
   const markets={xau:/\b(?:gold|xau(?:usd)?)\b/,nas100:/\b(?:nasdaq(?: 100)?|nas ?100|nq)\b/,
    eurusd:/\beur ?\/? ?usd\b/,gbpusd:/\b(?:gbp ?\/? ?usd|cable)\b/,usdjpy:/\busd ?\/? ?jpy\b/,
    btcusd:/\b(?:bitcoin|btc(?:usd)?)\b/,xag:/\b(?:silver|xag(?:usd)?)\b/};
   const scores=new Map();
   for(const item of c.items){
    if(!item||item.muted||item.unhelpful>=2||!Number.isSafeInteger(item.id)||item.id<1||
       c.focus&&item.id!==c.focus||!['goal','habit','mistake'].includes(item.kind)||
       !Number.isSafeInteger(item.at)||item.at>today||typeof item.text!=='string'||item.text.length>500||
       !Array.isArray(item.days)||!Array.isArray(item.kept)||item.days.includes(today)||item.kept.includes(today))continue;
    const t=item.text.toLowerCase();
    const named=Object.keys(markets).filter(m=>markets[m].test(t));
    if(named.some(m=>m!==k))continue;
    const matches=Object.keys(marks).filter(f=>marks[f].test(t));
    if(matches.length!==1)continue;
    const key=k+':'+matches[0];
    if(mode==='focus'&&!c.focus)continue;
    const missed=new Set(item.days),met=new Set(item.kept),days=[];
    let conflicts=0;
    for(let day=today-1;day>=Math.max(today-7,item.at);day--){
     if(missed.has(day)&&met.has(day)){conflicts++;continue;}
     if(missed.has(day)||met.has(day))days.push(missed.has(day));
    }
    const slips=days.filter(Boolean).length;
    // A habit can match a topic but has no coach outcome semantics. Two
    // recent positive reports soften the priority of an earlier recurrence.
    const repeated=item.kind!=='habit'&&slips>=2&&(days[0]||days[1]);
    if(mode==='recent'&&!repeated)continue;
    const weight=c.focus&&mode!=='recent'?4:repeated?3:named.length?2:1;
    const reason=weight===4?'it matches your chosen coaching focus':weight===3?
     (item.kind==='goal'?'you reported missing a matching goal':'it matches a mistake you reported')+' on at least two separate days in the past week':
     'it matches a saved coaching topic'+(weight===2?' for this market':'');
    const detail=weight===3?'You reported '+(item.kind==='goal'?'a missed goal':'a mistake')+' on '+slips+' of '+days.length+
     ' unambiguous reported days in the last seven completed days.'+(conflicts?' Conflicting days excluded • '+conflicts+'.':'')+
     ' Missing days are unknown.':'A saved '+item.kind+' matched the topic. I didn’t use a frequency estimate.';
    const prior=scores.get(key);
    if(!prior||weight>prior.weight)scores.set(key,{weight,reason,detail});
    else if(weight===prior.weight&&detail!==prior.detail)scores.set(key,{weight,reason:'more than one saved topic matched this pattern',
     detail:'Several saved items matched. Their counts are kept separate.'});
   }
   const [a,b]=patterns.map(p=>scores.get(p.key)?.weight||0);
   if(a===b)return '';
   const key=patterns[a>b?0:1].key;
   return {key,...scores.get(key)};
  }catch{return '';}
 }
 // Resets remove an older suffix from the same sorted journal. Pair only the
 // common prefix by position, since different trades can close together.
 function pairedPatterns(a,b,detail){
  const n=Math.min(a.flags.length,b.flags.length),both=[],current=[],other=[],neither=[],missing=[];
  for(let i=0;i<n;i++){
   const x=a.flags[i],y=b.flags[i];
   (x==null||y==null?missing:x&&y?both:x?current:y?other:neither).push(i+1);
  }
  const known=n-missing.length;
  const line=(p,count)=>'“'+p.label+'” on '+count+' of '+known;
  const totals='On entries with both marks known, '+line(a,both.length+current.length)+' and '+line(b,both.length+other.length)+'. ';
  const rank=current.length===other.length?'The counts are tied.':'“'+(current.length>other.length?a:b).label+'” appears more often.';
  const group=(label,entries)=>label+' — '+(entries.join(', ')||'none');
  const limits=(a.flags.length!==b.flags.length?' Only the '+n+' shared entries are compared.':'')+
   (missing.length?' I left out '+missing.length+' with missing or disputed marks.':'');
  const note=' These marks don’t establish cause or trade results.';
  if(!known)return 'No shared entries with both marks known.'+limits;
  if(detail)return 'Original entry numbers, newest first\n'+[group('Both',both),group('Only “'+a.label+'”',current),
   group('Only “'+b.label+'”',other),group('Neither',neither),group('Unknown',missing)].join('\n')+limits+note;
  return totals+rank+' Both patterns matched on '+both.length+' of '+known+'.'+limits+note+' Ask “which entries matched both?” for the breakdown.';
 }
 function patternFollow(q,raw,recent){
  const list=/^(?:show|list) (?:my )?(?:journal )?(?:pattern snoozes|paused patterns)$/.test(q);
  const resume=/^(?:clear|cancel|end) (?:all |my |all my )?(?:journal )?pattern snoozes$/.test(q);
  const single=/^(?:cancel|end|clear) (?:the )?pattern snooze (?:number )?(\d+|one|two|three|four|five)$/.exec(q);
  const pause=/^(?:pause|mute|snooze|skip) (?:only |just )?(?:this|that) (?:journal )?pattern(?: (?:on|for) this (?:market|chart))? for (?:(\d+|one|two|three|seven|fourteen|thirty) days?|(a week|two weeks))$/.exec(q);
  const options=/^(?:what else (?:could|should|can) i review|what other patterns (?:did you (?:find|notice)|are there)|show (?:the |my )?(?:other |available )?journal patterns)$/.test(q);
  const move=/^(?:(?:show|review|open|switch to|go back to) )?(?:the )?(next|other|previous|original|first|second) (?:journal )?pattern$/.exec(q);
  const why=/^why (?:this|that) pattern first$/.test(q);
  const alternative=/^(?:what about|what was|what is|tell me about|explain) (?:the )?(?:other|alternative) (?:journal )?pattern$/.test(q);
  const proof=/^(?:what (?:evidence|marks) (?:supports?|backs up)|which (?:trades|entries) (?:matched|support)|why did you flag) (?:the )?(other|current|this) (?:journal )?pattern$/.exec(q);
  const compare=/^(?:compare (?:both|the two|these|the) (?:journal )?patterns|compare (?:this|the current) (?:pattern )?(?:with|to) the other(?: pattern| one)?|which pattern (?:is more common|happens more often|appeared more often)|do (?:these|the two|both) patterns overlap|how many (?:trades|entries) matched both(?: patterns)?)$/.test(q);
  const detail=/^(?:(?:which|what) (?:trades|entries) (?:matched|had|showed) both(?: patterns)?|show (?:me )?(?:the )?(?:pattern overlap|overlapping entries|pattern breakdown))$/.test(q);
  const basis=/^(?:which (?:goal|habit|mistake|reports|coaching topic) (?:matched|influenced this|did you use)|how many days did i report (?:that|this)|show (?:me )?(?:the )?coaching evidence|did (?:my )?(?:goals|habits|coaching|reports) affect (?:this|that|the order))$/.test(q);
  const neutral=/^(?:what would (?:come|be) first without coaching|what if (?:you|we) (?:used|use) (?:only )?journal marks(?: only)?|show (?:me )?(?:the )?order without coaching)$/.test(q);
  const practice=/^(?:how (?:can|should) i practi[cs]e (?:this|that|this pattern)|give me (?:one |a )?(?:journal |pattern )?exercise for (?:this|that|this pattern))$/.test(q);
  if(!list&&!resume&&!single&&!pause&&!(recent?.patterns&&(options||move||why||alternative||proof||compare||detail||basis||neutral||practice)))return null;
  if(!here())return {text:'Sign back in to manage journal patterns.'};
  const s=load(true,true);
  if(!s)return {text:'I couldn’t read the journal preferences. Nothing changed.'};
  const paused=patternPauses(s),question=String(raw).includes('?');
  const ordered=[...paused.values()].sort((a,b)=>a.until-b.until);
  const name=r=>desk.name(r.market)+' • '+(r.field==='plan'?'plan not followed':r.field);
  if(list){
   pauseList={at:now(),snapshot:JSON.stringify(ordered)};
   return {text:ordered.length?ordered.map((r,i)=>(i+1)+'. '+name(r)+' until '+date(r.until)+' at '+clock(r.until)+' local time.').join('\n')+
    '\nSay “cancel pattern snooze one” or “clear pattern snoozes”.':'No current journal pattern snoozes.'};
  }
  if(!resume&&!single&&(!recent?.patterns||!reviewCurrent(recent,s)))return {text:'I need a recent journal pattern on this chart. Nothing changed.'};
  if(resume||single||pause){
   let reply;
   if(single){
    const row=ordered[({one:1,two:2,three:3,four:4,five:5}[single[1]]??Number(single[1]))-1];
    if(!row||!pauseList||!(now()-pauseList.at>=0&&now()-pauseList.at<RECENT)||pauseList.snapshot!==JSON.stringify(ordered))
     return {text:'Say “show pattern snoozes” first to confirm the current numbers. Nothing changed.'};
    paused.delete(row.market+':'+row.field);
    reply='End the pause for '+name(row)+'.';
   }else if(resume){
    if(!paused.size)return {text:'No current journal pattern snoozes.'};
    paused.clear();reply='Clear all journal pattern snoozes.';
   }else{
    const n=pause[2]?(pause[2]==='a week'?7:14):({one:1,two:2,three:3,seven:7,fourteen:14,thirty:30}[pause[1]]??Number(pause[1]));
    if(!Number.isInteger(n)||n<1||n>30)return {text:'Choose 1 to 30 days. Nothing changed.'};
    if(!marketKey(recent.market)||paused.size>=60)return {text:'I can’t save another market pause. Nothing changed.'};
    const until=now()+n*DAY;
    paused.set(recent.key,{market:recent.market,field:recent.key.split(':')[1],until});
    reply='Pause “'+recent.label+'” on '+desk.name(recent.market)+' until '+date(until)+' at '+clock(until)+' local time.';
   }
   if(question)return {text:'Preview only. '+reply+' Nothing changed.'};
   if(paused.size)s.patternPauses=[...paused.values()];else delete s.patternPauses;
   if(!here()||!save(s))return {text:'I couldn’t save that on this device. Nothing changed.'};
   resetRemark();
   return {text:'Saved. '+reply+' Your journal, topic settings and reminder limits are unchanged.'};
  }
  const rows=recent.patterns,i=rows.findIndex(p=>p.key===recent.key);
  if(basis)return {text:recent.priorityDetail?'For the original suggestion “'+rows[0].label+'” • '+recent.priorityDetail+
    ' Those reports helped choose the order. They add no journal marks. Say “show journal coaching links” for controls.':
    'No coaching topic decided this order. I used the eligible journal patterns.'};
  if(neutral){
   const order=rows.slice().sort((a,b)=>Number(a.changed)-Number(b.changed)||Number(b.label==='plan not followed')-Number(a.label==='plan not followed'));
   return {text:'Journal marks alone • '+order.map(p=>'“'+p.label+'”').join(' then ')+'. '+
    (order[0]===rows[0]?'The original first pattern stays first.':'Coaching changed which one came first.')+' Your current selection and preferences are unchanged.'};
  }
  if(practice){
   if(recent.review.edited())return {text:'Restore the original marks before choosing examples from the original suggestion.'};
   const f=recent.key.split(':')[1];
   const exercise={plan:'Name the first planned step that differed. Write a check for that step.',
    rushed:'Identify the first moment you felt rushed. Which check could you pause for next time?',
    revenge:'What did you want to undo at that moment? Write one pause cue.',
    greedy:'What expectation changed? Compare it with the original plan.',
    fearful:'What did you notice before the fear? Separate one observation from one assumption.',
    bored:'What were you waiting for? Name one reason to step away.',
    tired:'What was the first sign of fatigue? Write down one cue to take a break.'};
   return {text:'For “'+recent.label+'” • '+recent.review.next(recent.changed?'Your latest marks differ. What helped you change your routine?':exercise[f])+
    ' Your journal is unchanged. Say “compare my pattern progress” to check earlier entries.'};
  }
  if(alternative||proof||compare||detail){
   const other=rows[1-i];
   const target=proof&&proof[1]!=='other'?rows[i]:other;
   if(!target)return {text:'Only one eligible pattern on this chart. I need two to compare them.'};
   if(recent.review.edited())return {text:'Restore the original marks before checking the original pattern evidence. Your temporary review is unchanged.'};
   if(compare||detail)return {text:pairedPatterns(rows[i],other,detail)};
   if(proof)return {text:target.reason+' Your selection is unchanged.'};
   return {text:target.text+' '+target.next+' Your selection is unchanged. Say “compare both patterns” to check the overlap.'};
  }
  if(why&&recent.priorityReason)return {text:'Both patterns met the journal threshold and had the same recent status. I put “'+rows[0].label+'” first because '+recent.priorityReason+'. Only the journal marks count toward the threshold.'};
  if(why)return {text:'I checked the plan and repeated mood marks on this market. I put patterns still present in the recent marks before ones that changed, with plan checks first in a tie. The first was “'+rows[0].label+'”.'};
  if(options)return {text:(rows.length===1?'Only one eligible pattern. ':'These patterns may share trades. ')+
   rows.map((p,j)=>(j+1)+'. '+p.text+(j===i?' Current.':'')).join('\n')+(rows.length>1?' Say “review the other pattern” for a comparison exercise.':'')};
  const target=move[1]==='other'?1-i:move[1]==='next'?i+1:move[1]==='previous'?i-1:move[1]==='second'?1:0;
  const item=rows[target];
  if(!item||target===i)return {text:'No different pattern in that direction. Your selection is unchanged.'};
  if(question)return {text:item.text+' Your selection is unchanged.'};
  if(recent.review.edited())return {text:'Restore the original marks before switching patterns. Your temporary review is unchanged.'};
  last={...recent,...item};
  return {text:item.text+' '+item.review.next(item.next)+' Say “show the marks” to check the count.'};
 }
 async function journal(s,k,skip){
  if(!k)return skip('noChart');
  const E=await ask(()=>world.journal());if(!Array.isArray(E))return skip('entries');
  if(!here())return null;
  const seen=new Map(),audit={conflicts:new Set(),tied:false},rows=[],at=now();
  const entries=E.filter(e=>e&&(!Object.hasOwn(e,'u')||e.u===u)&&desk.key(e.symbol)===k&&Date.parse(e.closedAt)<=at&&at-Date.parse(e.closedAt)<FRESH)
   .sort((a,b)=>Date.parse(b.closedAt)-Date.parse(a.closedAt));
  for(const e of entries){
   if(rows.length>=10&&Date.parse(e.closedAt)!==Date.parse(rows[9].closedAt))break;
   const key=e.id??e.key;
   if(key==null||key===''){rows.push(e);continue;}
   if(!seen.has(key)){
    seen.set(key,rows.length);
    rows.push(e);
    continue;
   }
   const i=seen.get(key),prior=rows[i];
   if(Date.parse(prior.closedAt)!==Date.parse(e.closedAt))continue;
   for(const name of ['plan','mood','lesson'])if(prior[name]!==e[name]){
    rows[i]={...rows[i],[name]:null};
    audit.conflicts.add(key);
   }
  }
  if(!rows.length)return skip('noEntries');
  const id='pattern:'+k;
  if(rows.length>=3&&!(s.told[id]&&day()-s.told[id]<7)){
   const candidates=['plan',...moods].map(field=>patternFor(rows,s,k,field,audit)).filter(Boolean);
   const paused=patternPauses(s),patterns=candidates.filter(p=>!paused.has(p.key)).sort((a,b)=>Number(a.changed)-Number(b.changed));
   const match=journalPriority(patterns,k,s);
   const priorityReason=match?.reason;
   if(match&&patterns[1].key===match.key)patterns.reverse();
   if(patterns.length)return {kind:'journal',id,patterns,...patterns[0],priorityReason,priorityDetail:match?.detail,why:'your own marks in your trade journal, over the last 30 days.'+(match?' Ask “why this pattern first?” for the tie-break.':''),
     valid:(current=load())=>{
      const muted=patternPauses(current);
      if(match){
       const fresh=journalPriority(patterns,k,current);
       if(fresh?.key!==match.key||fresh.reason!==priorityReason||fresh.detail!==match.detail)return false;
      }
      return patterns.every(p=>!muted.has(p.key))&&['plan',...moods].every(f=>current.patternReset?.[k+':'+f]===s.patternReset?.[k+':'+f]);
     }};
   if(candidates.length)return skip('patternPaused');
  }
  const e=rows[0],lesson=typeof e.lesson==='string'?e.lesson.replace(/[\x00-\x1f<>]+/g,' ').trim():'';
  if(rows.length>1&&Date.parse(e.closedAt)===Date.parse(rows[1].closedAt)&&
   rows.some(row=>Date.parse(row.closedAt)===Date.parse(e.closedAt)&&typeof row.lesson==='string'&&row.lesson.trim()))return skip('tiedLesson');
  // their own words only, and never a line that would read as a call to trade
  if(!lesson||/\b(?:buy|sell|go long|go short)\b/i.test(lesson))return skip(audit.tied?'tiedMarks':audit.conflicts.size?'uncertainMarks':'noLesson');
  const lid='lesson:'+(e.id||e.key||e.closedAt)+':'+lesson.length;if(s.told[lid])return skip('noLesson');
  return {kind:'journal',id:lid,text:'On your last '+desk.name(k)+' trade you wrote this lesson: “'+lesson.slice(0,200)+(lesson.length>200?'…':'')+'”',why:'the lesson on your journal entry for the trade closed on '+date(e.closedAt)+'.'};
 }
 // ctx: {market: the open chart's market, coachDay: the day the coach last spoke, free(): still a good moment}
 async function suggest(ctx={}){
  let s=load();
  if(heldReview&&!reviewCurrent(heldReview,s))heldReview=null;
  if(last&&(blocked(s)||excluded(s,last.kind)))last=null;
  if(!here()||asleep||suppress(s)||s.day===day())return '';
  if(ctx.coachDay===day()){
   decision={at:now(),day:day(),coach:true,sameChart:ctx.sameChart};
   return '';
  }
  const started=generation;
  asleep=true;
  try{
   claim();
   const k=ctx.market?desk.key(ctx.market):null;
   const sources=[['alert',nearAlert],['news',release],['journal',journal]];
   const rank=ranking(s,k);
   sources.sort(([a],[b])=>rank.order.indexOf(a)-rank.order.indexOf(b));
   const trace={at:now(),day:day(),market:k,order:sources.map(([k])=>k),ranking:rank,reasons:{},sameChart:ctx.sameChart};
   const record=()=>{
    for(const key of trace.order)if(key!==trace.choice&&!trace.reasons[key])trace.reasons[key]='interrupted';
    if(started===generation&&here())decision=trace;
    return '';
   };
   for(const [kind,find] of sources){
    s=load();
    if(suppress(s)||ranking(s,k).key!==rank.key||s.day===day()||!here()||started!==generation)return '';
    const skip=reason=>{trace.reasons[kind]=reason;return null;};
    if(excluded(s,kind)){skip('skipped');continue;}
    const spaced=state=>marketSpacing(state).find(row=>row.market===k&&row.kind===kind);
    const spacing=spaced(s);
    if(spacing&&spacing.last+spacing.days>day()){skip('spaced');continue;}
    if(topicBudget(s,kind)?.full){skip('capped');continue;}
    if(kind==='alert'&&!k){skip('noChart');continue;}
    const r=await find(s,k,skip);if(started!==generation||!here())return '';if(!r)continue;
    s=load();if(suppress(s)||ranking(s,k).key!==rank.key||excluded(s,kind)||s.day===day())return '';
    if(JSON.stringify(spacing)!==JSON.stringify(spaced(s)))return '';
    if(topicBudget(s,kind)?.full){skip('capped');continue;}
    if(ctx.free&&!ctx.free()){skip('busy');return record();}
    if(ctx.sameChart&&!ctx.sameChart())return '';
    if(r.deliverable&&!r.deliverable()||r.valid&&!r.valid()){skip('stale');return record();}
    if(!here()||started!==generation||quietWindow(s))return '';
    // Repeating the same alert or pattern replaces its ID's day. Preserve
    // the older day alone so rolling counts still include both deliveries.
    const priorDay=s.told[r.id];
    if(Number.isSafeInteger(priorDay)&&priorDay<day()&&day()-priorDay<30)s.told['topicDay:'+kind+':'+priorDay]=priorDay;
    s.day=day();s.told[r.id]=day();
    if(spacing){
     spacing.last=s.day;
     s.marketSpacing=marketSpacing(s).map(row=>row.market===k&&row.kind===kind?spacing:row);
    }
    for(const x in s.told)if(day()-s.told[x]>60)delete s.told[x];
    if(!save(s)){skip('storage');return record();}   // what cannot be remembered would be said again
    trace.choice=kind;
    for(const later of trace.order.slice(trace.order.indexOf(kind)+1))trace.reasons[later]='later';
    record();
    heldReview=null;
    feedbackPage=null;
    spacingPage=null;
    last={...r,at:now(),day:s.day,sameChart:ctx.sameChart,market:k,ranking:rank,spacingAtDelivery:spacing};
    return r.text+(r.review&&!r.changed?r.review.contextHint():'')+'\nFrom: '+r.why+(r.review?' Say “show the marks” to check the count.':'')+
     (r.patterns?.length>1?' Another pattern also matched. Ask “what else should I review?”':'')+
     (marketKey(k)&&!s.ignoreRemarkOrder?' Say “more like this” or “less like this” to change this market’s order for 30 days.':'')+
     (marketKey(k)?' Say “too often” for spacing options.':'')+' Say “not helpful” or “stop volunteering”.';
   }
   return record();
  }finally{asleep=false;}
 }
 // Only an explicit pause carries a review across topics. Reuse the delivery
 // timestamp and the in-memory mark projection, never a new journal lookup.
 function reviewCurrent(r,s,at=now(),present=here){
  const age=at-r.at;
  try{
   return age>=0&&age<RECENT&&present()&&(!r.sameChart||r.sameChart())&&
    !blocked(s)&&!excluded(s,'journal')&&s.told[r.id]===r.day&&(!r.valid||r.valid(s));
  }catch{return false;}
 }
 // The shared review picker gets only a deadline and a reference for
 // matching its prior choice. No entry, market, account or edit is exposed.
 function pausedReview(){
  const r=heldReview,token=reviewToken;
  if(!r||!token)return null;
  const at=now();
  if(!reviewCurrent(r,load(),at,signedIn)||heldReview!==r||token!==reviewToken)return null;
  return {token,remainingMs:RECENT-(at-r.at)};
 }
 function pausedProgress(token){
  if(!token)return null;
  if(pausedReview()?.token===token)return heldReview.review?.progress?.()||null;
  if(pausedFeedback()?.token!==token)return null;
  const view=heldFeedback.view,snap=feedbackSnapshot(view);
  if(!snap||heldFeedback?.token!==token)return null;
  return 'Page '+(view.start/pageSize+1)+' of '+Math.max(1,Math.ceil(snap.rows.length/pageSize))+'. '+snap.rows.length+' preferences.'+(view.undo?' One edit can be undone.':'');
 }
 function reviewCommand(q,raw){
  const cmd=/^(pause|hold|resume|continue|return to|go back to|discard|end|cancel) (?:(?:my|this|that|the) )?(?:paused |temporary )?(?:(journal|journal mark|mark|pattern) )?review$/.exec(q);
  if(!cmd)return null;
  const active=last?.review?last:null;
  if(!active&&!heldReview&&!cmd[2]?.startsWith('journal'))return null;
  const r=heldReview||active;
  if(!r||!reviewCurrent(r,load())){
   if(active)last=null;
   heldReview=null;
   return {text:'There’s no current journal mark review here. Your journal is unchanged.'};
  }
  if(String(raw).includes('?'))return {text:'The review is '+(heldReview?'paused':'open')+'. Ask directly to change it.'};
  if(['discard','end','cancel'].includes(cmd[1])){
   last=null;heldReview=null;
   return {text:'Discarded the temporary review and its edits. Your journal is unchanged.'};
  }
  if(['pause','hold'].includes(cmd[1])){
   if(!heldReview)reviewToken=Object.freeze(Object.create(null));
   heldReview=r;last=null;
   const seconds=Math.max(0,Math.floor((RECENT-(now()-r.at))/1000));
   return {text:'Review paused in this chat. Say “resume journal review” on the same chart. Time left — '+Math.floor(seconds/60)+'m '+seconds%60+'s.'};
  }
  last=r;heldReview=null;
  return {text:'Back to the same snapshot.\n'+r.review.resume()};
 }
 // every message passes here; a reply only for words that are about these remarks
 function heard(raw){
  const spacingView=spacingPage;spacingPage=null;
  const q=q0(raw),age=last?now()-last.at:Infinity;
  const links=q.length<=120&&journalLinkSettings(q,raw);
  if(links)return links;
  const hours=q.length<=120&&scheduleHours(q,raw);
  if(hours)return hours;
  const feedbackReview=q.length<=120&&feedbackReviewCommand(q,raw);
  if(feedbackReview)return feedbackReview;
  if(heldFeedback)pausedFeedback();
  const view=feedbackPage;feedbackPage=null;
  const correctionReply=q.length<=120&&editFeedback(q,raw,view);
  if(correctionReply)return correctionReply;
  const review=q.length<=120&&reviewCommand(q,raw);
  if(review)return review;
  if(heldReview&&!reviewCurrent(heldReview,load()))heldReview=null;
  if(!q||q.length>120){last=null;return null;}
  if(last&&(!here()||age<0||age>=RECENT||last.sameChart&&!last.sameChart()))last=null;
  const budget=budgetCommand(q,raw);
  if(budget)return budget;
  const recent=last;
  const spacing=spacingCommand(q,raw,recent,spacingView);
  if(spacing)return spacing;
  const patternReply=patternFollow(q,raw,recent);
  if(patternReply)return patternReply;
  const rating=feedback(q,raw,recent);
  if(rating)return rating;
  const explanation=explainDecision(q);
  if(explanation)return explanation;
  if(q==='lift the general remark pause'){
   if(!here())return {text:'Sign back in before changing remarks.'};
   const s=load();s.quiet=false;
   if(!save(s))return {text:'I couldn’t save that on this device. Nothing changed.'};
   resetRemark();
   return {text:'General pause lifted. Topic settings, snoozes and daily limits are unchanged.'};
  }
  const preference=preferences(q);
  if(preference)return preference;
  const set=(change,text)=>{const s=load();change(s);return {text:save(s)?text:'I couldn’t save that on this device. Nothing changed.'};};
  if(recent&&DISMISS.test(q)){last=null;return set(s=>{s.off[recent.kind]=true;},'Dropped. I will not raise '+KEYS[recent.kind]+' remarks again. Say “turn remarks on” to bring them back.');}
  if(OFF.test(q)){last=null;heldReview=null;return set(s=>{s.quiet=true;},'Understood: I will not bring up alerts, releases or your journal unasked. Say “turn remarks on” to change that. Release heads-ups, fired alerts and the coach’s reminders have their own switches.');}
  if(ALSO.test(q)){const s=load();s.quiet=true;save(s);last=null;heldReview=null;return null;}
  if(ON.test(q)||ALSO_ON.test(q)){last=null;heldReview=null;}
  if(ON.test(q))return set(s=>{s.quiet=false;s.off={};delete s.resumeDay;delete s.snoozes;},'On again: at most one remark a day from your alerts, the release calendar or your journal, with its source.');
  if(ALSO_ON.test(q)){const s=load();s.quiet=false;s.off={};save(s);return null;}
  const pattern=recent?.kind==='journal'&&recent.next;
  const correction=pattern&&/^(?:(?:this|that) (?:pattern|habit) (?:no longer applies|doesn'?t apply (?:to me )?anymore|is out of date)|start (?:over|fresh) (?:on|with) (?:this|that) pattern|reset (?:this|that) pattern)$/.test(q);
  const trend=pattern&&/^(?:am i (?:getting better|improving)|is (?:that|this|it) (?:improving|getting (?:better|worse)|happening (?:more|less)(?: often)?)|compare (?:that|this|the last five) (?:to|with) (?:the )?(?:previous|prior) (?:five|5)(?: trades)?|how (?:has (?:that|this|it) changed|did (?:that|this|it) change))$/.test(q);
  const next=pattern&&/^(?:what (?:can|should) i (?:review|work on|do about (?:it|that|this))|how (?:can|do) i (?:improve|work on (?:it|that|this)))$/.test(q);
  const evidence=pattern&&/^(?:(?:which|what) (?:trades|entries|journal entries)(?: (?:were those|did you count|did you use|matched))?|when did (?:this|that|it) happen|how did you count (?:this|that|it))$/.test(q);
  const news=recent?.kind==='news'&&newsQuestion(q);
  const comparison=recent?.kind==='alert'&&alertComparison(q0(raw,true));
  if(comparison?.change)comparison.implicitBand=!/\balert band\b/i.test(raw);
  if(comparison?.update==='band'&&String(raw).includes('?')){
   if(comparison.change)comparison.hypothetical=true;
   if(comparison.swap){comparison.swap=false;comparison.compare=true;}
  }
  const follow=correction||trend||comparison||news||next||evidence||WHY.test(q)||recent?.kind==='alert'&&alertQuestion(q0(raw,true));
  if(recent&&(follow||recent.review)){
   const s=load();
   // A failed state read also fails closed: the delivery record must still exist.
   if(!blocked(s)&&!excluded(s,recent.kind)&&s.told[recent.id]===recent.day&&
      (!recent.valid||recent.valid())&&here()&&last===recent){
    if(recent.review){
     const review=recent.review;
     const response=review.respond(q,String(raw).includes('?'));
     if(response)return {text:response};
     if(!follow){last=null;return null;}
     if(review.edited()&&!correction){
      if(evidence)return {text:review.list()};
      if(next)return {text:review.next()};
      if(trend)return {text:'The review has temporary changes. Restore the original marks before comparing two groups of five trades.'};
      return {text:review.summary()+' This uses your temporary review changes. Your journal is unchanged.'};
     }
    }
    if(correction){
     if(String(raw).includes('?'))return {text:'A reset would count only new trades for this pattern. Nothing changed.'};
     const t=now();
     s.patternReset=Object.fromEntries(Object.entries(s.patternReset||{}).filter(([,at])=>Number.isSafeInteger(at)&&at>t-FRESH&&at<=t));
     s.patternReset[recent.key]=t;
     if(!save(s))return {text:'I couldn’t save that correction on this device. Nothing changed.'};
     resetRemark();
     return {text:'I’ll count this pattern on this market only from new trades closed after now. Your journal and other patterns are unchanged.'};
    }
    if(trend)return {text:recent.trend};
    if(!comparison)return {text:news?recent.follow(news):next?recent.review.next(recent.next):recent.reason||'From '+recent.why};
    if(comparison.update==='fetch')return recent.recheck(recent);
    const text=recent.compare(comparison);
    if(text&&last===recent&&here()&&(!recent.sameChart||recent.sameChart()))return {text};
   }
  }
  last=null;   // the talk moved on: a later “not helpful” is about something else
  return null;
 }
 function resetRemark(){generation++;last=null;heldReview=null;decision=null;feedbackPage=null;heldFeedback=null;pauseList=null;spacingPage=null;}
 return {suggest,heard,claim,recordCreatedAlerts,pausedReview,pausedFeedback,pausedProgress,leaveTopic(){last=null;feedbackPage=null;spacingPage=null;},previewHintsAllowed:()=>here()&&!suppress(load()),
  release:resetRemark,clearSession(){resetRemark();created.clear();}};
}
const api={create,OFF,ALSO};
if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnProactive=api;
})(typeof window!=='undefined'?window:globalThis);
