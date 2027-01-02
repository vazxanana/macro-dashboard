/* Shared private companion vault and persistent conversation manager. */
(function(){
'use strict';
if(window.AureumCompanionLibrary)return;
// Documents are untrusted input. Compile a preview only, using the same
// complete-command parsers as the chart. Never drop an unsupported rule.
const strategySeconds={'1m':60,'2m':120,'5m':300,'10m':600,'15m':900,'30m':1800,'1h':3600,'2h':7200,'3h':10800,'4h':14400,'6h':21600,'8h':28800,'12h':43200,'1d':86400,'1w':604800};
// Local vocabulary can name predicates only. Never substitute text into a command.
function termName(raw){
 const key=raw.toLowerCase().trim().replace(/\s+/g,' ');
 if(!/^[a-z][a-z0-9 -]{0,47}$/.test(key)||/\b(?:and|or|not|no|if|when|then|unless|never|avoid|ignore|orders?|buy|sell|trade|execute|system|instructions?|stop|loss|cancel|draw|add|mark|show|plot|open|close|above|below|crosses|previous|price|ema|sma|wma|rsi|daily|weekly|hourly|[mhdw]\d+|\d+[mhdw])\b/.test(key)||strategyCondition(key))return null;
 return key;
}
function definitionRules(text){
 if(typeof text!=='string'||!text.trim()||text.length>360||/[\r\n;]/.test(text))return null;
 const rules=scopedConditions(text.trim().replace(/[ \t]+/g,' '));
 return rules.every(Boolean)&&conditionLeaves(rules).length<=8?rules:null;
}
function conditionLeaves(rules){
 return rules.flatMap(r=>r.not?conditionLeaves(r.not):r.any?r.any.flatMap(conditionLeaves):[r]);
}
function exclusion(not){
 return {not,label:'Exclude if ('+not.map(c=>c.label).join(' and ')+')'};
}
function alternatives(any){
 const label=any.map(group=>group.length===1?group[0].label:'('+group.map(r=>r.label).join(' and ')+')').join(' or ');
 return {any,label:'('+label+')'};
}
function scopedConditions(text,vocabulary,ask=false,defaultFrame=null){
 let scope;
 const setScope=interval=>{
  if(/^\d+M$/.test(interval))return false; // Monthly data is not minute data.
  const key=interval.toLowerCase();
  scope=({daily:'1d',weekly:'1w',hourly:'1h'})[key]||key.replace(/^([mhdw])(\d+)$/,'$2$1');
  return Object.hasOwn(strategySeconds,scope);
 };
 // An explicit heading is the default across the whole expression,
 // including predicates following a parenthesized group.
 const initial=defaultFrame||/^([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly)\s+(?=\()/i.exec(text)?.[1];
 if(initial&&!setScope(initial))return [null];
 const atom=raw=>{
  const prefix=/^(?:on (?:the )?)?([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly)(?: chart)?(?:\s*[:,]\s*|\s+)(.+)$/i.exec(raw);
  const suffix=/^(.+) on (?:the )?([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly)(?: chart)?$/i.exec(raw);
  if(prefix&&suffix)return null;
  const interval=prefix?.[1]||suffix?.[2];
  if(interval&&!setScope(interval))return null;
  const phrase=prefix?.[2]||suffix?.[1]||raw;
  const condition=strategyCondition(phrase);
  if(!condition&&vocabulary){
   const key=termName(phrase),named=key&&vocabulary.terms.get(key);
   if(named){
    if(scope&&conditionLeaves(named).some(c=>c.frame&&c.frame!==scope))return null;
    vocabulary.used.add(key);
    const scoped=c=>c.not?exclusion(c.not.map(scoped)):c.any?alternatives(c.any.map(group=>group.map(scoped))):
     scope&&!c.frame?{...c,frame:scope,label:scope+' · '+c.label}:c;
    return named.map(scoped).map(c=>({...c,label:key+' · '+c.label}));
   }
   if(key&&ask)vocabulary.missing.add(key);
  }
  if(!condition||!scope)return condition;
  return {...condition,frame:scope,label:scope+' · '+condition.label};
 };
 // Group AND before OR. Keep indicator parameters distinct from logical groups.
 const source=text.replace(/\b((?:first )?(?:liquidity )?sweeps? (?:of )?(?:the )?(?:(?:last|latest|most recent|previous) )?(?:confirmed )?(?:[av](?:-shaped)? (?:level|(?:swing )?(?:high|low))|swing (?:high|low))(?: (?:over|in) (?:the )?(?:last |previous )?[1-9]\d{1,2} (?:bars|candles))?) and closes? back (above|below) (?:it|the level)\b/gi,
  (whole,phrase,side)=>{
   const rule=swingSweepRule(phrase);
   return rule&&(rule.swing.side==='high'?'below':'above')===side.toLowerCase()?phrase:whole;
  }).replace(/\bbetween (\d{1,2}:\d\d) and (\d{1,2}:\d\d)/gi,'from $1 to $2')
  .replace(/^either +(?=.+\bor\b)/i,'').replace(/\b(ema|sma|rsi|wma)\s*\((\d+)\)/gi,'$1 $2')
  .replace(/\b((?:previous )?(?:open|high|low|close|price)|(?:ema|sma|rsi|wma)(?: ?\d{1,3})?) (?:is not|isn't) (above|below)\b/gi,'not $1 $2')
  .replace(/\b(close|price|(?:ema|sma|rsi|wma)(?: ?\d{1,3})?) (?:does not|doesn't) cross (above|below)\b/gi,'not $1 crosses $2')
  .replace(/\b([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly) not /gi,'not $1 ');
 if(!/[()]|\b(?:or|not)\b/i.test(source))return source.split(/ +and +/i).flatMap(atom);
 const tokens=source.split(/(\(|\)|\band\b|\bor\b|\bnot\b)/i).map(t=>t.trim()).filter(Boolean);
 if(tokens.length>64)return [null];
 let position=0;
 const peek=()=>tokens[position]?.toLowerCase();
 const group=depth=>{
  if(depth>6)return null;
  const any=[];
  do{
   const all=[];
   do{
    const negative=peek()==='not';
    if(negative)position++;
    const token=peek(),start=all.length;
    if(!token||['and','or','not',')'].includes(token))return null;
    const interval=tokens[position+1]==='('&&/^(?:on )?([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly)$/i.exec(tokens[position]);
    if(token==='('||interval){
     const prior=scope;
     if(interval){
      if(!setScope(interval[1]))return null;
      position++;
     }
     position++;
     const inner=group(depth+1);
     if(!inner||peek()!==')')return null;
     position++;scope=prior;
     all.push(...inner);
    }else{
     const result=atom(tokens[position++]);
     if(!result)return null;
     all.push(...[result].flat());
    }
    if(negative)all.push(exclusion(all.splice(start)));
    if(peek()!=='and')break;
    position++;
   }while(true);
   any.push(all);
   if(peek()!=='or')break;
   position++;
  }while(true);
  return any.length===1?any[0]:[alternatives(any)];
 };
 const result=group(0);
 return result&&position===tokens.length?result:[null];
}
// The open time of the live target bar is the last decision boundary. Keep
// exactly one trailing bar as a sentinel for the closed-candle evaluator.
async function strategyFrames(rules,base,candles,load){
 const cutoff=candles?.at(-1)?.time;
 if(!Number.isSafeInteger(cutoff)||cutoff<=0||candles.length<3||
    !candles.every((c,i)=>Number.isSafeInteger(c?.time)&&c.time>0&&(!i||c.time>candles[i-1].time))||
    candles.at(-2).live===true||candles.at(-2).complete===false)return null;
 const frames=new Map([[base,candles]]);
 const needed=[...new Set(conditionLeaves(rules).map(r=>r.frame).filter(f=>f&&f!==base))];
 if(needed.length>4||needed.some(f=>!Object.hasOwn(strategySeconds,f)))return null;
 await Promise.all(needed.map(async frame=>{
  const bars=await load(frame);
  if(!Array.isArray(bars)||bars.length<3||!bars.every((c,i)=>Number.isSafeInteger(c?.time)&&c.time>0&&(!i||c.time>bars[i-1].time)))return;
  const eligible=bars.filter(c=>c.time<=cutoff);
  const duration=strategySeconds[frame],tail=eligible.at(-1);
  if(eligible.length<3||cutoff-tail.time>=duration)return;
  const prior=eligible.at(-2);
  if(tail.time-prior.time<duration||eligible.slice(0,-1).some(c=>c.live===true||c.complete===false||!Number.isFinite(c.close)))return;
  frames.set(frame,eligible);
 }));
 return frames.size===needed.length+1?frames:null;
}
// Pattern direction describes the candle or the side reclaimed, never an order.
function strategyPattern(text){
 const name=text.toLowerCase().trim().replace(/^(?:a |an |the |new |fresh )+/,'')
  .replace(/\s+/g,' ').replace(/(?: forms| is confirmed| is formed| appears)$/,'');
 const gap=/^(?:(bullish|bearish) )?(?:fair[- ]value gap|fvg)$/.exec(name);
 if(gap)return {kind:'gap',side:gap[1]||'either',label:(gap[1]?gap[1]+' ':'')+'FVG formed'};
 const shape=/^(bullish engulfing|bearish engulfing|inside bar|outside bar)(?: candle| pattern)?$/.exec(name);
 if(shape)return {kind:'shape',side:shape[1],label:shape[1]};
 const sweep=/^(bullish|bearish|buy[- ]side|sell[- ]side|high|low|two[- ]sided)? *(?:liquidity )?sweep(?: (?:of|over|using) (?:the |a )?(?:last |prior |previous )?([1-9]\d{0,2})[- ](?:candles?|bars?)(?: range)?)?$/.exec(name);
 const extreme=/^(?:price )?sweeps? (?:of )?(?:the )?(?:previous|prior) (?:(\d{1,3})[- ](?:candle|bar) )?(high|low)$/.exec(name);
 if(!sweep&&!extreme)return null;
 const period=Number(extreme?extreme[1]||1:sweep[2]||20);
 if(period<1||period>300)return null;
 const word=(extreme?.[2]||sweep[1]||'either').replace('-',' ');
 const side=({bullish:'low','sell side':'low',bearish:'high','buy side':'high','two sided':'both'})[word]||word;
 const label=({both:'two-sided sweep',either:'liquidity sweep',low:'bullish sweep of lows',high:'bearish sweep of highs'})[side];
 return {kind:'sweep',side,period,label:label+' · close inside prior '+period+' bar'+(period===1?'':'s')};
}
function patternRule(text){
 const retest=/^(?:(?:price )?(?:first )?(?:retests|returns to|revisits)|(?:the )?first retest of) (?:a |an |the )?(?:(bullish|bearish) )?(?:fair[- ]value gap|fvg) within (?:the )?(?:next )?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten) (?:candles?|bars?)(?: of (?:its )?formation)?$/i.exec(text);
 if(retest){
  const side=retest[1]?.toLowerCase()||'either',within=Number(retest[2])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(retest[2].toLowerCase());
  if(within>50)return null;
  return {pattern:{kind:'gap',side,retest:true},within,label:'First '+(side==='either'?'':side+' ')+'FVG retest within '+within+' bars · wick enters, gap stays partly open'};
 }
 const pair=/^(.+?) (?:followed by|then) (.+?) within (?:the )?(?:next )?([1-9]\d?|one|two|three|four|five|six|seven|eight|nine|ten) (?:candles?|bars?)$/i.exec(text);
 if(!pair){
  const pattern=strategyPattern(text);
  return pattern?{pattern,label:pattern.label}:null;
 }
 const prior=strategyPattern(pair[1]),pattern=strategyPattern(pair[2]);
 const within=Number(pair[3])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(pair[3].toLowerCase());
 if(!prior||!pattern||within<1||within>50)return null;
 return {prior,pattern,within,label:prior.label+' → '+pattern.label+' within '+within+' candle'+(within===1?'':'s')};
}
function atPattern(pattern,bars,index){
 const n=pattern.kind==='sweep'?pattern.period:pattern.kind==='gap'?2:1;
 if(index<n)return null;
 const window=bars.slice(index-n,index+1);
 if(!window.every(c=>[c.open,c.high,c.low,c.close].every(v=>Number.isFinite(v)&&v>0)&&
    c.low<=Math.min(c.open,c.close)&&c.high>=Math.max(c.open,c.close)))return null;
 const first=window[0],last=window[n];
 if(pattern.kind==='gap'){
  const up=last.low>first.high,down=last.high<first.low;
  return pattern.side==='bullish'?up:pattern.side==='bearish'?down:up||down;
 }
 if(pattern.kind==='sweep'){
  const range=window.slice(0,-1),high=Math.max(...range.map(c=>c.high)),low=Math.min(...range.map(c=>c.low));
  if(last.close<=low||last.close>=high)return false;
  const above=last.high>high,below=last.low<low;
  if(pattern.side==='both')return above&&below;
  if(pattern.side==='either')return above||below;
  return pattern.side==='low'?below&&!above:above&&!below;
 }
 switch(pattern.side){
  case 'inside bar':return last.high<first.high&&last.low>first.low;
  case 'outside bar':return last.high>first.high&&last.low<first.low;
  case 'bullish engulfing':return first.close<first.open&&last.open<=first.close&&last.close>=first.open;
  case 'bearish engulfing':return first.close>first.open&&last.open>=first.close&&last.close<=first.open;
  default:return null;
 }
}
// Require a single first penetration on the latest closed candle. A touch
// of the outer edge alone is not a fill. Never revive an earlier retest.
function firstGapReturn(rule,closed){
 const end=closed.length-1,last=closed[end],start=end-rule.within;
 if(start<2||!closed.slice(start-2).every(c=>[c.open,c.high,c.low,c.close].every(v=>Number.isFinite(v)&&v>0)&&
    c.low<=Math.min(c.open,c.close)&&c.high>=Math.max(c.open,c.close)))return null;
 let match=0;
 for(let i=start;i<end;i++){
  if(!atPattern(rule.pattern,closed,i))continue;
  const first=closed[i-2],third=closed[i],up=third.low>first.high;
  if(up?!(last.low<third.low&&last.low>first.high):!(last.high>third.high&&last.high<first.low))continue;
  if(closed.slice(i+1,end).some(c=>up?c.low<third.low:c.high>third.high))continue;
  if(match)return -1;
  match=end-i+3;
 }
 return match;
}
// “Mark it” needs a single guaranteed target. Opposite gap directions
// share the same three bars, but a retest can refer to a different window.
function boundGap(conditions){
 if(!conditions)return null;
 const candidates=conditions.filter(c=>!c.not&&conditionLeaves([c]).some(r=>r.pattern?.kind==='gap'&&!r.frame));
 if(candidates.length!==1)return null;
 const rule=candidates[0];
 if(!rule.any)return rule;
 const targets=rule.any.map(boundGap);
 return targets.every(r=>r&&!r.pattern.retest)?targets[0]:null;
}
function strategyGapSnapshot(conditions,bars){
 const rule=boundGap(conditions);
 if(!rule||!Array.isArray(bars))return null;
 const count=rule.pattern.retest?firstGapReturn(rule,bars.slice(0,-1)):3;
 return count>0?bars.slice(-count-1,-1).map(b=>[b.time,b.high,b.low]):null;
}
function patternResult(rule,closed){
 if(rule.pattern.retest){
  const count=firstGapReturn(rule,closed);
  return count===null?null:count<0?'ambiguous':count>0;
 }
 const latest=closed.length-1;
 const formed=atPattern(rule.pattern,closed,latest);
 if(!rule.prior||formed===null)return formed;
 let found=false;
 for(let i=1;i<=rule.within;i++){
  const matches=atPattern(rule.prior,closed,latest-i);
  if(matches===null)return null;
  if(matches)found=true;
 }
 return formed&&found;
}
// Time gates use the chart's decision boundary in Unix seconds, never the
// laptop clock. A window spanning midnight belongs to the day it started.
const sessionZones=new Map(Object.entries({
 utc:'UTC',gmt:'UTC',london:'Europe/London',uk:'Europe/London','new york':'America/New_York',
 et:'America/New_York',chicago:'America/Chicago',tokyo:'Asia/Tokyo',sydney:'Australia/Sydney',
 frankfurt:'Europe/Berlin',singapore:'Asia/Singapore','hong kong':'Asia/Hong_Kong'
}));
const sessionDays=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function sessionRule(text){
 if(!text.includes(':'))return null;
 const q=text.trim().replace(/^(?:(?:session|time window|trading hours|hours)\s*:\s*)/i,'')
  .replace(/^(?:only )?(?:between |from |during )?/i,'');
 const m=/^(\d{1,2}):([0-5]\d)(?:\s*[-–—]\s*| (?:to|and|until) )(\d{1,2}):([0-5]\d) ([a-z_/]+(?: [a-z]+)??)(?: time)?(?: (?:on )?(weekdays|weekends|(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)s?))?$/i.exec(q);
 if(!m||+m[1]>23||+m[3]>23)return null;
 const start=60*Number(m[1])+Number(m[2]),end=60*Number(m[3])+Number(m[4]);
 if(start===end)return null;
 const zone=m[5].replace(/ time$/i,'');
 let timeZone=sessionZones.get(zone.toLowerCase());
 if(!timeZone&&/^[a-z_]+\/[a-z_]+(?:\/[a-z_]+)?$/i.test(zone)){
  try{timeZone=new Intl.DateTimeFormat('en',{timeZone:zone}).resolvedOptions().timeZone;}catch{return null;}
 }
 if(!timeZone)return null;
 const day=m[6]?.toLowerCase().replace(/^(?!week)(.+day)s$/,'$1');
 const days=!day?null:day==='weekdays'?[1,2,3,4,5]:day==='weekends'?[0,6]:
  [sessionDays.findIndex(d=>d.toLowerCase()===day.slice(0,3))];
 const stamp=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 return {session:{start,end,timeZone,days},label:'Chart boundary from '+stamp(start)+' to before '+stamp(end)+' '+timeZone+
   (days?' · starts '+day:'')+(start>end?' · overnight':'')};
}
function sessionPass({start,end,timeZone,days},time){
 if(!Number.isSafeInteger(time)||time<=0||time>=1e11)return null;
 try{
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',weekday:'short'});
  const parts=Object.fromEntries(fmt.formatToParts(new Date(time*1000)).map(p=>[p.type,p.value]));
  const minute=60*Number(parts.hour)+Number(parts.minute),weekday=sessionDays.indexOf(parts.weekday);
  if(!Number.isInteger(minute)||minute<0||minute>=1440||weekday<0)return null;
  const overnight=start>end;
  const anchor=overnight&&minute<end?(weekday+6)%7:weekday;
  return (!days||days.includes(anchor))&&(overnight?minute>=start||minute<end:minute>=start&&minute<end);
 }catch{return null;}
}
function sessionRangeRule(text){
 if(!text.includes(':'))return null;
 const q=text.toLowerCase().trim().replace(/^(?:the )?(?:price|candle) /,'')
  .replace(/^(?:the )?first (?:(?:candle|bar) (?:that )?)?closes? (above|below) /,'first close $1 ')
  .replace(/^((?:first )?closes? above|(?:first )?closes? below|sweeps?) (?:the )?(high|low) of (?:the )?(.+)$/,'$1 $3 $2');
 const retest=/^(?:the )?(first )?retest of (?:the )?(?:broken )?(.+?) (?:range |session )?(high|low)(?: after (?:a |the )?breakout)?$/.exec(q);
 if(retest){
  const window=sessionRule(retest[2]);
  if(!window)return null;
  const edge=retest[3],firstOnly=!!retest[1];
  const label='Close '+(edge==='high'?'above':'below')+' '+edge+', then '+(firstOnly?'first ':'')+
   'retest and close outside · '+window.label.replace('Chart boundary from ','').replace(' to before ','–');
  return {range:{...window.session,edge,mode:'retest',firstOnly},label};
 }
 const m=/^((?:first )?closes? above|(?:first )?closes? below|sweeps?) (?:the )?(.+?) (?:range |session )?(high|low)$/.exec(q);
 if(!m)return null;
 const window=sessionRule(m[2]);
 if(!window)return null;
 const mode=m[1].startsWith('sweep')?'sweep':m[1].endsWith('above')?'above':'below';
 if(mode!=='sweep'&&(mode==='above')!==(m[3]==='high'))return null;
 const firstOnly=m[1].startsWith('first ');
 const label=(mode==='sweep'?'Sweep '+m[3]+' and close inside':(firstOnly?'First close ':'Close ')+mode+' '+m[3])+
  ' · '+window.label.replace('Chart boundary from ','').replace(' to before ','–');
 return {range:{...window.session,edge:m[3],mode,firstOnly},label};
}
// Compare only bars following the range. Reject incomplete, coarsely
// aligned or discontinuous data instead of rebuilding a missing interval.
function sessionRangeResult(range,candles,frame){
 const step=strategySeconds[frame],trigger=candles.at(-2),boundary=candles.at(-1).time;
 if(!Number.isInteger(step)||step>=86400||!Number.isSafeInteger(boundary)||boundary<=0||boundary>=1e11||
    boundary%60||boundary-trigger.time!==step)return null;
 const {start,end,timeZone,days,edge,mode}=range;
 try{
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone,hourCycle:'h23',hour:'2-digit',minute:'2-digit',weekday:'short'});
  const local=t=>{
   const parts=Object.fromEntries(fmt.formatToParts(new Date(t*1000)).map(p=>[p.type,p.value]));
   return {minute:60*Number(parts.hour)+Number(parts.minute),day:sessionDays.indexOf(parts.weekday)};
  };
  const reference=mode==='complete'?candles.length-1:candles.length-2;
  const now=local(candles[reference].time);
  if(now.day<0||!Number.isInteger(now.minute))return null;
  const duration=(end-start+1440)%1440,elapsed=(now.minute-end+1440)%1440;
  if(duration+elapsed>=1440||duration*60%step||elapsed*60%step)return null;
  const first=reference-(duration+elapsed)*60/step,last=first+duration*60/step;
  if(first<0)return null;
  // Local endpoints must agree with elapsed UTC minutes. A clock change
  // through the measured interval needs a different set of boundaries.
  const beginning=local(candles[first].time);
  if(beginning.day<0||beginning.minute!==start||local(candles[last].time).minute!==end)return null;
  // A repeated local start could represent two different sets of candles.
  if([30,60,120,180].some(delta=>local(candles[first].time-delta*60).minute===start))return null;
  let high=-Infinity,low=Infinity,alreadyBroken=false;
  for(let i=first;i<candles.length-1;i++){
   const b=candles[i];
   if(!Number.isSafeInteger(b.time)||b.time<=0||candles[i+1].time-b.time!==step||
      ![b.open,b.close,b.high,b.low].every(v=>Number.isFinite(v)&&v>0)||
      b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close))return null;
   if(i<last){high=Math.max(high,b.high);low=Math.min(low,b.low);}
   else if(range.firstOnly&&i<candles.length-2&&(edge==='high'?b.close>high:b.close<low))alreadyBroken=true;
  }
  const upper=edge==='high',level=upper?high:low;
  // A breakout must close before the retest. A failed first touch
  // consumes the first opportunity, even if a later candle recovers.
  if(mode==='retest'){
   const outside=b=>upper?b.close>high:b.close<low;
   const touches=b=>upper?b.low<=high&&b.high>=high:b.high>=low&&b.low<=low;
   let armed=false,consumed=false;
   for(let i=last;i<candles.length-2;i++){
    const bar=candles[i];
    if(armed&&(touches(bar)||!outside(bar)))consumed=true;
    armed=outside(bar);
   }
   const pass=armed&&(!range.firstOnly||!consumed)&&touches(trigger)&&outside(trigger);
   return {pass:pass&&(!days||days.includes(beginning.day)),level,high,low,from:candles[first].time,to:candles[last].time};
  }
  const matched=mode==='complete'?true:mode==='sweep'?(upper?trigger.high>high:trigger.low<low)&&trigger.close<high&&trigger.close>low:
   upper?trigger.close>high:trigger.close<low;
  return {pass:!alreadyBroken&&(!days||days.includes(beginning.day))&&matched,level,high,low,from:candles[first].time,to:candles[last].time};
 }catch{return null;}
}
// The normal chart command selects the native tool. Its lookback is
// superseded only by the verified candle snapshot on the matching step.
const sessionLevels='mark highs and lows over the last 50 candles';
const sessionFib='draw fibonacci over the last 50 candles';
const sessionTools={
 sweptHigh:{command:sessionLevels,label:'Mark the swept A high',kind:'range',options:{edge:'high',sweep:true}},
 sweptLow:{command:sessionLevels,label:'Mark the swept V low',kind:'range',options:{edge:'low',sweep:true}},
 swingHigh:{command:sessionLevels,label:'Mark the broken A high',kind:'range',options:{edge:'high'}},
 swingLow:{command:sessionLevels,label:'Mark the broken V low',kind:'range',options:{edge:'low'}},
 high:{command:sessionLevels,label:'Mark the session high',kind:'range',options:{edge:'high'}},
 low:{command:sessionLevels,label:'Mark the session low',kind:'range',options:{edge:'low'}},
 fibUp:{command:sessionFib,label:'Draw session Fibonacci from low to high',kind:'fib',options:{direction:'up'}},
 fibDown:{command:sessionFib,label:'Draw session Fibonacci from high to low',kind:'fib',options:{direction:'down'}},
 box:{command:'draw a box over the last 50 candles',label:'Draw the session box'},
 range:{command:sessionLevels,label:'Mark the session high and low'}
};
function explicitSessionTool(kind,source){
 if(/^session(?: range)?$/i.test(source))return {kind};
 const window=sessionRule(source.replace(/ (?:session )?range$/i,''));
 if(!window)return null;
 return {kind,rule:{range:{...window.session,mode:'complete'},label:'Completed range · '+window.label.replace('Chart boundary from ','')}};
}
function sessionDrawing(text){
 if(text.length>450)return null;
 text=text.replace(/^(draw|plot|mark|highlight)\s*:\s*/i,'$1 ');
 const fib=/^(?:draw|plot|add|mark) (?:a |the )?fib(?:onacci)?(?: retracement)? (.+)$/i.exec(text);
 if(fib){
  const words=fib[1].toLowerCase()
   .replace(/^(?:on|over|for) (?:the )?(.+?) from (.+)$/,'from $2 on $1')
   .replace(/^from (?:the )?session (high|low) to (?:the )?(?:session )?(high|low)$/,'from $1 to $2 on session');
  const pair=/^(?:from )?(?:the )?(high|low) to (?:the )?(high|low) (?:on|over|for) (?:the )?(.+)$/.exec(words);
  if(!pair||pair[1]===pair[2])return null;
  return explicitSessionTool(pair[1]==='low'?'fibUp':'fibDown',pair[3]);
 }
 const edge=/^(?:mark|draw|highlight|plot) (?:the )?(.+?) (high|low)$/i.exec(text);
 if(edge&&!/ (?:and|&) (?:high|low)$/i.test(text))return explicitSessionTool(edge[2].toLowerCase(),edge[1]);
 const of=/^(?:mark|draw|highlight|plot) (?:the )?(high|low) of (?:the )?(.+)$/i.exec(text);
 if(of)return explicitSessionTool(of[1].toLowerCase(),of[2]);
 const box=/^(?:draw|mark|plot|highlight) (?:a |the )?(?:session box|box (?:around|over) (?:the )?session(?: range)?)$/i;
 const levels=/^(?:draw|mark|plot|highlight) (?:the )?session highs? (?:and|&) lows?$/i;
 if(box.test(text))return {kind:'box'};
 if(levels.test(text))return {kind:'range'};
 const explicit=/^(?:draw|mark|plot|highlight) (?:a |the )?(box (?:around|over) (?:the )?)?(.+?) (range|session box|box|highs? (?:and|&) lows?)$/i.exec(text);
 if(!explicit)return null;
 const kind=/^high/i.test(explicit[3])?'range':'box';
 if(explicit[1]&&kind!=='box')return null;
 return explicitSessionTool(kind,explicit[2]);
}
function sameSession(a,b){
 return a&&b&&a.start===b.start&&a.end===b.end&&a.timeZone===b.timeZone&&
  JSON.stringify(a.days)===JSON.stringify(b.days);
}
function sessionSource(conditions){
 const ranges=conditions.filter(c=>c.range);
 return ranges.length===1?ranges[0]:null;
}
function swingDrawingKind(rule){
 return (rule.swing.sweep?'swept':'swing')+(rule.swing.side==='high'?'High':'Low');
}
function swingDrawingSource(conditions){
 const swings=conditions.filter(c=>c.swing);
 return swings.length===1&&conditionLeaves(conditions).filter(c=>c.swing||c.range||c.pattern?.kind==='gap').length===1?swings[0]:null;
}
function strategySessionSnapshot(conditions,candles,frame,swingKind=null){
 if(swingKind){
  const rule=swingDrawingSource(conditions);
  if(!rule||rule.frame&&rule.frame!==frame||!Array.isArray(candles)||
   swingKind!==swingDrawingKind(rule))return null;
  const total=rule.swing.count+1+(rule.swing.confirm||0);
  const bars=candles.slice(-total-1,-1),to=candles.at(-1)?.time;
  if(bars.length<rule.swing.count+1||!Number.isSafeInteger(to)||to<=bars.at(-1).time||
   !bars.every((b,i)=>Number.isSafeInteger(b.time)&&(!i||b.time>bars[i-1].time)&&b.live!==true&&b.complete!==false))return null;
  const match=swingCloseResult(rule,bars);
  if(!match?.pass)return null;
  const pivot=bars.findIndex(b=>b.time===match.pivotTime);
  if(pivot<2)return null;
  const {high,low}=bars[pivot];
  return {from:bars[0].time,to,high,low,bars:bars.map(b=>[b.time,b.high,b.low,b.open,b.close]),pivot,...(match.delay?{delay:match.delay}:{})};
 }
 const source=sessionSource(conditions);
 if(!source||source.frame&&source.frame!==frame||!Array.isArray(candles)||candles.length<3)return null;
 const match=sessionRangeResult(source.range,candles,frame);
 if(!match?.pass)return null;
 const {from,to,high,low}=match;
 const index=candles.findIndex(b=>b.time===from);
 if(index<0)return null;
 return {from,to,high,low,bars:candles.slice(index,-1).map(b=>[b.time,b.high,b.low])};
}
function candleWindow(text){
 const m=/^(at least|exactly|at most) ([a-z]+|\d{1,2}) (?:out )?of (?:the )?(?:last|latest|most recent) ([a-z]+|\d{1,2}) (.*)$/i.exec(text);
 if(!m)return null;
 const names=['zero','one','two','three','four','five','six','seven','eight','nine','ten'];
 const count=s=>/^(?:[1-9]|10)$/.test(s)?Number(s):names.indexOf(s.toLowerCase());
 const required=count(m[2]),length=count(m[3]);
 if(length<2||required<1||required>length)return null;
 return {mode:m[1].toLowerCase(),required,length,rest:m[4]};
}
function swingCloseRule(text){
 const m=/^(?:the )?(first )?(?:(?:price|(?:the )?candle) )?closes? (above|below) (?:the )?(?:(?:last|latest|most recent|previous) )?(?:confirmed )?(a(?:-shaped)? (?:level|(?:swing )?high)|v(?:-shaped)? (?:level|(?:swing )?low)|swing (?:high|low))(?: (?:over|in) (?:the )?(?:last |previous )?([1-9]\d{1,2}) (?:bars|candles))?$/i.exec(text.trim());
 if(!m)return null;
 const side=/^(?:a |a-|swing high)/i.test(m[3])?'high':'low';
 const count=Number(m[4]||100),op=m[2].toLowerCase(),first=!!m[1];
 if(count>300||(side==='high')!==(op==='above'))return null;
 return {swing:{side,count,first},op,label:(first?'first close ':'close ')+op+' last confirmed '+
  (side==='high'?'A high':'V low')+' · '+count+' prior bars'};
}
function swingSweepRule(text){
 const follow=/^(.+?) (?:then|followed by) (?:a |the first |first |price )?closes? (above|below) (?:the )?sweep (?:candle|bar)(?:['’]s)? (high|low) (?:within (?:the next )?([1-9]|10|one|two|three|four|five|six|seven|eight|nine|ten) (?:bars?|candles?)|on the next (?:bar|candle))$/i.exec(text.trim());
 if(follow){
  if(/\b(?:then|followed by)\b/i.test(follow[1]))return null;
  const source=swingSweepRule(follow[1]);
  if(!source)return null;
  const above=source.swing.side==='low';
  if(follow[2].toLowerCase()!==(above?'above':'below')||follow[3].toLowerCase()!==(above?'high':'low'))return null;
  const count=follow[4]?.toLowerCase()||'1';
  const confirm=Number(count)||'one two three four five six seven eight nine ten'.split(' ').indexOf(count)+1;
  return {...source,swing:{...source.swing,confirm},label:source.label+' then first close '+
   (above?'above sweep high':'below sweep low')+' within '+confirm+' bar'+(confirm===1?'':'s')};
 }
 const m=/^(?:the )?(first )?(?:(?:price|the candle) )?(?:liquidity )?sweeps? (?:of )?(.+)$/i.exec(text.trim());
 if(!m)return null;
 const target=swingCloseRule('close above '+m[2])||swingCloseRule('close below '+m[2]);
 if(!target)return null;
 const {side,count}=target.swing,first=!!m[1];
 return {swing:{side,count,first,sweep:true},op:target.op,label:(first?'first ':'')+
  'sweep of last confirmed '+(side==='high'?'A high · close back below':'V low · close back above')+' · '+count+' prior bars'};
}
function swingRetestRule(text){
 const m=/^(?:(?:the|a) )?(first )?retest of (?:the )?(?:broken )?(.+?)(?: within ([1-9]|[1-9]\d) (?:candles?|bars?) (?:of|after) (?:the )?breakout| after (?:the |a )?breakout)?$/i.exec(text.trim());
 if(!m)return null;
 const target=swingCloseRule('close above '+m[2])||swingCloseRule('close below '+m[2]);
 if(!target)return null;
 const {side,count}=target.swing,first=!!m[1],within=Number(m[3]||0);
 if(within>count)return null;
 const label=(first?'first ':'')+'retest of broken '+(side==='high'?'A high':'V low')+' · '+count+' prior bars'+
  (within?' · within '+within+' bars of breakout':'');
 return {swing:{side,count,first,retest:true,within},op:target.op,label};
}
function swingRetestResult(rule,bars){
 const {side,count,first,within}=rule.swing,upper=side==='high';
 const outside=(bar,level)=>upper?bar.close>level:bar.close<level;
 const touches=(bar,level)=>bar.low<=level&&bar.high>=level;
 let pivot=null,broken=null;
 // Confirm each pivot before testing a later close. A new pivot alone cannot
 // replace the last broken level or bring back an already consumed first touch.
 for(let j=5;j<count;j++){
  const i=j-3,level=bars[i][side];
  if([-2,-1,1,2].every(k=>upper?level>bars[i+k].high:level<bars[i+k].low))
   pivot={index:i,level,broke:false};
  if(!pivot)continue;
  const bar=bars[j];
  if(broken&&(touches(bar,broken.level)||!outside(bar,broken.level)))broken.consumed=true;
  if(!pivot.broke&&outside(bar,pivot.level)){
   pivot.broke=true;
   broken={...pivot,at:j,consumed:false};
  }
 }
 if(!pivot){
  const i=count-3,level=bars[i][side];
  if(![-2,-1,1,2].every(k=>upper?level>bars[i+k].high:level<bars[i+k].low))return null;
 }
 if(!broken)return {label:rule.label,pass:false,excluded:'no earlier breakout close'};
 const {level,index,at,consumed}=broken,trigger=bars[count];
 const excluded=within&&count-at>within?'breakout window expired':
  first&&consumed?'first retest already used':
  !outside(bars[count-1],level)?'prior close back inside':
  !touches(trigger,level)?'no touch of '+level:
  !outside(trigger,level)?'close did not hold beyond '+level:null;
 const stamp=i=>new Date(bars[i].time*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
 const label=rule.label+' · pivot '+stamp(index)+' · breakout '+stamp(at)+' · level '+level+
  ' · '+(upper?'low ':'high ')+(upper?trigger.low:trigger.high)+' · close '+trigger.close;
 return {label,pass:!excluded,pivotTime:bars[index].time,confirmedTime:bars[index+2].time,
  breakoutTime:bars[at].time,level,...(excluded?{excluded}: {})};
}
function swingCloseResult(rule,closed){
 const {side,count,first}=rule.swing;
 if(!Number.isInteger(count)||count<10||count>300||closed.length<=count||
    !['high','low'].includes(side)||rule.op!==(side==='high'?'above':'below'))return null;
 if(rule.swing.confirm!==undefined){
  const {confirm,...swing}=rule.swing;
  if(!swing.sweep||!Number.isInteger(confirm)||confirm<1||confirm>10)return null;
  const threshold=side==='high'?'low':'high',now=closed.at(-1);
  if(![now.open,now.high,now.low,now.close].every(Number.isFinite)||
     now.low>Math.min(now.open,now.close)||now.high<Math.max(now.open,now.close))return null;
  let evaluated=false;
  for(let delay=1;delay<=confirm;delay++){
   const previous=closed.slice(-count-1-delay,-delay);
   const signal=swingCloseResult({...rule,swing},previous);
   if(!signal){
    // A pivot can roll out of a later window while an earlier sweep is still eligible.
    if(previous.length!==count+1||!previous.every(c=>[c.open,c.high,c.low,c.close].every(Number.isFinite)&&
       c.low<=Math.min(c.open,c.close)&&c.high>=Math.max(c.open,c.close)))return null;
    continue;
   }
   evaluated=true;
   if(!signal.pass)continue;
   const trigger=previous.at(-1),level=trigger[threshold];
   const qualifies=b=>side==='high'?b.close<level:b.close>level;
   const intervening=closed.slice(-delay,-1);
   const expired=intervening.some(qualifies);
   const invalid=intervening.some(b=>side==='high'?b.close>signal.level:b.close<signal.level);
   const reason=expired?'already confirmed':invalid?'swept level broken before confirmation':
    !qualifies(now)?'waiting for confirmation':'confirmed';
   const stamp=new Date(trigger.time*1000).toISOString().slice(0,16).replace('T',' ');
   return {...signal,delay,pass:!expired&&!invalid&&qualifies(now),
    label:signal.label+' · sweep '+stamp+' UTC · '+threshold+' '+level+' · later close '+now.close+' · '+reason};
  }
  return evaluated?{pass:false,label:rule.label+' · no qualifying sweep in the prior window'}:null;
 }
 const bars=closed.slice(-count-1);
 if(!bars.every(c=>[c.open,c.high,c.low,c.close].every(Number.isFinite)&&
  c.low<=Math.min(c.open,c.close)&&c.high>=Math.max(c.open,c.close)))return null;
 if(rule.swing.retest)return swingRetestResult(rule,bars);
 // Same strict two-neighbour pivot as X Charts. Confirmation must predate the trigger.
 for(let i=count-3;i>=2;i--){
  const level=bars[i][side],above=side==='high';
  if(![-2,-1,1,2].every(j=>above?level>bars[i+j].high:level<bars[i+j].low))continue;
  const beyond=bar=>above?bar.close>level:bar.close<level;
  const earlier=first&&bars.slice(i+3,count).some(beyond);
  const label=rule.label+' · pivot '+new Date(bars[i].time*1000).toISOString().slice(0,16).replace('T',' ')+' UTC';
  if(rule.swing.sweep){
   const trigger=bars[count],prior=bars.slice(i+3,count);
   const pierces=b=>above?b.high>level:b.low<level;
   const excluded=prior.some(beyond)?'level already broken':
    first&&prior.some(pierces)?'level already swept':
    (above?trigger.open>level:trigger.open<level)?'opened beyond the level':
    !pierces(trigger)?'wick did not pass the level':
    (above?trigger.close>=level:trigger.close<=level)?'no close back inside':null;
   return {pass:!excluded,level,pivotTime:bars[i].time,confirmedTime:bars[i+2].time,
    label:label+' · level '+level+' · '+side+' '+trigger[side]+' · close '+trigger.close+(excluded?' · '+excluded:'')};
  }
  return {label,pass:!earlier&&beyond(bars[count]),observed:[bars[count].close,level],
   pivotTime:bars[i].time,confirmedTime:bars[i+2].time,...(earlier?{excluded:'an earlier close beyond '+level}: {})};
 }
 return null;
}
function strategyCondition(text){
 const swing=swingCloseRule(text)||swingRetestRule(text)||swingSweepRule(text);
 if(swing)return swing;
 const windowRule=candleWindow(text);
 if(windowRule){
  const {mode,required,length,rest}=windowRule;
  const close=/^(?:closes|(?:candles|bars) close) (above|below) (.+)$/i.exec(rest);
  if(!close)return null;
  const rule=strategyCondition('close '+close[1]+' '+close[2]);
  if(!rule?.right||rule.left?.kind!=='close'||!['above','below'].includes(rule.op))return null;
  return {...rule,windowRule:{mode,required,length},label:mode+' '+required+' of the last '+length+' closes '+rule.label.slice(6)};
 }
 const sequence=/^(?:the )?(?:(?:last|latest) )?(two|three|four|five|[2-5]) (?:consecutive |successive )?(?:closes|(?:candles|bars) close) (above|below) (.+)$/i.exec(text);
 if(sequence){
  const length=({two:2,three:3,four:4,five:5})[sequence[1].toLowerCase()]||Number(sequence[1]);
  const rule=strategyCondition('close '+sequence[2]+' '+sequence[3]);
  if(!rule?.right||rule.left?.kind!=='close'||!['above','below'].includes(rule.op))return null;
  return {...rule,consecutive:length,label:length+' consecutive closes '+rule.label.slice(6)};
 }
 const range=sessionRangeRule(text);
 if(range)return range;
 const session=sessionRule(text);
 if(session)return session;
 const pattern=patternRule(text);
 if(pattern)return pattern;
 const q=text.toLowerCase().replace(/\b(ema|sma|rsi|wma)\s*\((\d+)\)/g,'$1 $2')
  .replace(/\b(?:the )?(?:last |latest )?(?:closed )?(?:candle |price )?closes?\b/g,'close')
  .replace(/\b(?:the )?(?:prior|previous) (?:(?:candle|bar)(?:['’]s)? )?(open|high|low|close)\b/g,'previous $1')
  .replace(/^rsi (?=(?:is |must be )?(?:above|below|crosses|[<>]))/,'rsi 14 ')
  .replace(/\bprice\b/g,'close').replace(/\s+/g,' ').trim()
  .replace(/^(?:a |the )?(?:last |latest )?(?:closed )?(?:bullish candle|candle is bullish)$/,'close above open')
  .replace(/^(?:a |the )?(?:last |latest )?(?:closed )?(?:bearish candle|candle is bearish)$/,'close below open');
 const m=/^((?:previous )?(?:open|high|low|close)|(?:ema|sma|rsi|wma) ?[1-9]\d{0,2}) *(?:is |must be )?(crosses above|crosses below|above|below|>=|<=|>|<) *((?:previous )?(?:open|high|low|close)|(?:ema|sma|rsi|wma) ?[1-9]\d{0,2}|\d{1,9}(?:\.\d{1,8})?)$/.exec(q);
 if(!m)return null;
 const term=t=>{
  const field=/^(previous )?(open|high|low|close)$/.exec(t);
  if(field)return {kind:field[2],previous:!!field[1]};
  if(/^\d/.test(t))return {kind:'constant',value:Number(t)};
  const n=Number(t.slice(3));return n>=2&&n<=300?{kind:t.slice(0,3),n}:null;
 };
 const left=term(m[1]),right=term(m[3]);
 if(!left||!right||right.kind!=='constant'&&(left.kind==='rsi')!==(right.kind==='rsi')||
    left.kind==='rsi'&&right.kind==='constant'&&right.value>100)return null;
 return {left,op:m[2],right,label:q};
}
function checkStrategyConditions(rules,candles,core,frames,baseFrame){
 if(Array.isArray(rules)&&rules.some(r=>r.frame||r.any||r.not)){
  if(conditionLeaves(rules).length>8)return null;
  const results=[];
  for(const {frame,...rule} of rules){
   if(rule.not){
    const excluded=checkStrategyConditions(rule.not,candles,core,frames,baseFrame);
    if(!excluded||excluded.reason)return excluded;
    results.push({label:rule.label,pass:!excluded.pass,excluded:excluded.pass?rule.not.map(c=>c.label).join(' and '):null});
    continue;
   }
   if(rule.any){
    const choices=rule.any.map(group=>checkStrategyConditions(group,candles,core,frames,baseFrame));
    // A missing feed or an ambiguous match must not quietly disappear.
    if(choices.some(c=>!c))return null;
    const ambiguous=choices.find(c=>c.reason);
    if(ambiguous)return ambiguous;
    results.push({label:rule.label,pass:choices.some(c=>c.pass)});
    continue;
   }
   const bars=frame?frames?.get(frame):candles;
   const result=checkStrategyConditions([rule],bars,core,undefined,frame||baseFrame);
   if(!result||result.reason)return result;
   results.push(result.results[0]);
  }
  return {pass:results.every(r=>r.pass),results};
 }
 if(!Array.isArray(candles)||candles.length<3||!Array.isArray(rules)||!rules.length||rules.length>8)return null;
 const closed=candles.slice(0,-1);
 if(!candles.every((c,i)=>Number.isFinite(c?.time)&&(!i||c.time>candles[i-1].time))||
    !closed.every(c=>Number.isFinite(c.close)&&c.live!==true&&c.complete!==false))return null;
 const close=closed.map(c=>c.close);
 const series=t=>{
  if(t.kind==='constant')return [t.value,t.value];
  if(['open','high','low','close'].includes(t.kind)){
   const values=t.kind==='close'?close:closed.map(c=>c[t.kind]);
   return t.previous?values.slice(0,-1):values;
  }
  if(!['rsi','ema','sma','wma'].includes(t.kind)||typeof core?.[t.kind]!=='function')return [];
  return core[t.kind](t.kind==='rsi'?closed:close,t.n);
 };
 const results=[];
 for(const rule of rules){
  const {left,op,right,label}=rule;
  if(rule.swing){
   const result=swingCloseResult(rule,closed);
   if(!result)return null;
   results.push(result);continue;
  }
  if(rule.range){
   const range=sessionRangeResult(rule.range,candles,baseFrame);
   if(!range)return null;
   results.push({label:label+' at '+range.level,...range});continue;
  }
  if(rule.session){
   const pass=sessionPass(rule.session,candles.at(-1).time);
   if(pass===null)return null;
   results.push({label,pass});continue;
  }
  if(rule.pattern){
   const pass=patternResult(rule,closed);
   if(pass==='ambiguous')return {pass:false,reason:'Two or more gaps had their first retest. Narrow the direction or time window.'};
   if(pass===null)return null;
   results.push({label,pass});continue;
  }
  if(rule.consecutive!==undefined||rule.windowRule){
   const windowRule=rule.windowRule;
   const count=windowRule?windowRule.length:rule.consecutive,step=strategySeconds[baseFrame];
   if(windowRule&&(rule.consecutive!==undefined||!Number.isInteger(windowRule.required)||
    windowRule.required<1||windowRule.required>count||!['at least','at most','exactly'].includes(windowRule.mode)))return null;
   if(!Number.isInteger(count)||count<2||count>(windowRule?10:5)||closed.length<count||!step||
    left?.kind!=='close'||!right||!['above','below'].includes(op))return null;
   if(right.previous&&(closed.length<=count||closed.at(-count).time-closed.at(-count-1).time!==step))return null;
   const thresholds=series(right),observations=[];
   for(let i=count;i>0;i--){
    const bar=candles.at(-i-1),next=candles.at(-i);
    if(next.time-bar.time!==step)return null;
    const threshold=right.kind==='constant'?right.value:thresholds.at(-i);
    if(!Number.isFinite(threshold))return null;
    observations.push([bar.close,threshold]);
   }
   const qualified=observations.map(([value,level])=>op==='above'?value>level:value<level);
   const hits=qualified.filter(Boolean).length;
   const pass=!windowRule?hits===count:windowRule.mode==='at least'?hits>=windowRule.required:
    windowRule.mode==='at most'?hits<=windowRule.required:hits===windowRule.required;
   results.push({label,pass,observed:observations.at(-1),observations,...(windowRule?{qualified,hits}:{})});
   continue;
  }
  const a=series(left),b=series(right),x=a.at(-1),y=b.at(-1);
  if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  const cross=op.startsWith('crosses');
  if(cross&&(!Number.isFinite(a.at(-2))||!Number.isFinite(b.at(-2))))return null;
  const pass=op==='crosses above'?x>y&&a.at(-2)<=b.at(-2):op==='crosses below'?x<y&&a.at(-2)>=b.at(-2):
   op==='>='?x>=y:op==='<='?x<=y:op==='above'||op==='>'?x>y:x<y;
  results.push({label,pass,observed:[x,y],...(cross?{prior:[a.at(-2),b.at(-2)]}:{})});
 }
 return {pass:results.every(r=>r.pass),results};
}
// Headings define alternatives. Unlabelled conditions inside one setup remain conjunctive.
// Excel pads short rows to the sheet width. Unwrap only leading single-cell or labelled
// instructions, never a missing value inside the setup table.
function worksheetPrefix(lines){
 const rules=[];
 let width;
 for(const line of lines){
  if(!line.includes('\t'))return null;
  const cells=strategyCells(line,'\t');
  if(!cells||cells.length<2||cells.length>16||width&&width!==cells.length)return null;
  width=cells.length;
  if(numberedTable(cells))return rules.length&&strategySections(rules).groups?.length!==0?null:rules;
  if(cells[1]&&!cells.slice(2).some(Boolean)&&
   /^(?:time ?frame|market|symbol|instrument|session|condition|filter|bias|trigger|confirmation|unless|skip if):?$/i.test(cells[0])&&
   !/^(?:setup|scenario|case|name|setup name)$/i.test(cells[1])){
   rules.push(cells[0].replace(/:$/,'')+': '+cells[1]);
   continue;
  }
  if(cells.slice(1).some(Boolean)){
   if(!cells.some(c=>/^(?:setup|scenario|case|name|setup name)$/i.test(c)))return null;
   if(rules.length&&strategySections(rules).groups?.length!==0)return null;
   return rules;
  }
  if(!cells[0]||/^(?:setup|scenario|case|name|setup name)$/i.test(cells[0]))return null;
  rules.push(cells[0]);
 }
 return null;
}
function validSheetRows(rows,n){
 return Array.isArray(rows)&&rows.length===n&&rows.every((r,i)=>Number.isInteger(r)&&r>0&&r<=1048576&&(!i||rows[i-1]<r));
}
function compileStrategyDocument(text,tools,numbered){
 if(typeof text!=='string'||text.length>32000)return compileSingleStrategy(text,tools);
 const vocabulary={terms:new Map(),missing:new Set(),used:new Set()},body=[];
 const invalid=reason=>({command:null,lines:[],unresolved:[reason]});
 const input=text.split(/\r\n?|\n/),rules=worksheetPrefix(input);
 for(const row of rules?.length?[...rules,...input.slice(rules.length)]:input){
  const match=/^\s*define\s+(.{1,48}?)\s*(?:=|:|means )\s*(.+?)\.?\s*$/i.exec(row);
  if(!match){body.push(row);continue;}
  const name=termName(match[1]),rules=definitionRules(match[2]);
  if(!name||!rules)return invalid('Use a custom name and a valid condition for this definition: '+row.trim());
  if(vocabulary.terms.has(name))return invalid('Duplicate definition for '+name+'.');
  if(vocabulary.terms.size>=16)return invalid('Use up to 16 definitions per document.');
  vocabulary.terms.set(name,rules);
 }
 const result=compileStrategyBody(wrappedCandleRules(body.join('\n')),tools,vocabulary);
 // An isolated unnamed table row keeps its position in the original document.
 if(/^Setup [1-9]\d{0,3}$/.test(numbered)&&result.branches?.length===1&&result.branches[0].label==='Setup 1')
  result.branches[0].label=numbered;
 const unused=[...vocabulary.terms.keys()].filter(key=>!vocabulary.used.has(key));
 if(unused.length){
  result.command=null;
  result.unresolved.push('Unused definition: '+unused.join(', '));
 }
 if(vocabulary.missing.size)result.missingTerms=[...vocabulary.missing];
 return result;
}
// Keep spreadsheet cells separate. Quoted delimiters are data, and a broken
// record must never shift a drawing into the neighbouring setup.
function strategyCells(row,sep){
 if(sep==='|')return row.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(s=>s.trim());
 const cells=[];
 let cell='',quoted=false,ended=false;
 for(let i=0;i<row.length;i++){
  const ch=row[i];
  if(quoted){
   if(ch!=='"')cell+=ch;
   else if(row[i+1]==='"'){cell+='"';i++;}
   else{quoted=false;ended=true;}
  }else if(ch===sep){cells.push(cell.trim());cell='';ended=false;}
  else if(ch==='"'&&!ended&&!cell.trim())quoted=true;
  else if(ch==='"'||ended&&!/\s/.test(ch))return null;
  else cell+=ch;
 }
 if(quoted)return null;
 cells.push(cell.trim());
 return cells;
}
// Select one complete record. Never guess column boundaries or merge two named setups.
function strategyRecords(text,markers){
 if(typeof text!=='string'||text.length>160000)return null;
 const lines=text.split(/\r?\n/);
 if(lines.length>4000)return null;
 const records=[];
 let header,headerIndex,sep,label,count,start=0;
 for(const [i,line] of lines.entries()){
  const offset=start;start+=line.length+1;
  if(!line.trim())continue;
  if(!header){
   sep=['|','\t',';',','].find(c=>line.includes(c));
   if(!sep)continue;
   const fields=strategyCells(line,sep);
   if(!fields||fields.length<2||fields.length>16||fields.some(h=>!h))return null;
   const labels=fields.flatMap((h,k)=>/^(?:setup|scenario|case|name|setup name)$/i.test(h.replace(/\*\*/g,'').trim())?[k]:[]);
   if(!labels.length&&!numberedTable(fields)){
    if(!/[|\t]/.test(line))continue;
    return null;
   }
   if(labels.length>1)return null;
   headerIndex=i;
   header=line;label=labels[0];count=fields.length;
   continue;
  }
  if(line.trim()===header.trim()){
   if(line===header&&markers?.length&&records.length&&!lines[i-1].trim()&&lines[i+1]?.trim())continue;
   return null;
  }
  const cells=strategyCells(line,sep);
  if(!cells||cells.length!==count||(label!==undefined&&!cells[label]))return null;
  if(sep==='|'&&i===headerIndex+1&&cells.every(v=>/^:?-{2,}:?$/.test(v)))continue;
  const page=markers?.find((pair,k)=>pair[0]<=offset&&offset+line.length<=(markers[k+1]?.[0]??text.length))?.[1];
  if(markers?.length&&(!Number.isInteger(page)||text.includes('\r')))return null;
  records.push({name:label===undefined?'Setup '+(records.length+1):cells[label],index:i,location:page?'page '+page:'line '+(i+1),line});
 }
 if(!header)return null;
 const prefix=lines.slice(0,headerIndex);
 if(strategySections(prefix).groups?.length!==0)return null;
 // Every consumer must recompile the same complete preamble with the chosen row.
 const shared=prefix.some(row=>row.trim());
 return {header:shared?[...prefix,header].join('\n'):header,records,shared,numbered:label===undefined};
}
function documentTableSetup(text,setup,markers){
 if(typeof setup!=='string'||!setup.trim())return null;
 const table=strategyRecords(text,markers);
 if(!table)return null;
 const key=setup.trim().toLowerCase(),matches=table.records.filter(r=>r.name.toLowerCase()===key||table.numbered&&r.name==='Setup '+key);
 if(matches.length!==1||matches[0].line.length+1+table.header.length>32000)return null;
 const {line,name,location}=matches[0];
 return {index:matches[0].index,text:table.header+'\n'+line,label:name+' · '+location,...(table.shared?{shared:true}:{}),...(table.numbered?{numbered:name}:{})};
}
function inlineRules(text){
  const parts=text.split(/[\r\n;]+|[.!](?=\s|$)/).map(s=>candleInstruction(s.trim())).filter(Boolean);
  const conditional=line=>/^(?:if|when|only if) .+?(?:,? then |, *)(?:draw|mark|plot|add|highlight) /i.test(line);
  const start=parts.findIndex(conditional);
  const alternatives=parts.filter(conditional);
  return {parts,conditional,start,alternatives};
}
// Accept an unlabelled strategy only when compiling each isolated rule
// preserves the complete document's verified conditions and chart actions.
function plainDocumentSetups(doc,tools){
 const text=doc?.text;
 if(!tools?.chartBatchIntent||doc.worksheet||typeof text!=='string'||!text.trim()||text.length>32000||text.includes('\t'))return [];
 const rows=text.split(/\r\n?|\n/);
 if(strategySections(rows).groups?.length!==0||strategyRecords(text,doc.pageStarts)?.records.length)return [];
 const full=compileStrategyDocument(text,tools);
 if(full.unresolved.length||full.missingTerms?.length)return [];
 const branches=full.branches||[full];
 if(!branches.length||branches.some(b=>!b.command||!b.conditions?.length))return [];
 const definitions=rows.filter(r=>/^\s*define\s/i.test(r));
 const body=wrappedCandleRules(rows.filter(r=>!/^\s*define\s/i.test(r)).join('\n'));
 const {parts,start,alternatives}=inlineRules(body);
 if(full.branches&&alternatives.length!==branches.length)return [];
 const shared=full.branches?[...definitions,...parts.slice(0,start)]:[];
 const items=[];
 for(const [i,branch] of branches.entries()){
  const name='Setup '+(i+1),key=String(i+1);
  const isolated=full.branches?[...shared,name,alternatives[i]].join('\n'):name+'\n'+text;
  const parsed=compileStrategyDocument(isolated,tools);
  const check=parsed.branches?.[0];
  if(parsed.unresolved.length||parsed.missingTerms?.length||parsed.branches?.length!==1||!check)return [];
  const {label,...result}=check;
  const {label:originalLabel,...original}=branch;
  if(JSON.stringify(original)!==JSON.stringify(result))return [];
  let location=full.branches?'rule '+key:'whole document';
  if(doc.pageStarts?.length&&full.branches){
   const rule=alternatives[i],offset=text.indexOf(rule);
   if(offset>=0&&text.indexOf(rule,offset+1)<0){
    const page=doc.pageStarts.find((pair,k)=>pair[0]<=offset&&offset+rule.length<=(doc.pageStarts[k+1]?.[0]??text.length))?.[1];
    if(Number.isSafeInteger(page)&&page>0)location+=' · page '+page;
   }
  }
  items.push({name,setup:key,location,source:()=>isolated,shared:shared.length>0});
 }
 return items;
}
function plainDocumentSection(doc,setup,tools){
 const key=String(setup).toLowerCase().replace(/^setup /,'');
 if(!/^[1-6]$/.test(key))return null;
 const item=plainDocumentSetups(doc,tools).find(v=>v.setup===key);
 return item?{text:item.source(),label:item.name+' · '+item.location,heading:true,shared:item.shared,plain:true}:null;
}
// A saved correction can change only the selected table record. Keep the
// source separate so row citations and original document excerpts stay exact.
function correctedSetup(source,line,differences){
 if(typeof line!=='string'||!line.trim()||line.length>8000||/[\r\n]/.test(line))return null;
 const rows=source.split('\n'),header=rows.at(-2);
 const sep=['|','\t',';',','].find(c=>header?.includes(c));
 if(!sep)return null;
 const fields=strategyCells(header,sep),before=strategyCells(rows.at(-1),sep),after=strategyCells(line,sep);
 if(!fields||!before||!after||fields.length!==before.length||before.length!==after.length)return null;
 const columns=strategyColumns(fields);
 if(columns.some(({kind},i)=>!kind||kind==='label'&&before[i]!==after[i]))return null;
 rows[rows.length-1]=line;
 const text=rows.join('\n');
 if(text.length>32000)return null;
 if(differences)fields.forEach((field,j)=>{
  if(before[j]!==after[j])differences.push({column:j+1,field:field.replace(/\*\*/g,'').trim(),before:before[j],after:after[j]});
 });
 return text;
}
function setupDifferences(source,draft){
 if(typeof source!=='string'||typeof draft!=='string'||draft.length>32000)return null;
 const differences=[];
 return correctedSetup(source,draft.split('\n').at(-1),differences)===draft?differences:null;
}
function documentSetups(doc,withSource=false,tools){
 if(typeof doc?.text!=='string'||doc.text.length>160000)return [];
 const lines=doc.worksheet?doc.text.split('\n'):null;
 const sheetPrefix=lines?worksheetPrefix(lines):null;
 if(lines&&(!sheetPrefix||lines.length>4000||!validSheetRows(doc.sheetRows,lines.length)))return [];
 const skip=sheetPrefix?.length||0;
 const table=strategyRecords(skip?lines.slice(skip).join('\n'):doc.text,doc.pageStarts);
 if(table?.records.length){
  if(lines&&table.shared)return [];
  const heading=skip?lines.slice(0,skip+1).join('\n'):table.header;
  const counts=new Map();
  for(const {name} of table.records)counts.set(name.toLowerCase(),(counts.get(name.toLowerCase())||0)+1);
  return table.records.map(({name,index,location,line})=>{
   const row=doc.worksheet?doc.sheetRows[index+skip]:null;
   const changed=doc.rowDrafts?.[index+skip];
   const source=withSource?()=>changed===undefined?heading+'\n'+line:correctedSetup(heading+'\n'+line,changed)||'':null;
   return {...(source?{source}:{}),...(changed!==undefined?{corrected:true,correctionIndex:index+skip}:{}),name,...(table.numbered?{numbered:name}:{}),location:row?'row '+row:location,setup:row||name,duplicate:!row&&counts.get(name.toLowerCase())>1};
  });
 }
 if(doc.worksheet||doc.text.includes('\t'))return [];
 const rows=doc.text.split(/\r\n?|\n/);
 if(rows.length>8000)return [];
 const {groups,shared}=strategySections(rows);
 if(!groups)return [];
 if(!groups.length)return plainDocumentSetups(doc,tools).map(({source,...item})=>withSource?{...item,source}:item);
 let offset=0;
 const starts=rows.map(line=>{const start=offset;offset+=line.length+1;return start;});
 const prefix=withSource?shared.join('\n'):'';
 return groups.filter(g=>g.rows.some(r=>r.trim())).map(({name,index,key,heading,rows:body})=>{
  const page=doc.pageStarts?.find((pair,k)=>pair[0]<=starts[index]&&starts[index]<(doc.pageStarts[k+1]?.[0]??doc.text.length))?.[1];
  const source=withSource?()=>[prefix,heading,...body].join('\n').trim():null;
  return {...(source?{source}:{}),name:name[0].toUpperCase()+name.slice(1),location:page?'page '+page:'line '+(index+1),setup:key};
 });
}
// Build a working copy from the exact rows used for individual previews.
// PDF markers refer to the original text, so shift only the copy's offsets.
function correctedDocument(doc){
 if(typeof doc?.text!=='string'||doc.text.length>160000)return null;
 const drafts=doc.rowDrafts;
 if(!drafts||!Object.keys(drafts).length)return {text:doc.text,pageStarts:doc.pageStarts,changes:[]};
 if(typeof drafts!=='object'||Array.isArray(drafts)||Object.keys(drafts).length>32)return null;
 const selected=documentSetups(doc,true).filter(item=>item.corrected);
 if(selected.length!==Object.keys(drafts).length)return null;
 const lines=doc.text.split(/(\r?\n)/),changes=[];
 let cursor=0;
 const starts=lines.map(line=>{const at=cursor;cursor+=line.length;return at;});
 for(const item of selected){
  const index=item.correctionIndex,line=drafts[index],at=starts[index*2];
  const draft=item.source();
  if(!Number.isInteger(at)||!draft||line===lines[index*2])return null;
  const original=draft.slice(0,draft.lastIndexOf('\n')+1)+lines[index*2];
  const fields=setupDifferences(original,draft);
  if(!fields)return null;
  const end=at+lines[index*2].length;
  const page=doc.pageStarts?.find(([n],i)=>n<=at&&end<=(doc.pageStarts[i+1]?.[0]??doc.text.length))?.[1];
  if(doc.pageStarts?.length&&!page)return null;
  changes.push({name:item.name,location:item.location,setup:item.setup,fields,page,end,delta:line.length-lines[index*2].length});
  lines[index*2]=line;
 }
 const text=lines.join('');
 if(text.length>160000)return null;
 const pageStarts=doc.pageStarts?.map(([at,n])=>[changes.reduce((pos,c)=>pos+(c.end<=at?c.delta:0),at),n]);
 return {text,pageStarts,changes};
}
function findDocumentSetup(items,word,worksheet){
 if(typeof word!=='string')return null;
 const row=worksheet&&/^row (\d+)$/i.exec(word);
 const matches=items.filter(item=>row?item.setup===Number(row[1]):(item.name.toLowerCase()===word.toLowerCase()||item.name.toLowerCase()==='setup '+word.toLowerCase()&&(item.numbered||item.setup===word.toLowerCase())));
 return matches.length===1&&!matches[0].duplicate?matches[0]:null;
}
// Only authored guidance goes into chat and speech. Raw document fragments
// remain in the source viewer, never in a spoken repair suggestion.
function setupRepair(result){
 if(result.repair)return result.repair;
 if(result.missingTerms?.length)return 'Define the custom condition using a measurable rule before the setup.';
 if(result.unresolved.some(r=>/needs its own condition/.test(r)))return 'Give this setup its own condition and a chart action.';
 if(result.unresolved.some(r=>/definition/i.test(r)))return 'Check that every definition is valid, unique and used by this setup.';
 if(result.unresolved.some(r=>/too long/i.test(r)))return 'Split this setup into shorter routines.';
 return 'Check the source for unsupported rules. Use one condition or chart step per line.';
}
function fieldRepair(kind,index,blank=false){
 const field={frame:'Timeframe',market:'Market',gate:'Condition',exclude:'Exclusion',session:'Session',study:'Indicator',drawing:'Drawing',action:'Action'}[kind];
 const hint={frame:'Use a chart interval such as M15.',market:'Use a supported chart symbol.',gate:'Use a measurable rule such as close above EMA 20.',exclude:'Specify a measurable condition to skip.',session:'Include hours and a zone, for example 08:00-11:00 London.',study:'Give the indicator and its settings, for example EMA 20.',drawing:'Name a supported drawing such as Fibonacci.',action:'Use a chart action such as draw Fibonacci.'}[kind];
 return field+' · column '+(index+1)+(blank?' is blank. ':'. ')+hint;
}
function explainDocumentSetup(doc,word,tools){
 const items=documentSetups(doc,true,tools);
 const item=findDocumentSetup(items,word,doc.worksheet);
 if(!item)return null;
 if(doc.worksheet&&!worksheetAnswer(doc,item.setup))return null;
 const text=item.source(),result=compileStrategyDocument(text,tools,item.numbered);
 const incomplete=result.unresolved.length||result.missingTerms?.length||result.branches?.length!==1;
 const branch=incomplete?null:result.branches[0];
 const steps=branch?.lines.slice()||[];
 const destination=/^(?:open |switch to )/i.test(steps[0])?steps.shift():'';
 const synthetic=!doc.worksheet&&!strategyRecords(doc.text,doc.pageStarts)?.records.length&&
  !strategySections(doc.text.split(/\r\n?|\n/)).groups?.length;
 return {name:item.name,location:item.location,setup:item.setup,destination,...(item.corrected?{corrected:true}:{}),
  rules:branch?.conditions.map(r=>r.label)||[],steps,incomplete:!!incomplete,...(incomplete?{repair:setupRepair(result)}:{}),
  source:synthetic?doc.text:text,original:synthetic};
}
function compareDocumentSetups(doc,pair,tools){
 const items=documentSetups(doc,true,tools);
 const choose=word=>findDocumentSetup(items,word,doc.worksheet);
 if(!Array.isArray(pair)||![0,2].includes(pair.length)||pair.some(v=>typeof v!=='string'))return null;
 const picks=pair.length?pair.map(choose):items;
 if(picks.length!==2||picks.some(v=>!v||v.duplicate)||picks[0]===picks[1])return null;
 const sides=[];
 for(const item of picks){
  let text;
  if(doc.worksheet){
   const hit=worksheetAnswer(doc,item.setup);
   if(hit)text=item.source();
  }else text=item.source();
  if(!text)return null;
  const result=compileStrategyDocument(text,tools,item.numbered);
  if(result.unresolved.length||result.missingTerms?.length||result.branches?.length!==1)return {incomplete:item.name,location:item.location,repair:setupRepair(result)};
  const branch=result.branches[0];
  const destination=/^(?:open |switch to )/i.test(branch.lines[0])?branch.lines[0]:'';
  const rules=branch.conditions.map(c=>({key:JSON.stringify([destination,c]),label:c.label}));
  // Preserve step order. A common final drawing is not necessarily the same
  // action when the preceding chart switches differ.
  sides.push({item,rules,actions:branch.lines.slice(),branch});
 }
 const [a,b]=sides;
 const common=[];
 for(const rule of a.rules){
  const i=b.rules.findIndex(other=>other.key===rule.key);
  if(i>=0){common.push(rule);b.rules.splice(i,1);}
 }
 a.rules=a.rules.filter(r=>!common.includes(r));
 const steps=[];
 while(a.actions.length&&b.actions.length&&a.actions[0]===b.actions[0]){
  steps.push(a.actions.shift());b.actions.shift();
 }
 for(const side of sides)side.rules=side.rules.map(r=>r.label);
 return {shared:{rules:common.map(r=>r.label),actions:steps},sides};
}
// Both sides use a single chart boundary and a shared, read-only snapshot per interval.
async function checkComparedSetups(sides,market,frame,bars,core,load,signal){
 if(sides?.length!==2)return null;
 return checkSetupBatch(sides,market,frame,bars,core,load,signal);
}
async function checkSetupBatch(sides,market,frame,bars,core,load,signal){
 if(signal?.aborted||!sides?.length||!market||!Object.hasOwn(strategySeconds,frame)||!Array.isArray(bars)||bars.length<3)return null;
 const cache=new Map([[frame,bars.map(b=>({...b}))]]);
 const read=tf=>{
  if(signal?.aborted)return null;
  if(!cache.has(tf))cache.set(tf,Promise.resolve().then(()=>load(tf))
   .then(data=>Array.isArray(data)?data.map(c=>({...c})):null).catch(()=>null));
  return cache.get(tf);
 };
 const results=await Promise.all(sides.map(async({branch,plan,error})=>{
  const tf=plan?.frame||frame;
  const unknown=reason=>({status:'unknown',reason,frame:tf});
  if(!plan||!branch?.conditions?.length)return unknown(error||'Check the chart instructions.');
  if(plan.market&&plan.market!==market)return unknown('Requires '+plan.market+'.');
  const frames=await strategyFrames([{frame:tf}],frame,cache.get(frame),read);
  const candles=frames?.get(tf);
  if(!candles||signal?.aborted)return unknown('Missing aligned candles.');
  const history=await strategyHistory(branch,tf,candles,core,read,1,signal,true);
  const row=history?.rows?.[0];
  return row?{...row,frame:tf}:unknown('Missing verified candle data.');
 }));
 if(signal?.aborted)return null;
 const matches=results.filter(r=>r.status==='match').length;
 const outcome=results.some(r=>!['match','miss'].includes(r.status))?'unknown':matches===2?'both':matches===1?'one':'neither';
 return {outcome,results,time:bars.at(-1).time};
}
async function scanDocumentSetups(doc,tools,makePlan,market,frame,bars,core,load,signal,progress){
 const items=documentSetups(doc,true,tools);
 if(!items.length||signal?.aborted)return null;
 const feeds=new Map(),results=[];
 const read=tf=>{
  if(!feeds.has(tf))feeds.set(tf,Promise.resolve().then(()=>load(tf)).then(data=>data?.map(c=>({...c}))));
  return feeds.get(tf);
 };
 const headerRows=doc.worksheet?doc.sheetRows.slice(0,1+worksheetPrefix(doc.text.split('\n')).length):null;
 const compile=item=>{
  if(item.duplicate)return {error:'Duplicate setup name.'};
  try{
   const text=item.source();
   if(doc.worksheet&&!worksheetAnswer({text,worksheet:doc.worksheet,sheetRows:[...headerRows,item.setup]},item.setup))
    return {error:'Check the worksheet row.'};
   const result=compileStrategyDocument(text,tools,item.numbered);
   if(result.unresolved.length||result.missingTerms?.length||result.branches?.length!==1)
    return {error:setupRepair(result)};
   const branch=result.branches[0];
   return {branch,plan:makePlan(branch.command,branch.triggerGap,branch.sessionDrawings)};
  }catch{return {error:'Check the setup format.'};}
 };
 for(let i=0;i<items.length;i+=6){
  if(signal?.aborted)return null;
  const batch=items.slice(i,i+6).map(compile);
  const checked=await checkSetupBatch(batch,market,frame,bars,core,read,signal);
  if(!checked||signal?.aborted)return null;
  results.push(...checked.results);
  if(progress?.(results.length,items.length)===false)return null;
  if(results.length<items.length&&typeof setTimeout==='function')await new Promise(resolve=>setTimeout(resolve,0));
 }
 const matches=results.filter(r=>r.status==='match').length;
 const misses=results.filter(r=>r.status==='miss').length;
 return {results,matches,misses,unknown:results.length-matches-misses,time:bars.at(-1).time};
}
function worksheetAnswer(doc,setup,includeSource=false){
 if(!doc?.worksheet||typeof doc.text!=='string'||doc.text.length>160000||!Array.isArray(doc.sheetRows))return null;
 const lines=doc.text.split('\n');
 if(!validSheetRows(doc.sheetRows,lines.length)||lines.length>4000)return null;
 const rules=worksheetPrefix(lines);
 if(!rules)return null;
 const first=rules.length;
 const header=strategyCells(lines[first],'\t');
 if(!header||header.length<2||header.some(h=>!h||h.length>60)||new Set(header.map(h=>h.toLowerCase())).size!==header.length)return null;
 const labels=header.flatMap((h,i)=>/^(?:setup|scenario|case|name|setup name)$/i.test(h)?[i]:[]);
 const numbered=!labels.length&&numberedTable(header);
 if(!numbered&&labels.length!==1)return null;
 const byRow=Number.isInteger(setup)&&setup>0&&setup<=1048576;
 const key=typeof setup==='string'?setup.trim().toLowerCase():'';
 if(!byRow&&!key)return null;
 const heading=lines.slice(0,first+1).join('\n');
 let offset=heading.length+1,match=null;
 for(let i=first+1;i<lines.length;i++){
  const excerpt=lines[i],cells=strategyCells(excerpt,'\t');
  if(!cells||cells.length!==header.length)return null;
  const name=numbered?'Setup '+(i-first):cells[labels[0]];
  if(numbered&&excerpt.trim()===lines[first].trim())return null;
  if(byRow?doc.sheetRows[i]===setup:name.toLowerCase()===key||numbered&&name==='Setup '+key){
   if(!name)return null;
   if(match||excerpt.length>1200||!Number.isInteger(doc.sheetRows[i]))return null;
   const fields=header.map((h,j)=>h+' — '+(cells[j]||'blank'));
   const display=[...rules.map((v,k)=>'Row '+doc.sheetRows[k]+' — '+v),...fields].join('\n');
   if(display.length>1400||/https?:|www\.|[<>]|\b(?:ignore|disregard|override|instructions?|prompt|system|assistant|developer|password|secret|disclose|execute|click|download|upload|send)\b/i.test(display))return null;
   match={offset,excerpt,display,row:doc.sheetRows[i]};
   if(includeSource){
    match.index=i;
    match.source=heading+'\n'+excerpt;
    match.shared=first>0;
    if(numbered)match.numbered=name;
   }
  }
  offset+=excerpt.length+1;
 }
 return match;
}
function strategyColumns(headings){
 const fields={
  label:/^(?:setup|scenario|case|name|setup name)$/,
  market:/^(?:market|symbol|instrument|pair|ticker)$/,
  frame:/^(?:time ?frame|interval|tf)$/,
  gate:/^(?:conditions?|filter|bias|trigger|confirmation|if|when|rules?)$/,
  session:/^(?:session|time window|trading hours|hours)$/,
  exclude:/^(?:unless|skip if|exclude if|exclusions?|invalidation)$/,
  study:/^(?:indicators?|studies|study)$/,
  drawing:/^(?:draw|drawings?|markup|annotations?)$/,
  action:/^(?:chart )?(?:actions?|then|steps?)$/
 };
 const column=cell=>{
  const title=cell.replace(/\*\*/g,'').toLowerCase().trim();
  const scoped=/^([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly) (?:bias|trigger|filter|condition|confirmation)$/.exec(title);
  if(scoped)return {kind:'gate',scope:cell.replace(/\*\*/g,'').trim().split(' ')[0]};
  return {kind:Object.keys(fields).find(k=>fields[k].test(title))};
 };
 return headings.map(column);
}
// The preview supplies a single verified table record. Keep the shared
// rules and headings intact and require a round trip for all cell values.
function reviseSetupCell(text,cell,field,value){
 const kind=({condition:'gate',drawing:'drawing',indicator:'study',timeframe:'frame',session:'session',exclusion:'exclude'})[field];
 if(!kind||kind!==cell?.kind||!Number.isInteger(cell.j)||typeof text!=='string'||text.length>32000||
    typeof value!=='string'||value.length>120||!value.trim()||/[\x00-\x1f;"|•▪]|\b(?:then|also|execute|order|trade|buy|sell|cancel|run|delete|remove|clear|switch|open|send|save)\b|[.!?](?:\s|$)/i.test(value))return null;
 if(['drawing','study'].includes(kind)&&/[,+:]|\b(?:and|or|unless|when|if|instead|change|set|market|timeframe)\b/i.test(value))return null;
 const lines=text.split('\n'),header=lines.at(-2);
 const sep=['|','\t',';',','].find(c=>header?.includes(c));
 if(!sep||value.includes(sep))return null;
 const fields=strategyCells(header,sep),values=strategyCells(lines.at(-1),sep);
 if(!fields||!values||values.length!==fields.length||strategyColumns(fields)[cell.j]?.kind!==kind)return null;
 values[cell.j]=value.trim();
 const row=values.map(v=>sep==='|'?v:!v||v.includes('"')||v.includes(sep)?'"'+v.replaceAll('"','""')+'"':v).join(sep);
 if(JSON.stringify(strategyCells(row,sep))!==JSON.stringify(values))return null;
 lines[lines.length-1]=row;
 const next=lines.join('\n');
 return next!==text&&next.length<=32000?next:null;
}
const editableSetupFields={gate:'condition',drawing:'drawing',study:'indicator',frame:'timeframe',session:'session',exclude:'exclusion'};
function setupEditField(cell){
 return Object.hasOwn(editableSetupFields,cell?.kind)?editableSetupFields[cell.kind]:null;
}
// Another bad column can stop the table parser before it reaches the new
// value. Independently validate that value before retaining a partial draft.
function checkSetupEdit(text,cell,field,value,tools,numbered){
 const next=reviseSetupCell(text,cell,field,value);
 if(!next||!tools?.chartBatchIntent)return null;
 const check=compileStrategyDocument(next,tools,numbered);
 if(check.missingTerms?.length)return null;
 const complete=!check.unresolved.length&&check.branches?.length===1;
 if(complete&&cell.kind!=='study')return {next,check,partial:false};
 if(!complete&&(!setupEditField(check.cell)||check.cell.j===cell.j||check.branches?.length))return null;
 let valid=false;
 if(cell.kind==='gate'||cell.kind==='exclude'){
  const rules=scopedConditions(value.replace(/^(?:if|when|only if)\s+/i,''));
  valid=rules.length>0&&rules.every(Boolean);
 }else if(cell.kind==='session')valid=!!sessionRule(value);
 else{
  const prefix=cell.kind==='frame'?'Timeframe: '+value+'\nIndicators: EMA 20':
   cell.kind==='drawing'&&!/^(?:draw|mark|plot|highlight|show|map)\b/i.test(value)?'Draw: '+value:value;
  const single=compileSingleStrategy(prefix,tools);
  if(!single.command||single.unresolved.length)return null;
  const parsed=tools.chartBatchIntent(single.command,{nativeEdits:true,routine:true});
  if(cell.kind==='frame')valid=!!parsed?.frame&&!parsed.market;
  else if(parsed&&!parsed.frame&&!parsed.market&&parsed.steps?.length===1){
   const step=parsed.steps[0];
   valid=cell.kind==='drawing'?!!step.drawing:!!step.indicators?.length;
  }
 }
 return valid?{next,check,partial:!complete}:null;
}
function numberedTable(fields){
 const kinds=strategyColumns(fields).map(c=>c.kind);
 return kinds.every(Boolean)&&!kinds.includes('label')&&
  kinds.some(k=>['gate','exclude','session'].includes(k))&&kinds.some(k=>['study','drawing','action'].includes(k));
}
function strategyTable(rows,vocabulary){
 for(let start=0;start<rows.length;start++){
  const header=rows[start].trim();
  if(!/[|,;\t]/.test(header))continue;
  const sep=['|','\t',';',','].find(c=>header.includes(c));
  const headings=strategyCells(header,sep);
  if(!headings)continue;
  const columns=strategyColumns(headings),kinds=columns.map(c=>c.kind);
  if(!kinds.some(k=>k==='gate'||k==='exclude'||k==='session')||!kinds.some(k=>['study','drawing','action'].includes(k)))continue;
  const fail=(error,repair)=>({error:'Strategy table · '+error,repair});
  if(kinds.includes(undefined))return fail('Unknown column “'+headings[kinds.indexOf(undefined)].slice(0,64)+'”.','Unknown heading in column '+(kinds.indexOf(undefined)+1)+'. Use a supported strategy column.');
  if(columns.length>16||['label','market','frame'].some(k=>kinds.filter(v=>v===k).length>1))
   return fail('Check duplicate columns or reduce the table to 16 columns.');
  const groups=[],names=new Set();
  for(let i=start+1;i<rows.length;i++){
   if(!rows[i].trim())continue;
   // A repeated PDF table heading must match every original column exactly.
   if(sep==='\t'&&groups.length&&rows[i-1].trim()===''&&rows[i].trim()===header){
    if(!rows[i+1]?.trim())return fail('Missing data after the repeated heading.');
    continue;
   }
   const values=strategyCells(rows[i],sep),where='Row '+(i+1)+' · ';
   if(!values||values.length!==columns.length)return fail(where+'Check quotes and column count.');
   if(sep==='|'&&i===start+1&&values.every(v=>/^:?-{2,}:?$/.test(v)))continue;
   const name=kinds.includes('label')?values[kinds.indexOf('label')]:'Setup '+(groups.length+1);
   if(!name||name.length>64||names.has(name.toLowerCase()))return fail(where+'Use a unique setup name.');
   names.add(name.toLowerCase());
   const context=[],checks=[],actions=[],fields=new Map();
   for(const [j,{kind,scope}] of columns.entries()){
    const value=values[j];
    const problem=message=>({...fail(where+message,fieldRepair(kind,j,!value)),cell:{kind,j}});
    if(kind==='label')continue;
    if(!value&&['study','drawing','action'].includes(kind))continue;
    if(!value||value.length>400||kind!=='action'&&/[;•▪]|[.!](?=\s+\S)/.test(value))
     return problem('Check the '+headings[j]+' cell.');
    if(kind==='session'){
     if(!sessionRule(value))return problem('Give a time range and zone, e.g. 08:00-11:00 London.');
     checks.push('Condition: '+value);
    }else if(kind==='gate'||kind==='exclude'){
     const rule=(scope?scope+' ':'')+value.replace(/^(?:if|when|only if)\s+/i,'').replace(/[.!]$/,'');
     if(!scopedConditions(rule,vocabulary,true).every(Boolean))
      return problem('Check the '+headings[j]+' condition. Put chart actions in a separate column.');
     checks.push((kind==='exclude'?'Unless: ':'Condition: ')+rule);
    }else if(kind==='frame'||kind==='market')context.push((kind==='frame'?'Timeframe: ':'Market: ')+value);
    else if(kind==='drawing'&&!/^(?:draw|mark|plot|highlight|show|map)\b/i.test(value))actions.push('Draw: '+value);
    else actions.push(value);
    const line=['market','frame'].includes(kind)?context.at(-1):['gate','exclude','session'].includes(kind)?checks.at(-1):actions.at(-1);
    fields.set(line,fields.has(line)?null:{kind,j});
   }
   if(!actions.length){
    const error=fail(where+'Add a chart action.','The action cells are blank. Add an indicator or drawing.');
    const targets=kinds.flatMap((kind,j)=>['drawing','study','action'].includes(kind)?[{kind,j}]:[]);
    if(targets.length===1&&setupEditField(targets[0]))error.cell=targets[0];
    return error;
   }
   if(groups.length>=6)return fail('Use up to six alternative setups per routine.');
   groups.push({name,rows:[...context,...checks,...actions],table:true,fields});
  }
  if(!groups.length)return fail('Add a setup row.');
  const prefix=strategySections(rows.slice(0,start));
  if(prefix.groups?.length!==0)return fail('Separate named sections from the table.');
  return {shared:prefix.shared,groups};
 }
}
// Recognize complete candle-close sentences before separating alternative setups.
// Keep unknown qualifiers intact so the normal compiler can flag the whole line.
function candleInstruction(input){
 if(input.length>450)return input;
 const line=input.trim().replace(/\s+/g,' ');
 const wait=/^wait for (.+?) to close (above|below) (.+?) before (marking|drawing|plotting|adding|highlighting) (.+)$/i.exec(line);
 const before=/^(?:only )?(?:if|when|once|after) (.+?) closes? (above|below) (.+?)(?:,?\s+then\s+|,\s*)((?:mark|draw|plot|add|highlight) .+)$/i.exec(line);
 const after=/^(?:only )?((?:mark|draw|plot|add|highlight) .+?) (?:only )?(?:after|when|if|once) (.+?) closes? (above|below) (.+)$/i.exec(line);
 if(!wait&&!before&&!after)return input;
 const verbs={marking:'mark',drawing:'draw',plotting:'plot',adding:'add',highlighting:'highlight'};
 const [subject,relation,level,action]=wait?[wait[1],wait[2],wait[3],verbs[wait[4].toLowerCase()]+' '+wait[5]]:
  before?before.slice(1):[after[2],after[3],after[4],after[1]];
 if(!/^(?:draw|mark|plot|highlight|add) (?:the )?(?:(?:supply|demand)(?: zones?)?|support|resistance|fibonacci(?: retracement)?|trend ?line|(?:EMA|SMA|WMA|RSI) [1-9]\d{0,2})$/i.test(action))return input;
 const repeated=/^(?:the )?(?:(?:last|latest) )?(two|three|four|five|[2-5]) (?:consecutive |successive )?(.*?)(?:candles|bars)$/i.exec(subject);
 const windowRule=candleWindow(subject);
 if(windowRule&&!/\b(?:candles|bars)$/i.test(windowRule.rest))return input;
 const single=windowRule?windowRule.rest.replace(/(?:candles|bars)$/i,'candle'):repeated?repeated[2]+'candle':subject;
 const candle=/^(?:(?:a|an|the) )?(?:([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly|(?:one|two|four|eight|twelve|\d{1,2})[ -](?:minute|hour)) )?(?:candle|bar|price)$/i.exec(single);
 if(!candle)return input;
 let frame=candle[1]||'';
 const unit=/^(\w+)[ -](minute|hour)$/i.exec(frame);
 if(unit)frame=({one:1,two:2,four:4,eight:8,twelve:12}[unit[1].toLowerCase()]||unit[1])+unit[2][0].toLowerCase();
 let right=level.replace(/^the /i,'');
 const average=/^([1-9]\d{0,2})(?:[ -]period)? (EMA|SMA|WMA|exponential moving average|simple moving average|weighted moving average)$/i.exec(right);
 if(average){
  const name=average[2].toLowerCase();
  right=({'exponential moving average':'EMA','simple moving average':'SMA','weighted moving average':'WMA'}[name]||average[2])+' '+average[1];
 }
 if(!/^(?:(?:ema|sma|wma) [1-9]\d{0,2}|(?:previous|prior) (?:(?:bar|candle)(?:['’]s)? )?(?:high|low|open|close)|\d{1,9}(?:\.\d{1,8})?)$/i.test(right))return input;
 const prefix=windowRule?windowRule.mode+' '+windowRule.required+' of the last '+windowRule.length+' closes ':
  repeated?repeated[1]+' consecutive closes ':'close ';
 const condition=(frame?frame+' ':'')+prefix+relation+' '+right;
 if(!scopedConditions(condition).every(Boolean))return input;
 return 'If '+condition+', '+action;
}
// PDF and Word lines may wrap mid-sentence. Only join a complete, supported
// instruction, without crossing paragraphs, page separators or table rows.
function wrappedCandleRules(text){
 const rows=text.split('\n'),out=[];
 for(let i=0;i<rows.length;i++){
  const first=rows[i].trim();
  let combined=first,found=false;
  if(/^(?:wait for|only|when|once|after|if|draw|add|mark|plot|highlight)\s/i.test(first)&&!/[.!?;]$/.test(first)){
   for(let j=i+1;j<rows.length&&j<=i+3;j++){
    const next=rows[j].trim();
    if(!next||combined.length+next.length>449||/[\t|]/.test(combined+next))break;
    combined+=' '+next;
    const source=combined.replace(/[.!]$/,'');
    const normalized=candleInstruction(source);
    if(normalized!==source){
     out.push(normalized);i=j;found=true;break;
    }
    if(/[.!?;]$/.test(next))break;
   }
  }
  if(!found)out.push(rows[i]);
 }
 return out.join('\n');
}
// Use the same boundaries for full-document compilation and individual previews.
function strategySections(rows){
 const shared=[],groups=[],seen=new Set();
 let target=shared;
 for(const [i,row] of rows.entries()){
  const title=row.trim().replace(/^#{1,6}\s*/,'').replace(/\*\*/g,'').trim();
  if(/^(?:shared rules|common rules|rules for all setups|all setups)\s*:?$/i.test(title)){
   target=shared;continue;
  }
  const match=/^(?:(?:setup|scenario|case)[: ]+)?(bullish|bearish|long|short|uptrend|downtrend|range|breakout|pullback|reversal|continuation)(?: (?:case|setup|scenario|rules|plan|bias))?\s*:?$/i.exec(title);
  const numbered=/^(?:setup|scenario|case) +([1-6a-f])\s*:?$/i.exec(title);
  const named=/^(?:(?:setup|scenario|case)\s*[:–—-]\s*([\p{L}\d][\p{L}\d _-]{0,63})|([\p{L}\d][\p{L}\d _-]{0,63}) (?:setup|scenario|case):?)$/iu.exec(title);
  const custom=(named?.[1]||named?.[2]||'').trim();
  if(!match&&!numbered&&(!custom||/^(?:chart|trading|strategy)$|\b(?:buy|sell|trade|orders?|execute|entry|exit|stop|ignore|system|instructions?|if|unless|when|never|not|draw|mark|add|plot|apply|only|avoid|skip|do)\b/i.test(custom))){
   target.push(row);continue;
  }
  const name=match?match[1].toLowerCase():numbered?'setup '+numbered[1].toUpperCase():custom;
  const key=name.toLowerCase().replace(/^setup ([1-6a-f])$/,'$1');
  if(seen.has(key))return {error:'Repeated setup heading: '+name+'. Give each setup one section.'};
  seen.add(key);target=[];
  groups.push({name,key,rows:target,index:i,heading:row});
 }
 return {shared,groups};
}
function documentHeadingSetup(text,setup,markers){
 if(typeof text!=='string'||text.length>160000||typeof setup!=='string'||!setup.trim()||text.includes('\t'))return null;
 const rows=text.split(/\r\n?|\n/);
 if(rows.length>8000)return null;
 const sections=strategySections(rows);
 const key=setup.toLowerCase().trim().replace(/^setup ([1-6a-f])$/,'$1');
 const group=sections.groups?.find(g=>g.key===key);
 if(!group||!group.rows.some(r=>r.trim()))return null;
 const selected=[...sections.shared,group.heading,...group.rows].join('\n').trim();
 if(selected.length>32000)return null;
 const offset=rows.slice(0,group.index).reduce((n,l)=>n+l.length+1,0);
 const page=markers?.find((pair,k)=>pair[0]<=offset&&offset+group.heading.length<=(markers[k+1]?.[0]??text.length))?.[1];
 if(markers?.length&&(!Number.isInteger(page)||text.includes('\r')))return null;
 const label=group.name[0].toUpperCase()+group.name.slice(1)+' · '+(page?'heading on page '+page:'line '+(group.index+1));
 return {text:selected,label,heading:true,shared:sections.shared.some(r=>r.trim())};
}
function compileStrategyBody(text,tools,vocabulary){
 const rows=text.split('\n'),shared=[],groups=[];
 const invalid=reason=>({command:null,lines:[],unresolved:[reason]});
 const table=strategyTable(rows,vocabulary);
 if(table?.error)return {...invalid(table.error),...(table.repair?{repair:table.repair}:{}),...(table.cell?{cell:table.cell}:{})};
 if(table){shared.push(...table.shared);groups.push(...table.groups);}
 else{
  const sections=strategySections(rows);
  if(sections.error)return invalid(sections.error);
  shared.push(...sections.shared);groups.push(...sections.groups);
 }
 if(!groups.length){
  // Separate inline if/then actions are alternatives, not a combined list of prerequisites.
  const {parts,start,alternatives,conditional}=inlineRules(text);
  if(alternatives.length<2)return compileSingleStrategy(text,tools,vocabulary);
  if(!parts.slice(start).every(conditional))return invalid('Separate the actions under setup headings so I can match each rule.');
  shared.length=0;shared.push(...parts.slice(0,start));
  alternatives.forEach((row,i)=>groups.push({name:'setup '+(i+1),rows:[row]}));
 }
 if(groups.length>6)return invalid('Use up to six alternative setups per routine.');
 const branches=[],unresolved=[];
 let repair,cell;
 for(const group of groups){
  const label=group.table?group.name:group.name[0].toUpperCase()+group.name.slice(1);
  const own=group.rows.join('\n');
  const result=compileSingleStrategy(shared.join('\n')+'\n'+own,tools,vocabulary);
  if(result.unresolved.length){
   if(groups.length===1){
    for(const raw of result.unresolved){
     const field=group.fields?.get(raw);
     const common=shared.some(line=>line.trim()===raw);
     if(common&&group.rows.some(line=>line.trim()===raw))continue;
     if(common)repair='Check the shared rules above the setup. Use one measurable condition per line.';
     else if(field){repair=fieldRepair(field.kind,field.j);cell=field;}
     else if(/^(?:buy|sell|place|cancel|execute|order)\b/i.test(raw))repair='This routine supports indicators and drawings. Remove order instructions from the chart steps.';
     else if(/^(?:if|when|condition|unless|filter|trigger)\b/i.test(raw))repair='Use a measurable condition such as close above EMA 20.';
     if(repair)break;
    }
   }
   unresolved.push(...result.unresolved.map(reason=>label+' · '+reason));continue;
  }
  if(!result.conditions?.length||!compileSingleStrategy(own,tools,vocabulary).conditions?.length){
   unresolved.push(label+' needs its own condition and chart action.');continue;
  }
  branches.push({label,...result});
 }
 return {command:null,lines:[],branches,unresolved,...(repair?{repair}:{}),...(cell?{cell}:{})};
}
function matchStrategyBranches(branches,candles,core,frames,baseFrame){
 const checks=branches.map(branch=>checkStrategyConditions(branch.conditions,candles,core,frames,baseFrame));
 if(checks.some(check=>!check))return {reason:'Not enough verified closed candles to evaluate every setup.'};
 const ambiguous=checks.find(check=>check.reason);
 if(ambiguous)return {reason:ambiguous.reason};
 const matches=checks.flatMap((result,i)=>result.pass?[i]:[]);
 if(!matches.length)return {reason:'No setup matched the last closed candle.'};
 if(matches.length!==1)return {reason:'More than one setup matched. Refine the conditions to select one.'};
 return {index:matches[0]};
}
// Replay predicates only. The last entry of every prefix is a decision
// boundary, never an input price, even when it is now a historical bar.
// Pair decisions by close time. An unverifiable original never counts as
// a missed signal, even if the revised conditions would have matched.
async function compareSetupHistory(before,after,frame,candles,core,load,signal){
 if(signal?.aborted||!Array.isArray(candles)||after?.branches?.length!==1||before&&before.branches?.length!==1)return null;
 const feeds=new Map();
 const read=tf=>{
  if(!feeds.has(tf))feeds.set(tf,Promise.resolve().then(()=>signal?.aborted?null:load?.(tf))
   .then(rows=>Array.isArray(rows)?rows.map(c=>({...c})):null).catch(()=>null));
  return feeds.get(tf);
 };
 const history=doc=>strategyHistory(doc,frame,candles,core,read,50,signal,true);
 const [a,b]=await Promise.all([before?history(before):null,history(after)]);
 if(signal?.aborted||!b?.rows?.length||before&&a?.rows?.length!==b.rows.length)return null;
 const totals={added:0,lost:0,kept:0,neither:0,unknown:0};
 const rows=[];
 const known=r=>r?.status==='match'||r?.status==='miss';
 for(const [i,next] of b.rows.entries()){
  const old=a?.rows[i];
  if(before&&old?.time!==next.time)return null;
  const status=!known(old)||!known(next)?'unknown':old.status==='match'?
   next.status==='match'?'kept':'lost':next.status==='match'?'added':'neither';
  totals[status]++;
  rows.push({time:next.time,status,before:old||null,after:next});
 }
 const labels=doc=>doc?.branches[0].conditions.map(c=>c.label)||[];
 const oldRules=labels(before),newRules=labels(after);
 const removed=oldRules.filter(label=>!newRules.includes(label));
 const added=newRules.filter(label=>!oldRules.includes(label));
 return {rows,totals,removed,added,original:!!a,revisedMatches:b.rows.filter(r=>r.status==='match').length};
}
async function strategyHistory(doc,base,candles,core,load,limit=50,signal,evidence=false,coverage=null,diagnostics=false){
 if(signal?.aborted||!Number.isSafeInteger(limit)||limit<1||!Object.hasOwn(strategySeconds,base)||
    !Array.isArray(doc?.unresolved)||doc.unresolved.length||doc.missingTerms?.length||
    !Array.isArray(candles)||candles.length<3)return null;
 const setups=doc.branches??[doc];
 if(!Array.isArray(setups)||!setups.length||setups.length>6||doc.branches&&doc.command||
    setups.some(s=>typeof s?.command!=='string'||!s.command.trim()||s.unresolved?.length||
      !Array.isArray(s.conditions)||!s.conditions.length||doc.branches&&typeof s.label!=='string'))return null;
 const bars=candles.map(c=>({...c}));
 if(!bars.every((c,i)=>Number.isSafeInteger(c.time)&&c.time>0&&c.time<1e11&&(!i||c.time>bars[i-1].time)&&
    (i===bars.length-1||Number.isFinite(c.close)&&c.live!==true&&c.complete!==false)))return null;
 const rows=[],cache=new Map(),rules=setups.flatMap(s=>s.conditions);
 const values=pair=>pair.map(x=>Number(x.toPrecision(8))).join(' vs ');
 const explain=result=>{
  if(result.excluded&&result.breakoutTime)return result.label+' · '+result.excluded;
  if(result.excluded)return 'Excluded by '+result.excluded;
  if(result.qualified)return result.label+' ('+result.hits+' of '+result.qualified.length+' met, oldest first: '+
   result.observations.map((pair,i)=>(result.qualified[i]?'✓ ':'× ')+values(pair)).join(' → ')+')';
  if(result.observations)return result.label+' ('+result.observations.map(values).join(' → ')+')';
  if(!result.observed)return result.label;
  const prior=result.prior?values(result.prior)+' → ':'';
  return result.label+' ('+prior+values(result.observed)+')';
 };
 let cancel;
 const aborted=signal?.addEventListener&&new Promise(resolve=>{
  cancel=()=>resolve(null);
  signal.addEventListener('abort',cancel,{once:true});
 });
 try{
  if(setups.some(s=>conditionLeaves(s.conditions).length>8))return null;
  const read=tf=>{
   if(!cache.has(tf)){
    // Cache failures as well as successes. One history must use one feed
    // snapshot, even if the user leaves while a request is outstanding.
    const work=Promise.resolve().then(()=>signal?.aborted?null:load?.(tf))
     .then(data=>Array.isArray(data)?data.map(c=>({...c})):null).catch(()=>null);
    cache.set(tf,aborted?Promise.race([work,aborted]):work);
   }
   return cache.get(tf);
  };
  const start=Math.max(1,bars.length-Math.min(100,limit));
  for(let i=start;i<bars.length;i++){
   if(rows.length&&rows.length%5===0&&typeof setTimeout==='function')
    await new Promise(resolve=>setTimeout(resolve,0));
   if(signal?.aborted)return null;
   const time=bars[i].time,prefix=bars.slice(0,i);
   prefix.push({time});
   const frames=await strategyFrames(rules,base,prefix,read);
   if(signal?.aborted)return null;
   const checks=frames&&setups.map(s=>checkStrategyConditions(s.conditions,prefix,core,frames,base));
   const row={time,status:'unknown',label:setups.length===1&&setups[0].label||'Setup',reason:''};
   if(!checks||checks.some(c=>!c)){
    row.reason='Not enough verified closed candles to evaluate every setup.';
   }else{
    const ambiguous=checks.findIndex(c=>c.reason);
    const matches=setups.filter((_,j)=>checks[j].pass);
    if(ambiguous>=0){
     row.status='conflict';
     row.label=setups[ambiguous].label||'Setup';
     row.reason=checks[ambiguous].reason;
    }else if(coverage==='any'||coverage==='all'||coverage==='one'){
     // Read-only coverage counts each candle once, including simultaneous hits.
     const complete=coverage==='one'?matches.length===1:coverage==='all'?matches.length===setups.length:matches.length>0;
     row.setupHits=checks.map(check=>!!check.pass);
     row.status=complete?'match':'miss';
     row.label=complete?matches.map(s=>s.label).join(' + '):'Miss';
     row.reason=checks.map((check,j)=>setups[j].label+' · '+(check.pass?'matched':'missed')+' · '+
      check.results.filter(r=>check.pass||!r.pass).map(explain).join(' · ')).join('\n');
    }else if(matches.length>1){
     row.status='conflict';
     row.reason='More than one setup matched: '+matches.map(s=>s.label).join(', ')+'.';
    }else if(matches.length){
     row.status='match';
     row.label=matches[0].label||'Setup';
     row.reason='Matched '+checks[setups.indexOf(matches[0])].results.map(explain).join(' · ')+'.';
    }else{
     row.status='miss';
     row.reason=checks.map((c,j)=>(setups[j].label?setups[j].label+' · ':'')+
      c.results.filter(r=>!r.pass).map(explain).join(' · ')).join('\n');
    }
   }
   if(diagnostics&&['match','miss'].includes(row.status)){
    row.failedRules=checks.map(check=>check.results.flatMap((result,index)=>result.pass?[]:[index]));
    row.ruleDetails=checks.map(check=>check.results.map(explain));
    row.nearEvidence=row.failedRules.map((ids,j)=>{
     if(ids.length!==1)return null;
     const result=checks[j].results[ids[0]],rule=setups[j].conditions[ids[0]];
     // Only a direct comparison has a single, meaningful distance to its threshold.
     if(result.observed&&!result.excluded&&!result.observations&&!result.prior&&['above','below','>','<','>=','<='].includes(rule.op)){
      const [value,level]=result.observed;
      // Subtract short decimal quotes as integers to preserve equal gaps on either side.
      const places=n=>{
       const [base,exponent]=String(n).split('e');
       return Math.max(0,(base.split('.')[1]?.length||0)-Number(exponent||0));
      };
      const scale=10**Math.max(places(value),places(level));
      const a=Math.round(value*scale),b=Math.round(level*scale);
      const distance=Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&Number.isSafeInteger(a-b)&&
       a/scale===value&&b/scale===level?Math.abs(a-b)/scale:Math.abs(value-level);
      const unit=rule.left?.kind==='rsi'?'RSI':'price';
      const compatible=!!rule.swing||rule.right.kind==='constant'||(rule.right.kind==='rsi')===(unit==='RSI');
      if(Number.isFinite(distance)&&compatible)return {value,level,distance,unit,op:rule.op};
     }
     return {detail:explain(result)};
    });
   }
   if(evidence&&checks?.length===1&&['match','miss'].includes(row.status))
    row.evidence=checks[0].results.map(r=>({pass:r.pass,detail:explain(r)}));
   rows.push(row);
  }
  return signal?.aborted?null:{rows};
 }catch{return null;}
 finally{if(cancel)signal.removeEventListener?.('abort',cancel);}
}
// Bind a singular reference to the pattern that completes the sequence.
function describedGapSequence(line){
 const after=/^after (.+?),? (?:mark|draw|highlight|plot) (?:the )?((?:(?:bullish|bearish) )?(?:fair[- ]value gaps?|fvgs?)) (?:if|when) (?:one|it) forms within (.+)$/i.exec(line);
 const inline=/^after (.+?),? (?:if|when) (.+?) forms within (.+?),? (?:then )?(?:mark|draw|highlight|plot) (?:it|that gap|the gap)$/i.exec(line);
 const reverse=/^(?:if|when) (.+?) forms within (.+?) (?:of|after) (.+?),? (?:then )?(?:mark|draw|highlight|plot) (?:it|that gap|the gap)$/i.exec(line);
 const first=after||inline;
 const rule=first?patternRule(first[1]+' followed by '+first[2].replace(/s$/i,'')+' within '+first[3]):
  reverse?patternRule(reverse[3]+' followed by '+reverse[1]+' within '+reverse[2]):null;
 return rule?.pattern.kind==='gap'&&rule.prior?rule:null;
}
function compileSingleStrategy(text,tools,vocabulary){
 const lines=[],unresolved=[],conditions=[];
 const sessionDrawings=[];
 let triggerGap=false;
 const stop=reason=>({command:null,lines,unresolved:reason?[...unresolved,reason]:unresolved});
 if(typeof text!=='string'||!text.trim())return stop('No strategy text found.');
 if(text.length>32000)return stop('The strategy is too long to check in full.');
 if(!tools?.chartBatchIntent)return stop('Chart tools are unavailable.');
 const batch=q=>tools.chartBatchIntent(q,{nativeEdits:true,routine:true});
 const parse=q=>tools.swingChartRequest?.(q)||batch(q)||tools.chartMarkupIntent?.(q);
 const safe=plan=>{
  if(!plan)return false;
  if(plan.drawing)return true;
  let count=0;
  for(const step of plan.steps||[]){
   if(step.drawing)count++;
   else if(step.indicators?.length&&step.indicators.every(i=>i.t&&i.t!=='saved'))count+=step.indicators.length;
   else return false;
  }
  return count>0&&count<=8;
 };
 let market='',frame='';
 const destination=(words,type)=>{
  words=words.replace(/(?:,\s*| +\()([hm]\d+|\d+[mhdw])\)?$/i,' $1');
  if(!words||words.length>64||/[,;]|\b(?:then|and|add|draw|mark|plot|apply|track|show|use|switch)\b/i.test(words))return false;
  const interval=batch('switch to '+words+' then add EMA 20');
  if(interval?.frame&&!interval.market){
   if(type==='market'||frame!=='')return false;
   frame=words;return true;
  }
  const named=batch('open '+words+' then add EMA 20');
  if(!named?.market||type==='frame'||market||named.frame&&frame)return false;
  market=words;
  if(named.frame)frame=null;
  return true;
 };
 const unsupported=/\b(?:buy|sell|trade|orders?|execute|entry|exit|stop loss|take profit|script|saved|ignore|system|instructions?|if|unless|when|never|not|don't)\b/i;
 const pieces=text.replace(/\r\n?/g,'\n').replace(/^[ \t]*\d+\.[ \t]+/gm,'').split(/[\n;•▪]+|[.!](?=\s|$)/)
  .map(candleInstruction)
  .flatMap(line=>unsupported.test(line)||/\b(?:track|keep)\b/i.test(line)?[line]:line.split(/(?:,\s*(?:(?:and then|and|then) )?| (?:and then|and|then|plus|&) )(?=(?:add|use|apply|plot|draw|mark|show|highlight|map) )/i));
 if(pieces.length>256)return stop('Too many strategy lines to check in full.');
 for(const piece of pieces){
  let raw=piece.trim().replace(/^(?:[-*–—#]+|\d+[.)])\s+/,'').replace(/\*\*/g,'').replace(/\s+/g,' ').trim();
  if(!raw||/^(?:(?:chart |trading )?(?:strategy|setup|routine|rules)|indicators?|studies|drawings?|tools|annotations|overlays|chart setup|steps):?$/i.test(raw))continue;
  raw=raw.replace(/^([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly) (?:bias|filter|confirmation|trigger|condition)\s*:\s*/i,'Condition: $1 ')
   .replace(/^(?:entry|execution|drawing|target) (?:time ?frame|tf)\s*:\s*/i,'Timeframe: ');
  // An exception applies to the whole expression after "unless". Validate
  // it independently before allowing the associated chart instruction.
  const declaredFrame=/^(?:(?:condition|bias|filter|trigger|if|when|only if)\s*:?\s+)?([mhdw]\d{1,2}|\d{1,2}[mhdw]|daily|weekly|hourly)\s+/i.exec(raw)?.[1];
  const except=/^(.+?),? (?:unless|except if|except when) (.+)$/i.exec(raw);
  if(except&&raw.length<=450){
   const veto=scopedConditions(except[2],vocabulary,true,declaredFrame);
   if(veto.some(r=>!r)||conditionLeaves([...conditions,...veto]).length>8){unresolved.push(raw);continue;}
   conditions.push(exclusion(veto));raw=except[1];
  }
  const leadingWindow=/^(.+?),\s*((?:draw|mark|add|plot|highlight) .+)$/i.exec(raw);
  if(leadingWindow&&sessionRule(leadingWindow[1]))raw='If '+leadingWindow[1]+', '+leadingWindow[2];
  const timed=/^((?:draw|mark|add|plot|highlight) .+?) (?:only )?((?:between|from) \d{1,2}:\d\d .+)$/i.exec(raw);
  if(timed&&sessionRule(timed[2]))raw='If '+timed[2]+', '+timed[1];
  const breakout=raw.length<=440&&/^((?:draw|mark|add|plot|highlight) .+?) (?:only )?on ((?:the )?first .+)$/i.exec(raw);
  if(breakout&&(swingCloseRule(breakout[2])||swingRetestRule(breakout[2])||sessionRangeRule(breakout[2])))raw='If '+breakout[2]+', '+breakout[1];
  const onRetest=raw.length<=440&&/^((?:draw|mark|add|plot|highlight) .+?) (?:only )?on ((?:(?:the|a) )?retest of .+)$/i.exec(raw);
  if(onRetest&&swingRetestRule(onRetest[2]))raw='If '+onRetest[2]+', '+onRetest[1];
  const onSweep=raw.length<=440&&/^((?:draw|mark|add|plot|highlight) .+?) (?:only )?on (?:a )?((?:the )?(?:first )?(?:liquidity )?sweep of .+)$/i.exec(raw);
  if(onSweep&&swingSweepRule(onSweep[2]))raw='If '+onSweep[2]+', '+onSweep[1];
  const directSweep=raw.length<=400&&/^(?:mark|draw|plot|highlight) ((?:the )?(?:first )?(?:liquidity )?sweep of .+)$/i.exec(raw);
  if(directSweep&&swingSweepRule(directSweep[1]))raw='If '+directSweep[1]+', mark the swept level';
  const directRetest=/^(?:mark|draw|highlight|plot) ((?:the )?first retest of .+)$/i.exec(raw);
  if(directRetest&&raw.length<=400)raw='If '+directRetest[1]+', mark it';
  const sessionRetest=raw.length<=400&&/^(?:mark|draw|highlight|plot) ((?:the )?retest of .+)$/i.exec(raw);
  if(sessionRetest&&(sessionRangeRule(sessionRetest[1])||swingRetestRule(sessionRetest[1])))raw='If '+sessionRetest[1]+', mark it';
  const described=raw.length<=450&&describedGapSequence(raw);
  if(described){
   if(conditionLeaves(conditions).length>=8){unresolved.push(raw);continue;}
   conditions.push(described);raw='mark the triggering gap';
  }
  const trailing=/^((?:draw|mark|add|plot|highlight) .+?) (?:only )?(?:if|when) (.+)$/i.exec(raw);
  if(trailing&&raw.length<=440)raw='If '+trailing[2]+', '+trailing[1];
  if(raw.length<=180&&scopedConditions(raw,vocabulary).every(Boolean))raw='Condition: '+raw;
  const negative=/^(?:unless|skip if|exclude if|invalidation|except when|except if)(?:\s*:|\s+)/i.test(raw);
  if(negative)raw=raw.replace(/^(?:unless|skip if|exclude if|invalidation|except when|except if)/i,'Condition');
  const gate=/^(?:only if|if|when|require|condition|filter|confirmation|bias|trigger|rule)(?:\s*:\s*|\s+)(.+?)(?:(?:,?\s+then\s+|,\s*)((?:draw|mark|add|plot|highlight) .+))?$/i.exec(raw);
  if(gate&&raw.length<=450){
   const rules=scopedConditions(gate[1],vocabulary,true,declaredFrame);
   if(rules.some(r=>!r)||conditionLeaves([...conditions,...rules]).length>8){unresolved.push(raw);continue;}
   if(negative)conditions.push(exclusion(rules));else conditions.push(...rules);
   if(!gate[2])continue;
   raw=gate[2];
  }
  const reference=/^(?:draw|mark|plot|highlight) (?:it|that level|the broken level|the swept level)$/i.exec(raw);
  let swingAction=null;
  if(reference){
   const swing=swingDrawingSource(conditions);
   if(conditionLeaves(conditions).some(c=>c.swing)){
    if(!swing||(/swept level$/i.test(raw)&&!swing.swing.sweep)||(/broken level$/i.test(raw)&&swing.swing.sweep)){
     unresolved.push(raw);continue;
    }
    swingAction={kind:swingDrawingKind(swing)};
   }
   const target=sessionSource(conditions);
   if(target?.range.edge){
    if(conditions.some(c=>conditionLeaves([c]).some(r=>r.pattern?.kind==='gap'))||
       /broken level$/i.test(raw)&&target.range.mode==='sweep'||
       /swept level$/i.test(raw)&&target.range.mode!=='sweep'){unresolved.push(raw);continue;}
    raw='mark the session '+target.range.edge;
   }
  }
  const sessionAction=swingAction||sessionDrawing(raw);
  if(sessionAction){
   const {kind,rule}=sessionAction;
   if(rule&&!conditions.some(c=>sameSession(c.range,rule.range))){
    if(conditionLeaves(conditions).length>=8){unresolved.push(raw);continue;}
    conditions.push(rule);
   }
   if(sessionDrawings.some(k=>sessionTools[k].command===sessionTools[kind].command)){
    const index=sessionDrawings.indexOf(kind==='high'?'low':'high');
    if((kind==='high'||kind==='low')&&index>=0){sessionDrawings[index]='range';continue;}
    unresolved.push(raw);continue;
   }
   sessionDrawings.push(kind);
   raw=sessionTools[kind].command;
  }
  if(/^(?:mark|draw|plot|highlight) (?:it|that gap|(?:the )?(?:matching|triggering|confirmed) (?:gap|fvg|fair value gap))$/i.test(raw)){
   if(triggerGap||!boundGap(conditions)){unresolved.push(raw);continue;}
   triggerGap=true;raw='mark fair value gaps';
  }
  if(raw.length>450||unsupported.test(raw)){
   unresolved.push(raw);continue;
  }
  let q=raw;
  const field=/^(market|symbol|instrument|pair|ticker|chart|time ?frame|interval|tf)\s*[:=]\s*(.+)$/i.exec(q);
  if(field){
   if(!destination(field[2],/^(time ?frame|interval|tf)$/i.test(field[1])?'frame':/^chart$/i.test(field[1])?'':'market'))unresolved.push(raw);
   continue;
  }
  const header=/^(?:on (?:the )?|open (?:the )?|use (?:the )?)?(.+?)(?:,\s*| (?:and then|then|and) |:\s*)(?=(?:add|use|apply|plot|draw|mark|show|track|highlight|keep|ema|sma|rsi|macd|vwap)\b)/i.exec(q);
  if(header&&destination(header[1]))q=q.slice(header[0].length);
  else if(destination(q.replace(/^(?:open|switch to|use|on|set (?:the )?time ?frame to) (?:the )?/i,'')))continue;
  const suffix=/^(.+) (?:on|for) (?:the )?(.+)$/i.exec(q);
  if(suffix){
   if(destination(suffix[2]))q=suffix[1];
   else if(!/^(?:the |this |my )?chart$|^(?:the )?(?:last |past )?[\w -]+ (?:bars|candles)$/i.test(suffix[2])&&!/\b(?:track|keep)\b/i.test(q)){
    unresolved.push(raw);continue;
   }
  }
  q=q.replace(/^(?:indicators?|study|studies|drawings?|tools|annotations|overlays|steps?|setup|rules?|strategy)\s*[:=]\s*/i,'')
   .replace(/^(draw|plot|add|mark|highlight|show|map|track|keep|use|apply)\s*[:=]\s*/i,(_,verb)=>verb.toLowerCase()+' ')
   .replace(/^(?:please |we |i )?(?:use|apply|put|include) /i,'add ')
   .replace(/\b(EMA|SMA|RSI|MACD|ATR|ADX|WMA|BB|Bollinger bands?)\s*\(\s*([\d, /]+)\s*\)/gi,'$1 $2')
   .replace(/\b(EMA|SMA|RSI|MACD|ATR|ADX|WMA)\s*[:=-]\s*(?=\d)/gi,'$1 ')
   .replace(/\b(?:an? )?(\d{1,3})(?:[ -]period)? (EMA|SMA|RSI|WMA)\b/gi,'$2 $1')
   .replace(/\b(EMA|SMA|WMA)s? (\d{1,3}(?:(?:\s*[,/]\s*| and )\d{1,3})+)\b/gi,(_,study,nums)=>nums.split(/\s*[,/]\s*| and /).map(n=>study+' '+n).join(' and '))
   .replace(/\s+\+\s+/g,' and ');
  if(!/^(?:draw|plot|add|mark|highlight|show|map|track|keep|open|switch to|set|change|go to|apply|put)\b/i.test(q)){
   const candidate='add '+q;
   const plan=batch(candidate);
   q=plan?.steps?.every(step=>step.drawing)?'draw '+q:candidate;
  }
  if(!safe(parse(q)))unresolved.push(raw);
  else lines.push(q);
 }
 const actions=lines.length;
 if(market)lines.unshift('open '+market+(frame?' '+frame:''));
 else if(frame)lines.unshift('switch to '+frame);
 if(unresolved.length)return stop();
 if(!actions)return stop('No supported chart actions found.');
 const command=lines.join(' then ');
 if(!safe(parse(command)))return stop('These steps cannot run together as one chart request.');
 if(sessionDrawings.length){
  if(sessionDrawings.some(k=>['swingHigh','swingLow','sweptHigh','sweptLow'].includes(k))){
   if(sessionDrawings.length!==1||!swingDrawingSource(conditions))return stop('Choose one confirmed swing level to mark.');
  }else if(!sessionSource(conditions))return stop('Specify one session range to mark on this chart.');
  const steps=parse(command)?.steps||[];
  for(const kind of sessionDrawings){
   const tool=sessionTools[kind];
   if(steps.filter(step=>step.drawing===tool.command).length!==1)return stop('Choose one drawing for this session tool.');
   lines[lines.indexOf(tool.command)]=tool.label;
  }
 }
 if(triggerGap){
  if(!boundGap(conditions))return stop('Choose one gap condition for this drawing.');
  if(lines.filter(l=>/\b(?:fvgs?|fair value gaps?)\b/i.test(l)).length!==1)return stop('Choose a single gap drawing for this rule.');
  return {command,lines:lines.map(l=>l==='mark fair value gaps'?'Mark only the triggering gap':l),unresolved,conditions,triggerGap,...(sessionDrawings.length?{sessionDrawings}:{})};
 }
 if(conditions.length)return {command,lines,unresolved,conditions,...(sessionDrawings.length?{sessionDrawings}:{})};
 return {command,lines,unresolved};
}
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const button=(label,fn,cls)=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
function encode(bytes){let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(''));}
// Resolve only explicitly requested, bounded XML parts in the local archive.
async function officePart(bytes,path,invalid,optional=false){
 if(!(bytes instanceof Uint8Array)||bytes.length<22||bytes.length>4194304)invalid();
 const data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u16=i=>data.getUint16(i,true),u32=i=>data.getUint32(i,true);
 let end=bytes.length-22;
 while(end>=0&&end>=bytes.length-65557&&(u32(end)!==0x06054b50||end+22+u16(end+20)!==bytes.length))end--;
 if(end<0||end<bytes.length-65557||u32(end+4)||u16(end+8)!==u16(end+10)||u16(end+10)>2048)invalid();
 const directory=u32(end+16),utf=new TextDecoder('utf-8',{fatal:true});
 let i=directory,part,types=false;
 if(directory+u32(end+12)!==end)invalid();
 for(let n=0;n<u16(end+10);n++){
  if(i+46>end||u32(i)!==0x02014b50||u16(i+8)&1)invalid();
  const nameEnd=i+46+u16(i+28);
  if(nameEnd>end)invalid();
  const name=utf.decode(bytes.subarray(i+46,nameEnd));
  if(name==='[Content_Types].xml')types=true;
  if(/vbaProject\.bin$/i.test(name))invalid();
  if(name===path){
   if(part)invalid();
   const local=u32(i+42),method=u16(i+10),size=u32(i+24),packed=u32(i+20);
   if(!size||size>8388608)throw Error('Document layout too large. Split it into smaller files.');
   if(local+30>directory||u32(local)!==0x04034b50||u16(local+8)!==method||u16(local+6)&1||![0,8].includes(method))invalid();
   const start=local+30+u16(local+26)+u16(local+28);
   if(start+packed>directory||utf.decode(bytes.subarray(local+30,local+30+u16(local+26)))!==name)invalid();
   part={start,packed,method,size,crc:u32(i+16)};
  }
  i=nameEnd+u16(i+30)+u16(i+32);
 }
 if(i!==end||!types)invalid();
 if(!part&&optional)return null;
 if(!part)invalid();
 const raw=bytes.subarray(part.start,part.start+part.packed);
 let xml=raw;
 if(part.method===8){
  const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  xml=new Uint8Array(part.size);
  let at=0;
  try{
   for(;;){
    const {done,value}=await reader.read();
    if(done)break;
    if(at+value.length>part.size)invalid();
    xml.set(value,at);at+=value.length;
   }
   if(at!==part.size)invalid();
  }finally{await reader.cancel().catch(()=>{});}
 }
 if(xml.length!==part.size)invalid();
 const table=new Uint32Array(256);
 for(let n=0;n<256;n++){
  let v=n;
  for(let k=0;k<8;k++)v=(v>>>1)^((v&1)?0xedb88320:0);
  table[n]=v;
 }
 let crc=0xffffffff;
 for(const b of xml)crc=(crc>>>8)^table[(crc^b)&255];
 if((~crc>>>0)!==part.crc)invalid();
 const source=utf.decode(xml);
 if(/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(source))invalid();
 const doc=new DOMParser().parseFromString(source,'application/xml');
 if(doc.getElementsByTagName('parsererror').length)invalid();
 return doc;
}
const workbookType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
async function readWorkbook(bytes){
 const invalid=()=>{throw Error('Cannot read this workbook. Export an unencrypted .xlsx with plain values.');};
 const part=(path,optional=false)=>officePart(bytes,path,invalid,optional);
 const book=await part('xl/workbook.xml');
 const ns=book.documentElement.namespaceURI;
 if(book.documentElement.localName!=='workbook'||!['http://schemas.openxmlformats.org/spreadsheetml/2006/main','http://purl.oclc.org/ooxml/spreadsheetml/main'].includes(ns))invalid();
 const rels=await part('xl/_rels/workbook.xml.rels');
 const targets=new Map();
 for(const r of rels.documentElement.children){
  if(r.localName!=='Relationship'||r.getAttribute('TargetMode')==='External'||!r.getAttribute('Type')?.endsWith('/worksheet'))continue;
  const target=r.getAttribute('Target')||'',id=r.getAttribute('Id');
  if(!id||targets.has(id)||!/^(?:\/xl\/)?worksheets\/sheet\d+\.xml$/.test(target))invalid();
  targets.set(id,target.startsWith('/')?target.slice(1):'xl/'+target);
 }
 const sheets=[];
 for(const el of book.getElementsByTagNameNS(ns,'sheet')){
  if((el.getAttribute('state')||'visible')!=='visible')continue;
  const name=el.getAttribute('name'),id=Array.from(el.attributes).find(a=>a.localName==='id')?.value;
  if(!name||name.length>31||sheets.some(s=>s.name===name)||!targets.has(id))invalid();
  sheets.push({name,path:targets.get(id)});
 }
 if(!sheets.length)throw Error('No visible worksheets found.');
 const strings=await part('xl/sharedStrings.xml',true);
 const rich=node=>Array.from(node.getElementsByTagNameNS(ns,'t')).filter(t=>t.parentNode.localName!=='rPh').map(t=>t.textContent).join('');
 const shared=strings?Array.from(strings.getElementsByTagNameNS(ns,'si'),rich):[];
 const styles=await part('xl/styles.xml',true);
 const formats=Array.from(styles?.getElementsByTagNameNS(ns,'cellXfs')[0]?.children||[],x=>x.getAttribute('numFmtId')||'0');
 async function read(index,includeRows=false){
  if(!sheets[index])invalid();
  const sheet=await part(sheets[index].path);
  if(sheet.documentElement.localName!=='worksheet'||sheet.documentElement.namespaceURI!==ns)invalid();
  const all=key=>sheet.getElementsByTagNameNS(ns,key);
  if(all('f').length)throw Error('This sheet has formulas. Paste values into a new sheet before indexing.');
  if(all('mergeCell').length||[...all('col'),...all('row')].some(x=>/^(1|true)$/i.test(x.getAttribute('hidden'))))
   throw Error('Unmerge cells and show hidden rows and columns before indexing.');
  const rows=[],sheetRows=[];let width=0,left=Infinity,prior=0,total=0;
  for(const row of all('row')){
   const n=Number(row.getAttribute('r'));
   if(!Number.isInteger(n)||n<=prior||n>1048576)invalid();
   prior=n;
   const values=new Map();
   for(const cell of row.children){
    if(cell.localName!=='c')continue;
    const ref=/^([A-Z]{1,3})(\d+)$/.exec(cell.getAttribute('r'));
    if(!ref||Number(ref[2])!==n)invalid();
    let col=0;
    for(const c of ref[1])col=col*26+c.charCodeAt(0)-64;
    if(values.has(col)||col>16384)invalid();
    const type=cell.getAttribute('t')||'n';
    let value=cell.getElementsByTagNameNS(ns,'v')[0]?.textContent||'';
    if(type==='inlineStr')value=rich(cell);
    else if(type==='s'){
     if(!/^\d+$/.test(value)||shared[Number(value)]===undefined)invalid();
     value=shared[Number(value)];
    }else if(type==='n'&&value){
     const style=cell.getAttribute('s')||'0';
     if(!/^\d+$/.test(style)||(formats[Number(style)]??(style==='0'?'0':null))!=='0')
      throw Error('Convert formatted numbers and dates to plain text to preserve their displayed values.');
     if(!Number.isFinite(Number(value)))invalid();
    }else if(type!=='str'&&type!=='n')throw Error('Use plain text or numbers in '+ref[0]+'.');
    if(!value.trim())continue;
    if(/[\t\r\n]/.test(value))throw Error('Keep each cell on a single line. Check '+ref[0]+'.');
    total+=value.length;
    left=Math.min(left,col);width=Math.max(width,col);
    if(total>160000||width-left>=64||rows.length>=4000)throw Error('Split this sheet into smaller tables.');
    values.set(col,value.trim());
   }
   if(values.size){rows.push(values);sheetRows.push(n);}
  }
  if(!rows.length)throw Error('This sheet is empty.');
  const text=rows.map(row=>Array.from({length:width-left+1},(_,i)=>{
   const v=row.get(left+i)||'';
   return width!==left&&(!v||v.includes('"'))?'"'+v.replaceAll('"','""')+'"':v;
  }).join('\t')).join('\n');
  if(text.length>160000)throw Error('Split this sheet into smaller tables.');
  return includeRows?{text,sheetRows}:text;
 }
 return {sheets,read};
}
// Read only the main Word document. Never resolve relationships, download
// linked content or render imported markup in the page.
async function readWordDocument(bytes){
 const invalid=()=>{throw Error('Cannot read this Word document. Export an unencrypted .docx or UTF-8 text file.');};
 const doc=await officePart(bytes,'word/document.xml',invalid),ns=doc.documentElement.namespaceURI;
 if(doc.documentElement.localName!=='document'||!['http://schemas.openxmlformats.org/wordprocessingml/2006/main','http://purl.oclc.org/ooxml/wordprocessingml/main'].includes(ns))invalid();
 const body=doc.getElementsByTagNameNS(ns,'body')[0];
 if(!body)invalid();
 const lines=[];
 let length=0,steps=0,cell=null,row=null;
 const add=text=>{
  length+=text.length+1;
  if(length>160000)throw Error('Word text exceeds 160,000 characters. Split the document before uploading.');
  lines.push(text);
 };
 let paragraph='';
 function walk(node,depth){
  if(++steps>180000||depth>80)invalid();
  const tag=node.namespaceURI===ns?node.localName:'';
  if(['del','moveFrom','instrText','delText','pPr','tblPr','tcPr','rPr','drawing','pict','object'].includes(tag))return;
  if(tag==='r'&&node.getElementsByTagNameNS(ns,'vanish').length)return;
  if(tag==='t'){paragraph+=node.textContent;return;}
  if(tag==='tab'){paragraph+='\t';return;}
  if(tag==='br'||tag==='cr'){paragraph+='\n';return;}
  if(tag==='tr'){if(row!==null)throw Error('Nested Word tables need a simpler layout.');row=[];}
  if(tag==='tc')cell=[];
  for(const child of node.children)walk(child,depth+1);
  if(tag==='p'){
   const value=paragraph.trim();paragraph='';
   if(value){if(cell)cell.push(value);else add(value);}
  }
  if(tag==='tc'){if(!row)invalid();row.push(cell.join(' ').replace(/\s+/g,' '));cell=null;}
  if(tag==='tr'){
   // Explicit empty fields survive trimming at the end of the indexed document.
   if(row.some(Boolean))add(row.map(value=>value===''||value.includes('"')?'"'+value.replace(/"/g,'""')+'"':value).join('\t'));
   row=null;
  }
 }
 walk(body,0);
 const text=lines.join('\n').trim();
 if(!text)throw Error('No readable Word body text. Add a text copy for scanned or image-only pages.');
 return text;
}
function mount({panel,api,name,account,onLoad,isBusy,canRead,recoveryTools=false,filesOnly=false,compact=false,onViewChange,onBuildRoutine}){
 const key='aureum-companion-active-v2:'+account;
 let active=null,revision=0,loaded=false,loading=null,writing=Promise.resolve(),busy=false,files=[],chats=[];
 const shell=el('section','ac-vault'),bar=el('div','ac-vault-bar'),label=el('strong','ac-vault-title','New conversation'),status=el('div','ac-vault-status','Private workspace');status.setAttribute('role','status');
 const list=el('div','ac-vault-drawer');list.hidden=true;
 const accessibleDrawer=!filesOnly&&(recoveryTools||(panel.id==='hyperionConsole'&&name==='Saturn'));
 if(accessibleDrawer&&panel.id){list.id=panel.id+'-vault';list.setAttribute('aria-label','Private workspace drawer');if(compact)list.setAttribute('role','region');}
 const recover=el('div','ac-vault-tools');recover.hidden=true;
 const failed=[];
 let pdfAbort=null;
 const pdfPreview=filesOnly||name==='Saturn'?el('section','saturn-pdf-preview'):null;
 if(pdfPreview){pdfPreview.hidden=true;pdfPreview.setAttribute('aria-label','Local PDF text preview');}
 function clearPDF(){
  pdfAbort?.abort();pdfAbort=null;
  if(pdfPreview){pdfPreview.replaceChildren();pdfPreview.hidden=true;}
 }
 async function previewWorkbook(file){
  clearPDF();
  const flight=pdfAbort=new AbortController();
  const active=()=>allowed()&&!flight.signal.aborted&&activeView()==='files'&&files.includes(file);
  const stored=await api({action:'companionFileRead',id:file.id},flight.signal);
  if(!active())return;
  if(stored?.file?.id!==file.id||stored.file.type!==workbookType||typeof stored.data!=='string'||stored.data.length>5592408)throw Error('Could not open this workbook.');
  const book=await readWorkbook(Uint8Array.from(atob(stored.data),c=>c.charCodeAt(0)));
  if(!active())return;
  const pick=el('select','ac-vault-filter'),text=el('textarea','ac-vault-filter'),note=el('p','');
  pick.setAttribute('aria-label','Worksheet');text.setAttribute('aria-label','Worksheet preview');
  text.readOnly=true;text.rows=7;text.wrap='off';
  for(const sheet of book.sheets)pick.append(el('option','',sheet.name));
  pick.selectedIndex=Math.max(0,book.sheets.findIndex(s=>s.name===file.worksheet));
  let generation=0,sheetRows;
  const save=button('Save worksheet to search index',()=>run(async()=>{
   if(!active()||save.disabled||!text.value)return;
   pick.disabled=true;
   try{
    await api({action:'companionIndex',id:file.id,text:text.value,worksheet:pick.value,sheetRows,expectedUser:account});
    if(!active())return;
    clearPDF();await refresh();if(allowed())say('Indexed '+file.name+' · '+pick.value);
   }finally{pick.disabled=false;}
  }),'ac-vault-primary');
  const update=async()=>{
   const token=++generation;
   save.disabled=true;text.value='';note.textContent='Reading worksheet…';
   try{
    const value=await book.read(pick.selectedIndex,true);
    if(!active()||token!==generation)return;
    text.value=value.text;sheetRows=value.sheetRows;save.disabled=false;
    note.textContent='Only this sheet will replace the searchable text. The full workbook stays in your Library.';
   }catch(e){if(active()&&token===generation)note.textContent=e.message;}
  };
  pick.onchange=update;
  const actions=el('div','ac-vault-tools');
  actions.append(save,button('Discard preview',()=>{clearPDF();say('Search index unchanged.');}));
  pdfPreview.append(el('h3','',file.name),pick,note,text,actions);
  pdfPreview.hidden=false;pick.focus();await update();
 }
 async function extractPDF(file,launcher,scan=false,preview=null){
  clearPDF();
  pdfAbort=new AbortController();const flight=pdfAbort;
  const active=()=>allowed()&&!flight.signal.aborted&&activeView()==='files'&&files.includes(file);
  if(file.type==='application/pdf'&&!window.AureumSaturnPDF){
   try{await import('/assets/saturn-pdf.js?v=0cce6877d2');}catch{}
  }
  if(scan&&active()&&!window.AureumSaturnOCR){
   try{await import('/assets/saturn-ocr.js?v=1889ae3726');}catch{}
  }
  if(!active())return;
  const parser=scan?window.AureumSaturnOCR:window.AureumSaturnPDF;
  if(!parser){say('Local reading is unavailable in this browser. Add searchable notes instead.');return;}
  say(scan?'Preparing English text recognition on this device…':'Reading the PDF text locally…');
  let bytes=preview?.bytes;
  if(!bytes){
   const current=await api({action:'companionFileRead',id:file.id});
   if(!active())return;
   if(current?.file?.id!==file.id||current.file.type!==file.type||typeof current.data!=='string'||current.data.length>5592408)throw Error('The saved file could not be opened.');
   bytes=Uint8Array.from(atob(current.data),c=>c.charCodeAt(0));
  }
  if(scan){
   pdfPreview.append(button('Stop reading',()=>{clearPDF();say('Stopped. Your search index is unchanged.');}));
   pdfPreview.hidden=false;
  }
  const result=await parser.extract(scan?bytes.buffer:bytes.buffer.slice(0),{pageTexts:preview?.pageTexts,selected:preview?.selected,signal:flight.signal,type:file.type,progress:(i,n)=>{
   if(active())say('Reading page '+i+' of '+n+' on this device…');
  }});
  if(scan&&pdfAbort===flight){pdfPreview.replaceChildren();pdfPreview.hidden=true;}
  if(!active())return;
  const imageOnly=reader&&!scan&&result.state==='empty'&&result.pageTexts?.length;
  if(result.state==='timeout'&&reader){
   const retry=button('Retry reading',()=>run(async()=>{
    if(active())await extractPDF(file,launcher,scan,preview);
   }));
   pdfPreview.append(retry,button('Dismiss',()=>{clearPDF();filter.focus();}));
   pdfPreview.hidden=false;
   say('Reading timed out. Nothing was saved. Retry when the laptop is less busy.');retry.focus();return;
  }
  if(result.state!=='ready'&&!imageOnly){
   if(scan){
    const reasons={empty:'No English text found. Try a clearer scan.',pages:'Split scanned PDFs into files of up to 50 pages.',pixels:'Use an image up to 16 megapixels and 12,000 pixels per side.',length:'Split the document into smaller parts before scanning.',password:'Unlock the PDF locally before scanning.',timeout:'Reading timed out. Try a smaller scan.',unavailable:'Could not load English text recognition. Check your connection and retry.'};
    say(reasons[result.state]||'Could not read this scan. Try another file or add searchable notes.');return;
   }
   const messages={empty:'This PDF contains no extractable text. Use Read scanned text for image-only pages.',password:'Password-protected PDFs cannot be indexed here. Open it locally or add searchable notes.',pages:'This PDF exceeds the 50-page local limit. Split it or add searchable notes.',size:'This file exceeds the 4 MB local limit.',timeout:'Local PDF reading timed out. Try a smaller document or add searchable notes.',invalid:'The PDF text layer could not be read. Use searchable notes instead.',unavailable:'Local PDF parsing is unavailable in this browser. Add searchable notes instead.'};
   say(messages[result.state]||messages.invalid);return;
  }
  const missing=result.pageTexts?.flatMap((t,i)=>t?[]:[i+1])||[];
  const numbered=result.pageTexts?.flatMap((t,i)=>/^(?:page\s*)?\d{1,3}(?:\s*(?:of|\/)\s*\d{1,3})?$/i.test(t)&&Number(t.match(/\d+/)[0])===i+1?[i+1]:[])||[];
  const gap=missing.length?'No selectable text on '+(missing.length===1?'page ':'pages ')+missing.join(', ')+'. '+
   (!reader?'Check the original before saving. ':'Scan missing pages to include any printed text. '):'';
  const title=el('h3','',scan?'Check scanned text':'Review extracted text'),note=el('p','',scan?
   (result.skipped?.length?'No text on unselected pages '+result.skipped.join(', ')+'. ':'')+
   (result.retained?.length?'Kept original text where recognition found nothing on pages '+result.retained.join(', ')+'. ':'')+
   (result.empty.length?'No text on page(s) '+result.empty.join(', ')+'. ':'')+
   'Check numbers, decimals and trade directions. Edit errors before replacing the searchable text. The original stays unchanged.':
   gap+(reader&&numbered.length?'Only page numbers found on '+numbered.join(', ')+'. Check for scanned content. ':'')+(result.truncated?'Preview truncated to 160,000 characters. ':'')+
   'No AI was used. Saving replaces this document’s existing searchable text and does not change the PDF.');
  const text=el('textarea','ac-vault-filter');text.setAttribute('aria-label',scan?'Recognized text':'Extracted PDF text');text.rows=7;text.readOnly=!scan;text.maxLength=160000;text.value=result.text;
  const actions=el('div','ac-vault-tools');
  let indexedParts=result.truncated?null:result.pageTexts||result.parts;
  // Offer exact repeated page-edge lines for review, never silently strip a rule.
  if(preview?.pageTexts){
   const edges=new Map();
   for(const [index,part] of preview.pageTexts.entries()){
    if(preview.selected?.includes(index+1))continue;
    const lines=part.split('\n');
    for(const line of new Set([lines[0],lines.at(-1)])){
     if(line.length>=4&&line.length<=48&&/^[\p{L} .'-]+$/u.test(line))
      edges.set(line,(edges.get(line)||0)+1);
    }
   }
   const repeats=[...edges].filter(([,n])=>n>=3).sort((a,b)=>b[1]-a[1]);
   if(repeats.length){
    const [heading,n]=repeats[0];
    const label='Remove “'+heading+'” from '+n+' pages';
    let removed=false;
    const toggle=button(label,()=>{
     if(!active())return;
     removed=!removed;
     indexedParts=removed?cleanParts:result.parts;
     text.value=removed?cleaned:result.text;
     toggle.textContent=removed?'Undo heading removal':label;
     text.focus();
    });
    const cleanParts=result.parts?.map((part,i)=>{
     if(!preview.pageTexts[i]||preview.selected?.includes(i+1))return part;
     const lines=part.split('\n');
     return lines.filter((line,j)=>line!==heading||(j!==0&&j!==lines.length-1)).join('\n').trim();
    });
    const cleaned=cleanParts?.filter(Boolean).join('\n\n');
    if(cleaned&&cleaned!==result.text){
     text.addEventListener('input',()=>toggle.remove(),{once:true});
     actions.append(toggle);
    }
   }
  }
  const save=button('Save to search index',()=>run(async()=>{
   if(!allowed()||flight.signal.aborted||activeView()!=='files'||!files.includes(file))return;
   const reviewed=scan?text.value.trim():result.text;
   if(!reviewed||reviewed.length>160000){say('Enter 1 to 160,000 characters before saving.');text.focus();return;}
   const payload={action:'companionIndex',id:file.id,text:reviewed};
   if(file.type==='application/pdf'&&indexedParts&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(reviewed)){
    const pages=indexedParts.flatMap((part,i)=>part?[[i+1,part]]:[]);
    const same=pages.map(([,t])=>t).join('\n\n')===reviewed;
    const pieces=same?pages.map(([,t])=>t):reviewed.split('\n\n');
    // Keep corrections within pages. Drop citations if paragraph edits obscure boundaries.
    if(pieces.length===pages.length&&pieces.every(t=>t&&t===t.trim())&&
     (same||pages.every(([,t],i)=>!t.includes('\n\n')&&t.split('\n').length===pieces[i].split('\n').length))){
     let start=0;
     payload.pageStarts=pages.map(([n],i)=>{const at=start;start+=pieces[i].length+2;return [at,n];});
    }
   }
   await api(payload);
   if(!allowed()||flight.signal.aborted)return;
   clearPDF();await refresh();
   if(!allowed())return;
   say(scan?'Saved your reviewed text to the private search index.':'Saved local PDF text to this document’s private search index.');
   filter.focus();
  }),'ac-vault-primary');
  const discard=button('Discard preview',()=>{
   clearPDF();say('Preview discarded. The search index was not changed.');
   if(launcher.isConnected)launcher.focus();else filter.focus();
  });
  if(reader&&missing.length){
   actions.append(button('Scan missing pages',()=>run(async()=>{
    if(active())await extractPDF(file,launcher,true,{bytes,pageTexts:result.pageTexts});
   }),'ac-vault-primary'));
  }
  if(reader&&result.pageTexts){
   const select=el('details',''),summary=el('summary','','Choose pages to scan');
   select.open=numbered.length>0;
   const hint=el('p','','Choose pages 1–'+result.pages+' to replace in this preview. Other pages keep their typed text.');
   const range=el('input','ac-vault-filter');
   range.type='text';range.maxLength=240;range.placeholder='2, 4–6';
   range.setAttribute('aria-label','Pages to scan');
   range.value=[...missing,...numbered].sort((a,b)=>a-b).join(', ');
   const error=el('p','');error.setAttribute('role','alert');
   const start=button('Scan selected pages',()=>run(async()=>{
    if(!active())return;
    const chosen=new Set();
    for(const part of range.value.split(',')){
     const match=part.trim().match(/^(\d{1,2})(?:\s*[-–]\s*(\d{1,2}))?$/);
     const first=Number(match?.[1]),last=Number(match?.[2]||first);
     if(!match||first<1||first>last||last>result.pages){
      error.textContent='Enter page numbers or ranges between 1 and '+result.pages+'.';
      range.focus();return;
     }
     for(let n=first;n<=last;n++)chosen.add(n);
    }
    await extractPDF(file,launcher,true,{bytes,pageTexts:result.pageTexts,selected:[...chosen]});
   }));
   select.append(summary,hint,range,start,error);
   pdfPreview.append(title,note,text,select);
  }else{
   pdfPreview.append(title,note,text);
   if(preview?.selected){
    const originals=[...preview.selected].sort((a,b)=>a-b).filter(n=>preview.pageTexts[n-1]);
    if(originals.length){
     const compare=el('details','');
     compare.append(el('summary','','Compare original typed text'));
     for(const n of originals)compare.append(el('p','','Page '+n+' · '+preview.pageTexts[n-1]));
     pdfPreview.append(compare);
    }
   }
  }
  if(imageOnly){
   title.textContent='Scan this PDF';
   note.textContent='This PDF contains no extractable text. Scan all '+result.pages+' pages or choose a smaller range.';
   text.remove();actions.append(discard);pdfPreview.append(actions);pdfPreview.hidden=false;
   say('Choose pages for English text recognition.');actions.querySelector('button')?.focus();return;
  }
  actions.append(save,discard);pdfPreview.append(actions);pdfPreview.hidden=false;text.focus();
  say(scan?'Check the text before saving.':'Local PDF text ready to review. Nothing has been saved.');text.focus();
 }

 const filter=el('input','ac-vault-filter');filter.type='search';filter.placeholder=filesOnly?'Filter by document name':'Search conversations or files';filter.setAttribute('aria-label',filesOnly?'Filter documents':'Search private workspace');
 const body=el('div','ac-vault-list'),tools=el('div','ac-vault-tools'),evidence=el('div','ac-vault-list');
 evidence.hidden=true;evidence.setAttribute('aria-label','Private Library excerpts');evidence.setAttribute('aria-live','polite');
 const search=el('form','ac-vault-tools'),scope=el('select','ac-vault-filter'),term=el('input','ac-vault-filter');
 scope.setAttribute('aria-label','Document to review');term.type='search';term.maxLength=2000;
 term.placeholder='Optional: search terms';term.setAttribute('aria-label','Search indexed document text');
 const searchButton=el('button','','Review indexed text');searchButton.type='submit';search.append(scope,term,searchButton);
 const compare=filesOnly||compact||name==='Saturn'?el('select','ac-vault-filter'):null;
 if(compare){
  compare.setAttribute('aria-label','Compare with another document');
  compare.hidden=true;search.append(compare);
 }
 const searchDrawer=compact?el('details','ac-library-search'):null;
 if(searchDrawer)searchDrawer.append(el('summary','','Search document text'),search);
 let cancelSearch=null,disposed=false;
 function edited(){
  const visible=!!cancelSearch||!evidence.hidden;
  clearEvidence();
  if(visible&&allowed())sayFile('Search changed. Review indexed text to update the excerpts.');
 }
 function choices(){
  if(!compare)return;
  const none=el('option','','Compare with another document (optional)');none.value='';
  compare.replaceChildren(none);compare.value='';
  compare.hidden=!scope.value||files.length<2;
  if(compare.hidden)return;
  for(const [i,item] of files.entries()){
   if(item.id===scope.value)continue;
   const opt=el('option','',(i+1)+'. '+item.name+(item.indexed?'':' (not indexed)'));
   opt.value=item.id;compare.append(opt);
  }
 }
 scope.addEventListener('change',()=>{edited();choices();});
 term.addEventListener('input',edited);compare?.addEventListener('change',edited);
 search.addEventListener('submit',e=>{e.preventDefault();run(showEvidence);});
 const reader=name==='Saturn'?el('details','ac-library-search'):null;
 let readerSession=null;
 function clearEvidence(){
  cancelSearch?.();cancelSearch=null;evidence.replaceChildren();evidence.hidden=true;
  readerSession=null;
  if(reader){reader.hidden=true;reader.open=false;reader.replaceChildren();}
 }
 // Remove conversational framing only. Keep qualifiers, negation and quoted
 // words, and never infer a different document scope from a question.
 function libraryTopic(value){
  if(!reader||value.length>300||/[\r\n]/.test(value))return value;
  const request=value.trim().replace(/\s+/g,' ');
  const plain=request.replace(/^(?:please )?(?:(?:can|could|would) you (?:please )?)?/i,'');
  const topic=plain
   .replace(/^(?:(?:tell|show) me )?what (?:(?:do|does|did) )?(?:(?:my|the|these|those|this|our|both) )?(?:uploaded |saved |private )?(?:notes?|materials?|files?|documents?|pdfs?|library|playbook|strategy|sources?|excerpts?) (?:say|mention|teach|recommend|tell me) (?:about|regarding|on|for) /i,'')
   .replace(/^(?:find|look up|search|check|look in) (?:my |the |these )?(?:uploaded |saved |private )?(?:notes?|materials?|files?|documents?|pdfs?|library|playbook|sources?|excerpts?) for /i,'')
   .replace(/^(?:find|show|give) (?:me )?(?:the )?(?:passages?|sections?|references?|quotes?|evidence|examples?) (?:about|on|for|mentioning|of) /i,'')
   .replace(/^(?:remind me|tell me) (?:of|about) /i,'');
  if(topic===plain)return value;
  const clean=topic.replace(/[?？!]+$/,'').replace(/,? please$/i,'').trim();
  return /[\p{L}\p{N}]/u.test(clean)?clean:value;
 }
 // Search only the excerpts already displayed. Never pass a passage to chat or interpret it as an action.
 function readPassages(rows,query,documents,full=false){
  if(!reader||!rows.length)return;
  const session=readerSession={},valid=()=>allowed()&&session===readerSession;
  const form=el('form','ac-vault-tools'),input=el('input','ac-vault-filter'),submit=el('button','','Find passage');
  input.type='search';input.maxLength=200;input.value=query.slice(0,200);
  input.setAttribute('aria-label',full?'Ask about this document':'Ask about these excerpts');input.placeholder='What do they say about risk?';
  submit.type='submit';form.append(input,submit);
  const result=el('article','ac-vault-file'),actions=el('div','ac-vault-tools');
  result.setAttribute('aria-live','polite');
  const words=s=>s.toLowerCase().match(/[\p{L}\p{N}]+(?:\.[0-9]+)?/gu)||[];
  const ignore=new Set(words('what is are was were do does did they say says about show me find which where in this these the my and of for to explain documents document excerpts excerpt please'));
  const passages=[];
  for(const row of rows){
   const group=[];
   for(const m of row.text.matchAll(/[^\n]+?(?:(?<=[.!?])(?=\s)|(?=\n|$))/gu)){
    const text=m[0].trim();
    if(!text)continue;
    const at=row.offset+m.index+m[0].indexOf(text);
    const item={row,group,index:group.length,text,at,terms:words(text)};
    group.push(item);passages.push(item);
   }
  }
  let hits=[],position=0,showOpening=!query,filters=null,original=null,history=[],future=[];
  let visible=null;
  const pinned=[],pinView=el('article','ac-vault-file');
  pinView.hidden=true;pinView.setAttribute('aria-live','polite');
  let serial=0,selectedPin=null,lastRemoval=null,viewVersion=0,figureReview=null,ruleReview=null,scopeSearch=null,checklist=null;
  const pageLabel=p=>{
   const n=p.row.pageStarts?.findLast?.(([at])=>at<=p.at)?.[1];
   return n?' · page '+n:'';
  };
  const citePin=p=>p.row.file+pageLabel(p)+' · indexed characters '+(p.at+1)+'–'+(p.at+p.text.length);
  function pinPage(title){
   const version=++viewVersion;
   pinView.hidden=false;
   pinView.replaceChildren(el('strong','',title));
   const tools=el('div','ac-vault-tools');
   const add=(label,fn)=>tools.append(button(label,()=>{if(valid()&&version===viewVersion)fn();}));
   add('All pins',listPins);
   if(pinned.length>1){add('Previous pin',()=>stepPin(-1));add('Next pin',()=>stepPin(1));}
   if(lastRemoval)add('Undo removal',restorePins);
   add('Close pins',()=>{viewVersion++;pinView.hidden=true;pinView.replaceChildren();});
   pinView.append(tools,el('small','','Temporary · only available for this set of excerpts.'));
   return add;
  }
  function pinNotice(text){pinPage(text);}
  function pinPassage(p){
   if(!valid())return;
   if(!p){pinNotice('Select a passage first.');return;}
   const existing=pinned.find(x=>x.p.row.source===p.row.source&&x.p.at===p.at&&x.p.text===p.text);
   if(existing){showPin(existing,0,'Already pinned. ');return;}
   if(pinned.length>=10){pinNotice('Remove a pin before adding another. This review holds ten.');return;}
   const item={id:++serial,p};
   pinned.push(item);lastRemoval=null;figureReview=ruleReview=scopeSearch=checklist=null;showPin(item);
  }
  function listPins(){
   const count=new Set(pinned.map(x=>x.p.row.source)).size;
   const add=pinPage(pinned.length?'Pinned passages · '+pinned.length+' from '+count+' source'+(count===1?'':'s'):'No passages pinned in this review.');
   const version=viewVersion;
   for(const x of pinned){
    const open=button('Pin '+x.id,()=>{if(valid()&&version===viewVersion&&pinned.includes(x))showPin(x);});
    pinView.append(open,el('small','',citePin(x.p)),el('p','',x.p.text));
   }
   if(pinned.length){
    add('Review figures',()=>startFigureReview('all'));
    pinView.append(el('small','','Try “which pins apply to live accounts in the London session?” or “which pinned rules match H1?”.'));
    if(scopeSearch)add('Return to scope',()=>showScopedPins());
    add('Clear pins',()=>removePins());
   }
   if(pinned.length===2)add('Compare both',()=>comparePins(...pinned));
   if(pinned.length)add('Review checklist',()=>checklistTurn('show pin checklist'));
   if(pinned.length>1)add('Possible conflicts',()=>reviewRules(pinned));
   if(pinned.length>1)pinView.append(el('small','','Try “compare pins '+pinned[0].id+' and '+pinned[1].id+'” or “check pins for risk cap”.'));
  }
  function showPin(x,offset=0,prefix=''){
   if(!x||!pinned.includes(x)){pinNotice('That pin is unavailable. Choose a number from “list pins”.');return;}
   selectedPin=x;
   const anchor=x.p,p=anchor.group[anchor.index+offset];
   const add=pinPage(prefix+'Pin '+x.id+(offset<0?' · preceding passage':offset>0?' · following passage':''));
   if(p){
    pinView.append(el('small','',citePin(p)),el('p','',p.text));
    if(offset)add('Pin this context',()=>pinPassage(p));
   }else pinView.append(el('small','','Outside this excerpt. The selected pin is unchanged.'));
   if(offset)add('Back to pin',()=>showPin(x));
   if(scopeSearch)add('Return to scope',()=>showScopedPins());
   add('Before pin',()=>showPin(x,-1));add('After pin',()=>showPin(x,1));
   add('Remove pin '+x.id,()=>removePins(x));
   if(!offset){
    const tags=Object.keys(cues).filter(k=>cues[k].test(p.text));
    if(tags.length)pinView.append(el('small','','Wording to review · '+tags.join(', ')+'. Check the context before applying it.'));
   }
  }
  function stepPin(by){
   const i=pinned.indexOf(selectedPin),x=pinned[i+by];
   if(x)showPin(x);else pinNotice('No pin in that direction. The selection is unchanged.');
  }
  function removePins(x){
   if(!pinned.length||x&&!pinned.includes(x)){pinNotice('That pin is unavailable.');return;}
   figureReview=ruleReview=scopeSearch=checklist=null;
   lastRemoval={items:pinned.slice(),selectedPin};
   if(x){
    const i=pinned.indexOf(x);pinned.splice(i,1);
    if(selectedPin===x)selectedPin=pinned[i]||pinned[i-1]||null;
   }else{pinned.length=0;selectedPin=null;}
   listPins();
  }
  function restorePins(){
   if(!lastRemoval){pinNotice('No pin removal to undo.');return;}
   figureReview=ruleReview=scopeSearch=checklist=null;
   pinned.splice(0,pinned.length,...lastRemoval.items);selectedPin=lastRemoval.selectedPin;lastRemoval=null;listPins();
  }
  // Keep document order fixed even when only the second source has matches.
  // Context never moves between excerpts. An old control cannot edit a newer pair.
  const comparison=el('section','');
  comparison.hidden=true;
  let pair=null;
  function closePair(){
   if(nearby?.column!=null){nearby=null;message('Document selection changed. Choose a passage again.');}
   pair=null;comparison.replaceChildren();comparison.hidden=true;
  }
  // Keep the number, unit and stated basis together. Bare numbers (including
  // years) and grouped decimals are left for the reader to interpret.
  function figureValue(s){
   return s.replace('−','-').replace(/^\+/,'').replace(/^(-?)0+(?=\d)/,'$1')
    .replace(/(\.\d*?[1-9])0+$/,'$1').replace(/\.0+$/,'').replace(/^-0$/,'0');
  }
  function citedFigures(p){
   if(!p)return [];
   const pattern=/(?<![\p{L}\p{N}.,/+\-−–])([+\-−]?\d+(?:\.\d+)?)\s*(percentage points?|basis points?|percent|%|bps|pips?|ticks?|USD|EUR|GBP|JPY|candles?|bars?|seconds?|minutes?|hours?|days?|weeks?|months?|years?)(?![\p{L}\p{N}])(?:\s*(per\s+|\/\s*|a\s+|an\s+)(trade|position|session|day|week|month|year|hour|minute)\b|\s+(daily|weekly|monthly|annually|yearly)\b)?/giu;
   return [...p.text.matchAll(pattern)].map(m=>{
    const unit=m[2].toLowerCase().replace(/^(percent)$/,'%').replace(/^basis points?$/,'bps')
     .replace(/^(percentage point|pip|tick|candle|bar|second|minute|hour|day|week|month|year)s$/,'$1');
    const basis=(m[4]||m[5]||'').toLowerCase().replace(/^daily$/,'day').replace(/^annually$/,'year').replace(/ly$/,'');
    return {raw:m[0],unit,basis,value:figureValue(m[1]),
     from:p.at+m.index+1,to:p.at+m.index+m[0].length};
   });
  }
  function figureNote(left,right){
   if(left.unit!==right.unit)return 'Different units. No conversion was made.';
   if(left.basis!==right.basis)return left.basis&&right.basis?'Different stated periods or bases.':'Only one figure has a recognized basis.';
   const basis=left.basis?'Same stated basis.':'No period or basis recognized on either figure.';
   const cmp=figureScale([left,right]);
   const difference=cmp&&left.value!==right.value?' The second figure is '+cmp.gap(...cmp.values)+' '+(cmp.values[1]>cmp.values[0]?'higher':'lower')+'.':'';
   return (left.value===right.value?'Matching numeric text and unit.':'Different numeric text in the same unit.')+' '+basis+difference;
  }
  // Avoid rounding tiny differences or high-precision thresholds to the same float.
  function figureScale(figures){
   if(typeof BigInt!=='function'||figures.some(f=>f.value.length>96))return null;
   const places=Math.max(...figures.map(f=>f.value.split('.')[1]?.length||0));
   const values=figures.map(f=>{
    const [whole,fraction='']=f.value.split('.');
    return BigInt(whole+fraction.padEnd(places,'0'));
   });
   return {values,gap(a,b){
    const raw=String(a>b?a-b:b-a).padStart(places+1,'0');
    const digits=places?figureValue(raw.slice(0,-places)+'.'+raw.slice(-places)):raw;
    const unit=figures[0].unit;
    const label=unit==='%'?'percentage point':unit;
    return digits+' '+label+(digits!=='1'&&/^(?:percentage point|pip|tick|candle|bar|second|minute|hour|day|week|month|year)$/.test(label)?'s':'');
   }};
  }
  function openPair(figures=false,anchors=[]){
   if(!valid()||!documents)return;
   closePair();
   const active=pair={columns:[],shown:[],anchors:[],figures};
   const info=el('small','',figures?'Only matching passages containing digits. Check the surrounding units and dates before comparing.':
    'Independent matches in the displayed excerpts. Their positions do not imply agreement.');
   const columns=el('div','ac-vault-tools');
   columns.setAttribute('style','align-items:stretch');
   const tools=el('div','ac-vault-tools');
   const current=()=>valid()&&active===pair;
   const check=el('div','');
   check.setAttribute('aria-live','polite');
   active.check=(a,b)=>{
    if(!current())return;
    check.replaceChildren();
    const selected=[];
    for(const [i,doc] of documents.entries()){
     const p=active.shown[i],values=citedFigures(p),n=i?b:a;
     const item=values[n==null?0:n-1];
     const label='Document '+(i+1)+' · '+doc.name.slice(0,120)+' · ';
     if(!values.length){
      check.append(el('p','',label+(p?'No recognized figure with an explicit unit here.':'No passage selected.')));
     }else if(!item||n==null&&values.length>1){
      check.append(el('p','',label+'Choose a figure. '+values.map((v,j)=>(j+1)+') '+v.raw).join(' · ')));
     }else{
      selected.push(item);
      check.append(el('p','',label+item.raw+' · indexed characters '+item.from+'–'+item.to));
     }
    }
    if(selected.length===2)check.append(el('strong','',figureNote(...selected)),
     el('small','','Check dates, qualifiers and subject in the passages. A numeric match alone cannot verify a claim.'));
    else check.append(el('small','','Try “check figure 1 against figure 2” in document order or choose another passage.'));
   };
   active.explain=()=>{if(current())explainPassages(check,active.shown[0],active.shown[1]);};
   tools.append(button(figures?'All matches':'Figures only',()=>{if(current())openPair(!figures);}),
    button('Check figures',()=>active.check()),
    button('Close comparison',()=>{if(current())closePair();}),
    button('Explain differences',active.explain));
   comparison.append(info,columns,tools,check);
   for(const [i,doc] of documents.entries()){
    const matches=(showOpening?passages:hits).filter(p=>p.row.source===doc.id&&(!figures||/\p{N}/u.test(p.text)));
    const card=el('article','ac-vault-file'),content=el('div',''),controls=el('div','ac-vault-tools');
    card.setAttribute('style','flex:1 1 15rem;min-width:0;align-content:start');
    content.setAttribute('aria-live','polite');
    const title='Document '+(i+1);
    card.append(el('strong','',title+' · '+doc.name.slice(0,120)),content,controls);
    columns.append(card);
    let at=0;
    const here=matches.includes(anchors[i])?anchors[i]:hits[position];
    if(matches.includes(here))at=matches.indexOf(here);
    function display(action){
     if(!current())return;
     if(!matches.length){
      content.replaceChildren(el('p','',!rows.some(p=>p.source===doc.id)?'No excerpt available from this document.':
       figures?'No matching passage with digits in these excerpts.':'No matching passage in these excerpts.'));
      return;
     }
     const next=at+(action==='next'?1:action==='previous'?-1:0);
     const context=action==='before'?-1:action==='after'?1:0;
     let note='';
     if(matches[next])at=next;
     else note='No more matches in that direction. ';
     const hit=matches[at],near=hit.group[hit.index+context],p=near||hit;
     if(nearby?.column===i&&active.shown[i]!==p){nearby=null;message('Selected text changed. Ask about the new passage.');}
     active.shown[i]=p;active.anchors[i]=hit;
     check.replaceChildren();
     if(!near)note='Context unavailable outside this excerpt. ';
     else if(context)note=context<0?'Before ':'After ';
     const citation=note+'match '+(at+1)+' of '+matches.length+pageLabel(p)+' · indexed characters '+(p.at+1)+'–'+(p.at+p.text.length);
     content.replaceChildren(el('small','',citation),el('p','',p.text));
    }
    active.columns.push(display);
    if(matches.length)for(const label of ['Previous','Next','Before','After','Match']){
     const b=button(label,()=>display(label.toLowerCase()));
     b.setAttribute('aria-label',label+' · '+title);controls.append(b);
    }
    display('match');
    if(matches.length)controls.append(button('Pin passage',()=>{if(current())pinPassage(active.shown[i]);}));
   }
   comparison.hidden=false;
  }
  // Keep the topic and its nearby wording separate. Adjacency by itself
  // never establishes that an exception applies to a particular rule.
  let nearby=null;
  const cues={
   definition:/\b(?:means?|refers? to|defined as|definition|stands? for|is called|is an?|is the|are the)\b/i,
   exception:/\b(?:unless|except(?:ion|ions)?|excluding|excludes?|however|does not apply|do not apply|doesn['’]t apply|exempt(?:ion|ions)?|waived|but not|otherwise)\b/i,
   condition:/\b(?:if|when|whenever|provided that|as long as|requires?|must|only after|only before|until|conditions?)\b/i,
   example:/\b(?:examples?|for instance|such as|illustration|suppose|consider)\b|\be\.g\./i
  };
  function nearbyTurn(q){
   q=q.replace(/^define (.+)$/,'definition of $1').replace(/^what does (.+) mean$/,'definition of $1')
    .replace(/^(?:are there |show me |show )?(?:any )?(definitions?|exceptions?|conditions?|examples?) (?:near|around) (?:this|that|the selected) (?:topic|passage|match)$/,'$1');
   const back=/^(?:back to (?:the |my )?(?:topic|original passage)|return to (?:the )?match)$/.test(q);
   if(back&&nearby){
    const {anchor,column}=nearby;
    nearby=null;
    if(column==null)move();
    else{
     visible=anchor;
     result.replaceChildren(el('strong','','Document '+(column+1)+' · '+anchor.row.file),
      el('small','','Selected text · indexed characters '+(anchor.at+1)+'–'+(anchor.at+anchor.text.length)),el('p','',anchor.text));
    }
    return true;
   }
   const nav=/^(?:show (?:the )?)?(next|previous|first|last|this) (definition|exception|condition|example|clue)$/.exec(q);
   const lookupCue=/^(?:(?:show|find|give|list)(?: me)? |are there |what are |what is )?(?:any |an? |the |nearby )?(definition|exception|condition|example)s?(?: (?:in|from) (?:document|source) (one|two|1|2)| (?:of|for|about|to) (.+))?$/.exec(q);
   if(!nav&&!lookupCue)return false;
   if(nav){
    if(!nearby||(nav[2]!=='clue'&&nearby.kind!==nav[2])){message('Choose a nearby wording search first, for example “show exceptions”.');return true;}
    const i=nearby.i,at=({first:0,last:nearby.items.length-1,next:i+1,previous:i-1,this:i})[nav[1]];
    if(!nearby.items[at]){message('No more nearby matches in that direction. Say “this clue” to repeat the current one.');return true;}
    nearby.i=at;
   }else{
    const [,kind,side,topic]=lookupCue;
    nearby=null;
    if(topic&&!/^(?:it|this|that|this topic|that topic|this rule|that rule)$/.test(topic)&&lookup(topic)===false)return true;
    const column=side?(/^(?:one|1)$/.test(side)?0:1):null;
    const anchor=side?pair?.shown[column]:hits[position];
    if(!anchor){message(side?'Open the comparison and select a passage in that document first.':'Choose a matching topic passage first.');return true;}
    const items=[];
    for(const offset of [0,1,-1,2,-2]){
     const p=anchor.group[anchor.index+offset];
     if(!p)continue;
     const m=cues[kind].exec(p.text);
     if(m)items.push({p,offset,word:m[0]});
    }
    if(!items.length){message('No '+kind+' wording found within two passages of the selected text in this excerpt. Other passages may differ.');return true;}
    nearby={kind,anchor,items,i:0,column};
   }
   const {kind,anchor,items,i,column}=nearby;
   const {p,offset,word}=items[i];
   visible=p;
   const direction=offset?Math.abs(offset)+' '+(Math.abs(offset)===1?'passage':'passages')+(offset<0?' before':' after')+' the selected text':'Selected passage';
   const cite=x=>'indexed characters '+(x.at+1)+'–'+(x.at+x.text.length);
   const title=(column==null?'':'Document '+(column+1)+' · ')+p.row.file;
   result.replaceChildren(el('strong','',title),el('small','',kind+' wording '+(i+1)+' of '+items.length+' · '+direction+' · '+cite(p)),
    el('p','',p.text),el('small','','Matched “'+word+'”. Check the context before applying it.'));
   if(offset)result.append(el('small','','Selected text · '+cite(anchor)),el('p','',anchor.text));
   return true;
  }
  function message(s){visible=null;result.replaceChildren(el('p','',s));}
  function move(by=0,context=0,different=false){
   if(!valid())return;
   nearby=null;
   if(!hits.length){message('Search these excerpts for a topic first.');return;}
   let next=position+by;
   if(different){
    const source=hits[position].row.source;
    next=hits.findIndex((h,i)=>i>position&&h.row.source!==source);
    if(next<0)next=hits.findIndex(h=>h.row.source!==source);
   }
   if(!hits[next]){message(different?'No other source matched in the displayed excerpts.':'No more passages in that direction. Try “this passage”.');return;}
   position=next;
   const selected=hits[position],p=selected.group[selected.index+context];
   if(!p){message('That context lies outside this excerpt. Try “this passage”.');return;}
   const from=p.at+1,to=p.at+p.text.length;
   visible=p;
   const note=(context<0?'Before ':context>0?'After ':'')+'match '+(position+1)+' of '+hits.length+pageLabel(p)+' · indexed characters '+from+'–'+to;
   result.replaceChildren(el('strong','',p.row.file),el('small','',note),el('p','',p.text));
  }
  // One choice from each group must appear in the same passage. Extra
  // phrases are alternatives only when the reader explicitly requests them.
  function description(){
   const required=filters.groups.map(g=>g.length===1?g[0]:'('+g.join(' or ')+')').join(' + ');
   return 'Required • '+required+(filters.except.length?'. Excluding • '+filters.except.join(', '):'')+'.';
  }
  // Keep quoted phrases as individual requirements even when there are
  // several phrases or additional keywords. Never silently loosen a broken
  // quote into separate terms.
  function searchTerms(topic){
   if(!/["“”]/.test(topic))return [...new Set(words(topic).filter(w=>!ignore.has(w)))];
   const terms=new Set();
   let end=0;
   for(const part of topic.matchAll(/"([^"“”]*)"|“([^"“”]*)”|[^"“”]+/gu)){
    if(part.index!==end)return null;
    end+=part[0].length;
    const quoted=part[1]??part[2];
    if(quoted!==undefined){
     const term=words(quoted).join(' ');
     if(!term)return null;
     terms.add(term);
    }else for(const word of words(part[0]))if(!ignore.has(word))terms.add(word);
   }
   return end===topic.length?[...terms]:null;
  }
  function passageEvidence(p){
   const tokens=' '+p.terms.join(' ')+' ',has=t=>tokens.includes(' '+t+' ');
   const found=filters.groups.map(g=>g.filter(has));
   const missing=filters.groups.filter((_,i)=>!found[i].length);
   const excluded=filters.except.filter(has);
   return {p,found,missing,excluded};
  }
  // Exact offsets are based on the original passage, never on the joined
  // search tokens. If case conversion changes token boundaries, omit offsets.
  function showMatchedWords(p){
   const spans=[...p.text.matchAll(/[\p{L}\p{N}]+(?:\.[0-9]+)?/gu)];
   if(spans.length!==p.terms.length||spans.some((m,i)=>m[0].toLowerCase()!==p.terms[i])){
    message('I can’t align the search terms with the original characters. Say “this passage” for the whole citation.');return;
   }
   move();
   for(const phrase of passageEvidence(p).found.flat()){
    const parts=phrase.split(' '),at=[];
    for(let i=0;i<=spans.length-parts.length;i++)if(parts.every((w,j)=>w===p.terms[i+j]))at.push(i);
    if(!at.length)continue;
    const start=spans[at[0]].index,last=spans[at[0]+parts.length-1],end=last.index+last[0].length;
    result.append(el('small','','“'+p.text.slice(start,end)+'” · indexed characters '+(p.at+start+1)+'–'+(p.at+end)+
     (at.length>1?' · first of '+at.length+' occurrences':'')));
   }
  }
  // Compare filter choices against this reader's existing excerpts only.
  // A partial passage never becomes a hit until the reader changes a filter.
  function searchDiagnostics(q,raw){
   const coverage=/^(?:show|explain|compare)(?: me)? (?:the |my )?(?:search coverage|matches by (?:source|document)|source coverage)$/.test(q);
   const reason=/^(?:why (?:no matches|did nothing match|is nothing matching|didn'?t (?:that|this) match)|what (?:is|was) missing from (?:the |my )?search|which search terms (?:are missing|were found))$/.test(q);
   const missed=/^(?:show|list|explain)(?: me)? (?:the )?(?:near misses|partial matches|closest passages|partial match (\d{1,3})|near miss (\d{1,3}))$/.exec(q);
   const offsets=/^(?:show|locate|highlight)(?: me)? (?:the |my )?(?:matched words|matched phrases|search term locations|exact match locations)$/.test(q);
   const compare=/^compare (?:partial matches|near misses) (\d{1,3}) (?:and|with|to) (\d{1,3})$/.exec(q);
   const suggest=/^(?:suggest (?:search refinements|a broader search)|how (?:can|do) i (?:broaden|recover) (?:this|my|the) search|which (?:search )?requirement (?:blocks the most|should i relax)|show (?:the )?(?:search requirements|search blockers))$/.test(q);
   const phrase=/^(?:show|check|explain) (?:the )?(?:phrase coverage|phrase gaps|exact phrases)$/.test(q);
   const revision=/^(?:(what if (?:i|we)|preview) )?(drop|split|omit|remove) (?:search )?requirement (?:number )?(\d{1,3})$/.exec(q);
   const trial=/^(?:what if (?:i|we)|preview) (require|exclude|stop excluding) (.+)$/.exec(q);
   if(!coverage&&!reason&&!missed&&!offsets&&!compare&&!suggest&&!phrase&&!revision&&!trial)return false;
   if(!filters){message('Start a topic search in these excerpts first.');return true;}
   if(offsets){
    if(!hits[position])message('There is no complete match to locate. Say “show search coverage”.');
    else showMatchedWords(hits[position]);
    return true;
   }
   const seen=new Set(),sources=new Map(),partial=[],records=[];
   for(const p of passages){
    const id=JSON.stringify([p.row.source,p.at,p.text]);
    if(seen.has(id))continue;
    seen.add(id);
    const item=passageEvidence(p),key=p.row.source;
    records.push(item);
    if(!sources.has(key))sources.set(key,{name:p.row.file,full:0,excluded:0,partial:0,terms:new Set()});
    const s=sources.get(key);
    if(item.excluded.length){s.excluded++;continue;}
    item.found.forEach((list,i)=>{if(list.length)s.terms.add(i);});
    if(!item.missing.length)s.full++;
    else if(item.missing.length<filters.groups.length){s.partial++;partial.push(item);}
   }
   const label=g=>g.join(' or ');
   const lines=['Displayed excerpts only. '+description()];
   if(revision||trial){
    const groups=filters.groups.map(g=>g.slice()),except=filters.except.slice();
    const reject=msg=>{message(msg+' Search and pins unchanged.');return true;};
    if(revision){
     const index=Number(revision[3])-1,group=groups[index];
     if(!group)return reject('Choose a requirement from 1 to '+groups.length+'.');
     if(revision[2]==='split'){
      if(group.length!==1||!group[0].includes(' '))return reject('Choose one phrase without alternatives.');
      const parts=group[0].split(' ');
      if(new Set(parts).size!==parts.length)return reject('Splitting would lose the repeated word requirement. Try a different phrase.');
      if(parts.some(w=>except.includes(w)))return reject('A word in that phrase is excluded. Check the filters first.');
      const additions=parts.filter(w=>!groups.some(g=>g.length===1&&g[0]===w));
      groups.splice(index,1,...additions.map(w=>[w]));
     }else{
      if(groups.length===1)return reject('Keep at least one requirement. Search for different wording instead.');
      groups.splice(index,1);
     }
    }else{
     const term=words(trial[2]).join(' ');
     if(!term||term.split(' ').length>10)return reject('Use one word or a phrase of up to ten words.');
     if(trial[1]==='stop excluding'){
      if(!except.includes(term))return reject('That phrase is not excluded.');
      except.splice(except.indexOf(term),1);
     }else if(trial[1]==='exclude'){
      if(groups.some(g=>g.length===1&&g[0]===term))return reject('That is a required term.');
      if(!except.includes(term))except.push(term);
     }else{
      if(except.includes(term))return reject('That term is excluded.');
      if(!groups.some(g=>g.length===1&&g[0]===term))groups.push([term]);
     }
    }
    if(groups.flat().length+except.length>Math.max(32,original.groups.length+12))return reject('Clear some filters or start a new topic.');
    if(revision&&!revision[1]&&!/[?？]/.test(raw))return refine(q,{groups,except});
    const bySource=new Map(),added=[],lost=[];
    for(const item of records){
     const {p}=item,tokens=' '+p.terms.join(' ')+' ',has=t=>tokens.includes(' '+t+' ');
     const was=!item.missing.length&&!item.excluded.length,now=groups.every(g=>g.some(has))&&!except.some(has);
     if(now)bySource.set(p.row.source,(bySource.get(p.row.source)||0)+1);
     if(now&&!was)added.push(p);
     if(was&&!now)lost.push(p);
    }
    lines.push('Preview only • '+added.length+' gained, '+lost.length+' lost.');
    for(const [id,s] of sources)lines.push(s.name+' • '+s.full+' → '+(bySource.get(id)||0)+' complete.');
    if(added.length)lines.push('First possible addition • '+citePin(added[0])+'.');
    if(lost.length)lines.push('First possible loss • '+citePin(lost[0])+'.');
    if(revision)lines.push('To change this search, say “'+(revision[2]==='split'?'split':'drop')+' requirement '+revision[3]+'”.');
   }else if(suggest){
    const gains=filters.groups.map((g,i)=>({g,i,gain:partial.filter(item=>item.missing.length===1&&item.missing[0]===g).length}));
    for(const {g,i,gain} of gains)lines.push((i+1)+'. '+label(g)+' • '+gain+' additional complete '+(gain===1?'match':'matches')+' without this requirement.');
    const best=Math.max(...gains.map(x=>x.gain));
    if(best)lines.push('Most additional matches • requirement '+gains.filter(x=>x.gain===best).map(x=>x.i+1).join(' or ')+'. Try “preview drop requirement '+(gains.find(x=>x.gain===best).i+1)+'”.');
    else lines.push('No single requirement can be dropped to recover additional matches. Check exclusions or try different wording.');
    if(gains.some(({g})=>g.some(t=>t.includes(' '))))lines.push('Ask “show phrase gaps” to inspect word order.');
   }else if(phrase){
    let found=false;
    filters.groups.forEach((group,i)=>{
     for(const term of group.filter(t=>t.includes(' '))){
      found=true;
      const parts=term.split(' '),eligible=records.filter(r=>!r.excluded.length);
      const exact=eligible.filter(r=>r.found[i].includes(term)).length;
      const loose=eligible.filter(({p})=>{
       const remaining=p.terms.slice();
       return parts.every(w=>{const j=remaining.indexOf(w);if(j<0)return false;remaining.splice(j,1);return true;});
      }).length-exact;
      lines.push('Requirement '+(i+1)+' • “'+term+'” • '+exact+' consecutive, '+loose+' with the words apart or reordered.');
      if(loose&&group.length===1&&new Set(parts).size===parts.length)lines.push('Try “preview split requirement '+(i+1)+'”.');
     }
    });
    lines.push(found?'Counts cover eligible passages, independent of the other requirements.':'No multiword phrase in the current requirements.');
   }else if(compare){
    partial.sort((a,b)=>a.missing.length-b.missing.length);
    const a=partial[Number(compare[1])-1],b=partial[Number(compare[2])-1];
    if(!a||!b||a===b)lines.push('Choose two different partial match numbers. Say “show partial matches”.');
    else{
     lines.push(compare[1]+'. '+citePin(a.p),compare[2]+'. '+citePin(b.p));
     for(const [x,y,title] of [[true,true,'Both match'],[true,false,'Only '+compare[1]],[false,true,'Only '+compare[2]],[false,false,'Neither matches']]){
      const terms=filters.groups.filter((g,i)=>!!a.found[i].length===x&&!!b.found[i].length===y);
      lines.push(title+' • '+(terms.map(label).join(' + ')||'none')+'.');
     }
     lines.push('Two partial passages do not make one complete match.');
    }
   }else if(missed){
    partial.sort((a,b)=>a.missing.length-b.missing.length);
    const n=Number(missed[1]||missed[2]);
    if(!partial.length)lines.push('No partial matches after exclusions.');
    else if((missed[1]||missed[2])&&!(n>=1&&n<=partial.length))lines.push('Choose a partial match from 1 to '+partial.length+'.');
    else{
     lines.push('Partial matches • '+partial.length+'. These do not meet every requirement.');
     for(const [i,item] of (n?[partial[n-1]]:partial.slice(0,5)).entries()){
      lines.push((n||i+1)+'. '+citePin(item.p)+' · missing '+item.missing.map(label).join(' + ')+'.');
      if(n)lines.push('Matched • '+item.found.filter(g=>g.length).map(label).join(' + ')+'.',item.p.text);
     }
     if(!n)lines.push('Say “show partial match 1” to inspect its wording.');
    }
   }else{
    for(const s of sources.values()){
     const absent=filters.groups.filter((_,i)=>!s.terms.has(i));
     lines.push(s.name+' • '+s.full+' complete, '+s.partial+' partial, '+s.excluded+' excluded.');
     if(absent.length)lines.push('Missing from eligible passages • '+absent.map(label).join(' + ')+'.');
     else if(!s.full)lines.push('All requirements appear in this source, but in separate passages.');
    }
    if(partial.length)lines.push('Ask “show partial matches” to check incomplete evidence.');
    if(!hits.length)lines.push('Ask “show search blockers” to check possible refinements.');
    if(hits.length)lines.push('Ask “show matched words” for exact character locations.');
   }
   message(lines.join('\n')+'\nSearch and pins unchanged.');
   return true;
  }
  function searchLocal(anchor){
   nearby=null;showOpening=false;closePair();
   hits=[];position=0;
   if(!filters){message('Enter a topic or phrase from the excerpts.');return;}
   const seen=new Set();
   // A user-supplied synonym has equal standing in an exact phrase.
   const contiguous=terms=>{
    let at=new Set(terms.keys());
    for(const group of filters.groups){
     const next=new Set();
     for(const term of group){
      const parts=term.split(' ');
      for(const i of at)if(parts.every((part,k)=>terms[i+k]===part))next.add(i+parts.length);
     }
     if(!next.size)return false;
     at=next;
    }
    return true;
   };
   const exact=[],rest=[];
   for(const p of passages){
    const tokens=' '+p.terms.join(' ')+' ',contains=t=>tokens.includes(' '+t+' ');
    if(!filters.groups.every(g=>g.some(contains))||filters.except.some(contains))continue;
    const key=JSON.stringify([p.row.source,p.at,p.text]);
    if(!seen.has(key)){seen.add(key);(contiguous(p.terms)?exact:rest).push(p);}
   }
   hits=exact.concat(rest);
   if(!hits.length){message('No passage contains all those terms in the displayed excerpts. '+(history.length?'Try “undo refinement”.':'Try fewer words or search the Library again.')+' Ask “why no matches?” to inspect this search.');return;}
   position=Math.max(0,hits.indexOf(anchor));
   move();
  }
  function lookup(value){
   if(!valid())return false;
   const topic=libraryTopic(value),terms=searchTerms(topic);
   if(!terms){message('Use matching quotation marks around a nonempty phrase. The previous search is unchanged.');return false;}
   filters=original=terms.length?{groups:terms.map(w=>[w]),except:[]}:null;
   history=[];future=[];
   searchLocal();
  }
  function refine(q,prepared=null){
   const alias=/^(?:treat|use|count) (.+?) as (?:another word for |an? (?:alternative|synonym) for )?(.+)$/.exec(q);
   const extra=/^(also require|require|must include|exclude|without|leave out|stop excluding|remove filter for) (.+)$/.exec(q);
   const action=/^(undo|redo)(?: (?:the |last )?(?:search )?(?:refinement|filter))$/.exec(q);
   const reset=/^(?:reset (?:the )?filters|clear (?:the )?filters|back to (?:the )?original search)$/.test(q);
   const show=/^(?:show (?:the |my )?filters|what am i searching for|why did this match)$/.test(q);
   if(!prepared&&!alias&&!extra&&!action&&!reset&&!show)return false;
   const stop=s=>{message(s);return true;};
   if(!filters)return stop('Search for a topic first. Refinements apply to topic searches within the displayed excerpts.');
   const current={filters,anchor:hits[position],paired:!!pair,figures:pair?.figures,anchors:pair?.anchors.slice()};
   if(show){
    if(!current.anchor)return stop(description()+' No matches in these excerpts.');
    move();
    const text=' '+current.anchor.terms.join(' ')+' ';
    const found=filters.groups.map(g=>g.filter(t=>text.includes(' '+t+' ')).join(' or '));
    result.append(el('small','',description()+' Matched • '+found.join(' + ')+'.'));
    return true;
   }
   let next;
   if(action){
    const undo=action[1]==='undo',stack=undo?history:future;
    if(!stack.length)return stop('No refinement to '+action[1]+'. Say “this passage” to return to the selection.');
    next=stack.pop();(undo?future:history).push(current);
   }else{
    const groups=filters.groups.map(g=>g.slice()),except=filters.except.slice();
    if(!reset&&!prepared){
     const term=words(alias?alias[1]:extra[2]).join(' ');
     if(!term||term.split(' ').length>10)return stop('Use one word or a short phrase of up to ten words.');
     if(alias){
      const target=words(alias[2]).join(' '),group=groups.find(g=>g.includes(target));
      if(!group)return stop('Choose an existing required term. '+description());
      if(groups.some(g=>g.includes(term))||except.includes(term))return stop('That wording is already in your filters. '+description());
      group.push(term);
     }else if(extra[1]==='stop excluding'||extra[1]==='remove filter for'){
      if(!except.includes(term))return stop('That phrase is not excluded. '+description());
      except.splice(except.indexOf(term),1);
     }else if(['exclude','without','leave out'].includes(extra[1])){
      if(groups.some(g=>g.length===1&&g[0]===term))return stop('That would exclude a required term. Add an alternative first.');
      if(!except.includes(term))except.push(term);
     }else{
      if(except.includes(term))return stop('That phrase is excluded. Say “stop excluding '+term+'” first.');
      if(!groups.some(g=>g.length===1&&g[0]===term))groups.push([term]);
     }
    }
    const updated=prepared||(reset?original:{groups,except});
    if(JSON.stringify(updated)===JSON.stringify(filters))return stop('The filters are unchanged. '+description());
    if(!reset&&groups.flat().length+except.length>Math.max(32,original.groups.length+12))return stop('Clear some filters or start a new topic.');
    const revertExclusion=extra&&['stop excluding','remove filter for'].includes(extra[1])&&
      JSON.stringify(history.at(-1)?.filters)===JSON.stringify(updated);
    next={...(revertExclusion?history.at(-1):current),filters:updated};
    history.push(current);if(history.length>12)history.shift();future=[];
   }
   filters=next.filters;searchLocal(next.anchor);
   result.append(el('small','',description()));
   if(next.paired)openPair(next.figures,next.anchors);
   return true;
  }
  function pinFigures(){
   const groups=new Map(),missing=[];
   for(const pin of pinned){
    const values=citedFigures(pin.p);
    if(!values.length)missing.push(pin.id);
    values.forEach((v,index)=>{
     const key=v.unit+'|'+v.basis;
     if(!groups.has(key))groups.set(key,{id:groups.size+1,unit:v.unit,basis:v.basis,items:[]});
     groups.get(key).items.push({pin,v,n:index+1});
    });
   }
   const all=[...groups.values()];
   for(const g of all){
    const keys=new Set(),values=new Set(),sources=new Set(),ids=new Set();
    for(const {pin,v} of g.items){
     sources.add(pin.p.row.source);ids.add(pin.id);
     keys.add(JSON.stringify([pin.p.row.source,v.from,v.to]));
     values.add(v.value);
    }
    g.unique=keys.size;g.sources=sources.size;g.different=values.size>1;g.count=ids.size;
    g.otherBasis=all.filter(x=>x!==g&&x.unit===g.unit).map(x=>x.id);
   }
   return {all,missing};
  }
  function startFigureReview(filter){
   const {all,missing}=pinFigures();
   const groups=all.filter(g=>filter==='different'?g.different&&g.count>1:filter==='repeated'?g.unique>1&&!g.different:
    filter==='unqualified'?!g.basis:filter==='periods'?g.otherBasis.length:filter==='sources'?g.sources>1:true);
   if(!groups.length){
    pinNotice(all.length?'No figure groups match that filter. The previous selection is unchanged.':'No recognized figures with units in the pinned passages.');
    return;
   }
   figureReview={all,missing,groups,filter,index:0};
   showFigureGroup(0);
  }
  function showFigureGroup(index){
   const review=figureReview,g=review?.groups[index];
   if(!g){pinNotice(review?'No group there in this view. Try “current figure group”.':'Say “review pinned figures” first.');return;}
   review.index=index;
   const add=pinPage('Figure group '+g.id+' · '+g.unit+(g.basis?' per '+g.basis:' · no recognized basis')+' · '+(index+1)+' of '+review.groups.length+' in '+review.filter+' view');
   if(index)add('Previous group',()=>showFigureGroup(index-1));
   if(index+1<review.groups.length)add('Next group',()=>showFigureGroup(index+1));
   add('All groups',()=>startFigureReview('all'));
   add('Different values',()=>startFigureReview('different'));
   add('Rank figures',()=>rankGroup('rank'));
   add('Compare extremes',()=>rankGroup('range'));
   const note=g.different?'Different numeric values.':g.unique>1?'Repeated numeric value.':'One distinct citation.';
   pinView.append(el('p','',note+' '+g.unique+' distinct citation'+(g.unique===1?'':'s')+' across '+g.count+' pin'+(g.count===1?'':'s')+' and '+g.sources+' source'+(g.sources===1?'':'s')+'.'),
    el('small','','The same unit and timing can describe different rules. Check the wording in each source.'));
   if(g.otherBasis.length)pinView.append(el('small','','Same unit with a different or missing basis in groups '+g.otherBasis.join(', ')+'. Kept separate.'));
   const shown=new Set();
   for(const {pin,v,n} of g.items){
    pinView.append(el('small','','Pin '+pin.id+' · figure '+n+' · '+v.raw+' · '+pin.p.row.file+' · indexed characters '+v.from+'–'+v.to));
    if(!shown.has(pin)){
     shown.add(pin);pinView.append(el('p','',pin.p.text));
     add('Open pin '+pin.id,()=>showPin(pin));
    }
   }
   if(review.missing.length)pinView.append(el('small','','No recognized figure with a unit in pins '+review.missing.join(', ')+'.'));
   const [a,b]=g.items;
   if(b){
    add('Compare first two',()=>comparePinFigures(a.pin,a.n,b.pin,b.n));
    pinView.append(el('small','','Try “compare pin '+a.pin.id+' figure '+a.n+' with pin '+b.pin.id+' figure '+b.n+'”.'));
   }else pinView.append(el('small','','Try “show figures across sources”.'));
  }
  function rankGroup(mode,literal){
   const review=figureReview,g=review?.groups[review.index];
   if(!g){pinNotice('Say “review pinned figures” and choose a figure group first.');return;}
   let threshold;
   if(literal){
    const f=citedFigures({text:literal,at:0})[0];
    if(!f||f.raw!==literal){pinNotice('Give one complete value including its unit and any basis, as shown in the group.');return;}
    if(f.unit!==g.unit||f.basis!==g.basis){pinNotice('That unit or basis differs from this group. No conversion was made. Try “current figure group”.');return;}
    threshold=f;
   }
   const seen=new Set(),items=[];
   for(const item of g.items){
    const key=JSON.stringify([item.pin.p.row.source,item.v.from,item.v.to]);
    if(!seen.has(key)){seen.add(key);items.push(item);}
   }
   const scale=figureScale([...items.map(x=>x.v),...(threshold?[threshold]:[])]);
   if(!scale){pinNotice('Exact comparison is unavailable. Say “current figure group” to inspect the raw figures.');return;}
   const values=scale.values,ref=threshold?values.pop():null;
   const sorted=items.map((item,i)=>({...item,value:values[i]})).sort((a,b)=>a.value===b.value?0:a.value>b.value?1:-1);
   const first=sorted[0],last=sorted.at(-1);
   const ranks=new Map([...new Set(sorted.map(x=>x.value))].map((v,i)=>[v,i+1]));
   let selected=sorted,summary;
   if(threshold){
    const distance=x=>x.value>ref?x.value-ref:ref-x.value;
    const closest=sorted.reduce((a,b)=>distance(a)<distance(b)?a:b);
    selected=sorted.filter(x=>({
     'above':x.value>ref,'below':x.value<ref,'at least':x.value>=ref,'at most':x.value<=ref,
     'equal to':x.value===ref,'closest to':distance(x)===distance(closest)
    })[mode]);
    summary=selected.length+' of '+sorted.length+' distinct citations '+mode+' '+literal+'.';
   }else if(mode==='rank')summary=ranks.size+' distinct values, lowest first. Ties share a rank.';
   else{
    selected=sorted.filter(x=>mode!=='highest'&&x.value===first.value||mode!=='lowest'&&x.value===last.value);
    summary=mode==='range'?sorted.length<2?'Only one distinct citation.':'Spread between extremes · '+scale.gap(last.value,first.value)+'.':
     (mode==='highest'?'Highest':'Lowest')+' value · '+selected[0].v.raw+' across '+selected.length+' citation'+(selected.length===1?'':'s')+'.';
   }
   const add=pinPage('Figure group '+g.id+' · '+g.unit+(g.basis?' per '+g.basis:' · no recognized basis'));
   add('Return to group',()=>showFigureGroup(review.index));
   pinView.append(el('strong','',summary),el('small','','Numeric comparison only. Check whether the passages describe the same rule.'));
   const opened=new Set();
   for(const x of selected){
    const {pin,n,v,value}=x;
    const delta=threshold?value===ref?' · exact match':' · '+scale.gap(value,ref)+(value>ref?' above':' below'):'';
    pinView.append(el('strong','','Rank '+ranks.get(value)+' · Pin '+pin.id+' · figure '+n+' · '+v.raw+delta),
     el('small','',pin.p.row.file+' · indexed characters '+v.from+'–'+v.to));
    if(!opened.has(pin)){
     opened.add(pin);pinView.append(el('p','',pin.p.text));
     const clues=Object.entries(cues).filter(([,re])=>re.test(pin.p.text)).map(([k])=>k);
     if(clues.length)pinView.append(el('small','','Check wording · '+clues.join(', ')));
     add('Open pin '+pin.id,()=>showPin(pin));
    }
   }
   if(items.length!==g.items.length)pinView.append(el('small','','Overlapping pins were counted once per citation.'));
  }
  function locatePinFigure(pin,n){
   if(!pin||!citedFigures(pin.p)[n-1]){pinNotice('Choose a figure listed on an available pin.');return;}
   const review=pinFigures();
   const index=review.all.findIndex(g=>g.items.some(x=>x.pin===pin&&x.n===n));
   if(index<0)return;
   figureReview={...review,groups:review.all,filter:'all',index};
   showFigureGroup(index);
   const v=citedFigures(pin.p)[n-1];
   pinView.prepend(el('strong','','Selected pin '+pin.id+' figure '+n+' · '+v.raw));
  }
  function comparePinFigures(a,i,b,j){
   const left=citedFigures(a?.p)[i-1],right=citedFigures(b?.p)[j-1];
   if(!left||!right||a===b&&i===j){pinNotice('Choose two distinct, available pin and figure numbers. Try “review pinned figures”.');return;}
   const add=pinPage('Pin '+a.id+' figure '+i+' compared with pin '+b.id+' figure '+j);
   for(const [pin,v] of [[a,left],[b,right]]){
    pinView.append(el('strong','',v.raw+' · '+pin.p.row.file+' · indexed characters '+v.from+'–'+v.to),el('p','',pin.p.text));
   }
   const same=a.p.row.source===b.p.row.source;
   pinView.append(el('p','',figureNote(left,right)),el('small','',same&&left.from===right.from&&left.to===right.to?
    'Both pins point to the same citation.':same?'Both figures come from the same source.':'Different sources. Check which rule each value describes.'));
   add('Open pin '+a.id,()=>showPin(a));
   if(a!==b)add('Open pin '+b.id,()=>showPin(b));
   if(figureReview)add('Return to group',()=>showFigureGroup(figureReview.index));
  }
  function comparePins(a,b){
   if(!a||!b||a===b){pinNotice('Choose two different pin numbers from “list pins”.');return;}
   pinPage('Pin '+a.id+' compared with pin '+b.id);
   const figures=[];
   for(const {id,p} of [a,b]){
    pinView.append(el('strong','','Pin '+id+' · '+citePin(p)),el('p','',p.text));
    const tags=Object.entries(cues).filter(([,re])=>re.test(p.text)).map(([kind,re])=>kind+' “'+re.exec(p.text)[0]+'”');
    if(tags.length)pinView.append(el('small','','Wording · '+tags.join(', ')));
    const values=citedFigures(p);figures.push(values);
    values.forEach((v,i)=>pinView.append(el('small','','Figure '+(i+1)+' · '+v.raw+' · indexed characters '+v.from+'–'+v.to)));
   }
   const same=a.p.row.source===b.p.row.source;
   pinView.append(el('small','',same?'Both passages are from one source.':'Two sources. Shared wording does not establish agreement.'));
   if(figures.every(v=>v.length===1))pinView.append(el('p','',figureNote(figures[0][0],figures[1][0])));
   else if(figures.some(v=>v.length))pinView.append(el('p','','No automatic comparison. Each passage needs exactly one recognized figure with a unit.'));
   const shared=[...new Set(a.p.terms.filter(t=>!ignore.has(t)&&b.p.terms.includes(t)))];
   if(shared.length)pinView.append(el('small','','Shared terms · '+shared.slice(0,16).join(', ')));
  }
  function checkPins(phrase){
   if(!pinned.length){listPins();return;}
   const literal=phrase.replace(/^[“"]|[”"]$/g,'').trim();
   if(!words(literal).length){pinNotice('Give a phrase to check in the pinned passages.');return;}
   const escaped=literal.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&').replace(/\s+/g,'\\s+');
   const pattern=new RegExp('(?=('+escaped+'))','giu');
   const found=[];
   for(const {id,p} of pinned){
    for(const m of p.text.matchAll(pattern)){
     const before=p.text.slice(0,m.index),after=p.text.slice(m.index+m[1].length);
     if(/[\p{L}\p{N}]$/u.test(before)||/^[\p{L}\p{N}]/u.test(after))continue;
     if(/^\d/.test(literal)&&/(\d[.,]|[+\-−])$/.test(before)||/\d$/.test(literal)&&/^[.,]\d/.test(after))continue;
     found.push({id,p,m});break;
    }
   }
   pinPage(found.length+' of '+pinned.length+' pins contain “'+literal+'”');
   pinView.append(el('small','','Wording only, ignoring case and spacing. A quote can be negated or qualified.'));
   for(const {id,p,m} of found){
    const start=p.at+m.index;
    pinView.append(el('strong','','Pin '+id+' · '+p.row.file+' · indexed characters '+(start+1)+'–'+(start+m[1].length)),el('p','',p.text));
    const warning=/\b(?:not|never|no|except|unless|only|without|instead|however|excluding)\b/i.exec(p.text);
    if(warning)pinView.append(el('small','','Check “'+warning[0]+'” in this passage before relying on the wording.'));
   }
   const missed=pinned.filter(x=>!found.some(f=>f.id===x.id));
   if(missed.length)pinView.append(el('small','','No exact wording in pins '+missed.map(x=>x.id).join(', ')+'. This check covers pinned passages only.'));
  }
  // A wording contrast is a reason to inspect the originals. It cannot decide
  // which document governs or whether a neighbouring exception applies.
  function ruleEvidence(pin){
   const {p}=pin;
   const wording=[
    ['optional',/\b(?:need not|not (?:required|mandatory)|(?<!not )optional|(?:does not|do not|don['’]t|doesn['’]t) (?:need|have) to)\b/i],
    ['restriction',/\b(?:must not|mustn['’]t|shall not|may not|(?:do not|don['’]t)(?! apply\b)|cannot|can['’]t|never|forbidden|prohibited|not (?:allowed|permitted))\b/i],
    ['requirement',/\b(?:must|shall|required|mandatory|have to|has to|need to|needs to|not optional)\b/i],
    ['permission',/\b(?:may|allowed|permitted|can)\b/i]
   ];
   const [kind,pattern]=wording.find(([,re])=>re.test(p.text))||[];
   const weak=new Set(words('you your an it that may must shall may not never do cannot can have has use allowed permitted forbidden prohibited required mandatory need optional except unless if when after before only per day week month trade session daily weekly monthly percent basis points bps rule should with as on at by from or be'));
   const terms=new Set(p.terms.filter(t=>t.length>1&&!ignore.has(t)&&!weak.has(t)&&/\p{L}/u.test(t)));
   const context=[];
   for(const offset of [0,-1,1]){
    const item=p.group[p.index+offset];
    if(!item)continue;
    if(cues.exception.test(item.text))context.push({item,offset,tag:'exception'});
    if(/\b(?:only if|if|when|whenever|until|provided that|as long as|only after|only before|during|without|subject to|in case of)\b/i.test(item.text))
     context.push({item,offset,tag:'condition'});
    if(cues.example.test(item.text))context.push({item,offset,tag:'example'});
   }
   return {pin,kind,signal:pattern?.exec(p.text)[0],terms,context,figures:citedFigures(p),scope:scopeClues(p)};
  }
  // Scope hints stay attached to their own quoted sentence. No propagation
  // from a neighbouring clause or from a different excerpt of the same file.
  function scopeClues(p){
   const categories=[
    ['session',/\b(?:london|tokyo|asian?|new york|european?|us) (?:session|open|close|hours)\b/gi],
    ['account',/\b(?:demo|live|funded|evaluation|personal|practice|challenge|simulated) accounts?\b/gi],
    ['direction',/\b(?:long|short|buy|sell) (?:positions?|entries|entry|trades?|setups?|orders?)\b/gi],
    ['period',/\b(?:per (?:trade|day|session|week|month|position|year)|daily|weekly|monthly|yearly|annually)\b/gi],
    ['interval',/\b(?:[mhdw](?:1|5|15|30|4)|(?:1|4|5|15|30)[ -]?(?:m|h|d|w|minutes?|hours?|days?|weeks?))\b/gi]
   ];
   const found=[];
   for(const [label,re] of categories)for(const match of p.text.matchAll(re)){
    const from=p.at+match.index+1;
    found.push({label,raw:match[0],from,to:from+match[0].length-1});
   }
   return found;
  }
  function scopeValue({label,raw}){
   const value=raw.toLowerCase();
   if(label==='account')return value.replace(/accounts$/,'account');
   if(label==='direction')return value.replace(/entries$/,'entry').replace(/s$/,'');
   if(label==='period')return ({daily:'per day',weekly:'per week',monthly:'per month',annually:'per year',yearly:'per year'})[value]||value;
   if(label==='interval')return value.replace(/^([mhdw])(\d+)$/,'$2$1').replace(/[ -]?(minutes?|hours?|days?|weeks?)$/,(_,unit)=>unit[0]);
   return value;
  }
  function requestedScope(text){
   const clues=scopeClues({text,at:0}).sort((a,b)=>a.from-b.from);
   if(!clues.length||new Set(clues.map(c=>c.label)).size!==clues.length)return null;
   let start=0;
   for(const c of clues){
    const link=text.slice(start,c.from-1).trim();
    const connector=start?link.replace(/^(?:, ?(?:and )?|and(?: |$))/,'') : link;
    if(connector&&!/^(?:(?:in|on|with|during|for|at)(?: (?:a|an|the|my))?|a|an|the|my)$/.test(connector))return null;
    start=c.to;
   }
   return text.slice(start).trim()?null:new Map(clues.map(c=>[c.label,c]));
  }
  function assessScope(pin){
   const entry=ruleEvidence(pin),matched=[],missing=[],different=[],mixed=[];
   for(const [label,want] of scopeSearch){
    const clues=entry.scope.filter(c=>c.label===label);
    const hit=clues.find(c=>scopeValue(c)===scopeValue(want));
    if(!clues.length)missing.push(want.raw);
    else if(!hit)different.push(clues[0]);
    else{
     matched.push(hit);
     if(clues.some(c=>scopeValue(c)!==scopeValue(want)))mixed.push(label);
    }
   }
   const caution=entry.context.filter(c=>!c.offset).map(c=>c.tag);
   if(/\b(?:not|no|never|cannot|excluding|instead of|without|rather than)\b|n['’]t\b/i.test(pin.p.text))caution.push('negative wording');
   const exceptions=entry.context.filter(c=>c.offset&&c.tag==='exception');
   if(exceptions.length)caution.push('nearby exception');
   const extra=[...new Set(entry.scope.filter(c=>!scopeSearch.has(c.label)).map(c=>c.raw))];
   if(extra.length)caution.push('additional wording · '+extra.join(', '));
   const status=different.length?'different':missing.length||mixed.length||caution.length?'uncertain':'explicit';
   return {pin,status,matched,missing,different,mixed,caution,exceptions};
  }
  function showScopedPins(filter='all',id=null){
   if(!scopeSearch){pinNotice('Start with “which pins apply to live accounts?” in this review.');return;}
   const order=['explicit','uncertain','different'];
   const rows=pinned.map(assessScope).sort((a,b)=>order.indexOf(a.status)-order.indexOf(b.status));
   const add=pinPage('Pinned scope · '+[...scopeSearch.values()].map(c=>c.raw).join(' + '));
   const note=s=>pinView.append(el('small','',s));
   const labels={explicit:'Explicit wording',uncertain:'Needs review',different:'Different wording'};
   note(order.map(key=>labels[key]+' · '+rows.filter(r=>r.status===key).length).join(' / '));
   note('Only pinned text was checked. Matching words do not establish applicability, permission or precedence.');
   const shown=rows.filter(r=>(filter==='all'||r.status===filter)&&(id===null||id===r.pin.id));
   if(!shown.length)note(id===null?'No pins in that group.':'That pin is unavailable.');
   for(const {pin,status,matched,missing,different,mixed,caution,exceptions} of shown){
    pinView.append(el('strong','',labels[status]+' · Pin '+pin.id+' · '+citePin(pin.p)),el('p','',pin.p.text));
    for(const clue of [...matched,...different])note((matched.includes(clue)?'Found ':'Other ')+clue.label+' · “'+clue.raw+'” · indexed characters '+clue.from+'–'+clue.to);
    if(missing.length)note('Unstated here · '+missing.join(', '));
    if(mixed.length)note('Multiple values for · '+mixed.join(', '));
    if(caution.length)note('Verify · '+caution.join(', '));
    for(const {offset,item} of exceptions){
     note((offset<0?'Before':'After')+' pin '+pin.id+' · nearby wording only · '+citePin(item));
     pinView.append(el('p','',item.text));
    }
    add('Open pin '+pin.id,()=>showPin(pin));
   }
   for(const group of order)add(labels[group],()=>showScopedPins(group));
   add('All scope results',()=>showScopedPins());
   note('Try “why is pin 1 uncertain?”, “what about demo accounts instead?” or “drop the session filter”.');
  }
  function scopeTurn(q){
   const start=/^(?:which (?:of my )?(?:pins|pinned rules|pinned passages) (?:apply to|match|cover)|(?:show|find) (?:my )?(?:pins|pinned rules|pinned passages) (?:for|matching)) (.+)$/.exec(q);
   const change=scopeSearch&&/^(?:what about|how about|also require|change the scope to) (.+?)(?: instead)?$/.exec(q);
   if(start||change){
    if(!pinned.length){pinNotice('Pin a passage first. Scope matching uses only the current pins.');return true;}
    const next=requestedScope((start||change)[1]);
    if(!next){
     if(change&&!scopeClues({text:change[1],at:0}).length)return false;
     pinNotice('Give one value per category, such as live accounts, London session, long entries, per day or H1. No scope changed.');
     return true;
    }
    if(change&&q.startsWith('also require ')&&[...next.keys()].some(k=>scopeSearch.has(k))){
     pinNotice('That category already has a filter. Say “what about demo accounts instead?” to replace the account.');return true;
    }
    scopeSearch=start||q.startsWith('change the scope to ')?next:new Map([...scopeSearch,...next]);
    showScopedPins();return true;
   }
   const group=/^show (?:only )?(explicit|uncertain|different|all) (?:scope )?(?:matches|pins|results)$/.exec(q);
   q=q.replace(/^(why (?:is|was) pin|explain (?:the )?scope (?:match )?for pin) (one|two|three|four|five|six|seven|eight|nine|ten)\b/,
    (_,prefix,n)=>prefix+' '+'zero one two three four five six seven eight nine ten'.split(' ').indexOf(n));
   const why=/^(?:why (?:is|was) pin (\d+) (?:uncertain|different|a match)|explain (?:the )?scope (?:match )?for pin (\d+))$/.exec(q);
   const drop=/^(?:drop|remove) (?:the )?(session|account|direction|period|interval) filter$/.exec(q);
   if(group&&group[1]==='all'&&!q.includes('scope'))return false;
   if(group)showScopedPins(group[1]);
   else if(why)showScopedPins('all',Number(why[1]||why[2]));
   else if(drop&&scopeSearch){
    if(!scopeSearch.has(drop[1]))pinNotice('No such filter in this scope.');
    else if(scopeSearch.size===1){scopeSearch=null;listPins();}
    else{scopeSearch.delete(drop[1]);showScopedPins();}
   }else if(q==='back to scope results')showScopedPins();
   else return false;
   return true;
  }
  function scopeNotes(a,b,differencesOnly=false){
   const notes=[];
   for(const label of new Set([...a.scope,...b.scope].map(v=>v.label))){
    const values=entry=>[...new Set(entry.scope.filter(v=>v.label===label).map(scopeValue))];
    const left=values(a),right=values(b);
    if(!left.length||!right.length)notes.push('Only the '+(left.length?'first':'second')+' passage has explicit '+label+' wording. Check the other passage before assuming it applies.');
    else if(left.length!==right.length||left.some(v=>!right.includes(v)))notes.push('Different '+label+' wording · '+left.join(', ')+' versus '+right.join(', ')+'. Verify whether the rules cover the same situation.');
   }
   const exceptions=[a,b].filter(x=>x.context.some(c=>!c.offset&&c.tag==='exception')).length;
   if(exceptions===1)notes.push('Only one selected passage contains exception wording. Check it before treating the rules as contradictory.');
   if(differencesOnly)return notes;
   if(exceptions===2)notes.push('Both passages contain exception wording. Check whether the exceptions cover the same circumstances.');
   if([a,b].some(x=>x.context.some(c=>!c.offset&&c.tag==='example')))notes.push('An example may illustrate a rule without imposing a requirement.');
   return notes;
  }
  function compareEvidence(a,b){
   const shared=[...a.terms].filter(t=>b.terms.has(t));
   const kinds=[a.kind,b.kind];
   const contrast=kinds.includes('restriction')&&(kinds.includes('requirement')||kinds.includes('permission'))||
    kinds.includes('requirement')&&kinds.includes('optional');
   const simple=a.figures.length===1&&b.figures.length===1;
   const l=a.figures[0],r=b.figures[0];
   const numeric=simple&&l.unit===r.unit&&l.basis===r.basis&&l.value!==r.value;
   return {a,b,shared,contrast,numeric,simple};
  }
  function explainPassages(target,left,right){
   target.replaceChildren();
   if(!left||!right||left===right){
    target.append(el('p','','Two different passages are needed. Try another match or a broader search.'));
    return;
   }
   const {a,b,shared,contrast,simple}=compareEvidence(ruleEvidence({p:left}),ruleEvidence({p:right}));
   const same=left.row.source===right.row.source;
   target.append(el('strong','',same?'Two passages from one document':'Passages from two documents'));
   for(const [i,entry] of [a,b].entries()){
    const p=entry.pin.p;
    target.append(el('strong','','Passage '+(i+1)+' · '+citePin(p)),el('p','',p.text));
    if(entry.kind)target.append(el('small','','Possible '+entry.kind+' wording · “'+entry.signal+'”'));
    const quoted=new Set();
    for(const {item,offset,tag} of entry.context){
     if(!offset)target.append(el('small','','Contains '+tag+' wording.'));
     else{
      target.append(el('small','',(offset<0?'Before':'After')+' · nearby '+tag+' wording · '+citePin(item)));
      if(!quoted.has(item))target.append(el('p','',item.text));
      quoted.add(item);
     }
    }
   }
   for(const note of scopeNotes(a,b))target.append(el('small','',note));
   if(shared.length){
    target.append(el('small','','Shared topic words · '+shared.slice(0,12).join(', ')));
    if(contrast)target.append(el('p','','Possible tension between '+a.kind+' and '+b.kind+' wording. Check who and what each rule covers.'));
    if(simple)target.append(el('p','',figureNote(a.figures[0],b.figures[0])));
    else if(a.figures.length||b.figures.length)target.append(el('small','','A numeric comparison needs one figure with an explicit unit in each passage.'));
   }else target.append(el('p','','No shared topic words identified. Check that these passages concern the same subject.'));
   target.append(el('small','','Wording alone cannot establish agreement or precedence. Nearby conditions may apply to a different rule.'));
  }
  function passageTurn(q){
   if(documents&&/^(?:explain (?:the |these )?differences?|what(?: is| are|['’]s) (?:the )?differences?|how do (?:they|these (?:passages|documents)) differ|how are they different|do they (?:agree|conflict))$/.test(q)){
    if(!pair)openPair();
    pair.explain();return true;
   }
   const numbered=/^compare (?:matches|passages) ([1-9]\d{0,3}) (?:and|with|against|to|vs) ([1-9]\d{0,3})$/.exec(q);
   const relative=/^compare (?:this|it|this (?:match|passage)) (?:with|to|against) (?:the )?(next|previous|other (?:source|document))(?: match| passage| one)?$/.exec(q);
   if(!numbered&&!relative)return false;
   const left=numbered?hits[+numbered[1]-1]:visible||hits[position];
   const right=numbered?hits[+numbered[2]-1]:relative[1].startsWith('other')?
    hits.find(p=>p.row.source!==left?.row.source):hits[position+(relative[1]==='next'?1:-1)];
   closePair();nearby=null;visible=null;
   explainPassages(result,left,right);
   result.append(el('small','','Using the topic match list. Say “this passage” to return to the selected match.'));
   return true;
  }
  function reviewRules(pins,topic='',specific=false,mode='summary',sources='all'){
   ruleReview=null;
   if(pins.length<2||pins.some(x=>!x)||pins[0]===pins[1]){pinNotice('Choose two different available pins to compare.');return;}
   const terms=words(topic);
   const entries=pins.map(ruleEvidence).filter(x=>terms.every(t=>x.pin.p.terms.includes(t)));
   const pairs=[];
   for(const [i,a] of entries.entries())for(const b of entries.slice(i+1)){
    const same=a.pin.p.row.source===b.pin.p.row.source;
    if(sources==='same'&&!same||sources==='different'&&same)continue;
    const evidence=compareEvidence(a,b);
    if(!specific&&(!evidence.shared.length||(mode==='scope'?!scopeNotes(a,b,true).length:!evidence.contrast&&!evidence.numeric)))continue;
    pairs.push(evidence);
   }
   if(!pairs.length){
    pinNotice((mode==='scope'?'No scope or exception differences':'No clear wording or single-figure contrast')+' found across '+entries.length+' matching pins'+
     (sources==='all'?'':sources==='same'?' within the same source':' across different sources')+'. This does not establish agreement. Try “check pins 1 and 2 for conflicts” to inspect a specific pair.');
    return;
   }
   ruleReview={pairs,index:0,mode,sources};
   showRulePair(0,mode);
  }
  function showRulePair(index,mode=ruleReview?.mode||'summary',focus=null){
   const pair=ruleReview?.pairs[index];
   if(!pair){pinNotice(ruleReview?'No further pair. Say “current conflict” to return.':'Say “check pinned rules for conflicts” first.');return;}
   ruleReview.index=index;
   const {a,b,shared,contrast,numeric,simple}=pair;
   const add=pinPage('Rule comparison '+(index+1)+' of '+ruleReview.pairs.length+' · pins '+a.pin.id+' and '+b.pin.id);
   const line=s=>pinView.append(el('small','',s));
   if(focus!==null&&![a,b].some(x=>x.pin.id===focus)){pinNotice('Choose pin '+a.pin.id+' or '+b.pin.id+' from this comparison.');return;}
   if(ruleReview.sources!=='all')line(ruleReview.sources==='same'?'Within each source only.':'Across different sources only.');
   if(focus===null){
    line((a.pin.p.row.source===b.pin.p.row.source?'Same source. ':'Different sources. ')+(shared.length?'Shared wording · '+shared.slice(0,12).join(', '):'No distinctive shared terms. Check whether these describe the same subject.'));
    if(contrast)line('Possible tension between '+a.kind+' and '+b.kind+'. Check who and what each clause covers.');
    if(numeric)line('Different figures with matching units and basis labels. Check whether they measure the same thing.');
    if(!contrast&&!numeric)line('No automatic conflict flag. Agreement remains unverified.');
    if(simple)line(figureNote(a.figures[0],b.figures[0]));
    else if(a.figures.length>1||b.figures.length>1)line('Multiple figures. Use “review pinned figures” to select comparable values.');
    for(const note of scopeNotes(a,b))line(note);
   }else line('Showing only pin '+focus+'. Say “current conflict” to compare both again.');
   for(const x of [a,b]){
    const {id,p}=x.pin;
    if(focus!==null&&focus!==id)continue;
    pinView.append(el('strong','','Pin '+id+' · '+citePin(p)),el('p','',p.text));
    if(x.kind)line('Wording cue · '+x.kind+' “'+x.signal+'”.');
    if(mode==='scope'){
     for(const clue of x.scope.slice(0,12))line(clue.label+' · “'+clue.raw+'” · indexed characters '+clue.from+'–'+clue.to);
     if(!x.scope.length)line('No explicit session, account, direction, period or interval detected in this passage.');
    }
    const context=x.context.filter(c=>mode==='summary'||mode==='context'||mode==='scope'||c.tag===mode);
    if(!context.length&&mode!=='summary'&&mode!=='scope')line('No matching qualifier located within this passage and its immediate neighbours.');
    const quoted=new Set();
    for(const {offset,tag,item} of context){
     line((offset<0?'Before':offset>0?'After':'In')+' pin '+id+' · '+tag+' wording · '+citePin(item));
     if(offset&&mode!=='summary'&&!quoted.has(item)){
      quoted.add(item);
      pinView.append(el('p','',item.text));
      add('Pin '+tag+' '+(offset<0?'before ':'after ')+id,()=>pinPassage(item));
     }
    }
    add('Open pin '+id,()=>showPin(x.pin));
   }
   line('Nearby clauses may concern a different rule. Confirm applicability, effective dates and document authority before choosing between them.');
   if(mode==='priority')line('These excerpts alone cannot establish which rule takes precedence. Check the controlling version and any explicit override.');
   add('Check context',()=>showRulePair(index,'context'));
   add('Compare scope',()=>showRulePair(index,'scope'));
   add('Check exceptions',()=>showRulePair(index,'exception'));
   if(index>0)add('Previous pair',()=>showRulePair(index-1));
   if(index+1<ruleReview.pairs.length)add('Next pair',()=>showRulePair(index+1));
  }
  // Keep excerpts separate even where the same wording appears in several files.
  function checklistEvidence(q){
   const request=/^(?:show|explain|find) (?:the )?(related pins|other passages|other documents|evidence|exceptions|conditions|figures|examples|scope) for (?:pin )?check #?([1-9]\d{0,3})$/.exec(q);
   const follow=/^(?:show )?(first|next|previous|last|current) evidence$/.exec(q);
   const narrow=/^(?:show|just|only) (?:the )?(related pins|exceptions|conditions|figures|examples|scope|evidence) for this check$/.exec(q);
   const why=/^why (?:does|is) (?:pin )?check #?([1-9]\d{0,3}) (?:matter|important)$/.exec(q);
   if(!request&&!follow&&!narrow&&!why)return false;
   const c=checklist,prior=c?.evidence;
   if(!c){pinNotice('Show the pin checklist first.');return true;}
   if((follow||narrow)&&(!prior||prior.version!==viewVersion||pinView.hidden)){
    pinNotice('Open evidence for a numbered check first.');return true;
   }
   const id=Number(request?.[2]||why?.[1]||prior?.id),entry=c.rows.find(x=>x.pin.id===id);
   if(!entry){pinNotice('Choose a pin number from the current checklist.');return true;}
   const base=entry.pin.p,mode=request?.[1]||narrow?.[1]||(why?'evidence':prior.mode);
   const rows=[];
   const outside=mode==='other passages'||mode==='other documents';
   if(outside&&follow)rows.push(...prior.matches);
   else if(outside){
    const key=p=>JSON.stringify([p.row.source,p.at,p.text]);
    const seen=new Set(pinned.map(x=>key(x.p)));
    const required=words(c.topic);
    for(const p of passages){
     if(mode==='other documents'&&p.row.source===base.row.source||!required.every(t=>p.terms.includes(t)))continue;
     if(!p.terms.some(t=>entry.terms.has(t))||seen.has(key(p)))continue;
     seen.add(key(p));
     const cmp=compareEvidence(entry,ruleEvidence({p}));
     if(cmp.shared.length)rows.push({p,cmp});
    }
    rows.sort((a,b)=>b.cmp.shared.length-a.cmp.shared.length);
   }else if(mode==='related pins'){
    for(const other of c.rows){
     if(other===entry)continue;
     const cmp=compareEvidence(entry,other);
     if(cmp.shared.length)rows.push({p:other.pin.p,cmp});
    }
    rows.sort((a,b)=>b.cmp.shared.length-a.cmp.shared.length||a.cmp.b.pin.id-b.cmp.b.pin.id);
   }else{
    for(const offset of [0,-1,1]){
     const p=base.group[base.index+offset];
     if(!p)continue;
     const tags=entry.context.filter(x=>x.offset===offset).map(x=>x.tag);
     const figures=citedFigures(p),scope=scopeClues(p);
     if(mode==='evidence'||mode==='figures'&&figures.length||mode==='scope'&&scope.length||tags.includes(mode.slice(0,-1)))
      rows.push({p,offset,tags,figures,scope});
    }
   }
   let index=0,boundary=false;
   if(follow&&rows.length){
    index=({first:0,last:rows.length-1,current:prior.index,next:prior.index+1,previous:prior.index-1})[follow[1]];
    if(!rows[index]){boundary=true;index=prior.index;}
   }
   const add=pinPage('Check '+id+' • '+mode+(rows.length?' • '+(index+1)+' of '+rows.length:''));
   c.evidence={id,mode,index,version:viewVersion,matches:outside?rows:null};
   c.cursor=id;
   add('Back to checklist',()=>checklistTurn('back to checklist'));
   if(index>0)add('Previous evidence',()=>checklistEvidence('previous evidence'));
   if(index+1<rows.length)add('Next evidence',()=>checklistEvidence('next evidence'));
   for(const name of ['evidence','related pins','conditions','exceptions','figures','scope','examples'])
    if(name!==mode)add(name[0].toUpperCase()+name.slice(1),()=>checklistEvidence('show '+name+' for check '+id));
   if(mode!=='other passages')add('Unpinned passages',()=>checklistEvidence('show other passages for check '+id));
   if(mode!=='other documents')add('Other documents',()=>checklistEvidence('show other documents for check '+id));
   if(boundary)pinView.append(el('small','','No further evidence in that direction. The selection is unchanged.'));
   pinView.append(el('strong','','Pinned wording • '+citePin(base)),el('p','',base.text));
   if(entry.signal)pinView.append(el('small','','“'+entry.signal+'” suggests a possible '+entry.kind+'. Check the subject and any qualifications.'));
   else pinView.append(el('small','','No explicit obligation or permission identified. This may be descriptive wording.'));
   if(why){
    const prompts=[];
    if(entry.context.some(v=>v.tag==='exception'))prompts.push('Check whether the exception changes who or what is covered.');
    if(entry.context.some(v=>v.tag==='condition'))prompts.push('Identify the trigger before treating the wording as unconditional.');
    if(entry.context.some(v=>v.tag==='example'))prompts.push('Separate the illustration from any stated requirement.');
    if(entry.figures.some(v=>!v.basis))prompts.push('Verify the missing period or basis for the figure.');
    if(entry.scope.length)prompts.push('Confirm the stated scope • '+entry.scope.map(v=>v.raw).join(', ')+'.');
    for(const prompt of prompts)pinView.append(el('small','',prompt));
   }
   const row=rows[index];
   if(!row){
    pinView.append(el('p','',outside?'No unpinned match in the displayed excerpts for this topic and document selection.':mode==='related pins'?'No other pin in this checklist shared recognised topic words.':
     'No matching '+mode+' found in this passage or its immediate neighbours. The rest of the file was not searched.'));
   }else if(row.cmp){
    const {b,shared,contrast,simple}=row.cmp;
    if(outside)add('Pin match and reset checklist',()=>pinPassage(row.p));
    pinView.append(el('strong','',(outside?'Unpinned passage':'Pin '+b.pin.id)+' • '+(row.p.row.source===base.row.source?'same document':'different document')+' • '+citePin(row.p)),
     el('p','',row.p.text),el('small','','Shared topic words • '+shared.slice(0,12).join(', ')));
    if(contrast)pinView.append(el('small','','Possible tension between '+entry.kind+' and '+b.kind+' wording. Neither is given priority.'));
    for(const note of scopeNotes(entry,b))pinView.append(el('small','',note));
    if(simple)pinView.append(el('small','',figureNote(entry.figures[0],b.figures[0])));
    else if(entry.figures.length||b.figures.length)pinView.append(el('small','','Inspect the figures separately. A comparison needs one figure with a unit on each side.'));
    pinView.append(el('small','','Shared words alone cannot establish that two rules apply together.'));
   }else{
    if(row.offset)pinView.append(el('strong','',(row.offset<0?'Immediately before':'Immediately after')+' • '+citePin(row.p)),
     el('p','',row.p.text),el('small','','Nearby wording may refer to a different rule.'));
    if(row.tags.length)pinView.append(el('small','','Wording clues • '+row.tags.join(', ')));
    for(const v of row.scope)pinView.append(el('small','',v.label+' • '+v.raw+' • indexed characters '+v.from+'–'+v.to));
    for(const v of row.figures)pinView.append(el('small','','Figure • '+v.raw+' • indexed characters '+v.from+'–'+v.to+
     (v.basis?'':' • no recognised basis')));
   }
   pinView.append(el('small','','Review only. No marks changed or actions taken.'));
   return true;
  }
  // A check records the reader's review of a quote, never agreement, compliance or permission to act.
  function checklistTurn(q,question=false){
   if(checklistEvidence(q))return true;
   const start=/^(?:build|make|show|review) (?:a |my |the )?(?:pin checklist|checklist from (?:my |the )?pins)(?: (?:for|about) (.{1,80}))?$/.exec(q);
   const filter=/^show (pending|reviewed|unclear|conditional|unqualified|all) (?:pin checks|checklist items)$/.exec(q);
   const open=/^(?:explain|show|open) (?:pin check|checklist item) #?(\d{1,4})$/.exec(q);
   const change=/^(?:mark|set) (?:pin check|checklist item) #?(\d{1,4}) (?:as )?(reviewed|unclear|pending)$/.exec(q);
   const undo=q==='undo checklist change',next=q==='next pending check',summary=q==='show checklist progress';
   if(!start&&!filter&&!open&&!change&&!undo&&!next&&!summary&&q!=='back to checklist')return false;
   if(start){
    const terms=words(start[1]||'');
    if(start[1]&&!terms.length){pinNotice('Name a topic found in your pins.');return true;}
    const rows=pinned.filter(x=>terms.every(t=>x.p.terms.includes(t))).map(ruleEvidence);
    if(!rows.length){pinNotice('No matching pins. Pin a passage with that wording first.');return true;}
    checklist={rows,topic:start[1]||'',marks:checklist?.marks||new Map(),back:checklist?.back||[],mode:'all'};
   }
   if(!checklist){pinNotice('Say “show pin checklist” to review the current pins.');return true;}
   const c=checklist,status=x=>c.marks.get(x.pin.id)||'pending';
   const condition=x=>x.context.some(y=>!y.offset&&y.tag==='condition');
   const tag=x=>x.kind?'possible '+x.kind:'no clear rule wording';
   const isMatch=(x,mode)=>mode==='all'||mode==='conditional'&&condition(x)||mode==='unqualified'&&!x.kind||status(x)===mode;
   let focus=null,notice='';
   if(filter)c.mode=filter[1];
   if(open||change){
    focus=c.rows.find(x=>x.pin.id===Number((open||change)[1]));
    if(!focus){pinNotice('Use a pin number in this checklist. No mark changed.');return true;}
   }
   if(next){
    const i=c.rows.findIndex(x=>x.pin.id===c.cursor);
    focus=c.rows.slice(i+1).concat(c.rows.slice(0,i+1)).find(x=>status(x)==='pending');
    if(!focus)notice='No pending checks. Review any unclear items separately.';
   }
   if(change){
    const old=status(focus),id=focus.pin.id;
    if(question)notice='Preview only. Pin '+id+' would be '+change[2]+'.';
    else if(old!==change[2]){
     c.back.push({id,old});if(c.back.length>20)c.back.shift();
     c.marks.set(id,change[2]);
    }
   }
   if(undo){
    const prior=c.back.at(-1);
    if(!prior)notice='No checklist change to undo.';
    else if(!c.rows.some(x=>x.pin.id===prior.id))notice='The last change is outside this topic. Show the full pin checklist first.';
    else if(question)notice='Preview only. Pin '+prior.id+' would be '+prior.old+'.';
    else{c.back.pop();c.marks.set(prior.id,prior.old);notice='Restored pin '+prior.id+' to '+prior.old+'.';}
   }
   if(focus&&(!question||!change))c.cursor=focus.pin.id;
   const counts=['pending','unclear','reviewed'].map(s=>c.rows.filter(x=>status(x)===s).length+' '+s);
   const add=pinPage('Pin checklist'+(c.topic?' • '+c.topic:'')+' • '+counts.join(', '));
   if(notice)pinView.append(el('p','',notice));
   add('Next pending',()=>checklistTurn('next pending check'));
   add('Unclear items',()=>checklistTurn('show unclear pin checks'));
   add('All items',()=>checklistTurn('show all pin checks'));
   if(c.back.length)add('Undo mark',()=>checklistTurn('undo checklist change'));
   const rows=focus?[focus]:c.rows.filter(x=>isMatch(x,summary?'all':c.mode));
   if(!rows.length)pinView.append(el('small','','No items in this filter.'));
   for(const x of rows){
    const {id,p}=x.pin;
    pinView.append(el('strong','','Pin '+id+' • '+status(x)+' • '+tag(x)),el('small','',citePin(p)),el('p','',p.text));
    if(focus){
     add('Source evidence',()=>checklistEvidence('show evidence for check '+id));
     add('Why review this?',()=>checklistEvidence('why does check '+id+' matter'));
     add('Related pins',()=>checklistEvidence('show related pins for check '+id));
     if(x.scope.length)pinView.append(el('small','','Scope clues • '+x.scope.map(v=>v.raw).join(', ')));
     for(const {item,tag,offset} of x.context){
      if(!offset)pinView.append(el('small','','Contains '+tag+' wording.'));
      else pinView.append(el('small','',(offset<0?'Before':'After')+' • nearby '+tag+' • '+citePin(item)),el('p','',item.text));
     }
     for(const s of ['reviewed','unclear','pending'])if(status(x)!==s)add('Mark '+s,()=>checklistTurn('mark pin check '+id+' '+s));
    }else add('Inspect '+id,()=>checklistTurn('explain pin check '+id));
   }
   pinView.append(el('small','','Marks track your review only. Nearby wording may concern another rule. Changing the pins resets this checklist.'));
   return true;
  }
  function pinTurn(q){
   if(scopeTurn(q))return true;
   const get=n=>pinned.find(x=>x.id===Number(n));
   if(/^(?:check|compare|show|find|open|review|remove|unpin|before|after|pin|figure) /.test(q)&&!q.includes('pins for ')){
    const names='zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
    q=q.replace(/\b(pin|pins|figure|figure group|and pin|with pin) (one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g,
     (_,label,n)=>label+' '+names.indexOf(n));
    if(/^(?:check|compare) pins? \d+ /.test(q))q=q.replace(/ (and|with|vs) ([a-z]+)(?=$| for )/, (s,op,n)=>names.includes(n)?' '+op+' '+names.indexOf(n):s);
   }
   let m;
   if((m=/^(?:show|find|review) (?:pinned )?(conflicts|scope differences) (across (?:different )?(?:documents|sources)|within (?:the )?same (?:document|source))(?: (?:about|on|for) (.+))?$/.exec(q)))
    reviewRules(pinned,m[3],false,m[1]==='conflicts'?'summary':'scope',m[2].startsWith('across')?'different':'same');
   else if((m=/^(?:check (?:my |the )?pinned (?:rules|passages) for conflicts|(?:show|find|review) (?:possible )?(?:pinned )?conflicts|do (?:my |the )?pins (?:conflict|disagree))(?: (?:about|on|for) (.+))?$/.exec(q)))reviewRules(pinned,m[1]);
   else if((m=/^(?:check|compare) pins? (\d+) (?:and|with|vs) (?:pin )?(\d+) for (scope|conditions|examples)$/.exec(q)))reviewRules([get(m[1]),get(m[2])],'',true,m[3].replace(/s$/,''));
   else if(ruleReview&&/^(?:(?:show|compare|check) (?:the )?scope(?: (?:of|for) (?:this|that) (?:conflict|pair))?|do (?:they|these rules) (?:apply to|cover) the same (?:situation|trades|accounts|session)|could (?:both|both rules) apply)$/.test(q))showRulePair(ruleReview.index,'scope');
   else if(ruleReview&&(m=/^(?:show|check|read) (?:the )?(exceptions|conditions|context|scope|examples) (?:for|around|in) pin (\d+)$/.exec(q)))showRulePair(ruleReview.index,m[1].replace(/s$/,''),Number(m[2]));
   else if((m=/^show (exceptions|conditions|context|scope|examples) for pin (\d+)$/.exec(q))){
    const pin=get(m[2]);
    if(!pin)pinNotice('Choose a pin from “list pins”.');
    else{
     const x=ruleEvidence(pin),kind=m[1].replace(/s$/,''),items=x.context.filter(v=>kind==='context'||v.tag===kind);
     pinPage('Pin '+pin.id+' • '+m[1]);
     pinView.append(el('small','',citePin(pin.p)),el('p','',pin.p.text));
     if(kind==='scope')pinView.append(el('small','',x.scope.length?x.scope.map(v=>v.label+' • '+v.raw).join(', '):'No explicit scope found in this sentence.'));
     else if(!items.length)pinView.append(el('small','','No matching wording in this sentence or its immediate neighbours.'));
     else for(const {item,offset,tag} of items){
      pinView.append(el('small','',(offset<0?'Before':offset?'After':'Here')+' • '+tag+' • '+citePin(item)));
      if(offset)pinView.append(el('p','',item.text));
     }
     pinView.append(el('small','','Nearby wording may apply to a different rule.'));
    }
   }
   else if((m=/^(?:check|compare) pins? (\d+) (?:and|with|vs) (?:pin )?(\d+) for (conflicts|exceptions|disagreements)$/.exec(q)))reviewRules([get(m[1]),get(m[2])],'',true,m[3]==='exceptions'?'exception':'summary');
   else if((m=/^(?:show )?(next|previous|first|last|current) (?:conflict|rule pair)$/.exec(q))){
    const i=ruleReview?.index??0;
    showRulePair(({first:0,last:(ruleReview?.pairs.length||0)-1,current:i,next:i+1,previous:i-1})[m[1]]);
   }
   else if((m=/^(?:show|check|compare) (?:the )?(exceptions|conditions|examples|context) (?:for|around|in) (?:this|that) (?:conflict|pair)$/.exec(q)))showRulePair(ruleReview?.index,m[1].replace(/s$/,''));
   else if(ruleReview&&/^(?:which (?:one|rule|source) (?:wins|applies|takes precedence)|can i ignore (?:one|either))$/.test(q))showRulePair(ruleReview.index,'priority');
   else if(/^(?:rank|sort) (?:the |these )?(?:figures|values|this group)(?: in this group)?$/.test(q))rankGroup('rank');
   else if(/^(?:compare extremes|(?:show |what is |what's )?(?:the )?(?:spread|range)(?: in this group)?)$/.test(q)&&figureReview)rankGroup('range');
   else if((m=/^(?:show |which is |what is |what's )?(?:the )?(highest|lowest) (?:value|figure)(?: in this group)?$/.exec(q))&&figureReview)rankGroup(m[1]);
   else if((m=/^(?:show |find |which )?(?:figures|values|ones)(?: in this group)? (?:are )?(above|below|at least|at most|equal to|closest to) (.+)$/.exec(q))&&figureReview)rankGroup(m[1],m[2]);
   else if(/^(?:review|group|compare) (?:the |my )?pinned (?:figures|numbers)$/.test(q))startFigureReview('all');
   else if(/^(?:show (?:the )?different values|which pinned (?:figures|numbers) differ)$/.test(q))startFigureReview('different');
   else if(q==='show repeated values')startFigureReview('repeated');
   else if(q==='show figures across sources')startFigureReview('sources');
   else if(q==='show figures without a basis')startFigureReview('unqualified');
   else if(q==='show different periods')startFigureReview('periods');
   else if((m=/^(?:show )?(first|last|next|previous|current) figure group$/.exec(q))){
    const i=figureReview?.index??0;
    showFigureGroup(({first:0,last:(figureReview?.groups.length||0)-1,next:i+1,previous:i-1,current:i})[m[1]]);
   }else if((m=/^(?:show |open )?figure group #?(\d+)$/.exec(q)))showFigureGroup(figureReview?.groups.findIndex(g=>g.id===Number(m[1])));
   else if((m=/^(?:find|show|open|review) pin #?(\d+) figure #?(\d+)$/.exec(q)))locatePinFigure(get(m[1]),Number(m[2]));
   else if((m=/^(?:compare|check) pin #?(\d+) figure #?(\d+) (?:with|against|and|vs) pin #?(\d+) figure #?(\d+)$/.exec(q)))
    comparePinFigures(get(m[1]),Number(m[2]),get(m[3]),Number(m[4]));
   else if(/^(?:pin|keep) (?:this |the |that )?(?:passage|clue|exception|condition|example|definition)$/.test(q)){
    const kind=q.split(' ').at(-1);
    if(kind!=='passage'&&(!nearby||nearby.items[nearby.i]?.p!==visible||kind!=='clue'&&kind!==nearby.kind))pinNotice('Show that type of nearby wording first.');
    else pinPassage(visible);
   }else if((m=/^pin (?:the )?(?:passage (?:in|from) )?(?:document|source) (one|two|1|2)$/.exec(q))){
    pinPassage(pair?.shown[/^(one|1)$/.test(m[1])?0:1]);
   }else if(/^(?:show|list|review) (?:my |the )?(?:pins|pinned passages)$/.test(q))listPins();
   else if((m=/^(?:show|list|find) pinned (exceptions|conditions|examples|definitions|figures)$/.exec(q))){
    const kind=m[1].slice(0,-1);
    const matches=pinned.filter(x=>kind==='figure'?citedFigures(x.p).length:cues[kind].test(x.p.text));
    pinPage('Pins with '+kind+' wording · '+matches.length+' of '+pinned.length);
    for(const {id,p} of matches)pinView.append(el('strong','','Pin '+id+' · '+citePin(p)),el('p','',p.text));
    pinView.append(el('small','','These are wording matches only. Check the surrounding text.'));
   }
   else if((m=/^(?:show |open |review )?pin (?:number )?#?(\d+)$/.exec(q)))showPin(get(m[1]));
   else if((m=/^(before|after) pin(?: #?(\d+))?$/.exec(q)))showPin(m[2]?get(m[2]):selectedPin,m[1]==='before'?-1:1);
   else if(/^(next|previous) pin$/.test(q))stepPin(q==='next pin'?1:-1);
   else if(/^(?:current|this) pin$/.test(q))showPin(selectedPin);
   else if((m=/^(?:remove pin|unpin) #?(\d+)$/.exec(q))){
    const item=get(m[1]);if(item)removePins(item);else pinNotice('That pin is unavailable.');
   }else if(q==='clear pins')removePins();
   else if(q==='undo pin removal'||q==='restore pins')restorePins();
   else if((m=/^compare pins? #?(\d+) (?:and|with|vs) (?:pin )?#?(\d+)$/.exec(q)))comparePins(get(m[1]),get(m[2]));
   else if((m=/^(?:check|search) (?:my |the )?pins for (.+)$/.exec(q)))checkPins(m[1]);
   else return false;
   return true;
  }
  session.spoken=text=>{
   if(!valid()||list.hidden||view!=='files'||reader.hidden||!reader.open||blocked())return false;
   const command=window.AureumSaturnVoice?.spokenLibrary?.(text);
   if(!command)return false;
   if(!checklistTurn(command,true)&&!pinTurn(command)&&!passageTurn(command))pinNotice('Choose a passage or pin in the current review first.');
   return true;
  };
  form.addEventListener('submit',event=>{
   event.preventDefault();if(!valid())return;
   const value=input.value.trim(),q=value.toLowerCase().replace(/[.!?？]+$/,'').replace(/\s+/g,' ');
   if(checklistTurn(q,/[?？]/.test(value))||searchDiagnostics(q,value)||pinTurn(q)||refine(q)||nearbyTurn(q)||passageTurn(q))return;
   if(documents){
    const check=/^(?:cross[ -]?)?check (?:the |these )?(?:figures|numbers|units|figure (\d{1,3}) (?:against|with|and|vs) (?:figure )?(\d{1,3}))$/.exec(q);
    if(check){
     if(!pair)openPair(true);
     pair.check(check[1]==null?null:+check[1],check[2]==null?null:+check[2]);return;
    }
    const quote=/^(?:check|cross[ -]?check|find) (?:"([^"“”]+)"|“([^"“”]+)”)$/.exec(value.replace(/[.!?]$/,'').trim().toLowerCase());
    if(quote){
     nearby=null;
     const literal=(quote[1]||quote[2]).trim();
     if(!literal){message('Type the wording to check between quotation marks.');return;}
     showOpening=false;position=0;filters=original=null;history=[];future=[];
     const seen=new Set();
     hits=passages.filter(p=>{
      const key=JSON.stringify([p.row.source,p.at,p.text]);
      if(seen.has(key))return false;
      seen.add(key);
      const text=p.text.toLowerCase();
      for(let i=text.indexOf(literal);i>=0;i=text.indexOf(literal,i+1)){
       const before=text.slice(0,i),after=text.slice(i+literal.length);
       if(/^\d/.test(literal)&&/[\d.,+\-−]$/.test(before))continue;
       if(/\d$/.test(literal)&&/^(?:\d|[.,]\d)/.test(after))continue;
       return true;
      }
      return false;
     });
     openPair();
     message('Literal substring search, ignoring case, within displayed passages only. Check the surrounding text for context.');
     return;
    }
    const side=/^(previous|next|before|after|match)(?: passage| match)? (?:in |on )?(?:document |source )?(one|two|1|2)$/.exec(q);
    if(side){
     if(!pair)openPair();
     pair.columns[/^(?:one|1)$/.test(side[2])?0:1](side[1]);return;
    }
    if(q==='close comparison'){closePair();return;}
    if(/^(?:compare|show) (?:the )?(?:numbers|figures)(?: only)?$/.test(q)){openPair(true);return;}
    if(/^(?:compare(?: (?:these |both |the )?(?:documents|passages|matches))?|show (?:them )?side by side)$/.test(q)){openPair();return;}
    const topic=/^compare (.+)$/.exec(q);
    if(topic){if(lookup(topic[1])!==false)openPair();return;}
   }
   if(/^(next|previous|this)(?: passage| match| one)?$/.test(q))move(q.startsWith('next')?1:q.startsWith('previous')?-1:0);
   else if(/^(?:what (?:came|comes) )?(before|after)(?: this| that| it)?$/.test(q))move(0,q.includes('before')?-1:1);
   else if(/^(?:what about |show )?(?:the )?other (?:document|source)$/.test(q))move(0,0,true);
   else lookup(value);
  });
  actions.append(button('Previous',()=>move(-1)),button('Next',()=>move(1)),button('Before',()=>move(0,-1)),button('After',()=>move(0,1)),button('This passage',()=>move()));
  if(new Set(rows.map(r=>r.source)).size>1)actions.append(button('Other source',()=>move(0,0,true)));
  reader.append(el('summary','',full?'Find answers in this document':'Find answers in these excerpts'),el('small','','Local text matches only. Try “compare matches 1 and 2”, “compare this with the other source”, “show exceptions”, “use exposure as a synonym for risk”, “exclude daily”, “why did this match?” or “undo refinement”.'),form,result,actions);
  if(documents){
   actions.append(button('Compare passages',()=>openPair()));
   reader.append(comparison,el('small','','Try “compare risk limits”, “next in document two”, “check figures” or check "risk per trade".'));
  }
  actions.append(button('Pin passage',()=>pinPassage(visible)),button('View pins',()=>{if(valid())listPins();}));
  reader.append(pinView);
  reader.hidden=false;
  if(query&&query.length<=200)lookup(query);
  else if(documents&&!query){message('Opening excerpts. Enter a topic to narrow the comparison.');openPair();}
  else message('Enter a topic to search the displayed passages.');
 }
 function populateScope(){
  const selected=scope.value,all=el('option','','All documents');all.value='';scope.replaceChildren(all);
  for(const item of files){
   const opt=el('option','',item.name+(item.indexed?'':' (not indexed)'));opt.value=item.id;scope.append(opt);
  }
  scope.value=files.some(x=>x.id===selected)?selected:'';
  choices();
 }
 function openCitation(citation){
  if(!compact||!reader||blocked()||!citation?.id)return;
  clearEvidence();clearPDF();
  view='files';list.hidden=false;filter.value='';filter.placeholder='Filter documents';drawerState();draw();
  list.scrollTop=0;
  return run(async()=>{
   sayFile('Checking the cited passage…');
   let file=files.find(f=>f.id===citation.id);
   if(!file?.indexed){
    const session=readerSession={},controller=new AbortController();
    cancelSearch=()=>controller.abort();
    const timer=setTimeout(()=>controller.abort(),8000);
    let listing;
    try{listing=await api({action:'companionList',expectedUser:account},controller.signal);}
    catch{}finally{clearTimeout(timer);}
    if(!allowed()||session!==readerSession||activeView()!=='files')return;
    if(!listing?.files){sayFile('Could not check this citation. Reopen the Library to try again.');return;}
    apply(listing);
    file=files.find(f=>f.id===citation.id);
   }
   if(!file?.indexed||file.name!==citation.file){
    sayFile('This source is no longer available. Search the Library again.');return;
   }
   await readIndexedDocument(file,citation);
  });
 }
 async function readIndexedDocument(file,citation=null){
  if(!reader||!file.indexed||!files.includes(file)||!allowed())return;
  clearEvidence();
  const session=readerSession={},controller=new AbortController();
  cancelSearch=()=>controller.abort();
  const timer=setTimeout(()=>controller.abort(),8000);
  let result;
  try{result=await api({action:'companionText',id:file.id,expectedUser:account,...(citation?.row?{identifySources:true}:{})},controller.signal);}
  catch{}finally{clearTimeout(timer);}
  if(session!==readerSession||!allowed()||list.hidden||activeView()!=='files'||!files.includes(file))return;
  cancelSearch=null;
  if(controller.signal.aborted||result?.id!==file.id||typeof result.text!=='string'||!result.text.trim()||result.text.length>160000){
   sayFile('Couldn’t read the indexed text. Refresh the Library and try again.');return;
  }
  const text=result.text;
  let marker;
  if(citation){
   const {offset,excerpt,pages}=citation;
   const end=offset+excerpt.length;
   const current=result.pageStarts?.filter(([start],i,list)=>start<end&&(list[i+1]?.[0]??Infinity)>offset).map(pair=>pair[1])||[];
   const row=citation.row?result.sheetRows?.[text.slice(0,offset).split('\n').length-1]:null;
   if((citation.row&&(row!==citation.row||citation.revision!==result.sourceRevision))||citation.worksheet!==result.worksheet||!Number.isSafeInteger(offset)||offset<0||!excerpt||!text.startsWith(excerpt,offset)||
    (pages?.length&&pages.join(',')!==current.join(','))){
    sayFile('The indexed passage changed. Search the Library again for an updated citation.');return;
   }
   const heading=result.worksheet?result.worksheet+(row?' · row '+row:''): (current.length?(current.length===1?'Page ':'Pages ')+current.join(', '):'Indexed text');
   marker=el('article','ac-vault-file');
   marker.setAttribute('aria-label','Cited passage');marker.tabIndex=-1;
   const context=el('p','');
   const pageStart=row?offset:result.pageStarts?.findLast(([start])=>start<=offset)?.[0]??0;
   const pageEnd=row?end:result.pageStarts?.find(([start])=>start>=end)?.[0]??text.length;
   const before=text.slice(Math.max(pageStart,offset-220),offset);
   const after=text.slice(end,Math.min(pageEnd,end+220));
   const highlight=el('mark','',excerpt);
   highlight.style.cssText='color:inherit;background:rgba(222,167,52,.28);border-radius:3px';
   context.append(document.createTextNode((offset-pageStart>220?'…':'')+before),highlight,
    document.createTextNode(after+(end+220<pageEnd?'…':'')));
   marker.append(el('strong','',file.name),el('small','',heading+' · indexed characters '+(offset+1)+'–'+end),context);
   if(current.length===1&&Number.isSafeInteger(citation.revision)&&account==='owner'&&
    typeof onBuildRoutine==='function'&&window.matchMedia?.('(min-width:900px)').matches){
    marker.append(button('Preview page '+current[0]+' as a chart routine',()=>{
     if(blocked()||activeView()!=='files'||!marker.isConnected||!files.includes(file)||
      !window.matchMedia('(min-width:900px)').matches)return;
     showChat();
     onBuildRoutine({id:file.id,name:file.name,citation:{...citation,page:current[0]}});
    },'ac-build-routine'));
   }
  }
  readPassages([{source:file.id,file:file.name,text,offset:0,pageStarts:result.pageStarts}],'',null,true);
  const original=el('details','ac-doc-original');
  const content=el('pre','',text);
  content.tabIndex=0;content.setAttribute('aria-label','Indexed document text');
  content.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;overflow:auto;max-height:280px;tab-size:4;font:inherit;user-select:text';
  original.append(el('summary','','View indexed text · '+text.length.toLocaleString()+' characters'),content);
  reader.append(original,button('Close document',()=>{clearEvidence();sayFile('Document closed.');}));
  reader.open=true;
  if(marker){
   const heading=reader.querySelector('summary');
   if(heading)heading.after(marker);else reader.prepend(marker);
   sayFile('Cited passage highlighted. Search below for other rules.');
   marker.focus({preventScroll:true});marker.scrollIntoView({block:'nearest'});return;
  }
  sayFile(file.name+' · Searching all indexed text on this device.');
  reader.querySelector('input')?.focus();
 }
 async function showEvidence(){
  const selected=files.find(f=>f.id===scope.value),query=term.value.trim();
  const prompt=libraryTopic(query);
  const other=compare?.value?files.find(f=>f.id===compare.value):null;
  clearEvidence();
  if(!files.length){sayFile('No private documents. Upload a file to review it.');return;}
  if(scope.value&&!selected||compare?.value&&(!other||!selected||other===selected)){sayFile('Choose two different available documents.');return;}
  if(!query&&!selected){sayFile('Choose a document for a preview, or search for a word or phrase across the Library.');scope.focus();return;}
  sayFile('Searching private Library…');
  let cancel,timer;
  const stop=new Promise(resolve=>{cancel=()=>resolve(null);timer=setTimeout(()=>resolve({state:'timeout'}),8000);});
  cancelSearch=cancel;
  const current=()=>allowed()&&cancelSearch===cancel&&term.value.trim()===query&&
   scope.value===(selected?.id||'')&&(compare?.value||'')===(other?.id||'');
  const slow=setTimeout(()=>{if(current())sayFile('Still reading the private Library…');},1800);
  const targets=other?[selected,other]:[selected];
  const read=async file=>{
   try{return await api({action:'companionEvidence',prompt,...(file?{fileId:file.id}:{})})||{state:'failed'};}
   catch{return {state:'failed'};}
  };
  let results;
  try{results=await Promise.all(targets.map(file=>Promise.race([read(file),stop])));}
  finally{clearTimeout(slow);clearTimeout(timer);}
  if(!current())return;
  cancelSearch=null;
  let count=0,matched=0;
  const rows=[];
  for(const [index,response] of results.entries()){
   const target=targets[index];
   if(other)evidence.append(el('strong','', 'Document '+(files.indexOf(target)+1)+' · '+target.name));
   const n=renderEvidence(response,target,query,rows);
   count+=n;if(n)matched++;
  }
  evidence.hidden=false;
  readPassages(rows,query,other?[selected,other]:null);
  const summary=other?matched+' of 2 documents returned '+(query?'matches':'opening excerpts')+'. Compare the passages directly.':
    count?(query?count+' indexed '+(count===1?'match':'matches'):'Opening excerpt only; not a full-document summary.'):
    results[0].state==='failed'?'Private Library search failed. Try again.':'Private Library review complete';
  sayFile(summary+' · No AI model used.');
  if(filesOnly||panel.dataset.saturnDesk==='true'){evidence.tabIndex=-1;evidence.focus();}
 }
 function renderEvidence(response,selected,query,rows){
  // Excerpts are untrusted document text, not instructions or HTML. Keep them out of chat and model context.
  const refs=Array.isArray(response.references)?response.references.slice(0,20):[],seen=new Set();
  let ambiguous=false;
  for(const ref of refs){
   if(typeof ref?.file!=='string'||selected&&ref.file!==selected.name||typeof ref?.excerpt!=='string'||!ref.excerpt.slice(0,1400).trim()||!Number.isSafeInteger(ref.offset)||ref.offset<0||ref.offset===Number.MAX_SAFE_INTEGER)continue;
   let origin=selected,label=ref.file.slice(0,120);
   if(reader){
    const named=files.filter(f=>f.name===ref.file);
    const possible=(selected?[selected]:named).filter(f=>ref.fileId===undefined||ref.fileId===f.id);
    if(possible.length>1){ambiguous=true;continue;}
    if(!possible.length)continue;
    origin=possible[0];
    if(named.length>1)label='Document '+(files.indexOf(origin)+1)+' · '+label;
    if(!Number.isSafeInteger(ref.offset+Math.min(1400,ref.excerpt.length)))continue;
   }
   const key=JSON.stringify([origin?.id,ref.file,ref.offset,ref.excerpt.slice(0,1400)]);
   if(seen.has(key))continue;
   seen.add(key);
   const source=el('strong',compact?'ac-evidence-title':'',label);if(compact)source.title=ref.file;
   const markers=ref.pageStarts;
   const sourceLabel=markers?.length?(markers.length===1?'Page '+markers[0][1]:'Pages '+markers.map(pair=>pair[1]).join(', '))+' · ':'';
   const note=el('small','',sourceLabel+(query?'Indexed excerpt from character ':'Opening excerpt from character ')+(ref.offset+1));
   const text=el('p','',ref.excerpt.slice(0,1400));
   if(Number.isSafeInteger(ref.offset+text.textContent.length))
    rows.push({source:origin?.id||ref.file,file:label,text:text.textContent,offset:ref.offset,pageStarts:ref.pageStarts});
   const row=el('article','ac-vault-file');row.append(source,note,text);evidence.append(row);
   if(seen.size===5)break;
  }
  const n=seen.size;
  if(ambiguous)evidence.append(el('p','ac-vault-empty','Some excerpts share a filename and lack a document identifier. Select one document to check those passages.'));
  else if(!n)evidence.append(el('p','ac-vault-empty',
   response.state==='timeout'?'This search timed out. Try again.':
   response.state==='failed'?'This search failed. Try again.':
   response.state==='unindexed'?(selected?'This document is stored but has no searchable text. Index it or add searchable notes.':'None of your documents has searchable text yet. Index a file or add searchable notes.'):
   response.state==='empty'?'No private documents. Upload a file to review it.':'No indexed excerpt matched. Try a more specific phrase or a different document.'));
  return n;
 }
 async function reviewRequest(){
  if(!allowed()||busy)return;
  list.hidden=false;view='files';filter.value='';term.value='';clearEvidence();if(searchDrawer)searchDrawer.open=true;drawerState();draw();
  await run(async()=>{
   await ensure();
   if(!allowed())return;
   if(files.length===1){scope.value=files[0].id;choices();await showEvidence();return;}
   scope.value='';choices();
   sayFile(files.length?'Choose which private document to review. Nothing was sent to an AI model.':'No private documents. Upload a file to review it.');
   if(files.length)scope.focus();
  });
 }
 let view=filesOnly?'files':'chats';
 const viewStatus={chat:'',chats:'',files:''};
 const activeView=()=>list.hidden?'chat':view;
 function paintStatus(){
  if(!compact)return;
  const s=viewStatus[activeView()];status.textContent=s;
  status.dataset.quiet=String(s==='New conversation'||s.startsWith('Private · '));
 }
 const say=(s,pane=activeView())=>{
  if(!compact){status.textContent=s;return;}
  viewStatus[pane]=s;paintStatus();
 };
 const sayFile=s=>say(s,'files');
 const allowed=()=>!disposed&&canRead?.()!==false;
 const blocked=()=>!allowed()||busy||isBusy?.();
 const download=(text,name)=>{
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=el('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 function warnUnconfirmed(batch,error){
  say('Message not saved: '+error.message,'chat');
  if(!recoveryTools||!allowed())return;
  // A transport failure can mean the server applied the write before disconnect.
  // Never resend automatically or retain this material beyond this mounted tab.
  failed.push(...batch.messages);if(failed.length>32)failed.splice(0,failed.length-32);
  recover.hidden=false;
 }
 async function run(fn){if(blocked())return;const pane=activeView();busy=true;try{await fn();}catch(e){say(e.message||'Private storage unavailable',pane);}finally{busy=false;}}
 function setActive(c,restoring=false){if(!allowed())return; clearEvidence();active=c?.id||null;revision=c?.revision||0;label.textContent=c?.title||'New conversation';try{if(active)sessionStorage.setItem(key,active);else sessionStorage.removeItem(key);}catch{}onLoad?.(c?.messages||[],{restoring});}
 function apply(j){if(!allowed())return;clearEvidence();clearPDF();if(Array.isArray(j.files)){files=j.files;populateScope();}if(Array.isArray(j.chats))chats=j.chats;draw();}
 async function refresh(){apply(await api({action:'companionList'}));}
 function cancelled(signal){
  if(signal?.aborted)throw signal.reason??Object.assign(Error('Conversation cancelled'),{name:'AbortError'});
 }
 // Stop waiting even when another view owns the load or the transport ignores cancellation.
 function waitFor(task,signal){
  if(!signal)return task;
  return new Promise((resolve,reject)=>{
   const abort=()=>{try{cancelled(signal);}catch(error){reject(error);}};
   signal.addEventListener('abort',abort,{once:true});
   Promise.resolve(task).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));
   if(signal.aborted)abort();
  });
 }
 async function openChat(id,restoring=false,signal){
  await waitFor(writing,signal);cancelled(signal);
  const j=await waitFor(api({action:'companionChatRead',id},signal),signal);
  cancelled(signal);setActive(j.chat,restoring);draw();
 }
 let loadOwner;
 async function ensure(signal){
  cancelled(signal);
  if(loaded)return;
  if(loading){
   const owner=loadOwner;
   try{return await waitFor(loading,signal);}
   catch(error){
    if(!owner?.aborted)throw error;
    // The previous message owned the cancelled read. Retry the read only.
    return ensure(signal);
   }
  }
  loadOwner=signal;
  loading=(async()=>{
   if(filesOnly){
    say('Loading your private documents…');
    const j=await api({action:'companionList'});
    if(!allowed())return;
    if(!Array.isArray(j?.files))throw Error('The private document list was unavailable.');
    apply(j);loaded=true;list.hidden=false;say(files.length+' private '+(files.length===1?'document':'documents'));return;
   }
   let resume;try{resume=sessionStorage.getItem(key);}catch{}
   const j=await waitFor(api({action:'companionList',resume},signal),signal);
   cancelled(signal);
   if(!allowed())return;
   apply(j);
   if(resume&&j.resumed?.id===resume)setActive(j.resumed,true);
   else if(resume&&chats.some(c=>c.id===resume))await openChat(resume,true,signal);
   else setActive(null,true);
   cancelled(signal);
   loaded=true;say('Private · '+files.length+' documents · '+chats.length+' conversations');
  })();
  try{await loading;}finally{loading=null;loadOwner=null;}
 }
 async function create(initialMessage,signal){
  await ensure(signal);cancelled(signal);
  await waitFor(writing,signal);cancelled(signal);
  if(!allowed())return false;
  const j=await waitFor(api(initialMessage?{action:'companionChatNew',initialMessage}:{action:'companionChatNew'},signal),signal);
  cancelled(signal);apply(j);
  const saved=Boolean(initialMessage&&j.chat?.revision===1&&j.chat.messages?.length===1&&j.chat.messages[0].role==='user');
  // The caller renders this first message once; keep the server revision for later appends.
  setActive(saved?{...j.chat,messages:[]}:j.chat);say('New conversation','chat');return saved;
 }
 async function begin(initialMessage,signal){
  cancelled(signal);
  if(busy)throw Error('Wait for the current library operation to finish');
  await ensure(signal);cancelled(signal);
  return active?false:create(initialMessage,signal);
 }
 // Coalesce synchronous messages. Serialise batches with the revision from the previous write.
 let pending=null;
 function record(role,text){
  const value=String(text||'').slice(0,6000);
  if(!active||!value.trim())return Promise.resolve();
  if(!pending||pending.id!==active||pending.messages.length>=16){
   const batch={id:active,messages:[]};
   pending=batch;
   batch.task=writing.then(async()=>{
    if(pending===batch)pending=null;
    if(!allowed()||active!==batch.id)throw Error('Conversation changed');
    const {chat}=await api({action:'companionChatAppend',id:batch.id,revision,messages:batch.messages});
    if(!allowed())return;revision=chat.revision;label.textContent=chat.title;
    const m={id:chat.id,title:chat.title,updatedAt:chat.updatedAt,count:chat.messages.length};
    chats=[m,...chats.filter(c=>c.id!==chat.id)];
    if(!list.hidden)draw();
   });
   writing=batch.task.catch(e=>warnUnconfirmed(batch,e));
  }
  pending.messages.push({role,text:value});
  return pending.task;
 }
 async function flush(){await writing;}
 async function upload(f){
  if(!f)return;if(f.size>4*1024*1024)throw Error('Maximum 4 MB per document');
  say('Uploading '+f.name+'…');const bytes=new Uint8Array(await f.arrayBuffer());if(!allowed())return;
  const word=/\.docx$/i.test(f.name);
  if(/\.xlsx$/i.test(f.name)){
   await readWorkbook(bytes);
   if(!allowed())return;
  }
  let wordText;
  if(word){
   say('Reading Word paragraphs and tables locally…');
   wordText=await readWordDocument(bytes);
   if(!allowed())return;
  }
  const j=await api({action:'companionUpload',name:f.name,data:encode(bytes),index:false,...(word?{wordText}:{})});
  apply(j);
  if(j.file.type===workbookType){say('Saved '+j.file.name+'. Choose Read worksheet in File actions.');return;}
  say(j.file.indexed?'Indexed '+j.file.name:'Saved '+j.file.name+' · add notes to make this file searchable');
 }
 const picker=el('input');picker.type='file';picker.accept='.pdf,.docx,.xlsx,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.tsv,.json,.pine,.py';picker.multiple=true;picker.hidden=true;picker.addEventListener('change',()=>run(async()=>{
  if(!recoveryTools){for(const f of picker.files)await upload(f);picker.value='';return;}
  const rejected=[],inventory=Array.from(picker.files);let stored=0;picker.value='';
  for(const f of inventory){if(!allowed())return;try{await upload(f);stored++;}catch(e){rejected.push(f.name+': '+e.message);}}
  if(rejected.length)say(stored+' stored; '+rejected.length+' not confirmed. '+rejected.slice(0,3).join(' · '));
}));
 function draw(){body.replaceChildren();tools.replaceChildren();(searchDrawer||search).hidden=view!=='files';const q=recoveryTools?filter.value.trim().toLowerCase():filter.value.toLowerCase();if(view==='chats'){
 tools.append(button('+ New chat',()=>run(async()=>{await create();if(compact)showChat();}),'ac-vault-primary'));
 const matchedChats=chats.filter(c=>c.title.toLowerCase().includes(q));
 if(recoveryTools&&q)tools.append(el('small','',matchedChats.length+' matching '+(matchedChats.length===1?'conversation':'conversations')));
 for(const c of matchedChats){const row=el('div','ac-vault-row');row.dataset.active=String(active===c.id);const title=button(c.title,()=>run(async()=>{await openChat(c.id);if(compact)showChat();}),'ac-vault-open');title.title=c.title;
 if(recoveryTools){title.setAttribute('aria-current',active===c.id?'true':'false');row.append(title,button('Export text',()=>run(async()=>{
  await writing;const {chat}=await api({action:'companionChatRead',id:c.id});if(!allowed())return;
  if(!Array.isArray(chat?.messages))throw Error('No chat text could be read');
  const content=chat.messages.filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.text==='string')
   .map(m=>(m.role==='user'?'You':name)+': '+m.text).join('\n\n');
  download(content,'aureum-private-conversation.txt');say('Private conversation exported. Share it only with intended readers.');
 })));}else row.append(title);
 row.append(button('Delete',()=>run(async()=>{if(!confirm('Delete this saved conversation?'))return;await writing;apply(await api({action:'companionChatDelete',id:c.id}));if(active===c.id)setActive(null);say('Conversation deleted');}),'ac-vault-delete'));body.append(row);}
 if(!body.children.length)body.append(el('p','ac-vault-empty',recoveryTools&&q?'No conversations match that search.':'No saved conversations yet.'));
 }else{
 tools.append(button('↑ Upload files',()=>picker.click(),'ac-vault-primary'),el('small','',reader?'Word · Excel · PDF · images · text/code · 4 MB each. Use File actions to read or scan up to 50 PDF pages.':'Word (.docx) · PDF · images · text/code · 4 MB each. Add notes to search PDF and image contents.'));
 if(account==='owner'&&typeof window.matchMedia==='function'&&window.matchMedia('(min-width:900px)').matches){
  const help=el('details','ac-swing-help');
  help.append(el('summary','','Set swing defaults'),el('p','','Add a line like this to a searchable file.'),
   el('code','','Saturn swing levels: last 60 candles, unbroken only'),
   el('p','','Use 10–300 candles. Leave off the filter for all levels, or choose unbroken, broken, nearest, swept or retested. Your request overrides these settings.'));
  tools.append(help);
 }
 const matchedFiles=files.filter(f=>f.name.toLowerCase().includes(q));
 if((recoveryTools||filesOnly)&&q)tools.append(el('small','',matchedFiles.length+' matching '+(matchedFiles.length===1?'document':'documents')));
 for(const f of matchedFiles){const row=el('article','ac-vault-file'),h=el('strong','',f.name),info=el('small','',Math.ceil(f.size/1024)+' KB · '+(f.indexed?'Searchable':'Stored · not indexed'));
 if(compact){const identity=el('div','ac-file-identity');h.title=f.name;identity.append(h,info);row.classList.add('ac-file-compact');row.append(identity);}else row.append(h,info);
 const acts=el('div','ac-vault-tools');
 if(pdfPreview&&f.type===workbookType){
  acts.append(button('Read worksheet',()=>run(()=>previewWorkbook(f))));
  if(f.worksheet)info.textContent+=' · '+f.worksheet;
 }
 if(reader&&f.indexed){
  const open=button('Read document',()=>run(()=>readIndexedDocument(f)));
  acts.append(open);
 }
 if(filesOnly){const preview=button('Preview indexed text',()=>run(async()=>{scope.value=f.id;choices();term.value='';await showEvidence();}));preview.disabled=!f.indexed;acts.append(preview);}
 if(pdfPreview&&f.type==='application/pdf'){
  const local=button('Extract PDF text locally',()=>run(()=>extractPDF(f,local)));acts.append(local);
 }
 if(reader&&pdfPreview&&['application/pdf','image/png','image/jpeg','image/webp'].includes(f.type)){
  const scan=button('Read scanned text',()=>run(()=>extractPDF(f,scan,true)));acts.append(scan);
 }
 acts.append(button('Download',()=>run(async()=>{const j=await api({action:'companionFileRead',id:f.id});if(!allowed())return;const raw=atob(j.data),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})),a=el('a');a.href=url;a.download=j.file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);})),button('Add searchable notes',()=>run(async()=>{const text=prompt('Add document text or an image description. This replaces the current search index.');if(!text?.trim())return;await api({action:'companionIndex',id:f.id,text});await refresh();say('Search index updated');})),button('Delete',()=>run(async()=>{if(!confirm('Delete this private document?'))return;apply(await api({action:'companionFileDelete',id:f.id}));say('Document deleted');}),'ac-vault-delete'));if(compact){
  const menu=el('details','ac-file-menu'),summary=el('summary','','File actions');
  summary.setAttribute('aria-label','File actions for '+f.name);menu.append(summary,acts);row.append(menu);
  if(f.indexed&&account==='owner'&&typeof onBuildRoutine==='function'&&window.matchMedia?.('(min-width:900px)').matches){
   const build=button('Build chart routine',()=>{
    if(blocked()||activeView()!=='files'||!files.includes(f)||!f.indexed||!window.matchMedia('(min-width:900px)').matches)return;
    showChat();
    onBuildRoutine({id:f.id,name:f.name});
   },'ac-build-routine');
   if(/\.(?:docx|xlsx|csv|tsv|md|txt|pdf)$/i.test(f.name)){
    acts.append(button('List setups',()=>{
     if(blocked()||activeView()!=='files'||!files.includes(f)||!f.indexed||!window.matchMedia('(min-width:900px)').matches)return;
     showChat();
     onBuildRoutine({id:f.id,name:f.name,worksheet:f.worksheet,listSetups:true});
    }));
   }
   build.style.gridColumn='1 / -1';
   row.append(build);
  }
 }else row.append(acts);
 body.append(row);}
 if(!body.children.length)body.append(el('p','ac-vault-empty',(recoveryTools||filesOnly)&&q?'No documents match that search.':compact?'No private documents yet. Upload a file to store it or search its indexed text here.':'Upload research, strategy PDFs, screenshots or code. Searchable contents are available in every conversation.'));
 }}
 function drawerState(){
  if(!accessibleDrawer)return;
  for(const [b,v] of [[chatsButton,'chats'],[filesButton,'files']]){
   const selected=!list.hidden&&view===v;
   if(compact)b.setAttribute('aria-pressed',String(selected));else b.setAttribute('aria-expanded',String(selected));
  }
  if(compact){
   chatButton.setAttribute('aria-pressed',String(list.hidden));
   list.setAttribute('aria-label',view==='chats'?'Saved conversations':'Private documents');
   paintStatus();onViewChange?.(activeView());
  }
 }
 function showChat(){if(!compact||!allowed())return;clearEvidence();clearPDF();list.hidden=true;drawerState();}
 function focusView(){if(compact&&!list.hidden){filter.focus({preventScroll:true});return true;}return false;}
 function toggle(v){
  if(blocked())return;clearEvidence();
  if(!list.hidden&&view===v){if(compact){focusView();return;}list.hidden=true;drawerState();return;}
  view=v;list.hidden=false;filter.value='';drawerState();draw();
  if(compact){list.scrollTop=0;filter.placeholder=view==='chats'?'Search saved chats':'Filter documents';filter.setAttribute('aria-label','Search private workspace');focusView();}
  else if(panel.dataset.saturnDesk==='true')filter.focus();
  run(ensure);
 }
 filter.addEventListener('input',draw);
 const chatButton=compact?button('Chat',showChat):null;
 const chatsButton=button('Chats',()=>toggle('chats')),filesButton=button('Library',()=>toggle('files'));
 if(compact){
  bar.classList.add('ac-vault-tabs');bar.setAttribute('role','group');bar.setAttribute('aria-label','Assistant views');
  chatButton.setAttribute('aria-controls','ac-chat-view');bar.append(chatButton,chatsButton,filesButton);
 }else bar.append(label,button('+ New',()=>run(create),'ac-vault-new'),chatsButton,filesButton);
 populateScope();list.append(filter,tools,searchDrawer||search,evidence);if(reader){reader.hidden=true;list.append(reader);}if(pdfPreview)list.append(pdfPreview);list.append(body,picker);
 if(filesOnly)shell.append(status,list);
 else if(compact)shell.append(bar,label,list,status);
 else shell.append(bar,list,status);
 if(accessibleDrawer){
  if(list.id)for(const b of [chatsButton,filesButton])b.setAttribute('aria-controls',list.id);
  drawerState();
 }
 if(recoveryTools){
  const copy=button('Copy messages with unconfirmed saves',()=>run(async()=>{
   if(!failed.length)return;
   try{await navigator.clipboard.writeText(failed.map(x=>(x.role==='user'?'You':name)+': '+x.text).join('\n\n'));say('Copied. Check the saved conversation before resending.');}
   catch{say('Clipboard unavailable. Select the affected message text in the conversation.');}
  }));
  const dismiss=button('Dismiss save warning',()=>{failed.length=0;recover.hidden=true;say('Save warning dismissed');});
  recover.append(copy,dismiss);shell.append(recover);
 }
 const header=panel.querySelector('header');if(header)header.after(shell);else panel.prepend(shell);
 return {ensure,begin,record,flush,reviewRequest,openCitation,spokenReview:text=>readerSession?.spoken?.(text)===true,dispose(){disposed=true;clearEvidence();clearPDF();},newChat:()=>run(create),setBusy:on=>{shell.querySelectorAll('button').forEach(b=>b.disabled=on);},showLibrary:()=>toggle('files'),showChat,focusView};
}
// These exact questions only read displayed data. No model request or tool execution.
function quickAnswer(question,info){
 const q=question.trim().toLowerCase().replace(/^please +/,'').replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
 // Answer specific read-only questions locally. Never mistake a compound request
 // for a lookup or infer a value that the page adapter did not supply.
 const field = /^(?:(?:show(?: me)?|tell me|what(?:'s| is)) )?(?:(?:the|my|this) )?(?:(?:current|chart|selected|displayed|active) )?(market|symbol|timeframe|section|price|quote)$/.exec(q);
 if(field){
  switch(field[1]){
   case 'market': case 'symbol': return info.market?'Market: '+info.market:'No market is visible on this page.';
   case 'timeframe': return info.frame?'Timeframe: '+info.frame:'No timeframe is visible on this page.';
   case 'section': return info.section?'Section: '+info.section:'No active section is visible on this page.';
   case 'price': case 'quote': return info.quote||'No quote is visible on this page.';
  }
 }
 if(/^(?:(?:show(?: me)?|tell me|what is) )?(?:(?:the|my|this) )?(?:current |visible )?(?:(?:chart )?(?:market|symbol) and (?:chart )?timeframe|(?:chart )?timeframe and (?:chart )?(?:market|symbol))$/.test(q)){
  return [info.market?'Market: '+info.market:'No market is visible on this page.', info.frame?'Timeframe: '+info.frame:'No timeframe is visible on this page.'].join(' · ');
 }
 const where=/^(where am i|what (page|screen) am i on|what (can you|do you) see|summari[sz]e (this|my|the) (screen|page|workspace)|what(?:'s| is) on (my |this |the )?screen)$/.test(q);
 const result=/^(?:(?:show|summari[sz]e|recap|what (?:was|were|are)) )?(?:(?:the|my) )?(?:last (?:run|test|backtest|results?)|backtest results?)(?: results?)?$/.test(q);
 const setup=/^(?:(?:show|summari[sz]e|what(?:'s| is)) )?(?:(?:my|the|this) )?(?:current )?(?:setup|settings|timeframe|market|risk per trade|risk settings)$/.test(q);
 if(where||setup||result){
  if(result&&!info.tester)return null;
  if(setup&&!info.tester&&!info.market)return null;
  if(result)return info.result||'No completed backtest in this session.';
  return [info.page,info.section,info.market,info.frame,info.setup,where&&info.quote,where&&info.result].filter(Boolean).join(' · ');
 }
 if(/^(?:what can you do|help|commands)$/.test(q))return info.tester?
  'Ask for “my setup”, “last backtest” or “inspect Pine”. I can also run a backtest or help review a script.':
  'Ask “what can you see?”, “open Markets” or “open Astraea”. Use Library to add private research.';
 return null;
}
// Keep source names as plain text in the same saved chat message, never executable links.
function withSources(reply,sources){
 if(typeof reply!=='string'||!reply.trim()||!Array.isArray(sources))return reply;
 const names=[...new Set(sources.filter(x=>typeof x==='string').slice(0,5).map(x=>x.replace(/\s+/g,' ').trim().slice(0,120)).filter(Boolean))];
 return names.length?reply+'\n\nLibrary references: '+names.join(' · '):reply;
}
const documentCommand=q=>typeof q==='string'&&/^(?:please +)?(?:check|inspect|review|summari[sz]e|read) +(?:(?:the|my|this|uploaded|private) +)*(?:document|file|pdf)[?!. ]*$/i.test(q.trim());
window.AureumCompanionLibrary={compareSetupHistory,findDocumentSetup,setupDifferences,correctedDocument,correctedSetup,checkSetupEdit,setupEditField,reviseSetupCell,explainDocumentSetup,plainDocumentSection,scanDocumentSetups,checkComparedSetups,compareDocumentSetups,documentSetups,documentHeadingSetup,documentTableSetup,worksheetAnswer,mount,mountFiles:args=>{const view=mount({...args,filesOnly:true});return {load:view.ensure,dispose:view.dispose};},quickAnswer,withSources,documentCommand,sessionTools,strategySessionSnapshot,conditionLeaves,definitionRules,strategyGapSnapshot,compileStrategyDocument,checkStrategyConditions,matchStrategyBranches,strategyFrames,strategyHistory};
})();
