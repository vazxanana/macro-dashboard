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
 early:/\b(?:clos|exit|cut|tak)\w* (?:(?:my )?(?:winners?|profits?|trades?) )?(?:too )?early\b/,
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
const YES=/^(?:yes|yes please|yeah|yep|sure|ok|okay|confirm|do it|please do|(?:yes,? )?(?:remember|save|keep|count) (?:it|that))$/;
const NO=/^(?:no|nope|no thanks?|no thank you|don'?t|don'?t (?:remember|save|keep|count) (?:it|that|this)|not now|cancel|never ?mind)$/;
const NAME={goal:'goal',habit:'habit',mistake:'recurring mistake'};
// a statement about somebody else's trades, or the machine's, is never kept as the person's own
const OTHERS=/\b(?:the |my )?(?:bot|bots|council|obsidian|copier|algo|strategy|system)\b.{0,30}\b(?:did|keeps?|always|chas|mov|trad|clos|open|lost)|\b(?:he|she|they|my (?:friend|brother|sister|mate)) (?:keeps?|always|did|does|tends?|often)\b/;

function create({u,store,now=()=>Date.now(),other,forgetOther}){
 const KEY='aureum.saturn.coach.v1:'+u;
 let pending=null,last=null,shown=null,undo=null;
 const day=()=>{const d=new Date(now());return Math.round(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/DAY);};
 const when=n=>new Date(n*DAY).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'});
 const blank=()=>({items:[],paused:false,quiet:false,length:'normal',tone:'plain',next:1,told:0,declined:{}});
 function load(){
  const s=blank();
  try{const r=JSON.parse(store().getItem(KEY));if(r&&Array.isArray(r.items)){Object.assign(s,r);
   s.items=r.items.filter(i=>i&&NAME[i.kind]&&fit(i.text)&&Number.isInteger(i.id)).map(i=>({...i,days:(i.days||[]).filter(Number.isInteger),kept:(i.kept||[]).filter(Number.isInteger),works:fit(i.works)?i.works:''}));
   s.declined=r.declined&&typeof r.declined==='object'?r.declined:{};}}catch{}
  return s;
 }
 function save(s){try{store().setItem(KEY,JSON.stringify(s));return true;}catch{return false;}}
 const say=text=>({private:true,text});
 const failed=()=>say('I couldn’t save that on this device. Nothing changed.');
 const point=i=>{if(i)last={id:i.id,at:now()};return i;};
 const referred=s=>last&&now()-last.at<RECENT?s.items.find(i=>i.id===last.id):null;
 const line=(s,i,n)=>{const seen=i.days.filter(d=>d>day()-30).length,held=i.kept.filter(d=>d>day()-30).length;
  return n+'. '+NAME[i.kind]+' • “'+i.text+'” • you told me on '+when(i.at)+(seen?' • logged on '+seen+(seen===1?' day':' days')+' in 30':'')+(held?' • held on '+held+(held===1?' day':' days'):'')+(i.works?' • what helps: '+i.works:'')+(i.muted?' • no reminders':'');};
 const listing=(s,kind)=>{const rows=s.items.map((i,n)=>[i,n+1]).filter(([i])=>!kind||i.kind===kind);return rows.map(([i,n])=>line(s,i,n)).join('\n');};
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
  point(item);undo={id:item.id,at:now(),what:'add'};
  return say('Kept as a '+NAME[kind]+', on this device only: “'+text+'”.'+(s.items.length===1&&!s.quiet?' I may bring it up, at most once a day, when it fits what you are doing. Say “stop reminders” to turn that off.':'')+' Say “undo that” to drop it.');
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
 function log(s,item,held){
  if(s.paused)return say('My memory is paused, so I did not log that. Say “resume memory” first.');
  const list=held?item.kept:item.days,today=day();point(item);
  if(list.includes(today))return say('Today is already counted for “'+item.text+'”. I count days, not times.');
  const other=held?item.days:item.kept,at=other.indexOf(today),cleared=at>=0;if(cleared)other.splice(at,1);
  list.push(today);while(list.length>60)list.shift();if(!save(s))return failed();
  undo={id:item.id,at:now(),what:held?'kept':'days',cleared};
  const n=list.filter(d=>d>today-14).length,tail=' Say “undo that” if I have it wrong.';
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
 const ranked=s=>[...s.items].sort((a,b)=>seenDays(b)-seenDays(a)||(b.helpful||0)-(a.helpful||0)||a.id-b.id);
 function advice(s,ctx,topic){
  const f=facts(ctx),pick=topic?best(s,topic)[0]:ranked(s)[0];
  if(!pick){
   if(topic)return null;
   const older=(other?.()||[]).filter(x=>x.startsWith('goal'));
   if(older.length)return say('From your older learning list:\n'+older.join('\n')+'\nTell me what gets in the way, like “I keep chasing entries”, and I will coach on that.');
   return say('You have not told me a goal or a mistake to work from, so I have nothing personal to coach on. Tell me one, like “I keep chasing entries” or “I want to wait for confirmation”.');
  }
  point(pick);shown={id:pick.id,at:now(),why:'you asked for coaching, and this is '+(topic?'the kept line that fits what you named':seenDays(pick)?'the one you logged most in 14 days':'the oldest line you gave me')+'. You told me on '+when(pick.at)+'.'};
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
 function turn(raw,ctx={}){
  const text=clean(raw),q=text.toLowerCase();
  if(!q||q.length>240)return null;
  const s=load();let m;
  const bare=v=>v.replace(/^to /i,'');
  if(pending){
   const p=pending;pending=null;
   if(now()-p.at<(p.key?RECENT:WAIT)){
    if(YES.test(q)){
     if(p.type==='wipe')return wipe();
     const r=keep(s,p.kind,p.text);
     if(p.key){const i=s.items.find(x=>x.text===p.text);if(i&&!i.days.includes(day())){i.days.push(day());save(s);}}
     return r;
    }
    if(NO.test(q)){
     if(p.key){s.declined[p.key]=day();save(s);}
     return say(p.type==='wipe'?'Nothing was deleted.':'Okay, I did not keep it.');
    }
    if(p.type==='keep'&&(m=/^(?:no,? )?(?:actually|it'?s|it is|more like)[,:]? (.+)$/i.exec(text)))return propose(s,p.kind,m[1]);
   }
  }
  // ---- seeing ----
  if(/^(?:what (?:do|have) you (?:know|remember(?:ed)?|learned|learnt|kept|got|have)(?: (?:about|on) me)?(?: so far)?|what'?s in your memory|show (?:me )?(?:my |your |the )?(?:coach(?:ing)? )?memory)$/.test(q)&&(s.items.length||!other)||/^(?:what (?:do|have) you (?:know|learned|learnt)(?: about me)|show (?:me )?(?:my )?coach(?:ing)? memory|what do you know about me)$/.test(q)){
   const rows=listing(s),extra=other?.()||[];
   const state=(s.paused?'\nMemory is paused.':'')+(s.quiet?'\nReminders are off.':'');
   if(!rows&&!extra.length)return say('Nothing yet. I keep only what you tell me or confirm.'+state);
   return say((rows?'What you told me or confirmed, kept on this device:\n'+rows:'I hold no goals or mistakes you gave me in these talks.')+(extra.length?'\nOlder learning records:\n'+extra.join('\n'):'')+state+'\nSay “forget number 1”, “change number 1 to …”, “pause memory” or “forget everything about me”.');
  }
  if(m=/^(?:what are|show(?: me)?|list) (?:my )?(?:recurring |repeated |usual |biggest )?(goals?|habits?|mistakes?|weaknesses)$|^what (?:mistakes do i (?:keep )?(?:make|making|repeat(?:ing)?)|am i working on)$/.exec(q)){
   const w=m[1]||(/mistake/.test(q)?'mistake':''),kind=/weak|mistake/.test(w)?'mistake':/habit/.test(w)?'habit':/goal/.test(w)?'goal':null;
   if(!s.items.length&&other)return null;
   const rows=listing(s,kind);
   return say(rows||'I have no '+(kind?NAME[kind]:'line')+' of yours. I keep only what you tell me or confirm.');
  }
  if(/^(?:why (?:did you (?:say|tell me|bring up|mention|show)(?: me)? (?:that|this|it)|(?:did|does) (?:that|this)(?: message| reminder)? (?:appear|come up|show up)|are you (?:saying|telling me) (?:that|this))|why (?:that|this) (?:reminder|message)|how do you know (?:that|this))$/.test(q)){
   if(shown&&now()-shown.at<36e5){const i=s.items.find(x=>x.id===shown.id);return say((i?'About “'+i.text+'”: ':'')+shown.why);}
   const i=referred(s);return i?say('“'+i.text+'” is there because you told me or confirmed it on '+when(i.at)+'.'):null;
  }
  // ---- controls ----
  if(/^(?:forget|delete|erase|wipe|clear) (?:everything|all)(?: (?:you (?:know|have|remember|kept|learned)))?(?: (?:about|on) me)?$|^(?:forget|delete|erase|wipe|clear) (?:all )?(?:my|your) (?:coach(?:ing)? )?memory(?: of me)?$/.test(q)){
   pending={type:'wipe',at:now()};return say('This deletes every goal, habit and mistake I keep about you on this device, and it cannot be undone. Say “yes” to delete or “no” to keep.');
  }
  if(/^(?:pause|freeze|switch off|turn off|disable|stop) (?:your |the |my |coach(?:ing)? )*memory$|^(?:stop|don'?t) (?:remember(?:ing)?|keep(?:ing)?|learn(?:ing)?|sav(?:e|ing)) (?:things|anything|stuff)(?: about me)?(?: for now)?$|^stop remembering(?: about me)?$/.test(q)){
   s.paused=true;return save(s)?say('Memory paused: I keep and count nothing new, and send no reminders. What I already hold stays until you forget it. Say “resume memory” to go on.'):failed();
  }
  if(/^(?:resume|start|switch on|turn on|enable|unpause) (?:your |the |my |coach(?:ing)? )*memory(?: again)?$|^(?:start remembering|you can remember)(?: things)?(?: again)?$/.test(q)){
   s.paused=false;return save(s)?say('Memory is on again. I still keep only what you tell me or confirm.'):failed();
  }
  if(/^(?:(?:stop|disable|turn off|switch off|mute|no more) (?:all |the |your |proactive |coach(?:ing)? )*(?:reminders|messages|nudges|check[- ]?ins|interruptions|reminding me|interrupting(?: me)?)|(?:don'?t|do not) (?:remind|interrupt|message) me(?: again| anymore)?)$/.test(q)&&!/check/.test(q)){
   s.quiet=true;return save(s)?say('Reminders are off. I will only answer when you ask. Say “turn reminders on” to change that.'):failed();
  }
  if(/^(?:turn|switch) (?:your |the |coach(?:ing)? )*reminders (?:back )?on$|^(?:turn on|switch on|enable|resume) (?:your |the |coach(?:ing)? )*reminders$|^you can remind me(?: again)?$/.test(q)){
   s.quiet=false;return save(s)?say('Reminders are on: at most one a day, about something you asked me to keep, with the reason.'):failed();
  }
  if(m=/^(?:stop reminding me about|don'?t remind me about|no more reminders about) (.+)$/.exec(q)){
   const hit=/^(?:that|this|it)$/.test(m[1])?referred(s):best(s,m[1]).length===1?best(s,m[1])[0]:null;
   if(!hit)return null;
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
  if(/^(?:that'?s|that is|this is|you'?re|you are) (?:wrong|not true|not right|incorrect|not me)$/.test(q)){
   const i=referred(s);if(!i)return null;
   return say('Then I should not rely on “'+i.text+'”. Say “forget that” to delete it, or “it’s actually …” to correct it.');
  }
  if(m=/^(?:no,? )?(?:it'?s actually|actually it'?s|it should (?:say|be)|what i meant was)[,:]? (.+)$/i.exec(text)){
   const i=referred(s);if(!i||!fit(m[1]))return null;
   const old=i.text;i.text=m[1];return save(s)?say('Changed “'+old+'” to “'+m[1]+'”.'):failed();
  }
  // "delete number 1" alone is the notes' own command
  if((m=/^(?:forget|delete|remove|drop|erase) (.+)$/.exec(q))&&!/^(?:delete|remove|drop|erase) number /.test(q)){
   const t=m[1];let hit=null,n=/^(?:number|line|memory) (\d+)$/.exec(t);
   if(n)hit=s.items[n[1]-1];
   else if(/^(?:that|this|it)(?: one)?$/.test(t))hit=referred(s);
   else if(n=/^(?:the |my )?(?:(?:goal|habit|mistake|line|one|thing) (?:about|on|with) |what i said about )(.+)$/.exec(t)){
    const rows=best(s,n[1]);
    if(rows.length>1)return say('More than one line fits. Say which number:\n'+listing(s));
    hit=rows[0];
   }
   if(!hit)return null;
   s.items=s.items.filter(i=>i!==hit);last=shown=null;return save(s)?say('Forgotten: “'+hit.text+'”.'):failed();
  }
  // ---- how to talk, and what helped ----
  const coached=shown&&now()-shown.at<RECENT;
  if(m=/^(?:(?:when you coach me,? |from now on,? )(?:please )?(?:be )?|be |keep (?:it|your coaching) )(shorter|short|brief|briefer|gentler|gentle|kinder|softer|direct|more direct|blunt(?:er)?|more detailed|longer|normal)(?: with me| when you coach me)?$|^(too long|too harsh|too soft)$/.exec(q)){
   if(!coached&&!/coach|from now on/.test(q)&&!(referred(s)))return null;
   const w=m[1]||m[2];
   if(/short|brief|too long/.test(w))s.length='short';else if(/detail|longer/.test(w))s.length='normal';else if(/gent|kind|soft|harsh/.test(w)&&w!=='too soft')s.tone='gentle';else if(/direct|blunt|too soft/.test(w))s.tone='direct';else{s.length='normal';s.tone='plain';}
   return save(s)?say('Understood. My coaching will be '+(s.length==='short'?'short':'full')+(s.tone==='plain'?'':' and '+s.tone)+'.'):failed();
  }
  if(coached&&/^(?:that (?:helped|was (?:helpful|useful))|(?:very |that'?s )?(?:helpful|useful)|good (?:reminder|one|call))$/.test(q)){
   const i=s.items.find(x=>x.id===shown.id);if(!i)return null;
   i.helpful=(i.helpful||0)+1;i.unhelpful=0;return save(s)?say('Good. I will put this one first when more than one fits.'):failed();
  }
  if(coached&&/^(?:(?:that|it) (?:didn'?t|did not|doesn'?t|does not) help|(?:that (?:was|is) )?(?:not helpful|unhelpful|useless|annoying)|not useful|too much)$/.test(q)){
   const i=s.items.find(x=>x.id===shown.id);if(!i)return null;
   i.unhelpful=(i.unhelpful||0)+1;if(i.unhelpful>=2)i.muted=true;
   return save(s)?say(i.muted?'That is twice, so I will not bring up “'+i.text+'” by myself again.':'Noted. One more like that and I stop bringing it up. What would help instead? Start with “what helps is…”.'):failed();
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
  if(m=/^(?:please )?(?:remember|note|keep in mind|save)(?: that)?[,:]? (?:my (goal|habit|mistake|weakness) is )?((?:i|my) .+|.+)$/i.exec(text)){
   const v=m[2];
   // a plain "remember that …" stays a note; only goals, habits and trading mistakes are kept here
   if(!m[1]&&(!/^(?:i|i'm|my)\b/i.test(v)||!tagsOf(v.toLowerCase()).length&&!/\b(?:goal|habit|mistake|i (?:always|usually|keep|tend))\b/i.test(v)))return null;
   return keep(s,m[1]?(/weak|mistake/i.test(m[1])?'mistake':m[1].toLowerCase()):/\b(?:want|goal|trying|will)\b/i.test(v)?'goal':tagsOf(v.toLowerCase()).length?'mistake':'habit',v);
  }
  if(m=/^(?:my (goal|habit|mistake|weakness|bad habit|problem) is|(?:add|new) (goal|habit|mistake)|(goal|habit|mistake) ?:)[: ]+(.+)$/i.exec(text)){
   const w=(m[1]||m[2]||m[3]).toLowerCase(),v=m[4];
   if(w==='problem'&&!tagsOf(v.toLowerCase()).length)return null;
   return keep(s,/weak|mistake|bad|problem/.test(w)?'mistake':w,bare(v));
  }
  if(m=/^(?:i (?:want|need|would like|'?d like) to|i'?m (?:trying|working) (?:to|on)|i am (?:trying|working) (?:to|on)|help me (?:to )?(?=be |get better))[ ]*((?:get better at|stop|start|improve|work on|be more|wait|stick|follow|keep|journal|only|never|not) ?.*)$/i.exec(text)){
   if(!tagsOf(m[1].toLowerCase()).length)return null;
   return propose(s,'goal',m[1]);
  }
  if((m=/^(?:i (?:keep|always|usually|often|tend to|have a habit of|can'?t stop|struggle (?:with|to))|my (?:issue|trouble) is) (.+)$/i.exec(text))&&tagsOf(q).length){
   const v=m[1];return propose(s,/\b(?:always|usually|keep|tend)\b.*\b(?:journal|wait for|follow my|review)\b/i.test(q)?'habit':'mistake',v);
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
   return say('Days you logged, last 7 against the 7 before:\n'+s.items.map(i=>'“'+i.text+'” • '+(i.kind==='goal'?'held '+n(i.kept,7,0)+' against '+n(i.kept,14,7):'happened '+n(i.days,7,0)+' against '+n(i.days,14,7)+(i.kept.length?', held '+n(i.kept,7,0)+' against '+n(i.kept,14,7):''))).join('\n')+'\nThis counts only what you told me. A quiet week is not proof of a change.');
  }
  return null;
 }
 // one message a day at most, and only when something kept fits what is happening; '' otherwise
 function suggest(ctx={}){
  const s=load(),d=day();
  if(s.paused||s.quiet||pending||s.told===d)return '';
  const f=facts(ctx),market=String(ctx.market||'');
  // something seen in the person's own trades that is not kept yet is asked about, never written down
  for(const [key,tag,hit,why,text] of [
   ['over','overtrade',f.limit&&f.n>f.limit,'you have '+f.n+' trades of your own this session against your limit of '+f.limit,'going over my trade limit'],
   ['bare','stop',f.bare,'one of your own open trades has had no stop for a few minutes','trading without a stop']]){
   if(!hit||s.items.some(i=>tagsOf(i.text).includes(tag))||d-(s.declined[key]??-99)<30)continue;
   s.told=d;if(!save(s))return '';
   return propose(s,'mistake',text,'I am asking because '+why+'. ',key).text+' Say “stop reminders” to stop messages like this.';
  }
  const rows=ranked(s).filter(i=>!i.muted);
  for(const i of rows){
   const t=tagsOf(i.text),mk=marketOf(i.text.toLowerCase());
   const why=f.loss&&t.some(x=>['revenge','chase','overtrade','size'].includes(x))?'your last trade closed at a loss a few minutes ago':
    f.bare&&t.includes('stop')?'one of your open trades has no stop':
    f.limit&&f.n>=f.limit&&t.includes('overtrade')?'you are at '+f.n+' of your '+f.limit+' trades today':
    f.on&&!f.n&&(seenDays(i)>=2||i.kind==='goal')?'your session is on and you have not traded yet':
    mk&&mk===market?'the chart you are on is the market this line names':'';
   if(!why)continue;
   s.told=d;if(!save(s))return '';
   point(i);shown={id:i.id,at:now(),why:'you told me on '+when(i.at)+', and '+why+'.'};
   return (s.tone==='gentle'?'A gentle reminder: ':'Reminder: ')+'“'+i.text+'”.'+(i.works?' You said this helps: '+i.works+'.':'')+'\nWhy now: '+why+', and you asked me to keep this on '+when(i.at)+'.'+(s.length==='short'?'':' Say “that helped”, “not helpful” or “stop reminders”.');
  }
  return '';
 }
 // every message passes here first: a yes or no answers only the question just before it
 function heard(raw){const q=clean(raw).toLowerCase();if(!/^undo(?: that| it)?$/.test(q))undo=null;if(pending&&!YES.test(q)&&!NO.test(q)&&!/^(?:no,? )?(?:actually|it'?s|it is|more like)\b/.test(q))pending=null;}
 // the talk was cleared: a question waiting for yes or no goes with it
 return {turn,suggest,heard,asking:()=>!!pending,release(){pending=last=shown=undo=null;}};
}
const api={create,tagsOf};
if(typeof module==='object'&&module.exports)module.exports=api;else root.AureumSaturnCoach=api;
})(typeof window!=='undefined'?window:globalThis);
