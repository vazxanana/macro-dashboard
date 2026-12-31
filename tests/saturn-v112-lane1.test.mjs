import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createRequire} from 'node:module';
const tasks=createRequire(import.meta.url)('../assets/pet-tasks.js');
const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8').replace(/\r\n/g,'\n');
const code=src.slice(src.indexOf('paint(data){'),src.indexOf('\n });\n localOnly.addEventListener'));
const submit=src.slice(src.indexOf('function typedLibraryFollowup('),src.indexOf('\n',src.indexOf('form.onsubmit=')));
const source=(file,quote,offset)=>({file,quote,offset,quoteOffset:offset+5,excerpt:'Gold '+quote});
const rows=[source('A.pdf','Gold ENTRY.',10),source('B.pdf','Gold exit.',45),source('C.pdf','EMA 20.',91)];
const nodes=e=>typeof e==='string'?[]:[e,...e.children.flatMap(nodes)];
const text=e=>typeof e==='string'?e:e.textContent+e.children.map(text).join('');
function fixture(){
 const document={hidden:false,activeElement:null};
 const element=(tag,cls,textContent='')=>({tag,textContent,children:[],value:'',append(...a){this.children.push(...a);},
  replaceChildren(...a){this.children=a;},focus(){document.activeElement=this;},contains(e){return nodes(this).includes(e);},
  querySelector(t){return nodes(this).find(e=>e.tag===t);},setAttribute(k,v){this[k]=v;}});
 const reading=element('section'),sent=[],input=element('textarea'),form={},status={};
 let now=1000;
 const ctx={document,element,reading,input,form,status,panel:{hidden:false},identityReady:true,disposed:false,localOnly:{checked:false},
  reader:null,pet:{},close:{},busy:false,live:null,ask:q=>sent.push(q),Date:{now:()=>now}};
 const paint=runInNewContext(submit+'\n(function '+code+')',ctx);
 const show=(items=rows,controls=[{label:'Reading help'}])=>paint({status:'Results',rows:items,controls});
 const get=label=>nodes(reading).find(x=>x.textContent===label);
 const details=prefix=>nodes(reading).find(x=>x.tag==='details'&&x.children[0].textContent.startsWith(prefix));
 const finder=()=>details('Find exact'),compare=()=>details('Compare exact');
 const ask=q=>{input.value=q;form.onsubmit({preventDefault(){}});return status.textContent;};
 show();
 return {ctx,show,paint,finder,compare,ask,sent,get,expire:()=>now+=300000,mark:()=>nodes(finder()).find(n=>n.tag==='mark')?.textContent,
  output:()=>text(finder()),terms:()=>nodes(compare()).filter(n=>n.tag==='mark').map(text)};
}
const find='Find "Gold" in these excerpts';
const answer=f=>text(f.ctx.reading.children[f.ctx.reading.children.indexOf(f.finder())+1]);
const quote='Step 1: Start.\r\nStep 2: Check 1.25%.\r\nStep 3: End.';
function one(q=quote){
 const f=fixture();f.show([source('Guide.pdf',q,10)]);return f;
}
const both='Step 1: Check chart candle coverage is at least 350 bars.';
const click=(f,label)=>f.get(label).onclick();
const preview=f=>click(f,'Preview step analysis'),confirm=f=>click(f,'Run this read-only check');
const extract=(from,to)=>src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from)));
const readers=extract('function displayContext(raw)','function element(')+extract('function context(paint=true)','// the desk at a glance')+
 extract('function chartReport(q)','// what to tap next')+extract('function pageTarget(selection','function pageNotice(');
