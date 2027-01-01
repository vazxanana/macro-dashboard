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
    return {q,rest,found,markets,monthly,known,not,range,vague:VAGUE.test(q)};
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
  // A narrow follow-up reads the previous market again. Do not treat a drawing
  // command, a negated clause or a new market as a question about that market.
  function zoneQuestion(text,d){
    if(typeof text!=='string'||text.length>180)return null;
    const frames=[];
    let q=text.toLowerCase().trim().replace(/’/g,"'").replace(/[?.!]+$/,'').replace(/\s+/g,' ')
      .replace(/^(?:and |so )?(?:please |can you |could you )?/,'');
    if(q.includes('@')||!/\b(?:supply|demand|zones?)\b/.test(q)||/^(?:supply|demand|zones?)$/.test(q))return null;
    for(const [frame,re] of FRAMES)q=q.replace(re,()=>{if(!frames.includes(frame))frames.push(frame);return '@';});
    const scope='@(?:(?:, ?| (?:and|vs|versus|with|to) )@)*';
    q=q.replace(new RegExp(' (?:on|across|for|between) (?:the )?(?:'+scope+'|(?:all |these |the )?time ?frames)$'),'')
      .replace(new RegExp('^compare (?:the )?'+scope+' '),'compare ');
    if(!/^(?:(?:where(?:'s| is| are)|compare|explain|how far (?:is|are)|what(?:'s| is| are)|which|do|does|what about|how about) (?:the )?)?(?:nearest |closest )?(?:(?:supply(?: and demand)?|demand(?: and supply)?)(?: zones?)?|zones?)(?: (?:overlap|is closest|is nearest|are closest|are nearest|from price))?$/.test(q))return null;
    if(frames.length>6)return {unclear:true};
    const sides=['demand','supply'].filter(side=>q.includes(side));
    return {market:d.market,bare:true,show:'zones',sides:sides.length?sides:['demand','supply'],
      ask:{markets:[d.market],frames:frames.length?sorted(frames):d.reads.map(x=>x.f),draw:false,order:false}};
  }
  function levelQuestion(text,d,prior){
    if(typeof text!=='string'||text.length>180||text.includes('@'))return null;
    const frames=[];
    let q=text.trim().toLowerCase().replace(/’/g,"'").replace(/[?.!]+$/,'').replace(/\s+/g,' ')
      .replace(/^(?:and |so )?(?:please |can you |could you )?/,'');
    for(const [f,re] of FRAMES)q=q.replace(re,()=>{if(!frames.includes(f))frames.push(f);return '@';});
    const scope='@(?:(?:, ?| (?:and|vs|versus|with|to) )@)*';
    q=q.replace(new RegExp(' (?:on|across|for|between) (?:the )?(?:'+scope+'|(?:all |these |the )?time ?frames)$'),'')
      .replace(new RegExp('^compare (?:the )?'+scope+' '),'compare ');
    let mode='distance',sides;
    if(prior&&/^(?:which (?:one|level|time ?frame) (?:is (?:nearest|closest)|has (?:the )?most touches)|how many touches|how far (?:are they|is it)|(?:what about |how about )?(?:the )?other side|compare both sides)$/.test(q)){
      mode=q.includes('touches')?'touches':'distance';
      if(q.endsWith('other side')&&prior.length!==1)return {ambiguousSide:true};
      sides=q.endsWith('other side')?[prior[0]==='support'?'resistance':'support']:
        q==='compare both sides'?['support','resistance']:prior;
    }else{
      if(!/^(?:(?:where(?:'s| is| are)|compare|explain|how far (?:is|are)|what(?:'s| is| are)|which|what about|how about) (?:the )?)?(?:nearest |closest )?(?:support(?: and resistance)?|resistance(?: and support)?|s\/r)(?: levels?)?(?: (?:is closest|is nearest|from price|has (?:the )?most touches))?$/.test(q))return null;
      if(!prior&&!frames.length&&/^(?:support|resistance|s\/r)$/.test(q))return null;
      sides=['support','resistance'].filter(side=>q.includes(side)||q.includes('s/r'));
      if(q.endsWith('touches'))mode='touches';
    }
    if(frames.length>6)return {unclear:true};
    return {market:d.market,bare:true,show:'levels',sides,mode,context:d.context,
      ask:{markets:[d.market],frames:frames.length?sorted(frames):d.reads.map(x=>x.f),draw:false,order:false}};
  }
  function changeQuestion(text,d){
    if(typeof text!=='string'||text.length>160||text.includes('@'))return null;
    let q=text.trim().toLowerCase().replace(/’/g,"'").replace(/\s+/g,' ').replace(/[?.!]+$/,'')
      .replace(/^(?:and |so )?(?:please |can you |could you )?/,'')
      .replace(/ since (?:then|last time|(?:the |your |our )?(?:last|previous) (?:reading|check|comparison))$/,'');
    const frames=[];
    for(const [f,re] of FRAMES)q=q.replace(re,()=>{frames.push(f);return '@';});
    const topic=/^(?:what(?:'s| has)? changed|what moved|show (?:me )?(?:only )?(?:the )?changes|anything new|what(?:'s| is) different)(?: (?:in|with|to|for) (?:the )?(supply|demand|zones|levels|support|resistance|invalidation|structure)(?: zones?| levels?)?)?(?: (?:on|for|across) (?:the )?@(?: (?:and|vs) @)*)?$/.exec(q);
    const specific=/^(?:has|have|did) (?:the )?(supply|demand|zones|levels|support|resistance|invalidation|structure)(?: zones?| levels?)? (?:change|changed|move|moved)(?: on @)?$/.exec(q);
    if(!topic&&!specific)return null;
    const read=d.reads.map(x=>x.f);
    if(frames.some(f=>!read.includes(f)))return {missingFrame:true};
    return {ask:{markets:[d.market],frames:read,draw:false,order:false},market:d.market,bare:true,changed:true,
      changes:{topic:(topic||specific)[1]||'all',frames:frames.length?frames:read}};
  }
  // Keep the original two snapshots intact while narrowing a comparison.
  // An ordinary "what changed?" still asks for a fresh reading.
  function priorityRequest(text,s){
    if(!s.previous||s.scope?.topic!=='compound'||s.readFocus?.show!=='compound')return null;
    const cmd=text.replace(/^(?:so |and )/,'').replace(/(?: in (?:the |that )?comparison)?(?: and why)?$/,'');
    const view=mode=>({topic:'priority',mode});
    if(/^(?:which (?:time ?frames?|intervals?|charts?) (?:need(?:s)? (?:attention|review)|should i (?:check|review)(?: first)?)|what should i (?:check|review) first|show (?:the )?review priorities)$/.test(cmd))return view('review');
    if(/^(?:which (?:time ?frames|intervals|charts|pairs) (?:disagree|conflict|clash)(?: now)?|where (?:is|are) (?:the conflicts?|the disagreement)|why (?:do they disagree|don't they agree))$/.test(cmd))return view('open');
    if(/^(?:which (?:pairs|time ?frames) (?:started to disagree|started disagreeing|now disagree)|(?:which|what) conflicts are new|show (?:the )?new conflicts)$/.test(cmd))return view('new');
    if(/^(?:which (?:pairs|time ?frames) (?:still disagree|kept disagreeing)|which conflicts (?:remain|persisted)|show (?:the )?persistent conflicts)$/.test(cmd))return view('persistent');
    if(/^(?:which (?:pairs|time ?frames) (?:stopped disagreeing|agree again)|which (?:conflicts|disagreements) (?:were resolved|ended)|show (?:the )?resolved conflicts)$/.test(cmd))return view('resolved');
    if(/^(?:which (?:intervals|time ?frames) (?:cannot|can't|couldn't) (?:be compared|i compare)|show (?:the )?excluded (?:intervals|time ?frames))$/.test(cmd))return view('excluded');
    const ids=[];
    let named=cmd;
    for(const [f,re] of FRAMES)named=named.replace(re,()=>{ids.push(f);return '@';});
    if(!/^(?:why (?:review |check )?@|why (?:does|did) @ (?:need review|disagree|conflict)|which (?:intervals|time ?frames) (?:disagree|conflict) with @)$/.test(named))return null;
    if(!s.data.reads.some(x=>x.f===ids[0]))return {missingFrame:true};
    return {...view(named.startsWith('which ')?'open':'one'),frames:ids};
  }
  function recordedChange(q,s){
    if(q.length>180||q.includes('@'))return null;
    const text=q.replace(/’/g,"'").replace(/[?.!]+$/,'').replace(/^(?:please |can you |could you )/,'');
    const bare=text.replace(/(?: (?:in|from|using) (?:that|the (?:last|same|recorded)) comparison|,? without (?:refreshing|a refresh|reading again))$/,'');
    const explicit=bare!==text;
    const priority=priorityRequest(bare,s);
    if(priority)return priority;
    if(!explicit&&(!s.previous||!/^(?:and|what about|how about|show|repeat|recap|just|only|include|go back to) /.test(text)))return null;
    if(explicit){
      const change=changeQuestion(bare,s.data);
      if(change)return change.missingFrame?change:change.changes;
    }
    const current=s.deltaFocus||s.scope||{topic:'all'};
    if(/^(?:repeat|recap|show) (?:the |that |my )?(?:last )?comparison$/.test(bare))return s.scope||{topic:'all'};
    if(/^(?:show|repeat|recap) (?:those|these|the same) changes$/.test(bare))return current;
    if(/^(?:show|include|go back to) all (?:the )?time ?frames$/.test(bare)&&(explicit||s.deltaFocus))
      return {...current,frames:s.data.reads.map(x=>x.f),named:false};
    const frames=[];
    let request=bare;
    for(const [f,re] of FRAMES)request=request.replace(re,()=>{frames.push(f);return '@';});
    const part=/^(and|what about|how about|show me|show|just|only) (?:the )?(?:(supply|demand|zones|levels|support|resistance|invalidation|structure)(?: zones?| levels?)?(?: (?:on|for|across) (?:the )?(@(?: (?:and|vs) @)*))?|(@(?: (?:and|vs) @)*)(?: (supply|demand|zones|levels|support|resistance|invalidation|structure)(?: zones?| levels?)?)?)$/.exec(request);
    if(!part)return null;
    if(!explicit&&part[1].startsWith('show'))return null;
    if(!explicit&&frames.length&&part[1]!=='only'&&part[1]!=='just'&&!s.deltaFocus)return null;
    if(frames.some(f=>!s.data.reads.some(x=>x.f===f))||new Set(frames).size!==frames.length)return {missingFrame:true};
    const topic=part[2]||part[5];
    const scope=topic?{topic,frames:current.frames}:{...current};
    if(frames.length){scope.frames=frames;scope.named=scope.topic==='direction'&&frames.length===1;}
    return scope;
  }
  function directionChangeQuestion(q,s){
    if(q.length>140||q.includes('@'))return null;
    q=q.replace(/[?.!]+$/,'').replace(/^(?:and |so )?(?:please )?/,'');
    const ids=[];
    for(const [f,re] of FRAMES)q=q.replace(re,()=>{ids.push(f);return '@';});
    const named=/^(?:why did|did) (?:the )?@ (?:flip|reverse|change(?: direction)?|turn (?:bullish|bearish))$/.test(q);
    const group=/^which (?:time ?frames?|charts?|ones?) (?:have |has )?(changed(?: direction)?|flipped|reversed|stayed the same|held (?:their|its) direction|turned bullish|turned bearish)(?: and why)?$/.exec(q);
    if(!named&&!group&&!(s.previous&&/^(?:why did (?:it|they) (?:flip|change direction|reverse)|what explains (?:that|the) (?:flip|reversal|direction change))$/.test(q)))return null;
    const mode=/bullish/.test(q)?'up':/bearish/.test(q)?'down':/stayed|held/.test(q)?'steady':/flip|revers/.test(q)?'flip':'changed';
    return {topic:'direction',mode,named,frames:named?ids:s.scope?.frames||s.data.reads.map(x=>x.f)};
  }
  function closeQuestion(q,s){
    if(q.length>140||q.includes('@'))return null;
    q=q.replace(/[?.!]+$/,'').replace(/^(?:and |so )?(?:please )?/,'').replace(/ since (?:then|last time|the last reading)$/,'');
    const ids=[];
    for(const [f,re] of FRAMES)q=q.replace(re,()=>{ids.push(f);return '@';});
    const named=/^(?:(?:did|has) (?:the )?@ (?:close|closed|print a new candle|get a new close)|how many (?:new )?@ (?:bars|candles) (?:have )?closed|(?:check|show|explain) (?:the )?@ (?:candle history|closed candles|candle gaps))$/.test(q);
    const group=/^(?:which (?:ones|time ?frames|charts) (?:have |had )?(?:new closes|new candles|closed|candle gaps|revised candles)|(?:show|compare|check) (?:the )?(?:new closes|closed candle counts|candle gaps|candle continuity)|how many (?:new )?(?:bars|candles) (?:have )?closed|which (?:candle|time ?frame) (?:set|supplied) the reference (?:price|close))$/.test(q);
    if(!named&&!group)return null;
    return {topic:'continuity',frames:named?ids:s.data.reads.map(x=>x.f)};
  }
  // An explanation of a past split must keep both bars from that reading.
  // “Read again” and unqualified requests for current alignment stay live.
  function splitQuestion(q,s){
    if(q.length>150||q.includes('@'))return null;
    let text=q.replace(/[.!?]+$/,'').replace(/^(?:(?:and|so|please)[, ]+)+/,'')
      .replace(/ (?:in|from) (?:the |that )?(?:last |recorded )?(?:reading|comparison)$/,'');
    const frames=[];
    for(const [f,re] of FRAMES)text=text.replace(re,()=>{frames.push(f);return '@';});
    if(/^(?:compare (?:the )?(?:last two |both )?alignment maps|what (?:has )?changed (?:in|on) (?:the )?alignment map|did (?:the )?alignment improve)$/.test(text))
      return {mapChange:'all'};
    if(s.split&&/^(?:what changed (?:for|in) (?:that|this) pair|which (?:one|side) (?:changed|flipped)|did (?:this|that) pair (?:flip|change))$/.test(text))
      return {mapChange:'pair',frames:s.split};
    const shift=/^(?:show|explain|list|only|show only) (?:the )?(new|resolved|persistent|unconfirmed|reversed|unchanged) (?:adjacent )?(splits|conflicts|pairs)$/.exec(text);
    if(shift&&(s.ladder?.changes||text.includes('adjacent '))&&(!['unchanged','reversed'].includes(shift[1])||shift[2]==='pairs'))
      return {mapChange:shift[1]};
    if(s.ladder?.changes){
      const delta=/^(?:(?:explain|show|inspect) )?(?:the )?(first|last|next|previous|second|third|\d{1,2}) (?:map change|pair change|comparison pair)$/.exec(text);
      if(delta)return {mapChange:s.ladder.changes,delta:delta[1]};
    }
    if(/^(?:where (?:does|did) (?:the )?alignment (?:break|break down|stop)|(?:show|explain|map)(?: me)? (?:the )?(?:alignment map|time ?frame alignment|direction ladder)|which (?:time ?frames|intervals) (?:were aligned|agreed|lined up)|which (?:adjacent|neighbouring|neighboring) (?:pairs|time ?frames) (?:agree|disagree|conflict))$/.test(text))
      return {ladder:true};
    if(/^(?:which (?:time ?frame|interval) (?:confirmed last|confirmed most recently|had the (?:latest|most recent) break)|(?:show|explain)(?: me)? (?:the )?(?:break chronology|order of (?:the )?breaks))$/.test(text))
      return {chronology:true};
    const pick=/^(?:(?:show|explain|compare|inspect)(?: me)? )?(?:the )?(first|last|next|previous|second|third|\d{1,2}) (?:adjacent )?(split|conflict|aligned pair|matching pair)$/.exec(text);
    if(pick&&(s.ladder||text.includes('adjacent ')))return {pick:pick[1],same:pick[2].endsWith('pair')};
    if(s.split&&/^(?:which (?:one |of them )?confirmed (?:first|last)|which break (?:came first|was later)|how far apart were (?:the|their) breaks)$/.test(text))
      return {frames:s.split,timing:true};
    if(/^(?:(?:why )?did (?:the )?@ and (?:the )?@ (?:disagree|agree|clash|conflict|line up)|(?:why )?did (?:the )?@ (?:disagree|agree|clash|conflict) with (?:the )?@|(?:explain|show me) (?:the )?(?:split|disagreement|conflict|clash) between (?:the )?@ and (?:the )?@)$/.test(text))return {frames};
    if(/^which (?:ones|charts?|time ?frames?) (?:went against|opposed|disagreed with|agreed with|confirmed) (?:the )?@$/.test(text))return {anchor:frames[0]};
    if(!s.split)return null;
    const eventRequest=event=>({frames:s.split,mapChange:'thresholds',event});
    const id=x=>Number(x)||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(x);
    if(/^(?:break down (?:that|this) (?:old level )?event|what happened inside (?:that|this) event|show (?:the )?(?:lower timeframe|smaller|inner) candles|do the smaller candles match|reconcile (?:that|this) event)$/.test(text))
      return eventRequest({inside:'list'});
    const inner=/^(?:(?:show|inspect|explain) (?:the )?)?(?:(first|last|next|previous|this|that|highest|lowest) )?(inner|smaller) (candle|close|touch|break|return)(?: (?:number )?(\d{1,5}|[a-z]+))?$/.exec(text);
    if(inner&&!(inner[1]&&inner[4]))return eventRequest({inside:'pick',move:inner[1],kind:inner[3],n:inner[4]?id(inner[4]):undefined});
    if(/^(?:show (?:the )?missing inner candles|which inner candles (?:are|were) missing)$/.test(text))return eventRequest({inside:'missing'});
    if(/^(?:show|open|inspect) (?:the )?(?:old level )?event (?:for|on) (?:that|this) (?:inner|smaller) candle$/.test(text))return eventRequest({inside:'event'});
    if(/^(?:show|list|review|order|explain) (?:me )?(?:the )?(?:old|previous)[ -]level (?:events|timeline|candles)$/.test(text))return eventRequest({list:true});
    const event=/^(?:(?:inspect|explain|show|review) (?:the )?)?(?:(first|last|next|previous|this|that) )?(?:(@) )?(?:old|previous)[ -]level (event|touch|return|break|close)(?: (?:number )?(\d{1,4}|one|two|three|four|five|six|seven|eight|nine|ten))?$/.exec(text);
    const sequences=/^(?:show|list|review|count|filter) (?:me )?(?:the |only )?(?:(@) )?(?:(completed|unresolved|interrupted) )?(?:old[ -]level |break and return |break to return )sequences$/.exec(text);
    if(sequences)return eventRequest({sequence:'list',frame:frames[0],filter:sequences[2]});
    const sequence=/^(?:(?:show|inspect|explain) (?:the )?)?(?:(first|last|next|previous|this|that|longest|shortest) )?(?:(@) )?old[ -]level sequence(?: (?:number )?(\d{1,4}|[a-z]+))?$/.exec(text);
    if(sequence&&!(sequence[1]&&sequence[3]))return eventRequest({sequence:'select',frame:frames[0],move:sequence[1],n:sequence[3]?id(sequence[3]):undefined});
    const contrast=/^compare (?:the )?old[ -]level sequences? (\d{1,4}|[a-z]+) (?:and|with|to|versus|vs) (\d{1,4}|[a-z]+)$/.exec(text);
    if(contrast)return eventRequest({sequence:'compare',ids:contrast.slice(1).map(id)});
    if(/^(?:which events closed during that sequence|what happened on the other timeframe during that sequence)$/.test(text))
      return eventRequest({sequence:'during'});
    if(/^(?:show|inspect|explain) (?:the )?(break|return) (?:from|in|of) that sequence$/.test(text))
      return eventRequest({sequence:text.includes('break')?'break':'return'});
    if(event&&!(event[1]&&event[4]))return eventRequest({move:event[1],frame:frames[0],kind:event[3],n:event[4]?id(event[4]):undefined});
    const compare=/^compare (?:the )?(?:old|previous)[ -]level events? (\d{1,4}|[a-z]+) (?:and|with|to|versus|vs) (\d{1,4}|[a-z]+)$/.exec(text);
    if(compare)return eventRequest({ids:compare.slice(1).map(id)});
    if(/^(?:what (?:else )?closed (?:with it|at the same time)|which (?:other )?(?:events|candles) overlapped (?:that|it|that event))$/.test(text))
      return eventRequest({related:text.startsWith('what')?'same':'overlap'});
    if(/^(?:compare (?:the |their )?(?:two |last two )?(?:invalidation maps|protected levels over time|closing ranges)|how (?:did|have) (?:their |the )?(?:protected levels|invalidation levels|closing range) (?:change|changed)|did (?:the |their )?(?:common |shared )?closing range (?:widen|narrow|change))$/.test(text))
      return {frames:s.split,mapChange:'thresholds'};
    const old=/^(?:did (?:either|both|they|@|the (?:higher|lower|faster|slower) one) (?:break|cross|touch|close beyond) (?:the |its |their )?(?:old|previous|earlier) (?:levels?|thresholds?)|which (?:old|previous) (?:levels?|thresholds?) (?:held|broke)|check (?:the |their )?(?:old|previous) (?:levels?|thresholds?))$/.test(text);
    if(old)return {frames:s.split,mapChange:'thresholds',observed:true,frame:frames[0]||(/higher|slower/.test(text)?s.split[0]:/lower|faster/.test(text)?s.split[1]:null)};
    if(/^(?:which (?:side|one|reading|time ?frame) (?:is|was) (?:closer|closest|nearer|nearest) to invalidation|compare (?:their |the )?(?:invalidation distances|protected levels)|how far (?:away )?(?:are|were) (?:they|both) from invalidation)$/.test(text))
      return {frames:s.split,scenario:'distance'};
    if(/^(?:what (?:close|range|closing range) (?:keeps|would keep) (?:both|the split|the conflict|both readings) (?:alive|valid|intact)|where (?:can|could) both (?:hold|survive)|show (?:the )?invalidation map)$/.test(text))
      return {frames:s.split,scenario:'range'};
    const hypothetical=/^(?:what (?:if|would happen if)|suppose) (both|both time ?frames|they|only @|@|the (?:higher|lower|faster|slower) (?:one|time ?frame)) (?:close|closes|closed) (?:at |on )?((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)$/.exec(text);
    if(hypothetical){
      const subject=hypothetical[1];
      const frame=frames[0]||(/higher|slower/.test(subject)?s.split[0]:/lower|faster/.test(subject)?s.split[1]:null);
      return {frames:s.split,scenario:'price',frame,price:Number(hypothetical[2].replace(/,/g,''))};
    }
    const focus=/^(?:(?:what|how) about|explain|show me|what invalidates) (?:the )?(higher|lower|faster|slower) (?:one|time ?frame|chart)$/.exec(text);
    if(focus)return {frames:s.split,focus:/^(higher|slower)$/.test(focus[1])?0:1};
    if(/^(?:what would (?:settle|resolve|end) (?:that|this|their|the) (?:disagreement|split|clash|conflict)|why did they disagree|what would invalidate (?:each|either) (?:one|reading)|repeat that comparison)$/.test(text))
      return {frames:s.split};
    return null;
  }
  function alignmentChanges(s,request){
    const d=s.data,b=s.previous;
    if(!b)return {ok:false,text:'I need two saved readings. Ask “what changed?” first, then “compare the alignment maps”.'};
    if(b.market!==d.market||b.panel!==d.panel||b.replay!==d.replay||b.ref>d.ref||
       b.reference?.frame!==d.reference?.frame||b.reference?.delayed||d.reference?.delayed)
      return {ok:false,text:'These readings have different chart contexts or unreliable reference prices. Read the same chart again.'};
    const sorted=rows=>rows.map(x=>x.f).sort((x,y)=>SEC[y]-SEC[x]);
    const old=sorted(b.reads),now=sorted(d.reads),pairs=[];
    // Compare only edges that existed in both maps. Never bridge a missing frame.
    const edges=request.frames?[request.frames]:now.slice(1).map((f,i)=>[now[i],f]);
    for(const frames of edges){
      const [h,l]=frames,tag=LABEL[h]+' / '+LABEL[l];
      const states=frames.map(f=>{
        const prev=b.reads.find(x=>x.f===f),cur=d.reads.find(x=>x.f===f);
        let issue=!prev||!cur?'interval missing':checkHistory(prev,cur);
        if(!issue&&(!prev.r.way||!cur.r.way))issue='unconfirmed direction';
        if(!issue&&prev.r.way!==cur.r.way&&(prev.r.asOf===cur.r.asOf||cur.r.brokeAt<=prev.r.asOf))
          issue='direction changed without a new confirmed break';
        return {f,issue,was:prev?.r.way,is:cur?.r.way,cur};
      });
      const errors=states.filter(x=>x.issue).map(x=>LABEL[x.f]+' '+x.issue);
      if(!request.frames&&old.includes(h)&&old.includes(l)&&old.indexOf(l)!==old.indexOf(h)+1)errors.push('not previously adjacent');
      if(errors.length){
        pairs.push({frames,key:'unconfirmed',line:tag+' — cannot compare. '+errors.join(', ')+'.'});
        continue;
      }
      const [a,z]=states,prior=a.was!==z.was,current=a.is!==z.is;
      const flips=states.filter(x=>x.was!==x.is);
      const key=current?(prior?'persistent':'new'):prior?'resolved':'aligned';
      const label={persistent:'Still split',new:'New split',resolved:'Resolved split',aligned:'Still aligned'}[key];
      const detail=states.map(x=>LABEL[x.f]+' '+way(x.was)+(x.was===x.is?' held':' → '+way(x.is)+' at '+stamp(x.cur.r.brokeAt+SEC[x.f],d.ref)+' UTC')+
        (x.cur.r.crossed?' (protected level challenged)':'')).join(', ');
      pairs.push({frames,key,flips:flips.length,line:tag+' — '+label+'. '+(flips.length===2?'Both reversed. ':'')+detail+'.'});
    }
    const mode=request.mapChange;
    const matches=pairs.filter(p=>mode==='all'||mode==='pair'||(mode==='reversed'?p.flips===2:mode==='unchanged'?p.flips===0:p.key===mode));
    const lines=['Saved alignment, '+stamp(b.ref)+' → '+stamp(d.ref)+' UTC. No refresh.'];
    if(request.delta){
      const last=s.ladder.index;
      const i=({first:1,last:matches.length,next:(last??0)+1,previous:(last??(matches.length+1))-1,second:2,third:3})[request.delta]??Number(request.delta);
      if(!matches[i-1])return {ok:false,text:'Choose a pair from 1 to '+matches.length+'. The selected pair is unchanged.'};
      s.ladder.index=i;s.split=matches[i-1].frames;
      lines.push(i+' of '+matches.length+'. '+matches[i-1].line);
    }else if(mode==='pair')lines.push(matches[0].line);
    else{
      const count=key=>pairs.filter(p=>p.key===key).length;
      const net=count('resolved')-count('new');
      lines.push('Adjacent pairs — '+count('new')+' new split'+(count('new')===1?'':'s')+', '+count('resolved')+' resolved, '+count('persistent')+' persistent. '+count('unconfirmed')+' unavailable.');
      if(pairs.length>count('unconfirmed'))lines.push(!net?'No net change in comparable splits.':Math.abs(net)+(net>0?' fewer':' more')+' comparable split'+(Math.abs(net)===1?'':'s')+'.');
      const dropped=old.filter(f=>!now.includes(f));
      if(dropped.length)lines.push('Absent from the newer map — '+dropped.map(f=>LABEL[f]).join(', ')+'.');
      matches.forEach((p,i)=>lines.push((i+1)+'. '+p.line));
      if(!matches.length)lines.push('No matching pairs.');
      else lines.push('Say “explain the first comparison pair”.');
      s.ladder={changes:mode};
      s.split=null;
    }
    return {ok:true,text:lines.join('\n')};
  }
  // Static invalidation rules only. A shared test price does not imply
  // simultaneous closes, a future swing update or a confirmed reversal.
  // Compare only this pair's own closed bars against its earlier fixed levels.
  // A sequence starts with an observed close beyond the saved level. An
  // incomplete prefix cannot establish the time of the original break.
  function thresholdSequences(s,d,op,events,brief,reply,fail){
    const runs=[],active=new Map();
    for(const e of events){
      let r=active.get(e.f);
      if(r&&(!e.continuous||r.last.end!==e.c.time)){
        r.status='interrupted';
        active.delete(e.f);r=null;
      }
      if(e.break){
        if(!r){
          const known=e.continuous&&(e.previous-e.price)*Math.sign(e.way)>=0;
          r={n:runs.length+1,f:e.f,start:e,last:e,count:0,known,status:'unresolved'};
          runs.push(r);active.set(e.f,r);
        }
        r.count++;r.last=e;
      }else if(r&&e.return){
        r.back=e;r.status='completed';active.delete(e.f);
      }
    }
    for(const r of active.values()){
      // The next bar can be missing and the next available candle can be
      // wholly inside, yielding no tagged event on this frame.
      if(d.reads.find(x=>x.f===r.f).r.asOf>r.last.c.time)r.status='interrupted';
    }
    if(!runs.length)return fail('No observed closes beyond the previous levels in this pair.');
    const cursor=s.thresholdSequence;
    const prior=cursor?.data===d&&cursor.previous===s.previous&&cursor.frames===s.split?cursor:null;
    const duration=r=>r.known&&r.back?r.back.end-r.start.end:null;
    const row=r=>'Sequence '+r.n+' • '+LABEL[r.f]+' • '+r.count+' consecutive observed '+(r.count===1?'close':'closes')+
      ' beyond from event '+r.start.n+(r.known?'':' (start unconfirmed)')+
      (r.back?' to return event '+r.back.n+(duration(r)!=null?' after '+duration(r)+' seconds':''):
        r.status==='interrupted'?' • interrupted by a gap':' • unresolved at last close')+'.';
    const remember=(frame,filter,n)=>{s.thresholdSequence={data:d,previous:s.previous,frames:s.split,frame,filter,n};};
    if(op.sequence==='compare'){
      const [a,b]=op.ids.map(n=>runs[n-1]);
      if(!a||!b||a===b)return fail('Choose two different sequence numbers from 1 to '+runs.length+'.');
      const x=duration(a),y=duration(b);
      const order=a.start.end===b.start.end?'First observed outside closes were simultaneous.':
        'Sequence '+(a.start.end<b.start.end?a:b).n+' had the earlier observed outside close.';
      return reply([row(a),row(b),order,x==null||y==null?'Both need a confirmed start and return to compare elapsed time.':
        x===y?'Both took the same time to return.':'Sequence '+(x<y?a:b).n+' returned '+Math.abs(x-y)+' seconds sooner from its own break.']);
    }
    if(op.sequence==='during'||op.sequence==='break'||op.sequence==='return'){
      const r=runs[prior?.n-1];
      if(!r)return fail('Select an old level sequence by number first.');
      if(op.sequence==='during'){
        const end=(r.back||r.last).end;
        const peers=events.filter(e=>e.f!==r.f&&e.end>=r.start.end&&e.end<=end);
        return reply([row(r),'Other-frame event closes from the first outside close through the last observed sequence close, inclusive • '+peers.length+'.',
          ...peers.slice(0,8).map(brief),...(peers.length>8?['Showing the first eight.']:[])]);
      }
      const e=op.sequence==='break'?r.start:r.back;
      if(!e)return fail('No confirmed return for that sequence. The selected event is unchanged.');
      s.thresholdCursor={data:d,previous:s.previous,frames:s.split,n:e.n};
      return reply([row(r),brief(e),'Try “this old level event” for the candle details.']);
    }
    const retain=op.sequence==='select'&&op.n==null&&!op.frame;
    const frame=retain?prior?.frame:op.frame,filter=retain?prior?.filter:op.filter;
    const list=runs.filter(r=>(!frame||r.f===frame)&&(!filter||r.status===filter));
    if(!list.length)return fail('No sequences matched that filter. I kept your previous selection.');
    if(op.sequence==='list'){
      remember(frame,filter,list[0].n);
      return reply([list.length+' of '+runs.length+' sequences. Numbers follow the first observed outside close.',
        ...list.slice(0,8).map(row),...(list.length>8?['Showing the first eight.']:[]),'Try “next old level sequence” or “compare old level sequences one and two”.']);
    }
    let r,extra='';
    if(op.move==='longest'||op.move==='shortest'){
      const timed=list.filter(v=>duration(v)!=null);
      if(!timed.length)return fail('No sequence with both a confirmed start and return in that selection.');
      const best=(op.move==='longest'?Math.max:Math.min)(...timed.map(duration));
      const ties=timed.filter(v=>duration(v)===best);
      r=ties[0];extra='Ranked '+timed.length+' confirmed intervals by elapsed seconds.'+(ties.length>1?' Tied sequences '+ties.map(v=>v.n).join(', ')+'.':'');
    }else r=op.n!=null?list.find(x=>x.n===op.n):op.move==='last'?list.at(-1):
      op.move==='next'?list.find(x=>x.n>(prior?.n??0)):op.move==='previous'?list.findLast(x=>x.n<(prior?.n??Infinity)):
      op.move==='this'||op.move==='that'?list.find(x=>x.n===prior?.n):list[0];
    if(!r)return fail('No matching sequence there. I kept your selection.');
    remember(frame,filter,r.n);
    return reply([row(r),brief(r.start),...(r.back?[brief(r.back)]:[]),...(extra?[extra]:[]),'Try “which events closed during that sequence?”']);
  }
  function insideEvent(s,op,parent,events,brief,fmt,reply,fail){
    if(!parent)return fail('Select an old level event on the longer timeframe first.');
    const f=s.split.find(x=>x!==parent.f),step=SEC[f],count=SEC[parent.f]/step;
    if(!(count>1&&Number.isInteger(count)))return fail('Choose a longer event with a whole number of smaller candles in this pair.');
    const bars=s.data.reads.find(x=>x.f===f).closed.filter(c=>c.time>=parent.c.time&&c.time<parent.end);
    if(bars.some(c=>(c.time-parent.c.time)%step!==0))return fail('The saved smaller candles do not align with that event. I kept the selection.');
    const beyond=c=>(c.close-parent.price)*Math.sign(parent.way)<0;
    const rows=bars.map((c,i)=>{
      const prev=bars[i-1],continuous=prev&&prev.time+step===c.time;
      return {c,n:1+(c.time-parent.c.time)/step,touch:c.low<=parent.price&&parent.price<=c.high,
        break:beyond(c),return:continuous&&beyond(prev)&&!beyond(c)};
    });
    const label=LABEL[f]+' inside event '+parent.n+' • '+rows.length+' of '+count+' slots. Using the '+LABEL[parent.f]+' old '+(parent.way>0?'floor ':'ceiling ')+parent.price+'.';
    const line=r=>'Slot '+r.n+' • '+fmt(r.c.time+step)+' • close '+r.c.close+' • '+
      (r.break?'beyond':r.c.close===parent.price?'on edge':'original side')+(r.touch?', range included level':'')+(r.return?', returned':'')+'.';
    const missing=count-rows.length;
    const fields=['open','high','low','close'];
    let check;
    if(missing)check='Incomplete coverage. No full candle reconstruction or returns across gaps.';
    else{
      const rolled={open:bars[0].open,close:bars.at(-1).close,high:Math.max(...bars.map(c=>c.high)),low:Math.min(...bars.map(c=>c.low))};
      const mismatches=fields.filter(k=>rolled[k]!==parent.c[k]);
      check=mismatches.length?'Saved feeds disagree • '+mismatches.map(k=>k+' '+rolled[k]+' versus '+parent.c[k]).join(', ')+'. Smaller bars reported separately.':
        'The smaller candles reproduce the saved open, high, low and close.';
    }
    const answer=lines=>reply([brief(parent),label,check,...lines]);
    const current=s.thresholdCursor,prior=current.inner;
    if(op.inside==='missing'){
      const gaps=[];
      let next=1;
      for(const n of [...rows.map(r=>r.n),count+1]){
        if(n>next)gaps.push(n===next+1?String(next):next+'–'+(n-1));
        next=n+1;
      }
      return answer([missing?'Missing slots • '+gaps.slice(0,12).join(', ')+(gaps.length>12?' (first twelve gaps)':'')+'.':'No missing slots.']);
    }
    if(op.inside==='event'){
      const target=rows.find(r=>r.n===prior);
      if(!target)return fail('Choose an inner candle first.');
      const event=events.find(e=>e.f===f&&e.c.time===target.c.time);
      if(!event)return fail('That candle has no recorded event against its own old level in the comparison window.');
      s.thresholdCursor={...current,n:event.n,inner:undefined};
      return answer([line(target),brief(event),'Selected its own '+LABEL[f]+' event against '+event.price+'.']);
    }
    if(op.inside==='list'){
      current.inner=rows[0]?.n;
      return answer([rows.filter(r=>r.touch).length+' ranges included the level, '+rows.filter(r=>r.break).length+' closed beyond, '+rows.filter(r=>r.return).length+' returned within this window.',
        ...rows.slice(0,8).map(line),...(rows.length>8?['Showing the first eight observed slots.']:[]),'Try “next inner candle” or “first inner touch”.']);
    }
    const list=rows.filter(r=>op.kind==='candle'||op.kind==='close'||r[op.kind]);
    const value=r=>op.kind==='close'?r.c.close:op.move==='highest'?r.c.high:r.c.low;
    let pick;
    if(op.move==='highest'||op.move==='lowest'){
      const best=(op.move==='highest'?Math.max:Math.min)(...list.map(value));
      pick=list.find(r=>value(r)===best);
    }else pick=op.n!=null?list.find(r=>r.n===op.n):op.move==='next'?list.find(r=>r.n>(prior??0)):
      op.move==='previous'?list.findLast(r=>r.n<(prior??Infinity)):op.move==='last'?list.at(-1):
      op.move==='this'||op.move==='that'?list.find(r=>r.n===prior):list[0];
    if(!pick)return fail('No such observed inner candle. I kept the previous slot.');
    current.inner=pick.n;
    return answer([line(pick),'Open '+pick.c.open+', high '+pick.c.high+', low '+pick.c.low+', close '+pick.c.close+'.',
      'Try “show the event for that inner candle” to check its own timeframe level.']);
  }
  // Never use a shared reference quote as a substitute for a timeframe close.
  function thresholdTimeline(s,request,events,notes){
    const fail=text=>({ok:false,text}),d=s.data,op=request.event;
    if(op.frame&&!request.frames.includes(op.frame))return fail('That timeframe is outside the selected pair.');
    // Number by confirmation time across both frames. A tie is ordered by
    // interval length only for display, never as evidence of which hit first.
    events.sort((a,b)=>a.end-b.end||SEC[b.f]-SEC[a.f]);
    events.forEach((e,i)=>{e.n=i+1;});
    if(!events.length)return fail(['No observed old-level events in these readings.',...notes].join('\n'));
    const saved=s.thresholdCursor;
    const selected=saved?.data===d&&saved.previous===s.previous&&saved.frames===s.split?events[saved.n-1]:null;
    const fmt=t=>stamp(t,d.ref)+' UTC';
    const brief=e=>'Event '+e.n+' • '+LABEL[e.f]+' closed '+e.c.close+' at '+fmt(e.end)+' • '+e.tags.join(', ')+'.';
    const overlap=(x,y)=>Math.max(0,Math.min(x.end,y.end)-Math.max(x.c.time,y.c.time));
    const reply=rows=>({ok:true,text:[d.market.toUpperCase()+' • saved old levels.',...rows,...notes,
      'Times use candle ends. A shared interval cannot establish the order of touches inside it.'].join('\n')});
    if(op.inside)return insideEvent(s,op,selected,events,brief,fmt,reply,fail);
    if(op.sequence)return thresholdSequences(s,d,op,events,brief,reply,fail);
    if(op.list)return reply([events.length+' event candles. A candle can have several labels.',...events.slice(0,8).map(brief),
      ...(events.length>8?['Showing the first eight.']:[]),'Try “inspect old level event two”, “compare old level events one and two” or “list old level sequences”.']);
    if(op.ids){
      const [a,b]=op.ids.map(n=>events[n-1]);
      if(!a||!b||a===b)return fail('Choose two different event numbers from 1 to '+events.length+'.');
      const seconds=Math.abs(a.end-b.end);
      return reply([brief(a),brief(b),seconds?'Event '+(a.end<b.end?a:b).n+' closed first by '+seconds+' seconds.':'Both candles closed together.',
        'Shared candle time • '+overlap(a,b)+' seconds.']);
    }
    if(op.related){
      if(!selected)return fail('Choose an old level event by number first.');
      const peers=events.filter(e=>e.f!==selected.f&&(op.related==='same'?e.end===selected.end:overlap(e,selected)>0));
      return reply([brief(selected),peers.length+' other-frame event '+(peers.length===1?'candle ':'candles ')+(op.related==='same'?'closed at the same time.':'overlapped.'),
        ...peers.slice(0,8).map(brief),...(peers.length>8?['Showing the first eight.']:[])]);
    }
    const matches=events.filter(e=>(!op.frame||op.frame===e.f)&&(op.kind==='event'||op.kind==='close'||e[op.kind]));
    const row=op.n!=null?matches.find(e=>e.n===op.n):op.move==='last'?matches.at(-1):
      op.move==='next'?matches.find(e=>e.n>(selected?.n??0)):op.move==='previous'?matches.findLast(e=>e.n<(selected?.n??Infinity)):
      op.move==='this'||op.move==='that'?matches.find(e=>e===selected):matches[0];
    if(!row)return fail('No matching old-level event there. I kept your selection.');
    s.thresholdCursor={data:d,previous:s.previous,frames:s.split,n:row.n};
    const c=row.c;
    return reply([brief(row),LABEL[row.f]+' old '+(row.way>0?'floor ':'ceiling ')+row.price+' • candle opened '+fmt(c.time)+'.',
      'Open '+c.open+', high '+c.high+', low '+c.low+', close '+c.close+'.',
      row.continuous?'Previous close '+row.previous+'.':'Irregular interval. No return inferred across this gap.',
      'Try “which events overlapped it?” or “next old level event”.'+(request.frames.some(f=>SEC[f]<SEC[row.f])?' Ask “break down that event” for smaller candles.':'')]);
  }
  function thresholdChanges(s,request){
    const old=s.previous,d=s.data,fail=text=>({ok:false,text});
    if(!old)return fail('I need two saved readings. Ask “what changed?” and then select the pair again.');
    if(!old.context||old.context!==d.context||old.market!==d.market||old.replay!==d.replay||old.panel!==d.panel||old.ref>d.ref)
      return fail('These readings are from different chart contexts or out of order. Read the same chart again.');
    const frames=request.frames.filter(f=>!request.frame||f===request.frame);
    if(!frames.length)return fail('That interval is outside the selected pair. Compare its timeframes first.');
    const lines=[d.market.toUpperCase()+' • '+stamp(old.ref)+' → '+stamp(d.ref)+' UTC. Saved readings only.'];
    const before=[],after=[],breaks=[],events=[],notes=[];
    const num=n=>Number(n.toPrecision(12));
    for(const f of frames){
      const a=old.reads.find(x=>x.f===f),b=d.reads.find(x=>x.f===f);
      let issue=!a||!b?'interval missing':checkHistory(a,b);
      const u=a?.r,v=b?.r;
      if(!issue&&[u,v].some(r=>!r.way||!Number.isFinite(r.prot)))issue='unconfirmed direction or missing protected level';
      if(!issue&&u.way!==v.way&&!(v.brokeAt>u.asOf&&v.brokeAt<=v.asOf))issue='no new confirmed directional break';
      if(!issue&&u.asOf===v.asOf&&u.prot!==v.prot)issue='level revised without a new close';
      if(issue){lines.push(LABEL[f]+' excluded — '+issue+'.');continue;}
      before.push(u);after.push(v);
      const edge=r=>(r.way>0?'floor ':'ceiling ')+r.prot;
      const change=u.way!==v.way?'direction changed':u.prot===v.prot?'unchanged':
        (v.prot>u.prot?'raised':'lowered')+' by '+num(Math.abs(v.prot-u.prot));
      lines.push(LABEL[f]+' • '+edge(u)+' → '+edge(v)+' ('+change+').');
      const fresh=b.closed.filter(c=>c.time>u.asOf);
      if(!fresh.length){lines.push('No newer '+LABEL[f]+' close to check.');continue;}
      const gap=fresh.some((c,i)=>c.time-(i?fresh[i-1].time:u.asOf)!==SEC[f]);
      const beyond=c=>(c.close-u.prot)*Math.sign(u.way)<0;
      if(request.event){
        if(gap)notes.push(LABEL[f]+' has irregular spacing. Missing events are possible.');
        for(let i=0;i<fresh.length;i++){
          const c=fresh[i],prev=i?fresh[i-1]:a.last||a.closed.at(-1),end=c.time+SEC[f];
          if(end>d.ref||c.time<=prev.time)return fail('Candle timestamps are inconsistent with this reading.');
          const continuous=c.time-prev.time===SEC[f],touch=c.low<=u.prot&&c.high>=u.prot;
          const back=continuous&&beyond(prev)&&!beyond(c);
          const tags=[];
          if(touch)tags.push('range included level');
          if(c.close===u.prot)tags.push('closed on edge');
          if(beyond(c))tags.push('closed beyond');
          if(back)tags.push('returned to original side or edge');
          if(tags.length)events.push({c,f,end,way:u.way,price:u.prot,tags,continuous,previous:prev.close,touch,return:back,break:beyond(c)});
        }
      }
      const when=c=>c.close+' at '+stamp(c.time+SEC[f],d.ref)+' UTC';
      const crossed=fresh.filter(beyond),first=crossed[0];
      const touched=fresh.filter(c=>c.low<=u.prot&&u.prot<=c.high);
      const equal=touched.filter(c=>c.close===u.prot);
      if(first)breaks.push({f,time:first.time+SEC[f]});
      lines.push(crossed.length+' of '+fresh.length+' observed '+LABEL[f]+' closes strictly beyond the old level.'+
        (first?' First observed beyond • '+when(first)+'.':'')+(gap?' Irregular spacing. Missing candles or a session break may hide earlier events.':''));
      if(request.observed){
        lines.push(touched.length+(touched.length===1?' range':' ranges')+' included '+u.prot+', '+equal.length+(equal.length===1?' close':' closes')+' exactly on it.'+
          (touched.length?' First such range ended '+stamp(touched[0].time+SEC[f],d.ref)+' UTC.':''));
        const back=first&&fresh.find(c=>c.time>first.time&&!beyond(c));
        if(first)lines.push(back?'First observed close back on the original side or edge • '+when(back)+'.':'No observed close back to the original side or edge.');
      }
    }
    if(before.length!==frames.length)return fail(lines.concat('I cannot compare all requested intervals reliably.').join('\n'));
    if(request.event)return thresholdTimeline(s,request,events,notes);
    if(breaks.length===2){
      const [a,b]=breaks.sort((x,y)=>x.time-y.time);
      lines.push(a.time===b.time?'Both first observed breaks closed together.':LABEL[a.f]+' had the earlier observed closing break.');
    }
    if(!request.observed){
      const band=pair=>{
        const lo=Math.max(...pair.filter(r=>r.way>0).map(r=>r.prot));
        const hi=Math.min(...pair.filter(r=>r.way<0).map(r=>r.prot));
        const text=lo>hi?'none':lo===hi?'only '+lo:!Number.isFinite(lo)?'at or below '+hi:
          !Number.isFinite(hi)?'at or above '+lo:lo+' to '+hi+' inclusive';
        return {text,width:lo>hi?null:hi-lo};
      };
      const a=band(before),b=band(after);
      lines.push('Common closing range • '+a.text+' → '+b.text+'.');
      if(Number.isFinite(a.width)&&Number.isFinite(b.width)){
        const delta=num(num(b.width)-num(a.width));
        lines.push(delta===0?'Same width.':(delta>0?'Widened':'Narrowed')+' by '+Math.abs(delta)+' price units.');
      }
      lines.push('Say “check their old levels” for touches and returns.');
    }
    lines.push('The old thresholds are held fixed for this comparison. A crossing alone does not establish a reversal.');
    if(frames.length===2)lines.push('Say “list old level events” to inspect the candles in order.');
    return {ok:true,text:lines.join('\n')};
  }
  function pairScenario(d,pair,request,issue,rows){
    const answer=ok=>({ok,text:rows.join('\n')});
    const selected=request.frame?pair.filter(x=>x.f===request.frame):pair;
    if(!selected.length)return {ok:false,text:'Choose one of '+pair.map(x=>LABEL[x.f]).join(' and ')+' or compare a different pair first.'};
    const usable=selected.filter(x=>{
      const why=issue(x)||(!Number.isFinite(x.r.prot)?'no protected level':'');
      if(why)rows.push(LABEL[x.f]+' excluded — '+why+'.');
      return !why;
    });
    if(usable.length!==selected.length){
      rows.push('I need a confirmed reading for each requested timeframe to apply this check.');
      return answer(false);
    }
    const exact=n=>Number(d.fmt(n).replace(/,/g,''))===n?d.fmt(n):String(n);
    const gap=(x,p)=>Number(((p-x.r.prot)*Math.sign(x.r.way)).toPrecision(12));
    if(request.scenario==='distance'){
      if(!Number.isFinite(d.price)||d.reference?.delayed)return {ok:false,text:'The saved reference close is unavailable or delayed. Refresh the reading before comparing distances.'};
      rows.push('From the saved reference close '+exact(d.price)+' ('+LABEL[d.reference.frame]+', '+stamp(d.reference.time,d.ref)+' UTC) in price units.');
      const distances=pair.map(x=>{
        const delta=gap(x,d.price);
        rows.push(LABEL[x.f]+' • '+exact(x.r.prot)+' — '+(delta<0?(-delta)+' beyond the threshold':delta===0?'exactly on it, no strict break':delta+' to the threshold')+'.');
        return Math.abs(delta);
      });
      rows.push(distances[0]===distances[1]?'Both levels are equally distant.':LABEL[pair[distances[0]<distances[1]?0:1].f]+' has the nearer protected level.');
      rows.push('Distance alone cannot confirm invalidation. Each interval needs its own close strictly beyond its level.');
    }else if(request.scenario==='range'){
      const floor=Math.max(...pair.filter(x=>x.r.way>0).map(x=>x.r.prot));
      const ceiling=Math.min(...pair.filter(x=>x.r.way<0).map(x=>x.r.prot));
      rows.push('Testing the same closing price separately against both saved levels.');
      if(floor>ceiling)rows.push('No common close preserves both. A close strictly between '+exact(ceiling)+' and '+exact(floor)+' invalidates both readings.');
      else if(floor===ceiling)rows.push('Only a close exactly at '+exact(floor)+' preserves both.');
      else rows.push('Both survive '+(!Number.isFinite(floor)?'at or below '+exact(ceiling):!Number.isFinite(ceiling)?'at or above '+exact(floor):'from '+exact(floor)+' to '+exact(ceiling)+' inclusive')+'.');
      for(const x of pair)rows.push(LABEL[x.f]+' needs its own close strictly '+(x.r.way>0?'below ':'above ')+exact(x.r.prot)+' for invalidation.');
    }else{
      if(!(request.price>0&&Number.isFinite(request.price)&&request.price<=Number.MAX_SAFE_INTEGER))return {ok:false,text:'Give a positive closing price within the supported range.'};
      rows.push('Hypothetical close at '+exact(request.price)+' on '+selected.map(x=>LABEL[x.f]).join(' and ')+'. Saved levels held fixed.');
      let broken=0;
      for(const x of selected){
        const delta=gap(x,request.price);
        if(delta<0)broken++;
        rows.push(LABEL[x.f]+' • '+way(x.r.way)+' reading '+(delta<0?'invalidated': 'survives')+' — '+(delta===0?'equal to':request.price>x.r.prot?'above':'below')+' '+exact(x.r.prot)+'.');
      }
      if(request.frame)rows.push('No close assumed on '+LABEL[pair.find(x=>x.f!==request.frame).f]+'.');
      else if(!broken)rows.push(pair[0].r.way===pair[1].r.way?'The agreement survives.':'The split survives.');
      if(broken)rows.push('Invalidation alone confirms neither a reversal nor a new agreement.');
    }
    return answer(true);
  }
  // Reconstruct the structure at a shared close from the saved candle prefixes.
  // Later prices, protected levels and changes to the current engine cannot
  // supply missing evidence for an earlier comparison.
  function sharedCloseQuestion(q,s){
    if(q.length>150||q.includes('@'))return null;
    const frames=[];
    let text=q.replace(/[.!?]+$/,'').replace(/^(?:please |can you |could you )/,'');
    for(const [f,re] of FRAMES)text=text.replace(re,()=>{frames.push(f);return '@';});
    if(s.sharedClose){
      const focus=s.sharedClose;
      const ask=detail=>({frames:focus.frames,index:focus.index,history:{detail}});
      if(frames.length===1&&/^(?:what (?:did @ do|changed (?:on|for) @)|(?:show|explain|inspect) @)(?: (?:there|here|at (?:that|this) (?:shared )?close))$/.test(text))return ask({frame:frames[0]});
      if(!frames.length){
        if(/^(?:what failed (?:here|there)|what changed (?:there|here)|why did they (?:split|realign|align) (?:here|there)|explain (?:that|this) (?:shared )?(?:switch|realignment|split|direction change)|show (?:the )?break evidence)$/.test(text))return ask({changes:true});
        if(/^(?:which (?:one|time ?frame) (?:moved|changed|turned|broke) first|did they (?:turn|change|move) (?:together|at the same time)|show (?:the )?switch order)$/.test(text))return ask({timing:true});
        if(/^(?:did (?:it|that|the change) (?:stick|hold|last)|what happened after (?:that|this) (?:switch|change)|which time ?frames? (?:flipped back|reversed))$/.test(text))return ask({later:true});
        if(/^(?:when did they (?:return|go back) to (?:their |the )?(?:old|previous|original) directions|did the original directions return)$/.test(text))return ask({restore:true});
        const jump=/^(?:(?:show|take|give) me |go to )?(?:the )?(first|last|next|previous|earlier|later) (?:one|such event|one like (?:this|that))$/.exec(text);
        if(jump&&focus.event)return {frames:focus.frames,index:focus.index,history:{target:focus.event,move:({earlier:'previous',later:'next'})[jump[1]]||jump[1]}};
        const select=/^(?:(?:show|inspect|open|explain) )?(?:shared )?(direction change|realignment|split onset|alignment reversal) (?:number )?(\d+|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(text);
        if(select)return {frames:focus.frames,index:focus.index,history:{target:select[1],ordinal:Number(select[2])||['','one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(select[2])}};
        if(/^(?:show|list|review) (?:the )?(?:shared close transitions|alignment events|alignment changes)$/.test(text))return ask({list:true});
      }
    }
    if(s.sharedClose&&!frames.length){
      const review=runPairQuestion(text);
      if(review)return {frames:s.sharedClose.frames,index:s.sharedClose.index,history:{review}};
    }
    if(/^(?:compare|align|check) @ (?:with|and|vs) @ (?:at|on|using) (?:their |the )?(?:last |latest )?(?:same|shared|common|synchronized) close$/.test(text)||
       /^did @ and @ agree at (?:their |the )?(?:last )?(?:shared|common) close$/.test(text))return {frames,index:0};
    if(/^(?:compare|align|check) (?:the )?(?:time ?frames|all time ?frames|all of them|them) (?:at|on|using) (?:their |the )?(?:latest |last )?(?:same|shared|common|synchronized) close$/.test(text)||
       /^(?:is|was) (?:the |this |that )?(?:split|conflict|disagreement) (?:just )?(?:a timing issue|due to timing)$/.test(text))
      return {frames:/^(?:is|was)/.test(text)&&s.split?s.split:s.data.reads.map(x=>x.f),index:0};
    if(s.split&&/^(?:compare|check) (?:this|that|the) pair at (?:the |their )?(?:same|shared|common) close$/.test(text))return {frames:s.split,index:0};
    const subject='(?:@ and @|all time ?frames|the time ?frames|they|these time ?frames)';
    const recent=new RegExp('^when did '+subject+' last (align|agree|disagree|split|align up|align down|realign)(?: at a shared close)?$').exec(text);
    const summary=/^(?:show |review |compare )?(?:the )?(?:shared close history|alignment history|alignment over time)(?: (?:for|of) (@ and @|all time ?frames|the time ?frames))?$/.exec(text);
    const event=/^(?:show |find |go to )?(?:the )?(last|first|latest|earliest|previous|next) (alignment|split|realignment|bullish alignment|bearish alignment|direction change|split onset|alignment reversal)(?: at a shared close)?$/.exec(text);
    const run=/^(?:show |explain )?(?:the )?(current|longest|shortest|this) (?:shared close )?(alignment|split|bullish alignment|bearish alignment|streak|run)$/.exec(text);
    const trace=s.sharedClose&&/^(?:how long did (?:it|that|this|the split|the alignment) last|how long have they been aligned|what changed at (?:this|that) (?:shared )?close|which timeframes? changed (?:here|there)|what ended (?:it|this run|that run))$/.test(text);
    if(summary||recent||s.sharedClose&&(event||run||trace)){
      const all=/\b(?:all|the) time ?frames\b/.test(text);
      const scope=frames.length?frames:!all&&(s.sharedClose||s.split)?s.sharedClose?.frames||s.split:s.data.reads.map(x=>x.f);
      const pick=recent?.[1]||event?.[2]||run?.[2];
      const target=({align:'aligned',agree:'aligned',alignment:'aligned',disagree:'split','align up':'up','bullish alignment':'up',
        'align down':'down','bearish alignment':'down',realign:'realignment'})[pick]||pick;
      return {frames:scope,index:s.sharedClose?.index??0,history:{summary:!!summary,trace,run:run?.[1],
        move:event?.[1]||'latest',target,latest:text.startsWith('how long have')}};
    }
    const move=/^(?:(?:show|check|compare|go to) )?(?:the )?(previous|earlier|next|later|latest|last|first|earliest|same) (?:shared|common|synchronized) close$/.exec(text);
    if(!move)return null;
    const prior=s.sharedClose||{frames:s.data.reads.map(x=>x.f),index:0};
    const index=({previous:prior.index+1,earlier:prior.index+1,next:prior.index-1,later:prior.index-1,
      latest:0,last:0,first:Infinity,earliest:Infinity,same:prior.index})[move[1]];
    return {frames:prior.frames,index};
  }
  // Cache only against the saved read object. Reusing an interval label across
  // chart refreshes would mix evidence from different candle windows.
  const savedDirections=new WeakMap();
  function closeDirection(x,n){
    if(n===x.closed.length)return {direction:x.r.way,level:x.r.broke,time:Number.isFinite(x.r.brokeAt)?x.r.brokeAt+SEC[x.f]:undefined};
    if(!savedDirections.has(x))savedDirections.set(x,new Map());
    const cache=savedDirections.get(x);
    if(cache.has(n))return cache.get(n);
    let result={direction:0};
    try{
      const bars=x.closed.slice(Math.max(0,n-LOOK),n).map(b=>({...b})),a=analyses.get(x).engine(bars,PIVOT);
      if(a?.last&&[1,-1].includes(a.trend)&&Number.isFinite(a.last.level)&&bars[a.last.breakIdx])
        result={direction:a.trend,level:a.last.level,time:bars[a.last.breakIdx].time+SEC[x.f]};
    }catch{return {direction:0,error:true};}
    cache.set(n,result);
    return result;
  }
  function runPairQuestion(text){
    const id=w=>/^\d+$/.test(w)?Number(w)-1:['one','two','three','four','five','six','seven','eight','nine','ten'].indexOf(w);
    const q=text.replace(/^(?:show|explain|open|review|list)(?: me)? (?:the )?/,'');
    if(/^(?:alignment runs|shared close runs|numbered runs|all runs)$/.test(q))return {list:true};
    let m=/^compare (?:alignment )?runs? (?:number )?(\w+) (?:and|with|vs|to) (?:run )?(?:number )?(\w+)$/.exec(q);
    if(m)return {a:id(m[1]),b:id(m[2])};
    m=/^compare (?:this|that|the selected) run (?:with|to|against) (?:the )?(previous|next|longest|shortest)(?: (similar|matching))? run$/.exec(q);
    if(m)return {relative:m[1],similar:!!m[2]};
    m=/^(?:alignment )?run (?:number )?(\w+)$/.exec(q);
    if(m)return {a:id(m[1])};
    if(/^(?:why did (?:this|that|the) (?:alignment|split|run) (?:persist|continue|last)|which timeframes? (?:stayed steady|kept changing)|what happened (?:within|during) (?:this|that) run)$/.test(q))return {inspect:true};
    if(/^(?:compare (?:the )?(?:two )?runs again|what (?:changed|happened) between (?:the |these |those )?(?:two )?runs|which run (?:was steadier|lasted longer))$/.test(q))return {repeat:true};
    m=/^(?:go to |use |focus on )?(?:the )?(first|second) (?:compared )?run$/.exec(q);
    if(m)return {focus:m[1]==='first'?0:1};
    return null;
  }
  function alignmentHistory(s,request,items,tables,usable){
    const {summary,trace,move,run,target,latest}=request.history,d=s.data;
    const spacing=Math.max(...items.map(x=>SEC[x.f]));
    const rows=usable.slice(0,48).map((at,i)=>{
      const ends=tables.map(m=>m.get(at));
      const values=items.map((x,j)=>closeDirection(x,ends[j]).direction);
      const mismatch=new Set(items.map((x,j)=>x.closed[ends[j]-1].close)).size>1;
      const state=mismatch?'price mismatch':values.some(v=>![1,-1].includes(v))?'unknown':
        new Set(values).size>1?'split':way(values[0]);
      return {at,i,ends,values,state,known:state!=='unknown'&&!mismatch};
    });
    const title=d.market.toUpperCase()+(d.replay?' replay':'')+' • '+items.map(x=>LABEL[x.f]).join(' + ')+
      ' • latest '+rows.length+' of '+usable.length+' usable shared closes. Saved candles only.'+
      (items.some(x=>x.r.delayed)?' A saved feed was delayed. These closes are historical.':'');
    const fail=text=>({ok:false,text:title+'\n'+text+' Selection unchanged.'});
    const time=r=>stamp(r.at,d.ref)+' UTC';
    const aligned=r=>r?.state==='up'||r?.state==='down';
    const runs=[];
    let gaps=0;
    for(const r of rows){
      const older=rows[r.i+1];
      if(older){
        const continuous=r.at-older.at===spacing&&items.every((x,j)=>{
          const n=r.ends[j],m=older.ends[j],sec=SEC[x.f];
          if((n-m)*sec!==spacing)return false;
          for(let k=m;k<n;k++)if(x.closed[k].time-x.closed[k-1].time!==sec)return false;
          return true;
        });
        if(!continuous)gaps++;
        r.gap=!continuous;
        if(continuous&&r.known&&older.known){
          r.changed=items.flatMap((x,j)=>r.values[j]===older.values[j]?[]:[LABEL[x.f]+' '+way(older.values[j])+' → '+way(r.values[j])]);
          r.realign=aligned(r)&&older.state==='split';
          r.onset=r.state==='split'&&aligned(older);
          r.reversal=aligned(r)&&aligned(older)&&r.state!==older.state;
        }
      }
      if(!r.known)continue;
      const prev=rows[r.i-1];
      if(prev?.state===r.state&&!prev.gap)r.span=prev.span;
      else{r.span={start:r,end:r,length:0};runs.push(r.span);}
      r.span.start=r;r.span.length++;
    }
    const count=fn=>rows.filter(fn).length;
    const coverage=count(aligned)+' aligned ('+count(r=>r.state==='up')+' up, '+count(r=>r.state==='down')+' down), '+
      count(r=>r.state==='split')+' split, '+count(r=>r.state==='unknown')+' unknown, '+
      count(r=>r.state==='price mismatch')+' price mismatch. '+gaps+' gaps. Missing evidence interrupts runs.';
    const spanText=a=>a.end.state+' • '+a.length+' consecutive shared close'+(a.length===1?'':'s')+
      ' • '+time(a.start)+(a.length>1?' to '+time(a.end):'')+'.';
    const detail=request.history.detail;
    if(detail){
      const r=rows[request.index],before=rows[request.index+1];
      const name=x=>x.realign?'realignment':x.onset?'split onset':x.reversal?'alignment reversal':'direction change';
      if(detail.list){
        const events=rows.filter(x=>x.changed?.length);
        return {ok:true,text:[title,coverage,events.length+' confirmed changes, newest first.',
          ...events.map((x,i)=>'Direction change '+(i+1)+' • '+time(x)+' • '+name(x)+' • '+x.changed.join(', ')+'.')].join('\n')};
      }
      if(!r?.changed)return fail('No continuous confirmed comparison at this close. Choose a direction change with known prices and structure on both sides.');
      if(detail.frame&&!request.frames.includes(detail.frame))return fail('Choose a timeframe in this shared comparison.');
      const out=[title,time(r)+' • '+before.state+' → '+r.state+' • '+(r.changed.length?name(r):'unchanged')+'.'];
      const changed=items.flatMap((x,j)=>r.values[j]!==before.values[j]?[j]:[]);
      if(detail.restore||detail.later){
        if(!changed.length)return fail('Choose a close where at least one direction changed.');
        const next=[],undo=new Map();
        let restored,stop;
        for(let k=r.i-1;k>=0;k--){
          const v=rows[k];
          if(!v.changed){stop=v;break;}
          next.push(v);
          for(const j of changed)if(!undo.has(j)&&v.values[j]===before.values[j])undo.set(j,v);
          if(!restored&&v.values.every((d,j)=>d===before.values[j]))restored=v;
        }
        if(detail.restore)out.push(restored?'All original directions first returned at '+time(restored)+'.':'No confirmed return of all original directions in the uninterrupted observations.');
        else for(const j of changed){
          const v=undo.get(j),held=v?r.i-v.i-1:next.length;
          out.push(LABEL[items[j].f]+' held '+way(r.values[j])+' for '+held+' further shared closes.'+
            (v?' First observed back '+way(v.values[j])+' at '+time(v)+'.':''));
        }
        if(stop)out.push('Stopped at '+time(stop)+' • '+(stop.gap?'candle gap':stop.state)+'.');
        if(!next.length&&!stop)out.push('No later shared close yet.');
      }else{
        const switches=[];
        for(const [j,x] of items.entries()){
          if(detail.frame&&x.f!==detail.frame)continue;
          const old=closeDirection(x,before.ends[j]),now=closeDirection(x,r.ends[j]);
          const fresh=Number.isFinite(now.time)&&now.time>before.at&&now.time<=r.at;
          const label=LABEL[x.f],level=n=>Number.isFinite(n)?d.fmt(n):'unavailable';
          if(fresh&&changed.includes(j))switches.push({label,at:now.time});
          if(!detail.timing)out.push(label+' • '+way(old.direction)+' → '+way(now.direction)+
            ' • break level '+level(old.level)+' → '+level(now.level)+' • close '+d.fmt(x.closed[before.ends[j]-1].close)+' → '+d.fmt(x.closed[r.ends[j]-1].close)+
            (fresh?' • latest break confirmed '+time({at:now.time}):' • no new break time verified')+'.');
        }
        if(detail.timing){
          if(!changed.length)out.push('No timeframe switched direction.');
          else if(changed.length!==switches.length)out.push('A changed timeframe has no verified new break time. Order unavailable.');
          else{
            const times=[...new Set(switches.map(x=>x.at))].sort((a,b)=>a-b);
            out.push('Latest confirmed break per changed interval, earliest first.');
            for(const at of times)out.push(time({at})+' • '+switches.filter(x=>x.at===at).map(x=>x.label).join(' + '));
            if(times.length===1&&changed.length>1)out.push('The recorded confirmations coincide.');
            out.push('Earlier intrabar moves and causation cannot be inferred.');
          }
        }
      }
      return {ok:true,text:out.join('\n')};
    }
    const review=request.history.review;
    if(review){
      const label=a=>'Run '+(runs.indexOf(a)+1)+' • '+spanText(a);
      const previous=s.sharedClose.pair;
      if(!runs.length)return fail('No confirmed runs to compare.');
      if(review.list)return {ok:true,text:[title,coverage,'Newest run first. Unknown closes and gaps break runs.',
        ...runs.map(label),'Try “compare runs one and two”.'].join('\n')};
      let a=runs[review.a],b=runs[review.b];
      if(review.repeat||review.focus!=null){
        if(!previous)return fail('Compare two numbered runs first.');
        if(review.repeat)[a,b]=previous.map(i=>runs[i]);
        else a=runs[previous[review.focus]];
      }
      if(review.relative||review.inspect)a=rows[request.index]?.span;
      if(!a)return fail('Choose a known run from 1 to '+runs.length+'.');
      if(review.relative){
        const options=runs.filter(v=>v!==a&&(!review.similar||v.end.state===a.end.state));
        if(review.relative==='previous')b=options.find(v=>v.end.i>a.start.i);
        else if(review.relative==='next')b=options.findLast(v=>v.start.i<a.end.i);
        else b=options.sort((x,y)=>(x.length-y.length)*(review.relative==='longest'?-1:1))[0];
      }
      if((review.b!=null||review.relative||review.repeat)&&(!b||b===a))return fail('Choose two different available runs. Say “list alignment runs”.');
      const out=[title],price=r=>items[0].closed[r.ends[0]-1].close;
      function describe(v){
        const part=rows.slice(v.end.i,v.start.i+1).reverse(),steady=[],flips=[];
        for(const [j,x] of items.entries()){
          const switches=part.filter((r,k)=>k&&r.values[j]!==part[k-1].values[j]);
          if(!switches.length)steady.push(LABEL[x.f]+' '+way(v.end.values[j]));
          else flips.push(LABEL[x.f]+' • '+switches.length+' direction change'+(switches.length===1?'':'s')+', first at '+time(switches[0])+', ended '+way(v.end.values[j]));
        }
        const after=rows[v.end.i-1],before=rows[v.start.i+1];
        const changes=part.filter((r,k)=>k&&r.changed?.length).length;
        out.push(label(v),'Shared closing prices • '+price(v.start)+' → '+price(v.end)+'.',
          'Held direction throughout • '+(steady.join(', ')||'none')+'.',...flips,
          v.length===1?'One observation cannot establish persistence.':changes+' of '+(v.length-1)+' internal transitions changed direction.',
          before&&v.start.changed?'Began from '+before.state+' • '+v.start.changed.join(', ')+'.':'Start unconfirmed before the sample or across missing evidence.',
          !after?'Still present at the newest shared close.':after.changed?'Ended in '+after.state+' • '+after.changed.join(', ')+'.':'End unconfirmed across missing evidence.');
        return changes;
      }
      const left=describe(a);
      if(b){
        const right=describe(b),diff=a.length-b.length;
        out.push(diff?'Run '+(runs.indexOf(diff>0?a:b)+1)+' lasted '+Math.abs(diff)+' more observed shared close'+(Math.abs(diff)===1?'':'s')+'.':'Equal observed length.');
        if(a.length>1&&b.length>1){
          const score=left*(b.length-1)-right*(a.length-1);
          out.push(!score?'Same share of internal transitions changed direction.':'Run '+(runs.indexOf(score<0?a:b)+1)+' had fewer direction changes per internal transition.');
        }else out.push('Need two observations in each run to compare stability.');
        const [older,newer]=a.start.i>b.start.i?[a,b]:[b,a];
        const between=rows.slice(newer.start.i,older.end.i);
        const missing=between.filter(r=>!r.known).length,breaks=between.filter(r=>r.gap).length;
        out.push((between.length-1)+' intervening shared closes • '+missing+' unconfirmed • '+breaks+' gaps.');
        if(missing||breaks)out.push('Cannot trace a continuous transition between these runs.');
        else{
          const switched=items.flatMap((x,j)=>older.end.values[j]!==newer.start.values[j]?[LABEL[x.f]+' '+way(older.end.values[j])+' → '+way(newer.start.values[j])]:[]);
          out.push('Older end to newer start • '+(switched.join(', ')||'same directions at both boundaries')+'.');
          const transitions=between.slice().reverse().filter(r=>r.changed.length);
          if(transitions.length)out.push('First switch • '+time(transitions[0])+' • '+transitions[0].changed.join(', ')+'.');
        }
        out.push('These are observed directions at shared closes. They do not establish cause.');
      }
      s.sharedClose={frames:request.frames,index:a.end.i,pair:b?[runs.indexOf(a),runs.indexOf(b)]:previous};
      return {ok:true,text:out.join('\n')};
    }
    const accepts=r=>target==='aligned'?aligned(r):target==='realignment'?r.realign:
      target==='split onset'?r.onset:target==='alignment reversal'?r.reversal:
      target==='direction change'?r.changed?.length:target==='run'||target==='streak'?r.known:r.state===target;
    let r=rows[request.index],ties=0;
    if(summary){
      s.sharedClose={frames:request.frames,index:0};
      return {ok:true,text:[title,coverage,'Latest shared close • '+rows[0].state+' at '+time(rows[0])+'.',
        count(r=>r.realign)+' confirmed realignments. '+count(r=>r.changed?.length)+' direction changes between adjacent shared closes.',
        ...runs.slice(0,4).map((v,i)=>'Run '+(i+1)+' • '+spanText(v)),'Try “last split”, “longest alignment” or “compare runs one and two”.'].join('\n')};
    }
    if(run==='longest'||run==='shortest'){
      const ordered=runs.filter(a=>accepts(a.end)).sort((a,b)=>(a.length-b.length)*(run==='longest'?-1:1));
      r=ordered[0]?.end;ties=ordered.filter(a=>a.length===ordered[0].length).length;
    }else if(trace||run){
      if(latest||run==='current')r=rows[0];
      if(!r)return fail('That close falls outside this history window.');
      if(latest&&!aligned(r)||run&&!accepts(r))return fail('This shared close shows '+r.state+'.');
    }else{
      const candidates=rows.filter(x=>accepts(x)&&(move==='previous'?x.i>request.index:move==='next'?x.i<request.index:true));
      r=request.history.ordinal!=null?candidates[request.history.ordinal-1]:['first','earliest','next'].includes(move)?candidates.at(-1):candidates[0];
    }
    if(!r)return fail('No matching '+target+' found in this range.');
    const out=[title,'Selected • '+time(r)+' • '+r.state+'.',coverage];
    if(r.changed)out.push(r.changed.length?'Since the preceding shared close • '+r.changed.join(', ')+'.':'No change from the preceding shared close.');
    else out.push('No continuous confirmed comparison with the preceding close.');
    if(r.span){
      const a=r.span,before=rows[a.start.i+1],after=rows[a.end.i-1];
      out.push(spanText(a));
      if(ties>1)out.push(ties+' tied runs. Showing the most recent.');
      if(!before||!a.start.changed)out.push('Start unconfirmed before this sample or across missing evidence.');
      else out.push('Began from '+before.state+' • '+a.start.changed.join(', ')+'.');
      if(!after)out.push('Still present at the newest shared close.');
      else if(!after.changed)out.push('The end cannot be confirmed across missing evidence.');
      else out.push('Ended at '+time(after)+' • '+after.state+' • '+after.changed.join(', ')+'.');
    }
    s.sharedClose={frames:request.frames,index:r.i,event:trace?s.sharedClose?.event:run?null:target};
    return {ok:true,text:out.join('\n')};
  }
  function sharedCloseReview(s,request){
    const d=s.data,fail=text=>({ok:false,text}),items=request.frames.map(f=>d.reads.find(x=>x.f===f));
    if(items.length<2||new Set(items).size!==items.length||items.some(x=>!x))
      return fail('Choose distinct timeframes from the saved comparison • '+d.reads.map(x=>LABEL[x.f]).join(', ')+'.');
    const missing=items.filter(x=>x.closed.length<NEED);
    if(missing.length)return fail('Cannot compare every requested timeframe. '+missing.map(x=>LABEL[x.f]+' • '+(x.issue||x.closed.length+' closed candles')+
      '. Need '+(NEED-x.closed.length)+' more usable candles.').join(' ')+' Try “retry missing feeds”.');
    const tables=items.map(x=>new Map(x.closed.map((c,i)=>[c.time+SEC[x.f],i+1])));
    const shared=[...tables[0].keys()].filter(t=>tables.every(m=>m.has(t))).reverse();
    const usable=shared.filter(t=>tables.every(m=>m.get(t)>=NEED));
    if(!shared.length)return fail('No identical candle close times in the saved windows. Latest UTC closes • '+
      items.map(x=>LABEL[x.f]+' '+stamp(x.closed.at(-1).time+SEC[x.f],d.ref)).join(', ')+'. I did not substitute a nearby candle.');
    if(!usable.length)return fail('Latest shared close • '+stamp(shared[0],d.ref)+' UTC. Need '+NEED+' candles per interval by then. '+
      items.map((x,i)=>LABEL[x.f]+' • '+tables[i].get(shared[0])).join(', ')+'.');
    if(request.history)return alignmentHistory(s,request,items,tables,usable);
    const index=request.index===Infinity?usable.length-1:request.index,at=usable[index];
    if(at==null)return fail('There are '+usable.length+' usable shared closes. The selection is unchanged.');
    const rows=[d.market.toUpperCase()+(d.replay?' replay':'')+' • Shared close '+(index+1)+' of '+usable.length+' (newest first) • '+stamp(at,d.ref)+' UTC. Saved candles only.'];
    const directions=[],latest=[],prices=[],changed=[];
    for(const [i,x] of items.entries()){
      const f=LABEL[x.f],n=tables[i].get(at),extra=x.closed.length-n,c=x.closed[n-1];
      prices.push(c.close);
      const {direction,level,time,error}=closeDirection(x,n);
      const detail=error?'could not reconstruct this interval':direction?'through '+d.fmt(level)+(time?' at '+stamp(time,d.ref)+' UTC':''):'no confirmed break';
      directions.push(direction);
      latest.push(x.r.delayed?0:x.r.way);
      if(!x.r.delayed&&direction&&x.r.way&&direction!==x.r.way)changed.push(f);
      rows.push(f+' closed at '+d.fmt(c.close)+' • '+way(direction)+' ('+detail+'). '+extra+' later candles excluded. Latest saved • '+
        way(x.r.way)+(x.r.delayed?' (delayed, excluded from latest comparison)':'')+'.');
    }
    const status=ds=>new Set(ds.filter(Boolean)).size>1?'opposed':ds.every(Boolean)?'aligned':'unconfirmed';
    const then=status(directions),now=status(latest);
    rows.push('At shared close • '+then+'. Latest saved • '+now+'.');
    if(new Set(prices).size>1)rows.push('Close prices differ at the same timestamp. Verify the feeds before attributing differences to timing.');
    if(changed.length)rows.push('Direction changed since that close • '+changed.join(', ')+'.');
    if(directions.includes(0)||latest.includes(0))rows.push('Some directions are missing or delayed. A full comparison is unavailable.');
    else if(then==='opposed'&&now==='opposed')rows.push('Opposition was already visible at the shared close. The intervening candles may have changed it.');
    else if(then==='aligned'&&now==='opposed')rows.push('The split appeared after that shared close. Timing alone does not establish its cause.');
    else if(then==='opposed'&&now==='aligned')rows.push('The earlier split is absent in the latest saved directions.');
    s.sharedClose={frames:request.frames,index};
    return {ok:true,text:rows.join('\n')};
  }
  function explainSplit(env,s,request){
    const d=s.data,ticket=s.splitTicket={},comparison=s.comparisonTicket;
    if(!request.mapChange&&!request.pick&&(!request.frames||request.frames!==s.split)){s.split=null;s.ladder=null;}
    return {run:async()=>{
      if(STATE.get(env)!==s||s.missed||s.parked||comparison!==s.comparisonTicket||env.now()<s.at||env.now()-s.at>=TTL||!d.context||d.context!==chartKey(env)||
        s.splitTicket!==ticket)
        return {ok:false,text:'That reading expired or the chart changed. Ask for a new reading.'};
      if(request.mapChange==='thresholds')return thresholdChanges(s,request);
      if(request.mapChange)return alignmentChanges(s,request);
      const issue=x=>x.r.short!=null?'only '+x.r.short+' of '+NEED+' required closed candles':x.r.delayed?'older candles':!x.r.way?'no confirmed direction':'';
      const find=f=>d.reads.find(x=>x.f===f);
      const rows=['Recorded '+d.market.toUpperCase()+(d.replay?' replay':'')+' reading at '+stamp(d.ref)+' UTC. No refresh.'];
      const missing={ok:false,text:'That timeframe wasn’t in the recorded reading. Include it in a new reading first.'};
      // A break becomes available at the end of its candle. Comparing opens
      // would put a four-hour break ahead of an earlier hourly confirmation.
      const confirmed=x=>x.r.brokeAt+SEC[x.f];
      if(request.ladder||request.chronology||request.pick){
        const ordered=d.reads.slice().sort((a,b)=>SEC[b.f]-SEC[a.f]);
        if(request.chronology){
          const valid=ordered.filter(x=>!issue(x)).sort((a,b)=>confirmed(a)-confirmed(b));
          const groups=new Map();
          for(const x of valid){
            const t=confirmed(x);
            if(!groups.has(t))groups.set(t,[]);
            groups.get(t).push(LABEL[x.f]+' '+way(x.r.way)+' through '+d.fmt(x.r.broke));
          }
          rows.push('Latest recorded structure break on each interval, by candle close.');
          for(const [t,items] of groups)rows.push(stamp(t,d.ref)+' UTC — '+items.join(' and ')+(items.length>1?' (same close)':'')+'.');
          for(const x of ordered)if(issue(x))rows.push(LABEL[x.f]+' excluded — '+issue(x)+'.');
          if(!valid.length)rows.push('No confirmed breaks to order.');
          return {ok:true,text:rows.join('\n')};
        }
        const matches=[],splits=[];
        if(request.ladder)rows.push('From longest to shortest among the requested intervals. A missing direction interrupts the comparison.');
        for(const [i,x] of ordered.entries()){
          const prev=ordered[i-1],r=x.r;
          if(issue(x)){if(request.ladder)rows.push(LABEL[x.f]+' excluded — '+issue(x)+'.');continue;}
          let link='';
          if(prev&&!issue(prev)){
            const same=prev.r.way===r.way;
            const n=(same?matches:splits).push([prev.f,x.f]);
            link=' — '+(same?'aligned pair ':'split ')+n+' with '+LABEL[prev.f];
          }
          if(request.ladder)rows.push(LABEL[x.f]+' '+way(r.way)+' after a close '+(r.way>0?'above ':'below ')+d.fmt(r.broke)+link+
            (r.crossed?'. Protected level '+d.fmt(r.prot)+' challenged, awaiting its own close':'')+'.');
        }
        if(request.ladder){
          rows.push(matches.length+' aligned, '+splits.length+' opposed, '+(ordered.length-1-matches.length-splits.length)+' unconfirmed adjacent pairs.');
          if(splits.length||matches.length)rows.push('Say “explain the first '+(splits.length?'split':'aligned pair')+'”.');
          s.ladder={};
          return {ok:true,text:rows.join('\n')};
        }
        const list=request.same?matches:splits,prior=s.ladder?.same===request.same?s.ladder.index:null;
        const n=({first:1,second:2,third:3,last:list.length,next:prior==null?1:prior+1,previous:prior==null?list.length:prior-1})[request.pick]??Number(request.pick);
        if(!list[n-1])return {ok:false,text:'There are '+list.length+' adjacent '+(request.same?'aligned pairs':'splits')+' in the recorded reading. The selection is unchanged.'};
        request.frames=list[n-1];
        s.ladder={same:request.same,index:n};
      }
      if(request.anchor){
        const a=find(request.anchor);if(!a)return missing;
        if(issue(a))return {ok:false,text:rows[0]+' '+LABEL[a.f]+' has '+issue(a)+'. I can’t use it as the reference direction.'};
        const others=d.reads.filter(x=>x!==a),usable=others.filter(x=>!issue(x));
        const names=xs=>xs.map(x=>LABEL[x.f]).join(', ')||'none';
        rows.push(LABEL[a.f]+' was '+way(a.r.way)+'. Same direction — '+names(usable.filter(x=>x.r.way===a.r.way))+'. Opposite direction — '+names(usable.filter(x=>x.r.way!==a.r.way))+'.');
        for(const x of others)if(issue(x))rows.push(LABEL[x.f]+' excluded — '+issue(x)+'.');
        const challenged=[a,...usable].filter(x=>x.r.crossed);
        if(challenged.length)rows.push('Protected level challenged on '+names(challenged)+'. Only each timeframe’s own close can invalidate it.');
        s.split=null;
        return {ok:true,text:rows.join('\n')};
      }
      const [h,l]=request.frames.map(find);
      if(!h||!l)return missing;
      if(h===l)return {ok:false,text:'Choose two different timeframes from that reading.'};
      if(request.scenario)return pairScenario(d,[h,l],request,issue,rows);
      const comparable=!issue(h)&&!issue(l);
      if(request.timing&&comparable){
        const [early,late]=[h,l].sort((a,b)=>confirmed(a)-confirmed(b));
        const minutes=(confirmed(late)-confirmed(early))/60;
        rows.push(minutes?LABEL[early.f]+' confirmed at '+stamp(confirmed(early),d.ref)+' UTC. '+LABEL[late.f]+' confirmed '+minutes+' minutes later at '+stamp(confirmed(late),d.ref)+' UTC.':
          LABEL[h.f]+' and '+LABEL[l.f]+' confirmed at the same candle close, '+stamp(confirmed(h),d.ref)+' UTC.');
        return {ok:true,text:rows.join('\n')};
      }
      rows.push(!comparable?'I can’t establish agreement from this pair.':
        LABEL[h.f]+' and '+LABEL[l.f]+(h.r.way===l.r.way?' agreed on direction.':' disagreed on direction.'));
      for(const [index,x] of [h,l].entries()){
        if(request.focus!=null&&index!==request.focus)continue;
        const {r,f}=x,label=LABEL[f];
        if(issue(x)){rows.push(label+' — '+issue(x)+'.');continue;}
        const up=r.way>0;
        rows.push(label+' was '+way(r.way)+' after a close '+(up?'above ':'below ')+d.fmt(r.broke)+' on the bar opened '+stamp(r.brokeAt,d.ref)+' UTC. '+
          'Only '+an(label)+' close strictly '+(up?'below ':'above ')+d.fmt(r.prot)+' invalidates that reading.'+
          (r.crossed?' The reference price had crossed that level, pending this timeframe’s own close.':''));
      }
      if(comparable&&h.r.way!==l.r.way)rows.push('Invalidating one side ends the recorded conflict. Agreement still needs both timeframes to confirm the same direction.');
      if(comparable&&h.r.way===l.r.way){
        const between=d.reads.filter(x=>SEC[x.f]<SEC[h.f]&&SEC[x.f]>SEC[l.f]&&!issue(x)&&x.r.way!==h.r.way);
        if(between.length)rows.push('Between them, '+between.map(x=>LABEL[x.f]).join(', ')+' went the other way.');
      }
      if(comparable)rows.push('Try “which side is closer to invalidation?” or “what close keeps both valid?”'+(s.previous?' You can also say “compare the invalidation maps”.':''));
      s.split=request.frames;
      return {ok:true,text:rows.join('\n')};
    }};
  }
  function follow(text,d){
    const changes=changeQuestion(text,d);if(changes)return changes;
    const zones=zoneQuestion(text,d);if(zones)return zones;
    if(typeof text==='string'&&/^(?:so |and )?(?:what(?:'s| is) (?:uncertain|missing|unclear)|which (?:time ?frames?|readings?) (?:are missing|are uncertain|disagree|conflict)|why (?:don't|do not) they (?:agree|line up)|what would resolve (?:the |this )?(?:clash|conflict|disagreement))[?.!]*$/i.test(text.trim().replace(/’/g,"'")))
      return {ask:{markets:[d.market],frames:d.reads.map(x=>x.f),draw:false,order:false},market:d.market,show:'agree',bare:true};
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
    if(AGREE.test(q)&&!/\byou\b|^i /.test(q))return re({show:'agree'},found.length>1?found:read);
    if(/\b(?:next thing|what (?:to|should i) watch|to watch)\b/.test(q))return re({show:'watch'});
    if(found.length===1&&/^(?:ok |so )?(?:and\b|what about|how about|what does|zoom|why|explain|more|tell me|show me the)/.test(q))return re({frame:found[0]});
    if(found.length&&/^(?:ok |so )?(?:and\b|what about|how about)/.test(q))return fresh();
    if(other&&(/^(?:ok |okay |so )?(?:and|now|same|what about|how about|then)\b/.test(q)||/^(?:ok |now )?(?:do|check|read)\b/.test(q)))return fresh();
    return null;
  }
  // ---------------------------------------------------------------- one timeframe (pure: closed candles in, facts out)
  // Reuse only calculations local to a timeframe. Always reload its candles,
  // and recompute distances, direction challenges and freshness for this turn.
  const analyses=new WeakMap();
  function sameCandles(a,b){
    if(a.length!==b.length)return false;
    for(let i=a.length-1;i>=0;i--){
      const x=a[i],y=b[i];
      if(x.time!==y.time||x.open!==y.open||x.high!==y.high||x.low!==y.low||x.close!==y.close)return false;
    }
    return true;
  }
  function frameFacts(W,engine,P,previous){
    if(previous&&previous.engine===engine&&previous.planner===P&&sameCandles(W,previous.bars))return previous;
    const A=engine(W,PIVOT),ranges=P.trueRange(W),atr=ranges.at(-1);
    const zones={demand:P.zones(W,'demand',500,ranges),supply:P.zones(W,'supply',500,ranges)};
    const L=P.levels(W),levels=[...L.support,...L.resistance];
    const swings=A.last?[]:P.swings(W).filter(x=>!x.running);
    return {engine,planner:P,bars:W,A,atr,zones,levels,swings};
  }
  function frameRead(closed,engine,price,record=null,previous=null){
    const W=closed.slice(-LOOK);
    if(W.length<NEED)return {way:0,short:W.length};
    // `price`: the lowest timeframe's last closed price, so every timeframe is judged against the same one
    const facts=frameFacts(W,engine,planner(),previous);
    if(record)analyses.set(record,facts);
    const {A,atr,levels:all,swings:S}=facts,last=W.at(-1),px=price??last.close,o={way:0,atr,price:px,asOf:last.time,zones:{},levels:{}};
    const gap=(lo,hi)=>px>hi?px-hi:px<lo?lo-px:0;
    o.relevant={};
    for(const side of ['demand','supply']){
      const ordered=facts.zones[side].slice().sort((a,b)=>gap(a.low,a.high)-gap(b.low,b.high)),z=ordered[0];
      const through=x=>side==='demand'?px<x.low:px>x.high;
      if(z)o.zones[side]={...z,away:gap(z.low,z.high)/atr,through:through(z)};
      // A faster close may have moved through the closest historical zone.
      // Retain the next usable one without changing the chart planner's evidence.
      const usable=ordered.find(x=>!through(x));
      if(usable)o.relevant[side]=usable;
    }
    for(const level of all){
      if(!Number.isFinite(level.price))continue;
      const side=level.price<=px?'support':'resistance',prior=o.levels[side];
      if(!prior||Math.abs(level.price-px)<Math.abs(prior.price-px))o.levels[side]=level;
    }
    if(!A.last){const h=S.filter(x=>x.kind==='high').at(-1),l=S.filter(x=>x.kind==='low').at(-1);if(h)o.high=h;if(l)o.low=l;return o;}
    const e=A.last,d=A.trend,prot=A.prot.p,ext=A.ext.p,span=Math.abs(ext-prot);
    return {...o,way:d,crossed:d>0?px<prot:px>prot,turned:!!e.structure,brokeAt:W[e.breakIdx].time,broke:e.level,prot,protAt:W[A.prot.i].time,swept:!!A.prot.swept,ext,extAt:W[A.ext.i].time,paused:!!A.ext.fixed,depth:span?Math.min(1,Math.max(0,(d>0?ext-px:px-ext)/span)):0};
  }
  const an=n=>(/^[HM]\d/.test(n)?'an ':'a ')+n;   // "an H4 close", "a Daily close"
  const way=d=>d>0?'up':d<0?'down':'no direction';
  // when the current visit of a zone began, on the candles given; null when price is not in it on the last one
  function visitStart(B,z){let t=null;for(let i=B.length-1;i>=0;i--){if(B[i].low<=z.high&&B[i].high>=z.low)t=B[i].time;else break;}return t;}
  /* Agreement, clashes and the setup question, from the frame readings (highest first). Nothing here is scored. */
  function combine(reads,nearLimit=NEAR){
    const R=reads.filter(x=>x.r.short==null),up=R.filter(x=>x.r.way>0),down=R.filter(x=>x.r.way<0),none=R.filter(x=>!x.r.way),clash=[];
    const missing=reads.filter(x=>x.r.short!=null).map(x=>x.f);
    const delayed=R.filter(x=>x.r.delayed).map(x=>x.f);
    const challenged=R.filter(x=>x.r.crossed).map(x=>x.f);
    const unavailableLower=reads.at(-1)?.r.short!=null?reads.at(-1).f:null;
    for(let i=0;i<R.length;i++){const a=R[i],b=R.slice(i+1).find(x=>x.r.way);if(a.r.way&&b&&a.r.way!==b.r.way)clash.push({high:a,low:b});}
    const setups=[],near=[];
    for(let i=0;i<R.length-1;i++){
      const h=R[i];if(!h.r.way||h.r.crossed)continue;
      const side=h.r.way>0?'demand':'supply',z=h.r.zones[side];if(!z||z.through)continue;
      if(!Number.isFinite(z.away))continue;
      near.push({frame:h.f,side,z});
      if(z.away>nearLimit||unavailableLower)continue;
      const low=R.slice(i+1).at(-1),since=visitStart(low.closed,z),with_=low.r.way===h.r.way;
      const against=h.r.zones[side==='demand'?'supply':'demand'];
      const interrupted=R.slice(i+1,-1).filter(x=>x.r.way===-h.r.way).map(x=>x.f);
      const uncertain=h.r.delayed||low.r.delayed||low.r.crossed;
      setups.push({frame:h.f,side,z,lower:low.f,broke:with_,fresh:!uncertain&&with_&&since!=null&&low.r.brokeAt>=since,inside:z.away===0,lowerAt:low.r.brokeAt,opposite:against&&!against.through&&against.away<=nearLimit?against:null,interrupted,delayed:!!(h.r.delayed||low.r.delayed),crossed:!!low.r.crossed});
    }
    return {up:up.map(x=>x.f),down:down.map(x=>x.f),none:none.map(x=>x.f),clash,setups,near,missing,delayed,challenged,unavailableLower,count:R.length};
  }
  // ---------------------------------------------------------------- words
  const stamp=(t,ref)=>{const d=new Date(t*1000),year=ref!=null&&d.getUTCFullYear()!==new Date(ref*1000).getUTCFullYear();return d.toLocaleDateString('en-GB',{day:'numeric',month:'short',...(year?{year:'numeric'}:{}),timeZone:'UTC'})+' '+d.toISOString().slice(11,16);};
  function block(f,r,fmt,ref){
    const N=LABEL[f],on=t=>stamp(t,ref);
    if(r.short!=null)return '• '+N+': not read, '+(r.issue||'only '+r.short+' closed candles (needs '+NEED+')')+'.';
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
    if(!c.up.length&&!c.down.length)L.push('No readable timeframe has a confirmed direction.');
    else if(c.up.length+c.down.length===1)L.push('Only '+names([...c.up,...c.down])+' has a direction ('+(c.up.length?'up':'down')+'). That is too little to establish agreement.'+(c.none.length?' No direction on '+names(c.none)+'.':''));
    else if(!c.clash.length)L.push((c.up.length?names(c.up)+' up':names(c.down)+' down')+': no clash'+(c.none.length?'; '+names(c.none)+' has no direction.':'.'));
    else{L.push('They do not agree: '+[c.up.length&&names(c.up)+' up',c.down.length&&names(c.down)+' down',c.none.length&&names(c.none)+' no direction'].filter(Boolean).join('; ')+'.');
      for(const x of c.clash)L.push(LABEL[x.low.f]+' is going against '+LABEL[x.high.f]+'; the '+LABEL[x.high.f]+' reading holds until '+an(LABEL[x.high.f])+' close '+(x.high.r.way>0?'below ':'above ')+fmt(x.high.r.prot)+(x.high.r.crossed?' (price is already beyond it)':'')+'.');}
    for(const {low} of c.clash)L.push(an(LABEL[low.f]).replace(/^a/,'A')+' close '+(low.r.way>0?'below ':'above ')+fmt(low.r.prot)+' would invalidate the opposing '+LABEL[low.f]+' reading. That alone would not establish a reversal.');
    if(c.missing.length)L.push('Insufficient closed candles on '+names(c.missing)+'. Those frames are excluded from agreement.');
    if(c.delayed.length)L.push('Older data on '+names(c.delayed)+'. The market may be closed or the feed delayed. Check for newer closes before comparing current directions.');
    if(c.challenged.length)L.push('Price has crossed the protected level on '+names(c.challenged)+'. Wait for each timeframe’s own close to judge invalidation.');
    return L.join('\n');
  }
  function setupText(c,fmt,ref){
    if(c.unavailableLower)return 'Cannot check confirmation on '+LABEL[c.unavailableLower]+'. It needs '+NEED+' closed candles. I have not substituted another timeframe.';
    if(c.count<2)return 'At least two readable timeframes are needed to check a higher zone against a lower break.';
    if(c.setups.length)return c.setups.map(s=>'• '+LABEL[s.frame]+' '+way(s.side==='demand'?1:-1)+' with price '+(s.inside?'in':'at')+' its '+s.side+' '+fmt(s.z.low)+' to '+fmt(s.z.high)+'. '+
      (s.delayed?'The candles are too old to call this a current confirmation.':
       s.crossed?'The latest price is beyond the protected '+LABEL[s.lower]+' level. Recheck after that timeframe closes.':
       s.fresh?LABEL[s.lower]+' has broken '+way(s.side==='demand'?1:-1)+' since price got there ('+stamp(s.lowerAt,ref)+'): both pieces are present.':
       s.broke?LABEL[s.lower]+' already points that way, but its break ('+stamp(s.lowerAt,ref)+') is not from this visit: the confirming break is still missing.':
       'Still missing: '+an(LABEL[s.lower])+' break '+way(s.side==='demand'?1:-1)+'.')+
      (s.interrupted.length?' The intervening '+s.interrupted.map(f=>LABEL[f]).join(', ')+' structure points the other way.':'')+
      (s.opposite?' Against it: an opposite zone is close too ('+fmt(s.opposite.low)+' to '+fmt(s.opposite.high)+').':'')).join('\n');
    if(!c.near.length)return 'None I can name: no higher timeframe has both a direction and an unbroken zone on its side.';
    const n=c.near.slice().sort((a,b)=>a.z.away-b.z.away)[0];
    return 'None now: price is not at a zone that goes with its timeframe. Nearest is the '+LABEL[n.frame]+' '+n.side+' '+fmt(n.z.low)+' to '+fmt(n.z.high)+', '+n.z.away.toFixed(1)+' average '+LABEL[n.frame]+' candles away.';
  }
  const fmtOf=(cx,px)=>{const d=px>500?1:px>20?2:5;return v=>{try{if(cx?.fmt)return String(cx.fmt(v));}catch{}return Number(v).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});};};
  // Count one close per timestamp. A later valid correction replaces the first.
  function closedRows(bars,tf,ref){
    const byTime=new Map();
    if(Array.isArray(bars))for(const b of bars){
      if(!b)continue;
      const {time,open,high,low,close}=b;
      if(![time,open,high,low,close].every(Number.isFinite)||time+SEC[tf]>ref||
         low>Math.min(open,close)||high<Math.max(open,close))continue;
      byTime.set(time,{time,open,high,low,close});
    }
    return [...byTime.values()].sort((a,b)=>a.time-b.time);
  }
  // Stop waiting even if the provider doesn't support cancelling its request.
  function fetchFrame(load,ms,signal){
    return new Promise(resolve=>{
      let settled=false;
      const done=result=>{
        if(settled)return;
        settled=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);
        resolve(result);
      };
      const cancel=()=>done({}),timer=setTimeout(()=>done({issue:'the feed timed out'}),ms);
      if(signal?.aborted)return cancel();
      signal?.addEventListener('abort',cancel,{once:true});
      const failed=()=>done({issue:'the feed was unavailable'});
      try{Promise.resolve(load()).then(bars=>done({bars}),failed);}catch{failed();}
    });
  }
  async function rows(env,k,tf,ref,active,signal){
    const fallback=typeof env.candles==='function';
    let desk=false;
    try{desk=!!env.deskCan?.('rows');}catch{}
    const sources=[];
    if(desk)sources.push([()=>env.desk({do:'rows',k,tf,n:1200}),fallback?2000:6000]);
    if(fallback)sources.push([()=>env.candles(k,tf,1200),desk?4000:6000]);
    let issue='the feed was unavailable';
    for(const [load,ms] of sources){
      if(!active())break;
      const result=await fetchFrame(load,ms,signal);
      if(!active())break;
      const closed=closedRows(result.bars,tf,ref);
      if(closed.length)return {closed};
      issue=result.issue||'the feed returned no usable closed candles';
    }
    return {closed:[],issue};
  }
  const engineOf=env=>env.engine||(typeof root.msAnalyze==='function'?root.msAnalyze:null);
  /* Reads the candles and returns {ok, text, data}. Reads only. `ask` = {markets, frames}. */
  async function read(env,ask,{previous,active=()=>true,summary=true,signal}={}){
    const engine=engineOf(env);if(!engine)return {ok:false,text:'The structure reader is not loaded on this page. Open X Charts and ask again.'};
    const st=env.chartState?.();if(!st||st.ready===false)return {ok:false,text:'The chart is still loading. Try again in a moment.'};
    const cx=env.drawingChart?.(st);if(!cx)return {ok:false,text:'I can’t reach that chart. Try again in a moment.'};
    if(ask.markets.length>1)return {ok:false,text:'I read one market at a time. Which first: '+ask.markets.map(k=>k.toUpperCase()).join(' or ')+'?'};
    const market=ask.markets[0]||cx.market(),shown=cx.market()===market,replay=!!cx.replay?.();
    if(replay&&!shown)return {ok:false,text:'A replay is running on '+String(cx.market()).toUpperCase()+'. Close it before I read another market.'};
    const context=chartKey(env);
    const frames=[...new Set(ask.frames)];
    let chart=[];
    if(shown&&(replay||frames.includes(cx.interval()))){
      const bars=cx.bars?.();
      if(Array.isArray(bars))chart=bars.map(b=>({...b,time:Number.isFinite(b?.time)?b.time-(cx.TZ||0):NaN}));
    }
    if(replay&&(!Number.isFinite(chart.at(-1)?.time)||!(SEC[cx.interval()]||cx.sec?.())))
      return {ok:false,text:'The replay has no usable candle yet. Wait for it to load before comparing timeframes.'};
    const ref=replay&&chart.length?chart.at(-1).time+(SEC[cx.interval()]||cx.sec?.()||0):Math.floor(env.now()/1000);
    const reads=await Promise.all(frames.map(async f=>{
      if(shown&&cx.interval()===f){
        const closed=closedRows(chart,f,ref);
        return {f,closed,issue:closed.length?undefined:'the chart has no usable closed candles'};
      }
      return {f,...await rows(env,market,f,ref,active,signal)};
    }));
    if(!active()||!context||chartKey(env)!==context)return {ok:false,text:'The chart changed while reading. Ask again on the intended panel.'};
    const reusable=previous?.context===context&&previous.market===market&&previous.ref<=ref;
    // Prefer the lowest interval on ties. Do not carry a delayed intraday quote
    // into a more recent higher-frame close.
    const closeTime=x=>x.closed.at(-1).time+SEC[x.f];
    const source=reads.filter(x=>x.closed.length).sort((a,b)=>closeTime(b)-closeTime(a)||SEC[a.f]-SEC[b.f])[0];
    const price=source?.closed.at(-1).close;
    for(const x of reads){
      const prior=reusable&&previous.reads.find(r=>r.f===x.f);
      x.r=frameRead(x.closed,engine,price,x,prior&&analyses.get(prior));
      if(x.issue)x.r.issue=x.issue;
      if(x.r.short==null)x.r.delayed=ref-(x.r.asOf+SEC[x.f])>4*SEC[x.f];
    }
    const good=reads.filter(x=>x.r.short==null);
    if(!good.length)return {ok:false,text:'No timeframe of '+market.toUpperCase()+' has enough closed candles to read ('+NEED+' needed). Nothing is guessed.\n'+reads.map(x=>block(x.f,x.r,null,ref)).join('\n')};
    const at=source.closed.at(-1).time,fmt=fmtOf(shown?cx:null,price),c=combine(reads),age=ref-(at+SEC[source.f]);
    const text=!summary?'':[market.toUpperCase()+(replay?' in the replay':'')+', closed candles only. Last close '+fmt(price)+' ('+LABEL[source.f]+' candle of '+stamp(at)+' UTC'+(age>4*SEC[source.f]?'; no newer candle has closed, the market may be shut or the feed behind':'')+').',
      reads.map(x=>block(x.f,x.r,fmt,ref)).join('\n'),'Agreement: '+agreement(c,fmt),'Setup:\n'+setupText(c,fmt,ref),
      'This is a reading of structure and zones, not a tested edge and not a trade instruction. Say “draw it” to preview the levels on the chart.'].join('\n\n');
    return {ok:true,text,data:{market,reads,combined:c,ref,fmt,price,context,replay,panel:st.activeChart,reference:{frame:source.f,time:closeTime(source),delayed:age>4*SEC[source.f]}}};
  }
  // ---------------------------------------------------------------- drawing, through the planner's preview and approval
  const spec=data=>({market:data.market,frame:null,panel:null,dayOf:null,items:data.reads.filter(x=>x.r.short==null).map(x=>({kind:'mtf',frame:x.f,price:data.price,name:LABEL[x.f]+' reading levels'}))});
  // one planner part: the same reading worked out again on the planner's candles, so new candles are noticed before drawing
  function solve(it,B,o){
    if(it.zone){
      const {side,time,low,high}=it.zone;
      if(it.zone.market!==o.market||it.zone.frame!==it.frame)return {blocked:'compare zones again for the new market or timeframe'};
      const end=B.at(-1)?.time;
      if(!['demand','supply'].includes(side)||B.length<NEED||!Number.isFinite(end)||
         !SEC[it.frame]||o.ref-end>5*SEC[it.frame]||end+SEC[it.frame]>o.ref)
        return {blocked:'the selected zone needs a fresh closed candle'};
      const z=planner().zones(B.slice(-LOOK),side).find(v=>v.time===time&&v.low===low&&v.high===high);
      if(!z)return {blocked:'the selected zone changed or broke. Compare the zones again'};
      const col=side==='demand'?'up':'dn',edge=side==='demand'?high:low;
      return {lines:[it.name+' from '+o.fmt(low)+' to '+o.fmt(high)+'.'],
        shapes:[{type:'r',t1:time,p1:high,t2:end,p2:low,col},{type:'x',t1:time,p1:high,text:it.name,col}],
        levels:[{name:it.name,low,high,edge,price:(low+high)/2}],inds:[]};
    }
    const engine=typeof root.msAnalyze==='function'?root.msAnalyze:o.engine,r=engine?frameRead(B,engine,it.price):null,N=LABEL[it.frame];
    if(!r||r.short!=null)return {blocked:'not enough closed candles to read it'};
    const out={lines:[],shapes:[],inds:[],levels:[]},said=[],end=B.at(-1).time;
    if(r.way){const text=N+(r.way>0?' invalid below':' invalid above');out.shapes.push({type:'hr',t1:r.protAt,p1:r.prot,col:r.way>0?'up':'dn',ls:'dash',w:2},{type:'x',t1:r.protAt,p1:r.prot,text,col:r.way>0?'up':'dn'});out.levels.push({name:text,price:r.prot});said.push('invalidation '+o.fmt(r.prot));}
    for(const side of ['demand','supply']){const z=r.zones[side];if(!z)continue;const col=side==='demand'?'up':'dn';out.shapes.push({type:'r',t1:z.time,p1:z.high,t2:end,p2:z.low,col},{type:'x',t1:z.time,p1:z.high,text:N+' '+side,col});out.levels.push({name:N+' '+side+' zone',price:(z.low+z.high)/2,low:z.low,high:z.high,edge:side==='demand'?z.high:z.low});said.push(side+' '+o.fmt(z.low)+' to '+o.fmt(z.high));}
    if(!out.shapes.length)return {blocked:'it has no direction and no unbroken zone to draw'};
    out.lines.push(N+': '+said.join(', ')+'.');return out;
  }
  // ---------------------------------------------------------------- the conversation
  const STATE=new WeakMap(),pending=new WeakMap();
  const release=env=>{pending.get(env)?.abort();pending.delete(env);return STATE.delete(env);};
  function chartKey(env){
    const st=env.chartState?.(),cx=st&&st.ready!==false&&env.drawingChart?.(st);
    if(!cx)return null;
    const replay=!!cx.replay?.();
    return JSON.stringify([st.activeChart,cx.market(),cx.interval(),replay,replay?cx.bars?.()?.at(-1)?.time:null]);
  }
  // A parked reading holds no proposed action, approval or unresolved edit.
  // Its own timestamp is the only clock. Reopening does not refresh a feed.
  function reviewTime(env,s){
    try{
      if(!s||STATE.get(env)!==s||pending.has(env)||!s.data.context)return 0;
      const age=env.now()-s.at;
      if(!(age>=0&&age<TTL)||s.data.context!==chartKey(env))return 0;
      return TTL-age;
    }catch{return 0;}
  }
  function pausedReview(env){
    const s=STATE.get(env);
    if(!s?.parked)return null;
    const remainingMs=reviewTime(env,s);
    return remainingMs>0?{token:s.parked,remainingMs}:null;
  }
  function pausedProgress(env,token){
    if(!token||pausedReview(env)?.token!==token)return null;
    const s=STATE.get(env),rows=s.data.reads;
    const unavailable=rows.filter(x=>x.r?.short!=null||x.r?.delayed||!x.r).length;
    return (s.previous&&(s.deltaFocus||s.scope)?'Comparing two readings. ':'Recorded reading. ')+
      rows.length+' interval'+(rows.length===1?'':'s')+', '+unavailable+' delayed or incomplete.';
  }
  function reviewText(s){
    const d=s.data,frames=d.reads.map(x=>LABEL[x.f]).join(', ');
    const title='Recorded '+d.market.toUpperCase()+(d.replay?' replay':'')+' reading · '+frames+' · '+stamp(d.ref)+' UTC. Nothing refreshed or drawn.';
    let detail;
    if(s.setupFrame)detail=explainSetup(d,s.setupFrame).text;
    else if(s.previous&&(s.deltaFocus||s.scope))detail=changesSince(s.previous,d,s.deltaFocus||s.scope);
    else if(s.levelSides)detail=levelReport(d,s.levelSides,s.levelMode);
    else if(s.zoneOnly&&s.sides)detail=zoneReport(d,s.sides);
    else if(s.readFocus)detail=part(d,s.readFocus);
    else if(s.frameFocus)detail=part(d,{frame:s.frameFocus});
    else detail=d.reads.map(x=>block(x.f,x.r,d.fmt,d.ref)).join('\n')+'\nAgreement: '+agreement(d.combined,d.fmt);
    return title+'\n'+detail;
  }
  // A different panel cannot expose the saved reading. Only describe what
  // has to match again. Keep the original clock even during a panel switch.
  function parkedMismatch(env,s){
    const left=TTL-(env.now()-s.at);
    if(!s.parked||!(left>0&&left<=TTL)||pending.has(env))return '';
    const tail=' The review stays paused for '+Math.ceil(left/1000)+'s. Nothing resumed.';
    try{
      const current=chartKey(env);
      if(!current)return 'Wait for the chart to finish loading.'+tail;
      const old=JSON.parse(s.data.context),live=JSON.parse(current),steps=[];
      if(old[0]!==live[0])steps.push('return to panel '+old[0]);
      if(old[1]!==live[1])steps.push('restore the original market');
      if(old[2]!==live[2])steps.push('restore the original chart interval');
      if(old[3]!==live[3])steps.push(old[3]?'return to replay at the original candle':'leave replay');
      else if(old[3]&&old[4]!==live[4])steps.push('return to the original replay candle');
      if(steps.length)return 'The chart changed. Please '+steps.join(', then ')+'.'+tail;
    }catch{return 'I could not confirm the chart.'+tail;}
    return '';
  }
  function reviewTurn(q,env,s){
    const clean=q.replace(/[.!?？]+$/,'');
    const why=/^(?:why (?:can(?:not|'t|’t) i resume|won't you resume)|what do i need to resume|can i resume) (?:my |the )?(?:paused )?(?:time ?frame|mtf) review$/.test(clean);
    const list=/^(?:which intervals (?:did i pause|are in (?:my |the )?paused review)|what did i pause in (?:my |the )?timeframe review)$/.test(clean);
    const pick=/^(preview|resume|show|read) (?:the |my )?(?:paused )?(?:time ?frame|mtf) review (?:on|for|at) (?:the )?([a-z0-9 -]{1,20})$/.exec(clean);
    const f=pick&&FRAMES.find(([,re])=>new RegExp('^(?:'+re.source+')$').test(pick[2]))?.[0];
    const special=why||list||f;
    const match=/^(?:please )?(pause|hold|resume|continue|return to|discard|forget|cancel|end|how long is left on|is) (?:the |my |this )?(?:paused )?(?:multi[ -]?)?(?:time ?frame|mtf) (?:review|reading|comparison)( paused)?[.!?]*$/.exec(q);
    if(!special&&(!match||(match[1]==='is')!==!!match[2]))return null;
    const ticket={};
    if(s)s.comparisonTicket=ticket;
    const action=match?.[1],pause=/^(?:pause|hold)$/.test(action),discard=/^(?:discard|forget|cancel|end)$/.test(action);
    const fail=text=>({ok:false,text});
    return {run:async()=>{
      if(!s||STATE.get(env)!==s||s.comparisonTicket!==ticket)
        return fail('No matching timeframe review. Ask for a new reading.');
      const left=reviewTime(env,s);
      if(!left){
        const hint=parkedMismatch(env,s);
        if(hint){
          if(discard&&!/[?？]/.test(q)){
            STATE.delete(env);
            return {ok:true,text:'Discarded the paused timeframe review. The chart is unchanged.'};
          }
          return fail(hint);
        }
        if(s.parked&&STATE.get(env)===s)STATE.delete(env);
        return fail('That timeframe review expired or the chart changed. Ask for a fresh reading.');
      }
      if(special&&!s.parked)return fail('No paused timeframe review. Nothing changed.');
      if(why)return {ok:true,text:'The chart matches. Say “resume timeframe review” within '+Math.ceil(left/1000)+'s. Still paused.'};
      if(list){
        const rows=s.data.reads.map(({f,r})=>LABEL[f]+' — '+(!r||r.short!=null?'incomplete':r.delayed?'delayed':'recorded'));
        return {ok:true,text:rows.join('\n')+'\nStill paused. Say “preview timeframe review for '+LABEL[s.data.reads[0].f]+'”.'};
      }
      if((pause||discard)&&q.includes('?')||action==='is'||action==='how long is left on')
        return {ok:true,text:'The timeframe review is '+(s.parked?'paused':'open')+'. '+Math.ceil(left/1000)+'s left. Nothing changed.'};
      if(!s.parked&&(!pause||s.missed))return fail('No paused timeframe review. Ask for a reading, then say “pause timeframe review”.');
      if(discard){
        STATE.delete(env);
        return {ok:true,text:'Discarded the paused timeframe review. The chart is unchanged.'};
      }
      const {data,at,previous,scope,deltaFocus,zoneOnly,sides,levelSides,levelMode,readFocus,frameFocus,setupFrame}=s;
      const snapshot={data,at,previous,scope,deltaFocus,zoneOnly,sides,levelSides,levelMode,readFocus,frameFocus,setupFrame};
      if(f){
        if(!data.reads.some(x=>x.f===f))return fail('Choose a recorded interval from '+data.reads.map(x=>LABEL[x.f]).join(', ')+'. Still paused.');
        const focused={data,at,frameFocus:f};
        const text=reviewText(focused);
        if(!reviewTime(env,s)||s.comparisonTicket!==ticket)return fail('The reading changed. Nothing resumed.');
        if(pick[1]!=='resume'||/[?？]/.test(q))return {ok:true,text:text+'\nStill paused. Original focus unchanged.'};
        STATE.set(env,{...focused,resumed:true});
        return {ok:true,text:text+'\nShowing '+LABEL[f]+' only. All recorded intervals are retained.'};
      }
      if(pause){
        if(!s.parked)STATE.set(env,{...snapshot,parked:Object.freeze(Object.create(null))});
        return {ok:true,text:'Timeframe review paused. Say “resume timeframe review” within '+Math.ceil(left/1000)+'s to see the recorded reading.'};
      }
      const text=reviewText(snapshot);
      if(!reviewTime(env,s)||s.comparisonTicket!==ticket)return fail('The reading changed. Nothing resumed.');
      STATE.set(env,{...snapshot,resumed:true});
      return {ok:true,text:text+'\nSay “what changed since then?” to recheck these intervals.'};
    }};
  }
  function savedEvidence(before){
    return {market:before.market,panel:before.panel,replay:before.replay,context:before.context,ref:before.ref,price:before.price,reference:before.reference,
      setupEvidence:setupEvidence(before),
      reads:before.reads.map(({f,r,closed})=>({f,r,last:closed?.at(-1),breakClose:closed?.find(b=>b.time===r.brokeAt)?.close,checks:recordChecks(r,before.reads.at(-1))}))};
  }
  function setupEvidence(d){
    if(!d.combined||d.reference?.delayed||d.reads.length<2||d.reads.some(x=>x.r.short!=null||x.r.delayed))return null;
    const items=d.combined.setups.map(x=>{
      const state=x.crossed?'protected level crossed':x.fresh?'break during visit':x.broke?'earlier break only':'awaiting break';
      return LABEL[x.frame]+' '+x.side+' '+d.fmt(x.z.low)+'–'+d.fmt(x.z.high)+' ('+(x.inside?'inside':'near')+
        '), '+LABEL[x.lower]+' '+state+(x.interrupted.length?', opposed by '+x.interrupted.map(f=>LABEL[f]).join(', '):'')+
        (x.opposite?', opposite zone nearby':'');
    });
    return items.join(' / ')||'no matching setup';
  }
  const compoundRefresh=/^(?:(?:and|so|please|can you|could you) )?(?:what(?:['’]s| has)? changed|what moved|anything new|what(?:['’]s| is) different)(?: (?:in|for) (?:the |that |my )?(?:time ?frame|mtf) (?:reading|comparison))?(?: since (?:then|i asked|last time|(?:the |your |our )?(?:last|previous) (?:reading|check|comparison)))?[?.!]*$/;
  function ownsReadingChange(text,env){
    const s=STATE.get(env);
    if(typeof text!=='string'||text.length>180||!s||s.missed||s.parked||
      env.now()<s.at||env.now()-s.at>=TTL)return false;
    const q=text.toLowerCase().trim().replace(/\s+/g,' ');
    if(!/[\r\n]/.test(text)&&zoneLevelQuestion(q,s.zoneLevels))return true;
    if((!s.zoneOnly&&!/[\r\n]/.test(text)&&(directionQuestion(q,s)||directionChangeQuestion(q,s)))||checklistQuestion(q,s)||splitQuestion(q,s)?.mapChange)return true;
    return s.readFocus?.show==='compound'&&(compoundRefresh.test(q)||!!(s.previous&&s.scope?.topic==='compound'&&recordedChange(q,s)));
  }
  // A resumed reading is a historical snapshot. Only an explicit comparison
  // requests new closed candles. Hold the baseline until a valid result exists.
  function freshReview(q,env,s){
    const compound=s?.readFocus?.show==='compound'&&!s.parked&&compoundRefresh.test(q)&&env.now()>=s.at&&env.now()-s.at<TTL;
    if(!s||!s.resumed&&!compound||s.missed)return null;
    const before=s.data,frames=before.reads.map(x=>x.f);
    const full=/^(?:compare all (?:the )?timeframes (?:with now|since then)|what changed across all (?:the )?timeframes since then)[?.!]*$/.test(q);
    const refresh=/^(?:compare (?:this|that|it|the resumed reading) (?:with|to) now|refresh (?:this|the) timeframe review|what changed (?:while (?:i was away|paused)|since (?:i paused|the pause)))[?.!]*$/.test(q);
    const parsed=changeQuestion(q,before);
    if(!full&&!refresh&&!parsed&&!compound)return null;
    const ticket=s.comparisonTicket={};
    const valid=()=>{
      try{return STATE.get(env)===s&&s.comparisonTicket===ticket&&!s.missed&&env.now()>=s.at&&env.now()-s.at<TTL&&
        before.context&&before.context===chartKey(env);}catch{return false;}
    };
    const stale=()=>({ok:false,text:(compound?'The reading':'The resumed reading')+' expired or the chart changed. Ask for a new reading on the intended chart.'});
    return {run:async()=>{
      if(!valid())return stale();
      const requested=parsed?.changes;
      if(parsed?.missingFrame||requested&&new Set(requested.frames).size!==requested.frames.length)
        return {ok:false,text:'Choose distinct intervals from the resumed reading — '+frames.map(f=>LABEL[f]).join(', ')+'. Nothing refreshed.'};
      const narrow=requested&&(requested.topic!=='all'||requested.frames.length<frames.length);
      const sides=s.levelSides||(s.zoneOnly?s.sides:null);
      const topic=sides?(sides.length===1?sides[0]:s.levelSides?'levels':'zones'):s.readFocus?.show==='wrong'?'invalidation':'all';
      const frame=s.setupFrame||s.frameFocus;
      const scope=compound?{topic:'compound',topics:s.readFocus.topics,frames}:full?{topic:'all',frames}:narrow?requested:
        s.setupFrame?{topic:'all',frames:[s.setupFrame]}:s.deltaFocus||s.scope||{topic,frames:frame?[frame]:frames};
      const selected=scope.frames||frames;
      const request=new AbortController();
      pending.get(env)?.abort();pending.set(env,request);
      const active=()=>pending.get(env)===request&&valid();
      try{
        const out=await read(env,{markets:[before.market],frames,draw:false,order:false},
          {previous:before,active,summary:false,signal:request.signal});
        if(!active())return stale();
        if(!out.ok)return {ok:false,text:out.text+'\nI kept the earlier snapshot. Say “what changed since then?” to retry.'};
        const d=out.data;
        if(d.context!==before.context||d.market!==before.market||d.ref<before.ref)return stale();
        const title=(d.replay?'Replay recheck':'Closed-candle recheck')+' · '+stamp(before.ref)+' → '+stamp(d.ref)+' UTC · '+
          selected.map(f=>LABEL[f]).join(', ')+(compound?'':' · '+scope.topic)+'.';
        if(compound&&(d.reference.delayed||d.reads.some(x=>{
          const old=before.reads.find(y=>y.f===x.f);
          return old&&x.r.asOf<old.r.asOf;
        })))return {ok:false,text:'The reference close is delayed or candle history moved backwards. I kept the previous timeframe reading for a retry.'};
        const usable=d.reads.some(x=>selected.includes(x.f)&&x.r.short==null&&!x.r.delayed);
        const delta=changesSince(before,d,scope);
        if(!usable)return {ok:false,text:title+'\n'+delta+'\nNo current reading for the selected intervals. I kept the earlier snapshot for a retry.'};
        const detail=full||narrow||compound?'':s.setupFrame?'\n'+explainSetup(d,s.setupFrame).text:
          !s.deltaFocus&&!s.scope&&s.readFocus?'\n'+part(d,s.readFocus):'';
        const text=title+'\n'+delta+detail+'\nSay “repeat the comparison” to review these readings without refreshing.';
        if(!active())return stale();
        STATE.set(env,{data:d,at:env.now(),previous:savedEvidence(before),scope,deltaFocus:scope,
          ...(!full&&!narrow?{levelSides:s.levelSides,levelMode:s.levelMode,zoneOnly:s.zoneOnly,sides:s.sides,readFocus:s.readFocus,frameFocus:s.frameFocus}:{})});
        return {ok:true,text};
      }catch{return {ok:false,text:'I couldn’t finish the timeframe comparison. Nothing was drawn.'};}
      finally{if(pending.get(env)===request)pending.delete(env);}
    }};
  }
  const sameGap=(a,b,price)=>Math.abs(a-b)<=Number.EPSILON*Math.max(1,Math.abs(price))*4;
  function zoneChoice(d,side,frame){
    const eligible=d.reads.filter(x=>!frame||x.f===frame);
    if(!eligible.length)return {error:'That timeframe wasn’t in the comparison. Include it in a new comparison first.'};
    const matches=[];
    for(const {f,r} of eligible){
      const z=r.relevant?.[side];
      if(!z||r.delayed||r.short!=null||![z.low,z.high,z.time,d.price].every(Number.isFinite))continue;
      matches.push({f,z,gap:Math.max(d.price-z.high,z.low-d.price,0)});
    }
    if(!matches.length)return {error:'No current '+side+' zone was available for that selection.'};
    matches.sort((a,b)=>a.gap-b.gap);
    const tied=matches.filter(v=>sameGap(v.gap,matches[0].gap,d.price));
    if(tied.length>1)return {error:'The nearest '+side+' zones are tied. Name one timeframe — '+tied.map(v=>LABEL[v.f]).join(' or ')+'.'};
    const {f,z:{time,low,high}}=matches[0];
    return {item:{kind:'mtf',frame:f,name:LABEL[f]+' '+side+' zone',zone:{side,time,low,high,market:d.market,frame:f}}};
  }
  function eligibleLevel(r,side,price){
    const x=r.levels?.[side];
    if(r.short!=null||r.delayed||!Number.isFinite(price)||!Number.isFinite(x?.price)||
       !Number.isSafeInteger(x.touches)||x.touches<2||(side==='support'?x.price>price:x.price<=price))return null;
    return {...x,gap:Math.abs(x.price-price)};
  }
  function chooseLevel(d,side,mode,frame){
    if(!Number.isFinite(d.price)||d.reference?.delayed)return {error:'The reference price is missing or delayed.'};
    if(frame&&!d.reads.some(x=>x.f===frame))return {error:'Include that timeframe in the comparison first.'};
    const choices=[];
    for(const {f,r} of d.reads){
      if(frame&&f!==frame)continue;
      const x=eligibleLevel(r,side,d.price);
      if(x&&Number.isFinite(x.first)&&Number.isFinite(x.last))choices.push({...x,f});
    }
    if(!choices.length)return {error:'There is no current repeated '+side+' level for that selection.'};
    choices.sort((a,b)=>mode==='touches'?b.touches-a.touches:a.gap-b.gap);
    const top=choices[0],ties=choices.filter(x=>mode==='touches'?x.touches===top.touches:sameGap(x.gap,top.gap,d.price));
    if(ties.length>1)return {error:'The '+side+' levels are tied. Name one timeframe — '+ties.map(x=>LABEL[x.f]).join(' or ')+'.'};
    const {price,touches,first,last,f}=top;
    return {item:{kind:'sr',side,frame:f,count:1,selected:{market:d.market,side,mode,frame:frame||null,
      frames:d.reads.map(x=>x.f),price,touches,first,last}}};
  }
  // Re-evaluate against the planner's closed rows on preview and again on approval.
  // A repeated price alone cannot identify the original cluster of turning points.
  function confirmLevel(item,market,ref,series){
    const x=item.selected;
    if(!x||market!==x.market||item.side!==x.side||!['support','resistance'].includes(x.side))return false;
    const reads=series.map(({f,bars})=>({f,bars,end:bars.length?bars.at(-1).time+SEC[f]:-Infinity}));
    const source=reads.filter(x=>x.end<=ref&&Number.isFinite(x.end)).sort((a,b)=>b.end-a.end||SEC[a.f]-SEC[b.f])[0];
    if(!source||ref-source.end>4*SEC[source.f])return false;
    const price=source.bars.at(-1).close;
    for(const row of reads){
      const {bars,f,end}=row;
      if(bars.length<NEED||end>ref||ref-end>4*SEC[f]){row.r={short:bars.length};continue;}
      const L=planner().levels(bars.slice(-LOOK)),side=x.side;
      const level=[...L.support,...L.resistance].filter(y=>side==='support'?y.price<=price:y.price>price)
        .sort((a,b)=>Math.abs(a.price-price)-Math.abs(b.price-price))[0];
      row.r={levels:{[side]:level}};
    }
    const chosen=chooseLevel({price,reads,market},x.side,x.mode,x.frame).item;
    return !!chosen&&chosen.frame===item.frame&&['price','first','last','touches'].every(k=>chosen.selected[k]===x[k]);
  }
  function previewLevel(q,env,s,P){
    if(q.includes('@')||q.length>160)return null;
    let frame;
    for(const [f,re] of FRAMES)q=q.replace(re,()=>{frame=f;return '@';});
    const m=/^(?:please |can you |could you )?(?:draw|mark|preview|plot) (?:the )?(?:(nearest|closest|most touched) )?(?:(@) )?(support|resistance|level|one)(?: level)?(?: (?:on|from) (@))?( with (?:the )?most touches)?(?: please)?[.!]*$/.exec(q);
    if(!m||m[2]&&m[4]||!frame&&!m[1]&&!m[5])return null;
    const side=['support','resistance'].includes(m[3])?m[3]:s.levelSides.length===1?s.levelSides[0]:null;
    const mode=m[1]==='most touched'||m[5]?'touches':'distance';
    const d=s.data,fail=text=>({ok:false,text:text+' Nothing was drawn.'});
    const valid=()=>STATE.get(env)===s&&!s.missed&&env.now()>=s.at&&env.now()-s.at<TTL&&d.context&&chartKey(env)===d.context;
    return {run:async()=>{
      try{
        if(!valid())return fail('The comparison changed. Compare the levels again.');
        if(!side)return fail('Which side should I preview, support or resistance?');
        if(!s.levelSides.includes(side))return fail('Compare '+side+' first to see which level you’re choosing.');
        if(m[5]&&m[1]&&m[1]!=='most touched')return fail('Should I rank by distance or by touch count?');
        const old=chooseLevel(d,side,mode,frame);
        if(old.error)return fail(old.error);
        const latest=await read(env,{markets:[d.market],frames:d.reads.map(x=>x.f)},{previous:d,summary:false,active:()=>STATE.get(env)===s});
        if(!valid())return fail('The chart or comparison changed during the refresh.');
        if(!latest.ok)return fail(latest.text);
        const fresh=chooseLevel(latest.data,side,mode,frame);
        if(fresh.error||JSON.stringify(fresh.item)!==JSON.stringify(old.item)){
          STATE.set(env,{...s,data:latest.data,at:env.now(),previous:null,scope:null});
          return fail((fresh.error||'The chosen level changed. Review the updated comparison.')+'\n'+levelReport(latest.data,s.levelSides,mode));
        }
        const reason=frame?'Selected timeframe':mode==='touches'?'Most touches among the compared levels':'Shortest distance to the reference close';
        const result=await P.propose(env,{market:d.market,items:[fresh.item]},[reason+' — '+LABEL[fresh.item.frame]+' '+side+'.'],valid);
        if(result.ok&&STATE.get(env)===s)release(env);
        return result;
      }catch{return fail('I couldn’t refresh that level. Compare the timeframes again.');}
    }};
  }
  // Keep filters on the recorded cross-timeframe comparison. A ranked
  // selection is a reference to one of those frames, never a drawing.
  function zoneLensQuestion(q,prior){
    if(typeof q!=='string'||q.length>150||q.includes('@'))return null;
    let a=q.toLowerCase().trim().replace(/\s+/g,' ').replace(/[.!?？]+$/,'')
      .replace(/^(?:(?:and|actually|no|sorry|please|can you|could you)[, ]+)+/,'')
      .replace(/\b(?:h|aitch) (one|four)\b/g,(_,v)=>v==='one'?'h1':'h4')
      .replace(/\b(five|fifteen|thirty|one|four)(?= (?:minutes?|hours?)\b)/g,v=>({five:5,fifteen:15,thirty:30,one:1,four:4})[v]);
    const sort=/^(?:rank|sort|order) (?:my |these |the |those )?(?:(supply|demand) )?zones by (width|distance|return visits|visits|timeframe)(?: (ascending|descending))?$/.exec(a);
    if(sort)return {side:sort[1],metric:sort[2].replace('return ',''),order:sort[3]};
    const top=/^which (?:of (?:the|these) )?(?:(supply|demand) )?zone (?:is (?:the )?|has (?:the )?)(widest|narrowest|farthest|closest|most visits|fewest visits)$/.exec(a);
    if(top)return {side:top[1],metric:top[2].includes('visits')?'visits':/widest|narrowest/.test(top[2])?'width':'distance',
      order:/widest|farthest|most/.test(top[2])?'descending':'ascending'};
    if(!prior)return null;
    const compare=/^compare (?:the )?(first|second|third|fourth|fifth|sixth|last|selected|that|this|\d+) (?:ranked )?(?:zone |one )?(?:to|against|with|and|versus) (?:the )?(first|second|third|fourth|fifth|sixth|last|previous|next|\d+)(?: ranked)?(?: zone| one| zones)?$/.exec(a);
    if(compare)return {pair:compare.slice(1)};
    if(/^(?:compare|explain) (?:the )?tied leaders$/.test(a))return {leaders:true};
    if(prior.pair){
      const aspect=/^(?:(?:which|what) (?:one )?(?:is |has )?(closer|wider|narrower|more visits|newer|older)|(?:do they overlap|where do they overlap|show their overlap)|(compare them again|repeat the zone comparison))$/.exec(a);
      if(aspect)return {aspect:aspect[1]||(aspect[2]?'all':'overlap')};
      const choose=/^(?:select|inspect|show|use) (?:the )?(former|latter|closer|wider|narrower|newer|older)(?: one| zone)?$/.exec(a);
      if(choose)return {choose:choose[1]};
    }
    if(/^(?:show all timeframes|restore all intervals|include all timeframes)$/.test(a))return {all:true};
    if(/^(?:reverse (?:the )?(?:order|ranking)|other way round)$/.test(a))return {reverse:true};
    if(/^(?:undo (?:that |the )?zone filter|undo (?:the )?ranking change)$/.test(a))return {undo:true};
    if(/^(?:why (?:is|was) (?:that|this) (?:one )?first|explain the ranking)$/.test(a))return {explain:true};
    const side=/^(?:use|i meant|what about|just|switch to) (?:the )?(supply|demand|other side)(?: zones?)?(?: instead)?$/.exec(a);
    if(side)return {side:side[1]};
    const pick=/^(?:show|inspect|select|explain|preview|mark) (?:the )?(first|second|third|fourth|fifth|sixth|next|previous|last|selected|that) (?:ranked )?(?:zone|one)$/.exec(a);
    if(pick)return {pick:pick[1],preview:/^(?:mark|preview)/.test(a)&&!/[?？]/.test(q)};
    const frames=[];
    for(const [f,re] of FRAMES)a=a.replace(re,()=>{frames.push(f);return '@';});
    if(frames.length&&/^(?:keep only|just|only|exclude|drop|leave out|include|add back|i meant) @(?:,? and @|, @)*(?: only| instead)?$/.test(a))
      return {frames,op:/^(?:drop|leave out|exclude)/.test(a)?'drop':/^(?:include|add back)/.test(a)?'add':'only'};
    return null;
  }
  function zoneLens(d,sides,prior,req){
    const fail=text=>({ok:false,text:text+' The saved comparison is unchanged.'});
    const frames=d.reads.map(x=>x.f);
    let side=req.side||prior?.side||(sides.length===1?sides[0]:null);
    if(side==='other side')side=prior.side==='supply'?'demand':'supply';
    if(!side)return fail('Rank supply or demand?');
    if(!sides.includes(side))return fail('First compare '+side+' zones for these timeframes.');
    if(req.undo&&!prior?.past?.length)return fail('No earlier zone ranking to restore.');
    const restored=req.undo?prior.past.at(-1):null;
    if(restored)side=restored.side;
    const metric=restored?.metric||req.metric||prior?.metric;
    const order=restored?.order||(req.reverse?(prior.order==='ascending'?'descending':'ascending'):
      req.order||(req.metric?metric==='distance'?'ascending':'descending':prior.order));
    let scope=restored?.scope||(req.all?frames:prior?.scope||frames);
    if(req.frames){
      if(new Set(req.frames).size!==req.frames.length||req.frames.some(f=>!frames.includes(f)))
        return fail('Choose distinct intervals from '+frames.map(f=>LABEL[f]).join(', ')+'.');
      if(req.op==='drop'&&req.frames.some(f=>!scope.includes(f)))return fail('That interval is already outside the ranking.');
      scope=req.op==='drop'?scope.filter(f=>!req.frames.includes(f)):req.op==='add'?[...new Set([...scope,...req.frames])]:req.frames;
      if(!scope.length)return fail('Keep at least one timeframe.');
    }
    if(!Number.isFinite(d.price))return fail('Missing reference close.');
    const list=[],omitted=[];
    for(const {f,r} of d.reads){
      if(!scope.includes(f))continue;
      const z=r.relevant?.[side];
      const why=r.delayed?'delayed':r.short!=null?'insufficient candles':
        !z||![z.low,z.high,z.time].every(Number.isFinite)||z.high<z.low?'no verified zone':
        metric==='visits'&&(!Number.isSafeInteger(z.visits)||z.visits<0)?'unknown visits':'';
      if(why){omitted.push(LABEL[f]+' • '+why);continue;}
      const width=z.high-z.low,distance=Math.max(z.low-d.price,d.price-z.high,0);
      list.push({f,z,width,distance,value:({width,distance,visits:z.visits,timeframe:SEC[f]})[metric]});
    }
    if(!list.length)return fail('No eligible '+side+' zones. '+omitted.join('. '));
    list.sort((a,b)=>(order==='ascending'?1:-1)*(a.value-b.value)||SEC[b.f]-SEC[a.f]);
    const tie=(a,b)=>['width','distance'].includes(metric)?sameGap(a.value,b.value,d.price):a.value===b.value;
    const leaders=list.filter(x=>tie(x,list[0]));
    const previous=list.findIndex(x=>x.f===prior?.focus);
    const index=req.pick?({first:0,second:1,third:2,fourth:3,fifth:4,sixth:5,last:list.length-1,next:previous+1,previous:previous-1,selected:previous,that:previous})[req.pick]:
      restored?list.findIndex(x=>x.f===restored.focus):req.explain?previous:leaders.length===1?0:-1;
    if(req.pick&&previous<0&&['next','previous','that','selected'].includes(req.pick))return fail('Select a numbered zone first. The leading values tie.');
    if(req.pick&&!list[index])return fail('Choose a zone from 1 to '+list.length+'.');
    const label=x=>LABEL[x.f]+' '+side;
    const lines=[d.market.toUpperCase()+' • saved '+stamp(d.ref)+' UTC • reference close '+d.fmt(d.price)+'. No refresh.',
      'Ranked by '+metric+' '+order+'. '+(leaders.length>1?'Tied leaders • '+leaders.map(label).join(', ')+'. Longer intervals listed first.':'')];
    if(req.pair||req.leaders||req.aspect||req.choose){
      const number=w=>/^\d+$/.test(w)?Number(w)-1:({first:0,second:1,third:2,fourth:3,fifth:4,sixth:5,last:list.length-1,
        selected:previous,this:previous,that:previous})[w];
      let pair;
      if(req.leaders){
        if(leaders.length!==2)return fail('There are '+leaders.length+' leading zones. Name two ranked positions to compare.');
        pair=leaders;
      }else if(req.pair){
        const [a,b]=req.pair,i=number(a);
        pair=[list[i],list[b==='previous'?i-1:b==='next'?i+1:number(b)]];
      }else pair=prior?.pair?.map(f=>list.find(x=>x.f===f));
      if(!pair?.[0]||!pair[1]||pair[0]===pair[1])return fail('Choose two distinct ranked zones in the current list.');
      const [a,b]=pair;
      const winner=aspect=>{
        const field=aspect==='closer'?'distance':aspect==='more visits'?'visits':/newer|older/.test(aspect)?'time':'width';
        const key=x=>field==='time'||field==='visits'?x.z[field]:x[field];
        const av=key(a),bv=key(b);
        if(!Number.isFinite(av)||!Number.isFinite(bv)||field==='visits'&&![av,bv].every(v=>Number.isSafeInteger(v)&&v>=0))return undefined;
        if(field==='width'||field==='distance'?sameGap(av,bv,d.price):av===bv)return null;
        return (av<bv)===['closer','narrower','older'].includes(aspect)?a:b;
      };
      if(req.choose){
        const x=req.choose==='former'?a:req.choose==='latter'?b:winner(req.choose);
        if(!x)return fail('There is no unique match. Say “select the former” or “select the latter”.');
        return zoneLens(d,sides,prior,{pick:['first','second','third','fourth','fifth','sixth'][list.indexOf(x)]||'last'});
      }
      for(const x of pair)lines.push('Rank '+(list.indexOf(x)+1)+' • '+label(x)+' • '+d.fmt(x.z.low)+' to '+d.fmt(x.z.high)+'.');
      const aspect=req.aspect||'all';
      if(aspect==='all'||aspect==='overlap'){
        const lo=Math.max(a.z.low,b.z.low),hi=Math.min(a.z.high,b.z.high);
        lines.push(sameGap(lo,hi,d.price)?'The zones touch at '+d.fmt(lo)+'.':lo>hi?'No overlap. Gap '+d.fmt(lo-hi)+'.':
          'Overlap • '+d.fmt(lo)+' to '+d.fmt(hi)+'. '+(d.price>=lo&&d.price<=hi?'Reference close inside.':'Reference close outside.'));
      }
      for(const what of aspect==='all'?['closer','wider','newer','more visits']:aspect==='overlap'?[]:[aspect]){
        const x=winner(what),value=r=>what==='closer'?d.fmt(r.distance):what==='more visits'?r.z.visits:
          /newer|older/.test(what)?stamp(r.z.time)+' UTC':d.fmt(r.width);
        lines.push(what+' • '+(x===undefined?'unknown':(x?label(x):'tie')+' ('+value(a)+' vs '+value(b)+')')+'.');
      }
      if(aspect==='all'||aspect==='more visits')lines.push('Visits use each interval’s own history. Counts span different durations.');
      lines.push('Say “select the former” or “select the latter” to focus one zone.');
      return {ok:true,text:lines.join('\n'),lens:{...prior,pair:pair.map(x=>x.f)}};
    }
    list.forEach((x,i)=>{
      if(req.pick&&index!==i)return;
      lines.push((i+1)+'. '+label(x)+' • '+d.fmt(x.z.low)+' to '+d.fmt(x.z.high)+' • width '+d.fmt(x.width)+' • '+
        (x.distance===0?'inside':'distance '+d.fmt(x.distance))+' • visits '+(x.z.visits??'unknown')+(index===i?' • selected':''));
    });
    if(omitted.length)lines.push('Excluded • '+omitted.join(', ')+'.');
    if(req.explain)lines.push(({distance:'Distance is the gap from the reference close to the closest edge, zero inside.',
      width:'Width is the upper edge minus the lower edge in price units.',timeframe:'Intervals are ordered by duration.',
      visits:'Visits count returns to each zone on its own timeframe. Candle windows span different durations.'})[metric]);
    const past=prior?.past||[],snapshot=prior&&{side:prior.side,scope:prior.scope,metric:prior.metric,order:prior.order,focus:prior.focus};
    return {ok:true,text:lines.join('\n'),lens:{side,scope,metric,order,focus:list[index]?.f,
      past:req.undo?past.slice(0,-1):prior&&!req.explain?[...past,snapshot].slice(-6):past}};
  }
  function previewZone(q,env,s,P,guard=()=>true){
    let frame=null;
    if(q.includes('@'))return null;
    for(const [f,re] of FRAMES)q=q.replace(re,()=>{frame=f;return '@';});
    const match=/^(?:please |can you |could you )?(?:draw|mark|preview|plot|box) (?:the )?(?:(nearest|closest) )?(?:(@) )?(demand|supply)(?: zone)?(?: (?:on|from) (@))?(?: please)?[.!]*$/.exec(q);
    if(!match||match[2]&&match[4]||!frame&&!match[1])return null;
    const side=match[3],d=s.data;
    const fail=text=>({ok:false,text:text+' Nothing was drawn.'});
    const valid=()=>guard()&&STATE.get(env)===s&&!s.missed&&env.now()>=s.at&&env.now()-s.at<TTL&&d.context&&chartKey(env)===d.context;
    return {run:async()=>{
      try{
        if(!valid())return fail('The chart or comparison changed. Compare the zones again.');
        if(!s.sides.includes(side))return fail('First compare '+side+' zones on the timeframes you want.');
        const old=zoneChoice(d,side,frame);
        if(old.error)return fail(old.error);
        const latest=await read(env,{markets:[d.market],frames:d.reads.map(x=>x.f)},{previous:d,summary:false,active:()=>STATE.get(env)===s});
        if(!valid())return fail('The chart or comparison changed during the refresh.');
        if(!latest.ok)return fail(latest.text);
        const fresh=zoneChoice(latest.data,side,frame);
        if(fresh.error||JSON.stringify(fresh.item)!==JSON.stringify(old.item)){
          STATE.set(env,{...s,data:latest.data,at:env.now(),previous:null,scope:null,zoneLens:null});
          return fail((fresh.error||'The selected zone changed. Review the updated comparison first.')+'\n'+zoneReport(latest.data,s.sides));
        }
        const result=await P.propose(env,{market:d.market,items:[fresh.item]},['Only the selected zone is included.'],valid);
        if(result.ok&&STATE.get(env)===s)release(env);
        return result;
      }catch{return fail('I couldn’t refresh that zone. Compare the timeframes again.');}
    }};
  }
  const DRAW=/^(?:(?:yes|ok|okay|please|and|now|can you|could you)[, ]+)*(?:draw|preview|show|mark|plot|put)(?: (?:it|that|this|these|those|them|the (?:levels|zones|reading|analysis)))?(?: (?:on|onto) (?:the |my )?chart)?(?: please)?[.!?]*$/;
  // Correct only the interval set of the immediately preceding reading. Never
  // forward the transcript to the drawing parser or change the chart interval.
  function ownsIntervalReply(text,env,latest){
    const s=STATE.get(env),choice=s?.intervalChoice;
    if(!choice||s.missed||s.parked||typeof text!=='string'||typeof latest!=='string')return false;
    if(choice.prompt!==latest){s.intervalChoice=null;return false;}
    if(env.now()<s.at||env.now()-s.at>=TTL)return false;
    // Expired answers receive the correction-expired message rather than
    // turning a short reply such as "M5" into a screen change.
    return !!reviseReading(text.trim().toLowerCase().replace(/\s+/g,' '),s,env,choice,true);
  }
  function reviseReading(q,s,env,choice,choiceOnly=false){
    if(q.length>180||q.includes('@'))return null;
    const prior=s.data.reads.map(x=>x.f),labels=prior.map(f=>LABEL[f]).join(', ');
    const ticket=s.comparisonTicket;
    let chosenAt=null;
    const valid=()=>STATE.get(env)===s&&s.comparisonTicket===ticket&&!s.missed&&
      (chosenAt==null||env.now()>=chosenAt&&env.now()-chosenAt<120000)&&s.data.context&&chartKey(env)===s.data.context&&
      env.now()>=s.at&&env.now()-s.at<TTL;
    const prompt=text=>({run:async()=>({ok:false,text:valid()?text:'The chart or reading changed. Ask for a new comparison.'})});
    function revise(market,frames){
      const ask={markets:[market],frames:sorted(frames),order:false,draw:false};
      const focus=s.levelSides?{show:'levels',sides:s.levelSides,mode:s.levelMode}:
        s.zoneOnly?{show:'zones',sides:s.sides}:s.readFocus||{};
      return {run:async()=>{
        if(!valid())return {ok:false,text:'The chart or reading changed. Ask for a new comparison.'};
        const reply=await answer(env,ask,{...focus,context:s.data.context,market,correction:valid},s.data).run();
        if(!reply.ok)return reply;
        return {...reply,text:'Updated reading — '+(market!==s.data.market?market.toUpperCase()+' on ':'')+ask.frames.map(f=>LABEL[f]).join(', ')+'. The chart is unchanged.\n'+reply.text};
      }};
    }
    let cmd=q.replace(/[.!?]+$/,'').replace(/’/g,"'").replace(/^(?:please |can you |could you )?/,'')
      .replace(/^(?:(?:no|sorry|actually|wait)[, ]+)+/,'').replace(/,? please$/,'')
      .replace(/\b(one|four|five|fifteen|thirty)(?=[ -](?:hour|minute|min))/g,w=>({one:1,four:4,five:5,fifteen:15,thirty:30})[w])
      .replace(/\b([14])[ -]hours?\b/g,'$1h')
      .replace(/\b(?:h|aitch) (one|four|1|4)\b/g,(_,n)=>n==='one'||n==='1'?'h1':'h4')
      .replace(/\b(?:m|em) (five|fifteen|thirty|5|15|30)\b/g,(_,n)=>'m'+({five:5,fifteen:15,thirty:30}[n]||n));
    const ids=[];
    // Keep the order the user spoke, independent of the FRAMES table order.
    for(const [f,re] of FRAMES)cmd=cmd.replace(re,()=>{ids.push(f);return '@'+(ids.length-1)+'@';});
    cmd=cmd.replace(/@(\d+)@ (?:time ?frame|interval)\b/g,'@$1@');
    // Accept only complete market names, never a substring of a command.
    if(!choiceOnly&&/^(?:i meant?|i said|make that|use|replace|change|same (?:reading|comparison|analysis) (?:on|for)) /.test(cmd)){
      const marketOf=value=>{
        const P=planner(),name=P.normal(value).trim(),tokens=P.lex(name);
        return tokens.length===1&&tokens[0].t==='market'&&tokens[0].s===name?tokens[0].k:null;
      };
      const swap=/^(?:replace|change) (.+?) (?:with|to) (.+)$/.exec(cmd);
      const named=/^(?:i meant?|i said|make that|use|same (?:reading|comparison|analysis) (?:on|for)) (.+?)(?:(?:,? not | instead of | rather than )(.+?)| instead)?(?: (?:on|across) (@\d@(?:,? and @\d@|, @\d@)*))?$/.exec(cmd);
      const market=(swap||named)&&marketOf(swap?swap[2]:named[1]);
      if(market){
        const old=swap?swap[1]:named[2];
        if(old&&marketOf(old)!==s.data.market)return prompt('The last reading was for '+s.data.market.toUpperCase()+'. Name that market or just the replacement.');
        if(ids.length&&(!named?.[3]||ids.length>6||new Set(ids).size!==ids.length))return prompt(UNCLEAR);
        if(!ids.length&&market===s.data.market)return prompt('That reading already covers '+market.toUpperCase()+' on '+labels+'.');
        return revise(market,ids.length?ids:prior);
      }
    }
    const askWhich=(to,at=env.now())=>({run:async()=>{
      if(!valid()||env.now()<at||env.now()-at>=120000)return {ok:false,text:'That correction expired or the chart changed. Ask for a new comparison.'};
      const text='Which interval should '+LABEL[to]+' replace in '+labels+'? Say the interval or choose its position.\n'+prior.map((f,i)=>(i+1)+'. '+LABEL[f]).join('\n');
      s.intervalChoice={to,at,prompt:text};
      return {ok:false,text};
    }});
    // An incomplete comparison edit holds frame IDs only. Keep the original
    // snapshot until all names are resolved, even across several prompts.
    function askMissing(plan,at,reason=''){
      const available=Object.keys(LABEL).filter(f=>!plan.fixed.includes(f));
      return {run:async()=>{
        if(!valid()||env.now()<at||env.now()-at>=120000)return {ok:false,text:'That correction expired or the chart changed. Ask for a new comparison.'};
        const pending=plan.missing.map(f=>LABEL[f]).join(', ');
        const fixed=plan.fixed.length?' Keeping '+sorted(plan.fixed).map(f=>LABEL[f]).join(', ')+'.':'';
        const text=reason+'What should replace '+pending+'?'+fixed+
          ' Choose '+(plan.missing.length>1?'one at a time or in that order':'one interval')+' from '+available.map(f=>LABEL[f]).join(', ')+'. No refresh yet.';
        s.intervalChoice={plan,at,prompt:text};
        return {ok:false,text};
      }};
    }
    if(choice?.plan){
      const {plan,at}=choice;
      const list=/^(?:use |i meant |make (?:that|it) |with |to )?(@\d@(?:(?:,? and |, | then )@\d@)*)(?: instead)?$/.exec(cmd);
      const repeat=/^(?:which ones?|which intervals?|what are (?:my|the) options|repeat the choices|what are you keeping)$/.test(cmd);
      if(/^(?:nevermind|never mind|cancel(?: the)? correction|keep (?:the )?original (?:intervals|reading))$/.test(cmd))
        return prompt('I kept the original reading on '+labels+'.');
      if(list||repeat||/^(?:monthly|mn1?|1mo|\d{1,3} ?(?:minutes?|hours?|m|h))$/.test(cmd)){
        if(env.now()<at||env.now()-at>=120000)return prompt('That correction expired. Give the complete interval change again.');
        if(repeat||q.includes('?'))return askMissing(plan,at);
        if(!list)return askMissing(plan,at,'That interval is unavailable. ');
        // Token IDs are assigned by the frame table, so read them back in
        // transcript order for a partial reply to several missing slots.
        const values=Array.from(list[1].matchAll(/@(\d)@/g),m=>ids[m[1]]);
        if(values.length>plan.missing.length)return askMissing(plan,at,'That is more intervals than needed. ');
        if(new Set([...plan.fixed,...values]).size!==plan.fixed.length+values.length)
          return askMissing(plan,at,'Choose distinct intervals. ');
        const fixed=plan.fixed.concat(values),missing=plan.missing.slice(values.length);
        if(missing.length)return askMissing({fixed,missing},at);
        if(fixed.length===prior.length&&fixed.every(f=>prior.includes(f)))return prompt('Those changes leave the same intervals. I kept '+labels+'.');
        chosenAt=at;
        return revise(s.data.market,fixed);
      }
    }else if(choice){
      const pick=/^(?:replace |the |i meant )?(?:@(\d)@|(?:number )?([1-6])|(first|second|third|fourth|fifth|sixth|last|shortest|longest)(?: one| interval| time ?frame)?)$/.exec(cmd);
      const options=/^(?:which ones?|which intervals?|what are (?:my|the) options|repeat the choices)$/.test(cmd);
      if(/^(?:nevermind|never mind|cancel (?:the )?correction|keep (?:it|them) as (?:it is|they are))$/.test(cmd))return prompt('I kept the original reading on '+labels+'.');
      if(pick||options){
        if(env.now()<choice.at||env.now()-choice.at>=120000)return prompt('That correction expired. Tell me which interval to replace and its replacement.');
        const index=pick?.[2]?Number(pick[2])-1:['first','second','third','fourth','fifth','sixth'].indexOf(pick?.[3]);
        const from=ids[0]||(/^(?:last|shortest)$/.test(pick?.[3])?prior.at(-1):pick?.[3]==='longest'?prior[0]:prior[index]);
        if(options||q.includes('?')||!prior.includes(from))return askWhich(choice.to,choice.at);
        chosenAt=choice.at;
        return revise(s.data.market,prior.map(f=>f===from?choice.to:f));
      }
    }
    if(choiceOnly)return null;
    if(s.readFocus?.show==='compound'){
      // Resolve every edit against the original list before fetching any
      // candles. Spoken positions and names may refer to the same source.
      const same=/^(?:same (?:questions?|topics|checks|reading|comparison)|check (?:those|them) again) (?:on|for|across) (@\d@(?:(?:,? and |, | plus | vs )@\d@)*)(?: instead)?$/.exec(cmd);
      if(same){
        if(ids.length>6||new Set(ids).size!==ids.length)return prompt('Name one to six distinct intervals. I kept '+labels+'.');
        return revise(s.data.market,ids);
      }
      const changes=cmd.split(/(?:,? and then |,? and |, | then )/);
      const removed=new Set(),added=new Set(),replacements=[];
      let matched=false;
      for(const piece of changes){
        const swap=/^(?:(?:replace|swap|change) )?(?:the )?(?:@(\d)@|(first|second|third|fourth|fifth|sixth|last)(?: one| interval| time ?frame)?) (?:with|for|to) (?:the )?@(\d)@$/.exec(piece);
        const incomplete=/^(?:replace|swap|change) (?:the )?(?:@(\d)@|(first|second|third|fourth|fifth|sixth|last)(?: one| interval| time ?frame)?)(?: (?:with|for|to)(?: (?:another interval|something else|monthly|mn1?|\d{1,3} ?(?:minutes?|hours?|m|h)))?)?$/.exec(piece);
        const drop=/^(?:remove|drop|exclude) @(\d)@$/.exec(piece);
        const add=/^(?:add|include) @(\d)@$/.exec(piece);
        if(!swap&&!incomplete&&!drop&&!add){matched=false;break;}
        if(!matched&&!/^(?:replace|swap|change|remove|drop|exclude|add|include) /.test(piece))break;
        if(changes.length===1&&!swap?.[2]&&(!incomplete||/^change @\d@$/.test(piece)))break;
        matched=true;
        const source=swap||incomplete;
        const index=source?.[2]==='last'?prior.length-1:['first','second','third','fourth','fifth','sixth'].indexOf(source?.[2]);
        const from=add?null:drop?ids[drop[1]]:source[2]?prior[index]:ids[source[1]];
        const to=drop||incomplete?null:add?ids[add[1]]:ids[swap[3]];
        if(!add&&(!prior.includes(from)||removed.has(from)))return prompt('Choose each original interval once from '+labels+'. No changes made.');
        if(add&&added.has(to)||swap&&from===to)return prompt('Name distinct replacements. I kept '+labels+'.');
        if(from)removed.add(from);
        if(add)added.add(to);
        if(source)replacements.push({from,to});
      }
      if(matched){
        const next=prior.filter(f=>!removed.has(f)).concat([...added]);
        if(next.length+replacements.length>6||new Set(next).size!==next.length)
          return prompt('Keep one to six distinct intervals. I kept '+labels+'.');
        const missing=[];
        for(const {from,to} of replacements){
          if(!to||next.includes(to))missing.push(from);
          else next.push(to);
        }
        if(missing.length)return askMissing({fixed:next,missing},env.now());
        if(!next.length)return prompt('Keep at least one interval. I kept '+labels+'.');
        if(next.length===prior.length&&next.every(f=>prior.includes(f)))return prompt('Those changes leave the same intervals. I kept '+labels+'.');
        return revise(s.data.market,next);
      }
    }
    if(!ids.length||ids.length>2)return null;
    const contrast=/^(?:i (?:meant|mean|said) |use |read |compare |make that )?(?:the )?@(\d)@(?:,? not | instead of | rather than )(?:the )?@(\d)@$/.exec(cmd);
    const reverse=/^(?:(?:replace|change|swap) (?:the )?@(\d)@ (?:with|to|for) |not (?:the )?@(\d)@(?:,? (?:but |i meant |use )?))(?:the )?@(\d)@$/.exec(cmd);
    const ranked=/^(?:replace|change|swap) (?:the )?(shortest|fastest|lowest|longest|slowest|highest) (?:one|interval|time ?frame) (?:with|to|for) @(\d)@$/.exec(cmd);
    const single=/^(?:(?:i meant|i mean|make that) @\d@(?: instead)?|use @\d@ instead)$/.test(cmd);
    const add=/^(?:also include|include|add) @(\d)@ (?:in|to) (?:the |that |this )?(?:reading|comparison|analysis)$/.exec(cmd);
    const drop=/^(?:drop|remove|exclude) @(\d)@ from (?:the |that |this )?(?:reading|comparison|analysis)$/.exec(cmd);
    if(!contrast&&!reverse&&!ranked&&!single&&!add&&!drop)return null;
    if(single&&prior.length>1)return prior.includes(ids[0])?prompt(LABEL[ids[0]]+' is already in the reading. I kept '+labels+'.'):askWhich(ids[0]);
    const from=add?null:drop?ids[drop[1]]:contrast?ids[contrast[2]]:reverse?ids[reverse[1]??reverse[2]]:
      ranked&&/^(shortest|fastest|lowest)$/.test(ranked[1])?sorted(prior).at(-1):sorted(prior)[0];
    const to=drop?null:contrast?ids[contrast[1]]:reverse?ids[reverse[3]]:ranked?ids[ranked[2]]:ids[0];
    if(from&&!prior.includes(from))return prompt(LABEL[from]+' wasn’t in the last reading. I checked '+labels+'.');
    if(to&&prior.includes(to))return prompt(LABEL[to]+' is already in the reading. I kept '+labels+'.');
    const frames=prior.filter(f=>f!==from);
    if(to)frames.push(to);
    if(!frames.length||frames.length>6)return prompt('Keep one to six intervals. I kept '+labels+'.');
    return revise(s.data.market,frames);
  }
  /* null = not mine; else {run}. A follow-up is only taken straight after a reading. */
  function coverageQuestion(text,s){
    const prior=s.checklist?.coverage?s.checklist:null;
    const named=[];
    let subject=text;
    for(const [f,re] of FRAMES)subject=subject.replace(re,()=>{named.push(f);return '@';});
    const scope={frame:prior?.frame,parents:prior?.parents};
    if(/^(?:compare (?:the )?(?:last two|both) (?:feed checks|setup reviews|coverage checks)|what changed (?:in setup coverage|after (?:the )?(?:retry|refresh))|show (?:the )?feed changes)$/.test(subject))
      return {...scope,coverage:'changes'};
    if(/^(?:which (?:feeds|time ?frames) (?:recovered|came back)|what (?:feeds|time ?frames) (?:came back|recovered)|show recovered feeds)(?: after (?:the )?(?:retry|refresh))?$/.test(subject))
      return {...scope,coverage:'changes',filter:'recovered'};
    if(/^(?:which (?:feeds|time ?frames) (?:got worse|dropped out|are still missing)|show (?:the )?(?:remaining feed gaps|lost feeds))$/.test(subject))
      return {...scope,coverage:'changes',filter:/still missing|remaining/.test(subject)?'blocked':'lost'};
    if(/^(?:what changed (?:in|for|on) (?:the )?@ (?:setup|pair) evidence|compare @ (?:setup|pair) evidence (?:before and after|since the retry))$/.test(subject))
      return {coverage:'changedPair',frame:named[0]};
    if(/^(?:compare (?:the )?(?:setup coverage|setup pairs|available setups)|which setup pairs (?:can i compare|are usable|are available|are blocked)|what can (?:we|i) still compare|show (?:the )?setup coverage)$/.test(subject))
      return {coverage:'summary'};
    if(/^(?:compare (?:the )?(?:setup (?:coverage|evidence) (?:for|on) @ (?:and|with|vs) @|@ (?:and|with|vs) @ setup (?:coverage|evidence)))$/.test(subject))
      return {coverage:'summary',parents:named};
    if(/^(?:(?:show|explain|inspect) (?:the )?(?:setup (?:coverage|evidence) (?:for|on) @|@ setup (?:coverage|evidence))|what can (?:we|i) still check on @)$/.test(subject))
      return {coverage:'evidence',frame:named[0]};
    if(/^(?:what would (?:restoring|recovering|fixing) @ (?:change|unlock)|what if (?:only )?@ (?:came back|recovered|was available))$/.test(subject))
      return {coverage:'restore',repair:named[0],frame:prior?.frame,parents:prior?.parents};
    if(!prior)return null;
    const same={frame:prior.frame,parents:prior.parents};
    if(/^(?:what changed (?:in|for) (?:this|that) pair|did (?:its|the) evidence change|show (?:the )?before and after evidence)$/.test(subject))
      return {...same,coverage:'changedPair'};
    if(/^(?:which pairs (?:became usable|lost coverage|are still blocked)|compare (?:the )?pair coverage)$/.test(subject))
      return {...same,coverage:'changes',filter:/became/.test(subject)?'opened':/lost/.test(subject)?'closed':/blocked/.test(subject)?'stuck':'pairs'};
    if(/^(?:which (?:feed|time ?frame) (?:should (?:i|we) (?:restore|fix) first|blocks the most pairs)|show (?:the )?feed priorities)$/.test(subject))
      return {...same,coverage:'priority'};
    if(/^(?:what if (?:all|both) (?:the )?feeds (?:came back|recovered)|what still needs checking after a refresh)$/.test(subject))
      return {...same,coverage:'restore',repair:'all'};
    if(/^(?:show (?:the )?(?:pair evidence|evidence for (?:this|that) pair)|what supports (?:this|that) pair|why (?:this|that) pair)$/.test(subject))
      return {...same,coverage:'evidence'};
    if(/^(?:show (?:the )?reference evidence|where did (?:that|the) price come from|why can(?:'t|t) (?:i|we|you) use (?:that|the) close)$/.test(subject))
      return {...same,coverage:'reference'};
    const move=/^(?:(?:show|inspect|explain)(?: me)? )?(?:the )?(first|last|next|previous|same)(?: setup)? pair$/.exec(subject);
    if(move)return {...same,coverage:prior.coverage==='changedPair'?'changedPair':'evidence',move:move[1]};
    if(/^(?:show (?:all|both) (?:setup )?pairs|back to (?:the )?pair comparison)$/.test(subject))return {...same,coverage:'summary'};
    return null;
  }
  // Coverage is a property of a pair of recorded feeds. Restoring a feed
  // would allow rechecking criteria, never supply a hypothetical break.
  function compareCoverage(before,d,request,pairs,k){
    const fail=text=>({ok:false,text:text+' Nothing refreshed.'});
    if(!before)return fail('I need two readings. Say “what changed?” for a fresh check, then “compare both setup reviews”.');
    if(!before.context||before.context!==d.context||before.market!==d.market||before.panel!==d.panel||
       before.replay!==d.replay||!(d.ref>=before.ref)||before.reads.length!==d.reads.length||
       before.reads.some((x,i)=>x.f!==d.reads[i].f))return fail('I need the same chart, mode and requested intervals in chronological order.');
    const lower=d.reads.at(-1),oldLower=before.reads.at(-1);
    const old=x=>before.reads.find(p=>p.f===x.f),ok=x=>x.r.short==null&&!x.r.delayed;
    const label=x=>x.r.short!=null?(x.r.issue||x.r.short+'/'+NEED+' closed candles'):
      (x.r.delayed?'delayed':'available')+' at '+stamp(x.r.asOf+SEC[x.f],d.ref)+' UTC';
    const lines=[d.market.toUpperCase()+(d.replay?' replay':'')+' • '+stamp(before.ref)+' → '+stamp(d.ref)+' UTC. Recorded readings only.'];
    const sameRef=before.reference?.frame===d.reference?.frame&&Number.isFinite(before.reference?.time)&&
      d.reference?.time>=before.reference.time&&!before.reference.delayed&&!d.reference.delayed;
    const refSource=sameRef&&d.reads.find(x=>x.f===d.reference.frame);
    const refIssue=refSource?checkHistory(old(refSource),refSource):'the price source changed, went backwards or was delayed';
    const filter=request.filter;
    const feedKinds=['recovered','lost','blocked'];
    const compact=request.coverage==='changedPair';
    const visible=compact?[pairs[k]]:pairs;
    let focus=null;
    if(!filter||feedKinds.includes(filter)){
      const feedLines=[];
      for(const x of [...visible.map(p=>p.x),lower]){
        const a=old(x);
        const kind=!ok(a)&&ok(x)?'recovered':ok(a)&&!ok(x)?'lost':!ok(x)?'blocked':'available';
        if(filter&&filter!==kind&&!(filter==='blocked'&&!ok(x)))continue;
        if(filter&&!focus)focus=pairs.find(p=>p.x===x);
        const issue=ok(a)&&ok(x)&&checkHistory(a,x);
        feedLines.push(LABEL[x.f]+' • '+kind+' • '+label(a)+' → '+label(x)+(issue?' • '+issue:'')+'.');
      }
      lines.push(...(feedLines.length?feedLines:['No matching feed changes in this comparison.']));
    }
    if(!feedKinds.includes(filter))for(const {x,name,gaps} of visible){
      const a=old(x),was=ok(a)&&ok(oldLower),now=!gaps.length;
      const change=was?now?'stable':'closed':now?'opened':'stuck';
      if(filter&&filter!=='pairs'&&filter!==change)continue;
      if(filter&&!focus)focus=pairs.find(p=>p.x===x);
      lines.push(name+' • '+({opened:'newly usable',closed:'lost coverage',stable:'available in both readings',stuck:'still blocked'})[change]+'.');
      if(!was||!now){
        lines.push('Earlier gaps • '+([a,oldLower].filter(x=>!ok(x)).map(x=>LABEL[x.f]).join(', ')||'none')+
          '. Current gaps • '+(gaps.map(x=>LABEL[x.f]).join(', ')||'none')+'. Both readings need complete history to compare setup evidence.');
        continue;
      }
      const issues=[x,lower].map(y=>[LABEL[y.f],checkHistory(old(y),y)]).filter(([,issue])=>issue);
      if(issues.length){lines.push('Cannot compare evidence • '+issues.map(v=>v.join(' — ')).join(', ')+'.');continue;}
      const direction=r=>r.way?way(r.way):'no direction';
      for(const y of [x,lower]){
        const b=old(y).r,r=y.r;
        if(compact||b.way!==r.way||b.brokeAt!==r.brokeAt){
          const describe=v=>direction(v)+(Number.isFinite(v.brokeAt)?' (break candle '+stamp(v.brokeAt,d.ref)+' UTC)':'');
          lines.push(LABEL[y.f]+' • '+describe(b)+' → '+describe(r)+'.');
        }
      }
      if(refIssue){lines.push('Distance and timing comparison withheld • '+refIssue+'.');continue;}
      if(compact){
        const result=setupChecklistChanges(before,d,x.f);
        if(result.ok)lines.push(...result.text.split('\n').slice(2));
        else lines.push(result.text);
      }
    }
    if(lines.length===1)lines.push('No matching pair changes in this comparison.');
    focus=focus||pairs[k];
    if(d.reference?.delayed)lines.push('The current reference is delayed. No current setup confirmation.');
    lines.push('Feed recovery alone does not confirm a setup. Selected '+focus.name+'. Say “what changed for this pair?” or “show pair evidence”.');
    return {ok:true,text:lines.join('\n'),frame:focus.x.f};
  }
  function setupCoverage(d,request,before){
    const fail=text=>({ok:false,text:text+' No refresh or chart changes.'});
    const lower=d.reads.at(-1),lf=lower.f;
    const parents=d.reads.slice(0,-1).filter(x=>!request.parents||request.parents.includes(x.f));
    if(!parents.length||request.parents&&parents.length!==request.parents.length)
      return fail('Choose distinct higher intervals from this reading. '+LABEL[lf]+' is reserved for confirmation.');
    if(request.repair&&request.repair!=='all'&&!d.reads.some(x=>x.f===request.repair))return fail('That interval was not requested.');
    const position=request.frame?parents.findIndex(x=>x.f===request.frame):0;
    if(position<0)return fail('Choose a higher interval from this reading. '+LABEL[lf]+' is the confirmation interval.');
    const k=({next:position+1,previous:position-1,last:parents.length-1,first:0})[request.move]??position;
    if(!parents[k])return fail('No further pair in that direction. Still on '+LABEL[parents[position].f]+' → '+LABEL[lf]+'.');
    const frame=parents[k].f;
    const missing=x=>x.r.short!=null||x.r.delayed;
    const faults=d.reads.filter(missing);
    const reason=x=>x.r.short!=null?(x.r.issue||x.r.short+'/'+NEED+' closed candles, short by '+Math.max(0,NEED-x.r.short)):
      x.r.delayed?'delayed close at '+stamp(x.r.asOf+SEC[x.f],d.ref)+' UTC':'history available';
    const ref=d.reference,source=d.reads.find(x=>x.f===ref?.frame);
    const stale=!source||ref.delayed||!Number.isFinite(d.price)||!Number.isFinite(ref.time);
    const pairs=parents.map(x=>({x,name:LABEL[x.f]+' → '+LABEL[lf],gaps:[x,lower].filter(missing)}));
    if(request.coverage==='changes'||request.coverage==='changedPair')return compareCoverage(before,d,request,pairs,k);
    const lines=['Recorded '+d.market.toUpperCase()+(d.replay?' replay':'')+' • '+stamp(d.ref)+' UTC. No refresh or chart changes.',
      'Confirmation stays on '+LABEL[lf]+'. '+(faults.length||stale?'Incomplete reading. No overall confirmation.':'Feed coverage alone cannot confirm a setup.')];
    const pair=pairs[k];
    if(request.coverage==='reference'){
      lines.push(source&&Number.isFinite(ref.time)&&Number.isFinite(d.price)?
        'Reference • '+LABEL[source.f]+' '+d.fmt(d.price)+' at '+stamp(ref.time,d.ref)+' UTC'+(ref.delayed?' (delayed).':'.'):'Reference unavailable.');
      lines.push('The latest closed candle supplies a price. The shortest interval wins a tie. Structure needs '+NEED+' closed candles.');
      if(source)lines.push(LABEL[source.f]+' • '+reason(source)+'.');
      if(source?.f!==lf||lower.r.short!=null)lines.push('A price alone cannot replace '+LABEL[lf]+' confirmation.');
    }else if(request.coverage==='priority'||request.coverage==='restore'){
      const impact=faults.map(x=>({x,affected:pairs.filter(p=>p.gaps.includes(x)),unlock:pairs.filter(p=>p.gaps.length===1&&p.gaps[0]===x)}))
        .sort((a,b)=>b.unlock.length-a.unlock.length||b.affected.length-a.affected.length);
      const all=request.repair==='all';
      const selected=impact.filter(t=>!request.repair||all||t.x.f===request.repair);
      if(!selected.length)lines.push('No flagged history or delay issue '+(request.repair&&!all?'on '+LABEL[request.repair]:'in the recorded feeds')+'.');
      for(const {x,affected,unlock} of selected){
        lines.push(LABEL[x.f]+' • '+reason(x)+' • affects '+affected.length+' of '+pairs.length+' pairs. Restoring only this feed would fill the last data gap for '+(unlock.map(p=>p.name).join(', ')||'no pair')+'.');
      }
      if(request.repair){
        const left=faults.filter(x=>!all&&x.f!==request.repair);
        lines.push('Other flagged feeds • '+(left.map(x=>LABEL[x.f]).join(', ')||'none')+'.');
        if(all)lines.push('With all feeds restored, '+pairs.length+' pair checks could be repeated.');
      }
      lines.push('Recheck direction, protected levels, zone contact and break timing together. A refresh can change the evidence.');
    }else{
      if(!missing(lower)){
        const r=lower.r;
        lines.push(LABEL[lf]+' • '+(r.way?way(r.way)+' structure':'no confirmed direction')+
          (Number.isFinite(r.brokeAt)?', break candle '+stamp(r.brokeAt,d.ref)+' UTC':'')+
          (r.crossed?' • protected level challenged':'')+'.');
      }
      for(const p of request.coverage==='summary'?pairs:[pair]){
        lines.push(p.name+' • '+(p.gaps.length?'blocked by '+p.gaps.map(x=>LABEL[x.f]+' ('+reason(x)+')').join(' and '):
          stale?'reference unavailable or delayed':'both feeds usable for comparison')+'.');
        const r=p.x.r;
        if(!missing(p.x)){
          lines.push(LABEL[p.x.f]+' • '+(r.way?way(r.way)+' structure'+(Number.isFinite(r.brokeAt)?', break candle '+stamp(r.brokeAt,d.ref)+' UTC':''):'no confirmed direction')+'.');
          if(r.way&&!stale){
            const side=r.way>0?'demand':'supply',z=r.zones?.[side];
            lines.push(r.crossed?'Protected level challenged. Await its own close.':!z?'No matching '+side+' zone.':
              side+' '+d.fmt(z.low)+'–'+d.fmt(z.high)+(z.through?' • reference passed through.':Number.isFinite(z.away)?' • '+z.away.toFixed(3)+' average ranges from the reference.':' • distance unavailable.'));
          }
        }
        if(!p.gaps.length&&!stale){
          const candidate=d.combined.setups.find(x=>x.frame===p.x.f);
          if(candidate?.fresh){
            lines.push('Recorded break during the visit. Check the full criteria and cautions.');
            if(candidate.interrupted.length)lines.push('Opposing structure • '+candidate.interrupted.map(f=>LABEL[f]).join(', ')+'.');
            if(candidate.opposite)lines.push('Nearby opposite zone.');
          }else if(!candidate)lines.push('No qualifying zone within '+NEAR+' average ranges.');
          else lines.push('No fresh matching break during a qualifying visit.');
        }
      }
      lines.push('Selected '+pair.name+'. Ask “show pair evidence”, “next pair” or “show feed priorities”.');
    }
    if(stale)lines.push('The reference needs rechecking before any current distance comparison.');
    if(faults.length)lines.push('Say “retry missing feeds” to refresh all requested intervals together.');
    return {ok:true,text:lines.join('\n'),frame};
  }
  function checklistQuestion(q,s){
    if(q.length>160||q.includes('@'))return null;
    const frames=[];
    let text=q.replace(/’/g,"'").replace(/[.!?]+$/,'').replace(/^(?:(?:please|and|so|could you|can you)[, ]+)+/,'');
    const coverage=coverageQuestion(text,s);
    if(coverage)return coverage;
    for(const [f,re] of FRAMES)text=text.replace(re,()=>{frames.push(f);return '@';});
    if(frames.length>1)return null;
    const target=frames[0]||s.checklist?.frame||s.setupFrame||null;
    const request=text.replace(/(?: on| for)? @$/,'').replace(/@ /,'').replace(/ the /g,' ');
    const next=/^(?:what should i (?:check|verify|recheck) next|what (?:needs checking|comes) first|show (?:the )?verification order|what is blocking confirmation|what's blocking confirmation)(?: (?:for|in) (?:this |that )?setup)?$/.test(request);
    const impact=/^(?:which (?:conflicts|cautions) (?:block|prevent) (?:this |that )?(?:setup |setup's )?confirmation|do (?:these |those )?(?:cautions|conflicts) (?:block|invalidate) (?:this |that )?setup|separate (?:the )?blockers from (?:the )?cautions)$/.test(request);
    if((next||impact)&&(s.checklist||s.setupFrame||/\bsetup\b/.test(request)))
      return {mode:impact?'impact':'next',frame:target,limit:s.checklist?.limit};
    const proximity=/^(?:what if (?:we (?:used|use)|(?:setup )?proximity (?:limit )?(?:were|was))|preview (?:setup )?proximity(?: at| of)?) (\d{1,3}(?:\.\d{1,4})?|\.\d{1,4}|a quarter|a half|half|one|zero)(?: average ranges?)?(?: for (?:this |that )?setup)?$/.exec(request);
    const again=s.checklist?.limit!=null&&/^(?:what about|try|how about) (\d{1,3}(?:\.\d{1,4})?|\.\d{1,4})(?: average ranges?)?(?: instead)?$/.exec(request);
    if((proximity&&(/proximity|average ranges?/.test(request)||s.checklist))||again){
      const token=(proximity||again)[1];
      const limit=({'a quarter':.25,'a half':.5,half:.5,one:1,zero:0})[token]??Number(token);
      return {frame:target,mode:'all',limit};
    }
    if(s.checklist?.limit!=null&&/^(?:back to (?:original|recorded) (?:checks|setup|criteria)|end proximity preview|show recorded checks)$/.test(request))
      return {frame:target,mode:'all'};
    if(/^(?:what (?:has )?changed (?:in|for|on)|compare|show changes (?:in|to)) setup (?:checks|criteria|checklist|requirements)$/.test(request))
      return {shift:'all',frame:target};
    const filter=request.match(/^(?:which (setup )?(?:checks|conditions|requirements|ones) (?:are |were )?|show (?:me )?(?:setup )?)(newly met|newly passed|lost|no longer met|uncomparable|incomparable|cannot be compared|couldn't be compared)(?: checks| requirements)?$/);
    if(filter&&(filter[1]||s.checklist?.shift))
      return {shift:/^new/.test(filter[2])?'new':/^(lost|no longer)/.test(filter[2])?'lost':'unknown',frame:target};
    const suffix='(?: (?:for|on|in) (?:the |this |that )?(?:@ )?(?:multi[ -]timeframe |mtf )?(?:trade |trading )?(?:setup|opportunity)(?: on @)?)?';
    let mode;
    if(new RegExp("^(?:what(?:'s| is) (?:still )?missing|what (?:else )?(?:is needed|needs to happen)|which (?:conditions|checks) (?:are missing|failed|are unmet))"+suffix+'$').test(text))mode='missing';
    else if(new RegExp('^(?:what passed|which (?:checks|conditions) (?:passed|are met|are satisfied))'+suffix+'$').test(text))mode='passed';
    else if(new RegExp('^(?:what are the cautions|show (?:the )?cautions|what conflicts remain)'+suffix+'$').test(text))mode='cautions';
    else if(/^(?:show|give|read|repeat)(?: me)? (?:the |this |that )?(?:@ )?(?:setup|opportunity) (?:checks|criteria|checklist)(?: on @)?$/.test(text))mode='all';
    if(!mode)return null;
    const prior=s.checklist;
    if(!/\b(?:setup|opportunity)\b/.test(text)&&!prior&&!s.setupFrame&&s.readFocus?.show!=='setup')return null;
    return {mode,frame:frames[0]||prior?.frame||s.setupFrame||null,limit:prior?.limit};
  }
  // Save only the result of contact/timing checks, not a second candle history.
  function recordChecks(r,lower){
    const z=r.way?r.zones?.[r.way>0?'demand':'supply']:null;
    const since=z&&lower.closed?.length?visitStart(lower.closed,z):null;
    const match=lower.r.way===r.way&&Number.isFinite(lower.r.brokeAt);
    return {direction:!!r.way,intact:!r.crossed,zone:!!z,bounds:z&&[z.time,z.low,z.high].join('/'),
      valid:z&&!z.through,near:Number.isFinite(z?.away)?z.away<=NEAR:null,
      contact:since!=null,match,timing:since!=null&&match&&lower.r.brokeAt>=since,clear:!lower.r.crossed};
  }
  function checkHistory(old,row){
    if(!old||old.r.short!=null||row.r.short!=null)return 'insufficient history';
    if(old.r.delayed||row.r.delayed)return 'delayed candles';
    const anchor=old.last||old.closed?.at(-1),bars=row.closed;
    if(!anchor||!bars?.length||anchor.time!==old.r.asOf||bars.at(-1).time!==row.r.asOf||row.r.asOf<old.r.asOf)
      return 'missing or reversed candle history';
    const same=bars.find(x=>x.time===anchor.time);
    if(!same)return 'previous candle missing';
    if(['open','high','low','close'].some(k=>!Number.isFinite(anchor[k])||anchor[k]!==same[k]))return 'previous candle revised';
    return null;
  }
  function setupChecklistChanges(before,d,frame,mode='all'){
    if(!before)return {ok:false,text:'I need two readings. Ask “what changed?” first, then “compare setup checks”.'};
    if(before.market!==d.market||before.panel!==d.panel||before.replay!==d.replay||d.ref<before.ref||
      before.reference?.frame!==d.reference?.frame||before.reference?.delayed||d.reference?.delayed)
      return {ok:false,text:'I cannot compare setup checks across changed charts, reversed time or different or delayed reference candles.'};
    const low=d.reads.at(-1),prev=before.reads.at(-1),parents=d.reads.slice(0,-1).filter(x=>!frame||x.f===frame);
    if(!parents.length)return {ok:false,text:'Choose a higher interval from the recorded reading.'};
    const lines=[d.market.toUpperCase()+(d.replay?' replay':'')+' setup checks · '+stamp(before.ref)+' → '+stamp(d.ref)+' UTC. No refresh or chart changes.'];
    const lowerIssue=prev.f!==low.f?'confirmation interval changed':checkHistory(prev,low);
    for(const row of parents){
      const old=before.reads.slice(0,-1).find(x=>x.f===row.f);
      const issue=checkHistory(old,row);
      lines.push(LABEL[row.f]+' → '+LABEL[low.f]);
      if(issue){lines.push('Cannot compare — '+issue+'.');continue;}
      const a=old.checks||recordChecks(old.r,prev),b=recordChecks(row.r,low);
      const groups={new:[],lost:[],unknown:[]};
      function compare(key,label){
        if(a[key]==null||b[key]==null)groups.unknown.push(label+' unavailable');
        else if(a[key]!==b[key])groups[b[key]?'new':'lost'].push(label);
      }
      compare('direction','confirmed direction');
      if(!a.direction||!b.direction||old.r.way!==row.r.way)
        groups.unknown.push('direction-dependent checks because direction changed or was missing');
      else{
        compare('intact','higher protected level unchallenged');
        compare('zone','matching '+(row.r.way>0?'demand':'supply')+' zone');
        if(!a.zone||!b.zone||a.bounds!==b.bounds)groups.unknown.push('zone validity, distance and visit timing because the zone changed or was missing');
        else{
          compare('valid','zone intact');
          if(a.valid&&b.valid){
            compare('near','within '+NEAR+' average ranges');
            if(!lowerIssue){
              compare('contact','zone contact');
              compare('timing','matching break during the visit');
            }
          }else groups.unknown.push('distance and contact timing because the zone was breached');
        }
        if(!lowerIssue)compare('match','matching '+LABEL[low.f]+' break');
      }
      if(lowerIssue)groups.unknown.push('confirmation checks — '+lowerIssue);
      else compare('clear',LABEL[low.f]+' protected level unchallenged');
      for(const [key,label] of Object.entries({new:'Newly met',lost:'No longer met',unknown:'Cannot compare'}))
        if(mode===key||mode==='all'||key==='unknown'&&groups.unknown.length)
          lines.push(label+' — '+(groups[key].join(', ')||'none')+'.');
    }
    return {ok:true,text:lines.join('\n')};
  }
  // Explain the same predicates used by combine(). Keep conflicting context
  // separate from the tests for a matching break on the current zone visit.
  function setupReviewOrder(d,parent,lower,threshold,missing,delayed){
    const r=parent.r,l=lower.r,hf=LABEL[parent.f],lf=LABEL[lower.f],steps=[];
    for(const row of missing){
      const gap=NEED-row.r.short;
      steps.push(gap>0?'Get '+gap+' more closed candle'+(gap===1?'':'s')+' for '+LABEL[row.f]+' before comparing intervals':
        'Check the candle timestamps on '+LABEL[row.f]+' against the reference time before comparing intervals');
    }
    for(const row of delayed)steps.push('Check the timestamp on '+LABEL[row.f]+' and obtain an up-to-date closed candle');
    // The direction determines the relevant side. Do not infer one from another interval.
    if(r.short!=null||r.delayed)return steps;
    if(!r.way){steps.push('Check for a confirmed structure break on '+hf+' before selecting a zone');return steps;}
    if(r.crossed){steps.push('Check the next '+hf+' close against the challenged protected level '+d.fmt(r.prot));return steps;}
    const side=r.way>0?'demand':'supply',z=r.zones[side];
    if(!z||z.through){
      steps.push('Check for an intact '+hf+' '+side+' zone'+(z?' because the reference close crossed the recorded one':''));
      return steps;
    }
    if(!Number.isFinite(z.away)){steps.push('Verify the distance to '+hf+' '+side+' before testing proximity');return steps;}
    if(z.away>threshold){
      steps.push('Recheck '+hf+' '+side+' proximity on a new reading. The recorded gap exceeds the limit by '+(z.away-threshold).toFixed(4)+' average ranges');
      return steps;
    }
    if(l.short!=null||l.delayed)return steps;
    if(l.crossed)steps.push('Check the challenged '+lf+' protected level on its own close');
    const start=visitStart(lower.closed,z);
    if(start==null){
      steps.push('Look for a closed '+lf+' candle overlapping '+d.fmt(z.low)+' to '+d.fmt(z.high)+' before checking break timing');
    }else if(l.way!==r.way||!Number.isFinite(l.brokeAt)||l.brokeAt<start){
      const reason=l.way===-r.way?'The recorded direction opposes '+hf:
        !Number.isFinite(l.brokeAt)?'No break time was recorded':l.brokeAt<start?'The earlier break predates contact':'Direction is unconfirmed';
      steps.push(reason+'. Check for a '+lf+' break '+way(r.way)+' during the visit starting '+stamp(start,d.ref)+' UTC');
    }else if(start===l.brokeAt){
      steps.push('Review finer data for the '+lf+' candle at '+stamp(start,d.ref)+' UTC. Its range cannot establish whether contact preceded the break');
    }
    return steps;
  }
  function setupChecklist(d,frame,mode='all',limit=undefined){
    const trial=limit!=null;
    if(trial&&(!Number.isFinite(limit)||limit<0||limit>10))
      return {ok:false,text:'Use a preview distance from 0 to 10 average ranges. No setting changed.'};
    const threshold=limit??NEAR;
    const lower=d.reads.at(-1),parents=d.reads.slice(0,-1).filter(x=>!frame||x.f===frame);
    if(!parents.length)return {ok:false,text:lower&&frame===lower.f?LABEL[frame]+' is the confirmation interval. Choose a higher interval.':'That higher interval was not in the recorded reading.'};
    const combined=trial?combine(d.reads,threshold):d.combined;
    const lines=[(trial?'Hypothetical ':'Recorded ')+d.market.toUpperCase()+(d.replay?' replay':'')+' setup criteria · '+stamp(d.ref)+' UTC. No refresh or chart changes.'];
    if(trial)lines.push('Proximity preview only • '+NEAR+' → '+threshold+' average ranges. Same closed candles. No settings saved. Say “show recorded checks” to exit.');
    const missing=d.reads.filter(x=>x.r.short!=null);
    const delayed=d.reads.filter(x=>x.r.delayed);
    const lf=LABEL[lower.f],time=t=>stamp(t,d.ref)+' UTC';
    if(missing.length)lines.push('Incomplete reading — '+missing.map(x=>LABEL[x.f]+' ('+x.r.short+'/'+NEED+' closed candles)').join(', ')+'. No overall confirmation.');
    if(delayed.length)lines.push('Delayed intervals — '+delayed.map(x=>LABEL[x.f]).join(', ')+'. No current confirmation.');
    for(const parent of parents){
      const {f,r}=parent;
      const passed=[],gaps=[],cautions=[],candidate=combined.setups.find(x=>x.frame===f);
      const name=LABEL[f],side=r.way>0?'demand':'supply';
      if(r.short!=null)gaps.push('insufficient '+name+' history');
      else{
        if(r.delayed)gaps.push('delayed '+name+' candles');
        if(!r.way)gaps.push('no confirmed direction on '+name);
        else if(r.crossed)gaps.push(name+' protected level '+d.fmt(r.prot)+' challenged, awaiting its own close');
        else{
          passed.push(name+' structure points '+way(r.way));
          const z=r.zones[side];
          if(!z)gaps.push('no matching '+side+' zone');
          else if(z.through)gaps.push('the reference close passed through the nearest '+side+' zone');
          else{
            passed.push(side+' '+d.fmt(z.low)+' to '+d.fmt(z.high));
            if(!Number.isFinite(z.away))gaps.push('zone distance unavailable');
            else if(z.away>threshold)gaps.push('distance '+z.away.toFixed(3)+' average ranges exceeds the '+threshold+' proximity limit');
            else{
              passed.push('within '+threshold+' average ranges');
              if(lower.r.short==null){
                const since=visitStart(lower.closed,z),at=lower.r.brokeAt;
                if(since==null)gaps.push('the last closed '+lf+' range did not touch the zone');
                else passed.push(lf+' contact visible from '+time(since));
                if(lower.r.way!==r.way||!Number.isFinite(at))gaps.push('no matching '+lf+' break '+way(r.way));
                else if(since==null)passed.push(lf+' direction matches, timing unconfirmed');
                else if(at<since)gaps.push(lf+' break at '+time(at)+' predates this visit');
                else{
                  passed.push(lf+' break '+way(r.way)+' at '+time(at));
                  if(at===since)cautions.push('contact and break share a candle, so their order is unknown');
                }
              }
            }
          }
        }
      }
      if(lower.r.short!=null)gaps.push(lf+' confirmation history unavailable, no substitute used');
      else{
        if(lower.r.delayed)gaps.push('delayed '+lf+' confirmation candles');
        if(lower.r.crossed)gaps.push(lf+' protected level challenged, awaiting its own close');
      }
      if(candidate?.interrupted.length)cautions.push('opposing structure on '+candidate.interrupted.map(k=>LABEL[k]).join(', '));
      if(candidate?.opposite)cautions.push('nearby opposing zone '+d.fmt(candidate.opposite.low)+' to '+d.fmt(candidate.opposite.high));
      const complete=candidate?.fresh&&!gaps.length&&!missing.length&&!delayed.length;
      lines.push(name+' → '+lf+' · '+(complete?(trial?'hypothetical criteria met':'recorded criteria met'):'confirmation incomplete')+'.');
      if(mode==='next'||mode==='impact'){
        const steps=setupReviewOrder(d,parent,lower,threshold,missing,delayed);
        const conflicts=d.reads.slice(d.reads.indexOf(parent)+1,-1)
          .filter(x=>x.r.short==null&&!x.r.delayed&&r.short==null&&r.way&&x.r.way===-r.way);
        if(conflicts.length&&!candidate) cautions.push('opposing intermediate structure on '+conflicts.map(x=>LABEL[x.f]).join(', '));
        if(mode==='impact'){
          if(!complete){
            const blockers=[...gaps];
            if(missing.length||delayed.length)blockers.push('incomplete or delayed interval coverage');
            lines.push('Blocks confirmation — '+(blockers.join(' · ')||'no fresh confirmation')+'.');
          }
          lines.push('Cautions alone do not veto these criteria. '+(complete?'These checks have no blocking gap.':'Clearing cautions alone would still leave confirmation incomplete.'));
        }
        if(candidate?.interrupted.length||conflicts.length)steps.push('Compare the opposing intermediate direction with '+name+'. It cannot replace '+lf+' confirmation');
        if(candidate?.opposite)steps.push('Review the opposing zone separately from the '+side+' contact check');
        if(steps.length)lines.push(...steps.map((step,i)=>(i+1)+'. '+step+'.'));
        else if(complete)lines.push('No unresolved check identified in this reading. Recheck after a new close.');
        else lines.push('Obtain a new reading before drawing a conclusion.');
        lines.push('Cautions — '+(cautions.join(' · ')||'none identified by the setup checks')+'.');
        continue;
      }
      if(trial){
        const previous=d.combined.setups.find(x=>x.frame===f);
        const wasComplete=!!previous?.fresh&&!missing.length&&!delayed.length;
        const z=r.way&&!r.crossed&&r.zones?.[side];
        if(z&&!z.through&&Number.isFinite(z.away)){
          const before=z.away<=NEAR,after=z.away<=threshold;
          lines.push('Distance '+z.away.toFixed(4)+' average ranges • '+(before===after?(after?'still within':'still outside'):after?'newly within':'now outside')+
            ' the limit. '+(wasComplete===!!complete?'Overall result unchanged.':complete?'Would meet the checks.':'Would lose confirmation.'));
        }
        if(!!previous?.opposite!==!!candidate?.opposite)
          lines.push(candidate?.opposite?'The preview also adds an opposing-zone caution.':'The previous opposing-zone caution is outside this preview. The historical zone has not changed.');
      }
      if(mode==='all'||mode==='passed')lines.push('Present — '+(passed.join(' · ')||'no matching evidence')+'.');
      if(mode==='all'||mode==='missing')lines.push('Missing — '+(gaps.join(' · ')||(missing.length?'complete interval coverage':complete?'none in the recorded check':'fresh confirmation unavailable'))+'.');
      if(mode==='all'||mode==='cautions')lines.push('Cautions — '+(cautions.join(' · ')||'none identified by the setup checks')+'.');
    }
    return {ok:true,text:lines.join('\n')};
  }
  // Keep questions about the reason for a setup tied to the original bars.
  // A new quote could otherwise change the visit, the break, or both.
  function setupReview(q){
    if(q.length>160||q.includes('@'))return null;
    let subject=q.replace(/’/g,"'").replace(/[?!.]+$/,'').replace(/^(?:(?:and|so|please)[, ]+)+/,'')
      .replace(/ (?:in|from) (?:that|the last|the recorded) (?:reading|comparison)$/,'');
    const frames=[];
    for(const [f,re] of FRAMES)subject=subject.replace(re,()=>{frames.push(f);return '@';});
    if(frames.length>1)return null;
    const match=/^(?:explain|walk me through|break down|show me|what was missing (?:for|from)|why was there no|why wasn't there|what (?:confirmed|blocked)) (?:the |that |this |a |an )?(?:@ )?(?:trade |trading )?(?:setup|opportunity|setup checklist)(?: on (?:the )?@)?$/.test(subject)||
      /^(?:why (?:was|wasn't) (?:that|the|this) (?:@ )?setup (?:confirmed|ready|valid)|what (?:confirmation|evidence) was missing|when did (?:that|the) zone visit (?:start|begin)|did (?:that|the) break (?:come after|happen during) (?:the|that) visit)$/.test(subject);
    return match?{frame:frames[0],relative:/^(?:what (?:confirmation|evidence)|when did|did (?:that|the) break)/.test(subject)}:null;
  }
  function explainSetup(d,frame){
    const lower=d.reads.at(-1),parents=d.reads.slice(0,-1).filter(x=>!frame||x.f===frame);
    if(!parents.length)return {ok:false,text:frame===lower.f?
      LABEL[frame]+' was the confirmation timeframe. Choose a higher timeframe from the reading.':
      'I need a recorded higher timeframe and a lower one. Include both in a new reading.'};
    const lines=['Recorded '+d.market.toUpperCase()+(d.replay?' replay':'')+' setup check at '+stamp(d.ref)+' UTC. No refresh.',
      'Reference close '+d.fmt(d.price)+' from '+LABEL[d.reference.frame]+'. Confirmation timeframe — '+LABEL[lower.f]+'.'];
    const gap=r=>r.issue||r.short+' of '+NEED+' required closed candles';
    if(lower.r.short!=null)lines.push(LABEL[lower.f]+' unavailable — '+gap(lower.r)+'. No substitute used.');
    for(const {f,r} of parents){
      const title=LABEL[f]+' — ';
      if(r.short!=null){lines.push(title+gap(r)+'.');continue;}
      if(r.delayed)lines.push(title+'older candles. This is historical context only.');
      if(!r.way){lines.push(title+'no confirmed swing break to choose a direction.');continue;}
      const side=r.way>0?'demand':'supply',z=r.zones[side];
      if(r.crossed){lines.push(title+'price crossed the protected level '+d.fmt(r.prot)+'. Only this timeframe’s own close can invalidate it.');continue;}
      if(!z){lines.push(title+'structure pointed '+way(r.way)+' but no unbroken '+side+' zone was found.');continue;}
      lines.push(title+side+' '+d.fmt(z.low)+' to '+d.fmt(z.high)+'.');
      if(z.through){lines.push('The reference close was beyond the nearest zone.');continue;}
      if(!Number.isFinite(z.away)){lines.push('Zone distance could not be measured.');continue;}
      if(z.away>NEAR){lines.push('Outside the proximity check. Distance '+z.away.toFixed(2)+' average candles, limit '+NEAR+'.');continue;}
      const setup=d.combined.setups.find(x=>x.frame===f);
      if(!setup)continue;
      const since=visitStart(lower.closed,z),label=LABEL[lower.f];
      lines.push(since==null?'No contact on the last closed '+label+' candle. Proximity alone cannot confirm a visit.':
        label+' contact '+(since===lower.closed[0].time?'already visible at the start of available history':'began')+' on the bar opened '+stamp(since,d.ref)+' UTC.');
      if(setup.delayed)lines.push('Older candles prevent a current confirmation.');
      if(setup.crossed)lines.push(label+' protected level was challenged. Its own close is needed.');
      if(!setup.broke)lines.push(label+' had no matching '+way(r.way)+' break.');
      else lines.push(label+' matching break on the bar opened '+stamp(setup.lowerAt,d.ref)+' UTC.'+
        (since==null?'':setup.lowerAt<since?' That break preceded this visit.':setup.lowerAt===since?' Contact and break share a candle. Their intrabar order is unknown.':' The break followed the first contact candle.'));
      if(setup.interrupted.length)lines.push('Opposing structure between them — '+setup.interrupted.map(x=>LABEL[x]).join(', ')+'.');
      if(setup.opposite)lines.push('Opposite zone nearby — '+d.fmt(setup.opposite.low)+' to '+d.fmt(setup.opposite.high)+'.');
    }
    return {ok:true,text:lines.join('\n')};
  }
  // One shared scope, one candle snapshot. Leave commands and unknown clauses
  // to the normal routing path instead of answering just the recognised half.
  function compoundQuestion(text,prior){
    if(!/\b(?:support|resistance|s\/r|zones?|supply|demand|invalidat\w*|setups?)\b/i.test(text)||/\b(?:draw|mark|preview|plot|put|chart)\b/i.test(text))return null;
    const w=words(text);
    if(!w||w.monthly||w.not.length||LESSON.test(w.q.trim()))return null;
    let scoped=text.toLowerCase();
    for(const [,re] of FRAMES)scoped=scoped.replace(re,'@');
    if(/@[^@]*\b(?:support|resistance|supply|demand|zones?|setups?|invalidation)\b[^@]*@/.test(scoped))return null;
    const q=w.rest.replace(/\s+/g,' ').trim();
    const levels=['support','resistance'].filter(x=>new RegExp('\\b'+x+'\\b').test(q)||/\bs\/r\b/.test(q));
    const zones=['demand','supply'].filter(x=>new RegExp('\\b'+x+'\\b').test(q));
    if(!zones.length&&/\bzones?\b/.test(q))zones.push('demand','supply');
    const topics=[];
    if(AGREE.test(q))topics.push({show:'agree'});
    if(levels.length)topics.push({show:'levels',sides:levels});
    if(zones.length)topics.push({show:'zones',sides:zones});
    if(INVALID.test(q))topics.push({show:'wrong'});
    if(SETUP.test(q))topics.push({show:'setup'});
    if(topics.length<2||!prior&&!w.markets.length&&w.found.length<2&&!MTF.test(q))return null;
    if(q.replace(/\b(?:please|could you|can you|show me|tell me|give me|check|read|analy[sz]e|compare|explain|on|for|across|between|with|versus|vs|and|then|also|plus|the|a|any|all|these|both|time ?frames?|mtf|what(?:'s)?|where(?:'s)?|is|are|there|do|they|would|it|this|that|nearest|closest|support|resistance|s\/r|levels?|supply|demand|zones?|agree|agreement|disagree|align|aligned|alignment|line up|clash|conflict|invalidates?|invalidation|setups?)\b/g,'').replace(/[\s,.?!:]+/g,''))return null;
    if(w.found.length>6)return {unclear:true};
    const inherit=prior&&!w.markets.length;
    const ask={markets:inherit?[prior.market]:w.markets,frames:w.found.length?sorted(w.found):inherit?prior.reads.map(x=>x.f):DEFAULT,draw:false,order:false};
    return {ask,show:'compound',topics,market:ask.markets[0],context:inherit?prior.context:null};
  }
  function overlapQuestion(q,prior){
    const words=q.toLowerCase().replace(/[?.!]+$/,'').replace(/^(?:and |so )?(?:please |can you |could you )?/,'');
    const compare=/^(?:what (?:has )?changed (?:in|for)|compare|show changes (?:in|to)) (?:the )?(?:last two |both )?(?:(demand|supply|opposing) )?(?:zone )?overlaps?(?: (?:between readings|since last time|across readings))?$/.exec(words);
    if(compare&&(compare[1]||prior)&&(!/^compare (?:the )?(?:demand|supply|opposing) (?:zone )?overlaps?$/.test(words)))
      return {side:compare[1]||prior.side,change:'all'};
    if(prior?.change){
      const filter=/^(?:show |list |only |show only )(?:the )?(new|lost|retained|changed|wider|narrower|unchanged|entered|exited|regrouped) (?:zone )?overlaps$/.exec(words);
      if(filter)return {side:prior.side,change:filter[1]};
      const pick=/^(?:(?:show|explain|inspect) )?(?:the )?(first|last|previous|next|second|third|\d{1,2}) (?:zone )?overlap change$/.exec(words);
      if(pick)return {side:prior.side,change:prior.change,pick:pick[1]};
      if(/^(?:what about |show )(?:the )?other side$/.test(words)&&prior.side!=='opposing')
        return {side:prior.side==='supply'?'demand':'supply',change:'all'};
    }
    const mode=/^(?:show |compare |explain |find |where (?:is|are) )?(?:me )?(?:the )?(?:saved )?(demand|supply|opposing|mixed|cross-side) (?:zone )?(overlaps?|intersections?|shared ranges?|confluence|common range)(?: across (?:all |the )?time ?frames)?$/.exec(words);
    if(mode)return {side:['demand','supply'].includes(mode[1])?mode[1]:'opposing'};
    if(/^(?:where )?do (?:the )?supply and demand (?:zones )?overlap(?: across time ?frames)?$/.test(words))return {side:'opposing'};
    if(!prior)return null;
    if(!prior.change){
      const depth=/^(?:(?:show|find|which was|which is) (?:me )?(?:the )?)?(deepest|shallowest) (?:overlap )?visit( after confirmation)?$/.exec(words);
      if(depth)return {side:prior.side,visits:{depth:depth[1],confirmed:!!depth[2]}};
      if(prior.visits?.n){
        if(/^(?:how (?:deep|far) did (?:it|price) (?:go|push|reach|get|penetrate)(?: into (?:the |that )?(?:zone|overlap))?|how deep was (?:that|this) (?:overlap )?visit|show (?:the )?(?:visit|overlap) depth|did (?:it|price) (?:reach|close (?:past|beyond)|get to|touch) (?:the )?(?:other side|far edge|midpoint|halfway mark))$/.test(words))
          return {side:prior.side,visits:{depth:'selected'}};
        if(/^(?:was (?:it|that|this) (?:deeper|shallower) than (?:the )?(?:last|previous)(?: (?:visit|one))?|compare (?:its |that |this )?depth (?:to|with) (?:the )?(?:previous|last) (?:visit|one))$/.test(words))
          return {side:prior.side,visits:{depth:'compare'}};
      }
      const timing=/^(?:when (?:was|did) (?:this|that|the) overlap (?:confirmed|form|become available)|which zone confirmed last|show (?:the )?overlap confirmation times)$/.test(words);
      const retrospective=/^(?:was (?:that|this|the selected) (?:overlap )?visit (?:after confirmation|too early|before confirmation)|was (?:that|this|the) overlap confirmed (?:then|at that visit))$/.test(words);
      if(timing||retrospective)return {side:prior.side,visits:{timing:timing?'sources':'selected'}};
      if(/^(?:compare|count|show) (?:the )?(?:overlap )?visits after confirmation across (?:all )?time ?frames$/.test(words))
        return {side:prior.side,visits:{timing:'across'}};
      const qualified=new RegExp('^(?:(?:show|count|list|review|inspect|explain) )?(?:the )?(?:(first|last|latest|previous|next|longest|shortest) )?(?:(returned|crossed|incomplete|inside|wick only) )?(?:overlap )?visits? (before|after|spanning) (?:overlap )?confirmation(?: on (?:the )?('+ONE+'))?$').exec(words);
      if(qualified)return {side:prior.side,visits:{timing:qualified[3],move:qualified[1]==='latest'?'last':qualified[1],filter:qualified[2],
        frame:qualified[4]?FRAMES.find(([,re])=>new RegExp(re.source).test(qualified[4]))?.[0]||'unsupported':undefined}};
      if(/^(?:refresh|update|recheck) (?:the |this |that |my )?(?:selected )?overlap (?:visit|returns?)$|^(?:what (?:has )?changed since (?:that|the) overlap visit|did that overlap visit (?:continue|end))$/.test(words))
        return {side:prior.side,recheck:/returns?$/.test(words)?'returns':'visit'};
      if(prior.update&&/^(?:repeat|explain|show) (?:the |last )?overlap (?:visit |return )?update$/.test(words))return {side:prior.side,recheck:'repeat'};
      if(prior.update&&/^(?:open|show|inspect) (?:the )?(first|last|next|previous) new overlap visit$/.test(words))
        return {side:prior.side,recheck:'new',move:words.match(/\b(first|last|next|previous)\b/)[1]};
      const after=/^(?:what happened after (?:this|that|the selected) (?:overlap )?visit|did (?:it|price) (?:come back to|revisit|return to) (?:this|that|the) overlap|compare (?:the )?overlap returns)(?: (?:within|over|in) (?:the )?(?:next )?([a-z0-9]+) (?:parent )?(?:candles?|bars?))?$/.exec(words);
      if(after){
        const nums=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];
        const count=!after[1]?undefined:/^\d+$/.test(after[1])?Number(after[1]):nums.indexOf(after[1]);
        return {side:prior.side,visits:{returns:'compare',count}};
      }
      if(prior.visits?.returns){
        const path=new RegExp('^(?:show|explain|trace|walk me through|inspect) (?:the |that )?(?:overlap )?return path(?: on (?:the )?('+ONE+'))?$').exec(words);
        if(path)return {side:prior.side,visits:{returns:'path',target:path[1]?FRAMES.find(([,re])=>new RegExp(re.source).test(path[1]))?.[0]||'unsupported':undefined}};
        if(/^(?:open|select|inspect) (?:that|the|this) return visit$/.test(words))return {side:prior.side,visits:{returns:'open'}};
        if(/^(?:why (?:do|did) (?:the )?returns disagree|audit (?:the )?overlap returns)$/.test(words))return {side:prior.side,visits:{returns:'audit'}};
      }
      const drill=new RegExp('^(?:break down|inspect|review|show|explain) (?:this|that|the selected) overlap visit (?:using|on|in) (?:the )?('+ONE+'|smaller time ?frames?)$').exec(words);
      if(drill)return {side:prior.side,visits:{drill:/^smaller/.test(drill[1])?'all':FRAMES.find(([,re])=>new RegExp(re.source).test(drill[1]))?.[0]||'unsupported'}};
      const contact=/^(?:show |inspect |explain )?(?:the )?(first|last|next|previous|this|\d{1,3}) (?:smaller|nested) (?:visit|contact)$/.exec(words);
      if(contact)return {side:prior.side,visits:{contact:contact[1]}};
      if(/^(?:open|use|select) (?:this|that|the selected) (?:nested|smaller) (?:visit|contact)$/.test(words))
        return {side:prior.side,visits:{contact:'open'}};
      if(/^(?:which|what) (?:overlap )?candles (?:are missing|disagree)$/.test(words)&&prior.visits?.detail)
        return {side:prior.side,visits:{contact:'audit'}};
      const history=new RegExp('^(?:show |review |count |list )?(?:the )?(?:overlap visits|visits to (?:this|that|the) overlap|overlap history)(?: on (?:the )?('+ONE+'))?$').exec(words);
      const visit=/^(?:show |review |inspect |explain )?(?:the )?(first|last|next|previous|this|longest|shortest|\d{1,3}) (?:(returned|crossed|incomplete|inside|wick only) )?overlap visit$/.exec(words);
      const compare=/^compare overlap visits (\d{1,3}) (?:with|and|vs) (\d{1,3})$/.exec(words);
      if(history){
        const f=history[1]&&FRAMES.find(([,re])=>new RegExp(re.source).test(history[1]))?.[0];
        return {side:prior.side,visits:{frame:history[1]?f||'unsupported':undefined}};
      }
      if(visit)return {side:prior.side,visits:{move:visit[1],filter:visit[2]}};
      if(compare)return {side:prior.side,visits:{compare:compare.slice(1).map(Number)}};
      if(/^(?:walk me through that overlap visit|show (?:the )?candles in that overlap visit)$/.test(words))
        return {side:prior.side,visits:{trace:true}};
    }
    const nav=/^(?:explain |show |inspect )?(?:the )?(first|last|previous|next|second|third|\d{1,2}) (?:zone )?(?:overlap|intersection|shared range)$/.exec(words);
    if(nav)return {side:prior.side,pick:nav[1]};
    if(/^(?:why (?:this|that) overlap|which zones (?:make up|form) (?:this|that) overlap|show (?:the )?zone boundaries)$/.test(words))
      return {side:prior.side,pick:'same'};
    if(/^(?:which (?:zone )?overlap is (?:closest|nearest)|show (?:the )?nearest overlap)$/.test(words))return {side:prior.side,pick:'nearest'};
    if(/^(?:which (?:zone )?overlap is widest|show (?:the )?widest overlap)$/.test(words))return {side:prior.side,pick:'widest'};
    if(/^(?:what about |show )(?:the )?other side$/.test(words)&&prior.side!=='opposing')
      return {side:prior.side==='supply'?'demand':'supply'};
    return null;
  }
  // Enumerate maximal sets with a single shared price, not chains of
  // pairwise overlaps. An intersection always starts at a member's low.
  function zoneIntersections(d,side){
    const {price}=d;
    const zones=[],excluded=[],mixed=side==='opposing';
    for(const {f,r} of d.reads){
      if(r.short!=null||r.delayed){excluded.push(LABEL[f]+(r.delayed?' delayed':' insufficient history'));continue;}
      for(const k of mixed?['demand','supply']:[side]){
        const z=r.relevant?.[k],name=LABEL[f]+' '+k;
        if(!z||![z.low,z.high].every(Number.isFinite)||z.low>z.high||z.through){excluded.push(name+' unavailable');continue;}
        zones.push({f,k,name,low:z.low,high:z.high,time:z.time});
      }
    }
    const groups=[];
    for(const lo of new Set(zones.map(z=>z.low))){
      const members=zones.filter(z=>z.low<=lo&&lo<=z.high);
      if(!members.some(a=>members.some(b=>a.f!==b.f&&(!mixed||a.k!==b.k))))continue;
      const hi=Math.min(...members.map(z=>z.high));
      groups.push({members,lo,hi,width:hi-lo,gap:Math.max(lo-price,price-hi,0),frames:new Set(members.map(m=>m.f)).size});
    }
    const list=groups.filter(g=>!groups.some(h=>h.members.length>g.members.length&&g.members.every(x=>h.members.includes(x))))
      .sort((a,b)=>b.frames-a.frames||a.gap-b.gap||b.width-a.width||a.lo-b.lo);
    return {list,excluded,mixed};
  }
  function sharedZones(d,side,pick,prior){
    const {price,fmt}=d,fail=text=>({ok:false,text});
    if(!Number.isFinite(price)||d.reference?.delayed)return fail('The saved reference close is unavailable or delayed. Refresh the reading.');
    const {list,excluded,mixed}=zoneIntersections(d,side);
    const lines=['Saved '+d.market.toUpperCase()+' '+side+' zones • reference close '+fmt(price)+' at '+stamp(d.ref)+' UTC. One usable zone per side per timeframe.'];
    if(excluded.length)lines.push('Excluded — '+excluded.join(', ')+'.');
    if(!list.length){
      if(pick)return fail('There are no saved overlaps to inspect on this side.');
      lines.push('No shared price found across the available timeframes.');
      return {ok:true,text:lines.join('\n'),position:null};
    }
    const amount=x=>x>0&&fmt(x)===fmt(0)?'less than one displayed increment':fmt(x);
    const describe=(g,i)=>(i+1)+'. '+g.members.map(z=>mixed?z.name:LABEL[z.f]).join(' / ')+
      (g.width===0?' touch only at '+fmt(g.lo):' share '+fmt(g.lo)+' to '+fmt(g.hi)+' • width '+amount(g.width))+
      (g.gap?' • '+amount(g.gap)+(price<g.lo?' above':' below')+' the close.':' • includes the close.');
    if(!mixed)lines.push(list[0].frames===d.reads.length?'All requested timeframes share a price.':'No common price verified across all requested timeframes.');
    if(!pick){
      lines.push(...list.map(describe),'Say “explain the first overlap” for its source zones.');
      return {ok:true,text:lines.join('\n'),position:null};
    }
    let pos=prior?.position;
    if(pick==='nearest'||pick==='widest'){
      const key=pick==='nearest'?'gap':'width',best=Math[pick==='nearest'?'min':'max'](...list.map(g=>g[key]));
      const tied=list.map((g,i)=>sameGap(g[key],best,price)?i:-1).filter(i=>i>=0);
      if(tied.length>1)return {ok:true,text:[...lines,'Tied for '+pick+'. Choose by number.',...tied.map(i=>describe(list[i],i))].join('\n'),position:null};
      pos=tied[0];
    }else if(pick==='next')pos=(pos??-1)+1;
    else if(pick==='previous')pos=(pos??list.length)-1;
    else if(pick!=='same')pos=({first:0,second:1,third:2,last:list.length-1})[pick]??Number(pick)-1;
    if(!list[pos])return fail('Choose an overlap from 1 to '+list.length+'. The current selection is unchanged.');
    const group=list[pos];
    lines.push(describe(group,pos));
    for(const z of group.members){
      const edges=[z.low===group.lo?'lower edge':'',z.high===group.hi?'upper edge':''].filter(Boolean);
      lines.push(z.name+' • '+fmt(z.low)+' to '+fmt(z.high)+(edges.length?' sets the '+edges.join(' and '):' spans the full intersection')+'.');
    }
    lines.push('Try “show overlap visits” for historical candles at these prices, “which zone confirmed last?” or “preview the source zones for this overlap”.');
    return {ok:true,text:lines.join('\n'),position:pos};
  }
  function groupOverlapVisits(rows,step,g){
    const side=c=>c.high<g.lo?'below':c.low>g.hi?'above':'inside';
    const contiguous=(a,b)=>a&&b&&b.time-a.time===step;
    const visits=[];
    for(let i=0;i<rows.length;i++){
      if(side(rows[i])!=='inside')continue;
      const start=i;
      while(contiguous(rows[i],rows[i+1])&&side(rows[i+1])==='inside')i++;
      const before=contiguous(rows[start-1],rows[start])?side(rows[start-1]):null;
      const after=contiguous(rows[i],rows[i+1])?side(rows[i+1]):null;
      const bars=rows.slice(start,i+1),inside=bars.filter(c=>c.close>=g.lo&&c.close<=g.hi).length;
      const wick=bars.every(c=>Math.max(c.open,c.close)<g.lo||Math.min(c.open,c.close)>g.hi);
      const kind=!before||!after?'incomplete':before===after?'returned':'crossed';
      visits.push({n:visits.length+1,start,end:i,bars,inside,wick,before,after,kind});
    }
    return visits;
  }
  function resolveOverlapWindow(d,g,parent,frame,src){
    const step=SEC[src.f],start=parent.bars[0].time,end=parent.bars.at(-1).time+SEC[frame];
    const closed=src.closed.filter(c=>c.time+step<=d.ref);
    const inside=c=>c.time>=start&&c.time<end;
    const rows=closed.filter(inside);
    const slots=(end-start)/step;
    if(!Number.isInteger(slots)||closed.some((c,i)=>c.time<end&&c.time+step>start&&
      ((c.time-start)%step!==0||i&&c.time<=closed[i-1].time)))return null;
    const contacts=groupOverlapVisits(closed,step,g).flatMap(v=>{
      const bars=v.bars.filter(inside);
      if(!bars.length)return [];
      return [{v,bars,inside:bars.filter(c=>c.close>=g.lo&&c.close<=g.hi).length,
        clipped:v.bars.length!==bars.length}];
    });
    const audit=[],byTime=new Map();
    for(const c of rows){
      const t=start+Math.floor((c.time-start)/SEC[frame])*SEC[frame];
      if(!byTime.has(t))byTime.set(t,[]);
      byTime.get(t).push(c);
    }
    for(const [i,c] of parent.bars.entries()){
      const part=byTime.get(c.time)||[],expected=SEC[frame]/step;
      const label='Parent candle '+(i+1)+' • '+stamp(c.time,d.ref)+' UTC • ';
      if(part.length!==expected){audit.push(label+(expected-part.length)+' missing of '+expected+'.');continue;}
      const roll={open:part[0].open,close:part.at(-1).close,low:Math.min(...part.map(b=>b.low)),high:Math.max(...part.map(b=>b.high))};
      const diff=Object.keys(roll).filter(k=>roll[k]!==c[k]);
      if(diff.length)audit.push(label+diff.map(k=>k+' '+d.fmt(roll[k])+' versus '+d.fmt(c[k])).join(', ')+'.');
    }
    const count=contacts.reduce((n,x)=>n+x.bars.length,0),within=contacts.reduce((n,x)=>n+x.inside,0);
    const summary=LABEL[src.f]+' • '+rows.length+' of '+slots+' slots, '+contacts.length+' nested contacts, '+count+' touching candles, '+within+' closed inside. '+
      (audit.length?audit.length+' parent candles missing data or disagreeing.':'All parent candles reconcile.');
    return {contacts,audit,summary,step};
  }
  // Anchor every interval to the first parent slot after the selected visit.
  // A smaller contact can start before this boundary. Require an observed
  // departure before describing a later touch as a return.
  function overlapReturnWindow(d,g,source,start,end){
    const step=SEC[source.f],closed=source.closed.filter(c=>c.time+step<=d.ref);
    const rows=closed.filter(c=>c.time<end&&c.time+step>start);
    if(rows.some((c,i)=>(c.time-start)%step!==0||i&&c.time<=rows[i-1].time))return null;
    const pos=c=>c.high<g.lo?'below':c.low>g.hi?'above':'touch';
    const bars=[],trace=[];
    let exit,hit,inside,jump,previous;
    for(const c of rows){
      if(c.time!==start+bars.length*step)break;
      const side=pos(c);
      if(side!=='touch'){
        if(!exit)exit=c;
        if(previous&&previous!=='touch'&&previous!==side&&!jump&&!hit)jump=c;
      }else if(exit){
        if(!hit)hit=c;
        if(!inside&&c.close>=g.lo&&c.close<=g.hi)inside=c;
      }
      bars.push(c);
      trace.push({c,side,close:c.close<g.lo?'below':c.close>g.hi?'above':'inside'});
      previous=side;
    }
    const slots=(end-start)/step,missing=bars.length<slots,at=c=>stamp(c.time+step,d.ref)+' UTC';
    const full=hit&&groupOverlapVisits(closed,step,g).find(v=>v.bars.includes(hit));
    const summary=LABEL[source.f]+' • '+bars.length+' of '+slots+' consecutive candles. '+
      (exit?'Away '+pos(exit)+' at '+at(exit)+'. ':'No observed departure. ')+
      (hit?'First range back at '+at(hit)+' (visit '+full.n+'). '+(inside?'First close back inside at '+at(inside)+'. ':'No inside close observed after departure. '):
        exit&&!missing?'No return observed in this window. ':'')+
      (jump?'Skipped across the band without an observed touch at '+at(jump)+'. ':'')+
      (missing?'Stopped at missing slot '+stamp(start+bars.length*step,d.ref)+' UTC.':'');
    return {bars,trace,hit,full,summary,missing,at};
  }
  // Planner confirmation is the opening timestamp of the confirming bar.
  // A band cannot use that evidence until the bar closes on its own feed.
  function overlapClock(d,g){
    const sources=[];
    for(const m of g.members){
      const src=d.reads.find(x=>x.f===m.f),z=src?.r.relevant?.[m.k],step=SEC[m.f];
      const rows=src?.closed||[],start=rows.findIndex(c=>c.time===m.time);
      const done=rows.findIndex(c=>c.time===z?.confirmed);
      if(!step||start<0||done<=start||done-start>3||!Number.isFinite(z?.confirmed)||z.confirmed+step>d.ref)
        return {error:'I can’t verify the confirming candles for '+m.name+'. Refresh the full reading.'};
      for(let i=start+1;i<=done;i++)if(rows[i].time-rows[i-1].time!==step)
        return {error:'A gap interrupts the confirmation for '+m.name+'. I kept the original visit selection.'};
      sources.push({name:m.name,base:m.time,at:z.confirmed+step,close:rows[done].close});
    }
    const cutoff=Math.max(...sources.map(x=>x.at));
    return {sources,cutoff,last:sources.filter(x=>x.at===cutoff).map(x=>x.name).join(' and ')};
  }
  function overlapTiming(v,step,cutoff){
    if(v.bars.at(-1).time+step<=cutoff)return 'before';
    if(v.bars[0].time<cutoff)return 'spanning';
    // Without a contiguous approach we cannot distinguish a new visit
    // from contact already in progress at the start of the saved sample.
    return v.before?'after':'unknown';
  }
  const savedVisitReports=new WeakMap();
  function overlapVisits(d,prior,op){
    const fail=text=>({ok:false,text});
    const saved=op.move==='this'&&savedVisitReports.get(prior.visits);
    if(saved&&saved.data===d&&saved.side===prior.side&&saved.position===prior.position&&d.reads.some(x=>x.r.delayed))
      return {ok:true,text:saved.text+'\nSaved visit only. A timeframe is now delayed.',position:prior.position,visits:prior.visits};
    const g=zoneIntersections(d,prior.side).list[prior.position];
    if(!g)return fail('Select a shared range first. Say “first overlap”.');
    if(d.reference?.delayed)return fail('The saved reference is delayed. Refresh the reading.');
    const eligible=d.reads.filter(x=>SEC[x.f]&&!x.r.delayed&&x.r.short==null&&x.closed?.length);
    const frame=op.frame||prior.visits?.frame||eligible.sort((a,b)=>SEC[a.f]-SEC[b.f])[0]?.f;
    const src=eligible.find(x=>x.f===frame);
    if(!src)return fail('Choose a saved, current timeframe. Available • '+eligible.map(x=>LABEL[x.f]).join(', ')+'.');
    const step=SEC[frame],rows=src.closed.filter(c=>c.time+step<=d.ref),{fmt}=d;
    const visits=groupOverlapVisits(rows,step,g);
    const title=LABEL[frame]+' • '+prior.side+' overlap '+(prior.position+1)+' at '+fmt(g.lo)+' to '+fmt(g.hi)+' • '+rows.length+' saved closed candles.';
    const caveat='Current boundaries applied retrospectively. Each visit groups consecutive ranges touching the overlap. Gaps end a group. Intrabar order is unknown.';
    const cursor=prior.visits?.frame===frame?prior.visits:null;
    const reply=(lines,n=cursor?.n,filter=cursor?.filter,detail=n===cursor?.n?cursor?.detail:null)=>({ok:true,text:[title,...lines,caveat].join('\n'),position:prior.position,visits:{frame,n,filter,detail}});
    const describe=v=>'Visit '+v.n+' • '+stamp(v.bars[0].time,d.ref)+' to '+stamp(v.bars.at(-1).time+step,d.ref)+' UTC • '+
      v.bars.length+' touching, '+v.inside+' closed inside'+(v.wick?', wick only':'')+'. '+(v.before||'unknown')+' → '+(v.after||'unknown')+' ('+v.kind+').';
    const matches=(v,f)=>f==='inside'?v.inside>0:f==='wick only'?v.wick:!f||v.kind===f;
    if(op.depth){
      if(!(g.width>0))return fail('These zones meet at one price. There is no width to measure depth against.');
      // Orient each visit by the preceding full range, independent of the zone label.
      const measure=v=>{
        if(!v?.before||v.bars.some(c=>![c.low,c.high,c.close].every(Number.isFinite)||c.low>c.close||c.close>c.high))return null;
        const down=v.before==='above',distance=p=>down?g.hi-p:p-g.lo;
        const extreme=c=>down?c.low:c.high;
        const peak=v.bars.reduce((a,b)=>distance(extreme(b))>distance(extreme(a))?b:a);
        const close=v.bars.reduce((a,b)=>distance(b.close)>distance(a.close)?b:a);
        return {v,peak,close,price:extreme(peak),reach:distance(extreme(peak)),settled:distance(close.close)};
      };
      const pct=x=>Number((100*x/g.width).toFixed(2))+'%';
      const details=({v,peak,close,price,reach,settled})=>[
        'Visit '+v.n+' from '+v.before+' • range reached '+fmt(price)+' ('+pct(reach)+') in the candle ending '+stamp(peak.time+step,d.ref)+' UTC.',
        'Deepest close '+fmt(close.close)+' ('+pct(settled)+') at '+stamp(close.time+step,d.ref)+' UTC.',
        'Midpoint '+fmt(g.lo+g.width/2)+' • '+(settled>g.width/2?'closed beyond':settled===g.width/2?'closed on it':reach>=g.width/2?'reached without a close there or beyond':'not reached')+
        '. Far edge • '+(settled>g.width?'closed beyond':settled===g.width?'closed on it':reach>g.width?'range extended beyond without a close there or beyond':reach===g.width?'touched':'not reached')+'.',
        ...(v.after?[]:['This visit has no confirmed exit. Depth covers only the saved candles.'])
      ];
      const scale='From the approach side, 0% is the near edge and 100% the far edge. Negative closes stayed outside on the approach side.';
      const keep=lines=>({...reply([...lines,scale]),visits:cursor||{frame}});
      if(op.depth==='selected'||op.depth==='compare'){
        const current=measure(visits[cursor?.n-1]);
        if(!current)return fail('I need a continuous approach and valid prices to measure that visit.');
        if(op.depth==='selected')return keep(details(current));
        const prev=measure(visits[cursor.n-2]);
        if(!prev||!current.v.after||!prev.v.after)return fail('I need two consecutive complete visits to compare depth. I kept the selected visit.');
        const delta=current.reach-prev.reach;
        return keep(['Visit '+cursor.n+' versus visit '+prev.v.n+' • '+(delta===0?'same range depth':Number((Math.abs(delta)*100/g.width).toFixed(2))+' percentage points '+(delta>0?'deeper':'shallower'))+'.',...details(prev),...details(current)]);
      }
      const clock=op.confirmed?overlapClock(d,g):null;
      if(clock?.error)return fail(clock.error);
      const ranked=visits.filter(v=>v.after&&(!clock||overlapTiming(v,step,clock.cutoff)==='after')).map(measure).filter(Boolean);
      if(!ranked.length)return fail('No complete visits with measurable depth'+(clock?' after confirmation':'')+'. I kept your selection.');
      const best=Math[op.depth==='deepest'?'max':'min'](...ranked.map(x=>x.reach));
      const tied=ranked.filter(x=>x.reach===best);
      const header='By range depth across '+ranked.length+' complete '+(ranked.length===1?'visit':'visits')+(clock?' starting after confirmation':'')+'.';
      if(tied.length>1)return keep([header,'Tied at '+pct(best)+' • visits '+tied.map(x=>x.v.n).join(', ')+'. Choose by number.']);
      const chosen=tied[0];
      const result=reply([header,...details(chosen),scale],chosen.v.n,null);
      if(cursor?.n===chosen.v.n)result.visits=cursor;
      return result;
    }
    if(op.timing){
      const clock=overlapClock(d,g);
      if(clock.error)return fail(clock.error);
      const {sources,cutoff,last}=clock;
      const intro='All source confirmations available from '+stamp(cutoff,d.ref)+' UTC. Last • '+last+'.';
      const limit='Timing uses the current zone selection. It cannot establish which zones the scanner would have selected back then.';
      const keep=lines=>({...reply([intro,...lines,limit]),visits:cursor||{frame}});
      if(op.timing==='sources')return keep([...sources.map(s=>s.name+' • base '+stamp(s.base,d.ref)+' UTC, confirmation close '+fmt(s.close)+' at '+stamp(s.at,d.ref)+' UTC.'),
        'Try “compare visits after confirmation across timeframes”.']);
      if(op.timing==='selected'){
        const selected=visits[cursor?.n-1];
        if(!selected)return fail('Choose an overlap visit first.');
        const why={before:'The visit ended before or at confirmation.',spanning:'The visit began before confirmation and extended beyond it. Intrabar timing is unknown.',
          after:'This visit started after all source confirmations were available.',unknown:'The first observed contact is after confirmation, but the preceding interval is missing. Its start is unknown.'};
        return keep([describe(selected),why[overlapTiming(selected,step,cutoff)]]);
      }
      const breakdown=(all,sec)=>{
        const counts={before:0,spanning:0,after:0,unknown:0};
        for(const v of all)counts[overlapTiming(v,sec,cutoff)]++;
        return counts.after+' after, '+counts.before+' before, '+counts.spanning+' spanning, '+counts.unknown+' with unknown start.';
      };
      if(op.timing==='across'){
        const lines=eligible.map(x=>{
          const sec=SEC[x.f],bars=x.closed.filter(c=>c.time+sec<=d.ref),n=bars.filter(c=>c.time>=cutoff).length;
          return LABEL[x.f]+' • '+n+' full '+(n===1?'candle':'candles')+' since confirmation. '+breakdown(groupOverlapVisits(bars,sec,g),sec);
        });
        return keep([...lines,'Timeframes can cover the same event. Counts are separate and depend on available history.']);
      }
      const list=visits.filter(v=>overlapTiming(v,step,cutoff)===op.timing&&matches(v,op.filter));
      if(!op.move)return keep([breakdown(visits,step),list.length+' matching '+op.timing+' confirmation'+(list.length?' • visits '+list.slice(0,12).map(v=>v.n).join(', ')+(list.length>12?' …':''):'')+'.',
        'Original visit numbers retained. Try “first overlap visit after confirmation”.']);
      let pick;
      if(op.move==='longest'||op.move==='shortest'){
        const bounded=list.filter(v=>v.kind!=='incomplete');
        const length=Math[op.move==='longest'?'max':'min'](...bounded.map(v=>v.bars.length));
        const tied=bounded.filter(v=>v.bars.length===length);
        if(tied.length>1)return keep(['Tied among complete visits • '+tied.map(v=>v.n).join(', ')+'. Choose by original visit number.']);
        pick=tied[0];
      }else if(op.move==='next')pick=list.find(v=>v.n>(cursor?.n??0));
      else if(op.move==='previous')pick=list.findLast(v=>v.n<(cursor?.n??Infinity));
      else pick=list.at(op.move==='first'?0:-1);
      if(!pick)return fail('No matching visit '+op.timing+' confirmation in that direction. Selection unchanged.');
      return reply([intro,describe(pick),limit],pick.n,op.filter||null);
    }
    if(op.returns){
      const parent=visits[cursor?.n-1];
      if(!parent)return fail('Select an overlap visit first.');
      const count=op.count??cursor.returns?.count??3;
      if(!Number.isInteger(count)||count<1||count>12)return fail('Choose 1 to 12 parent candles.');
      const start=parent.bars.at(-1).time+step;
      const available=Math.min(count,Math.floor((d.ref-start)/step));
      if(available<1)return fail('There is no completed parent candle after this visit yet.');
      const end=start+available*step;
      const target=op.target||cursor.returns?.frame||frame;
      const feeds=eligible.filter(x=>step%SEC[x.f]===0).sort((a,b)=>SEC[b.f]-SEC[a.f]);
      const views=feeds.map(x=>({source:x,view:overlapReturnWindow(d,g,x,start,end)}));
      const base=views[0].view,focus=views.find(x=>x.source.f===target)?.view;
      if(!base)return fail('Parent candles are misaligned. Refresh the reading.');
      if(!focus)return fail('Choose an aligned saved interval at or below '+LABEL[frame]+'.');
      const lines=[describe(parent),'After visit '+parent.n+' • '+available+' of '+count+' requested '+LABEL[frame]+' candles, '+stamp(start,d.ref)+' to '+stamp(end,d.ref)+' UTC. Times below use candle closes.'];
      if(available<count)lines.push('The rest of this window is not closed yet.');
      const audit=(source,view)=>{
        if(source===src)return [];
        if(!view||base.missing)return ['Parent comparison unavailable because of missing or misaligned data.'];
        return resolveOverlapWindow(d,g,{bars:base.bars},frame,source)?.audit||['Unaligned smaller candles.'];
      };
      if(op.returns==='open'){
        if(!focus.full)return fail('There is no observed return on '+LABEL[target]+'. Your selection is unchanged.');
        const selected=views.find(x=>x.source.f===target);
        if(audit(selected.source,focus).length)return fail('These feeds do not reconcile. Ask “audit the overlap returns” before relying on that contact.');
        return overlapVisits(d,{...prior,visits:null},{frame:target,move:String(focus.full.n)});
      }
      if(op.returns==='path'){
        const source=views.find(x=>x.source.f===target).source;
        lines.push(focus.summary);
        const reconciled=!audit(source,focus).length;
        if(!reconciled)lines.push('The feeds do not reconcile. This path uses only '+LABEL[target]+'.');
        let skipped=0;
        for(const [i,{c,side,close}] of focus.trace.entries()){
          if(i>=8&&i<focus.trace.length-8&&c!==focus.hit){skipped++;continue;}
          if(skipped){lines.push(skipped+' middle candles omitted.');skipped=0;}
          lines.push(focus.at(c)+' • '+fmt(c.low)+' to '+fmt(c.high)+' ('+side+'), close '+fmt(c.close)+' '+close+(c===focus.hit?' • first return':'')+'.');
        }
        if(focus.hit&&reconciled)lines.push('Say “open that return visit” to see the full saved contact.');
      }else{
        for(const {source,view} of views){
          lines.push(view?.summary||LABEL[source.f]+' • misaligned candles.');
          if(source===src)continue;
          const discrepancies=audit(source,view);
          if(discrepancies.length)lines.push(...(op.returns==='audit'?discrepancies:['Cannot reconcile this feed. Try “audit the overlap returns”.']));
          else if(view.hit&&base.hit){
            const diff=base.hit.time+step-view.hit.time-SEC[source.f];
            lines.push(diff===0?'Both first return candles closed together.':LABEL[source.f]+' first return closed '+Math.abs(diff)/60+' minutes '+(diff>0?'earlier':'later')+' than '+LABEL[frame]+'.');
          }else if(view.hit&&!base.hit)lines.push('Only the smaller candles show a departure followed by a touch within the window.');
          else if(base.hit&&!view.hit)lines.push('The parent range touches the overlap without a confirmed smaller return.');
          else lines.push('The feeds reconcile. Neither recorded a return.');
        }
        lines.push('Try “show the return path on '+LABEL[feeds.at(-1).f]+'”.');
      }
      const result=reply(lines);
      result.visits.returns={frame:target,count};
      return result;
    }
    if(op.drill||op.contact){
      const parent=visits[cursor?.n-1],asked=op.drill||cursor?.detail?.frame;
      if(!parent)return fail('Select a visit first. Try “first overlap visit”.');
      const smaller=eligible.filter(x=>SEC[x.f]<step&&step%SEC[x.f]===0);
      if(!smaller.length)return fail('There is no smaller saved timeframe for this visit.');
      const choices=smaller.filter(x=>asked==='all'||x.f===asked);
      if(!choices.length)return fail('Choose a smaller saved timeframe. Try “break down that overlap visit on '+LABEL[smaller[0].f]+'”.');
      const reports=choices.map(x=>resolveOverlapWindow(d,g,parent,frame,x));
      if(choices.length>1)return reply([describe(parent),...reports.map((r,i)=>r?.summary||LABEL[choices[i].f]+' • misaligned candles.'),
        'Choose a timeframe to inspect its contacts.'],cursor.n,cursor.filter,null);
      const f=choices[0].f,report=reports[0];
      if(!report)return fail('The saved smaller candles do not align with this visit.');
      const {contacts,audit,summary}=report,lines=[describe(parent),summary];
      const detail=op.drill?{frame:f}:cursor.detail;
      if(!op.contact||op.contact==='audit'){
        if(op.contact==='audit')lines.push(...audit.slice(0,12),...(audit.length>12?[audit.length-12+' further discrepancies omitted.']:[]));
        else if(audit.length)lines.push('Ask “which overlap candles disagree?” to see missing and mismatched candles.');
        if(contacts.length)lines.push('Try “first nested contact” or “last nested contact”.');
        return reply(lines,cursor.n,cursor.filter,detail);
      }
      const n=({first:1,last:contacts.length,next:(detail.n??0)+1,previous:(detail.n??contacts.length+1)-1,this:detail.n,open:detail.n})[op.contact]??Number(op.contact);
      const item=contacts[n-1];
      if(!item)return fail('No nested contact there. The selection is unchanged.');
      if(op.contact==='open')return overlapVisits(d,{...prior,visits:null},{frame:f,move:String(item.v.n)});
      const {v,bars,clipped}=item;
      lines.push('Contact '+n+' of '+contacts.length+' • '+LABEL[f]+' visit '+v.n+' • '+stamp(bars[0].time,d.ref)+' to '+stamp(bars.at(-1).time+report.step,d.ref)+' UTC.',
        bars.length+' touching candles, '+item.inside+' closed inside. Range '+fmt(Math.min(...bars.map(b=>b.low)))+' to '+fmt(Math.max(...bars.map(b=>b.high)))+'.',
        clipped?'Only the part inside the selected window is shown.':'Full saved visit • '+v.kind+'.',
        'Say “open that nested contact” for the full saved visit.');
      return reply(lines,cursor.n,cursor.filter,{frame:f,n});
    }
    if(op.compare){
      const [a,b]=op.compare.map(n=>visits[n-1]);
      if(!a||!b||a===b)return fail('Choose two different visit numbers in the saved history.');
      return reply([describe(a),describe(b),'Second minus first • touching candle count '+(b.bars.length-a.bars.length)+', inside close count '+(b.inside-a.inside)+'.']);
    }
    if(!op.move&&!op.trace){
      const totals=['returned','crossed','incomplete','inside','wick only'].map(f=>visits.filter(v=>matches(v,f)).length+' '+f).join(', ');
      return reply([visits.length+(visits.length===1?' visit':' visits')+' • '+totals+'.','Returned means the next full range was on the original side. Crossed means the opposite side.',
        ...(visits.length?[describe(visits.at(-1)),'Try “first overlap visit” or “next crossed overlap visit”.']:[])]);
    }
    const filter=op.filter||(['previous','next','this'].includes(op.move)||op.trace?cursor?.filter:null);
    const list=visits.filter(v=>matches(v,filter));
    if(!list.length)return fail('No matching visits on this timeframe. I kept your selection.');
    let v;
    if(op.move==='longest'||op.move==='shortest'){
      const complete=list.filter(x=>x.kind!=='incomplete');
      if(!complete.length)return fail('No fully bounded visits to rank. Gaps and sample edges can hide duration.');
      const best=Math[op.move==='longest'?'max':'min'](...complete.map(x=>x.bars.length));
      const tied=complete.filter(x=>x.bars.length===best);
      if(tied.length>1)return reply(['Tied among complete visits • '+tied.map(x=>x.n).join(', ')+'. Choose by number.']);
      v=tied[0];
    }else if(op.move==='next')v=list.find(x=>x.n>(cursor?.n??0));
    else if(op.move==='previous')v=list.findLast(x=>x.n<(cursor?.n??Infinity));
    else if(op.move==='first'||op.move==='last')v=list.at(op.move==='first'?0:-1);
    else v=list.find(x=>x.n===(op.trace||op.move==='this'?cursor?.n:Number(op.move)));
    if(!v)return fail('No visit there. Say “first overlap visit” to start. Your selection is unchanged.');
    const lines=[describe(v)];
    if(eligible.some(x=>SEC[x.f]<step))lines.push('Try “break down that overlap visit on smaller timeframes”.');
    if(v.before)lines.push('Previous close '+fmt(rows[v.start-1].close)+'.');
    if(v.after)lines.push('Following close '+fmt(rows[v.end+1].close)+'.');
    if(op.trace){
      const candles=v.bars.map((c,i)=>'Candle '+(i+1)+' • '+stamp(c.time+step,d.ref)+' UTC • '+fmt(c.low)+' to '+fmt(c.high)+' • close '+fmt(c.close)+' '+(c.close<g.lo?'below':c.close>g.hi?'above':'inside')+'.');
      lines.push(...(candles.length<=20?candles:[...candles.slice(0,10),(candles.length-20)+' middle candles omitted.',...candles.slice(-10)]));
    }
    const selection=reply(lines,v.n,filter);
    savedVisitReports.set(selection.visits,{data:d,side:prior.side,position:prior.position,text:selection.text});
    return selection;
  }
  // The sort order of both zones and visits can change on refresh. Rebind by
  // constituent zones and the original visit's opening time, never by rank.
  function rebindVisit(before,d,prior,mode){
    const fail=text=>({ok:false,text:text+' The previous reading is unchanged.'});
    const {side,visits:cursor}=prior,frame=cursor?.frame,step=SEC[frame];
    const old=zoneIntersections(before,side).list[prior.position];
    if(!old||!cursor?.n)return fail('Choose an overlap visit first.');
    if(before.market!==d.market||before.context!==d.context||d.ref<before.ref||d.reference?.delayed)
      return fail('The chart changed or the reference close is delayed.');
    const list=zoneIntersections(d,side).list;
    const sameMembers=g=>g.members.length===old.members.length&&old.members.every(a=>g.members.some(b=>a.f===b.f&&a.k===b.k));
    const position=list.findIndex(sameMembers);
    if(position<0)return fail('The same set of zones no longer forms an available overlap. Ask for a new timeframe reading.');
    const g=list[position];
    if(g.lo!==old.lo||g.hi!==old.hi)return fail('The shared range moved from '+d.fmt(old.lo)+'–'+d.fmt(old.hi)+' to '+d.fmt(g.lo)+'–'+d.fmt(g.hi)+'. I did not relabel earlier visits.');
    if(old.members.some(a=>!g.members.some(b=>a.f===b.f&&a.k===b.k&&a.time===b.time&&a.low===b.low&&a.high===b.high)))
      return fail('The shared prices match, but the underlying zones changed.');
    const source=before.reads.find(x=>x.f===frame),current=d.reads.find(x=>x.f===frame);
    if(!source||!current)return fail('The selected interval is unavailable.');
    const original=groupOverlapVisits(source.closed,step,old)[cursor.n-1];
    if(!original)return fail('The selected visit is unavailable.');
    const start=original.bars[0].time,cutoff=source.closed.at(-1).time+step,changes=[];
    for(const x of before.reads){
      if(x.r.short!=null||x.r.delayed)continue;
      const y=d.reads.find(r=>r.f===x.f),size=SEC[x.f],last=x.closed.at(-1)?.time;
      if(!y||y.r.short!=null||y.r.delayed||!(y.closed.at(-1)?.time>=last))
        return fail(LABEL[x.f]+' is delayed or missing a previously saved close.');
      const from=Math.max(start-size,x.closed[0].time);
      const priorBars=x.closed.filter(b=>b.time>=from);
      if(!sameCandles(priorBars,y.closed.filter(b=>b.time>=from&&b.time<=last)))
        return fail(LABEL[x.f]+' history changed or rolled out of view near the selected visit.');
      const added=y.closed.filter(b=>b.time>last);
      const gap=added.some((b,i)=>b.time-(i?added[i-1].time:last)!==size);
      changes.push(LABEL[x.f]+' +'+added.length+(gap?' (gap in new closes)':''));
    }
    const visits=groupOverlapVisits(current.closed,step,g);
    const now=visits.find(v=>v.bars[0].time===start);
    if(!now)return fail('I could not locate the original start of this visit.');
    const fresh=visits.filter(v=>v.bars[0].time>=cutoff).map(v=>v.n);
    const extended=now.bars.length-original.bars.length;
    const lines=['Overlap recheck • '+changes.join(', ')+'.',
      LABEL[frame]+' visit '+original.n+' → '+now.n+' • '+original.kind+' → '+now.kind+'. '+extended+' additional touching candles, '+(now.inside-original.inside)+' additional inside closes.',
      fresh.length+' new '+LABEL[frame]+' '+(fresh.length===1?'visit':'visits')+'.'+(fresh.length?' Try “show first new overlap visit”.':'')];
    const next={side,position,visits:{frame,n:now.n}};
    const op=mode==='returns'?{returns:'compare',count:cursor.returns?.count,target:cursor.returns?.frame}:{move:'this'};
    const answer=overlapVisits(d,next,op);
    if(!answer.ok&&mode!=='returns')return fail(answer.text);
    if(answer.ok)next.visits=answer.visits;
    const text=[...lines,answer.text].join('\n');
    next.update={fresh,text};
    return {ok:true,text,overlap:next};
  }
  async function recheckVisit(env,s,ticket,op){
    const before=s.data,prior=s.overlap;
    if(op.recheck==='repeat')return {ok:true,text:prior.update.text};
    if(op.recheck==='new'){
      const {fresh}=prior.update,n=prior.visits.n;
      const pick=op.move==='first'?fresh[0]:op.move==='last'?fresh.at(-1):op.move==='next'?fresh.find(v=>v>n):fresh.findLast(v=>v<n);
      if(!pick)return {ok:false,text:'No new visit in that direction. I kept the current selection.'};
      const result=overlapVisits(before,prior,{move:String(pick)});
      if(result.ok)s.overlap={...prior,visits:result.visits};
      return {ok:result.ok,text:result.text};
    }
    if(!prior.visits?.n)return {ok:false,text:'Select an overlap visit before refreshing it.'};
    const controller=new AbortController();
    pending.get(env)?.abort();pending.set(env,controller);
    const active=()=>pending.get(env)===controller&&STATE.get(env)===s&&s.comparisonTicket===ticket&&s.overlap===prior&&
      !s.missed&&!s.parked&&env.now()>=s.at&&env.now()-s.at<TTL&&chartKey(env)===before.context;
    try{
      const out=await read(env,{markets:[before.market],frames:before.reads.map(x=>x.f)},
        {previous:before,active,summary:false,signal:controller.signal});
      if(!active())return {ok:false,text:'The selection changed or expired. Ask again on the intended chart.'};
      if(!out.ok)return {ok:false,text:out.text+' The previous reading is unchanged.'};
      const result=rebindVisit(before,out.data,prior,op.recheck);
      if(result.ok)STATE.set(env,{data:out.data,at:env.now(),previous:savedEvidence(before),overlap:result.overlap});
      return {ok:result.ok,text:result.text};
    }catch{return {ok:false,text:'I couldn’t refresh the overlap visit. No new selection was saved.'};}
    finally{if(pending.get(env)===controller)pending.delete(env);}
  }
  function overlapChanges(before,d,{side,change='all',pick},prior){
    const fail=text=>({ok:false,text});
    if(!before)return fail('I need two saved readings. Ask “what changed?” first, then “what changed in demand overlaps?”');
    if(before.market!==d.market||before.panel!==d.panel||before.replay!==d.replay||before.ref>d.ref||
      before.reference?.frame!==d.reference?.frame||before.reference?.delayed||d.reference?.delayed||
      ![before.price,d.price].every(Number.isFinite))return fail('The chart or reference close changed context. Compare two readings from the same chart.');
    // An unavailable interval can change every maximal intersection. Do not
    // present its disappearance as a change in the underlying price ranges.
    const issues=[];
    for(const f of new Set([...before.reads,...d.reads].map(r=>r.f))){
      const old=before.reads.find(x=>x.f===f),cur=d.reads.find(x=>x.f===f);
      const issue=!cur||!old?'interval missing':checkHistory(old,cur);
      if(issue)issues.push(LABEL[f]+' '+issue);
    }
    if(issues.length)return fail('Cannot compare overlap groups reliably. '+issues.join(', ')+'. Refresh the readings.');
    const a=zoneIntersections(before,side),b=zoneIntersections(d,side),fmt=d.fmt;
    const key=g=>g.members.map(m=>m.f+'/'+m.k).sort().join(',');
    const names=g=>g.members.map(m=>a.mixed?m.name:LABEL[m.f]).join(' / ');
    const contains=(small,big)=>small.members.every(x=>big.members.some(y=>x.f===y.f&&x.k===y.k));
    const range=g=>!g?'none':g.width===0?'touch at '+fmt(g.lo):fmt(g.lo)+' to '+fmt(g.hi);
    const rows=[];
    function add(old,now){
      const group=old||now,flags=[],notes=[];
      if(!old||!now){
        const related=(old?b:a).list.filter(g=>contains(g,group)||contains(group,g));
        if(related.length){
          flags.push('regrouped');
          notes.push((old?'now grouped as ':'previously grouped as ')+related.map(names).join('; '));
        }else flags.push(old?'lost':'new');
      }else{
        flags.push('retained');
        const different=old.members.filter(m=>{
          const n=now.members.find(x=>m.k===x.k&&m.f===x.f);
          return m.time!==n.time||m.low!==n.low||m.high!==n.high;
        });
        const changed=different.length||old.lo!==now.lo||old.hi!==now.hi;
        flags.push(changed?'changed':'unchanged');
        if(different.length)notes.push('source zone changed on '+different.map(m=>m.name).join(', '));
        if(!sameGap(old.width,now.width,d.price))flags.push(now.width>old.width?'wider':'narrower');
        if(old.gap&&!now.gap)flags.push('entered');
        if(!old.gap&&now.gap)flags.push('exited');
        notes.push('close distance '+fmt(old.gap)+' → '+fmt(now.gap));
      }
      rows.push({old,now,flags,text:names(group)+' • '+flags.join(', ')+' • '+range(old)+' → '+range(now)+(notes.length?' • '+notes.join('. '):'')+'.'});
    }
    for(const old of a.list)add(old,b.list.find(g=>key(g)===key(old)));
    for(const cur of b.list)if(!a.list.some(g=>key(g)===key(cur)))add(null,cur);
    const matches=rows.filter(row=>change==='all'||row.flags.includes(change));
    const lines=['Saved '+d.market.toUpperCase()+' '+side+' overlaps • '+stamp(before.ref)+' → '+stamp(d.ref)+' UTC. Reference close '+fmt(before.price)+' → '+fmt(d.price)+'.',
      'Groups match by timeframe and side. New and lost refer to the selected zones. Entered and exited compare close locations only.'];
    if(a.excluded.length)lines.push('Earlier exclusions — '+a.excluded.join(', ')+'.');
    if(b.excluded.length)lines.push('Later exclusions — '+b.excluded.join(', ')+'.');
    let position=null;
    if(pick){
      const pos=prior?.position;
      position=({first:0,last:matches.length-1,second:1,third:2,next:(pos??-1)+1,previous:(pos??matches.length)-1})[pick]??Number(pick)-1;
      const row=matches[position];
      if(!row)return fail('No such overlap change. Your selection is unchanged.');
      lines.push((position+1)+'. '+row.text);
      for(const [when,g] of [['Earlier',row.old],['Later',row.now]])if(g){
        lines.push(when+' width '+fmt(g.width)+'.');
        for(const m of g.members)lines.push(m.name+' '+fmt(m.low)+' to '+fmt(m.high)+(m.low===g.lo?' • lower edge':'')+(m.high===g.hi?' • upper edge':'')+'.');
      }
    }else if(matches.length)lines.push(...matches.map((r,i)=>(i+1)+'. '+r.text),'Say “explain the first overlap change” for source boundaries.');
    else lines.push(change==='all'?'Neither reading had a shared price.':'No '+change+' overlap groups.');
    return {ok:true,position,text:lines.join('\n')};
  }
  // A shared band is an intersection, not the planner's proximity cluster.
  // Pass only its actual source rectangles through the existing approval flow.
  function overlapMarkupQuestion(q){
    const match=/^(?:please |can you |could you )?(preview|mark|draw|box|plot|list|what would you draw for) (?:the )?(?:(all|upper edge|lower edge|both edges|edge|interior|supply|demand|first confirmed|last confirmed|highest timeframe|lowest timeframe|narrowest|widest|h1|h4|m5|m15|m30|daily|weekly) )?(?:source )?zones? (?:for|of|in|behind|forming) (?:the )?(this|that|selected|first|second|third|last|nearest|widest|\d{1,2}) (?:zone )?overlap(?: please)?[.!?]*$/.exec(q);
    if(!match)return null;
    return {info:match[1]==='list'||match[1].startsWith('what'),filter:match[2]||'all',pick:['this','that','selected'].includes(match[3])?'same':match[3]};
  }
  function overlapMarkup(d,prior,request){
    if(!prior||prior.change)return {error:'Select a current overlap first. Try “show demand overlaps”.'};
    const side=prior.side,selection=sharedZones(d,side,request.pick,prior);
    if(!selection.ok||selection.position==null)return {error:selection.text};
    const group=zoneIntersections(d,side).list[selection.position],all=group.members;
    const filter=request.filter,frame=Object.keys(LABEL).find(f=>LABEL[f].toLowerCase()===filter);
    let chosen=all;
    if(filter==='first confirmed'||filter==='last confirmed'){
      const clock=overlapClock(d,group);
      if(clock.error)return {error:clock.error};
      const at=filter==='first confirmed'?Math.min(...clock.sources.map(x=>x.at)):clock.cutoff;
      chosen=all.filter((_,i)=>clock.sources[i].at===at);
    }else if(filter==='widest'||filter==='narrowest'||filter.endsWith('timeframe')){
      const metric=z=>filter.endsWith('timeframe')?SEC[z.f]:z.high-z.low;
      const value=Math[filter==='widest'||filter==='highest timeframe'?'max':'min'](...all.map(metric));
      chosen=all.filter(z=>sameGap(metric(z),value,filter.endsWith('timeframe')?value:d.price));
    }else if(filter!=='all'){
      chosen=all.filter(z=>{
        const high=z.high===group.hi,low=z.low===group.lo;
        if(frame)return frame===z.f;
        if(filter==='upper edge')return high;
        if(filter==='lower edge')return low;
        if(filter==='both edges'||filter==='edge')return low||high;
        if(filter==='interior')return !low&&!high;
        return filter===z.k;
      });
    }
    if(!chosen.length)return {error:'No source matches that filter in this overlap. Say “list the source zones for this overlap”.'};
    if(chosen.some(z=>!Number.isFinite(z.time)||z.low>=z.high))return {error:'A source rectangle has no valid origin or width. Refresh the comparison.'};
    const items=chosen.map(({f,k,time,low,high,name})=>({kind:'mtf',frame:f,name:name+' zone',zone:{side:k,market:d.market,frame:f,time,low,high}}));
    const bounds=group.width?'shared prices '+d.fmt(group.lo)+' to '+d.fmt(group.hi):'touch only at '+d.fmt(group.lo);
    const notes=['Overlap '+(selection.position+1)+' • '+bounds+'. Full source zones selected • '+chosen.length+' of '+all.length+'.',
      ...chosen.map(z=>z.name+' • '+d.fmt(z.low)+' to '+d.fmt(z.high)+' • '+(z.low===group.lo&&z.high===group.hi?'sets both edges':z.low===group.lo?'sets the lower edge':z.high===group.hi?'sets the upper edge':'spans both edges')+'.')];
    if(chosen.length>1&&/confirmed|timeframe|widest|narrowest/.test(filter))notes.push('All matching sources are included, including ties.');
    return {items,notes,position:selection.position,stamp:JSON.stringify([group.members,items])};
  }
  function previewOverlap(env,s,P,request){
    const prior=s.overlap,d=s.data,ticket=s.comparisonTicket={};
    const valid=()=>STATE.get(env)===s&&s.comparisonTicket===ticket&&!s.missed&&!s.parked&&s.overlap===prior&&
      env.now()>=s.at&&env.now()-s.at<TTL&&d.context&&chartKey(env)===d.context;
    const fail=text=>({ok:false,text:text+' Nothing was drawn.'});
    return {run:async()=>{
      try{
        if(!valid())return fail('The comparison or chart changed. Read the timeframes again.');
        const old=overlapMarkup(d,prior,request);
        if(old.error)return fail(old.error);
        if(request.info){
          if(old.position!==prior.position)s.overlap={side:prior.side,position:old.position};
          return {ok:true,text:old.notes.join('\n')+'\nSaved comparison only. No drawing prepared.'};
        }
        const latest=await read(env,{markets:[d.market],frames:d.reads.map(x=>x.f)},{previous:d,summary:false,active:valid});
        if(!valid())return fail('The comparison or chart changed during the refresh.');
        if(!latest.ok)return fail(latest.text);
        const fresh=overlapMarkup(latest.data,prior,request);
        if(fresh.error||fresh.stamp!==old.stamp)return fail('The overlap or its source selection changed. Refresh the comparison before drawing.');
        const result=await P.propose(env,{market:d.market,items:fresh.items},fresh.notes,valid);
        if(result.ok&&STATE.get(env)===s)release(env);
        return result;
      }catch{return fail('I couldn’t verify the source zones. Refresh the comparison.');}
    }};
  }
  // Compare every pair of recorded directions, including non-adjacent
  // intervals. Missing feeds are evidence gaps, never votes for either side.
  function directionQuestion(raw,s){
    if(raw.length>160||raw.includes('@'))return null;
    let q=raw.replace(/[.!?？]+$/,'').replace(/^(?:please |can you |could you )/,'');
    const frames=[];
    for(const [f,re] of FRAMES)q=q.replace(re,()=>{frames.push(f);return '@';});
    if(/^(?:is (?:this|that|it) (?:a )?(?:real )?conflict or (?:just )?(?:missing data|insufficient evidence)|show (?:the )?(?:full )?(?:direction matrix|timeframe evidence|direction evidence)|compare all (?:timeframe |direction )?pairs)$/.test(q))return {mode:'all'};
    if(/^(?:which timeframes (?:actually disagree|are genuinely opposed)|show (?:only )?(?:confirmed conflicts|opposed timeframe pairs))$/.test(q))return {mode:'opposed'};
    if(/^(?:show (?:only )?(?:aligned timeframe pairs|confirmed agreements)|which timeframes actually agree)$/.test(q))return {mode:'aligned'};
    if(/^(?:which timeframes (?:lack evidence|are inconclusive)|show (?:only )?(?:unresolved timeframe pairs|direction gaps)|what (?:is|are we) missing for alignment)$/.test(q))return {mode:'unknown'};
    if(/^(?:which timeframes (?:agree|disagree|conflict) with @|compare @ (?:to|with|against) (?:all )?(?:the )?other timeframes)$/.test(q))
      return {mode:/disagree|conflict/.test(q)?'opposed':/ agree /.test(q)?'aligned':'all',anchor:frames[0]};
    if(/^(?:would (?:they|the timeframes) (?:agree|align) without @|what if (?:we|i) (?:ignore|exclude) @ (?:for|from) (?:the )?(?:alignment|direction comparison))$/.test(q))return {mode:'all',without:frames[0]};
    if(/^(?:what changed in (?:the )?direction matrix|compare (?:the )?(?:two )?direction matrices|which timeframe pairs (?:changed|lost evidence))$/.test(q))
      return {mode:q.endsWith('lost evidence')?'lost':'changes'};
    if(/^(?:explain|compare|check) (?:the )?direction evidence (?:for|on) @ (?:and|vs|with) @$/.test(q))return {mode:'detail',frames};
    if(/^(?:which timeframe pairs (?:gained evidence|became comparable)|show recovered direction pairs)$/.test(q))return {mode:'gained'};
    const prior=s.directionScope;
    if(!prior||prior.data!==s.data)return null;
    const inspect=probe=>({mode:'probe',probe,frame:frames[0]});
    if(/^(?:did (?:their|both|the) retests (?:overlap|happen together|happen at the same time)|compare (?:the |their )?retest windows|show (?:the )?(?:shared|overlapping) retests)$/.test(q))return inspect('windows');
    if(/^(?:compare (?:the )?retests before and after confirmation|which retests (?:came|happened) before (?:both|the second) (?:breaks?|confirmations?)|what happened before both breaks confirmed)$/.test(q))return {...inspect('windows'),view:'boundary'};
    if(/^(?:what happened after both breaks confirmed|compare (?:the )?retests after both confirmations|which retests came after both confirmations)$/.test(q))return {...inspect('windows'),view:'after'};
    if(/^(?:did both retests close together|compare (?:their |the )?(?:shared |simultaneous )?retest closes|which retest candles closed together)$/.test(q))return {...inspect('windows'),view:'closes'};
    if(/^(?:what retest evidence is missing|check retest coverage|how much retest history is shared|why (?:is|was) there no (?:retest )?overlap)$/.test(q))return {...inspect('windows'),view:'coverage'};
    const windowPick=/^(?:show |inspect |explain )?(?:the )?(first|last|latest|next|previous|same|longest|shortest|[1-9]\d?) (?:shared retest|retest overlap|overlapping retest)(?: window)?$/.exec(q);
    if(windowPick)return {...inspect('windows'),pick:windowPick[1]};
    if(prior.sharedRetest!=null&&/^(?:what happened after (?:the |that |this )?(?:shared retest|retest overlap)|did they both hold after (?:the |that )?overlap)$/.test(q))return {...inspect('windows'),pick:'same',view:'departure'};
    if(/^(?:compare (?:the |their )?break retests|did (?:either|both|the) breaks? get retested|did @ retest (?:its|the) break|show (?:the )?break retests(?: on @)?|how many retests (?:did each break get|were there))$/.test(q))return inspect('retests');
    if(/^(?:which (?:break|one|timeframe) (?:was retested|retested) first|compare (?:the )?first retest times)$/.test(q))return inspect('retestOrder');
    if(/^(?:compare (?:the )?(?:break )?reclaims|which breaks were reclaimed|did @ reclaim (?:its|the) break|show (?:the )?reclaims(?: on @)?)$/.test(q))return inspect('reclaims');
    if(/^(?:compare (?:the )?(?:break )?extensions|how far did (?:each|the) break(?:s)? extend|show (?:the )?(?:break )?extension on @)$/.test(q))return inspect('extension');
    if(/^(?:compare (?:the )?(?:close streaks|consecutive closes)|how many consecutive closes (?:held|stayed beyond the break)|show (?:the )?close streaks on @)$/.test(q))return inspect('streak');
    if(/^(?:show (?:the )?wick tests(?: on @)?|which (?:retests|candles) (?:were wick only|held on a close)|did (?:the )?wicks cross back)$/.test(q))return inspect('wicks');
    const pickVisit=/^(?:show |inspect |explain )?(?:the )?(first|last|latest|next|previous|same|[1-9]\d?) (?:break )?retest(?: on @)?$/.exec(q);
    if(pickVisit)return {...inspect('visit'),pick:pickVisit[1]};
    if(prior.retest&&/^(?:show (?:the )?retest candles|what happened after (?:that|this) retest|did (?:that|this) retest hold)$/.test(q))
      return {...inspect('visit'),pick:'same',detail:q.startsWith('show')?'candles':'after'};
    if(/^(?:how reliable is (?:this|that|the selected) pair|can i trust (?:this|that) (?:split|alignment)|audit (?:the |this )?direction pair)$/.test(q))return inspect('audit');
    if(/^(?:which (?:one|timeframe|side) confirmed first|how far apart were (?:the|their) confirmations|did they confirm together|compare (?:the )?break times)$/.test(q))return inspect('order');
    if(/^(?:how old (?:are these|are the|is the) (?:breaks?|confirmations?)|how many candles since (?:the|each) break)$/.test(q))return inspect('age');
    if(/^(?:did (?:these|both|the) breaks hold|what happened after (?:the|each) break|did @ hold (?:its|the) break)$/.test(q))return inspect('hold');
    if(/^(?:show (?:the )?break candles|which candles confirmed (?:this|that) pair|show (?:the )?break candle (?:on|for) @)$/.test(q))return inspect('candle');
    if(/^(?:did (?:these|both|the) timeframes close together|compare (?:the )?latest close times|which (?:one|timeframe) closed (?:last|most recently))$/.test(q))return inspect('closes');
    if(/^(?:are there gaps after (?:the|either) break|check (?:the )?pair for gaps|show (?:the )?gaps since (?:the|each) break)$/.test(q))return inspect('gaps');
    if(/^(?:which close challenged (?:the|that) level|compare (?:the )?reference (?:price|close) (?:to|with) (?:their|both|the) closes|which protected levels are challenged)$/.test(q))return inspect('reference');
    if(/^(?:what would invalidate (?:this|that) pair|show (?:the )?invalidation levels for (?:this|that) pair|what would invalidate @ in this pair)$/.test(q))return inspect('levels');
    if(/^(?:what changed (?:in|for) (?:the selected|this|that) direction pair|which side of (?:this|that) pair changed|what changed on @ in this pair)$/.test(q))return inspect('changes');
    if(/^(?:how many new candles (?:are there|did we get) (?:for|in) this pair|check (?:the )?previous pair candles|were (?:the )?old closes revised)$/.test(q))return inspect('history');
    if(/^(?:what should i (?:verify|check) next (?:for|in) (?:this|that) pair|what needs checking on (?:this|that) pair)$/.test(q))return inspect('next');
    if(/^(?:what should (?:we|i) (?:check|verify) first for alignment|which timeframe blocks (?:the )?most comparisons|prioriti[sz]e (?:the )?direction gaps)$/.test(q))return {mode:'priority'};
    if(/^(?:could (?:the )?missing data (?:change|resolve) (?:that|this|the conflict)|would (?:the )?missing feeds settle (?:this|it))$/.test(q))return {mode:'impact'};
    if(/^which (?:pairs|ones) (?:gained evidence|became comparable)$/.test(q))return {mode:'gained'};
    if(/^(?:back to (?:the )?(?:full )?direction matrix|include all timeframes again)$/.test(q))return {mode:'all'};
    const pick=/^(?:explain|inspect|show) (?:the )?(first|last|next|previous|same|[1-9]\d?) (?:direction|timeframe) pair$/.exec(q);
    return pick?{mode:'pick',which:pick[1]}:null;
  }
  // The break candle is the baseline. No inference about intrabar order, and
  // never join a retest or a sequence of closes across a missing interval.
  function breakPath(r,bar,tail,sec){
    const beyond=v=>(v-r.broke)*r.way>0,points=[],visits=[],reclaims=[];
    let gap=null,run=0,longest=0,firstLoss=null,loss=null,previous=bar,visit=null;
    for(const b of tail){
      if(b.time-previous.time!==sec||![b.low,b.high,b.open,b.close].every(Number.isFinite)||
         b.low>Math.min(b.open,b.close)||b.high<Math.max(b.open,b.close)){gap=b;break;}
      const touch=b.low<=r.broke&&b.high>=r.broke,held=beyond(b.close);
      const point={b,held,touch,wick:touch&&held&&beyond(b.open),i:points.length,end:b.time+sec,
        change:(b.close-bar.close)*r.way};
      points.push(point);
      if(touch){
        if(!visit){visit=[];visits.push(visit);}
        visit.push(point);
      }else visit=null;
      if(held){
        run++;longest=Math.max(longest,run);
        if(loss){reclaims.push({loss,point});loss=null;}
      }else{
        run=0;firstLoss??=point;loss??=point;
      }
      previous=b;
    }
    return {points,visits,reclaims,gap,run,longest,firstLoss,loss};
  }
  function pairedRetests(paths,req,prior,lines,time,min,fmt){
    const result=(ok=true)=>({ok,text:lines.join('\n')});
    if(paths.length!==2){
      lines.push('Two verified break closes are needed for a common retest window.');
      return result(false);
    }
    const start=Math.max(...paths.map(p=>p.end)),stop=Math.min(...paths.map(p=>p.points.at(-1)?.end??p.end));
    lines.push('Both breaks confirmed by '+time(start)+'. '+(stop>start?'Shared closed history ends '+time(stop)+' · '+min(stop-start)+'.':'No common closed history after both confirmations.'));
    for(const path of paths){
      const {points,label}=path;
      path.full=points.filter(p=>p.b.time>=start&&p.end<=stop);
      const touches=points.filter(p=>p.touch),inside=path.full.filter(p=>p.touch);
      const before=touches.filter(p=>p.end<=start),straddling=touches.filter(p=>p.b.time<start&&p.end>start);
      const later=touches.filter(p=>p.b.time>=start&&p.end>stop);
      if(req.view==='boundary'||req.view==='coverage'){
        lines.push(label+' · touching candles ending by the second confirmation '+before.length+
          ', spanning it '+straddling.length+', wholly within shared history '+inside.length+', ending beyond shared history '+later.length+'.');
      }
      if(req.view==='after'||req.view==='coverage'){
        const held=inside.filter(p=>p.held).length;
        lines.push(label+' · '+path.full.length+' full candles in the common window. '+inside.length+' touched, '+held+' closed beyond the break, '+(inside.length-held)+' closed at or back through it.'+
          (inside.length?' First retest close '+time(inside[0].end)+'.':''));
      }
    }
    if(stop<=start||paths.some(x=>!x.full.length)){
      lines.push('Each timeframe needs a whole candle inside the common window. Partial candles cannot establish overlap.');
      return result(false);
    }
    const [a,b]=paths;
    const right=new Map(b.full.map(p=>[p.end,p]));
    const aligned=a.full.filter(p=>right.has(p.end)),joint=aligned.filter(p=>p.touch&&right.get(p.end).touch);
    if(req.view==='closes'){
      const holds=joint.filter(p=>p.held&&right.get(p.end).held).length;
      lines.push(aligned.length+' matching close times. Both touched their own levels on '+joint.length+' of those closes. Both finished on their break side on '+holds+'.');
      if(joint.length)lines.push('First matching retest close '+time(joint[0].end)+'. Last '+time(joint.at(-1).end)+'.');
    }
    // Intersect continuous touching runs, never candles whose only contact
    // is the shared boundary between one close and the following open.
    const runs=path=>{
      const spans=[];
      for(const p of path.full){
        if(!p.touch)continue;
        const last=spans.at(-1);
        if(last?.end===p.b.time)last.end=p.end;
        else spans.push({start:p.b.time,end:p.end});
      }
      return spans;
    };
    const leftRuns=runs(a),rightRuns=runs(b),windows=[];
    for(let i=0,j=0;i<leftRuns.length&&j<rightRuns.length;){
      const l=leftRuns[i],r=rightRuns[j],from=Math.max(l.start,r.start),to=Math.min(l.end,r.end);
      if(to>from)windows.push({from,to,duration:to-from});
      if(l.end<=r.end)i++;
      if(r.end<=l.end)j++;
    }
    lines.push(windows.length+' overlapping retest window'+(windows.length===1?'':'s')+' · '+min(windows.reduce((sum,v)=>sum+v.duration,0))+' combined.');
    if(!windows.length){
      lines.push('No positive-duration overlap of complete touching candles. Adjacent windows do not count.');
      return result(!req.pick);
    }
    if(req.pick){
      const pick=req.pick;
      let i=pick==='first'?0:['last','latest'].includes(pick)?windows.length-1:pick==='same'?prior.sharedRetest:
        pick==='next'||pick==='previous'?prior.sharedRetest==null?null:prior.sharedRetest+(pick==='next'?1:-1):+pick-1;
      if(pick==='longest'||pick==='shortest'){
        const sizes=windows.map(w=>w.duration),target=pick==='longest'?Math.max(...sizes):Math.min(...sizes);
        i=sizes.indexOf(target);
        if(sizes.filter(n=>n===target).length>1)lines.push('Durations tie. Showing the earliest tied window.');
      }
      const w=windows[i];
      if(!w){lines.push('Choose a shared retest from 1 to '+windows.length+'. Selection unchanged.');return result(false);}
      prior.sharedRetest=i;
      lines.push('Window '+(i+1)+' of '+windows.length+' · '+time(w.from)+' to '+time(w.to)+' · '+min(w.duration)+'.');
      for(const path of paths){
        const included=path.full.filter(p=>p.b.time<w.to&&p.end>w.from);
        const last=included.at(-1),after=path.full.find(p=>p.b.time>=w.to);
        lines.push(path.label+' · '+included.length+' touching candle'+(included.length===1?'':'s')+'. Last closes '+time(last.end)+' at '+fmt(last.b.close)+
          (last.end>w.to?' after the overlap ended.':' at the end of the overlap.'));
        if(req.view==='departure')lines.push(path.label+' · '+(after?'Next full candle '+time(after.end)+' closed '+fmt(after.b.close)+
          (after.held?' on the break side.':' at or back through the level.')+(after.touch?' Its range still included the level.':' Its range cleared the level.'):'No subsequent full candle in shared history.'));
      }
    }else lines.push('Ask “first shared retest” or “longest shared retest”.');
    lines.push('Candle windows overlap. The exact times of contact within them are unknown.');
    return result();
  }
  function directionProbe(s,req,issue){
    const prior=s.directionScope,p=prior.list[prior.index],d=s.data,old=s.previous,mode=req.probe;
    const fail=text=>({ok:false,text:text+' The selection is unchanged. No refresh.'});
    if(!p)return fail('Select a recorded direction pair first.');
    if(req.frame&&!p.frames.includes(req.frame))return fail('That interval is outside '+p.tag+'.');
    const history=mode==='changes'||mode==='history';
    if(history&&(!old||old.market!==d.market||old.panel!==d.panel||old.replay!==d.replay||old.ref>d.ref))
      return fail('I need two saved readings of this chart. Ask “what changed?” first.');
    const lines=['Recorded '+d.market.toUpperCase()+(d.replay?' replay':'')+' · '+stamp(d.ref)+' UTC. Pair '+(prior.index+1)+' · '+p.tag+' · recorded as '+p.key+'. No refresh.'];
    if(prior.without)lines.push('Hypothetical list excluding '+LABEL[prior.without]+'.');
    const time=t=>stamp(t,d.ref)+' UTC';
    const min=seconds=>Number((seconds/60).toFixed(2))+' minutes';
    const path=['windows','retests','retestOrder','reclaims','extension','streak','wicks','visit'].includes(mode);
    const selected=mode==='visit'?req.frame||prior.retest?.f:null;
    if(mode==='visit'&&!selected)return fail('Name the timeframe for the first retest, for example “first retest on '+LABEL[p.a.f]+'”.');
    const rows=[p.a,p.b].filter(x=>!(selected||req.frame)||(selected||req.frame)===x.f);
    const retestTimes=[],paths=[];
    const closed=[],confirmed=[],problems=[];
    if(mode==='reference')lines.push('Reference · '+LABEL[d.reference.frame]+' '+d.fmt(d.price)+' at '+time(d.reference.time)+(d.reference.delayed?' · delayed.':'.'));
    for(const x of rows){
      const {f,r}=x,sec=SEC[f],label=LABEL[f],bars=x.closed||[],last=bars.at(-1);
      const note=text=>lines.push(label+' · '+text);
      if(history){
        const prev=old.reads.find(v=>v.f===f);
        if(!prev){note('Not included in the earlier reading.');continue;}
        const before=issue(prev),now=issue(x);
        if(before||now){
          note((before||way(prev.r.way))+' → '+(now||way(r.way))+'. No verified direction transition.');
          continue;
        }
        const error=checkHistory(prev,x);
        if(error){note(error+'. Direction changes cannot be verified.');continue;}
        const fresh=bars.filter(b=>b.time>prev.r.asOf);
        const gap=fresh.some((b,i)=>b.time-(i?fresh[i-1].time:prev.r.asOf)!==sec);
        note('Earlier closing candle unchanged · '+fresh.length+' new closed candle'+(fresh.length===1?'':'s')+'.'+(gap?' Irregular spacing. Continuity is uncertain.':''));
        const former=bars.find(b=>b.time===prev.r.brokeAt);
        if(former&&former.close!==prev.breakClose){note('Earlier break close revised. Direction changes cannot be verified.');continue;}
        if(mode==='history')continue;
        const current=bars.find(b=>b.time===r.brokeAt);
        if(!((prev.breakClose-prev.r.broke)*prev.r.way>0)||!((current?.close-r.broke)*r.way>0)){
          note('The break closes do not verify both readings.');continue;
        }
        if(prev.r.way!==r.way&&r.brokeAt<=prev.r.asOf){note('No new confirmed break to support a reversal.');continue;}
        note(way(prev.r.way)+' → '+way(r.way)+'. '+(r.brokeAt>prev.r.asOf?'Latest break confirmed '+time(r.brokeAt+sec)+'.':'No newer break recorded.'));
        if([prev.r.prot,r.prot].every(Number.isFinite)&&prev.r.prot!==r.prot)
          note(fresh.length?'Protected level '+d.fmt(prev.r.prot)+' → '+d.fmt(r.prot)+'.':'Protected level revised without a new close.');
        continue;
      }
      if(mode==='closes'&&last){
        const end=last.time+sec;
        closed.push({label,end});
        note('Last recorded close '+time(end)+' · '+min(d.ref-end)+' before the reading.'+(issue(x)?' '+issue(x)+'.':''));
        continue;
      }
      if(issue(x)){
        note(issue(x)+'. No confirmed comparison for this interval.');
        problems.push(label+' · '+(r.short!=null?'obtain sufficient closed candles':r.delayed?'verify the feed and session':'wait for a confirmed direction'));
        continue;
      }
      const i=bars.findIndex(b=>b.time===r.brokeAt),bar=bars[i],end=r.brokeAt+sec;
      if(!bar||!last||last.time!==r.asOf||end>d.ref||!Number.isFinite(r.broke)||!Number.isFinite(bar.close)){
        note('Break candle or level unavailable.');problems.push(label+' · verify the break candle');continue;
      }
      const beyond=price=>(price-r.broke)*r.way>0;
      const tail=bars.slice(i+1),gap=tail.find((b,j)=>b.time-bars[i+j].time!==sec);
      const unconfirmed=!beyond(bar.close);
      if(unconfirmed)problems.push(label+' · verify the recorded break against its close');
      else confirmed.push({label,end});
      if(gap)problems.push(label+' · verify session boundaries and missing candles');
      if(r.crossed)problems.push(label+' · inspect the protected level on its own timeframe');
      if(path){
        if(unconfirmed){note('The break close does not confirm the stated side. No retest inferred.');continue;}
        const {points,visits,reclaims,gap:stop,run,longest,firstLoss,loss}=breakPath(r,bar,tail,sec);
        const price=v=>v!==0&&d.fmt(Math.abs(v))===d.fmt(0)?'less than one displayed increment':d.fmt(Math.abs(v));
        const at=x=>time(x.end)+' close '+d.fmt(x.b.close);
        note(way(r.way)+' break at '+d.fmt(r.broke)+' confirmed '+time(end)+' by '+d.fmt(bar.close)+'.');
        if(stop)note('Stopped before '+time(stop.time)+' due to a gap or invalid candle. Later continuity is unknown.');
        if(mode==='windows'){paths.push({label,end,points});continue;}
        if(!points.length){note('No consecutive closed candles after the break.');continue;}
        const first=visits[0]?.[0],latest=points.at(-1),wicks=points.filter(x=>x.wick);
        if(mode==='retests'||mode==='retestOrder'){
          note(visits.length+' retest episode'+(visits.length===1?'':'s')+' across '+points.length+' consecutive close'+(points.length===1?'':'s')+'. '+
            (first?'First touching candle · '+at(first)+' · '+(first.i+1)+' bar'+(first.i?'s':'')+' after confirmation.':'No later candle range included the break level.'));
          if(first)retestTimes.push({label,end:first.end});
          if(firstLoss)note('First close at or back through the level · '+at(firstLoss)+'.');
        }else if(mode==='wicks'){
          const touched=points.filter(x=>x.touch);
          const through=wicks.filter(x=>r.way>0?x.b.low<r.broke:x.b.high>r.broke);
          note(wicks.length+' wick-only tests ('+through.length+' pierced the level, '+(wicks.length-through.length)+' touched exactly). '+
            touched.filter(x=>x.held).length+' of '+touched.length+' touching candles closed on the break side.'+(wicks.length?' First wick test · '+at(wicks[0])+'.':''));
        }else if(mode==='reclaims'){
          note(reclaims.length+' confirmed reclaim'+(reclaims.length===1?'':'s')+' after a close at or back through the level.'+
            (reclaims.length?' First loss · '+at(reclaims[0].loss)+'. Back beyond · '+at(reclaims[0].point)+'.':'')+
            (loss?' Still not reclaimed at the last checked close.':!firstLoss?' No close lost the break side.':''));
        }else if(mode==='streak'){
          note('Longest run beyond the level · '+longest+' closes. Run at the last checked candle · '+run+'. Break candle excluded.');
        }else if(mode==='extension'){
          const best=points.reduce((a,b)=>a.change>=b.change?a:b);
          note((best.change>0?'Furthest close in the break direction · '+at(best)+', '+price(best.change)+' beyond the confirmation close.':
            'No later close extended beyond the confirmation close.')+' Last checked close · '+at(latest)+'.'+
            (best.change>0&&best.change>latest.change?' Pulled back '+price(best.change-latest.change)+' from that close.':''));
        }else{
          const previous=prior.retest?.f===f?prior.retest.index:null;
          const index=req.pick==='first'?0:['latest','last'].includes(req.pick)?visits.length-1:req.pick==='same'?previous:
            req.pick==='next'||req.pick==='previous'?previous==null?null:previous+(req.pick==='next'?1:-1):+req.pick-1;
          const visit=visits[index];
          if(!visit)return fail(label+' has '+visits.length+' recorded retest episodes. Choose a numbered retest on this timeframe.');
          prior.retest={f,index};
          const lastTouch=visit.at(-1),next=points[lastTouch.i+1],held=visit.filter(x=>x.held).length;
          note('Retest '+(index+1)+' of '+visits.length+' · '+visit.length+' touching candles from '+time(visit[0].b.time)+' to '+time(lastTouch.end)+'. '+held+' closed on the break side.');
          if(req.detail==='candles'){
            for(const point of visit.slice(0,8))note(at(point)+' · open '+d.fmt(point.b.open)+', high '+d.fmt(point.b.high)+', low '+d.fmt(point.b.low)+'.');
            if(visit.length>8)note('Showing the first eight candles only.');
          }
          note(next?'First non-touching candle · '+at(next)+' · '+(next.held?'on the break side.':'on the opposite side.'):'No consecutive non-touching close yet. Departure unresolved.');
        }
        continue;
      }
      if(['audit','order','candle','age','hold','gaps'].includes(mode))
        note(way(r.way)+' break · '+time(end)+' close '+d.fmt(bar.close)+' against '+d.fmt(r.broke)+(unconfirmed?' · close does not confirm the stated side.':'.'));
      if(mode==='candle')note('Opened '+time(bar.time)+' · open '+d.fmt(bar.open)+', high '+d.fmt(bar.high)+', low '+d.fmt(bar.low)+', close '+d.fmt(bar.close)+'.');
      if(mode==='age'||mode==='audit')note(min(d.ref-end)+' since the break close · '+tail.length+' later recorded candle'+(tail.length===1?'':'s')+'.');
      if(['audit','hold','gaps','age'].includes(mode)){
        if(gap)note('First spacing gap before '+time(gap.time)+'. This could be a session break or missing data.');
        else if(mode==='gaps')note(tail.length?'Regular spacing since the break.':'No later candle to check spacing.');
      }
      if(mode==='hold'&&!unconfirmed){
        const stop=tail.find(b=>b===gap||!beyond(b.close));
        if(!tail.length)note('No later close to test the break.');
        else if(stop&&stop===gap)note('Stopped at the gap. A continuous hold is unknown.');
        else if(stop)note('First close back at or through the break level · '+d.fmt(stop.close)+' at '+time(stop.time+sec)+'. This alone does not establish a reversal.');
        else note((tail.length===1?'The subsequent close':'All '+tail.length+' subsequent closes')+' stayed beyond the break level.');
      }
      if(mode==='levels'||mode==='reference'){
        if(!Number.isFinite(r.prot)){note('No protected level available.');continue;}
        const crossed=price=>(price-r.prot)*r.way<0;
        note('Own close '+d.fmt(last.close)+' at '+time(last.time+sec)+' · protected '+d.fmt(r.prot)+'. '+(crossed(last.close)?'Own close beyond protection.':'No own close beyond protection on that candle.'));
        if(mode==='reference')note(d.reference.delayed?'Reference delayed. No current challenge inferred.':crossed(d.price)?'Reference beyond protection.':'Reference not beyond protection.');
        else note('Check its own close '+(r.way>0?'below ':'above ')+d.fmt(r.prot)+'. Invalidation alone does not confirm a reversal.');
      }
    }
    if(mode==='windows')return pairedRetests(paths,req,prior,lines,time,min,d.fmt);
    if(mode==='retestOrder'){
      retestTimes.sort((a,b)=>a.end-b.end);
      if(retestTimes.length<2)lines.push('Both first retests are required to order their candle closes.');
      else if(retestTimes[0].end===retestTimes[1].end)lines.push('Both first retest candles closed together.');
      else lines.push(retestTimes[0].label+' retest candle closed first by '+min(retestTimes[1].end-retestTimes[0].end)+'.');
      lines.push('The exact time of contact within each candle is unknown.');
    }
    if(mode==='retests')lines.push('Consecutive candles whose ranges include the break level count as one episode. Ask “first retest on '+LABEL[rows[0].f]+'”.');
    if(mode==='order'||mode==='closes'){
      const events=mode==='order'?confirmed:closed;
      events.sort((a,b)=>a.end-b.end);
      if(events.length!==2)lines.push('Not enough evidence to order both times.');
      else if(events[0].end===events[1].end)lines.push('Both recorded times coincide.');
      else lines.push(events[0].label+' first, '+events[1].label+' '+min(events[1].end-events[0].end)+' later. Timing alone does not establish causation.');
    }
    if(mode==='audit'||mode==='next'){
      if(d.reference?.delayed)problems.unshift('check the delayed reference close');
      if(p.a.r.asOf+SEC[p.a.f]!==p.b.r.asOf+SEC[p.b.f]&&!issue(p.a)&&!issue(p.b))problems.push('compare both directions at a shared close');
      lines.push(problems.length?'Check next · '+problems.join('. Then ')+'.':'No visible timing or break issue in this pair. This does not verify future direction.');
    }
    return {ok:true,text:lines.join('\n')};
  }
  function directionReview(s,req){
    const d=s.data,old=s.previous,prior=s.directionScope;
    const fail=text=>({ok:false,text:text+' No chart changes or refresh.'});
    function issue(row){
      if(!row)return 'not recorded';
      const r=row.r;
      if(r.short!=null)return r.short+'/'+NEED+' closed candles, short by '+Math.max(0,NEED-r.short);
      if(r.delayed)return 'older candles, check feed and session';
      if(!r.way)return 'no confirmed direction';
      if(!Number.isFinite(r.asOf)||!Number.isFinite(r.brokeAt)||r.brokeAt>r.asOf)return 'missing or inconsistent break time';
      return null;
    }
    if(req.mode==='probe')return directionProbe(s,req,issue);
    const state=(a,b)=>issue(a)||issue(b)?'unknown':a.r.way===b.r.way?'aligned':'opposed';
    const items=d.reads.slice().sort((a,b)=>SEC[b.f]-SEC[a.f]);
    if(![req.anchor,req.without,...(req.frames||[])].filter(Boolean).every(f=>items.some(x=>x.f===f)))
      return fail('That interval was not in this reading.');
    if(req.frames&&req.frames[0]===req.frames[1])return fail('Name two different intervals.');
    const changes=['changes','gained','lost'].includes(req.mode);
    if(changes&&(!old||old.market!==d.market||old.panel!==d.panel||old.replay!==d.replay||old.ref>d.ref))
      return fail('I need two saved readings of the same chart. Ask “what changed?” first.');
    const pairs=[];
    for(const [i,a] of items.entries())for(const b of items.slice(i+1)){
      const frames=[a.f,b.f],tag=frames.map(f=>LABEL[f]).join(' / '),key=state(a,b);
      const pair={a,b,frames,tag,key};
      if(changes){
        const before=frames.map(f=>old.reads.find(x=>x.f===f));
        const was=state(...before);
        const invalid=[a,b].map((cur,j)=>{
          const prev=before[j];
          if(!prev)return LABEL[cur.f]+' absent earlier';
          if(issue(prev)||issue(cur))return null;
          const error=checkHistory(prev,cur)||(prev.r.way!==cur.r.way&&cur.r.brokeAt<=prev.r.asOf?'no new confirmed break':null);
          return error?LABEL[cur.f]+' '+error:null;
        }).filter(Boolean);
        const flipped=was!=='unknown'&&key!=='unknown'&&[a,b].some((x,j)=>x.r.way!==before[j].r.way);
        pair.change=invalid.length?'unverified':was==='unknown'&&key!=='unknown'?'gained':was!=='unknown'&&key==='unknown'?'lost':
          was!==key?'changed':flipped?'reversed':key==='unknown'?'unresolved':'unchanged';
        pair.note=invalid.length?'unverified · '+invalid.join(', '):was+' → '+key+' · '+pair.change;
        if(flipped&&!invalid.length)pair.note+=' · '+[a,b].filter((x,j)=>x.r.way!==before[j].r.way)
          .map(x=>LABEL[x.f]+' '+way(before[frames.indexOf(x.f)].r.way)+' → '+way(x.r.way)).join(', ');
      }
      pairs.push(pair);
    }
    const without=req.without||(['priority','impact','pick'].includes(req.mode)?prior?.without:null);
    const all=pairs.filter(p=>!without||!p.frames.includes(without));
    const count=key=>all.filter(p=>p.key===key).length;
    const lines=['Recorded '+d.market.toUpperCase()+(d.replay?' replay':'')+' · '+stamp(d.ref)+' UTC. No refresh.'];
    if(without)lines.push('Hypothetical only · excluding '+LABEL[without]+'. The saved intervals are unchanged.');
    lines.push('Across the selection · '+count('opposed')+' opposed, '+count('aligned')+' aligned, '+count('unknown')+' unresolved pairs.');
    lines.push(count('opposed')?'Confirmed directions conflict. Missing evidence cannot erase an observed conflict.':
      !count('aligned')?'Too few confirmed directions to establish agreement.':
      count('unknown')?'Available directions agree. Overall alignment remains unresolved.':'All recorded directions in this selection agree.');
    const explain=x=>LABEL[x.f]+' · '+(issue(x)||way(x.r.way)+' · break confirmed '+stamp(x.r.brokeAt+SEC[x.f],d.ref)+' UTC'+
      (Number.isFinite(x.r.prot)?' · protected '+d.fmt(x.r.prot):'')+(x.r.crossed?' · challenged by reference price, not a confirmed reversal':''));
    if(req.mode==='priority'||req.mode==='impact'){
      const selected=items.filter(x=>x.f!==without),gaps=selected.filter(issue),usable=selected.length-gaps.length;
      if(!gaps.length)lines.push('No missing direction evidence in this reading.');
      for(const gap of gaps)lines.push(explain(gap)+'. A confirmed direction would allow '+usable+' further pair comparisons.');
      if(gaps.length>1)lines.push('Each would unlock the same number of pairs alone. Pairs between two unresolved intervals need both.');
      if(req.mode==='impact'&&gaps.length&&!count('opposed'))lines.push('Missing directions could still agree or disagree. Their outcome is unknown.');
      return {ok:true,text:lines.join('\n')};
    }
    let list=all.filter(p=>req.frames?req.frames.every(f=>p.frames.includes(f)):
      changes?req.mode==='changes'?p.change!=='unchanged':p.change===req.mode:
      (!req.anchor||p.frames.includes(req.anchor))&&(req.mode==='all'||p.key===req.mode));
    let index=0;
    if(req.mode==='pick'){
      list=prior.list;
      index=({first:0,last:list.length-1,next:prior.index+1,previous:prior.index-1,same:prior.index})[req.which]??Number(req.which)-1;
      if(!list[index])return fail('No pair at that position. The selection is unchanged.');
    }
    if(req.mode==='detail'||req.mode==='pick'){
      const p=list[index];
      if(!p)return fail('No such pair in this reading.');
      lines.length=without?2:1;
      lines.push('Pair '+(index+1)+' · '+p.tag+' · '+(p.note||p.key)+'.',explain(p.a),explain(p.b));
      if(p.key==='unknown')lines.push('Missing evidence does not establish agreement or disagreement.');
      else if(p.a.r.asOf+SEC[p.a.f]!==p.b.r.asOf+SEC[p.b.f])lines.push('Different closing times. Ask for a shared close comparison before inferring simultaneous changes.');
    }else{
      if(req.anchor)lines.push('Matching pairs for '+LABEL[req.anchor]+'.');
      for(const [i,p] of list.entries())lines.push((i+1)+'. '+p.tag+' · '+(p.note||p.key)+'.');
      if(!list.length)lines.push('No pairs meet that filter.');
      for(const x of items)if(x.f!==req.without&&(issue(x)||x.r.crossed))lines.push(explain(x));
      if(list.length)lines.push('Say “inspect first direction pair” for its evidence.');
    }
    s.directionScope={data:d,list,index,without};
    return {ok:true,text:lines.join('\n')};
  }
  const pairIntervals=new RegExp(FRAMES.map(([,re])=>re.source).join('|'),'g');
  const pairTokens=FRAMES.map(([f,re])=>[f,new RegExp('^(?:'+re.source+')$')]);
  function zonePairQuestion(q,prior){
    if(q.includes('@'))return null;
    if(!prior?.pair&&!/\b(?:demand|supply)\b/.test(q))return null;
    const frames=[];
    let a=q.replace(/^(?:(?:actually|sorry|no|can you|could you)[, ]+)+/,'')
      .replace(/\b(?:h|aitch) (one|four)\b/g,(_,v)=>v==='one'?'h1':'h4');
    // Keep spoken order. A level on H1 against a zone on H4 has a different
    // meaning from an H4 level against an H1 zone.
    if(/\d|daily|weekly|hourly/.test(a)){
      a=a.replace(pairIntervals,value=>{
        frames.push(pairTokens.find(([,re])=>re.test(value))[0]);return '@';
      });
    }
    const both=/^(?:compare|contrast|check) (?:the )?@ (?:and|with|against|versus|vs) @ (demand|supply) zones?$/.exec(a);
    const named=/^(?:compare|contrast|check) (?:the )?@ (demand|supply)(?: zone)? (?:and|with|against|versus|vs) (?:the )?@ (demand|supply)(?: zone)?$/.exec(a);
    if(both||named)return {pair:frames,side:(both||named)[1],mixed:named&&named[1]!==named[2]};
    const level=/^(?:compare|check|is|does) (?:the )?@ (support|resistance)(?: level)? (?:sit |fall )?(?:in|inside|with|against) (?:the )?@ (demand|supply)(?: zone)?$/.exec(a);
    if(level)return {pair:frames,side:level[2],level:level[1],op:'direct'};
    if(!prior?.pair)return null;
    if(/^(?:compare|review|repeat|show) (?:the |these |those )?(?:zone pair|two zones)$/.test(a))return {op:'geometry'};
    if(/^(?:where do (?:the zones|they) overlap|how much (?:do they |do the zones )?overlap|show (?:the )?(?:zone )?intersection|is one (?:zone )?inside the other)$/.test(a))return {op:'geometry'};
    if(/^(?:which levels (?:are |sit )?in(?:side)? both(?: zones)?|show (?:the )?shared levels|do both zones contain the same level)$/.test(a))return {op:'shared'};
    if(/^(?:which (?:zone )?edges define (?:the |that )?overlap|who sets the edges)$/.test(a))return {op:'edges'};
    if(/^(?:where is the (?:reference )?close|which zone is (?:closer|nearest)|is the close inside both)$/.test(a))return {op:'close'};
    if(/^(?:compare (?:their |the )?(?:repeated )?levels|how far apart are the levels)$/.test(a))return {op:'levels'};
    if(/^(?:what is missing|which evidence is missing|what was excluded|what is missing from this pair)$/.test(a))return {op:'availability'};
    if(/^(?:what about|show|check) (?:the )?other side$/.test(a))return {flip:true,op:prior.op};
    if(/^(?:reverse|swap) (?:the )?(?:zone pair|timeframes|comparison)$/.test(a))return {reverse:true,op:prior.op};
    if(/^(?:undo|revert) (?:the |that )?(?:pair|timeframe) correction$/.test(a))return {undo:true};
    const replace=/^(?:replace|change|swap) @ (?:with|for|to) @$/.test(a)||/^i meant @ (?:instead of|not) @$/.test(a);
    if(replace)return {replace:a.startsWith('i meant')?frames.reverse():frames,op:prior.op};
    return null;
  }
  function zonePairReview(d,request,prior,zones,levels,side,level){
    const fail=text=>({ok:false,text});
    if(request.mixed)return fail('Choose two demand zones or two supply zones for this comparison.');
    if(request.undo&&!prior?.before)return fail('No pair correction to undo.');
    const saved=request.undo?prior.before:null;
    const pair=[...(saved?.pair||request.pair||prior.pair)],op=saved?.op||request.op||'geometry';
    if(request.reverse)pair.reverse();
    if(request.replace){
      const [old,next]=request.replace;
      if(!pair.includes(old)||pair.includes(next))return fail('Replace one of '+pair.map(f=>LABEL[f]).join(' or ')+' with a different recorded timeframe.');
      pair[pair.indexOf(old)]=next;
    }
    const [a,b]=pair;
    if(a===b)return fail('Choose two different timeframes.');
    if(!pair.every(f=>d.reads.some(r=>r.f===f)))return fail('That timeframe was not in the reading. Choose from '+d.reads.map(r=>LABEL[r.f]).join(', ')+'.');
    const scope={pair,side,op,mode:'all',before:request.replace?{pair:prior.pair,op:prior.op,side:prior.side}:request.pair||saved?null:prior.before};
    const lines=[LABEL[a]+' and '+LABEL[b]+' • '+side+' • saved reference close '+d.fmt(d.price)+'.'];
    const result=()=>({ok:true,scope,text:lines.join('\n')});
    const distance=n=>n>0&&d.fmt(n)===d.fmt(0)?'less than one displayed increment':d.fmt(n);
    const [x,y]=pair.map(f=>zones.find(row=>row.f===f)?.z);
    const [p,q]=pair.map(f=>levels.find(row=>row.f===f)?.x);
    const gap=(z,v)=>Math.max(z.low-v,v-z.high,0);
    const place=(z,v)=>v<z.low?distance(z.low-v)+' below':v>z.high?distance(v-z.high)+' above':
      v===z.low?'on the lower edge':v===z.high?'on the upper edge':'inside';
    const missing=[];
    for(const [i,f] of pair.entries()){
      const {r}=d.reads.find(row=>row.f===f);
      const issues=r.short!=null?[r.short+'/'+NEED+' candles']:r.delayed?['delayed candles']:
        [![x,y][i]&&'no remaining '+side+' zone',![p,q][i]&&'no eligible repeated '+level].filter(Boolean);
      if(issues.length)missing.push(LABEL[f]+' • '+issues.join(', ')+'.');
    }
    if(op==='availability'||(op==='direct'?(!p||!y):op==='levels'?(!p||!q):(!x||!y))){
      lines.push(...(missing.length?missing:['Both zones and both repeated levels are available.']),
        'No other timeframe was substituted. Repeated levels require at least two turns on their own timeframe.');
      return result();
    }
    if(op==='direct'){
      lines.push(LABEL[a]+' '+level+' '+d.fmt(p.price)+' ('+p.touches+' turns) is '+place(y,p.price)+' relative to '+LABEL[b]+' '+side+' '+d.fmt(y.low)+' to '+d.fmt(y.high)+'.');
      return result();
    }
    if(op==='levels'){
      lines.push(LABEL[a]+' '+level+' '+d.fmt(p.price)+' ('+p.touches+' turns), '+LABEL[b]+' '+d.fmt(q.price)+' ('+q.touches+' turns).',
        p.price===q.price?'The recorded levels coincide.':'Distance between levels • '+distance(Math.abs(p.price-q.price))+'.',
        'The two counts can share candles. I haven’t added them together.');
      return result();
    }
    const lo=Math.max(x.low,y.low),hi=Math.min(x.high,y.high);
    const edge=k=>x[k]===y[k]?'both':LABEL[x[k]===(k==='low'?lo:hi)?a:b];
    for(const [f,z] of [[a,x],[b,y]])lines.push(LABEL[f]+' '+d.fmt(z.low)+' to '+d.fmt(z.high)+' • width '+distance(z.high-z.low)+'.');
    if(op==='close'){
      const g=gap(x,d.price),h=gap(y,d.price);
      lines.push('Reference • '+LABEL[a]+' '+place(x,d.price)+', '+LABEL[b]+' '+place(y,d.price)+'. '+
        (sameGap(g,h,d.price)?'Both zones are equally close.':LABEL[g<h?a:b]+' is closer by '+distance(Math.abs(g-h))+'.'));
    }else if(lo>hi)lines.push('Separate zones. The gap between their nearest edges is '+distance(lo-hi)+'. No shared price.');
    else{
      lines.push(lo===hi?'They touch at '+d.fmt(lo)+' without shared width.':'Intersection • '+d.fmt(lo)+' to '+d.fmt(hi)+' • width '+distance(hi-lo)+'.');
      if(op==='edges')lines.push('Lower edge from '+edge('low')+'. Upper edge from '+edge('high')+'.');
      else if(op==='shared'){
        for(const [f,v] of [[a,p],[b,q]])lines.push(LABEL[f]+' '+level+' '+(v?d.fmt(v.price)+' • '+(v.price>=lo&&v.price<=hi?'in both zones':'outside the intersection'):'unavailable')+'.');
        if(p&&q&&p.price===q.price)lines.push('Both timeframes recorded the same level. Their turns may overlap.');
      }else if(hi>lo){
        for(const [f,z] of [[a,x],[b,y]])lines.push(LABEL[f]+' • '+(z.low===lo&&z.high===hi?'entire zone shared':Math.floor(1000*(hi-lo)/(z.high-z.low))/10+'% of its width shared')+'.');
      }
    }
    if(op==='geometry')lines.push('Ask “which levels sit in both zones?” or “which zone is closer?”.');
    return result();
  }
  function zoneLevelQuestion(raw,prior){
    if(raw.length>180)return null;
    const q=raw.replace(/[?.!]+$/,'').replace(/^please /,'');
    const pair=zonePairQuestion(q,prior);
    if(pair)return pair;
    const direct=/^(?:which |show |compare |check )?(support|resistance)(?: levels?)? (?:sit |are |fall )?(?:in|inside|against|with) (?:the )?(demand|supply)(?: zones?)?$/.exec(q);
    if(direct)return {side:direct[2],level:direct[1]};
    const zones=/^(?:show |check |compare )?(demand|supply) (?:zone )?(?:and |with )?(support|resistance)(?: level)? (?:matches|confluence|overlap)$/.exec(q);
    if(zones)return {side:zones[1],level:zones[2]};
    if(!prior)return null;
    if(/^(?:only (?:other|different) timeframes|exclude (?:the )?same timeframe)$/.test(q))return {mode:'other'};
    if(/^(?:only the same timeframe|same timeframe only)$/.test(q))return {mode:'same'};
    if(/^(?:include all timeframes|restore all level matches)$/.test(q))return {mode:'all'};
    if(/^(?:what about|check|show) (?:the )?other side$/.test(q))return {flip:true};
    if(/^(?:which zones have no matching levels|show unmatched zones)$/.test(q))return {op:'miss'};
    if(/^(?:which levels missed the zones|show unmatched levels)$/.test(q))return {op:'missLevels'};
    if(/^(?:which zones have the most matches|rank zones by matching levels)$/.test(q))return {op:'rank'};
    if(/^(?:what was excluded|which timeframes were excluded|why are levels missing)$/.test(q))return {op:'excluded'};
    if(/^(?:show|repeat) (?:the )?(?:zone )?level matches$/.test(q))return {op:'list'};
    if(/^(?:which levels sit on an edge|show edge matches|show interior matches)$/.test(q))return {op:q.includes('interior')?'inside':'edge'};
    const focus=/^(?:explain|inspect|show) (?:the )?(weekly|daily|h4|h1|m30|m15|m5) (?:zone )?(?:level )?matches$/.exec(q);
    if(focus)return {op:'focus',frame:Object.keys(LABEL).find(f=>LABEL[f].toLowerCase()===focus[1])};
    return null;
  }
  function zoneLevelReview(d,request,prior){
    const fail=text=>({ok:false,text});
    if(!Number.isFinite(d.price)||d.reference?.delayed)return fail('I need a reliable reference close before comparing levels with zones.');
    const side=request.flip?(prior.side==='supply'?'demand':'supply'):request.side||(request.undo&&prior.before?.side)||prior.side;
    const level=side==='demand'?'support':'resistance';
    if(request.level&&request.level!==level)return fail('For this comparison pair support with demand or resistance with supply.');
    const mode=request.side?'all':request.mode||prior.mode,op=request.op||'list';
    const zones=[],levels=[],excluded=[];
    for(const {f,r} of d.reads){
      if(r.short!=null||r.delayed){excluded.push(LABEL[f]+(r.short!=null?' insufficient history':' delayed candles'));continue;}
      const z=r.relevant?.[side],x=eligibleLevel(r,level,d.price);
      if(z&&[z.low,z.high,z.time].every(Number.isFinite)&&z.high>=z.low&&(side==='demand'?d.price>=z.low:d.price<=z.high))zones.push({f,z});
      else excluded.push(LABEL[f]+' no usable '+side+' zone');
      if(x)levels.push({f,x});else excluded.push(LABEL[f]+' no eligible repeated '+level);
    }
    if(request.pair||prior?.pair&&!request.side&&!request.mode&&(request.undo||!['list','rank','miss','missLevels','focus','inside','edge','excluded'].includes(op)))
      return zonePairReview(d,request,prior,zones,levels,side,level);
    const scope={side,mode};
    const header='Saved close '+d.fmt(d.price)+' • '+level+' in '+side+' • '+({all:'all timeframes',same:'same timeframe only',other:'different timeframes only'})[mode]+'.';
    const lines=[header];
    const result=()=>({ok:true,text:lines.join('\n'),scope});
    if(op==='excluded'){
      lines.push(excluded.length?excluded.join('. ')+'.':'No timeframes lacked a usable zone or repeated level.',
        'One nearest remaining zone and one nearest repeated level per timeframe. A level needs at least two turns on its own timeframe.');
      return result();
    }
    if(!zones.length||!levels.length){
      lines.push('No comparable '+(!zones.length?side+' zones':level+' levels')+'.',excluded.join('. '));
      return result();
    }
    const items=zones.map(({f,z})=>{
      const candidates=levels.filter(l=>mode==='all'||(mode==='same')===(l.f===f)).map(({f:source,x})=>{
        const edge=x.price===z.low?'lower edge':x.price===z.high?'upper edge':'inside';
        return {source,x,edge,gap:Math.max(0,z.low-x.price,x.price-z.high)};
      });
      const hits=candidates.filter(c=>!c.gap);
      return {f,z,candidates,hits};
    });
    if(op==='focus'&&!items.some(row=>row.f===request.frame))return fail('No usable '+LABEL[request.frame]+' '+side+' zone in this reading. Ask “what was excluded?”.');
    if(op==='missLevels'){
      for(const {f,x} of levels){
        const checked=items.filter(item=>item.candidates.some(c=>c.source===f));
        if(checked.some(item=>item.hits.some(c=>c.source===f)))continue;
        lines.push(LABEL[f]+' '+level+' '+d.fmt(x.price)+(checked.length?' outside every checked zone.':' has no comparable zone in this filter.'));
      }
      if(lines.length===1)lines.push('Every eligible level matched at least one zone.');
      return result();
    }
    if(op==='rank')items.sort((a,b)=>b.hits.length-a.hits.length);
    for(const {f,z,candidates,hits} of items){
      if(op==='focus'&&request.frame!==f||op==='miss'&&hits.length)continue;
      const shown=hits.filter(c=>op==='inside'?c.edge==='inside':op==='edge'?c.edge!=='inside':true);
      if(!shown.length&&['inside','edge'].includes(op))continue;
      const title=LABEL[f]+' '+side+' '+d.fmt(z.low)+' to '+d.fmt(z.high);
      if(op==='rank'){
        lines.push(title+' — '+hits.length+' matching timeframe'+(hits.length===1?'':'s')+' of '+candidates.length+' checked.');
        continue;
      }
      if(!shown.length){
        if(!candidates.length){lines.push(title+' — no eligible levels in this filter.');continue;}
        const min=Math.min(...candidates.map(c=>c.gap));
        const nearest=candidates.filter(c=>sameGap(c.gap,min,d.price)).map(c=>LABEL[c.source]+' '+d.fmt(c.x.price)+' '+(c.x.price<z.low?'below':'above'));
        lines.push(title+' — no match. Nearest outside • '+nearest.join(', ')+', '+(d.fmt(min)===d.fmt(0)?'less than one displayed increment':d.fmt(min))+' from the edge.');
        continue;
      }
      lines.push(title+' — '+shown.map(({source,x,edge})=>LABEL[source]+' '+level+' '+d.fmt(x.price)+' ('+edge+', '+x.touches+' turns)').join(', ')+'.');
      if(op==='focus'){
        for(const {source,x} of shown)lines.push(LABEL[source]+' • above lower edge '+d.fmt(x.price-z.low)+', below upper edge '+d.fmt(z.high-x.price)+', distance from reference '+d.fmt(x.gap)+'.');
        lines.push('Zone return visits • '+(Number.isSafeInteger(z.visits)&&z.visits>=0?z.visits:'unknown')+'. These are separate from level turns.');
      }
    }
    if(lines.length===1)lines.push(op==='miss'?'Every listed zone has a matching level.':'No matching levels in this filter.');
    if(excluded.length)lines.push('Some evidence was unavailable. Ask “what was excluded?”.');
    lines.push('Counts are per timeframe. Overlapping candles can contribute to multiple counts. This is not independent confirmation.');
    return result();
  }
  function turn(text,env){
    if(typeof text!=='string'||!env?.chartState)return null;
    const q=text.trim().toLowerCase().replace(/\s+/g,' '),s=STATE.get(env),age=s&&env.now()-s.at,live=s&&!s.parked&&age>=0&&age<TTL,P=planner();
    const review=reviewTurn(q,env,s);
    if(review)return review;
    const levelMatch=live&&!s.missed&&!/[\r\n]/.test(text)&&zoneLevelQuestion(q,s.zoneLevels);
    if(levelMatch){
      const ticket=s.comparisonTicket={},d=s.data,prior=s.zoneLevels;
      return {run:async()=>{
        const elapsed=env.now()-s.at;
        if(STATE.get(env)!==s||pending.has(env)||s.comparisonTicket!==ticket||s.missed||s.parked||!(elapsed>=0&&elapsed<TTL)||
          !d.context||d.context!==chartKey(env))return {ok:false,text:'The chart or reading changed. Ask for a fresh comparison.'};
        const result=zoneLevelReview(d,levelMatch,prior);
        if(result.ok){
          s.zoneLevels=result.scope;s.zoneLens=null;s.overlap=null;s.directionScope=null;s.intervalChoice=null;
        }
        return {ok:result.ok,text:result.text};
      }};
    }
    if(s)s.zoneLevels=null;
    const direction=live&&!s.missed&&!s.zoneOnly&&!/[\r\n]/.test(text)&&directionQuestion(q,s);
    if(direction){
      const ticket=s.comparisonTicket={},d=s.data;
      return {run:async()=>{
        const elapsed=env.now()-s.at;
        if(STATE.get(env)!==s||pending.has(env)||s.comparisonTicket!==ticket||s.missed||s.parked||!Number.isFinite(elapsed)||elapsed<0||elapsed>=TTL||
          !d.context||d.context!==chartKey(env))return {ok:false,text:'The reading expired or the chart changed. Ask for a fresh reading.'};
        return directionReview(s,direction);
      }};
    }
    if(s)s.directionScope=null;
    const lens=live&&!s.missed&&s.zoneOnly&&zoneLensQuestion(q,s.zoneLens);
    if(lens){
      const ticket=s.comparisonTicket={},d=s.data,prior=s.zoneLens;
      s.intervalChoice=null;s.overlap=null;
      const valid=()=>STATE.get(env)===s&&s.comparisonTicket===ticket&&!s.missed&&!s.parked&&
        env.now()>=s.at&&env.now()-s.at<TTL&&d.context&&d.context===chartKey(env);
      return {run:async()=>{
        if(!valid())return {ok:false,text:'The chart or comparison changed. Compare the zones again.'};
        const result=zoneLens(d,s.sides,prior,lens);
        if(!result.ok)return result;
        const {focus,side}=result.lens;
        if(lens.preview)return previewZone('preview '+LABEL[focus].toLowerCase()+' '+side,env,s,P,valid).run();
        s.zoneLens=result.lens;
        return {ok:true,text:result.text};
      }};
    }
    if(s)s.zoneLens=null;
    const markup=live&&!s.missed&&s.overlap&&overlapMarkupQuestion(q);
    if(markup)return previewOverlap(env,s,P,markup);
    const overlap=live&&!s.missed&&overlapQuestion(q,s.overlap);
    if(overlap){
      const ticket=s.comparisonTicket={},prior=s.overlap,d=s.data;
      s.intervalChoice=null;s.split=null;s.splitTicket=null;s.setupFrame=null;s.ladder=null;s.checklist=null;
      return {run:async()=>{
        if(STATE.get(env)!==s||s.missed||s.parked||s.comparisonTicket!==ticket||env.now()<s.at||env.now()-s.at>=TTL||
          !d.context||d.context!==chartKey(env))return {ok:false,text:'The reading expired or the chart changed. Ask for a new reading.'};
        if(overlap.recheck)return recheckVisit(env,s,ticket,overlap);
        const {ok,text,position,visits}=overlap.visits?overlapVisits(d,prior,overlap.visits):overlap.change?overlapChanges(s.previous,d,overlap,prior):sharedZones(d,overlap.side,overlap.pick,prior?.change?null:prior);
        if(ok)s.overlap={side:overlap.side,position,change:overlap.change,visits,update:visits&&visits.frame===prior?.visits?.frame?prior.update:null};
        const hint=ok&&!overlap.visits&&!overlap.change&&!overlap.pick&&s.previous?'\nAsk “what changed in '+overlap.side+' overlaps?” to compare the saved readings.':'';
        return {ok,text:text+hint};
      }};
    }
    if(s)s.overlap=null;
    const priorCriteria=s?.checklist,priorFrame=s?.setupFrame;
    const criteria=live&&!s.missed&&checklistQuestion(q,s);
    const sync=live&&!s.missed&&!criteria&&sharedCloseQuestion(q,s);
    if(sync){
      const ticket=s.comparisonTicket={};
      return {run:async()=>{
        if(STATE.get(env)!==s||s.missed||s.parked||s.comparisonTicket!==ticket||env.now()<s.at||env.now()-s.at>=TTL||
           !s.data.context||s.data.context!==chartKey(env))return {ok:false,text:'That reading expired or the chart changed. Ask for a new reading.'};
        return sharedCloseReview(s,sync);
      }};
    }
    const split=live&&!s.missed&&!criteria&&splitQuestion(q,s);
    if(s)s.sharedClose=null;
    if(s&&!split)s.ladder=null;
    if(s)s.checklist=null;
    if(criteria){
      const ticket=s.comparisonTicket={},d=s.data;
      s.intervalChoice=null;s.split=null;s.splitTicket=null;s.setupFrame=null;
      return {run:async()=>{
        if(STATE.get(env)!==s||s.parked||s.missed||s.comparisonTicket!==ticket||env.now()<s.at||env.now()-s.at>=TTL||
          !d.context||d.context!==chartKey(env))return {ok:false,text:'The reading expired or the chart changed. Ask for a new reading.'};
        if(criteria.coverage){
          const {frame,...result}=setupCoverage(d,criteria,s.previous);
          s.checklist=result.ok?{...criteria,frame}:priorCriteria;
          s.setupFrame=result.ok?frame:priorFrame;
          return result;
        }
        const result=criteria.shift?setupChecklistChanges(s.previous,d,criteria.frame,criteria.shift):setupChecklist(d,criteria.frame,criteria.mode,criteria.limit);
        if(!result.ok&&criteria.limit!=null){s.checklist=priorCriteria;s.setupFrame=priorFrame;}
        if(result.ok){s.checklist=criteria;s.setupFrame=criteria.frame;}
        return result;
      }};
    }
    const refresh=freshReview(q,env,s);
    if(refresh)return refresh;
    if(s?.parked){
      s.comparisonTicket=null;
      if(!reviewTime(env,s)&&!parkedMismatch(env,s))STATE.delete(env);
    }
    const compound=compoundQuestion(text,live&&!s.missed?s.data:null);
    if(compound?.unclear)return {run:async()=>({ok:false,text:UNCLEAR})};
    if(compound){
      release(env);P.release(env);
      return answer(env,compound.ask,compound,live?s.data:null);
    }
    if(live){
      const choice=s.intervalChoice,ticket=s.comparisonTicket={};
      s.intervalChoice=null;
      const setup=!s.missed&&setupReview(q),priorSetup=s.setupFrame;
      s.setupFrame=null;
      if(setup){
        const d=s.data;
        s.split=null;s.splitTicket=null;
        return {run:async()=>{
          if(STATE.get(env)!==s||s.missed||s.comparisonTicket!==ticket||env.now()<s.at||env.now()-s.at>=TTL||
             !d.context||d.context!==chartKey(env))return {ok:false,text:'The reading expired or the chart changed. Ask for a new reading.'};
          const frame=setup.frame||(setup.relative?priorSetup:null);
          const answer=explainSetup(d,frame);
          if(answer.ok)s.setupFrame=frame;
          return answer;
        }};
      }
      const coverage=/^(?:which (?:time ?frames|feeds) (?:are|were) (?:missing|delayed|available|unavailable)|why (?:are|were) (?:some |the )?time ?frames missing|show (?:the )?feed status)[?.!]*$/.test(q);
      const retry=/^(?:retry|recheck|refresh) (?:the )?(?:missing|delayed|unavailable) (?:time ?frames|feeds)[?.!]*$/.test(q);
      if(!s.missed&&(coverage||retry)){
        const d=s.data,valid=()=>s.comparisonTicket===ticket&&env.now()>=s.at&&env.now()-s.at<TTL&&d.context===chartKey(env);
        return {run:async()=>{
          if(STATE.get(env)!==s||!valid())return {ok:false,text:'The reading expired or the chart changed. Ask for a new reading.'};
          const affected=d.reads.filter(x=>x.r.short!=null||x.r.delayed);
          if(!affected.length)return {ok:true,text:'All requested timeframes were available without flagged delays in the last '+d.market.toUpperCase()+' reading.'};
          if(!retry)return {ok:true,text:['Last '+d.market.toUpperCase()+' reading at '+stamp(d.ref)+' UTC.',
            ...d.reads.map(({f,r})=>r.short!=null?block(f,r,null,d.ref):
              '• '+LABEL[f]+(r.delayed?' delayed':' available')+', last close at '+stamp(r.asOf+SEC[f],d.ref)+' UTC.'),
            'Say “retry missing feeds” to refresh the whole comparison using the same timeframes.'].join('\n')};
          // Recheck all frames against one reference instead of mixing snapshots.
          release(env);P.release(env);
          return answer(env,{markets:[d.market],frames:d.reads.map(x=>x.f),draw:false,order:false},
            {...(s.readFocus?.show==='compound'?s.readFocus:{}),market:d.market,context:d.context,correction:valid,coverageBefore:d},d).run();
        }};
      }
      if(split)return explainSplit(env,s,split);
      s.split=null;s.splitTicket=null;
      const recorded=!s.missed&&recordedChange(q,s);
      if(recorded)return {run:async()=>{
        if(STATE.get(env)!==s||s.missed||s.comparisonTicket!==ticket||env.now()<s.at||env.now()-s.at>=TTL||
           !s.data.context||s.data.context!==chartKey(env))
          return {ok:false,text:'The comparison expired or the chart changed. Ask for a new reading.'};
        if(!s.previous)return {ok:false,text:'I only have one reading. Say “what changed?” to compare it with a fresh check.'};
        if(recorded.missingFrame)return {ok:false,text:'Use distinct timeframes from this comparison — '+s.data.reads.map(x=>LABEL[x.f]).join(', ')+'. Nothing refreshed.'};
        s.deltaFocus=recorded;
        return {ok:true,text:'From the same comparison ending '+stamp(s.data.ref)+' UTC.\n'+changesSince(s.previous,s.data,recorded)};
      }};
      const direction=!s.missed&&(directionChangeQuestion(q,s)||closeQuestion(q,s));
      if(direction){
        const d=s.data,valid=()=>s.comparisonTicket===ticket&&!s.missed&&env.now()>=s.at&&env.now()-s.at<TTL&&d.context&&d.context===chartKey(env);
        if(!s.previous&&direction.topic==='continuity'&&q.includes('reference'))return {run:async()=>{
          if(STATE.get(env)!==s||!valid())return {ok:false,text:'The reading changed. Ask for a new reading.'};
          return {ok:true,text:'Recorded reference close for '+d.market.toUpperCase()+' — '+LABEL[d.reference.frame]+' '+d.fmt(d.price)+' at '+stamp(d.reference.time,d.ref)+' UTC.'+
            (d.reference.delayed?' This close was delayed.':'')+' The most recent closed candle supplies the reference. The shortest interval wins a tie.'};
        }};
        if(s.previous||!valid()||direction.frames.some(f=>!d.reads.some(x=>x.f===f))){
          return {run:async()=>{
            if(STATE.get(env)!==s||!valid())return {ok:false,text:'The comparison expired or the chart changed. Ask for a new reading.'};
            if(direction.frames.some(f=>!d.reads.some(x=>x.f===f)))return {ok:false,text:'That timeframe wasn’t in the last comparison. Include it in a new reading first.'};
            return {ok:true,text:'From the same comparison ending '+stamp(d.ref)+' UTC.\n'+changesSince(s.previous,d,direction)};
          }};
        }
        release(env);P.release(env);
        return answer(env,{markets:[d.market],frames:d.reads.map(x=>x.f),draw:false,order:false},
          {market:d.market,before:d,changes:direction,correction:valid});
      }
      const revised=!s.missed&&reviseReading(q,s,env,choice);
      if(revised)return revised;
      if(!s.missed){
        if(s.levelSides){
          const pick=previewLevel(q,env,s,P);
          if(pick)return pick;
        }
        const levels=levelQuestion(text,s.data,s.levelSides);
        if(levels?.ambiguousSide)return {run:async()=>({ok:false,text:'Which side do you mean, support or resistance?'})};
        if(levels?.unclear)return {run:async()=>({ok:false,text:UNCLEAR})};
        if(levels){
          release(env);P.release(env);
          return answer(env,levels.ask,levels,s.data);
        }
        if(s.levelSides&&DRAW.test(q))return {run:async()=>({ok:false,text:'Please name the side and timeframe to preview, for example “mark H4 support”. No drawings changed.'})};
      }
      if(s.zoneOnly&&!s.missed){
        const selected=previewZone(q,env,s,P);
        if(selected)return selected;
      }
      if(s.zoneOnly&&!s.missed&&DRAW.test(q))return {run:async()=>({ok:false,text:'Name the zone and timeframe to preview, for example “mark H4 demand”. No drawings changed.'})};
      const d=s.data,f=DRAW.test(q)?(s.missed?null:{ask:{markets:[d.market],frames:d.reads.map(x=>x.f),draw:true,order:false},market:d.market,show:'draw'}):follow(text,d);
      // after a message I did not know, a bare "why" could be about anything
      if(f?.missingFrame&&!s.missed)return {run:async()=>({ok:false,text:'That timeframe wasn’t in the last reading. Include it in a new reading before comparing changes.'})};
      if(f?.unclear)return {run:async()=>({ok:false,text:UNCLEAR})};
      if(f?.changed&&s.missed){release(env);return null;}
      if(f&&!(s.missed&&f.bare)){release(env);P.release(env);return answer(env,f.ask,{...f,before:f.changed?d:null,zoneSides:f.changed&&s.zoneOnly?s.sides:null,levelSides:f.changed?s.levelSides:null},d);}
    }
    const ask=intent(text);
    if(!ask){
      // one message I do not know keeps the reading for a follow-up; a second one, or a new chart request, ends it
      if(s&&!s.parked){if(s.missed||P.parse(text))release(env);else s.missed=true;}
      return null;
    }
    if(ask.unclear)return {run:async()=>({ok:false,text:UNCLEAR})};
    release(env);P.release(env);
    return answer(env,ask,null,live?s.data:null);
  }
  const head=d=>d.market.toUpperCase()+', read again now ('+stamp(d.ref)+' UTC, closed candles only)';
  const UNCLEAR='Which timeframes do you mean? Name the ones to read, for example “analyse gold daily and h4”. Nothing was read.';
  const wrong=d=>d.reads.filter(x=>x.r.short==null).map(x=>'• '+LABEL[x.f]+': '+(x.r.way?'a close '+(x.r.way>0?'below ':'above ')+d.fmt(x.r.prot)+(x.r.crossed?' (price is already beyond it)':''):'it has no direction to invalidate')+'.').join('\n')+'\nOnly a candle close of that timeframe counts, not a wick.';
  function zoneReport(d,sides){
    const {price,reads,fmt}=d;
    if(!Number.isFinite(price))return 'No reliable closing price is available to compare zones.';
    const lines=['Reference close '+fmt(price)+'. Distances are to the nearest edge in price units.'];
    const available=reads.filter(x=>x.r.short==null&&!x.r.delayed);
    for(const {f,r} of reads)if(!available.some(x=>x.f===f))
      lines.push(LABEL[f]+' excluded — '+(r.short!=null?'insufficient history.':'delayed candles.'));
    for(const side of sides){
      const ranked=[];
      for(const {f,r} of available){
        const z=r.relevant?.[side],name=LABEL[f]+' '+side;
        if(r.zones[side]?.through)lines.push(name+' — the reference close passed the earlier zone. Its timeframe has not confirmed a break.');
        if(!z){lines.push(name+' — no remaining zone in the candles checked.');continue;}
        const gap=Math.max(price-z.high,z.low-price,0);
        ranked.push({f,z,gap});
      }
      ranked.sort((a,b)=>a.gap-b.gap);
      for(const {f,z,gap} of ranked){
        const label=sameGap(gap,ranked[0].gap,price)?'Nearest '+side:side;
        const distance=gap===0?'inside':fmt(gap)===fmt(0)?'less than one displayed price increment away':fmt(gap)+' away';
        lines.push(label+' on '+LABEL[f]+' — '+fmt(z.low)+' to '+fmt(z.high)+', '+distance+
          '. '+(z.visits?z.visits+' return visit'+(z.visits===1?'':'s'):'No return visit recorded')+'.');
      }
      if(ranked.length>1){
        const pairs=[];
        for(let i=0;i<ranked.length;i++)for(const b of ranked.slice(i+1)){
          const a=ranked[i],lo=Math.max(a.z.low,b.z.low),hi=Math.min(a.z.high,b.z.high);
          if(lo<=hi)pairs.push(LABEL[a.f]+' and '+LABEL[b.f]+(lo===hi?' touch at '+fmt(lo):' share '+fmt(lo)+' to '+fmt(hi)));
        }
        lines.push(pairs.length?pairs.join('. ')+'.':'The listed '+side+' zones are separate.');
      }
    }
    return lines.join('\n');
  }
  function levelReport(d,sides,mode='distance'){
    const {fmt,price,reads,reference}=d;
    if(!Number.isFinite(price)||reference?.delayed)return 'The reference close is missing or delayed. I can’t rank current levels.';
    const lines=['Reference close '+fmt(price)+(reference?' from '+LABEL[reference.frame]+' at '+stamp(reference.time,d.ref)+' UTC':'')+'. Distances are in price units.'];
    const fresh=reads.filter(({f,r})=>{
      if(r.short==null&&!r.delayed)return true;
      lines.push(LABEL[f]+' excluded — '+(r.short!=null?'insufficient history.':'delayed candles.'));
      return false;
    });
    for(const side of sides){
      const ranked=[];
      for(const {f,r} of fresh){
        const x=eligibleLevel(r,side,price),name=LABEL[f]+' '+side;
        if(!x){
          lines.push(name+' — no repeated level found on this side.');continue;
        }
        ranked.push({name,price:x.price,touches:x.touches,gap:Math.abs(x.price-price)});
      }
      if(!ranked.length){lines.push('No usable '+side+' level to rank.');continue;}
      ranked.sort((a,b)=>(mode==='touches'?b.touches-a.touches:0)||a.gap-b.gap);
      const top=ranked[0];
      for(const item of ranked){
        const best=mode==='touches'?item.touches===top.touches:sameGap(item.gap,top.gap,price);
        const tag=best?(mode==='touches'?'Most touches — ':'Nearest — '):'';
        const distance=item.gap===0?'at the reference close':fmt(item.gap)===fmt(0)?'less than one displayed increment away':fmt(item.gap)+' away';
        lines.push(tag+item.name+' at '+fmt(item.price)+', '+distance+', '+item.touches+' touches.');
      }
    }
    lines.push('Each timeframe contributes its nearest repeated level per side. Touch counts refer to that timeframe alone.');
    return lines.join('\n');
  }
  // the part of a reading a follow-up asked for
  function part(d,f){
    const c=d.combined;
    if(f.show==='compound'){
      const usable=d.reads.filter(x=>x.r.short==null&&!x.r.delayed);
      const lines=d.reads.filter(x=>!usable.includes(x)).map(x=>LABEL[x.f]+' excluded — '+(x.r.short!=null?'insufficient history.':'delayed candles.'));
      if(!usable.length||d.reference.delayed)return [...lines,'I need a fresh reference close and usable history to compare these.'].join('\n');
      const current={...d,reads:usable,combined:usable.length===d.reads.length?c:combine(usable)};
      for(const topic of f.topics){
        if(topic.show==='zones')lines.push(zoneReport(current,topic.sides));
        else if(topic.show==='levels')lines.push(levelReport(current,topic.sides));
        else if(topic.show==='agree'&&usable.length<2)lines.push('Agreement unavailable until at least two timeframes are current.');
        else if(topic.show==='setup'&&(usable.length<2||usable.length!==d.reads.length))lines.push('Setup unavailable until at least two timeframes and all requested intervals are current.');
        else lines.push(({agree:'Agreement\n',wrong:'Invalidation\n'}[topic.show]||'')+part(current,topic));
      }
      return lines.join('\n\n');
    }
    if(f.show==='levels')return levelReport(d,f.sides,f.mode)+'\nFor one line, say “mark the nearest '+f.sides[0]+'” or name a timeframe.';
    if(f.show==='zones')return zoneReport(d,f.sides)+'\nTo preview one box, say “mark the nearest '+f.sides[0]+' zone” or name a timeframe. For shared prices, ask “show '+f.sides[0]+' overlaps”.';
    if(f.show==='wrong')return wrong(d);
    if(f.show==='agree')return agreement(c,d.fmt);
    if(f.show==='watch')return wrong(d)+'\n\nSetup:\n'+setupText(c,d.fmt,d.ref);
    if(f.show==='setup'){const only=a=>a.filter(x=>x.side===f.side);
      return (f.side?'Only the '+(f.side==='demand'?'long':'short')+' side. ':'')+'Setup:\n'+setupText(f.side?{...c,setups:only(c.setups),near:only(c.near)}:c,d.fmt,d.ref);}
    const x=d.reads.find(x=>x.f===f.frame);return block(x.f,x.r,d.fmt,d.ref);
  }
  // A pair that loses evidence is unresolved, never counted as aligned.
  // Compare each pair independently so ties don't assign a "wrong" chart.
  function comparisonPriorities(before,d,scope){
    const selected=f=>!scope.frames||scope.frames.includes(f);
    const entries=d.reads.map(({f,r,closed})=>{
      const earlier=before.reads.find(x=>x.f===f),was=earlier?.r;
      let issue;
      if(r.short!=null)issue='insufficient history now';
      else if(!was||was.short!=null)issue='no usable earlier reading';
      else if(r.delayed||was.delayed)issue=r.delayed?'latest candles delayed':'earlier candles delayed';
      else if(![r.asOf,was.asOf].every(Number.isFinite)||r.asOf<was.asOf)issue='missing or reversed candle times';
      else if(!was.way||!r.way)issue=!r.way?'no confirmed direction now':'no earlier confirmed direction';
      else if(earlier.last&&closed){
        const anchor=closed.find(b=>b.time===earlier.last.time);
        if(!anchor)issue='previous closing candle missing';
        else if(['open','high','low','close'].some(k=>anchor[k]!==earlier.last[k]))issue='previous closing candle revised';
      }
      return {f,r,was,issue};
    });
    const lines=[],reasons=[],pairs={new:[],persistent:[],resolved:[]};
    const include=new Set();
    for(let i=0;i<entries.length;i++){
      const a=entries[i];
      if(a.issue){if(selected(a.f))reasons.push(LABEL[a.f]+' — '+a.issue);continue;}
      for(const b of entries.slice(i+1)){
        if(b.issue||!selected(a.f)&&!selected(b.f))continue;
        const old=a.was.way!==b.was.way,now=a.r.way!==b.r.way;
        const kind=now?(old?'persistent':'new'):old?'resolved':null;
        if(!kind||!['review','one',kind].includes(scope.mode)&&!(scope.mode==='open'&&now))continue;
        pairs[kind].push(LABEL[a.f]+' / '+LABEL[b.f]);
        include.add(a.f);include.add(b.f);
      }
    }
    if(reasons.length)lines.push('Excluded from direction comparisons — '+reasons.join(', ')+'.');
    if(scope.mode==='excluded')return lines.join('\n')||'No intervals were excluded from the direction comparison.';
    for(const [kind,title] of [['new','New conflict'],['persistent','Still opposed'],['resolved','Back in agreement']]){
      if(pairs[kind].length)lines.push(title+' — '+pairs[kind].join(', ')+'.');
    }
    const usable=entries.filter(x=>!x.issue);
    if(!include.size){
      if(usable.length<2)lines.push('Fewer than two comparable directions. Agreement is unknown.');
      else if(scope.mode!=='one'||!reasons.length)lines.push('No matching conflicts among the comparable intervals.');
    }
    for(const {f,r,was} of usable){
      const changed=was.way!==r.way,watch=r.crossed||changed;
      if(!include.has(f)&&!(selected(f)&&(scope.mode==='one'||scope.mode==='review'&&watch)))continue;
      const facts=[changed?way(was.way)+' → '+way(r.way):'still '+way(r.way)];
      if(Number.isFinite(r.brokeAt)&&r.brokeAt<=r.asOf&&Number.isFinite(r.broke))
        facts.push('close '+(r.way>0?'above ':'below ')+d.fmt(r.broke)+' on the candle opened '+stamp(r.brokeAt,d.ref)+' UTC');
      if(Number.isFinite(r.prot))facts.push('protected level '+d.fmt(r.prot)+(r.crossed?' crossed by the shared reference close, not proof of a direction change':''));
      lines.push(LABEL[f]+' — '+facts.join(', ')+'.');
    }
    if(scope.mode==='review'){
      const names=usable.filter(x=>selected(x.f)&&(x.r.crossed||x.r.way!==x.was.way)).map(x=>LABEL[x.f]);
      const first=reasons.length?'check excluded intervals before relying on agreement':usable.length<2?'another comparable direction is needed':names.length?'check changed directions or challenged levels on '+names.join(', '):
        pairs.new.length?'check newly conflicting pairs':pairs.persistent.length?'review the remaining split':'no unresolved direction conflict was found';
      lines.unshift('Review order — '+first+'.');
    }
    return lines.join('\n');
  }
  function changesSince(before,d,scope={}){
    const topic=scope.topic||'all',all=topic==='all',fmt=d.fmt;
    if(before.market!==d.market||before.panel!==d.panel||before.replay!==d.replay||d.ref<before.ref)
      return 'The market, panel or replay context changed. This reading starts a new comparison.';
    if(topic==='priority')return comparisonPriorities(before,d,scope);
    const lines=[],moved=[],excluded=[];
    const compound=topic==='compound',topics=compound?scope.topics||[]:[],requested=key=>topics.some(x=>x.show===key);
    const sides=new Set(topics.flatMap(x=>x.sides||[]));
    const selectedTopics=[...sides,...(requested('wrong')?['invalidation']:[])];
    const agreementRows=[];
    let compared=0;
    for(const {f,r,closed} of d.reads){
      if(scope.frames&&!scope.frames.includes(f))continue;
      const earlier=before.reads.find(x=>x.f===f),was=earlier?.r,label=LABEL[f];
      const skip=reason=>excluded.push(label+' — '+reason);
      if(!was||was.short!=null){skip('no usable earlier reading');continue;}
      if(r.short!=null){skip('insufficient history now');continue;}
      if(r.delayed||was.delayed){skip(r.delayed?'latest candles delayed':'earlier candles delayed');continue;}
      if(r.asOf<was.asOf){skip('candle history moved backwards');continue;}
      if(topic==='continuity'){
        const anchor=earlier.last||earlier.closed?.at(-1),last=closed?.at(-1);
        const prices=['open','high','low','close'];
        const usable=b=>b&&Number.isFinite(b.time)&&prices.every(k=>Number.isFinite(b[k]))&&
          b.low<=Math.min(b.open,b.close)&&b.high>=Math.max(b.open,b.close);
        if(!usable(anchor)||!usable(last)||anchor.time!==was.asOf||last.time!==r.asOf){skip('closed candle details unavailable');continue;}
        const from=closed.findIndex(b=>b.time===anchor.time);
        if(from<0){skip('previous last candle is outside the visible history or missing. No reliable count');continue;}
        const window=closed.slice(from);
        if(window.some((b,i)=>!usable(b)||i&&b.time<=window[i-1].time)){
          skip('invalid, duplicate or out-of-order candles. No reliable count');continue;
        }
        const altered=prices.filter(k=>window[0][k]!==anchor[k]);
        const jumps=window.filter((b,i)=>i&&b.time-window[i-1].time!==SEC[f]);
        const n=window.length-1;
        const notes=[n?n+' new closed candle'+(n===1?'':'s')+' visible':'no newer candle closed'];
        if(altered.length)notes.push('previous last candle revised — '+altered.map(k=>k+' '+fmt(anchor[k])+' → '+fmt(window[0][k])).join(', '));
        if(jumps.length)notes.push(jumps.length+' irregular interval'+(jumps.length===1?'':'s')+', first before '+stamp(jumps[0].time,d.ref)+' UTC. A session break or missing bars could explain the spacing');
        if(!altered.length&&!jumps.length){
          compared++;
          if(n)notes.push('close '+fmt(anchor.close)+' → '+fmt(last.close));
          else if(before.price!==d.price)notes.push('the shared reference close moved while this candle stayed the same');
        }
        notes.push('latest close at '+stamp(last.time+SEC[f],d.ref)+' UTC');
        lines.push(label+' — '+notes.join('. ')+'.');
        continue;
      }
      if(topic==='direction'){
        if(![r.asOf,was.asOf].every(Number.isFinite)){skip('missing candle times');continue;}
        compared++;
        const changed=r.way!==was.way,flip=r.way*was.way<0;
        const match=scope.mode==='steady'?!changed:scope.mode==='flip'?flip:
          scope.mode==='up'?changed&&r.way>0:scope.mode==='down'?changed&&r.way<0:changed;
        if(!match&&!scope.named)continue;
        const movement=changed?way(was.way)+' → '+way(r.way):'unchanged ('+way(r.way)+')';
        const evidence=[];
        if(r.asOf===was.asOf)evidence.push('same last candle time');
        if(!r.way)evidence.push('no confirmed direction in the latest window');
        else if(Number.isFinite(r.brokeAt)&&Number.isFinite(r.broke)&&r.brokeAt<=r.asOf){
          const recent=r.brokeAt>was.asOf;
          evidence.push((recent?'new break':'existing break')+' on a close '+(r.way>0?'above ':'below ')+fmt(r.broke)+' on the '+stamp(r.brokeAt,d.ref)+' UTC candle');
          if(changed&&!recent)evidence.push('no later break established the change, check for revised candle history');
        }else evidence.push('break evidence unavailable');
        if(r.way&&r.crossed)evidence.push('reference price challenged invalidation, awaiting '+an(label)+' close');
        lines.push(label+' — '+(scope.named?(match?'yes, ':'no, '):'')+movement+'. '+evidence.join('. ')+'.');
        continue;
      }
      compared++;
      const notes=[];
      if(r.way!==was.way)moved.push(label+' was '+way(was.way)+', now '+way(r.way));
      if(compound&&requested('agree'))agreementRows.push({f,was:was.way,now:r.way});
      if(all||topic==='structure'||topic==='invalidation'||requested('wrong')){
        if(was.prot!==r.prot&&(Number.isFinite(was.prot)||Number.isFinite(r.prot)))
          notes.push('invalidation '+(Number.isFinite(was.prot)?fmt(was.prot):'none')+' → '+(Number.isFinite(r.prot)?fmt(r.prot):'none'));
        if(was.way===r.way&&r.way&&!!was.crossed!==!!r.crossed)
          notes.push(r.crossed?'reference close beyond the level, awaiting timeframe confirmation':'reference close back inside the level');
        if(!compound&&topic!=='invalidation'&&r.brokeAt>was.brokeAt)notes.push('new structure break at '+stamp(r.brokeAt,d.ref)+' UTC');
      }
      for(const side of ['support','resistance']){
        if(!all&&topic!=='levels'&&topic!==side&&!sides.has(side))continue;
        const a=was.levels?.[side],b=r.levels?.[side];
        if(a?.price!==b?.price)notes.push('nearest '+side+' '+(a?fmt(a.price):'none')+' → '+(b?fmt(b.price):'none'));
        else if(a&&b&&b.touches>a.touches)notes.push(side+' at '+fmt(b.price)+' now has '+b.touches+' touches');
        else if(a&&b&&b.touches<a.touches)notes.push(side+' at '+fmt(b.price)+' has fewer visible touches ('+a.touches+' → '+b.touches+'). The history window may have shifted');
      }
      for(const side of ['supply','demand']){
        if(!all&&topic!=='zones'&&topic!==side&&!sides.has(side))continue;
        const a=was.relevant?.[side],b=r.relevant?.[side];
        const band=z=>z?fmt(z.low)+'–'+fmt(z.high):'none';
        if(a?.time!==b?.time||a?.low!==b?.low||a?.high!==b?.high)
          notes.push('nearest '+side+' '+band(a)+' → '+band(b)+(a&&b&&a.time!==b.time?' (different base candle)':''));
        else if(a){
          const inside=p=>p>=a.low&&p<=a.high;
          if(inside(before.price)!==inside(d.price))notes.push('reference close '+(inside(d.price)?'entered ':'left ')+side+' '+band(a));
          if(b.visits>a.visits)notes.push(side+' return visits '+a.visits+' → '+b.visits);
          else if(b.visits<a.visits)notes.push(side+' has fewer recorded return visits ('+a.visits+' → '+b.visits+'). Check for revised history');
        }
      }
      const newCloses=new Set(closed.filter(b=>b.time>was.asOf).map(b=>b.time)).size;
      const timing=newCloses?newCloses+' newer closed candle'+(newCloses===1?'':'s')+' visible':'same last candle time';
      const selected=compound?selectedTopics.join(', '):topic==='all'?'selected evidence':topic;
      lines.push(label+' ('+timing+')'+(selected?' — '+(notes.join(', ')||'no other change in '+selected):'')+'.');
    }
    if(topic==='continuity'){
      const reference=x=>x.reference&&Number.isFinite(x.reference.time)&&Number.isFinite(x.price)?
        LABEL[x.reference.frame]+' '+fmt(x.price)+' at '+stamp(x.reference.time,d.ref)+' UTC'+(x.reference.delayed?' (delayed)':''):'unavailable';
      return [d.market.toUpperCase()+' · recorded closed candles since '+stamp(before.ref,d.ref)+' UTC.',
        'Shared reference close — '+reference(before)+' → '+reference(d)+'.',
        ...lines,...excluded,compared+' timeframe'+(compared===1?'':'s')+' with an unchanged starting candle and regular spacing.'].join('\n');
    }
    if(topic==='direction'){
      const title=scope.named?'Direction check':({steady:'Unchanged direction',flip:'Direction reversals',up:'Turned bullish',down:'Turned bearish'})[scope.mode]||'Direction changes';
      const summary=compared?(lines.length?[]:['No matching readings among comparable timeframes.']):['No comparable timeframes.'];
      return [d.market.toUpperCase()+' since '+stamp(before.ref,d.ref)+' UTC — '+title+'.',...summary,...lines,...excluded].join('\n');
    }
    const summary=moved.join(', ')||(compared?'no direction changed on comparable frames':'no comparable frames');
    const reference=compared&&Number.isFinite(before.price)&&Number.isFinite(d.price)&&before.price!==d.price?
      ['Shared reference close '+fmt(before.price)+' → '+fmt(d.price)+'. A faster timeframe can change this before a slower candle closes.']:[];
    if(compound){
      const details=[];
      if(requested('agree')){
        const describe=key=>{
          const directions=new Set(agreementRows.map(x=>x[key]).filter(Boolean));
          const state=directions.size>1?'mixed':agreementRows.filter(x=>x[key]).length<2?'not established':'aligned';
          return state+' ('+agreementRows.map(x=>LABEL[x.f]+' '+way(x[key])).join(', ')+')';
        };
        const from=describe('was'),to=describe('now');
        details.push(agreementRows.length<2?'Agreement unavailable for fewer than two comparable intervals.':
          'Agreement — '+(from===to?'unchanged, '+to:from+' → '+to)+'.');
      }
      if(requested('setup')){
        const from=before.setupEvidence??setupEvidence(before),to=setupEvidence(d);
        if(compared!==d.reads.length||!from||!to)details.push('Setup comparison unavailable until every requested interval is comparable.');
        else details.push('Setup — '+(from===to?'unchanged, '+to:from+' → '+to)+'.');
      }
      return [d.market.toUpperCase()+' since '+stamp(before.ref,d.ref)+' UTC'+(selectedTopics.length?' · '+selectedTopics.join(', '):'')+'.',
        ...reference,...details,...lines,...excluded].join('\n');
    }
    return [d.market.toUpperCase()+' since '+stamp(before.ref,d.ref)+' UTC — '+summary+'.',...reference,...lines,...excluded].join('\n');
  }
  function answer(env,ask,f,previousReading=f?.before){
    const P=planner(),before=f?.before;
    pending.get(env)?.abort();
    const request=new AbortController();
    pending.set(env,request);
    const interrupted=()=>({ok:false,text:'That chart reading was interrupted. Ask again on the intended panel.'});
    return {run:async()=>{try{
      if(pending.get(env)!==request||(f?.show==='levels'||f?.show==='compound'&&f.context)&&(!f.context||chartKey(env)!==f.context)||['direction','continuity'].includes(f?.changes?.topic)&&!f.correction())return interrupted();
      const out=await read(env,ask,{previous:previousReading,signal:request.signal,active:()=>pending.get(env)===request,
        summary:!(f?.show||f?.frame||before&&(f.changes||f.zoneSides))});
      if(pending.get(env)!==request||f?.correction&&!f.correction())return interrupted();
      pending.delete(env);
      if(!out.ok)return f?.market?{ok:false,text:f.market.toUpperCase()+': '+out.text}:out;
      if(!out.data.context||out.data.context!==chartKey(env))return interrupted();
      const d=out.data,baseline=before||f?.coverageBefore;
      const previous=baseline&&baseline.market===d.market&&baseline.panel===d.panel&&baseline.replay===d.replay&&d.ref>=baseline.ref?
        savedEvidence(baseline):null;
      const readFocus=f?.show==='compound'?{show:f.show,topics:f.topics}:['wrong','agree','watch','setup'].includes(f?.show)?{show:f.show,side:f.side}:null;
      STATE.set(env,{data:d,at:env.now(),previous,scope:f?.changes,zoneOnly:f?.show==='zones'||!!f?.zoneSides,sides:f?.sides||f?.zoneSides,levelSides:f?.show==='levels'?f.sides:f?.levelSides,levelMode:f?.mode,readFocus,frameFocus:f?.frame});
      if(f?.show==='draw'){STATE.delete(env);return await P.propose(env,spec(d));}
      if(f?.show||f?.frame)return {ok:true,text:head(d)+':\n'+part(d,f)};
      let lead=(ask.order?'I don’t tell you to buy or sell. Here is what the candles show.\n\n':'')+(ask.monthly?'I don’t read monthly candles here; the highest one read is Weekly.\n\n':'');
      if(before){
        const summary=changesSince(before,d,f.changes);
        if(f.changes||f.zoneSides)return {ok:true,text:summary};
        lead+=summary+'\n\n';
      }
      if(!ask.draw)return {ok:true,text:lead+out.text};
      STATE.delete(env);const plan=await P.propose(env,spec(d));
      return {ok:plan.ok,text:lead+out.text.replace(/ Say “draw it”[^.]*\./,'')+'\n\n'+plan.text};
    }catch{return {ok:false,text:'That reading failed. Nothing was drawn or changed.'};}}};
  }
  function interrupt(env){
    const request=pending.get(env);
    if(!request)return false;
    pending.delete(env);
    request.abort();
    return true;
  }
  function leaveReview(env){
    const s=STATE.get(env);
    if(s?.resumed&&!s.parked)release(env);
  }
  const api={intent,frameRead,combine,setupChecklist,setupChecklistChanges,read:(env,ask)=>read(env,ask),solve,spec,turn,release,interrupt,pausedReview,pausedProgress,leaveReview,zoneReport,sharedZones,overlapChanges,levelReport,changesSince,confirmLevel,ownsIntervalReply,ownsReadingChange};
  api.overlapVisits=overlapVisits;
  api.zoneLens=zoneLens;
  api.zoneLevelReview=zoneLevelReview;
  api.zoneLevelQuestion=zoneLevelQuestion;
  api.zoneLensQuestion=zoneLensQuestion;
  api.overlapMarkup=overlapMarkup;
  api.overlapMarkupQuestion=overlapMarkupQuestion;
  api.rebindVisit=rebindVisit;
  api.overlapQuestion=overlapQuestion;
  root.AureumSaturnMtf=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
