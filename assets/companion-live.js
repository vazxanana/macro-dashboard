/* Live talk with the pet (25 Dec 2026, owner: "i want to have live conversation with him"). One tap opens the microphone and it stays open like a call:
   the page itself hears when a sentence starts and ends, the site's own host writes it down (api/ai-tools.js `hear`), the pet's usual ask() answers, and
   the device's own voice (or the neural pack, assets/companion-neural.js) says it aloud. Speak over it and it stops and listens.
   Sound leaves the device only as finished sentences, to the site's host, which keeps none; silence and noise are never sent. Nothing is recorded.
   The pure parts (hearer, spoken, echo, command, wav) are tested in tests/companion-live.test.mjs; scripts/audit/companion-live.cjs talks to it with a made-up microphone. */
(function(root){
'use strict';
const FRAME=20;   // ms in one frame of assets/companion-ear.js

// ---- when somebody speaks. push(loudness) -> 'start', 'end' or null; the room's own noise is learnt while nobody does ----
function playbackSummary(samples){
 const totals=[],scheduled=[],startup={device:[],studio:[],neural:[],fallback:[]};
 for(const sample of Array.isArray(samples)?samples:[]){
  const {engine,ready,startup:delay}=sample||{};
  if(!['device','studio','neural'].includes(engine)||!Number.isFinite(ready)||ready<0||
    !Number.isFinite(delay)||delay<0||!Number.isFinite(ready+delay))continue;
  if(engine==='neural'){
   scheduled.push(ready+delay);startup.neural.push(delay);
  }else{
   totals.push(ready+delay);
   startup[sample.fallback?'fallback':engine].push(delay);
  }
 }
 if(!totals.length&&!scheduled.length)return 'No player start timings recorded yet.';
 const medianTime=values=>{
  if(!values.length)return 'no samples';
  values.sort((a,b)=>a-b);
  const mid=Math.floor(values.length/2);
  const ms=Math.round(values.length%2?values[mid]:values[mid-1]/2+values[mid]/2);
  return ms+(ms===1?' millisecond':' milliseconds');
 };
 const lines=[];
 if(totals.length)lines.push('Median time from speech end to player start, '+medianTime(totals)+
  '. Median startup after the reply was ready, device, '+medianTime(startup.device)+
  ', studio, '+medianTime(startup.studio)+'.');
 if(startup.fallback.length)lines.push('Median fallback delay including the previous attempt, '+medianTime(startup.fallback)+'.');
 if(scheduled.length)lines.push('Median time to neural audio scheduling, '+medianTime(scheduled)+
  ' from speech end and '+medianTime(startup.neural)+' from reply readiness.');
 lines.push(scheduled.length?'Scheduling does not confirm audible sound.':'Player start does not confirm audible sound.');
 return lines.join(' ');
}
function adaptivePause(gaps,voicedMs){
 const short=voicedMs<=1200,recent=[];
 if(Array.isArray(gaps)){
  for(let i=gaps.length-1;i>=0&&recent.length<12;i--){
   const gap=gaps[i];
   if(Number.isFinite(gap)&&gap>=60&&gap<=1000)recent.push(gap);
  }
 }
 if(recent.length<3)return short?460:600;
 // The 80th percentile leaves room for natural breaks without letting one
 // unusually long pause dictate the end of every following request.
 recent.sort((a,b)=>a-b);
 const typical=recent[Math.ceil(recent.length*0.8)-1];
 return short?Math.min(800,Math.max(280,Math.ceil(typical+160))):
  Math.min(900,Math.max(420,Math.ceil(typical+240)));
}
function hearer(longPause=false,history=[]){
 let gaps=[],short=460,long=600,onset=0;
 let floor=.004,run=0,on=false,quiet=0,voiced=0,echo=0;
 let soft=false,softRun=0,dips=0,changes=0,previous=0,onsetPeak=0;
 let steady=0,baseline=0,priorQuiet=0,priorGaps=null;
 let fading=false,canFade=false,fadeRun=0,fadeChanges=0,fadeLast=0;
 function resetSoft(){soft=false;softRun=dips=changes=previous=steady=baseline=0;}
 return {
  // over = the pet is speaking: only a clear, lasting voice above what the microphone picks up of the pet itself counts
  push(rms,over=false){
   const line=over?Math.max(.03,floor*4,echo*1.8):Math.max(.011,floor*3);
   if(!on){
    // Require 8 variable voiced frames within 10. Dips don't count as speech or as amplitude changes.
    const quietRoom=!over&&floor<.003;
    if(quietRoom&&rms>Math.max(.005,floor*3)){
     if(softRun&&Math.abs(previous-rms)>.1*Math.max(previous,rms))changes++;
     previous=rms;softRun++;
     if(softRun===8&&changes<3)resetSoft();
    }else if(quietRoom&&softRun&&dips<2&&rms>=0)dips++;
    else resetSoft();
    if(rms>line){onsetPeak=run?Math.max(onsetPeak,rms):rms;run++;}
    else{
     run=Math.max(0,run-2);
     if(over)echo=Math.max(echo*.995,rms);
     else if(!softRun)floor+=(Math.min(rms,.05)-floor)*(rms<floor?.2:.02);
    }
    if(run>=(over?13:5)||softRun===8){
     if(longPause==='adaptive'){short=adaptivePause(history,0);long=adaptivePause(history,1201);gaps=[];}
     // A stressed syllable can cross the normal start threshold even in a quiet phrase.
     const quietStart=softRun===8&&run<5;
     onset=quietStart?softRun+dips:run;
     soft=quietStart||(!over&&floor<.002&&onsetPeak<.025);
     canFade=!soft&&!over&&floor<.002;
     fading=false;fadeRun=fadeChanges=fadeLast=0;
     on=true;voiced=quietStart?softRun:run;run=softRun=dips=changes=previous=steady=0;quiet=0;return 'start';}
    return null;
   }
   // Retain quieter endings after a clear word without boosting loud audio.
   if(canFade&&!fading){
    if(!over&&voiced>=10&&rms>Math.max(.005,floor*3)&&rms<=.009){
     if(fadeRun&&Math.abs(fadeLast-rms)>.1*Math.max(fadeLast,rms))fadeChanges++;
     fadeLast=rms;
     if(++fadeRun===8){
      if(fadeChanges>=3){fading=true;voiced+=7;quiet-=7;}
      fadeRun=fadeChanges=0;
     }
    }else fadeRun=fadeChanges=0;
   }
   // A low, steady fan becoming audible after speech must not hold the mic open.
   // Reclassify the preceding nine frames so the user's chosen pause still applies.
   const gentle=(soft||fading)&&!over;
   const threshold=Math.max(gentle ? .004 : .009,floor*2.2);
   if(gentle&&rms>threshold&&rms<=.009){
    if(!steady||Math.abs(rms-baseline)>.06*baseline){
     baseline=rms;steady=1;priorQuiet=quiet;
     priorGaps=longPause==='adaptive'&&quiet>=3?gaps.slice():null;
    }
    else steady++;
    if(steady===10){voiced-=9;quiet=priorQuiet+9;if(priorGaps)gaps=priorGaps;}
   }else steady=0;
   if(steady<10&&rms>threshold){
    if(longPause==='adaptive'&&quiet>=3){gaps.push(quiet*FRAME);if(gaps.length>12)gaps.shift();}
    voiced++;quiet=0;
   }else quiet++;
   // Allow a variable, quiet syllable straddling the endpoint to finish
   // the eight-frame check. Silence or a steady sound cannot extend it.
   if(fadeRun>=3&&fadeChanges>=2)return null;
   if(quiet*FRAME>=(longPause==='adaptive'?(voiced*FRAME<=1200?short:long):longPause==="quick"?(voiced*FRAME<=1200?300:480):longPause?1000:voiced*FRAME<=1200?460:600)){on=false;run=0;return 'end';}
   return null;
  },
  onset:()=>onset,gaps:()=>gaps.slice(),voiced:()=>voiced*FRAME,tail:()=>quiet,speaking:()=>on,floor:()=>floor,soft:()=>soft,
  newVoice(){echo=0;resetSoft();},rest(){on=false;run=0;quiet=0;resetSoft();}
 };
}

// ---- finished sentence -> a WAV file as text ----
function wav(frames,soft=false){
 const n=frames.reduce((s,f)=>s+f.length,0),b=new Uint8Array(44+n*2),v=new DataView(b.buffer),w=(o,t)=>{for(let i=0;i<t.length;i++)b[o+i]=t.charCodeAt(i);};
 w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVEfmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);
 let gain=1;
 if(soft){
  let peak=0;
  for(const f of frames)for(const x of f)peak=Math.max(peak,Math.abs(x));
  if(peak>=128&&peak<8192)gain=Math.min(4,8192/peak);
 }
 let o=44;for(const f of frames)for(const x of f){v.setInt16(o,Math.round(x*gain),true);o+=2;}
 let s='';for(let i=0;i<b.length;i+=8190)s+=btoa(String.fromCharCode.apply(null,b.subarray(i,i+8190)));   // 8190 divides by 3: the pieces join without padding
 return s;
}

// ---- what is written -> what is said: numbers, signs and short forms as a person reads them out ----
const PAIR={EUR:'euro',GBP:'pound',AUD:'aussie',NZD:'kiwi',USD:'dollar',JPY:'yen',CAD:'loonie',CHF:'swiss franc'};
function startupExplanation(policy,enabled,localOnly){
 const time=ms=>Math.round(ms)+(Math.round(ms)===1?' millisecond':' milliseconds');
 const lines=[enabled?'Adaptive startup is on for this call only.':'Adaptive startup is off for this call.'];
 if(localOnly)lines.push('Local voice takes priority for every sentence, including the first.');
 else if(enabled&&policy.mode==='device')lines.push('The first sentence of each reply starts with the device voice.');
 else if(enabled&&policy.mode==='shorter')lines.push('The first sentence waits up to '+time(policy.wait)+' for studio playback before trying the device voice.');
 else lines.push('The first sentence follows your usual playback settings.');
 const medians=[];
 for(const engine of ['studio','device']){
  const ms=policy[engine];
  if(Number.isFinite(ms)&&ms>=0)medians.push(engine+' '+time(ms));
 }
 lines.push(medians.length?'Median startup, '+medians.join(', ')+'.':'No startup medians available yet.');
 return lines.join(' ');
}
function playbackAdvice(samples,deviceAvailable){
 const groups={studio:[],device:[]};
 for(const sample of Array.isArray(samples)?samples:[]){
  if(sample?.fallback||(sample?.engine!=='device'&&sample?.engine!=='studio'))continue;
  if(Number.isFinite(sample.startup)&&sample.startup>=0)groups[sample.engine].push(sample.startup);
 }
 const median=values=>{
  values.sort((a,b)=>a-b);
  const mid=Math.floor(values.length/2);
  return values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
 };
 const a=groups.studio.length,b=groups.device.length;
 if(a<3)return 'I need at least three studio playback samples to assess startup time.';
 const studio=median(groups.studio),device=b?median(groups.device):null;
 const time=n=>Math.round(n)+(Math.round(n)===1?' millisecond':' milliseconds');
 const summary='Median studio startup, '+time(studio)+'. '+(b>=3?'Median device startup, '+time(device)+'. ':'');
 if(b>=3&&device-studio>=150)return summary+'Studio was faster. You can switch back to usual playback.';
 if(!deviceAvailable)return summary+'Local voice is unavailable on this device.';
 if(studio>=500&&(!b||studio-device>=150)){
  return summary+(b>=3?'Device playback was faster. ':'Local speed is still unconfirmed. ')+'You can say “use fast local voice”.';
 }
 if(b<3)return summary+'I need more device samples for a reliable comparison.';
 return summary+'No strong reason to change playback.';
}
function talkTimingSummary(samples){
 const valid=Array.isArray(samples)?samples.filter(s=>[s?.pause,s?.transcription,s?.reply].every(n=>Number.isFinite(n)&&n>=0)&&Number.isFinite(s.pause+s.transcription+s.reply)):[];
 if(!valid.length)return '';
 const median=measure=>{
  const sorted=valid.map(measure).sort((a,b)=>a-b);
  const middle=Math.floor(sorted.length/2);
  return sorted.length%2?sorted[middle]:sorted[middle-1]/2+sorted[middle]/2;
 };
 const time=ms=>Math.round(ms)+(Math.round(ms)===1?' millisecond':' milliseconds');
 const stages=[['pause detection',median(s=>s.pause)],['transcription',median(s=>s.transcription)],['reply preparation',median(s=>s.reply)]];
 const peak=Math.max(...stages.map(([,ms])=>ms));
 const slow=stages.filter(([,ms])=>ms===peak).map(([label])=>label);
 const total=median(s=>s.pause+s.transcription+s.reply);
 return 'Median time until the reply was ready, '+time(total)+'. Audio playback is excluded. '+
  'Stage medians, '+stages.map(([label,ms])=>label+' '+time(ms)).join(', ')+'. '+
  (slow.length===3?'All stages tied.':'Slowest '+(slow.length===1?'stage, ':'stages, ')+slow.join(' and ')+'.');
}
function routeLead(text){
 if(typeof text!=='string'||text.length>5000)return null;
 const header=/(?:^|\s)Route preview at ((?:0|[1-9]\d?)(?:\.\d+)?)% tolerance\. ([0-8]) (additions?) total\.(?=\s|$)/.exec(text);
 if(!header||header[1].length>20||Number(header[1])>25||(header[2]==='1')!==(header[3]==='addition'))return null;
 const command=/(?:^|\s)Say “approve route” within 30 seconds(?=[.!?]|\s|$)/.exec(text);
 if(!command||command.index<header.index+header[0].length)return null;
 const other=text.slice(0,header.index)+' '+text.slice(header.index+header[0].length,command.index)+' '+text.slice(command.index+command[0].length);
 if(/\b(?:route preview|approve route|within|deadline|expires?|expired|seconds?|minutes?)\b|\d\s*(?:s|secs?|mins?)\b/i.test(other))return null;
 return 'Review '+header[2]+' '+header[3]+' at '+header[1]+' percent tolerance on screen within 30 seconds.';
}
function spoken(value,retainSymbols=false){
 const t=String(value||'').slice(0,5000).replace(/```[\s\S]*?(?:```|$)/g,' The code is on the screen. ').replace(/\[([^\]]+)\]\([^)]+\)/g,'$1').replace(/https?:\/\/\S+/gi,'the link on the screen')
  .replace(/Say .preview the closest map. within/g,'Use the preview command on screen within')
  .replace(/Say .restore my chart view. to/g,'Use the command on screen to')
  .replace(/Say .show all my drawings. (to|before)/g,'Use the command on screen $1')
  .replace(/Say .restore removed drawing. within/g,'Use the restore command on screen within')
  .replace(/Say .mark that setup. for/g,'Use the command on screen for')
  .replace(/Say .retry drawing group.(?: or .preview remaining drawings. for [1-5] available)? within/g,'Use the recovery options on screen within')
  .replace(/Say .approve drawing. within/g,'Use the approval command on screen within')
  .replace(/Say .undo Saturn drawing. to/g,'Use the undo command on screen to')
  .replace(/Say .keep the (goal|duration) minimum. for/g,'Prioritize $1 coverage for')
  .replace(/Say .preview suggested chart goal. within 30 seconds or .skip suggested chart goal./g,'Use the commands on screen within 30 seconds to review or dismiss this idea')
  .replace(/Say .Compare suggested group. within/g,'Use the suggestion on screen within')
  .replace(/Say .prioritize top 3 charts. or .include charts 1 and 2./g,'Rank by goal count or choose by number')
  .replace(/, for example .up to 3 additions./g,', using the example on screen')
  .replace(/Say .resume due comparison. or .return from due comparison. within/g,'Continue or go back using the commands on screen within')
  .replace('Due comparison interrupted.','Survey interrupted.')
  .replace('Say "preview due group" and its number','Choose a group by number')
  .replace('Say "preview closest duration within" and your maximum percentage','Set your maximum percentage')
  .replace('Say "preview duration budget" and the addition limit','Pick a limit using the command on screen')
  .replace('Say "choose shared plan" and its number.','Select a plan by number.')
  .replace('Say "open the biggest study gap" or "open study gap" with a number.','Use the commands on screen.')
  .replace(/Say “retry goal visit” or “show alternative goal charts”/g,'You can try again or ask for other options')
  .replace(/Say “check failed goal visit”/g,'You can recheck the destination')
  .replace(/Say “confirm goal return”/g,'Confirm your return using the command on screen')
  .replace(/Say “return from goal chart” to go back/g,'You can go back using the command on screen')
  .replace(/Say “open my usual goal chart” to open it/g,'Use the command on screen to open it')
  .replace(/Say “forget goal preference here” to clear it/g,'Use the command on screen to clear it')
  .replace(/Say “approve (?:route|repairs|reversal)” within 30 seconds/g,'Use the approval command on screen within 30 seconds')
  .replace(/You can ask me to fit as many charts as possible\./g,'I can look for a smaller plan.')
  .replace(/Say “preview option” and its number\./g,'Choose an option by number using the command on screen.')
  .replace(/Say “preview learned route” followed by the number\./g,'Choose a route number using the command on screen.')
  .replace(/Say “use that scenario” to replace it/g,'You can select the alternative')
  .replace(/Say “use suggested intervals” to survey the charts\./g,'Confirm these choices to survey the charts.')
  .replace(/Say “preview usual spacing” to check it\./g,"I can check it if you like.")
  .replace(/Say “apply chart setup” within two minutes or “cancel chart setup”\./g,'You have two minutes to approve or cancel using the commands on screen.')
  .split('\n').map(l=>l.replace(/^\s*(?:[•*-]|\d+[.)])\s+/,'').trim()).filter(Boolean).map(l=>/[.!?:,;…]$/.test(l)?l.replace(/:$/,'.'):l+'.').join(' ')
  .replace(/[“”"*_#`]/g,'').replace(/\s*[·|]\s*/g,', ')
  .replace(/\b(\d{4})-(\d\d)-(\d\d)\b/g,(date,y,m,d)=>{
   const time=Date.parse(date+'T00:00:00Z');
   if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==date)return date;
   return 'January February March April May June July August September October November December'.split(' ')[Number(m)-1]+' '+Number(d)+', '+y;
  })
  .replace(/\b([A-Z]{3})([A-Z]{3})\b/g,(sym,a,b)=>!retainSymbols&&PAIR[a]&&PAIR[b]&&a!==b?PAIR[a]+' '+PAIR[b]:sym)
  .replace(/(EMA|SMA|WMA|HMA|ATR|RSI) ([1-9]\d{0,2}(?:\/[1-9]\d{0,2}){1,7})(?![\w/]|\.\d)/gi,(raw,type,periods,index,text)=>{
   if(index && /[\w./@]/.test(text[index-1]))return raw;
   const all=periods.split('/'),last=all.pop();
   return type+' '+all.join(', ')+' and '+last;
  })
  .replace(/(<=|>=|<|>|\u2264|\u2265)\s*(?=[+\u2212-]?\d)/g,(_,sign)=>' '+({'<':'less than','>':'greater than','<=':'at most','>=':'at least','\u2264':'at most','\u2265':'at least'})[sign]+' ')
  .replace(/([:=,;])(?=[+\u2212-]\d)/g,'$1 ')
  .replace(/\b(\d+(?:\.\d+)?)\s*(?:bps|bp)\b/gi,(_,n)=>n+(Number(n)===1?' basis point':' basis points'))
  .replace(/^.*$/,line=>root.AureumCompanionAvatar?.spokenFrames?.(line)??line)
  .replace(/\b(\d+[mhdw])\/(?=\d+[mhdw]\b)/g,'$1 and ')
  .replace(/\b(\d+)([HdwDW])\b/g,(_,n,u)=>n+' '+({h:'hour',d:'day',w:'week'})[u.toLowerCase()]+(n==='1'?'':'s'))
  .replace(/\bXAU\/?USD\b/gi,retainSymbols?'XAUUSD':'gold').replace(/\bXAG\/?USD\b/gi,retainSymbols?'XAGUSD':'silver').replace(/\b([A-Z]{3})\/([A-Z]{3})\b/g,(m,a,b)=>PAIR[a]&&PAIR[b]?(retainSymbols?a+b:PAIR[a]+' '+PAIR[b]):m)
  .replace(/\b(DXY|NAS100|NQ|SPX500|VWAP|ATR)\b/g,s=>retainSymbols?s:({DXY:'the dollar index',NAS100:root.AureumCompanionAvatar?.pronounceMarkets?'Nasdaq 100':'Nasdaq',NQ:root.AureumCompanionAvatar?.pronounceMarkets?'N Q':'Nasdaq',SPX500:'S and P 500',VWAP:'vee wap',ATR:root.AureumCompanionAvatar?.pronounceStudies?'average true range':'average range'})[s])
  .replace(/\b([01]?\d|2[0-3]):([0-5]\d) UTC\b/g,(_,h,m)=>{
   const hour=Number(h);
   if(m==='00'&&(hour===0||hour===12))return (hour?'noon':'midnight')+' UTC';
   return (hour%12||12)+(m==='00'?'':m[0]==='0'?' oh '+m[1]:' '+m)+(hour<12?' A M':' P M')+' UTC';
  }).replace(/\bUTC\b/g,'U T C')
  .replace(/\bM(\d+)\b/g,'$1 minute').replace(/\bH(\d+)\b/g,'$1 hour')
  .replace(/\b(\d+)-(minute|hour)\b/g,'$1 $2').replace(/\b(\d+) ?h ?(\d+) ?m(?:in)?\b/g,(m,h,x)=>h+(h==='1'?' hour ':' hours ')+x+' minutes').replace(/\b(\d+) ?m(?:in)?\b(?![\w/])/g,(m,x)=>x+(x==='1'?' minute':' minutes')).replace(/\b(\d+) ?h\b/g,(m,x)=>x+(x==='1'?' hour':' hours'))
  .replace(/(\d),(?=\d{3}\b)/g,'$1').replace(/(^|[\s(])[−-](?=[\d$])/g,'$1minus ').replace(/(^|[\s(])\+(?=[\d$])/g,'$1plus ').replace(/(\d)\.(\d*?)0+(?!\d)/g,(m,a,b)=>b?a+'.'+b:a)
  .replace(/(\d)\s*%/g,'$1 percent').replace(/\b(?:up|down) 0 percent\b/g,'unchanged').replace(/(\d)R\b/g,'$1 R').replace(/\s*\(([^)]*)\)/g,', $1').replace(/\s*[–—]\s*/g,', ').replace(/→/g,' to ').replace(/\s+([,.!?])/g,'$1').replace(/,\s*,/g,',').replace(/([,;])\./g,'.').replace(/\s+/g,' ').trim();
 return (t.match(/.+?(?:[.!?…]+(?=\s|$)|$)/g)||[]).map(x=>x.trim()).filter(x=>/[a-z0-9]/i.test(x));
}
function completionLead(text){
 if(typeof text!=='string'||text.length>3000)return null;
 const report=/^Verified ([2-4]) of \1 stops\. (.*?)Additions used, ([0-8]) of ([0-8])\. Remaining, ([0-8])\. Route complete( for the selection)?\.(.*)$/.exec(text.trim());
 if(!report||Number(report[3])+Number(report[5])!==Number(report[4]))return null;
 const [,count,details,used,,,selected,tail]=report;
 if(details){
  const receipts=details.match(/[^.,]+ (?:1m|5m|15m|30m|1h|4h|1d|1w), \d+ added and \d+ kept\. /g);
  if(receipts?.length!==Number(count)||receipts.join('')!==details||/\b(?:failed|error|partial|unverified|problem)\b/i.test(details))return null;
 }
 if(tail&&!(selected?
  /^ Charts and studies deferred\.(?: Say “restore full coverage” with a new addition limit\.)?$/:
  /^ Deferred studies, (?:EMA|SMA|WMA|HMA) \d+(?:, (?:EMA|SMA|WMA|HMA) \d+)*\.(?: Say “resume deferred studies” with a new addition limit\.)?$/).test(tail))return null;
 const caveat=selected?', with charts and studies deferred':tail?', with studies deferred':'';
 return 'Verified all '+count+' stops using '+used+' addition'+(used==='1'?'':'s')+caveat+'.';
}
// the first breath of an answer, and what is left for "go on"
function breath(list,max=300){
 let n=0,i=0;while(i<list.length&&i<4&&(i===0||n+list[i].length<=max)){n+=list[i].length;i++;}
 return {now:list.slice(0,i),rest:list.slice(i)};
}

// ---- did the microphone only hear the pet itself? most of its words are the ones just said ----
const words=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]+/g)||[];
function interruptionLead(text){
 if(typeof text!=='string'||text.length>360)return null;
 const parts=text.split('. ');
 const count=/^Verified (0|[1-9]\d?) of ([1-9]\d?) charts$/.exec(parts.shift());
 if(!count||Number(count[1])>=Number(count[2])||Number(count[2])>16)return null;
 if(!/^Could not verify [A-Z][A-Za-z0-9&/ ]{1,24} (?:1m|5m|15m|30m|1h|4h|1d|1w)$/.test(parts.shift()))return null;
 const skip=parts.pop();
 const affected=/^(?:Routine [1-4] is|Routines [1-4](?:, [1-4]){0,2} and [1-4] are) affected$/.test(parts[0]);
 if(affected)parts.shift();
 const ready=/^(?:Routine [1-4] is|Routines [1-4](?:, [1-4]){0,2} and [1-4] are) fully checked$/.test(parts[0]);
 if(ready)parts.shift();
 const pending=/^Still to check, (?:Routine [1-4]|Routines [1-4](?:, [1-4]){0,2} and [1-4])$/.test(parts[0]);
 if(pending)parts.shift();
 const canSkip=affected&&(ready||pending);
 if(parts.length||skip!==(canSkip?'You can retry this chart or skip the affected routines.':'You can retry this chart.'))return null;
 return 'Verified '+count[1]+' of '+count[2]+(count[2]==='1'?' chart':' charts')+', with '+(canSkip?'retry or skip':'retry')+' available.';
}
// Compare only complete, single-chart readbacks. Keep the actual transcript intact.
function chartReadback(value){
 if(typeof value!=='string'||value.length>120)return null;
 const line=value.trim().toLowerCase().replace(/[.!?]$/,'').replace(/\s+/g,' ');
 const match=/^show (?:the )?(gold|silver|oil|bitcoin|xa[ug]\/?usd|eur\/?usd|gbp\/?usd|euro dollar|pound dollar|nas100|nasdaq(?: 100| one hundred)?)(?: on)? (?:the )?(.+?)(?: chart)?$/.exec(line);
 if(!match)return null;
 const symbol=match[1].replace('/','');
 const market=({xauusd:'gold',xagusd:'silver','euro dollar':'eurusd','pound dollar':'gbpusd',
  nasdaq:'nas100','nasdaq 100':'nas100','nasdaq one hundred':'nas100'})[symbol]||symbol;
 const frame=match[2].replace(/^(one|four|five|fifteen|thirty)(?=[ -])/,n=>({one:1,four:4,five:5,fifteen:15,thirty:30})[n])
  .replace(/[ -](minute|hour)s?$/,(_,unit)=>unit[0]).replace(/^([mh])(\d+)$/,'$2$1');
 return /^(?:1m|5m|15m|30m|1h|4h)$/.test(frame)?market+' '+frame:null;
}
function echo(heard,said){
 const target=chartReadback(heard);
 if(target&&typeof said==='string'){
  const prior=said.slice(-900).split(/[.!?]\s+/).map(chartReadback).filter(Boolean);
  if(prior.length)return prior.includes(target);
 }
 const h=words(heard),o=words(said);if(h.length<3)return false;const s=new Set(o),two=new Set(o.map((w,i)=>w+' '+o[i+1]));
 return h.filter(w=>s.has(w)).length/h.length>=.75&&h.slice(1).filter((w,i)=>two.has(h[i]+' '+w)).length/(h.length-1)>=.5;   // and in his order: a long answer holds most small words
}
// ---- the words that steer the talk itself ----
function startupIntent(text){
 if(typeof text!=='string')return null;
 const q=text.trim().toLowerCase().replace(/\s+/g,' ').replace(/[.!?]$/,'');
 if(q==='adapt voice startup')return 'adaptStartup';
 if(q==='stop adapting voice startup')return 'fixedStartup';
 if(q==='explain voice startup')return 'explainStartup';
 return null;
}
function topicAlternatives(lines,topic){
 if(!Array.isArray(lines)||typeof topic!=='string'||!/^[a-z .,!?\t-]+$/i.test(topic))return [];
 const candidates={
  'resist ants':['resistance'],
  'sup port':['support'],
  'are ess eye':['RSI'],
  'e em ay':['EMA'],
  'moving average':['EMA','SMA']
 };
 const key=words(topic).join(' ');
 if(!Object.hasOwn(candidates,key))return [];
 return candidates[key].filter(term=>matchingSentences(lines,term).length>0).slice(0,3);
}
function spelledTopic(text){
 if(typeof text!=='string')return null;
 const match=/^(?:i[ \t]+spell[ \t]+it|it['’]s[ \t]+spelled|spelled)[ \t]+([a-z](?:(?:[ \t]+|[ \t]*-[ \t]*)[a-z]){1,19})$/i.exec(text.trim());
 return match?match[1].replace(/[ \t-]/g,'').toUpperCase():null;
}
function matchingSentences(lines,topic){
 if(!Array.isArray(lines)||typeof topic!=='string')return [];
 const normalize=value=>(value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/\d+\.\d+|[a-z0-9]+/g)||[]).join(' ').replace(/\b(?:e m a|r s i|m a c d|v w a p)\b/g,abbr=>abbr.replace(/ /g,''));
 const phrase=normalize(topic);
 if(!phrase)return [];
 const matches=[],needle=' '+phrase+' ';
 for(let i=0;i<lines.length;i++){
  if(typeof lines[i]!=='string')return [];
  if((' '+normalize(lines[i])+' ').includes(needle))matches.push(i);
 }
 return matches;
}
function topicChoice(text,options){
 if(typeof text!=='string'||text.length>100||!Array.isArray(options)||!options.length||options.length>3)return null;
 const normalize=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
 for(const label of options)if(typeof label!=='string'||!label.trim()||label.length>100)return null;
 const q=normalize(text).replace(/[.!?]$/,'');
 if(q==='no'||q==='neither')return -1;
 if(q==='yes')return options.length===1?0:null;
 const ordinal=/^(?:the )?(first|second|third|1st|2nd|3rd)(?: one)?$/.exec(q);
 const number=/^(?:number )?(one|two|three|[1-3])$/.exec(q);
 if(ordinal||number){
  const index=ordinal?['first','second','third','1st','2nd','3rd'].indexOf(ordinal[1])%3:
   ['one','two','three','1','2','3'].indexOf(number[1])%3;
  return index<options.length?index:null;
 }
 if(/^(?:the |number )?(?:\d+|fourth|four|fifth|five)(?: one)?$/.test(q)||!spokenTopic('what did you say about '+q))return null;
 const labels=options.map(normalize),index=labels.indexOf(q);
 return index>=0&&index===labels.lastIndexOf(q)?index:null;
}
const numerals='zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens='x x twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
function wholeWords(text){
 const pair=words=>{
  if(words.length===1&&numerals.includes(words[0]))return numerals.indexOf(words[0]);
  const t=tens.indexOf(words[0]),n=words.length===1?0:numerals.indexOf(words[1]);
  return t>=2&&words.length<=2&&n>=0&&n<=9&&(words.length===1||n>0)?10*t+n:null;
 };
 const group=words=>{
  if(words[1]!=='hundred')return pair(words);
  const h=numerals.indexOf(words[0]);
  if(h<1||h>9)return null;
  if(words.length===2)return h*100;
  const rest=pair(words.slice(words[2]==='and'?3:2));
  return rest?h*100+rest:null;
 };
 const words=text.replace(/\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)-(?=[a-z])/g,'$1 ').split(' ');
 const i=words.indexOf('thousand');
 if(i<0)return group(words);
 const high=group(words.slice(0,i));
 if(!high)return null;
 if(i===words.length-1)return high*1000;
 const low=group(words.slice(words[i+1]==='and'?i+2:i+1));
 return low?high*1000+low:null;
}
// Reuse the strict chart number grammar only for read-only period lookups.
function studyLookup(raw,inherit=''){
 const term=raw.toLowerCase().trim().replace(/\s+/g,' ');
 const found=/^([eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) (.+)$/.exec(term);
 if(!found&&!inherit)return null;
 const name=found?found[1].replace(/ /g,'').toUpperCase():inherit;
 const period=found?found[2]:term;
 const n=/^[1-9]\d{0,2}$/.test(period)?Number(period):wholeWords(period);
 return n>0&&n<=999?{name,topic:name+' '+n}:null;
}
function periodFragment(text){
 return text.length<=60&&text.toLowerCase().split(/[\s-]+/).every(word=>
  /^\d+(?:\.\d+)?$/.test(word)||numerals.includes(word)||tens.indexOf(word)>=2||
  ['and','hundred','thousand','point','minus','zero','oh'].includes(word));
}
function spokenTopic(text){
 if(typeof text!=='string'||text.length>160)return null;
 const q=text.trim().replace(/\s+/g,' ').replace(/[.!?]$/,'')
  .replace(/^(?:(?:hey|well|so|okay|ok|saturn|sorry|please)[, ]+)+/i,'')
  .replace(/(?:^|,? )(?:uh+|um+|er+m*|hmm+)(?=,? |$),?/gi,' ').trim().replace(/\s+/g,' ')
  .replace(/(?:,? please)$/i,'');
 const match=/^(?:(?:saturn|sorry|please|well|so|okay|ok),? )*(?:what did (?:you|ya) say about|(?:(?:can|could|would) (?:you(?: you)?|ya) (?:please )?)?repeat the part about) (.+)$/i.exec(q);
 if(!match)return null;
 const topic=match[1].replace(/^the(?: |$)/i,'');
 if(topic.length>60||topic.split(' ').length>8||!/^[a-z0-9]+(?:[ /.-][a-z0-9]+)*$/i.test(topic))return null;
 if(/^(?:support and resistance|stop[- ]loss|open price|close price)$/i.test(topic))return topic;
 if(studyLookup(topic))return topic;
 if(/\b(?:and|or|then|also|but|now|please|approve|apply|cancel|undo|open|close|show|draw|mark|add|remove|delete|switch|set|save|forget|buy|sell|execute|run|send|start|stop|repeat|preview|change|place|do|go)\b/i.test(topic))return null;
 return topic;
}
function correctedTopic(text){
 if(typeof text!=='string'||text.length>100)return null;
 const q=text.trim().replace(/\s+/g,' ');
 const match=/^(?:(?:no|nope|sorry|actually|um+|uh+),? ){0,3}i (?:meant|mean) (.+)$/i.exec(q);
 if(!match)return null;
 const topic=spokenTopic('what did you say about '+match[1]);
 if(!topic||!/[a-z]/i.test(topic)||/\b(?:not|no|never|neither|nor|without|instead|except|dont|cannot)\b/i.test(topic))return null;
 if(/\b(?:password|passcode|pin|secret|token|credentials|login|transfer|withdraw|deposit|payment|pay|trade|order|confirm|authorize|share|reset|clear|enable|disable|remember)\b/i.test(topic))return null;
 const numberWord=/^(?:\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|point)$/i;
 if(topic.split(/[ ./-]/).every(word=>numberWord.test(word)))return null;
 return topic;
}
const studyNames=Object.freeze({
 EMA:'exponential moving average',SMA:'simple moving average',WMA:'weighted moving average',
 HMA:'Hull moving average',RSI:'relative strength index',ATR:'average true range',
 VWAP:'volume weighted average price',MACD:'moving average convergence divergence',
 ADX:'average directional index',OBV:'on balance volume'
});
function command(text){
 const startup=startupIntent(text);
 if(startup)return startup;
 const t=words(text).join(' ').replace(/^(?:ok|okay|alright|thanks|thank you|please|saturn|hyperion|atassa) (?=.)/,'').replace(/ (?:please|saturn|hyperion|atassa|now|thanks)$/,'');
 if(/^(?:good ?bye|bye|bye bye|end (?:the )?(?:call|conversation|talk)|hang up|stop listening|that s all|that is all|talk (?:to you )?later|tchau|adeus|ate logo)$/.test(t))return 'end';
 if(/^(?:stop|shut up|be quiet|quiet|enough|wait|hold on|cancel|never ?mind|para|chega|espera)$/.test(t))return 'hush';
 if(/^did (?:you|ya) say .+ or .+/.test(t))return 'checkAlternatives';
 const topic=spokenTopic(text);
 if(topic)return 'topic:'+topic;
 if(t==='next mention'||t==='previous mention')return t;
 if(/^(?:continue where you left off|back to your answer|resume your (?:answer|explanation))$/.test(t))return 'resumeExplanation';
 if(/^(?:pause (?:your|the) (?:answer|explanation|reply)|pause here)$/.test(t))return 'pauseExplanation';
 if(/^what does (?:that|it|that indicator|that abbreviation) stand for$/.test(t))return 'studyName';
 const nearby=/^(?:what (?:did you say|came)|(?:could you |can you )?(?:read|repeat) the sentence) (?:just |right )?(before|after) that$/.exec(t);
 if(nearby)return nearby[1]==='before'?'beforeMention':'afterMention';
 const voiceName=/^(?:use|switch to|try) (george|michael|heart)(?: s)? voice$/.exec(t);
 if(voiceName)return 'pack:'+voiceName[1];
 if(t==='remember my talk settings')return 'saveTalk';
 if(t==='forget my talk settings')return 'forgetTalk';
 if(t==='check saved talk settings')return 'inspectTalk';
 if(t==='restore my talk settings')return 'restoreTalk';
 if(t==='skip the next greeting')return 'skipHello';
 if(t==='switch back to usual playback')return 'usualPlayback';
 if(t==='adapt to my pauses')return 'adaptivePause';
 if(t==='check playback speed')return 'playerTiming';
 if(t==='which voice is faster')return 'playerAdvice';
 if(t==='check talk speed')return 'talkTiming';
 if(t==='check setup speed')return 'setupTiming';
 if(t==='check preview speed')return 'previewTiming';
 if(t==='reset talk timing')return 'resetTiming';
 if(t==='use quick pauses')return 'quickPause';
 if(t==='speed up talk')return 'fastTalk';
 if(t==='give me longer pauses')return 'longPause';
 if(t==='use normal pauses')return 'normalPause';
 if(t==='use fast local voice')return 'local';
 if(t==='try another local voice')return 'cycle';
 if(t==='resume missed audio')return 'resumeMissed';
 if(t==='test local audio')return 'testLocal';
 if(t==='repeat using local voice')return 'repeatLocal';
 if(t==='check voice status')return 'voiceStatus';
 if(t==='keep spoken replies short')return 'brief';
 if(t==='normal spoken replies')return 'normal';
 if(t==='count answer sentences')return 'countAnswer';
 if(t==='read numbered answer')return 'numberAnswer';
 const ending=/^read (?:the )?last ([a-z0-9]+) sentences$/.exec(t);
 if(ending)return 'seek:read last sentences '+ending[1];
 if(/^(?:read sentences |read from sentence |compare sentences |read last sentences )/.test(t))return 'seek:'+t;
 if(t==='restart the answer')return 'restart';
 if(t==='read the last sentence')return 'lastSentence';
 if(t==='how much is left to hear')return 'remaining';
 const sentence=/^read sentence ([1-9]\d{0,2}|one|two|three|four|five|six|seven|eight|nine|ten)$/.exec(t);
 if(sentence)return 'sentence:'+(Number(sentence[1])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(sentence[1]));
 // Only replay speech already available in this call. Never resubmit the request.
 if(/^(?:(?:uh|um|er|erm|sorry|please) )*(?:(?:can|could|would) (?:you|you you|ya) )?(?:repeat(?: that| it)?|say (?:that|it)(?: again)?|go over that)(?: a (?:bit|little))? (?:slower|slowly|more slowly|more slow|slow)(?: again)?$/.test(t))return 'slowRepeat';
 if(/^(?:repeat(?: that)?|say (?:that|it) again|again|what did you say|pardon|sorry what|repete|outra vez)$/.test(t))return 'again';
 if(/^(?:go on|carry on|continue|more|tell me more|and the rest|the rest|keep going|continua|mais)$/.test(t))return 'more';
 if(/^(?:(?:speak |talk |go |a (?:bit|little) )*(?:slower|slow down|more slowly))(?: please)?$/.test(t))return 'slow';
 if(/^(?:(?:speak |talk |go |a (?:bit|little) )*(?:faster|speed up|quicker))(?: please)?$/.test(t))return 'fast';
 return null;
}
// ---- a word that only says "I'm with you" ----
const nod=t=>/^(?:yeah|yes|yep|yup|ok|okay|right|sure|m+h*m*|mhm|uh|huh|aha|ah|oh|hm+|i see|got it|cool|nice|wow|great|good|sim|pois|claro|ta|certo)(?: (?:yeah|yes|yep|yup|ok|okay|right|sure|m+h*m*|mhm|uh|huh|aha|ah|oh|hm+|i see|got it|cool|nice|wow|great|good|sim|pois|claro|ta|certo))*$/.test(words(t).join(' '));
// ---- a sentence that is plainly not finished: it stops on a joining word, or trails off ----
const open=t=>/(?:,|…|\.\.\.|-)$/.test(String(t).trim())||/ (?:and|but|or|so|because|if|when|the|a|an|my|to|of|for|with|on|at|in|from|about|than|then|is|are|was|what|how|um|uh|e|mas|ou|de|para|com|que)$/.test(' '+words(t).join(' '))&&!/\?\s*$/.test(t)&&words(t).length>1;
// ---- the studio voice: sentences spoken by the site's voice service (api/_pet-voice.js), for the owner, Fred and Macro. The next sentence is fetched while this one is
// said; the few lines he says every day are kept on the device. done(null) = it could not: the device's own voice takes over for the rest of the talk ----
function studio(who,kept,alive=()=>true){
 let ctx,src=null,gen=0,timer=0;const got=new Map(),BOX='aureum-pet-voice-v1';
 const pendingAudio=new Map(),decoded=new Map();
 function cancelAudio(){
  decoded.clear();
  for(const [p,request] of pendingAudio){
   if(got.get(request.key)===p)got.delete(request.key);
   request.control.abort();clearTimeout(request.timer);
  }
  pendingAudio.clear();
 }
 async function load(text,rate,signal){
  const url='/pet-voice/'+who+'/'+rate+'/'+encodeURIComponent(text);let box=null;
  if(kept.includes(text))try{box=await caches.open(BOX);const hit=await box.match(url);if(hit)return await hit.arrayBuffer();}catch{box=null;}
  if(signal.aborted||!alive())throw Error('stopped');
  const r=await fetch('/api/ai-tools',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({do:'say',text,pace:rate}),signal});if(!r.ok)throw Error('refused');
  const raw=atob((await r.json()).audio),b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);
  if(box)box.put(url,new Response(b.slice())).catch(()=>{});return b.buffer;
 }
 function prepare(text,rate){
  const key=rate+'|'+text;
  if(decoded.has(key))return decoded.get(key);
  const job=get(text,rate).then(b=>{
   if(decoded.get(key)!==job||!alive()||!ctx)throw Error('stopped');
   return ctx.decodeAudioData(b.slice(0));
  });
  decoded.set(key,job);
  if(decoded.size>3)decoded.delete(decoded.keys().next().value);
  job.catch(()=>{if(decoded.get(key)===job)decoded.delete(key);});
  return job;
 }
 function get(text,rate){
  const key=rate+'|'+text;
  if(got.has(key))return got.get(key);
  const control=new AbortController();
  const timer=setTimeout(()=>control.abort(),9000);
  const p=load(text,rate,control.signal);
  got.set(key,p);pendingAudio.set(p,{key,control,timer});
  const clear=()=>{pendingAudio.delete(p);clearTimeout(timer);};
  p.then(clear,()=>{clear();if(got.get(key)===p)got.delete(key);});
  if(got.size>14)got.delete(got.keys().next().value);
  return p;
 }
 return {
  wake(){try{ctx=ctx||new (window.AudioContext||window.webkitAudioContext)();ctx.resume().catch(()=>{});}catch{}},
  ahead(text,rate){if(text&&text.length<=400&&alive())prepare(text,rate).catch(()=>{});},
  speak(text,rate,done,started,quick=false){
   const mine=++gen,end=ok=>{if(mine!==gen)return;gen++;src=null;clearTimeout(timer);if(ok===null)cancelAudio();if(alive())done(ok);};this.wake();
   timer=setTimeout(()=>end(null),localEnglish(root)?(quick?450:1200):3500);
   prepare(text,rate).then(sound=>{
    if(mine!==gen)return;if(!alive()){this.quiet();return;}clearTimeout(timer);if(ctx.state!=='running')throw Error('asleep');src=ctx.createBufferSource();src.buffer=sound;src.connect(ctx.destination);src.onended=()=>end(true);src.start();timer=setTimeout(()=>end(true),sound.duration*1000+2500);started?.();
   }).catch(()=>end(null));
  },
  quiet(){gen++;cancelAudio();clearTimeout(timer);if(src){src.onended=null;try{src.stop();}catch{}src=null;}},close(){this.quiet();ctx?.close().catch(()=>{});ctx=null;got.clear();}
 };
}
function startupPolicy(samples,available){
 const times={studio:[],device:[]};
 if(Array.isArray(samples)){
  for(let i=samples.length-1;i>=0&&times.studio.length+times.device.length<12;i--){
   const {engine,startup,fallback}=samples[i]||{};
   if(!fallback&&(engine==='studio'||engine==='device')&&Number.isFinite(startup)&&startup>=0&&startup<=60000)
    times[engine].push(startup);
  }
 }
 const median=values=>{
  if(!values.length)return null;
  values.sort((a,b)=>a-b);
  const mid=Math.floor(values.length/2);
  return values.length%2?values[mid]:(values[mid-1]+values[mid])/2;
 };
 const studio=median(times.studio),device=median(times.device);
 if(available&&times.studio.length>=3&&studio>=450){
  if(times.device.length<3)return {mode:'shorter',wait:450,studio,device};
  if(device+150<studio)return {mode:'device',wait:0,studio,device};
 }
 return {mode:'usual',wait:available?1200:3500,studio,device};
}
function playbackSample(timing,engine,now){
 const {readyAt,ready}=timing||{};
 if(!['device','studio','neural'].includes(engine)||![readyAt,ready,now].every(Number.isFinite)||
  readyAt<0||ready<0||now<readyAt)return null;
 const startup=now-readyAt;
 return ready+startup>60000?null:{engine,ready,startup};
}
function talkTimingSample(timing,now){
 const {pause,submitted,transcribed}=timing||{};
 if(![pause,submitted,transcribed,now].every(Number.isFinite)||pause<0||pause>1500||
  submitted<0||transcribed<submitted||now<transcribed||now-submitted+pause>60000)return null;
 return {pause,transcription:transcribed-submitted,reply:now-transcribed};
}
// Keep 160 ms after the final detected sound. Never trim a forced duration cutoff.
function speechFrames(frames,quiet){
 const trim=Math.max(0,quiet-8);
 return trim?frames.slice(0,-trim):frames;
}
function localVoices(host){
 try{return host.speechSynthesis.getVoices().filter(v=>v.localService===true&&/^en(?:-|_|$)/i.test(v.lang));}catch{return [];}
}
function localEnglish(host){return localVoices(host)[0];}
function deviceOutput(host,alive,nextSentence){
 let active=null,timer,startTimer,waiting,generation=0,preferred=null;
 let synth;try{synth=host.speechSynthesis;}catch{}
 function clear(){
  clearTimeout(timer);clearTimeout(startTimer);
  if(waiting)synth?.removeEventListener?.('voiceschanged',waiting);
  waiting=null;
 }
 function quiet(){
  generation++;clear();
  if(!active)return;
  active=null;
  try{synth.cancel();}catch{}
 }
 let slowVoice=null,slowStarts=0;
 function resetStartup(){slowVoice=null;slowStarts=0;}
 function reset(){quiet();preferred=null;resetStartup();}
 function say(primary,text,rate,done,startedPlaying,adaptive=false,onSwitch){
  quiet();
  const mine=generation,current=()=>mine===generation&&alive();
  const complete=ok=>{if(!current())return;generation++;clear();active=null;done(ok);};
  let attempted=false,timedOut=false;
  function retry(){
   if(attempted||!current())return false;
   attempted=true;
   const list=localVoices(host);
   if(!list.length){
    if(!synth?.addEventListener||!synth.removeEventListener)return false;
    waiting=()=>{
     if(mine!==generation)return;
     if(!alive()){clear();return;}
     const loaded=localVoices(host);
     if(loaded.length){clear();if(!play(loaded.slice(0,3)))complete(false);}
    };
    synth.addEventListener('voiceschanged',waiting);
    timer=setTimeout(()=>{if(mine===generation){clear();complete(false);}},750);
    return true;
   }
   return play(list.slice(0,3));
  }
  function play(list){
   if(!current()||!list.length)return false;
   const voice=list[0];
   let started=false;
   try{
    const u=new host.SpeechSynthesisUtterance(text);
    u.voice=voice;u.lang=voice.lang;u.rate=rate;
    // Some device voices ignore pitch. Keep the chosen pace and voice either way.
    if('pitch' in u){
     try{
      if(/\?\s*$/.test(text))u.pitch=1.06;
      else if(/^(?:I’m sorry|I'm sorry|I missed|I couldn’t|I couldn't|Take your time)\b/i.test(text))u.pitch=.96;
     }catch{}
    }
    active=u;
    const valid=()=>active===u&&current();
    const fail=()=>{
     if(!valid())return;
     active=null;clear();
     if(started||list.length<2||!play(list.slice(1,3)))complete(false);
    };
    u.onstart=event=>{
     if(!valid()||started)return;
     if(neural&&adaptive){
      onSwitch?.();
      if(timedOut&&event!==false){
       slowVoice=selected;
       slowStarts=Math.min(2,slowStarts+1);
      }
     }
     if(event!==false)startedPlaying?.('device',neural);
     started=true;clearTimeout(timer);
     timer=setTimeout(()=>{if(valid()){active=null;try{synth.cancel();}catch{}complete(false);}},4000+text.length*110);
    };
    u.onend=()=>{if(valid()){preferred=voice.voiceURI||null;complete(true);}};
    u.onerror=fail;
    timer=setTimeout(()=>{
     if(!valid())return;
     if(synth.speaking){u.onstart(false);return;}
     u.onend=u.onerror=null;
     try{synth.cancel();}catch{}
     fail();
    },1800);
    synth.speak(u);return true;
   }catch{active=null;clear();return list.length>1&&play(list.slice(1,3));}
  }
  const selected=primary?.natural?.state?.().selected,neural=!!selected;
  if(!adaptive||neural&&slowVoice!==selected)resetStartup();
  const known=!neural&&preferred&&localVoices(host).find(v=>v.voiceURI===preferred);
  if(known)return play([known,...localVoices(host).filter(v=>v.voiceURI!==preferred).slice(0,2)]);
  let expired=false,scheduled=false;
  try{
   if(primary?.aloud(text,ok=>{
    if(expired||!current()||attempted)return;
    clearTimeout(timer);clearTimeout(startTimer);
    if(ok===false&&!scheduled&&retry())return;
    complete(ok);
   },()=>{
    if(!neural||expired||scheduled||!current()||attempted)return;
    scheduled=true;resetStartup();clearTimeout(startTimer);startedPlaying?.('neural');
   },neural?nextSentence?.():undefined)){
    if(neural&&adaptive&&!scheduled&&current()&&!attempted){
     startTimer=setTimeout(()=>{
      if(!current()||scheduled||attempted||!localEnglish(host))return;
      expired=true;clearTimeout(timer);
      try{primary.quiet();}catch{complete(false);return;}
      if(!current())return;
      timedOut=true;
      if(!retry())complete(false);
     },slowStarts>=2?450:2000);
    }
    if(current()&&!attempted)timer=setTimeout(()=>{
     if(!current()||attempted)return;
     expired=true;
     try{primary.quiet?.();}catch{}
     complete(false);
    },neural?125000:5000+Math.ceil(text.length*120/Math.max(.5,Number(rate)||1)));
    return true;
   }
  }catch{}
  return attempted||retry();
 }
 function cycle(){
  const choices=[...new Map(localVoices(host).filter(v=>v.voiceURI).map(v=>[v.voiceURI,v])).values()];
  if(choices.length<2)return false;
  const i=choices.findIndex(v=>v.voiceURI===preferred);
  preferred=choices[(Math.max(0,i)+1)%choices.length].voiceURI;
  return true;
 }
 return {say,quiet,reset,resetStartup,cycle,choice:()=>preferred,select:id=>{preferred=id||null;}};

}
function routeSpeech(text,status){
 if(status===false)return interruptionLead(text);
 if(status!==true)return null;
 return routeLead(text)||completionLead(text);
}
const pure={correctedTopic,spelledTopic,topicAlternatives,topicChoice,matchingSentences,spokenTopic,startupPolicy,startupIntent,startupExplanation,routeSpeech,routeLead,completionLead,interruptionLead,speechFrames,deviceOutput,studio,hearer,wav,spoken,breath,echo,command,nod,open};
if(typeof module==='object'&&module.exports){module.exports=pure;return;}

const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+d+'</svg>';
const WAVE=svg('<path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4"/>'),MIC=svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),OFF=svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M4 4l16 16"/>'),END=svg('<path d="M6 6l12 12M18 6L6 18"/>');
const HELLO=['I’m here. What’s on your mind?','Hey. I’m listening.','Go ahead, I’m all ears.'],WAIT=['One moment.','Let me look.','Give me a second.'],KEY='aureum.pet.live.v1',VOICE='aureum.pet.voice.natural.v1',OWN='aureum.pet.voice.own.v1',NOTE='Your finished sentences go to the site’s own host to be written down. No recording is kept.',IDLE=180000,LONGEST=28000;

// H: {root,panel,chat,form,hello,name,face(),voice(),ask(q),stop(),busy(),alive(),toggle(on)}
function mount(H){
 // Only normalized chart instructions are retained, never a transcript.
 let voiceSetup=null;
 function priceWords(text){
  const digits=s=>s.split(' ').map(x=>numerals.indexOf(x)).map(n=>n>=0&&n<=9?n:'?').join('');
  const [integer,fraction,...extra]=text.split(' point ');
  if(extra.length)return null;
  const whole=integer.startsWith('digits ')?digits(integer.slice(7)):/^\d+$/.test(integer)?integer:wholeWords(integer);
  if(whole===null)return null;
  const tail=fraction===undefined?'':/^\d+$/.test(fraction)?fraction:digits(fraction);
  return String(whole)+(tail?'.'+tail:'');
 }
 function draftStep(q){
  const named=/^add (ema|sma|wma|hma|atr|rsi) ([a-z -]{1,80})$/.exec(q);
  if(named)q='add '+named[1]+' '+wholeWords(named[2]);
  if(/^mark level [a-z0-9 -]{1,140}$/.test(q))q='mark level '+priceWords(q.slice(11));
  const level=/^mark level ((?:0|[1-9]\d{0,7})(?:\.\d{1,8})?)$/.exec(q);
  if(level){
   const value=Number(level[1]),fixed=value.toFixed(8);
   const canonical=n=>n.replace(/(\.\d*?)0+$/,'$1').replace(/\.$/,'');
   if(value<=0||canonical(fixed)!==canonical(level[1]))return null;
   return 'mark level '+canonical(fixed);
  }
  if(/^(?:add (?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}|mark previous (?:day|week) high and low)$/.test(q))return q;
  return null;
 }
 function draftTarget(base){
  const plan=root.AureumPetTasks?.plan?.(base);
  const chart=plan?.[0];
  return plan?.length===1&&chart.do==='chart'&&chart.market&&chart.frame?chart:null;
 }
 // X Charts omits ready on success. Its read-only study requires loaded
 // bars for this cell's market and frame. Never use the report as speech.
 function voiceChartState(){
  const state=H.chartState?.();
  if(state?.ready===true)return state;
  if(state?.page!=='X Charts'||state.ready!==undefined||!H.alive()||!H.onChart?.())return null;
  const {market,frame,layout,activeChart}=state;
  if(!market||!frame||!Number.isInteger(layout)||layout<1||layout>4||
     !Number.isInteger(activeChart)||activeChart<1||activeChart>layout)return null;
  const adapter=root.AureumPageCompanion;
  if(adapter?.study?.()?.key!=='chart')return null;
  const after=H.chartState?.();
  if(!H.alive()||!H.onChart?.()||adapter!==root.AureumPageCompanion||
     after?.page!=='X Charts'||after.ready!==undefined||after.market!==market||
     after.frame!==frame||after.layout!==layout||after.activeChart!==activeChart)return null;
  return {ready:true,market,frame,layout,activeChart,indicators:after.indicators,legendPanel:activeChart};
 }
 // Only inspect built-in labels when asked. Hidden rows still occupy slots.
 function visibleLegend(panel,types){
  const cell=root.document.querySelector('#cp-grid:not([data-nolg]) > .cp-cell[data-i="'+(panel-1)+'"]');
  if(!cell||!cell.getClientRects().length)return null;
  const rows=cell.querySelectorAll('.cp-il > div[data-ind], .cp-ol > div[data-ind]');
  if(rows.length!==types.length)return null;
  const seen=new Set(),labels=[];
  for(const row of rows){
   const index=row.dataset.ind;
   if(!/^(?:[0-9]|10)$/.test(index)||+index>=types.length||seen.has(index))return null;
   seen.add(index);
   if(row.classList.contains('off'))continue;
   const type=types[index];
   if(!/^(ema|sma|wma|hma|rsi|atr)$/.test(type))return null;
   const label=row.querySelector(':scope > span');
   if(!label?.getClientRects().length)return null;
   const match=/^(EMA|SMA|WMA|HMA|RSI|ATR) ([1-9]\d{0,2})$/.exec(label.textContent);
   if(!match||match[1].toLowerCase()!==type)return null;
   labels.push(type+' '+match[2]);
  }
  return labels;
 }
 function currentChart(inspect=false){
  try{
   const state=voiceChartState();
   if(!state)return null;
   const key=root.AureumPetTasks.handoffMarket(state);
   const market=({xau:'gold',xag:'silver',wtico:'oil',eurusd:'eurusd',gbpusd:'gbpusd',nas100:'nas100'})[key];
   if(typeof market!=='string')return null;
   const frames=['1m','5m','15m','30m','1h','4h'];
   const matches=tf=>root.AureumPetTasks.handoffTarget({market:key,frame:tf},state)?.matches;
   const hint=state.frame;
   const frame=frames.includes(hint)?(matches(hint)?hint:null):frames.find(matches);
   if(!frame)return null;
   const raw=state.indicators;
   const slots=Array.isArray(raw)&&raw.length<12?Array.from(raw):null;
   const all=inspect&&state.legendPanel&&slots?.length?visibleLegend(state.legendPanel,slots):slots;
   const studies=Array.isArray(all)&&all.length<12&&all.every(x=>typeof x==='string'&&/^(?:ema|sma|wma|hma|rsi|atr) [1-9]\d{0,2}$/i.test(x))?
    [...new Set(all.map(x=>'add '+x.toLowerCase()))]:null;
   const panel=JSON.stringify([state.layout??null,state.activeChart??null]);
   return {base:'show '+market+' '+frame,panel,hasPanel:state.activeChart!=null,studies,occupied:slots?.length,layout:studies?all.map(x=>x.toLowerCase()).sort().join('|'):null};
  }catch{return null;}
 }
 let coaching=null,studyGoal=null,parked=null,clarification=null,pausedPlan=null;
 let preferences=[],repairVotes=[],chartPriorities=[];
 const priorityLabels={free:'more free slots',count:'more unchanged durations',drift:'less total time change'};
 const preference=()=>{
  const fixed=preferences.filter(x=>x.value==='charts').length,periods=preferences.length-fixed;
  return {fixed,periods,lean:Math.abs(fixed-periods)>=2?(fixed>periods?'charts':'periods'):null};
 };
 const tips={
  duplicate:'Repeated additions. Read the voice setup before adding another study.',
  capacity:'Draft capacity reached. Check the voice draft for free slots.',
  transfer:'Prices belong to one market. Review levels before switching markets.',
  periods:'Incompatible periods. List compatible voice intervals before scaling.',
  panels:'Conflicting comparison targets. List voice panels before adding another.'
 };
 function coachingNote(kind,message){
  if(!coaching?.enabled||!voiceSetup)return {message};
  const seen=voiceSetup.flags||(voiceSetup.flags=new Set());
  if(seen.has(kind))return {message};
  seen.add(kind);
  const n=coaching.counts[kind]=Math.min(99,(coaching.counts[kind]||0)+1);
  return {message:n<2?message:message+' Seen in '+n+' drafts. '+tips[kind]};
 }
 // Exhaustively compare at most six intervals for each of three secondary panels.
 function solveIntervals(targets,studies,units,pinned,enumerate=false){
  const original=targets.map(x=>x.split(' ')[2]),anchor=units[original[0]];
  const allowed=Object.keys(units).filter(tf=>studies.every(x=>{
   const bars=Number(x.split(' ')[2])*anchor/units[tf];
   return Number.isInteger(bars)&&bars>=1&&bars<=999;
  }));
  const plans=[];
  function visit(next,changed,distance){
   const i=next.length;
   if(i===targets.length){plans.push({next,changed,distance});return;}
   for(const tf of allowed){
    const target=targets[i].replace(/[^ ]+$/,tf);
    if(next.includes(target)||(targets[i]===pinned&&target!==pinned))continue;
    visit([...next,target],changed+Number(tf!==original[i]),distance+Math.abs(Math.log2(units[tf]/units[original[i]])));
   }
  }
  visit([targets[0]],0,0);
  plans.sort((a,b)=>a.changed-b.changed||a.distance-b.distance);
  if(enumerate)return plans;
  const best=plans[0];
  return {allowed,best,ties:best?plans.filter(x=>x.changed===best.changed&&Math.abs(x.distance-best.distance)<1e-9):[]};
 }
 // Solve each indicator family as an ordered assignment, not independent rounding.
 function fitPeriods(parts,allowed,budget,locks,longer){
  const next=parts.slice();
  for(const type of new Set(parts.map(x=>x.split(' ')[1]))){
   const rows=parts.map((x,i)=>({i,x,n:Number(x.split(' ')[2])})).filter(r=>r.x.split(' ')[1]===type).sort((a,b)=>a.n-b.n);
   let prior=Array(allowed.length+1).fill({cost:0,values:[]});
   for(const row of rows){
    const current=[null];
    for(let j=0;j<allowed.length;j++){
     const value=allowed[j],delta=Math.abs(value-row.n),prev=prior[j],best=current[j];
     const take=prev&&delta<=budget&&(!delta||!locks.includes(row.x))&&
      (!best||prev.cost+delta<best.cost||(longer&&prev.cost+delta===best.cost));
     current.push(take?{cost:prev.cost+delta,values:prev.values.concat(value)}:best);
    }
    prior=current;
   }
   const end=prior[allowed.length];
   if(!end)return null;
   rows.forEach((r,i)=>next[r.i]='add '+type+' '+end.values[i]);
  }
  return next;
 }
 // Candidate anchor bars determine all other values by exact integer ratios.
 function proportionalFit(parts,allowed,budget,locks,longer){
  const values=parts.map(x=>Number(x.split(' ')[2])),usable=new Set(allowed);
  let best=null,cost=Infinity;
  for(const first of allowed){
   const next=values.map(n=>first*n/values[0]);
   if(next.some((n,i)=>!usable.has(n)||Math.abs(n-values[i])>budget||(n!==values[i]&&locks.includes(parts[i]))))continue;
   const total=next.reduce((sum,n,i)=>sum+Math.abs(n-values[i]),0);
   if(total<cost||(longer&&total===cost)){
    cost=total;best=parts.map((x,i)=>x.replace(/[0-9]+$/,String(next[i])));
   }
  }
  return best;
 }
 // Sorted periods have monotone bounds. The first available period leaves
 // maximal room for later entries of that family, including fixed goal periods.
 function diagnoseFit(targets,parts,units,focus,locks,limit){
  const frame=targets[0].split(' ')[2],anchor=units[frame],families=new Map();
  for(const x of parts){
   const [,type,n]=x.split(' ');
   if(!families.has(type))families.set(type,[]);
   families.get(type).push({n:Number(n),locked:locks.includes(x)});
  }
  for(const rows of families.values())rows.sort((a,b)=>a.n-b.n);
  const ranges=new Map();
  const layouts=solveIntervals(targets,[],units,null,true);
  function possible(budget,hold,protect){
   for(const layout of layouts){
    if(hold&&layout.next[targets.indexOf(focus)]!==focus)continue;
    const frames=[...new Set(layout.next.map(x=>x.split(' ')[2]))].sort();
    const signature=frames.join('|');
    if(!ranges.has(signature)){
     const first=Array.from({length:999},(_,i)=>i+1).find(k=>frames.every(tf=>k*anchor%units[tf]===0));
     const max=Math.min(...frames.map(tf=>Math.floor(999*units[tf]/anchor)));
     ranges.set(signature,{first,max});
    }
    const {first,max}=ranges.get(signature);
    if(!first)continue;
    let valid=true;
    for(const rows of families.values()){
     let prior=0;
     for(const row of rows){
      const span=protect&&row.locked?0:budget;
      const value=Math.ceil(Math.max(1,prior+1,row.n-span)/first)*first;
      if(value>max||value>row.n+span){valid=false;break;}
      prior=value;
     }
     if(!valid)break;
    }
    if(valid)return true;
   }
   return false;
  }
  const lines=[];let minimum=null;
  if(possible(999,!!focus,true)){
   let lo=limit+1,hi=999;
   while(lo<hi){
    const mid=Math.floor((lo+hi)/2);
    if(possible(mid,!!focus,true))hi=mid;else lo=mid+1;
   }
   minimum=lo;
   lines.push('Smallest feasible limit with current constraints, '+lo+' bars per study.');
  }else lines.push('Increasing the adjustment limit alone cannot solve this.');
  const unlock=focus&&possible(limit,false,true);
  const unprotect=locks.length&&possible(limit,!!focus,false);
  if(unlock)lines.push('Releasing focus alone would work within the original limit.');
  if(unprotect)lines.push('Allowing goal changes alone would work within the original limit.');
  if(focus&&locks.length&&!unlock&&!unprotect&&possible(limit,false,false))
   lines.push('Both focus and goal constraints would have to change at this limit.');
  if(focus){
   const tf=focus.split(' ')[2];
   const blockers=locks.filter(x=>{
    const bars=Number(x.split(' ')[2])*anchor/units[tf];
    return !Number.isInteger(bars)||bars>999;
   });
   if(blockers.length)lines.push('Incompatible with locked '+tf+', '+blockers.map(x=>x.slice(4)).join(', ')+'.');
  }
  return {message:lines.join(' '),minimum,unlock:!!unlock,unprotect:!!unprotect,both:!!(focus&&locks.length&&!unlock&&!unprotect&&possible(limit,false,false))};
 }
 function spokenFrame(label){
  const names={'one minute':'1m','five minutes':'5m','fifteen minutes':'15m','thirty minutes':'30m','one hour':'1h','four hours':'4h'};
  return Object.hasOwn(names,label)?names[label]:/^(1m|5m|15m|30m|1h|4h)$/.test(label)?label:null;
 }
 // Reserve exact studies first. Each remaining visible study may cover just one goal.
 function matchDurations(rows,visible,unit,limit){
  const open=rows.filter(r=>!visible.includes(r.target));
  const pool=visible.filter(x=>!rows.some(r=>r.target===x));
  // Track up to seven goals rather than all subsets of visible and queued studies.
  const size=1<<open.length,options=open.map(()=>new Set());
  const edges=pool.map(step=>{
   const [,type,n]=step.split(' ');
   return open.flatMap((r,i)=>{
    const delta=Math.abs(Number(n)*unit-r.span);
    return type===r.type&&delta<=limit?[{i,bit:1<<i,delta}]:[];
   });
  });
  const costs=[new Float64Array(size).fill(Infinity)];
  costs[0][0]=0;
  let counts=new Float64Array(size);counts[0]=1;
  for(const candidates of edges){
   const prior=costs.at(-1),next=prior.slice(),ways=counts.slice();
   for(let mask=0;mask<size;mask++){
    if(!counts[mask])continue;
    for(const {bit,delta} of candidates){
     if(mask&bit)continue;
     const dest=mask|bit,value=prior[mask]+delta;
     if(value<next[dest]){next[dest]=value;ways[dest]=counts[mask];}
     else if(value===next[dest])ways[dest]+=counts[mask];
    }
   }
   costs.push(next);counts=ways;
  }
  let best=null,states=new Set(),assignments=0;
  for(let mask=0;mask<size;mask++){
   if(!counts[mask])continue;
   let missing=0,blocked=0;
   for(let i=0;i<open.length;i++)if(!(mask&(1<<i))){missing++;if(!open[i].target)blocked++;}
   const cost=costs.at(-1)[mask];
   if(best&&(blocked>best.blocked||blocked===best.blocked&&(missing>best.missing||missing===best.missing&&cost>best.cost)))continue;
   if(!best||blocked!==best.blocked||missing!==best.missing||cost!==best.cost){
    states.clear();assignments=0;best={blocked,missing,cost};
   }
   states.add(mask);assignments+=counts[mask];
  }
  const gapSets=[...states].map(mask=>open.filter((_,i)=>!(mask&(1<<i))));
  for(const mask of states)options.forEach((set,i)=>{if(!(mask&(1<<i)))set.add(null);});
  // Trace every optimum so tied assignments never become arbitrary edits.
  for(let j=pool.length-1;j>=0;j--){
   const prior=new Set();
   for(const mask of states){
    const value=costs[j+1][mask];
    if(costs[j][mask]===value)prior.add(mask);
    for(const {i,bit,delta} of edges[j]){
     if((mask&bit)&&costs[j][mask^bit]+delta===value){
      prior.add(mask^bit);options[i].add(pool[j]);
     }
    }
   }
   states=prior;
  }
  return {...best,open,options,assignments,gapSets};
 }
 // Match non-integral targets first because adding them exactly is impossible.
 function durationFrontier(rows,visible,unit){
  const open=rows.filter(r=>!visible.includes(r.target)).sort((a,b)=>Number(!!a.target)-Number(!!b.target));
  const pool=visible.filter(x=>!rows.some(r=>r.target===x));
  const edges=open.map(r=>pool.flatMap((step,j)=>{
   const [,type,n]=step.split(' ');
   return type===r.type?[{j,d:Math.abs(Number(n)*unit-r.span)}]:[];
  }));
  const limits=[...new Set([0,...edges.flat().map(e=>e.d)])].sort((a,b)=>a-b);
  const points=[];
  let minMissing=open.length+1,blocked=[];
  for(const limit of limits){
   const owners=new Map();
   function assign(i,seen){
    for(const {j,d} of edges[i]){
     if(d>limit||seen.has(j))continue;
     seen.add(j);
     if(!owners.has(j)||assign(owners.get(j),seen)){owners.set(j,i);return true;}
    }
    return false;
   }
   blocked=[];
   for(const [i,row] of open.entries())if(!assign(i,new Set())&&!row.target)blocked.push(row.step.slice(4));
   const missing=open.length-owners.size;
   if(!blocked.length&&missing<minMissing){
    points.push({missing,limit});minMissing=missing;
    if(!missing)break;
   }
  }
  return {points,blocked,minMissing};
 }
 function comparisonStudies(body){
  if(!body||body.length>140)return null;
  const steps=body.split(/, (?:and )?| and (?=(?:ema|sma|hma|wma|atr|rsi) )/).map(x=>draftStep('add '+x));
  return steps.length<=7&&steps.every(Boolean)&&new Set(steps).size===steps.length?steps:null;
 }
 function completeComparison(answer){
  const pending=clarification,now=Date.now();
  const stop=message=>{clarification=null;return {message};};
  if(!H.alive()||!H.onChart?.()||now<pending.at||now-pending.at>=120000)return stop('Comparison question expired. Start again.');
  if(pending.active&&currentChart()?.base!==pending.active)return stop('Focus changed. Start the comparison again.');
  if(pending.goal&&studyGoal!==pending.goal)return stop('Saved goal changed. Start again.');
  if(answer==='discard comparison'||answer==='discard voice setup')return stop('Comparison question cleared.');
  const remember=()=>{
   const history=pending.history||(pending.history=[]);
   history.push({lock:pending.lock,active:pending.active,targets:pending.targets,parts:pending.parts,limit:pending.limit,goal:pending.goal});
   if(history.length>8)history.shift();
  };
  const updateTargets=(next,checkOnly=false)=>{
   const seen=new Set();
   for(const x of next){
    if(x.sameMarket)x.market=next[0].market;
    if(x.sameFrame)x.frame=next[0].frame;
    if(!x.frame)continue;
    const key=x.market+' '+x.frame;
    if(seen.has(key))return false;
    seen.add(key);
   }
   if(pending.lock&&next.every(x=>x.frame)&&!seen.has(pending.active.slice(5)))return false;
   if(checkOnly)return true;
   remember();pending.awaitingMain=false;pending.targets=next;return true;
  };
  if(answer==='undo comparison answer'){
   if(!pending.history?.length)return {message:'No earlier answer to undo.'};
   pending.awaitingMain=false;Object.assign(pending,pending.history.pop());return completeComparison();
  }
  const place=/^put locked chart on panel ([1-4])$/.exec(answer||'');
  if(place||['inspect chart lock','append locked chart','release request lock'].includes(answer)){
   if(!pending.lock)return {message:'No active chart lock on this request.'};
   if(answer==='release request lock'){
    remember();pending.lock=false;
    if(!pending.fromCurrent)pending.active=null;
    return completeComparison();
   }
   const [,market,frame]=pending.active.split(' '),targets=pending.targets;
   const existing=targets.findIndex(x=>x.market===market&&x.frame===frame);
   if(existing>=0)return {message:'Locked chart already included on panel '+(existing+1)+'.'};
   const replace=i=>targets.map((x,k)=>i===k?{market,frame}:{...x});
   if(answer==='inspect chart lock'){
    const options=[];
    for(let i=0;i<targets.length;i++){
     const next=replace(i);
     if(!updateTargets(next,true))continue;
     const linked=next.flatMap((x,k)=>i!==k&&(x.market!==targets[k].market||x.frame!==targets[k].frame)?[k+1]:[]);
     options.push('panel '+(i+1)+(linked.length?' also changes '+linked.join(', '):''));
    }
    return {message:'Missing '+market+' '+frame+'. '+(targets.length<4?'Room to append. ':'Four panels full. ')+
     'Replacement choices without known duplicates, '+(options.join('. ')||'none')+'.'};
   }
   if(place&&!targets[Number(place[1])-1])return {message:'Choose an existing panel.'};
   if(!place&&targets.length>=4)return {message:'Four panels full. Choose a replacement first.'};
   const next=place?replace(Number(place[1])-1):[...targets.map(x=>({...x})),{market,frame}];
   if(!updateTargets(next))return {message:'Replacement creates duplicate targets. Request unchanged.'};
   return completeComparison();
  }
  if(['merge study durations','keep shared durations','find common study intervals','use stricter tolerance','combine study constraints','compare unfinished plans','fill from paused intervals','use paused studies','match paused tolerance'].includes(answer)){
   const saved=pausedPlan,note=message=>({message});
   if(!saved||now<saved.at||now-saved.at>=120000){pausedPlan=null;return note('No unexpired comparison to consult.');}
   if(saved.goal&&studyGoal!==saved.goal){pausedPlan=null;return note('Paused goal changed. No answers copied.');}
   if(saved.active&&currentChart()?.base!==saved.active)return note('Restore '+saved.active.slice(5)+' before using the paused request.');
   const minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
   const main=minutes[pending.targets[0].frame],source=minutes[saved.targets[0].frame];
   const spans=p=>{
    const unit=minutes[p.goal?.frame||p.targets[0].frame];
    return unit&&p.parts?(p.goal?.steps||p.parts).map(step=>{
     const [,type,n]=step.split(' ');
     return {type,duration:Number(n)*unit};
    }):null;
   };
   if(['merge study durations','keep shared durations','find common study intervals','use stricter tolerance','combine study constraints'].includes(answer)){
    const combine=answer==='combine study constraints',onlyLimit=answer==='use stricter tolerance';
    const a=spans(pending),b=spans(saved);
    let parts=pending.parts,limit=pending.limit;
    if(!onlyLimit){
     if(!a||!b)return note('Specify study durations on both requests first.');
     const includes=(list,x)=>list.some(y=>x.type===y.type&&x.duration===y.duration);
     const selected=answer==='keep shared durations'?a.filter(x=>includes(b,x)):a.concat(b.filter(x=>!includes(a,x)));
     if(!selected.length)return note('No shared durations. Earlier studies retained.');
     const compatible=Object.keys(minutes).filter(tf=>selected.every(x=>x.duration%minutes[tf]===0&&x.duration/minutes[tf]<=999));
     if(answer==='find common study intervals')return note(compatible.length?
      'Exact intervals for all '+selected.length+' studies, '+compatible.join(', ')+'.':
      'No single supported interval represents all studies exactly.');
     if(pending.goal||saved.goal)return note('Protected goal present. Use the whole goal or select explicit studies before merging.');
     if(selected.length>7)return note('Combined set has '+selected.length+' studies. Maximum seven. No changes made.');
     if(!compatible.includes(pending.targets[0].frame))return note('Cannot preserve every duration on this main chart. '+
      (compatible.length?'Compatible intervals, '+compatible.join(', ')+'.':'No compatible interval.'));
     parts=selected.map(x=>'add '+x.type+' '+x.duration/main);
    }
    if(combine||onlyLimit){
     if(!main||!source||!pending.limit||!saved.limit)return note('Set both main intervals and adjustment limits first.');
     const bound=Math.min(main*pending.limit,source*saved.limit);
     if(bound%main)return note('Stricter limit of '+bound+' minutes cannot be represented exactly. Nothing changed.');
     limit=bound/main;
    }
    if(limit===pending.limit&&JSON.stringify(parts)===JSON.stringify(pending.parts))return note('Active request already satisfies that selection.');
    remember();pending.limit=limit;pending.parts=parts;
    return completeComparison();
   }
   if(answer==='compare unfinished plans'){
    const keys=p=>p.targets.filter(x=>x.frame).map(x=>x.market+' '+x.frame);
    const a=keys(pending),b=keys(saved),common=a.filter(x=>b.includes(x));
    const left=spans(pending),right=spans(saved);
    const same=left&&right&&left.filter(x=>right.some(y=>x.type===y.type&&x.duration===y.duration));
    return note('Shared confirmed charts, '+(common.join(', ')||'none')+'. '+
     (same?'Matching study durations, '+(same.map(x=>x.type+' '+x.duration+' minutes').join(', ')||'none')+'.':'Study durations incomplete.')+
     (main&&source&&pending.limit&&saved.limit?' Adjustment limits in minutes, active '+main*pending.limit+', paused '+source*saved.limit+'.':''));
   }
   if(answer==='fill from paused intervals'){
    const next=pending.targets.map(x=>({...x}));
    let count=0;
    for(const x of next){
     if(x.frame||x.sameFrame)continue;
     const options=saved.targets.filter(y=>y.market===x.market&&y.frame&&!next.some(z=>z.market===x.market&&z.frame===y.frame));
     if(!options.length)continue;
     if(options.length>1||next.filter(y=>!y.frame&&!y.sameFrame&&y.market===x.market).length>1)
      return note('Ambiguous '+x.market+' intervals. Specify a panel first. Nothing copied.');
     x.frame=options[0].frame;count++;
    }
    if(!count)return note('No matching missing intervals.');
    if(!updateTargets(next))return note('Copied intervals would conflict with the targets or chart lock.');
    return completeComparison();
   }
   if(!main)return note('Specify the active main interval first.');
   if(answer==='match paused tolerance'){
    if(!source||!saved.limit)return note('Paused tolerance or main interval missing.');
    const bars=saved.limit*source/main;
    if(!Number.isInteger(bars)||bars>999)return note('Cannot represent '+saved.limit*source+' minutes exactly. Choose a bar limit explicitly.');
    remember();pending.limit=bars;return completeComparison();
   }
   const studies=spans(saved);
   if(!studies)return note('Paused study durations incomplete.');
   if(pending.goal&&pending.goal!==saved.goal)return note('Replace the protected goal explicitly first.');
   const steps=studies.map(x=>draftStep('add '+x.type+' '+x.duration/main));
   if(steps.includes(null))return note('Cannot transfer all study durations exactly. Earlier studies retained.');
   remember();pending.goal=saved.goal;pending.parts=saved.goal?[]:steps;pending.awaitingMain=false;
   return completeComparison();
  }
  const scenario=/^(what if|resolve with) panel ([1-4]) (.+)$/.exec(answer||'');
  const exact=/^(best interval question|find exact intervals|fill forced intervals|choose (fastest|slowest) exact layout|exact options for panel ([1-4]))$/.exec(answer||'');
  if(exact||scenario){
   const targets=pending.targets,units={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
   const open=targets.map((x,i)=>!x.frame&&!x.sameFrame?i:-1).filter(i=>i>=0);
   if(!open.length)return {message:'All intervals supplied.'};
   if(!pending.parts)return {message:'Specify studies first with use EMA 20 instead, or select your saved goal.'};
   const anchor=pending.goal?.frame||targets[0].frame;
   if(!anchor)return {message:'Give the main interval first to define your study durations.'};
   const spans=(pending.goal?.steps||pending.parts).map(x=>Number(x.split(' ')[2])*units[anchor]);
   const allowed=Object.keys(units).filter(tf=>spans.every(n=>n%units[tf]===0&&n/units[tf]<=999));
   const blocked=targets.findIndex(x=>x.frame&&!allowed.includes(x.frame));
   if(blocked>=0)return {message:'Panel '+(blocked+1)+' cannot preserve every duration. Exact intervals, '+allowed.join(', ')+'.'};
   const plans=[],frames=targets.map(x=>x.frame);
   function visit(j){
    if(j<open.length){
     for(const tf of allowed){frames[open[j]]=tf;visit(j+1);}
     return;
    }
    const next=targets.map((x,i)=>({...x,frame:frames[i]}));
    if(updateTargets(next,true))plans.push({next,cost:next.reduce((sum,x)=>sum+units[x.frame],0)});
   }
   visit(0);
   if(!plans.length)return {message:'No exact layout satisfies distinct targets'+(pending.lock?' and the active chart lock':'')+'. Earlier choices retained.'};
   const choices=i=>[...new Set(plans.map(p=>p.next[i].frame))];
   if(scenario){
    const i=Number(scenario[2])-1,tf=spokenFrame(scenario[3]);
    if(!tf||!open.includes(i))return {message:'Choose a missing independent panel and a supported interval.'};
    const matches=plans.filter(p=>p.next[i].frame===tf);
    if(!matches.length){
     const failures=spans.map((n,k)=>{
      const bars=n/units[tf],name=(pending.goal?.steps||pending.parts)[k].slice(4);
      return bars>999?name+' exceeds 999 bars':!Number.isInteger(bars)?name+' requires fractional bars':null;
     }).filter(Boolean);
     const collision=targets.findIndex(x=>x.market===targets[i].market&&x.frame===tf);
     const reason=failures.length?failures.join(', '):collision>=0?'Duplicates panel '+(collision+1):
      'No completion with distinct targets'+(pending.lock?' and the active chart lock':'');
     return {message:reason+'. Feasible choices, '+choices(i).join(', ')+'.'};
    }
    const implied=targets.map((x,k)=>!x.frame&&i!==k&&matches.every(p=>p.next[k].frame===matches[0].next[k].frame)?k:-1).filter(k=>k>=0);
    if(scenario[1]==='what if'){
     const periods=spans.map((n,k)=>(pending.goal?.steps||pending.parts)[k].split(' ')[1]+' '+n/units[tf]);
     return {message:matches.length+' of '+plans.length+' layouts remain. '+periods.join(', ')+'. '+
      (implied.length?'Also required, '+implied.map(k=>'panel '+(k+1)+' '+matches[0].next[k].frame).join(', ')+'.':'No other missing interval forced.')};
    }
    const next=targets.map((x,k)=>({...x,frame:k===i||implied.includes(k)?matches[0].next[k].frame:x.frame}));
    if(!updateTargets(next))return {message:'Cannot resolve this choice.'};
    return completeComparison();
   }
   if(answer==='best interval question'){
    const ranked=open.map(i=>{
     const counts=choices(i).map(tf=>plans.filter(p=>p.next[i].frame===tf).length);
     return {i,worst:Math.max(...counts),sum:counts.reduce((s,n)=>s+n*n,0)};
    }).sort((a,b)=>a.worst-b.worst||a.sum-b.sum);
    const {i,worst}=ranked[0];
    if(worst===plans.length)return {message:'Only one layout remains. You can fill all forced intervals.'};
    return {message:'Decide panel '+(i+1)+', '+targets[i].market+' first. At most '+worst+' of '+plans.length+' layouts remain after that choice. Options, '+choices(i).join(', ')+'.'};
   }
   if(exact[3]){
    const i=Number(exact[3])-1;
    return {message:targets[i]?'Panel '+(i+1)+' across all exact layouts, '+choices(i).join(', ')+'.':'Check the panel number.'};
   }
   const forced=open.filter(i=>choices(i).length===1);
   const summary=plans.length+' exact layouts. '+(forced.length?'Required, '+forced.map(i=>'panel '+(i+1)+' '+choices(i)[0]).join(', ')+'.':'No interval forced.');
   if(answer==='find exact intervals')return {message:summary};
   let next=targets.map(x=>({...x}));
   if(exact[2]){
    const best=Math[exact[2]==='fastest'?'min':'max'](...plans.map(p=>p.cost));
    const ties=plans.filter(p=>p.cost===best);
    if(ties.length>1){
     const i=open.find(i=>ties.some(p=>p.next[i].frame!==ties[0].next[i].frame));
     return {message:ties.length+' layouts tie at '+best+' total minutes. Specify panel '+(i+1)+', '+[...new Set(ties.map(p=>p.next[i].frame))].join(', ')+'.'};
    }
    next=ties[0].next;
   }else{
    if(!forced.length)return {message:summary};
    for(const i of forced)next[i].frame=choices(i)[0];
   }
   if(!updateTargets(next))return {message:'Unable to resolve intervals.'};
   return completeComparison();
  }
  if(answer?.startsWith('intervals ')){
   const sequence=answer.slice(10).split(/, (?:and )?| and /).map(spokenFrame);
   const open=pending.targets.filter(x=>!x.frame&&!x.sameFrame);
   if(!open.length||sequence.length!==open.length||sequence.some(x=>!x))
    return {message:'Give exactly '+open.length+' missing intervals in panel order.'};
   const next=pending.targets.map(x=>({...x,frame:x.frame||(!x.sameFrame?sequence.shift():null)}));
   if(!updateTargets(next))return {message:'Duplicate target or missing locked chart. No intervals changed.'};
   return completeComparison();
  }
  const primary=/^make panel ([2-4]) primary$/.exec(answer||'');
  if(primary){
   const index=Number(primary[1])-1;
   if(!pending.targets[index]||pending.targets.some(x=>!x.frame))return {message:'Check the panel number and fill all intervals first.'};
   const next=pending.targets.map(({market,frame})=>({market,frame}));
   [next[0],next[index]]=[next[index],next[0]];
   if(!updateTargets(next))return {message:'Cannot move that panel while keeping the locked chart.'};
   return completeComparison();
  }
  if(pending.awaitingMain&&spokenFrame(answer))answer='panel 1 '+answer;
  const numbered=/^panel ([1-4]) (.+)$/.exec(answer||'');
  if(numbered){
   const index=Number(numbered[1])-1,frame=spokenFrame(numbered[2]);
   if(!pending.targets[index]||!frame)return {message:'Check the panel number and interval.'};
   const next=pending.targets.map(x=>({...x}));
   Object.assign(next[index],{frame,sameFrame:false});
   if(!updateTargets(next))return {message:'Duplicate target or missing locked chart. No intervals changed.'};
   return completeComparison();
  }
  const budget=/^(?:limit to |within )([a-z0-9 -]{1,45}) bars?$/.exec(answer||'');
  if(budget){
   const k=/^[1-9]\d{0,2}$/.test(budget[1])?Number(budget[1]):wholeWords(budget[1]);
   if(!k||k>999)return {message:'Choose a whole limit from 1 to 999 bars.'};
   remember();pending.limit=k;return completeComparison();
  }
  if(answer==='review comparison request'){
   const targets=pending.targets.map((x,i)=>'Panel '+(i+1)+', '+x.market+' '+(x.frame||'interval missing'));
   const studies=pending.goal?'saved goal':pending.parts?.map(x=>x.slice(4)).join(', ')||'studies missing';
   return {message:targets.join('. ')+'. '+studies+'. '+(pending.limit?pending.limit+' bars.':'Limit missing.')};
  }
  const correction=/^change panel ([1-4]) to (gold|silver|oil|eurusd|gbpusd) (.+)$/.exec(answer||'');
  if(correction){
   const index=Number(correction[1])-1,market=correction[2],frame=spokenFrame(correction[3]);
   if(!pending.targets[index]||!frame||pending.targets.some((x,i)=>i!==index&&x.market===market&&x.frame===frame))
    return {message:'Check the panel and avoid duplicate targets.'};
   const next=pending.targets.map(x=>({...x}));
   next[index]={market,frame};
   if(!updateTargets(next))return {message:'That correction conflicts with a dependent panel. No changes made.'};
   return completeComparison();
  }
  const override=/^use (.+) instead$/.exec(answer||'');
  if(override){
   const goal=override[1]==='my study goal'?studyGoal:null;
   const steps=goal?[]:comparisonStudies(override[1]);
   if(!steps)return {message:'Check the replacement studies. Earlier choices retained.'};
   remember();pending.awaitingMain=false;pending.goal=goal;pending.parts=steps;
   return completeComparison();
  }
  const idx=pending.targets.findIndex(x=>!x.frame);
  if(idx>=0){
   const item=pending.targets[idx];
   if(answer){
    const tf=answer==='same interval'?pending.targets[0].frame:spokenFrame(answer);
    if(!tf)return {message:'Give just the interval for panel '+(idx+1)+', '+item.market+'.'};
    if(pending.targets.some(x=>x.market===item.market&&x.frame===tf))return {message:'Duplicate target. Choose another interval for panel '+(idx+1)+'.'};
    const next=pending.targets.map(x=>({...x}));
    Object.assign(next[idx],{frame:tf,sameFrame:answer==='same interval'});
    if(!updateTargets(next))return {message:'Duplicate target or missing locked chart. Choose another interval.'};
    return completeComparison();
   }
   return {message:'Which interval for panel '+(idx+1)+', '+item.market+'?'};
  }
  if(!pending.parts){
   if(!answer)return {message:'Which indicators and periods should I compare?'};
   const body=answer.replace(/^using /,'');
   const goal=body==='my study goal'?studyGoal:null;
   const steps=goal?[]:comparisonStudies(body);
   if(!steps)return {message:'Give exact studies and periods. Earlier targets retained.'};
   remember();pending.awaitingMain=false;pending.goal=goal;pending.parts=steps;
   return completeComparison();
  }
  if(!pending.limit){
   const m=/^(?:within )?([a-z0-9 -]{1,45}) bars?$/.exec(answer||'');
   const k=m&&(/^[1-9]\d{0,2}$/.test(m[1])?Number(m[1]):wholeWords(m[1]));
   if(!k||k>999)return {message:'What maximum adjustment per study, in bars?'};
   remember();pending.limit=k;answer=null;
  }
  if(H.busy())return {message:'Page busy. Say resume comparison planning when ready.'};
  if(answer&&answer!=='resume comparison planning')return {message:'Say resume comparison planning to continue.'};
  const targets=pending.targets.map(x=>'show '+x.market+' '+x.frame);
  if(targets.some(x=>!draftTarget(x)))return stop('Check each market and interval. No draft started.');
  if(pending.lock&&!targets.includes(pending.active))return {message:'Missing locked chart, '+pending.active.slice(5)+'. Request retained. '+(targets.length<4?'Add it or replace a panel.':'Choose a panel to replace.')};
  let parts=pending.parts;
  if(pending.goal){
   const frame=pending.targets[0].frame,minutes={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
   const convert=to=>pending.goal.steps.map(x=>{
    const [,type,n]=x.split(' ');
    return draftStep('add '+type+' '+Number(n)*minutes[pending.goal.frame]/minutes[to]);
   });
   parts=convert(frame);
   if(parts.includes(null)){
    pending.awaitingMain=true;
    const failed=pending.goal.steps.filter((_,i)=>!parts[i]).map(x=>x.slice(4));
    const options=Object.keys(minutes).filter(tf=>!convert(tf).includes(null)&&
     updateTargets(pending.targets.map((x,i)=>i?{...x}:{...x,frame:tf}),true));
    return {message:'Cannot convert '+failed.join(', ')+' exactly from '+pending.goal.frame+' to '+frame+'. '+
     (options.length?'Compatible main intervals: '+options.join(', ')+'. Choose a main interval.':
      'No compatible main interval with these targets and locks. Change another panel or replace the studies.')};
   }
  }
  clarification=null;
  voiceSetup={at:pending.at,base:targets[0],panels:targets.slice(1),parts,past:[],future:[]};
  const result=compose('balance voice tradeoffs within '+pending.limit+' bars'+(pending.goal?' protecting goal':'')+(pending.lock?' keeping active chart':''));
  if(!voiceSetup?.tradeoffs&&!voiceSetup?.diagnosis){voiceSetup=null;return result;}
  return {message:'Draft ready. '+result.message};
 }
 // Call-local chart samples contain only verified targets and normalized studies.
 const samples=new Map();
 let sampleRevision=0,refreshRoute=null,intervalTrip=null;
 const sampleUnits={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
 function namedComparisonRebase(second,checked,session,spent,now){
  if(!second)return {error:'Save a comparison checkpoint first.'};
  if(now<second.at||now>=second.end)return {error:'Comparison checkpoint expired. Verify the charts again.'};
  const prior=second.group;
  const byId=new Map(checked.map(x=>[x.id,x]));
  const selected=second.best.rows.map(row=>byId.get(row.x.id));
  if(selected.some((x,i)=>!x||x.drift||x.sample.base!==second.best.rows[i].x.sample.base))
   return {error:'Verify the original checkpoint charts before refreshing.'};
  const room=session.limit-spent-checked.reduce((sum,x)=>sum+x.steps.length,0);
  const completed=second.best.rows.reduce((sum,row,i)=>sum+row.steps.filter(step=>selected[i].observed.includes(step)).length,0);
  const limit=Math.min(prior.limit-(second.spent-prior.start)-completed,room);
  const required=Object.fromEntries(selected.map(x=>[x.id,'require']));
  const {options}=alignedGroups(selected,session,limit,0,required);
  const best=options[0];
  if(!best)return {error:'The saved panels no longer fit the study intervals or indicator space.'};
  if(best.cost>limit)return {error:'Refreshing needs '+best.cost+' additions. Remaining budget, '+limit+'.'};
  const blocked=best.rows.find(({x,steps})=>steps.length&&(prior.rules?.[x.id]==='protect'||prior.combinedProtected?.includes(x.id)));
  if(blocked)return {error:'Protected sample '+blocked.x.id+' would need changes.'};
  const records=checked.map(x=>({x,at:x.checkedAt,observed:x.observed}));
  const group={...prior,records,spent,start:spent,origin:spent,limit,options:[best],fits:[best],ties:[best],chosen:best,proposal:null,pending:null};
  const remap=row=>row&&best.rows.find(r=>r.x.id===row.x.id);
  const lead=second.lead?{group,best,first:remap(second.lead.first),previous:remap(second.lead.previous)}:null;
  const end=Math.min(second.end,...records.map(r=>r.at+119999));
  if(now>=end)return {error:'Chart verification expired. Verify the charts again.'};
  return {snapshot:{group,best,lead,records,at:now,end,spent,focused:byId.get(second.focused?.id)}};
 }
 function copyComparisonCheckpoint(snapshot){
  const {group,best,lead}=snapshot;
  const rows=best.rows.map(r=>({...r,steps:r.steps.slice()})),copy={...best,rows};
  const replace=o=>o===best?copy:o;
  const records=snapshot.records.map(r=>({...r}));
  const plan={...group,records,options:group.options.map(replace),fits:group.fits.map(replace),ties:group.ties.map(replace),chosen:replace(group.chosen)};
  const row=r=>rows.find(item=>item.x===r?.x);
  return {...snapshot,records,group:plan,best:copy,lead:lead?{group:plan,best:copy,first:row(lead.first),previous:row(lead.previous)}:null};
 }
 function namedComparisonHandoffPreview(snapshot){
  const rows=namedComparisonCheckpointRows(snapshot);
  const pending=rows.filter(row=>row.steps.length);
  if(!pending.length)return {rows};
  const details=pending.map(({x,steps})=>x.sample.base.slice(5)+', add '+steps.map(step=>step.slice(4).toUpperCase()).join(', '));
  return {error:'Finish and verify these charts before previewing the next layout. '+details.join('. ')+'.'};
 }
 function namedComparisonHandoffSummary(snapshot,focused){
  const panels=namedComparisonCheckpointRows(snapshot);
  const unfinished=snapshot.best.rows.filter(row=>row.steps.length);
  const name=x=>x.sample.base.slice(5);
  const summary='Next layout, '+panels.map(row=>name(row.x)).join(', ')+'. Charts ready, '+
   (panels.length-unfinished.length)+' of '+panels.length+'. Remaining additions, '+snapshot.best.cost+'. ';
  if(!unfinished.length)return summary+'Preview the layout and approve it if the panels are correct.';
  const next=unfinished.find(row=>row.x===focused)||unfinished[0];
  const batch=next.steps.slice(0,7).map(step=>step.slice(4).toUpperCase());
  const approvals=unfinished.reduce((sum,row)=>sum+Math.ceil(row.steps.length/7),0);
  return summary+'Study approvals remaining, '+approvals+'. '+(next.x===focused?'Stay on ':'Next, open ')+name(next.x)+
   '. Next approval, add '+batch.join(', ')+'. Verify the chart before continuing.';
 }
 function namedComparisonSplitHandoff(first,second){
  const done=new Map(first.best.rows.map(r=>[r.x.id,new Set(r.steps)]));
  const conflicts=[],tasks=[];
  let shared=0,remaining=0;
  const labels=steps=>steps.map(step=>step.slice(4).toUpperCase()).join(', ');
  for(const {x,steps} of namedComparisonCheckpointRows(second)){
   const earlier=done.get(x.id)||new Set(),wanted=new Set(steps),name=x.sample.base.slice(5);
   const extra=[...earlier].filter(step=>!wanted.has(step));
   if(extra.length)conflicts.push(labels(extra)+' on '+name);
   const missing=[...wanted].filter(step=>!earlier.has(step));
   shared+=wanted.size-missing.length;
   remaining+=missing.length;
   if(missing.length)tasks.push('On '+name+', add '+labels(missing)+'.');
  }
  if(conflicts.length)return 'Incompatible order. The first plan would leave extra studies on shared charts, '+conflicts.join('. ')+'.';
  return 'After verifying the first plan, shared savings, '+shared+'. Remaining additions, '+remaining+'. '+
   (tasks.length?tasks.join(' '):'No further study edits needed.');
 }
 function namedComparisonSplitDependencies(saved,current){
  const prior=new Map(saved.best.rows.map(row=>[row.x.id,new Set(row.steps)]));
  const savedOnly=[],currentOnly=[];
  for(const {x,steps} of current.best.rows){
   const before=prior.get(x.id);
   if(!before)continue;
   const after=new Set(steps);
   const collect=(first,second,output)=>{
    const extra=[...first].filter(step=>!second.has(step)).map(step=>step.slice(4).toUpperCase());
    if(extra.length)output.push(extra.join(', ')+' on '+x.sample.base.slice(5));
   };
   collect(before,after,savedOnly);
   collect(after,before,currentOnly);
  }
  const savedFirst=!savedOnly.length,currentFirst=!currentOnly.length;
  let summary=savedFirst&&currentFirst?'Either layout can go first based on shared chart edits.':
   savedFirst?'Run the saved layout first.':currentFirst?'Run the current layout first.':
   'Neither order preserves both layouts without removing studies.';
  if(savedOnly.length)summary+=' Only the saved plan adds '+savedOnly.join('. ')+'.';
  if(currentOnly.length)summary+=' Only the current plan adds '+currentOnly.join('. ')+'.';
  return {savedFirst,currentFirst,summary};
 }
 function namedComparisonSplitWork(saved,current){
  const charts=new Map();
  let shared=0;
  for(const plan of [current,saved]){
   for(const {x,steps} of namedComparisonCheckpointRows(plan)){
    if(!charts.has(x.id))charts.set(x.id,{x,steps:new Set()});
    const edits=charts.get(x.id).steps;
    for(const step of new Set(steps)){
     if(edits.has(step))shared++;
     else edits.add(step);
    }
   }
  }
  const rows=Array.from(charts.values(),({x,steps})=>({x,steps:[...steps]}));
  return {rows,shared};
 }
 function namedComparisonSharedPanels(saved,current){
  const prior=new Map(saved.best.rows.map(row=>[row.x.id,row]));
  const rows=namedComparisonCheckpointRows(current).filter(row=>prior.has(row.x.id));
  if(rows.length<2)return {error:'At least two shared panels are needed for a preview.'};
  const ids=new Set(rows.map(row=>row.x.id));
  for(const {group} of [saved,current]){
   const required=new Set(group.namedIds||[]);
   if(group.required)required.add(group.required);
   for(const [id,rule] of Object.entries(group.rules||{}))if(rule==='require')required.add(Number(id));
   for(const id of required)if(!ids.has(id))return {error:'Required sample '+id+' is missing from the shared panels.'};
  }
  for(const {x,steps} of rows){
   const old=prior.get(x.id);
   if(x.drift||old.x.drift||old.x.sample.base!==x.sample.base)return {error:'Recheck sample '+x.id+' before previewing shared panels.'};
   if(steps.length||old.steps.length)return {error:'Shared sample '+x.id+' has pending additions. Finish and verify it first.'};
  }
  return {rows};
 }
 function namedComparisonUnionPlan(saved,current,option,rows,checked,spent,focused){
  const combinedIds=rows.map(r=>r.x.id);
  const rules=Object.fromEntries(checked.map(x=>[x.id,combinedIds.includes(x.id)?'require':'exclude']));
  const remaining=plan=>plan.group.limit-(plan.spent-plan.group.start);
  const limit=Math.min(remaining(saved),remaining(current));
  const cap=Math.min(saved.group.namedSwitchCap??Infinity,current.group.namedSwitchCap??Infinity);
  return {
   options:[option],fits:[option],ties:[option],rules,required:0,combinedIds,
   namedIds:current.group.namedIds.slice(),namedStart:focused?.id,namedSwitchCap:Number.isFinite(cap)?cap:null,
   limit,spent,start:spent,origin:spent,records:checked.map(x=>({x,observed:x.observed,at:x.checkedAt}))
  };
 }
 function namedComparisonUnion(saved,current,session){
  const charts=new Map();
  for(const snapshot of [current,saved]){
   for(const {x} of namedComparisonCheckpointRows(snapshot)){
    if(!charts.has(x.id))charts.set(x.id,x);
   }
  }
  const ids=[...charts.keys()];
  const required=Object.fromEntries(ids.map(id=>[id,'require']));
  const {options}=alignedGroups([...charts.values()],session,Infinity,0,required);
  const option=options[0];
  if(!option)return {error:'These layouts cannot be combined. Check distinct markets, compatible study intervals and available indicator space.'};
  return {option,rows:namedComparisonOrder(option,ids)};
 }
 function namedComparisonCheckpointRows({group,best,lead}){
  const rows=namedComparisonOrder(best,group.combinedIds||group.namedIds);
  if(lead?.best===best&&rows.includes(lead.first)){
   rows.splice(rows.indexOf(lead.first),1);
   rows.unshift(lead.first);
  }
  return rows;
 }
 function namedComparisonCheckpointDelta(saved,current){
  const before=namedComparisonCheckpointRows(saved),after=namedComparisonCheckpointRows(current);
  const panels=rows=>rows.map(r=>r.x.sample.base.slice(5));
  const edits=rows=>rows.flatMap(r=>r.steps.map(step=>r.x.sample.base.slice(5)+' '+step.slice(4).toUpperCase()));
  const changes=[];
  const compare=(oldList,newList,removed,added,same)=>{
   const lost=oldList.filter(item=>!newList.includes(item)),gained=newList.filter(item=>!oldList.includes(item));
   if(lost.length)changes.push(removed+', '+lost.join(', ')+'.');
   if(gained.length)changes.push(added+', '+gained.join(', ')+'.');
   if(!lost.length&&!gained.length)changes.push(same+'.');
  };
  const oldPanels=panels(before),newPanels=panels(after);
  compare(oldPanels,newPanels,'Panels removed','Panels added','Same panels');
  if(oldPanels.join('|')!==newPanels.join('|'))changes.push('Saved order, '+oldPanels.join(', ')+'. Current order, '+newPanels.join(', ')+'.');
  else changes.push('Panel order unchanged.');
  const coverage=plan=>[...plan.best.targets].map(span=>{
   const [kind,minutes]=span.split(' ');
   return kind.toUpperCase()+' over '+minutes+(minutes==='1'?' minute':' minutes');
  });
  compare(coverage(saved),coverage(current),'Planned coverage lost','Planned coverage gained','Planned coverage unchanged');
  compare(edits(before),edits(after),'No longer planned','New planned additions','Planned additions unchanged');
  return changes.join(' ');
 }
 function namedComparisonCheckpointSummary(snapshot){
  const {group,best,spent,focused}=snapshot;
  const rows=namedComparisonCheckpointRows(snapshot);
  const name=x=>x.sample.base.slice(5);
  const panels=rows.map(({x},i)=>'Panel '+(i+1)+', '+name(x)+(group.rules?.[x.id]==='protect'||group.combinedProtected?.includes(x.id)?', read only':''));
  const remaining=group.limit-(spent-group.start);
  return 'Saved comparison. '+panels.join('. ')+'. Saved focus, '+(focused?name(focused):'no verified chart')+
   '. Addition budget remaining, '+remaining+'. Additions needed, '+best.cost+'. '+
   (group.namedSwitchCap==null?'No switch limit.':'Switch limit, '+group.namedSwitchCap+'.');
 }
 function namedComparisonClosest(request,options,checked){
  const stale={error:'Verify the charts and request the substitute list again.'};
  const anchor=request.menu?.anchor??options[0]?.rows.find(r=>request.ids.includes(r.x.id))?.x.id;
  const verified=id=>checked.find(x=>x.id===id&&!x.drift);
  const removed=verified(request.ids.find(id=>id!==anchor));
  if(!options.length||!removed||!verified(anchor))return stale;
  const spans=x=>new Set(sampleSpans({base:x.sample.base,studies:x.observed}));
  const before=spans(removed),ranked=[];
  for(const [index,{rows}] of options.entries()){
   const replacement=verified(rows.find(r=>!request.ids.includes(r.x.id))?.x.id);
   if(!replacement||!rows.some(r=>r.x.id===anchor))return stale;
   const after=spans(replacement),common=[...after].filter(span=>before.has(span)).length;
   ranked.push({index,lost:before.size-common,gained:after.size-common});
  }
  const rank=(a,b)=>a.lost-b.lost||a.gained-b.gained;
  ranked.sort(rank);
  const ties=ranked.filter(row=>rank(row,ranked[0])===0);
  if(ties.length>1)return {error:'Equally close substitutes. Choose option '+ties.map(row=>row.index+1).join(' or ')+'.'};
  return {index:ranked[0].index};
 }
 function namedComparisonSubstituteDifference(request,choice,checked){
  const selected=choice.rows.map(r=>r.x.id);
  const verified=id=>checked.find(x=>x.id===id&&!x.drift);
  const anchor=verified(request.ids.find(id=>selected.includes(id)));
  const removed=verified(request.ids.find(id=>!selected.includes(id)));
  const replacement=verified(selected.find(id=>!request.ids.includes(id)));
  if(!anchor||!removed||!replacement)return 'Verify the charts and request the substitute list again.';
  const spans=x=>new Set(sampleSpans({base:x.sample.base,studies:x.observed}));
  const before=spans(removed),after=spans(replacement),kept=spans(anchor);
  const common=[],lost=[],retained=[];
  for(const span of before){
   if(after.has(span))common.push(span);
   else if(kept.has(span))retained.push(span);
   else lost.push(span);
  }
  const gained=[...after].filter(span=>!before.has(span));
  const list=items=>items.map(span=>{
   const [kind,minutes]=span.split(' ');
   return kind.toUpperCase()+' over '+minutes+(minutes==='1'?' minute':' minutes');
  }).join(', ')||'none';
  const name=x=>x.sample.base.slice(5);
  return 'Replacing '+name(removed)+' with '+name(replacement)+'. Shared studies, '+list(common)+
   '. Lost from the pair, '+list(lost)+'. '+(retained.length?'Still on '+name(anchor)+', '+list(retained)+'. ':'')+
   'Gained on '+name(replacement)+', '+list(gained)+'.';
 }
 function namedComparisonSubstitutes(request,anchorId,checked,session,focused,room){
  const {ids,limit,cap,protectedId}=request;
  if(!ids.includes(anchorId)||(protectedId&&protectedId!==anchorId))return [];
  const original=checked.filter(x=>ids.includes(x.id)&&!x.drift);
  const anchor=original.find(x=>x.id===anchorId);
  if(!anchor||original.length!==2)return [];
  const markets=new Set(original.map(x=>x.sample.base.split(' ')[1]));
  const rules=protectedId?{[protectedId]:'protect'}:{},choices=[];
  for(const candidate of checked){
   if(candidate.drift||markets.has(candidate.sample.base.split(' ')[1]))continue;
   const {fits}=alignedGroups([anchor,candidate],session,Math.min(limit,room),anchorId,rules);
   const option=fits[0];
   if(option&&(cap==null||namedComparisonSwitches(option,focused)<=cap))choices.push(option);
  }
  return choices.sort((a,b)=>a.cost-b.cost||namedComparisonSwitches(a,focused)-namedComparisonSwitches(b,focused));
 }
 function namedComparisonMistakeSummary(events){
  const groups=new Map(),reports=[];
  for(const event of events){
   const id=JSON.stringify([event.key,event.kind,event.market||'']);
   groups.set(id,{latest:event,count:(groups.get(id)?.count||0)+1});
  }
  for(const {latest,count} of groups.values()){
   if(count<2)continue;
   const {key,kind,market,needed,allowed}=latest;
   const pair=key.split('|').map(base=>base.replace(/^show /,'')).join(' and ');
   if(kind==='protection'){
    reports.push(pair+'. Keeping '+market+' unchanged blocked '+count+' requests.');
   }else{
    const gap=needed-allowed,switches=kind==='switches';
    const unit=switches?(gap===1?'switch':'switches'):(gap===1?'addition':'additions');
    reports.push(pair+'. The '+(switches?'switch limit':'addition budget')+' was too low '+count+
     ' times. Last time you needed '+needed+' and allowed '+allowed+', short by '+gap+' '+unit+'.');
   }
  }
  return reports.join(' ')||'No repeated comparison mistakes in this review.';
 }
 function namedComparisonRoutineFilter(trials,protectedId){
  const matches=[],reasons=[];
  for(const trial of trials){
   const row=trial.best?.rows?.find(r=>r.x.id===protectedId);
   const blocker=trial.error||(trial.tied?'Multiple layouts tied.':!row?'Chart missing from the layout.':
    row.steps.length?'Would add '+row.steps.map(step=>step.slice(4).toUpperCase()).join(', ')+'.':'');
   if(blocker)reasons.push('Routine '+trial.number+'. '+blocker);
   else matches.push(trial);
  }
  if(matches.length)return {matches};
  return {error:reasons.length?'No routine keeps sample '+protectedId+' unchanged. '+reasons.join(' '):'No repeated routines for this comparison.'};
 }
 function namedComparisonTrial(recipe,ids,checked,session,focused,room){
  const rules={},limit=Math.min(recipe.limit,room);
  for(const id of ids)rules[id]='require';
  if(!recipe.extras)for(const x of checked)if(!ids.includes(x.id))rules[x.id]='exclude';
  let {options,fits}=alignedGroups(checked,session,limit,0,rules);
  if(recipe.protectedMarket){
   const keep=namedComparisonMarket(recipe.protectedMarket,checked,focused);
   if(keep.error)return keep;
   if(!ids.includes(keep.id))return {error:'Choose one of the two named charts to keep unchanged.'};
   const eligible=namedComparisonProtection(options,keep.id);
   if(!eligible.length)return {error:namedComparisonProtectionAdvice(options,keep.id)};
   options=eligible;
   fits=namedComparisonProtection(fits,keep.id);
  }
  if(!fits.length)return {error:namedComparisonGap(options,limit,room)};
  if(recipe.cap!=null){
   fits=fits.filter(option=>namedComparisonSwitches(option,focused)<=recipe.cap);
   if(!fits.length)return {error:namedComparisonTravelAdvice(options.filter(o=>o.cost<=room),limit,recipe.cap,focused)};
  }
  const ties=namedComparisonPreference(fits,focused);
  return {best:ties[0],tied:ties.length>1};
 }
 function namedComparisonAlternatives(history,key){
  const matches=history.filter(entry=>entry.key===key).reverse();
  const groups=new Map();
  for(const recipe of matches){
   const {lead,protectedMarket,limit,cap,extras}=recipe;
   const signature=JSON.stringify([lead,protectedMarket,limit,cap,extras]);
   if(!groups.has(signature))groups.set(signature,{recipe,count:0,total:matches.length});
   groups.get(signature).count++;
  }
  return [...groups.values()].filter(group=>group.count>=2).sort((a,b)=>b.count-a.count);
 }
 function namedComparisonRecipe(history,key){
  const matching=history.filter(entry=>entry.key===key);
  const fields=['lead','protectedMarket','limit','cap','extras'];
  let recipe=null,count=0;
  for(const entry of matching){
   const votes=matching.filter(other=>fields.every(field=>entry[field]===other[field])).length;
   if(votes>count){recipe=entry;count=votes;}
  }
  const total=matching.length;
  return {recipe:count>=2&&count>total/2?recipe:null,count,total};
 }
 function namedComparisonPattern(ids,checked,protectedId){
  const bases=ids.map(id=>checked.find(x=>x.id===id&&!x.drift)?.sample.base);
  if(bases.length!==2||!bases[0]||!bases[1]||bases[0]===bases[1])return {key:'',lead:'',protectedMarket:''};
  const lead=bases[0].split(' ')[1];
  const protectedMarket=bases[ids.indexOf(protectedId)]?.split(' ')[1]||'';
  return {key:bases.slice().sort().join('|'),lead,protectedMarket};
 }
 function namedComparisonOrigins(best,ids){
  const rows=namedComparisonOrder(best,ids),sources=new Map(),reasons=[];
  const describe=(x,step)=>x.sample.base.split(' ')[1]+' '+step.slice(4).toUpperCase();
  for(const {x} of rows){
   sampleSpans({base:x.sample.base,studies:x.observed}).forEach((span,i)=>{
    if(!sources.has(span))sources.set(span,new Set());
    sources.get(span).add(describe(x,x.observed[i]));
   });
  }
  for(const {x,steps} of rows){
   sampleSpans({base:x.sample.base,studies:steps}).forEach((span,i)=>{
    const matches=sources.get(span),target=describe(x,steps[i]);
    const reason=matches?[...matches].join(' and ')+' require'+(matches.size===1?'s':'')+' '+target:'Saved goal only, add '+target;
    reasons.push(reason+' for '+span.split(' ')[1]+' minutes.');
   });
  }
  return reasons.length?reasons.join(' '):'No additions needed for this comparison.';
 }
 function namedComparisonOrder(best,ids){
  if(!ids?.length)return best.rows.slice();
  const rank=id=>ids.includes(id)?ids.indexOf(id):ids.length;
  return best.rows.slice().sort((a,b)=>rank(a.x.id)-rank(b.x.id));
 }
 function namedComparisonMarket(name,checked,focused){
  const label=String(name||'').trim().toLowerCase();
  const [key,frame]=label.split(' at ');
  if(label!==key&&(!sampleUnits[frame]||label!==key+' at '+frame))return {error:'Choose a supported chart interval.'};
  if(key==='this chart'){
   if(!focused||!checked.includes(focused)||focused.drift)return {error:'Focus a verified chart in this review first.'};
   if(frame&&focused.sample.base.split(' ')[2]!==frame)return {error:'The focused chart is not at '+frame+'.'};
   return {id:focused.id};
  }
  if(!['gold','silver','oil','eurusd','gbpusd'].includes(key))return {error:'Choose a verified market or this chart.'};
  const matches=checked.filter(x=>{
   const [,market,interval]=x.sample.base.split(' ');
   return market===key&&(!frame||interval===frame);
  });
  if(!matches.length)return {error:'No verified sample for '+label+' in this review.'};
  if(matches.length>1)return {error:'Multiple samples for '+label+', '+matches.map(x=>x.id).join(', ')+'. Specify the interval or focus the intended chart and say this chart.'};
  if(matches[0].drift)return {error:'Recheck the changed '+key+' chart before comparing.'};
  return {id:matches[0].id};
 }
 function sampleSpans(chart){
  const unit=sampleUnits[chart.base.split(' ')[2]];
  return chart.studies.map(step=>{
   const [,type,n]=step.split(' ');
   return type+' '+Number(n)*unit;
  });
 }
 function namedComparisonStarts(request,checked,session,room){
  const {ids,limit,cap,protectedId,extras}=request,rules={};
  for(const id of ids)rules[id]='require';
  if(!extras)for(const x of checked)if(!ids.includes(x.id))rules[x.id]='exclude';
  const {options}=alignedGroups(checked,session,Math.min(limit,room),0,rules);
  const eligible=namedComparisonProtection(options,protectedId);
  if(protectedId&&!eligible.length)return namedComparisonProtectionAdvice(options,protectedId);
  const fits=eligible.filter(o=>o.cost<=Math.min(limit,room));
  if(!fits.length)return namedComparisonGap(eligible,limit,room);
  const starts=[];
  for(const x of checked){
   const choices=fits.filter(o=>cap==null||namedComparisonSwitches(o,x)<=cap);
   const [best]=namedComparisonPreference(choices,x);
   if(best)starts.push({x,cost:best.cost,name:x.sample.base.split(' ')[1],order:ids.includes(x.id)?ids.indexOf(x.id):ids.length,coverage:best.rows.length,switches:namedComparisonSwitches(best,x)});
  }
  if(!starts.length)return 'No starting chart meets the switch limit. Minimum chart switches, '+Math.min(...fits.map(o=>Math.max(0,o.visits-1)))+'.';
  return starts.sort((a,b)=>b.coverage-a.coverage||a.switches-b.switches||a.cost-b.cost||a.order-b.order);
 }
 function namedComparisonDuration(best,focused,model){
  let duration=model.approval+namedComparisonSwitches(best,focused)*model.travel;
  for(const row of best.rows)for(let n=row.steps.length;n>0;n-=7){
   const count=Math.min(n,7);
   duration+=model.stage?.(count)||model.approval+count*model.addition;
  }
  return duration;
 }
 function namedComparisonHandoffStart(snapshot,focused,now,rates){
  const charts=snapshot.best.rows.filter(row=>row.steps.length).map(row=>row.x);
  if(!charts.length)return {error:'No chart edits remain for the next layout.'};
  // Every unfinished chart saves one switch, so all share the same best travel time.
  const start=charts.includes(focused)?focused:charts[0];
  const timing=namedComparisonHandoffTiming(snapshot,start,now,rates);
  if(timing.error)return timing;
  if(start===focused||charts.length===1)return {x:start};
  return {error:'Equal starts for the next layout. Choose '+charts.map(x=>x.sample.base.split(' ')[1]+' at '+x.frame).join(' or ')+'.'};
 }
 function namedComparisonHandoffTiming(snapshot,focused,now,rates){
  const rows=snapshot.best.rows.filter(r=>r.steps.length);
  const work={rows,visits:rows.length},cap=snapshot.group.namedSwitchCap??Infinity;
  const remaining=snapshot.end-now;
  if(remaining<=0)return {error:'The next layout deadline has expired.'};
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  const price=x=>{
   const switches=namedComparisonSwitches(work,x);
   const duration=rates.length?Math.max(...rates.map(model=>namedComparisonDuration(work,x,model))):null;
   return {switches,duration,ok:switches<=cap&&(duration==null||duration<=remaining)};
  };
  const {switches,duration,ok}=price(focused);
  const summary='Chart switches, '+switches+'. ';
  if(!ok){
   const reasons=[];
   if(switches>cap)reasons.push('Switch limit exceeded by '+(switches-cap)+'.');
   if(duration>remaining)reasons.push('Short by '+time(duration-remaining)+'.');
   const alternatives=rows.filter(r=>r.x!==focused&&price(r.x).ok).map(r=>r.x.sample.base.split(' ')[1]+' at '+r.x.frame);
   return {error:summary+reasons.join(' ')+(alternatives.length?' Start on '+alternatives.join(' or ')+'.':' No other starting chart resolves this.')};
  }
  return {summary:summary+(duration==null?'No timing model available.':'Estimated finish in '+time(duration)+' including layout approval. Time to spare, '+time(remaining-duration)+'.')};
 }
 function namedComparisonSplitCandidates(saved,current,checked,now,rates){
  const order=namedComparisonSplitDependencies(saved,current);
  if(!order.savedFirst&&!order.currentFirst)return order.summary;
  const candidates=[];
  for(const x of checked){
   if(x.drift)continue;
   for(const [allowed,first,second,label] of [[order.savedFirst,saved,current,'saved'],[order.currentFirst,current,saved,'current']]){
    if(!allowed)continue;
    const estimate=namedComparisonSplitEstimate(first,second,x,rates,now);
    if(!estimate.blocked)candidates.push({x,label,margin:estimate.margin,switches:estimate.switches});
   }
  }
  if(!candidates.length)return 'No verified starting chart meets both switch limits.';
  candidates.sort((a,b)=>b.margin-a.margin||a.switches-b.switches||a.x.id-b.x.id);
  const {margin,switches}=candidates[0];
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  if(margin<0)return 'No starting chart meets both deadlines. Best route is short by '+time(-margin)+'.';
  return candidates.filter(c=>c.margin===margin&&c.switches===switches);
 }
 function namedComparisonSplitChoice(saved,current,checked,now,rates,focused){
  const best=namedComparisonSplitCandidates(saved,current,checked,now,rates);
  if(typeof best==='string')return {error:best};
  const charts=[...new Set(best.map(c=>c.x))];
  if(charts.includes(focused))return {x:focused};
  if(charts.length===1)return {x:charts[0]};
  return {error:'Equal split starts. Choose '+charts.map(x=>x.sample.base.split(' ')[1]+' at '+x.frame).join(' or ')+'.'};
 }
 function namedComparisonSplitStart(saved,current,checked,now,rates){
  const best=namedComparisonSplitCandidates(saved,current,checked,now,rates);
  if(typeof best==='string')return best;
  const {margin,switches}=best[0];
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  const choices=[...new Set(best.map(c=>c.x))].map(x=>{
   const plans=best.filter(c=>c.x===x);
   return 'Start on '+x.sample.base.split(' ')[1]+', sample '+x.id+', '+(plans.length===2?'either':plans[0].label)+' layout first.';
  });
  return choices.join(' ')+' Chart switches, '+switches+'. '+(margin==null?'No timing model available.':'Deadline margin, '+time(margin)+'.');
 }
 function namedComparisonSplitEstimate(first,second,focused,rates,now){
  const initial=first.best.rows.filter(r=>r.steps.length);
  const done=new Map(initial.map(r=>[r.x.id,new Set(r.steps)]));
  const pending=second.best.rows.map(({x,steps})=>({x,steps:steps.filter(step=>!done.get(x.id)?.has(step))})).filter(r=>r.steps.length);
  const work={rows:initial,visits:initial.length},later={rows:pending,visits:pending.length};
  const exits=initial.length>1?initial.filter(r=>r.x!==focused):initial;
  const last=exits.find(r=>pending.some(p=>p.x.id===r.x.id))||exits[0];
  const exitChart=last?.x||focused;
  const endFocus=pending.find(p=>p.x.id===exitChart?.id)?.x||exitChart;
  const firstTrips=namedComparisonSwitches(work,focused),secondTrips=namedComparisonSwitches(later,endFocus);
  const switches=firstTrips+secondTrips;
  const excess=[];
  if(firstTrips>(first.group?.namedSwitchCap??Infinity))excess.push('First layout needs '+firstTrips+' switches, limit '+first.group.namedSwitchCap+'.');
  if(secondTrips>(second.group?.namedSwitchCap??Infinity))excess.push('Second layout needs '+secondTrips+' switches, limit '+second.group.namedSwitchCap+'.');
  if(excess.length)return {blocked:true,summary:excess.join(' '),margin:null};
  const route=(last?'Finish first edits on sample '+last.x.id+'. ':'')+'Chart switches, '+switches+'. ';
  if(!rates.length)return {summary:route+'No timing model available.',margin:null,switches};
  let firstMs=0,totalMs=0;
  for(const model of rates){
   const elapsed=namedComparisonDuration(work,focused,model);
   firstMs=Math.max(firstMs,elapsed);
   totalMs=Math.max(totalMs,elapsed+namedComparisonDuration(later,endFocus,model));
  }
  const a=first.end-now-firstMs,b=second.end-now-totalMs;
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  const status=ms=>ms<0?'short by '+time(-ms):'margin '+time(ms);
  return {summary:route+'First layout in '+time(firstMs)+', '+status(a)+'. Both layouts in '+time(totalMs)+', '+status(b)+'.',margin:Math.min(a,b),switches};
 }
 function namedComparisonSplitRoute(rows,focused,rates){
  const route=rows.filter(r=>r.steps.length).sort((a,b)=>Number(b.x===focused)-Number(a.x===focused)||
   b.steps.length-a.steps.length||a.x.id-b.x.id);
  const work={rows:route,visits:route.length};
  const switches=namedComparisonSwitches(work,focused);
  const approvals=route.reduce((n,r)=>n+Math.ceil(r.steps.length/7),0);
  const order=route.length?'Verify in order, '+route.map(r=>r.x.sample.base.split(' ')[1]+' on sample '+r.x.id).join(', then ')+'.':'No chart edits needed.';
  const summary=order+' Chart switches, '+switches+'. Study approvals, '+approvals+'. Two layout approvals. ';
  if(!rates.length)return summary+'No timing model available.';
  const ms=Math.max(...rates.map(model=>namedComparisonDuration(work,focused,model)+model.approval));
  return summary+'Slowest total estimate, '+(ms===1000?'1 second':ms/1000+' seconds')+'.';
 }
 function namedComparisonSplitTiming(saved,current,now,rates){
  if(saved.best.cost||current.best.cost)return 'Verify the remaining chart changes before scheduling both layouts.';
  if(!rates.length)return 'No timing model available to estimate both layout approvals.';
  const approval=Math.max(...rates.map(r=>r.approval));
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  const margin=(first,second)=>Math.min(first.end-now-approval,second.end-now-2*approval);
  const a=margin(saved,current),b=margin(current,saved);
  const describe=ms=>ms<0?'short by '+time(-ms):'margin '+time(ms);
  const details=' Two approvals take '+time(2*approval)+'. Saved first, '+describe(a)+'. Current first, '+describe(b)+'.';
  if(Math.max(a,b)<0)return 'Neither order meets both deadlines.'+details;
  return (a===b?'Either layout can go first.':a>b?'Approve the saved layout first.':'Approve the current layout first.')+details;
 }
 function namedComparisonUnionPace(group,best,focused,now,rates){
  if(!rates.length||!group.model)return 'No timing model for this combined plan.';
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  const durations=rates.map(model=>namedComparisonDuration(best,focused,model));
  const slow=Math.max(...durations),index=durations.indexOf(slow);
  const margin=group.model.end-now-slow;
  const estimates=durations.map((ms,i)=>'Model '+(i+1)+', '+time(ms)+' remaining.').join(' ');
  let change='';
  if(durations.length>1){
   if(durations.every(ms=>ms===slow))change=' Both models now agree.';
   else change=(durations[group.unionSlowIndex]===slow?' Slower model unchanged, ':' Slower model changed to ')+(index+1)+'.';
  }
  return estimates+change+(margin<0?' Short by '+time(-margin):' Time to spare, '+time(margin))+'.';
 }
 function namedComparisonUnionSchedule(saved,current,rates,option,focused){
  if(!rates.length)return null;
  const durations=rates.map(model=>namedComparisonDuration(option,focused,model));
  const {stage,...model}=rates[durations.indexOf(Math.max(...durations))];
  return {...model,end:Math.min(saved.end,current.end)};
 }
 function namedComparisonUnionTime(saved,current,option,focused,now,rates){
  const cap=Math.min(saved.group.namedSwitchCap??Infinity,current.group.namedSwitchCap??Infinity);
  const switches=namedComparisonSwitches(option,focused);
  if(switches>cap)return {error:'Combined comparison needs '+switches+' chart '+(switches===1?'switch':'switches')+'. The tighter switch limit is '+cap+'.'};
  const remaining=Math.min(saved.end,current.end)-now;
  if(remaining<=0)return {error:'The earlier comparison deadline has expired.'};
  const summary='Chart switches, '+switches+'.'+(Number.isFinite(cap)?' Switch limit, '+cap+'.':'');
  if(!rates.length)return {summary:summary+' No timing model available.'};
  const duration=Math.max(...rates.map(model=>namedComparisonDuration(option,focused,model)));
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  const timing='Slowest estimate, '+time(duration)+' including layout approval.';
  if(duration>remaining)return {error:timing+' Short by '+time(duration-remaining)+' against the earlier deadline.'};
  return {summary:summary+' '+timing+' Time to spare, '+time(remaining-duration)+'.'};
 }
 function namedComparisonCheckpointRace(saved,current,focused,now,model){
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  const describe=(label,{best,end})=>{
   const duration=namedComparisonDuration(best,focused,model);
   const margin=end-now-duration;
   const summary=label+', '+best.rows.length+' charts and '+best.targets.size+' study periods. Estimated '+time(duration)+
    (margin<0?', short by '+time(-margin):', time to spare, '+time(margin))+'.';
   return {duration,margin,summary};
  };
  const a=describe('Saved checkpoint',saved),b=describe('Current plan',current);
  const difference=a.duration-b.duration;
  const speed=difference===0?'Both take the same time.':(difference>0?'Current plan':'Saved checkpoint')+' is faster by '+time(Math.abs(difference))+'.';
  const fit=a.margin<0?(b.margin<0?'Neither fits.':'Only the current plan fits.'):(b.margin<0?'Only the saved checkpoint fits.':'Both fit.');
  return [a.summary,b.summary,speed,fit].join(' ');
 }
 function namedComparisonCheckpointTiming(snapshot,focused,now,model){
  const {best,end,at}=snapshot;
  if(now<at||now>=end)return 'Checkpoint timing expired. Verify the charts again.';
  const saved=namedComparisonSwitches(best,snapshot.focused),current=namedComparisonSwitches(best,focused);
  const remaining=end-now;
  const time=ms=>ms===1000?'1 second':ms/1000+' seconds';
  const status='Checkpoint valid for '+time(remaining)+'. Chart switches now, '+current+'. When saved, '+saved+'. ';
  if(!model)return status+'No timing model saved.';
  const duration=namedComparisonDuration(best,focused,model);
  return status+'Estimated finish in '+time(duration)+' including layout approval. '+
   (duration<=remaining?'Time to spare, '+time(remaining-duration)+'.':'Short by '+time(duration-remaining)+'.');
 }
 function namedComparisonChooseStart(request,checked,session,room,name){
  const market=namedComparisonMarket(name,checked);
  if(market.error)return market;
  const starts=namedComparisonStarts(request,checked,session,room);
  if(typeof starts==='string')return {error:starts};
  const chosen=starts.find(s=>s.x.id===market.id);
  if(chosen)return {x:chosen.x};
  return {error:'Starting on '+name+' exceeds the switch limit. Choose '+starts.map(s=>s.name+' at '+s.x.frame).join(' or ')+'.'};
 }
 function namedComparisonBestStart(request,checked,session,room,focused){
  const starts=namedComparisonStarts(request,checked,session,room);
  if(typeof starts==='string')return {error:starts};
  const [best]=starts;
  const ties=starts.filter(s=>s.coverage===best.coverage&&s.switches===best.switches&&s.cost===best.cost);
  if(ties.some(s=>s.x===focused))return {x:focused};
  if(ties.length===1)return {x:best.x};
  return {error:'Equal starting charts. Choose '+ties.map(s=>s.name+' at '+s.x.frame).join(' or ')+'.'};
 }
 function namedComparisonRestart(request,checked,session,room){
  const starts=namedComparisonStarts(request,checked,session,room);
  if(typeof starts==='string')return starts;
  return 'Best coverage, '+starts[0].coverage+' charts. '+starts.map(s=>'Start on '+s.name+' for '+s.coverage+' charts with '+s.switches+(s.switches===1?' switch.':' switches.')).join(' ');
 }
 function namedComparisonMistakeHint(events,event){
  const prior=events.filter(e=>e.key===event.key&&e.kind===event.kind&&e.market===event.market).at(-1);
  if(!prior)return '';
  if(event.kind==='protection')return 'Repeated conflict with keeping '+event.market+' unchanged. ';
  const label=event.kind==='switches'?'switch limit':'addition budget';
  const before=prior.needed-prior.allowed,now=event.needed-event.allowed;
  const trend=now<before?'narrowed':now>before?'widened':'';
  return 'Repeated '+label+' shortfall. '+(trend?'The gap '+trend+' from '+before+' to '+now+'. ':'');
 }
 function namedComparisonRoutineTime(trials,focused,seconds,model){
  const budget=seconds*1000;
  const timed=trials.filter(t=>t.best).map(t=>({...t,duration:namedComparisonDuration(t.best,focused,model)}));
  if(!timed.length)return namedComparisonRecommend(trials,focused);
  const rank=(a,b)=>b.best.rows.length-a.best.rows.length||b.best.targets.size-a.best.targets.size||a.duration-b.duration;
  const fits=timed.filter(t=>t.duration<=budget).sort(rank);
  const time=ms=>ms===1000?'1 second':Math.ceil(ms)/1000+' seconds';
  if(!fits.length){
   const duration=Math.min(...timed.map(t=>t.duration));
   const fastest=timed.filter(t=>t.duration===duration);
   const who=fastest.length===1?'Routine '+fastest[0].number+' needs ':'Routines '+fastest.map(t=>t.number).join(' and ')+' each need ';
   return 'No routine fits. '+who+time(duration)+', short by '+time(duration-budget)+'.';
  }
  const first=fits[0],ties=fits.filter(t=>rank(t,first)===0);
  return (ties.length>1?'Exact tie between routines '+ties.map(t=>t.number).join(' and ')+'.':'Routine '+first.number+' fits best.')+
   ' Coverage, '+first.best.rows.length+' charts and '+first.best.targets.size+' study periods. Estimated '+time(first.duration)+' including layout approval.'+
   (ties.some(t=>t.tied)?' Multiple chart groups fit equally well.':'');
 }
 function namedComparisonRecommend(trials,focused){
  const rank=(a,b)=>a.switches-b.switches||a.best.cost-b.best.cost||
   b.best.rows.length-a.best.rows.length||b.best.targets.size-a.best.targets.size;
  const feasible=trials.filter(t=>t.best).map(t=>({...t,switches:namedComparisonSwitches(t.best,focused)})).sort(rank);
  if(!feasible.length)return 'No feasible routine for this pair.'+trials.map(t=>' Routine '+t.number+', '+t.error).join('');
  const first=feasible[0],ties=feasible.filter(t=>rank(t,first)===0);
  const title=ties.length>1?'Exact tie between routines '+ties.map(t=>t.number).join(' and ')+'.':'Easiest routine, '+first.number+'.';
  const {switches,best}=first;
  return title+' Chart switches, '+switches+'. Additions, '+best.cost+'. Coverage, '+best.rows.length+' charts and '+best.targets.size+' study periods.'+
   (ties.some(t=>t.tied)?' Multiple chart groups fit equally well.':'');
 }
 function namedComparisonRoutineDifference(alternatives){
  if(alternatives.length<2)return 'I need two different routines for this pair to compare them.';
  const [{recipe:first},{recipe:second}]=alternatives;
  const differences=[];
  for(const [label,a,b] of [
   ['First chart',first.lead,second.lead],
   ['Addition budget',first.limit,second.limit],
   ['Switch limit',first.cap??'no limit',second.cap??'no limit'],
   ['Protected chart',first.protectedMarket||'none',second.protectedMarket||'none'],
   ['Extra charts',first.extras?'allowed':'excluded',second.extras?'allowed':'excluded']
  ])if(a!==b)differences.push(label+', '+a+' versus '+b+'.');
  return differences.length?'Routine 1 versus routine 2. '+differences.join(' '):'The two routines have the same settings.';
 }
 function namedComparisonRecipeSummary(recipe,count,total){
  return 'In '+count+' of '+total+' requests for this pair, you led with '+recipe.lead+
   ' and allowed up to '+recipe.limit+(recipe.limit===1?' addition.':' additions.')+
   (recipe.cap==null?' No switch limit.':' Switch limit, '+recipe.cap+'.')+
   (recipe.protectedMarket?' Keep '+recipe.protectedMarket+' unchanged.':' Neither chart is protected.')+
   (recipe.extras?' Include other charts if they fit.':' Compare only this pair.');
 }
 function namedComparisonHabit(history,pattern,limit,cap){
  const matches=history.filter(item=>item.key===pattern.key);
  if(matches.length<2)return '';
  const advice=[];
  for(const [field,current,label] of [['cap',cap,'switch limit'],['limit',limit,'addition budget']]){
   const counts=new Map();
   for(const item of matches){
    const value=item[field];
    if(!Number.isInteger(value)||value<0)continue;
    const count=(counts.get(value)||0)+1;
    counts.set(value,count);
    if(count>matches.length/2){
     if(current==null||current>value)advice.push('Your usual '+label+' for this pair is '+value+'. '+(current==null?'This request leaves it open.':'This request allows '+current+'.'));
     break;
    }
   }
  }
  return advice.join(' ');
 }
 function namedComparisonCost(best,ids,focused){
  const named=best.rows.filter(r=>ids.includes(r.x.id)),extras=best.rows.filter(r=>!ids.includes(r.x.id));
  if(named.length!==2)return 'Choose a comparison containing both named markets first.';
  if(!extras.length)return 'Only the two named charts are selected. No extra work.';
  const observed=r=>sampleSpans({base:r.x.sample.base,studies:r.x.observed});
  const addedDurations=new Set(extras.flatMap(observed));
  for(const span of named.flatMap(observed))addedDurations.delete(span);
  let cross=0,direct=0,switches=0;
  for(const {x,steps} of named){
   const added=sampleSpans({base:x.sample.base,studies:steps}).filter(span=>addedDurations.has(span)).length;
   cross+=added;
   if(added&&added===steps.length&&x!==focused)switches++;
  }
  for(const {x,steps} of extras){
   direct+=steps.length;
   if(steps.length&&x!==focused)switches++;
  }
  return 'Extra work from here, '+(direct+cross)+(direct+cross===1?' addition':' additions')+' and '+switches+
   (switches===1?' chart switch. ':' chart switches. ')+direct+' on extra charts and '+cross+' on the named pair.';
 }
 function namedComparisonTravelAdvice(options,limit,cap,focused){
  const affordable=options.filter(o=>o.cost<=limit);
  if(!affordable.length)return 'No group fits the addition budget.';
  const minimum=Math.min(...affordable.map(o=>namedComparisonSwitches(o,focused)));
  const prefix='Minimum chart switches, '+minimum+'. ';
  const cheapest=Math.min(...options.filter(o=>namedComparisonSwitches(o,focused)<=cap).map(o=>o.cost));
  const extra=cost=>(cost-limit)+(cost-limit===1?' more addition':' more additions');
  if(cheapest<=limit)return prefix+'Current limits fit.';
  if(Number.isFinite(cheapest))return prefix+'Meeting the switch limit from here needs '+extra(cheapest)+'. No new selection.';
  const starts=options.filter(o=>o.visits-1<=cap);
  if(!starts.length)return prefix+'No starting chart meets the switch limit within this review. No new selection.';
  const cost=Math.min(...starts.map(o=>o.cost));
  const ids=[...new Set(starts.filter(o=>o.cost<=Math.max(cost,limit)).flatMap(o=>o.rows.filter(r=>r.steps.length).map(r=>r.x.id)))].sort((a,b)=>a-b);
  return prefix+'Start on sample '+ids.join(' or ')+(cost>limit?' with '+extra(cost):'')+' to meet the switch limit. No new selection.';
 }
 function namedComparisonSwitches(option,focused){
  return option.visits-Number(option.rows.some(r=>r.x===focused&&r.steps.length));
 }
 function namedComparisonPreference(fits,focused){
  const rank=(a,b)=>b.rows.length-a.rows.length||namedComparisonSwitches(a,focused)-namedComparisonSwitches(b,focused)||a.cost-b.cost||b.targets.size-a.targets.size;
  const best=[];
  for(const option of fits){
   const order=best.length?rank(option,best[0]):-1;
   if(order<0)best.length=0;
   if(order<=0)best.push(option);
  }
  return best;
 }
 function alignedGroups(checked,session,limit,required,rules={}){
  const goal=sampleSpans({base:'show goal '+session.goal.frame,studies:session.goal.steps});
  const options=[],entries=checked.map(x=>({x,have:new Set(sampleSpans({base:x.sample.base,studies:x.observed}))}));
  for(let mask=1;mask<1<<entries.length;mask++){
   const group=entries.filter((_,i)=>mask&(1<<i));
   if(group.length<2||new Set(group.map(r=>r.x.sample.base.split(' ')[1])).size!==group.length||
      required&&!group.some(r=>r.x.id===required))continue;
   const targets=new Set([...goal,...group.flatMap(r=>[...r.have])]);
   const rows=group.map(({x,have})=>{
    const steps=[];
    for(const label of targets){
     if(have.has(label))continue;
     const [kind,duration]=label.split(' '),bars=duration/sampleUnits[x.frame];
     if(!Number.isInteger(bars)||bars<1||bars>999)return null;
     steps.push('add '+kind+' '+bars);
    }
    return x.occupied+steps.length+(session.reserve||0)>11?null:{x,steps};
   });
   if(rows.includes(null)||rows.some(r=>rules[r.x.id]==='exclude'||rules[r.x.id]==='protect'&&r.steps.length)||
      Object.keys(rules).some(id=>rules[id]==='require'&&!rows.some(r=>r.x.id===Number(id))))continue;
   rows.sort((a,b)=>a.x.id-b.x.id);
   const cost=rows.reduce((n,r)=>n+r.steps.length,0);
   options.push({rows,cost,targets,ids:rows.map(r=>r.x.id).join(', '),visits:rows.filter(r=>r.steps.length).length});
  }
  const rank=(a,b)=>b.rows.length-a.rows.length||a.cost-b.cost||a.visits-b.visits||b.targets.size-a.targets.size;
  const fits=options.filter(o=>o.cost<=limit).sort(rank);
  return {options,fits,ties:fits.filter(o=>!rank(o,fits[0]))};
 }
 function namedComparisonSubstituteGuard(options,anchorId,focused){
  const choices=[];
  options.forEach((o,index)=>{
   if(o.rows.some(row=>row.x.id===anchorId&&!row.steps.length))
    choices.push({index,durations:o.targets.size,switches:namedComparisonSwitches(o,focused),cost:o.cost});
  });
  if(!choices.length)return {error:'No substitute keeps sample '+anchorId+' unchanged.'};
  const rank=(a,b)=>b.durations-a.durations||a.switches-b.switches||a.cost-b.cost;
  choices.sort(rank);
  const ties=choices.filter(choice=>rank(choice,choices[0])===0);
  if(ties.length>1)return {error:'Options '+ties.map(t=>t.index+1).join(' and ')+' tie while keeping sample '+anchorId+' unchanged. Choose a numbered substitute.'};
  return {index:choices[0].index};
 }
 function namedComparisonSubstituteFrontier(options,focused){
  if(!options.length)return 'Request the substitute list first.';
  const scores=options.map((o,i)=>({id:i+1,cost:o.cost,switches:namedComparisonSwitches(o,focused),durations:o.targets.size}));
  const dominates=(a,b)=>a.cost<=b.cost&&a.switches<=b.switches&&a.durations>=b.durations&&
   (a.cost<b.cost||a.switches<b.switches||a.durations>b.durations);
  const groups=new Map();
  for(const score of scores){
   if(scores.some(other=>dominates(other,score)))continue;
   const {id,cost,switches,durations}=score;
   const metrics='additions '+cost+', switches '+switches+', shared durations '+durations+'.';
   if(!groups.has(metrics))groups.set(metrics,[]);
   groups.get(metrics).push(id);
  }
  const lines=[...groups].map(([metrics,ids])=>(ids.length===1?'Option '+ids[0]:'Options '+ids.join(' and ')+' tie')+', '+metrics);
  return 'Best tradeoffs for fewer additions, fewer switches and more shared durations. '+lines.join(' ')+' No selection changed.';
 }
 function namedComparisonRetry(request,checked,session,focused,room){
  const {ids,limit,cap,protectedId,extras}=request;
  const rules={};
  for(const id of ids)rules[id]='require';
  if(!extras)for(const x of checked)if(!ids.includes(x.id))rules[x.id]='exclude';
  const {options}=alignedGroups(checked,session,room,0,rules);
  const eligible=namedComparisonProtection(options,protectedId);
  if(protectedId&&!eligible.length)return namedComparisonProtectionAdvice(options,protectedId);
  const candidates=eligible.filter(o=>o.cost<=room).map(o=>{
   const additions=Math.max(0,o.cost-limit);
   const switches=cap==null?0:Math.max(0,namedComparisonSwitches(o,focused)-cap);
   return {additions,switches,total:additions+switches};
  });
  if(!candidates.length)return namedComparisonGap(eligible,limit,room);
  candidates.sort((a,b)=>a.total-b.total||a.additions-b.additions);
  const {additions,switches}=candidates[0],changes=[];
  if(additions)changes.push(additions+' more addition'+(additions===1?'':'s')+', bringing the budget to '+(limit+additions));
  if(switches)changes.push(switches+' more switch'+(switches===1?'':'es')+', bringing the switch limit to '+(cap+switches));
  return (changes.length?'From here, allow '+changes.join(' and ')+'.':'The original limits now work from here.')+' No selection changed.';
 }
 function namedComparisonRefreshReport(saved,current,checked){
  const total=current.spent-saved.spent;
  if(!total)return 'No verified additions since the checkpoint.';
  const details=[];
  let credited=0;
  for(const x of checked){
   const baseline=saved.records.find(record=>record.x===x).observed;
   const added=x.observed.filter(step=>!baseline.includes(step));
   if(!added.length)continue;
   const scheduled=saved.best.rows.find(row=>row.x===x)?.steps||[];
   const shared=scheduled.filter(step=>added.includes(step));
   const separate=added.filter(step=>!scheduled.includes(step));
   credited+=shared.length;
   const labels=steps=>steps.map(step=>step.slice(4).toUpperCase()).join(', ');
   details.push('Sample '+x.id+', '+x.sample.base.slice(5)+'.');
   if(shared.length)details.push('Scheduled in the checkpoint, '+labels(shared)+'.');
   if(separate.length)details.push('Active plan only, '+labels(separate)+'.');
  }
  return 'Verified additions since saving, '+total+'. Count toward the checkpoint, '+credited+
   '. Active plan only, '+(total-credited)+'. '+details.join(' ')+' Checkpoint unchanged.';
 }
 function namedComparisonHandoffBudget(first,second,original,session,checked){
  const completed=first.spent-original.spent,remaining=second.best.cost;
  const credit=original.best.cost-remaining;
  const review=session.limit-first.spent-checked.reduce((sum,x)=>sum+x.steps.length,0)-remaining;
  const checkpoint=original.group.limit-(original.spent-original.group.start)-credit-remaining;
  return 'Verified since saving, '+completed+'. Shared additions credited, '+credit+'. First layout only, '+(completed-credit)+
   '. Remaining additions, '+remaining+'. Distinct additions through completion, '+(completed+remaining)+
   '. After completion, review budget left, '+review+'. Checkpoint budget left, '+checkpoint+
   '. Usable under both limits, '+Math.min(review,checkpoint)+'.';
 }
 function namedComparisonHandoffGuard(first,second,checked){
  if(first.group.pending||first.best.cost||first.best.rows.some(row=>row.steps.length))
   return 'Finish and verify the first layout before continuing.';
  const {group,best}=second,ids=new Set(best.rows.map(row=>row.x.id));
  const required=[...(group.namedIds||[]),...(group.combinedIds||[]),...(group.required?[group.required]:[])];
  for(const [id,rule] of Object.entries(group.rules||{}))if(rule==='require')required.push(Number(id));
  if(ids.size<2||ids.size!==best.rows.length||required.some(id=>!ids.has(id))||
   best.rows.some(({x})=>x.drift||!checked.includes(x)||group.rules?.[x.id]==='exclude'))
   return 'Second layout membership changed. Verify the original charts again.';
  for(const {x,steps} of best.rows){
   if(steps.length&&[first.group,group].some(g=>g.rules?.[x.id]==='protect'||g.combinedProtected?.includes(x.id)))
    return 'Protected sample '+x.id+' would need changes in the second layout.';
  }
  return '';
 }
 function namedComparisonRefreshBlocker(saved,current,session,checked,now){
  if(!saved)return 'Save a comparison checkpoint first.';
  if(now<saved.at||now>=saved.end)return 'Comparison checkpoint expired. Verify the charts again.';
  if(saved.records.length!==checked.length)return 'The verified chart list changed.';
  let added=0;
  for(const x of checked){
   const before=saved.records.find(record=>record.x===x);
   if(!before||x.drift||x.checkedAt<before.at)return 'Chart verification changed unexpectedly.';
   const delta=x.observed.slice();
   for(const step of before.observed){
    const index=delta.indexOf(step);
    if(index<0)return 'Original setting missing on sample '+x.id+', '+step.slice(4).toUpperCase()+'.';
    delta.splice(index,1);
   }
   if(!delta.length)continue;
   if([saved,current].some(({group})=>group.rules?.[x.id]==='protect'||group.combinedProtected?.includes(x.id)))
    return 'Protected sample '+x.id+' changed. Checkpoint retained.';
   const original=saved.best.rows.find(row=>row.x===x);
   const active=current.best.rows.some(row=>row.x===x);
   const allowed=new Set(original?original.steps:active?current.best.targets:[]);
   for(const step of delta){
    const target=original?step:sampleSpans({base:x.sample.base,studies:[step]})[0];
    if(before.observed.includes(step)||!allowed.delete(target))
     return 'Unexpected addition on sample '+x.id+', '+step.slice(4).toUpperCase()+'. Checkpoint retained.';
    added++;
   }
  }
  if(current.spent-saved.spent!==added||(session.extended||0)!==current.spent)
   return 'Review spending does not match the visible additions. Checkpoint retained.';
  return '';
 }
 function namedComparisonSplitGate(rows,session,room,saved,current){
  const blockers=[],total=rows.reduce((n,row)=>n+row.steps.length,0);
  if(total>room)blockers.push('Review budget short by '+(total-room)+'.');
  const plans=[saved,current];
  const edits=plans.map(plan=>new Map(plan.best.rows.map(row=>[row.x.id,new Set(row.steps)])));
  const exclusive=[false,false];
  for(const {x,steps} of rows){
   const short=x.occupied+(session.reserve||0)+steps.length-11;
   if(short>0)blockers.push('Sample '+x.id+' is short by '+short+(short===1?' slot':' slots')+' after reservations.');
   if(!steps.length)continue;
   if(plans.some(({group})=>group.rules?.[x.id]==='protect'||group.combinedProtected?.includes(x.id)))
    blockers.push('Protected sample '+x.id+' would need changes.');
   if(edits.every(map=>map.has(x.id))){
    for(let i=0;i<2;i++)if(steps.some(step=>!edits[1-i].get(x.id).has(step)))exclusive[i]=true;
   }
  }
  if(exclusive.every(Boolean))blockers.push('Both orders would change shared charts needed by the other plan. Check split comparison risks.');
  return blockers.join(' ');
 }
 function namedComparisonSplitCapacity(rows,session,room,saved,current){
  const reserve=session.reserve||0,total=rows.reduce((sum,row)=>sum+row.steps.length,0);
  const report=['Distinct additions, '+total+'. Review budget remaining, '+room+'.'];
  if(total>room)report.push('Review budget short by '+(total-room)+'.');
  for(const {x,steps} of rows){
   const free=11-x.occupied-reserve,remaining=free-steps.length;
   const protectedChart=[saved,current].some(({group})=>group.rules?.[x.id]==='protect'||group.combinedProtected?.includes(x.id));
   report.push('Sample '+x.id+', '+x.sample.base.slice(5)+'. Additions, '+steps.length+'. '+
    (remaining<0?'Slots short by '+(-remaining):'Slots left after additions, '+remaining)+'.');
   if(protectedChart&&steps.length)report.push('Protected chart. Blocked additions, '+steps.map(step=>step.slice(4).toUpperCase()).join(', ')+'.');
  }
  if(reserve)report.push('Reserved slots per chart, '+reserve+'.');
  return report.join(' ');
 }
 function namedComparisonSharedConflicts(saved,current){
  const prior=new Map(saved.best.rows.map(row=>[row.x.id,row.steps]));
  const labels=steps=>steps.map(step=>step.slice(4).toUpperCase()).join(', ');
  const protectedIn=(group,id)=>group.rules?.[id]==='protect'||group.combinedProtected?.includes(id);
  const reports=[];
  for(const {x,steps} of current.best.rows){
   const earlier=prior.get(x.id);
   if(!earlier)continue;
   const shared=steps.filter(step=>earlier.includes(step));
   const details=[];
   if(shared.length)details.push('Both plans need '+labels(shared)+'.');
   const exclusive=(source,other,group,only)=>{
    if(!only.length)return;
    details.push('The '+source+' plan would add '+labels(only)+(protectedIn(group,x.id)?
     ' to a chart protected by the '+other+' plan.':' outside the '+other+' plan.'));
   };
   exclusive('saved','current',current.group,earlier.filter(step=>!steps.includes(step)));
   exclusive('current','saved',saved.group,steps.filter(step=>!earlier.includes(step)));
   if(details.length)reports.push('Sample '+x.id+', '+x.sample.base.slice(5)+'. '+details.join(' '));
  }
  return reports.length?reports.join(' ')+' Recheck shared charts after changes.':'No outstanding additions on shared charts.';
 }
 function namedComparisonUnionSafeguards(saved,current,option){
  const protectedIds=new Set();
  for(const {x} of option.rows){
   if([saved,current].some(({group})=>group.rules?.[x.id]==='protect'||group.combinedProtected?.includes(x.id)))protectedIds.add(x.id);
  }
  return [...protectedIds];
 }
 function namedComparisonUnionProtection(group){
  const ids=group.combinedProtected||[];
  if(!ids.length)return 'No protected charts in this combined comparison.';
  const charts=ids.map(id=>{
   const record=group.records.find(({x})=>x.id===id);
   return 'sample '+id+(record?', '+record.x.sample.base.slice(5):'');
  });
  return 'Keep unchanged, '+charts.join('. ')+'.';
 }
 function namedComparisonUnionBlocker(saved,current,option){
  const issues=new Set(),rows=new Map(option.rows.map(row=>[row.x.id,row]));
  let limit=Infinity;
  for(const {group,spent} of [saved,current]){
   limit=Math.min(limit,group.limit-(spent-group.start));
   for(const id of group.combinedProtected||[])if(rows.get(id)?.steps.length)issues.add('Protected sample '+id+' needs changes.');
   const rules=group.rules||{},original=group.history?.[0]||rules;
   const required=new Set(group.namedIds||[]);
   if(group.required)required.add(group.required);
   for(const [key,rule] of Object.entries(rules)){
    const id=Number(key),row=rows.get(id);
    if(rule==='require')required.add(id);
    if(rule==='protect'&&row?.steps.length)issues.add('Protected sample '+id+' would need '+row.steps.map(step=>step.slice(4).toUpperCase()).join(', ')+'.');
    if(rule==='exclude'&&row&&!(group.namedPairOnly&&original[id]==='exclude'&&!group.namedIds?.includes(id)))
     issues.add('Sample '+id+' was explicitly excluded.');
   }
   for(const id of required)if(!rows.has(id))issues.add('Required sample '+id+' is missing.');
  }
  if(option.cost>limit)issues.add('Combined additions needed, '+option.cost+'. Tighter remaining budget, '+limit+'. Short by '+(option.cost-limit)+'.');
  return [...issues].join(' ');
 }
 function namedComparisonCheckpointRisk(saved,current){
  const active=current.group,restored=saved.group,risks=[];
  const required=group=>new Set([...(group.namedIds||[]),...(group.required?[group.required]:[]),
   ...Object.keys(group.rules||{}).filter(id=>group.rules[id]==='require').map(Number)]);
  const label=id=>{
   const chart=current.best.rows.concat(saved.best.rows).find(r=>r.x.id===id)?.x;
   const market=chart?.sample?.base.split(' ')[1];
   return 'sample '+id+(market?', '+market:'');
  };
  const protectedIds=group=>new Set([...(group.combinedProtected||[]),
   ...Object.keys(group.rules||{}).filter(id=>group.rules[id]==='protect').map(Number)]);
  const stillProtected=protectedIds(restored);
  for(const id of protectedIds(active))if(!stillProtected.has(id))risks.push('Remove protection for '+label(id)+'.');
  for(const [id,rule] of Object.entries(active.rules||{})){
   if(rule==='exclude'&&restored.rules?.[id]!==rule)risks.push('Lift the exclusion of '+label(Number(id))+'.');
  }
  const kept=required(restored);
  for(const id of required(active))if(!kept.has(id))risks.push('Stop requiring '+label(id)+'.');
  const remaining=s=>s.group.limit-(s.spent-s.group.start);
  if(remaining(saved)>remaining(current))risks.push('Raise the remaining addition budget from '+remaining(current)+' to '+remaining(saved)+'.');
  const before=active.namedSwitchCap,after=restored.namedSwitchCap;
  if(before!=null&&(after==null||after>before))risks.push(after==null?'Remove the switch limit of '+before+'.':'Raise the switch limit from '+before+' to '+after+'.');
  if(saved.end>current.end){
   const seconds=(saved.end-current.end)/1000;
   risks.push(Number.isFinite(seconds)?'Extend the deadline by '+seconds+(seconds===1?' second.':' seconds.'):'Remove the current deadline.');
  }
  return (risks.length?'Restoring would relax these safeguards. '+risks.join(' '):'No safeguards would be relaxed.')+' Current plan retained.';
 }
 function namedComparisonCheckpointBlocker(snapshot,session,checked,now){
  if(!snapshot)return 'Save a comparison checkpoint first.';
  if(now<snapshot.at||now>=snapshot.end)return 'Comparison checkpoint expired. Verify the charts again.';
  if(session.group?.pending||session.extension||session.pairJob||session.completedPair?.third||session.gapRun?.batch)
   return 'Resolve the pending chart work before restoring a checkpoint.';
  if((session.extended||0)!==snapshot.spent)return 'Review spending changed. Save a fresh comparison checkpoint.';
  if(checked.length!==snapshot.records.length||snapshot.records.some(({x,at,observed})=>
   !checked.includes(x)||x.drift||x.checkedAt!==at||x.observed!==observed))
   return 'Chart verification changed. Save a fresh comparison checkpoint.';
  return '';
 }
 function namedComparisonResolved(events,key,best,focused,protectedMarket){
  const switches=namedComparisonSwitches(best,focused),resolved=new Map();
  const remaining=events.filter(event=>{
   if(!key||event.key!==key)return true;
   const {kind,market,allowed}=event;
   let reason;
   if(kind==='budget'&&best.cost<=allowed)reason='the addition budget of '+allowed;
   else if(kind==='switches'&&switches<=allowed)reason='the switch limit of '+allowed;
   else if(kind==='protection'&&market&&market===protectedMarket&&
    best.rows.some(row=>row.x.sample.base.split(' ')[1]===market&&!row.steps.length))
    reason='the request to keep '+market+' unchanged';
   else return true;
   const id=kind==='protection'?kind+market:kind;
   resolved.set(id,{reason,count:(resolved.get(id)?.count||0)+1});
   return false;
  });
  const fixed=[...resolved.values()].filter(item=>item.count>=2).map(item=>item.reason);
  return {remaining,notice:fixed.length?'This plan now meets '+fixed.join(' and ')+', which blocked earlier attempts.':''};
 }
 function namedComparisonRoutineFallback(trials,number,focused){
  const source=trials.find(t=>t.number===number);
  if(!source)return 'Choose a listed routine.';
  if(source.best&&!source.tied&&!source.error)return 'Routine '+number+' is already ready. No selection changed.';
  const from=source.recipe,choices=[];
  for(const {number:id,recipe:to,best,tied,error} of trials){
   if(id===number||!best||tied||error||to.limit>from.limit||!from.extras&&to.extras||
      from.protectedMarket&&from.protectedMarket!==to.protectedMarket||
      from.cap!=null&&(to.cap==null||to.cap>from.cap))continue;
   const changes=[];
   if(to.lead!==from.lead)changes.push('Lead with '+to.lead+' instead of '+from.lead+'.');
   if(to.protectedMarket!==from.protectedMarket)changes.push('Keep '+to.protectedMarket+' unchanged.');
   if(to.limit!==from.limit)changes.push('Lower the addition budget from '+from.limit+' to '+to.limit+'.');
   if(to.cap!==from.cap)changes.push('Set the switch limit to '+to.cap+'.');
   if(to.extras!==from.extras)changes.push('Exclude extra markets.');
   choices.push({id,changes,switches:namedComparisonSwitches(best,focused),cost:best.cost});
  }
  choices.sort((a,b)=>a.changes.length-b.changes.length||a.switches-b.switches||a.cost-b.cost||a.id-b.id);
  const prefix='Routine '+number+(source.error?' is blocked. ':' has tied layouts. ');
  if(!choices.length)return prefix+'No unambiguous fallback keeps your restrictions.';
  const {id,changes}=choices[0];
  return prefix+'Try routine '+id+'. '+changes.join(' ')+' No selection changed.';
 }
 function namedComparisonRoutineRisks(trials){
  if(!trials.length)return 'No repeated routines for this comparison.';
  const ready=[],ambiguous=[],blocked=new Map();
  for(const {number,error,tied} of trials){
   if(error){
    if(!blocked.has(error))blocked.set(error,[]);
    blocked.get(error).push(number);
   }else if(tied)ambiguous.push(number);
   else ready.push(number);
  }
  const describe=ids=>(ids.length===1?'Routine ':'Routines ')+ids.join(', ')+(ids.length===1?' is ':' are ');
  const report=[];
  if(ready.length)report.push(describe(ready)+'ready.');
  if(ambiguous.length)report.push(describe(ambiguous)+'tied. Choose between equal comparisons.');
  for(const [reason,ids] of blocked)report.push(describe(ids)+'blocked. '+reason+(/[.!?]$/.test(reason)?'':'.'));
  return report.join(' ');
 }
 function namedComparisonForgetRoutine(history,key,recipe){
  const fields=['lead','protectedMarket','limit','cap','extras'];
  return history.filter(entry=>entry.key!==key||fields.some(field=>entry[field]!==recipe[field]));
 }
 function namedComparisonRecipeConflict(plan,ids,recipe,checked){
  const combined=plan?.combinedIds||[];
  if(!plan||ids.length!==2||!ids.every(id=>combined.includes(id))&&!plan.namedIds?.every(id=>ids.includes(id)))return '';
  const conflicts=[];
  const samples=new Set([...Object.keys(plan.rules||{}).map(Number),...combined,...(plan.combinedProtected||[])]);
  for(const id of samples){
   const rule=plan.rules?.[id];
   if(rule==='protect'||plan.combinedProtected?.includes(id)){
    const market=checked.find(x=>x.id===id)?.sample.base.split(' ')[1];
    if(!ids.includes(id)||!market||recipe.protectedMarket!==market)
     conflicts.push('keep '+(market||'sample '+id)+' unchanged');
   }
   if(rule==='exclude'&&recipe.extras)conflicts.push('exclude sample '+id);
   if((rule==='require'||combined.includes(id))&&!ids.includes(id))conflicts.push('include required sample '+id);
  }
  const remaining=plan.limit-(plan.spent-plan.start);
  if(recipe.limit>remaining)conflicts.push('keep the remaining addition budget of '+remaining);
  const cap=plan.namedSwitchCap;
  if(cap!=null&&(recipe.cap==null||recipe.cap>cap))conflicts.push('retain the switch limit of '+cap);
  return conflicts.length?'Your usual comparison would drop current instructions to '+conflicts.join(' and ')+'. Current plan retained.':'';
 }
 function namedComparisonProtectionHabit(history,pattern,best){
  if(!pattern.key)return '';
  const previous=history.filter(entry=>entry.key===pattern.key);
  if(previous.length<2)return '';
  for(const row of best.rows){
   const market=row.x.sample.base.split(' ')[1];
   if(!row.steps.length||market===pattern.protectedMarket)continue;
   const count=previous.filter(entry=>entry.protectedMarket===market).length;
   if(count<2||count*2<=previous.length)continue;
   const labels=row.steps.map(step=>step.slice(4).toUpperCase());
   return 'You usually keep '+market+' unchanged. This plan would add '+labels.join(', ')+' on '+market+'.';
  }
  return '';
 }
 function namedComparisonBlockers(best,ids,checked,limit,rules,session){
  const selected=best.rows.map(row=>row.x);
  const market=x=>x.sample.base.split(' ')[1];
  const omitted=checked.filter(x=>!ids.includes(x.id)&&!selected.some(y=>y.id===x.id));
  if(!omitted.length)return 'All verified markets are included.';
  const cap=session.group?.namedSwitchCap,start=checked.find(y=>y.id===session.group?.namedStart);
  return omitted.map(x=>{
   const prefix='Sample '+x.id+', '+market(x)+'. ';
   if(rules[x.id]==='exclude')return prefix+'Excluded by the current rules.';
   if(selected.some(y=>market(y)===market(x)))return prefix+'This market is already represented.';
   const subset=[...selected,x];
   const exact=constraints=>alignedGroups(subset,session,limit,0,constraints).options.find(o=>o.rows.length===subset.length);
   const candidate=exact(rules);
   if(!candidate){
    const unrestricted=exact({});
    if(!unrestricted)return prefix+'Check indicator space and compatible intervals.';
    const protectedRow=unrestricted.rows.find(r=>rules[r.x.id]==='protect'&&r.steps.length);
    return prefix+(protectedRow?namedComparisonProtectionAdvice([unrestricted],protectedRow.x.id):'Conflicts with the current group rules.');
   }
   const reasons=[];
   if(candidate.cost>limit)reasons.push('Total additions needed, '+candidate.cost+'. Budget short by '+(candidate.cost-limit)+'.');
   const switches=namedComparisonSwitches(candidate,start);
   if(cap!=null&&switches>cap)reasons.push('Chart switches needed from the original start, '+switches+'. Initial limit, '+cap+'.');
   return prefix+(reasons.join(' ')||'Fits the current addition budget. No selection changed.');
  }).join(' ');
 }
 function namedComparisonProtectionAdvice(options,id){
  const reason='Cannot keep sample '+id+' unchanged. ';
  if(!options.length)return reason+'No compatible comparison found.';
  const edits=options.map(option=>option.rows.find(row=>row.x.id===id)?.steps||[]);
  const common=[...new Set(edits[0])].filter(step=>edits.every(steps=>steps.includes(step)));
  const labels=common.map(step=>step.slice(4).toUpperCase());
  return reason+(labels.length?'Every compatible comparison would add '+(labels.length===1?labels[0]:labels.slice(0,-1).join(', ')+' and '+labels.at(-1))+'.':'No single edit is shared by all options.');
 }
 function namedComparisonProtection(options,id){
  return id?options.filter(option=>option.rows.some(row=>row.x.id===id&&!row.steps.length)):options;
 }
 function namedComparisonGap(options,limit,room){
  if(!options.length)return 'No compatible comparison. Check chart intervals and available indicator space before increasing the budget.';
  const minimum=Math.min(...options.map(o=>o.cost));
  const additions=n=>n+' addition'+(n===1?'':'s');
  if(minimum>room)return 'This comparison needs at least '+additions(minimum)+'. Only '+additions(room)+
   ' left in the review. The review budget is short by '+additions(minimum-room)+'.';
  if(minimum<=limit)return '';
  return 'This comparison needs '+additions(minimum-limit)+' more than requested. Retry with '+additions(minimum)+'.';
 }
 function verifyChartPreview(base,parts){
   const notice=message=>({message});
   const preview='preview chart setup: '+[base,...parts].join(' then ');
   const invalid=()=>notice('Cannot verify every chart step exactly. Draft retained.');
   try{
    const plan=root.AureumPetTasks.plan(preview),steps=plan?.[0]?.steps,target=draftTarget(base);
    if(!parts.length||!target||plan.length!==1||plan[0].do!=='setupPreview'||plan[0].action!=='preview'||steps?.length!==parts.length+1||
       steps[0].do!=='chart'||steps[0].market!==target.market||steps[0].frame!==target.frame)return invalid();
    for(const [i,part] of parts.entries()){
     const s=steps[i+1];
     if(s.market||s.frame||s.fromAlert||s.continuation)return invalid();
     const exact=s.do==='ind'&&s.list.length===1?'add '+s.list[0].t+' '+s.list[0].n:
      s.do==='level'&&Number.isFinite(s.price)?draftStep('mark level '+s.price.toFixed(8)):
      s.do==='mark'?'mark previous '+s.what+' high and low':null;
     if(exact!==part)return invalid();
    }
    const studies=steps.slice(1).filter(s=>s.do==='ind').map(s=>s.list[0]);
    const context=studies.length&&H.chartState?.();
    if(context?.page==='X Charts'){
     const oversized=studies.filter(s=>s.n>500).map(s=>s.t+' '+s.n);
     if(oversized.length)return notice('X Charts supports periods up to 500. Change '+oversized.join(', ')+' before previewing. Draft retained.');
     // Hidden studies occupy slots. Type codes alone can prove a shortage,
     // but cannot establish that the requested periods already match.
     if(Array.isArray(context.indicators)){
      const types=context.indicators.map(x=>x.toLowerCase().split(' ')[0]);
      let required=types.length;
      for(const {t} of studies){
       const i=types.indexOf(t);
       if(i<0)required++;
       else types.splice(i,1);
      }
      if(required>8)return notice('X Charts allows eight indicators including hidden ones. This setup needs at least '+required+'. Draft retained. Nothing removed.');
     }
    }
    return {preview};
   }catch{return invalid();}
  }
 function planSampleVisits(evidence,end,need,copies){
  const count=(subset,x)=>new Set(subset.filter(e=>e.periods.includes(x)).map(e=>e.market)).size;
  const safe=evidence.filter(x=>x.expires>end),due=evidence.filter(x=>x.expires<=end).sort((a,b)=>a.expires-b.expires);
  let best=Infinity,plans=[];
  for(let mask=0;mask<1<<due.length;mask++){
   const chosen=due.filter((_,i)=>mask&(1<<i)),future=safe.concat(chosen);
   if(chosen.length>best||future.length<2||need.some(x=>count(future,x)<copies))continue;
   if(chosen.length<best){plans=[];best=chosen.length;}
   plans.push(chosen);
  }
  return {plans,best,due,missing:need.filter(x=>count(evidence,x)<copies)};
 }
 let marketReview=null,reviewMenu=null,reviewLessons=[],reviewClock=null;
 let reviewIssues=[],extensionVotes=[],pairTimes=[],learnPairs=false;
 function pairMedian(n){
  const times=pairTimes.filter(t=>t.n===n).map(t=>t.ms).sort((a,b)=>a-b);
  if(!times.length)return null;
  return (times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2;
 }
 function rememberExtensionChoice(vote){
  if(!vote)return;
  extensionVotes=extensionVotes.filter(x=>x.key!==vote.key).concat(vote).slice(-12);
 }
 function extensionHint(kind,options){
  const votes=extensionVotes.filter(v=>v.kind===kind);
  const lean=votes.reduce((n,v)=>n+v.direction,0);
  if(Math.abs(lean)<2||options[0].cost===options.at(-1).cost)return '';
  const goal=lean>0?'accuracy':'fewer additions';
  const matches=options.map((o,i)=>({o,id:i+1})).filter(({o})=>lean>0?o.error===options[0].error:o.cost===options.at(-1).cost);
  return ' Recent '+kind+' choices favor '+goal+'. Matching options, '+matches.map(m=>m.id).join(' and ')+'.';
 }
 const reviewObservationIds=new WeakMap();
 function rememberReviewIssue(sample,kind){
  if(!reviewObservationIds.has(sample))reviewObservationIds.set(sample,Symbol());
  const id=reviewObservationIds.get(sample);
  if(!reviewIssues.some(x=>x.id===id&&x.kind===kind))
   reviewIssues=reviewIssues.concat({id,kind}).slice(-24);
 }
 function reviewIssueCounts(){
  const counts=new Map();
  for(const {kind} of reviewIssues)counts.set(kind,(counts.get(kind)||0)+1);
  return [...counts].sort((a,b)=>b[1]-a[1]);
 }
 function extensionReminder(row,minutes){
  const counts=new Map(reviewIssueCounts()),tips=[];
  const [,kind,n]=row.step.split(' ');
  if(counts.get(kind+' period mismatch')>=2)tips.push('Check '+kind+' '+n+' bars for '+minutes+' minutes on '+row.x.frame+'.');
  if(counts.get('extra extension copies')>=2)tips.push('Verify only one copy of '+kind+' '+n+'.');
  return tips.length?' Recent extension checks flagged repeated changes. '+tips.join(' '):'';
 }
 function reviewReminder(item){
  const tips=[];
  for(const [kind,count] of reviewIssueCounts()){
   if(count<2)continue;
   if(kind==='wrong chart')tips.push('Confirm '+item.sample.base.slice(5)+' is focused.');
   else if(kind==='baseline loss'&&item.before.length)tips.push('Check existing indicators before adding more.');
   else{
    const match=item.steps.filter(step=>step.split(' ')[1]===kind);
    if(match.length)tips.push('Double-check '+match.map(step=>step.slice(4)).join(', ')+'.');
   }
  }
  return tips.length?' Recent checks flagged a recurring issue. '+tips.slice(0,2).join(' '):'';
 }
 function reviewFactor(count=null){
  const ratios=reviewLessons.filter(x=>count===null||x.count===count).map(x=>count===null?x.ratio:x.duration/1000).sort((a,b)=>a-b);
  if(!ratios.length)return null;
  const mid=Math.floor(ratios.length/2);
  return ratios.length%2?ratios[mid]:(ratios[mid-1]+ratios[mid])/2;
 }
 function matchReplacementPeriods(from,to,limit){
  // Keep the period ordering. Each old setting can be skipped or matched to one later unused setting.
  const bars=x=>Number(x.split(' ')[2]),order=(a,b)=>bars(a)-bars(b);
  from.sort(order);to.sort(order);
  const memo=new Map();
  function solve(i,j){
   if(i===from.length||j===to.length)return {hits:0,cost:0,count:1,paths:[[]]};
   const key=i+','+j;
   if(memo.has(key))return memo.get(key);
   let best=solve(i+1,j);
   for(let k=j;k<to.length;k++){
    const distance=Math.abs(bars(from[i])-bars(to[k]));
    if(distance>limit)continue;
    const rest=solve(i+1,k+1),hits=rest.hits+1,cost=rest.cost+distance;
    if(hits<best.hits||hits===best.hits&&cost>best.cost)continue;
    const paths=rest.paths.map(path=>[[from[i],to[k]],...path]);
    best=hits===best.hits&&cost===best.cost?
     {hits,cost,count:best.count+rest.count,paths:best.paths.concat(paths).slice(0,9)}:
     {hits,cost,count:rest.count,paths};
   }
   memo.set(key,best);return best;
  }
  return solve(0,0);
 }
 function reviewCandidate(id,sample,required,active){
   const frame=sample.base.split(' ')[2];
   if(active.base===sample.base&&!active.studies)return null;
   const chart=sample.base===active.base?active:sample;
   const present=sampleSpans(chart),steps=[];
   for(const period of required){
    if(present.includes(period))continue;
    const [kind,minutes]=period.split(' '),n=Number(minutes)/sampleUnits[frame];
    if(!Number.isInteger(n)||n>999){steps.push(null);break;}
    steps.push('add '+kind+' '+n);
   }
   if(steps.includes(null)||steps.length>7||chart.occupied+steps.length>11)return null;
   return {id,sample,frame,steps,free:11-chart.occupied-steps.length,before:chart.studies.slice()};
 }
 function planMarketReview(goal,entries,active,uniform,limit,now,seconds,compare,reserve=0){
  const required=sampleSpans({base:'show goal '+goal.frame,studies:goal.steps});
  const groups=new Map();
  for(const [id,sample] of entries){
   const market=sample.base.split(' ')[1];
   if(!groups.has(market))groups.set(market,[]);
   const candidate=reviewCandidate(id,sample,required,active);
   if(candidate)groups.get(market).push(candidate);
  }
  if(groups.size<2)return {message:'Sample at least two different markets first.'};
  const blocked=[...groups].filter(([,options])=>!options.length).map(([market])=>market);
  if(blocked.length)return {message:'No exact setup within chart limits for '+blocked.join(', ')+'. Sample another interval there.'};
  let plans=[[]];
  for(const group of groups.values()){
   plans=plans.flatMap(path=>group.filter(x=>!uniform||!path.length||path[0].frame===x.frame).map(x=>path.concat(x)));
  }
  if(!plans.length)return {message:'No shared sampled interval fits all markets. Sample matching intervals or allow mixed intervals.'};
  const cost=path=>path.reduce((sum,x)=>sum+x.steps.length,0);
  const expiry=path=>Math.min(...path.map(x=>x.sample.at+120000));
  const end=now+seconds*1000;
  if(reserve){
   const affordable=plans.filter(path=>cost(path)<=limit);
   const room=path=>Math.min(...path.map(x=>x.free));
   if(affordable.length){
    const best=Math.max(...affordable.map(room));
    if(best<reserve){
     const fitting=plans.filter(path=>room(path)>=reserve);
     const extra=fitting.length?Math.min(...fitting.map(cost))-limit:0;
     return {message:'At most '+best+' free slots per chart within budget. '+(extra?'Raise the allowance by '+extra+' to keep '+reserve+'.':'Sample a less crowded chart.')};
    }
    plans=affordable.filter(path=>room(path)>=reserve);
   }
  }
  if(compare){
   const rows=plans.map(path=>({path,n:cost(path),until:expiry(path)})).filter(row=>row.n<=limit);
   if(rows.length){
    const frontier=rows.filter(x=>!rows.some(y=>y.n<=x.n&&y.until>=x.until&&(y.n<x.n||y.until>x.until)));
    frontier.sort((a,b)=>a.n-b.n);
    return {frontier,message:frontier.map((x,i)=>'Option '+(i+1)+'. Samples '+x.path.map(t=>t.id).join(' and ')+', '+x.n+(x.n===1?' addition':' additions')+', first expiry in '+(x.until-now)/1000+' seconds').join('. ')+'. Current plan unchanged.'};
   }
  }
  const lasting=plans.filter(path=>expiry(path)>end);
  if(!lasting.length){
   const longest=Math.max(...plans.map(expiry));
   const due=[...groups].filter(([,group])=>group.every(x=>x.sample.at+120000<=end)).map(([m])=>m);
   return {message:'Best first expiry in '+(longest-now)/1000+' seconds. '+(due.length?'Refresh observations for '+due.join(', ')+'.':'No shared interval lasts that long. Check matching samples.')};
  }
  plans=lasting;
  const min=Math.min(...plans.map(cost));
  if(min>limit)return {message:'Need at least '+min+' additions across '+groups.size+' markets. Short by '+(min-limit)+'. No market dropped.'};
  const choices=plans.filter(path=>cost(path)===min);
  const show=path=>path.map(x=>'sample '+x.id+' needs '+x.steps.length).join(', ');
  return {message:groups.size+' markets. Minimum additions, '+min+'. '+choices.map(show).join(' or ')+'. Equal nominal spans only. No changes.',choices};
 }
 function sampleCommand(q,routeSources=null){
  const message=text=>({message:text});
  const now=Date.now();
  if(q==='clear chart samples'){pairTimes=[];learnPairs=false;extensionVotes=[];reviewIssues=[];reviewLessons=[];reviewClock=null;reviewMenu=null;marketReview=null;intervalTrip=null;refreshRoute=null;sampleRevision++;samples.clear();return message('Chart samples cleared.');}
  if(!H.alive()||!H.onChart?.()){samples.clear();return message('Return to a ready chart before sampling.');}
  for(const [id,x] of samples)if(now<x.at||now-x.at>=120000)samples.delete(id);
  const review=/^plan (uniform )?market review(?: with ([0-9]|[12][0-9]) additions?)?(?: for ([1-9][0-9]?|1[01][0-9]) seconds?)?$/.exec(q);
  const compareReview=/^compare (uniform )?market review strategies(?: with ([0-9]|[12][0-9]) additions?)?(?: keeping (10|[1-9]) free slots?)?$/.exec(q);
  let pickStrategy=/^(explain|choose) market strategy ([1-4])$/.exec(q);
  const rate=/^recommend market strategy at ([1-9][0-9]?) seconds? per addition$/.exec(q);
  const stress=/^stress test market strategies from ([1-9][0-9]?) to ([1-9][0-9]?) seconds per addition(?: allowing ([1-9][0-9]?) seconds? overhead)?$/.exec(q);
  const useBest=q==='use recommended market strategy';
  if(pickStrategy||rate||stress||useBest){
   const menu=reviewMenu,live=currentChart();
   if(!menu||menu.goal!==studyGoal||menu.rev!==sampleRevision||now<menu.at||!live?.studies||live.base!==menu.home||
    live.layout!==menu.signature)return message('Compare strategies again from the current chart.');
   const available=menu.frontier.map((x,i)=>({...x,id:i+1})).filter(x=>x.until>now&&x.path.every(y=>samples.get(y.id)===y.sample));
   if(!available.length)return message('No fresh options remain. Compare strategies again.');
   if(rate||stress||useBest){
    if(!useBest)menu.recommendation=null;
    const model=useBest?menu.recommendation:rate?{lo:+rate[1],hi:+rate[1],extra:0}:
     {lo:+stress[1],hi:+stress[2],extra:Number(stress[3]||0)};
    if(!model)return message('Request a recommendation first.');
    const {lo,hi,extra}=model;
    if(hi<lo)return message('Put the shorter estimate first. No recommendation made.');
    const margin=(x,t)=>(x.until-now)-1000*(extra+x.n*t);
    const bestAt=t=>Math.max(...available.map(x=>margin(x,t)));
    const fast=bestAt(lo),slow=bestAt(hi);
    if(slow<=0)return message(fast>0?'Only the faster estimate fits. No option covers the full range.':'No option finishes before first expiry at this pace. Refresh observations.');
    // Each pairwise margin difference is affine, so its maximum is at an endpoint.
    const feasible=available.filter(x=>margin(x,hi)>0);
    const loss=x=>Math.max(fast-margin(x,lo),slow-margin(x,hi));
    const least=Math.min(...feasible.map(loss)),winners=feasible.filter(x=>loss(x)===least);
    const ids=winners.map(x=>x.id).join(' and ');
    if(useBest){
     if(winners.length!==1||ids!==model.ids)return message('Recommendation changed or tied. Choose a numbered option after checking again.');
     pickStrategy=['','choose',ids];
    }else{
     menu.recommendation={...model,ids};
     const prefix=(winners.length===1?'Best option ':'Tied options ')+ids+'. ';
     if(rate)return message(prefix+'Estimated margin '+slow/1000+' seconds before first expiry, excluding travel and approval time.');
     const floor=Math.min(...winners.map(x=>margin(x,hi)));
     return message(prefix+'Worst margin '+floor/1000+' seconds. At most '+least/1000+' seconds behind the best option at any pace in range. '+extra+' seconds total overhead assumed.');
    }
   }
   const selected=available.find(x=>x.id===Number(pickStrategy[2]));
   if(!selected)return message('That option is unavailable. Compare again.');
   if(pickStrategy[1]==='explain'){
    const base=available[0],changed=selected.path.filter((x,i)=>x.id!==base.path[i].id);
    return message('Compared with option '+base.id+', '+(selected.n-base.n)+(selected.n-base.n===1?' extra addition buys ':' extra additions buy ')+(selected.until-base.until)/1000+
     ' more seconds before first expiry. Changed charts, '+(changed.map(x=>x.sample.base.slice(5)).join(', ')||'none')+'.');
   }
   if(H.busy()||voiceSetup||clarification)return message('Finish active work before choosing.');
   if(marketReview?.queue&&marketReview.index<marketReview.queue.length)return message('Finish or cancel the current market review first.');
   const queue=selected.path.slice().sort((a,b)=>Number(b.sample.base===live.base)-Number(a.sample.base===live.base));
   marketReview={...menu,end:menu.at,queue,index:0,locked:true,choices:[]};
   reviewMenu=null;
   return message('Strategy selected. First chart, '+queue[0].sample.base.slice(5)+'. No navigation requested.'+reviewReminder(queue[0]));
  }
  const selectReview=/^(read|choose) market review ([1-4])$/.exec(q);
  const swapReview=/^replace market review with sample ([1-4])$/.exec(q);
  const alternatives=!!swapReview||q==='find market review alternatives'||q==='undo market review replacement';
  if(q==='learn pair pace'){
   learnPairs=true;
   return message('Timing future pair previews through full verification in this call. Navigation excluded.');
  }
  if(q==='pause pair pace'||q==='resume pair pace'){
   const job=marketReview?.pairJob,t=job?.timer;
   if(!t||t.preview!==marketReview.preview||now<t.start||now-marketReview.at>=120000)return message('No current timed pair preview.');
   if(q==='pause pair pace'){
    if(t.paused!=null)return message('Timing already paused.');
    t.paused=now;
    return message('Timing paused. Evidence and approval deadlines still run.');
   }
   if(t.paused==null||now<t.paused)return message('No paused measurement to resume.');
   t.start+=now-t.paused;t.paused=null;
   return message('Timing resumed. Break excluded.');
  }
  if(q==='undo last pair pace'){
   const removed=pairTimes.pop();
   if(!removed)return message('No completed pair measurement to remove.');
   const job=marketReview?.pairJob;
   if(job?.estimates?.measured?.[removed.n]){
    job.schedule=job.rescue=null;
    const median=pairMedian(removed.n);
    if(median)job.estimates.measured[removed.n]=median;
    else delete job.estimates.measured[removed.n];
   }
   return message('Removed the latest '+removed.ms/1000+' second measurement. Verified chart work retained.');
  }
  if(q==='forget pair pace'){
   learnPairs=false;pairTimes=[];
   if(marketReview?.pairJob){
    const job=marketReview.pairJob;
    job.timer=job.schedule=job.rescue=null;
    if(job.estimates)job.estimates.measured={};
   }
   return message('Pair timing stopped and measurements cleared. Chart settings retained.');
  }
  if(q==='explain pair pace'){
   if(!pairTimes.length)return message('No fully timed pair approvals in this call.');
   return message([...new Set(pairTimes.map(t=>t.n))].sort((a,b)=>a-b).map(n=>n+' additions, median '+pairMedian(n)/1000+
    ' seconds from '+pairTimes.filter(t=>t.n===n).length+' checks').join('. ')+'. Preview through verification.');
  }
  if(q==='forget extension preferences'){
   extensionVotes=[];
   if(marketReview?.extension)marketReview.extension.vote=null;
   return message('Extension choices forgotten. Charts and current plan retained.');
  }
  if(q==='explain extension preferences'){
   const kinds=[...new Set(extensionVotes.map(v=>v.kind))];
   if(!kinds.length)return message('No completed extension tradeoffs in this call.');
   return message(kinds.map(kind=>{
    const votes=extensionVotes.filter(v=>v.kind===kind),exact=votes.filter(v=>v.direction>0).length;
    return kind+', accuracy '+exact+', fewer additions '+(votes.length-exact);
   }).join('. ')+'. A lead of two guides suggestions only.');
  }
  if(q==='forget review patterns'){reviewIssues=[];return message('Review patterns cleared for this call.');}
  if(q==='inspect review patterns'){
   const counts=reviewIssueCounts();
   return message(counts.length?'Checks affected by sample, '+counts.map(([kind,n])=>kind+' on '+n).join(', ')+'. Repeated checks of one observation count once.':'No review issues recorded in this call.');
  }
  if(q==='dismiss last review issue'){
   const last=reviewIssues.at(-1);reviewIssues=reviewIssues.slice(0,-1);
   return message(last?'Removed the latest '+last.kind+' observation. Chart unchanged.':'No issue to dismiss.');
  }
  const lesson=/^(learn|pause|resume|forget|explain|apply|undo last|compare|apply matched) review pace$/.exec(q);
  if(lesson?.[1]==='undo last'){
   const removed=reviewLessons.pop();
   if(!removed)return message('No completed measurement to undo.');
   if(marketReview?.offer?.learned)marketReview.offer=null;
   return message('Removed the last '+removed.duration/1000+' second measurement. '+reviewLessons.length+' remaining.');
  }
  if(lesson?.[1]==='compare'){
   if(!reviewLessons.length)return message('No timed checks in this call.');
   const counts=[...new Set(reviewLessons.map(x=>x.count))].sort((a,b)=>a-b);
   return message(counts.map(n=>{
    const group=reviewLessons.filter(x=>x.count===n);
    return (n?n+(n===1?' planned addition':' planned additions'):'Verification only')+', median '+reviewFactor(n)+' seconds across '+group.length+(group.length===1?' visit':' visits');
   }).join('. ')+'.');
  }
  if(lesson?.[1]==='forget'){
   reviewLessons=[];reviewClock=null;
   if(marketReview?.offer?.learned)marketReview.offer=null;
   return message('Timing history and unfinished measurement cleared. Accepted schedules unchanged.');
  }
  if(lesson?.[1]==='explain'){
   if(!reviewLessons.length)return message('No timed checks in this call.');
   return message(reviewLessons.length+' verified checks. Median duration '+Math.round(reviewFactor()*100)+' percent of estimated time. Includes unpaused delays. Call only.');
  }
  const schedule=/^schedule market review at ([1-9][0-9]?) seconds? per chart plus ([1-9][0-9]?) seconds? per addition$/.exec(q);
  const revisit=/^revisit checked sample ([1-4])$/.exec(q);
  const align=/^align verified charts within ([1-9][0-9]?|1[01][0-9]) seconds? at ([1-9][0-9]?) seconds? per chart$/.exec(q);
  const transferChecked=/^(check|preview) aligned (goal|shared) transfer within ([1-9][0-9]?|1[01][0-9]) seconds?$/.exec(q);
  const followTransfer=/^(verify|retry|cancel|return to|reassess|renew|narrow|restore baseline for|repair|diagnose|plan recovery for|stage recovery for|audit stage for|isolate gap for|cancel stage for) aligned transfer$/.exec(q);
  const refreshTransfer=/^plan transfer refresh at ([1-9][0-9]?) seconds? per chart with ([1-9][0-9]?) seconds? to finish$/.exec(q);
  const transferWindows=/^(compare|maximize) transfer windows at ([1-9][0-9]?) seconds? per chart$/.exec(q);
  const refreshing=transferWindows||refreshTransfer||q==='open transfer source'||q==='check transfer refresh';
  const matchPeriods=/^match transfer replacements within ([1-9][0-9]{0,2}) bars?$/.exec(q);
  const chooseMatch=/^choose replacement match ([1-9])$/.exec(q);
  const clarify=/^(?:ask about replacement matches|compare replacement outcomes|(?:include|exclude) replacement pair|undo replacement answer)$/.test(q);
  const substitutions=clarify||matchPeriods||chooseMatch||/^(review|accept|undo) transfer replacements$/.exec(q);
  const nearExtension=/^compare extension (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,5}) minutes? within ([1-9]\d{0,5}) minutes?(?: (without shortening|without lengthening))?$/.exec(q);
  const pickExtension=/^(choose|inspect) extension option (10|[1-9])$/.exec(q);
  const fitExtension=/^recommend extension with ([0-4]) additions?$/.exec(q);
  const optimizeGaps=/^optimize verified gaps with ([1-9]|[1-3]\d|4[0-4]) additions?(?: prioritizing (ema|sma|wma|hma|atr|rsi))?$/.exec(q);
  const gaps=optimizeGaps||/^(start gap plan|inspect gap plan|find verified gaps|next verified gaps|previous verified gaps|choose verified gap ([1-4]))$/.exec(q);
  const reduceGaps=/^reduce gap plan to ([1-9]|[1-3]\d|4[0-4]) additions?$/.exec(q);
  const timeGaps=/^fit (?:reduced )?gap plan at ([1-9]\d?) seconds? per approval plus ([1-9]\d?) seconds? per addition and ([1-9]\d?) seconds? per switch$/.exec(q);
  const requireGap=/^(?:keep|also keep|exclude|release) (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,5}) minutes? in reduction$/.exec(q);
  const isolateGap=/^isolate (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,2}) in gap plan$/.exec(q);
  const gapRun=isolateGap||requireGap||timeGaps||reduceGaps||/^(read constraints on|undo constraint on|compare reduced|accept reduced|undo reduced|continue|check|discard|group|open grouped|preview grouped|verify grouped|audit grouped|retry grouped|repair grouped|restore grouped|undo extras for|explain grouped|keep extras for|save partial|resume grouped|return to grouped|dismiss grouped) gap plan$/.exec(q);
  let extension=gapRun||gaps||nearExtension||pickExtension||fitExtension||/^plan verified extension (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,5}) minutes?$/.exec(q);
  const estimateExtension=/^estimate extension at ([1-9]\d?) seconds? per chart plus ([1-9]\d?) seconds? per addition$/.exec(q);
  const delayExtension=/^test extension delay ([1-9]\d?) seconds? per chart$/.exec(q);
  const extensionPace=delayExtension||/^(check|learn|pause|resume|forget|undo last) extension pace$/.exec(q);
  const extend=estimateExtension||extensionPace||/^(keep) extension extras$/.exec(q)||(q==='check extension result'?['','verify']:/^(open|preview|cancel|resume|diagnose|repair|postpone|undo postponement for) verified extension$/.exec(q));
  const tieAction=/^(explain|preview|undo filter on|check feasibility of) tied pairs?(?: (freshest|least changes|feasible|with sample [1-4]))?$/.exec(q);
  const pairChoice=tieAction?[q,tieAction[1],...(marketReview?.tie?.choice.slice(2)||[])]:/^(read|preview) verified pair (closest|most different|[1-4] and [1-4])(?: from sample ([1-4]))?(?: on (same|different) intervals)?(?: sharing ([1-9]|10) stud(?:y|ies))?(?: within ([1-9]\d?|1[01]\d) seconds?)?$/.exec(q);
  const verifiedGrid=pairChoice?[q,pairChoice[1],null,pairChoice[6]]:/^(read|preview) verified comparison(?: from sample ([1-4]))?(?: within ([1-9]\d?|1[01]\d) seconds?)?$/.exec(q);
  const schedulePair=/^schedule pair alignment at ([1-9]\d?) seconds? per approval plus ([1-9]\d?) seconds? per addition(?: and ([1-9]\d?) seconds? per switch)?$/.exec(q);
  const rescuePair=/^rescue pair alignment at ([1-9]\d?) seconds? per check$/.exec(q);
  const stressPair=/^test pair delay ([1-9]\d?) seconds? per (approval|addition)$/.exec(q);
  const combinedDelay=/^test combined pair delay ([1-9]\d?) seconds? per approval and ([1-9]\d?) seconds? per addition$/.exec(q);
  const timedThird=/^estimate third market at ([1-9]\d?) seconds? per approval plus ([1-9]\d?) seconds? per addition and ([1-9]\d?) seconds? per switch$/.exec(q);
  const routeThird=/^plan third route at ([1-9]\d?) seconds? per check$/.exec(q);
  const pinThird=/^choose third market sample ([1-4])$/.exec(q);
  const compareThird=/^compare third routes at ([1-9]\d?) seconds? per check(?: within ([1-9]\d?) seconds?)?(?: with ([1-9]\d?) seconds? spare)?$/.exec(q);
  const pairWork=compareThird?[q,'compare timed third market for']:pinThird?[q,'choose third market for']:routeThird?[q,'route third market for']:timedThird?[q,'estimate third market for']:combinedDelay||stressPair||rescuePair||schedulePair||/^(plan|open|preview|verify|cancel|resume|open source for|refresh source for|renew|audit|retry|save partial|use schedule for|undo schedule for|open rescue for|check rescue for|explain schedule for|find limits for|summarize|preview result for|return from|open stale result for|recheck result for|audit result for|find third market for|preview third market for|open third market for|prepare third market for|verify third market for|cancel third market for|audit third market for|retry third market for|resume third market for|diagnose third market for|open third source for|refresh third source for|keep third extras for|undo third extras for|inspect third extras for|repair third market for|restore third baseline for|cost third repair for|save partial third market for|open third route for|check third route for|review third route for|replan third route for|cancel third route for|undo third route change for|explain third route for|compare third market for|reset third market for|use fastest third market for|undo chosen third market for|summarize third market for|check fourth market for|preview fourth market for) pair alignment$/.exec(q);
  const protectRoutine=/^find a routine for ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) and ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) without changing ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?))$/.exec(q);
  const timeRoutine=/^fit routines for ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) and ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) in ([1-9]\d?) seconds?$/.exec(q);
  const customRoutine=protectRoutine||timeRoutine;
  const routineQuery=customRoutine?[q,protectRoutine?'filter':'timed',null,customRoutine[1],customRoutine[2]]:/^(list comparison routines|compare routines|find easiest routine|check routine conflicts|find shared edits|(?:use|forget|test|find fallback for) comparison routine ([1-9])) for ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) and ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?))$/.exec(q);
  const routinePair=routineQuery&&[q,routineQuery[3],routineQuery[4]];
  const replayRequest=routineQuery?.[1].startsWith('use ')?routinePair:/^compare ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) and ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) as usual$/.exec(q);
  const explainRoutine=/^explain my usual comparison for ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) and ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?))$/.exec(q);
  const substituteRequest=/^find a substitute keeping (this chart|[a-z]{2,18})$/.exec(q);
  const chooseStart=/^start that comparison on ([a-z]{2,18})$/.exec(q);
  const preserveAnchor=q==='use a substitute without editing the anchor';
  const automaticSubstitute=preserveAnchor||q==='use closest substitute';
  const useSubstitute=automaticSubstitute||/^use substitute ([1-4])$/.exec(q);
  const explainSubstitute=/^explain substitute ([1-4])$/.exec(q);
  const retryComparison=q==='retry that comparison';
  const recoverComparison=chooseStart||retryComparison||explainSubstitute||q==='open best starting chart'||q==='compare substitute tradeoffs'||substituteRequest||useSubstitute||q==='where should i start instead'||q==='what would make that comparison work';
  let namedRequest=replayRequest||explainRoutine||routinePair||/^compare ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) and ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)) with ([0-9]|[12][0-9]) additions?( and include others)?(?: without changing ((?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?)))?(?: and at most ([0-4]) switch(?:es)?)?$/.exec(q);
  const groupRequest=/^find largest aligned group with ([0-9]|[12][0-9]) additions?(?: including sample ([1-4]))?$/.exec(q);
  const groupChoice=/^choose aligned group ([1-9])$/.exec(q);
  const resizeGroup=/^resize aligned group to ([0-9]|[12][0-9]) total additions?$/.exec(q);
  const groupRule=/^(protect|require|exclude) sample ([1-4]) in aligned group$/.exec(q);
  const groupProbe=/^(price adding|find swaps for|explain conflicts for) sample ([1-4]) in aligned group$/.exec(q);
  const swapGroup=/^(compare replacing|replace) sample ([1-4]) with sample ([1-4]) in aligned group$/.exec(q);
  const fitGroup=/^fit aligned group within ([1-9]\d?) seconds? at ([1-9]\d?) seconds? per approval plus ([1-9]\d?) seconds? per addition and ([1-9]\d?) seconds? per switch$/.exec(q);
  const groupPriority=/^give sample ([1-4]) priority ([1-9]) in aligned group$/.exec(q);
  const weightProbe=/^(explain omission of|find minimum priority for) sample ([1-4]) in timed group$/.exec(q);
  const waitProbe=/^test timed group delay ([1-9]\d?) seconds?$/.exec(q);
  const timedOption=/^(inspect|choose) timed group option ([1-9])$/.exec(q);
  const tieAnswer=/^(include that market|exclude that market|undo timed group answer)$/.exec(q);
  const leadGroup=/^lead aligned group with sample ([1-4])$/.exec(q);
  const retryOneGroup=/^retry only (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,2}) in aligned group$/.exec(q);
  const stressGroup=/^test group delays ([1-9]\d?) seconds? per approval and ([1-9]\d?) seconds? per switch$/.exec(q);
  const groupPanel=/^open aligned group panel ([1-9])$/.exec(q);
  const comparePanelsGroup=/^compare aligned group panels ([1-9]) and ([1-9])$/.exec(q);
  const groupBreak=/^plan aligned group break in ([1-9]\d?) seconds?$/.exec(q);
  const explainPanelGroup=/^explain aligned group panel ([1-9])$/.exec(q);
  const omitPanelGroup=/^preview aligned group without panel ([1-9])$/.exec(q);
  const traceStudyGroup=/^trace aligned group study (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,2}) from panel ([1-9])$/.exec(q);
  const pauseGroup=/^check aligned group after a ([1-9]\d?) second pause$/.exec(q);
  const namedFollowup=['why these additions','what do the extra charts cost','why leave those markets out','drop the extra charts'].includes(q);
  const habitRequest=/^(?:(?:learn|forget|inspect) my comparison habits|(?:review|forget) my comparison mistakes|undo last comparison habit)$/.test(q);
  const checkpoint=/^(?:(save|read|restore|discard|swap|refresh) comparison checkpoint|check checkpoint timing|compare checkpoint layouts|compare checkpoint times|check checkpoint risks|(?:plan|preview|use) combined comparison|review combined protections|recheck combined pace|review next layout|check next layout timing|continue second layout|check next layout budget|preview next layout|open next layout start|start next layout on [a-z]{2,18}|audit checkpoint progress|explain (?:saved|current) first handoff|open best split start|use recommended split sequence|find split starting charts|check split sequence|recommend split sequence|time (?:saved|current) layout first|price split comparison|route split comparison|check split capacity|compare split and combined costs|check split comparison risks|which layout should go first|preview shared panels|preview checkpoint layout)$/.exec(q);
  const matchGoal=/^match this chart to the closest verified market( without changing this chart)?$/.exec(q);
  const matchAnswer=/^choose (gold|silver|oil|eurusd|gbpusd) as the match$/.exec(q);
  const groupAction=matchGoal||matchAnswer?[q,'match goal']:checkpoint?[q,'checkpoint']:recoverComparison?[q,'recover named']:habitRequest?[q,q]:namedFollowup?[q,q]:q==='continue this comparison'?[q,'advance named']:traceStudyGroup?[q,'trace study for']:pauseGroup?[q,'pause for']:q==='compare aligned group start charts'?[q,'compare starts for']:omitPanelGroup?[q,'omit panel for']:groupBreak?[q,'break']:explainPanelGroup?[q,'explain panel for']:comparePanelsGroup?[q,'compare panels for']:stressGroup?[q,'stress']:groupPanel?[q,'open panel for']:retryOneGroup?[q,'retry']:leadGroup?[q,'lead']:tieAnswer||timedOption?[q,'resolve timed']:weightProbe||waitProbe?[q,'simulate']:groupPriority?[q,'priority']:fitGroup?[q,'fit']:swapGroup?[q,'swap']:groupProbe?[q,'probe']:groupRule?[q,'rule']:resizeGroup?[q,'resize']:groupChoice?[q,'choose']:/^(explain|preview|discard|open next|prepare|verify|resume|compare tied|undo choice for|prefer focused|prefer freshest|audit|retry|save partial|compare budgets for|undo resize for|undo restriction for|review restrictions for|undo swap for|use timed|explain timed|check timed|refit timed|clear timing for|learn switches for|forget switches for|inspect switches for|undo last switch for|test switch risk for|refit for slow switches in|show priorities for|clear priorities for|undo priority for|ignore priorities when testing|clarify timed|learn choices for|forget choices for|undo learned choice for|inspect choices for|trace periods for|check correction for|learn corrections for|inspect corrections for|forget corrections for|undo correction for|find start for|dismiss preparation for|find limits for|undo panel order for|read panel order for|trace duplicates for|timeline for|trace originals for|plan recovery for|preview original repair for|cancel original repair for|preview same interval for|find bottleneck for|preview combined recovery for|audit comparability for|plan checkpoints for|check recovery capacity for|review priorities for|explain exclusions for) aligned group$/.exec(q);
  const audit=namedRequest||groupRequest||groupAction||pairWork||verifiedGrid||extension||extend||substitutions||refreshing||followTransfer||transferChecked||align||['check verified capacity','accept checked changes','undo checked changes','open alignment chart','check alignment progress','audit verified charts','compare verified charts','recheck verified charts'].includes(q);
  if(revisit||audit||lesson||schedule||alternatives||selectReview||['preview recurring gaps','use review schedule','check review schedule','reconcile market review','accept changes for market review','restore baseline for market review','resume market review','postpone market review','undo postponement for market review','return from market review','open market review','preview market review','verify market review','cancel market review'].includes(q)){
   if(q==='cancel market review'){reviewClock=null;reviewMenu=null;marketReview=null;return message('Market review cleared. Charts retained.');}
   const session=marketReview,active=currentChart();
   if(followTransfer?.[1]==='cancel'){
    if(session?.transfer){session.transfer=null;session.preview=null;}
    return message('Transfer follow-up cleared. Market review retained.');
   }
   if(q==='return from market review'){
    if(!session||!active||H.busy()||voiceSetup||clarification||!draftTarget(session.home)||now<session.at||now-session.at>=120000)
     return message('No ready return chart available.');
    if(active.base===session.home)return message('Already at the original chart.');
    return {navigate:session.home,valid:()=>marketReview===session&&H.alive()&&H.onChart?.()&&currentChart()?.base===active.base&&Date.now()>=now&&Date.now()-session.at<120000};
   }
   const needed=session?.queue&&!selectReview?session.queue.slice(session.index+Number(alternatives)).map(x=>[x.id,x.sample]):session?.entries;
   const valid=()=>marketReview===session&&session.goal===studyGoal&&session.rev===sampleRevision&&H.alive()&&H.onChart?.()&&
    Date.now()>=session.at&&Date.now()-session.at<120000&&needed.every(([id,s])=>samples.get(id)===s&&Date.now()>=s.at&&Date.now()-s.at<120000);
   if(!session||!valid())return message('Plan a fresh market review. Chart samples or the goal may have changed.');
   if(habitRequest){
    if(q==='forget my comparison habits'){
     session.comparisonHabits=null;session.comparisonMistakes=null;session.failedComparison=null;
     return message('Comparison history cleared. Learning stopped.');
    }
    if(q==='learn my comparison habits'){
     session.comparisonHabits??=[];session.comparisonMistakes??=[];
     return message('Remembering up to twelve successful requests and twelve comparison conflicts in this review only. Suggestions never change your plan.');
    }
    const memory=session.comparisonHabits;
    if(!memory)return message('Comparison learning is off.');
    if(q==='review my comparison mistakes')return message(namedComparisonMistakeSummary(session.comparisonMistakes||[]));
    if(q==='forget my comparison mistakes'){
     session.comparisonMistakes=[];session.failedComparison=null;
     return message('Comparison conflicts cleared. Learned preferences retained.');
    }
    if(!memory.length)return message('No comparisons learned yet.');
    if(q==='undo last comparison habit'){
     memory.pop();
     return message('Removed the latest learned comparison. Current plan retained.');
    }
    const last=memory.at(-1),same=memory.filter(h=>h.key===last.key);
    return message('Remembered requests, '+memory.length+'. Latest pair, '+same.length+' matches. Led with '+last.lead+' in '+same.filter(h=>h.lead===last.lead).length+'. Latest addition budget, '+last.limit+'.'+(last.protectedMarket?' Kept '+last.protectedMarket+' unchanged.':'')+(last.cap!=null?' Switch limit, '+last.cap+'.':''));
   }
   if(!active||H.busy()||voiceSetup||clarification)return message('Finish the active request and verify chart focus first.');
   if(selectReview){
    if(session.locked)return message('Chart assumptions changed. Plan again to compare alternate options.');
    const option=session.choices[Number(selectReview[2])-1];
    if(!option)return message('Choose one of '+session.choices.length+' listed options.');
    if(selectReview[1]==='read')return message(option.map(x=>x.sample.base.slice(5)+', '+(x.steps.join(', ')||'already matched')).join('. ')+'.');
    if(session.index)return message('Review already underway. Replan before switching options.');
    const queue=option.slice().sort((a,b)=>Number(b.sample.base===active.base)-Number(a.sample.base===active.base));
    marketReview={...session,queue,index:0,prior:null};
    return message('Selected. First check '+queue[0].sample.base.slice(5)+'. No navigation requested.'+reviewReminder(queue[0]));
   }
   if(!session.queue)return message('Choose a numbered market review first.');
   const checked=session.queue.slice(0,session.index);
   const focused=checked.find(x=>x.sample.base===active.base);
   const pendingGroup=session.gapRun?.batch;
   if(pendingGroup?.reviewed&&(focused!==pendingGroup.chart||pendingGroup.reviewed!==active.layout))pendingGroup.reviewed=null;
   const studyKey=studies=>studies.slice().sort().join('|');
   if(focused?.pendingChange&&(!active.studies||focused.pendingChange!==active.layout))focused.pendingChange=null;
   if(focused&&active.studies&&focused.layout!==active.layout){
    focused.drift=true;
    if(11-active.occupied<(session.reserve||0)||focused.before.concat(focused.steps).some(x=>!active.studies.includes(x)))focused.mismatch=true;
   }
   if(revisit||audit){
    if(!checked.length)return message('Verify a chart in this review first.');
    const previewGrid=(panels,scope,window,labels=panels.map(({x})=>x.sample.base.slice(5)))=>{
     const preview='preview chart setup: compare '+labels.join(' versus ');
     const plan=root.AureumPetTasks.plan(preview),steps=plan?.[0]?.steps,grid=steps?.[0];
     if(plan?.length!==1||plan[0].do!=='setupPreview'||plan[0].action!=='preview'||steps?.length!==1||grid?.do!=='charts'||grid.list?.length!==panels.length||
      panels.some(({x},i)=>{const chart=draftTarget(x.sample.base);return !chart||grid.list[i].k!==chart.market||grid.list[i].tf!==chart.frame;}))
      return message('Cannot verify the full comparison layout.');
     const records=scope.map(x=>({x,at:x.checkedAt,observed:x.observed}));
     session.preview=plan;
     return {preview,guard:()=>{
      const live=currentChart(),time=Date.now();
      return valid()&&session.preview===plan&&live?.base===active.base&&live.layout===active.layout&&time>=now&&
       records.every(({x,at,observed})=>!x.drift&&x.checkedAt===at&&x.observed===observed&&time-at<=window);
     }};
    };
    if(namedRequest||groupRequest||groupAction){
     if(groupAction?.[1]==='discard'){
      if(session.group){session.group=null;session.preview=null;}
      return message('Group selection cleared. Charts retained.');
     }
     const pending=session.group?.pending;
     let action=groupAction?.[1];
     if(action==='advance named'){
      const plan=session.group;
      if(!plan?.namedIds)return message('Choose a named market comparison first.');
      const selection=plan.chosen||(plan.ties.length===1?plan.ties[0]:null);
      if(!selection)return message('Choose a comparison option first.');
      if(pending)action=pending.row.x===focused?'plan recovery for':'open next';
      else if(!selection.cost)action='preview';
      else action=selection.rows.some(r=>r.steps.length&&r.x===focused)?'prepare':'open next';
     }
     if(action==='learn corrections for'){
      session.groupCorrections??=[];
      return message('Learning confirmed interval corrections for this review only.');
     }
     if(action==='forget corrections for'){
      session.groupCorrections=null;
      if(pending)pending.corrections=null;
      return message('Correction learning stopped. Review reminders cleared.');
     }
     if(action==='undo correction for'){
      if(!session.groupCorrections?.length)return message('No verified correction to withdraw.');
      session.groupCorrections.pop();
      return message('Latest correction reminder withdrawn. Verified studies retained.');
     }
     if(action==='inspect corrections for'){
      const history=session.groupCorrections||[];
      if(!history.length)return message('No verified interval corrections learned.');
      const last=history.at(-1);
      return message('Latest correction, '+last.kind+' on '+last.frame+', from '+last.before+' to '+last.after+' bars for '+last.minutes+
       ' minutes. Matching corrections, '+history.filter(v=>v.kind===last.kind&&v.minutes===last.minutes).length+'.');
     }
     if(action==='forget choices for'){
      session.groupVotes=null;
      return message('Choice learning stopped and review preferences erased. Current membership retained.');
     }
     if(action==='undo learned choice for'){
      if(!session.groupVotes?.length)return message('No learned choice to remove.');
      session.groupVotes.pop();
      return message('Last learned choice removed. Verified work retained.');
     }
     if(action==='forget switches for'){
      session.switchTimes=null;session.groupTravel=null;
      if(session.group)session.group.proposal=null;
      return message('Switch history cleared. Future estimates use your supplied travel time.');
     }
     if(action==='cancel original repair for'){
      if(!pending?.repairs?.size)return message('No original repair is pending.');
      session.preview=null;
      if(focused!==pending.row.x||!active.studies)return message('Approval revoked. Return to sample '+pending.row.x.id+' with readable indicators before releasing the reservation.');
     }
     const recovery=['verify','retry','audit','save partial','resume','open next','trace periods for','trace duplicates for','trace originals for','plan recovery for','check recovery capacity for','preview original repair for','preview combined recovery for','cancel original repair for','check correction for','dismiss preparation for'].includes(action)&&pending;
     if(checked.length!==session.queue.length||checked.length<2||!active.studies||checked.some(x=>x.drift&&!(recovery&&pending.row.x===x)||now<x.checkedAt||now-x.checkedAt>=120000))
      return message('Finish verification and recheck changed charts before grouping.');
     const spent=session.extended||0;
     const switchMedian=()=>{
      const times=(session.switchTimes||[]).slice().sort((a,b)=>a-b);
      if(!times.length)return 0;
      const mid=times.length>>1;
      return times.length%2?times[mid]:(times[mid-1]+times[mid])/2;
     };
     const studyTravel=model=>model.slow&&session.switchTimes?.length>=2?Math.max(...session.switchTimes):switchMedian()||model.travel;
     if(action==='match goal'){
      session.preview=null;
      if(pending||session.extension||session.pairJob||session.completedPair?.third||session.gapRun?.batch)
       return message('Finish the pending chart work before matching.');
      const prior=session.matchQuestion;
      session.matchQuestion=null;
      if(!focused)return message('Focus a verified market in this review first.');
      if(matchAnswer&&(!prior||prior.focused!==focused||prior.group!==session.group||prior.spent!==spent||now<prior.at||now-prior.at>=30000||
       prior.records.some(r=>!checked.includes(r.x)||r.x.observed!==r.observed||r.at!==r.x.checkedAt)))
       return message('The match choices expired or changed. Ask for a fresh match.');
      const protect=matchAnswer?prior.protect:!!matchGoal[1];
      const room=session.limit-spent-checked.reduce((sum,x)=>sum+x.steps.length,0);
      const preferences=session.group?.rules||{};
      const rules={...preferences};
      for(const id of session.group?.combinedProtected||[])rules[id]='protect';
      if(protect&&rules[focused.id]!=='exclude')rules[focused.id]='protect';
      const limit=Math.min(room,session.group?session.group.limit-(spent-session.group.start):room);
      const cap=session.group?.namedSwitchCap??Infinity;
      const model=session.group?.model;
      const deadline=Math.min(model?.end??Infinity,session.at+119999,...checked.map(x=>x.checkedAt+119999));
      const rates=model&&{...model,travel:studyTravel(model),stage:n=>learnPairs&&pairMedian(n)};
      const candidates=alignedGroups(checked,session,limit,focused.id,rules).fits.filter(o=>o.rows.length===2&&
       (!rates||now+namedComparisonDuration(o,focused,rates)<=deadline)&&
       (!session.group?.required||o.rows.some(r=>r.x.id===session.group.required))&&namedComparisonSwitches(o,focused)<=cap);
      const peer=o=>o.rows.find(r=>r.x!==focused).x;
      const market=o=>peer(o).sample.base.split(' ')[1];
      const spans=x=>new Set(sampleSpans({base:x.sample.base,studies:x.observed}));
      const current=spans(focused);
      const score=o=>{
       const other=spans(peer(o)),common=[...current].filter(v=>other.has(v)).length;
       return common/Math.max(1,current.size+other.size-common);
      };
      const rank=(a,b)=>score(b)-score(a)||a.cost-b.cost||namedComparisonSwitches(a,focused)-namedComparisonSwitches(b,focused);
      candidates.sort((a,b)=>rank(a,b)||peer(a).id-peer(b).id);
      if(!candidates.length)return message('No verified pair fits the current limits and protected settings. The existing plan is unchanged.');
      const ties=candidates.filter(o=>!rank(o,candidates[0]));
      if(ties.length>1&&!matchAnswer){
       session.matchQuestion={focused,group:session.group,spent,protect,at:now,records:checked.map(x=>({x,at:x.checkedAt,observed:x.observed})),ids:ties.map(o=>peer(o).id)};
       return message('Equal verified matches for '+focused.sample.base.split(' ')[1]+'. Choose between '+ties.map(market).join(' and ')+'.');
      }
      const selected=matchAnswer?ties.find(o=>market(o)===matchAnswer[1]&&prior.ids.includes(peer(o).id)):ties[0];
      if(!selected)return message('That market was not among the tied matches. Request a fresh match.');
      const ids=[focused.id,peer(selected).id];
      for(const x of checked)rules[x.id]=ids.includes(x.id)?(rules[x.id]==='protect'?'protect':'require'):'exclude';

      session.group={options:[selected],fits:[selected],ties:[selected],limit,rules,required:focused.id,namedIds:ids,
       namedSwitchCap:Number.isFinite(cap)?cap:null,namedStart:focused.id,model,spent,start:spent,origin:spent,
       records:checked.map(x=>({x,observed:x.observed,at:x.checkedAt}))};
      session.groupLead=null;session.failedComparison=null;
      action=!selected.cost?'preview':selected.rows.some(r=>r.x===focused&&r.steps.length)?'prepare':'open next';
     }
     if(checkpoint){
      const op=checkpoint[1],saved=session.comparisonCheckpoint;
      if(op==='discard'){
       session.comparisonCheckpoint=null;
       return message('Comparison checkpoint cleared. Active plan retained.');
      }
      if(q==='recheck combined pace'){
       const plan=session.group;
       if(!plan?.combinedIds)return message('Use a combined plan first.');
       if(plan.pending)return message('Verify the pending chart before checking combined pace.');
       const best=plan.chosen||plan.ties[0];
       const models=plan.unionModels||[];
       return message(namedComparisonUnionPace(plan,best,focused,now,models.map(m=>({...m,travel:studyTravel(m),stage:n=>learnPairs&&pairMedian(n)}))));
      }
      if(q==='review combined protections')return message(session.group?.combinedIds?namedComparisonUnionProtection(session.group):'Use a combined plan first.');
      const combined=q==='use combined comparison'||q==='plan combined comparison'||q==='preview combined comparison';
      const sequence=['open best split start','explain saved first handoff','explain current first handoff','use recommended split sequence','find split starting charts','check split sequence','recommend split sequence','time saved layout first','time current layout first'].includes(q);
      const splitWork=sequence||['price split comparison','route split comparison','check split capacity','compare split and combined costs'].includes(q);
      const chosenStart=/^start next layout on ([a-z]{2,18})$/.exec(q);
      const handoff=chosenStart||['check next layout budget','preview next layout','open next layout start','review next layout','check next layout timing','continue second layout'].includes(q);
      const split=handoff||splitWork||['check split comparison risks','which layout should go first','preview shared panels','preview checkpoint layout'].includes(q);
      if(q==='preview next layout'||q==='preview combined comparison'||split&&q.startsWith('preview '))session.preview=null;
      if(split||combined||q==='audit checkpoint progress'||op==='refresh'||op==='save'||op==='swap'||q==='compare checkpoint layouts'||q==='compare checkpoint times'||q==='check checkpoint risks'){
       if(op!=='save'&&!saved)return message('No saved comparison checkpoint.');
       const group=session.group;
       if(!group?.namedIds)return message('Choose a named comparison before saving.');
       const best=group.chosen||(group.ties.length===1?group.ties[0]:null);
       if(!best)return message('Choose one comparison option before saving.');
       if(group.spent!==spent)return message('Recheck the comparison budget before saving.');
       const records=group.records.map(r=>({...r}));
       const end=Math.min(group.model?.end??Infinity,session.at+119999,...records.map(r=>r.at+119999));
       const lead=session.groupLead?.group===group&&session.groupLead.best===best?session.groupLead:null;
       const snapshot={group:{...group,records,proposal:null,pending:null},best,lead,at:now,spent,focused,end,records};
       const problem=namedComparisonCheckpointBlocker(snapshot,session,checked,now);
       if(problem)return message(problem);
       if(op==='save'){
        session.comparisonCheckpoint=copyComparisonCheckpoint(snapshot);
        return message('Comparison checkpoint saved for samples '+best.ids+'. No approvals saved.');
       }
       if(handoff||op==='refresh'||q==='audit checkpoint progress'){
        if(handoff&&session.lastHandoff?.group===group&&session.lastHandoff.previous===saved)return message('Second layout already active. Continue the current comparison.');
        if(now<saved.at||now>=saved.end)return message('The checkpoint expired. Verify the charts again.');
        const blocker=namedComparisonRefreshBlocker(saved,snapshot,session,checked,now);
        if(blocker)return message(blocker);
        if(q==='audit checkpoint progress')return message(namedComparisonRefreshReport(saved,snapshot,checked));
        const result=namedComparisonRebase(saved,checked,session,spent,now);
        if(result.error)return message(result.error);
        if(handoff){
         const next=result.snapshot;
         const unsafe=namedComparisonHandoffGuard(snapshot,next,checked);
         if(unsafe)return message(unsafe);
         if(q==='review next layout')return message(namedComparisonHandoffSummary(next,focused));
         const models=next.group.unionModels?.length?next.group.unionModels:[next.group.model].filter(Boolean);
         const rates=models.map(m=>({...m,travel:studyTravel(m),stage:n=>learnPairs&&pairMedian(n)}));
         if(q==='check next layout budget')return message(namedComparisonHandoffBudget(snapshot,next,saved,session,checked));
         const stable=time=>session.group===group&&session.comparisonCheckpoint===saved&&(group.chosen||group.ties[0])===best&&
          !namedComparisonCheckpointBlocker(snapshot,session,checked,time)&&!namedComparisonCheckpointBlocker(next,session,checked,time);
         if(chosenStart||q==='open next layout start'){
          let target;
          if(chosenStart){
           const market=namedComparisonMarket(chosenStart[1],checked,focused);
           if(market.error)return message(market.error);
           target=next.best.rows.find(r=>r.x.id===market.id&&r.steps.length)?.x;
           if(!target)return message('Choose an unfinished chart in the second layout.');
           const check=namedComparisonHandoffTiming(next,target,now,rates);
           if(check.error)return message(check.error);
          }else{
           const start=namedComparisonHandoffStart(next,focused,now,rates);
           if(start.error)return message(start.error);
           target=start.x;
          }
          if(target===focused)return message('Already on the next starting chart, sample '+target.id+'.');
          const base=target.sample.base;
          if(!draftTarget(base))return message('Cannot verify the starting chart.');
          session.preview=null;
          return {navigate:base,valid:()=>{
           const live=currentChart(),time=Date.now();
           return valid()&&stable(time)&&!session.preview&&live?.base===active.base&&live.layout===active.layout&&
            !namedComparisonHandoffTiming(next,target,time,rates).error;
          }};
         }
         const timing=namedComparisonHandoffTiming(next,focused,now,rates);
         if(timing.error)return message(timing.error);
         if(q==='check next layout timing')return message(timing.summary);
         if(q==='preview next layout'){
          const result=namedComparisonHandoffPreview(next);
          if(result.error)return message(result.error);
          const preview=previewGrid(result.rows,checked,119999);
          if(!preview.preview)return preview;
          return {...preview,guard:()=>stable(Date.now())&&preview.guard()};
         }
         const previous=copyComparisonCheckpoint(snapshot);
         session.preview=null;session.groupTravel=null;session.failedComparison=null;
         session.comparisonCheckpoint=previous;
         session.group=next.group;session.groupLead=next.lead;
         session.lastHandoff={group:session.group,previous};
         return message('Second layout active. '+namedComparisonHandoffSummary(next,focused));
        }
        session.comparisonCheckpoint=result.snapshot;
        session.preview=null;
        return message('Checkpoint refreshed. Remaining additions, '+result.snapshot.best.cost+'. Original deadline retained. Preview again before approval.');
       }
       const stale=namedComparisonCheckpointBlocker(saved,session,checked,now);
       if(stale)return message(stale);
       const previewBoth=rows=>{
        const order=session.groupLead,preview=previewGrid(rows,checked,119999);
        if(!preview.preview)return preview;
        return {...preview,guard:()=>{
         const time=Date.now();
         return session.group===group&&session.groupLead===order&&session.comparisonCheckpoint===saved&&
          (group.chosen||group.ties[0])===best&&group.model===snapshot.group.model&&
          !namedComparisonCheckpointBlocker(snapshot,session,checked,time)&&!namedComparisonCheckpointBlocker(saved,session,checked,time)&&preview.guard();
        }};
       };
       if(splitWork){
        const {rows,shared}=namedComparisonSplitWork(saved,snapshot);
        const cost=rows.reduce((n,r)=>n+r.steps.length,0);
        const approvals=work=>work.reduce((n,r)=>n+Math.ceil(r.steps.length/7),0);
        const room=session.limit-spent-checked.reduce((n,x)=>n+x.steps.length,0);
        if(sequence){
         const order=namedComparisonSplitDependencies(saved,snapshot);
         if(q==='explain saved first handoff')return message(namedComparisonSplitHandoff(saved,snapshot));
         if(q==='explain current first handoff')return message(namedComparisonSplitHandoff(snapshot,saved));
         if(q==='check split sequence')return message(order.summary);
         const blocked=namedComparisonSplitGate(rows,session,room,saved,snapshot);
         if(blocked)return message(blocked);
         const rates=[saved.group.model,group.model].filter(Boolean).map(m=>({...m,travel:studyTravel(m),stage:n=>learnPairs&&pairMedian(n)}));
         if(q==='find split starting charts')return message(namedComparisonSplitStart(saved,snapshot,checked,now,rates));
         if(q==='open best split start'){
          const {x,error}=namedComparisonSplitChoice(saved,snapshot,checked,now,rates,focused);
          if(error)return message(error);
          if(x===focused)return message('Already on a best starting chart, sample '+x.id+'.');
          const base=x.sample.base;
          if(!draftTarget(base))return message('Cannot verify the starting chart.');
          session.preview=null;
          return {navigate:base,valid:()=>{
           const live=currentChart(),time=Date.now();
           return valid()&&session.group===group&&session.comparisonCheckpoint===saved&&!session.preview&&
            live?.base===active.base&&live.layout===active.layout&&(group.chosen||group.ties[0])===best&&
            !namedComparisonCheckpointBlocker(snapshot,session,checked,time)&&!namedComparisonCheckpointBlocker(saved,session,checked,time)&&
            namedComparisonSplitChoice(saved,snapshot,checked,time,rates,focused).x===x;
          }};
         }
         const a=order.savedFirst?namedComparisonSplitEstimate(saved,snapshot,focused,rates,now):null;
         const b=order.currentFirst?namedComparisonSplitEstimate(snapshot,saved,focused,rates,now):null;
         if(q==='time saved layout first')return message(a?.summary||order.summary);
         if(q==='time current layout first')return message(b?.summary||order.summary);
         if(!a&&!b)return message(order.summary);
         if((!a||a.blocked)&&(!b||b.blocked))return message('No compatible order meets the switch limits. '+[a,b].filter(Boolean).map(t=>t.summary).join(' '));
         const winner=!b||b.blocked||a&&!a.blocked&&a.margin>=b.margin?a:b;
         if(winner.margin!=null&&winner.margin<0)return message('No compatible order meets both deadlines. '+winner.summary);
         if(a&&b&&!a.blocked&&!b.blocked&&a.margin===b.margin)return message('Either order preserves the chart settings. '+(a.margin==null?'No timing model available.':'Equal deadline margins. '+a.summary));
         if(q==='use recommended split sequence'){
          session.preview=null;session.groupTravel=null;session.failedComparison=null;
          if(winner===a){
           const copy=copyComparisonCheckpoint(saved);
           session.comparisonCheckpoint=copyComparisonCheckpoint(snapshot);
           session.group=copy.group;session.groupLead=copy.lead;
          }
          return message((winner===a?'Saved layout now active.':'Current layout stays first.')+' Second layout kept as a checkpoint. Verify changes before refreshing it.');
         }
         return message((winner===a?'Saved layout first. ':'Current layout first. ')+winner.summary);
        }
        if(q==='check split capacity')return message(namedComparisonSplitCapacity(rows,session,room,saved,snapshot));
        if(q==='route split comparison'){
         const rates=[saved.group.model,group.model].filter(Boolean).map(m=>({...m,travel:studyTravel(m),stage:n=>learnPairs&&pairMedian(n)}));
         return message(namedComparisonSplitRoute(rows,focused,rates));
        }
        const splitApprovals=approvals(rows)+2;
        if(q==='price split comparison')return message('Unique additions, '+cost+'. Shared savings, '+shared+'. Estimated approvals, '+splitApprovals+' including both layouts. Recheck plans after edits.');
        const {option,error}=namedComparisonUnion(saved,snapshot,session);
        const first='Separate layouts, '+cost+' additions and '+splitApprovals+' approvals. ';
        if(error)return message(first+error);
        const together=approvals(option.rows)+1;
        const blocker=namedComparisonUnionBlocker(saved,snapshot,option);
        return message(first+'Combined layout, '+option.cost+' additions and '+together+' approvals. '+
         (option.cost>cost?'Combining adds '+(option.cost-cost)+' study changes. ':'Same study workload. ')+
         (blocker||'Cost estimate only. Check timing and conflicts before proceeding.'));
       }
       if(q==='check split comparison risks')return message(namedComparisonSharedConflicts(saved,snapshot));
       if(q==='which layout should go first')return message(namedComparisonSplitTiming(saved,snapshot,now,[saved.group.model,group.model].filter(Boolean)));
       if(q==='preview shared panels'){
        const result=namedComparisonSharedPanels(saved,snapshot);
        return result.error?message(result.error):previewBoth(result.rows);
       }
       if(q==='preview checkpoint layout'){
        if(saved.best.cost)return message('Finish and verify the saved chart changes first.');
        return previewBoth(namedComparisonCheckpointRows(saved));
       }
       if(combined){
        const {option,rows,error}=namedComparisonUnion(saved,snapshot,session);
        if(error)return message(error);
        const blocked=namedComparisonUnionBlocker(saved,snapshot,option);
        if(blocked)return message(blocked);
        const rates=[saved.group.model,group.model].filter(Boolean).map(m=>({...m,travel:studyTravel(m),stage:n=>learnPairs&&pairMedian(n)}));
        const timing=namedComparisonUnionTime(saved,snapshot,option,focused,now,rates);
        if(timing.error)return message(timing.error);
        if(q==='use combined comparison'){
         const plan=namedComparisonUnionPlan(saved,snapshot,option,rows,checked,spent,focused);
         plan.combinedProtected=namedComparisonUnionSafeguards(saved,snapshot,option);
         plan.model=namedComparisonUnionSchedule(saved,snapshot,rates,option,focused);
         plan.unionModels=[saved.group.model,group.model].filter(Boolean).map(m=>({...m}));
         const costs=rates.map(m=>namedComparisonDuration(option,focused,m));
         plan.unionSlowIndex=costs.indexOf(Math.max(...costs));
         session.preview=null;session.groupLead=null;session.groupTravel=null;session.failedComparison=null;
         session.group=plan;
         return message('Combined plan ready. Samples '+plan.combinedIds.join(', ')+'. Additions needed, '+option.cost+'. No chart changes.');
        }
        const work=rows.filter(r=>r.steps.length).map(r=>r.x.sample.base.slice(5)+', '+r.steps.join(', '));
        if(q==='plan combined comparison'||work.length)return message('Combined samples '+rows.map(r=>r.x.id).join(', ')+'. Additions needed, '+option.cost+'. '+
         (work.length?'Verify these changes before layout approval. '+work.join('. ')+'. ':'Ready for a layout preview. ')+(timing.summary||''));
        return previewBoth(rows);
       }
       if(q==='compare checkpoint layouts')return message(namedComparisonCheckpointDelta(saved,snapshot));
       if(q==='check checkpoint risks')return message(namedComparisonCheckpointRisk(saved,snapshot));
       if(q==='compare checkpoint times'){
        const model=group.model||saved.group.model;
        if(!model)return message('Use a timed plan for one of the comparisons first.');
        return message(namedComparisonCheckpointRace(saved,snapshot,focused,now,{...model,travel:studyTravel(model),stage:n=>learnPairs&&pairMedian(n)}));
       }
       session.comparisonCheckpoint=copyComparisonCheckpoint(snapshot);
      }
      if(!saved)return message('No saved comparison checkpoint.');
      const problem=namedComparisonCheckpointBlocker(saved,session,checked,now);
      if(problem)return message(problem);
      if(op==='read')return message(namedComparisonCheckpointSummary(saved));
      if(!op){
       const model=saved.group.model;
       return message(namedComparisonCheckpointTiming(saved,focused,now,model?{...model,travel:studyTravel(model),stage:n=>learnPairs&&pairMedian(n)}:null));
      }
      const restoredSnapshot=copyComparisonCheckpoint(saved),restored=restoredSnapshot.group;
      session.preview=null;session.groupTravel=null;session.failedComparison=null;
      session.group=restored;
      session.groupLead=restoredSnapshot.lead;
      return message((op==='swap'?'Plans exchanged. Active samples ':'Comparison checkpoint restored for samples ')+saved.best.ids+'. Preview again before approval.');
     }
     if(recoverComparison){
      const request=session.failedComparison;
      if(!request||!session.comparisonHabits)return message('No recent failed comparison in this review.');
      if(pending||request.group!==session.group||request.spent!==spent||request.records.some(r=>!checked.includes(r.x)||r.at!==r.x.checkedAt||r.observed!==r.x.observed))
       return message('The review changed. Request a fresh comparison first.');
      const room=session.limit-spent-checked.reduce((sum,x)=>sum+x.steps.length,0);
      if(q==='where should i start instead')return message(namedComparisonRestart(request,checked,session,room));
      if(q==='what would make that comparison work')return message(namedComparisonRetry(request,checked,session,focused,room));
      if(substituteRequest){
       request.menu=null;
       const anchor=namedComparisonMarket(substituteRequest[1],checked,focused);
       if(anchor.error)return message(anchor.error);
       if(!request.ids.includes(anchor.id))return message('Keep a market from the failed comparison.');
       if(request.protectedId&&request.protectedId!==anchor.id)return message('Keep the protected market in this comparison.');
       const options=namedComparisonSubstitutes(request,anchor.id,checked,session,focused,room);
       if(!options.length)return message('No substitute fits these restrictions.');
       request.menu={anchor:anchor.id,focused,options};
       return message(options.map((o,i)=>'Option '+(i+1)+', samples '+o.ids+', '+o.rows.map(r=>r.x.sample.base.slice(5)).join(' and ')+', additions '+o.cost+'.').join(' '));
      }
      if(chooseStart||q==='open best starting chart'){
       if(session.extension||session.pairJob||session.completedPair?.third||session.gapRun?.batch)return message('Resolve other chart work first.');
       const {x,error}=chooseStart?namedComparisonChooseStart(request,checked,session,room,chooseStart[1]):namedComparisonBestStart(request,checked,session,room,focused);
       if(error)return message(error);
       if(x===focused)return message((chooseStart?'Already on the selected chart, sample ':'Already on the best starting chart, sample ')+x.id+'.');
       const base=x.sample.base;
       if(!draftTarget(base))return message('Cannot verify the starting chart.');
       session.preview=null;
       return {navigate:base,valid:()=>{
        const live=currentChart();
        return valid()&&session.failedComparison===request&&session.group===request.group&&!session.group?.pending&&!session.preview&&
         !session.extension&&!session.pairJob&&!session.completedPair?.third&&!session.gapRun?.batch&&(session.extended||0)===spent&&
         live?.base===active.base&&live.layout===active.layout&&request.records.every(r=>!r.x.drift&&r.at===r.x.checkedAt&&r.observed===r.x.observed&&Date.now()>=r.at&&Date.now()-r.at<120000);
       }};
      }
      let selectedIds=request.ids;
      if(!retryComparison){
       const menu=request.menu;
       if(!menu||menu.focused!==focused)return message('Request the substitute list again and choose a listed option.');
       if(q==='compare substitute tradeoffs')return message(namedComparisonSubstituteFrontier(menu.options,focused));
       const picked=preserveAnchor?namedComparisonSubstituteGuard(menu.options,menu.anchor,focused):
        automaticSubstitute?namedComparisonClosest(request,menu.options,checked):{index:Number((useSubstitute||explainSubstitute)[1])-1};
       if(picked.error)return message(picked.error);
       const choice=menu.options[picked.index];
       if(!choice)return message('Request the substitute list again and choose a listed option.');
       if(explainSubstitute)return message(namedComparisonSubstituteDifference(request,choice,checked));
       const other=choice.rows.find(r=>r.x.id!==menu.anchor).x.id;
       selectedIds=request.ids.map(id=>id===menu.anchor?id:other);
       if(session.group?.combinedIds){
        const protect=preserveAnchor?menu.anchor:request.protectedId;
        const protectedMarket=checked.find(x=>x.id===protect)?.sample.base.split(' ')[1]||'';
        const conflict=namedComparisonRecipeConflict(session.group,selectedIds,{protectedMarket,limit:request.limit,cap:request.cap,extras:false},checked);
        if(conflict)return message(conflict.replace('Your usual comparison','This substitute'));
       }
      }
      const label=id=>checked.find(x=>x.id===id).sample.base.slice(5).replace(' ',' at ');
      namedRequest=[q,...selectedIds.map(label),String(request.limit),retryComparison&&request.extras,preserveAnchor?label(request.menu.anchor):request.protectedId?label(request.protectedId):'',request.cap==null?undefined:String(request.cap)];
     }
     if(namedRequest){
      if(!routineQuery&&!explainRoutine&&!retryComparison)session.failedComparison=null;
      if(!explainRoutine&&(!routineQuery||replayRequest))session.preview=null;
      if(pending)return message('Finish or dismiss the prepared chart before starting another comparison.');
      const pair=namedRequest.slice(1,3).map(name=>namedComparisonMarket(name,checked,focused));
      const invalid=pair.find(item=>item.error);
      if(invalid)return message(invalid.error);
      const ids=pair.map(item=>item.id);
      if(ids[0]===ids[1])return message('Both names point to the same chart. Choose two different markets.');
      if(replayRequest||explainRoutine||routineQuery){
       if(!session.comparisonHabits)return message('Comparison learning is off. No routine saved.');
       const pattern=namedComparisonPattern(ids,checked,0);
       let choice;
       if(routineQuery){
        const history=session.comparisonHabits,options=namedComparisonAlternatives(history,pattern.key);
        if(!options.length)return message('No repeated routines for this pair.');
        if(routineQuery[1]==='list comparison routines')return message(options.map(({recipe,count,total},i)=>
         'Routine '+(i+1)+'. '+namedComparisonRecipeSummary(recipe,count,total)).join(' '));
        if(routineQuery[1]==='compare routines')return message(options.length<2?'Only one repeated routine for this pair.':namedComparisonRoutineDifference(options));
        const room=session.limit-spent-checked.reduce((sum,x)=>sum+x.steps.length,0);
        const trial=({recipe},i)=>{
         const conflict=namedComparisonRecipeConflict(session.group,ids,recipe,checked);
         const result=conflict?{error:conflict}:namedComparisonTrial(recipe,ids,checked,session,focused,room);
         return {number:i+1,recipe,...result};
        };
        if(protectRoutine){
         const market=namedComparisonMarket(protectRoutine[3],checked,focused);
         if(market.error)return message(market.error);
         if(!ids.includes(market.id))return message('Choose one of the two named charts to protect.');
         const result=namedComparisonRoutineFilter(options.map(trial),market.id);
         return message(result.error||'Matching routines, '+result.matches.map(t=>t.number).join(', ')+'. Selection unchanged.');
        }
        if(timeRoutine){
         const plan=session.group,model=plan?.model;
         if(!model||!plan.namedIds?.every(id=>ids.includes(id)))return message('Use a timed plan for this pair first.');
         const end=Math.min(model.end,session.at+119999,...plan.records.map(r=>r.at+119999));
         if(end<=now)return message('The timed plan has expired. Fit a new deadline.');
         const seconds=Math.min(Number(timeRoutine[3]),(end-now)/1000);
         const rates={...model,travel:studyTravel(model),stage:n=>learnPairs&&pairMedian(n)};
         return message(namedComparisonRoutineTime(options.map(trial),focused,seconds,rates));
        }
        if(routineQuery[1]==='find easiest routine')return message(namedComparisonRecommend(options.map(trial),focused));
        if(routineQuery[1]==='check routine conflicts')return message(namedComparisonRoutineRisks(options.map(trial)));
        if(routineQuery[1]==='find shared edits'){
         const viable=options.map(trial).filter(t=>t.best);
         if(viable.some(t=>t.tied))return message('Resolve tied layouts before comparing shared edits.');
         if(viable.length<2)return message('At least two feasible routines are needed.');
         const shared=[];
         for(const {x,steps} of viable[0].best.rows){
          const common=steps.filter(step=>viable.every(t=>t.best.rows.some(r=>r.x.id===x.id&&r.steps.includes(step))));
          if(common.length)shared.push(x.sample.base.slice(5)+', '+common.join(', '));
         }
         return message('Across '+viable.length+' feasible routines, '+(shared.join('. ')||'no shared additions')+'. No chart changes.');
        }
        choice=options[Number(routineQuery[2])-1];
        if(!choice)return message('Choose a routine from 1 through '+options.length+'.');
        if(routineQuery[1].startsWith('find fallback for '))return message(namedComparisonRoutineFallback(options.map(trial),Number(routineQuery[2]),focused));
        if(routineQuery[1].startsWith('test ')){
         const {number,best,tied,error}=trial(choice,Number(routineQuery[2])-1);
         return message('Routine '+number+'. '+(error||(tied?'Tied layouts. One option, samples ':'Samples ')+best.ids+'. Additions, '+best.cost+'. Switches, '+namedComparisonSwitches(best,focused)+'. No selection changed.'));
        }
        if(routineQuery[1].startsWith('forget ')){
         session.comparisonHabits=namedComparisonForgetRoutine(history,pattern.key,choice.recipe);
         return message('Removed '+(history.length-session.comparisonHabits.length)+' requests. Current plan retained.');
        }
       }
       const {recipe,count,total}=choice||namedComparisonRecipe(session.comparisonHabits,pattern.key);
       if(!recipe)return message('No consistent routine for this pair. Most frequent combination, '+count+' of '+total+'. Choose the settings explicitly.');
       if(explainRoutine)return message(namedComparisonRecipeSummary(recipe,count,total));
       const conflict=namedComparisonRecipeConflict(session.group,ids,recipe,checked);
       if(conflict)return message(conflict);
       if(pattern.lead!==recipe.lead)ids.reverse();
       namedRequest[3]=String(recipe.limit);
       namedRequest[4]=recipe.extras;
       namedRequest[5]=recipe.protectedMarket;
       namedRequest[6]=recipe.cap==null?undefined:String(recipe.cap);
      }
      const rules={};
      for(const x of checked){
       if(ids.includes(x.id))rules[x.id]='require';
       else if(!namedRequest[4])rules[x.id]='exclude';
      }
      const room=session.limit-spent-checked.reduce((sum,x)=>sum+x.steps.length,0);
      const limit=Math.min(Number(namedRequest[3]),room);
      const conflictNotice=(kind,needed,allowed,market='',remember=true)=>{
       if(!session.comparisonHabits||replayRequest||useSubstitute||retryComparison)return '';
       const {key}=namedComparisonPattern(ids,checked,0);
       session.failedComparison={ids,limit,cap:namedRequest[6]==null?null:Number(namedRequest[6]),protectedId:required,extras:!!namedRequest[4],
        group:session.group,spent,records:checked.map(x=>({x,at:x.checkedAt,observed:x.observed}))};
       if(!remember)return '';
       const event={key,kind,market,needed,allowed},events=session.comparisonMistakes||[];
       const hint=namedComparisonMistakeHint(events,event);
       session.comparisonMistakes=events.concat(event).slice(-12);
       return hint?hint.trim()+' ':'';
      };
      let {options,fits}=alignedGroups(checked,session,limit,0,rules);
      let required=0;
      if(namedRequest[5]){
       const keep=namedComparisonMarket(namedRequest[5],checked,focused);
       if(keep.error)return message(keep.error);
       if(!ids.includes(keep.id))return message('Choose one of the two named charts to keep unchanged.');
       required=keep.id;
       rules[required]='protect';
       const unrestricted=options;
       options=namedComparisonProtection(options,required);
       if(!options.length){
        const market=checked.find(x=>x.id===required).sample.base.split(' ')[1];
        const hint=conflictNotice('protection',null,null,market,unrestricted.some(o=>o.cost<=room));
        return message(hint+namedComparisonProtectionAdvice(unrestricted,required));
       }
       fits=namedComparisonProtection(fits,required);
      }
      if(!fits.length){
       const needed=Math.min(...options.map(o=>o.cost));
       const hint=conflictNotice('budget',needed,limit,'',needed<=room);
       return message(hint+namedComparisonGap(options,limit,room)+(session.group?' Previous plan retained.':''));
      }
      if(namedRequest[6]){
       const needed=Math.min(...fits.map(o=>namedComparisonSwitches(o,focused)));
       fits=fits.filter(o=>namedComparisonSwitches(o,focused)<=Number(namedRequest[6]));
       if(!fits.length)return message(conflictNotice('switches',needed,Number(namedRequest[6]))+namedComparisonTravelAdvice(options.filter(o=>o.cost<=room),limit,Number(namedRequest[6]),focused));
      }
      if(retryComparison)session.failedComparison=null;
      const ties=namedComparisonPreference(fits,focused);
      session.groupLead=null;
      session.group={options,fits,ties,limit,rules,required,namedIds:ids,namedPairOnly:!namedRequest[4],namedSwitchCap:namedRequest[6]===undefined?null:Number(namedRequest[6]),namedStart:focused?.id,spent,start:spent,origin:spent,records:checked.map(x=>({x,observed:x.observed,at:x.checkedAt}))};
      if(ties.length>1)return message('Equal comparisons. '+ties.map((o,i)=>'Option '+(i+1)+', samples '+o.ids).join('. ')+'. Choose an option.');
      const best=ties[0],history=session.comparisonHabits;
      const hints=[];
      if(history&&!replayRequest&&!useSubstitute){
       const pattern=namedComparisonPattern(ids,checked,required);
       const resolved=namedComparisonResolved(session.comparisonMistakes||[],pattern.key,best,focused,pattern.protectedMarket);
       session.comparisonMistakes=resolved.remaining;
       hints.push(resolved.notice);
       const previous=history.filter(h=>h.key===pattern.key);
       const other=checked.find(x=>x.id===ids[1]).sample.base.split(' ')[1];
       const votes=previous.filter(h=>h.lead===other).length;
       if(votes>=2&&votes>previous.length/2)hints.push('You usually lead with '+other+'. Keeping the requested order.');
       const budget=Number(namedRequest[3]),cap=session.group.namedSwitchCap;
       hints.push(namedComparisonProtectionHabit(history,pattern,best),namedComparisonHabit(history,pattern,budget,cap));
       session.comparisonHabits=history.concat({...pattern,limit:budget,cap,extras:!!namedRequest[4]}).slice(-12);
      }
      return message((routineQuery?'Routine '+routineQuery[2]+' ready, samples ':replayRequest?'Usual comparison ready, samples ':'Comparison ready, samples ')+best.ids+'. '+(best.cost?best.cost+' additions needed. Start with the unfinished charts.':'Ready for a layout preview.')+(namedRequest[6]?' Estimated chart switches from here, '+namedComparisonSwitches(best,focused)+'.':'')+hints.filter(Boolean).map(h=>' '+h.trim()).join(''));
     }
     if(groupRequest){
      const limit=Math.min(Number(groupRequest[1]),session.limit-spent-checked.reduce((sum,x)=>sum+x.steps.length,0));
      const required=Number(groupRequest[2]||0);
      const {options,fits,ties}=alignedGroups(checked,session,limit,required);
      session.preview=null;
      if(!fits.length){
       const reason=options.length?'No group fits. Minimum additions needed, '+Math.min(...options.map(o=>o.cost))+'. Available, '+limit+'.':'No distinct markets match the required sample, intervals and space.';
       return message(reason+(session.group?' Previous plan retained. Preview again before approval.':''));
      }
      session.groupLead=null;
      session.group={options,fits,ties,limit,required,spent,start:spent,origin:spent,records:checked.map(x=>({x,observed:x.observed,at:x.checkedAt}))};
      if(ties.length>1)return message('Equal groups. '+ties.map((o,i)=>'Option '+(i+1)+', samples '+o.ids).join('. ')+'. No selection made.');
      const best=fits[0];
      return message('Largest group, samples '+best.ids+'. Additions needed, '+best.cost+'. Charts to edit, '+best.visits+'. Shared durations after alignment, '+best.targets.size+'.');
     }
     const group=session.group;
     if(!group||group.spent!==spent||group.records.some(r=>r.x.observed!==r.observed||r.x.checkedAt!==r.at))
      return message('Find a fresh aligned group first.');
     if(action==='learn choices for'){
      session.groupVotes??=[];
      return message('Learning future confirmed timing tie choices in this review only. Suggestions still need confirmation.');
     }
     if(action==='inspect choices for'){
      if(!session.groupVotes?.length)return message('No confirmed timing choices learned in this review.');
      const last=session.groupVotes.at(-1),same=session.groupVotes.filter(v=>v.context===last.context);
      return message('Latest samples '+last.ids+'. Chosen '+same.filter(v=>v.ids===last.ids).length+' of '+same.length+' times with the same options and priorities.');
     }
     const travelStart=session.groupTravel;
     session.groupTravel=null;
     if(action==='learn switches for'){
      session.switchTimes??=[];
      return message('Timing future chart switches through preparation in this review, including your response time.');
     }
     if(action==='undo last switch for'){
      if(!session.switchTimes?.length)return message('No measured switch to remove.');
      session.switchTimes.pop();group.proposal=null;
      return message('Latest switch timing removed. Chart changes retained.');
     }
     if(action==='inspect switches for'){
      if(!session.switchTimes?.length)return message('No completed switches measured in this review.');
      return message('Median switch time, '+switchMedian()/1000+' seconds from '+session.switchTimes.length+' checks. Includes time until preparation.');
     }
     const estimateGroup=(o,model,timeline=null)=>{
       const end=Math.min(model.end,session.at+119999,...group.records.map(r=>r.at+119999));
       const visits=o.rows.filter(r=>r.steps.length).sort((a,b)=>Number(b.x===focused)-Number(a.x===focused));
       const switches=visits.length-Number(visits.some(r=>r.x===focused));
       const travel=studyTravel(model);
       let duration=0,approvals=1,measured=0;
       for(const r of visits){
        if(r.x!==focused)duration+=travel;
        for(let n=r.steps.length;n>0;n-=7){
         const count=Math.min(n,7),median=learnPairs&&pairMedian(count);
         approvals++;
         if(median)measured++;
         duration+=median||model.approval+count*model.addition;
         timeline?.push({label:'sample '+r.x.id+(r.steps.length>7?', stage '+(1+(r.steps.length-n)/7):''),duration});
        }
       }
       duration+=model.approval;
       timeline?.push({label:'layout approval',duration});
       return {o,visits,switches,duration,approvals,measured,end,margin:end-now-duration};
     };
     const timeLabel=ms=>Math.abs(ms)/1000+(Math.abs(ms)===1000?' second':' seconds');
     if(action==='clear timing for'){
      group.model=null;group.proposal=null;group.unionModels=null;
      return message('Group timing cleared. Membership and verified work retained.');
     }
     if(groupPriority||['show priorities for','clear priorities for','undo priority for'].includes(action)){
      const prior=group.priorities||{};
      if(groupPriority){
       const id=Number(groupPriority[1]),weight=Number(groupPriority[2]);
       if(!checked.some(x=>x.id===id)||group.rules?.[id]==='exclude')return message('Choose a verified market that is not excluded.');
       if(prior[id]===weight)return message('That priority is already set.');
       group.oldPriorities=prior;group.priorities={...prior,[id]:weight};group.proposal=null;
      }else if(action==='clear priorities for'){
       group.oldPriorities=prior;group.priorities={};group.proposal=null;
      }else if(action==='undo priority for'){
       if(!group.oldPriorities)return message('No earlier priorities to restore.');
       group.priorities=group.oldPriorities;group.oldPriorities=null;group.proposal=null;
      }
      const weights=Object.entries(group.priorities||{});
      return message(weights.length?'Timed fits maximize total priority first. '+weights.map(([id,w])=>'Sample '+id+', weight '+w+(group.rules?.[id]==='exclude'?', excluded':'')).join('. ')+'. Current selection unchanged.':'Timed fits prioritize market count. Current selection unchanged.');
     }
     if(action==='review priorities for'||action==='explain exclusions for'){
      if(pending)return message('Resolve the prepared chart before comparing constraints.');
      const limit=group.limit-(spent-group.start),rules=group.rules||{};
      const {options,fits}=alignedGroups(checked,session,limit,group.required,rules);
      if(action==='explain exclusions for'){
       const ids=Object.keys(rules).filter(id=>rules[id]==='exclude');
       if(!ids.length)return message('No explicit exclusions to test.');
       const size=Math.max(0,...fits.map(o=>o.rows.length));
       return message('Current maximum, '+size+' markets. '+ids.map(id=>{
        const relaxed={...rules};delete relaxed[id];
        const possible=alignedGroups(checked,session,limit,group.required,relaxed).options.filter(o=>o.rows.some(r=>r.x.id===Number(id)));
        const affordable=possible.filter(o=>o.cost<=limit);
        return 'Allowing sample '+id+' alone, '+(!possible.length?'still incompatible':!affordable.length?'needs '+(Math.min(...possible.map(o=>o.cost))-limit)+' more additions':'maximum including it, '+Math.max(...affordable.map(o=>o.rows.length))+' markets');
       }).join('. ')+'. Budget comparison only. Rules unchanged.');
      }
      const ids=Object.keys(group.priorities||{}).filter(id=>group.priorities[id]>0).map(Number);
      if(!ids.length)return message('No positive market priorities to check.');
      const joint=options.filter(o=>ids.every(id=>o.rows.some(r=>r.x.id===id)));
      if(!joint.length)return message('Priority samples '+ids.join(', ')+' cannot fit together under current restrictions and chart limits.');
      const minimum=Math.min(...joint.map(o=>o.cost)),model=group.proposal?.model||group.model;
      const intro='All priority markets together need at least '+minimum+' additions. ';
      if(minimum>limit)return message(intro+'Short by '+(minimum-limit)+'. No priorities changed.');
      if(!model)return message(intro+'Within the remaining budget. No deadline tested.');
      const margin=Math.max(...joint.filter(o=>o.cost<=limit).map(o=>estimateGroup(o,model).margin));
      return message(intro+'Fastest affordable option, '+(margin<0?'short by ':'margin ')+timeLabel(margin)+'. Selection unchanged.');
     }
     const cautious=action==='refit for slow switches in';
     const refit=action==='refit timed'||cautious;
     if(cautious&&!(session.switchTimes?.length>=2))return message('Measure at least two switches in this review first.');
     if(refit&&!group.model)return message('Use a timed group first.');
     const simulate=action==='simulate'||action==='ignore priorities when testing';
     const tieRequest=tieAnswer||timedOption||action==='clarify timed';
     if(tieRequest||simulate||refit||fitGroup||action==='use timed'||action==='explain timed'){
      if(pending)return message('Resolve the prepared chart before changing the schedule.');
      const saved=group.proposal||(simulate&&group.model?{model:group.model}:null);
      if(!refit&&!fitGroup&&!saved)return message('Fit the group to a time budget first.');
      const model=refit?{...group.model,slow:cautious}:fitGroup?{end:now+1000*Number(fitGroup[1]),approval:1000*Number(fitGroup[2]),addition:1000*Number(fitGroup[3]),travel:1000*Number(fitGroup[4])}:saved.model;
      const limit=group.limit-(spent-group.start);
      const {options,fits}=alignedGroups(checked,session,limit,group.required,group.rules);
      const trials=fits.map(o=>estimateGroup(o,model));
      const score=t=>t.o.rows.reduce((sum,r)=>sum+(group.priorities?.[r.x.id]||0),0);
      const bySize=(a,b)=>b.o.rows.length-a.o.rows.length||a.duration-b.duration||a.o.cost-b.o.cost||b.o.targets.size-a.o.targets.size;
      const rank=(a,b)=>score(b)-score(a)||bySize(a,b);
      const viable=trials.filter(t=>t.margin>=0).sort(rank);
      let winner=viable[0];
      if(simulate){
       if(weightProbe){
        const id=Number(weightProbe[2]),has=t=>t.o.rows.some(r=>r.x.id===id);
        if(!checked.some(x=>x.id===id))return message('Choose a verified sample.');
        if(group.rules?.[id]==='exclude')return message('Sample '+id+' is explicitly excluded. Priorities cannot override exclusions.');
        const compatible=options.filter(o=>has({o}));
        if(!compatible.length)return message('No compatible group includes sample '+id+' under current restrictions.');
        const affordable=trials.filter(has);
        if(!affordable.length)return message('Including sample '+id+' needs '+(Math.min(...compatible.map(o=>o.cost))-limit)+' more additions. Priority cannot change the budget.');
        const contenders=viable.filter(has);
        if(!contenders.length)return message('Sample '+id+' misses the deadline by at least '+timeLabel(Math.max(...affordable.map(t=>t.margin)))+'.');
        if(weightProbe[1]==='explain omission of'){
         if(has(winner))return message('Sample '+id+' is already in a highest ranked group.');
         const alt=contenders[0];
         const reason=score(winner)!==score(alt)?'priority score':winner.o.rows.length!==alt.o.rows.length?'market count':winner.duration!==alt.duration?'completion time':winner.o.cost!==alt.o.cost?'addition count':winner.o.targets.size!==alt.o.targets.size?'study coverage':'an unresolved tie';
         return message('Best alternative, samples '+alt.o.ids+', score '+score(alt)+', estimated '+timeLabel(alt.duration)+'. Deciding factor, '+reason+'.');
        }
        const base=group.priorities?.[id]||0;
        for(let weight=0;weight<=9;weight++){
         const value=t=>score(t)+(has(t)?weight-base:0);
         const compare=(a,b)=>value(b)-value(a)||bySize(a,b);
         const top=viable.slice().sort(compare)[0];
         if(viable.filter(t=>!compare(t,top)).every(has))return message('Minimum weight for sample '+id+' across all top groups, '+weight+'. Priorities unchanged.');
        }
        return message('No weight up to 9 guarantees this market. Priorities unchanged.');
       }
       const delay=waitProbe?1000*Number(waitProbe[1]):0,compare=waitProbe?rank:bySize;
       const remaining=viable.filter(t=>t.margin>=delay).sort(compare);
       if(!remaining.length)return message('No group fits. Short by '+timeLabel(Math.max(...trials.map(t=>t.margin))-delay)+'. Selection unchanged.');
       const top=remaining[0],ties=remaining.filter(t=>!compare(t,top));
       return message((waitProbe?'After delay':'Without priorities')+', '+(ties.length>1?'tied groups '+ties.map(t=>t.o.ids).join(' or '):'samples '+top.o.ids)+
        '. Margin '+timeLabel(top.margin-delay)+'. Selection unchanged.');
      }
      if(!winner){
       group.proposal=null;
       return message('No group fits. Short by '+(-Math.max(...trials.map(t=>t.margin))/1000)+' seconds including layout approval. Selection unchanged.');
      }
      const tied=viable.filter(t=>!rank(winner,t));
      const keys=tied.map(t=>t.o.ids);
      const context=JSON.stringify([keys.slice().sort(),group.priorities||{},group.rules||{},group.required]);
      if(!fitGroup&&!refit&&saved.keys){
       if(saved.spent!==spent||saved.keys.join('|')!==keys.join('|')){
        group.proposal=null;
        return message('Timed options changed. Fit the group again before choosing.');
       }
       const history=saved.answers||[];
       let available=history.at(-1)||keys.map((_,i)=>i+1);
       if(tieAnswer){
        if(tieAnswer[1]==='undo timed group answer'){
         if(!history.length)return message('No group answer to undo.');
         const answers=history.slice(0,-1);
         available=answers.at(-1)||keys.map((_,i)=>i+1);
         group.proposal={...saved,answers,question:null,ids:null};
         return message('Restored options '+available.join(', ')+'. Ask for another clarification.');
        }
        const question=saved.question;
        if(!question||now<question.at||now-question.at>15000||active.base!==question.base){
         saved.question=null;
         return message('Ask for a fresh group question on this chart first.');
        }
        available=available.filter(n=>question.yes.includes(n)===(tieAnswer[1]==='include that market'));
        saved.answers=[...history,available];saved.question=null;
        saved.ids=available.length===1?keys[available[0]-1]:null;
        if(saved.ids)return message('Proposed samples '+saved.ids+'. Confirm the timed selection separately.');
       }
       if(action==='clarify timed'||tieAnswer){
        if(available.length===1)return message('One option remains, '+available[0]+'. Undo the last answer to reconsider.');
        const splits=checked.map(x=>({x,yes:available.filter(n=>tied[n-1].o.rows.some(r=>r.x===x))}))
         .filter(s=>s.yes.length&&s.yes.length<available.length)
         .sort((a,b)=>Math.abs(2*a.yes.length-available.length)-Math.abs(2*b.yes.length-available.length)||a.x.id-b.x.id);
        const split=splits[0],no=available.filter(n=>!split.yes.includes(n));
        saved.question={yes:split.yes,at:now,base:active.base};
        return message('Should sample '+split.x.id+' be included? With it, options '+split.yes.join(', ')+'. Without it, options '+no.join(', ')+'. Choose a numbered option.');
       }
       if(timedOption){
        const t=tied[Number(timedOption[2])-1];
        if(!t)return message('Valid numbers are 1 through '+tied.length+'.');
        if(!available.includes(Number(timedOption[2])))return message('That option was ruled out. Undo your last answer to reconsider.');
        saved.question=null;
        if(timedOption[1]==='inspect')return message('Samples '+t.o.ids+'. '+t.o.rows.map(r=>'Sample '+r.x.id+', '+(r.steps.join(', ')||'ready')).join('. ')+'. Margin '+timeLabel(t.margin)+'.');
        group.proposal={...saved,question:null,ids:t.o.ids};
        return message('Proposed samples '+t.o.ids+'. Use the timed selection to confirm. No restrictions changed.');
       }
       if(!saved.ids)return message('Choose a timed group option before continuing.');
       winner=tied.find(t=>t.o.ids===saved.ids);
      }else if(tieRequest)return message('No saved timing tie. Fit the group first.');
      else if(tied.length>1){
       group.proposal={model,keys,spent};
       const votes=(session.groupVotes||[]).filter(v=>v.context===context);
       const preferred=keys.findIndex(id=>votes.filter(v=>v.ids===id).length>votes.length/2);
       const hint=votes.length>=2&&preferred>=0?' Past choices favor option '+(preferred+1)+'.':'';
       return message('Timing tie. '+keys.map((ids,i)=>'Option '+(i+1)+', samples '+ids).join('. ')+'.'+hint+' Select by number.');

      }
      const {o,visits,switches,duration,approvals,measured,margin}=winner;
      const largest=viable.slice().sort(bySize)[0];
      const priority=Object.keys(group.priorities||{}).length?' Priority score '+score(winner)+'.'+
       (largest.o.rows.length>o.rows.length?' Choosing priority costs '+(largest.o.rows.length-o.rows.length)+(largest.o.rows.length-o.rows.length===1?' panel.':' panels.'):''):'';
      if(fitGroup||refit){
       group.proposal={model,ids:o.ids,spent};
       return message('Suggested samples '+o.ids+'. Estimated '+duration/1000+(duration===1000?' second':' seconds')+' including layout approval. Margin '+margin/1000+' seconds.'+priority+' Selection unchanged.');
      }
      if(o.ids!==saved.ids||spent!==saved.spent){group.proposal=null;return message('Timed recommendation changed. Fit the group again. Selection unchanged.');}
      if(action==='explain timed'){
       const larger=trials.filter(t=>t.o.rows.length>o.rows.length);
       const alternative=largest.o.rows.length>o.rows.length?'. Larger feasible group, samples '+largest.o.ids+', priority score '+score(largest)+', estimated '+timeLabel(largest.duration)+'.':
        larger.length?'. Larger group short by '+timeLabel(Math.max(...larger.map(t=>t.margin)))+'.':'. No larger group within the addition budget.';
       return message('Approvals including layout, '+approvals+'. Switches, '+switches+(switches&&switchMedian()?', using measured travel':'')+'. Measured stages, '+measured+'. Edit order, '+(visits.map(r=>r.x.id).join(' then ')||'none')+
        alternative+priority);
      }
      session.preview=null;
      if(saved.keys&&session.groupVotes)session.groupVotes=session.groupVotes.concat({context,ids:o.ids}).slice(-12);
      session.group={...group,options,fits,ties:[o],chosen:o,limit,start:spent,proposal:null,beforeSwap:null,model};
      return message('Timed selection, samples '+o.ids+'. '+(visits.length?'Start with sample '+visits[0].x.id+'.':'Ready for layout preview.')+' No chart changes.');
     }
     if(groupRule||action==='undo restriction for'||action==='review restrictions for'){
      if(action==='review restrictions for'){
       const describe={protect:'read only',require:'required',exclude:'excluded'};
       const rules=Object.entries(group.rules||{}).map(([id,v])=>'sample '+id+' '+describe[v]);
       if(group.required)rules.unshift('sample '+group.required+' required by original request');
       return message(rules.length?rules.join('. ')+'.':'No extra market restrictions.');
      }
      if(pending)return message('Resolve the pending chart before changing restrictions.');
      const undo=!groupRule;
      if(undo&&!group.history?.length)return message('No earlier restriction to undo.');
      const rules=undo?group.history.at(-1):{...group.rules};
      if(groupRule){
       const id=Number(groupRule[2]),kind=groupRule[1];
       if(!checked.some(x=>x.id===id))return message('Choose a verified sample.');
       if(kind==='exclude'&&group.required===id)return message('That market is required by the original request.');
       if(rules[id]===kind)return message('Restriction already active.');
       if(rules[id])return message('Undo the existing restriction first. No rules replaced.');
       rules[id]=kind;
      }
      const limit=group.limit-(spent-group.start);
      const {options,fits,ties}=alignedGroups(checked,session,limit,group.required,rules);
      if(!fits.length)return message((options.length?'Minimum remaining additions, '+Math.min(...options.map(o=>o.cost))+'.':'No compatible group under those restrictions.')+' Previous rules retained.');
      const history=undo?group.history.slice(0,-1):[...(group.history||[]),group.rules||{}];
      session.group={...group,proposal:null,beforeSwap:null,start:spent,limit,rules,history,options,fits,ties,chosen:null};
      session.preview=null;
      if(ties.length>1)return message('Restrictions updated. '+ties.map((o,i)=>'Option '+(i+1)+', samples '+o.ids).join('. ')+'. Choose before continuing.');
      return message('Restrictions updated. Samples '+fits[0].ids+'. Remaining additions, '+fits[0].cost+'. No chart changes.');
     }
     if(resizeGroup||action==='compare budgets for'||action==='undo resize for'){
      const used=spent-group.origin,room=session.limit-spent-checked.reduce((n,x)=>n+x.steps.length,0);
      if(action==='compare budgets for'){
       const {options}=alignedGroups(checked,session,room,group.required,group.rules);
       const sizes=[...new Set(options.map(o=>o.rows.length))].sort((a,b)=>a-b);
       return message('Already counted, '+used+'. '+sizes.map(size=>{
        const cost=Math.min(...options.filter(o=>o.rows.length===size).map(o=>o.cost));
        return size+' markets need '+(cost+used)+' total'+(cost>room?', exceeds review limit by '+(cost-room):'');
       }).join('. ')+'. Current group budget, '+(group.limit+spent-group.start)+'.');
      }
      if(pending)return message('Verify or save the pending chart before resizing.');
      const undo=action==='undo resize for';
      if(undo&&!group.previousBudget)return message('No earlier group budget available.');
      const total=undo?group.previousBudget.total:Number(resizeGroup[1]);
      if(total<used)return message('Already verified '+used+' additions. Budget unchanged.');
      if(total-used>room)return message('Review limit allows '+(room+used)+' total additions. Budget unchanged.');
      const limit=total-used,{options,fits,ties}=alignedGroups(checked,session,limit,group.required,group.rules);
      if(!fits.length)return message('No group fits after counting verified work. Selection unchanged.');
      const prior={total:group.limit+spent-group.start,ids:(group.chosen||(group.ties.length===1?group.ties[0]:null))?.ids};
      const chosen=undo?ties.find(o=>o.ids===group.previousBudget.ids):null;
      session.preview=null;
      session.group={...group,proposal:null,beforeSwap:null,options,fits,ties,chosen,limit,start:spent,previousBudget:undo?null:prior};
      if(!chosen&&ties.length>1)return message('Budget updated. Equal options, '+ties.map((o,i)=>(i+1)+', samples '+o.ids).join('. ')+'. Choose before continuing.');
      const selected=chosen||ties[0];
      return message((undo?'Previous budget restored. ':'Budget updated. ')+'Samples '+selected.ids+'. Already counted, '+used+'. Remaining work, '+selected.cost+'. No charts changed.');
     }
     if(['choose','compare tied','undo choice for','prefer focused','prefer freshest'].includes(action)){
      if(group.ties.length<2)return message('No tied group options.');
      if(group.spent!==group.start)return message('Progress recorded. Find a new group before changing membership.');
      const oldest=o=>Math.min(...o.rows.map(r=>r.x.checkedAt));
      if(action==='compare tied'){
       const common=group.ties[0].rows.filter(({x})=>group.ties.every(o=>o.rows.some(r=>r.x===x)));
       return message('Shared samples, '+(common.map(r=>r.x.id).join(', ')||'none')+'. '+group.ties.map((o,i)=>
        'Option '+(i+1)+' adds samples '+o.rows.filter(r=>!common.some(c=>c.x===r.x)).map(r=>r.x.id).join(', ')+
        ', oldest check '+(now-oldest(o))/1000+' seconds ago, '+(o.rows.some(r=>r.x===focused&&r.steps.length)?'start here':'no edits here')).join('. ')+'.');
      }
      if(action==='undo choice for'){
       if(!group.chosen)return message('No tie choice to undo.');
       group.chosen=null;group.pending=null;session.preview=null;
       return message('Choice withdrawn. All tied options available. Charts unchanged.');
      }
      const latest=Math.max(...group.ties.map(oldest));
      const candidates=groupChoice?group.ties.filter((o,i)=>i+1===Number(groupChoice[1])):group.ties.filter(o=>
       action==='prefer focused'?o.rows.some(r=>r.x===focused):oldest(o)===latest);
      if(!candidates.length)return message('No matching group. Choose option 1 through '+group.ties.length+'.');
      if(candidates.length>1)return message('Still tied, options '+candidates.map(o=>group.ties.indexOf(o)+1).join(', ')+'. Selection unchanged.');
      group.chosen=candidates[0];group.proposal=null;group.pending=null;session.preview=null;
      return message('Selected samples '+group.chosen.ids+'. No chart changes.');
     }
     if(group.ties.length!==1&&!group.chosen)return message('Resolve the group tie before continuing.');
     const best=group.chosen||group.ties[0];
     if(namedFollowup){
      if(!group.namedIds)return message('Choose a named market comparison first.');
      if(pending)return message('Resolve the pending chart before reviewing the comparison.');
      const ids=group.namedIds,limit=group.limit-(spent-group.start);
      if(q==='why these additions')return message(namedComparisonOrigins(best,ids));
      if(q==='what do the extra charts cost')return message(namedComparisonCost(best,ids,focused));
      if(q==='why leave those markets out')return message(namedComparisonBlockers(best,ids,checked,limit,group.rules,session));
      if(best.rows.length===2)return message('Only the named pair remains.');
      const rules={...group.rules};
      for(const x of checked){
       if(ids.includes(x.id))continue;
       if(rules[x.id]==='require')return message('Sample '+x.id+' is required. Review restrictions first.');
       rules[x.id]='exclude';
      }
      const {options,fits,ties}=alignedGroups(checked,session,limit,group.required,rules);
      if(!fits.length)return message('The pair cannot fit the remaining budget. Comparison retained.');
      const saved=best.cost-fits[0].cost;
      session.preview=null;session.groupLead=null;
      session.group={...group,options,fits,ties,chosen:null,rules,history:[...(group.history||[]),group.rules],proposal:null,beforeSwap:null,previousBudget:null};
      return message('Kept samples '+ids.join(', ')+'. Saved '+saved+' planned additions. Verified chart settings retained.');
     }
     const panelLead=session.groupLead?.group===group&&session.groupLead.best===best?session.groupLead:null;
     const panelRows=namedComparisonOrder(best,group.combinedIds||group.namedIds);
     const firstPanel=panelLead?.first||panelRows[0];
     const orderedPanels=()=>[firstPanel,...panelRows.filter(r=>r!==firstPanel)];
     if(action==='audit comparability for'){
      if(pending||best.cost)return message('Finish and verify the group before checking comparability.');
      const spans=new Map();
      orderedPanels().forEach(({x},i)=>{
       for(const step of x.observed){
        const [,kind,bars]=step.split(' '),label=kind+' '+bars;
        if(!spans.has(label))spans.set(label,[]);
        spans.get(label).push({panel:i+1,minutes:Number(bars)*sampleUnits[x.frame]});
       }
      });
      const warnings=[];
      for(const [label,entries] of spans){
       if(entries.some(e=>e.minutes!==entries[0].minutes))
        warnings.push(label+' spans '+entries.map(e=>e.minutes+' minutes on panel '+e.panel).join(', '));
      }
      return message(warnings.length?'Same bar counts, different durations. '+warnings.join('. ')+'. Compare by duration.':'No identical study labels span different durations in the verified group.');
     }
     if(action==='trace study for'){
      const panels=orderedPanels(),kind=traceStudyGroup[1],count=Number(traceStudyGroup[2]),index=Number(traceStudyGroup[3])-1;
      const source=panels[index]?.x;
      if(!source)return message('Choose a source panel from 1 through '+panels.length+'.');
      const minutes=count*sampleUnits[source.frame];
      const report=panels.map(({x,steps},i)=>{
       const bars=minutes/sampleUnits[x.frame],prefix='Panel '+(i+1)+', '+x.frame+', ';
       if(!Number.isInteger(bars))return prefix+'no exact whole bar period.';
       if(bars>999)return prefix+'outside the 999 bar limit.';
       const label=kind+' '+bars,copies=x.layout.split('|').filter(v=>v===label).length;
       const status=copies>1?'ambiguous, '+copies+' copies':copies?'visible at verification':steps.includes('add '+label)?'pending':'absent';
       return prefix+label+', '+status+'.';
      });
      return message('Requested duration, '+minutes+' minutes. '+report.join(' '));
     }
     if(action==='explain panel for'){
      if(pending||best.cost)return message('Finish and verify the group before explaining a panel.');
      const panels=orderedPanels(),position=Number(explainPanelGroup[1]),chart=panels[position-1]?.x;
      if(!chart)return message('Choose a panel from 1 through '+panels.length+'.');
      const goals=new Set(sampleSpans({base:'show goal '+session.goal.frame,studies:session.goal.steps}));
      const goal=[],optional=[];
      for(const label of best.targets){
       const [kind,duration]=label.split(' '),bars=duration/sampleUnits[chart.frame];
       if(goals.has(label)){
        const peers=panels.flatMap(({x},i)=>x===chart?[]:['panel '+(i+1)+' uses '+duration/sampleUnits[x.frame]+' bars on '+x.frame]);
        goal.push(kind+' '+duration+' minutes uses '+bars+' bars here, '+peers.join(', '));
       }else optional.push(kind+' '+bars);
      }
      return message('Panel '+position+', '+chart.sample.base.slice(5)+'. Goal, '+goal.join('. ')+'. Optional local settings, '+(optional.join(', ')||'none')+'.');
     }
     if(action==='compare panels for'||action==='omit panel for'||action==='preview same interval for'){
      if(pending||best.cost)return message('Finish and verify the group before comparing panels.');
      const panels=orderedPanels(),order=session.groupLead;
      session.preview=null;
      let selected;
      if(action==='preview same interval for'){
       if(!panels.some(r=>r.x===focused))return message('Focus a verified chart in this group first.');
       selected=panels.filter(r=>r.x.frame===focused.frame);
       if(selected.length<2)return message('No other panel in this group shares the focused interval.');
      }else if(action==='omit panel for'){
       if(panels.length<3)return message('Keep at least two panels in the comparison.');
       const index=Number(omitPanelGroup[1])-1;
       if(!panels[index])return message('Choose a panel from 1 through '+panels.length+'.');
       selected=panels.filter((_,i)=>i!==index);
      }else{
       selected=[panels[Number(comparePanelsGroup[1])-1],panels[Number(comparePanelsGroup[2])-1]];
       if(!selected[0]||!selected[1]||selected[0]===selected[1])return message('Choose two different panels from 1 through '+panels.length+'.');
      }
      const required=panels.find(r=>!selected.includes(r)&&(r.x.id===group.required||group.rules?.[r.x.id]==='require'));
      if(required)return message('Sample '+required.x.id+' is required in this comparison. No layout change.');
      const preview=previewGrid(selected,checked,119999);
      if(!preview.preview)return preview;
      return {...preview,guard:()=>session.group===group&&(group.chosen||group.ties[0])===best&&session.groupLead===order&&
       !group.pending&&!session.extension&&!session.pairJob&&!session.completedPair?.third&&!session.gapRun?.batch&&
       (session.extended||0)===spent&&preview.guard()};
     }
     if(action==='open panel for'){
      if(pending||best.cost)return message('Finish and verify the group before opening a panel.');
      const panels=orderedPanels(),index=Number(groupPanel[1])-1,chart=panels[index]?.x;
      if(!chart)return message('Choose a panel from 1 through '+panels.length+'.');
      if(focused===chart)return message('Already on panel '+(index+1)+', sample '+chart.id+'.');
      const base=chart.sample.base,order=session.groupLead;
      if(!draftTarget(base))return message('Cannot verify the panel target.');
      session.preview=null;
      return {navigate:base,valid:()=>{
       const live=currentChart();
       return valid()&&session.group===group&&(group.chosen||group.ties[0])===best&&session.groupLead===order&&
        !group.pending&&!session.preview&&!session.extension&&!session.pairJob&&!session.completedPair?.third&&!session.gapRun?.batch&&
        (session.extended||0)===spent&&live?.base===active.base&&live.layout===active.layout&&
        group.records.every(r=>!r.x.drift&&r.x.observed===r.observed&&r.x.checkedAt===r.at&&Date.now()>=r.at&&Date.now()-r.at<120000);
      }};
     }
     if(action==='read panel order for'){
      if(pending||best.cost)return message('Finish and verify the group before reading the final panel order.');
      return message(orderedPanels().map(({x},i)=>'Panel '+(i+1)+', sample '+x.id+', '+x.sample.base.slice(5)).join('. ')+'.');
     }
     if(action==='lead'||action==='undo panel order for'){
      if(pending||best.cost)return message('Finish and verify the group before changing panel order.');
      if(action==='undo panel order for'){
       if(!panelLead?.previous)return message('No earlier panel order for this selection.');
       session.groupLead={group,best,first:panelLead.previous};session.preview=null;
       return message('Restored sample '+panelLead.previous.x.id+' first. Preview the restored order before approval.');
      }
      const first=best.rows.find(r=>r.x.id===Number(leadGroup[1]));
      if(!first)return message('Choose a sample in this group, '+best.ids+'. Panel order unchanged.');
      if(first===firstPanel)return message('Sample '+first.x.id+' is already first. Panel order unchanged.');
      session.groupLead={group,best,first,previous:firstPanel};session.preview=null;
      return message('Sample '+first.x.id+' will open first. Preview the new order before approval.');
     }
     if(action==='test switch risk for'){
      if(!group.model)return message('Use a timed group first.');
      if(pending)return message('Verify or save progress before testing switch risk.');
      const times=session.switchTimes||[];
      if(times.length<2)return message('Measure at least two switches in this review first.');
      const base=estimateGroup(best,{...group.model,slow:false}),slow=estimateGroup(best,{...group.model,slow:true});
      if(!base.switches)return message('No travel left. Switch timing cannot delay this plan.');
      const outcomes=times.filter(t=>base.margin>=(t-switchMedian())*base.switches).length;
      return message('Replaying each observed switch time for all remaining visits, '+outcomes+' of '+times.length+' fit. Median plan, '+
       timeLabel(base.duration)+'. Slowest observed plan, '+timeLabel(slow.duration)+'. '+(slow.margin<0?'Short by ':'Margin ')+timeLabel(slow.margin)+'.');
     }
     if(action==='check timed'||action==='find start for'||action==='find limits for'||action==='stress'||action==='timeline for'||action==='break'||action==='compare starts for'||action==='pause for'||action==='find bottleneck for'||action==='plan checkpoints for'){
      if(!group.model)return message('Use a timed group first.');
      if(pending)return message('Verify or save progress before checking the remaining time.');
      const timeline=action==='timeline for'||action==='break'||action==='plan checkpoints for'?[]:null;
      const {duration,margin,approvals,switches,end,visits}=estimateGroup(best,group.model,timeline);
      if(action==='plan checkpoints for'){
       const checkpoints=timeline.map(stage=>{
        const due=end-now-(duration-stage.duration);
        return stage.label+(due<0?' overdue by '+timeLabel(due):due===0?' due now':' within '+timeLabel(due));
       });
       return message('Latest completions from now, '+checkpoints.join(', ')+'. '+
        (margin<0?'At current pace, short by '+timeLabel(margin)+'.':'Later stages reserved.'));
      }
      if(action==='find bottleneck for'){
       const travel=switches*studyTravel(group.model),layout=group.model.approval;
       const parts=[['study approvals',duration-travel-layout],['switches',travel],['layout approval',layout]];
       const peak=Math.max(...parts.map(([,ms])=>ms)),largest=parts.filter(([,ms])=>ms===peak).map(([label])=>label);
       const result=margin>=0?'All stages fit.':margin+peak<0?'Even saving '+timeLabel(peak)+' would leave a shortfall of '+timeLabel(margin+peak)+'.':
        'Saving '+timeLabel(margin)+' from one largest category would close the gap in theory.';
       return message(parts.map(([label,ms])=>label+' '+timeLabel(ms)).join(', ')+'. '+
        (largest.length>1?'Tied for longest, ':'Longest, ')+largest.join(' and ')+'. '+result);
      }
      if(action==='pause for'){
       const pause=1000*Number(pauseGroup[1]);
       const returnTime=visits.length&&visits[0].x===focused?studyTravel(group.model):0;
       const allowance=margin-returnTime,slack=allowance-pause;
       const route=!visits.length?'Layout approval only. ':returnTime?'Return to sample '+visits[0].x.id+' adds '+timeLabel(returnTime)+'. ':'Return switch already counted. ';
       return message(route+'After the pause, '+(slack<0?'short by ':'margin ')+timeLabel(slack)+'. '+
        (allowance<0?'Even an immediate return misses the deadline.':'Maximum estimated time away, '+timeLabel(allowance)+'.'));
      }
      if(action==='compare starts for'){
       const outcome=slack=>(slack<0?'short by ':'margin ')+timeLabel(slack);
       if(!visits.length)return message('No chart edits left. Layout approval only, '+timeLabel(duration)+', '+outcome(margin)+'.');
       const travel=studyTravel(group.model),here=visits[0].x===focused;
       const summary=visits.length===1?'Only one starting chart. ':here?'Focused chart first saves '+timeLabel(travel)+'. ':'All starting charts require the same travel. ';
       return message(summary+visits.map(({x})=>{
        const extra=here&&x!==focused?travel:0;
        return 'Sample '+x.id+' first, '+timeLabel(duration+extra)+', '+outcome(margin-extra);
       }).join('. ')+'.');
      }
      if(action==='break'){
       const pauseIn=1000*Number(groupBreak[1]),cutoff=Math.min(pauseIn,end-now);
       const next=timeline.findIndex(stage=>stage.duration>cutoff);
       if(next<0)return message('All stages through layout approval fit before the break. Estimated finish in '+timeLabel(duration)+'.');
       const last=timeline[next-1];
       const stop=last?'Finish through '+last.label+' in an estimated '+timeLabel(last.duration)+'.':'No complete stage fits before the cutoff.';
       const slack=end-now-pauseIn-(duration-(last?.duration||0));
       const warning=pauseIn>=end-now?' The break starts at or after the deadline. Recheck timing on return.':
        slack<0?' Even an immediate restart would be short by '+timeLabel(slack)+'. Refit on return.':
        slack===0?' No break time remains within the deadline.':' Maximum estimated break, '+timeLabel(slack)+'.';
       return message(stop+' Resume at '+timeline[next].label+'.'+warning);
      }
      if(timeline){
       const late=timeline.find(stage=>now+stage.duration>end);
       return message('Estimated from now, '+timeline.map(stage=>stage.label+' at '+timeLabel(stage.duration)).join(', ')+'. '+
        (late?'First late stage, '+late.label+', by '+timeLabel(now+late.duration-end)+'.':'All stages fit.'));
      }
      if(action==='stress'){
       const approvalDelay=1000*Number(stressGroup[1])*approvals,travelDelay=1000*Number(stressGroup[2])*switches;
       const total=approvalDelay+travelDelay;
       const effect=delay=>(margin<delay?'short by ':'margin ')+timeLabel(margin-delay);
       return message((margin<0?'Already short by '+timeLabel(margin)+'. ':'')+
        'Approval delays alone including layout, '+effect(approvalDelay)+'. '+
        (switches?'Switch delays alone, '+effect(travelDelay)+'. ':'No switches remain. ')+
        'Together, '+timeLabel(duration+total)+', '+effect(total)+'. Estimates unchanged.');
      }
      if(action==='find limits for'){
       if(margin<0)return message('Already short by '+timeLabel(margin)+'. No extra delay fits.');
       const extra=count=>timeLabel(1000*Math.floor(margin/(1000*count)));
       return message('Extra time per approval including layout, '+extra(approvals)+'. '+
        (switches?'Per switch, '+extra(switches)+'. These limits apply separately.':'No switches remain.'));
      }
      if(action==='find start for'){
       const limits=[];
       if(end===group.model.end)limits.push('requested finish');
       if(end===session.at+119999)limits.push('review expiry');
       for(const r of group.records)if(end===r.at+119999)limits.push('sample '+r.x.id+' expiry');
       const wait=Math.floor(margin/1000)*1000;
       const advice=margin<0?'Already short by '+timeLabel(margin)+'. Refit before continuing.':
        wait===0?'Start now.':'Start within '+timeLabel(wait)+'.';
       return message(advice+' Estimated work including layout approval, '+timeLabel(duration)+'. Limited by '+limits.join(' and ')+'.');
      }
      return message('Estimated remaining, '+timeLabel(duration)+'. Approvals, '+approvals+'. Switches, '+switches+'. '+
       (margin<0?'Short by ':'Margin ')+timeLabel(margin)+'.');
     }
     if(swapGroup||action==='undo swap for'){
      if(pending)return message('Resolve the pending chart before replacing a market.');
      const ids=best.rows.map(r=>r.x.id),undo=!swapGroup;
      if(undo&&!group.beforeSwap)return message('No group swap to undo.');
      if(!undo&&(!ids.includes(+swapGroup[2])||ids.includes(+swapGroup[3])))return message('Replace one included market with one outside the group.');
      const wanted=undo?group.beforeSwap:ids.map(v=>v===+swapGroup[2]?+swapGroup[3]:v);
      const limit=group.limit-(spent-group.start);
      const {options}=alignedGroups(checked,session,limit,group.required,group.rules);
      const next=options.find(o=>o.rows.length===wanted.length&&o.rows.every(r=>wanted.includes(r.x.id)));
      if(!next)return message('Replacement conflicts with verified markets, restrictions, intervals or capacity. Selection unchanged.');
      if(swapGroup?.[1]==='compare replacing'){
       const changes=next.rows.map(r=>{
        const old=best.rows.find(v=>v.x===r.x);
        const delta=r.steps.length-(old?.steps.length||0);
        return delta?'sample '+r.x.id+', '+Math.abs(delta)+(delta>0?' more':' fewer'):null;
       }).filter(Boolean);
       return message('Remaining additions change from '+best.cost+' to '+next.cost+'. '+(changes.join('. ')||'No extra edits on retained or incoming charts')+
        (next.cost>limit?'. Short by '+(next.cost-limit):'. Fits the budget')+'. No chart changes.');
      }
      if(next.cost>limit)return message('Replacement short by '+(next.cost-limit)+' additions. Selection unchanged.');
      session.group={...group,proposal:null,start:spent,limit,options,ties:[next],chosen:next,beforeSwap:undo?null:ids};
      session.preview=null;
      return message((undo?'Restored':'Selected')+' samples '+next.ids+'. Remaining additions, '+next.cost+'. Verified changes retained.');
     }
     if(groupProbe){
      if(pending)return message('Resolve the pending chart before comparing membership.');
      const id=Number(groupProbe[2]),candidate=checked.find(x=>x.id===id);
      if(!candidate)return message('Choose a verified sample.');
      const current=best.rows.map(r=>r.x);
      if(current.includes(candidate))return message('Sample '+id+' is already included.');
      const limit=group.limit-(spent-group.start),rules=group.rules||{};
      const {options}=alignedGroups(checked,session,limit,group.required,rules);
      const withSample=options.filter(o=>o.rows.some(r=>r.x===candidate));
      const full=withSample.find(o=>o.rows.length===current.length+1&&current.every(x=>o.rows.some(r=>r.x===x)));
      if(groupProbe[1]==='price adding'){
       if(!full)return message('Cannot keep all current members with sample '+id+'. Check conflicts or possible swaps.');
       const own=full.rows.find(r=>r.x===candidate).steps.length;
       const room=session.limit-spent-checked.reduce((n,x)=>n+x.steps.length,0);
       return message('Sample '+id+' needs '+own+' additions. Existing charts need '+(full.cost-own-best.cost)+' extra. Total remaining, '+full.cost+
        (full.cost>room?'. Review limit short by '+(full.cost-room):full.cost>limit?'. Group budget short by '+(full.cost-limit):'. Fits the remaining budget')+'.');
      }
      if(groupProbe[1]==='find swaps for'){
       const swaps=withSample.filter(o=>o.rows.length===current.length&&o.rows.filter(r=>current.includes(r.x)).length===current.length-1)
        .sort((a,b)=>a.cost-b.cost||a.visits-b.visits);
       if(!swaps.length)return message('No one-for-one swap respects the current restrictions and intervals.');
       return message(swaps.map(o=>'Replace sample '+current.find(x=>!o.rows.some(r=>r.x===x)).id+', '+o.cost+' additions, '+
        (o.cost>limit?'short by '+(o.cost-limit):'fits with '+(limit-o.cost)+' spare')).join('. ')+'. Selection unchanged.');
      }
      const all=[...current,candidate],conflicts=[];
      if(rules[id]==='exclude')conflicts.push('sample '+id+' excluded');
      if(current.some(x=>x.sample.base.split(' ')[1]===candidate.sample.base.split(' ')[1]))conflicts.push('market already represented');
      const target=new Set([...best.targets,...sampleSpans({base:candidate.sample.base,studies:candidate.observed})]);
      for(const x of all){
       const have=new Set(sampleSpans({base:x.sample.base,studies:x.observed}));
       const missing=[...target].filter(v=>!have.has(v));
       const bad=missing.filter(v=>{const n=Number(v.split(' ')[1])/sampleUnits[x.frame];return !Number.isInteger(n)||n>999;});
       if(bad.length)conflicts.push('sample '+x.id+' cannot represent '+bad.join(', ')+' minutes');
       if(missing.length&&rules[x.id]==='protect')conflicts.push('sample '+x.id+' read only, needs '+missing.length+' changes');
       const shortage=x.occupied+missing.length+(session.reserve||0)-11;
       if(shortage>0)conflicts.push('sample '+x.id+' short by '+shortage+' slots');
      }
      if(full&&full.cost>limit)conflicts.push('addition budget short by '+(full.cost-limit));
      return message(conflicts.length?conflicts.join('. ')+'. No restrictions changed.':'No membership conflicts found.');
     }
     const ready=(exception=null)=>valid()&&session.group===group&&(session.extended||0)===group.spent&&
      !session.extension&&!session.pairJob&&!session.completedPair?.third&&!session.gapRun?.batch&&
      group.records.every(r=>r.x.observed===r.observed&&r.x.checkedAt===r.at&&(!r.x.drift||r.x===exception)&&Date.now()>=r.at&&Date.now()-r.at<120000);
     if(['open next','prepare','resume','verify','audit','retry','save partial','trace periods for','trace duplicates for','trace originals for','plan recovery for','check recovery capacity for','preview original repair for','preview combined recovery for','cancel original repair for','check correction for','dismiss preparation for'].includes(action)){
      if(session.extension||session.pairJob||session.completedPair?.third||session.gapRun?.batch)
       return message('Resolve other chart work before changing this group.');
      if(action==='dismiss preparation for'){
       if(!pending)return message('No prepared group chart to dismiss.');
       const target=pending.row.x;
       session.preview=null;
       if(focused!==target)return message('Return to sample '+target.id+' to confirm its original settings first.');
       if(active.layout!==pending.baseline)return message('Chart differs from the original settings. Audit changes before dismissing. Preparation retained.');
       if(pending.repairs?.size)return message('Verify the restored originals before dismissing this stage.');
       target.drift=target.mismatch=false;
       group.pending=null;
       return message('Preparation dismissed. Group and budget retained. You can replan now.');
      }
      const rows=best.rows.filter(r=>r.steps.length);
      const row=pending?.row||rows.find(r=>r.x===focused)||rows[0];
      if(!row)return message('All group settings verified. Preview the layout.');
      const {x,steps}=row,base=x.sample.base;
      if(action==='resume'){
       const reminders=steps.slice(0,7).flatMap(step=>{
        const [,kind,n]=step.split(' '),minutes=n*sampleUnits[x.frame];
        const history=session.groupCorrections?.filter(v=>v.kind===kind&&v.minutes===minutes)||[];
        return history.length?['Earlier correction on '+history.at(-1).frame+'. Here use '+kind+' '+n+' on '+x.frame+' for '+minutes+' minutes.']:[];
       });
       return message('Next sample '+x.id+'. Remaining additions, '+best.cost+'. Charts to edit, '+rows.length+'. '+(pending?'Verify the pending settings.':'Prepare the next chart.')+
        (reminders.length?' '+reminders.join(' '):''));
      }
      if(action==='open next'){
       if(focused===x)return message('Already on sample '+x.id+'.');
       if(!draftTarget(base))return message('Cannot verify the group chart.');
       session.preview=null;
       if(session.switchTimes&&!pending)session.groupTravel={group,x,at:now};
       return {navigate:base,valid:()=>ready(pending?.row.x)&&group.pending===pending&&currentChart()?.base===active.base};
      }
      if(focused!==x)return message('Focus sample '+x.id+' first.');
      if(['verify','retry','audit','save partial','trace periods for','trace duplicates for','trace originals for','plan recovery for','check recovery capacity for','preview original repair for','preview combined recovery for','cancel original repair for','check correction for'].includes(action)){
       if(!pending)return message('Prepare the selected chart first.');
       if(action!=='plan recovery for'&&action!=='check recovery capacity for')session.preview=null;
       const extra=active.layout?active.layout.split('|'):[],lost=[],missing=[],visible=[];
       for(const label of x.layout?x.layout.split('|'):[]){
        const at=extra.indexOf(label);
        if(at<0)lost.push(label);else extra.splice(at,1);
       }
       for(const step of steps.slice(0,pending.n)){
        const at=extra.indexOf(step.slice(4));
        if(at<0)missing.push(step);else{visible.push(step);extra.splice(at,1);}
       }
       const list=arr=>arr.map(v=>v.replace(/^add /,'')).join(', ')||'none';
       const repairSpare=group.limit-(spent-group.start)-best.cost;
       const repairs=new Set([...(pending.repairs||[]),...lost]);
       if(action==='cancel original repair for'){
        const restored=[...pending.repairs].filter(label=>!lost.includes(label));
        if(restored.length){
         const remaining=[...pending.repairs].filter(label=>lost.includes(label));
         return message('Approval revoked. Restored, '+list(restored)+'. Reservation retained. '+
          (remaining.length?'Still missing, '+list(remaining)+'. Preview the remaining repair.':'Verify the restored originals.'));
        }
        pending.repairs=null;
        return message('Repair approval revoked and reservation released. Prepared additions retained. No chart changes.');
       }
       const combined=action==='preview combined recovery for';
       const repeated=lost.filter(v=>active.studies.includes('add '+v)||lost.indexOf(v)!==lost.lastIndexOf(v));
       if(action==='check recovery capacity for'){
        const total=lost.length+missing.length,room=repairSpare-repairs.size;
        const issues=[];
        if(extra.length)issues.push('Unexpected copies or substitutions, '+list(extra));
        if(repeated.length)issues.push('Ambiguous duplicate originals, '+list([...new Set(repeated)]));
        if(lost.length>7)issues.push('More than seven originals missing');
        if(room<0)issues.push('Repair budget short by '+(-room));
        const report='Missing originals, '+lost.length+'. Outstanding prepared additions, '+missing.length+
         '. Minimum approvals at seven changes each, '+Math.ceil(total/7)+'. Group additions reserved, '+best.cost+
         '. Repair slots needed, '+repairs.size+'. Available, '+repairSpare+'. ';
        if(issues.length)return message(report+'Manual review required. '+issues.join('. ')+'.');
        return message(report+(total>7?'Preview the original repair separately. Verify, then retry the remaining additions.':
         lost.length&&missing.length?'Preview combined recovery for aligned group.':
         lost.length?'Preview original repair for aligned group.':missing.length?'Retry aligned group.':'Verify aligned group.'));
       }
       if(action==='preview original repair for'||combined){
        if(extra.length)return message('Resolve unexpected copies or substitutions first. No repair preview.');
        if(!lost.length)return message('All original settings are present. No repair needed.');
        if(combined&&!missing.length)return message('All prepared additions are visible. Preview the original repair separately.');
        if(repeated.length)return message('Ambiguous duplicate originals, '+list([...new Set(repeated)])+'. No repair preview.');
        if(repairs.size>repairSpare)return message('Repair short by '+(repairs.size-repairSpare)+' after reserving all remaining group additions.');
        if(lost.length>7)return message('More than seven originals missing. Recheck the chart before continuing.');
        const requested=lost.map(v=>'add '+v).concat(combined?missing:[]);
        if(requested.length>7)return message('Combined recovery exceeds seven additions. Preview the original repair separately first.');
        const preview=verifyChartPreview(base,requested);
        if(!preview.preview)return preview;
        pending.repairs=repairs;session.preview=preview;
        return {...preview,guard:()=>{
         const live=currentChart();
         return ready(x)&&group.pending===pending&&session.preview===preview&&live?.base===base&&live.layout===active.layout;
        }};
       }
       if(action==='plan recovery for'){
        const spare=repairSpare-(pending.repairs?.size||0);
        if(lost.length||extra.length){
         const duplicates=extra.filter(label=>x.observed.includes('add '+label)||visible.includes('add '+label));
         const unrelated=extra.filter(label=>!duplicates.includes(label));
         const plan=[];
         if(duplicates.length)plan.push('Check excess copies of '+list([...new Set(duplicates)]));
         if(unrelated.length)plan.push('Review unexpected settings, '+list(unrelated));
         if(lost.length){
          plan.push('Check missing originals, '+list(lost));
          const additional=lost.filter(v=>!pending.repairs?.has(v)).length;
          if(additional>spare)plan.push('Adding every lost copy would exceed the group budget by '+(additional-spare));
         }
         plan.push('Confirm the baseline before retrying or saving');
         return message(plan.join('. ')+'.');
        }
        if(!missing.length)return message('Exact result. Verify this stage without retrying. Remaining additions after verification, '+(best.cost-visible.length)+'.');
        if(visible.length)return message('Save partial progress first, '+list(visible)+'. Then prepare the next stage. Still missing here, '+list(missing)+'. Remaining group budget after saving, '+(best.cost+spare-visible.length)+'.');
        if(pending.repairs?.size)return message('Verify the restored originals first. Outstanding additions, '+list(missing)+'.');
        return message('Original settings intact. Review the pending preview for '+list(missing)+' or dismiss it to replan. No progress to save.');
       }
       if(action==='trace originals for'){
        if(!lost.length)return message('All original indicator copies are present.');
        const minutes=label=>Number(label.split(' ')[1])*sampleUnits[x.frame];
        const findings=[];
        for(const kind of new Set(lost.map(label=>label.split(' ')[0]))){
         const same=label=>label.startsWith(kind+' ');
         const originals=lost.filter(same),others=extra.filter(same);
         const absent='Missing originals, '+list(originals)+'.';
         if(!others.length){findings.push(absent+' No unexpected '+kind+' period visible.');continue;}
         if(originals.length!==1||others.length!==1||missing.some(step=>same(step.slice(4)))||
            x.observed.includes('add '+others[0])||steps.includes('add '+others[0])){
          findings.push(absent+' Ambiguous replacement, '+list(others)+'.');continue;
         }
         const before=minutes(originals[0]),after=minutes(others[0]),delta=after-before;
         findings.push(absent+' Possible replacement, '+others[0]+'. Duration from '+before+' to '+after+' minutes, '+
          Math.abs(delta)+(Math.abs(delta)===1?' minute':' minutes')+(delta>0?' longer.':' shorter.'));
        }
        return message(findings.join(' '));
       }
       if(action==='trace duplicates for'){
        const original=new Set(x.layout?x.layout.split('|'):[]);
        const copies=labels=>{
         const counts=new Map();
         for(const label of labels)counts.set(label,(counts.get(label)||0)+1);
         return [...counts].map(([label,count])=>label+', '+count+(count===1?' copy':' copies')).join('. ')||'none';
        };
        const added=label=>visible.includes('add '+label);
        return message('Excess originals, '+copies(extra.filter(label=>original.has(label)))+
         '. Excess prepared additions, '+copies(extra.filter(added))+
         '. Lost originals, '+copies(lost)+'. Missing additions, '+list(missing)+
         '. Unplanned settings, '+copies(extra.filter(label=>!original.has(label)&&!added(label)))+'.');
       }
       const periodHints=[];
       for(const step of missing){
        const [,kind,n]=step.split(' '),minutes=n*sampleUnits[x.frame];
        const peers=best.rows.filter(r=>r.x!==x&&r.x.observed.some(v=>{
         const [,type,bars]=v.split(' ');
         return type===kind&&bars*sampleUnits[r.x.frame]===minutes;
        }));
        const wrong=extra.filter(label=>label.split(' ')[0]===kind);
        const target=kind+' '+n+' on '+x.frame+' for '+minutes+' minutes';
        if(!wrong.length){
         if(action==='trace periods for')periodHints.push('Expected '+target+'. Verified on samples '+(peers.map(r=>r.x.id).join(', ')||'none')+'.');
         continue;
        }
        if(wrong.length!==1||missing.filter(v=>v.split(' ')[1]===kind).length!==1){
         if(!periodHints.some(v=>v.startsWith('Ambiguous '+kind+' ')))periodHints.push('Ambiguous '+kind+' periods. Compare missing '+list(missing.filter(v=>v.split(' ')[1]===kind))+' against '+list(wrong)+'.');
         continue;
        }
        const bars=Number(wrong[0].split(' ')[1]),actual=bars*sampleUnits[x.frame];
        const copied=peers.filter(r=>r.x.observed.includes('add '+wrong[0]));
        if(action==='verify'&&session.groupCorrections&&copied.length&&!lost.length&&extra.length===1&&
           !x.observed.includes('add '+wrong[0])&&!steps.slice(pending.n).includes('add '+wrong[0])){
         pending.corrections??=new Map();
         pending.corrections.set(step,{kind,minutes,frame:x.frame,before:bars,after:Number(n)});
        }
        periodHints.push(wrong[0]+' spans '+actual+' minutes here. Expected '+target+'.'+
         (copied.length?' The visible bar count matches sample '+copied.map(r=>r.x.id).join(' and ')+' on a different interval.':''));
       }
       if(action==='trace periods for')return message(periodHints.join(' ')||'No missing study periods in this stage.');
       if(action==='check correction for'){
        if(lost.length||extra.length)return message('Still unresolved. Lost originals, '+list(lost)+'. Unexpected copies, '+list(extra)+'.');
        if(!missing.length)return message('Exact layout restored. Verify to record progress.');
        return message('Baseline intact. Retry only '+list(missing)+'. No chart changes.');
       }
       if(action==='verify'&&periodHints.length)return message(periodHints.join(' ')+' No additions recorded.');
       if(action==='audit')return message('Visible, '+list(visible)+'. Missing, '+list(missing)+'. Lost originals, '+list(lost)+'. Unexpected copies, '+list(extra)+'.');
       const repairCount=pending.repairs?.size||0;
       if(action==='verify'&&repairCount&&!lost.length&&!extra.length&&missing.length){
        session.extended=group.spent+=repairCount;
        pending.repairs=null;
        return message('Originals verified. Repairs counted, '+repairCount+'. Still pending, '+list(missing)+'. Retry missing settings or save visible progress.');
       }
       if(lost.length||extra.length||action==='verify'&&active.layout!==pending.expected)return message('Settings differ from the prepared group. No additions recorded.');
       if(action==='retry'){
        const requested=retryOneGroup&&'add '+retryOneGroup[1]+' '+retryOneGroup[2];
        if(requested&&!missing.includes(requested)){
         if(visible.includes(requested)||active.studies.includes(requested))return message('That indicator is already visible. No retry prepared.');
         return message('That setting is outside the current preparation. Missing, '+list(missing)+'.');
        }
        if(!missing.length)return message('All prepared settings visible. Verify the chart.');
        const preview=verifyChartPreview(base,requested?[requested]:missing);
        if(!preview.preview)return preview;
        session.preview=preview;
        return {...preview,guard:()=>{
         const live=currentChart();
         return ready(x)&&group.pending===pending&&session.preview===preview&&live?.base===base&&live.layout===active.layout;
        }};
       }
       if(!visible.length)return message('Nothing new to record.');
       if(action==='save partial'&&!missing.length)return message('All prepared settings visible. Verify the chart.');
       if(session.groupCorrections&&pending.corrections){
        const confirmed=visible.filter(step=>pending.corrections.has(step)).map(step=>pending.corrections.get(step));
        session.groupCorrections=session.groupCorrections.concat(confirmed).slice(-12);
       }
       const record=group.records.find(r=>r.x===x);
       record.at=x.checkedAt=now;record.observed=x.observed=active.studies.slice();
       x.layout=active.layout;x.occupied=active.occupied;x.drift=x.mismatch=false;x.previousCheck=x.pendingChange=null;
       steps.splice(0,pending.n,...missing);best.cost-=visible.length;
       best.visits=best.rows.filter(r=>r.steps.length).length;
       session.extended=group.spent+=visible.length+repairCount;group.pending=null;
       const next=steps.length?row:rows.find(r=>r.steps.length);
       const summary=(next?'Verified. Next sample '+next.x.id+'. Remaining additions, '+best.cost+'.':'Group verified. Preview the matched panels.')+
        (repairCount?' Repairs counted, '+repairCount+'.':'');
       if(group.model){
        const {margin}=estimateGroup(best,group.model);
        if(margin<0)return message(summary+' Estimated shortfall, '+timeLabel(margin)+'. '+(next?'Refit before continuing.':'Layout approval may miss the target.'));
       }
       return message(summary);
      }
      if(active.layout!==x.layout)return message('Check the chart baseline first.');
      if(group.combinedProtected?.includes(x.id))return message('This chart is protected in the combined plan.');
      const batch=steps.slice(0,7),preview=verifyChartPreview(base,batch);
      if(!preview.preview)return preview;
      const expected=(x.layout?x.layout.split('|'):[]).concat(batch.map(v=>v.slice(4))).sort().join('|');
      if(session.switchTimes&&travelStart?.group===group&&travelStart.x===x&&now>travelStart.at){
       session.switchTimes=session.switchTimes.concat(now-travelStart.at).slice(-12);
       group.proposal=null;
      }
      const stage={row,n:batch.length,expected,baseline:active.layout};
      group.pending=stage;session.preview=preview;
      return {...preview,guard:()=>{
       const live=currentChart();
       return ready()&&session.preview===preview&&group.pending===stage&&live?.base===base&&live.layout===active.layout;
      }};
     }
     if(groupAction[1]==='explain'){
      const larger=group.options.filter(o=>o.rows.length>best.rows.length);
      return message(best.rows.map(r=>'Sample '+r.x.id+', '+(r.steps.join(', ')||'already matched')).join('. ')+'. '+
       (larger.length?(larger.some(o=>o.cost<=group.limit)?'A larger group also fits.':'A larger group needs '+(Math.min(...larger.map(o=>o.cost))-group.limit)+' more additions.'):'No larger compatible group.'));
     }
     if(best.cost)return message('Align the missing settings before opening the group.');
     if(!ready()){
      session.preview=null;
      return message('Resolve pending chart work before previewing the full group. Approval cleared.');
     }
     const preview=previewGrid(orderedPanels(),checked,119999);
     if(!preview.preview)return preview;
     return {...preview,guard:()=>ready()&&preview.guard()};
    }
    if(pairWork){
     const action=pairWork[1];
     if(action==='cancel'){
      if(session.pairJob){session.pairJob=null;session.preview=null;}
      return message('Pair alignment cleared. Verified settings retained.');
     }
     if(session.extension||session.gapRun?.batch)return message('Resolve the pending chart work before aligning a pair.');
     if(action==='plan'){
      if(session.pairJob)return message('Finish or cancel the current pair alignment first.');
      const selection=session.selectedPair;
      if(!selection||selection.records.some(({x,observed,at})=>x.drift||x.observed!==observed||at!==x.checkedAt||now<at||now-at>selection.window))
       return message('Read a current verified pair first.');
      const {members}=selection,queue=[],issues=[];
      let cost=0;
      for(const x of members){
       const spans=y=>sampleSpans({base:y.sample.base,studies:y.observed});
       const present=new Set(spans(x)),other=members.find(y=>y!==x);
       const steps=[];
       for(const label of spans(other)){
        if(present.has(label))continue;
        const [kind,minutes]=label.split(' '),bars=minutes/sampleUnits[x.frame];
        if(!Number.isInteger(bars)||bars>999)issues.push(label+' minutes incompatible on sample '+x.id);
        else steps.push('add '+kind+' '+bars);
       }
       if(steps.length+x.occupied+(session.reserve||0)>11)issues.push('insufficient space on sample '+x.id);
       if(steps.length){queue.push({x,steps});cost+=steps.length;}
      }
      const limit=session.limit-checked.reduce((n,x)=>n+x.steps.length,0)-(session.extended||0);
      if(cost>limit)issues.push('addition budget short by '+(cost-limit));
      if(issues.length)return message('Cannot align both charts. '+issues.join('. ')+'. No partial plan.');
      if(!queue.length)return message('Both charts already share all study durations.');
      queue.sort((a,b)=>Number(b.x===focused)-Number(a.x===focused));
      session.completedPair=null;session.pairJob={queue,selection,original:new Map(selection.records.map(({x})=>[x,x.layout])),home:active.base,start:session.extended||0,spent:session.extended||0};session.preview=null;
      return message('Pair only. '+queue.map(({x,steps})=>'Sample '+x.id+', '+steps.join(', ')).join('. ')+'. Separate approval per preview.');
     }
     if(['summarize third market for','check fourth market for','preview fourth market for','summarize','preview result for','return from','compare timed third market for','use fastest third market for','undo chosen third market for','choose third market for','compare third market for','reset third market for','undo third route change for','explain third route for','review third route for','replan third route for','cancel third route for','open third route for','check third route for','route third market for','estimate third market for','find third market for','preview third market for','open third market for','prepare third market for','verify third market for','cancel third market for','audit third market for','retry third market for','resume third market for','keep third extras for','undo third extras for','inspect third extras for','repair third market for','restore third baseline for','cost third repair for','save partial third market for','diagnose third market for','open third source for','refresh third source for','open stale result for','recheck result for','audit result for'].includes(action)){
      const result=session.completedPair;
      if(!result)return message('Complete a pair alignment first.');
      if(action==='return from'){
       if(!draftTarget(result.home)||!active.studies)return message('Check chart focus before returning.');
       if(active.base===result.home)return message('Already at the starting chart.');
       return {navigate:result.home,valid:()=>valid()&&session.completedPair===result&&currentChart()?.base===active.base};
      }
      const {members,records,window}=result.selection;
      function thirdWork(total,pace){
       let work=0,measured=0;
       for(let n=total;n>0;n-=7){
        const count=Math.min(7,n),median=learnPairs&&pairMedian(count);
        if(median)measured++;
        work+=median||1000*(pace.approval+pace.addition*count);
       }
       return {work,measured};
      }
      function thirdRoutes(sources,target,travel,work,check,until=Infinity,buffer=0){
       const plans=[];
       const visit=(queue,remaining,location,time,limits)=>{
        const finish=time+(location===target?0:travel)+work;
        const end=Math.min(session.at+119999,...limits.values());
        const margin=Math.min(end-buffer,until)-finish;
        const limit=end===session.at+119999?'review expiry':'sample '+[...limits].filter(([,v])=>v===end).map(([y])=>y.id).join(' and ');
        const limiting=until<=end-buffer?'requested finish':(buffer?'reserved time before ':'')+limit;
        plans.push({queue,finish,margin,limiting});
        for(const x of remaining){
         const at=time+(location===x?0:travel)+check;
         visit([...queue,x],remaining.filter(y=>y!==x),x,at,new Map(limits).set(x,at+window));
        }
       };
       visit([],sources,focused,now,new Map(sources.map(x=>[x,x.checkedAt+window])));
       const fit=plans.filter(p=>p.margin>=0).sort((a,b)=>a.finish-b.finish||a.queue.length-b.queue.length||b.margin-a.margin)[0];
       return {plans,fit};
      }
      if(action==='cancel third route for'){
       result.route=null;
       return message('Route cleared. Completed checks and chart settings retained.');
      }
      if(action.endsWith('third route for')||action==='undo third route change for'){
       const route=result.route;
       if(!route||result.third)return message('Plan a new third route before visiting sources.');
       const intact=()=>valid()&&result.route===route&&session.completedPair===result&&!result.third&&(session.extended||0)===route.spent&&
        route.evidence.every(r=>!r.x.drift&&r.x.observed===r.observed&&r.at===r.x.checkedAt&&Date.now()>=r.at);
       if(!intact())return message('Route sources changed. Reassess the third market.');
       const assessRoute=()=>{
        const pace=result.timing;
        const {plans,fit}=thirdRoutes(route.evidence.map(r=>r.x),route.target,pace.travel*1000,thirdWork(route.count,pace).work,route.check,route.until,route.buffer);
        const match=queue=>plans.find(p=>p.queue.length===queue.length&&p.queue.every((v,i)=>v===queue[i]));
        return {original:match(route.queue),fit,match};
       };
       const order=q=>q.length?q.map(x=>x.id).join(' then '):'none';
       if(action==='undo third route change for'){
        if(!route.previous)return message('No previous order since the last source check.');
        const previous=assessRoute().match(route.previous);
        if(previous.margin<0)return message('Previous order would miss '+previous.limiting+' by '+(-previous.margin)/1000+' seconds. Current route retained.');
        route.queue=route.previous;route.previous=null;
        return message('Restored checks, '+order(route.queue)+'. No navigation requested.');
       }
       if(action==='explain third route for'){
        const {original,match}=assessRoute(),direct=match([]);
        return message('Without visits, '+direct.limiting+' gives '+direct.margin/1000+' seconds of margin. Checks add '+(original.finish-direct.finish)/1000+
         ' seconds. With visits, limited by '+original.limiting+', margin '+original.margin/1000+' seconds.');
       }
       if(action==='review third route for'||action==='replan third route for'){
        const {original,fit}=assessRoute();
        const status='Remaining checks, '+order(route.queue)+'. '+(original.margin<0?'Short by '+(-original.margin)/1000:'Margin '+original.margin/1000)+' seconds.';
        if(!fit)return message(status+' No feasible alternative. Saved route retained.');
        if(fit===original)return message(status+' Current order still fits best.');
        if(action==='review third route for')return message(status+' Suggested checks, '+order(fit.queue)+'. New margin '+fit.margin/1000+' seconds. Route unchanged.');
        route.previous=route.queue.length?route.queue:null;route.queue=fit.queue;
        if(!route.queue.length)result.route=null;
        return message('Updated checks, '+order(fit.queue)+'. Estimated margin '+fit.margin/1000+' seconds. No navigation requested.');
       }
       if(!route.queue.length)return message('Replan the remaining checks before navigating.');
       const x=route.queue[0],base=x.sample.base;
       if(action==='open third route for'){
        if(focused===x)return message('Check the visible sample '+x.id+' first.');
        if(!draftTarget(base))return message('Cannot verify the route chart.');
        return {navigate:base,valid:()=>intact()&&route.queue[0]===x&&currentChart()?.base===active.base};
       }
       if(focused!==x||!active.studies||active.layout!==x.layout)return message('Check the exact layout on sample '+x.id+' first.');
       session.preview=null;
       route.evidence.find(r=>r.x===x).at=x.checkedAt=now;
       const source=records.find(r=>r.x===x);
       if(source)source.at=now;
       route.queue.shift();route.previous=null;
       const {original,fit}=assessRoute();
       if(original.margin<0){
        if(!route.queue.length&&!fit)result.route=null;
        return message('Source confirmed. Expected to miss '+original.limiting+' by '+(-original.margin)/1000+' seconds. '+
         (fit?'Replan to check '+order(fit.queue)+'.':'No feasible order at the current pace.'));
       }
       if(route.queue.length)return message('Source confirmed. Next sample '+route.queue[0].id+'.');
       result.route=null;
       const expired=route.evidence.filter(r=>now-r.at>window);
       return message(expired.length?'Checks expired during visits, samples '+expired.map(r=>r.x.id).join(', ')+'. Recheck before continuing.':'Route checked. Reassess the third market with current timing.');
      }
      if(action==='cancel third market for'){
       if(result.third){session.preview=null;result.third=null;}
       return message('Third market preparation cleared. Live charts retained.');
      }
      if(['verify third market for','audit third market for','retry third market for','resume third market for','keep third extras for','undo third extras for','inspect third extras for','repair third market for','restore third baseline for','cost third repair for','save partial third market for','diagnose third market for','open third source for','refresh third source for'].includes(action)){
       const job=result.third;
       if(!job)return message('Prepare a third market first.');
       const {x,expected,steps}=job;
       if(['diagnose third market for','open third source for','refresh third source for'].includes(action)){
        const {evidence}=job;
        const intact=()=>result.third===job&&session.completedPair===result&&(session.extended||0)===job.spent&&
         evidence.every(r=>r.y.observed===r.observed&&r.y.checkedAt===r.at&&Date.now()>=r.at);
        if(!intact())return message('Saved observations or budget changed. Cancel preparation and reassess.');
        const stale=evidence.filter(r=>now-r.at>window||r.y!==x&&r.y.drift)
         .sort((a,b)=>Number(b.y===focused)-Number(a.y===focused)||a.at-b.at||a.y.id-b.y.id);
        if(action==='diagnose third market for'){
         const margin=Math.min(...evidence.map(r=>r.at+window-now));
         return message('Pending sample '+x.id+'. '+(stale.length?'Recheck samples '+stale.map(r=>r.y.id).join(', ')+'.':
          'Checks current for '+margin/1000+' more seconds. '+(focused===x?'Inspect remaining settings.':'Resume on the pending chart.')));
        }
        session.preview=null;
        if(!stale.length)return message('No stale sources. Resume the pending chart.');
        const r=stale[0],source=r.y,base=source.sample.base;
        if(action==='open third source for'){
         if(focused===source)return message('Check this source first, sample '+source.id+'.');
         if(!draftTarget(base))return message('Cannot verify the source chart.');
         return {navigate:base,valid:()=>valid()&&intact()&&currentChart()?.base===active.base};
        }
        if(focused!==source||!active.studies)return message('Focus sample '+source.id+' with readable indicators first.');
        if(source===x){
         const rest=active.layout?active.layout.split('|'):[];
         for(const label of x.layout?x.layout.split('|'):[]){
          const at=rest.indexOf(label);
          if(at<0)return message('Original indicator missing, '+label+'. Check the baseline first.');
          rest.splice(at,1);
         }
         for(const label of job.kept){
          const at=rest.indexOf(label);
          if(at<0)return message('Retained setting missing, '+label+'. Review retained extras first.');
          rest.splice(at,1);
         }
         if(rest.some(label=>!steps.includes(label))||new Set(rest).size!==rest.length)
          return message('Unexpected settings on the pending chart. Check changes first.');
        }else if(active.layout!==source.layout)return message('Source layout changed. Cannot refresh.');
        r.at=source.checkedAt=now;
        const record=records.find(v=>v.x===source);
        if(record)record.at=now;
        source.drift=active.layout!==source.layout;source.mismatch=false;source.pendingChange=null;
        return message('Sample '+source.id+' checked. '+(stale.length>1?'Remaining sources, '+(stale.length-1)+'.':'Resume and verify or retry. No additions recorded yet.'));
       }
       if(action==='resume third market for'&&focused!==x){
        if(!job.current(true)||!draftTarget(x.sample.base))return message('Recheck the saved sources before returning.');
        session.preview=null;
        return {navigate:x.sample.base,valid:()=>result.third===job&&job.current(true)&&currentChart()?.base===active.base};
       }
       if(focused!==x||!active.studies)return message('Focus sample '+x.id+' with readable settings.');
        if(action==='undo third extras for'){
         if(!job.kept.length)return message('No retained extras to undo.');
         session.preview=null;job.kept=[];job.expected=job.initial;
         return message('Original expectations restored. Visible indicators unchanged.');
        }
       if(!job.current(true))return message('Evidence or budget changed. Recheck the charts before continuing.');
       const partial=action==='save partial third market for';
       let completed=steps.length;
       const timingNote=(remaining,done=false)=>{
        if(!result.terms)return '';
        const {until,buffer}=result.terms;
        const expiry=Math.min(session.at+119999,...job.evidence.map(r=>r.at+window))-buffer;
        const margin=Math.min(until,expiry)-now-(done?0:thirdWork(remaining,result.timing).work);
        const limit=until<=expiry?'requested finish':'freshness target';
        return (done?' Verified':' Estimated')+' '+Math.abs(margin)/1000+(Math.abs(margin)===1000?' second':' seconds')+(margin<0?' past ':' before ')+limit+'.';
       };
       if(action!=='verify third market for'){
        session.preview=null;
        const extra=active.layout?active.layout.split('|'):[],lost=[],pending=[];
        const check=(label,missing)=>{
         const at=extra.indexOf(label);
         if(at<0)missing.push(label);else extra.splice(at,1);
        };
        for(const label of x.layout?x.layout.split('|'):[])check(label,lost);
        const absent=[];
        for(const label of job.kept)check(label,absent);
        for(const label of steps)check(label,pending);
        const list=items=>items.join(', ')||'none';
        if(action==='inspect third extras for'||action==='keep third extras for'){
         if(lost.length||absent.length)return message('Restore missing originals or retained settings first, '+list([...lost,...absent])+'.');
         if(!extra.length)return message('No new extras. Retained, '+list(job.kept)+'.');
         const repeated=extra.filter(label=>active.layout.split('|').filter(v=>v===label).length>1);
         if(repeated.length)return message('Resolve duplicate copies first, '+list([...new Set(repeated)])+'.');
         const room=11-active.occupied-pending.length-(session.reserve||0);
         if(room<0)return message('Keeping extras would leave the chart short by '+(-room)+' slots after pending work and reserves.');
         if(action==='inspect third extras for')return message('Can retain '+list(extra)+'. After planned studies and reserves, '+room+' free slots. Remaining additions, '+pending.length+'.');
         job.kept.push(...extra);
         job.expected=job.initial.split('|').concat(job.kept).sort().join('|');
         return message('Retaining '+list(job.kept)+'. '+(pending.length?'Preview the remaining additions again.':'Verify the result.'));
        }
        if(absent.length)return message('Retained settings missing, '+list(absent)+'. Restore them or undo retention.');
        const restore=action==='restore third baseline for',cost=action==='cost third repair for';
        const repair=restore||cost||action==='repair third market for';
        if(action==='audit third market for'||lost.length&&!repair||extra.length)
         return message('Missing originals, '+list(lost)+'. Unexpected, '+list(extra)+'. Still pending, '+list(pending)+'.');
        if(partial){
         completed-=pending.length;
         if(!completed)return message('No planned additions visible. Nothing saved.');
         if(!pending.length)return message('All additions visible. Verify the full result.');
        }else{
         const charges=new Set([...job.repairs,...lost]);
         if(repair){
          const repeated=lost.filter(label=>active.studies.includes('add '+label)||lost.indexOf(label)!==lost.lastIndexOf(label));
          if(repeated.length)return message('Restore duplicate copies manually, '+list([...new Set(repeated)])+'.');
          if(charges.size>job.room)return message('Repair short by '+(charges.size-job.room)+' additions after reserving planned work. No preview.');
          if(cost)return message('Originals missing, '+lost.length+'. Still planned, '+pending.length+'. Total third chart budget needed, '+(steps.length+charges.size)+
           (lost.length+pending.length>7?'. Restore originals separately.':'. Fits one preview.'));
          if(!lost.length)return message('No originals missing. Check remaining additions.');
         }
         const requested=restore?lost:repair?lost.concat(pending):pending.slice(0,7);
         if(requested.length>7)return message('More than seven steps. '+(lost.length>7?'Restore some originals manually first.':'Restore originals separately first.'));
         if(!requested.length)return message('All additions visible. Verify this chart to finish.');
         if(action==='resume third market for')return message('Sample '+x.id+', '+(steps.length-pending.length)+' of '+steps.length+' additions visible. Retry '+list(pending.slice(0,7))+'.'+(pending.length>7?' Further approvals needed, '+Math.ceil((pending.length-7)/7)+'.':'')+timingNote(pending.length));
         const preview=verifyChartPreview(x.sample.base,requested.map(label=>'add '+label));
         if(!preview.preview)return preview;
         job.repairs=charges;
         session.preview=preview;
         return {...preview,guard:()=>{
          const live=currentChart();
          return result.third===job&&session.preview===preview&&job.current(true)&&live?.base===active.base&&live.layout===active.layout;
         }};
        }
       }
       if(!partial&&active.layout!==expected)return message('Third chart differs from the expected settings. No progress recorded.');
       const outcome=timingNote(0,true);
       x.layout=active.layout;x.observed=active.studies.slice();x.occupied=active.occupied;x.checkedAt=now;
       x.drift=x.mismatch=false;x.previousCheck=x.pendingChange=null;
       const source=records.find(r=>r.x===x);
       if(source){
        source.at=now;source.observed=x.observed;
        result.layouts.set(x,x.layout);result.original.set(x,x.layout);
       }
       session.extended=job.spent+completed+job.repairs.size;session.preview=null;result.third=null;
       result.costs??=new Map();
       result.costs.set(x,(result.costs.get(x)||0)+completed+job.repairs.size);
       if(partial)return message('Saved '+completed+(completed===1?' addition':' additions')+' on sample '+x.id+'. Remaining, '+(steps.length-completed)+'. Preparation closed. Reassess before continuing.');
       return message('Sample '+x.id+' verified. '+steps.length+' additions recorded. '+(job.repairs.size?'Baseline repairs counted, '+job.repairs.size+'. ':'')+'Three charts now cover the shared durations.'+outcome);
      }
      if(['open stale result for','recheck result for','audit result for'].includes(action)){
       if(records.some(r=>r.x.observed!==r.observed||r.x.layout!==result.layouts.get(r.x)||now<r.at||now<r.x.checkedAt))
        return message('Saved observations changed. Select a new pair.');
       const stale=records.filter(r=>r.x.drift||r.x.checkedAt!==r.at||now-r.at>window)
        .sort((a,b)=>Number(b.x===focused)-Number(a.x===focused)||a.at-b.at);
       if(action==='open stale result for'){
        if(!stale.length)return message('All result checks are current.');
        const source=stale[0].x,base=source.sample.base;
        if(source===focused)return message('Recheck this chart first, sample '+source.id+'.');
        if(!draftTarget(base))return message('Cannot verify the result chart.');
        return {navigate:base,valid:()=>valid()&&session.completedPair===result&&currentChart()?.base===active.base&&records.every(r=>r.x.observed===r.observed)};
       }
       const record=records.find(r=>r.x===focused);
       if(!record||!active.studies)return message('Focus a result source with readable indicators.');
       const labels=v=>v?v.split('|'):[];
       const extra=labels(active.layout),baseline=labels(result.original.get(focused)),lost=[],undone=[];
       for(const label of labels(result.layouts.get(focused))){
        const i=extra.indexOf(label),j=baseline.indexOf(label);
        if(i>=0)extra.splice(i,1);else (j>=0?lost:undone).push(label);
        if(j>=0)baseline.splice(j,1);
       }
       if(action==='audit result for'||lost.length||undone.length||extra.length)
        return message('Missing originals, '+(lost.join(', ')||'none')+'. Missing additions, '+(undone.join(', ')||'none')+'. Unexpected copies, '+(extra.join(', ')||'none')+'.');
       session.preview=null;
       record.at=focused.checkedAt=now;focused.drift=focused.mismatch=false;focused.pendingChange=null;
       const remaining=stale.filter(r=>r!==record);
       return message('Result sample '+focused.id+' confirmed. '+(remaining.length?'Still check '+remaining.map(r=>r.x.id).join(', ')+'.':'Comparison ready for a new preview.'));
      }
      if(!active.studies||records.some(({x,at,observed})=>x.drift||x.observed!==observed||x.checkedAt!==at||now<at||now-at>window))
       return message('Pair checks changed or expired. Recheck before comparing.');
      if(action==='preview result for')return previewGrid(members.map(x=>({x})),records.map(r=>r.x),window);
      const spans=sampleSpans({base:members[0].sample.base,studies:members[0].observed});
      if(action.endsWith('third market for')||action.endsWith('fourth market for')){
       const other=checked.filter(x=>!members.includes(x)&&members.every(m=>m.sample.base.split(' ')[1]!==x.sample.base.split(' ')[1]));
       if(!other.length)return message('Verify a different market in this review first.');
       const spare=session.limit-session.queue.reduce((n,x)=>n+x.steps.length,0)-(session.extended||0);
       const choices=other.map(x=>{
        const have=new Set(sampleSpans({base:x.sample.base,studies:x.observed}));
        const missing=spans.filter(v=>!have.has(v)),extras=[...have].filter(v=>!spans.includes(v));
        const steps=[],issues=[];
        if(x.drift||now<x.checkedAt||now-x.checkedAt>window)issues.push('recheck needed');
        for(const label of missing){
         const [kind,minutes]=label.split(' '),bars=Number(minutes)/sampleUnits[x.frame];
         if(!Number.isInteger(bars)||bars>999)issues.push(label+' minutes incompatible');
         else steps.push(kind+' '+bars);
        }
        if(missing.length>spare)issues.push('budget short by '+(missing.length-spare));
        if(missing.length+x.occupied+(session.reserve||0)>11)issues.push('insufficient space');
        return {x,issues,steps,extras};
       });
       if(action.endsWith('fourth market for')){
        if(result.third)return message('Finish or cancel pending preparation first.');
        if(choices.length!==2||choices[0].x.sample.base.split(' ')[1]===choices[1].x.sample.base.split(' ')[1])
         return message('Verify two additional distinct markets for four panels.');
        const ordered=choices.slice().sort((a,b)=>Number(b.x===result.pinned)-Number(a.x===result.pinned)||a.x.id-b.x.id);
        const problems=ordered.filter(c=>c.issues.length||c.steps.length);
        const total=ordered.reduce((n,c)=>n+c.steps.length,0);
        if(problems.length)return message(problems.map(c=>'Sample '+c.x.id+', '+(c.issues.join(', ')||'needs '+c.steps.join(', '))).join('. ')+
         (total>spare?'. Combined addition budget short by '+(total-spare):'')+'. No layout change.');
        const all=members.concat(ordered.map(c=>c.x));
        if(action==='check fourth market for')return message('Four panels ready, samples '+all.map(x=>x.id).join(', ')+'. Shared durations, '+spans.length+'. Additional durations retained, '+ordered.reduce((n,c)=>n+c.extras.length,0)+'.');
        return previewGrid(all.map(x=>({x})),all,window);
       }
       if(action==='compare third market for')return message(choices.map(c=>'Sample '+c.x.id+', '+(c.issues.length?c.issues.join(', '):
        c.steps.length+(c.steps.length===1?' addition, ':' additions, ')+c.extras.length+' extra durations, '+(window-now+c.x.checkedAt)/1000+' seconds left')).join('. ')+'.');
       const selectThird=x=>{
        result.previous={x:result.pinned||null,terms:result.terms};result.terms=null;
        result.pinned=x;result.route=null;result.proposal=null;session.preview=null;
       };
       if(action==='undo chosen third market for'){
        if(result.third)return message('Finish or cancel pending preparation first.');
        if(!result.previous)return message('No previous third market choice.');
        const x=result.previous.x;
        if(x&&!choices.some(c=>c.x===x&&!c.issues.length))return message('Previous choice unavailable. Selection retained.');
        const terms=result.previous.terms;selectThird(x);result.terms=terms;result.previous=null;
        return message(x?'Restored sample '+x.id+'.':'Restored automatic ranking.');
       }
       if(compareThird||action==='use fastest third market for'){
        if(result.third)return message('Resolve pending preparation before comparing routes.');
        const pace=result.timing,saved=result.proposal;
        if(!pace)return message('Estimate third market timing first.');
        if(!compareThird&&!saved)return message('Compare third routes first.');
        const check=compareThird?Number(compareThird[1])*1000:saved.check;
        const until=compareThird?(compareThird[2]?now+1000*Number(compareThird[2]):Infinity):saved.until;
        const buffer=compareThird?1000*Number(compareThird[3]||0):saved.buffer;
        const terms=(until<Infinity?' Finish within '+Math.max(0,(until-now)/1000)+' seconds.':'')+(buffer?' Reserve '+buffer/1000+' seconds before expiry.':'');
        result.proposal=null;
        const rows=choices.filter(c=>!c.issues.length).map(c=>{
         const sources=[...new Set([...records.map(r=>r.x),c.x])];
         const {fit,plans}=thirdRoutes(sources,c.x,pace.travel*1000,thirdWork(c.steps.length,pace).work,check,until,buffer);
         const closest=plans.reduce((a,b)=>a.margin>b.margin||a.margin===b.margin&&a.finish<=b.finish?a:b);
         return {c,sources,fit,short:-closest.margin,limit:closest.limiting};
        });
        const rank=(a,b)=>a.fit.finish-b.fit.finish||a.c.steps.length-b.c.steps.length||b.fit.margin-a.fit.margin;
        const viable=rows.filter(r=>r.fit).sort(rank),best=viable[0];
        const report=rows.map(r=>'Sample '+r.c.x.id+', '+(r.fit?(r.fit.finish-now)/1000+(r.fit.finish-now===1000?' second with ':' seconds with ')+r.fit.queue.length+(r.fit.queue.length===1?' check':' checks'):'short by '+r.short/1000+(r.short===1000?' second at ':' seconds at ')+r.limit)).join('. ');
        if(!best)return message((report?report+'. ':'')+'No feasible timed choice. Selection unchanged.');
        if(viable[1]&&!rank(best,viable[1]))return message(report+'. Tied. Choose a sample explicitly.');
        const {c,fit,sources}=best;
        if(compareThird){
         result.proposal={check,until,buffer,x:c.x,steps:c.steps.join('|'),observed:c.x.observed};
         return message(report+'. Fastest study setup, sample '+c.x.id+'.'+terms+' Selection unchanged.');
        }
        if(c.x!==saved.x||c.x.observed!==saved.observed||c.steps.join('|')!==saved.steps)
         return message('Recommendation changed. Compare routes again. Selection unchanged.');
        selectThird(c.x);result.terms={until,buffer};
        if(fit.queue.length)result.route={target:c.x,count:c.steps.length,check,until,buffer,spent:session.extended||0,queue:fit.queue,evidence:sources.map(x=>({x,observed:x.observed,at:x.checkedAt}))};
        return message('Selected sample '+c.x.id+'. '+(fit.queue.length?'Check samples '+fit.queue.map(x=>x.id).join(' then ')+'.':'No checks needed.')+' No chart changed.');
       }
       if(pinThird||action==='reset third market for'){
        if(result.third)return message('Finish or cancel third market preparation before changing the selection.');
        const choice=pinThird&&choices.find(c=>c.x.id===Number(pinThird[1]));
        if(pinThird&&!choice)return message('Choose a verified market outside this pair.');
        if(choice?.issues.length)return message('Cannot select sample '+choice.x.id+', '+choice.issues.join(', ')+'. Previous selection retained.');
        selectThird(choice?.x||null);
        return message(choice?'Selected sample '+choice.x.id+'. Only this third market will be considered.':'Automatic third market ranking restored.');
       }
       const pool=result.pinned?choices.filter(c=>c.x===result.pinned):choices;
       if(result.pinned&&!pool.length)return message('Selected market unavailable. Reset the selection before ranking again.');
       const ranked=pool.filter(c=>!c.issues.length).sort((a,b)=>a.steps.length-b.steps.length||a.extras.length-b.extras.length||b.x.checkedAt-a.x.checkedAt);
       if(!ranked.length)return message(pool.map(c=>'Sample '+c.x.id+', '+c.issues.join(', ')).join('. ')+'. No feasible third market.');
       const best=ranked[0],equal=ranked.filter(c=>c.steps.length===best.steps.length&&c.extras.length===best.extras.length&&c.x.checkedAt===best.x.checkedAt);
       if(equal.length>1)return message('Equal third markets, samples '+equal.map(c=>c.x.id).join(', ')+'. Choose a third market sample.');
       if(action==='summarize third market for'){
        if(best.steps.length||result.third)return message('Complete the third market before summarizing.');
        const trio=[...members,best.x],times=trio.map(x=>x.checkedAt);
        return message('Samples '+trio.map(x=>x.id).join(', ')+'. Shared durations, '+spans.length+'. Only on sample '+best.x.id+', '+
         (best.extras.map(v=>v+' minutes').join(', ')||'none')+'. Additions counted for these charts, '+(result.count+(result.costs?.get(best.x)||0))+
         '. Checks span '+(Math.max(...times)-Math.min(...times))/1000+' seconds.');
       }
       if(timedThird)result.timing={approval:+timedThird[1],addition:+timedThird[2],travel:+timedThird[3]};
       const forecast=()=>{
        const pace=result.timing;
        if(!pace)return '';
        const sources=[...new Set([...records.map(r=>r.x),...ranked.map(c=>c.x)])];
        const {until=Infinity,buffer=0}=result.terms||{};
        const deadline=Math.min(session.at+119999,...sources.map(y=>y.checkedAt+window));
        const constraint=deadline===session.at+119999?'review expiry':'sample '+sources.filter(y=>y.checkedAt+window===deadline).map(y=>y.id).join(' and ');
        const {work,measured}=thirdWork(best.steps.length,pace);
        const elapsed=work+(focused===best.x?0:pace.travel*1000);
        if(routeThird){
         const travel=pace.travel*1000,check=Number(routeThird[1])*1000;
         const {plans,fit}=thirdRoutes(sources,best.x,travel,work,check,until,buffer);
         result.route=null;
         if(!fit)return 'No refresh order fits. Best shortfall '+(-Math.max(...plans.map(p=>p.margin))/1000)+' seconds.';
         if(!fit.queue.length)return 'No refresh needed. Estimated margin '+fit.margin/1000+' seconds.';
         result.route={target:best.x,count:best.steps.length,check,until,buffer,spent:session.extended||0,queue:fit.queue,evidence:sources.map(x=>({x,observed:x.observed,at:x.checkedAt}))};
         return 'Check samples '+fit.queue.map(x=>x.id).join(' then ')+'. Estimated finish in '+(fit.finish-now)/1000+' seconds. Margin '+fit.margin/1000+' seconds.';
        }
        const margin=Math.min(until,deadline-buffer)-now-elapsed;
        const reason=until<=deadline-buffer?'requested finish':(buffer?'reserved time before ':'')+constraint;
        const approvals=Math.ceil(best.steps.length/7);
        return ' Sample '+best.x.id+', estimated '+elapsed/1000+' seconds across '+approvals+' study approvals'+
         (measured?', using '+measured+' measured durations':'')+'. Limited by '+reason+'. '+
         (margin<0?'Short by '+(-margin)/1000+' seconds.':'Margin '+margin/1000+' seconds.')+
         (margin<0&&focused!==best.x&&margin+pace.travel*1000>=0?' Would fit if already on the target.':'');
       };
       if(routeThird){
        if(result.third)return message('Resume or cancel pending preparation first.');
        if(!result.timing)return message('Estimate third market timing first.');
        return message(forecast());
       }
       if(timedThird){result.proposal=null;result.route=null;return message('Study setup only.'+forecast());}
       if(action==='find third market for')return message((result.pinned?'Selected third market, sample ':'Best third market, sample ')+best.x.id+'. '+(best.steps.length?'To cover shared durations, add '+best.steps.join(', '):'All shared durations present')+
        '. Extra durations retained, '+best.extras.length+'.'+(result.pinned?'':' Ranked by additions, extras then freshness.')+forecast());
       if(action==='open third market for'||action==='prepare third market for'){
        const {x,steps}=best,base=x.sample.base,spent=session.extended||0;
        const evidence=[...new Set([...records.map(r=>r.x),...ranked.map(c=>c.x)])].map(y=>({y,at:y.checkedAt,observed:y.observed}));
        const current=verify=>valid()&&session.completedPair===result&&(session.extended||0)===spent&&
         !session.extension&&!session.gapRun?.batch&&Date.now()>=now&&evidence.every(({y,at,observed})=>
          (verify&&y===x||!y.drift)&&y.observed===observed&&y.checkedAt===at&&Date.now()>=at&&Date.now()-at<=window);
        if(action==='open third market for'){
         if(!draftTarget(base))return message('Cannot verify the selected market.');
         if(focused===x)return message('Already on sample '+x.id+'.');
         return {navigate:base,valid:()=>current(false)&&currentChart()?.base===active.base};
        }
        if(result.third)return message('Verify or cancel the pending third market first.');
        if(focused!==x||active.layout!==x.layout)return message('Focus sample '+x.id+' and check its settings first.');
        if(!steps.length)return message('All shared durations are already present. Preview the comparison.');
        const preview=verifyChartPreview(base,steps.slice(0,7).map(v=>'add '+v));
        if(!preview.preview)return preview;
        const expected=(x.layout?x.layout.split('|'):[]).concat(steps).sort().join('|');
        const job={x,steps,expected,current,spent,evidence,initial:expected,kept:[],repairs:new Set(),room:spare-steps.length};
        result.route=null;result.third=job;session.preview=preview;
        return {...preview,guard:()=>{
         const live=currentChart();
         return current(false)&&result.third===job&&session.preview===preview&&live?.base===base&&live.layout===active.layout;
        }};
       }
       if(best.steps.length)return message('Sample '+best.x.id+' still needs '+best.steps.join(', ')+'. No comparison opened.');
       return previewGrid([...members,best.x].map(x=>({x})),[...new Set([...records.map(r=>r.x),...ranked.map(c=>c.x)])],window);
      }
      return message('Samples '+members.map(x=>x.id).join(' and ')+', '+result.count+' verified additions. Shared durations at check time, '+[...spans].map(v=>v+' minutes').join(', ')+'.');
     }
     const job=session.pairJob;
     if(!job)return message('Plan the selected pair first.');
     const {x,steps}=job.queue[0],target=x.sample.base;
     const {records,window}=job.selection;
     const timer=job.timer;
     job.timer=null;
     const next=steps.slice(0,7);
     const here=active.base===target&&active.studies;
     const extras=here&&active.layout?active.layout.split('|'):[];
     const missing=[];
     for(const label of x.layout?x.layout.split('|'):[]){
      const at=extras.indexOf(label);
      if(at<0)missing.push(label);else extras.splice(at,1);
     }
     const visible=[],pending=[];
     for(const step of next){
      const at=extras.indexOf(step.slice(4));
      if(at<0)pending.push(step);else{visible.push(step);extras.splice(at,1);}
     }
     const clean=here&&!missing.length&&!extras.length;
     if(action==='audit'){
      if(!here)return message('Focus sample '+x.id+' with readable settings first.');
      session.preview=null;
      const labels=arr=>arr.map(step=>step.slice(4)).join(', ')||'none';
      return message('Visible, '+labels(visible)+'. Pending, '+labels(pending)+'. Lost copies, '+(missing.join(', ')||'none')+
       '. Unexpected, '+(extras.join(', ')||'none')+'.');
     }
     if(here&&job.provisional&&(!clean||!job.provisional.visible.every(step=>visible.includes(step))))job.provisional=null;
     const provisional=r=>r.x===x&&job.provisional&&now>=job.provisional.at&&now-job.provisional.at<=window;
     const expired=records.filter(r=>!provisional(r)&&(now<r.x.checkedAt||now-r.x.checkedAt>window||r.x.drift))
      .sort((a,b)=>a.x.checkedAt-b.x.checkedAt);
     const changed=records.filter(r=>r.x.observed!==r.observed);
     if(action==='resume'){
      const summary='Next sample '+x.id+'. Remaining additions, '+job.queue.reduce((n,row)=>n+row.steps.length,0)+'. ';
      if(changed.length)return message(summary+'Replan after changes to samples '+changed.map(r=>r.x.id).join(', ')+'.');
      if(expired.length)return message(summary+'Recheck sources '+expired.map(r=>r.x.id).join(', ')+'.');
      if(records.some(r=>r.at!==(provisional(r)?job.provisional.at:r.x.checkedAt)))return message(summary+'All sources checked. Renew before continuing.');
      return message(summary+'Oldest evidence expires in '+(Math.min(...records.map(r=>r.at))+window-now)/1000+' seconds.');
     }
     if(['open source for','refresh source for','renew'].includes(action)){
      session.preview=null;
      if(changed.length||job.spent!==(session.extended||0))return message('Observations or spending changed. Select a new pair.');
      const stale=records.filter(r=>!provisional(r)&&(r.x.drift||now<r.x.checkedAt||now-r.x.checkedAt>window))
       .sort((a,b)=>a.x.checkedAt-b.x.checkedAt);
      if(action==='renew'){
       if(stale.length)return message('Recheck samples '+stale.map(r=>r.x.id).join(', ')+' before renewal.');
       for(const r of records)r.at=provisional(r)?job.provisional.at:r.x.checkedAt;
       return message('Pair evidence renewed. Continue with sample '+x.id+'. Fresh approval required.');
      }
      if(!stale.length)return message('All checks are current. Renew the plan before previewing.');
      if(action==='open source for'){
       const source=stale[0].x,base=source.sample.base;
       if(!draftTarget(base))return message('Cannot verify the source target.');
       if(active.base===base)return message('Already on source sample '+source.id+'.');
       return {navigate:base,valid:()=>valid()&&session.pairJob===job&&currentChart()?.base===active.base&&records.every(r=>r.x.observed===r.observed)};
      }
      const source=stale.find(r=>r.x===focused)?.x;
      if(!source||!active.studies)return message('Focus a stale source with a readable indicator list.');
      if(source===x&&clean&&visible.length){
       job.provisional={visible:visible.slice(),at:now};
       return message('Observed '+visible.length+' planned settings. Renew checks then verify before recording progress.');
      }
      if(active.layout!==source.layout)return message('Source differs from its verified layout. Check changes before refreshing.');
      source.checkedAt=now;source.drift=source.mismatch=false;source.pendingChange=null;
      return message('Source '+source.id+' checked. '+(stale.length>1?'Remaining checks, '+(stale.length-1)+'.':'Renew the pair evidence next.'));
     }
     const current=()=>session.pairJob===job&&(session.extended||0)===job.spent&&job.selection.records.every(r=>
      (r.x===x||!r.x.drift)&&r.observed===r.x.observed&&(r.at===r.x.checkedAt||r.x===x&&job.provisional?.at===r.at)&&Date.now()>=r.at&&Date.now()-r.at<=job.selection.window);
     const rescue=rescuePair||action==='open rescue for'||action==='check rescue for';
     if(!current()&&!rescue)return message('Pair evidence or budget changed. Cancel and select again.');
     const analyzing=combinedDelay||stressPair||action==='explain schedule for'||action==='find limits for';
     if(analyzing||rescue||schedulePair||action==='use schedule for'||action==='undo schedule for'){
      if(x.drift||job.provisional||!active.studies)return message('Resolve pending chart changes before scheduling.');
      if(action==='undo schedule for'){
       if(!job.previousOrder)return message('No previous visit order available.');
       job.queue=job.previousOrder;job.previousOrder=null;job.schedule=null;session.preview=null;
       return message('Previous order restored. Next sample '+job.queue[0].x.id+'. Preview again before approval.');
      }
      if(schedulePair){
       const measured={};
       if(learnPairs&&schedulePair[3])for(const t of pairTimes)measured[t.n]=pairMedian(t.n);
       job.estimates={approval:+schedulePair[1],addition:+schedulePair[2],travel:Number(schedulePair[3]||0),measured};job.rescue=null;
      }
      const model=analyzing||rescue||schedulePair?job.estimates:job.schedule;
      if(!model)return message('Estimate the pair schedule first.');
      const assess=(rows,refresh=[],visit=0,pace=model)=>{
       const timeline=[];
       const deadlines=new Map(records.map(r=>[r.x,r.at+window]));
       let finish=now,margin=Infinity,location=active.base,switches=0;
       const move=chart=>{
        if(location!==chart.sample.base){
         location=chart.sample.base;switches++;finish+=1000*pace.travel;
        }
       };
       for(const source of refresh){
        move(source);
        finish+=visit;
        deadlines.set(source,finish+window);
       }
       for(const row of rows){
        move(row.x);
        for(let n=row.steps.length;n>0;n-=7){
         const count=Math.min(n,7);
         const measured=pace.measured?.[count];
         finish+=measured?measured+1000*((pace.approval-model.approval)+(pace.addition-model.addition)*count):1000*(pace.approval+pace.addition*count);
         const end=Math.min(...deadlines.values(),session.at+120000-1);
         const limit=end===session.at+120000-1?'review expiry':'sample '+[...deadlines].filter(([,at])=>at===end).map(([y])=>y.id).join(' and ');
         timeline.push({id:row.x.id,elapsed:finish-now,limit,slack:end-finish});
         margin=Math.min(margin,end-finish);
         deadlines.set(row.x,finish+window);
        }
       }
       return {rows,margin,timeline,switches,seconds:(finish-now)/1000};
      };
      if(rescue){
       if(changed.length||records.some(r=>r.x.drift||r.at!==r.x.checkedAt||now<r.at)||job.spent!==(session.extended||0))
        return message('Source evidence changed. Reconcile the recorded checks before rescue.');
       const visit=rescuePair?Number(rescuePair[1])*1000:job.rescue?.visit;
       if(!visit)return message('Estimate the time per source check first.');
       let progress='';
       if(action==='check rescue for'){
        const source=job.rescue.source;
        if(active.base!==source.sample.base||active.layout!==source.layout)return message('Verify the original settings on sample '+source.id+' first.');
        session.preview=null;job.schedule=null;
        source.checkedAt=now;records.find(r=>r.x===source).at=now;
        progress='Refreshed sample '+source.id+'. ';
       }
       let best=null,closest=-Infinity;
       function explore(path){
        if(best&&path.length>best.path.length)return;
        for(const rows of [job.queue,job.queue.slice().reverse()]){
         const result=assess(rows,path,visit);
         closest=Math.max(closest,result.margin);
         if(result.margin>=0&&(!best||path.length<best.path.length||path.length===best.path.length&&result.margin>best.margin))
          best={...result,path};
        }
        if(!best||path.length<best.path.length)for(const r of records)if(!path.includes(r.x))explore(path.concat(r.x));
       }
       explore([]);
       if(!best){
        job.rescue=null;job.schedule=null;
        const durations=[];
        for(const row of job.queue)for(let n=row.steps.length;n>0;n-=7){
         const count=Math.min(n,7);
         durations.push(model.measured?.[count]/1000||model.approval+model.addition*count);
        }
        const fastest=Math.max(...durations);
        const reason=fastest*1000>window?' A single approval needs '+fastest+' seconds against a '+window/1000+' second window.':
         now+1000*durations.reduce((a,b)=>a+b,0)>=session.at+120000?
         ' Even without refresh visits the review expires first.':' Best timing shortfall '+(-closest/1000)+' seconds.';
        return message(progress+'No refresh sequence fits.'+reason);
       }
       if(!best.path.length){
        job.rescue=null;job.schedule={...model,first:best.rows[0].x};
        return message(progress+'No further checks needed. Suggested order, '+best.rows.map(row=>row.x.id).join(' then ')+'. Review before adoption.');
       }
       const source=best.path[0],base=source.sample.base;
       const summary='Refresh samples '+best.path.map(y=>y.id).join(' then ')+'. Then align '+best.rows.map(row=>row.x.id).join(' then ')+'. Minimum margin '+best.margin/1000+(best.margin===1000?' second.':' seconds.');
       const route=best.path.map(y=>y.id).join(',')+'|'+best.rows.map(r=>r.x.id).join(',');
       if(rescuePair||progress||route!==job.rescue.route){
        job.rescue={visit,source,route};
        return message(progress+(rescuePair||progress?'':'Route changed. ')+summary);
       }
       if(!draftTarget(base))return message('Cannot verify the rescue destination.');
       if(active.base===base)return message('Already at sample '+source.id+'.');
       return {navigate:base,valid:()=>valid()&&session.pairJob===job&&job.rescue?.route===route&&currentChart()?.base===active.base};
      }
      const original=assess(job.queue),reverse=assess(job.queue.slice().reverse());
      const best=reverse.margin>original.margin?reverse:original;
      const duration=ms=>ms/1000+(ms===1000?' second':' seconds');
      if(analyzing){
       const order=plan=>plan.rows.map(row=>row.x.id).join(' then ');
       const simulate=(field,delay)=>{
        const pace={...model,[field]:model[field]+delay};
        const a=assess(job.queue,[],0,pace),b=assess(job.queue.slice().reverse(),[],0,pace);
        return b.margin>a.margin?b:a;
       };
       if(combinedDelay){
        const pace={...model,approval:model.approval+Number(combinedDelay[1]),addition:model.addition+Number(combinedDelay[2])};
        const a=assess(job.queue,[],0,pace),b=assess(job.queue.slice().reverse(),[],0,pace);
        const trial=b.margin>a.margin?b:a;
        const separately=simulate('approval',Number(combinedDelay[1])).margin>=0&&simulate('addition',Number(combinedDelay[2])).margin>=0;
        return message((separately&&trial.margin<0?'Each delay fits alone. ':'')+'Together, best order '+order(trial)+'. '+
         (trial.margin<0?'Short by '+duration(-trial.margin):'Margin '+duration(trial.margin))+'. Estimates unchanged.');
       }
       if(stressPair){
        const trial=simulate(stressPair[2],Number(stressPair[1]));
        return message('With delay, best order '+order(trial)+'. '+(trial.margin<0?'Short by '+duration(-trial.margin):'Margin '+duration(trial.margin))+'. Saved estimates unchanged.');
       }
       if(action==='find limits for'){
        if(best.margin<0)return message('Original estimates already exceed the deadline by '+duration(-best.margin)+'.');
        const maximum=field=>{
         let lo=0,hi=120;
         while(hi-lo>1){
          const mid=Math.floor((hi+lo)/2);
          if(simulate(field,mid).margin>=0)lo=mid;else hi=mid;
         }
         return lo;
        };
        return message('Extra whole seconds possible, '+maximum('approval')+' per approval or '+maximum('addition')+' per addition. Tested separately.');
       }
       return message('Best order '+order(best)+'. '+best.timeline.map(t=>'Sample '+t.id+' finishes in '+duration(t.elapsed)+
        ', limited by '+t.limit+', '+(t.slack<0?'short by '+duration(-t.slack):'margin '+duration(t.slack))).join('. ')+'.');
      }
      if(best.margin<0){
       job.schedule=null;
       return message('No feasible order. Best shortfall '+duration(-best.margin)+'. Refresh checks or revise the estimates.');
      }
      if(schedulePair){
       job.schedule={...model,first:best.rows[0].x};
       return message('Suggested order, '+best.rows.map(row=>row.x.id).join(' then ')+'. Estimated '+best.seconds+
        ' seconds.'+(best.rows.some(row=>model.measured?.[Math.min(row.steps.length,7)]||model.measured?.[row.steps.length%7])?' Matching workloads use measured times.':'')+' Minimum margin '+duration(best.margin)+'. Gain '+duration(best.margin-original.margin)+(model.travel?'. Travel, '+duration(best.switches*model.travel*1000)+'.':'. Include travel in approval time.'));
      }
      job.schedule=null;
      if(best.rows[0].x!==model.first)return message('Best order changed. Review the schedule again.');
      if(best.rows===job.queue)return message('Current order already fits best.');
      job.previousOrder=job.queue;job.queue=best.rows;session.preview=null;
      return message('Order updated. Start with sample '+job.queue[0].x.id+'. No navigation requested.');
     }
     if(active.base!==target){
      if(action!=='open'||!draftTarget(target))return message('Focus sample '+x.id+' first.');
      return {navigate:target,valid:()=>valid()&&current()&&currentChart()?.base===active.base};
     }
     if(!active.studies)return message('Check the indicator list first.');
     if(action==='open')return message('Already on the pending chart.');
     if(action==='verify'||action==='save partial'){
      if(!clean||!visible.length||action==='verify'&&pending.length)return message('The chart does not match the expected pair settings. No progress recorded.');
      if(action==='save partial'&&!pending.length)return message('All steps visible. Verify the complete result.');
      if(learnPairs&&action==='verify'&&timer&&timer.paused==null&&timer.preview===session.preview&&timer.row===job.queue[0]&&timer.n===visible.length&&now>timer.start)
       pairTimes=pairTimes.concat({n:timer.n,ms:now-timer.start}).slice(-12);
      job.provisional=null;
      x.layout=active.layout;x.observed=active.studies.slice();x.occupied=active.occupied;x.checkedAt=now;
      x.drift=x.mismatch=false;x.previousCheck=x.pendingChange=null;
      const record=job.selection.records.find(r=>r.x===x);
      record.at=now;record.observed=x.observed;
      job.schedule=null;job.previousOrder=null;job.rescue=null;
      session.preview=null;session.extended=job.spent+=visible.length;
      steps.splice(0,next.length,...pending);
      if(!steps.length)job.queue.shift();
      if(job.queue.length)return message('Verified. Next sample '+job.queue[0].x.id+'.');
      session.completedPair={selection:job.selection,original:job.original,layouts:new Map(records.map(({x})=>[x,x.layout])),home:job.home,count:job.spent-job.start};
      session.pairJob=null;
      return message('Both markets now share the same study durations at their check times.');
     }
     const retry=action==='retry';
     if(retry&&(!clean||!pending.length))return message('Check missing originals, extra settings or a completed result before retrying.');
     if(!retry&&(x.drift||active.layout!==x.layout))return message('Verify the result or recheck the baseline before previewing.');
     const preview=verifyChartPreview(target,retry?pending:next);
     if(!preview.preview)return preview;
     session.preview=preview;
     if(learnPairs&&!retry)job.timer={row:job.queue[0],preview,n:next.length,start:now};
     return {...preview,guard:()=>{
      const live=currentChart();
      return valid()&&current()&&session.preview===preview&&(retry||!x.drift)&&live?.base===target&&live.layout===active.layout;
     }};
    }
    if(verifiedGrid){
     session.selectedPair=null;
     if(verifiedGrid[1]==='preview')session.preview=null;
     if(!tieAction)session.tie=null;
     else if(!session.tie||session.tie.records.some(r=>r.x.drift||r.x.observed!==r.observed||r.x.checkedAt!==r.at)){
      session.tie=null;
      return message('Rank the pairs again before resolving a tie.');
     }
     if(checked.length!==session.queue.length||checked.length<2)return message('Finish checking at least two markets first.');
     const named=pairChoice?.[2].includes(' and ')?pairChoice[2].split(' and ').map(Number):null;
     const fixed=Number(pairChoice?.[3]||0),interval=pairChoice?.[4],minimum=Number(pairChoice?.[5]||0);
     const eligible=(a,b)=>a!==b&&(!named||named.includes(a.id)&&named.includes(b.id))&&
      (!fixed||a.id===fixed||b.id===fixed)&&(!interval||(a.frame===b.frame)===(interval==='same'));
     const scope=pairChoice?checked.filter(a=>checked.some(b=>eligible(a,b))):checked;
     if(!scope.length)return message(named?'Choose two distinct verified sample numbers matching the constraints.':'No checked pair fits those sample and interval constraints.');
     if(!active.studies||scope.some(x=>x.drift))return message('Recheck changed charts before comparing.');
     const anchor=verifiedGrid[2]?checked.find(x=>x.id===Number(verifiedGrid[2])):focused||checked[0];
     if(!anchor)return message('Choose a checked sample as the first panel.');
     const window=Number(verifiedGrid[3]||120)*1000;
     const stale=scope.filter(x=>now<x.checkedAt||now-x.checkedAt>window);
     if(stale.length)return message('Recheck samples '+stale.map(x=>x.id).join(', ')+'. No markets dropped.');
     const spans=x=>sampleSpans({base:x.sample.base,studies:x.observed});
     const reference=new Set(spans(anchor));
     let panels=checked.map(x=>({x,shared:spans(x).filter(label=>reference.has(label)).length}))
      .sort((a,b)=>Number(b.x===anchor)-Number(a.x===anchor)||b.shared-a.shared||b.x.checkedAt-a.x.checkedAt);
     if(pairChoice){
      const goal=new Set(sampleSpans({base:'show goal '+session.goal.frame,studies:session.goal.steps}));
      const extras=checked.map(x=>new Set(spans(x).filter(label=>!goal.has(label))));
      const pairs=[];
      for(let i=0;i<checked.length;i++)for(let j=i+1;j<checked.length;j++){
       if(!eligible(checked[i],checked[j]))continue;
       const common=[...extras[i]].filter(label=>extras[j].has(label));
       if(common.length<minimum)continue;
       const total=extras[i].size+extras[j].size-common.length;
       pairs.push({a:i,b:j,common,total,score:total?common.length/total:1});
      }
      if(!pairs.length)return message('No eligible pair shares enough studies beyond the goal. No preview.');
      const mode=pairChoice[2];
      let a,b;
      if(mode.includes(' and ')){
       [a,b]=mode.split(' and ').map(id=>checked.findIndex(x=>x.id===Number(id)));
       if(a===b||a<0||b<0)return message('Choose two distinct verified sample numbers.');
      }else{
       const score=(mode==='closest'?Math.max:Math.min)(...pairs.map(p=>p.score));
       let candidates=pairs.filter(p=>p.score===score);
       if(candidates.length>1&&!tieAction)session.tie={history:[],choice:pairChoice,records:scope.map(x=>({x,at:x.checkedAt,observed:x.observed}))};
       if(tieAction){
        const history=session.tie.history;
        if(tieAction[1]==='undo filter on'){
         if(!history.length)return message('No pair filter to undo.');
         history.pop();session.preview=null;
         return message((history.at(-1)?.length||candidates.length)+' tied pairs restored. No layout requested.');
        }
        const key=p=>p.a+','+p.b;
        if(history.length)candidates=candidates.filter(p=>history.at(-1).includes(key(p)));
        const original=candidates;
        const feasibility=p=>{
         const reasons=[];
         for(const [i,j] of [[p.a,p.b],[p.b,p.a]]){
          const x=checked[i],missing=[...extras[j]].filter(label=>!extras[i].has(label));
          if(missing.some(label=>{const n=Number(label.split(' ')[1])/sampleUnits[x.frame];return !Number.isInteger(n)||n>999;}))reasons.push('interval on '+x.id);
          if(x.occupied+missing.length+(session.reserve||0)>11)reasons.push('space on '+x.id);
         }
         const spare=session.limit-checked.reduce((n,x)=>n+x.steps.length,0)-(session.extended||0);
         if(p.total-p.common.length>spare)reasons.push('addition budget');
         return reasons;
        };
        if(tieAction[1]==='check feasibility of')return message(candidates.map(p=>'Samples '+checked[p.a].id+' and '+checked[p.b].id+
         ', '+(feasibility(p).join(', ')||'can match all durations')).join('. ')+'. No indicator changes.');
        const age=p=>now-Math.min(checked[p.a].checkedAt,checked[p.b].checkedAt);
        const changes=p=>p.total-p.common.length;
        if(tieAction[1]==='explain')return message(candidates.map(p=>'Samples '+checked[p.a].id+' and '+checked[p.b].id+
         ', oldest check '+age(p)/1000+' seconds ago, '+changes(p)+' unmatched settings').join('. ')+'.');
        const rule=tieAction[2];
        if(!rule)return message('Specify freshness, fewest changes or a sample number.');
        if(rule==='feasible'){
         candidates=candidates.filter(p=>!feasibility(p).length);
         if(!candidates.length)return message('No remaining pair can match all durations. Choices retained.');
        }else if(rule.startsWith('with')){
         const id=Number(rule.slice(-1));
         candidates=candidates.filter(p=>checked[p.a].id===id||checked[p.b].id===id);
         if(!candidates.length)return message('That sample is outside the tie. Original choices retained.');
        }else{
         const measure=rule==='freshest'?age:changes;
         const best=Math.min(...candidates.map(measure));
         candidates=candidates.filter(p=>measure(p)===best);
        }
        if(candidates.length>1&&candidates.length<original.length)history.push(candidates.map(key));
       }
       if(candidates.length>1)return message('Tied sample pairs, '+candidates.map(p=>checked[p.a].id+' and '+checked[p.b].id).join(', ')+'. Choose two sample numbers. No preview.');
       ({a,b}=candidates[0]);
      }
      if(fixed&&checked[b].id===fixed)[a,b]=[b,a];
      panels=[{x:checked[a]},{x:checked[b]}];
      session.selectedPair={members:[checked[a],checked[b]],window,records:scope.map(x=>({x,observed:x.observed,at:x.checkedAt}))};
      if(verifiedGrid[1]==='read'){
       const pair=pairs.find(p=>p.a===Math.min(a,b)&&p.b===Math.max(a,b));
       const unique=(i,j)=>[...extras[i]].filter(label=>!extras[j].has(label)).map(label=>label+' minutes').join(', ')||'none';
       return message('Samples '+checked[a].id+' and '+checked[b].id+'. Beyond the goal, '+pair.common.length+' of '+pair.total+
        ' distinct durations shared. Only on '+checked[a].id+', '+unique(a,b)+'. Only on '+checked[b].id+', '+unique(b,a)+'.');
      }
     }
     const labels=panels.map(({x})=>x.sample.base.slice(5));
     if(verifiedGrid[1]==='read')return message('First panel, '+labels[0]+'. '+panels.slice(1).map(({shared},i)=>labels[i+1]+', '+shared+' matching durations').join('. ')+'. Layout only.');
     return previewGrid(panels,scope,window,labels);
    }
    if(extension||extend){
     if(extend?.[1]==='cancel'){
      session.extensionMenu=null;
      if(session.extension){session.extension=null;session.preview=null;}
      return message('Extension cleared. Verified charts retained.');
     }
     if(extension){
      if(session.extension)return message('Finish or cancel the current extension first.');
      if(['resume grouped','return to grouped','dismiss grouped'].includes(gapRun?.[1])){
       const saved=session.gapRun,batch=saved?.batch;
       if(!batch)return message('No pending grouped chart in this review.');
       const target=batch.chart.sample.base;
       if(gapRun[1]==='dismiss grouped'){
        saved.batch=null;session.preview=null;
        return message('Grouped approval cleared. Gap targets and live settings retained.'+(batch.chart.drift?' Recheck sample '+batch.chart.id+'.':''));
       }
       if(gapRun[1]==='return to grouped'){
        if(!draftTarget(target))return message('Cannot verify the saved chart.');
        if(active.base===target)return message('Already on the pending chart. Audit before retrying.');
        session.preview=null;
        return {navigate:target,valid:()=>valid()&&session.gapRun===saved&&saved.batch===batch&&currentChart()?.base===active.base};
       }
       const changed=checked.filter((item,i)=>item.observed!==batch.observations[i]||item!==batch.chart&&item.drift);
       const action=changed.length?'Recheck changed samples '+changed.map(y=>y.id).join(', ')+'.':
        active.base!==target?'Return to '+target.slice(5)+'.':
        !active.studies?'Wait for a readable chart.':active.layout===batch.expected?'All planned settings visible. Verify the result.':
        active.layout===batch.chart.layout?'No additions visible. Review before retrying.':'Audit partial results before retrying.';
       return message('Pending sample '+batch.chart.id+', '+batch.steps.map(step=>step.slice(4)).join(', ')+'. '+action);
      }
      const gapRecovery=isolateGap||['undo extras for','explain grouped','verify grouped','audit grouped','retry grouped','repair grouped','restore grouped','keep extras for','save partial'].includes(gapRun?.[1]);
      if(checked.length!==session.queue.length||checked.some(x=>x.drift&&!(gapRecovery&&x===focused)))return message('Finish verification and resolve changed samples first.');
      const spare=session.limit-checked.reduce((n,x)=>n+x.steps.length,0)-(session.extended||0);
      function fitRows(rows,cap,priority,seconds=null,required=[],excluded=[]){
        const deadline=(session.at+120000-now)/1000;
        const free=checked.map(x=>11-x.occupied-(session.reserve||0));
        const empty={path:[],used:checked.map(()=>0),cost:0,favored:0,ways:1,always:0n,possible:0n};
        const states=new Map([[empty.used.join(),empty]]);
        const better=(a,b)=>a.favored!==b.favored?a.favored>b.favored:
         a.path.length!==b.path.length?a.path.length>b.path.length:a.cost!==b.cost?a.cost<b.cost:!!seconds&&seconds(a.used)<seconds(b.used);
        const merge=(old,next)=>{
         if(!old||better(next,old))return next;
         if(better(old,next))return old;
         return {...old,ways:old.ways+next.ways,always:old.always&next.always,possible:old.possible|next.possible};
        };
        // With equal slot usage every future choice has the same feasibility.
        for(const row of rows){
         if(row.blocks.length||excluded.includes(row))continue;
         const delta=checked.map(x=>Number(row.missing.includes(x)));
         const bit=1n<<BigInt(rows.indexOf(row));
         const previous=[...states.values()];
         if(required.includes(row))states.clear();
         for(const prior of previous){
          const cost=prior.cost+row.missing.length;
          if(cost>cap)continue;
          const used=prior.used.map((n,i)=>n+delta[i]);
          if(used.some((n,i)=>n>free[i])||seconds&&seconds(used)>=deadline)continue;
          const key=used.join(),old=states.get(key);
          const next={used,cost,path:prior.path.concat(row),favored:prior.favored+Number(row.kind===priority),
           ways:prior.ways,always:prior.always|bit,possible:prior.possible|bit};
          states.set(key,merge(old,next));
         }
        }
        let best=null;
        for(const state of states.values())best=merge(best,state);
        return best||empty;
      }
      let vote=null,run=null,future=0;
      if(gapRun){
       run=session.gapRun;
       if(!run)return message('Start an optimized gap plan first.');
       if(gapRun[1]==='undo reduced'){
        if(!run.prior)return message('No reduced plan to undo.');
        session.gapRun={...run.prior,batch:null,proposal:null};
        session.preview=null;
        return message('Original gap targets and limit restored. Verified chart changes retained. Recheck remaining capacity.');
       }
       if(gapRun[1]==='accept reduced'){
        const offer=run.proposal;
        if(!offer||checked.some((x,i)=>x.observed!==offer.observations[i])||offer.spent!==(session.extended||0)){
         run.proposal=null;
         return message('Request a fresh reduction. No changes accepted.');
        }
        session.preview=null;
        if(offer.timing&&(offer.timing.base!==active.base||now+offer.timing.ms>=session.at+120000)){
         run.proposal=null;
         return message('Time or focus changed. Recalculate the grouped schedule before acceptance.');
        }
        session.gapRun={path:offer.path,limit:offer.limit,priority:run.priority,keep:offer.keep,skip:offer.skip,rates:offer.timing?.rates||run.rates,
         prior:{path:run.path,limit:run.limit,priority:run.priority,keep:run.keep,skip:run.skip,rates:run.rates,prior:run.prior}};
        return message('Reduced plan saved. Verified work retained. No chart edits.');
       }
       if(gapRun[1]==='discard'){
        session.gapRun=null;session.preview=null;
        return message('Saved gap plan cleared. Verified changes retained.');
       }
       if(gapRecovery){
        const batch=run.batch;
        if(!batch||!focused||focused!==batch.chart||!active.studies)return message('Return to the grouped preview chart first.');
        if(checked.some((x,i)=>x.observed!==batch.observations[i]))return message('Verified observations changed. Recheck before regrouping.');
        session.preview=null;
        if(gapRun[1]==='undo extras for'){
         const previous=batch.history?.pop();
         if(!previous)return message('No retained extras to undo.');
         Object.assign(batch,previous);batch.reviewed=null;
         return message('Earlier grouped expectations restored. Live settings unchanged. Audit before retrying.');
        }
        const rest=active.layout?active.layout.split('|'):[];
        const lost=[];
        const baseline=(focused.layout?focused.layout.split('|'):[]).concat(batch.kept||[]);
        for(const label of baseline){
         const index=rest.indexOf(label);
         if(index<0)lost.push(label);else rest.splice(index,1);
        }
        const done=[],pending=[];
        for(const step of batch.steps){
         const index=rest.indexOf(step.slice(4));
         if(index<0)pending.push(step);
         else{done.push(step);rest.splice(index,1);}
        }
        const labels=steps=>steps.map(s=>s.slice(4)).join(', ')||'none';
        const reviewed=batch.reviewed;
        batch.reviewed=null;
        if(gapRun[1]==='explain grouped'){
         if(!pending.length)return message('No outstanding settings. Verify the result.');
         return message(pending.map(step=>{
          const [,kind,n]=step.split(' '),duration=n*sampleUnits[focused.frame];
          const sources=checked.filter(x=>x!==focused&&sampleSpans({base:x.sample.base,studies:x.observed}).includes(kind+' '+duration));
          return step.slice(4)+' matches '+duration+' minutes on '+sources.map(x=>'sample '+x.id+' checked '+(now-x.checkedAt)/1000+' seconds ago').join(' and ');
         }).join('. ')+'.');
        }
        const keepExtras=gapRun[1]==='keep extras for';
        if(gapRun[1]==='audit grouped'||keepExtras){
         const audit='Visible, '+labels(done)+'. Pending, '+labels(pending)+'. Earlier copies lost, '+(lost.join(', ')||'none')+
          '. Unexpected, '+(rest.join(', ')||'none')+'.';
         if(!rest.length||lost.length)return message(audit+' No extras available to keep.');
         const repeated=rest.filter((label,i)=>baseline.includes(label)||done.includes('add '+label)||rest.indexOf(label)!==i);
         if(repeated.length)return message(audit+' Resolve duplicate copies of '+[...new Set(repeated)].join(', ')+' first.');
         const conflicts=rest.filter(label=>pending.some(step=>step.split(' ')[1]===label.split(' ')[0]));
         if(conflicts.length){
          const nearest=conflicts.map(label=>{
           const [kind,period]=label.split(' ');
           const choices=pending.filter(s=>s.split(' ')[1]===kind).map(s=>Number(s.split(' ')[2]));
           const distance=Math.min(...choices.map(n=>Math.abs(n-period)));
           const tied=choices.filter(n=>Math.abs(n-period)===distance);
           return label+' nearest to '+tied.join(' or ')+', off by '+distance*sampleUnits[focused.frame]+' minutes';
          });
          return message(audit+' Possible substitutes, '+conflicts.join(', ')+'. '+nearest.join('. ')+'. Resolve their periods before keeping extras.');
         }
         if(rest.length>batch.slots)return message(audit+' Keeping extras would leave the plan short by '+(rest.length-batch.slots)+(rest.length-batch.slots===1?' slot.':' slots.'));
         if(!keepExtras){
          batch.reviewed=active.layout;
          return message(audit+' Room after all planned additions and reserve, '+(batch.slots-rest.length)+' slots. Extras can be kept.');
         }
         if(reviewed!==active.layout)return message('Audit the current chart again. Extra settings changed.');
         (batch.history??=[]).push({kept:batch.kept,expected:batch.expected,slots:batch.slots});
         batch.kept=(batch.kept||[]).concat(rest);
         batch.slots-=rest.length;
         batch.expected=batch.expected.split('|').concat(rest).sort().join('|');
         return message('Preserving '+rest.join(', ')+'. '+(pending.length?'Retry the remaining settings.':'Verify the group to finish.'));
        }
        if(gapRun[1]==='verify grouped'&&active.layout!==batch.expected)return message('Grouped result differs from the preview. Original check retained.');
        const restore=gapRun[1]==='restore grouped',repair=restore||gapRun[1]==='repair grouped';
        if((lost.length&&!repair)||rest.length)return message('Resolve unexpected settings or lost copies first. No partial changes accepted.');
        if(isolateGap||repair||gapRun[1]==='retry grouped'){
         const repeated=lost.filter(label=>active.studies.includes('add '+label)||lost.indexOf(label)!==lost.lastIndexOf(label));
         if(repeated.length)return message('Restore repeated copies manually, '+[...new Set(repeated)].join(', ')+'. No preview.');
         if(restore&&!lost.length)return message('No baseline settings missing. Check remaining additions.');
         const charges=new Set([...(batch.repairs||[]),...lost]);
         if(charges.size>batch.room)return message('Repair short by '+(charges.size-batch.room)+' after reserving all outstanding gaps. Original group retained.');
         const selected=isolateGap?pending.filter(s=>s==='add '+isolateGap[1]+' '+isolateGap[2]):pending;
         if(isolateGap&&!selected.length)return message('That setting is not pending. No preview.');
         const requested=lost.map(label=>'add '+label).concat(restore?[]:selected);
         if(requested.length>7)return message('Combined repair exceeds seven additions. Restore the baseline separately first.');
         if(!requested.length)return message('All additions visible. Verify the full result.');
         const preview=verifyChartPreview(active.base,requested);
         if(!preview.preview)return preview;
         batch.repairs=charges;
         session.preview=preview;
         return {...preview,guard:()=>{
          const live=currentChart();
          return valid()&&session.gapRun===run&&run.batch===batch&&session.preview===preview&&
           live?.base===active.base&&live.layout===active.layout&&checked.every((x,i)=>x.observed===batch.observations[i]&&(x===focused||!x.drift));
         }};
        }
        if(gapRun[1]==='save partial'&&(!done.length||!pending.length))return message(done.length?'Verify the full result.':'Nothing new to save.');
        focused.layout=active.layout;focused.occupied=active.occupied;focused.observed=active.studies.slice();focused.checkedAt=now;
        focused.drift=focused.mismatch=false;focused.previousCheck=focused.pendingChange=null;
        session.extended=(session.extended||0)+done.length+(batch.repairs?.size||0);
        run.batch=null;
        if(pending.length)return message('Saved '+done.length+' verified additions. Still pending, '+labels(pending)+'. Regroup when ready.');
        return message('Verified '+batch.steps.length+' grouped additions on sample '+focused.id+'. Check the remaining plan.');
       }
       const sets=checked.map(x=>new Set(sampleSpans({base:x.sample.base,studies:x.observed})));
       const used=checked.map(()=>0);
       const remaining=[];
       for(const row of run.path){
        const key=row.kind+' '+row.minutes;
        const missing=checked.filter((x,i)=>!sets[i].has(key));
        if(!missing.length)continue;
        if(missing.length===checked.length)return message('No verified source remains for '+key+' minutes. Refresh the gap list.');
        for(const x of missing)used[checked.indexOf(x)]++;
        remaining.push({...row,missing});
       }
       if(!remaining.length)return message('All '+run.path.length+' planned gaps are covered at the latest checks.');
       const cost=used.reduce((a,b)=>a+b,0);
       const allowance=Math.min(spare,run.limit-(session.extended||0));
       const refit=timeGaps&&q.startsWith('fit reduced ');
       if(requireGap||refit||['read constraints on','compare reduced','undo constraint on'].includes(gapRun[1])){
        const offer=run.proposal;
        if(!offer&&gapRun[1]==='read constraints on'&&run.keep)return message('Accepted requirements, '+(run.keep.join(', ')||'none')+
         '. Excluded, '+(run.skip.join(', ')||'none')+'. Remaining limit '+allowance+' additions.');
        if(!offer||offer.spent!==(session.extended||0)||checked.some((x,i)=>x.observed!==offer.observations[i]))return message('Compare a fresh reduction first.');
        if(gapRun[1]==='undo constraint on'){
         if(!offer.previous)return message('No previous constraint to undo.');
         run.proposal=offer.previous;
         return message('Previous proposal restored. '+run.proposal.comparison);
        }
        if(gapRun[1]==='read constraints on')return message('Required, '+(offer.keep.join(', ')||'none')+'. Excluded, '+(offer.skip.join(', ')||'none')+
         '. Remaining limit '+(offer.limit-offer.spent)+' additions.'+(offer.timing?' Timed proposal.':''));
        if(gapRun[1]==='compare reduced')return message(offer.comparison);
        if(requireGap){
         const row=remaining.find(r=>r.kind===requireGap[1]&&r.minutes===requireGap[2]);
         if(!row)return message('That duration is not pending. Proposal retained.');
         if(offer.timing)return message('Use a fixed addition limit before pinning a duration. Timed proposal retained.');
        }
       }
       const groupedSeconds=(counts,rates)=>counts.reduce((sum,n,i)=>sum+(n?Math.ceil(n/7)*rates[0]+n*rates[1]+(checked[i]===focused?0:rates[2]):0),0);
       if(timeGaps||reduceGaps||requireGap){
        const prior=requireGap||refit?run.proposal:null;
        const key=r=>r.kind+' '+r.minutes;
        const keep=new Set(q.startsWith('keep ')?[]:prior?.keep||run.keep),skip=new Set(prior?.skip||run.skip);
        if(requireGap){
         const label=requireGap[1]+' '+requireGap[2],omit=q.startsWith('exclude ');
         if(q.startsWith('release ')){
          if(!keep.delete(label)&&!skip.delete(label))return message('No explicit constraint for '+label+'. Proposal retained.');
         }else{
          if((omit?keep:skip).has(label))return message('Conflicting requirement for '+label+'. Undo the earlier constraint first.');
          if((omit?skip:keep).has(label)&&!q.startsWith('keep '))return message('Already recorded. Proposal retained.');
          (omit?skip:keep).add(label);
         }
        }
        const required=remaining.filter(r=>keep.has(key(r))),excluded=remaining.filter(r=>skip.has(key(r)));
        const cap=prior?run.proposal.limit-(session.extended||0):timeGaps?allowance:Math.min(allowance,+reduceGaps[1]);
        if(!prior)run.proposal=null;
        const minimum=required.reduce((sum,r)=>sum+r.missing.length,0);
        if(minimum>cap)return message('Required settings need '+minimum+' additions, short by '+(minimum-cap)+'. Previous proposal retained.');
        const crowded=checked.filter(x=>x.occupied+(session.reserve||0)+required.filter(r=>r.missing.includes(x)).length>11);
        if(crowded.length)return message('Required settings exceed space on samples '+crowded.map(x=>x.id).join(', ')+'. Previous proposal retained.');
        const rates=timeGaps?timeGaps.slice(1).map(Number):null;
        const seconds=rates?counts=>groupedSeconds(counts,rates):null;
        if(seconds&&required.length){
         const minimumTime=seconds(checked.map(x=>required.filter(r=>r.missing.includes(x)).length));
         const available=(session.at+120000-now)/1000;
         if(minimumTime>=available)return message('Required settings alone need '+minimumTime+' seconds. Save more than '+(minimumTime-available)+(minimumTime-available===1?' second.':' seconds.')+' Previous proposal retained.');
        }
        const best=fitRows(remaining,cap,run.priority,seconds,required,excluded);
        if(required.some(row=>!best.path.includes(row)))return message('That setting cannot fit. Previous proposal retained.');
        const timing=seconds?{rates,base:active.base,ms:seconds(best.used)*1000}:null;
        const estimate=timing?' Grouped estimate '+timing.ms/1000+' seconds. Margin '+(session.at+120000-now-timing.ms)/1000+' seconds.':'';
        if(!best.path.length)return message('No remaining gap fits. Original plan retained.');
        const dropped=remaining.filter(row=>!best.path.includes(row));
        if(!dropped.length)return message('All remaining gaps fit. No reduction needed.'+estimate);
        const describe=row=>row.kind+' '+row.minutes;
        const omit=new Set(dropped.map(describe));
        const spent=session.extended||0;
        const names=mask=>remaining.filter((_,i)=>mask&(1n<<BigInt(i))).map(describe).join(', ')||'none';
        const comparison=best.ways+' optimal choices. Always included, '+names(best.always)+'. Flexible, '+names(best.possible^best.always)+'.';
        run.proposal={keep:[...keep],skip:[...skip],previous:prior,comparison,timing,path:run.path.filter(row=>!omit.has(describe(row))),limit:spent+cap,spent,observations:checked.map(x=>x.observed)};
        return message('Proposed remaining, '+best.path.map(describe).join(', ')+'. Set aside, '+dropped.map(describe).join(', ')+
         '. Needs '+best.cost+' additions.'+estimate+(best.ways>1?' '+best.ways+' equally ranked choices.':'')+' Original plan retained pending acceptance.');
       }
       const blocked=checked.filter((x,i)=>x.occupied+used[i]+(session.reserve||0)>11);
       const first=remaining[0];
       const margin=run.rates?(session.at+120000-now)/1000-groupedSeconds(used,run.rates):null;
       const forecast=margin===null?'':margin>0?'Grouped margin '+margin+' seconds. ':'Grouped work risks expiry. Save more than '+(-margin)+' seconds. ';
       const report=(run.path.length-remaining.length)+' of '+run.path.length+' covered. Remaining additions, '+cost+'. '+forecast;
       if(blocked.length||cost>allowance)return message(report+'Plan paused.'+
        (blocked.length?' Need space on samples '+blocked.map(x=>x.id).join(', ')+'.':'')+
        (cost>allowance?' Budget short by '+(cost-allowance)+'.':''));
       if(gapRun[1].includes('group')){
        const visits=checked.filter((x,i)=>used[i]).sort((a,b)=>Number(b===focused)-Number(a===focused)||used[checked.indexOf(b)]-used[checked.indexOf(a)]);
        const chart=visits[0],target=chart.sample.base;
        if(gapRun[1]==='group'){
         const approvals=used.reduce((n,count)=>n+Math.ceil(count/7),0);
         return message('Grouped by chart, '+visits.map(x=>'sample '+x.id+' needs '+used[checked.indexOf(x)]).join(', ')+
          '. '+approvals+(approvals===1?' approval':' approvals')+' instead of '+cost+'. '+forecast+'No changes.');
        }
        if(active.base!==target){
         if(gapRun[1]!=='open grouped'||!draftTarget(target))return message('Focus sample '+chart.id+' before the grouped preview.');
         return {navigate:target,valid:()=>valid()&&session.gapRun===run&&currentChart()?.base===active.base};
        }
        if(gapRun[1]==='open grouped')return message('Already at sample '+chart.id+'.');
        if(active.layout!==chart.layout)return message('Recheck the active chart first.');
        if(run.batch?.repairs?.size||run.batch?.kept?.length)return message('Verify or dismiss the pending repair before replacing its preview.');
        if(run.batch&&run.batch.chart!==chart)return message('Resolve the pending group on sample '+run.batch.chart.id+' before previewing a different chart.');
        const steps=remaining.filter(row=>row.missing.includes(chart)).slice(0,7).map(row=>'add '+row.kind+' '+row.minutes/sampleUnits[chart.frame]);
        const preview=verifyChartPreview(target,steps);
        if(!preview.preview)return preview;
        const observations=checked.map(x=>x.observed);
        const expected=(chart.layout?chart.layout.split('|'):[]).concat(steps.map(step=>step.slice(4))).sort().join('|');
        run.batch={chart,steps,expected,observations,room:allowance-cost,slots:11-chart.occupied-used[checked.indexOf(chart)]-(session.reserve||0)};session.preview=preview;
        return {...preview,guard:()=>{
         const live=currentChart();
         return valid()&&session.gapRun===run&&session.preview===preview&&live?.base===target&&live.layout===active.layout&&
          checked.every((x,i)=>!x.drift&&x.observed===observations[i]);
        }};
       }
       if(gapRun[1]==='check')return message(report+'Next, '+first.kind+' '+first.minutes+' minutes.');
       future=cost-first.missing.length;
       extension=['',first.kind,first.minutes];
      }
      if(gaps){
       if(q==='find verified gaps'){
        const sets=checked.map(x=>new Set(sampleSpans({base:x.sample.base,studies:x.observed})));
        const rows=[];
        for(const span of new Set(sets.flatMap(set=>[...set]))){
         const [kind,minutes]=span.split(' ');
         const missing=checked.filter((x,i)=>!sets[i].has(span));
         if(!missing.length)continue;
         const incompatible=missing.filter(x=>{
          const n=minutes/sampleUnits[x.frame];
          return !Number.isInteger(n)||n>999;
         });
         const full=missing.filter(x=>x.occupied+(session.reserve||0)>=11);
         const blocks=[];
         if(incompatible.length)blocks.push('interval on '+incompatible.map(x=>x.id).join(', '));
         if(full.length)blocks.push('space on '+full.map(x=>x.id).join(', '));
         if(missing.length>spare)blocks.push('budget short by '+(missing.length-spare));
         rows.push({kind,minutes,missing,blocks});
        }
        rows.sort((a,b)=>Number(!!a.blocks.length)-Number(!!b.blocks.length)||a.missing.length-b.missing.length||a.kind.localeCompare(b.kind)||a.minutes-b.minutes);
        session.gapMenu={rows,page:0,observations:checked.map(x=>x.observed)};
       }
       const list=session.gapMenu;
       if(!list||checked.some((x,i)=>x.observed!==list.observations[i]))return message('Refresh the gap list first. Verified observations may have changed.');
       if(!list.rows.length)return message('All checked markets already share the same study durations.');
       if(optimizeGaps){
        const cap=Math.min(spare,+optimizeGaps[1]),priority=optimizeGaps[2];
        const best=fitRows(list.rows,cap,priority);
        list.plan={...best,cap,priority};
        if(!best.path.length)return message('No complete gap fits the available space and allowance.');
        return message('Can close '+best.path.length+' of '+list.rows.length+' gaps with '+best.cost+' additions.'+
         (priority?' Prioritized '+priority+', '+best.favored+' gaps.':'')+' First, '+best.path[0].kind+' '+best.path[0].minutes+' minutes. No edits.');
       }
       if(q==='inspect gap plan'||q==='start gap plan'){
        const plan=list.plan;
        if(!plan?.path.length)return message('Optimize the current gap list first.');
        if(q==='inspect gap plan')return message('Planned durations in minutes, '+plan.path.map(r=>r.kind+' '+r.minutes).join(', ')+
         '. Remaining beyond reserve, '+checked.map((x,i)=>'sample '+x.id+' has '+(11-x.occupied-(session.reserve||0)-plan.used[i])).join(', ')+'.');
        const first=plan.path[0];
        run={path:plan.path,priority:plan.priority,limit:(session.extended||0)+plan.cap};
        future=plan.cost-first.missing.length;
        extension=['',first.kind,first.minutes];
       }else if(gaps[2]){
        const row=list.rows[list.page*4+Number(gaps[2])-1];
        if(!row)return message('Choose a listed gap on this page.');
        if(row.blocks.length)return message('Blocked by '+row.blocks.join(' and ')+'. No partial changes.');
        extension=['',row.kind,row.minutes];
       }else{
        const page=list.page+(q.startsWith('next')?1:q.startsWith('previous')?-1:0);
        if(page<0||page*4>=list.rows.length)return message('No more gaps in that direction. Current page retained.');
        list.page=page;
        return message('Page '+(page+1)+' of '+Math.ceil(list.rows.length/4)+'. '+list.rows.slice(page*4,page*4+4).map((r,i)=>
         'Gap '+(i+1)+', '+r.kind+' '+r.minutes+' minutes, missing on '+r.missing.map(x=>x.id).join(', ')+(r.blocks.length?', blocked by '+r.blocks.join(' and '):'')).join('. ')+'.');
       }
      }
      const menu=session.extensionMenu;
      if(nearExtension){
       session.extensionMenu=null;
       const [,kind,want,range,direction]=nearExtension;
       const units=checked.map(x=>sampleUnits[x.frame]);
       // Supported intervals form a divisibility chain. Reuse can change cost only at observed durations.
       const stride=Math.max(...units),max=Math.min(...units)*999;
       const lower=Math.max(stride,Math.ceil((direction==='without shortening'?+want:+want-range)/stride)*stride);
       const upper=Math.floor(Math.min(max,direction==='without lengthening'?+want:+want + +range)/stride)*stride;
       if(lower>upper)return message('No common whole period within tolerance. Shared increment '+stride+' minutes, maximum '+Math.floor(max/stride)*stride+' minutes.');
       const clamp=t=>Math.min(upper,Math.max(lower,t));
       const candidates=new Set([clamp(Math.floor(want/stride)*stride),clamp(Math.ceil(want/stride)*stride)]);
       for(const x of checked)for(const study of x.observed){
        const [,type,n]=study.split(' '),duration=n*sampleUnits[x.frame];
        if(type===kind&&duration>=lower&&duration<=upper&&duration%stride===0)candidates.add(duration);
       }
       const rows=[];
       for(const duration of candidates){
        const need=checked.filter(x=>!x.observed.includes('add '+kind+' '+duration/sampleUnits[x.frame]));
        if(need.length>spare||need.some(x=>x.occupied+(session.reserve||0)>=11))continue;
        rows.push({duration,cost:need.length,error:Math.abs(duration-want)});
       }
       const options=rows.filter(a=>!rows.some(b=>b.error<=a.error&&b.cost<=a.cost&&(b.error<a.error||b.cost<a.cost)))
        .sort((a,b)=>a.error-b.error||a.duration-b.duration);
       if(!options.length)return message('Whole periods fit, but none meet the addition budget and reserved space.');
       session.extensionMenu={kind,want:+want,options,layouts:checked.map(x=>x.layout)};
       return message(options.map((o,i)=>'Option '+(i+1)+', '+o.duration+' minutes, off by '+o.error+', '+o.cost+' additions').join('. ')+'. No adjustment selected.'+extensionHint(kind,options));
      }
      if(pickExtension||fitExtension){
       if(!menu||checked.some((x,i)=>x.layout!==menu.layouts[i])){
        session.extensionMenu=null;
        return message('Compare extension options again. No changes.');
       }
       if(fitExtension){
        const allowed=menu.options.filter(o=>o.cost<=Number(fitExtension[1]));
        if(!allowed.length)return message('The closest affordable choice needs at least '+Math.min(...menu.options.map(o=>o.cost))+' additions. No option selected.');
        const best=allowed.filter(o=>o.error===allowed[0].error);
        const ids=best.map(o=>menu.options.indexOf(o)+1);
        return message((ids.length===1?'Closest option ':'Equally close options ')+ids.join(' and ')+'. Off by '+best[0].error+' minutes. No option selected.');
       }
       const option=menu.options[Number(pickExtension[2])-1];
       if(!option)return message('Choose from 1 to '+menu.options.length+'. Comparison retained.');
       if(pickExtension[1]==='inspect'){
        const delta=option.duration-menu.want;
        const rows=checked.map(x=>{
         const label=menu.kind+' '+option.duration/sampleUnits[x.frame];
         const present=x.observed.includes('add '+label);
         return 'Sample '+x.id+', '+(present?'keep ':'add ')+label+', '+(11-x.occupied-Number(!present)-(session.reserve||0))+' spare after reserve';
        });
        return message((delta?Math.abs(delta)+' minutes '+(delta<0?'shorter':'longer'):'Exact duration')+'. '+rows.join('. ')+'.');
       }
       const first=menu.options[0],last=menu.options.at(-1);
       if(first.cost!==last.cost&&(option.error===first.error||option.cost===last.cost)){
        vote={kind:menu.kind,key:menu.kind+' '+menu.want,direction:option.error===first.error?1:-1};
       }
       extension=['',menu.kind,option.duration];
      }
      session.extensionMenu=null;
      const kind=extension[1],minutes=Number(extension[2]),queue=[],issues=[];
      for(const x of checked){
       const bars=minutes/sampleUnits[x.frame],step='add '+kind+' '+bars;
       if(!Number.isInteger(bars)||bars>999)issues.push('sample '+x.id+' needs a different interval');
       else if(!x.observed.includes(step)){
        if(x.occupied+1+(session.reserve||0)>11)issues.push('sample '+x.id+' needs one more slot');
        queue.push({x,step});
       }
      }
      if(queue.length>spare)issues.push('addition allowance short by '+(queue.length-spare));
      if(issues.length)return message('Cannot extend every market. '+issues.join('. ')+'. No changes.');
      if(!queue.length){rememberExtensionChoice(vote);return message('Already present on every checked chart.');}
      queue.sort((a,b)=>Number(b.x===focused)-Number(a.x===focused));
      session.preview=null;
      if(session.gapRun)session.gapRun.batch=null;
      if(run)session.gapRun=run;
      session.extension={queue,kind,minutes,vote,run,future,done:[],layouts:checked.map(x=>x.layout)};
      return message('Extension requires '+queue.length+' additions. '+queue.map(({x,step})=>'Sample '+x.id+', '+step).join('. ')+'. Approve each chart separately.'+extensionReminder(queue[0],minutes));
     }
     const job=session.extension;
     if(!job)return message('Plan a verified extension first.');
     const {x,step}=job.queue[0],target=x.sample.base;
     const unchanged=()=>session.extension===job&&checked.every((y,i)=>y.layout===job.layouts[i]&&(!y.drift||y===x));
     if(job.extras&&(active.base!==target||active.layout!==job.extras.layout||job.extras.row!==job.queue[0]))job.extras=null;
     if(estimateExtension||extensionPace){
      if(extensionPace?.[1]==='forget'){
       job.pace=null;
       return message('Extension timing and measurements cleared. Visits retained.');
      }
      if(estimateExtension)job.pace={visit:+estimateExtension[1],addition:+estimateExtension[2],ratios:[]};
      const pace=job.pace;
      if(!pace)return message('Estimate the chart and addition times first.');
      const duration=row=>pace.visit+pace.addition*(1+(row.repairs?.size||0));
      if(extensionPace?.[1]==='learn'){
       if(pace.clock)return message('A visit is already timed. Finish it or resume timing.');
       if(!unchanged()||x.drift)return message('Recheck the chart before timing.');
       pace.clock={start:now,elapsed:0,row:job.queue[0],planned:duration(job.queue[0])};
       return message('Timing sample '+x.id+' until successful verification.');
      }
      if(extensionPace?.[1]==='pause'){
       if(pace.clock?.start==null)return message('No active extension timer.');
       pace.clock.elapsed+=now-pace.clock.start;pace.clock.start=null;
       return message('Timing paused. The review deadline continues.');
      }
      if(extensionPace?.[1]==='resume'){
       if(!pace.clock||pace.clock.start!==null)return message('No paused extension timer.');
       pace.clock.start=now;
       return message('Timing resumed for sample '+x.id+'.');
      }
      if(extensionPace?.[1]==='undo last'){
       if(!pace.ratios.length)return message('No completed extension timing to remove.');
       pace.ratios.pop();
      }
      return message(forecastExtension(Number(delayExtension?.[1]||0)));
     }
     function forecastExtension(delay=0,warningOnly=false){
      const pace=job.pace;
      if(!pace)return '';
      const ordered=pace.ratios.slice().sort((a,b)=>a-b),mid=Math.floor(ordered.length/2);
      const factor=ordered.length?(ordered[mid]+ordered[Math.floor((ordered.length-1)/2)])/2:1;
      const left=session.at+120000-now;
      let total=0,late=null,overrun=false;
      for(const row of job.queue){
       let ms=1000*(pace.visit+pace.addition*(1+(row.repairs?.size||0)))*factor;
       if(pace.clock?.row===row){
        ms-=pace.clock.elapsed+(pace.clock.start===null?0:now-pace.clock.start);
        if(ms<=0)overrun=true;
       }
       total+=Math.max(0,ms)+delay*1000;
       if(total>=left&&!late)late=row.x.id;
      }
      const risk=late?'Sample '+late+' risks expiry. Save more than '+Math.ceil(total-left)/1000+' seconds.':'';
      if(overrun)return ' Current visit exceeded its estimate. Remaining time unknown. '+(risk||'Verify progress before relying on the deadline.');
      if(warningOnly)return risk?' '+risk:'';
      return (delay?'With '+delay+' extra seconds per chart. ':'')+'Estimated remaining '+Math.ceil(total)/1000+' seconds from '+ordered.length+' timed visits. '+
       (risk||'Review margin '+Math.floor(left-total)/1000+' seconds.');
     }
     if(extend[1]==='resume'){
      const changed=checked.filter((y,i)=>y.layout!==job.layouts[i]||y.drift);
      return message(job.kind+' '+job.minutes+' minutes. Verified during extension, '+(job.done.join(', ')||'none')+
       '. Remaining samples, '+job.queue.map(r=>r.x.id).join(' then ')+'. '+
       (changed.length?'Inspect changes on samples '+changed.map(y=>y.id).join(', ')+'.':
        active.base===target?'Next setting, '+step.slice(4)+'.':'Return to '+target.slice(5)+'.')+forecastExtension(0,true)+extensionReminder(job.queue[0],job.minutes));
     }
     if(extend[1]==='diagnose'||extend[1]==='repair'){
      if(active.base!==target||!active.studies)return message('Check the indicator list on '+target.slice(5)+' first.');
      const baseline=job.layouts[checked.indexOf(x)];
      const prior=baseline?baseline.split('|'):[];
      const remaining=active.layout?active.layout.split('|'):[];
      const lost=[];
      for(const label of prior){
       const at=remaining.indexOf(label);
       if(at<0)lost.push(label);else remaining.splice(at,1);
      }
      const at=remaining.indexOf(step.slice(4));
      if(at>=0)remaining.splice(at,1);
      if(x.drift||active.layout!==baseline)session.preview=null;
      if(extend[1]==='repair'){
       session.preview=null;
       if(!unchanged())return message('Recheck changed observations before repairing.');
       if(remaining.length)return message('Resolve unexpected additions first, '+remaining.join(', ')+'. No settings removed.');
       const ambiguous=[...new Set(lost.filter(label=>active.studies.includes('add '+label)||lost.indexOf(label)!==lost.lastIndexOf(label)))];
       if(ambiguous.length)return message('Restore repeated copies manually, '+ambiguous.join(', ')+'. No duplicate additions requested.');
       const row=job.queue[0],repairs=new Set([...(row.repairs||[]),...lost]);
       const reserved=job.queue.reduce((n,r)=>n+1+(r===row?0:r.repairs?.size||0),0);
       const spare=Math.min(session.limit-checked.reduce((n,y)=>n+y.steps.length,0),job.run?.limit??Infinity)-(session.extended||0)-reserved-job.future;
       const short=repairs.size-spare;
       if(short>0)return message('Recovery needs '+short+' more addition'+(short===1?'':'s')+' after reserving the remaining visits. No preview.');
       const steps=lost.map(label=>'add '+label).concat(at<0?[step]:[]);
       if(!steps.length)return message('All settings visible. Check the result to advance.');
       if(steps.length>7||active.occupied+steps.length+(session.reserve||0)>11)return message('Repair exceeds preview or chart capacity. Restore the baseline first.');
       const preview=verifyChartPreview(target,steps);
       if(!preview.preview)return preview;
       session.preview=preview;
       row.repairs=repairs;
       return {...preview,guard:()=>{
        const live=currentChart();
        return valid()&&unchanged()&&job.queue[0]?.x===x&&session.preview===preview&&live?.base===target&&live.layout===active.layout;
       }};
      }
      return message((at<0?'Still missing, ':'Visible, ')+step.slice(4)+'. Lost copies, '+(lost.join(', ')||'none')+
       '. Unexpected additions, '+(remaining.join(', ')||'none')+'. '+
       (lost.length||remaining.length?'Restore the original settings before continuing.':at>=0?'Check the result to advance.':'Recheck the baseline before retrying.'));
     }
     if(!unchanged())return message('Verified settings changed. Recheck affected charts before continuing.');
     if(extend[1]==='postpone'||extend[1]==='undo postponement for'){
      if(x.drift||!active.studies)return message('Verify the current settings before reordering.');
      if(extend[1]==='postpone'){
       if(job.queue.length<2)return message('Only one extension chart remains.');
       job.previous=job.queue.slice();
       job.queue.push(job.queue.shift());
      }else{
       if(!job.previous)return message('No pending postponement to undo.');
       job.queue=job.previous;job.previous=null;
      }
      if(job.pace)job.pace.clock=null;
      session.preview=null;
      return message('Next sample '+job.queue[0].x.id+'. All remaining charts retained. Preview again before approval.');
     }
     if(active.base!==target){
      if(extend[1]!=='open'||!draftTarget(target))return message('Return to '+target.slice(5)+' first.');
      return {navigate:target,valid:()=>valid()&&unchanged()&&currentChart()?.base===active.base};
     }
     if(!active.studies)return message('Verify the indicator list first.');
     if(extend[1]==='open')return message('Already on sample '+x.id+'.');
     if(extend[1]==='verify'||extend[1]==='keep'){
      const keep=extend[1]==='keep';
      if(keep&&!job.extras)return message('Review the changed chart first. No extras accepted.');
      const expected=(x.layout?x.layout.split('|'):[]).concat(step.slice(4)).sort().join('|');
      if(!keep&&active.layout!==expected){
       session.preview=null;job.extras=null;
       const label=step.slice(4);
       const copies=active.layout.split('|').filter(y=>y===label).length;
       const extra=active.studies.filter(y=>!x.observed.includes(y)&&y.split(' ')[1]===job.kind);
       let note='';
       const extras=active.studies.filter(y=>!x.observed.includes(y)&&y!==step);
       if(copies===1&&extra.length===1&&extras.length&&active.occupied+(session.reserve||0)<=11&&
        expected.split('|').concat(extras.map(y=>y.slice(4))).sort().join('|')===active.layout){
        job.extras={layout:active.layout,row:job.queue[0]};
        note=' Other settings added, '+extras.map(y=>y.slice(4)).join(', ')+'. You can keep these extras after review.';
       }else if(!copies&&extra.length>1){
        const offsets=extra.map(y=>({label:y.slice(4),delta:Number(y.split(' ')[2])*sampleUnits[x.frame]-job.minutes}));
        offsets.sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta));
        note=' Multiple new periods. '+offsets.map(o=>o.label+' is '+Math.abs(o.delta)+' minutes '+(o.delta>0?'longer':'shorter')).join(', ')+'. No replacement assumed.';
       }else if(copies>1){
        rememberReviewIssue(x.sample,'extra extension copies');
        note=' Found '+copies+' copies of '+label+'. Keep one before rechecking.';
       }else if(!copies&&extra.length===1){
        const n=Number(extra[0].split(' ')[2]),actual=n*sampleUnits[x.frame];
        const peers=checked.filter(y=>y!==x&&sampleUnits[y.frame]*n===job.minutes);
        rememberReviewIssue(x.sample,job.kind+' period mismatch');
        note=' '+job.kind+' '+n+' covers '+actual+' minutes here, '+Math.abs(actual-job.minutes)+' minutes '+(actual>job.minutes?'longer':'shorter')+'.'+
         (peers.length?' That period fits sample '+peers.map(y=>y.id).join(' and ')+'.':'');
       }
       return message('Expected the prior settings plus '+label+' only. Extension paused.'+note);
      }
      x.layout=active.layout;x.occupied=active.occupied;x.observed=active.studies.slice();x.checkedAt=now;
      x.drift=x.mismatch=false;x.previousCheck=x.pendingChange=null;
      job.layouts[checked.indexOf(x)]=x.layout;
      session.extended=(session.extended||0)+(job.queue[0].repairs?.size||0);
      const timer=job.pace?.clock;
      if(timer?.row===job.queue[0]&&timer.start!==null&&now>=timer.start&&timer.planned===job.pace.visit+job.pace.addition*(1+(timer.row.repairs?.size||0))){
       const elapsed=timer.elapsed+now-timer.start;
       if(elapsed>0)job.pace.ratios.push(elapsed/(1000*timer.planned));
      }
      if(job.pace)job.pace.clock=null;
      job.extras=null;job.done.push(x.id);job.previous=null;job.queue.shift();session.preview=null;session.extended=(session.extended||0)+1;
      if(!job.queue.length){rememberExtensionChoice(job.vote);session.extension=null;return message('Extension verified on all markets at their check times.');}
      return message('Extension verified. Next sample '+job.queue[0].x.id+'.'+forecastExtension(0,true)+extensionReminder(job.queue[0],job.minutes));
     }
     if(active.layout!==x.layout||x.drift)return message('Verify the result or recheck the baseline first.');
     const preview=verifyChartPreview(target,[step]);
     if(!preview.preview)return preview;
     session.preview=preview;
     return {...preview,guard:()=>{
      const live=currentChart();
      return valid()&&unchanged()&&session.preview===preview&&!x.drift&&live?.base===target&&live.layout===x.layout;
     }};
    }
    if(refreshing){
     const trip=session.transfer;
     if(!trip)return message('Preview an aligned transfer first.');
     if(refreshTransfer)trip.pace={visit:+refreshTransfer[1]*1000,finish:+refreshTransfer[2]*1000};
     const pace=transferWindows?{visit:+transferWindows[2]*1000}:trip.pace;
     if(!pace)return message('Estimate the chart and finish times first.');
     const {visit}=pace;
     const ordered=trip.records.map(r=>r.x).sort((a,b)=>Number(!!b.drift)-Number(!!a.drift)||a.checkedAt-b.checkedAt);
     // For a fixed number of visits, replacing the oldest checks maximizes the remaining window.
     const durationText=n=>n+(n===1?' second':' seconds');
     const scenarios=time=>{
      const rows=[];
      for(let n=0;n<=ordered.length;n++){
       const keep=ordered.slice(n);
       if(keep.some(x=>x.drift))continue;
       const first=Math.min(...keep.map(x=>x.checkedAt),n?time+visit:Infinity);
       const arrival=time+n*visit;
       const remaining=session.at+120000-arrival;
       const capacity=Math.min(first+trip.window-arrival,remaining-1);
       rows.push({path:ordered.slice(0,n),remaining,capacity,age:arrival-first});
      }
      return rows;
     };
     if(transferWindows){
      const rows=scenarios(now).map(row=>({...row,seconds:Math.floor(row.capacity/1000)}));
      const options=rows.filter((row,i)=>row.seconds>0&&!rows.slice(0,i).some(x=>x.seconds>=row.seconds));
      if(!options.length)return message('No whole second remains to finish at this pace. Try a shorter visit or refresh the review.');
      if(transferWindows[1]==='compare')return message('Maximum whole seconds to finish. '+options.map(x=>x.path.length+(x.path.length===1?' visit, ':' visits, ')+durationText(x.seconds)).join('. ')+'. Current plan unchanged.');
      pace.finish=options.at(-1).seconds*1000;
      trip.pace=pace;
     }
     const {finish}=pace;
     const solve=time=>{
      const rows=scenarios(time);
      const best=rows.find(x=>x.capacity>=finish);
      if(best)return {path:best.path,margin:Math.min(trip.window-best.age,best.remaining)-finish};
      const possible=rows.filter(x=>x.remaining>finish);
      if(!possible.length||rows.some(x=>x.age+finish<=trip.window))
       return {problem:'Review time would expire before completion. Start a fresh review.'};
      const closest=possible.reduce((a,b)=>a.age<=b.age?a:b);
      return {problem:'Checks would expire during the trip. Need a window of at least '+(closest.age+finish)/1000+' seconds for '+closest.path.length+(closest.path.length===1?' recheck.':' rechecks.')};
     };
     const plan=solve(now);
     if(plan.problem)return message(plan.problem);
     const next=plan.path[0];
     if(!next){
      const changed=trip.records.some(r=>r.x.observed!==r.observed);
      return message('No visits needed. Finish allowance '+durationText(finish/1000)+'. '+(active.base===trip.base?'Destination focused. ':'Return to '+trip.base.slice(5)+'. ')+
       (changed?'Source settings changed. Reassess before retrying.':'Estimated margin after finishing, '+plan.margin/1000+' seconds.'));
     }
     if(q!=='open transfer source')return message('Recheck '+plan.path.map(x=>'sample '+x.id).join(' then ')+
      '. Finish allowance '+durationText(finish/1000)+'. Estimated margin '+plan.margin/1000+' seconds if settings hold.');
     if(active.base===next.sample.base)return message('Already at sample '+next.id+'. Recheck verified charts here.');
     if(!draftTarget(next.sample.base))return message('Cannot verify that chart.');
     return {navigate:next.sample.base,valid:()=>valid()&&session.transfer===trip&&trip.pace===pace&&
      currentChart()?.base===active.base&&solve(Date.now()).path?.[0]===next};
    }
    if(followTransfer||substitutions){
     const trip=session.transfer;
     if(!trip)return message('Preview an aligned transfer first.');
     if(followTransfer?.[1]==='return to'){
      if(!draftTarget(trip.base))return message('Cannot verify the destination.');
      if(active.base===trip.base)return message('Already on the transfer destination.');
      return {navigate:trip.base,valid:()=>valid()&&session.transfer===trip&&currentChart()?.base===active.base};
     }
     if(active.base!==trip.base||!active.studies)return message('Check the destination on '+trip.base.slice(5)+' first.');
     const missing=trip.steps.filter(x=>!active.studies.includes(x));
     const lost=trip.before.filter(x=>!active.studies.includes(x));
     const stale=trip.records.filter(r=>r.x.drift||r.observed!==r.x.observed||now<r.x.checkedAt||now-r.x.checkedAt>trip.window);
     const list=xs=>xs.map(x=>x.slice(4)).join(', ')||'none';
     if(substitutions){
      if(substitutions[1]==='undo'){
       if(!trip.exchange)return message('No accepted replacement to undo.');
       const {removed,added}=trip.exchange;
       session.transfer={...trip,stage:null,exchange:null,proposal:null,before:trip.before.filter(x=>!added.includes(x)).concat(removed)};
       session.preview=null;
       return message('Previous requirements restored, '+list(removed)+'. Live indicators unchanged.');
      }
      const family=x=>x.split(' ')[1];
      const newcomers=active.studies.filter(x=>!trip.before.includes(x)&&!trip.steps.includes(x));
      const protectedLoss=lost.filter(x=>trip.protected.includes(x));
      const pairs=[],ambiguous=[];
      for(const kind of new Set(lost.map(family))){
       const from=lost.filter(x=>family(x)===kind),to=newcomers.filter(x=>family(x)===kind);
       if(!to.length||from.every(x=>trip.protected.includes(x)))continue;
       if(from.length===1&&to.length===1)pairs.push([from[0],to[0]]);
       else ambiguous.push(kind);
      }
      const key=studyKey(active.studies);
      const before=studyKey(trip.before);
      const describe=path=>path.map(([a,b])=>a.slice(4)+' to '+b.slice(4)).join(', ')||'none';
      if(matchPeriods||chooseMatch||clarify){
       const choices=trip.matches;
       if(clarify){
        if(!choices||choices.key!==key||choices.before!==before){
         trip.matches=trip.proposal=null;
         return message('Calculate matches again on the current chart.');
        }
        const {paths}=choices;
        const includesPair=(path,[a,b])=>path.some(([x,y])=>x===a&&y===b);
        if(q.startsWith('compare')){
         const fixed=paths[0].filter(pair=>paths.every(path=>includesPair(path,pair)));
         const absent=lost.filter(x=>paths.every(path=>!path.some(([a])=>x===a)));
         const uncertain=lost.filter(x=>!absent.includes(x)&&paths.some(path=>!path.some(([a])=>x===a)));
         return message('Always replaced, '+describe(fixed)+'. Always missing, '+list(absent)+'. Recovery depends on choice, '+list(uncertain)+'.');
        }
        if(q.startsWith('undo')){
         const previous=choices.history?.pop();
         if(!previous)return message('No previous answer to undo.');
         choices.paths=previous.paths;choices.question=previous.question;trip.proposal=null;
         return message(previous.paths.length+' matches restored. Reconsider '+describe([previous.question])+'?');
        }
        if(q.startsWith('ask')){
         if(paths.length<2)return message('Only one match remains. Inspect match 1.');
         let best=0;
         for(const pair of paths.flat()){
          const yes=paths.filter(path=>includesPair(path,pair)).length;
          const score=Math.min(yes,paths.length-yes);
          if(score>best){best=score;choices.question=pair;}
         }
         if(!best)return message('No distinguishing pair. Inspect a numbered match.');
         trip.proposal=null;
         const yes=paths.filter(path=>includesPair(path,choices.question)).length;
         return message('Did you change '+describe([choices.question])+'? Including leaves '+yes+' matches, excluding leaves '+(paths.length-yes)+'.');
        }
        if(!choices.question)return message('Ask for a distinguishing pair first.');
        (choices.history??=[]).push({paths,question:choices.question});
        choices.paths=paths.filter(path=>includesPair(path,choices.question)===q.startsWith('include'));
        choices.question=null;trip.proposal=null;
        if(choices.paths.length>1)return message(choices.paths.length+' matches remain. Ask for another pair or inspect a match.');
       }else if(choices)choices.question=null;
       trip.proposal=null;
       if(matchPeriods){
        let paths=[[]],count=1,cost=0;
        for(const kind of new Set(lost.map(family))){
         const result=matchReplacementPeriods(lost.filter(x=>family(x)===kind&&!trip.protected.includes(x)),newcomers.filter(x=>family(x)===kind),+matchPeriods[1]);
         paths=paths.flatMap(p=>result.paths.map(t=>p.concat(t))).slice(0,9);
         count*=result.count;cost+=result.cost;
        }
        trip.matches=null;
        if(!paths[0].length)return message('No optional replacements within that distance. Original requirements retained.');
        if(count>9)return message(count+' equally close matches. Reduce the distance or clarify the chart first.');
        trip.matches={key,before,paths};
        if(count>1)return message(count+' equally close matches. Total movement '+cost+' bars. Choose a numbered match to inspect before accepting.');
       }
       const menu=trip.matches,path=menu?.paths[chooseMatch?Number(chooseMatch[1])-1:0];
       if(!path||menu.key!==key||menu.before!==before)return message('Check the match number or calculate again on the current chart.');
       trip.proposal={key,before,pairs:path};
       return message('Proposed, '+describe(path)+'. Still missing, '+list(lost.filter(x=>!path.some(([a])=>x===a)))+'. No changes made.');
      }
      if(substitutions[1]==='review'){
       trip.matches=null;
       trip.proposal=pairs.length&&!ambiguous.length?{key,before,pairs}:null;
       return message('Possible replacements, '+describe(pairs)+
        '. Protected losses, '+list(protectedLoss)+'. '+(ambiguous.length?'Ambiguous periods for '+ambiguous.join(', ')+'. No changes available.':'No changes made.'));
      }
      if(!trip.proposal||trip.proposal.key!==key||trip.proposal.before!==before){
       trip.proposal=null;
       return message('Review the current replacements first. No changes accepted.');
      }
      const chosenPairs=trip.proposal.pairs;
      const removed=chosenPairs.map(x=>x[0]),added=chosenPairs.map(x=>x[1]);
      session.transfer={...trip,stage:null,proposal:null,matches:null,exchange:{removed,added},before:trip.before.filter(x=>!removed.includes(x)).concat(added)};
      session.preview=null;
      return message('Updated destination expectations only. Keep '+list(added)+'. Still missing from the baseline, '+list(lost.filter(x=>!removed.includes(x)))+'.');
     }
     if(['audit stage for','isolate gap for','cancel stage for'].includes(followTransfer[1])){
      const stage=trip.stage;
      if(!stage)return message('No recovery stage to inspect.');
      if(followTransfer[1]==='cancel stage for'){
       session.preview=null;trip.stage=null;
       return message('Stage dismissed. Transfer retained. Live indicators unchanged.');
      }
      const visible=stage.steps.filter(x=>active.studies.includes(x));
      const gaps=stage.steps.filter(x=>!active.studies.includes(x));
      const dropped=stage.start.filter(x=>!active.studies.includes(x));
      const extras=active.studies.filter(x=>!stage.start.includes(x)&&!stage.steps.includes(x));
      if(visible.length||dropped.length||extras.length)session.preview=null;
      if(followTransfer[1]==='audit stage for'){
       return message('Stage visible, '+list(visible)+'. Outstanding, '+list(gaps)+'. Disappeared, '+list(dropped)+'. Other additions, '+list(extras)+'.');
      }
      if(!gaps.length)return message('No stage gaps remain.');
      const gap=gaps[0],local=lost.includes(gap);
      if(!local&&(!missing.includes(gap)||lost.length||stale.length))return message('Recheck the baseline and sources before isolating an addition.');
      if(active.occupied>=11)return message('No readable slots remain.');
      return transferPreview(trip,[gap],local);
     }
     if(['plan recovery for','stage recovery for'].includes(followTransfer[1])){
      const slots=11-active.occupied;
      const required=lost.filter(x=>trip.protected.includes(x));
      const ordered=required.concat(lost.filter(x=>!trip.protected.includes(x)));
      const deferred=missing.length&&(stale.length||lost.length+missing.length>slots);
      const available=ordered.concat(deferred?[]:missing);
      const next=available.slice(0,Math.min(7,slots));
      const wait=deferred?' Hold additions until '+(stale.length?'sources are refreshed.':'all additions fit.'):'';
      if(!next.length)return message((available.length?'No readable slots remain.':missing.length?'No baseline losses.':'Recovery complete.')+wait);
      if(followTransfer[1]==='plan recovery for'){
       const overflow=Math.max(0,available.length-slots);
       return message('First preview, '+list(next)+'. Later, '+list(available.slice(next.length,slots))+
        '. '+(overflow?overflow+' baseline settings need more room.':'')+wait);
      }
      const stage={start:active.studies.slice(),steps:next};
      return transferPreview({...trip,stage},next,next.every(x=>lost.includes(x)));
     }
     if(followTransfer[1]==='diagnose'){
      const other=active.studies.filter(x=>!trip.before.includes(x)&&!trip.steps.includes(x));
      const conflicts=other.filter(step=>missing.concat(lost).some(x=>x.split(' ')[1]===step.split(' ')[1]));
      const total=active.occupied+missing.length+lost.length;
      const next=total>11?'Full recovery exceeds readable capacity by '+(total-11)+'.':
       lost.length>7?'More than seven earlier indicators are missing. A single baseline preview cannot fit.':
       lost.length&&stale.length?'Restore earlier indicators separately, then refresh sources.':
       stale.length?'Refresh the source checks before relying on the comparison.':
       lost.length&&lost.length+missing.length>7?'Separate baseline recovery from the transfer.':
       lost.length?'Preview a repair including earlier indicators.':
       missing.length?'Retry only the outstanding additions.':'No recovery needed.';
      return message('Other periods of missing study types, '+list(conflicts)+'. Unrelated changes, '+list(other.filter(x=>!conflicts.includes(x)))+'. '+next);
     }
     if(followTransfer[1]==='restore baseline for'||followTransfer[1]==='repair'){
      const baselineOnly=followTransfer[1]==='restore baseline for';
      if(!lost.length)return message('Earlier indicators retained. '+(missing.length?'Retry the remaining additions.':'No recovery needed.'));
      if(!baselineOnly&&missing.length&&stale.length)return message('Renew source support or restore the baseline separately. No combined preview.');
      const steps=baselineOnly?lost:lost.concat(missing);
      if(steps.length>7||active.occupied+steps.length>11)return message('Recovery exceeds preview or verification capacity. Nothing submitted.');
      return transferPreview(trip,steps,baselineOnly||!missing.length);
     }
     if(['reassess','renew','narrow'].includes(followTransfer[1])){
      const outdated=trip.records.filter(({x})=>x.drift||now<x.checkedAt||now-x.checkedAt>trip.window);
      if(outdated.length)return message('Recheck samples '+outdated.map(r=>r.x.id).join(', ')+' before reassessing. No evidence discarded.');
      const sets=trip.records.map(({x})=>sampleSpans({base:x.sample.base,studies:x.observed}));
      const spans=sampleSpans({base:trip.base,studies:trip.steps});
      const agreed=sets[0].filter(x=>sets.every(s=>s.includes(x)));
      const unsupported=trip.steps.filter((_,i)=>!agreed.includes(spans[i]));
      const retained=trip.steps.filter(step=>!unsupported.includes(step));
      const pending=retained.filter(step=>missing.includes(step));
      const visible=unsupported.filter(step=>!missing.includes(step));
      const blocked=unsupported.filter(step=>missing.includes(step));
      if(followTransfer[1]==='reassess'){
       const extra=agreed.filter(x=>!spans.includes(x)&&!sampleSpans(active).includes(x));
       return message('Still supported and missing, '+list(pending)+'. Lost support before adding, '+list(blocked)+
        '. Already visible without full support, '+list(visible)+'. Additional shared durations outside this request, '+extra.length+'. No changes.');
      }
      if(followTransfer[1]==='renew'&&unsupported.length)return message('Lost support for '+list(unsupported)+'. Original transfer retained. Review before narrowing.');
      if(followTransfer[1]==='narrow'&&!unsupported.length)return message('No unsupported additions to omit. Renew the original transfer.');
      if(!retained.length)return message('No original additions remain supported. Nothing renewed.');
      if(lost.length)return message('Resolve missing earlier indicators first, '+list(lost)+'.');
      session.preview=null;
      session.transfer={...trip,stage:null,steps:retained,before:[...new Set([...trip.before,...active.studies.filter(x=>!retained.includes(x))])],
       records:trip.records.map(({x})=>({x,at:x.checkedAt,observed:x.observed}))};
      return message('Evidence renewed. Remaining, '+list(pending)+'. Omitted, '+list(unsupported)+'. Existing settings retained.'+
       (pending.length?' Retry for a fresh preview.':' No more additions needed.'));
     }
     if(followTransfer[1]==='verify'){
      return message((missing.length?'Missing additions, '+list(missing)+'.':'All requested additions visible.')+
       (lost.length?' Earlier indicators lost, '+list(lost)+'.':' Earlier indicators retained.')+
       (stale.length?' Source checks no longer match, samples '+stale.map(r=>r.x.id).join(', ')+'.':' Source checks still current.'));
     }
     if(lost.length)return message('Earlier indicators lost, '+list(lost)+'. Resolve the change before retrying.');
     if(stale.length)return message('Refresh unchanged sources or preview a new transfer. Check samples '+stale.map(r=>r.x.id).join(', ')+'.');
     if(!missing.length)return message('All requested additions visible. No retry needed.');
     if(active.occupied+missing.length>11)return message('Retry would exceed the readable chart limit.');
     return transferPreview(trip,missing);
    }
    function transferPreview(trip,steps,localOnly=false){
     const preview=verifyChartPreview(trip.base,steps);
     if(!preview.preview)return preview;
     const records=trip.records.map(r=>({...r,at:r.x.checkedAt}));
     const extra=active.studies.filter(x=>!trip.before.includes(x)&&!trip.steps.includes(x));
     session.transfer={...trip,records,before:trip.before.concat(extra)};
     session.preview=preview;
     return {...preview,guard:()=>{
      const live=currentChart(),time=Date.now();
      return valid()&&time>=now&&session.preview===preview&&live?.base===trip.base&&live.studies&&live.layout===active.layout&&
       (localOnly||records.every(r=>!r.x.drift&&r.x.observed===r.observed&&r.x.checkedAt===r.at&&time-r.at<=trip.window));
     }};
    }
    if(transferChecked){
     if(session.index!==session.queue.length)return message('Finish every market check before transferring settings.');
     if(!active.studies)return message('Verify the destination indicator list first.');
     const market=active.base.split(' ')[1];
     const sources=checked.filter(x=>x.sample.base.split(' ')[1]!==market);
     if(sources.length<2)return message('Need two verified markets other than the destination market.');
     const window=Number(transferChecked[3])*1000;
     const stale=sources.filter(x=>x.drift||now<x.checkedAt||now-x.checkedAt>window);
     if(stale.length)return message('Recheck samples '+stale.map(x=>x.id).join(', ')+' before transferring. No sources dropped.');
     const sets=sources.map(x=>sampleSpans({base:x.sample.base,studies:x.observed}));
     const shared=sets[0].filter(x=>sets.every(set=>set.includes(x)));
     const goal=sampleSpans({base:'show goal '+session.goal.frame,studies:session.goal.steps});
     if(!goal.every(x=>shared.includes(x)))return message('Recheck goal support across the verified markets.');
     const present=sampleSpans(active),unit=sampleUnits[active.base.split(' ')[2]];
     const intended=transferChecked[2]==='goal'?goal:shared;
     const gaps=intended.filter(x=>!present.includes(x));
     if(!gaps.length)return message('All requested aligned durations are already visible.');
     const steps=[];
     for(const gap of gaps){
      const [kind,minutes]=gap.split(' '),bars=Number(minutes)/unit;
      if(!Number.isInteger(bars)||bars>999)return message('Cannot represent '+gap+' minutes on this interval. No partial transfer.');
      steps.push('add '+kind+' '+bars);
     }
     if(session.reserve&&11-active.occupied-steps.length<session.reserve)return message('Recovery would break the free slot requirement. No changes accepted.');
    if(steps.length>7||steps.length+active.occupied>11)return message('Transfer exceeds preview or verification capacity. No changes.');
     if(transferChecked[1]==='check')return message(sources.length+' verified markets agree. '+steps.join(', ')+'. Oldest check expires in '+(Math.min(...sources.map(x=>x.checkedAt))+window-now)/1000+' seconds.');
     return transferPreview({base:active.base,steps,before:active.studies.slice(),protected:active.studies.filter((x,i)=>intended.includes(present[i])),window,
      records:sources.map(x=>({x,observed:x.observed}))},steps);
    }
    if(align||q==='open alignment chart'||q==='check alignment progress'){
     if(session.index!==session.queue.length)return message('Finish the outstanding markets before aligning checks.');
     if(focused&&!active.studies)return message('Cannot verify the current indicator list. Check the chart before aligning.');
     if(align)session.alignment={window:+align[1]*1000,visit:+align[2]*1000};
     const model=session.alignment;
     if(!model)return message('Set a check window and time per chart first.');
     const {window,visit}=model;
     const solve=time=>{
      const ordered=checked.slice().sort((a,b)=>Number(!!b.drift)-Number(!!a.drift)||a.checkedAt-b.checkedAt);
      for(let n=0;n<=ordered.length;n++){
       const finish=time+n*visit;
       if(finish>=session.at+120000||n>0&&(n-1)*visit>window)return null;
       if(ordered.slice(n).every(x=>!x.drift&&x.checkedAt>=finish-window))return ordered.slice(0,n);
      }
      return null;
     };
     const path=solve(now);
     if(!path)return message((checked.length-1)*visit>window?'A full pass requires a window of at least '+(checked.length-1)*visit/1000+' seconds at this pace. Try a faster check.':'Not enough review time remains. Plan a fresh review.');
     if(!path.length)return message('All checks are within the requested window. Oldest check, '+(now-Math.min(...checked.map(x=>x.checkedAt)))/1000+' seconds ago.');
     const next=path[0];
     if(q!=='open alignment chart')return message('Minimum rechecks, '+path.length+'. '+path.map(x=>'sample '+x.id).join(' then ')+'. Estimated '+path.length*visit/1000+' seconds assuming unchanged charts.'+(path.some(x=>x.drift)?' Resolve known mismatches first.':''));
     if(active.base===next.sample.base)return message('Already on the next chart. Recheck its settings.');
     if(!draftTarget(next.sample.base))return message('Cannot verify the alignment target.');
     return {navigate:next.sample.base,valid:()=>valid()&&session.alignment===model&&currentChart()?.base===active.base&&solve(Date.now())?.[0]===next};
    }
    if(revisit){
     const found=checked.find(x=>x.id===Number(revisit[1]));
     if(!found||!draftTarget(found.sample.base))return message('Choose a previously checked sample.');
     if(active.base===found.sample.base)return message('Already at the checked chart.');
     return {navigate:found.sample.base,valid:()=>valid()&&currentChart()?.base===active.base};
    }
    if(q==='check verified capacity'){
     const reserve=session.reserve||0;
     const rows=checked.map(x=>({id:x.id,free:11-x.occupied,changed:x.drift}));
     const room=Math.min(...rows.map(x=>x.free));
     const stale=rows.filter(x=>x.changed).map(x=>x.id);
     return message('Recorded free slots, '+rows.map(x=>'sample '+x.id+' has '+x.free).join(', ')+
      '. Limiting samples, '+rows.filter(x=>x.free===room).map(x=>x.id).join(', ')+
      '. After reserving '+reserve+', '+(room-reserve)+' more per chart.'+
      (stale.length?' Historical only. Recheck samples '+stale.join(', ')+'.':''));
    }
    if(q==='audit verified charts'){
     const oldest=checked.reduce((a,b)=>a.checkedAt<=b.checkedAt?a:b);
     const span=(Math.max(...checked.map(x=>x.checkedAt))-oldest.checkedAt)/1000;
     return message(checked.map(x=>'Sample '+x.id+', '+x.sample.base.slice(5)+', checked '+(now-x.checkedAt)/1000+' seconds ago').join('. ')+'. Check spread '+span+' seconds. Oldest sample '+oldest.id+'.');
    }
    if(q==='compare verified charts'){
     if(checked.length<2)return message('Verify two markets to compare their recorded settings.');
     const goal=sampleSpans({base:'show goal '+session.goal.frame,studies:session.goal.steps});
     const extras=checked.map(x=>sampleSpans({base:x.sample.base,studies:x.observed}).filter(y=>!goal.includes(y)));
     const common=extras[0].filter(x=>extras.every(row=>row.includes(x)));
     const display=xs=>xs.map(x=>x+' minutes').join(', ')||'none';
     const changed=checked.filter(x=>x.drift).map(x=>x.id);
     return message((changed.length?'Changes detected on samples '+changed.join(', ')+'. Historical comparison only. ':'')+'Recorded settings. Shared beyond the goal, '+display(common)+'. '+checked.map((x,i)=>'Sample '+x.id+' outside the common set, '+display(extras[i].filter(y=>!common.includes(y)))).join('. ')+'.');
    }
    const found=checked.find(x=>x.sample.base===active.base);
    if(!found||!active.studies)return message('Focus a checked chart with a readable indicator list first.');
    if(q==='undo checked changes'){
     if(!found.previousCheck)return message('No prior accepted check for this chart.');
     found.observed=found.previousCheck.observed;found.layout=found.previousCheck.layout;found.occupied=found.previousCheck.occupied;
     found.checkedAt=found.previousCheck.checkedAt;
     found.previousCheck=null;found.pendingChange=null;
     found.drift=found.layout!==active.layout;
     found.mismatch=11-active.occupied<(session.reserve||0)||found.before.concat(found.steps).some(x=>!active.studies.includes(x));
     return message('Previous observation and timestamp restored. Live indicators unchanged.'+(found.drift?' Recheck the chart.':''));
    }
    const absent=found.observed.filter(x=>!active.studies.includes(x));
    const gained=active.studies.filter(x=>!found.observed.includes(x));
    const display=xs=>xs.map(x=>x.slice(4)).join(', ')||'none';
    const required=found.before.concat(found.steps).filter(x=>absent.includes(x));
    found.mismatch=required.length>0;
    found.drift=found.layout!==active.layout;
    if(11-active.occupied<(session.reserve||0)){
     found.mismatch=true;found.pendingChange=null;
     return message('Reserve shortfall on sample '+found.id+'. Free '+(session.reserve+active.occupied-11)+' slots before rechecking. Original check retained.');
    }
    if(q==='accept checked changes'){
     if(required.length)return message('Restore required settings first, '+display(required)+'. Original check retained.');
     if(!found.drift||found.pendingChange!==active.layout)return message('Recheck and review the current changes before accepting.');
     found.previousCheck={observed:found.observed,layout:found.layout,occupied:found.occupied,checkedAt:found.checkedAt};
     found.observed=active.studies.slice();found.layout=active.layout;found.occupied=active.occupied;found.checkedAt=now;found.drift=false;found.pendingChange=null;
     return message('Updated sample '+found.id+' in the review only. Required settings retained. No chart edits.');
    }
    found.pendingChange=found.drift&&!required.length?active.layout:null;
    if(found.drift&&!absent.length&&!gained.length)return message('Indicator copies changed. Occupied slots went from '+found.occupied+' to '+active.occupied+'. Review before accepting. Original check retained.');
    if(required.length)return message('Review mismatch. Missing required settings, '+display(required)+'. New settings, '+display(gained)+'. Original check retained.');
    if(absent.length||gained.length)return message('Required settings intact. Other losses, '+display(absent)+'. New settings, '+display(gained)+'. Original check retained.');
    found.checkedAt=now;
    return message('All recorded settings still visible. Check time updated for sample '+found.id+'.');
   }
   const item=session.queue[session.index];
   const unresolved=()=>session.queue.filter(x=>x.mismatch).map(x=>x.id);
   const warning=()=>message('Required settings changed on checked samples '+unresolved().join(', ')+'. Revisit and recheck before concluding.');
   if(!item&&unresolved().length)return warning();
   if(!item)return message('All selected charts checked. Replan to check again.');
   const target=item.sample.base,index=session.index;
   const assess=(items,pace)=>{
    let elapsed=0,margin=Infinity,binding=null;
    for(const x of items){
     const additions=x.steps.filter(step=>x.sample.base!==active.base||!active.studies?.includes(step)).length;
     elapsed+=pace.matched?.[additions]??(pace.visit+pace.add*additions);
     const slack=(x.sample.at+120000-now)/1000-elapsed;
     if(slack<margin){margin=slack;binding=x.id;}
    }
    return {elapsed,margin,binding};
   };
   const timingReport=({elapsed,margin,binding})=>margin>0?'Estimated '+elapsed+' seconds. Tightest margin '+margin+' seconds at sample '+binding+'.':
    'Sample '+binding+' misses its deadline. Save more than '+(-margin)+' seconds.';
   const matched=lesson?.[1]==='apply matched',learning=matched||lesson?.[1]==='apply';
   if(lesson&&!learning){
    if(!session.pace)return message('Select a review schedule before measuring.');
    if(lesson[1]==='learn'){
     const planned=assess([item],session.basePace||session.pace).elapsed;
     if(reviewClock?.session===session&&reviewClock.index===index)return message('This visit is already being measured. Original start retained.');
     const count=item.steps.filter(step=>item.sample.base!==active.base||!active.studies?.includes(step)).length;
     reviewClock={session,index,planned,count,start:now,elapsed:0};
     return message('Timing this visit through verification. Pause for interruptions.');
    }
    if(reviewClock?.session!==session||reviewClock.index!==index)return message('Start timing this visit first.');
    if(lesson[1]==='pause'){
     if(reviewClock.start===null)return message('Timing already paused.');
     reviewClock.elapsed+=now-reviewClock.start;
     reviewClock.start=null;
     return message('Timing paused. Sample deadlines still run.');
    }
    if(reviewClock.start!==null)return message('Already measuring this visit.');
    reviewClock.start=now;
    return message('Timing resumed. The pause will be excluded.');
   }
   if(schedule||learning||q==='use review schedule'||q==='check review schedule'){
    const remaining=session.queue.slice(index);
    if(schedule||learning){
     if(learning&&(!session.pace||!reviewLessons.length))return message('Time a verified visit and select a schedule first.');
     const base=learning?session.basePace||session.pace:{visit:+schedule[1],add:+schedule[2]};
     const factor=learning&&!matched?reviewFactor():1;
     const pace={visit:Math.ceil(base.visit*factor),add:Math.ceil(base.add*factor)};
     if(matched){
      pace.matched={};
      for(const x of reviewLessons)pace.matched[x.count]=Math.ceil(reviewFactor(x.count));
     }
     const current=assess(remaining,pace);
     // Earliest due date minimizes maximum lateness for independent visits.
     const ordered=remaining.slice().sort((a,b)=>a.sample.at-b.sample.at);
     const best=assess(ordered,pace);
     if(best.margin<=0){session.offer=null;return message('No order fits. '+timingReport(best));}
     const path=best.margin>current.margin?ordered:remaining;
     session.offer={path,pace,base,learned:learning,index,owner:session.queue};
     return message((matched?'Using observed medians for matching workloads and original estimates otherwise. ':'')+'Suggested order, '+path.map(x=>'sample '+x.id).join(' then ')+'. '+timingReport(best)+' Margin gained, '+(best.margin-current.margin)+' seconds. Order unchanged.');
    }
    if(q==='check review schedule'){
     if(!session.pace)return message('Select a schedule first.');
     return message(timingReport(assess(remaining,session.pace)));
    }
    const offer=session.offer;
    if(!offer||offer.owner!==session.queue||offer.index!==index)return message('Schedule the remaining review again.');
    const timing=assess(offer.path,offer.pace);
    if(timing.margin<=0)return message('Schedule no longer fits. '+timingReport(timing));
    marketReview={...session,queue:session.queue.slice(0,index).concat(offer.path),pace:offer.pace,basePace:offer.base,offer:null,prior:null,replaced:null};
    return message('Schedule selected. Next, '+offer.path[0].sample.base.slice(5)+'. '+timingReport(timing)+' No navigation requested.');
   }
   if(alternatives){
    if(q==='undo market review replacement'){
     const old=session.replaced;
     if(!old||samples.get(old.id)!==old.sample)return message('No current replacement to undo.');
     const queue=session.queue.slice();queue[index]=old;
     marketReview={...session,queue,replaced:null};
     return message('Previous chart restored to the review, '+old.sample.base.slice(5)+'. No navigation requested.');
    }
    if(session.uniform)return message('A different interval breaks the shared interval requirement. Keep the current plan or plan a mixed review.');
    const required=sampleSpans({base:'show goal '+studyGoal.frame,studies:studyGoal.steps});
    const market=target.split(' ')[1];
    const room=session.limit-session.queue.reduce((sum,x,i)=>sum+(index===i?0:x.steps.length),0);
    const options=session.entries.filter(([id,s])=>s.at+120000>session.end&&id!==item.id&&s.base.split(' ')[1]===market&&samples.get(id)===s)
     .map(([id,s])=>reviewCandidate(id,s,required,active)).filter(x=>x&&x.free>=(session.reserve||0))
     .sort((a,b)=>a.steps.length-b.steps.length||b.sample.at-a.sample.at);
    if(!options.length)return message('No other current exact interval for '+market+'.');
    if(!swapReview)return message(options.map(x=>'Sample '+x.id+', '+x.frame+', '+x.steps.length+(x.steps.length===1?' addition':' additions')+
     (x.steps.length>room?', over by '+(x.steps.length-room):', fits')).join('. ')+'. Other markets retained.');
    const chosen=options.find(x=>x.id===Number(swapReview[1]));
    if(!chosen)return message('Choose an available alternate sample for '+market+'.');
    if(chosen.steps.length>room)return message('Replacement exceeds the allowance by '+(chosen.steps.length-room)+'. Current choice retained.');
    const queue=session.queue.slice();queue[index]=chosen;
    marketReview={...session,queue,replaced:item,locked:true,prior:null};
    return message('Replaced with '+chosen.sample.base.slice(5)+'. '+index+' earlier checks retained. No navigation requested.');
   }
   if(q==='resume market review'){
    const left=session.queue.slice(index);
    const remaining=left.reduce((sum,x)=>sum+x.steps.filter(step=>x.sample.base!==active.base||!active.studies?.includes(step)).length,0);
    const first=left.reduce((a,b)=>a.sample.at<=b.sample.at?a:b);
    const drift=active.base===target&&active.studies&&item.before.some(x=>!active.studies.includes(x));
    return message(index+' of '+session.queue.length+' checked. Next, '+target.slice(5)+'. '+remaining+' planned additions left. First expiry, sample '+first.id+' in '+Math.ceil((first.sample.at+120000-now)/1000)+' seconds.'+(drift?' Baseline changed. Recheck before continuing.':''));
   }
   if(q==='postpone market review'){
    if(index+1>=session.queue.length)return message('Only one chart remains. Nothing postponed.');
    const queue=session.queue.slice();
    queue.push(...queue.splice(index,1));
    marketReview={...session,queue,replaced:null,prior:session.queue};
    return message('Deferred '+target.slice(5)+'. Next, '+queue[index].sample.base.slice(5)+'. No market skipped.');
   }
   if(q==='undo postponement for market review'){
    if(!session.prior)return message('No unverified postponement to undo.');
    marketReview={...session,queue:session.prior,prior:null};
    return message('Original order restored. Next, '+session.prior[index].sample.base.slice(5)+'.');
   }
   if(q==='open market review'){
    if(!draftTarget(target))return message('Cannot verify the requested chart.');
    if(active.base===target)return message('Already on '+target.slice(5)+'.');
    return {navigate:target,valid:()=>valid()&&session.index===index&&currentChart()?.base===active.base};
   }
   if(active.base!==target||!active.studies){
    if(active.base!==target&&q==='verify market review')rememberReviewIssue(item.sample,'wrong chart');
    return message('Verify the indicators on '+target.slice(5)+' first.');
   }
   const expected=item.before.concat(item.steps),missing=expected.filter(x=>!active.studies.includes(x));
   if(q==='reconcile market review'||q==='accept changes for market review'||q==='restore baseline for market review'){
    const goalSteps=sampleSpans({base:'show goal '+studyGoal.frame,studies:studyGoal.steps}).map(period=>{
     const [type,minutes]=period.split(' ');
     return 'add '+type+' '+Number(minutes)/sampleUnits[item.frame];
    });
    const lost=[...new Set(missing.filter(x=>!goalSteps.includes(x)))],required=goalSteps.filter(x=>!active.studies.includes(x));
    const restore=q==='restore baseline for market review';
    const steps=restore?required.concat(lost):required;
    const reserved=session.queue.reduce((sum,x,i)=>sum+(i===index?0:x.steps.length),0);
    const spare=session.limit-reserved-steps.length;
    const list=xs=>xs.map(x=>x.slice(4)).join(', ')||'none';
    if(q==='reconcile market review'){
     const gained=active.studies.filter(x=>!expected.includes(x));
     return message('Missing goal, '+list(required)+'. Other losses, '+list(lost)+'. New unrelated studies, '+list(gained)+'. '+
      (spare<0?'Goal alone exceeds the allowance by '+(-spare)+'.':spare<lost.length?'Restoring everything needs '+(lost.length-spare)+(lost.length-spare===1?' more addition.':' more additions.'):'Both fit the addition allowance.'));
    }
    if(spare<0)return message('That choice exceeds the review allowance by '+(-spare)+'. No changes accepted.');
    if(session.reserve&&11-active.occupied-steps.length<session.reserve)return message('Recovery would break the free slot requirement. No changes accepted.');
    if(steps.length>7||steps.length+active.occupied>11)return message('Cannot verify that recovery within the chart limits.');
    const queue=session.queue.slice();
    queue[index]={...item,before:active.studies.slice(),steps};
    marketReview={...session,queue,replaced:null,prior:null,choices:[],locked:true};
    return message((restore?'Baseline restoration included.':'Current indicators accepted.')+' Remaining here, '+list(steps)+'. '+(steps.length?'Preview separately.':'Verify to advance.'));
   }
   if(session.reserve&&11-active.occupied-missing.length<session.reserve)return message('Need '+(session.reserve+active.occupied+missing.length-11)+' more free slots to preserve the review reserve. Review paused.');
   if(q==='verify market review'){
    if(missing.length){
     for(const step of missing)rememberReviewIssue(item.sample,item.before.includes(step)?'baseline loss':step.split(' ')[1]);
     return message('Still missing, '+missing.join(', ')+'. Review paused.');
    }
    if(reviewClock?.session===session&&reviewClock.index===index){
     const c=reviewClock;
     if(c.start!==null&&now>=c.start){
      const duration=c.elapsed+now-c.start;
      if(duration>0)reviewLessons=reviewLessons.concat({ratio:duration/(1000*c.planned),duration,count:c.count}).slice(-9);
     }
     reviewClock=null;
    }
    session.queue[session.index]={...item,checkedAt:now,layout:active.layout,occupied:active.occupied,observed:active.studies.slice()};
    session.index++;session.prior=null;session.replaced=null;
    const next=session.queue[session.index];
    if(!next&&unresolved().length)return warning();
    return message(next?'Verified. Next chart, '+next.sample.base.slice(5)+'.'+reviewReminder(next)+(session.pace?' '+timingReport(assess(session.queue.slice(session.index),session.pace)):''):'All '+session.queue.length+' markets verified at their individual check times.');
   }
   if(!missing.length)return message('Already matched. Verify to advance.');
   if(missing.some(x=>item.before.includes(x)))return message('Previously visible studies disappeared. Recheck before continuing.');
   if(active.occupied+missing.length>11)return message('Final indicator list would be too long to verify.');
   const signature=active.layout;
   const recurring=q==='preview recurring gaps';
   const patterns=reviewIssues;
   const counts=new Map(reviewIssueCounts());
   const requested=recurring?missing.filter(x=>counts.get(x.split(' ')[1])>=2):missing;
   if(!requested.length)return message('No recurring study gaps on this chart. Other missing studies remain in the review.');
   const preview=verifyChartPreview(target,requested);
   if(!preview.preview)return preview;
   const extras=active.studies.filter(x=>!expected.includes(x));
   if(extras.length){
    session.queue=session.queue.slice();
    session.queue[index]={...item,before:item.before.concat(extras)};
    session.prior=null;session.replaced=null;session.offer=null;
   }
   session.preview=preview;
   return {...preview,guard:()=>{
    const live=currentChart();
    return valid()&&session.index===index&&session.preview===preview&&(!recurring||patterns===reviewIssues)&&
     live?.base===target&&live.layout===signature;
   }};
  }
  if(review||compareReview){
   const request=review||compareReview;
   if(!studyGoal)return message('Save a study goal first.');
   const live=currentChart();
   if(!live?.studies||H.busy()||voiceSetup||clarification)return message('Verify the current chart and finish active work first.');
   const seconds=Number(review?.[3]||0),reserve=Number(compareReview?.[3]||0);
   const result=planMarketReview(studyGoal,[...samples],live,!!request[1],Number(request[2]??Infinity),now,seconds,!!compareReview,reserve);
   if(compareReview){
    reviewMenu=result.frontier?{frontier:result.frontier,reserve,uniform:!!request[1],limit:Number(request[2]??Infinity),
     signature:live.layout,home:live.base,at:now,goal:studyGoal,entries:[...samples],rev:sampleRevision}:null;
    return message(result.message);
   }
   reviewMenu=null;
   marketReview=null;
   if(result.choices)marketReview={end:now+seconds*1000,uniform:!!review[1],limit:Number(review[2]??Infinity),home:live.base,at:now,goal:studyGoal,entries:[...samples].filter(([,s])=>s.at+120000>now+seconds*1000),rev:sampleRevision,choices:result.choices};
   return message(result.message);
  }
  const omit=/^leave (ema|sma|wma|hma|atr|rsi)(?: ([1-9][0-9]{0,2}))? out of recovery$/.exec(q);
  const fit=/^(compare|choose|rebalance) recovery budget (compact|1[01]|[1-9])(?: favoring (ema|sma|wma|hma|atr|rsi))?(?: keeping (ema|sma|wma|hma|atr|rsi) ([1-9][0-9]{0,2}))?$/.exec(q);
  if(fit||omit||q==='undo recovery budget'||q==='reset recovery exclusions'||q==='review recovery exclusions'||/^(continue|review|undo|cancel|diagnose|verify|reassess|repair|restore|stage|resume) interval switch$/.test(q)){
   const trip=intervalTrip;
   if(!trip||now<trip.at||now-trip.at>=120000){intervalTrip=null;return message('No recent interval switch available.');}
   if(q==='cancel interval switch'){intervalTrip=null;return message('Interval follow-up cleared. Current chart retained.');}
   const active=currentChart();
   if(!active||voiceSetup||clarification||H.busy())return message('Finish active work and verify the current chart first.');
   if(active.base!==trip.target)return message('Expected '+trip.target.slice(5)+'. Current chart, '+active.base.slice(5)+'. No action taken.');
   if(q==='undo interval switch'){
    if(!draftTarget(trip.from))return message('Cannot verify the original chart.');
    intervalTrip=null;
    return {navigate:trip.from,valid:()=>H.onChart?.()&&currentChart()?.base===trip.target&&Date.now()>=now&&Date.now()-trip.at<120000};
   }
   if(studyGoal!==trip.goal)return message('Saved goal changed. Choose the interval again.');
   if(!active.studies)return message('Verify the new indicator list first.');
   const present=sampleSpans(active),missing=trip.required.filter(x=>!present.includes(x));
   const size=sampleUnits[active.base.split(' ')[2]];
   const levels=items=>items.map(x=>{const [kind,n]=x.split(' ');return kind+' '+Number(n)/size;}).join(', ')||'none';
   const manual=trip.omitted||[],deferred=trip.deferred||[],excluded=manual.concat(deferred);
   if(q==='undo recovery budget'){
    if(!trip.previous)return message('No previous recovery limit to restore.');
    const {budget,deferred:prior}=trip.previous;
    intervalTrip={...trip,budget,deferred:prior.filter(x=>!manual.includes(x)),previous:null};
    return message('Restored '+(budget?'limit '+budget:'unlimited recovery within chart capacity')+'. Explicit exclusions retained. Request a new preview.');
   }
   if(fit){
    if(!trip.landing)return message('No verified pre-preview studies available.');
    const fixed=present.concat(missing);
    const family=x=>x.split(' ')[0],used=new Set(fixed.map(family));
    const skip=fit[1]==='rebalance'?manual:excluded;
    const optional=trip.landing.filter(x=>!fixed.includes(x)&&!skip.includes(x));
    const newTypes=new Set(optional.map(family).filter(x=>!used.has(x)));
    const pin=fit[4]?fit[4]+' '+Number(fit[5])*size:null;
    const compact=fixed.length+newTypes.size+Number(!!pin&&used.has(family(pin)));
    const limit=fit[2]==='compact'?compact:Number(fit[2]),slots=limit-fixed.length;
    if(limit>11)return message('Full variety needs '+limit+' slots. Only eleven can be verified. Choose a smaller numeric budget.');
    if(slots<0)return message('Need at least '+fixed.length+' slots to keep the current chart and goal. Nothing excluded.');
    if(pin&&!optional.includes(pin))return message('That period is not an available optional study. Preferences unchanged.');
    if(pin&&!slots)return message('Keeping '+levels([pin])+' needs at least '+(fixed.length+1)+' slots. Preferences unchanged.');
    if(fit[3]&&!optional.some(x=>family(x)===fit[3]))return message('That type has no optional recovery candidates.');
    // Each first representative adds exactly one type. Keep earlier observations on ties.
    const keep=[],left=optional.slice();
    const score=x=>4*Number(x===pin)+2*Number(!used.has(family(x)))+Number(family(x)===fit[3]);
    const bestRemaining=()=>left.reduce((a,b)=>score(b)>score(a)?b:a);
    while(keep.length<slots&&left.length){
     const pick=bestRemaining();
     keep.push(pick);used.add(family(pick));left.splice(left.indexOf(pick),1);
    }
    const sacrificed=pin&&used.size<new Set(fixed.map(family)).size+Math.min(slots,newTypes.size);
    const trade=sacrificed?' Keeping '+levels([pin])+' costs one study type.':'';
    const extra=left.length&&limit<11?bestRemaining():null;
    const gain=extra?' One more slot restores '+levels([extra])+
     (used.has(family(extra))?' without adding a new type.':' and adds a new type.'):'';
    const summary=(fit[2]==='compact'?'Smallest full variety limit, '+limit+'. ':'')+'Keep '+used.size+' study types. Optional additions, '+levels(keep)+'. Leave out, '+levels(left)+'.';
    if(fit[1]==='compare')return message(summary+trade+gain+' Ties favor earlier observations. No changes.');
    intervalTrip={...trip,budget:limit,deferred:fit[1]==='rebalance'?left:deferred.concat(left),
     previous:{budget:trip.budget,deferred}};
    return message(summary+' Recovery preferences updated. Stage separately.');
   }
   if(q==='review recovery exclusions')return message('Left out of restoration, '+levels(excluded)+'.');
   if(q==='reset recovery exclusions'){
    intervalTrip={...trip,budget:null,omitted:[],deferred:[],previous:null};
    return message('Restoration exclusions cleared. Review the missing studies again.');
   }
   if(omit){
    const candidates=(trip.landing||[]).filter(x=>!present.includes(x)&&!manual.includes(x)&&x.split(' ')[0]===omit[1]&&
     (!omit[2]||Number(x.split(' ')[1])===Number(omit[2])*size));
    if(!candidates.length)return message('No matching missing study in the recovery history.');
    if(candidates.length>1)return message('Specify one missing period, '+levels(candidates)+'. No exclusions changed.');
    if(trip.required.includes(candidates[0]))return message('That period belongs to the saved goal. Change the goal separately.');
    intervalTrip={...trip,omitted:manual.concat(candidates),deferred:deferred.filter(x=>!candidates.includes(x))};
    return message('Excluded '+levels(candidates)+' from this recovery. Request a fresh preview.');
   }
   if(q==='diagnose interval switch'){
    const retained=active.studies.filter(x=>trip.original.includes(x));
    const drift=retained.map(x=>{
     const [_,kind,n]=x.split(' ');
     return kind+' '+n+' now spans '+Number(n)*size+' instead of '+Number(n)*sampleUnits[trip.from.split(' ')[2]]+' minutes';
    });
    const conflicts=present.filter(x=>!trip.required.includes(x)&&missing.some(y=>y.split(' ')[0]===x.split(' ')[0]));
    return message('Same settings across intervals, '+(drift.join(', ')||'none')+'. Other periods of missing study types, '+levels(conflicts)+'. Still needed, '+levels(missing)+'. Existing studies will stay.');
   }
   if(q==='verify interval switch'){
    const returned=excluded.filter(x=>present.includes(x));
    const over=trip.budget?present.length-trip.budget:0;
    const lost=trip.landing?.filter(x=>!present.includes(x)&&!excluded.includes(x));
    return message((missing.length?'Still missing, '+levels(missing)+'.':'All saved periods visible.')+
     (!lost?' No pre-preview comparison available.':lost.length?' Previously visible studies lost, '+levels(lost)+'.':(excluded.length?' All non-excluded studies retained.':' All pre-preview studies retained.'))+
     (excluded.length?' Intentionally omitted, '+levels(excluded)+'.':'')+
     (returned.length?' Already back on chart, '+levels(returned)+'. No removal requested.':'')+
     (over>0?' Above the chosen limit by '+over+'.':''));

   }
   const resume=q==='resume interval switch',staged=resume||q==='stage interval switch';
   if(staged||q==='repair interval switch'||q==='restore interval switch'){
    if(!trip.landing)return message('No verified pre-preview studies available.');
    const lost=trip.landing.filter(x=>!present.includes(x)&&!trip.required.includes(x)&&!excluded.includes(x));
    const repair=staged||q==='repair interval switch';
    if(resume){
     if(!trip.stage)return message('No staged recovery to resume.');
     const dropped=trip.stage.before.filter(x=>!present.includes(x)&&!excluded.includes(x));
     if(dropped.length)return message('Paused. Previously visible studies disappeared, '+levels(dropped)+'. Review before staging again.');
     const pending=trip.stage.steps.filter(x=>!present.includes(x)&&!excluded.includes(x));
     if(pending.length)return message('Previous stage incomplete, '+levels(pending)+'. Check the chart or stage again.');
     if(trip.budget&&present.length>trip.budget)return message('Chart exceeds the chosen limit by '+(present.length-trip.budget)+'. Review before continuing.');
     if(!lost.length&&!missing.length)return message('Recovery verified. All requested studies are visible.');
    }
    const wanted=repair?missing.concat(lost):lost;
    if(trip.budget&&present.length+wanted.length>trip.budget)return message('Chart changed. Recovery exceeds the chosen limit of '+trip.budget+'. Compare again.');
    if(staged&&present.length+wanted.length>=12)return message('Cannot verify the final chart with twelve or more indicators. Exclude optional studies first.');
    const additions=staged?wanted.slice(0,7):repair?lost.concat(missing):lost;
    if(!additions.length)return message(missing.length?'Only goal periods are missing. Continue with a goal preview.':'No missing studies to restore.');
    if(additions.length>7)return message('Recovery requires '+additions.length+' additions. Seven fit. No partial recovery submitted.');
    let evidence;
    if(repair&&missing.length){
     if(sampleRevision!==trip.rev)return message('Observations changed. Reassess before repairing the goal.');
     evidence=sampleCommand(trip.copies===2?'preview redundant goal cover':'preview goal cover',trip.sources.filter(s=>[...samples.values()].includes(s)));
     if(!evidence.preview)return evidence;
    }
    const preview=verifyChartPreview(active.base,additions.map(x=>'add '+levels([x])));
    if(!preview.preview)return preview;
    const signature=active.studies.slice().sort().join('|');
    trip.landing=[...new Set([...trip.landing,...present])];
    const nextTrip={...trip,stage:staged?{before:present,steps:additions}:null};
    intervalTrip=nextTrip;
    return {...preview,guard:()=>{
     const live=currentChart(),time=Date.now();
     return H.alive()&&H.onChart?.()&&intervalTrip===nextTrip&&studyGoal===trip.goal&&time>=now&&time<trip.at+120000&&
      live?.base===trip.target&&live.studies?.slice().sort().join('|')===signature&&(!evidence||evidence.guard());
    }};
   }
   if(q==='reassess interval switch'){
    const fresh=[...samples.values()].filter(s=>s.base!==trip.target);
    const gaps=missing.filter(x=>new Set(fresh.filter(s=>sampleSpans(s).includes(x)).map(s=>s.base.split(' ')[1])).size<trip.copies);
    if(fresh.length<2||gaps.length)return message('Cannot renew support. '+(fresh.length<2?'Need two other charts.':'Unconfirmed, '+levels(gaps)+'.'));
    intervalTrip={...trip,sources:fresh,rev:sampleRevision};
    return message('Rechecked '+fresh.length+' sources with the original confirmation requirement. Missing, '+levels(missing)+'. Request a new preview.');
   }
   if(sampleRevision!==trip.rev)return message('Goal or observations changed. Reassess the interval before previewing.');
   const sources=trip.sources.filter(s=>[...samples.values()].includes(s));
   if(q==='review interval switch'){
    const unsupported=missing.filter(x=>new Set(sources.filter(s=>sampleSpans(s).includes(x)).map(s=>s.base.split(' ')[1])).size<trip.copies);
    return message('On '+trip.target.slice(5)+'. Already present, '+(trip.required.length-missing.length)+'. Missing, '+missing.length+'. '+(sources.length<2?'Need two fresh sources.':unsupported.length?'Insufficient support for '+unsupported.join(', ')+' minutes.':trip.copies+' market confirmations met per missing period.')+' Original chart, '+trip.from.slice(5)+'.');
   }
   if(trip.budget&&present.length+missing.length>trip.budget)return message('Goal exceeds the chosen limit of '+trip.budget+'. Compare again.');
   const result=sampleCommand(trip.copies===2?'preview redundant goal cover':'preview goal cover',sources);
   if(!result.preview)return result;
   trip.landing=[...new Set([...(trip.landing||[]),...present])];
   return {...result,guard:()=>intervalTrip===trip&&Date.now()<trip.at+120000&&result.guard()};
  }
  const routePick=/^choose refresh route ([1-9])$/.exec(q);
  const reroute=/^replan refresh route(?: without sample ([1-4]))?$/.exec(q);
  const paceRoute=/^check refresh pace at ([1-9]\d?) seconds? per visit$/.exec(q);
  const timing=q==='check remaining timing';
  const retry=q==='reoptimize remaining visits';
  const optimizeRoute=/^optimize refresh visits (?:at ([1-9]\d?) seconds? plus|with) ([0-9]|[1-9]\d) seconds? per market change(?: keeping ([1-9]\d?) seconds? spare)?$/.exec(q);
  const timedPick=/^(read|choose) timed route ([1-9]\d?)$/.exec(q);
  const finishRoute=q==='explain route support'||q==='verify refresh route'||q==='preview route additions';
  if(timing||retry||optimizeRoute||timedPick||paceRoute||reroute||finishRoute||routePick||['review refresh route','open next sample','refresh route sample','return to destination chart','cancel refresh route'].includes(q)){
   if(q==='cancel refresh route'){refreshRoute=null;return message('Refresh route cleared.');}
   const route=refreshRoute;
   if(!route||route.goal!==studyGoal||now<route.at||now>=route.end){refreshRoute=null;return message('Route unavailable. Plan goal coverage again.');}
   const active=currentChart();
   if(!active||H.busy()||voiceSetup||clarification)return message('Use a ready chart and finish any open draft first.');
   const forecast=()=>{
    if(!route.pace||!route.queue)return null;
    const {visit,change}=route.pace;
    let market=active.base.split(' ')[1],seconds=0,limit=Infinity,step;
    for(const x of [...route.queue,{market:route.base.split(' ')[1],expires:route.end}]){
     seconds+=visit+(market===x.market?0:change);
     market=x.market;
     const latest=x.expires-seconds*1000;
     if(latest<limit){limit=latest;step=x.id?'sample '+x.id:'return';}
    }
    return {limit:limit-route.pace.reserve*1000,step,seconds};
   };
   const report=f=>f.limit<=now?'Timing no longer fits at '+f.step+'. Save more than '+(now-f.limit)/1000+' seconds.':
    'Return in '+f.seconds+' seconds. Start in under '+(f.limit-now)/1000+' seconds. Limiting step, '+f.step+'.';
   const move=(base,limit=Infinity)=>{
    if(!draftTarget(base))return message('Cannot verify the requested chart.');
    if(active.base===base)return message('Already on '+base.slice(5)+'.');
    const rev=sampleRevision;
    return {navigate:base,valid:()=>refreshRoute===route&&route.goal===studyGoal&&sampleRevision===rev&&
     H.onChart?.()&&currentChart()?.base===active.base&&Date.now()>=now&&Date.now()<route.end&&Date.now()<limit&&
     (base===route.base||Date.now()<route.queue?.[0]?.expires)};
   };
   if(q==='return to destination chart')return move(route.base);
   const liveEvidence=()=>[...samples].filter(([,x])=>x.base!==route.base).map(([id,x])=>({id,expires:x.at+120000,market:x.base.split(' ')[1],periods:sampleSpans(x)}));
   const remainingPlans=()=>planSampleVisits(liveEvidence().filter(x=>x.id!==route.excluded),route.end,route.need,route.copies);
   if(reroute||finishRoute){
    const evidence=liveEvidence();
    const excluded=reroute?Number(reroute[1])||null:route.excluded;
    if(reroute&&excluded&&!evidence.some(x=>x.id===excluded))return message('Choose a current source to leave out.');
    const {plans,best,missing}=planSampleVisits(evidence.filter(x=>x.id!==excluded),route.end,route.need,route.copies);
    if(!plans.length)return message('Cannot sustain the original coverage. '+(missing.length?'Insufficient support, '+missing.map(x=>x+' minutes').join(', ')+'.':'Need two other charts.')+' Destination retained.');
    if(reroute){
     refreshRoute={...route,timed:null,pace:null,plans,excluded,queue:best?null:[],started:false,rev:sampleRevision};
     return message('Original deadline in '+Math.ceil((route.end-now)/1000)+' seconds. '+(best?'Remaining routes, '+plans.map(plan=>plan.map(x=>'sample '+x.id).join(' then ')).join(' or ')+'.':'No further visits needed.'));
    }
    if(route.rev!==sampleRevision)return message('Source evidence changed. Replan before verifying.');
    if(best)return message('Coverage still needs '+best+' refreshes before the deadline.');
    if(active.base!==route.base||!active.studies)return message('Verify the destination on '+route.base.slice(5)+' first.');
    if(active.studies.slice().sort().join('|')!==route.signature)return message('Destination studies changed. Recalculate the goal on this chart.');
    const durable=evidence.filter(x=>x.id!==excluded&&x.expires>route.end);
    if(q==='explain route support')return message(route.need.map(x=>x+' minutes backed through deadline by '+
     durable.filter(e=>e.periods.includes(x)).map(e=>'sample '+e.id+' '+e.market).join(', ')).join('. ')+'.');
    if(q==='verify refresh route')return message('Coverage verified through the original deadline. '+route.need.length+' missing periods. '+route.copies+' market confirmations required per period.');
    const preview=sampleCommand(route.copies===2?'preview redundant goal cover':'preview goal cover',durable.map(e=>samples.get(e.id)));
    if(!preview.preview)return preview;
    const check=preview.guard;
    return {...preview,guard:()=>refreshRoute===route&&Date.now()<route.end&&check()};
   }
   if(route.rev!==sampleRevision)return message('Sample set changed. Return to the destination and replan.');
   if((retry||timing)&&!route.pace)return message('Select a timed sequence first.');
   if(timing)return message(report(forecast()));
   if(retry&&!route.queue.length)return message(report(forecast()));
   if(retry||optimizeRoute||timedPick){
    if(retry||optimizeRoute){
     delete route.timed;
     const {visit:fixed,change,reserve}=retry?route.pace:{visit:Number(optimizeRoute[1]),change:Number(optimizeRoute[2]),reserve:Number(optimizeRoute[3]||0)};
     const buffer=reserve*1000;
     const {plans:paths,missing}=remainingPlans();
     if(!paths.length)return message('No timing change can restore coverage. '+(missing.length?'Lost market support for '+missing.join(', ')+' minutes.':'Need two source charts.')+' Collect fresh samples and replan.');
     if(!paths.some(path=>path.length))return message('No more visits needed. Return to the destination to verify.');
     function solve(visit){
      const candidates=[];
      function walk(left,market,path,elapsed,margin,changes,legs){
       if(!left.length){
        const swap=Number(market!==route.base.split(' ')[1]),total=elapsed+visit+change*swap;
        const spare=Math.min(margin,route.end-now-total*1000);
        if(spare>buffer)candidates.push({path,total,spare,changes:changes+swap,legs});
        return;
       }
       for(const target of left){
        const swap=Number(target.market!==market),arrival=elapsed+visit+change*swap;
        const slack=target.expires-now-arrival*1000;
        if(slack<=buffer||!samples.has(target.id))continue;
        walk(left.filter(x=>x!==target),target.market,path.concat(target),arrival,Math.min(slack,margin),changes+swap,legs.concat(arrival));
       }
      }
      for(const path of paths)if(path.length)walk(path,active.base.split(' ')[1],[],0,Infinity,0,[]);
      return candidates;
     }
     let visit=fixed,candidates=fixed?solve(fixed):[];
     if(!candidates.length){
      let lo=0,hi=fixed||Math.ceil((route.end-now)/1000);
      while(hi-lo>1){
       const mid=Math.floor((hi+lo)/2);
       if(solve(mid).length)lo=mid;else hi=mid;
      }
      if(!lo||fixed)return message('No remaining visit sequence fits these times. Current route unchanged. '+(lo?'At most '+lo+' seconds per visit would fit.':'Even one second per visit cannot fit. Check the deadlines and market change cost.'));
      visit=lo;candidates=solve(visit);
     }
     candidates.sort((a,b)=>b.spare-a.spare||a.total-b.total||a.changes-b.changes);
     const best=candidates[0],choices=candidates.filter(x=>x.spare===best.spare&&x.total===best.total&&x.changes===best.changes);
     const replaces=route.started&&route.queue.some(x=>!best.path.some(y=>y.id===x.id));
     const alternative=replaces?' Option 1 uses '+best.path.map(x=>'sample '+x.id).join(' then ')+' instead. Current selection retained.':'';
     route.timed={visit,change,reserve,choices,at:now,base:active.base};
     return message((fixed?'':'Maximum whole seconds per visit, '+visit+'. ')+choices.length+' optimal '+(choices.length===1?'sequence':'sequences')+'. Minimum margin '+best.spare/1000+' seconds. Return in '+best.total+' seconds including '+best.changes+' market changes. No visits started.'+alternative);
    }
    const menu=route.timed,choice=menu?.choices[Number(timedPick[2])-1];
    if(!choice||menu.base!==active.base||now<menu.at)return message('Optimize visits again from the current chart.');
    const remaining=choice.spare-(now-menu.at);
    if(remaining<=menu.reserve*1000)return message('The timing margin elapsed. Recalculate before selecting.');
    if(timedPick[1]==='read')return message(choice.path.map((x,i)=>'Sample '+x.id+' in '+choice.legs[i]+' seconds').join('. ')+'. Return in '+choice.total+' seconds. Remaining margin '+remaining/1000+' seconds.');
    route.pace={visit:menu.visit,change:menu.change,reserve:menu.reserve};route.queue=choice.path.slice();delete route.timed;
    return message('Timed sequence selected. First, '+samples.get(route.queue[0].id).base.slice(5)+'. No navigation requested.');
   }
   if(paceRoute){
    const step=Number(paceRoute[1])*1000;
    const paths=route.started?[route.queue]:route.plans;
    const assessed=paths.map((path,i)=>{
     const deadlines=path.map((x,j)=>({name:'sample '+x.id,left:x.expires-now-(j+1)*step}));
     deadlines.push({name:'return',left:route.end-now-(path.length+1)*step});
     const bottleneck=deadlines.sort((a,b)=>a.left-b.left)[0];
     return {id:i+1,...bottleneck};
    });
    const best=Math.max(...assessed.map(x=>x.left));
    const choices=assessed.filter(x=>x.left===best);
    if(best<=0)return message('No route fits this pace. Tightest deadline on the best path, '+choices[0].name+'. Need more than '+(-best/1000)+' seconds saved.');
    return message((route.started?'Remaining visits fit':'Most margin on routes '+choices.map(x=>x.id).join(', '))+
     '. Minimum spare time '+best/1000+' seconds including return. Limiting step, '+choices[0].name+'.');
   }
   if(routePick){
    const path=route.plans[Number(routePick[1])-1];
    if(!path||route.started)return message('Select a listed route before beginning refreshes.');
    delete route.pace;route.queue=path.slice();delete route.timed;
   }
   if(!route.queue)return message('Choose a numbered refresh route first.');
   const first=route.queue[0];
   if(!first)return message('Refreshes complete. Return to '+route.base.slice(5)+' to verify coverage.');
   const original=samples.get(first.id);
   if(!original||now>=first.expires)return message('Next sample expired. Return to the destination and replan.');
   if(q==='open next sample'){
    const budget=forecast();
    if(budget&&budget.limit<=now&&active.base!==original.base)return message(report(budget)+' Recalculate visits before navigating.');
    return move(original.base,budget?.limit);
   }
   if(q==='refresh route sample'){
    if(active.base!==original.base||!active.studies)return message('Verify the indicators on '+original.base.slice(5)+' first.');
    const result=sampleCommand('refresh chart sample '+first.id);
    const updated=samples.get(first.id);
    if(!updated||updated===original)return result;
    route.started=true;delete route.timed;
    if(updated.studies.slice().sort().join('|')!==original.studies.slice().sort().join('|'))
     return message('Observation changed. Route paused. Return to the destination and recalculate coverage.');
    route.rev=sampleRevision;route.queue.shift();
    const budget=forecast();
    let hint='';
    if(budget&&route.queue.length===1){
     const next=route.queue[0],alternatives=remainingPlans().plans.filter(path=>path.length===1&&path[0].id!==next.id);
     const swap=alternatives.map(([x])=>x).filter(x=>x.market===next.market&&x.expires>next.expires).sort((a,b)=>b.expires-a.expires)[0];
     if(swap&&budget.step!=='return'){
      const extra=Math.min(swap.expires-next.expires,route.end-(budget.seconds+route.pace.reserve)*1000-budget.limit);
      if(extra>0&&budget.limit+extra>now)hint=' Sample '+swap.id+' offers '+extra/1000+' more seconds of margin at the same travel cost. Reoptimize to compare.';
     }
    }
    return message('Updated sample '+first.id+'. '+route.queue.length+' remaining. No chart changes.'+(budget?' '+report(budget):'')+hint);
   }
   return message('Next, sample '+first.id+', '+original.base.slice(5)+'. '+Math.ceil((first.expires-now)/1000)+' seconds left. Destination '+route.base.slice(5)+'.');
  }
  if(q==='sample current chart'){
   const active=currentChart();
   if(H.busy()||!active?.studies||!draftTarget(active.base))return message('Verify the focused chart and its full indicator list first.');
   for(const [id,x] of samples)if(x.base===active.base)return message('Already stored as sample '+id+'. No duplicate vote.');
   const id=[1,2,3,4].find(k=>!samples.has(k));
   if(!id)return message('Four samples stored. Forget one before adding another.');
   sampleRevision++;samples.set(id,{...active,at:now});
   return message('Sample '+id+', '+active.base.slice(5)+', '+active.occupied+' indicators.'+(active.occupied>active.studies.length?' '+active.studies.length+' distinct settings, '+(11-active.occupied)+' free slots.':'')+' Valid for two minutes in this call.');
  }
  const revision=/^(inspect|refresh|undo refresh of) chart sample ([1-4])$/.exec(q);
  if(revision){
   const id=Number(revision[2]),old=samples.get(id);
   if(!old)return message('Sample unavailable or expired.');
   if(revision[1]==='undo refresh of'){
    const previous=old.previous;
    if(!previous||now<previous.at||now-previous.at>=120000)return message('No unexpired earlier observation.');
    sampleRevision++;samples.set(id,{...previous});
    return message('Earlier observation restored with its original expiry. Chart unchanged.');
   }
   const active=currentChart();
   if(H.busy()||!active?.studies||active.base!==old.base)return message('Return to '+old.base.slice(5)+' and verify all indicators first.');
   const changes=(a,b)=>a.filter(x=>!b.includes(x));
   const list=items=>items.map(x=>x.slice(4)).join(', ')||'none';
   const copies=chart=>{
    const counts=new Map();
    for(const label of chart.layout.split('|'))if(label)counts.set(label,(counts.get(label)||0)+1);
    return counts;
   };
   const prior=copies(old),current=copies(active),changed=[];
   for(const label of new Set([...prior.keys(),...current.keys()])){
    const a=prior.get(label)||0,b=current.get(label)||0;
    if(a!==b&&Math.max(a,b)>1)changed.push(label+' from '+a+' to '+b);
   }
   const delta='Added '+list(changes(active.studies,old.studies))+'. Removed '+list(changes(old.studies,active.studies))+'.'+
    (changed.length?' Copies changed, '+changed.join(', ')+'.':'');
   if(revision[1]==='inspect'){
    const peers=[...samples.values()].filter(x=>x!==old).map(sampleSpans);
    if(!peers.length)return message(delta);
    const majority=x=>{
     const group=[...peers,sampleSpans(x)];
     return [...new Set(group.flat())].filter(s=>group.filter(g=>g.includes(s)).length*2>group.length);
    };
    const before=majority(old),after=majority(active);
    const labels=items=>items.map(x=>x+' minutes').join(', ')||'none';
    return message(delta+' Would gain majority, '+labels(changes(after,before))+'. Would lose majority, '+labels(changes(before,after))+'.');
   }
   sampleRevision++;
   samples.set(id,{...active,at:now,previous:{base:old.base,studies:old.studies,occupied:old.occupied,layout:old.layout,at:old.at}});
   return message('Updated sample '+id+'. '+delta);
  }
  const entry=/^(read|forget) chart sample ([1-4])$/.exec(q);
  if(entry){
   const id=Number(entry[2]),sample=samples.get(id);
   if(!sample)return message('Sample unavailable or expired.');
   if(entry[1]==='forget'){sampleRevision++;samples.delete(id);return message('Sample '+id+' cleared.');}
   return message(sample.base.slice(5)+', '+(sample.studies.map(x=>x.slice(4)).join(', ')||'no studies')+'. '+Math.ceil((sample.at+120000-now)/1000)+' seconds left.');
  }
  const pair=/^compare chart samples ([1-4]) and ([1-4])$/.exec(q);
  const explain=/^explain sample support for (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,2})$/.exec(q);
  const goalQuery=/^(check|preview) (confirmed goal|goal and majority|goal first) additions$/.exec(q);
  const horizon=/^plan (redundant )?goal cover for ([1-9]\d?|1[01]\d) seconds?$/.exec(q);
  if(horizon)refreshRoute=null;
  const cover=horizon?['','plan',horizon[1]]:/^(find|preview|forecast) (?:a )?(redundant )?goal cover(?: without sample ([1-4]))?$/.exec(q);
  const intervalChoice=/^(find|open) best (redundant )?goal interval$/.exec(q);
  const goalReview=!!intervalChoice||!!cover||q==='compare study goal with samples'||q==='find closest goal samples';
  const transfer=goalQuery||goalReview?['',goalQuery?.[1]||cover?.[1]||'audit','majority']:explain||q==='check sample sensitivity'?['','audit','majority']:/^(check|preview) (shared|majority|market majority|stable) sample additions$/.exec(q);
  const destination=transfer&&currentChart();
  if(transfer&&!destination?.studies)return message('Verify the focused chart and indicator list first.');
  const group=pair?pair.slice(1).map(n=>samples.get(Number(n))):routeSources||[...samples.values()].filter(x=>intervalChoice||!transfer||x.base!==destination.base);
  if(transfer&&group.length<2)return message('Sample at least two other charts. The destination cannot vote for itself.');
  if(group.length<2||group.includes(undefined)||new Set(group).size!==group.length)return message('Choose at least two distinct unexpired samples.');
  const spans=group.map(sampleSpans),all=[...new Set(spans.flat())];
  const support=x=>spans.filter(s=>s.includes(x)).length;
  const list=items=>items.map(x=>x+' minutes').join(', ')||'none';
  if(pair)return message('Shared spans, '+list(all.filter(x=>support(x)===2))+'. First only, '+list(spans[0].filter(x=>!spans[1].includes(x)))+'. Second only, '+list(spans[1].filter(x=>!spans[0].includes(x)))+'.');
  if(q==='find shared chart studies')return message('In all '+group.length+' samples, '+list(all.filter(x=>support(x)===group.length))+'.');
  if(q==='find majority chart studies'){
   const winners=all.filter(x=>support(x)*2>group.length).sort((a,b)=>support(b)-support(a));
   return message('Strict majority, '+(winners.map(x=>x+' minutes in '+support(x)+' of '+group.length).join(', ')||'none')+'.');
  }
  if(transfer){
   const unit=sampleUnits[destination.base.split(' ')[2]],present=sampleSpans(destination);
   const markets=[...new Set(group.map(x=>x.base.split(' ')[1]))];
   const votes=x=>markets.filter(m=>group.every((chart,i)=>chart.base.split(' ')[1]!==m||spans[i].includes(x))).length;
   const stable=x=>group.length>=3&&(support(x)-1)*2>group.length-1;
   const label=i=>group[i].base.slice(5);
   if(explain){
    const target=explain[1]+' '+Number(explain[2])*unit;
    const yes=[],different=[],absent=[];
    for(const [i,studies] of spans.entries()){
     if(studies.includes(target))yes.push(label(i));
     else if(studies.some(x=>x.startsWith(explain[1]+' ')))different.push(label(i));
     else absent.push(label(i));
    }
    return message('Matching, '+(yes.join(', ')||'none')+'. Other periods, '+(different.join(', ')||'none')+'. Family absent, '+(absent.join(', ')||'none')+
     '. Consistent markets, '+votes(target)+' of '+markets.length+'.');
   }
   if(q==='check sample sensitivity'){
    if(group.length<3)return message('One removal would leave fewer than two sources.');
    const fragile=all.filter(x=>support(x)*2>group.length&&!stable(x));
    const tied=all.filter(x=>support(x)*2===group.length);
    return message('Majority lost if one supporter leaves, '+list(fragile)+'. Majority gained if one nonsupporter leaves, '+list(tied)+'.');
   }
   const perMarket=transfer[2]==='market majority';
   if(perMarket&&markets.length<2)return message('Use at least two different source markets.');
   if(transfer[2]==='stable'&&group.length<3)return message('Use at least three source charts to test one removal.');
   let selected=all.filter(x=>transfer[2]==='shared'?support(x)===group.length:perMarket?votes(x)*2>markets.length:
    transfer[2]==='stable'?stable(x):support(x)*2>group.length);
   const valid=(x,u)=>Number(x.split(' ')[1])%u===0&&Number(x.split(' ')[1])/u<=999;
   const sourceGoal=goalQuery||goalReview?studyGoal:null;
   if(goalQuery||goalReview){
    if(!sourceGoal)return message('Save a study goal first.');
    const required=sampleSpans({base:'show goal '+sourceGoal.frame,studies:sourceGoal.steps});
    if(intervalChoice){
     const market=destination.base.split(' ')[1],copies=intervalChoice[2]?2:1;
     const choices=[];
     for(const [frame,size] of Object.entries(sampleUnits)){
      if(!required.every(x=>valid(x,size)))continue;
      const base='show '+market+' '+frame;
      const other=[...samples.values()].filter(s=>s.base!==base);
      const need=base===destination.base?required.filter(x=>!present.includes(x)):required;
      if(other.length<2||need.some(x=>new Set(other.filter(s=>sampleSpans(s).includes(x)).map(s=>s.base.split(' ')[1])).size<copies))continue;
      choices.push({base,size,other,ratio:Math.max(size/unit,unit/size)});
     }
     choices.sort((a,b)=>a.ratio-b.ratio);
     if(!choices.length)return message('No exact interval has enough independent support. Sample more charts before switching.');
     const best=choices[0];
     const levels=required.map(x=>{const [type,n]=x.split(' ');return type+' '+Number(n)/best.size;}).join(', ');
     if(best.base===destination.base)return message('Current interval already fits. Goal periods, '+levels+'.');
     if(intervalChoice[1]==='find')return message('Nearest supported interval, '+best.base.slice(5)+'. Goal periods, '+levels+'. Verify the chart after switching.');
     if(voiceSetup||clarification||H.busy()||!draftTarget(best.base))return message('Finish active work and verify the target first.');
     const rev=sampleRevision;
     intervalTrip={original:destination.studies.slice(),from:destination.base,target:best.base,goal:sourceGoal,required,copies,rev,at:now,sources:best.other};
     return {navigate:best.base,valid:()=>H.onChart?.()&&currentChart()?.base===destination.base&&studyGoal===sourceGoal&&sampleRevision===rev&&
      Date.now()>=now&&best.other.every(s=>Date.now()<s.at+120000)};
    }
    const confirmed=required.filter(x=>selected.includes(x));
    const outside=selected.filter(x=>!required.includes(x));
    if(q==='compare study goal with samples')return message('Majority confirms, '+list(confirmed)+'. Goal without majority, '+list(required.filter(x=>!selected.includes(x)))+'. Majority outside goal, '+list(outside)+'.');
    if(q==='find closest goal samples'){
     const ranked=spans.map((s,i)=>({name:label(i),hits:s.filter(x=>required.includes(x)).length,extras:s.filter(x=>!required.includes(x)).length}));
     ranked.sort((a,b)=>b.hits-a.hits||a.extras-b.extras);
     const best=ranked[0];
     if(!best.hits)return message('No source chart matches a saved duration.');
     const names=ranked.filter(x=>x.hits===best.hits&&x.extras===best.extras).map(x=>x.name);
     return message('Closest, '+names.join(', ')+'. Matched '+best.hits+' of '+required.length+'. Extra periods, '+best.extras+'.');
    }
    if(cover){
     const need=required.filter(x=>!present.includes(x));
     if(!need.length)return message('All saved durations already visible.');
     const ids=new Map([...samples].map(([id,s])=>[s,id]));
     const sources=group.filter(s=>ids.get(s)!==Number(cover[3]));
     if(cover[3]&&sources.length===group.length)return message('Choose an available source sample to exclude.');
     const copies=cover[2]?2:1;
     const evidence=sources.map(s=>({id:ids.get(s),expires:s.at+120000,market:s.base.split(' ')[1],periods:sampleSpans(s)}));
     const count=(subset,x)=>new Set(subset.filter(e=>e.periods.includes(x)).map(e=>e.market)).size;
     const missing=need.filter(x=>!count(evidence,x)),single=need.filter(x=>count(evidence,x)===1);
     if(missing.length||copies===2&&single.length)return message('No complete cover. Missing from all sources, '+list(missing)+'. Only one market, '+list(single)+'. Nothing submitted.');
     if(cover[1]==='forecast'){
      const timeline=[...new Set(evidence.map(x=>x.expires))].sort((a,b)=>a-b);
      const loss=timeline.find(t=>{
       const left=evidence.filter(x=>x.expires>t);
       return left.length<2||need.some(x=>count(left,x)<copies);
      });
      const left=evidence.filter(x=>x.expires>loss);
      const lost=need.filter(x=>count(left,x)<copies);
      const seconds=t=>Math.ceil((t-now)/1000);
      return message('First expiry in '+seconds(timeline[0])+' seconds. Coverage fails in '+seconds(loss)+' seconds. '+
       'Lost durations, '+list(lost)+'. '+(left.length<2?'Fewer than two source charts remain.':'')+
       ' Assuming unchanged indicators.');
     }
     if(horizon){
      const impossible=need.filter(x=>!valid(x,unit));
      if(impossible.length)return message('Refreshes cannot fix the interval for '+list(impossible)+'. Find the best supported goal interval first. No route created.');
      const end=now+Number(horizon[2])*1000;
      const {plans,best,due}=planSampleVisits(evidence,end,need,copies);
      if(!plans.length)return message('The available sources cannot sustain this coverage.');
      if(!best)return message('No refresh needed for '+horizon[2]+' seconds if indicators stay unchanged.');
      refreshRoute={plans,at:now,end,base:destination.base,goal:sourceGoal,rev:sampleRevision,need,copies,signature:destination.studies.slice().sort().join("|")};
      const necessary=due.filter(x=>plans.every(plan=>plan.includes(x)));
      const show=x=>'sample '+x.id+' before '+Math.ceil((x.expires-now)/1000)+' seconds';
      return message('Minimum refresh count '+best+'. '+plans.map(plan=>plan.map(show).join(' then ')).join(' or ')+
       '. Required in all, '+(necessary.map(x=>x.id).join(', ')||'none')+'. Assumes unchanged periods. No sample refreshed.');
     }
     let min=Infinity,options=[];
     for(let mask=1;mask<1<<evidence.length;mask++){
      const subset=evidence.filter((_,i)=>mask&(1<<i));
      if(subset.length>min||need.some(x=>count(subset,x)<copies))continue;
      if(subset.length<min){min=subset.length;options=[];}
      options.push(subset);
     }
     if(cover[1]==='find'){
      const necessary=evidence.filter(e=>options.every(set=>set.includes(e)));
      const names=set=>set.map(e=>e.id).join(' and ');
      return message('Minimum source count '+min+'. Sample choices, '+options.map(names).join(' or ')+'. Required in all, '+(names(necessary)||'none')+'. Missing goal durations, '+list(need)+'.');
     }
     selected=required;
    }else if(goalQuery[2]==='confirmed goal')selected=confirmed;
    else if(goalQuery[2]==='goal first')selected=required.concat(outside.filter(x=>!required.some(y=>y.split(' ')[0]===x.split(' ')[0])));
    else selected=required.concat(outside);
   }
   if(!selected.length)return message('No qualifying durations across the other samples.');
   const gaps=selected.filter(x=>!present.includes(x));
   if(!gaps.length)return message('All qualifying durations already visible.');
   const blocked=gaps.filter(x=>!valid(x,unit));
   if(blocked.length){
    const frames=Object.keys(sampleUnits).filter(tf=>selected.every(x=>valid(x,sampleUnits[tf])));
    return message('Cannot convert '+list(blocked)+'. Compatible intervals, '+(frames.join(', ')||'none')+'. No partial preview.');
   }
   const steps=gaps.map(x=>{
    const [type,n]=x.split(' ');
    return 'add '+type+' '+Number(n)/unit;
   });
   if(steps.length>7)return message('Need '+steps.length+' additions. Seven fit in one preview. Nothing submitted.');
   if(transfer[1]==='check'){
    const first=Math.min(...group.map(x=>x.at))+120000;
    const expiring=group.filter(x=>x.at+120000===first).map(x=>x.base.slice(5));
    return message('From '+(perMarket?markets.length+' markets':group.length+' other charts')+', '+steps.map((s,i)=>s.slice(4)+' backed by '+(perMarket?votes:support)(gaps[i])).join(', ')+
     '. First expiry in '+Math.ceil((first-now)/1000)+' seconds, '+expiring.join(', ')+'.');
   }
   if(voiceSetup||clarification||H.busy())return message('Finish the active request before previewing sample additions.');
   const revisionAtPreview=sampleRevision;
   const guard=()=>{
    if(sampleRevision!==revisionAtPreview||sourceGoal&&studyGoal!==sourceGoal)return false;
    const time=Date.now(),live=currentChart();
    const sources=[...samples.values()].filter(x=>x.base!==destination.base&&(!routeSources||routeSources.includes(x)));
    return live?.base===destination.base&&live.studies?.slice().sort().join('|')===destination.studies.slice().sort().join('|')&&
     sources.length===group.length&&group.every(x=>sources.includes(x)&&time>=x.at&&time-x.at<120000);
   };
   if(!guard())return message('Chart evidence changed. No preview submitted.');
   return {...verifyChartPreview(destination.base,steps),guard};
  }
  if(q==='check sample gaps'){
   const current=currentChart();
   if(!current?.studies)return message('Verify the focused indicator list first.');
   const unit=sampleUnits[current.base.split(' ')[2]],present=sampleSpans(current);
   const shared=all.filter(x=>support(x)===group.length&&!present.includes(x));
   const missing=[],blocked=[];
   for(const x of shared){
    const [type,duration]=x.split(' '),bars=Number(duration)/unit;
    if(Number.isInteger(bars)&&bars<=999)missing.push(type+' '+bars);else blocked.push(x);
   }
   return message(current.base.slice(5)+'. Missing shared periods, '+(missing.join(', ')||'none')+'. Cannot represent exactly, '+list(blocked)+'.');
  }
  return message('Check the sample number or comparison request.');
 }
 let pendingStudy=null,pendingEdit=null,pendingGoal=null;
 function spokenInterval(text){
  const raw=text.replace(/^(?:on |the )+/,'').replace(/ chart$/,'').replace(/-/g,' ');
  if(Object.hasOwn(sampleUnits,raw))return raw;
  const code=/^(m|em|h|aitch) ?(one|five|fifteen|thirty|four|1|4|5|15|30)$/.exec(raw);
  if(code){
   const key=(Number(code[2])||wholeWords(code[2]))+(/m$/.test(code[1])?'m':'h');
   return Object.hasOwn(sampleUnits,key)?key:null;
  }
  const m=/^(one|five|fifteen|thirty|four|1|4|5|15|30) (minutes?|hours?)$/.exec(raw);
  if(!m)return null;
  const frame=(Number(m[1])||wholeWords(m[1]))+m[2][0];
  return Object.hasOwn(sampleUnits,frame)?frame:null;
 }
 function intervalPair(text){
  const pair=text?.split(' or ');
  if(pair?.length!==2)return null;
  const unit=/ (minutes?|hours?)$/.exec(pair[1])?.[0];
  const first=spokenInterval(pair[0])||(unit&&spokenInterval(pair[0]+unit));
  const second=spokenInterval(pair[1]);
  return first&&second&&first!==second?[first,second]:null;
 }
 function intervalAnswer(pair,q){
  const pick=/^(?:use )?(?:the )?(first|second|faster|slower)(?: one)?$/.exec(q)?.[1];
  if(pick==='first'||pick==='second')return pair[pick==='first'?0:1];
  if(pick)return pair[(sampleUnits[pair[0]]<sampleUnits[pair[1]])===(pick==='faster')?0:1];
  const frame=spokenInterval(q.replace(/^use /,''));
  return pair.includes(frame)?frame:null;
 }
 function clarifyInterval(offer,answer){
  const prior=offer.partialFrame;
  delete offer.partialFrame;
  const number=/^(one|four|five|fifteen|thirty|1|4|5|15|30)$/.exec(answer)?.[1];
  const unit=/^(minute|hour)s?$/.exec(answer)?.[1];
  const combined=number&&prior?.unit?number+' '+prior.unit:unit&&prior?.number?prior.number+' '+unit:null;
  if(combined&&spokenInterval(combined))return combined;
  if(combined){
   offer.partialFrame={prompt:'That combination isn’t available. Please say the full interval.'};
  }else if(number||unit){
   const prompt=number?'I heard '+number+'. Which chart interval, minutes or hours?':'How many '+unit+'s for '+offer.market+'?';
   offer.partialFrame={number,unit,prompt};
  }else if(/^(?:fifty(?: minutes?)?|50(?:m| minutes?)?|m ?50)$/.test(answer)){
   offer.partialFrame={prompt:'I heard fifty. Did you mean fifteen minutes? Please say the full interval.'};
  }else if(/^(?:(?:m|h) ?\d{1,3}|\d{1,3}[mh]|(?:[a-z]{1,12}|\d{1,3}) (?:minutes?|hours?))$/.test(answer)&&!spokenInterval(answer)){
   offer.partialFrame={prompt:'I couldn’t match that interval. Try 1, 5, 15 or 30 minutes, or 1 or 4 hours.'};
  }
  return answer;
 }
 // A false start may replace one period, never an instruction or a list.
 function repairedPeriod(text,name){
  const pair=/^(.{1,60}?),? (?:(?:no|sorry|actually),? ){0,2}i (?:mean|meant),? (.{1,60})$/.exec(text)||
   /^(.{1,60}?),? (?:sorry|actually),? (.{1,60})$/.exec(text);
  if(!pair)return null;
  const values=pair.slice(1).map(fragment=>draftPeriod(fragment,name));
  if(values.some(v=>!v||v.name!==name||Number(v.topic.split(' ')[1])>500))return null;
  return values[1].topic.split(' ')[1];
 }
 // Validate every named answer against the same unfinished setup. On a
 // timeout, exclude the withdrawn last number before composing the reply.
 function namedRepairs(text,draft,abandoned=false){
  if(text.length>280||!draft||draft.slots.length<2||draft.defining||draft.periodFit||
     draft.alternatives||draft.comparison||draft.goalChoice)return null;
  const entries=text.split(/(?:, (?:and )?| and )(?=(?:[eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) )/);
  if(entries.length<2||entries.length>draft.slots.length)return null;
  const answers=new Map();
  for(const [i,entry] of entries.entries()){
   const named=/^([eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) (.+)$/.exec(entry);
   if(!named)return null;
   const name=named[1].replace(/ /g,'').toUpperCase();
   if(answers.has(name)||draft.slots.filter(slot=>slot.name===name).length!==1)return null;
   const raw=named[2];
   if(abandoned&&i===entries.length-1){
    const start=/^(.{1,60}?),? (?:(?:no|sorry|actually),? ){0,2}i (?:mean|meant)$/.exec(raw);
    if(!start||draftPeriod(start[1],name)?.name!==name)return null;
    break;
   }
   const value=draftPeriod(repairedPeriod(raw,name)||raw,name);
   if(value?.name!==name||Number(value.topic.split(' ')[1])>500)return null;
   answers.set(name,value.topic.toLowerCase());
  }
  return [...answers.values()].join(', ');
 }
 function splitSpokenList(value){
  // Keep the conjunction in numbers like "one hundred and ten".
  const items=[];
  let start=0;
  for(const match of value.matchAll(/, (?:and )?| and /g)){
   if(match[0]===' and ' && value.slice(Math.max(0,match.index-7),match.index)==='hundred')continue;
   items.push(value.slice(start,match.index));
   start=match.index+match[0].length;
  }
  items.push(value.slice(start));
  return items;
 }
 function studyPeriods(rest,name){
  if(!rest)return [''];
  const suffixes=[];
  for(const part of splitSpokenList(rest)){
   const period=(part.startsWith('digits ')||periodFragment(part))&&draftPeriod(part,name);
   if(!period||Number(period.topic.split(' ')[1])>500)return null;
   const suffix=' '+period.topic.split(' ')[1];
   if(suffixes.includes(suffix)||suffixes.length>=7)return null;
   suffixes.push(suffix);
  }
  return suffixes;
 }
 // Only built-in, single-candidate recognition errors can be confirmed for this call.
 const studySounds=new Map();
 // Speech recognition can mix initials and written-out letter sounds in one name.
 // Keep each heard spelling separate so one confirmation cannot teach unrelated forms.
 const uncertainStudies={'emma':['EMA'],'moving average':['EMA','SMA','WMA','HMA']};
 const letterSounds={E:['e','ee'],S:['s','ess'],W:['w','double u'],H:['h','aitch'],M:['m','em'],
  A:['a','ay'],T:['t','tee'],R:['r','are'],I:['i','eye']};
 for(const name of ['EMA','SMA','WMA','HMA','ATR','RSI']){
  const forms=[...name].reduce((prefixes,c)=>prefixes.flatMap(prefix=>letterSounds[c].map(x=>(prefix+' '+x).trim())),['']);
  for(const form of forms.slice(1))uncertainStudies[form]=[name];
 }
 const namedSetupMarket=/^(gold|silver|bitcoin|oil|eurusd|gbpusd|nas100|nasdaq 100|nasdaq one hundred)(?: (.+))?$/;
 function spokenMarket(text){
  if(typeof text!=='string')return null;
  const normalized=text.replace(/^(euro dollar|pound dollar|eur\/usd|gbp\/usd|e u r u s d|g b p u s d)(?= |$)/,
   name=>name.startsWith('e')?'eurusd':'gbpusd');
  return namedSetupMarket.exec(normalized);
 }
 function askSetupMarket(q,started=Date.now()){
  if(q.length>340||pendingGoal||pendingEdit||pendingStudy||voiceSetup)return null;
  const match=/^(?:(?:saturn|please),? )?(?:(?:can|could|would) you (?:please )?)?set up (?:the )?(.+?) with (.+)$/.exec(q);
  if(!match)return null;
  const first=spokenMarket(match[1]),second=first?.[2]?.startsWith('or ')?spokenMarket(first[2].slice(3)):null;
  if(!second&&!spokenInterval(match[1])&&!intervalPair(match[1]))return null;
  const key=name=>name.startsWith('nasdaq ')?'nas100':name;
  const options=second?[key(first[1]),key(second[1])]:[];
  if(second&&options[0]===options[1])return null;
  const interval=second?second[2]:match[1];
  const tail=(interval?' '+interval:'')+' with '+match[2];
  // Validate the entire study list without starting a draft or choosing a default market.
  const goal=parseSpokenSetup('set up '+(options[0]||'gold')+tail,started)?.goal;
  if(!goal)return null;
  const prompt=second?'Which market did you mean, '+options.join(' or ')+'?':'Which market should I use for the '+interval+' chart?';
  const origin=speechPanel();
  const chart=origin&&origin===speechOrigin?currentChart():null;
  pendingGoal={marketOptions:options,interval,body:match[2],at:started,questions:[],prompt,
   sourceGoal:goal.saved,extras:goal.steps,unresolved:goal.questions.length||goal.steps.some(s=>!s||missingStudy(s)),
   chartRef:chart?.hasPanel?{base:chart.base,panel:chart.panel,origin}:null};
  return {message:prompt};
 }
 function setupStem(text){
  const stem=/^(?:(?:saturn|please),? )?(?:(?:can|could|would) you (?:please )?)?set up (?:the )?(.+?)(?: with)?$/.exec(text.toLowerCase().trim().replace(/[,.!?…]+$/,''));
  if(!stem||stem[1].length>90)return null;
  const market=spokenMarket(stem[1]);
  if(!market&&!/^(?:this|current) chart$/.test(stem[1]))return null;
  if(market?.[2]&&!spokenInterval(market[2])&&!intervalPair(market[2]))return null;
  return 'set up '+stem[1]+' with';
 }
 function continueSetup(stem,text){
  const target=spokenMarket(setupLead.exec(stem)?.[1]);
  const reply=text.toLowerCase().trim().replace(/[,.!?…]+$/,'');
  if(target){
   const fragment=/^(?:(actually|i meant|make it),? )?(.+?)(?: with(?: (.+))?)?$/.exec(reply);
   const interval=fragment?.[2];
   const market=fragment?.[1]&&spokenMarket(interval);
   if(market){
    const frame=market[2]||target[2];
    if(!frame||spokenInterval(frame)||intervalPair(frame))
     return 'set up '+market[1]+(frame?' '+frame:'')+' with'+(fragment[3]?' '+fragment[3]:'');
   }
   if(interval&&(!target[2]||fragment[1])&&(spokenInterval(interval)||intervalPair(interval))){
    return 'set up '+target[1]+' '+interval+' with'+(fragment[3]?' '+fragment[3]:'');
   }
  }
  return stem+' '+text.replace(/^with /i,'');
 }
 function parseSpokenSetup(q,started=Date.now(),allowRepair=false){
  const request=/^(?:(?:saturn|please),? )?(?:(?:can|could|would) you (?:please )?)?set up (.+?) with (.+)$/.exec(q);
  if(!request)return null;
  const invalid={message:'I couldn’t verify the whole setup. Give one chart and up to seven studies or price levels. Nothing changed.'};
  if(q.length>340||!H.alive()||!H.onChart?.()||H.busy())return invalid;
  if(voiceSetup||pendingStudy||pendingEdit||pendingGoal)return {message:'Finish or discard the current setup first. Nothing changed.'};
  const target=request[1].replace(/^the /,'');
  const active=/^(?:this|current) chart$/.test(target);
  const explicit=spokenMarket(target);
  if(!active&&!explicit)return invalid;
  let frame=explicit?.[2]&&spokenInterval(explicit[2]),fragment;
  const frameChoices=intervalPair(explicit?.[2]);
  if(explicit?.[2]&&!frame&&!frameChoices){
   if(!allowRepair)return invalid;
   const repair=/^(.{1,35}?),? (?:(?:no|sorry|actually),? )?i (?:mean|meant),? (.{1,35})$/.exec(explicit[2]);
   const first=repair?repair[1]:explicit[2];
   if(!spokenInterval(first)&&!/^(?:one|four|five|fifteen|thirty|1|4|5|15|30|minutes?|hours?|(?:fifty|50)(?: minutes?)?|50m|m ?50)$/.test(first))return invalid;
   if(repair){
    frame=spokenInterval(repair[2]);
    if(!frame)return invalid;
   }else fragment=first;
  }
  const labels=['EMA','SMA','WMA','HMA','ATR','RSI'].flatMap(name=>
   [name.toLowerCase(),name.toLowerCase().split('').join(' '),studyNames[name].toLowerCase()]);
  const uncertain=uncertainStudies;
  const choices=[...labels,...Object.keys(uncertain),'mark level','price level','level',
   'previous day high and low','previous week high and low'];
  const body=request[2].replace(/,? please$/,'').replace(/\b([eswh]\.m\.a|a\.t\.r|r\.s\.i)\.?(?= |,|$)/g,s=>s.replaceAll('.',''))
   .replace(/\b([eswh]ma|moving average)s\b/g,'$1');
  const reuse=/^my saved studies(?: and (.+))?$/.exec(body);
  if(reuse&&!studyGoal)return {message:'No study goal is saved on this page. No draft started.'};
  const extras=reuse?reuse[1]:body;
  const items=extras?extras.split(new RegExp('(?:, (?:and )?| and )(?=(?:an? )?(?:'+choices.join('|')+')(?: |,|$))')):[];
  const steps=[],questions=[];
  for(const phrase of items){
   const item=phrase.replace(/^(?:an |a (?!t(?:ee)? (?:r|are)(?: |$)))/,'');
   const label=choices.find(label=>item===label||item.startsWith(label+' '));
   if(!label||steps.length>=7)return invalid;
   if(label.startsWith('previous ')){
    const step=draftStep('mark '+item);
    if(!step||steps.includes(step))return invalid;
    steps.push(step);
    continue;
   }
   if(label.endsWith('level')){
    const price=item.slice(label.length).trim();
    if(!price){
     questions.push({index:steps.length,level:true,options:[]});
     steps.push(null);
    }else{
     const step=draftStep('mark level '+price.replace(/^at /,''));
     if(!step||steps.includes(step))return invalid;
     steps.push(step);
    }
    continue;
   }
   const learned=studySounds.get(label);
   const options=learned?null:uncertain[label],name=learned||options?.[0]||missingStudy('add '+label);
   const spokenRest=item.slice(label.length).trim();
   const rest=repairedPeriod(spokenRest,name)||spokenRest;
   if(rest.includes(' or ')){
    const pair=rest.split(' or ');
    const values=pair.map(s=>periodFragment(s)&&draftPeriod(s,name)?.topic.split(' ')[1]);
    if(pair.length!==2||values.some(n=>!n||Number(n)>500)||values[0]===values[1])return invalid;
    questions.push(options?{index:steps.length,options,label,suffixes:[''],alternates:values}:
     {index:steps.length,options:[],choice:makePeriodChoice(name,values)});
    steps.push(null);
    continue;
   }
   // A recognizer may return separate digits without saying whether to
   // join them. Keep the study open and require a new, explicit period.
   const suffixes=studyPeriods(rest,name)||(!options&&splitPeriod(rest,name)?['']:null);
   if(!suffixes||steps.length+suffixes.length>7)return invalid;
   if(options)questions.push({index:steps.length,options,suffixes,label});
   for(const suffix of suffixes){
    const step='add '+name.toLowerCase()+suffix;
    if(!options&&suffix&&steps.includes(step))return invalid;
    steps.push(options?null:step);
   }
  }
  const market=active?'current chart':explicit[1];
  const focus=active&&(questions.length||reuse)?currentChart():null;
  if(active&&(questions.length||reuse)&&!focus)return invalid;
  if(reuse&&studyGoal.steps.length+steps.length>7)return invalid;
  const goal={market,frame,frameChoices,steps,questions,saved:reuse?studyGoal:null,at:started,focus:focus&&{base:focus.base,panel:focus.panel}};
  if(fragment){
   const offer={market,at:started,questions:[],intervalGoal:goal};
   clarifyInterval(offer,fragment);
   return offer.partialFrame?{intervalOffer:offer}:invalid;
  }
  return {goal};
 }
 function holdStudyList(q,origin){
  if(!origin||q.length>340||!/,? and[.!…]*$/.test(q))return null;
  const prefix=q.replace(/,? and[.!…]*$/,'');
  const goal=parseSpokenSetup(prefix,origin.at)?.goal;
  if(!goal||goal.saved||goal.steps.length>7)return null;
  const items=goal.steps.map((step,i)=>{
   if(step)return step.replace(/^(add|mark) /,'')+(missingStudy(step)?' without a period':'');
   const slot=goal.questions.find(question=>question.index===i);
   if(!slot)return '';
   if(slot.level)return 'a level without a price';
   if(slot.choice)return slot.choice.name+' at '+slot.choice.values.join(' or ');
   const periods=slot.alternates?.join(' or ')||slot.suffixes.join(', ').trim();
   return 'unconfirmed study '+(i+1)+(periods?' at '+periods:'');
  }).filter(Boolean);
  const unresolved=goal.questions.length||goal.steps.some(s=>missingStudy(s));
  const prompt='For '+setupLead.exec(prefix)[1]+', I have '+items.join(', ')+'. '+(unresolved?'I’ll check the missing details when you finish. ':'')+
   (goal.steps.length===7?'All seven positions are filled. You can finish or revise the list.':'What else should I add?');
  const pastLists=origin.prefix?[...(origin.pastLists||[]),origin.prefix].slice(-7):[];
  pendingGoal={at:origin.at,active:origin.active,base:origin.base,panel:origin.panel,pastLists,
   stem:'set up '+setupLead.exec(prefix)[1]+' with',prefix,prompt,questions:[]};
  return prompt;
 }
 function inspectHeldList(saved,q){
  const compare=q==='compare with my saved goal',merge=q==='add missing saved studies';
  const fit=q==='will these fit';
  if(!compare&&!merge&&!fit&&q!=='which are visible')return null;
  const keep=message=>{pendingGoal=saved;return {message};};
  const goal=parseSpokenSetup(saved.prefix,saved.at)?.goal;
  if(!goal)return keep('I couldn’t verify the list.');
  const {steps,market}=goal;
  const studies=steps.filter(s=>s?.startsWith('add ')&&!missingStudy(s));
  const unknown=steps.filter(s=>s&&missingStudy(s)).length+
   goal.questions.filter(x=>!x.level).reduce((n,x)=>n+(x.suffixes?.length||1),0);
  const labels=xs=>xs.map(s=>s.slice(4)).join(', ')||'none';
  const pending=unknown?' Unresolved studies: '+unknown+'.':'';
  const chart=saved.active||!compare&&!merge?currentChart(true):null;
  if(saved.active&&(!chart||chart.panel!==saved.panel||chart.base!==saved.base))
   return {message:'The chart changed. No draft started.'};
  const frame=saved.active?chart.base.split(' ')[2]:goal.frame;
  if(compare||merge){
   if(!studyGoal)return keep('No study goal is saved on this page.');
   if(!frame||frame!==studyGoal.frame)return keep('Your saved goal uses '+studyGoal.frame+'. Choose the same interval before matching periods.');
   const missing=studyGoal.steps.filter(s=>!studies.includes(s));
   if(compare)return keep('Saved studies still missing: '+labels(missing)+'. Extra studies: '+labels(studies.filter(s=>!studyGoal.steps.includes(s)))+'.'+pending);
   if(unknown)return keep('Resolve the open studies first so I don’t duplicate one.');
   if(!missing.length)return keep('All saved studies are already in the list.');
   if(steps.length+missing.length>7)return keep('The combined list exceeds seven items. Nothing added.');
   const prompt=holdStudyList(saved.prefix+' and '+missing.map(s=>s.slice(4)).join(' and ')+' and',saved);
   return prompt?{message:prompt}:keep('I couldn’t verify the combined list. Nothing added.');
  }
  const symbol=market.startsWith('nasdaq ')?'nas100':market;
  if(!chart?.studies||!chart.hasPanel||!saved.active&&chart.base!=='show '+symbol+' '+frame)
   return keep('I can’t verify the visible studies on that chart. List unchanged.');
  const visible=studies.filter(s=>chart.studies.includes(s));
  const absent=studies.filter(s=>!chart.studies.includes(s));
  if(!fit)return keep('Visible: '+labels(visible)+'. Not visible: '+labels(absent)+'.'+pending);
  const free=11-chart.occupied,needed=absent.length;
  const result=needed>free?'Short by '+(needed-free)+' even without repeats.':
   needed+unknown>free?'Resolve the remaining periods to check the fit.':
   studies.length+unknown>free?'Fits if you leave out visible repeats.':'All requested studies fit.';
  return keep(free+' indicator slot'+(free===1?'':'s')+' free. '+needed+' confirmed addition'+(needed===1?'':'s')+' excluding visible repeats. '+result+pending);
 }
 function editHeldList(saved,q){
  const repair=/^(?:actually|i meant),? (.+)$/.exec(q);
  if(!saved.listChoice&&!repair&&!q.startsWith('change '))return null;
  const keep=message=>{pendingGoal=saved;return {message};};
  const goal=parseSpokenSetup(saved.prefix,saved.at)?.goal;
  const steps=goal?.steps;
  if(!steps)return {message:'Please repeat the setup. No draft started.'};
  if(repair&&!saved.listChoice){
   const drop=q.endsWith(' dropping prices');
   const corrected=q.replace(/ dropping prices$/,'');
   const stem=setupStem(continueSetup(saved.stem,corrected));
   if(stem){
    const market=spokenMarket(setupLead.exec(stem)[1])?.[1];
    const moving=market!==goal.market;
    const fixed=steps.some(s=>s?.startsWith('mark level '));
    if(moving&&goal.questions.some(s=>s.level))
     return keep('The price is still missing. Finish the original list first. List unchanged.');
    if(moving&&fixed&&!drop)
     return keep('Those prices belong to '+goal.market+'. Repeat the correction with “dropping prices” to leave them out. List unchanged.');
    let body=saved.prefix.slice(setupLead.exec(saved.prefix)[0].length);
    if(drop){
     if(!moving||!fixed||steps.includes(null))return keep('I can’t safely separate those prices. List unchanged.');
     body=steps.filter(s=>!s.startsWith('mark level ')).map(s=>s.replace(/^(add|mark) /,'')).join(' and ');
     if(!body)return keep('That would leave an empty list. List unchanged.');
    }
    const prompt=holdStudyList(stem+' '+body+' and',saved);
    return prompt?{message:prompt}:keep('I couldn’t verify that change. List unchanged.');
   }
  }
  if(steps.includes(null))return keep('I’ll check the missing details when you finish. List unchanged.');
  const retry='Please name the study and its new period, or the old and new level. List unchanged.';
  let parts;
  if(saved.listChoice){
   const choice=saved.listChoice;
   const old=editChoice(q,choice);
   if(!old)return keep(saved.prompt);
   parts=steps.map(s=>s===old?choice.next:s);
  }else{
   const price=unfinishedLevel(q,steps);
   if(price&&!price.parts)return keep(price.message);
   if(price)parts=price.parts;
   else{
    const pair=/^change (?:the )?(.+?) to (.+)$/.exec(q);
    const original=pair&&draftPeriod(pair[1]);
    const target=repair?draftPeriod(repair[1]):original&&draftPeriod(pair[2],original.name);
    if(!target||original&&target.name!==original.name)return keep(retry);
    const name=target.name,next=draftStep('add '+target.topic.toLowerCase());
    const matches=steps.filter(s=>original?s==='add '+original.topic.toLowerCase():
     missingStudy(s)===name||s.startsWith('add '+name.toLowerCase()+' '));
    if(!matches.length||!next||steps.includes(next)||Number(next.split(' ')[2])>500)return keep(retry);
    if(matches.length>1){
     if(matches.some(s=>missingStudy(s)))return keep('More than one study matches. I’ll ask for the missing period when you finish. List unchanged.');
     const prompt='Which '+name+' should I change to '+next.split(' ')[2]+'? '+matches.map(s=>s.split(' ')[2]).join(' or ')+'?';
     pendingGoal={...saved,listChoice:{name,next,matches},prompt};
     return {message:prompt};
    }
    parts=steps.map(s=>s===matches[0]?next:s);
   }
  }
  const body=parts.map(s=>s.replace(/^(add|mark) /,'')).join(' and ');
  const prompt=holdStudyList(saved.stem+' '+body+' and',saved);
  return prompt?{message:prompt}:keep(retry);
 }
 function projectSaved(goal,target,scale){
  const steps=[];
  for(const [i,step] of goal.saved.steps.entries()){
   const [,type,value]=step.split(' ');
   const convert=Array.isArray(scale)?scale[i]:scale;
   const n=convert?Number(value)*sampleUnits[goal.saved.frame]/sampleUnits[target]:Number(value);
   if(!Number.isInteger(n)||n<1||n>500)return {error:type+' '+value+' would need '+(!Number.isInteger(n)?'fractional bars':'more than 500 bars')};
   const projected=draftStep('add '+type+' '+n);
   if(!projected||steps.includes(projected)||goal.steps.includes(projected))
    return {error:type+' '+n+' would be repeated'};
   steps.push(projected);
  }
  return {steps,labels:steps.map(step=>step.slice(4)).join(', ')};
 }
 // At most seven studies. Try each combination as a whole so a fallback
 // cannot silently collide with a converted period or a requested extra.
 function leastChartWork(saved,chart,rules={pins:[],reserve:0}){
  const frame=chart.base.split(' ')[2],source=saved.sourceGoal;
  let best;
  for(let mask=0;mask<2**source.steps.length;mask++){
   const modes=source.steps.map((_,i)=>!!(mask&(1<<i)));
   if(rules.pins.some(step=>!modes[source.steps.indexOf(step)]))continue;
   const result=projectSaved({saved:source,steps:saved.extras},frame,modes);
   if(result.error)continue;
   const steps=result.steps.concat(saved.extras);
   const parts=steps.filter(s=>!chart.studies.includes(s));
   if(chart.occupied+rules.reserve+parts.filter(s=>s.startsWith('add ')).length>11)continue;
   const count=modes.filter(Boolean).length;
   if(!best||parts.length<best.parts.length||parts.length===best.parts.length&&count>best.count)
    best={parts,count,steps,tied:false};
   else if(parts.length===best.parts.length&&count===best.count&&steps.join('|')!==best.steps.join('|'))best.tied=true;
  }
  if(!best||best.tied)return best;
  best.key=JSON.stringify([chart.base,chart.panel,chart.layout,best.steps,best.parts,rules]);
  return best;
 }
 function chartWorkRepairs(saved,chart,rules,next,short){
  const repairs=[];
  function offer(candidate,release,label){
   const solution=leastChartWork(saved,chart,candidate);
   if(!solution||solution.tied)return;
   const free=11-chart.occupied-solution.parts.filter(s=>s.startsWith('add ')).length;
   const unit=sampleUnits[chart.base.split(' ')[2]];
   const drift=saved.sourceGoal.steps.reduce((sum,s,i)=>sum+Math.abs(
    Number(s.split(' ')[2])*sampleUnits[saved.sourceGoal.frame]-Number(solution.steps[i].split(' ')[2])*unit),0);
   repairs.push({candidate,release,label,key:solution.key,free,drift,count:solution.count});
  }
  const remaining=next.reserve-short;
  if(short>0&&remaining>=0&&remaining!==rules.reserve)
   offer({...next,reserve:remaining},null,'leave '+remaining+' slot'+(remaining===1?'':'s')+' free');
  for(const release of rules.pins){
   const pins=next.pins.filter(s=>s!==release);
   offer({...next,pins},release,'allow '+release.slice(4)+' to cover a different span');
  }
  return repairs;
 }
 function rankChartRepairs(recommendation,criteria){
  let winners=recommendation.repairs;
  for(const rank of criteria){
   const values=winners.map(item=>item[rank]);
   const best=rank==='drift'?Math.min(...values):Math.max(...values);
   winners=winners.filter(item=>item[rank]===best);
   if(winners.length===1)break;
  }
  const winner=winners.length===1?winners[0]:null;
  recommendation.winner=winner?.key;
  recommendation.criteria=criteria;
  recommendation.repairMessage=winner?
   'The best match is to '+winner.label+'. That leaves '+winner.free+' slots free and keeps '+winner.count+
   ' of '+studyGoal.steps.length+' durations. Total absolute change is '+winner.drift+' chart minutes.':
   'These options tie: '+winners.map(item=>item.label).join(' or ')+'. Which constraint can change?';
  return recommendation.repairMessage;
 }
 function mixedProjection(goal,target,pins=[],required=[],allowRelaxation=false){
  const source=goal.saved.steps;
  if(!source.length||source.length>7)return null;
  let best=null;
  for(let mask=0;mask<2**source.length;mask++){
   const modes=source.map((_,i)=>!!(mask&(1<<i)));
   if(pins.some(pin=>modes[source.indexOf(pin)]))continue;
   const released=required.filter(step=>!modes[source.indexOf(step)]);
   if(!allowRelaxation&&released.length)continue;
   const count=modes.filter(Boolean).length;
   if(best&&(best.released.length<released.length||best.released.length===released.length&&best.count>=count))continue;
   const result=projectSaved(goal,target,modes);
   if(!result.error)best={count,modes,steps:result.steps,released};
  }
  if(!best)return null;
  const duration=[],counts=[];
  source.forEach((step,i)=>{
   const old=step.slice(4);
   if(best.modes[i])duration.push(old+' to '+best.steps[i].split(' ')[2]);
   else counts.push(old);
  });
  best.pins=pins;
  best.message=(duration.length?'Keep duration, '+duration.join(', ')+'. ':'')+
   (counts.length?'Keep bar counts, '+counts.join(', ')+'. ':'')+'Say “use that mix” to prepare the draft.';
  return best;
 }
 function durationRepairs(goal){
  const lines=goal.frameChoices.map(frame=>{
   const plan=mixedProjection(goal,frame,[],goal.framePins,true);
   if(!plan)return frame+' cannot fit even without duration requirements.';
   if(!plan.released.length)return frame+' already fits.';
   return frame+' needs at least '+plan.released.length+' relaxed. One option is '+
    plan.released.map(step=>step.slice(4)).join(' and ')+', keeping '+plan.count+' of '+goal.saved.steps.length+' durations.';
  });
  return {message:lines.join(' ')+' Nothing changed.'};
 }
 function compareFrameMixes(goal){
  const pair=goal.frameChoices;
  const required=goal.framePins||[];
  const plans=pair.map(frame=>mixedProjection(goal,frame,[],required));
  const best=Math.max(...plans.map(plan=>plan?.count??-1));
  const winners=plans.flatMap((plan,i)=>plan?.count===best?[i]:[]);
  const lines=plans.map((plan,i)=>{
   if(!plan){
    const reason=required.map(step=>projectSaved({...goal,saved:{...goal.saved,steps:[step]}},pair[i],true).error).find(Boolean);
    return pair[i]+' cannot fit all the studies'+(reason?' because '+reason:'')+'.';
   }
   const kept=[],changed=[];
   plan.steps.forEach((step,j)=>{
    if(plan.modes[j])kept.push(step.slice(4));
    else changed.push(step.slice(4));
   });
   return pair[i]+' keeps '+plan.count+' of '+goal.saved.steps.length+' durations'+
    (kept.length?', '+kept.join(', '):'')+'.'+(changed.length?' Different spans for '+changed.join(', ')+'.':'');
  });
  const open=goal.questions.length||goal.steps.some(step=>!step||missingStudy(step));
  const recommendation=open?'This comparison is provisional. Choose an interval to finish the open questions.':
   !winners.length?'Neither mix fits.':winners.length===2?'They tie. Which mix should I draft, first or second?':
   pair[winners[0]]+' keeps the most. Would you like me to draft that combination?';
  const limits=required.length?'Required durations, '+required.map(s=>s.slice(4)).join(', ')+'. ':'';
  const key=JSON.stringify([goal.saved.frame,goal.saved.steps,pair,goal.steps,required,plans.map(p=>p?.modes)]);
  return {plans,winners,open,key,message:limits+lines.join(' ')+' '+recommendation};
 }
 function explainProjection(goal){
  const {saved,mix}=goal,target=goal.frame||goal.focus.base.split(' ')[2];
  const reasons=[];
  for(const [i,step] of saved.steps.entries()){
   if(mix.modes[i])continue;
   const [,name,n]=step.split(' '),label=step.slice(4);
   const bars=Number(n)*sampleUnits[saved.frame]/sampleUnits[target];
   if(mix.pins.includes(step))reasons.push('You protected '+label);
   else if(!Number.isInteger(bars))reasons.push(label+' would need fractional bars');
   else if(bars>500)reasons.push(label+' would exceed 500 bars');
   else reasons.push('Converting '+label+' would duplicate '+name+' '+bars);
  }
  return {message:'I can preserve '+mix.count+' of '+saved.steps.length+' nominal durations. '+
   (reasons.length?reasons.join('. ')+'. ':'')+'No draft started.'};
 }
 function durationFrames(goal){
  return Object.keys(sampleUnits).filter(frame=>
   (!goal.mix?.pins.length||frame===goal.saved.frame)&&!projectSaved(goal,frame,true).error);
 }
 function nextGoal(goal){
  const {market,frame,steps,questions}=goal;
  if(goal.frameChoices){
   pendingGoal=goal;
   return {message:'Which interval for '+market+', '+goal.frameChoices.join(' or ')+'?'};
  }
  if(questions.length){
   const {index,options,suffixes}=questions[0];
   if(questions[0].choice){
    pendingGoal=goal;
    return {message:questions[0].choice.prompt};
   }
   if(questions[0].level){
    pendingGoal=goal;
    return {message:'What price should I mark for step '+(index+1)+' on '+market+'?'};
   }
   const periods=questions[0].alternates?' at period '+questions[0].alternates.join(' or '):
    suffixes.length>1?' at periods'+suffixes.join(','):suffixes[0]?' at period'+suffixes[0]:'';
   const names=options.map(name=>name.split('').join(' ')).join(' or ');
   pendingGoal=goal;
   return {message:'For study '+(index+1)+periods+', did you mean '+names+'? Please say the indicator name.'};
  }
  if(market!=='current chart'&&!frame){
   pendingGoal=goal;
   return {message:goal.partialFrame?.prompt||'Which chart interval should I use for '+market+'? Please include minutes or hours.'};
  }
  let additions=steps;
  if(goal.saved){
   if(studyGoal!==goal.saved)return {message:'The saved goal changed. No draft started.'};
   const target=frame||goal.focus.base.split(' ')[2];
   const counts=projectSaved(goal,target,false),duration=projectSaved(goal,target,true);
   if(counts.error&&duration.error){
    const mix=target!==goal.saved.frame&&mixedProjection(goal,target);
    if(!mix){
     const message='I couldn’t fit the saved studies. '+[...new Set([counts.error,duration.error])].join('. ')+'. No draft started.';
     if(goal.focus||target===goal.saved.frame)return {message};
     const frames=durationFrames(goal);
     if(!frames.length)return {message};
     goal.converting=true;goal.alternatives=frames;pendingGoal=goal;
     return {message:message+' I can keep all durations on '+frames.join(', ')+'. Which interval would you like instead?'};
    }
    if(!goal.mode){
     goal.converting=true;goal.mix=mix;pendingGoal=goal;
     return {message:'Neither single rule fits. '+mix.message};
    }
   }
   if(target!==goal.saved.frame&&!goal.mode){
    const describe=(label,result)=>label+(result.error?' unavailable because '+result.error:' for '+result.labels)+'.';
    goal.converting=true;pendingGoal=goal;
    return {message:'From '+goal.saved.frame+' to '+target+'. '+describe('Keep bar counts',counts)+' '+describe('Keep duration',duration)+' Which do you want?'};
   }
   const selected=goal.mode==='mix'?projectSaved(goal,target,goal.mix.modes):goal.mode==='duration'?duration:counts;
   if(selected.error){
    goal.mode=null;
    return nextGoal(goal);
   }
   additions=[...selected.steps,...steps];
  }
  return {request:'start voice setup for '+market+(frame?' '+frame:'')+' then '+additions.join(' then ')};
 }
 function goalLetters(phrase){
  const plain=phrase.replace(/^(?:i spell it|it['’]s spelled|spelled) /,'');
  if(/^[a-z]$/.test(plain))return plain.toUpperCase();
  const letters=spelledTopic('spelled '+plain)||phoneticTopic('spelled '+plain,true);
  return typeof letters==='string'?letters:null;
 }
 function unfinishedName(text){
  if(!pendingGoal?.questions.length||text.length>80)return null;
  const phrase=text.toLowerCase().trim().replace(/[.,!?]$/,'').replace(/^(?:i meant |the )/,'');
  const letters=goalLetters(phrase);
  for(const name of pendingGoal.questions[0].options){
   if(letters&&letters.length<name.length&&name.startsWith(letters))return letters.split('').join(' ');
   if(studyNames[name].toLowerCase().startsWith(phrase+' '))return phrase;
  }
  return null;
 }
 function spokenStudyChoice(text,question=pendingGoal?.questions[0],context=pendingGoal){
  if(!question||text.length>80)return null;
  const reply=text.toLowerCase().trim().replace(/[.!?]$/,'').replace(/^(?:i meant |the )/,'');
  const clean=reply.replace(/ and remember this pronunciation$/,'');
  const remember=reply!==clean;
  if(remember&&question.options.length!==1)return null;
  const [phrase,interval,...extra]=clean.split(' on ');
  const frame=interval&&spokenInterval(interval);
  const fixed=context.frame||context.focus?.base.split(' ')[2];
  if(extra.length||interval!==undefined&&(!frame||fixed&&frame!==fixed))return null;
  for(const name of question.options){
   const labels=[name.toLowerCase(),name.toLowerCase().split('').join(' '),studyNames[name].toLowerCase()];
   let label=labels.find(x=>phrase===x||phrase.startsWith(x+' '));
   if(!label){
    // The dictated name may contain examples such as “E as in Edward”.
    // Only split at a complete offered name. Validate the entire remainder.
    const tokens=phrase.split(' ');
    for(let i=1;i<=tokens.length;i++){
     const prefix=tokens.slice(0,i).join(' ');
     if(goalLetters(prefix)===name)label=prefix;
    }
   }
   if(!label)continue;
   const rest=phrase.slice(label.length).trim();
   const suffixes=rest?studyPeriods(rest,name):question.suffixes;
   if(!suffixes)return null;
   // A bare mismatch may be transcription noise. Only an explicit repair
   // can replace periods, and the draft still needs its own preview.
   if(rest&&question.suffixes[0]&&suffixes.join()!==question.suffixes.join()&&!/^i meant /i.test(text.trim()))return null;
   if(suffixes.length!==question.suffixes.length)return null;
   if(question.alternates&&rest&&!question.alternates.includes(suffixes[0].trim()))return null;
   return {name,suffixes,frame,remember};
  }
  return null;
 }
 function openGoalSlots(goal){
  const slots=goal.questions.slice();
  goal.steps.forEach((step,index)=>{
   if(step&&missingStudy(step))slots.push({index,options:[missingStudy(step)],suffixes:[''],period:true});
  });
  return slots.sort((a,b)=>a.index-b.index);
 }
 function goalAnswers(goal,q,allowSingle=false){
  if(q.length>280||q.includes('remember this pronunciation'))return null;
  const [body,interval,...extra]=q.split(' on ');
  const answers=body.split(/(?:, (?:and )?| and )(?=(?:level|price level|[eswh] ?m ?a|a ?t ?r|r ?s ?i|(?:exponential|simple|weighted|hull) moving average)(?: |$))/);
  if(answers.length<2&&!allowSingle)return null;
  const invalid={message:'I couldn’t match each answer to one missing detail. Nothing changed. Please answer one at a time.'};
  const frame=interval&&spokenInterval(interval),fixed=goal.frame||goal.focus?.base.split(' ')[2];
  if(extra.length||interval!==undefined&&(!frame||fixed&&fixed!==frame))return invalid;
  const slots=openGoalSlots(goal);
  if(answers.length>slots.length)return invalid;
  // A list of names can settle the study families without choosing any periods.
  // Keep mixed, partially specified period replies atomic.
  const namesOnly=answers.every(answer=>slots.some(slot=>{
   if(!slot.alternates)return false;
   const match=spokenStudyChoice(answer,slot,goal);
   return match&&!match.suffixes[0];
  }));
  if(namesOnly&&answers.some(answer=>slots.some(slot=>!slot.alternates&&!slot.period&&
    slot.options.length&&spokenStudyChoice(answer,slot,goal))))return invalid;
  const choices=answers.map(answer=>slots.flatMap(slot=>{
   if(namesOnly&&!slot.alternates)return [];
   if(slot.choice){
    const period=draftPeriod(answer);
    const step=period&&'add '+period.topic.toLowerCase();
    return slot.choice.steps.includes(step)?[{slot,values:[step]}]:[];
   }
   if(slot.level){
    const price=/^(?:price )?level (?:at )?(.+)$/.exec(answer);
    const step=price&&draftStep('mark level '+price[1]);
    return step?[{slot,values:[step]}]:[];
   }
   const match=spokenStudyChoice(answer,slot,goal);
   if(namesOnly&&match&&!match.suffixes[0])
    return [{slot,values:['add '+match.name.toLowerCase()],pending:makePeriodChoice(match.name,slot.alternates)}];
   if(!match||match.remember||(slot.period||slot.alternates)&&!match.suffixes[0])return [];
   return [{slot,values:match.suffixes.map(s=>'add '+match.name.toLowerCase()+s)}];
  }));
  return resolveAnswers(goal,choices,goal.focus?goal.frame:frame||goal.frame)||invalid;
 }
 function resolveAnswers(goal,choices,frame,picked=[]){
  // At most seven steps. Offer only positions participating in a complete match.
  const used=new Set(),path=[],positions=choices.map(()=>new Set());
  const complete=new Set(choices.flatMap(list=>list.flatMap(c=>c.values)).filter(v=>!missingStudy(v)));
  let result;
  function assign(i,steps){
   if(i===choices.length){
    if(!result){
     const questions=goal.questions.filter(slot=>!used.has(slot));
     path.forEach((slot,j)=>{
      const choice=choices[j].find(c=>c.slot===slot).pending;
      if(choice)questions.push({index:slot.index,options:[],choice});
     });
     result={steps,questions:questions.sort((a,b)=>a.index-b.index),frame};
    }
    path.forEach((slot,j)=>positions[j].add(slot.index+1));
    return;
   }
   for(const {slot,values,pending} of choices[i]){
    if(used.has(slot)||values.some(v=>complete.has(v)&&steps.includes(v)))continue;
    const copy=steps.slice();
    if(!pending)copy.splice(slot.index,values.length,...values);
    used.add(slot);path.push(slot);assign(i+1,copy);path.pop();used.delete(slot);
   }
  }
  assign(0,goal.steps);
  const i=positions.findIndex(s=>s.size>1);
  if(i<0)return result;
  const options=[...positions[i]].sort((a,b)=>a-b);
  const labels=new Set(choices[i].filter(c=>options.includes(c.slot.index+1))
   .map(c=>c.values.map(v=>v.replace(/^(add|mark) /,'')).join(', ')));
  const label=labels.size===1?[...labels][0]:'answer '+(i+1);
  const message='Which step should use '+label+', '+options.map(n=>'step '+n).join(' or ')+'? Nothing changed.';
  const fixed=[];
  positions.forEach((set,j)=>{
   if(set.size!==1)return;
   const [step]=set;
   const item=choices[j].find(c=>c.slot.index+1===step);
   fixed.push({step,explicit:picked.includes(j),text:item.values.map(v=>
    v.replace(/^(add|mark) /,'')+(missingStudy(v)?' needs a period':'')).join(', ')});
  });
  goal.assignment={choices,frame,i,options,message,picked,fixed};
  return {message,ambiguous:true};
 }
 function goalSnapshot(goal){
  return {steps:goal.steps.slice(),questions:goal.questions.slice(),assignment:goal.assignment,
   frame:goal.frame,frameChoices:goal.frameChoices,lastPrice:goal.lastPrice};
 }
 function goalReview(goal){
  const proposal=goal.assignment;
  const lines=['For '+goal.market+' '+(proposal?.frame||goal.frame||goal.focus?.base.split(' ')[2]||'with no interval yet')+'.'];
  if(goal.saved)lines.push('Saved studies from '+goal.saved.frame+'.');
  goal.steps.forEach((step,i)=>{
   if(step&&!missingStudy(step))lines.push('Step '+(i+1)+', '+step+'.');
  });
  for(const item of proposal?.fixed||[]){
   lines.push((item.explicit?'You chose':'Only one match for')+' step '+item.step+', '+item.text+'.');
  }
  lines.push(proposal?.message||nextGoal(goal).message);
  return {message:lines.join(' ')};
 }
 function assignmentNumber(q){
  const match=/^step ([1-7]|one|two|three|four|five|six|seven)$/.exec(q);
  return match&&(Number(match[1])||numerals.indexOf(match[1]));
 }
 function finishPeriods(base,parts,prefix='',panel){
  if(!parts.length||!parts.every(Boolean))return {message:'Check each addition. No draft started.'};
  voiceSetup={at:Date.now(),base,parts,past:[{base,parts:[]}],future:[]};
  if(panel!=null)voiceSetup.origin={base,panel};
  return {message:prefix+'Draft started. '+[base,...parts].join(', then ')+'. No changes applied.'};
 }
 // Ordinals refer to the study's position in the draft, including filled
 // occurrences. Filling the second EMA must not renumber the third.
 const periodOrdinals='first second third fourth fifth sixth seventh'.split(' ');
 function studyPositions(draft,name){
  const positions=[];
  draft.parts.forEach((step,index)=>{
   if(step?.startsWith('add '+name.toLowerCase()+' ')||draft.slots.some(slot=>slot.index===index&&slot.name===name))
    positions.push(index);
  });
  return positions;
 }
 function periodLabel(draft,{name,index}){
  const positions=studyPositions(draft,name);
  return (positions.length>1?'the '+periodOrdinals[positions.indexOf(index)]+' ':'')+name.split('').join(' ');
 }
 function orderedAnswers(text,draft){
  if(text.length>280||draft.slots.length<2||draft.retryName||draft.defining||
     draft.goalChoice||draft.comparison||draft.alternatives||draft.periodFit)return null;
  // Only explicit separators count. Keep "one hundred and twenty" together.
  const entries=splitSpokenList(text);
  if(entries.length!==draft.slots.length)return null;
  const answers=[];
  for(const [i,entry] of entries.entries()){
   if(entry==='skip')continue;
   if(!periodFragment(entry)&&!entry.startsWith('digits '))return null;
   const {name,index}=draft.slots[i];
   const value=draftPeriod(entry,name);
   if(value?.name!==name||Number(value.topic.split(' ')[1])>500)return null;
   answers.push({...value,index});
  }
  return answers.length?answers:null;
 }
 // Resolve a spoken set of equations against the original slots. Store
 // concrete bar counts only, so subsequent edits never cascade silently.
 function relativePeriods(text,draft){
  const invalid={error:'Name each open study and the study it refers to. Use positions for repeated indicators.'};
  if(text.length>280||draft.defining||draft.goalChoice||draft.comparison||draft.alternatives||draft.periodFit)return invalid;
  const rules=new Map();
  const entries=splitSpokenList(text);
  if(entries.length>draft.slots.length)return invalid;
  for(const entry of entries){
   const target=/^(?:the )?(?:(first|second|third|fourth|fifth|sixth|seventh) )?([eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) (?:is )?(.+)$/.exec(entry);
   const name=target?.[2].replace(/ /g,'').toUpperCase();
   const choices=draft.slots.filter(slot=>!name||slot.name===name);
   const slot=target?.[1]?periodPosition(draft,name,target[1]):choices.length===1&&choices[0];
   if(!slot||rules.has(slot.index)||(!target&&entries.length!==1))return invalid;
   const raw=target?.[3]||entry;
   const link=/^(twice|half|(?:the )?same as) (?:the )?(?:(first|second|third|fourth|fifth|sixth|seventh) )?([eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i)(?: period)?$/.exec(raw);
   if(link){
    const positions=studyPositions(draft,link[3].replace(/ /g,'').toUpperCase());
    const source=link[2]?positions[periodOrdinals.indexOf(link[2])]:positions.length===1?positions[0]:undefined;
    if(source===undefined)return invalid;
    rules.set(slot.index,{slot,source,factor:link[1]==='twice'?2:link[1]==='half'?0.5:1});
   }else{
    if(!periodFragment(raw)&&!raw.startsWith('digits '))return invalid;
    const value=draftPeriod(raw,slot.name);
    if(value?.name!==slot.name)return invalid;
    rules.set(slot.index,{slot,number:Number(value.topic.split(' ')[1])});
   }
  }
  return solvePeriods(draft,rules);
 }
 // Each unresolved period is a power-of-two multiple of one open source.
 function sourceRange(draft,rules,root,occupied){
  const factors=new Map([[root.index,1]]);
  for(let before=0;before!==factors.size;){
   before=factors.size;
   for(const [index,rule] of rules)
    if(factors.has(rule.source))factors.set(index,rule.factor*factors.get(rule.source));
  }
  const keys=new Set(),excluded=new Set();
  let stride=1,limit=500;
  for(const slot of draft.slots){
   const factor=factors.get(slot.index);
   if(!factor)continue;
   const key=slot.name+' '+factor;
   if(keys.has(key))return {error:'Those links always give two '+slot.name.split('').join(' ')+' studies the same period. Change one relationship.'};
   keys.add(key);
   stride=Math.max(stride,1/factor);
   limit=Math.min(limit,Math.floor(500/factor));
   const prefix='add '+slot.name.toLowerCase()+' ';
   for(const step of occupied)if(step?.startsWith(prefix))excluded.add(Number(step.slice(prefix.length))/factor);
  }
  const allowed=[],blocked=[];
  for(let n=stride;n<=limit;n+=stride)(excluded.has(n)?blocked:allowed).push(n);
  if(!allowed.length)return {error:'No whole period fits these links. Change one relationship.'};
  return {allowed,blocked,stride};
 }
 function solvePeriods(draft,rules){
  // An independent missing number cannot break a cycle elsewhere in the reply.
  for(const index of rules.keys()){
   const seen=new Set();
   for(let i=index;rules.has(i);i=rules.get(i).source){
    if(seen.has(i))return {error:'Those periods depend on each other. Give one of them a number.'};
    seen.add(i);
   }
  }
  const occupied=new Set([...draft.parts,...(draft.skipped||[])]);
  const results=new Map();
  const needed=new Set([...rules.values()].map(rule=>rule.source).filter(i=>i!==undefined&&!rules.has(i)));
  const slot=draft.slots.find(s=>needed.has(s.index));
  while(results.size<rules.size){
   const before=results.size;
   for(const [index,{source,number,factor}] of rules){
    if(results.has(index))continue;
    let n=number;
    if(source!==undefined){
     const base=results.get(source)??Number(draft.parts[source]?.split(' ')[2]);
     if(!base)continue;
     if(base>500)return {error:'The source period exceeds 500 bars. Correct it first.'};
     n=base*factor;
    }
    if(!Number.isInteger(n)||n<1||n>500)return {error:'That gives '+n+' bars. Use a whole period from 1 to 500.'};
    const step='add '+rules.get(index).slot.name.toLowerCase()+' '+n;
    if(occupied.has(step))return {error:'That would repeat a step or restore a skipped study. Choose a different period.'};
    occupied.add(step);
    results.set(index,n);
   }
   if(results.size===before){
    if(!slot)return {error:'Those periods depend on each other. Give one of them a number.'};
    let range;
    for(const root of draft.slots.filter(s=>needed.has(s.index))){
     const possible=sourceRange(draft,rules,root,occupied);
     if(possible.error)return possible;
     if(root===slot)range=possible;
    }
    const prompt='What’s the missing source period for '+periodLabel(draft,slot)+'? I’ll use it to calculate the linked periods.';
    return {link:{slot,rules,prompt,range},results};
   }
  }
  const values=draft.slots.filter(s=>results.has(s.index)).map(({index,name})=>({index,name,topic:name+' '+results.get(index)}));
  return {values,results};
 }
 function trySource(draft,link,number){
  const rules=new Map(link.rules);
  rules.set(link.slot.index,{slot:link.slot,number});
  return solvePeriods(draft,rules);
 }
 function spokenPair(text,name){
  // "And" can belong to a number or separate two numbers. Require one
  // unambiguous reading before checking which choices fit the calculation.
  if(text.length>130||wholeWords(text))return null;
  let pair;
  for(const divider of text.matchAll(/ (?:and|with) /g)){
   const sides=[text.slice(0,divider.index),text.slice(divider.index+divider[0].length)];
   const numbers=sides.map(s=>periodFragment(s)&&Number(draftPeriod(s,name)?.topic.split(' ')[1]));
   if(!numbers.every(Boolean))continue;
   if(pair)return null;
   pair=numbers;
  }
  return pair;
 }
 function compareSources(draft,link,pair){
  if(pair.length!==2||pair[0]===pair[1]||!pair.every(n=>link.range.allowed.includes(n)))return null;
  const [a,b]=pair.map(n=>trySource(draft,link,n));
  if(a.error||b.error)return null;
  const changes=draft.slots.filter(s=>s.index!==link.slot.index&&a.results.get(s.index)!==b.results.get(s.index));
  const describe=result=>changes.map(s=>periodLabel(draft,s)+' '+result.results.get(s.index)).join(', ');
  return 'For '+periodLabel(draft,link.slot)+', '+pair[0]+' gives '+describe(a)+'. '+pair[1]+' gives '+describe(b)+'.';
 }
 function describeLink(draft,link){
  const lines=[],known=new Set([link.slot.index]);
  const label=index=>periodLabel(draft,draft.slots.find(s=>s.index===index));
  for(let size=-1;size!==known.size;){
   size=known.size;
   for(const [i,rule] of link.rules){
    if(!known.has(rule.source)||known.has(i))continue;
    const ratio=rule.factor===2?'twice the period of':rule.factor===0.5?'half the period of':'the same period as';
    lines.push(label(i)+' uses '+ratio+' '+label(rule.source)+'.');
    known.add(i);
   }
  }
  return lines.join(' ');
 }
 function positionedAnswers(text,draft){
  if(text.length>280)return null;
  const entries=text.split(/(?:, (?:and )?| and )(?=(?:(?:the )?(?:first|second|third|fourth|fifth|sixth|seventh) )?(?:[eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) )/);
  const answers=new Map();
  for(const entry of entries){
   const match=/^(?:(?:the )?(first|second|third|fourth|fifth|sixth|seventh) )?([eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) (?:is )?(.+)$/.exec(entry);
   if(!match)return null;
   const name=match[2].replace(/ /g,'').toUpperCase();
   const slots=draft.slots.filter(slot=>slot.name===name);
   const slot=match[1]?periodPosition(draft,name,match[1]):slots.length===1&&slots[0];
   if(!slot||answers.has(slot.index))return null;
   const value=draftPeriod(repairedPeriod(match[3],name)||match[3],name);
   if(value?.name!==name)return null;
   answers.set(slot.index,{...value,index:slot.index});
  }
  return [...answers.values()];
 }
 function periodPosition(draft,name,ordinal){
  const index=studyPositions(draft,name)[periodOrdinals.indexOf(ordinal)];
  return draft.slots.find(slot=>slot.index===index);
 }
 function periodSnapshot({parts,slots,skipped,skipPanel,copied,copyPanel}){
  return {parts,slots,skipped,skipPanel,copied,copyPanel};
 }
 function periodEdit(draft,updates){
  return {...draft,...updates,inspection:null,goalChoice:null,comparison:null,
   past:[...(draft.past||[]),periodSnapshot(draft)].slice(-16),future:[]};
 }
 function requestPeriods(draft){
  pendingStudy={...draft,retryName:null,defining:false,goalChoice:null,alternatives:null,periodFit:null};
  const names=draft.slots.map(slot=>periodLabel(draft,slot));
  return {message:names.length===1?'Which period should I use for '+names[0]+'?':
   'Which periods should I use for '+names.join(', ')+'? Name each study with its period, or start with '+names[0]+'.'};
 }
 function missingStudy(step){
  const label=step.replace(/^add /,'');
  return step.startsWith('add ')?['EMA','SMA','WMA','HMA','ATR','RSI'].find(name=>
   [name.toLowerCase(),name.toLowerCase().split('').join(' '),studyNames[name].toLowerCase()].includes(label)):null;
 }
 function splitPeriod(raw,name){
  if(!name||!/^\S+ \S+(?: \S+)?$/.test(raw))return false;
  const candidate=draftPeriod('digits '+raw,name);
  return !!candidate&&Number(candidate.topic.split(' ')[1])<=500;
 }
 // Join separate digits only by explicit request inside a pending draft.
 function draftPeriod(text,inherit=''){
  const raw=text.trim().toLowerCase().replace(/\s+/g,' ');
  const m=/^(?:([eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) )?digits (.+)$/.exec(raw);
  if(!m)return studyLookup(raw,inherit);
  const name=m[1]?.replace(/ /g,'').toUpperCase()||inherit;
  const tokens=m[2].split(' ');
  if(!name||tokens.length>3)return null;
  const digits=tokens.map(s=>/^\d$/.test(s)?Number(s):s==='oh'||s==='o'?0:numerals.indexOf(s));
  if(digits.some(d=>d<0||d>9)||!digits[0])return null;
  return studyLookup(digits.join(''),name);
 }
 function retryStudy(raw,draft){
  const fragment=/^(?:([eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) )?(?:digits )?(.+)$/.exec(raw.toLowerCase());
  const name=fragment?.[1]?.replace(/ /g,'').toUpperCase()||draft.retryName||draft.slots[0].name;
  return fragment&&periodFragment(fragment[2])&&draft.slots.some(slot=>slot.name===name)?name:null;
 }
 function makePeriodChoice(name,values){
  const describe=n=>n+', digits '+[...n].map(d=>numerals[Number(d)]).join(' ');
  const prompt='For '+name.split('').join(' ')+', did you mean '+values.map(describe).join(', or ')+'?';
  return {name,values,steps:values.map(n=>'add '+name.toLowerCase()+' '+n),prompt};
 }
 function nextFitDecision(pool,slots){
  // Minimize the worst-case number of combinations left after one answer.
  let best=pool.length,question='',slot;
  for(const candidate of slots){
   const {index,choice}=candidate;
   const first=pool.filter(steps=>steps[index]===choice.steps[0]).length;
   const worst=Math.max(first,pool.length-first);
   if(worst>=best)continue;
   best=worst;slot=candidate;
   question='For step '+(index+1)+', keep '+choice.steps.map(s=>s.slice(4)).join(' or ')+
    '? Either answer leaves at most '+worst+(worst===1?' combination.':' combinations.');
  }
  return {question,slot};
 }
 function rankChoices(pool,slots,source){
  const scores=pool.map(steps=>slots.reduce((n,s)=>n+Number(source.includes(steps[s.index])),0));
  const highest=Math.max(...scores);
  return {highest,pool:pool.filter((_,i)=>scores[i]===highest)};
 }
 function fitPeriodChoices(owner,parts,slots,frame,q,intent){
  const request=/^which choices fit within (.{1,60}) (minutes?|hours?)$/.exec(q);
  const prior=owner.periodFit;
  delete owner.periodFit;
  const prefer=q==='prefer visible studies'?'visible':q==='prefer my saved goal'?'saved':null;
  const signature=()=>JSON.stringify([frame,parts,slots.map(s=>[s.index,s.choice?.steps])]);
  const reverse=q==='what if i reverse priorities'||q==='swap priorities';
  const keep=/^keep (.+)$/.exec(q);
  const ordinal=/^(?:the )?(first|second)(?: one)?$/.exec(q);
  const numeric=periodFragment(q)||q.startsWith('digits ');
  const direct=prior&&!keep&&!numeric&&draftPeriod(q);
  let live;
  if(prior&&q!=='drop the time limit'){
   if(prior.signature!==signature())return {message:'Your choices changed. Please compare them again.'};
   live=(prefer==='visible'||prior.visible)&&currentChart(true);
   if(prior.saved&&prior.saved!==studyGoal||prior.visible&&
     (live?.base!==prior.visible.base||live.panel!==prior.visible.panel||live.layout!==prior.visible.layout))
    return {message:'The source changed. Please compare the choices again. No draft started.'};
  }
  if(prior&&!request&&q!=='drop the time limit'){
   if(intent==='retryPrompt'||/^(?:yes|both|either|what is still missing)$/.test(q)){
    owner.periodFit=prior;return {message:prior.blocked||prior.message};
   }
   if(q==='undo that constraint'){
    const restore=prior.blocked?{...prior,blocked:null,clarify:null}:prior.beforePin;
    owner.periodFit=restore||prior;
    return {message:(restore?'Constraint undone. ':'No constraint to undo. ')+owner.periodFit.message};
   }
   const correction=/^(?:(?:no|sorry|actually),? )?i (?:mean|meant) (.+)$/.exec(q);
   const clarify=prior.clarify,repair=clarify?null:prior.repair;
   if(clarify&&q.startsWith('step ')||correction&&(clarify||repair)){
    const reply=correction?.[1]||q;
    const base=repair?.base||{...prior,blocked:null,clarify:null,repair:null};
    const options=clarify?.options||repair.options;
    let slot=repair?.slot,answer=clarify?.answer||repair.answer;
    if(reply.startsWith('step ')){
     const token=reply.slice(5);
     const n=/^[1-7]$/.test(token)?Number(token):wholeWords(token);
     slot=options.find(s=>s.index+1===n);
    }else if(slot&&(periodFragment(reply)||/^digits .+$/.test(reply)||/^(?:the )?(first|second)(?: one)?$/.test(reply))){
     answer=reply;
    }else slot=null;
    if(!slot){
     const blocked=clarify?prior.blocked:'That correction is unclear. Say which step you meant or undo that constraint.';
     owner.periodFit={...prior,blocked};return {message:blocked};
    }
    owner.periodFit={...base,slot};
    const revised=fitPeriodChoices(owner,parts,slots,frame,answer,null);
    const next=owner.periodFit;
    if(next?.blocked)owner.periodFit={...prior,blocked:next.blocked};
    else if(next)owner.periodFit={...next,beforePin:repair?{...prior,blocked:null}:base,repair:{base,slot,answer,options}};
    return revised;
   }
   if(prior.clarify&&(ordinal||numeric)){
    owner.periodFit=prior;
    return {message:prior.blocked+' Say the word “step” and its number.'};
   }
   if(q==='what should i decide next'){
    if(prior.blocked){owner.periodFit=prior;return {message:prior.blocked};}
    const {question,slot}=nextFitDecision(prior.pool,slots);
    owner.periodFit=question?{...prior,slot,message:question}:prior;
    return {message:prior.blocked||owner.periodFit.message};
   }
   if(keep||numeric||ordinal||direct){
    let slot=prior.slot;
    if(!slot&&(ordinal||numeric)&&slots.length>1){
     const options=slots.filter(({index,choice})=>{
      if(ordinal)return new Set(prior.pool.map(steps=>steps[index])).size>1;
      const period=draftPeriod(q,choice.name);
      return period&&prior.feasible.some(steps=>steps[index]==='add '+period.topic.toLowerCase());
     });
     if(options.length>1){
      const blocked='Which step did you mean? '+options.map(s=>'Step '+(s.index+1)+', '+s.choice.name).join(' or ')+'?';
      owner.periodFit={...prior,blocked,clarify:{options,answer:q}};
      return {message:blocked};
     }
     if(!options.length){
      const blocked='I can’t match that answer to a remaining choice. Name the study and period or undo that constraint.';
      owner.periodFit={...prior,blocked,clarify:null};return {message:blocked};
     }
     slot=options[0];
    }
    slot=slot||slots[0];
    const period=ordinal?null:draftPeriod(keep?.[1]||q,numeric?slot.choice.name:'');
    const step=ordinal?slot.choice.steps[ordinal[1]==='first'?0:1]:period&&'add '+period.topic.toLowerCase();
    const scoped=ordinal||numeric||prior.slot?.choice.steps.includes(step);
    const feasible=prior.feasible.filter(steps=>(scoped?[slot]:slots).some(s=>steps[s.index]===step));
    if(!feasible.length){
     const blocked='That choice doesn’t fit the remaining combinations. Give another period or undo that constraint.';
     owner.periodFit={...prior,blocked,clarify:null};return {message:blocked};
    }
    let pool=feasible;
    for(const source of prior.first==='visible'?[live?.studies,prior.saved?.steps]:[prior.saved?.steps,live?.studies])
     if(source)pool=rankChoices(pool,slots,source).pool;
    const result=pool.length===1?pool[0]:null;
    const decision=nextFitDecision(pool,slots);
    const message=result?'One fit remains. '+slots.map(s=>result[s.index].slice(4)).join(', ')+'. Say “use that fit” to draft it.':
     pool.length+' combinations remain. '+decision.question;
    const index=scoped?slot.index:null;
    const repeated=prior.pins.some(p=>p.index===index&&p.step===step);
    const pins=repeated?prior.pins:[...prior.pins,{index,step}];
    const beforePin=repeated?prior.beforePin:{...prior,blocked:null,clarify:null};
    owner.periodFit={...prior,feasible,pool,result,pins,beforePin,message,slot:decision.slot,blocked:null,clarify:null,repair:null};
    return {message};
   }
   if(prior.blocked){owner.periodFit=prior;return {message:prior.blocked};}
   if(reverse&&!prior.feasible.length){owner.periodFit=prior;return {message:prior.message};}
   if(reverse){
    if(!prior.saved||!prior.visible){
     owner.periodFit=prior;
     return {message:'Compare both your saved goal and the visible studies before reversing priorities.'};
    }
    const sources={saved:prior.saved.steps,visible:live.studies};
    const compare=first=>{
     const second=first==='saved'?'visible':'saved';
     const a=rankChoices(prior.feasible,slots,sources[first]);
     const b=rankChoices(a.pool,slots,sources[second]);
     const result=b.pool.length===1?b.pool[0]:null;
     const label=first==='saved'?'Saved goal first':'Chart first';
     const summary=label+' matches '+a.highest+' '+first+' and '+b.highest+' '+second+'. ';
     return {first,result,pool:b.pool,summary};
    };
    const original=compare(prior.first),other=compare(prior.first==='saved'?'visible':'saved');
    const swap=q==='swap priorities';
    const detail=original.result&&other.result?slots.filter(s=>original.result[s.index]!==other.result[s.index])
     .map(s=>original.result[s.index].slice(4)+' to '+other.result[s.index].slice(4)).join(', '):null;
    const contrast=detail===null?other.pool.length+' combinations after reversing. ':
     detail?'Changes, '+detail+'. ':'The same studies fit both orders. ';
    const message=original.summary+other.summary+contrast+(swap?
     'Priorities reversed. '+(other.result?'Say “use that fit” to draft it.':'Please choose the periods individually.'):
     'Your priorities are unchanged.');
    owner.periodFit={...prior,...(swap?other:{}),message,slot:null,repair:null};
    return {message};
   }
   if(prefer&&prior.pool.length){
    const base=owner.base||owner.focus?.base||'show '+(owner.market.startsWith('nasdaq ')?'nas100':owner.market)+' '+frame;
    const source=prefer==='visible'?(live?.base===base&&live.studies):(studyGoal?.frame===frame&&studyGoal.steps);
    if(!source)return {message:'I can’t verify those studies at this interval. Please compare again.'};
    const {highest,pool}=rankChoices(prior.pool,slots,source);
    const result=pool.length===1?pool[0]:null;
    const matches=highest+' of '+slots.length+' choices match '+(prefer==='visible'?'the visible chart':'your saved goal');
    const message=matches+' within '+prior.cap+' minutes per study. '+(result?
     slots.map(s=>result[s.index].slice(4)).join(', ')+'. Say “use that fit” to draft it.':
     pool.length+' combinations still tie. Please choose the periods or give another preference.');
    owner.periodFit={...prior,first:prior.first||prefer,pool,result,message,slot:null,repair:null,[prefer]:prefer==='visible'?
     {base:live.base,panel:live.panel,layout:live.layout}:studyGoal};
    return {message};
   }
   if(q!=='use that fit'){
    owner.periodFit=prior;
    return {message:'The time limit is still active. Choose one period or say “drop the time limit.”'};
   }
  }
  if(prior&&q==='drop the time limit')return {message:'Time limit removed. '+slots[0].choice.prompt};
  if(prefer||reverse)return {message:'Please find a feasible time limit first. No draft started.'};
  if(!request){
   if(q==='use that fit'){
    if(prior?.result)return {steps:prior.result};
    if(prior)owner.periodFit=prior;
    return {message:'Please compare the choices and pick a unique fit first.'};
   }
   return null;
  }
  const n=/^[1-9]\d{0,5}$/.test(request[1])?Number(request[1]):wholeWords(request[1]);
  const cap=n*(request[2].startsWith('hour')?60:1),unit=sampleUnits[frame];
  if(!unit||!cap||!Number.isSafeInteger(cap)||owner.saved||owner.assignment||
    slots.some(s=>!s.choice)||parts.some(p=>p&&missingStudy(p))||parts.filter(p=>!p).length!==slots.length){
   if(prior)owner.periodFit=prior;
   return {message:'I need a positive time limit, a chart interval and known alternatives for every unfinished study.'};
  }
  const pins=prior?.pins||[];
  const span=step=>step.startsWith('add ')?Number(step.split(' ')[2])*unit:0;
  let minimum=Infinity,count=0,best=null;
  const allowed=slots.map(()=>new Set()),pool=[];
  // Seven binary choices at most. Treat the limit as a ceiling per study.
  function visit(i,steps){
   if(i===slots.length){
    if(!pins.every(p=>p.index===null?slots.some(s=>steps[s.index]===p.step):steps[p.index]===p.step))return;
    const longest=Math.max(...steps.map(span));
    minimum=Math.min(minimum,longest);
    if(longest<=cap){
     count++;best=steps;pool.push(steps);
     slots.forEach(({index},j)=>allowed[j].add(steps[index].slice(4)));
    }
    return;
   }
   const {choice,index}=slots[i];
   for(const step of choice.steps){
    if(steps.includes(step))continue;
    const next=steps.slice();next[index]=step;
    visit(i+1,next);
   }
  }
  visit(0,parts);
  let message='At '+cap+' minutes per study, ';
  if(!count)message+=Number.isFinite(minimum)?
   'no combination fits. The smallest limit that avoids duplicates is '+minimum+' minutes.':
   'every combination repeats a study. Please change a period.';
  else if(count===1)message+='only one combination fits. '+slots.map(({index})=>best[index].slice(4)+' covers '+span(best[index])+' minutes').join('. ')+'. Say “use that fit” to draft it.';
  else message+=count+' combinations fit. '+slots.map(({index},j)=>
   'Step '+(index+1)+', '+[...allowed[j]].join(' or ')).join('. ')+'. Please choose the periods individually.';
  if(pins.length)message='Keeping '+pins.map(p=>p.step.slice(4)).join(', ')+'. '+message;
  let ranked=pool;
  if(count&&prior?.first){
   for(const source of prior.first==='visible'?[live?.studies,prior.saved?.steps]:[prior.saved?.steps,live?.studies])
    if(source)ranked=rankChoices(ranked,slots,source).pool;
   if(count>1)message=message.replace('Please choose the periods individually.',ranked.length===1?
    'With your preferences, '+slots.map(s=>ranked[0][s.index].slice(4)).join(', ')+'. Say “use that fit” to draft it.':
    ranked.length+' combinations still tie with your preferences.');
  }
  owner.periodFit={message,result:ranked.length===1?ranked[0]:null,cap,pool:ranked,feasible:pool,signature:signature(),
   pins,first:prior?.first,saved:prior?.saved,visible:prior?.visible,beforePin:prior?.cap===cap?prior.beforePin:prior};
  return {message};
 }
 function periodAlternatives(draft,q,focus,intent){
  const pair=q.split(' or ');
  if(pair.length>1)delete draft.alternatives;
  if(pair.length===2&&q.length<=90){
   const a=draftPeriod(pair[0],focus),b=a&&draftPeriod(pair[1],a.name);
   if(a&&b&&a.name===b.name&&a.topic!==b.topic&&
      draft.slots.filter(slot=>slot.name===a.name).length===1){
    const values=[a,b].map(v=>v.topic.split(' ')[1]);
    const steps=values.map(n=>'add '+a.name.toLowerCase()+' '+n);
    if(values.some(n=>Number(n)>500)||steps.some(s=>draft.parts.includes(s)||draft.skipped?.includes(s))){
     pendingStudy=draft;
     return {message:'Both periods must be available and between 1 and 500. Please give the intended period.'};
    }
    draft.alternatives=makePeriodChoice(a.name,values);
   }
  }
  const choice=draft.alternatives;
  if(!choice&&q==='use that fit'){
   pendingStudy=draft;
   return {message:'There’s no current fit. Please give the alternatives again.'};
  }
  if(!choice)return null;
  const slot=draft.slots.find(s=>s.name===choice.name);
  const fit=fitPeriodChoices(draft,draft.parts,[{...slot,choice}],draft.base.split(' ')[2],q,intent);
  if(fit?.message){pendingStudy=draft;return fit;}
  if(fit?.steps){delete draft.alternatives;return {answer:fit.steps[slot.index].slice(4)};}
  const result=periodResponse(choice,q,draft,intent==='retryPrompt'||pair.length===2);
  if(result.message)pendingStudy=draft;
  else if(result.neither)return requestPeriods(draft);
  else delete draft.alternatives;
  return result;
 }
 function periodResponse(choice,q,draft,repeat=false){
  const {name,values,steps,prompt}=choice;
  const retain=prefix=>({message:prefix+prompt});
  if(q==='how much time does each cover'){
   const unit=sampleUnits[draft.base?.split(' ')[2]];
   if(!unit)return retain('I need a chart interval to compare the spans. ');
   const spans=values.map(n=>{
    const minutes=Number(n)*unit,hours=Math.floor(minutes/60),rest=minutes%60;
    return n+' bars cover '+[hours&&hours+(hours===1?' hour':' hours'),rest&&rest+(rest===1?' minute':' minutes')].filter(Boolean).join(' and ');
   });
   return retain('In chart time, '+spans.join('. ')+'. Session breaks can change elapsed time. ');
  }
  if(q==='which matches my chart'||q==='which matches my saved goal'){
   const live=q==='which matches my chart'?currentChart(true):null;
   const source=live&&live.base===draft.base&&(!draft.visible||live.panel===draft.panel)?live.studies:
    q==='which matches my saved goal'&&studyGoal&&studyGoal.frame===draft.base?.split(' ')[2]?studyGoal.steps:null;
   if(!source)return retain('I can’t verify that source at this interval. ');
   const matched=values.filter((_,i)=>source.includes(steps[i]));
   return retain(matched.length===1?'Only '+matched[0]+' matches. ':matched.length?'Both match. ':'Neither matches. ');
  }
  if(repeat||/^(?:yes|both|either)$/.test(q))return retain('');
  if(q==='neither')return {neither:true};
  const index=/^(?:the )?(first|second)(?: one)?$/.exec(q);
  const period=draftPeriod(q,name);
  const value=index?values[index[1]==='first'?0:1]:period?.name===name&&period.topic.split(' ')[1];
  if(!values.includes(value))return retain('Please choose one or say neither. ');
  return {answer:name.toLowerCase()+' '+value};
 }
 function uncertainDigits(text){
  return /^digits (?:\S+ ){0,2}\S+$/.test(text)&&
   text.slice(7).split(' ').every(s=>/^(?:to|too|for|won|ate|o|oh|\d)$/.test(s)||numerals.slice(0,10).includes(s))&&
   /\b(?:to|too|for|won|ate)\b/.test(text);
 }
 function recoverPeriods(draft,entries,values){
  // Keep partial replies only if every assignment maps to one unique slot.
  const slots=draft.slots.slice(),parts=draft.parts.slice(),kept=[];
  const unclear=new Set();
  let retry;
  for(const [i,entry] of entries.entries()){
   const named=/^([eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) (.+)$/.exec(entry);
   if(!named)return null;
   const name=named[1].replace(/ /g,'').toUpperCase();
   if(unclear.has(name)||slots.filter(slot=>slot.name===name).length!==1)return null;
   const value=values[i];
   if(!value){
    unclear.add(name);
    if(uncertainDigits(named[2]))continue;
    const raw=named[2].replace(/^digits /,'');
    if(retry||!periodFragment(raw)||!raw.split(/[ -]+/).some(w=>/^\d/.test(w)||numerals.includes(w)||tens.indexOf(w)>=2))return null;
    retry=name;
    continue;
   }
   const step=draftStep('add '+value.topic.toLowerCase());
   if(!step||parts.includes(step)||draft.skipped?.includes(step))return null;
   const [slot]=slots.splice(slots.findIndex(slot=>slot.name===name),1);
   parts[slot.index]=step;
   kept.push(value.topic.replace(name,name.split('').join(' ')));
  }
  if(!kept.length||!unclear.size)return null;
  if(unclear.size>1){
   const prompt=requestPeriods(periodEdit(draft,{parts,slots}));
   return {message:'I kept '+kept.join(', ')+'. '+prompt.message};
  }
  retry=retry||[...unclear][0];
  pendingStudy=periodEdit(draft,{parts,slots,defining:false,retryName:retry});
  return {message:'I kept '+kept.join(', ')+' in the unfinished setup. Which whole period should I use for '+retry.split('').join(' ')+'?'};
 }
 function savedPeriodChoices(draft,scale){
  const target=draft.base.split(' ')[2],chosen=[];
  for(const name of new Set(draft.slots.map(slot=>slot.name))){
   const prefix='add '+name.toLowerCase()+' ';
   const matches=studyGoal.steps.filter(step=>step.startsWith(prefix)).map(step=>{
    const value=Number(step.slice(prefix.length));
    const n=scale?value*sampleUnits[studyGoal.frame]/sampleUnits[target]:value;
    return Number.isInteger(n)&&n>=1&&n<=500?prefix+n:null;
   });
   if(matches.includes(null))return {error:'The saved '+name+' needs a fractional period or exceeds 500 bars. Nothing copied.'};
   const available=matches.filter(step=>!draft.parts.includes(step)&&!draft.skipped?.includes(step));
   if(!available.length)continue;
   if(available.length!==1||draft.slots.filter(slot=>slot.name===name).length!==1)
    return {error:'I can’t match '+name+' uniquely. Please give its period. Nothing copied.'};
   chosen.push(available[0].slice(4));
  }
  return chosen.length?{period:chosen.join(', ')}:{error:'No unused saved period matches an unfinished study. Nothing copied.'};
 }
 function periodSources(draft,chart){
  if(!studyGoal||studyGoal.frame!==draft.base.split(' ')[2]||!chart?.studies||chart.base!==draft.base)return null;
  const rows=[];
  for(const name of new Set(draft.slots.map(slot=>slot.name))){
   const prefix='add '+name.toLowerCase()+' ';
   const eligible=steps=>steps.filter(step=>step.startsWith(prefix)&&!draft.parts.includes(step)&&!draft.skipped?.includes(step))
    .map(step=>Number(step.slice(prefix.length)));
   const saved=eligible(studyGoal.steps),visible=eligible(chart.studies);
   const same=saved.length===1&&visible.length===1&&saved[0]===visible[0];
   const summary=name.split('').join(' ')+(same?' matches at '+saved[0]:
    ', saved '+(saved.join(' or ')||'none')+', visible '+(visible.join(' or ')||'none'));
   rows.push({name,saved,visible,same,summary});
  }
  return {goal:studyGoal,panel:chart.panel,layout:chart.layout,rows};
 }
 const sourceReply=/^(?:use )?(?:saved|visible) (?:[eswh] ?m ?a|a ?t ?r|r ?s ?i)(?: and (?:saved|visible) (?:[eswh] ?m ?a|a ?t ?r|r ?s ?i))*$/;
 function askEdit(edit){
  pendingEdit=edit;
  const {name,matches,next}=edit.questions[0];
  const options=matches.map(step=>step.split(' ')[2]);
  if(name==='level')return {message:'Which level should become '+next.split(' ')[2]+'? '+options.join(' or ')+'? Draft unchanged.'};
  return {message:'Which '+name.split('').join(' ')+' period should become '+next.split(' ')[2]+'? '+options.join(' or ')+'? Draft unchanged.'};
 }
 function editChoice(text,question){
  const {name,matches}=question;
  const q=text.trim().toLowerCase().replace(/[.!?]$/,'').replace(/^the /,'');
  const periods=matches.map(step=>Number(step.split(' ')[2]));
  if(name==='level'){
   if(/^(higher|lower)( one)?$/.test(q)&&matches.length===2)
    return matches[periods.indexOf(q.startsWith('higher')?Math.max(...periods):Math.min(...periods))];
   const level=draftStep('mark level '+q.replace(/^level /,''));
   if(level)return matches.find(step=>step===level);
   if(!/^(first|second|third|fourth|fifth|sixth|seventh)( one)?$/.test(q))return null;
  }
  if(/^(?:longest|shortest|longer|shorter)(?: one)?$/.test(q)){
   if(/^(longer|shorter)\b/.test(q)&&matches.length!==2)return null;
   return matches[periods.indexOf(q.startsWith('long')?Math.max(...periods):Math.min(...periods))];
  }
  const ordinal=/^(first|second|third|fourth|fifth|sixth|seventh)(?: one)?$/.exec(q);
  if(ordinal)return matches['first second third fourth fifth sixth seventh'.split(' ').indexOf(ordinal[1])];
  const value=draftPeriod(q,name);
  return value&&matches.find(step=>step==='add '+value.topic.toLowerCase());
 }
 function unfinishedLevel(q,parts,lastPrice){
  const change=/^change (?:the )?level(?: (.+))? to (.+)$/.exec(q);
  const repair=/^(?:(?:no|sorry|actually),? )?i (?:meant|mean) (level )?(.+)$/.exec(q);
  if(!change&&!repair)return null;
  const next=draftStep('mark level '+(change?.[2]||repair[2]));
  const implicit=repair&&!repair[1];
  if(implicit&&(!lastPrice||!next))return null;
  const levels=parts.filter(step=>step?.startsWith('mark level '));
  const old=change?.[1]?draftStep('mark level '+change[1]):implicit?lastPrice:levels.length===1?levels[0]:null;
  if(!levels.includes(old)||!next||parts.includes(next))
   return {message:'Please give the old level and a distinct new price. Nothing changed.'};
  return {parts:parts.map(step=>step===old?next:step),next,
   message:'Changed level '+old.slice(11)+' to '+next.slice(11)+'. '};
 }
 function helpNameReply(goal,q){
  return goal?.studyHelp?.waiting&&/^([eswh] ?m ?a|r ?s ?i|a ?t ?r)$/.exec(q);
 }
 function discussedStudies(goal,q,intent){
  const help=goal.studyHelp;
  if(!help?.names.length)return null;
  const all=q==='use all missing studies';
  const use=all||q==='use the missing study';
  const mode=intent==='retryPrompt'||use?help.mode:
   q==='compare by duration'?'duration':q==='compare by bar count'?'bars':
   q==='which are visible'?'visible':q==='compare those with my saved goal'?'gap':null;
  if(!mode)return null;
  const fit=goal.periodFit;
  const prompt=fit?fitPeriodChoices(goal,goal.steps,goal.questions,goal.frame||goal.focus?.base.split(' ')[2],'','retryPrompt'):
   goal.assignment||nextGoal(goal);
  if(fit&&!goal.periodFit){delete goal.studyHelp;return prompt;}
  const report=(detail,evidence=null)=>{
   goal.studyHelp={names:help.names,mode,detail,evidence};
   return {message:detail+' '+prompt.message};
  };
  const chart=goal.focus&&currentChart(true);
  if(!chart?.studies||chart.base!==goal.focus.base||chart.panel!==goal.focus.panel)
   return report('I can’t verify the visible studies for this setup.');
  const relevant=step=>help.names.includes(step.split(' ')[1].toUpperCase());
  const visible=chart.studies.filter(relevant);
  const list=steps=>steps.map(step=>step.slice(4)).join(', ')||'none';
  if(mode==='visible')return report(use?'Compare those with your saved goal first.':'Visible among those indicators, '+list(visible)+'.');
  if(!studyGoal)return report('I need a saved study goal before comparing periods.');
  const frame=chart.base.split(' ')[2];
  if(mode==='gap'&&studyGoal.frame!==frame)
   return report('The intervals differ. Say “compare by duration” or “compare by bar count.”');
  const source=studyGoal.steps.filter(relevant);
  const project=(step,target)=>Number(step.split(' ')[2])*sampleUnits[studyGoal.frame]/sampleUnits[target];
  const exact=n=>Number.isInteger(n)&&n>=1&&n<=500;
  const conflicts=source.filter(step=>!exact(project(step,frame)));
  if(mode==='duration'&&conflicts.length){
   const alternatives=Object.keys(sampleUnits).filter(target=>source.every(step=>exact(project(step,target))));
   return report('I can’t preserve every duration. '+conflicts.map(step=>step.slice(4)+' needs '+project(step,frame)+' bars').join('. ')+
    '. Exact intervals for these studies, '+alternatives.join(', ')+'. No periods rounded.');
  }
  const saved=mode==='duration'?source.map(step=>step.replace(/\d+$/,String(project(step,frame)))):source;
  const basis=mode==='duration'?'Matching duration on '+frame+'. ':mode==='bars'?
   'Keeping bar counts. '+(source.length&&frame!==studyGoal.frame?source.map(step=>step.slice(4)+' changes from '+
    Number(step.split(' ')[2])*sampleUnits[studyGoal.frame]+' to '+Number(step.split(' ')[2])*sampleUnits[frame]+' minutes').join('. ')+'. ':''):'';
  const missing=saved.filter(step=>!visible.includes(step));
  const extra=visible.filter(step=>!saved.includes(step));
  const evidence={saved:studyGoal,layout:chart.layout,occupied:chart.occupied};
  if(!use)return report(basis+'Saved but not visible, '+list(missing)+'. Visible only, '+list(extra)+
   '. In both, '+list(saved.filter(step=>visible.includes(step)))+'.',evidence);
  if(help.evidence?.saved!==studyGoal||help.evidence.layout!==chart.layout||help.evidence.occupied!==chart.occupied)
   return report('The comparison changed. Ask me to compare again.');
  if(chart.occupied!==chart.studies.length)return report('I can’t rule out hidden or repeated studies. No selection made.');
  const question=goal.questions[0];
  if(all&&missing.length>1&&!goal.assignment&&!fit&&!goal.saved){
   const bundle=goalAnswers({...goal},missing.map(step=>step.slice(4)).join(' and '));
   if(!bundle?.steps||bundle.questions.length||bundle.steps.some(step=>!step||missingStudy(step)))
    return report('I can’t map every missing study to a unique open step. Nothing changed.',evidence);
   return {bundle};
  }
  if(missing.length!==1||fit||goal.assignment||question.level||goal.saved||goal.steps.includes(missing[0]))
   return report('I need one distinct missing study for the current question. No selection made.');
  const answer=missing[0].slice(4);
  if(question.choice?!question.choice.steps.includes(missing[0]):!spokenStudyChoice(answer,question))
   return report('The missing study doesn’t match this question. No selection made.');
  return {answer};
 }
 function goalStudyHelp(goal,q,intent){
  const last=goal.studyHelp;
  const named=helpNameReply(goal,q);
  delete goal.studyHelp;
  const term=/^(?:what is|explain|what does) ([eswh] ?m ?a|r ?s ?i|a ?t ?r)(?: stand for| do)?$/.exec(q)||
   named||
   (last&&/^(?:what about|and) ([eswh] ?m ?a|r ?s ?i|a ?t ?r)$/.exec(q));
  const comparison=/^(?:what(?:'s| is) the difference between|compare) ([eswh] ?m ?a|r ?s ?i|a ?t ?r) and ([eswh] ?m ?a|r ?s ?i|a ?t ?r)$/.exec(q);
  const relative=last?.names?.length===1&&/^compare (?:that|it) (?:with|to) ([eswh] ?m ?a|r ?s ?i|a ?t ?r)$/.exec(q);
  const repeat=last&&intent==='retryPrompt';
  const resume=last&&/^back to (?:the |my )?setup$/.test(q);
  if(!term&&!comparison&&!relative&&!repeat&&!resume&&intent!=='studyName')return null;
  const question=goal.questions[0];
  if(!question)return null;
  const fit=goal.periodFit;
  const prompt=fit?fitPeriodChoices(goal,goal.steps,goal.questions,goal.frame||goal.focus?.base.split(' ')[2],'','retryPrompt'):
   goal.assignment||nextGoal(goal);
  if(fit&&!goal.periodFit)return prompt;
  if(resume)return {message:prompt.message};
  if(repeat){goal.studyHelp=last;return {message:last.waiting?last.detail:last.detail+' '+prompt.message};}
  const names=relative?[last.names[0],relative[1]]:comparison?comparison.slice(1):term?[term[1]]:fit?
   (fit.slot&&!fit.clarify?[fit.slot]:goal.questions).map(s=>s.choice.name):
   question.choice?[question.choice.name]:question.options;
  const unique=[...new Set(names.map(s=>s.replaceAll(' ','').toUpperCase()))];
  const descriptions={
   EMA:'gives recent prices more weight, with older weights fading exponentially',
   SMA:'gives every price in the selected window equal weight',
   WMA:'gives newer prices more weight in a linear sequence',
   HMA:'combines weighted averages to reduce lag',
   ATR:'measures the size of price moves, including gaps, without indicating direction',
   RSI:'compares gains and losses on a scale from zero to one hundred'
  };
  const explain=name=>name.split('').join(' ')+' stands for '+studyNames[name]+'. It '+descriptions[name]+'.';
  const waiting=!!(!term&&!comparison&&!relative&&(goal.assignment||unique.length!==1));
  const detail=waiting?'Please name the indicator you want me to explain. '+
   (fit||goal.assignment?'Your choices are on hold.':'Study '+(question.index+1)+' is on hold.')+
   ' You can also say “back to the setup.”':unique.map(explain).join(' ');
  goal.studyHelp={waiting,names:waiting?[]:unique,detail};
  return {message:waiting?detail:detail+' '+prompt.message};
 }
 function compose(text,intent,setupStarted){
  let q=text.toLowerCase().trim().replace(/[.!?]$/,'').replace(/\s+/g,' ');
  const active=pendingStudy||pendingGoal;
  if(active&&!active.lastPrice&&!active.studyHelp&&!active.assignment&&!active.converting&&!active.defining){
   const slot=active===pendingStudy?active.slots.length===1&&active.slots[0]:
    active.questions.length===1&&active.questions[0].choice;
   if(slot)q=repairedPeriod(q,slot.name)||q;
  }
  let goalStarted=setupStarted,lastPrice,heldList,transferMode;
  if(q==='forget chart priorities'){
   chartPriorities=[];
   const offer=pendingGoal?.recommendation;
   if(offer?.criteria){delete offer.criteria;delete offer.winner;offer.repairMessage=offer.originalMessage;}
   return {message:'Cleared the chart priorities for this call.'};
  }
  if(q==='review chart priorities')return {message:chartPriorities.length?
   'For this call I favor '+chartPriorities.map(x=>priorityLabels[x]).join(', then ')+'.':'No chart priorities saved for this call.'};
  if(q==='forget study pronunciations'){
   studySounds.clear();
   return {message:'Cleared the study pronunciations for this call. Your draft is unchanged.'};
  }
  if(q==='review study pronunciations'){
   return {message:studySounds.size?'For this call, '+Array.from(studySounds,([sound,name])=>sound+' means '+name.split('').join(' ')).join(', ')+'.':'No study pronunciations saved for this call.'};
  }
  if(pendingGoal?.marketOptions){
   const saved=pendingGoal,age=Date.now()-saved.at;
   pendingGoal=null;
   if(!H.alive()||!H.onChart?.()||H.busy()||age<0||age>=30000)
    return {message:'That setup changed or expired. No draft started.'};
   if(q==='discard voice setup')return {message:'Setup discarded.'};
   if(saved.sourceGoal&&saved.sourceGoal!==studyGoal)
    return {message:'The saved goal changed. No draft started.'};
   const retry=reason=>{pendingGoal=saved;return {message:(reason?reason+' ':'')+saved.prompt};};
   const projection={saved:saved.sourceGoal,steps:saved.extras};
   const prior=saved.recommendation;
   delete saved.recommendation;
   if(saved.sourceGoal&&q==='compare those intervals'){
    const pair=intervalPair(saved.interval);
    if(!pair)return retry('Give two intervals to compare.');
    const report=pair.map(frame=>{
     const exact=projectSaved(projection,frame,true);
     return frame+(exact.error?' cannot keep duration because '+exact.error:' keeps duration with '+exact.labels)+'.';
    });
    return retry(report.join(' ')+(saved.unresolved?' This is provisional until the other studies are confirmed.':''));
   }
   const policy=saved.sourceGoal&&/ keeping (duration|bar counts)$/.exec(q);
   const answer=(policy?q.slice(0,policy.index):q).replace(/^(?:i meant|use) /,'');
   let selectedFrame;
   const fits=frame=>!saved.interval||spokenInterval(saved.interval)===frame||intervalPair(saved.interval)?.includes(frame);
   const offered=market=>!saved.marketOptions.length||saved.marketOptions.includes(market);
   const explain=q==='why that setup'||q==='what would change';
   const compareExact=q==='what if i keep every duration';
   const exactDraft=/^(?:draft )?(?:the )?(?:exact version|full duration plan)$/.test(q);
   const fewestDraft=/^(?:draft )?(?:the )?(?:fewest additions|minimum)$/.test(q);
   const lookup=q==='which setup needs the fewest additions';
   const pin=/^(?:also )?keep (?:the )?duration of (.+)$/.exec(q);
   const reserve=/^leave ([a-z]+|\d{1,2}) (?:indicator )?slots? free$/.exec(q);
   const undoRule=q==='undo that constraint';
   const smaller=q==='use the smaller reserve';
   const release=/^release (?:the )?duration of (.+)$/.exec(q);
   const repeatRepair=prior?.repairs?.length&&intent==='retryPrompt';
   const rank=prior?.repairs?.length&&(q==='which leaves more room'?'free':
    q==='which keeps the most durations'?'count':q==='which changes the least time'?'drift':null);
   const pickRepair=prior?.repairs?.length&&q==='use that one';
   const remember=prior?.repairs?.length&&q==='remember that priority';
   const secondary=prior?.repairs?.length&&(q==='break ties by free slots'?'free':
    q==='break ties by preserved durations'?'count':q==='break ties by total time change'?'drift':null);
   const revise=pin||reserve||undoRule||smaller||release||repeatRepair||rank||pickRepair||remember||secondary;
   if(saved.sourceGoal&&(lookup||revise||explain||compareExact||exactDraft||fewestDraft||q==='draft that setup')){
    const chart=currentChart(true),ref=saved.chartRef;
    if(!ref||ref.origin!==speechOrigin||ref.origin!==speechPanel()||chart?.base!==ref.base||chart.panel!==ref.panel||
       !chart.studies||chart.occupied!==chart.studies.length)
     return retry('I can’t verify all the studies on the original panel.');
    const [,market,frame]=chart.base.split(' ');
    if(!offered(market)||!fits(frame))return retry('The current chart doesn’t match the setup.');
    if(saved.unresolved)return retry('Resolve the open studies before comparing additions.');
    let rules=saved.rules||{pins:[],reserve:0};
    let plan=leastChartWork(saved,chart,rules);
    if(!plan)return retry('No combination fits the available slots without duplicates.');
    if(plan.tied)return retry('Several combinations tie. Choose the market and conversion rule.');
    if(!lookup&&prior?.key!==plan.key)return retry('Please compare additions again before drafting.');
    const describe=steps=>steps.map(s=>s.replace(/^(add|mark) /,'')).join(', ');
    let recommendation=lookup?{key:plan.key}:prior;
    const report=message=>{
     saved.recommendation=recommendation;
     pendingGoal=saved;
     return {message};
    };
    if(!revise)delete recommendation.repairs;
    if(revise){
     let next;
     if(repeatRepair)return report(recommendation.repairMessage);
     const repairs=recommendation.repairs||[];
     if(rank)return report(rankChartRepairs(recommendation,[rank]));
     if(remember||secondary){
      const criteria=recommendation.criteria;
      if(!criteria)return report('Compare the choices by space or duration first.');
      if(secondary)return report(rankChartRepairs(recommendation,[...new Set([...criteria,secondary])]));
      chartPriorities=criteria.slice();
      return report('For this call I’ll favor '+criteria.map(x=>priorityLabels[x]).join(', then ')+'.');
     }
     const winner=pickRepair&&repairs.find(item=>item.key===recommendation.winner);
     if(pickRepair&&!winner)return report('I need a specific choice. '+recommendation.repairMessage);
     delete recommendation.repairs;
     delete recommendation.repairMessage;
     delete recommendation.winner;
     delete recommendation.criteria;
     let approved;
     if(winner||smaller||release){
      const period=release&&draftPeriod(release[1]);
      const step=period&&'add '+period.topic.toLowerCase();
      approved=winner||repairs.find(item=>smaller?item.release===null:step&&item.release===step);
      if(!approved)return report('I couldn’t verify that alternative. Previous plan unchanged.');
      next=approved.candidate;
     }else if(pin){
      const period=draftPeriod(pin[1]),step=period&&'add '+period.topic.toLowerCase();
      if(!step||!studyGoal.steps.includes(step))return report('Name the saved study and original period. Nothing changed.');
      if(rules.pins.includes(step))return report('That duration is already protected.');
      next={...rules,pins:[...rules.pins,step]};
     }else if(reserve){
      const slots=Number(reserve[1])||wholeWords(reserve[1]);
      if(!Number.isInteger(slots)||slots<1||slots>11)return report('Choose one to eleven slots. Nothing changed.');
      if(slots===rules.reserve)return report('That space is already reserved.');
      next={...rules,reserve:slots};
     }else{
      next=saved.ruleHistory?.at(-1);
      if(!next)return report('No constraint to undo.');
     }
     const revised=leastChartWork(saved,chart,next);
     if(approved&&revised?.key!==approved.key)return retry('Please compare additions again before drafting.');
     if(!revised){
      const relaxed=leastChartWork(saved,{...chart,occupied:0},{...next,reserve:0});
      const short=relaxed&&chart.occupied+next.reserve+relaxed.parts.filter(s=>s.startsWith('add ')).length-11;
      const reason=short>0?'Short by '+short+' indicator slot'+(short===1?'':'s')+'.':'That would require fractional, oversized or duplicate periods.';
      const options=undoRule?[]:chartWorkRepairs(saved,chart,rules,next,short);
      if(!options.length)return report(reason+' Previous plan unchanged.');
      recommendation.repairs=options;
      recommendation.originalMessage=recommendation.repairMessage=reason+' To fit the request, you could '+options.map(x=>x.label).join(' or ')+'. Previous plan unchanged.';
      if(chartPriorities.length&&options.length>1)
       recommendation.repairMessage=reason+' I compared the options using your priorities. '+rankChartRepairs(recommendation,chartPriorities)+' Previous plan unchanged.';
      return report(recommendation.repairMessage);
     }
     if(revised.tied)return report('Several plans tie under that constraint. Previous plan unchanged.');
     saved.ruleHistory=undoRule?saved.ruleHistory.slice(0,-1):[...(saved.ruleHistory||[]),rules].slice(-7);
     rules=saved.rules=next;
     plan=revised;
     recommendation={key:plan.key};
    }
    const limits=(rules.pins.length?'Protected durations for '+describe(rules.pins)+'. ':'')+
     (rules.reserve?'Reserved slots: '+rules.reserve+'. ':'');
    if(explain){
     const changes=studyGoal.steps.flatMap((s,i)=>{
      const before=Number(s.split(' ')[2])*sampleUnits[studyGoal.frame];
      const after=Number(plan.steps[i].split(' ')[2])*sampleUnits[frame];
      return before===after?[]:[s.slice(4)+' goes from '+before+' to '+after+' chart minutes'];
     });
     return report('I minimized additions first, then kept as many durations as possible. '+
      (changes.length?changes.join('. ')+'.':'Every saved study keeps its nominal duration.'));
    }
    let parts=plan.parts;
    if(compareExact||exactDraft){
     const exact=projectSaved(projection,frame,true);
     if(exact.error)return report('I can’t keep every duration because '+exact.error+'.');
     parts=exact.steps.concat(saved.extras).filter(s=>!chart.studies.includes(s));
     const shortage=chart.occupied+rules.reserve+parts.filter(s=>s.startsWith('add ')).length-11;
     if(shortage>0)return report('Keeping every duration needs '+shortage+' more free indicator slots.');
     if(!parts.length)return report('The current chart already covers every duration. No additions needed.');
     if(compareExact){
      recommendation.exact=parts.length!==plan.parts.length;
      return report('Keeping every duration takes '+parts.length+' addition'+(parts.length===1?'':'s')+
       (recommendation.exact?' instead of '+plan.parts.length:'')+'. Add '+describe(parts)+'.');
     }
     if(!recommendation.exact&&parts.length!==plan.parts.length)return report('Compare the cost of keeping every duration first.');
    }
    if(!parts.length)return report(limits+'The current chart already covers that combination. No additions needed.');
    if(q==='draft that setup'||exactDraft||fewestDraft){
     if(q==='draft that setup'&&recommendation.exact)return report('Which draft? Choose minimum or exact version.');
     const result=finishPeriods(chart.base,parts,'',chart.panel);
     voiceSetup.origin.legend=chart.layout;
     voiceSetup.origin.goal=studyGoal;
     return result;
    }
    saved.recommendation=recommendation;
    const reused=plan.steps.filter(s=>chart.studies.includes(s));
    pendingGoal=saved;
    return {message:limits+'On '+market+' '+frame+', '+(reused.length?'reuse '+describe(reused)+'. ':'')+
     'Add '+describe(plan.parts)+'. This preserves '+plan.count+' of '+studyGoal.steps.length+' saved durations. You can request a draft or name another market.'};
   }
   if(/^(?:this|current|the current) chart$/.test(answer)){
    const ref=saved.chartRef,chart=currentChart();
    if(!ref||ref.origin!==speechOrigin||ref.origin!==speechPanel()||chart?.base!==ref.base||chart.panel!==ref.panel)
     return retry('I can’t verify the original panel.');
    const [,market,frame]=chart.base.split(' ');
    if(!offered(market)||!fits(frame))return retry('The current chart doesn’t match the setup.');
    selectedFrame=frame;
    q='set up this chart with '+saved.body;
   }else{
    const reply=spokenMarket(answer);
    const market=reply&&(reply[1].startsWith('nasdaq ')?'nas100':reply[1]);
    if(!market||!offered(market))return retry();
    const frame=reply[2]&&spokenInterval(reply[2]);
    if(reply[2]&&!frame)return retry();
    if(frame&&!fits(frame))return retry('That interval conflicts with your original request.');
    const interval=frame||saved.interval;
    selectedFrame=interval&&spokenInterval(interval);
    q='set up '+market+(interval?' '+interval:'')+' with '+saved.body;
   }
   if(policy){
    if(!selectedFrame)return retry('Include one interval with the market.');
    if(saved.unresolved)return retry('Choose the market first so I can check the remaining studies.');
    transferMode=policy[1]==='duration'?'duration':'counts';
    const proposed=projectSaved(projection,selectedFrame,transferMode==='duration');
    if(proposed.error)return retry('That choice won’t work because '+proposed.error+'.');
   }
   goalStarted=saved.at;
  }
  if(pendingGoal?.stem){
   const saved=pendingGoal,age=Date.now()-saved.at;
   const chart=saved.active&&currentChart();
   pendingGoal=null;
   if(!H.alive()||H.busy()||!H.onChart?.()||age<0||age>=30000||
      saved.active&&(!chart||chart.base!==saved.base||chart.panel!==saved.panel))
    return {message:'That setup changed or expired. No draft started.'};
   if(q==='discard voice setup')return {message:'Setup discarded.'};
   const back=/^(?:undo my last (?:choice|answer)|go back)$/.test(q);
   const forward=/^redo my last (?:choice|answer)$/.test(q);
   if(saved.prefix&&(back||forward)){
    const past=saved.pastLists||[],future=saved.futureLists||[];
    const prefix=back?past.at(-1):future.at(-1);
    if(!prefix){
     pendingGoal=saved;
     return {message:'Nothing to '+(back?'undo':'redo')+'. '+saved.prompt};
    }
    const prompt=holdStudyList(prefix+' and',saved);
    if(!prompt)return {message:'Please repeat the setup. No draft started.'};
    pendingGoal.pastLists=back?past.slice(0,-1):[...past,saved.prefix];
    pendingGoal.futureLists=back?[...future,saved.prefix]:future.slice(0,-1);
    return {message:prompt};
   }
   const past=saved.pastStems||[],future=saved.futureStems||[];
   if(back||forward){
    const stack=back?past:future,stem=stack.at(-1);
    if(!stem){
     pendingGoal=saved;
     return {message:'Nothing to '+(back?'undo':'redo')+'. '+saved.prompt};
    }
    const prompt='Which studies or levels should I add to '+setupLead.exec(stem)[1]+'?';
    pendingGoal={...saved,stem,prompt,pastStems:back?past.slice(0,-1):[...past,saved.stem],
     futureStems:back?[...future,saved.stem]:future.slice(0,-1)};
    return {message:prompt};
   }
   if(intent==='retryPrompt'||intent==='more'){pendingGoal=saved;return {message:saved.prompt};}
   goalStarted=saved.at;
   if(saved.prefix){
    if(/^(?:what do you have so far|read the unfinished setup)$/.test(q)){
     pendingGoal=saved;return {message:saved.prompt};
    }
    const edit=inspectHeldList(saved,q)||editHeldList(saved,q);
    if(edit)return edit;
    heldList=saved;
    q=/^(?:finish the list|just those|nothing else)$/.test(q)?saved.prefix:
     saved.prefix+' and '+q.replace(/^and /,'');
   }else q=continueSetup(saved.stem,q);
   const moreStudies=holdStudyList(q,saved);
   if(moreStudies)return {message:moreStudies};
   const revised=setupStem(q);
   if(revised){
    const prompt='Which studies or levels should I add to '+setupLead.exec(revised)[1]+'?';
    pendingGoal=revised===saved.stem?saved:{...saved,stem:revised,prompt,
     pastStems:[...past,saved.stem].slice(-7),futureStems:[]};
    return {message:prompt};
   }
  }
  const marketQuestion=askSetupMarket(q,goalStarted);
  if(marketQuestion)return marketQuestion;
  let parsedSetup;
  if(pendingGoal?.intervalGoal){
   const offer=pendingGoal,goal=offer.intervalGoal,age=Date.now()-offer.at;
   pendingGoal=null;
   if(!H.alive()||!H.onChart?.()||H.busy()||age<0||age>=30000||goal.saved&&goal.saved!==studyGoal)
    return {message:'That setup changed or expired. No draft started.'};
   if(q==='discard voice setup')return {message:'Setup discarded.'};
   if(intent==='retryPrompt'||/^(?:yes|either|both)$/.test(q)){
    pendingGoal=offer;return {message:offer.partialFrame.prompt};
   }
   if(/^(?:what is still missing|what do you have so far|read the unfinished setup)$/.test(q)){
    const known=goal.steps.filter(step=>step&&!missingStudy(step));
    if(goal.saved)known.unshift('saved studies from '+goal.saved.frame);
    const gaps=openGoalSlots(goal).map(slot=>'step '+(slot.index+1)+' '+(slot.level?'price':slot.choice?slot.choice.name+' period choice':slot.period?slot.options[0]+' period':'indicator name'));
    pendingGoal=offer;
    return {message:'For '+goal.market+(known.length?', I have '+known.join(', '):'')+'. Still missing, chart interval'+
     (gaps.length?', '+gaps.join(', '):'')+'. '+offer.partialFrame.prompt};
   }
   const reply=q.replace(/^i meant /,'');
   const leading=/^(.{1,35}?)(?:, | and | with )(.+)$/.exec(reply);
   const first=leading&&spokenInterval(leading[1]);
   if(first||/^.+ on .+$/.test(reply)){
    const candidate={...goal};
    const bundle=goalAnswers(candidate,first?leading[2]+' on '+first:reply,true);
    if(bundle?.ambiguous&&candidate.assignment?.frame){
     pendingGoal=candidate;
     return bundle;
    }
    if(!bundle?.frame||bundle.message){
     pendingGoal=offer;
     return {message:'I couldn’t verify all those details. Nothing changed. '+offer.partialFrame.prompt};
    }
    Object.assign(goal,bundle);
   }else{
    const corrected=clarifyInterval(offer,reply);
    if(offer.partialFrame){pendingGoal=offer;return {message:offer.partialFrame.prompt};}
    goal.frame=spokenInterval(corrected);
    goal.frameChoices=intervalPair(corrected);
    if(!goal.frame&&!goal.frameChoices)return {message:'I couldn’t verify the interval. No draft started.'};
   }
   goalStarted=offer.at;
   parsedSetup={goal};
  }else parsedSetup=parseSpokenSetup(q,goalStarted,!heldList);
  if(parsedSetup?.intervalOffer){
   pendingGoal=parsedSetup.intervalOffer;
   return {message:pendingGoal.partialFrame.prompt};
  }
  if(transferMode&&parsedSetup?.goal?.saved)parsedSetup.goal.mode=transferMode;
  if(heldList&&!parsedSetup?.goal){
   pendingGoal=heldList;
   return {message:'I couldn’t verify that addition. List unchanged. '+heldList.prompt};
  }
  const spokenGoal=parsedSetup?.goal?nextGoal(parsedSetup.goal):parsedSetup;
  if(spokenGoal?.message)return spokenGoal;
  if(spokenGoal)q=spokenGoal.request;
  if(pendingGoal){
   const offer=pendingGoal,age=Date.now()-offer.at;
   const live=offer.focus&&currentChart();
   if(!H.alive()||!H.onChart?.()||H.busy()||age<0||age>=30000||
      offer.focus&&(live?.base!==offer.focus.base||live.panel!==offer.focus.panel)){
    pendingGoal=null;return {message:'That setup changed or expired. No draft started.'};
   }
   if(offer.saved&&offer.saved!==studyGoal){
    pendingGoal=null;return {message:'The saved goal changed. No draft started.'};
   }
   if(!offer.frame&&!offer.focus&&!offer.questions.length&&!offer.converting&&!offer.frameChoices){
    if(intent!=='retryPrompt'&&!/^(?:yes|either|both|what is still missing|what do you have so far|read (?:the )?unfinished setup)$/.test(q)){
     q=clarifyInterval(offer,q);
     if(offer.partialFrame)return nextGoal(offer);
    }
    const pair=intervalPair(q);
    if(pair){offer.frameChoices=pair;return nextGoal(offer);}
   }
   const priorMix=offer.frameMix;
   delete offer.frameMix;
   if(offer.frameChoices&&offer.pinHistory?.length&&/^(?:undo my last (?:choice|answer)|go back|undo that constraint)$/.test(q)){
    const previous=offer.pinHistory.pop();
    const action=previous.frames?'Interval choices restored. ':previous.length>offer.framePins.length?'Duration requirement restored. ':'Last duration requirement removed. ';
    if(previous.frames)offer.frameChoices=previous.frames;
    else offer.framePins=previous;
    const comparison=compareFrameMixes(offer);
    offer.frameMix=comparison.key;
    return {message:action+comparison.message};
   }
   if(offer.frameChoices&&q==='discard voice setup'){
    pendingGoal=null;
    return {message:'Interval choices cleared. No draft started.'};
   }
   if(offer.frameChoices&&!/^(?:(?:undo|redo) my last (?:choice|answer)|go back)$/.test(q)){
    const pair=offer.frameChoices;
    if(offer.framePins?.length&&q==='what can i relax')return durationRepairs(offer);
    const swap=/^replace (.+?) with (.+)$/.exec(q);
    if(offer.framePins?.length&&swap){
     const original=spokenInterval(swap[1]),target=spokenInterval(swap[2]);
     if(!pair.includes(original)||!target||pair.includes(target)||!mixedProjection(offer,target,[],offer.framePins))
      return {message:'I need one offered interval and a different interval that meets all requirements. Nothing changed.'};
     offer.pinHistory=[...(offer.pinHistory||[]),{frames:pair}].slice(-16);
     offer.frameChoices=pair.map(frame=>frame===original?target:frame);
     const comparison=compareFrameMixes(offer);
     offer.frameMix=comparison.key;
     return {message:comparison.message};
    }
    if(offer.framePins?.length&&q==='which other intervals work'){
     const other=Object.keys(sampleUnits).filter(f=>!pair.includes(f)&&mixedProjection(offer,f,[],offer.framePins));
     return {message:other.length?'Other intervals that meet every requirement, '+other.join(', ')+'. Nothing changed.':
      'No other supported interval meets those requirements. Nothing changed.'};
    }
    const relax=/^relax (?:the duration of )?(.+)$/.exec(q);
    if(offer.saved&&relax){
     const period=draftPeriod(relax[1]);
     const step=period&&'add '+period.topic.toLowerCase();
     if(!offer.framePins?.includes(step))return {message:'Name one required study and its saved period. Nothing changed.'};
     offer.pinHistory=[...(offer.pinHistory||[]),offer.framePins].slice(-16);
     offer.framePins=offer.framePins.filter(s=>s!==step);
     const comparison=compareFrameMixes(offer);
     offer.frameMix=comparison.key;
     return {message:'Released the duration requirement for '+step.slice(4)+'. '+comparison.message};
    }
    const protect=/^(?:also )?keep (?:the )?duration of (.+)$/.exec(q);
    if(offer.saved&&protect){
     if(offer.questions.length||offer.steps.some(s=>!s||missingStudy(s)))
      return {message:'Choose an interval and finish the open studies before setting a duration requirement. '+nextGoal(offer).message};
     const period=draftPeriod(protect[1]);
     const step=period&&'add '+period.topic.toLowerCase();
     if(!step||!offer.saved.steps.includes(step))
      return {message:'Name the saved indicator and its original period. Nothing changed.'};
     if(!offer.framePins?.includes(step)){
      offer.pinHistory=[...(offer.pinHistory||[]),offer.framePins||[]].slice(-16);
      offer.framePins=[...(offer.framePins||[]),step];
     }
    }
    if(/^(?:review my choices|what have i chosen so far)$/.test(q))return goalReview(offer);
    const compareFrames=/^(?:compare those intervals|how much time does each cover)$/.test(q);
    const preserve=/^use the (one|faster one|slower one) that keeps (?:my |all )?durations?$/.exec(q);
    let frame=intervalAnswer(pair,q);
    const ordinalMix=priorMix&&/^(?:the )?(first|second)(?: one)?$/.exec(q);
    const pickMix=/^use (that|the first|the second) mix$/.exec(q)||(ordinalMix&&[q,'the '+ordinalMix[1]]);
    if(offer.saved&&(offer.framePins?.length||pickMix||/^(?:which keeps the most durations|compare the mixes)$/.test(q)||priorMix&&intent==='retryPrompt')){
     const comparison=compareFrameMixes(offer);
     const choice=pickMix?.[1];
     const index=choice==='the first'?0:choice==='the second'?1:comparison.winners.length===1?comparison.winners[0]:-1;
     const plan=comparison.plans[index];
     if(!pickMix||!plan||comparison.open||priorMix!==comparison.key||intent==='retryPrompt'){
      if(!comparison.open)offer.frameMix=comparison.key;
      return {message:comparison.message};
     }
     frame=pair[index];offer.mode='mix';offer.mix=plan;
    }else if(offer.saved&&(compareFrames||preserve||/^which (?:one )?keeps (?:my |all )?durations?$/.test(q))){
     const projections=pair.map(f=>projectSaved(offer,f,true));
     const open=offer.questions.length||offer.steps.some(s=>!s||missingStudy(s));
     const report=pair.map((f,i)=>{
      const projected=projections[i];
      const counts=projectSaved(offer,f,false);
      const duration=projected.error?'cannot keep every duration because '+projected.error:'keeps durations with '+projected.labels;
      const extras=offer.steps.filter(s=>/^add [a-z]+ \d+$/.test(s)).map(s=>s.slice(4)+' spans '+Number(s.split(' ')[2])*sampleUnits[f]+' chart minutes');
      return f+' '+duration+(counts.error?'. Keeping bar counts fails because '+counts.error:'')+'.'+(extras.length?' '+extras.join(', ')+'.':'');
     }).join(' ');
     const exact=pair.filter((_,i)=>!projections[i].error);
     const preference=preserve&&preserve[1]!=='one'?intervalAnswer(pair,preserve[1]):null;
     const selected=preference||exact.length===1&&exact[0];
     if(!preserve||open||!exact.includes(selected)||intent==='retryPrompt'){
      const reason=open?' Extra choices are unfinished, so this comparison is provisional.':
       exact.length===2?' Both fit.':!exact.length?' Neither fits exactly.':'';
      return {message:report+reason+' '+nextGoal(offer).message};
     }
     frame=selected;
     offer.mode='duration';
    }else if(compareFrames){
     const periods=offer.steps.filter(step=>/^add [a-z]+ \d+$/.test(step));
     const lines=pair.map(frame=>{
      const minutes=sampleUnits[frame];
      const span=n=>n+(n===1?' minute':' minutes');
      const spans=periods.map(step=>step.slice(4)+' spans '+span(Number(step.split(' ')[2])*minutes));
      return frame+' has '+span(minutes)+' per bar'+(spans.length?', '+spans.join(', '):'')+'.';
     });
     return {message:lines.join(' ')+' These are chart minutes before session breaks. '+nextGoal(offer).message};
    }
    if(!frame||intent==='retryPrompt')return nextGoal(offer);
    offer.priorAnswers=[...(offer.priorAnswers||[]),goalSnapshot(offer)].slice(-12);
    offer.laterAnswers=[];offer.frame=frame;offer.frameChoices=null;
    pendingGoal=null;
    const result=nextGoal(offer);
    if(result.message)return result;
    goalStarted=offer.at;q=result.request;
   }
  }
  if(pendingGoal){
   const offer=pendingGoal;
   // Spoken ordinals after a comparison can refer to the explanation or to a
   // period. Resolve the referent before passing any answer to the chart planner.
   const review=discussedStudies(offer,q,intent);
   if(review?.message)return review;
   if(review?.answer){q=review.answer;delete offer.studyHelp;}
   const discussed=offer.studyHelp?.names;
   const reference=discussed?.length===2&&/^(?:use )?(?:the )?(first|second)(?: (one|indicator|period))?$/.exec(q);
   if(reference){
    const question=offer.questions[0],fit=offer.periodFit;
    const name=discussed[reference[1]==='first'?0:1];
    const current=fit?fitPeriodChoices(offer,offer.steps,offer.questions,offer.frame||offer.focus?.base.split(' ')[2],'','retryPrompt'):
     offer.assignment||nextGoal(offer);
    if(fit&&!offer.periodFit){delete offer.studyHelp;return current;}
    const retain=detail=>{
     offer.studyHelp={names:discussed,waiting:false,detail};
     return {message:detail+' '+current.message};
    };
    if(offer.assignment||fit?.clarify)return retain('Please give the step number first.');
    if(question.choice){
     if(reference[2]!=='period')return retain('You compared '+discussed.join(' and ')+'. Say “the '+reference[1]+' period” to choose a period, or ask me to explain '+name+'.');
     q='the '+reference[1]+' one';
    }else if(reference[2]==='period'||!question.options.includes(name)){
     return retain('That selection isn’t offered for this step.');
    }else q=name.toLowerCase();
    delete offer.studyHelp;
   }
   const help=goalStudyHelp(offer,q,intent);
   if(help)return help;
   const beforeAnswer=!offer.converting&&goalSnapshot(offer);
   let selectedAnswers=review?.bundle;
   if(offer.questions[0]?.choice&&!offer.assignment){
    const fit=fitPeriodChoices(offer,offer.steps,offer.questions,offer.frame||offer.focus?.base.split(' ')[2],q,intent);
    if(fit?.message)return fit;
    if(fit?.steps)selectedAnswers={steps:fit.steps,questions:[]};
   }
   const recordAnswer=()=>{
    offer.priorAnswers=[...(offer.priorAnswers||[]),beforeAnswer].slice(-12);
    offer.laterAnswers=[];
   };
   if(beforeAnswer){
    if(/^(?:review my choices|what have i chosen so far)$/.test(q))return goalReview(offer);
    const back=/^(?:undo my last (?:choice|answer)|go back)$/.test(q);
    if(back||/^redo my last (?:choice|answer)$/.test(q)){
     const from=back?'priorAnswers':'laterAnswers',to=back?'laterAnswers':'priorAnswers';
     const restore=offer[from]?.pop();
     if(!restore)return {message:'No choice to '+(back?'undo':'redo')+'. '+goalReview(offer).message};
     (offer[to]??=[]).push(beforeAnswer);
     Object.assign(offer,restore);
     return {message:(back?'Choice undone. ':'Choice restored. ')+goalReview(offer).message};
    }
   }
   if(offer.assignment){
    const {choices,frame,i,options,message,picked}=offer.assignment;
    if(intent==='retryPrompt'||/^(?:yes|both|either)$/.test(q))return {message};
    const step=assignmentNumber(q);
    if(step&&!options.includes(step))return {message};
    if(!/^(?:what is still missing|what do you have so far|read (?:the )?unfinished setup)$/.test(q))offer.assignment=null;
    if(step){
     const narrowed=choices.map((list,j)=>j===i?list.filter(c=>c.slot.index+1===step):list);
     selectedAnswers=resolveAnswers(offer,narrowed,frame,[...picked,i]);
     if(selectedAnswers?.message){recordAnswer();return selectedAnswers;}
    }
   }
   if(!offer.converting&&!selectedAnswers){
    if(/^(?:what is still missing|what do you have so far|read (?:the )?unfinished setup)$/.test(q)){
     if(offer.assignment)return goalReview(offer);
     const gaps=openGoalSlots(offer).map(s=>'step '+(s.index+1)+' '+(s.level?'price':s.choice?s.choice.name+' period choice':s.period?s.options[0]+' period':'indicator name'+(s.suffixes[0]?'':' and period')));
     if(!offer.frame&&!offer.focus)gaps.push('chart interval');
     const known=offer.steps.filter(step=>step&&!missingStudy(step));
     if(offer.saved)known.unshift('saved studies from '+offer.saved.frame);
     return {message:'For '+offer.market+(offer.frame?' '+offer.frame:'')+(known.length?', I have '+known.join(', '):'')+'. Still missing, '+gaps.join(', ')+'. '+(offer.assignment?.message||nextGoal(offer).message)};
    }
    const price=unfinishedLevel(q,offer.steps,offer.lastPrice);
    if(price){
     if(!price.parts)return {message:price.message};
     recordAnswer();offer.steps=price.parts;offer.lastPrice=price.next;
     return {message:price.message+nextGoal(offer).message};
    }
    if(intent!=='retryPrompt')offer.lastPrice=null;
   }
   const repeatIntervals=offer.repeatIntervals&&intent==='retryPrompt';
   offer.repeatIntervals=false;
   if(!repeatIntervals&&(intent==='retryPrompt'||/^(?:yes|either|both)$/.test(q)))
    return offer.failedMix?{message:offer.failedMix}:offer.mix?{message:offer.mix.message}:nextGoal(offer);
   if(offer.converting){
    if(repeatIntervals||/^which intervals (?:work|keep every duration)$/.test(q)){
     if(offer.failedMix)return {message:offer.failedMix};
     const frames=durationFrames(offer);
     offer.repeatIntervals=true;
     offer.alternatives=offer.focus?null:frames;
     if(!frames.length)return {message:'No interval keeps every duration with those studies and constraints. Your original choices are still open.'};
     return {message:'These intervals keep every nominal duration: '+frames.join(', ')+'. '+
      (offer.focus?'To switch intervals, start a setup naming the market.': 'To change the draft, say something like “Use '+frames[0]+' instead.”')};
    }
    if(offer.alternatives&&(/^use .+ instead$/.test(q)||spokenInterval(q))){
     if(offer.failedMix)return {message:offer.failedMix};
     const frame=spokenInterval(q)||spokenInterval(q.slice(4,-8));
     if(!offer.alternatives.includes(frame)||!durationFrames(offer).includes(frame))
      return {message:'I can’t verify that interval for all durations. Ask which intervals work.'};
     offer.frame=frame;offer.mix=null;offer.history=[];q='keep duration';
    }
    if(q==='undo that constraint'){
     if(offer.failedMix)offer.failedMix=null;
     else if(offer.history?.length)offer.mix=offer.history.pop();
     else return {message:'There’s no earlier constraint to restore. Nothing changed.'};
     return offer.mix?{message:offer.mix.message}:nextGoal(offer);
    }
    if(q==='why that mix')return offer.failedMix?{message:offer.failedMix}:offer.mix?explainProjection(offer):
     {message:'Ask me to keep duration where possible to compare combinations.'};
    const request=/^keep duration where possible(?: but keep (.+) unchanged)?$/.exec(q);
    const also=/^(?:also keep (.+) unchanged|keep (.+) unchanged too)$/.exec(q);
    if(request||also){
     const raw=request?.[1]||also?.[1]||also?.[2];
     const pin=raw&&draftPeriod(raw);
     const keep=pin&&'add '+pin.topic.toLowerCase();
     const fail=message=>{offer.failedMix=message;return {message};};
     if(raw&&(!keep||!offer.saved.steps.includes(keep)))
      return fail('Please name an exact saved study and period to keep unchanged. No mix selected.');
     const pins=[...new Set([...(offer.mix?.pins||[]),...(keep?[keep]:[])])];
     const mix=mixedProjection(offer,offer.frame||offer.focus.base.split(' ')[2],pins);
     if(!mix)return fail('No combination fits those limits. Undo that constraint or name a different study.');
     if(pins.length!==(offer.mix?.pins.length||0))(offer.history??=[]).push(offer.mix||null);
     offer.failedMix=null;offer.mix=mix;
     return {message:mix.message};
    }
    if(offer.failedMix&&q!=='use that mix')return {message:offer.failedMix};
    if(offer.mix?.pins.length&&/^keep (?:the )?duration$/.test(q))
     return {message:'That would override a protected period. Undo that constraint first, or use the proposed mix.'};
    if(offer.mix&&/^keep (?:the )?bar counts$/.test(q)&&projectSaved(offer,offer.frame||offer.focus.base.split(' ')[2],false).error)
     return {message:'The bar counts don’t all fit. '+offer.mix.message};
   }
   if(offer.converting&&/^(?:what(?:['’]s| is) the difference|why are the periods different|what does keep duration mean)$/.test(q)){
    if(studyGoal!==offer.saved){pendingGoal=null;return {message:'The saved goal changed. No draft started.'};}
    const target=offer.frame||offer.focus.base.split(' ')[2];
    const [,name,value]=offer.saved.steps[0].split(' ');
    const before=Number(value)*sampleUnits[offer.saved.frame],after=Number(value)*sampleUnits[target];
    const duration=projectSaved(offer,target,true);
    return {message:'Keeping '+name+' at '+value+' bars changes its nominal span from '+before+' to '+after+' minutes. '+
     (duration.error?'I can’t keep every duration because '+duration.error+'.':'Keeping duration uses '+before/sampleUnits[target]+' bars instead. The indicator values can still differ.')+
     ' '+(offer.mix?.message||nextGoal(offer).message)};
   }
   const bundle=selectedAnswers||!offer.converting&&goalAnswers(offer,q);
   if(bundle?.ambiguous){recordAnswer();return bundle;}
   if(bundle?.message)return {message:bundle.message+' '+nextGoal(offer).message};
   const study=spokenStudyChoice(q);
   pendingGoal=null;
   if(bundle)Object.assign(offer,bundle);
   else if(offer.converting){
    const choice=/^keep (?:the )?(bar counts|duration)$/.exec(q);
    if(q==='use that mix'&&offer.mix&&!offer.failedMix)offer.mode='mix';
    else if(choice){offer.mode=choice[1];offer.mix=null;}
    else return {message:'No conversion selected. No draft started.'};
   }else if(offer.questions[0]?.choice){
    const {choice,index}=offer.questions[0];
    const base=offer.focus?.base||(offer.frame?'show '+(offer.market.startsWith('nasdaq ')?'nas100':offer.market)+' '+offer.frame:null);
    const selection=periodResponse(choice,q,{base,visible:!!offer.focus,panel:offer.focus?.panel});
    if(selection.message){pendingGoal=offer;return selection;}
    const step='add '+(selection.neither?choice.name.toLowerCase():selection.answer);
    if(!selection.neither&&offer.steps.includes(step)){
     pendingGoal=offer;
     return {message:'That period is already in the setup. '+choice.prompt};
    }
    offer.steps[index]=step;offer.questions.shift();
   }else if(offer.questions[0]?.level){
    const level=draftStep('mark level '+q.replace(/^at /,''));
    if(!level||offer.steps.includes(level))return {message:'I couldn’t verify a distinct price. No draft started.'};
    offer.steps[offer.questions.shift().index]=level;
    lastPrice=offer.lastPrice=level;
   }else if(offer.questions.length){
    if(!study&&offer.questions[0].alternates){
     pendingGoal=offer;
     return {message:'I couldn’t verify that choice. No draft started. '+nextGoal(offer).message};
    }
    if(!study)return {message:'I couldn’t verify that indicator. No draft started.'};
    const {index,label,alternates}=offer.questions.shift();
    const steps=study.suffixes.map(suffix=>'add '+study.name.toLowerCase()+suffix);
    if(steps.some((step,i)=>study.suffixes[i]&&offer.steps.includes(step)))
     return {message:'That would repeat a study. No draft started.'};
    if(alternates&&!study.suffixes[0]){
     offer.questions.unshift({index,options:[],choice:makePeriodChoice(study.name,alternates)});
    }else offer.steps.splice(index,steps.length,...steps);
    if(study.remember)studySounds.set(label,study.name);
    if(study.frame&&!offer.focus)offer.frame=study.frame;
   }else{
    const frame=spokenInterval(q);
    if(!frame&&/^(?:\d+|one|five|four|fifteen|thirty)$/.test(q))return nextGoal(offer);
    if(!frame)return {message:'I couldn’t verify the interval. No draft started.'};
    offer.frame=frame;
   }
   if(beforeAnswer)recordAnswer();
   const result=nextGoal(offer);
   if(result.message)return result;
   goalStarted=offer.at;
   q=result.request;
  }
  if(voiceSetup&&/^(?:preview (?:it|that|the setup)|show me the preview)$/.test(q))q='preview voice setup';
  const editReply=pendingEdit;pendingEdit=null;
  if(editReply){
   const {draft,base,parts,at,questions,edits}=editReply;
   const question=questions[0],selected=editChoice(q,question);
   const back=/^(?:go back|undo my last choice|undo voice edit)$/.test(q);
   const review=/^(?:what have i chosen so far|review my choices|read voice setup)$/.test(q);
   if(/^(?:no|neither|leave it)$/.test(q)||/\b(?:approve|execute|apply|confirm|submit|place order)\b/.test(q))
    return {message:'Correction cancelled. Draft unchanged.'};
   const priceReply=question.name==='level'&&(draftStep('mark level '+q.replace(/^level /,''))||/^(?:higher|lower)(?: one)?$/.test(q));
   if(back||review||priceReply||intent==='retryPrompt'||selected||/^(?:yes|both|either|that one|the .+ one)$/.test(q)||periodFragment(q)||draftPeriod(q)){
    const now=Date.now();
    const focus=editReply.focus,live=focus&&currentChart();
    if(!H.alive()||!H.onChart?.()||H.busy()||draft!==voiceSetup||draft.base!==base||draft.parts!==parts||
       (focus&&(live?.base!==focus.base||live.panel!==focus.panel))||
       now<at||now-at>=30000||now-draft.at>=120000)return {message:'That choice expired. Draft unchanged.'};
    if(back){
     const previous=editReply.history.pop();
     if(previous){
      edits.delete(previous.selected);
      questions.unshift(previous.question);
     }
     const prefix=previous?'I reopened your last choice. ':'This is the first choice. ';
     return {message:prefix+askEdit(editReply).message};
    }
    if(review){
     const proposed=[...edits].map(([old,next])=>old.replace(/^(add|mark) /,'')+' to '+next.split(' ')[2]);
     const saved=q==='read voice setup'?'Current draft, '+[base,...parts].join(', then ')+'. ':'';
     const summary=proposed.length?'Proposed changes, '+proposed.join(', ')+'. ':'No choices made yet. ';
     return {message:saved+summary+askEdit(editReply).message};
    }
    if(!selected)return askEdit(editReply);
    editReply.history.push({question,selected});
    edits.set(selected,question.next);
    questions.shift();
    if(questions.length)return askEdit(editReply);
    q='change '+[...edits].map(([old,next])=>old.replace(/^(add|mark) /,'')+' to '+next.split(' ')[2]).join(' and ');
   }
  }
  const periodDraft=pendingStudy;pendingStudy=null;
  if(periodDraft&&!q.startsWith('start voice setup for ')){
   if(q.includes(' or ')||/^(?:change |(?:no,? |sorry,? |actually,? )?i mean)/.test(q))delete periodDraft.periodFit;
   // A bare correction can only refer to the immediately preceding price answer.
   const recentPrice=periodDraft.lastPrice;
   const link=periodDraft.link;
   delete periodDraft.link;
   if(intent!=='retryPrompt')periodDraft.lastPrice=null;
   const age=Date.now()-periodDraft.at;
   const undo=/^(?:go back|undo my last answer|undo voice edit)$/.test(q);
   const redo=/^(?:redo my last answer|redo voice edit)$/.test(q);
   const source=undo?'past':'future',dest=undo?'future':'past';
   const restore=(undo||redo)&&periodDraft[source]?.at(-1);
   const candidate=restore||periodDraft;
   const inspect=!!(candidate.skipped?.length||candidate.copied?.length);
   const active=periodDraft.visible||inspect?currentChart(inspect):null;
   if(!H.onChart?.()||!H.alive()||H.busy()||voiceSetup||age<0||age>=30000||
      (periodDraft.visible&&(active?.base!==periodDraft.base||active.panel!==periodDraft.panel))||!draftTarget(periodDraft.base))
    return {message:'The setup context changed or expired. No draft started.'};
   if(undo||redo){
    pendingStudy=periodDraft;
    if(!restore)return {message:'No unfinished answer to '+(undo?'undo':'redo')+'. Nothing changed.'};
    if(inspect&&(active?.base!==periodDraft.base||!active.studies||
      candidate.skipped?.length&&active.panel!==candidate.skipPanel||candidate.copied?.length&&active.panel!==candidate.copyPanel||
      [...(candidate.copied||[]),...(candidate.skipped||[])].some(step=>!active.studies.includes(step))))
     return {message:'The chart changed. I can’t restore that answer. Nothing changed.'};
    const next=requestPeriods({...periodDraft,...restore,comparison:null,inspection:null,
     [source]:periodDraft[source].slice(0,-1),[dest]:[...(periodDraft[dest]||[]),periodSnapshot(periodDraft)]});
    return {message:(undo?'Last answer undone. ':'Last answer restored. ')+next.message};
   }
   if(periodDraft.skipped?.length&&(active?.base!==periodDraft.base||active.panel!==periodDraft.skipPanel||
     !periodDraft.skipped.every(step=>active.studies?.includes(step)))){
    return {message:'The studies I skipped are no longer verified. Check the chart and restart the setup. No draft started.'};
   }
   if(periodDraft.copied?.length){
    const valid=active?.base===periodDraft.base&&active.panel===periodDraft.copyPanel;
    const lost=periodDraft.copied.filter(step=>!valid||!active.studies?.includes(step));
    if(lost.length){
     const slots=periodDraft.slots.slice();
     const parts=periodDraft.parts.map((step,index)=>{
      if(!lost.includes(step))return step;
      slots.push({index,name:step.split(' ')[1].toUpperCase()});return null;
     });
     slots.sort((a,b)=>a.index-b.index);
     const next=requestPeriods({...periodDraft,parts,slots,inspection:null,comparison:null,past:[],future:[],
      copied:periodDraft.copied.filter(step=>!lost.includes(step))});
     return {message:'I can no longer verify '+lost.map(step=>step.slice(4)).join(', ')+'. I reopened those periods. '+next.message};
    }
   }
   let linked;
   if(link&&periodDraft.slots.includes(link.slot)){
    const ask=(message,pair=null)=>{pendingStudy={...periodDraft,link:{...link,pair}};return {message};};
    const choicePrompt=pair=>'Which source period, '+pair.join(' or ')+'?';
    if(intent==='more'||intent==='retryPrompt')return link.pair?ask(choicePrompt(link.pair),link.pair):ask(link.prompt);
    if(q==='cancel calculation')return requestPeriods(periodDraft);
    const {allowed,blocked,stride}=link.range;
    const compare=/^compare (.+)$/.exec(q);
    const previous=/^(?:compare those (?:numbers|two)|what changes between them)$/.test(q);
    if(compare||previous){
     const pair=previous?link.pair:spokenPair(compare[1],link.slot.name);
     const detail=pair&&compareSources(periodDraft,link,pair);
     if(!detail)return ask('Please give two different valid periods to compare. '+link.prompt);
     return ask(detail+' Nothing changed. '+choicePrompt(pair),pair);
    }
    const pick=/^(?:use |choose )?(?:the )?(first|second|lower|higher)(?: one)?$/.exec(q);
    if(pick){
     if(!link.pair)return ask('I don’t have two current choices. '+link.prompt);
     const [a,b]=link.pair;
     q=String(({first:a,second:b,lower:Math.min(a,b),higher:Math.max(a,b)})[pick[1]]);
    }
    if(link.pair&&/^(?:yes|either|both|that one)$/.test(q))return ask(choicePrompt(link.pair),link.pair);
    if(/^(?:what numbers work|which periods fit|what range works)$/.test(q)){
     const low=allowed[0],high=allowed.at(-1);
     const holes=blocked.filter(n=>n>low&&n<high);
     const units=stride===1?'whole numbers':'multiples of '+stride;
     return ask('For these links, use '+units+' from '+low+' to '+high+
      (holes.length?', excluding '+holes.join(', '):'')+'. '+link.prompt);
    }
    if(/^(?:why do you need that number|how will you calculate that|explain the calculation)$/.test(q))
     return ask(describeLink(periodDraft,link)+' '+link.prompt);
    const trial=/^what if (?:i say|we use|i use|it is) (.+)$/.exec(q);
    const raw=trial?.[1]||q.replace(/^(?:use |period )/,'');
    const value=draftPeriod(raw,link.slot.name);
    if(trial&&!periodFragment(raw)&&!/^digits [a-z0-9 ]+$/.test(raw))return ask(link.prompt);
    if(value&&value.name===link.slot.name&&
       (periodFragment(raw)||raw.startsWith('digits ')||periodDraft.slots.filter(s=>s.name===value.name).length===1)){
     const n=Number(value.topic.split(' ')[1]);
     linked=trySource(periodDraft,link,n);
     if(linked.error){
      const distance=Math.min(...allowed.map(k=>Math.abs(k-n)));
      const nearest=allowed.filter(k=>Math.abs(k-n)===distance);
      return ask(linked.error+' Closest for these links, '+nearest.join(' or ')+'. '+link.prompt,nearest.length===2?nearest:null);
     }
     if(trial){
      const details=periodDraft.slots.filter(s=>linked.results.has(s.index))
       .map(s=>periodLabel(periodDraft,s)+' '+linked.results.get(s.index));
      return ask('That would give '+details.join(', ')+'. Nothing changed. '+link.prompt);
     }
    }else if(trial||periodFragment(raw)||uncertainDigits(raw)||value)return ask(link.prompt);
   }
   const price=unfinishedLevel(q,periodDraft.parts,recentPrice);
   if(price){
    if(!price.parts){pendingStudy=periodDraft;return {message:price.message};}
    const remaining=requestPeriods(periodEdit(periodDraft,{parts:price.parts,lastPrice:price.next}));
    return {message:price.message+remaining.message};
   }
   const ordered=/^(?:use )?(.+?),? (?:in that order|respectively)$/.exec(q);
   if(!ordered&&periodDraft.slots.length>1&&orderedAnswers(q,periodDraft)){
    pendingStudy=periodDraft;
    return {message:'I heard a list. Repeat it with “in that order” for '+
     periodDraft.slots.map(slot=>periodLabel(periodDraft,slot)).join(', ')+', or name each study. No draft started.'};
   }
   let byOrder;
   if(ordered){
    byOrder=orderedAnswers(ordered[1],periodDraft);
    if(!byOrder){
     pendingStudy=periodDraft;
     return {message:'I couldn’t match that list. Give one period per open study or say “skip” to leave a place open. Nothing changed.'};
    }
   }
   const names=[...new Set(periodDraft.slots.map(slot=>slot.name))];
   const focus=periodDraft.retryName||(names.length===1?names[0]:null);
   if(!periodDraft.defining&&!periodDraft.goalChoice&&!periodDraft.comparison){
    const selection=periodAlternatives(periodDraft,q,focus,intent);
    if(selection?.message)return selection;
    if(selection)q=selection.answer;
   }
   const omit=/^leave out (?:the )?(?:(first|second|third|fourth|fifth|sixth|seventh) )?([eswh] ?m ?a|a ?t ?r|r ?s ?i)$/.exec(q);
   if(omit||q==='finish with what we have'){
    const name=omit?.[2].replace(/ /g,'').toUpperCase();
    const remove=!omit?periodDraft.slots:omit[1]?[periodPosition(periodDraft,name,omit[1])].filter(Boolean):
     periodDraft.slots.filter(slot=>slot.name===name);
    if(!remove.length||omit&&remove.length!==1){
     pendingStudy=periodDraft;
     return {message:'Please identify one unfinished study by its position. Nothing changed.'};
    }
    const parts=[],slots=[];
    periodDraft.parts.forEach((step,index)=>{
     if(remove.some(slot=>slot.index===index))return;
     if(!step)slots.push({...periodDraft.slots.find(slot=>slot.index===index),index:parts.length});
     parts.push(step);
    });
    if(!parts.length){
     pendingStudy=periodDraft;
     return {message:'That would leave an empty setup. Nothing changed.'};
    }
    const prefix='Left out '+remove.map(slot=>slot.name.split('').join(' ')).join(', ')+'. ';
    if(!slots.length)return finishPeriods(periodDraft.base,parts,prefix,periodDraft.panel);
    return {message:prefix+requestPeriods(periodEdit(periodDraft,{parts,slots})).message};
   }
   const comparison=periodDraft.comparison;
   const comparing=q==='compare saved and visible periods';
   const matching=q==='use matching periods';
   const picking=sourceReply.test(q);
   let combined='',fromChart=[];
   const summaryQuestion=/^(?:what (?:do you have|have you got) so far|read (?:the )?unfinished setup|what is still missing)$/.test(q);
   if(!summaryQuestion)delete periodDraft.comparison;
   if(comparing||matching||picking||comparison&&(intent==='retryPrompt'||q==='use both')){
    const fresh=periodSources(periodDraft,currentChart(true));
    const retain=message=>{pendingStudy=periodDraft;return {message};};
    delete periodDraft.goalChoice;
    delete periodDraft.inspection;
    if(!fresh)return retain('I need a saved goal and visible studies on the same interval as this setup. Nothing copied.');
    if(!comparing&&(!comparison||comparison.goal!==fresh.goal||comparison.panel!==fresh.panel||comparison.layout!==fresh.layout))
     return retain('Please compare saved and visible periods again. Nothing copied.');
    periodDraft.comparison=fresh;
    if(!matching&&!picking)return retain(fresh.rows.map(row=>row.summary).join('. ')+'. Choose a source for each study or use matching periods.');
    const choices=matching?fresh.rows.filter(row=>row.same).map(row=>'saved '+row.name):
     q.replace(/^use /,'').split(' and ');
    const selected=new Map();
    for(const choice of choices){
     const [source,...letters]=choice.split(' '),name=letters.join('').toUpperCase();
     const values=fresh.rows.find(row=>row.name===name)?.[source];
     if(values?.length!==1||values[0]>500||selected.has(name)||periodDraft.slots.filter(slot=>slot.name===name).length!==1)
      return retain('I need a single supported period for each study. Nothing copied.');
     selected.set(name,name.toLowerCase()+' '+values[0]);
     if(matching||source==='visible')fromChart.push('add '+selected.get(name));
    }
    if(!selected.size)return retain('No unique matching periods. Nothing copied.');
    combined=[...selected.values()].join(', ');
   }
   if(intent==='more'||intent==='retryPrompt'){
    pendingStudy=periodDraft;
    if(periodDraft.goalChoice)return {message:periodDraft.goalChoice.prompt};
    if(periodDraft.defining)return {message:'Which indicator should I explain? '+names.join(' or ')+'?'};
    if(focus&&periodDraft.slots.filter(slot=>slot.name===focus).length===1)
     return {message:'Which period should I use for '+periodLabel(periodDraft,periodDraft.slots.find(slot=>slot.name===focus))+'?'};
    return requestPeriods(periodDraft);
   }
   const term=/^what does ([eswh] ?m ?a|a ?t ?r|r ?s ?i) stand for$/.exec(q);
   const choice=periodDraft.defining&&/^([eswh] ?m ?a|a ?t ?r|r ?s ?i)$/.exec(q);
   const explainPeriod=/^what (?:is (?:a |the )?period|does (?:a |the )?period mean|do you mean by (?:a )?period)$/.test(q);
   if(term||choice||intent==='studyName'||explainPeriod){
    const name=(term?.[1]||choice?.[1])?.replace(/ /g,'').toUpperCase()||focus;
    const spell=n=>n.split('').join(' ');
    if(explainPeriod){
     const frame=periodDraft.base.split(' ').at(-1);
     pendingStudy={...periodDraft,defining:false};
     return {message:'A period counts chart bars. Each bar here covers '+frame.slice(0,-1)+' '+
      (frame.endsWith('h')?'hour':'minute')+(frame.slice(0,-1)==='1'?'':'s')+'. '+
      (focus?'What period should I use for '+spell(focus)+'?':'Tell me the study name and its period.')};
    }
    if(!names.includes(name)){
     pendingStudy={...periodDraft,defining:true};
     return {message:'Which unfinished indicator do you mean? '+names.map(spell).join(' or ')+'?'};
    }
    pendingStudy={...periodDraft,defining:false,retryName:name};
    return {message:spell(name)+' stands for '+studyNames[name]+'. What period should I use for '+spell(name)+'?'};
   }
   if(periodDraft.defining&&periodFragment(q.replace(/^(?:(?:make it|use|period) )?(?:digits )?/,''))){
    pendingStudy=periodDraft;
    return {message:'Please name the indicator before giving its period.'};
   }
   const correction=/^(?:(?:no|sorry|actually),? )?i (?:meant|mean) (.{1,90})$/.exec(q);
   const replace=/^change (.{1,60}) to (.{1,60})$/.exec(q);
   if(correction||replace){
    const from=replace&&studyLookup(replace[1]);
    const to=studyLookup(correction?.[1]||replace[2],from?.name);
    const retain=message=>{pendingStudy=periodDraft;return {message};};
    if(!to||(replace&&(!from||to.name!==from.name)))
     return retain('Please name the study and its new period. Nothing changed.');
    const prefix='add '+to.name.toLowerCase()+' ';
    const candidates=periodDraft.parts.filter(step=>step?.startsWith(prefix)&&
     (!from||step==='add '+from.topic.toLowerCase()));
    if(candidates.length!==1||(!from&&periodDraft.slots.some(slot=>slot.name===to.name)))
     return retain('Which period should I replace? Give the study, old period and new period. Nothing changed.');
    const next=draftStep('add '+to.topic.toLowerCase());
    if(!next||periodDraft.parts.includes(next)||periodDraft.skipped?.includes(next))
     return retain('That period is already in the setup. Nothing changed.');
    const parts=periodDraft.parts.slice();
    parts[parts.indexOf(candidates[0])]=next;
    const copied=periodDraft.copied?.filter(step=>step!==candidates[0]);
    const remaining=requestPeriods(periodEdit(periodDraft,{parts,copied}));
    return {message:'Changed '+candidates[0].slice(4)+' to '+next.split(' ')[2]+'. '+remaining.message};
   }
   if(summaryQuestion){
    const summary=periodDraft.parts.map((step,i)=>{
     if(step)return step;
     const slot=periodDraft.slots.find(item=>item.index===i);
     return slot.name.split('').join(' ')+' needs a period';
    });
    pendingStudy=periodDraft;
    return {message:'So far, '+[periodDraft.base,...summary].join(', then ')+'. Nothing applied.'};
   }
   if(/^(?:which (?:ones|studies) are already (?:on screen|on the chart|visible))$/.test(q)){
    const visible=currentChart(true);
    delete periodDraft.goalChoice;
    delete periodDraft.inspection;
    pendingStudy=periodDraft;
    if(!visible||visible.base!==periodDraft.base||!visible.studies)
     return {message:'I can’t verify the indicators on that chart right now. Your unfinished setup is still here.'};
    const present=periodDraft.parts.filter(step=>step?.startsWith('add ')&&visible.studies.includes(step));
    const unresolved=[...new Set(periodDraft.slots.map(slot=>slot.name.toLowerCase()))];
    const candidates=visible.studies.filter(step=>unresolved.includes(step.split(' ')[1])&&!present.includes(step)&&!periodDraft.skipped?.includes(step));
    periodDraft.inspection={layout:visible.layout,panel:visible.panel,candidates,present};
    const describe=steps=>steps.map(step=>step.slice(4)).join(', ');
    return {message:(present.length?'Already on the chart, '+describe(present)+'.':'No exact matches for the completed studies.')+
      (candidates.length?' For the missing periods, I can see '+describe(candidates)+'. I’ll wait for your choice.':'')};
   }
   const useVisible=/^use (?:the )?visible periods?$/.test(q);
   const skipVisible=/^skip (?:the )?visible studies$/.test(q);
   let period=combined||q.replace(/^(?:make it |use |period )/,'');
   const saved=/^use (?:my |the )?saved (?:study goal|periods)$/.test(q);
   const offer=periodDraft.goalChoice;
   delete periodDraft.goalChoice;
   const selection=offer&&/^(?:keep (?:the )?(bar counts|duration)|yes|either)$/.exec(q);
   if(saved||selection){
    const retain=message=>{pendingStudy=periodDraft;return {message};};
    if(!studyGoal||selection&&offer.goal!==studyGoal)return retain('I can’t verify that saved goal. Please give the periods directly.');
    const target=periodDraft.base.split(' ')[2];
    if(target!==studyGoal.frame&&!selection?.[1]){
     const counts=savedPeriodChoices(periodDraft,false),duration=savedPeriodChoices(periodDraft,true);
     if(counts.error&&duration.error)return retain(counts.error);
     const prompt='Your goal uses '+studyGoal.frame+' and this setup uses '+target+'. '+
      (counts.period?'Keep bar counts for '+counts.period+'. ':'')+
      (duration.period?'Keep duration for '+duration.period+'.':'An exact duration match is unavailable.');
     periodDraft.goalChoice={goal:studyGoal,prompt};
     return retain(prompt);
    }
    const result=savedPeriodChoices(periodDraft,selection?.[1]==='duration');
    if(result.error){
     if(selection)periodDraft.goalChoice=offer;
     return retain(result.error);
    }
    period=result.period;
   }
   if(useVisible||skipVisible){
    const seen=periodDraft.inspection,now=currentChart(true);
    if(!seen||!now?.studies||now.base!==periodDraft.base||now.layout!==seen.layout||now.panel!==seen.panel){
     delete periodDraft.inspection;pendingStudy=periodDraft;
     return {message:'Please check the chart again before using those periods. Nothing changed.'};
    }
    if(skipVisible){
     if(!seen.present.length){pendingStudy=periodDraft;return {message:'No exact matches to skip. Your setup is unchanged.'};}
     const parts=[],slots=[];
     periodDraft.parts.forEach((step,index)=>{
      if(seen.present.includes(step))return;
      if(!step)slots.push({...periodDraft.slots.find(slot=>slot.index===index),index:parts.length});
      parts.push(step);
     });
     delete periodDraft.inspection;
     const skipped=[...(periodDraft.skipped||[]),...seen.present];
     const next=requestPeriods(periodEdit(periodDraft,{parts,slots,skipped,skipPanel:now.panel,
      copied:periodDraft.copied?.filter(step=>!skipped.includes(step))}));
     return {message:'Skipped '+seen.present.length+' matching '+(seen.present.length===1?'study':'studies')+' in the draft only. '+next.message};
    }
    const chosen=[];
    for(const {name} of periodDraft.slots){
     const choices=seen.candidates.filter(step=>step.startsWith('add '+name.toLowerCase()+' '));
     if(!choices.length)continue;
     if(choices.length!==1||periodDraft.slots.filter(slot=>slot.name===name).length!==1){
      pendingStudy=periodDraft;
      return {message:'I can’t match '+name.split('').join(' ')+' uniquely. Please give the periods by name. Nothing changed.'};
     }
     chosen.push(choices[0].slice(4));
    }
    if(!chosen.length){pendingStudy=periodDraft;return {message:'No visible period matches an unfinished study. Please give the period.'};}
    period=chosen.join(', ');
    fromChart=chosen.map(item=>'add '+item);
   }
   let positioned=byOrder;
   const relative=!!linked||/\b(?:twice|half|same as)\b/.test(period);
   if(relative){
    const result=linked||relativePeriods(period,periodDraft);
    if(result.link){
     pendingStudy={...periodDraft,link:result.link};
     return {message:result.link.prompt};
    }
    if(result.error){
     pendingStudy=periodDraft;
     return {message:result.error+' Nothing changed.'};
    }
    positioned=result.values;
   }else if(/\b(?:first|second|third|fourth|fifth|sixth|seventh) (?:[eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i)\b/.test(period)){
    positioned=positionedAnswers(period,periodDraft);
    if(!positioned){
     pendingStudy=periodDraft;
     return {message:'Give each unfinished study one position and one whole period. Nothing changed.'};
    }
   }
   if(/\b(?:sorry|actually|i mean|i meant)\b/.test(period))period=namedRepairs(period,periodDraft)||period;
   const entries=period.split(/, (?:and )?| and (?=(?:[eswh]\s*m\s*a|a\s*t\s*r|r\s*s\s*i) )/);
   const values=positioned||entries.map(s=>draftPeriod(s,entries.length===1?periodDraft.retryName||periodDraft.slots[0].name:''));
   if(period.length>280||values.length>periodDraft.slots.length||!values.every(Boolean)){
    if(period.length<=280&&entries.length>1&&entries.length<=periodDraft.slots.length){
     const recovered=recoverPeriods(periodDraft,entries,values);
     if(recovered)return recovered;
    }
    // Preserve the question without mapping common speech homophones to numbers.
    if(periodDraft.slots.length===1&&uncertainDigits(period)){
     pendingStudy=periodDraft;
     return {message:'I’m unsure about those digits. Please repeat the whole period for '+periodDraft.slots[0].name.split('').join(' ')+'.'};
    }
    const name=retryStudy(period,periodDraft);
    if(name){
     pendingStudy={...periodDraft,retryName:name};
     return {message:'Please give one whole period from 1 to 999 for '+name.split('').join(' ')+'. Or say “digits”, then each digit separately.'};
    }
    if(!/^(?:what|why|how|where|when|which)\b/.test(q))return {message:'I dropped the unfinished setup. No draft started.'};
   }else{
    const parts=periodDraft.parts.slice(),slots=periodDraft.slots.slice();
    for(const value of values){
     const pos=slots.findIndex(slot=>slot.name===value.name&&(value.index===undefined||slot.index===value.index));
     if(pos<0)return {message:'That study was not waiting for a period. No draft started.'};
     const [slot]=slots.splice(pos,1);
     parts[slot.index]=draftStep('add '+value.topic.toLowerCase());
    }
    const filled=parts.filter(Boolean);
    if(filled.some(step=>periodDraft.skipped?.includes(step))){
     pendingStudy=periodDraft;
     return {message:'That period was skipped because it is already visible. Choose a different period. Nothing changed.'};
    }
    if(new Set(filled).size!==filled.length){
     pendingStudy=periodDraft;
     return {message:'That would repeat a step. No draft started. Your previous answers are still here. Please give a different period.'};
    }
    if(slots.length){
     const next=requestPeriods(periodEdit(periodDraft,{parts,slots,
      copied:[...(periodDraft.copied||[]),...fromChart],
      copyPanel:fromChart.length?(useVisible?periodDraft.inspection.panel:comparison.panel):periodDraft.copyPanel}));
     if(combined)pendingStudy.comparison=comparison;
     if(relative)return {message:'Set '+values.map(v=>v.topic).join(', ')+' in the draft. '+next.message};
     return useVisible||saved||selection||combined?{message:'Copied '+period+' into the draft. '+next.message}:next;
    }
    return finishPeriods(periodDraft.base,parts,'',periodDraft.panel);
   }
  }
  if(q.startsWith('start voice setup for ')&&q.includes(' then ')){
   const steps=q.split(' then ').slice(1);
   if(q.length>340||steps.length>7||steps.some(step=>!draftStep(step)&&!studyGroup(step)&&!missingStudy(step)))
    return {message:'Check each addition. No draft started.'};
  }
  const amend=voiceSetup&&/^(change|(?:(?:no|sorry|actually),? )?i (?:meant|mean)) ((?:[eswh] ?m ?a|a ?t ?r|r ?s ?i|level|(?:the )?(?:first|second|third|fourth|fifth|sixth|seventh) level) .+)$/.exec(q);
  const clarificationProposal=marketReview?.group?.proposal;
  if(clarificationProposal?.question&&!/^(?:include that market|exclude that market|choose timed group option [1-9])$/.test(q))
   clarificationProposal.question=null;
  if(voiceSetup?.durationRequest?.ties&&!['include that study','exclude that study','what changes either way','ask about another study'].includes(q))delete voiceSetup.durationRequest.ties.question;
  if(!amend&&(root.AureumPetTasks?.chartDrawingRoute?.(q)||root.AureumPetTasks?.chartDrawingIntent?.(q)||root.AureumPetTasks?.recoverOutcomeIntent?.(q)||root.AureumPetTasks?.dueOutcomeIntent?.(q)||root.AureumPetTasks?.solveFallbackIntent?.(q)||root.AureumPetTasks?.expandSurveyIntent?.(q)||root.AureumPetTasks?.firstFeasibleIntent?.(q)||root.AureumPetTasks?.adaptiveSurveyIntent?.(q)||root.AureumPetTasks?.skipDueIntent?.(q)||root.AureumPetTasks?.replacementBudgetIntent?.(q)||root.AureumPetTasks?.liveReplacementIntent?.(q)||root.AureumPetTasks?.substituteMarketIntent?.(q)||root.AureumPetTasks?.marketConflictIntent?.(q)||root.AureumPetTasks?.requiredMarketsIntent?.(q)||root.AureumPetTasks?.avoidMarketsIntent?.(q)||root.AureumPetTasks?.spaceCorrectionIntent?.(q)||root.AureumPetTasks?.spaceOfferIntent?.(q)||root.AureumPetTasks?.usualReserveIntent?.(q)||root.AureumPetTasks?.spaceLearningIntent?.(q)||root.AureumPetTasks?.compareReserveIntent?.(q)||root.AureumPetTasks?.maximizeReserveIntent?.(q)||root.AureumPetTasks?.reserveDueIntent?.(q)||root.AureumPetTasks?.solveDueIntent?.(q)||root.AureumPetTasks?.groupRescueIntent?.(q)||root.AureumPetTasks?.groupConstraintIntent?.(q)||root.AureumPetTasks?.groupRefreshIntent?.(q)||root.AureumPetTasks?.proactiveGroupIntent?.(q)||root.AureumPetTasks?.groupLearningIntent?.(q)||root.AureumPetTasks?.duePriorityIntent?.(q)||root.AureumPetTasks?.bestDueIntent?.(q)||root.AureumPetTasks?.dueScopeIntent?.(q)||root.AureumPetTasks?.dueDialogueIntent?.(q)||root.AureumPetTasks?.dueResumeIntent?.(q)||root.AureumPetTasks?.pairedDurationIntent?.(q)||root.AureumPetTasks?.nearestDurationIntent?.(q)||root.AureumPetTasks?.requiredDurationIntent?.(q)||root.AureumPetTasks?.durationBudgetIntent?.(q)||root.AureumPetTasks?.durationIntent?.(q)||root.AureumPetTasks?.sharedStudyIntent?.(q)||root.AureumPetTasks?.coverageIntent?.(q)||root.AureumPetTasks?.goalFailureIntent?.(q)||root.AureumPetTasks?.goalPreferenceIntent?.(q)||root.AureumPetTasks?.goalHabitIntent?.(q)||root.AureumPetTasks?.goalReturnIntent?.(q)||root.AureumPetTasks?.nextGoalIntent?.(q)||root.AureumPetTasks?.goalRoutineIntent?.(q)||root.AureumPetTasks?.goalMatchIntent?.(q)||root.AureumPetTasks?.optimizeIntent?.(q)||root.AureumPetTasks?.remainingIntent?.(q)||root.AureumPetTasks?.visitAuditIntent?.(q)||root.AureumPetTasks?.readinessIntent?.(q)))return null;
  if(/^(?:(?:learn|explain|forget|pause|resume|undo last) pair pace|match this chart to the closest verified market|choose (?:gold|silver|oil|eurusd|gbpusd) as the match|(?:save|read|restore|discard|swap|refresh) comparison checkpoint|check checkpoint timing|compare checkpoint layouts|compare checkpoint times|check checkpoint risks|(?:plan|preview|use) combined comparison|review combined protections|recheck combined pace|review next layout|check next layout timing|continue second layout|check next layout budget|preview next layout|open next layout start|start next layout on [a-z]{2,18}|audit checkpoint progress|explain (?:saved|current) first handoff|open best split start|use recommended split sequence|find split starting charts|check split sequence|recommend split sequence|time (?:saved|current) layout first|price split comparison|route split comparison|check split capacity|compare split and combined costs|check split comparison risks|which layout should go first|preview shared panels|preview checkpoint layout|start that comparison on|use closest substitute|use a substitute without editing the anchor|explain substitute|compare substitute tradeoffs|open best starting chart|retry that comparison|find a substitute keeping|use substitute|where should i start instead|what would make that comparison work|find a routine for|fit routines for|(?:list comparison routines|compare routines|find easiest routine|check routine conflicts|find shared edits|(?:use|forget|test|find fallback for) comparison routine [1-9]) for|compare (?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?) and (?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?) as usual|explain my usual comparison for|(?:learn|forget|inspect) my comparison habits|(?:review|forget) my comparison mistakes|undo last comparison habit|why these additions|what do the extra charts cost|why leave those markets out|drop the extra charts|continue this comparison|compare (?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?) and (?:this chart|[a-z]{2,18}(?: at \d{1,2}[mh])?) with \d+ additions?|trace aligned group study|check aligned group after a|compare aligned group start charts|plan aligned group break in|explain aligned group panel|compare aligned group panels|test group delays|open aligned group panel|retry only (?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2} in aligned group|lead aligned group with sample|include that market|exclude that market|undo timed group answer|(?:inspect|choose) timed group option|(?:explain omission of|find minimum priority for) sample [1-4] in timed group|test timed group delay|give sample [1-4] priority [1-9] in aligned group|fit aligned group within|(?:compare replacing|replace) sample [1-4] with sample [1-4] in aligned group|(?:price adding|find swaps for|explain conflicts for|protect|require|exclude) sample [1-4] in aligned group|resize aligned group to|choose aligned group|find largest aligned group|(?:explain|preview|discard|open next|prepare|verify|resume|compare tied|undo choice for|prefer focused|prefer freshest|audit|retry|save partial|compare budgets for|undo resize for|undo restriction for|review restrictions for|undo swap for|use timed|explain timed|check timed|refit timed|clear timing for|learn switches for|forget switches for|inspect switches for|undo last switch for|test switch risk for|refit for slow switches in|show priorities for|clear priorities for|undo priority for|ignore priorities when testing|clarify timed|learn choices for|forget choices for|undo learned choice for|inspect choices for|trace periods for|check correction for|learn corrections for|inspect corrections for|forget corrections for|undo correction for|find start for|dismiss preparation for|find limits for|undo panel order for|read panel order for|trace duplicates for|timeline for|trace originals for|plan recovery for|preview original repair for|cancel original repair for|preview same interval for|find bottleneck for|preview combined recovery for|audit comparability for|plan checkpoints for|check recovery capacity for|review priorities for|explain exclusions for) aligned group|compare third routes at|choose third market sample|plan third route at|estimate third market at|test combined pair delay|test pair delay|rescue pair alignment|schedule pair alignment|(?:plan|open|preview|verify|cancel|resume|open source for|refresh source for|renew|audit|retry|save partial|use schedule for|undo schedule for|open rescue for|check rescue for|explain schedule for|find limits for|summarize|preview result for|return from|open stale result for|recheck result for|audit result for|find third market for|preview third market for|open third market for|prepare third market for|verify third market for|cancel third market for|audit third market for|retry third market for|resume third market for|diagnose third market for|open third source for|refresh third source for|keep third extras for|undo third extras for|inspect third extras for|repair third market for|restore third baseline for|cost third repair for|save partial third market for|open third route for|check third route for|review third route for|replan third route for|cancel third route for|undo third route change for|explain third route for|compare third market for|reset third market for|use fastest third market for|undo chosen third market for|summarize third market for|check fourth market for|preview fourth market for) pair alignment|(?:explain|preview|undo filter on|check feasibility of) tied pairs?|(?:read|preview) verified (?:comparison|pair)|(?:explain|forget) extension preferences|isolate (?:ema|sma|wma|hma|atr|rsi) [0-9]+ in gap plan|optimize verified gaps|fit (?:reduced )?gap plan|(?:keep|also keep|exclude|release) (?:ema|sma|wma|hma|atr|rsi) [0-9]+ minutes? in reduction|reduce gap plan|(?:read constraints on|undo constraint on|compare reduced|accept reduced|undo reduced|inspect|start|continue|check|discard|group|open grouped|preview grouped|verify grouped|audit grouped|retry grouped|repair grouped|restore grouped|undo extras for|explain grouped|keep extras for|save partial|resume grouped|return to grouped|dismiss grouped) gap plan|(?:find|next|previous) verified gaps|choose verified gap|estimate extension|test extension delay|(?:check|learn|pause|resume|forget|undo last) extension pace|compare extension|recommend extension with|(?:choose|inspect) extension option|keep extension extras|check extension result|(?:plan|open|preview|cancel|resume|diagnose|repair|postpone|undo postponement for) verified extension|check verified capacity|ask about replacement matches|compare replacement outcomes|(?:include|exclude) replacement pair|undo replacement answer|choose replacement match|(?:match|review|accept|undo) transfer replacements|(?:compare|maximize) transfer windows|plan transfer refresh|open transfer source|check transfer refresh|(?:verify|retry|cancel|return to|reassess|renew|narrow|restore baseline for|repair|diagnose|plan recovery for|stage recovery for|audit stage for|isolate gap for|cancel stage for) aligned transfer|(?:check|preview) aligned (?:goal|shared) transfer|(?:accept|undo) checked changes|align verified charts|open alignment chart|check alignment progress|revisit checked sample|(?:audit|compare|recheck) verified charts|preview recurring gaps|(?:inspect|forget) review patterns|dismiss last review issue|(?:learn|pause|resume|forget|explain|apply|undo last|compare|apply matched) review pace|schedule market review|(?:use|check) review schedule|stress test market strategies|use recommended market strategy|(?:recommend|explain|choose) market strategy|(?:find|replace|undo|read|choose|open|preview|verify|cancel|resume|postpone|undo postponement for|return from|reconcile|accept changes for|restore baseline for) market review|(?:plan|compare) (?:uniform )?market review|(?:compare|choose|rebalance|undo) recovery budget|leave (?:ema|sma|wma|hma|atr|rsi)(?: [0-9]+)? out of recovery|(?:reset|review) recovery exclusions|(?:continue|review|undo|cancel|diagnose|verify|reassess|repair|restore|stage|resume) interval switch|(?:find|open) best (?:redundant )?goal interval|check remaining timing|reoptimize remaining visits|optimize refresh visits|(?:read|choose) timed route|check refresh pace|explain route support|replan refresh route|verify refresh route|preview route additions|choose refresh route|review refresh route|open next sample|refresh route sample|return to destination chart|cancel refresh route|(?:find|preview|forecast|plan) (?:a )?(?:redundant )?goal cover|compare study goal with samples|find closest goal samples|(?:check|preview) (?:confirmed goal|goal and majority|goal first) additions|sample current chart|(?:inspect|refresh|undo refresh of) chart sample|explain sample support for|check sample sensitivity|(?:check|preview) (?:shared|majority|market majority|stable) sample additions|(?:clear|compare|read|forget) chart samples?|find (?:shared|majority) chart studies|check sample gaps)\b/.test(q))return sampleCommand(q);
  if(['forget repair priorities','undo repair priority','review repair priorities'].includes(q)){
   if(q==='forget repair priorities'){repairVotes=[];return {message:'Repair priorities cleared for this call.'};}
   if(!H.alive()||!H.onChart?.())return {message:'Open a chart to review priorities.'};
   if(q==='undo repair priority')repairVotes.pop();
   const last=repairVotes.at(-1);
   return {message:last?repairVotes.length+(repairVotes.length===1?' choice':' choices')+' this call. Latest on '+last.market+', keep '+last.keep+' before '+last.drop+'.':'No repair choices remembered.'};
  }
  if(['pause comparison planning','resume paused comparison','review paused comparison','discard paused comparison','swap comparison questions'].includes(q)){
   const note=message=>({message}),now=Date.now();
   if(!H.alive()||!H.onChart?.()){pausedPlan=null;clarification=null;return note('Open a chart first.');}
   if(q==='discard paused comparison'){pausedPlan=null;return note('Paused comparison cleared.');}
   const expired=x=>x&&(now<x.at||now-x.at>=120000);
   if(expired(pausedPlan))pausedPlan=null;
   if(expired(clarification))clarification=null;
   if(q==='pause comparison planning'){
    if(!clarification)return note('No unfinished question to pause.');
    if(pausedPlan)return note('A question is already paused. Swap or discard it first.');
    pausedPlan=clarification;clarification=null;
    return note('Question paused for this call. Original deadline retained.');
   }
   if(!pausedPlan)return note('No unexpired question paused in this call.');
   const saved=pausedPlan;
   if(saved.goal&&saved.goal!==studyGoal){pausedPlan=null;return note('Saved goal changed. Paused question cleared.');}
   const focusLost=saved.active&&currentChart()?.base!==saved.active;
   if(q==='review paused comparison'){
    const missing=saved.targets.flatMap((x,i)=>!x.frame&&!x.sameFrame?['panel '+(i+1)+' '+x.market]:[]);
    if(!saved.parts)missing.push('studies');
    if(!saved.limit)missing.push('bar limit');
    return note(Math.ceil((saved.at+120000-now)/1000)+' seconds left. '+(focusLost?'Restore '+saved.active.slice(5)+'. ':'')+
     (missing.length?'Still needed, '+missing.join(', ')+'.':'All fields supplied. Review constraints.'));
   }
   if(focusLost)return note('Restore '+saved.active.slice(5)+' before resuming. Question still paused.');
   if(voiceSetup||H.busy())return note('Finish the active task first. Question still paused.');
   const swap=q==='swap comparison questions';
   if(swap&&!clarification)return note('No active question to swap.');
   if(!swap&&clarification)return note('Finish the active question or switch the two plans.');
   pausedPlan=clarification;clarification=saved;
   return completeComparison('review comparison request');
  }
  if(clarification&&!/^plan (?:a )?comparison\b/.test(q))return completeComparison(q);
  if(/^plan (?:a )?comparison\b/.test(q)){
   const note=message=>({message:message+(clarification?' Earlier request retained.':'')});
   if(!H.alive()||!H.onChart?.()||H.busy())return note('Use a ready chart page first.');
   if(voiceSetup)return note('Finish or park the open draft before planning another comparison.');
   const request=q.length<=360&&/^plan (?:a )?comparison of (.{1,180}?)(?: using (.{1,140}?))?(?: within ([a-z0-9 -]{1,45}) bars?)?( keeping active chart)?$/.exec(q);
   if(!request)return note('Specify the charts, indicators and maximum adjustment in bars. No draft started.');
   const limit=!request[3]?null:/^[1-9]\d{0,2}$/.test(request[3])?Number(request[3]):wholeWords(request[3]);
   if(request[3]&&(!limit||limit>999))return note('Choose a whole limit from 1 to 999 bars.');
   const labels=request[1].split(/ (?:versus|vs) /);
   if(labels.length<2||labels.length>4)return note('Choose two through four distinct targets.');
   const active=labels.includes('current chart')||request[4]?currentChart()?.base:null;
   const goal=request[2]==='my study goal';
   if(goal&&!studyGoal)return note('Save a study goal first.');
   const parts=goal?[]:comparisonStudies(request[2]);
   if(request[2]&&!parts)return note('Check every study. No draft started.');
   if((labels.includes('current chart')||request[4])&&!active)return note('Verify the current chart first.');
   const fields=[];
   for(const label of labels){
    const m=/^(gold|silver|oil|eurusd|gbpusd|same market)(?: (.+))?$/.exec(label==='current chart'?active.slice(5):label);
    if(!m)return note('Check each market and interval. No draft started.');
    const market=m[1]==='same market'?fields[0]?.market:m[1],frame=m[2]==='same interval'?fields[0]?.frame:spokenFrame(m[2]);
    if(!market||(m[2]&&!frame&&!(m[2]==='same interval'&&fields.length))||frame&&fields.some(x=>x.market===market&&x.frame===frame))return note('Check the comparison targets. No draft started.');
    fields.push({market,frame,sameMarket:m[1]==='same market',sameFrame:m[2]==='same interval'});
   }
   clarification={at:Date.now(),targets:fields,parts,limit,active,fromCurrent:labels.includes('current chart'),lock:!!request[4],goal:goal?studyGoal:null};
   return completeComparison();
  }
  if(q==='forget comparison preferences'){
   preferences=[];return {message:'Comparison preferences cleared.'};
  }
  if(q==='review comparison preferences'||q==='undo comparison preference'){
   if(!H.alive()||!H.onChart?.())return {message:'Open the chart first.'};
   if(q.startsWith('undo'))preferences.pop();
   const {fixed,periods,lean}=preference();
   return {message:'Recent choices favoring fewer chart changes, '+fixed+'. Smaller period changes, '+periods+'. '+(lean?'Current preference, '+lean+'.':'No clear preference.')};
  }
  if(['park voice comparison','review parked comparison','resume parked comparison','forget parked comparison','check parked comparison','resume parked comparison on current chart'].includes(q)){
   const message=text=>({message:text});
   if(!H.alive()||!H.onChart?.()){parked=null;return message('Open the chart to manage comparisons.');}
   if(q==='forget parked comparison'){parked=null;return message('Parked comparison cleared.');}
   const now=Date.now(),expired=x=>now<x.at||now-x.at>=120000;
   if(parked&&expired(parked))parked=null;
   if(q==='park voice comparison'){
    if(parked)return message('A saved layout already exists. Clear it before saving another.');
    const d=voiceSetup;
    if(!d||expired(d)||!d.panels?.length||!d.parts.length||d.parts.some(x=>!x.startsWith('add '))||d.panels.includes(d.base))return message('Use a valid studies-only comparison with distinct panels.');
    if(H.busy())return message('Wait for the current task to finish.');
    if(d.staged&&(d.staged.targets.join('|')!==[d.base,...d.panels].join('|')||d.staged.parts.join('|')!==d.parts.join('|')))return message('Resolve changes to the staged solution before parking.');
    parked={at:d.at,base:d.base,origin:d.origin,parts:d.parts.slice(),panels:d.panels.slice(),staged:d.staged,flags:d.flags,preferenceId:d.preferenceId};
    voiceSetup=null;return message('Comparison parked on this page. Original deadline retained. No actions queued.');
   }
   if(!parked)return message('No unexpired comparison parked here.');
   const {at,base,panels,parts,staged,flags,preferenceId}=parked;
   if(q==='review parked comparison')return message([base,...panels].map(x=>x.slice(5)).join(', ')+'. '+parts.map(x=>x.slice(4)).join(', ')+'. '+Math.ceil((at+120000-now)/1000)+' seconds remaining.');
   const active=currentChart();
   const issues=[];
   const rebind=q.endsWith('on current chart');
   if(parked.origin&&!rebind&&(active?.base!==parked.origin.base||active.panel!==parked.origin.panel))
    issues.push('The original panel changed. Return to it or explicitly resume on the current chart');
   if(staged){
    if(staged.goal&&staged.goal!==JSON.stringify(studyGoal))issues.push('Saved goal changed');
    if(staged.focus&&staged.focus!==active?.base)issues.push('Locked chart lost focus');
    if(staged.targets.join('|')!==[base,...panels].join('|')||staged.parts.join('|')!==parts.join('|'))issues.push('Draft changed after solving');
   }
   if(q==='check parked comparison'){
    if(issues.length)return message(issues.join('. ')+'. Review before continuing.');
    if(active?.base!==base||!active.studies)return message('Open the primary chart with verified studies to check overlap.');
    const overlap=parts.filter(x=>active.studies.includes(x));
    return message(overlap.length?'Already on the primary chart, '+overlap.map(x=>x.slice(4)).join(', ')+'.':'No duplicate primary studies detected.');
   }
   if(voiceSetup||H.busy())return message('Finish the current draft or task before resuming.');
   if(issues.length)return message(issues.join('. ')+'. Restore the original conditions first.');
   let target=base,secondary=panels;
   if(rebind){
    if(staged)return message('Resume the solved layout on its original targets first.');
    if(!active||active.base.split(' ')[2]!==base.split(' ')[2])return message('Choose a verified chart with the same interval.');
    target=active.base;
    secondary=panels.map(x=>x===target?base:x);
   }
   const origin=rebind?{base:active.base,panel:active.panel}:parked.origin;
   voiceSetup={at,base:target,origin,panels:secondary,parts,staged,flags,preferenceId,past:[],future:[]};
   parked=null;return message('Resumed on '+target.slice(5)+'. Review before previewing. No approval carried over.');
  }
  if(/^(?:start|pause|resume|review|forget) voice coaching$/.test(q)||/^forget voice coaching for /.test(q)){
   if(!H.alive()||!H.onChart?.())return {message:'Open the chart to manage draft coaching.'};
   if(q==='forget voice coaching'){
    coaching=null;if(voiceSetup)delete voiceSetup.flags;
    return {message:'Draft coaching off. Counts cleared.'};
   }
   if(q==='start voice coaching'){
    if(!coaching)coaching={counts:{},enabled:true};
    coaching.enabled=true;
    return {message:'Draft coaching on. Only category counts stay on this page.'};
   }
   if(!coaching)return {message:'No draft coaching saved on this page.'};
   if(q==='review voice coaching'){
    const recurring=Object.entries(coaching.counts).filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]);
    return {message:(coaching.enabled?'Active. ':'Paused. ')+(recurring.length?recurring.map(([k,n])=>k+', '+n+' drafts. '+tips[k]).join(' '):'No repeated patterns yet.')};
   }
   if(q.startsWith('forget voice coaching for ')){
    const key=q.split(' ').slice(4).join(' ');
    if(!Object.hasOwn(tips,key))return {message:'Choose duplicate, capacity, transfer, periods or panels.'};
    delete coaching.counts[key];voiceSetup?.flags?.delete(key);return {message:'Cleared that category.'};
   }
   coaching.enabled=q==='resume voice coaching';
   return {message:coaching.enabled?'Draft coaching resumed.':'Draft coaching paused. Counts frozen.'};
  }
  if(q==='forget voice study goal'){
   if(pausedPlan?.goal||pausedPlan?.history?.some(x=>x.goal))pausedPlan=null;
   repairVotes=[];studyGoal=null;return {message:'Study goal cleared for this page.'};
  }
  if(q==='review voice study goal'){
   if(!H.alive()||!H.onChart?.()||!studyGoal)return {message:'No study goal available here.'};
   return {message:'Study goal for '+studyGoal.frame+', '+studyGoal.steps.map(x=>x.slice(4)).join(', ')+'.'};
  }
  if(q.startsWith('fit my study goal here')){
   const note=message=>({message});
   if(voiceSetup)return note('Review or discard the current draft first.');
   if(!studyGoal||!H.alive()||!H.onChart?.()||H.busy())return note('Use a ready chart and a saved study goal first.');
   const active=currentChart();
   if(!active?.studies||!draftTarget(active.base))return note('Verify the focused chart and indicator list first.');
   const request=q.length<=280&&/^fit my study goal here (?:with at most ([a-z0-9-]+) additions?|without adding indicators|with fewest additions) within ([a-z0-9 -]{1,50}) (minutes?|hours?|bars?)(?: keeping (.{1,150}) exact)?$/.exec(q);
   if(!request)return note('Give an addition limit and a maximum difference in minutes, hours or bars.');
   const number=x=>/^(0|[1-9]\d{0,5})$/.test(x)?Number(x):wholeWords(x);
   const fewest=q.includes('with fewest additions');
   const cap=request[1]?number(request[1]):fewest?7:0;
   const amount=number(request[2]),frame=active.base.split(' ')[2];
   const unit=request[3].startsWith('hour')?60:request[3].startsWith('bar')?{'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240}[frame]:1;
   if(cap==null||cap>7||amount==null||amount*unit>999999)return note('Check the count and time limit. No draft created.');
   const protectedSteps=request[4]?comparisonStudies(request[4]):[];
   if(!protectedSteps||protectedSteps.some(x=>!studyGoal.steps.includes(x)))return note('Check every protected study against the saved goal. No draft created.');
   const draft=voiceSetup={at:Date.now(),base:active.base,parts:[],past:[],future:[],fit:{active,fewest,pins:protectedSteps.map(x=>x.slice(4))}};
   const result=compose('plan duration budget with '+cap+' additions within '+amount*unit+' minutes');
   delete draft.fit;
   if(!draft.durationRequest){voiceSetup=null;return result;}
   return note(active.base.slice(5)+', tolerance '+amount*unit+' minutes. '+result.message);
  }
  if(!voiceSetup&&!/^(?:(?:review|retry|restore) comparison constraints|(?:audit|inspect|reconcile|preview|match) duration goal|minimum duration tolerance|compare duration budgets|(?:plan|preview|explain|review) duration budget|explain voice goal conversion|(?:read|preview) recommended comparison|why that comparison|(?:learn|recommend|balance|read|preview|compare|limit|restore|explain) voice tradeoffs?|(?:solve|stage|inspect|compare) voice periods|(?:check|release) staged solution|solve voice comparison|(?:read|stage) voice alternative|stage voice solution|read voice solution|(?:save|replace|check|fill|scale|audit|project|reconcile|preview|inspect|capture|trim) voice study goal|(?:pin|review|scale) visible voice studies|check voice overlaps|change voice study|(?:suggest|keep|list) compatible voice|(?:add|replace|move|remove|list|undo|redo|sort|clear|keep|check) voice panels?|(?:preview|read) voice comparison|(?:replace|pair|remove|scale|sort|inspect|trim) voice studies|(?:shift|mirror|trim|center|inspect|bisect) voice levels|compare voice studies|skip visible voice studies|copy visible voice studies|check voice target|sort voice levels|(?:start|preview|read|discard) voice setup|verify voice price|read voice price digits|(?:read|replace|remove|move|undo|insert|append) voice steps?|(?:undo|redo|review) voice edits?|validate voice setup|(?:save|replace|compare|restore|merge|clear|change|check|scale|transfer) voice draft|keep new voice additions)\b/.test(q))return null;
  const notice=message=>({message});
  if(!H.onChart?.()||!H.alive()){voiceSetup=null;return notice('Open the chart page to compose a voice setup.');}
  if(voiceSetup&&Date.now()-voiceSetup.at>=120000){voiceSetup=null;return notice('Voice setup expired. Start a new setup.');}
  if(q==='discard voice setup'){voiceSetup=null;return notice('Draft cleared.');}
  function studyGroup(step){
   const request=/^add (.+)$/.exec(step);
   if(!request)return null;
   for(const name of ['EMA','SMA','WMA','HMA','ATR','RSI']){
    const full=studyNames[name].toLowerCase();
    const labels=[full,name.toLowerCase().split('').join(' ')];
    if(name.endsWith('MA'))labels.push(full+'s');
    const label=labels.find(s=>request[1].startsWith(s+' '));
    if(!label)continue;
    const periods=splitSpokenList(request[1].slice(label.length+1));
    if(periods.length>7||periods.some(p=>!p||p.length>60))return null;
    const group=periods.map(period=>draftStep('add '+name.toLowerCase()+' '+period));
    return group.every(Boolean)?group:null;
   }
   return null;
  }
  const additions=body=>{
   if(!body||body.length>280)return null;
   const group=body.split(' then ').flatMap(step=>studyGroup(step)||[draftStep(step)]);
   return group.length<=7&&group.every(Boolean)&&new Set(group).size===group.length?group:null;
  };
  const initial=q.startsWith('start voice setup for ')?q.indexOf(' then '):-1;
  const startText=initial<0?q:q.slice(0,initial);
  const target=/^start voice setup for (gold|silver|bitcoin|oil|eurusd|gbpusd|nas100|nasdaq 100|nasdaq one hundred) (1m|5m|15m|30m|1h|4h|one minute|five minutes|fifteen minutes|thirty minutes|one hour|four hours)$/.exec(startText);
  if(target||startText==='start voice setup for current chart'){
   if(voiceSetup)return notice('Discard or preview the current voice setup first.');
   if(H.busy())return notice('Wait for the current task to finish before composing.');
   const tf=target&&(({'one minute':'1m','five minutes':'5m','fifteen minutes':'15m','thirty minutes':'30m','one hour':'1h','four hours':'4h'})[target[2]]||target[2]);
   const active=target?null:currentChart();
   const base=target?'show '+(target[1].startsWith('nasdaq ')?'nas100':target[1])+' '+tf:active?.base;
   if(!base||!draftTarget(base))return notice('Choose a supported market and interval on a ready chart.');
   const seed=initial<0?[]:additions(q.slice(initial+6));
   if(!seed&&initial>=0&&q.slice(initial+6).length<=280){
    const steps=q.slice(initial+6).split(' then ');
    const slots=[],parts=[];
    for(const step of steps){
     const name=missingStudy(step);
     if(name)slots.push({name,index:parts.length});
     parts.push(...(studyGroup(step)||[draftStep(step)]));
    }
    const filled=parts.filter(Boolean);
    if(slots.length&&parts.length<=7&&filled.length+slots.length===parts.length&&new Set(filled).size===filled.length)
     return requestPeriods({at:goalStarted??Date.now(),base,visible:!target,panel:active?.panel,parts,slots,lastPrice});
   }
   if(!seed)return notice('Check each addition. No draft started.');
   if(spokenGoal||goalStarted!=null)return finishPeriods(base,seed,'',active?.panel);
   voiceSetup={at:Date.now(),base,parts:seed,past:seed.length?[{base,parts:[]}]:[],future:[]};
   // Older chart hosts may provide only the market and interval for empty drafts.
   if(active&&(seed.length||active.hasPanel))voiceSetup.origin={base,panel:active.panel};
   const pattern=coaching?.enabled&&Object.entries(coaching.counts).filter(([,n])=>n>=3).sort((a,b)=>b[1]-a[1])[0];
   const goalReminder=studyGoal?(studyGoal.frame===base.split(' ')[2]?' Saved study goal available.':' Saved study goal uses '+studyGoal.frame+'. Check the interval.'):'';
   return notice('Draft started. '+(seed.length?seed.length+' additions queued. ':'')+(pattern?tips[pattern[0]]:seed.length?'Review before previewing.':'Tell me the chart additions.')+goalReminder);
  }
  if(!voiceSetup)return notice('Say start voice setup for gold one hour, for example.');
  const {base,parts,past,future}=voiceSetup;
  const checkedPreview=(steps=voiceSetup.parts)=>verifyChartPreview(base,steps);
  if(q==='validate voice setup'){
   const result=checkedPreview();
   return result.message?result:notice('Verified target and '+parts.length+' additions locally. No preview submitted.');
  }
  const snapshot=()=>({base,parts:parts.slice()});
  const change=(next,message,nextBase=base)=>{
   if(next.length>7||new Set(next).size!==next.length)return coachingNote(next.length>7?'capacity':'duplicate','That edit would duplicate a step or exceed seven additions.');
   if(nextBase===base&&next.join('|')===parts.join('|'))return notice('Draft unchanged.');
   past.push(snapshot());if(past.length>16)past.shift();future.length=0;
   voiceSetup.base=nextBase;voiceSetup.parts=next;
   return notice(message);
  };
  if(amend){
   const invalid=()=>notice('Give the study, its old period and the new period. Draft unchanged.');
   if(H.busy()||q.length>280)return invalid();
   const edits=new Map(),questions=[];
   for(const clause of amend[2].split(/, (?:and )?| and (?=(?:[eswh] ?m ?a|a ?t ?r|r ?s ?i|level) )/)){
    const pair=clause.split(' to '),exact=amend[1]==='change';
    if(pair.length!==(exact?2:1))return invalid();
    const ordinal=/^(?:the )?(first|second|third|fourth|fifth|sixth|seventh) level$/.exec(pair[0]);
    if(ordinal||pair[0].startsWith('level ')){
     const matches=parts.filter(step=>step.startsWith('mark level '));
     const next=draftStep('mark level '+(exact?pair[1]:pair[0].slice(6)));
     const reject=()=>notice('Check the old and new prices. Draft unchanged.');
     if(!next||!matches.length||ordinal&&!exact)return reject();
     if(!exact&&matches.length>1){
      if(matches.includes(next)||questions.some(x=>x.name==='level'))return reject();
      questions.push({name:'level',matches,next});
      continue;
     }
     const old=ordinal?editChoice(ordinal[1],{name:'level',matches}):exact?draftStep('mark '+pair[0]):matches[0];
     if(!matches.includes(old)||edits.has(old))return reject();
     edits.set(old,next);
     continue;
    }
    const original=draftPeriod(pair[0]);
    if(!original)return invalid();
    const target=exact?draftPeriod(pair[1],original.name):original;
    if(!target||target.name!==original.name)return invalid();
    if(target.topic.split(' ')[1]>500&&H.chartState?.()?.page==='X Charts')
     return notice('Choose periods up to 500 for X Charts. Draft unchanged.');
    const matches=parts.filter(step=>exact?step==='add '+original.topic.toLowerCase():
     step.startsWith('add '+original.name.toLowerCase()+' '));
    const next=draftStep('add '+target.topic.toLowerCase());
    if(!exact&&matches.length>1&&next){
     if(matches.includes(next)||questions.some(x=>x.name===target.name))return invalid();
     questions.push({name:target.name,matches,next});
     continue;
    }
    if(matches.length!==1||edits.has(matches[0])||!next)return invalid();
    edits.set(matches[0],next);
   }
   if(questions.length){
    const active=currentChart();
    const focus=active&&{base:active.base,panel:active.panel};
    return askEdit({draft:voiceSetup,base,parts,edits,questions,history:[],focus,at:Date.now()});
   }
   return change(parts.map(step=>edits.get(step)||step),'Updated '+[...edits.values()].map(step=>step.replace(/^(add|mark) /,'')).join(', ')+'. Draft only. Review before previewing.');
  }
  const units={'1m':1,'5m':5,'15m':15,'30m':30,'1h':60,'4h':240};
  const tolerance=/^(match|preview) duration goal within ([1-9]\d{0,5}) minutes?(?: keeping ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}) exact)?$/.exec(q);
  const budgetGoal=/^minimum duration tolerance(?: with ([0-7]) additions?)?$/.exec(q);
  const budgetPlan=/^plan duration budget with ([0-7]) additions? within (0|[1-9]\d{0,5}) minutes?(?: keeping ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}) exact)?$/.exec(q);
  const adjustBudget=/^(?:set capacity to ([0-7]) additions?|set tolerance to (0|[1-9]\d{0,5}) minutes?|keep ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}) exact|release ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2})|undo budget change|review budget constraints|prefer (fewest additions|lowest deviation|balanced limits))$/.exec(q);
  if(q.startsWith('plan duration budget')&&!budgetPlan){
   delete voiceSetup.durationPlan;delete voiceSetup.durationRequest;
   return notice('Specify zero to seven additions and a whole minute limit. Previous proposal cleared.');
  }
  const omitAnswer=/^refresh without answer for ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2})$/.exec(q);
  const refreshRepair=/^(read|choose) refresh repair ([1-9]\d?)$/.exec(q);
  const restoreRefresh=q==='restore pre-refresh answers';
  const refreshBudget=!!refreshRepair||restoreRefresh||!!omitAnswer||q==='refresh duration budget'||q==='refresh ignoring tie answers';
  const repair=/^find budget repairs(?: preserving ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}))?$/.exec(q);
  let selectRepair=/^(read|choose) budget repair ([1-9]\d?)$/.exec(q);
  const learnRepair=/^remember repair ([1-9]\d?) over ([1-9]\d?)$/.exec(q);
  const contrastRepair=/^compare budget repairs ([1-9]\d?) and ([1-9]\d?)$/.exec(q);
  const adviseRepair=!!contrastRepair||['recommend budget repair','why this budget repair','choose recommended repair','cost of keeping protections'].includes(q);
  const trimSearch=/^find draft reductions(?: keeping step ([1-7]))?$/.exec(q);
  const trimPick=/^(read|preview) draft reduction ([1-9][0-9]?)$/.exec(q);
  const tieAction=/^(read|choose) budget tie ([1-9]\d?)$/.exec(q);
  const tieCompare=/^compare budget ties ([1-9]\d?) and ([1-9]\d?)$/.exec(q);
  const tieFilter=/^which budget ties add ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2})$/.exec(q);
  let tieRule=/^(require|exclude) ((?:ema|sma|wma|hma|atr|rsi) [1-9]\d{0,2}) in budget ties$/.exec(q);
  const answerTie=['include that study','exclude that study','what changes either way','ask about another study'].includes(q);
  const reconsider=/^(explain|restore) excluded tie ([1-9]\d?)$/.exec(q);
  const guideTie=!!reconsider||q==='review tie answers'||q==='reverse last tie answer'||answerTie||!!tieRule||['next budget question','undo tie filter','show remaining ties','choose remaining tie'].includes(q);
  const followBudget=guideTie||!!tieAction||!!tieCompare||!!tieFilter||q==='review budget ties'||!!trimSearch||!!trimPick||!!learnRepair||adviseRepair||!!repair||!!selectRepair||refreshBudget||!!adjustBudget||['review settled answers','project combined budget','preview combined budget','compare budget priorities','check budget changes','inspect budget matches','check budget resilience','preview duration budget','explain duration budget','review duration budget'].includes(q);
  if(budgetPlan){delete voiceSetup.durationPlan;delete voiceSetup.durationRequest;}
  if(budgetPlan||followBudget||tolerance||budgetGoal||q==='compare duration budgets'||['audit duration goal','inspect duration goal','reconcile duration goal','preview duration goal'].includes(q)){
   const goal=studyGoal,live=currentChart();
   if(!goal||live?.base!==base||!live.studies)return notice('Verify the matching chart, its indicators and a saved study goal first.');
   const frame=base.split(' ')[2],visible=live.studies;
   const fit=voiceSetup.fit;
   if(fit&&fit.active.studies.slice().sort().join('|')!==visible.slice().sort().join('|'))return notice('Indicators changed. Try the request again.');
   const rows=goal.steps.map(step=>{
    const [,type,n]=step.split(' '),span=units[goal.frame]*Number(n),bars=span/units[frame];
    const target=draftStep('add '+type+' '+bars);
    return {step,type,span,bars,target};
   });
   const unit=units[frame];
   if(budgetGoal||q==='compare duration budgets'){
    const {points,blocked,minMissing}=durationFrontier(rows,visible,unit);
    if(!points.length)return notice('Cannot add or cover '+blocked.join(', ')+'. Change the interval or verify more visible studies.');
    if(!budgetGoal)return notice(points.map(x=>x.missing+(x.missing===1?' addition at ':' additions at ')+x.limit+' minutes').join('. ')+'. Exact matches reserved.');
    const cap=Number(budgetGoal[1]||0),best=points.find(x=>x.missing<=cap);
    if(!best)return notice('At least '+minMissing+' additional studies needed even with unlimited tolerance. Exact matches reserved.');
    return notice('Smallest maximum deviation, '+best.limit+' minutes with exact matches reserved. '+best.missing+(best.missing===1?' addition.':' additions.')+' Goal unchanged.');
   }
   let limitedGaps=null;
   if(budgetPlan||followBudget){
    const key=JSON.stringify([base,parts,visible.slice().sort(),voiceSetup.panels||[]]);
    const prior=voiceSetup.durationRequest;
    const draftKey=JSON.stringify([base,parts,voiceSetup.panels||[]]);
    const list=items=>items.map(x=>x.slice(4)).join(', ')||'none';
    const diff=(a,b)=>a.filter(x=>!b.includes(x));
    let chosenTie=null;
    if(guideTie||tieAction||tieCompare||tieFilter||q==='review budget ties'){
     if(!prior?.ties||prior.goal!==goal||prior.key!==key)return notice('No current tied budget. Recalculate for this chart.');
     const {sets,limit,cost}=prior.ties;
     const common=sets[0].filter(x=>sets.every(set=>set.includes(x)));
     const filters=prior.ties.filters||(prior.ties.filters=[]);
     const all=sets.map((_,i)=>i);
     if(q==='undo tie filter'){
      if(!filters.length||filters.length===1&&prior.ties.truncated)return notice('No tie filter to undo.');
      filters.pop();
     }
     let ids=filters.at(-1)?.ids||all;
     const rules=filters.at(-1)?.rules||[];
     const describe=items=>items.map(x=>(x.want?'include ':'exclude ')+x.target.slice(4)).join(', ')||'none';
     const record=(ids,rules)=>{
      filters.push({ids,rules});
      if(filters.length>17){filters.shift();prior.ties.truncated=true;}
     };
     const has=(i,target)=>sets[i].some(r=>r.target===target);
     const accepts=(i,r)=>has(i,r.target)===r.want;
     if(q==='review tie answers'){
      const inferred=sets[ids[0]].filter(x=>!common.includes(x)&&!rules.some(r=>r.target===x.target)&&ids.every(i=>sets[i].includes(x)));
      return notice('Your answers, '+describe(rules)+'. Implied additions, '+list(inferred.map(x=>x.target))+'.');
     }
     if(reconsider){
      const index=Number(reconsider[2])-1;
      if(!sets[index])return notice('Choose an existing option.');
      const conflicts=rules.filter(r=>!accepts(index,r));
      if(!conflicts.length)return notice('That option is already available.');
      const kept=rules.filter(r=>accepts(index,r));
      const restored=all.filter(i=>kept.every(r=>accepts(i,r)));
      if(reconsider[1]==='explain')return notice('Conflicting answers, '+describe(conflicts)+'. Removing only these leaves '+restored.length+' options.');
      record(restored,kept);ids=restored;
     }
     if(q==='reverse last tie answer'){
      if(!rules.length)return notice('No tie answer to reverse.');
      const last=rules.at(-1),changed=rules.slice(0,-1).concat({...last,want:!last.want});
      const next=all.filter(i=>changed.every(r=>accepts(i,r)));
      if(!next.length)return notice('Earlier answers prevent that reversal. No changes made.');
      record(next,changed);ids=next;
     }
     const question=prior.ties.question;
     if(answerTie&&!question)return notice('Ask for the next budget question first.');
     if(q==='what changes either way'){
      const consequences=want=>{
       const group=ids.filter(i=>has(i,question.target)===want);
       const fixed=sets[group[0]].filter(r=>group.every(i=>sets[i].includes(r))&&!ids.every(i=>sets[i].includes(r)));
       return list(fixed.map(r=>r.target));
      };
      return notice('Including '+question.target.slice(4)+' requires '+consequences(true)+'. Excluding it requires '+consequences(false)+'.');
     }
     if(answerTie&&q!=='ask about another study')tieRule=[q,q==='include that study'?'require':'exclude',question.target.slice(4)];
     if(tieRule||q==='undo tie filter')delete prior.ties.question;
     if(tieRule){
      const target='add '+tieRule[2],want=tieRule[1]==='require';
      if(!all.some(i=>has(i,target)))return notice('No tied option adds that period.');
      const next=ids.filter(i=>has(i,target)===want);
      if(!next.length){
       const alternatives=all.filter(i=>has(i,target)===want);
       if(!alternatives.length)return notice('Every optimal set requires '+target.slice(4)+'. Earlier choices retained.');
       const costs=alternatives.map(i=>rules.filter(r=>!accepts(i,r)).length),least=Math.min(...costs);
       const closest=alternatives.filter((_,k)=>costs[k]===least).map(i=>i+1);
       return notice('That conflicts with every remaining option. Minimum answers to revisit, '+least+'. Closest options, '+closest.join(', ')+'. Earlier choices retained.');
      }
      if(next.length===ids.length)return notice('Every remaining option already meets that condition.');
      record(next,rules.concat({target,want}));ids=next;
     }
     const remaining=ids.map(i=>i+1).join(', ');
     if((q==='next budget question'||answerTie)&&ids.length>1){
      const skipped=q==='ask about another study'?[...question.skipped,question.target]:[];
      const memo=new Map(),targets=[...new Set(sets.flat().map(r=>r.target))];
      const solve=group=>{
       if(group.length<2)return {depth:0};
       const key=group.join(',');
       if(memo.has(key))return memo.get(key);
       let best=null;
       for(const target of targets){
        if(group===ids&&skipped.includes(target))continue;
        const yes=group.filter(i=>has(i,target)),no=group.filter(i=>!has(i,target));
        if(!yes.length||!no.length)continue;
        const depth=1+Math.max(solve(yes).depth,solve(no).depth),width=Math.max(yes.length,no.length);
        if(!best||depth<best.depth||depth===best.depth&&width<best.width)best={depth,width,target,yes:yes.length,no:no.length};
       }
       memo.set(key,best);return best;
      };
      const ask=solve(ids);
      if(!ask)return notice('No other distinction remains. The previous question is still open.');
      prior.ties.question={target:ask.target,skipped};
      return notice('Include '+ask.target.slice(4)+'? With it, '+ask.yes+'. Without it, '+ask.no+'. Worst case, '+ask.depth+(ask.depth===1?' decision':' decisions')+' including this one.');
     }
     if(guideTie&&q!=='choose remaining tie'){
      const fixed=sets[ids[0]].filter(x=>ids.every(i=>sets[i].includes(x)));
      return notice('Remaining options, '+remaining+'. Required additions, '+list(fixed.map(x=>x.target))+'.');
     }
     if(q==='choose remaining tie'&&ids.length!==1)return notice('Still ambiguous. Remaining options, '+remaining+'.');
     if(tieFilter){
      const ids=(filters.at(-1)?.ids||all).filter(i=>has(i,'add '+tieFilter[1])).map(i=>i+1);
      return notice(ids.length?'Matching options, '+ids.join(', ')+'.':'No tied option adds that period on this chart.');
     }
     if(tieCompare){
      const [a,b]=tieCompare.slice(1).map(n=>sets[Number(n)-1]);
      if(!a||!b||a===b)return notice('Choose two distinct tied options.');
      return notice('Only in the first, '+list(diff(a,b).map(x=>x.target))+'. Only in the second, '+list(diff(b,a).map(x=>x.target))+'. Same total deviation, '+cost+' minutes.');
     }
     if(!tieAction&&!guideTie)return notice(sets.length+' distinct addition sets. Required in all, '+list(common.map(x=>x.target))+'. Maximum deviation '+limit+' minutes.');
     const index=tieAction?Number(tieAction[2])-1:ids[0];
     const selected=sets[index];
     if(!selected)return notice('Choose an option from 1 to '+sets.length+'.');
     if(tieAction?.[1]==='read')return notice('Add '+list(selected.map(x=>x.target))+'. Exact source requirements, '+list(selected.map(x=>x.step))+'. Total deviation '+cost+' minutes.');
     if(!ids.includes(index))return notice('That option was filtered out. Undo the filter before choosing it.');
     chosenTie=diff(selected,common).map(x=>x.step.slice(4));
    }
    if(trimSearch||trimPick||q==='project combined budget'||q==='preview combined budget'){
     if(!prior||prior.goal!==goal||prior.key!==key)return notice('Recalculate the budget before combining additions.');
     if(voiceSetup.panels?.length||voiceSetup.staged||!parts.length)return notice('Use a single unstaged chart with queued additions.');
     const duplicate=parts.filter(x=>visible.includes(x));
     const original=diff(parts,duplicate);
     const solveCombined=retained=>{
      const queued=retained.filter(x=>x.startsWith('add '));
      const projected=visible.concat(queued);
      const slots=Math.min(prior.cap-queued.length,7-retained.length);
      if(slots<0)return notice('Queued indicators alone exceed the cap by '+(-slots)+'. Nothing removed.');
      const forced=rows.filter(x=>prior.pins.includes(x.step.slice(4))&&!projected.includes(x.target));
      const free=rows.filter(x=>!forced.includes(x));
      const {points,blocked}=durationFrontier(free,projected,unit);
      if(!points.length)return notice('Cannot cover '+blocked.join(', ')+'. Check the interval.');
      const allowed=points.filter(p=>p.limit<=prior.limit);
      if(!allowed.length)return notice('Queued studies cannot meet the time limit. Minimum deviation '+points[0].limit+' minutes.');
      const feasible=allowed.filter(p=>p.missing+forced.length<=slots);
      if(!feasible.length){
       const extra=allowed.at(-1).missing+forced.length;
       return notice('Combined request needs '+(queued.length+extra)+' indicator slots and '+(retained.length+extra)+' total steps. Cap '+prior.cap+', step limit seven. No preview submitted.');
      }
      const usage=p=>Math.max((queued.length+forced.length+p.missing)*(prior.limit||1),p.limit*(prior.cap||1));
      const point=prior.objective==='fewest additions'?feasible.at(-1):prior.objective==='balanced limits'?
       feasible.reduce((a,b)=>usage(b)<usage(a)?b:a):feasible[0];
      return {retained,queued,projected,slots,forced,free,point};
     };
     if(trimSearch){
      delete prior.reductions;
      const keep=parts[Number(trimSearch[1])-1];
      if(trimSearch[1]&&!original.includes(keep))return notice('Choose a pending step that is not already visible.');
      const eligible=original.filter(x=>x.startsWith('add ')&&x!==keep&&!rows.some(r=>r.target===x&&prior.pins.includes(r.step.slice(4))));
      let size=Infinity,choices=[];
      for(let mask=0;mask<(1<<eligible.length);mask++){
       const omit=eligible.filter((_,k)=>mask&(1<<k));
       if(omit.length>size)continue;
       const result=solveCombined(diff(original,omit));
       if(!result.point)continue;
       if(!mask)return notice('All additions fit. No reduction needed.');
       if(omit.length<size){size=omit.length;choices=[];}
       choices.push({omit,limit:result.point.limit,count:result.queued.length+result.forced.length+result.point.missing});
      }
      if(!choices.length)return notice('Omitting eligible indicators cannot resolve the limits. Levels and protected steps retained.');
      choices.sort((a,b)=>a.limit-b.limit||a.count-b.count);
      prior.reductions=choices;
      return notice(choices.length+(choices.length===1?' option.':' options.')+' Minimum omissions '+size+'. Required in every option, '+list(eligible.filter(x=>choices.every(c=>c.omit.includes(x))))+'. No draft changes.');
     }
     const reduction=trimPick&&prior.reductions?.[Number(trimPick[2])-1];
     if(trimPick&&!reduction)return notice('Find draft reductions first and select a listed option.');
     const result=solveCombined(reduction?diff(original,reduction.omit):original);
     if(!result.point)return result;
     const {retained,queued,projected,slots,forced,free,point}=result;
     const match=matchDurations(free,projected,unit,point.limit);
     const tied=match.open.filter((r,i)=>match.options[i].size>1&&match.options[i].has(null));
     if(tied.length)return notice('Choose an exact requirement first, '+tied.map(r=>r.step.slice(4)).join(' or ')+'.');
     const extra=match.open.filter((r,i)=>match.options[i].has(null)).concat(forced).map(x=>x.target);
     const combined=retained.concat(extra);
     if(!combined.length)return notice(reduction?'Omit '+list(reduction.omit)+'. All requirements already covered. No preview needed.':'All queued indicators already visible. No additions needed.');
     if(extra.includes(null)||extra.length>slots)return notice('Unable to verify the combined set.');
     if(trimPick?.[1]==='read')return notice('Omit '+reduction.omit.map(x=>'step '+(parts.indexOf(x)+1)+' '+x.slice(4)).join(', ')+'. Add '+list(extra)+'. Maximum deviation '+point.limit+' minutes. '+combined.length+' total steps.');
     if(q==='project combined budget')return notice('Retain '+retained.length+(retained.length===1?' step.':' steps.')+' Skip visible '+list(duplicate)+'. Add '+list(extra)+'. '+(queued.length+extra.length)+' indicator slots. Maximum deviation '+point.limit+' minutes.');
     if(H.busy())return notice('Page busy. Draft retained.');
     return {...checkedPreview(combined),guard:()=>{
      const latest=currentChart();
      return goal===studyGoal&&latest?.base===base&&latest.studies?.slice().sort().join('|')===visible.slice().sort().join('|');
     }};
    }
    if(q==='review settled answers'){
     if(!prior||prior.goal!==goal||prior.key!==key)return notice('Refresh the budget before reviewing settled answers.');
     const settled=prior.settled||[];
     return notice(settled.length?settled.map(r=>(r.want?'Include ':'Exclude ')+r.target.slice(4)+
      (visible.includes(r.target)?' already visible':' settled by the current options')).join('. ')+'.':'No settled answers in this budget.');
    }
    if(q==='check budget changes'||refreshBudget){
     if(!prior||prior.goal!==goal||prior.draftKey!==draftKey)return notice('The draft or goal changed. Plan the budget again.');
     if(q==='check budget changes'){
      if(prior.key===key)return notice('No visible indicator changes.');
      const added=diff(visible,prior.visible),lost=diff(prior.visible,visible);
      const exact=rows.map(x=>x.target);
      return notice('Newly visible, '+list(added)+'. No longer visible, '+list(lost)+'. Exact requirements gained, '+list(added.filter(x=>exact.includes(x)))+
       '. Exact requirements lost, '+list(lost.filter(x=>exact.includes(x)))+'.');
     }
    }
    if(repair||selectRepair||learnRepair||adviseRepair){
     if(!prior||prior.goal!==goal||prior.key!==key)return notice('Recalculate the budget before checking repairs.');
     const market=base.split(' ')[1];
     const studyKey=name=>{
      const r=rows.find(x=>x.step.slice(4)===name);
      return r.type+' '+r.span+' minutes';
     };
     if(learnRepair){
      const [a,b]=learnRepair.slice(1).map(n=>prior.repairs?.[Number(n)-1]);
      if(!a||!b||a===b)return notice('Compare two different listed repairs first.');
      const keep=diff(b.release,a.release),drop=diff(a.release,b.release);
      if(keep.length!==1||drop.length!==1)return notice('Multiple protections differ. Choose options differing by one exchange.');
      const id=voiceSetup.voteId||(voiceSetup.voteId={});
      const vote={market,id,keep:studyKey(keep[0]),drop:studyKey(drop[0])};
      repairVotes=repairVotes.filter(x=>x.id!==id).slice(-7);
      repairVotes.push(vote);
      return notice('Remembered for this call on '+market+', keep '+vote.keep+' before '+vote.drop+'. No changes made.');
     }
     if(contrastRepair){
      const [a,b]=contrastRepair.slice(1).map(n=>prior.repairs?.[Number(n)-1]);
      if(!a||!b||a===b)return notice('Compare two distinct listed options.');
      const delta=(n,label)=>n===0?'same '+label:Math.abs(n)+(n>0?' more ':' fewer ')+label;
      return notice('First option keeps '+(diff(b.release,a.release).join(', ')||'none')+' instead of '+(diff(a.release,b.release).join(', ')||'none')+
       '. '+delta(a.limit-b.limit,'minutes of maximum deviation')+', '+delta(a.missing-b.missing,'additions')+'.');
     }
     if(q==='cost of keeping protections'){
      const forced=rows.filter(x=>prior.pins.includes(x.step.slice(4))&&!visible.includes(x.target));
      const fit=durationFrontier(rows.filter(x=>!forced.includes(x)),visible,unit).points.filter(p=>p.limit<=prior.limit).at(-1);
      if(!fit)return notice('Extra slots alone cannot protect all requirements at this tolerance.');
      const needed=fit.missing+forced.length;
      return notice('Keeping every protection needs '+needed+' slots, '+Math.max(0,needed-prior.cap)+' beyond the cap. Reserved additions, '+list(forced.map(x=>x.target))+'.');
     }
     const votes=repairVotes.filter(x=>x.market===market&&x.id!==voiceSetup.voteId);
     const suggestion=choices=>{
      if(!choices||choices.length<2)return null;
      const losses=choices.map(c=>c.release.map(studyKey));
      const wins=(a,b)=>votes.filter(v=>!a.includes(v.keep)&&a.includes(v.drop)&&b.includes(v.keep)&&!b.includes(v.drop)).length;
      const winner=losses.findIndex(a=>losses.every(b=>a===b||wins(a,b)-wins(b,a)>=2));
      if(winner<0)return null;
      const choice=choices[winner];
      const kept=prior.pins.filter(x=>!choice.release.includes(x)&&choices.some(c=>c.release.includes(x)));
      const lead=Math.min(...losses.filter((_,i)=>i!==winner).map(b=>wins(losses[winner],b)-wins(b,losses[winner])));
      const penalty=choice.limit-choices[0].limit;
      const message=' Earlier choices on '+market+' favor option '+(winner+1)+' to preserve '+kept.join(', ')+'. Maximum deviation '+choice.limit+' minutes.'+
       (penalty?' That costs '+penalty+' extra minutes versus option 1.':'');
      return {winner,lead,message};
     };
     if(adviseRepair){
      const rec=suggestion(prior.repairs);
      if(!rec)return notice('No clear preference. '+(!prior.repairs||prior.repairs.length<2?'Find at least two options first.':
       votes.length<2?'Need two earlier choices for this market.':'No option leads every alternative by two votes.'));
      if(q==='why this budget repair')return notice('Minimum vote lead '+rec.lead+' across '+votes.length+' earlier market choices.'+rec.message);
      if(q==='recommend budget repair')return notice(rec.message);
      selectRepair=[q,'choose',rec.winner+1];
     }
     if(repair){
      delete prior.repairs;
      const {pins,cap,limit}=prior;
      if(repair[1]&&!pins.includes(repair[1]))return notice('Choose an already protected study.');
      const eligible=pins.filter(name=>name!==repair[1]);
      let size=Infinity,choices=[];
      for(let mask=0;mask<1<<eligible.length;mask++){
       const release=eligible.filter((_,i)=>mask&(1<<i));
       if(release.length>size)continue;
       const forced=rows.filter(x=>pins.includes(x.step.slice(4))&&!release.includes(x.step.slice(4))&&!visible.includes(x.target));
       if(forced.length>cap)continue;
       const free=rows.filter(x=>!forced.includes(x));
       const best=durationFrontier(free,visible,unit).points.find(p=>p.missing+forced.length<=cap);
       if(!best||best.limit>limit)continue;
       if(!mask)return notice('Limits already feasible. No protection needs to change.');
       if(release.length<size){choices=[];size=release.length;}
       choices.push({release,limit:best.limit,missing:best.missing+forced.length});
      }
      if(!choices.length)return notice('Releasing eligible protections alone cannot meet both limits. No changes made.');
      choices.sort((a,b)=>a.limit-b.limit||a.missing-b.missing);
      prior.repairs=choices;
      const required=eligible.filter(name=>choices.every(c=>c.release.includes(name)));
      return notice(choices.length+' minimal options. Release count '+size+'. Required in every option, '+(required.join(', ')||'none')+'. Lowest maximum deviation '+choices[0].limit+' minutes.'+(suggestion(choices)?.message||''));
     }
     const selected=prior.repairs?.[Number(selectRepair[2])-1];
     if(!selected)return notice('Find repairs first and choose a listed option.');
     if(selectRepair[1]==='read'){
      const retained=prior.pins.filter(name=>!selected.release.includes(name));
      return notice('Release '+selected.release.join(', ')+'. Still protected, '+(retained.join(', ')||'none')+'. Maximum deviation '+selected.limit+' minutes. Additions '+selected.missing+'.');
     }
    }
    if(budgetPlan||adjustBudget||refreshBudget||selectRepair||chosenTie){
     if(!budgetPlan&&!refreshBudget&&(!prior||prior.key!==key||prior.goal!==goal))return notice('Recalculate the duration budget for the current chart and draft.');
     let cap=budgetPlan?Number(budgetPlan[1]):prior.cap,limit=budgetPlan?Number(budgetPlan[2]):prior.limit;
     let objective=budgetPlan?(fit?.fewest?'fewest additions':'lowest deviation'):prior.objective;
     let pins=fit?fit.pins:budgetPlan?(budgetPlan[3]?[budgetPlan[3]]:[]):prior.pins.slice();
     const history=budgetPlan?[]:prior.history.slice();
     const activeRules=prior?.ties?.filters?.at(-1)?.rules||[];
     const tieAnswers=activeRules.concat((prior?.settled||[]).filter(r=>!activeRules.some(a=>a.target===r.target)));
     let replay=q==='refresh duration budget'?tieAnswers:[];
     if(restoreRefresh){
      const backup=prior.beforeRepair;
      if(!backup)return notice('No saved pre-repair answers.');
      if(backup.key!==key)return notice('Return to the original chart indicators before restoring answers.');
      voiceSetup.durationRequest=backup.request;
      delete voiceSetup.durationPlan;
      return notice('Earlier decisions restored. Refresh before previewing. No approval restored.');
     }
     if(refreshRepair){
      const menu=prior.refreshRepair;
      if(!menu||menu.key!==key)return notice('Chart evidence changed or no recent conflict. Refresh the budget first.');
      const selected=menu.options[Number(refreshRepair[2])-1];
      if(!selected)return notice('Choose a repair from 1 to '+menu.options.length+'.');
      if(refreshRepair[1]==='read')return notice('Revisit '+selected.drop.map(r=>(r.want?'include ':'exclude ')+r.target.slice(4)).join(', ')+
       '. Retain '+(tieAnswers.length-selected.drop.length)+' answers. Possible addition sets, '+selected.count+'.');
      replay=tieAnswers.filter(r=>!selected.drop.includes(r));
     }
     if(omitAnswer){
      replay=tieAnswers.filter(r=>r.target!=='add '+omitAnswer[1]);
      if(replay.length===tieAnswers.length)return notice('No earlier answer for that period. Request unchanged.');
     }
     if(chosenTie){
      pins.push(...chosenTie);
      history.push({cap,limit,pins:prior.pins,objective:prior.objective,replay:tieAnswers});if(history.length>8)history.shift();
     }
     if(selectRepair){
      const selected=prior.repairs[Number(selectRepair[2])-1];
      pins=pins.filter(name=>!selected.release.includes(name));
      history.push({cap,limit,pins:prior.pins,objective:prior.objective,replay:tieAnswers});if(history.length>8)history.shift();
     }
     if(adjustBudget){
      if(q==='review budget constraints')return notice('Addition cap '+cap+'. Maximum '+limit+' minutes. Priority, '+objective+'. Protected, '+(pins.join(', ')||'none')+'.');
      if(q==='undo budget change'){
       if(!history.length)return notice('No earlier budget settings.');
       ({cap,limit,pins,objective,replay=[]}=history.pop());
      }else{
       if(adjustBudget[1])cap=Number(adjustBudget[1]);
       if(adjustBudget[2])limit=Number(adjustBudget[2]);
       if(adjustBudget[3]&&!pins.includes(adjustBudget[3]))pins.push(adjustBudget[3]);
       if(adjustBudget[4])pins=pins.filter(x=>x!==adjustBudget[4]);
       if(adjustBudget[5])objective=adjustBudget[5];
       if(objective===prior.objective&&cap===prior.cap&&limit===prior.limit&&pins.length===prior.pins.length)return notice('Budget constraints unchanged.');
       history.push({cap:prior.cap,limit:prior.limit,pins:prior.pins,objective:prior.objective,replay:tieAnswers});if(history.length>8)history.shift();
      }
     }
     const fixed=pins.map(name=>rows.find(x=>x.step==='add '+name));
     if(fixed.some(x=>!x?.target))return notice('Choose a saved study that converts exactly.');
     const previous=voiceSetup.durationPlan;
     delete voiceSetup.durationPlan;
     voiceSetup.durationRequest={goal,key,draftKey,visible:visible.slice(),cap,limit,pins,history,objective};
     const forced=fixed.filter(x=>!visible.includes(x.target));
     const free=rows.filter(x=>!forced.includes(x));
     const frontier=durationFrontier(free,visible,unit);
     const points=frontier.points.map(x=>({...x,missing:x.missing+forced.length}));
     if(!points.length){
      if(replay.length){voiceSetup.durationRequest=prior;if(previous)voiceSetup.durationPlan=previous;}
      return notice('Cannot cover '+frontier.blocked.join(', ')+'. Change intervals first.');
     }
     const within=points.filter(x=>x.limit<=limit).at(-1);
     if(fit?.fewest&&within){cap=within.missing;voiceSetup.durationRequest.cap=cap;}
     const feasible=points.filter(x=>x.missing<=cap&&x.limit<=limit);
     const usage=p=>Math.max(p.missing*(limit||1),p.limit*(cap||1));
     const balanced=feasible.reduce((a,b)=>!a||usage(b)<usage(a)?b:a,null);
     const best=objective==='fewest additions'&&feasible.length?feasible.at(-1):
      objective==='balanced limits'&&balanced?balanced:points.find(x=>x.missing<=cap);
     if((!best||best.limit>limit)&&replay.length){
      voiceSetup.durationRequest=prior;if(previous)voiceSetup.durationPlan=previous;
      return notice('Limits conflict after recalculation. Earlier answers retained. Check the chart or start a fresh calculation.');
     }
     if(!best||best.limit>limit)return notice('Limits conflict. '+(best?'At this addition cap allow at least '+best.limit+' minutes. ':'Minimum additions, '+points.at(-1).missing+'. ')+
      (within?'At this tolerance allow '+within.missing+' additions.':'No addition count fits this tolerance.'));
     const match=matchDurations(free,visible,unit,best.limit);
     const ties=match.open.filter((x,i)=>match.options[i].has(null)&&match.options[i].size>1);
     const sets=match.gapSets.map(set=>set.concat(forced));
     const filters=[];
     let survivors=sets.map((_,i)=>i),resolved=0;
     const applied=[],settled=[];
     for(const rule of replay){
      const next=survivors.filter(i=>sets[i].some(r=>r.target===rule.target)===rule.want);
      if(!next.length){
       if(rule.want&&visible.includes(rule.target)){settled.push(rule);resolved++;continue;}
       voiceSetup.durationRequest=prior;
       if(previous)voiceSetup.durationPlan=previous;
       const losses=sets.map(set=>replay.filter(r=>!((r.want&&visible.includes(r.target))||set.some(x=>x.target===r.target)===r.want)));
       const least=Math.min(...losses.map(x=>x.length));
       const closest=losses.filter(x=>x.length===least);
       const necessary=replay.filter(r=>closest.every(group=>group.includes(r)));
       let suffix='';
       if(q==='refresh duration budget'){
        const unique=new Map();
        for(const drop of closest){
         const id=JSON.stringify(drop);
         if(!unique.has(id))unique.set(id,{drop,count:0});
         unique.get(id).count++;
        }
        prior.refreshRepair={key,options:[...unique.values()]};
        suffix=' Refresh repair options, '+unique.size+'.';
       }
       return notice('Earlier answer conflicts with the revised options, '+(rule.want?'include ':'exclude ')+rule.target.slice(4)+
        '. Minimum answers to revisit, '+least+'. Unavoidable, '+list(necessary.map(r=>r.target))+'. Earlier request retained.'+suffix);
      }
      if(next.length===survivors.length){settled.push(rule);resolved++;continue;}
      applied.push(rule);filters.push({ids:next,rules:applied.slice()});survivors=next;
     }
     if(refreshRepair){
      const {beforeRepair,refreshRepair:oldMenu,...request}=prior;
      voiceSetup.durationRequest.beforeRepair={key:prior.key,request};
     }
     voiceSetup.durationRequest.settled=settled;
     const recovered=replay.length?'Answers restored, '+applied.length+'. Already settled, '+resolved+'. ':'';
     if(ties.length){
      voiceSetup.durationRequest.ties={sets,limit:best.limit,cost:match.cost,filters};
      if(replay.length)return notice(recovered+'Remaining options, '+survivors.map(i=>i+1).join(', ')+'. No plan staged.');
      return notice('Tied choices. '+sets.length+' addition sets. Specify which goal to keep exact, '+ties.map(x=>x.step.slice(4)).join(' or ')+'. No plan staged.');
     }
     const gaps=match.open.filter((r,i)=>match.options[i].has(null));
     gaps.push(...forced);
     if(gaps.some(r=>!r.target)||gaps.length>cap)return notice('Cannot satisfy both limits.');
     const more=points.find(x=>x.missing<=cap+1);
     const less=points.find(x=>x.missing<best.missing);
     const reason=(best!==feasible[0]?'Within the existing cap, prioritizing accuracy saves '+(best.limit-feasible[0].limit)+' minutes. ':more.limit<best.limit?'One more slot saves '+(best.limit-more.limit)+' minutes. ':'Another slot cannot improve this limit. ')+
      (less?'Fewer additions require '+less.limit+' minutes.':'No smaller addition count is feasible.');
     const report=recovered+'Maximum deviation '+best.limit+' minutes. Total '+match.cost+' minutes. Add '+(gaps.map(x=>x.target.slice(4)).join(', ')||'nothing')+'.';
     const details=rows.map(r=>{
      if(gaps.includes(r))return r.step.slice(4)+' needs new '+r.target.slice(4);
      const i=match.open.indexOf(r);
      if(i<0)return r.step.slice(4)+' exact via '+r.target.slice(4);
      return r.step.slice(4)+' can use '+[...match.options[i]].sort().map(x=>{
       const delta=Number(x.split(' ')[2])*unit-r.span;
       return x.slice(4)+' at '+Math.abs(delta)+' minutes '+(delta<0?'shorter':'longer');
      }).join(' or ');
     }).join('. ')+'.';
     const summary=(label,p)=>label+', '+p.missing+(p.missing===1?' slot at ':' slots at ')+p.limit+' minutes';
     const comparison=summary('Lowest deviation',feasible[0])+'. '+summary('Fewest additions',feasible.at(-1))+'. '+summary('Balanced',balanced)+'.';
     voiceSetup.durationPlan={goal,key,gaps,reason,report,details,comparison};
     if(refreshBudget&&previous){
      const before=previous.gaps.map(x=>x.target),after=gaps.map(x=>x.target);
      return notice('Newly proposed, '+list(diff(after,before))+'. No longer proposed, '+list(diff(before,after))+'. '+report);
     }
     return notice(report);
    }
    const saved=voiceSetup.durationPlan;
    if(!saved||saved.goal!==goal||saved.key!==key)return notice('Recalculate the duration budget for the current chart and draft.');
    if(q==='compare budget priorities')return notice(saved.comparison);
    if(q==='inspect budget matches')return notice(saved.details);
    if(q==='check budget resilience'){
     const {pins,cap,limit}=prior;
     const critical=[],extra=[];
     for(const step of visible){
      const left=visible.filter(x=>x!==step);
      const forced=rows.filter(x=>pins.includes(x.step.slice(4))&&!left.includes(x.target));
      const {points}=durationFrontier(rows.filter(x=>!forced.includes(x)),left,unit);
      const feasible=points.filter(x=>x.limit<=limit&&x.missing+forced.length<=cap);
      if(!feasible.length)critical.push(step);
      else if(feasible.at(-1).missing+forced.length>saved.gaps.length)extra.push(step);
     }
     return notice('Losing any one of these breaks the limits, '+list(critical)+'. Needs extra additions within limits, '+list(extra)+'. No chart changes.');
    }
    if(q==='explain duration budget')return notice(saved.reason);
    if(q==='review duration budget')return notice(saved.report);
    if(!saved.gaps.length)return notice('No additional indicators needed.');
    limitedGaps=saved.gaps;
   }
   if(tolerance){
    const pinned=tolerance[3]&&rows.find(r=>r.step==='add '+tolerance[3]);
    if(tolerance[3]&&!pinned)return notice('Choose a study from the original saved goal. No preview submitted.');
    if(pinned&&!pinned.target)return notice('That required period cannot convert exactly. Choose a compatible interval.');
    const force=pinned&&!visible.includes(pinned.target);
    const match=matchDurations(force?rows.filter(r=>r!==pinned):rows,visible,unit,Number(tolerance[2]));
    if(force){match.open.push(pinned);match.options.push(new Set([null]));match.missing++;}
    if(tolerance[1]==='match'){
     const details=match.open.map((r,i)=>r.step.slice(4)+' on '+goal.frame+' maps to '+
      [...match.options[i]].sort().map(x=>x?x.slice(4):'uncovered').join(' or '));
     return notice((rows.length-match.open.length)+' exact. '+match.missing+' uncovered. Total deviation '+match.cost+' minutes. '+match.assignments+' optimal '+(match.assignments===1?'assignment. ':'assignments. ')+details.join('. '));
    }
    if(match.options.some(set=>set.size>1&&set.has(null)))return notice('Tied assignments leave different goals uncovered. Narrow the tolerance or preview the exact goal.');
    limitedGaps=match.open.filter((r,i)=>match.options[i].has(null));
    if(!limitedGaps.length)return notice('All durations covered within tolerance. No preview needed.');
   }
   const blocked=(limitedGaps||rows).filter(x=>!x.target);
   if(blocked.length){
    const options=Object.keys(units).filter(tf=>rows.every(x=>x.span%units[tf]===0&&x.span/units[tf]<=999));
    return notice(blocked.map(x=>x.step.slice(4)+(x.bars>999?' exceeds 999 bars':' needs fractional bars')).join('. ')+
     '. Compatible intervals, '+options.join(', ')+'. No edits made.');
   }
   const required=rows.map(x=>x.target),gaps=limitedGaps?limitedGaps.map(x=>x.target):required.filter(x=>!visible.includes(x));
   if(q==='audit duration goal')return notice('Nominal durations from '+goal.frame+' to '+frame+'. '+rows.map(x=>
    x.step.slice(4)+' needs '+x.bars+' bars, '+(visible.includes(x.target)?'visible':parts.includes(x.target)?'queued':'missing')).join('. ')+'.');
   if(q==='inspect duration goal'){
    const differences=[];
    for(const row of rows){
     if(!gaps.includes(row.target))continue;
     const candidates=visible.filter(x=>x.startsWith('add '+row.type+' ')).map(x=>({x,delta:Number(x.split(' ')[2])*units[frame]-row.span}));
     if(!candidates.length){differences.push(row.target.slice(4)+' has no visible match in its family');continue;}
     const distance=Math.min(...candidates.map(c=>Math.abs(c.delta)));
     differences.push(row.target.slice(4)+' nearest '+candidates.filter(c=>Math.abs(c.delta)===distance)
      .map(c=>c.x.slice(4)+' is '+distance+' minutes '+(c.delta<0?'shorter':'longer')).join(' or '));
    }
    return notice(differences.join('. ')||'All target durations are visible.');
   }
   if(voiceSetup.panels?.length||voiceSetup.staged)return notice('Use a single unstaged chart for duration changes.');
   if(q==='reconcile duration goal'){
    const next=parts.filter(x=>!required.includes(x)||!visible.includes(x)).concat(gaps.filter(x=>!parts.includes(x)));
    return change(next,'Updated missing durations in the draft. Other additions retained.');
   }
   if(H.busy()||!gaps.length||parts.some(x=>!(limitedGaps?gaps:required).includes(x)))return notice('Check page readiness, missing durations and unrelated additions first. No preview submitted.');
   const signature=visible.slice().sort().join('|');
   return {...checkedPreview(gaps),guard:()=>{
    const latest=currentChart();
    return studyGoal===goal&&latest?.base===base&&latest.studies?.slice().sort().join('|')===signature;
   }};
  }
  if(q==='capture voice study goal'){
   if(studyGoal)return notice('A goal exists. Clear it before capturing another.');
   const active=currentChart();
   if(active?.base!==base||!active.studies?.length||active.studies.length>7)return notice('Use a matching chart with one to seven verified indicators.');
   studyGoal={frame:base.split(' ')[2],steps:active.studies.slice()};
   return notice('Visible periods saved as the goal for this page.');
  }
  if(['project voice study goal','reconcile voice study goal','preview voice study goal gaps','inspect voice study goal conflicts','trim voice study goal extras'].includes(q)){
   if(!studyGoal||studyGoal.frame!==base.split(' ')[2])return notice('Use a saved goal matching the draft interval first.');
   const required=studyGoal.steps;
   if(q==='trim voice study goal extras'){
    const kept=parts.filter(x=>!x.startsWith('add ')||required.includes(x));
    if(!kept.some(x=>required.includes(x)))return notice('No matching draft studies. Draft retained.');
    return change(kept,'Removed only draft studies outside the goal. Chart unchanged.');
   }
   const active=currentChart();
   if(active?.base!==base||!active.studies)return notice('Verify the full study list on the matching chart first.');
   const visible=active.studies;
   const gaps=required.filter(x=>!visible.includes(x));
   const missing=gaps.filter(x=>!parts.includes(x));
   const list=items=>items.map(x=>x.slice(4)).join(', ')||'none';
   if(q==='project voice study goal')return notice('Visible '+list(required.filter(x=>visible.includes(x)))+'. Queued '+list(gaps.filter(x=>parts.includes(x)))+'. Still missing '+list(missing)+'.');
   if(q==='inspect voice study goal conflicts'){
    const alternatives=[...new Set([...visible,...parts])].filter(x=>x.startsWith('add ')&&!required.includes(x)&&required.some(y=>y.split(' ')[1]===x.split(' ')[1]));
    return notice('Other periods in goal families, '+list(alternatives)+'.');
   }
   if(q==='reconcile voice study goal'){
    const next=parts.filter(x=>!required.includes(x)||!visible.includes(x)).concat(missing);
    return change(next,'Removed visible goal duplicates and filled missing periods. Other draft additions retained.');
   }
   if(H.busy()||!gaps.length)return notice('Page busy or no goal gaps. No preview submitted.');
   if(parts.some(x=>!required.includes(x)))return notice('Unrelated additions in the draft. Review them before a goal-only preview.');
   const expectedGoal=studyGoal;
   return {...checkedPreview(gaps),guard:()=>{
    if(studyGoal!==expectedGoal)return false;
    const latest=currentChart();
    return latest?.base===base&&latest.studies&&required.every(x=>visible.includes(x)===latest.studies.includes(x));
   }};
  }
  if(q==='save voice study goal'||q==='replace voice study goal'){
   const steps=parts.filter(x=>x.startsWith('add '));
   if(!steps.length)return notice('Add at least one indicator first.');
   if(studyGoal&&q.startsWith('save'))return notice('A goal exists. Use replace instead of save to overwrite it.');
   studyGoal={frame:base.split(' ')[2],steps};
   return notice('Saved indicator periods and interval for this page only. Marks and markets excluded.');
  }
  if(['check voice study goal','fill voice study goal','scale voice study goal','audit voice study goal','preview voice setup if goal met'].includes(q)){
   if(!studyGoal)return notice('Save a voice study goal first.');
   const interval=base.split(' ')[2],scale=q==='scale voice study goal';
   if(!scale&&interval!==studyGoal.frame)return notice('Study goal uses '+studyGoal.frame+'. Match that interval first.');
   const expected=studyGoal.steps.map(x=>{
    const [,type,n]=x.split(' ');
    return draftStep('add '+type+' '+(Number(n)*units[studyGoal.frame]/units[interval]));
   });
   if(expected.includes(null))return notice('Cannot match every goal period exactly. Draft unchanged.');
   const audit=q==='audit voice study goal',active=audit?currentChart():null;
   if(audit&&(active?.base!==base||!active.studies))return notice('Verify the full study list on the matching chart first.');
   const existing=audit?active.studies:parts;
   const missing=expected.filter(x=>!existing.includes(x));
   if(scale||q==='fill voice study goal')return change(parts.concat(missing),'Missing goal studies added to the draft. Saved goal unchanged.');
   const scope=audit?'Visible chart':'Draft';
   if(missing.length)return notice(scope+' missing '+missing.map(x=>x.slice(4)).join(', ')+'.');
   if(q==='preview voice setup if goal met'){
    const expectedGoal=studyGoal;
    return H.busy()?notice('Page busy. Draft retained.'):{...checkedPreview(),guard:()=>studyGoal===expectedGoal};
   }
   return notice(scope+' meets the study goal.');
  }
  if(['pin visible voice studies','review visible voice studies','scale visible voice studies','check voice overlaps','preview voice setup if studies unchanged','preview voice setup skipping visible studies','check voice target','compare voice studies','copy visible voice studies','skip visible voice studies','preview voice setup if active'].includes(q)){
   const active=currentChart();
   if(!active)return notice('The active chart is not verified. Draft unchanged.');
   const matches=active.base===base;
   if(q==='check voice target'){
    const origin=voiceSetup.origin;
    if(origin&&(origin.base!==active.base||origin.panel!==active.panel))
     return notice('The original panel changed. Return to the original '+origin.base.slice(5)+' panel before previewing.');
    return notice(matches?'Draft matches the active chart.':'Active chart '+active.base.slice(5)+'. Draft target '+base.slice(5)+'.');
   }
   if(q==='preview voice setup if active'){
    if(!matches||!parts.length||H.busy())return notice('A ready matching chart and at least one addition are required. No preview submitted.');
    return {...checkedPreview(),guard:()=>currentChart()?.base===base};
   }
   if(!active.studies)return notice('I cannot verify the full list of indicator periods. Draft unchanged.');
   if(q==='scale visible voice studies'){
    const from=units[active.base.split(' ')[2]],to=units[base.split(' ')[2]];
    const scaled=active.studies.map(x=>{
     const [,type,n]=x.split(' ');
     return draftStep('add '+type+' '+(Number(n)*from/to));
    });
    if(scaled.includes(null))return notice('Cannot preserve every duration exactly. Draft unchanged.');
    return change(parts.concat(scaled.filter(x=>!parts.includes(x))),'Copied studies with matching nominal durations.');
   }
   if(q==='copy visible voice studies'){
    const extra=active.studies.filter(x=>!parts.includes(x));
    return change(parts.concat(extra),'Copied '+extra.length+' studies with the same bar counts.');
   }
   if(!matches)return notice('Match the active chart before checking for duplicates.');
   const shared=parts.filter(x=>active.studies.includes(x));
   const signature=list=>list.slice().sort().join('|');
   if(q==='pin visible voice studies'){
    voiceSetup.visible={base,studies:active.studies.slice()};
    return notice('Pinned visible study periods for this draft.');
   }
   const saved=voiceSetup.visible;
   if(q==='review visible voice studies'){
    if(saved?.base!==base)return notice('Pin the visible studies on this target first.');
    const describe=list=>list.map(x=>x.slice(4)).join(', ')||'none';
    return notice('Appeared, '+describe(active.studies.filter(x=>!saved.studies.includes(x)))+
     '. Disappeared, '+describe(saved.studies.filter(x=>!active.studies.includes(x)))+'.');
   }
   if(q==='check voice overlaps'){
    const overlaps=parts.filter(x=>x.startsWith('add ')&&!shared.includes(x)).map(x=>{
     const [,type,n]=x.split(' ');
     const others=active.studies.filter(y=>y.startsWith('add '+type+' ')).map(y=>y.split(' ')[2]);
     return others.length?type+' '+n+', visible periods '+others.join(', '):null;
    }).filter(Boolean);
    return notice(overlaps.length?overlaps.join('. ')+'.':'No new periods overlap visible study families.');
   }
   if(q==='preview voice setup if studies unchanged'||q==='preview voice setup skipping visible studies'){
    const skip=q.endsWith('skipping visible studies');
    if(!skip&&(saved?.base!==base||signature(saved.studies)!==signature(active.studies)))return notice('Missing or changed pinned studies. Draft retained.');
    const next=skip?parts.filter(x=>!shared.includes(x)):parts;
    if(!next.length||H.busy())return notice('No remaining additions or page busy. Draft retained.');
    return {...checkedPreview(next),guard:()=>{
     const latest=currentChart();
     return latest?.base===base&&latest.studies&&signature(latest.studies)===signature(active.studies);
    }};
   }
   if(q==='compare voice studies'){
    const fresh=parts.filter(x=>x.startsWith('add ')&&!shared.includes(x));
    const labels=list=>list.map(x=>x.slice(4)).join(', ')||'none';
    return notice('Already visible, '+labels(shared)+'. New studies, '+labels(fresh)+'.');
   }
   return change(parts.filter(x=>!shared.includes(x)),'Skipped '+shared.length+' visible studies.');
  }
  if(q==='save voice draft baseline'||q==='replace voice draft baseline'){
   if(!parts.length)return notice('Add a chart step first.');
   if(voiceSetup.baseline&&q.startsWith('save'))return notice('A baseline already exists. Use replace to overwrite it.');
   voiceSetup.baseline=snapshot();return notice('Baseline saved until this draft ends.');
  }
  if(q==='clear voice draft baseline'){
   delete voiceSetup.baseline;return notice('Baseline cleared. Current steps retained.');
  }
  if(['compare voice draft','restore voice draft baseline','merge voice draft studies','merge voice draft levels','keep new voice additions','preview voice setup if target unchanged'].includes(q)){
   const ref=voiceSetup.baseline;
   if(!ref)return notice('Save a baseline first.');
   const added=parts.filter(x=>!ref.parts.includes(x)),removed=ref.parts.filter(x=>!parts.includes(x));
   if(q==='compare voice draft'){
    const lines=[];
    if(base!==ref.base)lines.push('Target changed from '+ref.base.slice(5)+' to '+base.slice(5));
    const describe=steps=>steps.map(x=>x.replace(/^add /,'').replace(/^mark /,'')).join(', ');
    if(added.length)lines.push('Added '+describe(added));
    if(removed.length)lines.push('Removed '+describe(removed));
    const common=parts.filter(x=>ref.parts.includes(x));
    if(common.join('|')!==ref.parts.filter(x=>parts.includes(x)).join('|'))lines.push('Shared additions reordered');
    return notice(lines.length?lines.join('. ')+'.':'Draft matches the baseline.');
   }
   if(q==='restore voice draft baseline')return change(ref.parts.slice(),'Baseline restored.',ref.base);
   if(q==='preview voice setup if target unchanged'){
    if(base!==ref.base)return notice('The market or interval changed. No preview submitted.');
    if(!parts.length||H.busy())return notice('Add a step and wait for the page to be ready.');
    return checkedPreview();
   }
   if(q==='keep new voice additions'){
    if(base!==ref.base||!added.length)return notice('Use the same target with at least one new addition.');
    return change(added,'Only new additions retained.');
   }
   const studies=q.endsWith('studies');
   if(studies?base.split(' ')[2]!==ref.base.split(' ')[2]:base.split(' ')[1]!==ref.base.split(' ')[1])
    return notice(studies?'Match the baseline interval before merging studies.':'Match the baseline market before merging prices.');
   const missing=removed.filter(x=>x.startsWith(studies?'add ':'mark level '));
   return change(parts.concat(missing),'Missing baseline additions restored.');
  }
  if(q==='review voice edits'){
   if(!past.length&&!future.length)return notice('No draft edit history.');
   const describe=entry=>entry.base.slice(5)+', '+(entry.parts.join(', ')||'no additions');
   return notice('Undo available '+past.length+'. Redo available '+future.length+'.'+
    (past.length?' Undo would restore '+describe(past[past.length-1])+'.':'')+
    (future.length?' Redo would restore '+describe(future[future.length-1])+'.':''));
  }
  const travel=/^(undo|redo) voice edits ([2-9]|1[0-6])$/.exec(q);
  if(travel){
   const count=Number(travel[2]),[from,to]=travel[1]==='undo'?[past,future]:[future,past];
   if(from.length<count)return notice('Only '+from.length+' edits available. Draft unchanged.');
   for(let i=0;i<count;i++){
    to.push({base:voiceSetup.base,parts:voiceSetup.parts.slice()});
    Object.assign(voiceSetup,from.pop());
   }
   return notice('Moved '+count+' edits. Draft target '+voiceSetup.base.slice(5)+'.');
  }
  if(q==='undo voice edit'||q==='redo voice edit'){
   const undo=q.startsWith('undo'),[from,to]=undo?[past,future]:[future,past];
   if(!from.length)return notice('No edit available.');
   to.push(snapshot());Object.assign(voiceSetup,from.pop());return notice(undo?'Previous draft restored.':'Edit reapplied.');
  }
  const verify=/^(?:read voice price digits at step ([1-7])|verify voice price at step ([1-7]) is (.+))$/.exec(q);
  if(verify){
   const step=parts[Number(verify[1]||verify[2])-1];
   if(!step?.startsWith('mark level '))return notice('Choose a fixed price step.');
   if(verify[1])return notice('Price digits, '+step.slice(11).split('').map(c=>c==='.'?'point':numerals[Number(c)]).join(' ')+'.');
   const expected=draftStep('mark level '+verify[3]);
   if(!expected)return notice('Repeat the exact price. No match confirmed.');
   return notice(expected===step?'Price matches exactly.':'Price mismatch. Draft unchanged.');
  }
  const batch=/^(?:append voice steps (.+)|insert voice steps before ([1-7]) (.+))$/.exec(q);
  if(batch){
   const group=additions(batch[1]||batch[3]),at=batch[2]?Number(batch[2])-1:parts.length;
   if(!group||(batch[2]&&!parts[at]))return notice('Check the additions and position. Draft unchanged.');
   return change([...parts.slice(0,at),...group,...parts.slice(at)],'Queued '+group.length+' additions in order.');
  }
  const block=/^(read|move|replace|remove) voice steps ([1-7]) through ([1-7])(?: (?:with (.+)|to position ([1-7])))?$/.exec(q);
  if(block){
   const [,op,start,end,body,destination]=block,first=Number(start)-1,limit=Number(end);
   const invalid=()=>notice('Check the range and destination. Draft unchanged.');
   if(first>=limit||limit>parts.length)return invalid();
   const next=parts.slice(),group=next.splice(first,limit-first);
   if(op==='read'&&!body&&!destination)return notice(group.map((x,i)=>'Step '+(first+i+1)+', '+x).join('. ')+'.');
   if(op==='remove'&&!body&&!destination)return change(next,'Selected additions removed.');
   if(op==='replace'&&body){
    const replacement=additions(body);
    if(!replacement)return invalid();
    next.splice(first,0,...replacement);return change(next,'Selected additions replaced.');
   }
   if(op==='move'&&destination&&Number(destination)<=next.length+1){
    next.splice(Number(destination)-1,0,...group);return change(next,'Selected additions moved together.');
   }
   return invalid();
  }
  const indexed=/^(read|remove|replace|move) voice step ([1-7]|one|two|three|four|five|six|seven)(?: (?:with (.+)|to (?:position )?([1-7]|one|two|three|four|five|six|seven)))?$/.exec(q);
  if(indexed){
   const index=value=>Number(value)-1>=0?Number(value)-1:'one two three four five six seven'.split(' ').indexOf(value);
   const [,verb,id,body,dest]=indexed,i=index(id),j=index(dest);
   if(!parts[i])return notice('That addition is not in the draft.');
   const next=parts.slice();
   if(verb==='read'&&!body&&!dest)return notice('Addition '+(i+1)+'. '+parts[i]+'.');
   if(verb==='remove'&&!body&&!dest){next.splice(i,1);return change(next,'Addition removed.');}
   if(verb==='replace'&&body&&draftStep(body)){next[i]=draftStep(body);return change(next,'Addition replaced.');}
   if(verb==='move'&&parts[j]){next.splice(j,0,next.splice(i,1)[0]);return change(next,'Addition moved.');}
   return notice('Check the requested change and position.');
  }
  const adjust=/^(?:shift voice levels (up|down) by ([\d.]+)|mirror voice levels around ([\d.]+)|trim voice levels to ([\d.]+) through ([\d.]+)|center voice levels on ([\d.]+)|(inspect|bisect) voice levels)$/.exec(q);
  if(adjust){
   const invalid=()=>notice('Check exact positive prices, spacing and draft capacity. Levels unchanged.');
   const exact=x=>{
    const [whole,frac='']=x.split('.');
    return BigInt(whole+frac.padEnd(8,'0'));
   };
   const decimal=n=>{
    const digits=n.toString().padStart(9,'0');
    return (digits.slice(0,-8)+'.'+digits.slice(-8)).replace(/0+$/,'').replace(/\.$/,'');
   };
   const level=x=>x.startsWith('mark level ');
   const sorted=parts.filter(level).map(x=>exact(x.slice(11))).sort((a,b)=>a<b?-1:a>b?1:0);
   if(!sorted.length)return notice('Add fixed prices first.');
   if(adjust.slice(2,7).some(x=>x&&!draftStep('mark level '+x)))return invalid();
   const low=sorted[0],high=sorted[sorted.length-1];
   if(adjust[4]){
    const a=exact(adjust[4]),b=exact(adjust[5]);
    if(a>b||!sorted.some(n=>n>=a&&n<=b))return invalid();
    return change(parts.filter(x=>!level(x)||(exact(x.slice(11))>=a&&exact(x.slice(11))<=b)),'Kept prices inside the range, including endpoints.');
   }
   if(adjust[7]){
    if(sorted.length<2)return notice('Add at least two prices first.');
    const gaps=sorted.slice(1).map((x,i)=>x-sorted[i]);
    if(adjust[7]==='inspect'){
     const largest=gaps.reduce((a,b)=>a>b?a:b),i=gaps.indexOf(largest);
     return notice('Span '+decimal(high-low)+'. '+(gaps.every(g=>g===largest)?'Equal spacing '+decimal(largest):'Largest gap '+decimal(largest)+' between '+decimal(sorted[i])+' and '+decimal(sorted[i+1]))+'.');
    }
    if(gaps.some(g=>g%2n))return invalid();
    const extra=gaps.map((g,i)=>draftStep('mark level '+decimal(sorted[i]+g/2n)));
    if(extra.includes(null))return invalid();
    return change(parts.concat(extra),'Added exact midpoints between adjacent prices.');
   }
   if(adjust[6]&&(low+high)%2n)return invalid();
   const offset=adjust[6]?exact(adjust[6])-(low+high)/2n:adjust[2]?exact(adjust[2])*(adjust[1]==='down'?-1n:1n):0n;
   const next=parts.map(x=>{
    if(!level(x))return x;
    const n=exact(x.slice(11)),m=adjust[3]?2n*exact(adjust[3])-n:n+offset;
    return m>0n?draftStep('mark level '+decimal(m)):null;
   });
   if(next.includes(null))return invalid();
   return change(next,'Fixed prices updated. Review the draft before applying.');
  }
  const clear=/^clear voice draft (levels|studies|reference marks)$/.exec(q);
  if(clear){
   const prefix={'levels':'mark level ','studies':'add ','reference marks':'mark previous '}[clear[1]];
   return change(parts.filter(x=>!x.startsWith(prefix)),'Selected additions cleared.');
  }
  const [,market,frame]=base.split(' ');
  const panelTarget=label=>label==='active chart'?currentChart()?.base:label==='baseline'?voiceSetup.baseline?.base:
   /^(gold|silver|oil|eurusd|gbpusd) (1m|5m|15m|30m|1h|4h)$/.test(label)?'show '+label:null;
  const panels=voiceSetup.panels||[];
  const savePanels=copy=>{
   if(copy.length>3||new Set([base,...copy]).size!==copy.length+1)return coachingNote('panels','Use up to four distinct targets. Panel list unchanged.');
   if(copy.join('|')===panels.join('|'))return notice('Panel list unchanged.');
   const history=voiceSetup.panelPast||(voiceSetup.panelPast=[]);
   history.push(panels);if(history.length>16)history.shift();
   voiceSetup.panelFuture=[];voiceSetup.panels=copy;
   return notice('Comparison updated. '+(copy.length+1)+' panels including the draft.');
  };
  const stageLayout=(next,useGoal,focus)=>{
   savePanels(next.slice(1));
   voiceSetup.staged={targets:next.slice(),parts:parts.slice(),goal:useGoal?JSON.stringify(studyGoal):null,focus};
   return notice('Comparison updated. Matching spans enabled for this solution. Preview separately.');
  };
  const staged=voiceSetup.staged;
  const staleReason=()=>{
   if(!staged)return 'No staged solution.';
   if(staged.targets.join('|')!==[base,...panels].join('|'))return 'Chart targets changed.';
   if(staged.parts.join('|')!==parts.join('|'))return 'Study additions changed.';
   if(staged.goal&&staged.goal!==JSON.stringify(studyGoal))return 'Saved goal changed.';
   if(staged.focus&&currentChart()?.base!==staged.focus)return 'Locked chart lost focus.';
   return '';
  };
  if(q==='release staged solution'){
   delete voiceSetup.staged;
   return notice('Solution constraints released. Draft panels and additions retained.');
  }
  if(q==='check staged solution'){
   const reason=staleReason();
   return notice(reason||'Ready to preview matching spans on '+staged.targets.length+' panels.'+(staged.goal?' Goal verified.':'')+(staged.focus?' Focus verified.':''));
  }
  const goalPeriods=()=>{
   if(!studyGoal)return {steps:[],issues:[]};
   const steps=[],issues=[];
   for(const step of studyGoal.steps){
    const [,type,value]=step.split(' '),bars=Number(value)*units[studyGoal.frame]/units[frame];
    if(bars>999||!Number.isInteger(bars))issues.push(type+' '+value+(bars>999?' exceeds 999 bars':' needs fractional bars'));
    else steps.push('add '+type+' '+bars);
   }
   return {steps,issues};
  };
  if(q==='explain voice goal conversion'){
   if(!studyGoal)return notice('Save a study goal first.');
   const goal=goalPeriods();
   const valid=goal.steps.map(x=>x.slice(4)+(parts.includes(x)?' present':' missing'));
   const suitable=Object.keys(units).filter(tf=>studyGoal.steps.every(x=>{
    const k=Number(x.split(' ')[2])*units[studyGoal.frame]/units[tf];
    return Number.isInteger(k)&&k<=999;
   }));
   return notice('From '+studyGoal.frame+' to '+frame+'. '+[...valid,...goal.issues].join('. ')+'. Exact intervals, '+suitable.join(', ')+'.');
  }
  const retry=/^retry comparison constraints (at minimum|without focus lock|without goal protection|without both locks)$/.exec(q);
  const restoreConstraints=q==='restore comparison constraints';
  const recovery=voiceSetup.diagnosis;
  if(retry||restoreConstraints||q==='review comparison constraints'){
   if(!recovery)return notice('No failed comparison to revisit.');
   const current=JSON.stringify([[base,...panels],parts,studyGoal,recovery.lock?currentChart()?.base:null]);
   if(current!==recovery.key||staged)return notice('Context changed. Recalculate before retrying.');
   if(restoreConstraints){
    delete voiceSetup.tradeoffs;
    return notice('Original limits restored. Temporary options cleared. '+recovery.message);
   }
   if(!retry)return notice('Original limit, '+recovery.limit+' bars.'+(recovery.lock?' Focus locked.':'')+
    (recovery.protect?' Goal protected.':'')+' '+recovery.message);
   const allowed={'at minimum':recovery.minimum,'without focus lock':recovery.unlock,'without goal protection':recovery.unprotect,'without both locks':recovery.both};
   if(!allowed[retry[1]])return notice('That change was not verified to resolve the conflict. Original limits retained.');
   const nextLimit=retry[1]==='at minimum'?recovery.minimum:recovery.limit;
   const nextProtect=recovery.protect&&!['without goal protection','without both locks'].includes(retry[1]);
   const nextFocus=recovery.lock&&!['without focus lock','without both locks'].includes(retry[1]);
   const response=compose('balance voice tradeoffs within '+nextLimit+' bars'+(nextProtect?' protecting goal':'')+(nextFocus?' keeping active chart':''));
   if(!voiceSetup)return response;
   voiceSetup.diagnosis=recovery;
   if(!voiceSetup.tradeoffs)return response;
   const changeNote='Temporary search, '+nextLimit+' bars.'+(recovery.lock&&!nextFocus?' Focus released.':'')+(recovery.protect&&!nextProtect?' Goal changes allowed.':'');
   voiceSetup.tradeoffs.changeNote=changeNote;
   return notice(changeNote+' '+response.message);
  }
  const balance=/^balance voice tradeoffs within ([1-9]\d{0,2}) bars?( protecting goal)?( keeping active chart)?$/.exec(q);
  const pick=/^(read|preview) voice tradeoff ([1-9]\d{0,2})$/.exec(q);
  const refine=/^(?:compare voice tradeoffs|limit voice tradeoffs to ([0-3]) panel changes? and ([0-9]{1,4}) total bars?|restore voice tradeoffs|explain voice tradeoffs? ([1-9]\d{0,2}) versus ([1-9]\d{0,2}))$/.exec(q);
  const learn=/^learn voice tradeoff ([1-9]\d{0,2}) over ([1-9]\d{0,2})$/.exec(q);
  const follow=/^(read recommended comparison|preview recommended comparison|why that comparison)$/.exec(q);
  const priority=/^prefer (fewer chart changes|smaller period changes|shorter periods|longer periods)$/.exec(q);
  const advise=q==='recommend voice tradeoff'||priority;
  if(balance||pick||refine||learn||advise||follow){
   if(balance){delete voiceSetup.tradeoffs;delete voiceSetup.diagnosis;}
   const saved=voiceSetup.tradeoffs,targets=[base,...panels];
   if(staged||!panels.length||new Set(targets).size!==targets.length||!parts.length||parts.some(x=>!x.startsWith('add ')))
    return notice('Use an unstaged comparison with distinct panels and only studies.');
   const protect=balance?!!balance[2]:saved?.protect,lock=balance?!!balance[3]:saved?.lock;
   const focus=lock?currentChart()?.base:null;
   if(lock&&(!focus||!targets.includes(focus)))return notice('Restore the active comparison chart first.');
   const key=JSON.stringify([targets,parts,studyGoal,focus]);
   if(!balance&&saved?.key!==key)return notice('Recalculate the tradeoffs for the current context.');
   const converted=goalPeriods();
   if((protect||advise)&&converted.issues.length)return notice('Goal cannot convert exactly. '+converted.issues.join('. ')+'. Check the main interval.');
   if(protect&&(!studyGoal||converted.steps.some(x=>!parts.includes(x))))
    return notice(studyGoal&&studyGoal.frame!==frame?'Scale the saved goal into this draft before protecting it.':'Fill the matching study goal before protecting it.');
   const n=x=>Number(x.split(' ')[2]);
   if(balance){
    const limit=Number(balance[1]),options=[],cache=new Map(),periods=parts.map(n);
    let zeroAt=Infinity;
    for(const plan of solveIntervals(targets,[],units,focus,true)){
     if(plan.changed>zeroAt)break;
     const frames=[...new Set(plan.next.map(x=>x.split(' ')[2]))].sort();
     const signature=frames.join('|');
     if(!cache.has(signature)){
      const allowed=[];
      for(let k=1;k<=999;k++){
       if(!periods.some(value=>Math.abs(value-k)<=limit))continue;
       if(frames.every(tf=>k*units[frame]%units[tf]===0&&k*units[frame]<=999*units[tf]))allowed.push(k);
      }
      const locks=protect?converted.steps:[];
      const a=fitPeriods(parts,allowed,limit,locks,false),b=a&&fitPeriods(parts,allowed,limit,locks,true);
      cache.set(signature,!a?[]:a.join('|')===b.join('|')?[a]:[a,b]);
     }
     for(const proposed of cache.get(signature)){
      const cost=proposed.reduce((v,x,i)=>v+Math.abs(n(x)-n(parts[i])),0);
      if(!cost)zeroAt=plan.changed;
      options.push({...plan,proposed,cost});
     }
    }
    if(!options.length){
     const diagnosis=diagnoseFit(targets,parts,units,focus,protect?converted.steps:[],limit);
     voiceSetup.diagnosis={...diagnosis,key,limit,protect,lock};
     return notice('No combination fits this limit and the selected constraints. '+diagnosis.message+' No edits made.');
    }
    options.sort((a,b)=>a.changed-b.changed||a.cost-b.cost||a.distance-b.distance);
    const frontier=[];
    for(const option of options){
     const prior=frontier[frontier.length-1];
     if(!prior||option.cost<prior.cost)frontier.push({...option,choices:[option]});
     else if(option.changed===prior.changed&&option.cost===prior.cost&&Math.abs(option.distance-prior.distance)<1e-9)prior.choices.push(option);
    }
    const best=frontier[0],choices=best.choices;
    voiceSetup.tradeoffs={key,choices,protect,lock,frontier};
    const hint=preference().lean==='periods'&&frontier.length>1?' Another layout preserves periods better. Compare the options.':'';
    return notice('Options found, '+choices.length+'. Panel intervals changed, '+best.changed+'. Total period adjustment, '+best.cost+' bars. Review a numbered tradeoff.'+hint);
   }
   if(learn||refine||pick||advise)delete saved.recommended;
   const voteKey=()=>preferences.map(x=>x.value).join('|');
   const currentFocus=()=>currentChart()?.base||null;
   const rec=saved.recommended;
   if(follow){
    if(!rec||rec.active!==currentFocus()||rec.votes!==voteKey()||saved.choices[rec.id-1]!==rec.x){
     delete saved.recommended;
     return notice('Request a fresh recommendation for the current context.');
    }
    if(q==='why that comparison')return notice(rec.explanation);
   }
   if(learn){
    const a=saved.choices[Number(learn[1])-1],b=saved.choices[Number(learn[2])-1];
    if(!a||!b||a===b||a.cost===b.cost||a.changed===b.changed)return notice('Choose two listed options with different costs and panel counts. No preference inferred.');
    const id=voiceSetup.preferenceId||(voiceSetup.preferenceId={});
    preferences=preferences.filter(x=>x.id!==id).slice(-5);
    const value=a.changed<b.changed?'charts':'periods';
    preferences.push({id,value});
    return notice('Recorded one choice for this draft on this page. Priority, '+value+'. No chart changes.');
   }
   if(advise){
    const active=currentFocus();
    const required=converted.steps;
    if(required.some(x=>!parts.includes(x)))return notice('The draft lacks required goal studies. Fill them and recalculate first.');
    const valid=saved.choices.map((x,i)=>({x,id:i+1})).filter(({x})=>required.every(y=>x.proposed.includes(y))&&
     (!active||!targets.includes(active)||x.next[targets.indexOf(active)]===active));
    if(!valid.length){
     const goalCount=saved.choices.filter(x=>required.every(y=>x.proposed.includes(y))).length;
     const focusCount=saved.choices.filter(x=>!active||!targets.includes(active)||x.next[targets.indexOf(active)]===active).length;
     return notice('No listed option satisfies both. Goal-compatible options, '+goalCount+'. Focus-compatible options, '+focusCount+'. '+
      (goalCount&&focusCount?'Different options satisfy each constraint.':'Recalculate with explicit constraints.'));
    }
    const context=JSON.stringify([active,voteKey()]);
    const previous=saved.question;
    delete saved.question;
    if(priority&&(!previous||previous.context!==context||previous.choices!==saved.choices))
     return notice('Ask for a recommendation before choosing a temporary priority.');
    const tie=priority&&['shorter periods','longer periods'].includes(priority[1]);
    if(tie&&!previous.matches)return notice('Choose between panel changes and period changes first.');
    const lean=priority?(tie?previous.lean:priority[1]==='fewer chart changes'?'charts':'periods'):preference().lean;
    const score=x=>lean==='charts'?x.changed:x.cost;
    if(!lean&&new Set(valid.map(v=>v.x.changed)).size>1){
     saved.question={context,choices:saved.choices};
     return notice('Should I minimize moved panels or adjustments to indicators? No clear preference yet.');
    }
    const best=Math.min(...valid.map(v=>score(v.x)));
    let matches=valid.filter(v=>score(v.x)===best);
    if(tie){
     const totals=matches.map(v=>v.x.proposed.reduce((sum,y)=>sum+n(y),0));
     const desired=(priority[1]==='shorter periods'?Math.min:Math.max)(...totals);
     matches=matches.filter((v,i)=>totals[i]===desired);
    }
    if(matches.length>1){
     saved.question={context,choices:saved.choices,lean,matches:true};
     return notice('Equally suitable options, '+matches.map(v=>v.id).join(', ')+'. Compare their differences before choosing.');
    }
    const {id,x}=matches[0];
    const reason=valid.length===1?'Only listed fit for the current context.':priority?'Used your temporary priority.':lean==='charts'?'Your recent choices favor fewer chart changes.':'Your recent choices favor smaller period changes.';
    const explanation='Option '+id+'. '+reason+' Eligible choices, '+valid.length+' of '+saved.choices.length+
     '. Panel changes, '+x.changed+'. Total adjustment, '+x.cost+' bars.'+
     (required.length?' Saved goal periods retained.':'')+(active&&targets.includes(active)?' Active chart retained.':'');
    saved.recommended={id,x,active,votes:voteKey(),explanation};
    return notice('Review option '+id+'. Panel changes, '+x.changed+'. Total adjustment, '+x.cost+' bars. '+reason+' No preview submitted.');
   }
   if(refine){
    if(refine[3]){
     const a=saved.choices[Number(refine[3])-1],b=saved.choices[Number(refine[4])-1];
     if(!a||!b||a===b)return notice('Choose two distinct listed option numbers.');
     const differences=a.next.flatMap((x,i)=>x===b.next[i]?[]:['Panel '+(i+1)+', '+x.slice(5)+' versus '+b.next[i].slice(5)]);
     a.proposed.forEach((x,i)=>{if(x!==b.proposed[i])differences.push(x.slice(4)+' versus '+b.proposed[i].slice(4));});
     return notice(differences.join('. ')+'. Total adjustment, '+a.cost+' versus '+b.cost+' bars.');
    }
    if(q==='restore voice tradeoffs'){
     saved.choices=saved.frontier[0].choices;
     return notice('Original ranking restored. Options, '+saved.choices.length+'.');
    }
    const within=saved.frontier.filter(x=>!refine[1]||(x.changed<=Number(refine[1])&&x.cost<=Number(refine[2])));
    if(!within.length){
     const possible=saved.frontier.filter(x=>x.changed<=Number(refine[1])).pop();
     return notice((possible?'Minimum total adjustment at that panel limit, '+possible.cost+' bars.':'At least '+saved.frontier[0].changed+' panel changes required.')+' Previous choices retained.');
    }
    saved.choices=within.flatMap(x=>x.choices);
    let first=1;
    return notice(within.map(x=>{
     const start=first;first+=x.choices.length;
     return (x.choices.length===1?'Option '+start:'Options '+start+' through '+(first-1))+', panel changes '+x.changed+', total bars '+x.cost;
    }).join('. ')+'.');
   }
   const choice=follow?rec.x:saved.choices[Number(pick[2])-1];
   if(!choice)return notice('Choose a listed tradeoff number.');
   const groups=choice.next.map(x=>choice.proposed.map(y=>({t:y.split(' ')[1],n:n(y)*units[frame]/units[x.split(' ')[2]]})));
   if(follow?q==='read recommended comparison':pick[1]==='read'){
    const losses=converted.steps.filter(x=>parts.includes(x)&&!choice.proposed.includes(x));
    return notice((saved.changeNote?saved.changeNote+' ':'')+choice.next.map((x,i)=>(x===targets[i]?'':'Changed from '+targets[i].split(' ')[2]+' to ')+x.slice(5)+', '+groups[i].map(y=>y.t+' '+y.n).join(', ')).join('. ')+'.'+
     (losses.length?' Lost goal studies, '+losses.map(x=>x.slice(4)).join(', ')+'.':'')+(converted.issues.length?' Unmatched goal, '+converted.issues.join(', ')+'.':''));
   }
   if(H.busy())return notice('Wait for the page before previewing.');
   const preview='preview comparison studies for '+choice.next.map(x=>x.slice(5)).join(' versus ')+' using '+choice.proposed.map(x=>x.slice(4)+' matching panel one span').join(' plus ');
   const plan=root.AureumPetTasks.plan(preview),steps=plan?.[0]?.steps;
   if(plan?.length!==1||plan[0].do!=='setupPreview'||plan[0].action!=='preview'||steps?.length!==groups.length||
    choice.next.some((x,i)=>{
     const chart=draftTarget(x),step=steps[i];
     return !chart||step?.do!=='ind'||step.market!==chart.market||step.frame!==chart.frame||step.list?.length!==groups[i].length||
      groups[i].some((y,j)=>y.t!==step.list[j]?.t||y.n!==step.list[j]?.n);
    }))return notice('Unable to verify the full combination. Draft retained.');
   const goal=studyGoal;
   return {preview,guard:()=>studyGoal===goal&&(!lock||currentChart()?.base===focus)&&(!follow||(rec.active===currentFocus()&&rec.votes===voteKey()))};
  }
  const optimize=/^solve voice periods within ([1-9]\d{0,2}) bars?( protecting goal)?( preserving ratios)?$/.exec(q);
  const selectFit=/^stage voice periods(?: (shorter|longer))?$/.exec(q);
  const inspectFit=/^inspect voice periods(?: (shorter|longer))?(?: on panel ([1-4]))?$/.exec(q);
  const compareFit=q==='compare voice periods';
  if(optimize||selectFit||inspectFit||compareFit){
   if(optimize)delete voiceSetup.fit;
   if(staged)return notice('Release the existing layout constraints first.');
   const targets=[base,...panels];
   if(!panels.length||new Set(targets).size!==targets.length||!parts.length||parts.some(x=>!x.startsWith('add ')))
    return notice('Use distinct panels and a studies-only draft.');
   const key=JSON.stringify([targets,parts,studyGoal]);
   if(selectFit||inspectFit||compareFit){
    const fit=voiceSetup.fit;
    if(!fit||fit.key!==key)return notice('Solve again for the current studies, panels and goal.');
    const bars=x=>Number(x.split(' ')[2]);
    if(compareFit){
     const impact=option=>{
      const delta=option.map((x,i)=>Math.abs(bars(x)-bars(parts[i])));
      const changed=delta.filter(Boolean).length;
      return changed+(changed===1?' change, maximum ':' changes, maximum ')+Math.max(...delta)+' bars, total '+delta.reduce((a,b)=>a+b,0)+' bars';
     };
     const layout=solveIntervals(targets,parts,units,null);
     return notice((fit.tied?'Shorter, ':'Fixed charts, ')+impact(fit.short)+(fit.tied?'. Longer, '+impact(fit.long):'')+
      (layout.best?'. To keep the original periods, change '+layout.best.changed+(layout.best.changed===1?' panel interval.':' panel intervals.'):'. No full layout preserves the original periods.'));
    }
    const selection=(selectFit||inspectFit)[1];
    if(fit.tied&&!selection)return notice('Choose shorter or longer for equal-cost periods.');
    const chosen=selection==='longer'?fit.long:fit.short;
    if(inspectFit){
     if(inspectFit[2]){
      const target=targets[Number(inspectFit[2])-1];
      if(!target)return notice('That panel is outside the comparison.');
      const tf=target.split(' ')[2];
      return notice(target.slice(5)+'. '+chosen.map(x=>x.split(' ')[1]+' '+bars(x)*units[frame]/units[tf]).join(', ')+'.');
     }
     const changes=chosen.flatMap((x,i)=>x===parts[i]?[]:[parts[i].slice(4)+' to '+bars(x)+', '+Math.abs(bars(x)-bars(parts[i]))*units[frame]+' minutes '+(bars(x)>bars(parts[i])?'longer':'shorter')]);
     const affected=studyGoal?.frame===frame?studyGoal.steps.filter(x=>parts.includes(x)&&!chosen.includes(x)):[];
     return notice(changes.join('. ')+'.'+(affected.length?' Would lose goal studies, '+affected.map(x=>x.slice(4)).join(', ')+'.':''));
    }
    const response=change(chosen,'Periods updated. Matching spans enabled. Preview separately.');
    voiceSetup.staged={targets,parts:chosen.slice(),goal:fit.protected?JSON.stringify(studyGoal):null,focus:null};
    delete voiceSetup.fit;return response;
   }
   const budget=Number(optimize[1]),protect=!!optimize[2];
   if(protect&&(!studyGoal||studyGoal.frame!==frame||studyGoal.steps.some(x=>!parts.includes(x))))
    return notice('Fill the matching study goal before protecting its periods.');
   const allowed=Array.from({length:999},(_,i)=>i+1).filter(n=>targets.every(t=>{
    const bars=n*units[frame]/units[t.split(' ')[2]];
    return Number.isInteger(bars)&&bars<=999;
   }));
   const locks=protect?studyGoal.steps:[];
   const assign=optimize[3]?proportionalFit:fitPeriods;
   const short=assign(parts,allowed,budget,locks,false);
   if(!short){
    if(!assign(parts,allowed,999,locks,false))return notice(optimize[3]?'No exact proportional fit exists under these constraints.':'No ordered fit exists with these panels and protected periods.');
    let lo=budget+1,hi=999;
    while(lo<hi){
     const mid=Math.floor((lo+hi)/2);
     if(assign(parts,allowed,mid,locks,false))hi=mid;else lo=mid+1;
    }
    return notice('Smallest feasible limit is '+lo+' bars per study. No changes made.');
   }
   if(short.join('|')===parts.join('|'))return notice('Every period already fits the fixed panels.');
   const long=assign(parts,allowed,budget,locks,true),tied=short.join('|')!==long.join('|');
   voiceSetup.fit={key,short,long,tied,protected:protect};
   const describe=list=>list.flatMap((x,i)=>x===parts[i]?[]:[parts[i].slice(4)+' to '+x.split(' ')[2]]).join(', ');
   return notice('Nominal durations would change. '+(tied?'Shorter option, '+describe(short)+'. Longer option, '+describe(long):describe(short))+'. Panels fixed. No edits made.');
  }
  const solve=/^solve voice comparison( using goal)?( keeping active chart)?$/.exec(q);
  const solution=/^(stage|read) voice solution(?: ([1-9]\d?))?$/.exec(q);
  const alternative=/^(read|stage) voice alternative ([1-9]\d?)$/.exec(q);
  if(alternative){
   const saved=voiceSetup.alternatives;
   if(!saved)return notice('No panel alternatives saved. Solve the comparison first.');
   const focus=saved.lock?currentChart()?.base:null;
   const key=JSON.stringify([[base,...panels],parts,saved.useGoal?studyGoal:null,focus]);
   if(key!==saved.key)return notice('Comparison context changed. Solve again before reviewing alternatives.');
   const choice=saved.options[Number(alternative[2])-1];
   if(!choice)return notice('Choose an alternative from 1 through '+saved.options.length+'.');
   if(alternative[1]==='read')return notice('Omit '+choice.omit.map(x=>x.slice(5)).join(', ')+'. Proposed charts, '+choice.next.map(x=>x.slice(5)).join(', ')+'. All markets retained.');
   if(saved.useGoal&&studyGoal.steps.some(x=>!parts.includes(x)))return notice('Fill the study goal and solve again first.');
   delete voiceSetup.alternatives;
   return stageLayout(choice.next,saved.useGoal,focus);
  }
  if(solve||solution){
   const previous=voiceSetup.solution;
   if(solve){delete voiceSetup.solution;delete voiceSetup.alternatives;}
   if(!solve&&!previous)return notice('Solve the comparison first.');
   const useGoal=solve?!!solve[1]:previous.useGoal,lock=solve?!!solve[2]:previous.lock;
   const targets=[base,...panels],pinned=lock?currentChart()?.base:null;
   if(!panels.length||new Set(targets).size!==targets.length)return notice('Choose distinct comparison targets first.');
   if(lock&&(!pinned||!targets.includes(pinned)))return notice('The active chart must be a verified comparison target.');
   if(parts.some(x=>!x.startsWith('add ')))return notice('Review marks separately before solving a study comparison.');
   if(useGoal&&studyGoal?.frame!==frame)return notice('Use a saved goal on the main interval.');
   const studies=useGoal?[...new Set([...parts,...studyGoal.steps])]:parts;
   if(!studies.length||studies.length>7)return notice('Use one to seven studies.');
   const key=JSON.stringify([targets,parts,useGoal?studyGoal:null,pinned]);
   if(solution&&key!==previous.key)return notice('Comparison context changed. Solve again before staging.');
   const result=solve?solveIntervals(targets,studies,units,pinned):previous.result;
   if(!result.best){
    const intro='No exact layout fits '+(lock?'the locked chart and ':'')+'all requested markets. ';
    const eligible=result.allowed;
    const reason=targets.flatMap((target,i)=>{
     if(target!==pinned||eligible.includes(target.split(' ')[2]))return [];
     const tf=target.split(' ')[2];
     return studies.flatMap(x=>{
      const bars=Number(x.split(' ')[2])*units[frame]/units[tf];
      return Number.isInteger(bars)&&bars<=999?[]:['Locked panel '+(i+1)+', '+x.slice(4)+(bars>999?' exceeds 999 bars':' requires fractional bars')];
     });
    });
    if(reason.length){
     const unlocked=solveIntervals(targets,studies,units,null);
     return notice(intro+reason.join('. ')+'. '+(unlocked.best?'Releasing focus would allow all panels.':'Releasing focus alone cannot fit all panels.')+' No changes made.');
    }
    const names=targets.map(x=>x.split(' ')[1]),markets=[...new Set(names)];
    const deficits=markets.filter(m=>names.filter(n=>n===m).length>eligible.length)
     .map(m=>m+' needs '+names.filter(n=>n===m).length+' distinct intervals but only '+eligible.length+' fit');
    const options=[];
    for(let mask=1;mask<(1<<panels.length);mask++){
     const keep=[base,...panels.filter((_,i)=>!(mask&(1<<i)))];
     if(keep.length<2||(pinned&&!keep.includes(pinned))||markets.some(m=>!keep.some(x=>x.split(' ')[1]===m)))continue;
     const omit=panels.filter(x=>!keep.includes(x));
     for(const plan of solveIntervals(keep,studies,units,pinned).ties){
      const item={...plan,omit},old=options.find(x=>x.next.join('|')===plan.next.join('|'));
      if(!old)options.push(item);
      else if(item.changed<old.changed||(item.changed===old.changed&&item.distance<old.distance))Object.assign(old,item);
     }
    }
    options.sort((a,b)=>a.omit.length-b.omit.length||a.changed-b.changed||a.distance-b.distance);
    const minimal=options.filter(x=>x.omit.length===options[0].omit.length);
    if(minimal.length)voiceSetup.alternatives={key,lock,useGoal,options:minimal};
    return notice(intro+deficits.join('. ')+'. Compatible intervals, '+eligible.join(', ')+'. '+
     (minimal.length?'Omit '+minimal[0].omit.length+' secondary panels. '+minimal.length+' alternatives available for review.':'No smaller comparison preserves all markets.')+' No changes made.');
   }
   if(solve)voiceSetup.solution={key,result,useGoal,lock};
   const choice=Number(solution?.[2]||1),plan=result.ties[choice-1];
   if(!plan)return notice('Choose one of '+result.ties.length+' available layouts.');
   if(solution?.[1]==='stage'){
    if(result.ties.length>1&&!solution[2])return notice('Choose a numbered solution first.');
    if(studies.length!==parts.length)return notice('Fill the study goal first, then solve again. No edits made.');
    const response=stageLayout(plan.next,useGoal,pinned);
    delete voiceSetup.solution;return response;
   }
   const changes=plan.next.flatMap((x,i)=>x===targets[i]?[]:['Panel '+(i+1)+' from '+targets[i].split(' ')[2]+' to '+x.split(' ')[2]]);
   const missing=studies.filter(x=>!parts.includes(x));
   const detail=solution?plan.next.map(x=>x.slice(5)+', '+studies.map(y=>{
    const [,type,n]=y.split(' ');return type+' '+Number(n)*units[frame]/units[x.split(' ')[2]];
   }).join(', ')).join('. '):changes.join('. ')||'No interval changes needed';
   return notice('Solution '+choice+' of '+result.ties.length+'. '+detail+'. Preserve nominal durations.'+
    (missing.length?' Missing goal studies, '+missing.map(x=>x.slice(4)).join(', ')+'.':'')+' No changes made.');
  }
  if(q==='undo voice panel edit'||q==='redo voice panel edit'){
   const undo=q.startsWith('undo');
   const from=undo?voiceSetup.panelPast:voiceSetup.panelFuture,to=undo?voiceSetup.panelFuture:voiceSetup.panelPast;
   if(!from?.length)return notice('No panel edit available.');
   if(from[from.length-1].includes(base))return notice('Restore the original draft target before recovering these panels.');
   to.push(panels);voiceSetup.panels=from.pop();
   return notice('Panel list restored. '+(1+voiceSetup.panels.length)+' panels.');
  }
  if(q==='clear voice panels')return savePanels([]);
  const sortPanels=/^sort voice panels (shortest|longest) first$/.exec(q);
  if(sortPanels){
   const minutes=x=>units[x.split(' ')[2]];
   return savePanels(panels.slice().sort((a,b)=>(minutes(a)-minutes(b))*(sortPanels[1]==='shortest'?1:-1)));
  }
  const fill=/^add voice panels for (gold|silver|oil|eurusd|gbpusd|1m|5m|15m|30m|1h|4h)$/.exec(q);
  if(fill){
   const missing=[...new Set([base,...panels].map(x=>{
    const [,m,t]=x.split(' ');
    return units[fill[1]]?'show '+m+' '+fill[1]:'show '+fill[1]+' '+t;
   }))].filter(x=>x!==base&&!panels.includes(x));
   if(missing.some(x=>!draftTarget(x)))return notice('Unsupported chart. Panel list unchanged.');
   return savePanels(panels.concat(missing));
  }
  const keep=/^keep voice panels (shorter|longer) than draft$/.exec(q);
  if(keep){
   const filtered=panels.filter(x=>(units[x.split(' ')[2]]-units[frame])*(keep[1]==='shorter'?-1:1)>0);
   if(!filtered.length)return notice('No matching secondary panels. Panel list unchanged.');
   return savePanels(filtered);
  }
  const fit=/^change voice study (ema|sma|wma|hma|atr|rsi) ([1-9]\d{0,2}) to ([1-9]\d{0,2}) if compatible$/.exec(q);
  if(fit||['keep compatible voice panels','keep compatible voice studies','list compatible voice intervals','suggest compatible voice periods','list compatible voice periods'].includes(q)){
   const studies=parts.filter(x=>x.startsWith('add '));
   if(!studies.length)return notice('Add a study first.');
   const period=x=>Number(x.split(' ')[2]);
   const works=(n,tf)=>{
    const bars=n*units[frame]/units[tf];
    return Number.isInteger(bars)&&bars>=1&&bars<=999;
   };
   if(q==='list compatible voice intervals'){
    const options=Object.keys(units).filter(tf=>studies.every(x=>works(period(x),tf)));
    return notice('Intervals preserving every nominal duration, '+options.join(', ')+'.');
   }
   if(!panels.length||panels.includes(base))return notice('Choose distinct secondary panels first.');
   const compatible=n=>panels.every(x=>works(n,x.split(' ')[2]));
   if(q==='keep compatible voice panels'){
    const next=panels.filter(x=>studies.every(y=>works(period(y),x.split(' ')[2])));
    return next.length?savePanels(next):notice('No compatible secondary panels. Draft unchanged.');
   }
   if(q==='keep compatible voice studies'){
    const next=parts.filter(x=>!x.startsWith('add ')||compatible(period(x)));
    if(!next.some(x=>x.startsWith('add ')))return notice('No compatible studies. Draft unchanged.');
    return change(next,'Kept only studies that convert exactly. Marks retained.');
   }
   if(fit){
    const before='add '+fit[1]+' '+fit[2],after='add '+fit[1]+' '+fit[3];
    if(!parts.includes(before)||!compatible(Number(fit[3])))return notice('Check the original study and compatible periods. Draft unchanged.');
    return change(parts.map(x=>x===before?after:x),'Period changed. Review the new nominal duration before previewing.');
   }
   const choices=Array.from({length:999},(_,i)=>i+1).filter(compatible);
   if(!choices.length)return notice('No common period fits these panels.');
   if(q==='list compatible voice periods')return notice('Draft bar counts from '+choices[0]+' through '+choices[choices.length-1]+', in steps of '+choices[0]+'.');
   const messages=[];
   for(const study of studies){
    const n=period(study);
    if(compatible(n))continue;
    const options=choices.filter(v=>!parts.includes(study.split(' ').slice(0,2).join(' ')+' '+v));
    const lower=options.filter(v=>v<n).pop(),upper=options.find(v=>v>n);
    messages.push(study.slice(4)+', '+([lower,upper].filter(Boolean).join(' or ')||'no unused compatible period'));
   }
   return notice(messages.length?'Changes would alter the original duration. '+messages.join('. ')+'.':'All periods already fit.');
  }
  if(q==='check voice panel spans'){
   const studies=parts.filter(x=>x.startsWith('add '));
   if(!studies.length||!panels.length)return notice('Add a study and a secondary panel first.');
   const failures=[];
   panels.forEach((x,i)=>{
    const duration=units[x.split(' ')[2]];
    for(const study of studies){
     const n=Number(study.split(' ')[2])*units[frame]/duration;
     if(!Number.isInteger(n)||n>999)failures.push('Panel '+(i+2)+', '+study.slice(4)+(n>999?' exceeds 999 bars':' needs fractional bars'));
    }
   });
   return notice(failures.length?failures.join('. ')+'.':'Every study duration converts to whole periods within limits.');
  }
  if(q==='list voice panels')return notice([base,...panels].map((x,i)=>'Panel '+(i+1)+', '+x.slice(5)+(i&&x===base?', duplicate target':'')).join('. ')+'.');
  const edit=/^(?:add voice panel (.+)|replace voice panel ([2-4]) with (.+)|remove voice panel ([2-4])|move voice panel ([2-4]) to ([2-4]))$/.exec(q);
  if(edit){
   const [,add,replace,label,remove,move,destination]=edit;
   const copy=panels.slice(),index=Number(replace||remove||move)-2;
   if(!add&&(!copy[index]||(move&&!copy[Number(destination)-2])))return notice('Choose an existing secondary panel.');
   if(remove)copy.splice(index,1);
   else if(move)copy.splice(Number(destination)-2,0,copy.splice(index,1)[0]);
   else{
    const target=panelTarget(add||label);
    if(!target||!draftTarget(target))return notice('Choose a verified market and interval.');
    if(add)copy.push(target);else copy[index]=target;
   }
   return savePanels(copy);
  }
  const compare=/^(read|preview) voice comparison(?: with (.{1,100}?))?( matching spans)?( and return)?(?: (by panel|by market|by ascending interval|round robin|sharing first study|against baseline studies))?$/.exec(q);
  if(compare){
   if(staged){
    const reason=staleReason();
    if(reason)return notice(reason+' Restore the setup or solve again.');
    if(compare[2]||compare[5])return notice('Existing constraints prevent switching targets or distribution.');
    compare[3]=' matching spans';
   }
   if(!parts.length||parts.some(x=>!x.startsWith('add ')))return notice('Use a studies-only draft. No marks will be silently dropped.');
   const targets=[base];
   let focus;
   const labels=compare[2]?compare[2].split(' versus '):panels.map(x=>x.slice(5));
   if(!labels.length)return notice('Add a second voice panel first.');
   for(const label of labels){
    const target=panelTarget(label);
    if(label==='active chart')focus=target;
    if(!target||!draftTarget(target)||targets.includes(target)||targets.length>=4)return notice('Choose up to four distinct supported charts including the draft.');
    targets.push(target);
   }
   const mode=compare[5];
   if(mode&&compare[3])return notice('Choose one distribution or matching spans. Draft retained.');
   let groups=targets.map(()=>parts);
   if(mode){
    const count=targets.length;
    if(mode==='against baseline studies'){
     const saved=voiceSetup.baseline;
     if(!saved||saved.base!==base||!saved.parts.length||saved.parts.some(x=>!x.startsWith('add ')))
      return notice('Save a studies-only baseline on this draft target first.');
     groups=targets.map((_,i)=>i?parts:saved.parts);
    }else if(mode==='round robin'){
     if(parts.length<count)return notice('Add at least one study per panel.');
     groups=targets.map((_,i)=>parts.filter((x,j)=>j%count===i));
    }else if(mode==='sharing first study'){
     if(parts.length!==count+1)return notice('Use one shared study followed by one per panel.');
     groups=targets.map((_,i)=>[parts[0],parts[i+1]]);
    }else{
     const keys=targets.map(x=>mode==='by market'?x.split(' ')[1]:mode==='by ascending interval'?x.split(' ')[2]:x);
     const order=[...new Set(keys)];
     if(mode==='by ascending interval')order.sort((a,b)=>units[a]-units[b]);
     if(order.length!==parts.length)return notice('This distribution requires exactly '+order.length+' study additions.');
     groups=keys.map(x=>[parts[order.indexOf(x)]]);
    }
   }
   const rules=mode?groups.flatMap((group,i)=>group.map(x=>x.slice(4)+' for panel '+(i+1))).join(' plus '):
    parts.map(x=>x.slice(4)+(compare[3]?' matching panel one span':'')).join(' plus ');
   const preview='preview comparison studies for '+targets.map(x=>x.slice(5)).join(' versus ')+' using '+rules+(compare[4]||'');
   const plan=root.AureumPetTasks.plan(preview);
   const steps=plan?.[0]?.steps;
   const grid=steps?.[targets.length];
   if(plan?.length!==1||plan[0].do!=='setupPreview'||plan[0].action!=='preview'||steps?.length!==targets.length+Number(!!compare[4])||
      targets.some((target,i)=>{
       const chart=draftTarget(target),step=steps[i];
       return step.do!=='ind'||step.market!==chart.market||step.frame!==chart.frame||step.list.length!==groups[i].length||
        step.list.some((item,j)=>{
         const [,type,n]=groups[i][j].split(' ');
         return item.t!==type||item.n!==(compare[3]?Number(n)*units[frame]/units[chart.frame]:Number(n));
        });
      })||(compare[4]&&(grid?.do!=='charts'||grid.list?.length!==targets.length||
        targets.some((x,i)=>{const chart=draftTarget(x);return grid.list[i]?.k!==chart.market||grid.list[i]?.tf!==chart.frame;}))))return notice('Cannot match all periods exactly within comparison limits. Draft retained.');
   if(compare[1]==='read')return notice(targets.map((target,i)=>target.slice(5)+', '+steps[i].list.map(x=>x.t+' '+x.n).join(', ')).join('. ')+(compare[4]?'. Return to comparison.':'.'));
   if(H.busy())return notice('Wait for the page before previewing. Draft retained.');
   return {preview,guard:staged?()=>!staleReason():focus?()=>currentChart()?.base===focus:null};
  }
  const family=/^(replace|pair|remove|scale|sort|inspect|trim) voice studies (ema|sma|wma|hma|atr|rsi)(.*)$/.exec(q);
  if(family){
   const [,op,type,tail]=family,prefix='add '+type+' ';
   const selected=x=>x.startsWith(prefix),period=x=>Number(x.slice(prefix.length));
   const group=parts.filter(selected);
   if(!group.length)return notice('No '+type+' periods in this draft.');
   const other=/^ with (ema|sma|wma|hma|atr|rsi)$/.exec(tail);
   if(other&&(op==='replace'||op==='pair')){
    const paired=x=>'add '+other[1]+' '+period(x);
    if(op==='replace')return change(parts.map(x=>selected(x)?paired(x):x),'Study family replaced with matching bar counts.');
    const extra=group.map(paired).filter(x=>!parts.includes(x));
    return change(parts.concat(extra),'Added missing matching periods.');
   }
   if(op==='remove'&&!tail)return change(parts.filter(x=>!selected(x)),'Removed '+type+' studies only.');
   if(op==='inspect'&&!tail)return notice('Nominal bar duration on '+frame+'. '+group.map(x=>type+' '+period(x)+', '+period(x)*units[frame]+' minutes').join('. ')+'.');
   if(op==='sort'&&[' shortest first',' longest first'].includes(tail)){
    group.sort((a,b)=>(period(a)-period(b))*(tail===' shortest first'?1:-1));
    return change(parts.map(x=>selected(x)?group.shift():x),'Periods sorted within their existing slots.');
   }
   const range=/^ to ([1-9]\d{0,2}) through ([1-9]\d{0,2})$/.exec(tail);
   if(op==='trim'&&range){
    const inside=x=>period(x)>=Number(range[1])&&period(x)<=Number(range[2]);
    if(!group.some(inside))return notice('No matching periods. Draft unchanged.');
    return change(parts.filter(x=>!selected(x)||inside(x)),'Kept periods in the requested range.');
   }
   const factor=/^ by ([1-9]\d{0,2})(?: over ([1-9]\d{0,2}))?$/.exec(tail);
   if(op==='scale'&&factor){
    const next=parts.map(x=>selected(x)?draftStep(prefix+(period(x)*Number(factor[1])/Number(factor[2]||1))):x);
    if(next.includes(null))return notice('Each period must be an exact whole number from 1 to 999. Draft unchanged.');
    return change(next,'Selected periods scaled. Chart interval unchanged.');
   }
   return notice('Check the study family and requested edit. Draft unchanged.');
  }
  if(q==='check voice draft'){
   const studies=parts.filter(x=>x.startsWith('add ')).length;
   const levels=parts.filter(x=>x.startsWith('mark level ')).length;
   const remaining=Math.max(0,Math.ceil((voiceSetup.at+120000-Date.now())/1000));
   return notice(market+' '+frame+'. Studies '+studies+', prices '+levels+', reference ranges '+(parts.length-studies-levels)+'. Free slots '+(7-parts.length)+'. '+remaining+' seconds left.');
  }
  const transfer=/^transfer voice draft to (gold|silver|bitcoin|oil|eurusd|gbpusd)( dropping prices)?$/.exec(q);
  if(transfer){
   if(!draftTarget('show '+transfer[1]+' '+frame))return notice('Unsupported market. Draft unchanged.');
   if(market===transfer[1])return notice('Already on that market.');
   const portable=parts.filter(x=>!x.startsWith('mark level '));
   if(portable.length!==parts.length&&!transfer[2])return coachingNote('transfer','The draft contains market-specific prices. Repeat the transfer with dropping prices.');
   return change(portable,'Draft retargeted to '+transfer[1]+'. No fixed prices carried over.','show '+transfer[1]+' '+frame);
  }
  const scale=/^scale voice draft to (1m|5m|15m|30m|1h|4h)$/.exec(q);
  if(scale){
   if(!parts.some(x=>x.startsWith('add ')))return notice('Add a study before scaling its period.');
   const next=parts.map(step=>{
    if(!step.startsWith('add '))return step;
    const [,type,n]=step.split(' ');
    const period=Number(n)*units[frame]/units[scale[1]];
    return Number.isInteger(period)&&period>=1&&period<=999?'add '+type+' '+period:null;
   });
   if(next.includes(null))return coachingNote('periods','Each period must convert exactly to one through 999 bars. Draft unchanged.');
   return change(next,'Interval and nominal study periods adjusted.','show '+market+' '+scale[1]);
  }
  const namedGroup=q.length<=280&&studyGroup(q);
  if(namedGroup)return change(parts.concat(namedGroup),'Queued '+namedGroup.length+' study additions.');
  if(/^add (?:[eswh]\.? ?m\.? ?a|a\.? ?t\.? ?r|r\.? ?s\.? ?i)\.?\b/.test(q)&&q.length<=150&&!draftStep(q)){
   const plan=root.AureumPetTasks?.plan?.(q);
   const action=plan?.[0];
   const invalid=()=>notice('Specify exact periods for studies on the draft chart only.');
   if(plan?.length!==1||action.do!=='ind'||action.market||action.frame||action.fromAlert||action.continuation||!action.list?.length)return invalid();
   const additions=action.list.map(v=>draftStep('add '+v.t+' '+v.n));
   if(additions.some(x=>!x))return invalid();
   return change(parts.concat(additions),'Queued '+additions.length+' study additions.');
  }
  const interval=/^change voice draft interval to (1m|5m|15m|30m|1h|4h)$/.exec(q);
  if(interval)return change(parts.slice(),'Interval changed. Study periods stay the same.',base.replace(/[^ ]+$/,interval[1]));
  if(q==='read voice setup')return notice([base,...parts].join(', then ')+'. No changes applied.');
  if(q==='undo voice step')return parts.length?change(parts.slice(0,-1),'Last addition removed.'):notice('No additions to undo.');
  if(q==='preview voice setup'){
   if(!parts.length)return notice('Add a study or a mark before previewing. Your draft is still open.');
   if(H.busy())return notice('The page is busy. Your voice setup is still here.');
   return checkedPreview();
  }
  if(q.startsWith('mark levels ')&&q.length<=150){
   const body=q.slice(12).replace(/ percent\b/g,'%');
   const invalid=()=>notice('Check the prices, spacing and remaining room. No levels added.');
   let additions;
   if(/^[\d.]+(?:(?:, (?:and )?| and )[\d.]+)+$/.test(body)){
    additions=body.split(/, (?:and )?| and /).map(x=>draftStep('mark level '+x));
   }else{
    if(!/^(?:from [\d.]+ to [\d.]+ (?:every [\d.]+|in \d+ equal intervals)|[\d.]+%?(?:(?:, (?:and )?| and )[\d.]+%?)* (?:around|above|below|of) [\d.]+(?: to [\d.]+)?)$/.test(body))return invalid();
    const plan=root.AureumPetTasks?.plan?.('mark levels '+body);
    const action=plan?.[0];
    if(plan?.length!==1||action?.do!=='levels'||action.market||action.frame)return invalid();
    additions=action.prices.map(n=>draftStep('mark level '+n.toFixed(8)));
   }
   if(additions.length<2||additions.some(x=>!x)||new Set(additions).size!==additions.length)return invalid();
   return change(parts.concat(additions),'Queued '+additions.length+' levels.');
  }
  if(q==='sort voice levels low to high'||q==='sort voice levels high to low'){
   const levels=parts.filter(p=>p.startsWith('mark level '));
   const direction=q.endsWith('to high')?1:-1;
   levels.sort((a,b)=>direction*(Number(a.slice(11))-Number(b.slice(11))));
   return change(parts.map(p=>p.startsWith('mark level ')?levels.shift():p),'Price levels sorted.');
  }
  const step=draftStep(q);
  if(!step)return notice('Unsupported draft step. Review, preview or discard the draft.');
  if(parts.includes(step))return coachingNote('duplicate','Already in this setup.');
  if(parts.length>=7)return coachingNote('capacity','Seven additions reached. Undo a step or preview this setup.');
  return change([...parts,step],'Queued addition '+(parts.length+1)+'.');
 }
 // In-memory preferences belong only to this mounted companion.
 const paceClock=()=>root.performance?.now?.()??Date.now();
 const pauseHistory=[],timings=[],playbackTimes=[];
 const setupTimings=[],previewTimings=[];
 function learnPauses(gaps){
  if(longPause!=='adaptive')return;
  pauseHistory.push(...gaps.filter(g=>Number.isFinite(g)&&g>=60&&g<=1000));
  if(pauseHistory.length>12)pauseHistory.splice(0,pauseHistory.length-12);
 }
 function recordReady(timing,history,hasSpeech){
  const readyAt=paceClock(),sample=talkTimingSample(timing,readyAt);
  if(!sample)return;
  if(!playing&&!queue.length&&hasSpeech)
   awaitingStart={mine:turn,readyAt,ready:sample.pause+sample.transcription+sample.reply};
  history.push(sample);
  if(history.length>12)history.shift();
  learnPauses(timing.gaps);
 }
 let awaitingStart=null,adaptStartup=false;
 let measuring=null;
 let savedTalk=null,skipHello=false,longPause=false;
 let missedAudio=[],callId=0,localOnly=false,brief=false,answerLines=[],mentions=null,topicOffer=null,topicAt=null,awaitSpelling=false;
 let state='off',ctx=null,stream=null,node=null,lock=null,muted=false,dozing=false,ear=null,frames=[],before=[],length=0,held='',turn=0,said='',left=[],last=[],queue=[],playing=false,hum=0,idle=0,fill=0,level=0,own=0,part=0,pending=0,more=0,halves=null,paused=null,saying='',asked='',thought=false,deaf=false,oneWay=false,cutIn=false,loading=0,best=null,bestOff=false,body=null,helloAt=0;
 const talk=el('button','ac-talk');talk.type='button';talk.hidden=true;talk.innerHTML=WAVE;talk.append(el('span','','Talk'));talk.title='Talk with '+H.name;talk.setAttribute('aria-label','Start a live talk with '+H.name);
 const first=el('button','ac-talk-first');first.type='button';first.hidden=true;first.innerHTML=WAVE;first.append(el('span','','Talk with '+H.name));
 // the call: a face, one line that says what is happening, what was heard and said, and three plain controls. It stands in the chat, and beside the pet while the chat is closed
 const box=el('section','ac-live');box.hidden=true;box.setAttribute('aria-label','Live talk with '+H.name);
 const face=el('button','ac-live-face');face.type='button';face.setAttribute('aria-label','Interrupt '+H.name);face.innerHTML=H.face();
 const lines=el('div','ac-live-lines'),line=el('b','ac-live-state'),cap=el('p','ac-live-cap');line.setAttribute('role','status');lines.append(line,cap);
 const mute=el('button','ac-live-mute'),end=el('button','ac-live-end'),again=el('button','ac-live-start','Carry on talking'),chatOpen=el('button','ac-live-open'),keys=el('div','ac-live-keys');for(const b of [mute,end,again,chatOpen])b.type='button';chatOpen.innerHTML=svg('<path d="M5 5h14v10H10l-5 4z"/>');chatOpen.append(el('span','','Chat'));chatOpen.title='Open the chat';again.hidden=true;end.innerHTML=END;end.append(el('span','','End'));keys.append(again,mute,chatOpen,end);
 const note=el('small','ac-live-note',NOTE);const nat=el('button','ac-live-voice');nat.type='button';nat.hidden=true;const sess=el('button','ac-live-session');sess.type='button';const mine=()=>{const s=H.session;sess.hidden=!s;if(s)sess.textContent=s.on()?'Session: '+s.line()+' · End it':'Start a trading session';};sess.onclick=()=>{const s=H.session;if(!s||H.busy())return;hush();paused=null;H.ask(s.on()?'End my session':'Start my session');};const control=(id,label,run)=>{
  const b=el('button','ac-live-voice',label);b.type='button';b.dataset.action=id;b.hidden=true;
  b.onclick=()=>{if(!b.hidden&&on()&&H.alive())run();};return b;
 };
 const packButton=control('neuralPack','Load neural voices · 120 MB',()=>natural(false,true));
 const packStyles={george:'bm_george',michael:'am_michael',heart:'af_heart'};
 const packKey=VOICE+'.'+(H.root.dataset.companion||'pet');
 let selectedPack=null,packGeneration=0;
 const packActive=()=>!localOnly&&selectedPack&&H.voice()?.natural?.state?.().selected===selectedPack;
 function usePack(id){
  if(!Object.values(packStyles).includes(id)||!H.voice()?.natural?.choose?.(id))return false;
  selectedPack=id;localOnly=false;
  try{localStorage.setItem(packKey,id);}catch{}
  return true;
 }
 let suspended=[];
 const pausedRemainders=new WeakMap();
 function keepPlace(lines){
  suspended=lines.slice();
  pausedRemainders.set(suspended,left.slice());
 }
 const speechAction=mode=>{
  if(state!=='speaking'||!playing||!saying||H.busy())return;
  if(mode==='device'&&!localEnglish(root))return;
  const remaining=[saying,...queue];
  if(mode==='skip'&&remaining.length<2)return;
  hush();
  if(mode==='pause'){
   keepPlace(remaining);rest();caption('Paused. Resume from the current sentence.');return;
  }
  if(mode==='device'){localOnly=true;natural();}
  if(mode==='skip')remaining.shift();
  said=remaining.join(' ').slice(-900);say(remaining);
 };
 const pauseAudio=control('pause','Pause reply',()=>speechAction('pause'));
 const skipAudio=control('skip','Next sentence',()=>speechAction('skip'));
 const restartAudio=control('restart','Restart sentence',()=>speechAction('restart'));
 const switchAudio=control('device','Continue locally',()=>speechAction('device'));
 function resumeExplanation(){
  const lines=suspended;suspended=[];clearTimeout(idle);
  left=pausedRemainders.get(lines)||[];mentions=null;
  last=lines;said=lines.join(' ').slice(-900);say(lines);
 }
 const continueAudio=control('continue','Resume reply',()=>{
  if(!['listening','muted'].includes(state)||pending||held||!suspended.length||H.busy())return;
  resumeExplanation();
 });
 function showPlayback(){
  const hide=state!=='speaking'||!playing||!saying||H.busy();
  pauseAudio.hidden=restartAudio.hidden=hide;
  skipAudio.hidden=hide||!queue.length;
  switchAudio.hidden=hide||localOnly||!localEnglish(root);
  continueAudio.hidden=!['listening','muted'].includes(state)||!!held||!!pending||!suspended.length;
 }
 const sendNow=control('send','Finish phrase',()=>{
  if(state!=='hearing'||muted||discarding||!ear.speaking()||ear.voiced()<200&&!shortStudyAnswer())return;
  before=[];finishPhrase();
 });
 const abandon=control('cancel','Cancel transcription',()=>{
  if(state!=='writing'||!pending)return;
  cancelHearing();before=[];frames=[];length=0;ear.rest();asked='';thought=false;paused=null;
  rest();caption('Transcription cancelled.');
 });
 const discardPhrase=control('discard','Discard recording',()=>{
  if(state!=='hearing'||discarding||!ear.speaking())return;
  cancelHearing();discarding='user';before=[];frames=[];length=0;paused=null;asked='';thought=false;
  set('hearing','Discarding until you pause');caption('');
 });
 const dropPartial=control('drop','Discard unfinished phrase',()=>{
  if(state!=='listening'||!held)return;
  cancelHearing();before=[];asked='';paused=null;thought=false;rest();caption('Unfinished phrase discarded.');
 });
 const extend=control('extend','Wait 5 seconds',()=>{
  if(state==='listening'&&held&&!pending){waitForMore(cutIn,5000);line.textContent='Waiting for the rest…';}
 });
 const erase=control('erase','Clear replay history',()=>{
  if(!['listening','muted'].includes(state)||held||pending)return;
  H.voice()?.natural?.clearAudio?.();
  missingTopicAt=null;
  suspended=[];missedAudio=[];topicAt=null;topicOffer=null;mentions=null;answerLines=[];last=[];left=[];said='';paused=null;rest();caption('Audio replay history cleared.');
 });
 const speed=control('quick','Speed up Talk',()=>{
  if(state!=='listening'||H.busy()||held||pending)return;
  clearTimeout(idle);
  if(quickBackup){
   ({brief,longPause}=quickBackup);ear=hearer(longPause,pauseHistory);quickBackup=null;rest();
   caption('Previous pauses and reply length restored. Playback unchanged.');return;
  }
  quickBackup={brief,longPause};answer('Speed up Talk',turn);
 });
 const replayMissed=local=>{
  if(!['listening','muted'].includes(state)||H.busy()||!missedAudio.length)return;
  if(local){
   if(!localEnglish(root)){caption('No local English voice available.');return;}
   localOnly=true;natural();
  }
  clearTimeout(idle);const retry=missedAudio;missedAudio=[];said=retry.join(' ').slice(-900);say(retry);
 };
 const retrySound=control('retry','Retry missed audio',()=>replayMissed(false));
 const localSound=control('rescue','Play missed audio locally',()=>replayMissed(true));
 box.append(face,lines,keys,pauseAudio,skipAudio,restartAudio,switchAudio,continueAudio,sendNow,discardPhrase,abandon,dropPartial,extend,speed,erase,retrySound,localSound,sess,nat,packButton,note);H.form.append(talk);H.hello.append(first);H.root.append(box);
 const place=()=>{if(state==='off')return;const open=!H.panel.hidden;box.dataset.small=String(!open);if(open){if(box.parentNode!==H.chat)H.chat.prepend(box);}else if(box.parentNode!==H.root)H.root.append(box);};
 new MutationObserver(place).observe(H.panel,{attributes:true,attributeFilter:['hidden']});
 const NAME={starting:'Opening the microphone…',listening:'Listening',hearing:'I’m hearing you',writing:'Got it…',thinking:'Thinking…',speaking:'Speaking',muted:'Microphone off',waiting:'Talk paused'};
 function set(s,text){
  state=s;H.root.dataset.live=s==='off'?'':s;if(s==='off')delete H.root.dataset.live;H.panel.toggleAttribute('data-live',s!=='off');box.hidden=s==='off';talk.setAttribute('aria-pressed',String(s!=='off'));
  line.textContent=text||NAME[s]||'';again.hidden=s!=='waiting';mute.hidden=s==='waiting'||s==='starting';mute.innerHTML=muted?OFF:MIC;mute.append(el('span','',muted?'Unmute':'Mute'));mute.setAttribute('aria-pressed',String(muted));face.disabled=!['speaking','thinking'].includes(s);
  sendNow.hidden=s!=='hearing'||muted||discarding;
  discardPhrase.hidden=sendNow.hidden;
  dropPartial.hidden=extend.hidden=s!=='listening'||!held||!!pending;
  erase.hidden=!['listening','muted'].includes(s)||!!held||!!pending||!(answerLines.length||missedAudio.length||suspended.length);
  abandon.hidden=s!=='writing'||!pending;
  const recovery=['listening','muted'].includes(s)&&missedAudio.length>0;
  retrySound.hidden=!recovery;localSound.hidden=!recovery||localOnly||!localEnglish(root);
  speed.hidden=s!=='listening'||recovery||!!held||!!pending;
  speed.textContent=quickBackup?'Restore pauses and reply length':'Speed up Talk';
  showPlayback();mine();body?.look?.();place();
 }
 const on=()=>!['off','waiting'].includes(state),caption=t=>{cap.textContent=t||'';};
 const rest=()=>{if(!on())return;ear?.rest();frames=[];length=0;set(muted?'muted':'listening');clearTimeout(idle);idle=setTimeout(()=>{if(H.session?.on())doze();else finish('I stopped listening after three quiet minutes.');},IDLE);}
 // in a trading session a quiet hour is normal: the microphone goes off, he stays, and it opens again when he speaks up or on a tap
 const hears=v=>{muted=!v;if(muted){before=[];frames=[];length=0;ear?.rest();cancelHearing();}stream?.getAudioTracks().forEach(t=>{t.enabled=v;});box.style.setProperty('--lv','0');};
 function doze(){if(dozing||muted||state!=='listening')return;dozing=true;hears(false);clearTimeout(idle);set('muted','With you, microphone off');caption('I speak up when something happens. Tap Unmute to talk.');};
 // ---- speaking ----
 const fallback=deviceOutput(root,()=>on()&&H.alive(),()=>playbackText(queue[0]));
 const probe=deviceOutput(root,()=>on()&&H.alive());
 function hush(){awaitingStart=null;probe.reset();fallback.quiet();turn++;queue=[];playing=false;clearTimeout(fill);clearTimeout(hum);saying='';best?.quiet();H.voice()?.quiet();}
 // one sentence, by the studio voice while it is there, else by the device's own
 const rate=()=>H.voice()?.rate?.()||1,fine=()=>!localOnly&&!selectedPack&&best&&!bestOff&&store(OWN)!=='1';
 let fastRemainder=false;
 function out(t,done){
  t=playbackText(t);
  const timing=awaitingStart;awaitingStart=null;
  let measured=false,studioTried=false;
  const mark=(engine,afterNeural=false)=>{
   if(!timing||measured||turn!==timing.mine||!on()||!H.alive())return;
   measured=true;
   const sample=playbackSample(timing,engine,paceClock());
   if(!sample)return;
   if(afterNeural||(studioTried&&engine!=='studio'))sample.fallback=true;
   // Scheduling and fallback delays must not displace direct player timings used for adaptation.
   const indirect=s=>s.engine==='neural'||!!s.fallback;
   const sameGroup=s=>indirect(s)===indirect(sample);
   playbackTimes.push(sample);
   if(playbackTimes.filter(sameGroup).length>12)playbackTimes.splice(playbackTimes.findIndex(sameGroup),1);
  };
  const device=()=>fallback.say(localOnly&&!localPackFallback()||(fastRemainder&&localEnglish(root))?null:H.voice(),t,rate(),done,mark,adaptStartup,()=>{fastRemainder=true;});
  if(!fine()||navigator.onLine===false||retryAt>Date.now()||t.length>400)return device();
  const policy=adaptStartup&&timing&&timing.mine===turn?startupPolicy(playbackTimes,!!localEnglish(root)):null;
  const quick=policy?.mode==='shorter';
  const local=()=>fallback.say(null,t,rate(),done,mark);
  if(policy?.mode==='device'&&local())return true;
  studioTried=true;
  best.speak(t,rate(),ok=>{
   if(ok!==null){done(ok);return;}
   if(quick&&local())return;
   bestOff=true;natural();if(!device())done(false);
  },()=>{mark('studio');if(on()&&H.alive()&&fine())best.ahead(playbackText(queue[0]),rate());},quick);return true;
 }
 function playbackText(text){
  const avatar=root.AureumCompanionAvatar;
  const markets=avatar?.pronounceMarkets?.(text)??text;
  return avatar?.pronounceStudies?.(markets)??markets;
 }
 function localPackFallback(){
  if(localEnglish(root)||!selectedPack)return false;
  const state=H.voice()?.natural?.state?.();
  return state?.ready&&state.selected===selectedPack;
 }
 function next(){
  if(!on()||!H.alive()){hush();return;}const t=queue.shift();
  if(!t){playing=false;saying='';showPlayback();if(H.busy())set('thinking');else if(state==='speaking'){const mine=turn;hum=setTimeout(()=>{if(mine===turn&&state==='speaking')rest();},260);}return;}
  if(state!=='speaking'){ear?.rest();ear?.newVoice();frames=[];set('speaking');}
  const mine=turn;playing=true;saying=t;caption(t);showPlayback();
  const silent=why=>{
   if(mine!==turn||!on()||!H.alive())return;
   missedAudio=[t,...queue];queue=[];playing=false;saying='';said='';
   rest();line.textContent=why;caption(missedAudio.join(' '));
  };
  if(!out(t,ok=>{if(mine!==turn)return;if(ok===false)silent('No sound from this browser. Read along');else next();}))silent('No voice on this device. Read along');
 }
 function say(list){clearTimeout(hum);queue.push(...list);if(!playing){fastRemainder=false;next();}else showPlayback();}
 // every answer the chat writes comes through here while the talk is on
 function chunk(lines){
  return brief?{now:lines.slice(0,1),rest:lines.slice(1)}:breath(lines);
 }
 function reply(text,routeStatus=null){
  if(!on()||deaf||!H.alive())return;
  pendingStudy=null;pendingEdit=null;pendingGoal=null;
  H.voice()?.natural?.clearAudio?.();
  missingTopicAt=null;
  const all=spoken(text);
  if(/\b(?:DXY|NAS100|NQ|SPX500|VWAP|ATR|[A-Z]{3}\/?[A-Z]{3}|[xX][aA][uUgG]\/?[uU][sS][dD])\b/.test(String(text||'').slice(0,5000))){
   const indexed=spoken(text,true);
   if(indexed.length===all.length)symbolLines.set(all,indexed);
  }
  const lead=root.AureumPetTasks?.dueSpeechLead?.(routeStatus,text)||routeSpeech(text,routeStatus);
  if(measuring?.mine===turn&&state==='thinking'&&text){
   recordReady(measuring,measuring.preview?previewTimings:timings,all.length);
   measuring=null;
  }
  if(dozing){dozing=false;hears(true);}clearTimeout(fill);if(!all.length)return;suspended=[];missedAudio=[];topicAt=null;topicOffer=null;mentions=null;answerLines=all;const b=H.session?.whole(text)?{now:all,rest:[]}:lead?{now:[lead],rest:all}:chunk(all);last=b.now;left=b.rest;said=(said+' '+b.now.join(' ')).slice(-900);
  const list=left.length&&!brief&&!lead?b.now.concat('The rest is on the screen. Say “go on” to hear it.'):b.now;
  if(state==='hearing'||state==='writing'){paused=(paused||[]).concat(list);return;}   // never over the person: said afterwards, or dropped if they moved on
  say(list);
 }
 // ---- hearing: a pause for breath cuts a sentence in two; the halves are put together before anything is answered ----
 let hearing=0,missed=false,discarding=false,quickBackup=null,waitGeneration=0;
 let missingTopicAt=null,heldSetup=null,speechOrigin=null;
 let audioFrame=0,phraseStart=0,setupPauses=null;
 // Before transcription we only need the chart identity, never the legend or bars.
 function speechPanel(){
  try{
   const state=H.onChart?.()&&H.speechChart?.();
   if(!state||state.ready===false||!state.market||!state.frame)return null;
   return JSON.stringify([state.market,state.frame,state.layout,state.activeChart]);
  }catch{return null;}
 }
 const setupLead=/^(?:(?:saturn|please),? )?(?:(?:can|could|would) you (?:please )?)?set up (.+?) with(?: |$)/i;
 const speechGap=/\[\s*(?:inaudible|unintelligible|unclear|indistinct|noise|crosstalk|audio missing|silence|\?+)\s*\]|\(\s*(?:inaudible|unintelligible|unclear|indistinct|audio missing)\s*\)|<unk>/i;
 const uploads=new Set();
 function cancelHearing(){
  setupPauses=null;
  speechOrigin=null;
  heldSetup=null;
  pendingStudy=null;pendingEdit=null;pendingGoal=null;
  missingTopicAt=null;
  topicAt=null;topicOffer=null;
  waitGeneration++;discarding=false;hearing++;part++;pending=0;held='';halves=null;missed=false;clearTimeout(more);
  for(const request of uploads)request.abort();
  uploads.clear();
 }
 let retryAt=0;
 const retriedQuestions=new WeakSet();
 async function write(sound){
  if(navigator.onLine===false)return {transient:true,reason:'You are offline. Reconnect and speak again.'};
  if(retryAt>Date.now())return {cooldown:true,reason:'Please wait '+Math.ceil((retryAt-Date.now())/1000)+' seconds before speaking again.'};
  const limit=sound.length<=172000?8000:20000;
  const request=typeof AbortController==='function'?new AbortController():{signal:AbortSignal.timeout(limit),abort(){}};
  const {signal}=request;
  let timer;
  const expired=new Promise(resolve=>{
   const timeout=()=>resolve({transient:true,reason:'Transcription timed out. Please try a shorter phrase.'});
   signal.addEventListener('abort',()=>signal.reason?.name==='TimeoutError'?timeout():resolve({}),{once:true});
   timer=setTimeout(()=>{timeout();request.abort();},limit);
  });
  uploads.add(request);
  async function send(){
   const r=await fetch('/api/ai-tools',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({do:'hear',live:true,audio:sound}),signal});
   if(signal.aborted)return {};
   if(r.status===401||r.status===403)return {end:true};
   if(r.status===429){
    const seconds=Number(r.headers?.get?.('Retry-After'));
    const wait=Number.isSafeInteger(seconds)&&seconds>0?Math.min(300,seconds):10;
    retryAt=Date.now()+wait*1000;
    return {cooldown:true,reason:'Voice requests are limited. Please wait '+wait+' seconds.'};
   }
   if(r.status===413)return {reason:'That recording was too large. Please split the request into shorter phrases.'};
   if(!r.ok)return {};
   const j=await r.json().catch(()=>null);
   return typeof j?.text==='string'?{text:j.text.trim()}:{};
  }
  try{return await Promise.race([send(),expired]);}
  catch{return {transient:true,reason:'The connection dropped. Please say that again.'};}
  finally{clearTimeout(timer);uploads.delete(request);}
 }
 async function heard(sound,over,pause,gaps,shortAnswer=null){
  const segment=longPause==='adaptive'&&!over&&!shortAnswer&&!paused&&!H.busy()?
   {start:phraseStart,end:audioFrame-pause/FRAME,gaps}:null;
  const timing=(!pending&&!held&&!over&&!H.busy())?{submitted:paceClock(),pause,gaps}:null;
  const question=timing&&!missed&&!paused&&(pendingStudy||pendingEdit||pendingGoal);
  let blank=false,recovery=null;
  const questionTurn=turn;
  const call=hearing,mine=++part,priorTranscript=halves,now=write(sound);pending++;set('writing');clearTimeout(idle);
  halves=(async()=>{
   const r=await now;
   if(timing)timing.transcribed=paceClock();
   if(call===hearing&&on()&&r.end){finish('Sign in again to continue talking.');return;}
   if(call!==hearing||!on()||!H.alive())return;
   // A single noise marker has no words to join. A gap inside speech
   // still invalidates the request, even for a brief period answer.
   const gap=r.text&&speechGap.exec(r.text);
   const noiseOnly=gap&&gap.index===0&&/^[.!?]?$/.test(r.text.slice(gap[0].length));
   if(shortAnswer){
    // A brief sound can only answer the original question. Never join it
    // to another transcript or interpret it as a command.
    pending--;
    if(mine!==part||ear?.speaking()){missed=true;return;}
    if(shortAnswer!==(pendingStudy||pendingGoal)||pending||held||paused||H.busy()){carry();return;}
    if(typeof r.text!=='string'||gap&&!noiseOnly){missed=r.reason||true;return;}
    const raw=(r.text||'').toLowerCase().replace(/[.!?]$/,'');
    const question=shortAnswer===pendingGoal?shortAnswer.questions[0]:null;
    const name=question?question.choice?.name:(shortAnswer.link?.slot||shortAnswer.slots[0]).name;
    const pair=question?.choice?.values||shortAnswer.link?.pair||shortAnswer.alternatives?.values;
    const ordinal=pair&&/^(?:the )?(first|second)(?: one)?$/.exec(raw);
    const reply=ordinal?String(pair[ordinal[1]==='first'?0:1]):raw;
    const value=name&&periodFragment(reply)&&draftPeriod(reply,name);
    const number=value&&value.topic.split(' ')[1];
    const valid=question&&!name?
     (raw===question.options[0].toLowerCase()||raw===question.options[0].toLowerCase().split('').join(' ')):
     number&&Number(number)<=500&&(!pair||pair.some(n=>String(n)===number));
    const result=valid?compose(reply):compose('','retryPrompt');
    hearingNotice((valid?'':(r.reason||'I missed that.')+' ')+result.message);
    return;
   }
   const urgent=r.text&&command(r.text);
   if(urgent==='end'){finish('',['Talk soon.']);return;}
   if(urgent==='hush'||/^(?:discard that request|scratch that|cancel that request|no wait scratch that)$/.test(words(r.text).join(' '))){
    cancelHearing();hush();paused=null;asked='';thought=false;before=[];
    clarification=null;if(urgent==='hush'){pausedPlan=null;interruptWork();}
    rest();if(!urgent)caption('Pending voice input discarded.');return;
   }
   await priorTranscript;
   if(call!==hearing||!on()||!H.alive())return;
   pending--;
   if(!r.text||noiseOnly&&question){
    blank=(r.text===''||noiseOnly)&&!missed&&!!question;
    if(question&&!missed&&(r.transient||r.cooldown))recovery=r;
    missed=r.reason||missed||true;
   }
   else{
    // Resolve in transcript order, using the microphone clock rather than
    // network completion times. Only a completed setup may teach these gaps.
    if(!held){
     heldSetup=null;
     setupPauses=segment&&setupLead.test(r.text)?segment:null;
    }else if(setupPauses&&segment&&segment.start>setupPauses.end){
     const gap=(segment.start-setupPauses.end-1)*FRAME;
     setupPauses={end:segment.end,joined:true,gaps:[...setupPauses.gaps,gap,...segment.gaps].slice(-12)};
    }else setupPauses=null;
    const stem=held&&!pendingGoal&&!pendingStudy&&!pendingEdit&&!voiceSetup&&setupStem(held);
    held=stem?continueSetup(stem,r.text):(held+' '+r.text).trim();
   }
  })();
  await halves;
  if(call!==hearing||!on()||!H.alive()||mine!==part||ear?.speaking())return;
  // Recover the question only. Never replay audio or join a partial transcript.
  if((blank||recovery)&&!held&&!pending&&!paused&&!H.busy()&&turn===questionTurn&&question===(pendingStudy||pendingEdit||pendingGoal)){
   if(recovery?.cooldown&&retryAt>=question.at+30000){
    missed=recovery.reason+' This question will expire before then. Please restart the setup afterward.';
    retryHearing();return;
   }
   if(recovery?.transient){
    if(retriedQuestions.has(question)){retryHearing();return;}
    retriedQuestions.add(question);
   }
   missed=false;clearTimeout(more);
   const retry=compose('','retryPrompt');
   hearingNotice((recovery?.reason||'I missed that.')+' '+retry.message);return;
  }
  if(missed){retryHearing();return;}
  // Brief answers already handled playback. Deciding an empty transcript
  // here would reopen the microphone while the answer is still playing.
  if(shortAnswer)return;
  decide(over,false,timing,setupPauses?.joined?setupPauses.gaps:null);
 }
 function retryHearing(){
  heldSetup=null;
  pendingStudy=null;pendingEdit=null;pendingGoal=null;
  missingTopicAt=null;
  if(missed===true&&awaitSpelling&&topicAt!==null&&Date.now()>=topicAt&&Date.now()-topicAt<30000&&!paused&&!H.busy()){
   missed=false;held='';clearTimeout(more);
   hearingNotice('I missed a letter. Can you spell the whole word again?');return;
  }
  topicAt=null;topicOffer=null;
  const partial=!!held,reason=typeof missed==='string'?missed:'';
  missed=false;held='';clearTimeout(more);
  if(paused||H.busy()){carry();return;}
  hearingNotice(partial?'I missed part of that. Please repeat the whole request.':reason||'I missed that. Please say it again.');
 }
 function hearingNotice(text){
  rest();said=text;say(spoken(text));
 }
 // all that was said is written down: answer it, wait for its end, or go on as if nothing had been said
 function waitForMore(over,ms){
  const start=setupLead.exec(held);
  if(start&&!heldSetup){
   const active=/^(?:the )?(?:this|current) chart$/i.test(start[1]);
   const chart=active&&currentChart();
   heldSetup={at:Date.now(),active,base:chart?.base,panel:chart?.panel};
  }
  clearTimeout(more);const generation=++waitGeneration;
  more=setTimeout(()=>{if(generation===waitGeneration&&on()&&H.alive()&&held&&!pending&&!ear?.speaking())decide(over,true);},ms);
 }
 function decide(over,sure,timing,joinedGaps){
  const text=held;clearTimeout(more);
  const normalized=text.trim().replace(/\s+/g,' ');
  const setup=setupLead.exec(normalized);
  if((setup&&/^(?:the )?(?:this|current) chart$/i.test(setup[1])||/^(?:start voice setup for|resume parked comparison on) current chart(?: then |[.!?]?$)/i.test(normalized))&&
     speechOrigin!==speechPanel()){
   heldSetup=null;held='';asked='';thought=false;
   hearingNotice('That chart setup changed or expired. Please repeat the whole request.');return;
  }
  if(heldSetup&&setup){
   const {at,active,base,panel}=heldSetup,age=Date.now()-at;
   const chart=active&&currentChart();
   if(age<0||age>=30000||!H.onChart?.()||H.busy()||active&&(!chart||chart.base!==base||chart.panel!==panel)){
    heldSetup=null;held='';asked='';thought=false;
    hearingNotice('That chart setup changed or expired. Please repeat the whole request.');return;
   }
  }
  if(!text){carry();return;}
  const gap=speechGap.exec(text);
  if(gap){
   pendingStudy=null;pendingEdit=null;pendingGoal=null;
   held='';asked='';thought=false;topicAt=null;topicOffer=null;awaitSpelling=false;missingTopicAt=null;
   if(paused||H.busy()){carry();return;}
   const beforeGap=text.slice(0,gap.index).trim(),afterGap=text.slice(gap.index+gap[0].length).trim();
   if(answerLines.length&&/^[.?!]?$/.test(afterGap)&&spokenTopic(beforeGap+' missingword')==='missingword'){
    missingTopicAt=Date.now();
    hearingNotice('Which topic should I repeat?');return;
   }
   hearingNotice('I missed part of that. Could you repeat the whole request?');return;
  }
  // A spelled study plus a new number may share three of four words with our prompt.
  const periodAnswer=!over&&pendingStudy&&text.length<=100&&(
    pendingStudy.alternatives&&/^(?:the )?(?:first|second)(?: one)?[.!?]?$/i.test(text)||
    /^compare saved and visible periods[.!?]?$/i.test(text)||
    pendingStudy.comparison&&(sourceReply.test(text.toLowerCase().replace(/[.!?]$/,''))||/^use matching periods[.!?]?$/i.test(text))||
    pendingStudy.goalChoice&&/^keep (?:the )?(?:bar counts|duration)[.!?]?$/i.test(text)||
    pendingStudy.defining&&missingStudy('add '+text.toLowerCase().replace(/[.!?]$/,''))||
    retryStudy(text.replace(/[.!?]$/,''),pendingStudy)||
    studyLookup(text.replace(/[.!?]$/,'').replace(/^(?:(?:no|sorry|actually),? )?i (?:meant|mean) /i,'')));
  const helpReply=!over&&pendingGoal?.studyHelp&&(
   /^compare by (?:duration|bar count)[.!?]?$/i.test(text)||
   /^back to (?:the |my )?setup[.!?]?$/i.test(text)||helpNameReply(pendingGoal,text.toLowerCase().replace(/[.!?]$/,''))||
   pendingGoal.studyHelp.names.length===2&&/^(?:use )?(?:the )?(?:first|second) (?:period|indicator)[.!?]?$/i.test(text));
  const choosing=!over&&text.length<=80&&(helpReply||pendingEdit&&editChoice(text,pendingEdit.questions[0])||
   (pendingGoal?.periodFit||pendingStudy?.periodFit)&&/^(?:use that fit|undo that constraint|drop the time limit)[.!?]?$/i.test(text)||
   pendingGoal?.questions[0]?.choice&&(draftPeriod(text.replace(/[.!?]$/,''),pendingGoal.questions[0].choice.name)||
    text.replace(/[.!?]$/,'').toUpperCase()===pendingGoal.questions[0].choice.name.split('').join(' '))||
   pendingGoal?.alternatives?.includes(spokenInterval(text.toLowerCase().replace(/[.!?]$/,'').replace(/^use (.+) instead$/,'$1')))||
   pendingGoal?.converting&&/^(?:keep (?:the )?(?:bar counts|duration)|use that mix|why that mix|undo that constraint|which intervals (?:work|keep every duration))[.!?]?$/i.test(text));
  const partialName=unfinishedName(text);
  if(!periodAnswer&&!choosing&&(over||!partialName&&!spokenStudyChoice(text))&&(over||!H.session?.waiting())&&
     (echo(text,said)||root.AureumCompanionAvatar?.pronounceStudies&&echo(text,playbackText(said)))){
   held='';if(over&&++own>1)oneWay=true;carry();return;
  }
  // Never send a withdrawn instruction or interpret a replacement as approval.
  const withdrawal=/(?:^|[\s,;.!?—-])(?:scratch that|cancel that request|discard that request|never ?mind|no[,\s]+wait[,\s]+cancel that)\b/i.exec(text);
  if(withdrawal&&!/^what does (?:scratch that|never ?mind) mean[?.]?$/i.test(text.trim())){
   pendingStudy=null;pendingEdit=null;pendingGoal=null;
   const replacement=text.slice(withdrawal.index+withdrawal[0].length).replace(/^[\s,;.!?—-]+/,'');
   held='';asked='';thought=false;paused=null;before=[];clarification=null;
   topicAt=null;topicOffer=null;awaitSpelling=false;missingTopicAt=null;
   hush();
   if(H.busy()){set('thinking');caption('New voice input discarded.');return;}
   if(replacement&&spokenTopic(replacement)&&command(replacement)?.startsWith('topic:')&&answerLines.length){
    answer(replacement,turn,timing);return;
   }
   if(replacement)hearingNotice('I dropped that request. What would you like instead?');
   else{rest();caption('Voice input discarded.');}
   return;
  }
  if(paused?.length&&nod(text)&&!(paused.length===1&&/\?$/.test(paused[0]))){held='';carry();return;}   // "yeah", "right": they are listening, not taking the word
  const stem=!over&&!pendingGoal&&!pendingStudy&&!pendingEdit&&!voiceSetup&&H.onChart?.()&&!H.busy()&&setupStem(text);
  if(stem){
   const target=setupLead.exec(stem)[1],active=/^(?:this|current) chart$/.test(target);
   if(active&&(speechOrigin!==speechPanel()||!currentChart())){
    heldSetup=null;held='';hearingNotice('That chart setup changed or expired. No draft started.');return;
   }
   if(!sure){
    held=stem;set('listening','Go on…');caption(text);
    waitForMore(over,/\bwith[,.!?…]*$/i.test(text)?1300:2300);return;
   }
   const original=heldSetup;
   heldSetup=null;held='';asked='';thought=false;
   if(!original){hearingNotice('Please repeat the setup.');return;}
   const prompt='Which studies or levels should I add to '+target+'?';
   pendingGoal={...original,stem,prompt,questions:[]};
   hearingNotice(prompt);return;
  }
  // Hold the whole false start. A pause after "I meant" must not commit the first value.
  if(setup&&!pendingStudy&&!pendingGoal&&!pendingEdit&&!voiceSetup&&text.length<=340&&
     /\bi (?:mean|meant)[,.!?…]{0,3}$/i.test(text)){
   const stem=text.replace(/[,.!?…]+$/,'');
   if(!sure&&!heldSetup?.repair){
    held=stem;set('listening','Go on…');caption(held);waitForMore(over,2300);heldSetup.repair=true;return;
   }
   const partial=/^(.+\b([eswh]ma|rsi|atr)) (.{1,60}?),? (?:(?:no|sorry|actually),? ){0,2}i (?:mean|meant)$/i.exec(stem);
   const started=heldSetup?.at;
   heldSetup=null;held='';asked='';thought=false;
   const raw=partial?.[3].toLowerCase();
   const original=raw&&periodFragment(raw)&&draftPeriod(raw,partial[2].toUpperCase());
   const retry=original&&Number(original.topic.split(' ')[1])<=500&&compose(partial[1],null,started);
   hearingNotice(retry?.message||'I missed the correction. Please repeat the setup.');return;
  }
  const correcting=pendingStudy||pendingGoal;
  if(correcting&&text.length<=140&&/\bi (?:mean|meant)[,.!?…]{0,3}$/i.test(text)){
   const age=Date.now()-correcting.at;
   if(!sure&&age>=0&&age<30000){
    held=text.replace(/[,.!?…]+$/,'').replace(/^(?:(?:no|sorry|actually),? ){1,2}i (?:mean|meant)$/i,'I meant');
    set('listening','Go on…');caption(held);waitForMore(over,Math.min(2300,30000-age));return;
   }
   const kept=namedRepairs(text.toLowerCase().replace(/[,.!?…]+$/,''),pendingStudy,true);
   held='';asked='';thought=false;
   hearingNotice((kept?compose(kept):compose('','retryPrompt')).message);return;
  }
  // Let the speaker finish a conversational lead-in across a transcription boundary.
  const lead=/^(?:(?:um+|uh+|er+m*|well|so|okay|saturn) )*(?:can you|could you|would you|can ya|could ya|i was wondering|what i mean is|what i meant was|let me think|how do i put (?:it|this)|i m trying to say)$/.test(words(text).join(' '));
  if(lead){
   if(!sure){set('listening','Go on…');caption('“'+text+'”');waitForMore(over,2300);return;}
   held='';carry();return;
  }
  if(partialName){
   const age=Date.now()-pendingGoal.at;
   if(!sure&&age>=0&&age<30000){
    held=partialName;set('listening','Go on…');caption(partialName);
    waitForMore(over,Math.min(1800,30000-age));return;
   }
   held='';asked='';thought=false;
   hearingNotice(compose('','retryPrompt').message);return;
  }
  if(awaitSpelling&&topicAt!==null&&!command(text)){
   const fragment=text.trim().replace(/[.!?]$/,'').replace(/^spelled /i,'');
   const letters=spelledTopic('spelled '+fragment)||phoneticTopic(fragment,true)||
    (/^[a-z]$/i.test(fragment)?fragment.toUpperCase():null);
   if(typeof letters==='string'){
    const age=Date.now()-topicAt;
    if(age<0||age>=30000){held='';topicAt=null;awaitSpelling=false;hearingNotice('Which part should I repeat?');return;}
    const prefix=letters.toLowerCase();
    const begins=line=>words(line).some(w=>w.length>prefix.length&&w.startsWith(prefix));
    if(!sure&&!replayMatches(letters).length&&(answerLines.some(begins)||symbolLines.get(answerLines)?.some(begins))){
     held='spelled '+letters.split('').join(' ');set('listening','Spell the rest…');caption(letters);
     waitForMore(over,1800);return;
    }
    if(letters.length===1){held='';hearingNotice('Can you spell the whole word again?');return;}
   }else if(/^spelled /i.test(text)){
    held='';hearingNotice('Can you spell the whole word again?');return;
   }
  }
  const spelledChoice=helpReply||topicAt!==null&&topicRepair(text)||topicOffer&&/^(?:s m a|e m a)$/.test(words(text).join(' '));
  if(!sure&&!spelledChoice&&!spokenStudyChoice(text)&&!command(text)&&open(text)){set('listening','Go on…');caption('“'+text+'”');waitForMore(over,1300);return;}
  if(sure&&setup&&!over&&heldSetup){
   const prompt=holdStudyList(normalized.toLowerCase(),heldSetup);
   if(prompt){
    heldSetup=null;held='';asked='';thought=false;hearingNotice(prompt);return;
   }
  }
  if(sure&&open(text)&&/^(?:please )?(?:show|open|add|remove|delete|clear|apply|compare|move|set|switch|mark|draw|change|save|load|preview|edit|drop|replace|undo|redo)\b/i.test(text)){
   held='';asked='';thought=false;hearingNotice('That command sounds unfinished. Please repeat the complete request.');return;
  }
  const intent=command(text);
  const repeatQuestion=intent==='again'||intent==='slowRepeat'||
   /^(?:(?:could|can|would) you )?(?:please )?repeat (?:the|your|that) question(?: please)?$/.test(words(text).join(' '))||
   (intent==='more'&&/^(?:continue|go on|carry on|keep going)$/.test(words(text).join(' ')));
  if((repeatQuestion||intent==='slow'||intent==='fast')&&(pendingStudy||pendingEdit||pendingGoal)){
   held='';asked='';thought=false;paused=null;hush();
   const prompt=compose('','retryPrompt');
   if(intent==='slowRepeat'||intent==='slow'||intent==='fast')H.voice()?.pace?.(intent==='fast'?1:-1);
   said=prompt.message;say(spoken(said));return;
  }
  const preference=intent?.startsWith('pack:')||['setupTiming','previewTiming','talkTiming','playerTiming',
   'resetTiming','adaptivePause','quickPause','longPause','normalPause','fastTalk','brief','normal',
   'local','cycle','usualPlayback','testLocal','voiceStatus','saveTalk','forgetTalk','inspectTalk','restoreTalk',
   'skipHello','adaptStartup','fixedStartup','explainStartup','playerAdvice'].includes(intent);
  if(intent&&!preference){
   pendingEdit=null;
   if(intent!=='studyName'){pendingStudy=null;pendingGoal=null;}
  }
  if(intent==='studyName'&&paused?.length&&answerLines.includes(paused[0]))last=[paused[0]];
  if(intent==='pauseExplanation'){
   held='';asked='';thought=false;
   if(paused?.length&&!suspended.length&&!H.busy()&&answerLines.includes(paused[0]))keepPlace(paused);
   paused=null;hush();
   if(H.busy())set('thinking');else rest();
   caption(suspended.length?'Paused. Say “continue where you left off” to resume.':'No spoken explanation to pause.');
   return;
  }
  if(paused?.length&&!H.busy()&&answerLines.includes(paused[0])&&
    (intent==='slow'||intent==='fast'||intent==='slowRepeat')){
   const remainder=paused;paused=null;held='';asked='';thought=false;hush();
   const changed=H.voice()?.pace?.(intent==='fast'?1:-1);
   last=remainder;said=remainder.join(' ').slice(-900);
   say(changed?remainder:['That’s the limit for this voice.',...remainder]);return;
  }
  // Preserve the original interruption point through further local review questions.
  if(paused?.length&&!suspended.length&&!H.busy()&&answerLines.includes(paused[0])&&
    (intent?.startsWith('topic:')||intent==='checkAlternatives'||intent==='studyName')){
   keepPlace(paused);
  }
  const started=setup?heldSetup?.at:undefined;
  heldSetup=null;held='';note.hidden=true;const added=asked&&(H.busy()||paused)&&thought&&!voiceSetup&&!setup&&!/^start voice setup/i.test(text)&&!intent?asked+' '+text:text;paused=null;hush();answer(added,turn,timing,setup&&joinedGaps,started);
 }
 // back to what was going on before the sound: the rest of an answer, the thinking, or listening
 function carry(){const p=paused;paused=null;if(!on())return;if(p?.length){set(H.busy()?'thinking':'listening');say(p);}else if(H.busy())set('thinking');else rest();}
 // the chat answers one question at a time: the one under way is stopped, and what it says about being stopped is not spoken
 let freeing=0;
 async function free(mine){
  const id=++freeing;
  deaf=false;
  if(!H.busy())return true;
  deaf=true;
  try{
   H.stop();
   for(let i=0;i<20&&H.busy();i++){
    await new Promise(ok=>setTimeout(ok,50));
    if(id!==freeing||mine!==turn||!on()||!H.alive())return false;
   }
   return !H.busy();
  }catch{return false;}
  finally{if(id===freeing)deaf=false;}
 }
 function interruptWork(){
  pendingStudy=null;pendingEdit=null;pendingGoal=null;
  freeing++;deaf=true;
  try{if(H.busy())H.stop();}catch{}
  finally{deaf=false;}
 }

 const unclearSpelling=Symbol('unclear spelling');
 // Only a confirmed replay lookup can teach this answer a pronunciation.
 // Replacing or clearing the answer drops the entire vocabulary.
 const replayTerms=new WeakMap();
 const symbolLines=new WeakMap();
 function replayMatches(term){
  const original=term;
  term=studyLookup(term)?.topic||term;
  let hits=matchingSentences(answerLines,term);
  if(term!==original)hits=[...new Set([...hits,...matchingSentences(answerLines,original)])].sort((a,b)=>a-b);
  const symbols=symbolLines.get(answerLines);
  if(!symbols)return hits;
  const query=term.replace(/\b([a-z]{3})\/([a-z]{3})\b/gi,'$1$2');
  return [...new Set([...hits,...matchingSentences(symbols,query)])].sort((a,b)=>a-b);
 }
 function plausibleReading(heard,term){
  // Require a close sound-alike. A change of subject is not a pronunciation.
  const compact=s=>s.toLowerCase().replace(/ /g,'').replace(/([a-z])\1+/g,'$1');
  const label=compact(heard);
  if(label===compact(term))return true;
  const letters={a:'ay',b:'bee',c:'see',d:'dee',e:'ee',i:'eye',m:'em',o:'oh',p:'pee',r:'are',s:'ess',t:'tee',v:'vee',w:'doubleyou',x:'ex'};
  return label===compact([...term.toLowerCase()].map(x=>letters[x]||x).join(''));
 }
 const codeWords=new Set('alpha alfa bravo charlie delta echo foxtrot golf hotel india juliett juliet kilo lima mike november oscar papa quebec romeo sierra tango uniform victor whiskey whisky xray yankee zulu'.split(' '));
 function phoneticTopic(text,allowSingle=false){
  if(text.length>400)return null;
  const phrase=text.toLowerCase().replace(/^(?:i spell it|it['’]s spelled|spelled)\s+/,'');
  if(!awaitSpelling&&phrase===text.toLowerCase())return null;
  const tokens=phrase.replace(/\bx[- ]ray\b/g,'xray').replace(/[,.-]/g,' ').trim().split(/\s+/);
  if(!tokens.some(t=>codeWords.has(t))&&!/\b[a-z] as in\b/.test(phrase))return null;
  if(!codeWords.has(tokens[0])&&(!/^[a-z]$/.test(tokens[0])||
    !(tokens[1]==='as'||codeWords.has(tokens[1])||/^[a-z]$/.test(tokens[1]))))return null;
  let letters='';
  for(let i=0;i<tokens.length;i++){
   const word=tokens[i];
   if(/^[a-z]$/.test(word)){
    if(tokens[i+1]==='as'&&tokens[i+2]==='in'){
     const example=tokens[i+3];
     if(!example||!/^[a-z]{2,30}$/.test(example)||example[0]!==word)return unclearSpelling;
     i+=3;
    }
   }else if(!codeWords.has(word))return unclearSpelling;
   letters+=word[0];
  }
  return letters.length>=(allowSingle?1:2)&&letters.length<=20?letters.toUpperCase():unclearSpelling;
 }
 function topicRepair(text){
  const clean=text.trim().replace(/[.!?]$/,'');
  return correctedTopic(text)||spelledTopic(clean)||(awaitSpelling?spelledTopic('spelled '+clean):null)||phoneticTopic(clean);
 }
 async function answer(text,mine,timing,joinedGaps,setupStarted){
  let submitting=null,guard=null,navigation=null;
  let c=command(text);caption('“'+text+'”');asked='';
  const gapTime=missingTopicAt;missingTopicAt=null;
  if(!c&&gapTime!==null){
   const term=correctedTopic('I meant '+text);
   if(term&&replayMatches(term).length){
    const age=Date.now()-gapTime;
    if(age<0||age>=30000){say(['Which part should I repeat?']);return;}
    c='topic:'+term;
   }
  }
  const offer=topicOffer,priorTopic=topicAt;
  topicOffer=null;topicAt=null;
  const correction=!c&&!pendingStudy&&!pendingGoal?.periodFit&&priorTopic!==null?topicRepair(text):null;
  const spellingFor=awaitSpelling;
  awaitSpelling=false;
  if(!c&&priorTopic!==null){
   if(correction){
    const age=Date.now()-priorTopic;
    if(age<0||age>=30000){say(['Let’s start fresh. Which part should I repeat?']);return;}
    if(correction===unclearSpelling){
     topicAt=priorTopic;awaitSpelling=spellingFor||true;
     say(['I missed part of the spelling. Can you give me the letters again?']);return;
    }
    c='topic:'+correction;
   }
  }
  if(offer?.period&&!c){
   const fragment=text.trim().replace(/[.!?]$/,'').replace(/^(?:i meant|the second one is|the second one was)\s+/i,'');
   const repaired=studyLookup(fragment,offer.period.name);
   const lead=fragment.split(/\s+/)[0].toLowerCase();
   if(repaired||periodFragment(fragment)||(/^\d/.test(lead)||numerals.includes(lead)||tens.indexOf(lead)>=2)){
    const age=Date.now()-offer.at;
    if(age<0||age>=30000){say(['Please repeat the full comparison.']);return;}
    if(!repaired){
     topicOffer=offer;say(['Could you say the full second period again?']);return;
    }
    text='Did you say '+offer.period.topic+' or '+repaired.topic+'?';
    c='checkAlternatives';
   }
  }
  if(offer?.definition&&!c){
   const abbreviation=words(text).join('').toUpperCase();
   if(Object.hasOwn(studyNames,abbreviation)){
    const age=Date.now()-offer.at;
    if(age<0||age>=30000){say(['Which abbreviation should I explain?']);return;}
    c='studyName:'+abbreviation;
   }
  }
  if(offer&&!offer.period&&!c){
   const reply=words(text).join(' ').replace(/ please$/,'');
   const choice=topicChoice(/^(?:yes|yeah|yep)$/.test(reply)?'yes':
    /^(?:e m a|s m a|r s i)$/.test(reply)?reply.replace(/ /g,''):reply,offer.options);
   if(choice!==null||/^(?:yes|yeah|yep|okay|sure|(?:the )?(?:first|second|third)(?: one)?|(?:number )?(?:one|two|three|[1-3]))$/.test(reply)){
    if(choice===-1){say(['Okay, let’s leave that there.']);return;}
    const age=Date.now()-offer.at;
    if(age<0||age>=30000){say(['Which topic did you want me to repeat?']);return;}
    if(choice===null){topicAt=priorTopic;topicOffer=offer;say([offer.question]);return;}
    c=(offer.definition?'studyName:':'topic:')+offer.options[choice];
   }
  }
  if(c==='end'){finish('',['Talk soon.']);return;}
  if(c==='hush'){pausedPlan=null;clarification=null;interruptWork();rest();return;}
  if(c==='more'&&!pendingStudy&&suspended.length&&/^(?:go on|carry on|continue|keep going)$/.test(words(text).join(' ')))c='resumeExplanation';
  if(!c||c==='more'&&(!left.length||pendingStudy)||c==='studyName'&&(pendingStudy||pendingGoal)){
   const remembered=studySounds.size,previousDraft=voiceSetup;
   const composing=!!(pendingGoal||pendingStudy||setupLead.test(text)||/^start voice setup for /i.test(text));
   const draft=compose(text,c,setupStarted);
   if(draft?.message){
    said=(studySounds.size>remembered?'I’ll remember that pronunciation for this call. ':'')+draft.message;
    const lines=spoken(said);
    if(composing&&mine===turn&&!previousDraft&&voiceSetup?.parts.length&&!H.busy()&&!pending&&!playing){
     if(timing)recordReady(timing,setupTimings,lines.length);
     else if(joinedGaps)learnPauses(joinedGaps);
    }
    say(lines);return;
   }
   if(draft?.navigate){text=draft.navigate;navigation=draft.valid;}
   if(draft?.preview){text=draft.preview;submitting=voiceSetup;guard=draft.guard;}
  }
  if(c&&(c!=='more'||left.length)){freeing++;deaf=false;}
  if(c==='more'&&!left.length&&/^(?:go on|the rest|and the rest)$/.test(words(text).join(' '))){
   freeing++;deaf=false;say(['There is no more of this answer to read.']);return;
  }
  if(c?.startsWith('pack:')){
   const name=c.slice(5);
   if(!usePack(packStyles[name])){say(['Load the neural voice pack in Talk first.']);return;}
   natural();say(['Hey, how does this sound?']);return;
  }
  if(c==='usualPlayback'){
   selectedPack=null;try{localStorage.removeItem(packKey);localStorage.removeItem(VOICE);}catch{}
   localOnly=false;fallback.reset();natural();say(['Usual playback enabled.']);return;
  }
  if(c==='adaptivePause'){
   longPause='adaptive';ear=hearer(longPause,pauseHistory);
   say(['I’ll adjust to pauses in your speech during this call.']);return;
  }
  if(c==='adaptStartup'||c==='fixedStartup'||c==='explainStartup'){
   if(c!=='explainStartup')adaptStartup=c==='adaptStartup';
   if(!adaptStartup)fallback.resetStartup();
   if(adaptStartup&&packActive()&&localEnglish(root)){
    say(['I’ll give the neural voice two seconds to start. After two slow starts, I’ll switch to a device voice after about half a second.']);return;
   }
   const policy=startupPolicy(playbackTimes,!!localEnglish(root)&&!!fine());
   say([startupExplanation(policy,adaptStartup,localOnly)]);return;
  }
  if(c==='playerTiming'||c==='playerAdvice'){
   const report=c==='playerTiming'?playbackSummary(playbackTimes):playbackAdvice(playbackTimes,!!localEnglish(root));
   said=report.replace('use fast local voice','').replace('switch back to usual playback','');
   say([report]);return;
  }
  if(c==='setupTiming'||c==='previewTiming'){
   const local=c==='setupTiming';
   const report=talkTimingSummary(local?setupTimings:previewTimings);
   say([(local?'Local chart draft replies. ':'Chart preview replies. ')+(report||'No completed requests measured yet.')]);return;
  }
  if(c==='talkTiming'){
   const report=talkTimingSummary(timings)||'No completed single phrase requests measured yet.';
   const mode=longPause==='adaptive'?' Current short pause threshold, '+Math.ceil(adaptivePause(pauseHistory,0)/FRAME)*FRAME+' milliseconds.':'';
   say([report+mode]);return;
  }
  if(c==='resetTiming'){
   setupTimings.length=previewTimings.length=0;
   fallback.resetStartup();
   timings.length=pauseHistory.length=playbackTimes.length=0;measuring=awaitingStart=null;
   say(['Call timing data cleared.']);return;
  }
  if(c==='quickPause'||c==='fastTalk'){
   longPause='quick';ear=hearer(longPause,pauseHistory);
   if(c==='quickPause'){say(['Shorter pauses enabled.']);return;}
   brief=true;
   const available=localVoices(root).length>0;
   if(available){localOnly=true;natural();}
   say([available?'Quick pauses, short replies and local voice.':'Quick pauses and short replies. No local voice available.']);return;
  }
  if(c==='longPause'||c==='normalPause'){
   longPause=c==='longPause';ear=hearer(longPause,pauseHistory);
   say([longPause?'I will wait a second between phrases.':'Normal pauses restored.']);return;
  }
  if(c==='skipHello'){
   skipHello=true;say(['Next call, I will listen right away.']);return;
  }
  if(c==='saveTalk'){
   savedTalk={brief,longPause,localOnly,adaptStartup,pack:packActive()||localPackFallback()?selectedPack:null,voice:localOnly?fallback.choice():null};
   say(['Talk settings saved for this page.']);return;
  }
  if(c==='forgetTalk'){
   savedTalk=null;skipHello=false;say(['Saved Talk settings cleared. This call stays as it is.']);return;
  }
  if(c==='inspectTalk'||c==='restoreTalk'){
   if(!savedTalk){say(['No Talk settings saved on this page.']);return;}
   if(c==='inspectTalk'){
    const route=savedTalk.localOnly?'Local voice':savedTalk.pack?'Neural voice '+savedTalk.pack.split('_')[1]:'Usual playback';
    say([route+', '+(savedTalk.brief?'short replies':'normal replies')+', '+(savedTalk.longPause==='adaptive'?'adaptive pauses.':savedTalk.longPause==='quick'?'quick pauses.':savedTalk.longPause?'long pauses.':'normal pauses.')+(savedTalk.adaptStartup?' Adaptive voice startup.':'')]);return;
   }
   brief=savedTalk.brief;longPause=savedTalk.longPause;ear=hearer(longPause,pauseHistory);
   adaptStartup=savedTalk.adaptStartup;
   if(!adaptStartup)fallback.resetStartup();
   if(savedTalk.pack&&!savedTalk.localOnly&&!localOnly){
    if(!usePack(savedTalk.pack)){say(['Timing and reply length restored. The saved neural voice is unavailable.']);return;}
    natural();
   }
   if(savedTalk.localOnly){
    if(savedTalk.pack&&!localEnglish(root))usePack(savedTalk.pack);
    localOnly=true;fallback.select(savedTalk.voice);natural();
   }
   say([localOnly&&!savedTalk.localOnly?'Reply length and pauses restored. Use the voice button to leave local playback.':'Talk settings restored.']);return;
  }
  if(['local','cycle','testLocal','repeatLocal','voiceStatus'].includes(c)){
   const count=localVoices(root).length;
   if(c==='voiceStatus'){
    const neural=localPackFallback();
    const route=neural?'Local neural playback, '+selectedPack.split('_')[1]:localOnly?'Fast local playback':packActive()?'Neural playback, '+selectedPack.split('_')[1]:fine()?'Studio playback':'Device playback';
    const detail=route+'. '+count+' local English '+(count===1?'voice':'voices')+' listed.';
    caption(detail);said=detail;set('speaking');
    if(neural){say([detail]);return;}
    if(!count||!probe.say(null,detail,rate(),()=>{if(on()&&mine===turn)rest();}))rest();
    return;
   }
   if(!count){
    if(c==='local'||c==='repeatLocal'){localOnly=true;natural();}
    if(localPackFallback()&&c!=='cycle'){
     const response=c==='repeatLocal'&&last.length?last:[c==='testLocal'?'Local neural audio check. One, two, three.':
      'No device voice is listed. I’ll use the installed neural voice locally.'];
     said=response.join(' ');say(response);return;
    }
    rest();caption('No local English voice found. Check your browser voices or say “switch back to usual playback.”');return;
   }
   if(c==='testLocal'){
    const sample='Local audio check. One, two, three.';
    caption(sample);set('speaking');said=sample;
    if(!probe.say(null,sample,rate(),ok=>{if(on()&&mine===turn){rest();if(!ok)caption('Local audio did not play.');}}))rest();
    return;
   }
   if(c==='cycle'&&!fallback.cycle()){rest();caption('Two distinct local English voices are needed to switch.');return;}
   localOnly=true;natural();
   const response=c==='repeatLocal'&&last.length?last:[c==='repeatLocal'?'No previous reply to repeat.':c==='cycle'?'Trying another local voice.':'Fast local voice for this call.'];
   said=response.join(' ');say(response);return;
  }
  if(c==='brief'||c==='normal'){
   brief=c==='brief';say([brief?'One sentence at a time. Say go on for more.':'Standard reply length restored.']);return;
  }
  if(c==='resumeExplanation'){
   if(!suspended.length||H.busy()){say(['There’s no paused explanation ready to resume.']);return;}
   mentions=null;resumeExplanation();return;
  }
  if(c==='studyName'||c?.startsWith('studyName:')){
   const indexed=symbolLines.get(answerLines);
   const options=[];
   if(c==='studyName'){
    for(const line of last){
     const index=answerLines.indexOf(line);
     if(index<0)continue;
     const source=indexed?.[index]||line;
     for(const match of source.matchAll(/\b(?:EMA|SMA|WMA|HMA|RSI|ATR|VWAP|MACD|ADX|OBV)\b/g)){
      if(!options.includes(match[0]))options.push(match[0]);
     }
    }
   }else options.push(c.slice(10));
   if(!options.length||options.length>3){
    const question='Which chart indicator do you mean?';
    topicOffer={at:Date.now(),options:[],question,definition:true};
    said=question;say([question]);return;
   }
   if(options.length>1){
    const question='Which one did you mean, '+options.join(' or ')+'?';
    topicOffer={at:Date.now(),options,question,definition:true};
    said=question;say([question]);return;
   }
   const key=options[0];
   said=key.split('').join(' ')+' stands for '+studyNames[key]+'.';
   say([said]);return;
  }
  if(c==='checkAlternatives'){
   mentions=null;
   if(!answerLines.length){say(['I don’t have an answer to check yet.']);return;}
   const pair=text.trim().replace(/^[\s,]*(?:sorry|please|saturn)[,\s]+/i,'')
    .replace(/[.?!]$/,'').match(/^did (?:you|ya) say (.{1,60}?)\s+or\s+(.{1,60})$/i);
   const first=pair&&studyLookup(pair[1]);
   const second=pair&&studyLookup(pair[2],first?.name);
   const terms=pair?.slice(1).map((s,i)=>(i?second:first)?.topic||spokenTopic('what did you say about '+s.trim()));
   if(first&&!second&&periodFragment(pair[2].trim())){
    topicOffer={period:first,at:Date.now()};
    say(['I’m unsure of the second period. Could you say just that number again?']);return;
   }
   if(!terms?.every(Boolean)){say(['Which two terms should I check?']);return;}
   const [a,b]=terms.map(replayMatches);
   const indices=[...new Set([...a,...b])].sort((x,y)=>x-y);
   if(!indices.length){say(['I couldn’t find either term in my last answer.']);return;}
   const both=a.length&&b.length;
   const intro=both?'I found both in my last answer.':a.length?'I found the first one.':'I found the second one.';
   mentions={indices,position:0,cursor:indices[0]};topicAt=Date.now();
   const evidence=[answerLines[indices[0]]];
   if(both&&a[0]!==b[0]){
    mentions.cursor=Math.max(a[0],b[0]);mentions.position=indices.indexOf(mentions.cursor);
    evidence.push(answerLines[mentions.cursor]);
   }
   last=[intro,...evidence];said=last.join(' ').slice(-900);say(last);return;
  }
  if(c==='beforeMention'||c==='afterMention'){
   if(!mentions){say(['Which part should I start from? Ask me to repeat a topic first.']);return;}
   const index=mentions.cursor+(c==='beforeMention'?-1:1);
   if(index<0||index>=answerLines.length){
    say([index<0?'That was where my answer started.':'That was the end of my answer.']);return;
   }
   mentions.cursor=index;
   said=answerLines[index];last=[said];say(last);return;
  }
  if(c?.startsWith('topic:')||c==='next mention'||c==='previous mention'){
   if(c.startsWith('topic:')){
    if(answerLines.length)topicAt=Date.now();
    const term=c.slice(6),key=term.toLowerCase();
    let indices=replayMatches(term);
    const learned=replayTerms.get(answerLines);
    if(indices.length&&typeof spellingFor==='string'&&correction===term&&
      /^(?:EMA|SMA|RSI|MACD|VWAP|ATR|ADX|OBV)$/.test(term)&&!correctedTopic(text)&&plausibleReading(spellingFor,term)){
     const terms=learned||new Map();
     terms.set(spellingFor,term);
     if(terms.size>8)terms.delete(terms.keys().next().value);
     replayTerms.set(answerLines,terms);
    }
    if(!indices.length&&!correction&&learned?.has(key)){
     indices=replayMatches(learned.get(key));
    }
    mentions=indices.length?{indices,position:0}:null;
    if(!mentions){
     const options=topicAlternatives(answerLines,c.slice(6));
     if(options.length){
      const question='Did you mean '+options.join(' or ')+'?';
      topicOffer={at:Date.now(),options,question};
      said=question;say([question]);return;
     }
    }
    if(!mentions){
     awaitSpelling=!!answerLines.length&&(/^[a-z]{2,15}(?: [a-z]{1,10}){0,2}$/.test(key)&&correctedTopic('I meant '+key)?key:true);
     say([answerLines.length?'I couldn’t find those words in my last answer. Could you spell the word for me?':'I don’t have an answer to replay yet.']);return;
    }
   }else{
    if(!mentions){say(['Ask me to repeat the part about a topic first.']);return;}
    const pos=mentions.position+(c==='next mention'?1:-1);
    if(pos<0||pos>=mentions.indices.length){say([pos<0?'That was the first mention.':'That was the last mention.']);return;}
    mentions.position=pos;
   }
   topicAt=Date.now();
   mentions.cursor=mentions.indices[mentions.position];
   said=answerLines[mentions.cursor];
   last=[said];say(last);return;
  }
  if(c==='countAnswer'||c==='numberAnswer'||c?.startsWith('seek:')){
   const count=answerLines.length;
   if(!count){say(['There is no spoken answer to review yet.']);return;}
   if(c==='countAnswer'){say([count+(count===1?' sentence in this answer.':' sentences in this answer.')]);return;}
   let list;
   if(c==='numberAnswer')list=answerLines.map((text,i)=>'Sentence '+(i+1)+'. '+text);
   else{
    const query=c.slice(5).replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b/g,x=>String('zero one two three four five six seven eight nine ten'.split(' ').indexOf(x)));
    const range=/^read sentences ([1-9]\d{0,2}) through ([1-9]\d{0,2})$/.exec(query);
    const seek=/^read from sentence ([1-9]\d{0,2})$/.exec(query);
    const pair=/^compare sentences ([1-9]\d{0,2}) and ([1-9]\d{0,2})$/.exec(query);
    const tail=/^read last sentences ([1-9]\d{0,2})$/.exec(query);
    if(range&&+range[1]<=+range[2]&&+range[2]<=count)list=answerLines.slice(+range[1]-1,+range[2]);
    if(seek&&+seek[1]<=count)list=answerLines.slice(+seek[1]-1);
    if(pair&&pair[1]!==pair[2]&&+pair[1]<=count&&+pair[2]<=count)
     list=pair.slice(1).map(n=>'Sentence '+n+'. '+answerLines[n-1]);
    if(tail&&+tail[1]<=count)list=answerLines.slice(-Number(tail[1]));
    if(!list){say(['Check the sentence numbers. This answer has '+count+'.']);return;}
   }
   const b=chunk(list);last=b.now;left=b.rest;said=b.now.join(' ').slice(-900);say(b.now);return;
  }
  if(c==='remaining'){
   say([left.length?left.length+(left.length===1?' sentence left.':' sentences left.'):'No more sentences queued.']);return;
  }
  if(c==='restart'||c==='lastSentence'||c?.startsWith('sentence:')){
   if(!answerLines.length){say(['There is no spoken answer to review yet.']);return;}
   if(c==='restart'){
    const b=chunk(answerLines);last=b.now;left=b.rest;said=b.now.join(' ');say(b.now);return;
   }
   const i=c==='lastSentence'?answerLines.length-1:Number(c.slice(9))-1;
   if(!answerLines[i]){say(['That sentence is outside this answer.']);return;}
   said=answerLines[i];say([said]);return;
  }
  if(c==='resumeMissed'){
   if(!missedAudio.length){caption('No missed audio in this answer.');rest();return;}
   const retry=missedAudio;missedAudio=[];said=retry.join(' ').slice(-900);say(retry);return;
  }
  if(c==='slowRepeat'){
   if(!last.length){say(['What would you like me to go over?']);return;}
   H.voice()?.pace?.(-1);
   say(last);return;
  }
  if(c==='again'){if(last.length)say(last);else rest();return;}
  if(c==='slow'||c==='fast'){say([H.voice()?.pace?.(c==='fast'?1:-1)?(c==='fast'?'Okay, a little faster.':'Okay, a little slower.'):'That is as '+(c==='fast'?'fast':'slow')+' as I go.']);return;}
  if(c==='more'&&left.length){const b=chunk(left);last=b.now;left=b.rest;said=b.now.join(' ');say(b.now);return;}
  said='';asked=text;set('thinking');
  fill=setTimeout(()=>{if(mine===turn&&state==='thinking'){line.textContent=WAIT[turn%WAIT.length];}},2600);
  const released=await free(mine);
  if(!on()||mine!==turn||!H.alive())return;
  if(!released||H.busy()){
   clearTimeout(fill);asked='';thought=false;
   const warning='I could not start that request. Check the current task first.';
   if(ear?.speaking()||state==='writing'){paused=[warning];return;}
   said=warning;say([warning]);return;
  }
  if(navigation&&!navigation()){clearTimeout(fill);asked='';say(['Route changed. No navigation requested.']);return;}
  const origin=submitting?.origin;
  const freshDraft=()=>!submitting||Date.now()>=submitting.at&&Date.now()-submitting.at<120000;
  const samePanel=()=>{
   if(!origin)return true;
   const live=currentChart(origin.legend!=null);
   if(origin.legend!=null&&(origin.goal!==studyGoal||live?.layout!==origin.legend||live.occupied!==live.studies.length))return false;
   return live?.base===origin.base&&live.panel===origin.panel;
  };
  if(origin){
   const previous=guard;
   guard=()=>samePanel()&&(!previous||previous());
  }
  if(submitting){
   if(submitting!==voiceSetup||!H.onChart?.()||!freshDraft()||(guard&&!guard())){
    clearTimeout(fill);asked='';say(['Draft unavailable. No preview submitted.']);return;
   }
   voiceSetup=null;
  }
  const call=callId;
  const goalBefore=studyGoal;
  const check=guard||submitting?phase=>call===callId&&on()&&H.alive()&&H.onChart?.()&&freshDraft()&&
   (phase==='running'?studyGoal===goalBefore&&samePanel():!guard||!!guard()):undefined;
  measuring=timing?{...timing,mine,preview:!!submitting}:null;
  try{await H.ask(text,check);}catch{
   if(measuring?.mine===mine)measuring=null;
   if(submitting&&mine===turn&&on()&&H.alive()&&H.onChart?.()&&!voiceSetup&&Date.now()-submitting.at<120000){
    voiceSetup=submitting;clearTimeout(fill);asked='';
    say(['Preview unconfirmed. Draft restored. Check the page before retrying.']);return;
   }
   if(mine===turn&&on()&&H.alive()&&state==='thinking'&&!playing&&!paused)reply('I could not confirm the result. Check the page before trying again.');
  }
  if(measuring?.mine===mine)measuring=null;
  if(mine!==turn)return;clearTimeout(fill);if(!paused)asked='';if(on()&&state==='thinking'&&!H.busy()&&!playing&&!queue.length)rest();
 }
 // a soft tick: "I have it", for when the eyes are on the chart
 function tick(){try{const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime;o.frequency.setValueAtTime(620,t);o.frequency.exponentialRampToValueAtTime(880,t+.07);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.035,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+.09);o.connect(g).connect(ctx.destination);o.start(t);o.stop(t+.1);}catch{}}
 function frame({data}){
  audioFrame++;
  if(!on()||muted)return;level+=(Math.min(1,data.rms*9)-level)*.35;if(state!=='speaking')box.style.setProperty('--lv',level.toFixed(2));
  const over=state==='speaking';
  // The queue can be active for seconds before any neural audio exists.
  const audible=over&&!H.voice()?.natural?.silentWait?.();
  if(state==='starting'||(audible&&oneWay)){before=[];return;}
  before.push(data.pcm);if(before.length>18)before.shift();
  const e=ear.push(data.rms,audible);
  if(discarding){
   before=[];
   if(e==='end'){const dropped=discarding==='user';discarding=false;ear.rest();if(dropped){rest();caption('Recording discarded.');return;}hearingNotice('That was too long. Please give me a shorter request.');}
   return;
  }
  if(e==='start'){
   phraseStart=audioFrame-ear.onset()+1;
   if(!pending&&!held)speechOrigin=speechPanel();
   waitGeneration++;clearTimeout(more);clearTimeout(idle);
   if(over){const keep=[saying,...queue].filter(Boolean);hush();paused=keep;thought=H.busy();}   // cut in: the pet stops at once, and keeps the rest in case it was only a cough
   else if(state==='thinking')thought=true;   // they add to the question while it is looked up
   frames=before.slice();length=frames.length*FRAME;cutIn=audible;set('hearing');return;
  }
  if(!ear.speaking()&&e!=='end')return;
  frames.push(data.pcm);length+=FRAME;
  if(length>=LONGEST&&e!=='end'){
   cancelHearing();discarding=true;frames=[];length=0;before=[];asked='';thought=false;paused=null;
   caption('Too long. Pause before trying again.');return;
  }
  if(e==='end')finishPhrase();
 }
 function shortStudyAnswer(){
  const d=pendingStudy||pendingGoal,age=d&&Date.now()-d.at;
  if(!d)return null;
  if(d===pendingGoal){
   if(d.frameChoices)return null;
   const [question]=d.questions;
   if(d.questions.length!==1||d.assignment||d.periodFit||d.studyHelp||d.converting||
      (!question.choice&&question.options.length!==1))return null;
  }else if((d.slots.length!==1&&!d.link)||d.defining||d.comparison||d.goalChoice||d.inspection||d.periodFit)return null;
  if(pending||held||missed||paused||cutIn||H.busy()||!H.alive()||!H.onChart?.()||
     age<0||age>=30000||ear.voiced()<160||ear.floor()>=.003)return null;
  const stop=frames.length-ear.tail();
  if(stop<8)return null;
  let previous=0,changes=0;
  for(const frame of frames.slice(stop-8,stop)){
   let energy=0;
   for(const x of frame)energy+=x*x;
   const level=Math.sqrt(energy/frame.length);
   if(!(level>164))return null;
   if(previous&&Math.abs(level-previous)>.1*Math.max(level,previous))changes++;
   previous=level;
  }
  return changes>=3?d:null;
 }
 function finishPhrase(){
   const shortAnswer=ear.voiced()<200&&shortStudyAnswer();
   const pause=ear.tail()*FRAME,gaps=ear.gaps(),f=speechFrames(frames,ear.tail()),ms=ear.voiced(),soft=ear.soft();frames=[];length=0;ear.rest();
   if(ms<200&&!shortAnswer){if(pending)set('writing');else if(missed)retryHearing();else if(held)decide(cutIn);else carry();return;}
   if(pending>=4){
    cancelHearing();asked='';thought=false;paused=null;before=[];
    hearingNotice('Too many phrases are waiting. Please repeat the request.');return;
   }
   tick();heard(wav(f,soft&&!cutIn),cutIn,pause,gaps,shortAnswer);
 }
 // ---- a more natural voice: the free pack, fetched once when asked for and used by itself from then on ----
 async function natural(asks,loadPack=false){
  clearInterval(loading);
  const mine=++packGeneration,session=callId,v=H.voice()?.natural;
  const valid=()=>mine===packGeneration&&session===callId&&on()&&H.alive();
  const stored=selectedPack||store(packKey),saved=Object.values(packStyles).includes(stored)?stored:null;
  const localStyle=localOnly&&!localEnglish(root)&&savedTalk?.pack;
  const restoreStyle=id=>{
   if(!localOnly||loadPack)return usePack(id);
   if(!localStyle||localEnglish(root))return false;
   const chosen=usePack(localStyle);
   localOnly=true;
   return chosen;
  };
  packButton.hidden=!v;
  const showPack=()=>{
   const s=v.state();
   packButton.textContent=s.busy?s.text+' · Cancel':s.ready?
    (packActive()?'Neural · '+selectedPack.split('_')[1]+' · change voice':'Use neural voice'):'Load neural voices · 120 MB';
   return s;
  };
  if(v){
   let s=showPack();
   if(!s.ready&&!s.busy&&!loadPack&&!saved)selectedPack=null;
   if(loadPack&&s.ready){
    const ids=Object.values(packStyles);
    const id=packActive()?ids[(ids.indexOf(selectedPack)+1)%ids.length]:saved||s.selected||ids[0];
    hush();paused=null;
    if(usePack(id)){natural();rest();say(['Hey, how does this sound?']);}else rest();
    return;
   }
   if(loadPack){
    const cancel=s.busy;
    v.load();s=showPack();
    if(cancel){caption('Download stopped.');return;}
   }else if(!s.ready&&!s.busy&&(localStyle||!localOnly&&(saved||store(VOICE)==='1'))){
    const cached=await v.saved().catch(()=>false);
    if(!valid())return;
    if(cached&&!v.state().busy&&!v.state().ready)v.restore?.();
    if(!cached&&localStyle)caption('Saved neural voice unavailable. Open the downloaded pack or choose another local voice.');
    s=showPack();
   }
   if(s.busy){
    loading=setInterval(()=>{
     if(!valid())return;
     const status=showPack();
     if(status.busy)return;
     clearInterval(loading);
     if(!status.ready){caption('Voice pack unavailable. Try loading it again.');return;}
     restoreStyle(saved||status.selected||'bm_george');
     natural();
     if(loadPack&&state==='listening')say(['Hey, how does this sound?']);
    },400);
   }else if(s.ready&&!asks&&(localStyle||saved)&&s.selected!==(localStyle||saved)){
    restoreStyle(localStyle||saved);showPack();
   }else if(s.ready&&!asks&&!localOnly&&!selectedPack&&saved){usePack(saved);showPack();}
  }
  // whose voice it is, in plain sight, and the way back to the device's own
  if(localOnly){
   if(!asks){nat.hidden=false;nat.textContent='Fast local voice · restore previous playback';note.textContent=NOTE;return;}
   hush();localOnly=false;fallback.reset();await natural();if(on())rest();return;
  }
  if(best&&!bestOff){
   if(asks){
    hush();const device=fine();
    if(!device){selectedPack=null;try{localStorage.removeItem(packKey);localStorage.removeItem(VOICE);}catch{}}
    try{localStorage.setItem(OWN,device?'1':'0');}catch{}
    if(fine())best.wake();
    if(v)showPack();
   }
   nat.hidden=false;nat.textContent=fine()?'Voice by ElevenLabs · use this device’s instead':'Use the ElevenLabs voice';note.textContent=NOTE+(fine()?' His spoken answers are turned into sound by ElevenLabs, which keeps them in its history.':'');if(asks&&on())say(['How is this?']);return;
  }
  note.textContent=NOTE;nat.hidden=true;
 }
 const store=k=>{try{return localStorage.getItem(k);}catch{return null;}};nat.onclick=()=>natural(true);
 // ---- the call ----
 async function start(quietly){
  if(on()||!H.alive())return;localOnly=!!savedTalk?.localOnly;brief=!!savedTalk?.brief;longPause=savedTalk?.longPause||false;fallback.select(savedTalk?.voice);topicAt=null;topicOffer=null;mentions=null;answerLines=[];muted=dozing=false;oneWay=false;own=0;part++;halves=null;pending=0;paused=null;asked='';thought=deaf=false;held='';said='';left=[];last=[];queue=[];ear=hearer(longPause,pauseHistory);note.hidden=false;caption('');set('starting');wear();
  // the voice has to be woken inside the tap itself, or a phone keeps it silent
  adaptStartup=!!savedTalk?.adaptStartup;
  const savedPack=savedTalk?.pack||store(packKey);
  selectedPack=null;
  if(localOnly&&savedTalk?.pack&&!localEnglish(root)&&H.voice()?.natural?.state?.().ready){
   usePack(savedPack);localOnly=true;
  }
  if(!localOnly&&Object.values(packStyles).includes(savedPack)&&H.voice()?.natural){
   selectedPack=savedPack;
   if(H.voice().natural.state().ready)usePack(savedPack);
  }
  bestOff=false;if(!quietly)H.voice()?.wake?.();if(fine())best.wake();
  const call=++callId;
  const starting=()=>call===callId&&state==='starting'&&H.alive();
  try{
   const audio=ctx=new (window.AudioContext||window.webkitAudioContext)();
   const ready=Promise.race([audio.resume(),new Promise(ok=>setTimeout(ok,600))]);
   const loaded=audio.audioWorklet.addModule('/assets/companion-ear.js');
   const opening=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true,channelCount:1}}).then(input=>{
    if(!starting()){input.getTracks().forEach(t=>t.stop());return;}
    stream=input;
   });
   await Promise.all([ready,loaded,opening]);
   if(call!==callId)return;
   if(!starting()){finish();return;}
   if(audio.state!=='running')throw Error('asleep');
   const track=stream.getAudioTracks()[0];
   if(!track||track.readyState==='ended')throw Error('disconnected');
   node=new AudioWorkletNode(audio,'pet-ear',{numberOfOutputs:1});node.port.onmessage=e=>{if(call===callId&&H.alive())frame(e);};const none=audio.createGain();none.gain.value=0;audio.createMediaStreamSource(stream).connect(node);node.connect(none).connect(audio.destination);
   track.addEventListener('ended',()=>{if(call===callId&&on())finish('The microphone was disconnected.');});
  }catch(e){
   if(call!==callId)return;
   close();if(quietly){set('waiting');caption('Tap to carry on where we were.');return;}
   set('off');H.status(e?.name==='NotAllowedError'?'The microphone is blocked. Allow it for this site in your browser, then press Talk again.':e?.name==='NotFoundError'?'I found no microphone on this device.':'The microphone could not be opened. Close other apps that use it and try again.');return;
  }
  navigator.wakeLock?.request?.('screen').then(l=>{if(call===callId&&on())lock=l;else l.release();}).catch(()=>{});
  H.session?.lead();natural();if(quietly||skipHello){if(!quietly)skipHello=false;rest();return;}
  const h=HELLO[helloAt%HELLO.length],first=helloAt++?'':H.greet?.()||'',list=first?spoken(first).concat('What’s on your mind?'):[h];said=list.join(' ');last=list;say(list);
 }
 function close(){chartPriorities=[];setupTimings.length=previewTimings.length=0;studySounds.clear();H.voice()?.natural?.clearAudio?.();adaptStartup=false;timings.length=pauseHistory.length=playbackTimes.length=0;measuring=awaitingStart=null;pairTimes=[];learnPairs=false;extensionVotes=[];reviewIssues=[];reviewLessons=[];reviewClock=null;reviewMenu=null;marketReview=null;intervalTrip=null;refreshRoute=null;samples.clear();repairVotes=[];pausedPlan=null;clarification=null;suspended=[];quickBackup=null;missedAudio=[];voiceSetup=null;freeing++;deaf=false;probe.reset();callId++;before=[];frames=[];length=0;fallback.reset();cancelHearing();stream?.getTracks().forEach(t=>t.stop());stream=null;if(node){node.port.onmessage=null;node.disconnect();node=null;}ctx?.close().catch(()=>{});ctx=null;lock?.release?.().catch(()=>{});lock=null;}
 function finish(why,words){
  chartPriorities=[];
  studySounds.clear();
  if(state==='off')return;hush();topicAt=null;topicOffer=null;mentions=null;answerLines=[];last=[];left=[];part++;clearTimeout(more);clearInterval(loading);paused=null;close();clearTimeout(idle);muted=false;held='';frames=[];set('off');body?.stop();body=null;caption('');try{sessionStorage.removeItem(KEY);}catch{}
  if(words)out(words[0],()=>{});H.status(why||'Ready');if(!H.panel.hidden)(talk.hidden?H.form:talk).focus?.({preventScroll:true});
 }
 function wear(){   // the same body as the pet's, larger; its drawn body stays where this one cannot be drawn
  if(body||H.root.dataset.petSkin===undefined||!window.AureumMolecule)return;
  try{body=window.AureumMolecule(face,{ink:H.root.dataset.petSkin==='ink',size:132,zoom:1.24,tint:H.tint?.(),read:()=>({mood:state==='thinking'||state==='writing'?'thinking':state==='hearing'?'curious':state==='muted'||state==='waiting'?'sleeping':'idle',quiet:H.root.dataset.petMotion==='quiet'}),lost:()=>{body=null;face.dataset.drawn='';}});if(body)face.dataset.drawn='yes';}catch{body=null;}
 }
 talk.onclick=first.onclick=()=>{if(on())finish();else start();};again.onclick=()=>start();end.onclick=()=>finish();
 mute.onclick=()=>{dozing=false;hears(muted);if(muted&&deaf){freeing++;deaf=false;hush();asked='';thought=false;rest();return;}if(['listening','hearing','writing','muted'].includes(state)){if(paused)carry();else rest();}else set(state);};
 face.onclick=async()=>{if(!['speaking','thinking'].includes(state))return;hush();asked='';paused=null;interruptWork();if(on())rest();};
 // Esc stops him, as a tap on his face does; the page's own Esc is left alone the rest of the time
 const esc=e=>{if(e.key==='Escape'&&['speaking','thinking'].includes(state)){e.preventDefault();e.stopImmediatePropagation();face.onclick();}};addEventListener('keydown',esc,true);
 chatOpen.onclick=()=>H.toggle(true);
 // a command may open another page: the talk goes on there when the browser lets it, else one tap brings it back
 const away=()=>{if(on())try{sessionStorage.setItem(KEY,String(Date.now()));}catch{}hush();close();};addEventListener('pagehide',away);
 async function resume(){
  let at=0;try{at=+sessionStorage.getItem(KEY)||0;sessionStorage.removeItem(KEY);}catch{}
  if(!at||Date.now()-at>30000||!H.alive())return;
  let ok=false;try{ok=(await navigator.permissions.query({name:'microphone'})).state==='granted';}catch{}
  if(state!=='off')return;if(ok)start(true);else{set('waiting');caption('Tap to carry on where we were.');}
 }
 return {
  // shown only where it can work: speech is switched on for this account and the browser has a microphone
  offer(can){const ok=!!(can&&can.hear&&navigator.mediaDevices?.getUserMedia&&window.AudioWorkletNode);talk.hidden=first.hidden=!ok;H.form.toggleAttribute('data-talk',ok);H.panel.toggleAttribute('data-talk',ok);if(ok&&can.say&&!best)best=studio(H.root.dataset.companion||'pet',WAIT.concat('Talk soon.','How is this?'),()=>H.alive());},
  on,reply,resume,mine,tell(t){if(on()&&['listening','speaking'].includes(state))reply(t);},end:()=>finish(),dispose(){preferences=[];parked=null;studyGoal=null;coaching=null;savedTalk=null;skipHello=false;removeEventListener('pagehide',away);removeEventListener('keydown',esc,true);finish();best?.close();box.remove();}
 };
}
root.AureumCompanionLive={mount,...pure};
})(typeof window!=='undefined'?window:globalThis);