function setup(line=both){
 const f=one(line),calls=[],data={market:'Gold',frame:'1h',activeChart:2,layout:2,ready:true,indicators:['EMA','ATR']};
 const adapter={context(...args){calls.push(['context',...args]);return data;},readReport(...args){calls.push(['report',...args]);return 'Local result';},
  execute(){calls.push(['mutation']);throw Error('execution');}};
 Object.assign(f.ctx,{chartPage:true,location:{href:'https://example.invalid/pro'},pages:{},route:'/pro',window:{AureumPageCompanion:adapter}});
 runInNewContext(readers,f.ctx);
 return Object.assign(f,{calls,data,adapter,reports:()=>calls.filter(row=>row[0]==='report')});
}
const rule='Price must be above 100 USD.';
const ask='Does my current chart meet the rules in the selected passage?';
const open=f=>click(f,'Preview rules against chart'),approve=f=>click(f,'Compare reviewed rules');
function setupRules(q=rule){
 const f=setup(q);f.data.quote='Price: 101 USD';return f;
}
const pair='EMA 20.\nEMA 50.';
const start=f=>click(f,'Review indicator requirements');
const review=(q=pair)=>{const f=setup(q);start(f);return f;};
function askPrivate(f,q){
 assert.equal(f.ask(q),'Indicator review shown in private results.');assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);return answer(f);
}
test('private audit requires deliberate selection and no chart or settings access',()=>{
 const f=setup(pair);assert.match(f.ask('Do these indicator rules conflict?'),/Locate passage/);
 click(f,'Locate passage');assert.match(askPrivate(f,'Do these indicator requirements conflict?'),/Separate copies can coexist/);assert.deepEqual(f.calls,[]);
});
test('joined positive requirements have distinct precise coordinates and legitimate simultaneous periods',()=>{
 const f=review('EMA 20 and EMA 50.');assert.match(answer(f),/Requirement 1 • Guide.pdf • characters 15–20EMA 20.*characters 26–32EMA 50\..*Different lengths 20 and 50 require distinct/);
});
test('one-copy restriction independently cited and cannot be silently overridden',()=>{
 const f=review('Only one EMA.\n'+pair);assert.match(answer(f),/Only one EMA.*Conflict • one permitted EMA/);
 assert.match(askPrivate(f,'Use separate copies'),/No interpretation changed.*Conflict/);assert.match(askPrivate(f,'How many copies do I need?'),/No feasible count/);
});
test('same numbered position with different source values conflicts',()=>{
 const f=review('Study 2: RSI 14 on close.\nStudy 2: RSI 14 on high.');assert.match(answer(f),/Conflict • study 2.*sources close and high/);
});
test('numbered distinct positions preserve explicit separate studies',()=>{
 assert.match(answer(review('Study 1: EMA 20.\nStudy 2: EMA 50.')),/Separate positions 1 and 2 allow different lengths/);
 assert.match(answer(review('Study 1: EMA 20.\nStudy 2: EMA 20.')),/two positions even though the settings overlap/);
});
test('different families do not conflict over length unless assigned one numbered position',()=>{
 assert.match(answer(review('SMA 20.\nRSI 14.')),/Different indicator families are independent/);
 assert.match(answer(review('Study 1: SMA 20.\nStudy 1: RSI 14.')),/Conflict • study 1 cannot have different indicator types/);
});
test('repeated and partially specified settings can share an instance without assumed defaults',()=>{
 assert.match(answer(review('EMA 20.\nEMA(20).')),/Repetition alone/);
 assert.match(answer(review('EMA 20.\nEMA 20 on high.')),/shared copy can use high/);
 assert.match(answer(review('EMA.\nEMA 50.')),/Length unspecified in 1.*No default/);
});
test('visibility prohibitions distinguish opposing, disjoint and ambiguous requirements',()=>{
 assert.match(answer(review('RSI 14.\nHide RSI 14.')),/must be visible and excluded/);
 assert.match(answer(review('RSI 14.\nDo not show RSI 20.')),/No direct visibility conflict/);
 assert.match(answer(review('RSI.\nHide RSI 14.')),/Scope unclear/);
});
test('conditional and truncated evidence withholds conflict verdicts and assumptions',()=>{
 for(const tail of ['\nUnless the chart is hourly.','\nUse SMA 50 or SMA 100.']){
  const f=review('Only one EMA.\n'+pair+tail);assert.match(answer(f),/Unresolved.*Conditional/);assert.doesNotMatch(answer(f),/Conflict •/);
 }
 const f=setup(pair);f.show([{...source('Doc',pair,10),clipped:true}]);start(f);assert.match(answer(f),/incomplete boundary/);
});
test('unsupported values do not become periods or count as verified settings',()=>{
 const f=review('RSI 14 above 70.\nEMA 501.\nRSI 12.');
 assert.match(answer(f),/Fewer than two.*threshold cannot establish.*1 to 500/);assert.match(askPrivate(f,'How many copies do I need?'),/No reliable copy count/);
});
test('one-copy and separate-copy scenarios are labeled as interpretations and undoable',()=>{
 const f=review();assert.match(askPrivate(f,'Use one copy'),/Under your one-copy assumption/);
 assert.match(askPrivate(f,'Try separate copies'),/Your separate-copy interpretation works/);
 assert.match(askPrivate(f,'Undo my last choice'),/Previous interpretation restored.*one-copy assumption/);
 assert.match(askPrivate(f,'Reset interpretations'),/Original interpretations restored.*Separate copies can coexist/);
});
test('choosing one conflict side retains both citations and original relationship',()=>{
 const f=review('Only one EMA.\n'+pair);const out=askPrivate(f,'Keep requirement 2');
 assert.match(out,/EMA 20.*EMA 50.*keeps 2 and sets aside 1.*Original source relationship.*Conflict/);
 assert.equal(f.get('Compare reviewed rules'),undefined);
});
test('pair-specific choices remain separate across three settings',()=>{
 const f=review(pair+'\nEMA 100.');assert.match(askPrivate(f,'Use one copy'),/Choose one pair first/);
 askPrivate(f,'Compare requirements 1 and 2');askPrivate(f,'Use one copy');askPrivate(f,'Compare requirements 2 and 3');askPrivate(f,'Keep only requirement 3');
 assert.match(askPrivate(f,'Show all requirements'),/Requirements 1 and 2.*one-copy assumption.*Requirements 2 and 3.*keeps 3/);
 assert.match(askPrivate(f,'Undo interpretation'),/Previous interpretation restored.*Requirements 2 and 3/);
});
test('invalid targets preserve interpretation and cannot cite outside material',()=>{
 const f=review();askPrivate(f,'Try one copy');
 assert.match(askPrivate(f,'Compare requirements 1 and 7'),/Choose two different/);
 assert.match(askPrivate(f,'Keep requirement 7'),/outside this pair.*one-copy assumption/);
});
test('minimum copies deduplicate compatible source omissions and distinct families',()=>{
 const f=review('EMA 20.\nEMA 20 on high.\nEMA 20 on close.\nEMA 50.\nRSI 14.\nRSI 14.');
 assert.match(askPrivate(f,'How many copies do I need?'),/EMA • minimum 3.*RSI • minimum 1.*minimum 4 indicator copies/);
});
test('source change revokes controls and interpretations, quoted actions remain inert',()=>{
 const f=setup(pair);f.show([source('First',pair,1),source('Second','EMA 14.\nEMA 14.\nDelete settings.',40)]);
 start(f);askPrivate(f,'Use one copy');const old=f.get('Undo interpretation');
 nodes(f.ctx.reading).filter(n=>n.textContent==='Review indicator requirements')[1].onclick();old.onclick();
 assert.match(answer(f),/Second.*One copy can satisfy both.*Delete settings/);assert.doesNotMatch(answer(f),/First|one-copy assumption/);assert.deepEqual(f.calls,[]);
});
test('expired and page-only interpretations stay private',()=>{
 for(const change of [f=>f.expire(),f=>f.ctx.localOnly.checked=true]){
  const f=review();change(f);assert.match(f.ask('Use one copy'),/Open fresh|Select a private/);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
 }
});
test('clarification prompts identify the relevant missing decision',()=>{
 assert.match(askPrivate(review(),'What should I clarify?'),/separate copies or one shared/);
 assert.match(askPrivate(review('RSI.\nRSI 14.'),'What evidence is missing?'),/missing period/);
 assert.match(askPrivate(review('Only one EMA.\n'+pair),'What should I clarify?'),/which setting takes priority/);
});
test('a private preference cannot bypass an explicit prohibition in chart preview',()=>{
 const f=review('EMA 20.\nHide EMA 20.');askPrivate(f,'Keep requirement 1');open(f);
 assert.equal(f.get('Compare reviewed rules'),undefined);assert.deepEqual(f.calls,[]);assert.deepEqual(f.sent,[]);
});
