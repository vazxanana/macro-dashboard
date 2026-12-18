'use strict';
// Typed, data-only capabilities shared by local commands and the AI planner.
const ST=require('../assets/cp-strategy');
const runReport=require('../assets/astraea-run-report');
const MARKETS=['xau','xag','nas100','spx500','us30','de40','uk100','wtico','eurusd','gbpusd','usdjpy','audusd','usdcad','usdchf','nzdusd','eurjpy','gbpjpy'];
const FRAMES=['1m','5m','15m','1h','4h','1d'];
const TOOLS=['ideaPanel','aiCodePanel','openPython','pineLab','pythonIndicator','indicatorEditor','pineHistory','research','optbox','pfbox','advanced','quotePanel','brokerLab'];
const VIEWS=['setup','chart','results','trades','tools','saved'];
const RULES=Object.keys(ST.RULES).filter(k=>k!=='signals');
const NUM={stopK:[.3,10],targetR:[.3,20],maxBars:[1,1000],costPct:[0,100],slipPct:[0,100],spreadPts:[0,1e6],leverage:[1,1000],entryK:[.05,5],entryWait:[1,100],trailK:[0,10],beR:[0,10],partialR:[0,20],partialPct:[0,90],swapLong:[-100,100],swapShort:[-100,100],stopOutPct:[0,100],oos:[10,60],riskPct:[.1,5],startBal:[100,1e9]};
const INT=new Set(['maxBars','entryWait']);
function exact(a,keys){if(Object.keys(a).some(k=>!keys.includes(k)))throw Error('Unexpected action field');}
function pick(v,allowed){if(!allowed.includes(v))throw Error('Unsupported workspace option');return v;}
function number(v,min,max,int=false){if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||(int&&!Number.isInteger(v)))throw Error('Invalid numeric setting');return v;}
function action(a){
 if(a.type==='configure'){
  exact(a,['type','settings']);const s=a.settings;if(!s||typeof s!=='object'||Array.isArray(s))throw Error('Invalid configuration');const out={};
  for(const [k,v] of Object.entries(s)){
   if(k==='market')out[k]=pick(v,MARKETS);
   else if(k==='frame')out[k]=pick(v,FRAMES);
   else if(k==='candles')out[k]=pick(v,['1000','2000','5000','10000','20000','since2020']);
   else if(k==='rule')out[k]=pick(v,RULES);
   else if(k==='side')out[k]=pick(v,['both','long','short']);
   else if(k==='entryType')out[k]=pick(v,['market','limit','stop']);
   else if(k==='targetMode')out[k]=pick(v,['fixed-r','m15-extreme']);
   else if(k==='trend')out[k]=pick(v,['0','900','3600','14400']);
   else if(k==='p'){
    if(!RULES.includes(s.rule)||!v||typeof v!=='object'||Array.isArray(v))throw Error('Parameters require an explicit supported rule');
    out.p={};for(const [name,val] of Object.entries(v)){const d=ST.RULES[s.rule].p.find(x=>x[0]===name);if(!d)throw Error('Unknown rule parameter');out.p[name]=number(val,d[3],d[4],name!=='k');}
   }else if(Object.hasOwn(NUM,k))out[k]=number(v,...NUM[k],INT.has(k));else throw Error('Unsupported setup setting');
  }
  if(!Object.keys(out).length)throw Error('Empty configuration');
  if(out.rule==='sequence'&&out.frame&&out.frame!=='1m')throw Error('Sequence requires 1m');
  if(out.p&&Number.isFinite(out.p.fast)&&Number.isFinite(out.p.slow)&&out.p.fast>=out.p.slow)throw Error('Fast average must be shorter than slow');
  if(out.targetMode==='m15-extreme'&&out.rule&&out.rule!=='sequence')throw Error('M15 target requires sequence');
  return {type:'configure',settings:out};
 }
 if(a.type==='navigate'){exact(a,['type','view']);return {type:a.type,view:pick(a.view,VIEWS)};}
 if(a.type==='openTool'){exact(a,['type','tool']);return {type:a.type,tool:pick(a.tool,TOOLS)};}
 if(a.type==='layout'){exact(a,['type','count']);return {type:a.type,count:number(a.count,1,4,true)};}
 if(a.type==='generateCode'){exact(a,['type','language','kind','prompt']);if(typeof a.prompt!=='string'||!a.prompt.trim()||a.prompt.length>4000)throw Error('Invalid code request');return {type:a.type,language:pick(a.language,['pine','python']),kind:pick(a.kind,['strategy','indicator']),prompt:a.prompt.trim()};}
 if(a.type==='astraeaRunReport'){exact(a,['type','topic']);return {type:a.type,topic:pick(a.topic,['latest','compare'])};}
 if(a.type==='runChartBacktest'){exact(a,['type']);return {type:a.type};}
 if(a.type==='chartResearchReport'){exact(a,['type','topic']);return {type:a.type,topic:pick(a.topic,['candles','backtest'])};}
 if(a.type==='researchSuite'){exact(a,['type']);return {type:a.type};}
 if(a.type==='diagnose'){exact(a,['type','editor','suggest']);return {type:a.type,editor:pick(a.editor,['pineSource','pycode','pyIndSource']),suggest:a.suggest===true};}
 if(a.type==='replay'){exact(a,['type','trade']);return {type:a.type,trade:number(a.trade,1,100000,true)};}
 return null;
}
function localSingle(prompt){
 const report=runReport.command(prompt);if(report)return [report];
 const p=prompt.trim().toLowerCase().replace(/[.!?]+$/,'');let m;
 if(/^(?:please )?run (?:the |my )?(?:current |selected )?chart backtest$/.test(p))return [{type:'runChartBacktest'}];
 if(/^(?:please )?(?:show|summari[sz]e|review) (?:me )?(?:the )?(?:last|latest) chart backtest$/.test(p))return [{type:'chartResearchReport',topic:'backtest'}];
 if(/^(?:please )?(?:show|summari[sz]e|inspect) (?:me )?(?:the )?chart (?:candles|data coverage)$/.test(p))return [{type:'chartResearchReport',topic:'candles'}];
 if(/^(?:run |start |perform )?(?:full research|research suite|strategy research|autonomous research)$/.test(p))return [{type:'researchSuite'}];
 const aliases={gold:'xau',xauusd:'xau',silver:'xag',xagusd:'xag',nasdaq:'nas100','nasdaq 100':'nas100',nq:'nas100','s&p 500':'spx500',sp500:'spx500','eur/usd':'eurusd','gbp/usd':'gbpusd','usd/jpy':'usdjpy'};
 if((m=/^(?:switch|change|set) (?:the )?(?:market|symbol) to (.+)$/.exec(p))){const v=aliases[m[1]]||m[1];if(MARKETS.includes(v))return [{type:'configure',settings:{market:v}}];}
 if((m=/^(?:switch|change|set) (?:the )?timeframe to (1m|5m|15m|1h|4h|1d)$/.exec(p)))return [{type:'configure',settings:{frame:m[1]}}];
 if((m=/^(?:set|change) (?:the )?risk(?: per trade)? to (\d+(?:\.\d+)?)\s*%$/.exec(p)))return [action({type:'configure',settings:{riskPct:Number(m[1])}})];
 if((m=/^(?:set|change) (?:the )?(?:target|rr|risk.reward) to 1\s*:\s*(\d+(?:\.\d+)?)$/.exec(p)))return [action({type:'configure',settings:{targetR:Number(m[1])}})];
 if((m=/^(?:show|open|use|switch to) ([1-4]) charts?$/.exec(p)))return [{type:'layout',count:Number(m[1])}];
 const nav={setup:'setup',chart:'chart',results:'results',trades:'trades',research:'tools',library:'saved'};
 if((m=/^(?:show|open|go to) (?:the )?(setup|chart|results|trades|research|library)$/.exec(p)))return [{type:'navigate',view:nav[m[1]]}];
 const tools={'pine editor':'pineLab','python editor':'openPython','python indicator editor':'pythonIndicator','optimiser':'optbox','optimizer':'optbox','code assistant':'aiCodePanel','strategy generator':'ideaPanel','strategy discovery':'research','multi-market tester':'pfbox','advanced settings':'advanced'};
 if((m=/^(?:show|open|go to) (?:the )?(.+)$/.exec(p))&&Object.hasOwn(tools,m[1]))return [{type:'openTool',tool:tools[m[1]]}];
 if((m=/^(?:show|replay|inspect) trade (\d+)$/.exec(p)))return [action({type:'replay',trade:Number(m[1])})];
 // Source drafting is inert and never replaces an editor or executes automatically.
 if(/^(?:make|create|generate|write|build)\b/.test(p)&&/\b(?:pine|python|pinescript)\b/.test(p)&&/\b(?:indicator|strategy|script|code)\b/.test(p))return [action({type:'generateCode',language:/\bpython\b/.test(p)?'python':'pine',kind:/\bindicator\b/.test(p)?'indicator':'strategy',prompt:prompt.trim()})];
 return null;
}
function local(prompt){
 const direct=localSingle(prompt);if(direct)return direct;
 const p=String(prompt||'').trim().split(/\s*;\s*|\s+and then\s+/i);if(p.length<2||p.length>8)return null;
 const out=[];for(const part of p){const simple=localSingle(part)||(/^run (?:the )?(?:backtest|test)$/i.test(part.trim())?[{type:'backtest'}]:/^analyse results$|^analyze results$/i.test(part.trim())?[{type:'analyseResults'}]:null);if(!simple||simple.some(a=>a.type==='generateCode'))return null;out.push(...simple);}return out;
}
const manifest='Additional typed actions: {"type":"configure","settings":{market: one of '+MARKETS.join(', ')+', frame: '+FRAMES.join(', ')+', rule: '+RULES.join(', ')+', p: rule-specific numeric parameters (requires explicit rule), side:"both"|"long"|"short", candles:"1000"|"2000"|"5000"|"10000"|"20000"|"since2020", entryType:"market"|"limit"|"stop", riskPct:0.1–5, targetR:0.3–20, stopK:0.3–10, maxBars:1–1000, startBal:100–1e9, costs and execution fields '+Object.keys(NUM).join(', ')+'}}. Include only requested changes. Rule parameter definitions: '+JSON.stringify(Object.fromEntries(RULES.map(k=>[k,ST.RULES[k].p])))+'. Sequence requires 1m. Use configure then backtest for native strategies; never replace user strategy with a similar rule silently. {"type":"navigate","view":'+JSON.stringify(VIEWS)+'}; {"type":"openTool","tool":'+JSON.stringify(TOOLS)+'}; {"type":"layout","count":1–4}; {"type":"replay","trade":positive 1-based trade number}; {"type":"generateCode","language":"pine"|"python","kind":"indicator"|"strategy","prompt":"full user requirements"} creates a review-only code proposal, not an applied or executed script. {"type":"diagnose","editor":"pineSource"|"pycode"|"pyIndSource","suggest":boolean} opens diagnostics; sharing source requires consent. Never claim generated code has run. Use {"type":"researchSuite"} for native discovery plus walk-forward validation of the current rule, without applying a candidate or exposing final holdout. On Charts Pro only, {"type":"chartResearchReport","topic":"candles"|"backtest"} reports loaded chart candles or the last completed historical simulation for the active chart. Do not use it to start a backtest or claim unseen data. Only when specifically asked to run the selected Charts Pro built-in strategy on historical candles, use {"type":"runChartBacktest"}; do not alter the setup as part of this action. On Astraea only, {"type":"astraeaRunReport","topic":"latest"|"compare"} reads completed runs in this tab and checks whether a comparison is like-for-like; it does not execute a test. Actions execute in order. No arbitrary browser/DOM/network access, no live trade or account changes.';
module.exports={action,local,manifest,MARKETS,FRAMES,RULES,NUM};
