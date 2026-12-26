import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const T=createRequire(import.meta.url)('../assets/pet-tasks.js');
async function search(q,...passages){
 let view;
 const r=T.sourceReader({clock:Date.now,storage:()=>({getItem:()=>null}),allowed:()=>true,paint:v=>view=v,
 lookup:async()=>({references:passages.map((excerpt,i)=>({excerpt,offset:30,file:'Example'+i}))})});
 assert.ok(r.handle('search my notes for '+q));await new Promise(resolve=>setImmediate(resolve));return view.rows;
}
test('explicit percentage is not matched by a different decimal value',async()=>{
 const rows=await search('risk 1.5%','Risk 1.25% or 5%.','Risk 1.5% example.','Risk 1.5 points.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('time references require actual matching time, not scattered digits',async()=>{
 const rows=await search('session 09:30','Session 09:45 to 10:30.','Session 09:30.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('negative questions cannot surface affirmative-only instructions',async()=>{
 const rows=await search('when not to enter','Enter when ready.','Do not enter before confirmation.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('prefer close subject words when coverage is otherwise equal',async()=>{
 const rows=await search('range opening','Opening the old workbook to find a range.','Opening range.');
 assert.equal(rows[0].file,'Example1');
});
test('passage location includes leading whitespace and preceding sentences',async()=>{
 const text='Notes.\n  Gold trend example.';
 const [row]=await search('gold trend',text);
 assert.equal(row.quoteOffset,31+text.indexOf('Gold'));assert.equal(row.offset,31);
});
test('negation without the subject is not support',async()=>{
 assert.equal((await search('not enter','Do not use blue.')).length,0);
});
test('signed values stay distinct',async()=>{
 assert.equal((await search('change 2%','Change -2%.')).length,0);
});
function vocabulary(){
 const calls=[],data=new Map();let view,time=100;
 const open=()=>T.sourceReader({clock:()=>time,storage:()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}),allowed:()=>true,paint:v=>view=v,
 lookup:async({prompt})=>{calls.push(prompt);return {references:[{file:'Practice',excerpt:prompt+'.',offset:0}]};}});
 const reader=open();
 const ask=async q=>{assert.ok(reader.handle(q),q);await new Promise(resolve=>setImmediate(resolve));return view.status;};
 return {ask,calls,open,view:()=>view,expire:()=>time+=300000};
}
test('opted-in vocabulary transfers to larger questions with token boundaries',async()=>{
 const {ask,calls}=vocabulary();await ask('in my notes, OR means opening range');await ask('expand library term OR');
 const status=await ask('search my notes for OR, order flow');
 assert.deepEqual(calls,['opening range, order flow']);assert.match(status,/or, order flow → opening range/);
 await ask('restrict library term OR');await ask('search my notes for OR plan');assert.equal(calls.at(-1),'or plan');
});
test('longest phrase wins and saved replacements cannot cascade',async()=>{
 const {ask,calls}=vocabulary();
 for(const [a,b] of [['ny','new york'],['ny open','session start'],['session','other']]){
  await ask('in my notes, '+a+' means '+b);await ask('expand library term '+a);
 }
 await ask('search my notes for NY open and NY');assert.equal(calls[0],'session start and new york');
});
test('literal search skips vocabulary without erasing it',async()=>{
 const {ask,calls}=vocabulary();await ask('in my notes, OR means opening range');
 await ask('search my notes literally for OR');await ask('search my notes again');await ask('search my notes for OR');
 assert.deepEqual(calls,['or','or','opening range']);
});
test('preview does not contact the server and removal cannot restore implicit consent',async()=>{
 const {ask,calls}=vocabulary();await ask('in my notes, NY means new york');await ask('expand library term ny');
 assert.match(await ask('preview library search for ny levels'),/new york levels/);
 await ask('forget library term ny');await ask('in my notes, NY means new york');
 assert.match(await ask('preview library search for ny levels'),/“ny levels”/);assert.equal(calls.length,0);
});
test('correct a single phrase in the last query without teaching a permanent mapping',async()=>{
 const {ask,calls,expire}=vocabulary();await ask('search my notes for London setup');
 await ask('in that library search replace London with Tokyo');assert.equal(calls[1],'tokyo setup');
 await ask('in that library search replace london with NY');assert.equal(calls.length,2);
 expire();await ask('in that library search replace tokyo with NY');assert.equal(calls.length,2);
});
test('oversized expansions never silently drop the end of a question',async()=>{
 const {ask,calls}=vocabulary();await ask('in my notes, abc means '+'x'.repeat(85));await ask('expand library term abc');
 assert.match(await ask('search my notes for abc abc abc'),/shorten/);assert.equal(calls.length,0);
});
test('narrowing expands new terms but never expands earlier results twice',async()=>{
 const {ask,calls}=vocabulary();await ask('in my notes, ny means new york');await ask('in my notes, new york means unexpected');
 await ask('in my notes, or means opening range');await ask('search my notes for ny');await ask('narrow my notes to or');
 assert.equal(calls[1],'new york opening range');
});
test('quoted text constrains results to the exact word sequence',async()=>{
 const r=await search('“opening range”','Opening a wide range.','Opening range notes.');
 assert.deepEqual(r.map(a=>a.file),['Example1']);
});
test('negative contractions reject the opposite instruction',async()=>{
 const rows=await search('when shouldn’t I enter','Enter on confirmation.','You shouldn’t enter early.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('a repeated keyword near the end is scored by its closest occurrence',async()=>{
 const rows=await search('opening range','Range for the opening.','Range details are listed in the appendix. Range details for the afternoon include range opening.');
 assert.equal(rows[0].file,'Example1');
});
test('partial matches disclose exactly which search terms are absent',async()=>{
 const rows=await search('gold range','Gold examples.');
 assert.deepEqual(rows[0].missing,['range']);
});
test('duplicate citations retain attribution and expose a distinct alternative',async()=>{
 const rows=await search('gold trend','Gold trend.','Gold trend. Trend in gold.');
 assert.deepEqual(rows[0].also,['Example1']);assert.equal(rows[1].quote,'Trend in gold.');
});
test('distinct file names get coverage before redundant hits from one file',async()=>{
 let view;
 const reader=T.sourceReader({clock:Date.now,allowed:()=>true,storage:()=>null,paint:v=>view=v,lookup:async()=>({references:[
  ...[1,2,3].map(i=>({file:'A',offset:i*20,excerpt:'Gold trend '+i+'.'})),
  {file:'B',offset:0,excerpt:'Trend in gold.'},{file:'C',offset:0,excerpt:'Gold only.'}]})});
 reader.handle('search my notes for gold trend');await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(view.rows.map(r=>r.file),['A','B','A']);
});
function conversation(){
 const storage=()=>{const data=new Map();return {getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};};
 const disk=storage(),tab=storage(),calls=[];let now=1e9,chart='silver',view;
 const brain=T.brain('owner',()=>disk,()=>tab,()=>now);
 brain.respond('remember gold 15m');brain.remember({intent:'trend',market:'xag'});
 brain.remember({intent:'cot',market:'eurusd',balance:9000,private:'not for search'});
 const reader=T.sourceReader({clock:()=>now,storage:()=>disk,allowed:()=>true,resolve:q=>brain.referenceSubject(q,chart),paint:r=>view=r,
 lookup:async req=>{calls.push(req.prompt);return {references:[{file:'Synthetic',excerpt:req.prompt+' example.',offset:0}]};}});
 return {reader,brain,calls,advance:n=>now+=n,chart:s=>chart=s,ask:async q=>{assert.ok(reader.handle(q));await new Promise(resolve=>setImmediate(resolve));return view;}};
}
test('private follow-up resolves the last supported subject without forwarding other data',async()=>{
 const f=conversation();await f.ask('what do my notes say about that?');assert.deepEqual(f.calls,['eur/usd positioning']);
 f.advance(1800000);assert.match((await f.ask('check my notes for it')).status,/identify/);assert.equal(f.calls.length,1);
});
test('chart references read the visible symbol at request time and refuse a missing chart',async()=>{
 const f=conversation();await f.ask('search my notes for this chart');f.chart(null);await f.ask('search my notes for this chart');
 assert.deepEqual(f.calls,['silver']);
});
test('specific analysis on saved preference stays separate from visible and discussed symbols',async()=>{
 const f=conversation();await f.ask('check my notes for levels on my usual market');await f.ask('check my notes for price on that market');
 assert.deepEqual(f.calls,['gold levels','eur/usd price']);
});
test('historical reference cannot replay an invalid or erased topic',async()=>{
 const f=conversation();await f.ask('check my notes for market topic 2');f.brain.remember(null);await f.ask('check my notes for market topic 2');
 assert.deepEqual(f.calls,['silver trend']);
});
test('missing subject clarification accepts only a bounded market reply',async()=>{
 const f=conversation();await f.ask('search my notes');await f.ask('gold');await f.ask('check my library');
 assert.equal(f.reader.handle('buy gold now'),false);await f.ask('check my notes');f.advance(120000);assert.equal(f.reader.handle('silver'),false);
 assert.deepEqual(f.calls,['gold']);
});
test('automatic match supports narrowing from the original safe topic only',async()=>{
 const f=conversation();await f.ask('enable related reading');f.reader.related('xau','trend');await new Promise(resolve=>setImmediate(resolve));
 await f.ask('narrow my notes to London');assert.deepEqual(f.calls,['gold trend','gold trend london']);
});
test('quoted phrase cannot end inside another word',async()=>{
 const rows=await search('"gold trend"','Gold trending with trend confirmation.','Gold trend.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('number alone cannot support an unrelated named metric',async()=>{
 const rows=await search('risk 2%','Growth 2%.','Risk 2%.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('direction and inclusivity of a numeric bound must match',async()=>{
 const rows=await search('risk <=2%','Risk >2%.','Risk below 2%.','Risk at most 2%.');
 assert.deepEqual(rows.map(r=>r.file),['Example2']);
});
test('a separate contrasting clause cannot supply the negative cue',async()=>{
 const rows=await search('not enter','Enter now but do not exit.','Do not exit; enter now.','Do not enter.');
 assert.deepEqual(rows.map(r=>r.file),['Example2']);
});
test('manual correction searches literally without silently teaching a term',async()=>{
 const {ask,calls}=vocabulary();
 await ask('in my notes, OR means old rule');await ask('search my notes for start');
 await ask('no, I meant OR');await ask('search my notes for start');
 assert.deepEqual(calls,['start','or','start']);
});
test('save a chain of corrections against the original phrase only',async()=>{
 const {ask,calls}=vocabulary();await ask('search my notes for start');
 await ask('I meant session');await ask('I meant opening range');
 await ask('remember that library correction');await ask('search my notes for start');await ask('search my notes for session');
 assert.deepEqual(calls.slice(-2),['opening range','session']);
});
test('correction after a miss works but partial and expired results cannot be saved',async()=>{
 let view,time=100;const writes=[];
 const r=T.sourceReader({clock:()=>time,storage:()=>({getItem:()=>null,setItem:(k,v)=>writes.push(v)}),allowed:()=>true,paint:v=>view=v,
 lookup:async()=>({references:[{excerpt:'Gold trend.',file:'Private',offset:0}]})});
 const ask=async q=>{assert.ok(r.handle(q));await new Promise(resolve=>setImmediate(resolve));return view;};
 assert.equal((await ask('search my notes for missing')).rows.length,0);
 assert.equal((await ask('I meant gold levels')).rows[0].partial,true);
 await ask('remember that library correction');
 await ask('search my notes for missing');await ask('I meant gold trend');time+=300000;await ask('remember that library correction');
 assert.deepEqual(writes,[]);
});
test('saving a quick correction never changes an inline definition',async()=>{
 const {ask,calls}=vocabulary();await ask('in my notes, OR means opening range');await ask('expand library term OR');
 await ask('search my notes for OR');await ask('I meant other rule');await ask('remember that library correction');
 await ask('search my notes for OR planning');assert.equal(calls.at(-1),'opening range planning');
});
test('literal request superseding an identical expanded lookup keeps literal refresh behavior',async()=>{
 const {ask,calls}=vocabulary();await ask('in my notes, OR means opening range');
 await ask('in my notes, opening range means session');await Promise.all([ask('search my notes for OR'),ask('search my notes literally for opening range')]);
 await ask('search my notes again');assert.deepEqual(calls,['opening range','opening range']);
});
function proactive(mode='hit'){
 let view,time=100,click,count=0,enabled=true;
 const r=T.sourceReader({clock:()=>time,storage:()=>({getItem:()=>'{"auto":true}'}),allowed:()=>enabled,paint:v=>view=v,
 lookup:async({prompt})=>{count++;if(mode==='offline')throw Error();return {references:mode==='miss'?[]:[{excerpt:prompt+'.',file:'Notes',offset:0}]};}});
 return {async ask(intent='trend'){click=null;r.reset();r.related('xau',intent,(_,run)=>click=run);await new Promise(resolve=>setImmediate(resolve));return view;},
 advance:n=>time+=n,count:()=>count,manual:()=>click(),view:()=>view,deny:()=>enabled=false};
}
test('successful suggestions cool down per topic with immediate manual override',async()=>{
 const f=proactive();await f.ask();await f.ask();assert.equal(f.count(),1);await f.manual();assert.equal(f.count(),2);
 await f.ask('levels');assert.equal(f.count(),3);f.advance(120000);await f.ask();assert.equal(f.count(),4);
});
test('unproductive subjects wait five minutes before retrying automatically',async()=>{
 const f=proactive('miss');await f.ask();f.advance(299999);await f.ask();assert.equal(f.count(),1);
 f.advance(1);await f.ask();assert.equal(f.count(),2);
});
test('an unavailable Library suppresses automatic retries across topics for thirty seconds',async()=>{
 const f=proactive('offline');await f.ask();f.advance(29999);await f.ask('levels');assert.equal(f.count(),1);
 f.advance(1);await f.ask('news');assert.equal(f.count(),2);
});
test('temporary topic pause survives cooldown without muting different questions or manual checks',async()=>{
 const f=proactive();(await f.ask()).mute();f.advance(600000);await f.ask('levels');await f.ask();assert.equal(f.count(),2);
 await f.manual();assert.equal(f.count(),3);assert.equal(f.view().mute,undefined);
});
test('undo restores proactive reading immediately and denied feedback cannot repaint',async()=>{
 const f=proactive();(await f.ask()).mute();f.view().undo();const v=await f.ask();assert.equal(f.count(),2);
 f.deny();v.mute();assert.equal(f.view(),v);
});
test('typographic and spaced minus signs cannot turn losses into positive matches',async()=>{
 const values=['Change \u22122%.','Change - 2%.','Change 2%.'];
 assert.deepEqual((await search('change 2%',...values)).map(r=>r.file),['Example2']);
 assert.equal((await search('change -2%',...values)).length,2);
});
test('percentage signs separated by layout spacing still bind to their number',async()=>{
 assert.equal((await search('risk 2%','Risk 2 %.')).length,1);
 assert.equal((await search('risk 2','Risk 2 %.')).length,0);
});
test('morning and afternoon versions of a clock time do not corroborate each other',async()=>{
 assert.deepEqual((await search('open 9:30 am','Open 9:30 pm.','Open 9:30 am.')).map(r=>r.file),['Example1']);
});
test('a number in an adjacent clause cannot satisfy a request for another metric',async()=>{
 assert.deepEqual((await search('risk 2%','Risk 1% and growth 2%.','Growth 1%, risk 2%.')).map(r=>r.file),['Example1']);
});
test('overlong keyword sets are never silently treated as a complete match',async()=>{
 const f=vocabulary();assert.match(await f.ask('search my notes for '+Array.from({length:17},(_,i)=>'term'+i).join(' ')),/16 distinct/);
 assert.equal(f.calls.length,0);
});
test('teaching a relevant definition offers a one-click retry without silently sending a new query',async()=>{
 const f=vocabulary();await f.ask('search my notes for OR');await f.ask('in my notes, OR means opening range');
 assert.deepEqual(f.calls,['or']);f.view().retry();assert.deepEqual(f.calls,['or','opening range']);
 await f.ask('search my notes literally for OR');await f.ask('in my notes, OR means other rule');assert.equal(f.view().retry,undefined);
});
test('undo a definition update restores its earlier meaning and respects other preferences',async()=>{
 const f=vocabulary();await f.ask('in my notes, OR means opening range');await f.ask('expand library term OR');
 await f.ask('in my notes, OR means other rule');const undo=f.view().undoTerm;
 f.open().handle('in my notes, NY means New York');undo();
 await f.ask('search my notes for OR levels');assert.equal(f.calls.at(-1),'opening range levels');
 assert.match(await f.ask('show library terms'),/new york/);
});
test('undo cannot overwrite a later change from another tab or revive expired suggestions',async()=>{
 const f=vocabulary();await f.ask('in my notes, OR means opening range');const undo=f.view().undoTerm;
 f.open().handle('in my notes, OR means other rule');undo();
 assert.match(await f.ask('show library terms'),/other rule/);
 await f.ask('in my notes, OR means third');f.expire();f.view().undoTerm();assert.match(await f.ask('show library terms'),/third/);
});
test('denied reader cannot edit learning preferences or look up saved terms',()=>{
 let reads=0;const r=T.sourceReader({storage:()=>{reads++;return {};},clock:Date.now,allowed:()=>false,paint:()=>{}});
 for(const q of ['in my notes, OR means opening range','enable related reading','show library terms','clear library terms'])assert.ok(r.handle(q));
 assert.equal(reads,0);
});
test('newly confirmed correction can be undone',async()=>{
 const f=vocabulary();await f.ask('search my notes for OR');await f.ask('I meant opening range');await f.ask('remember that Library correction');
 f.view().undoTerm();assert.match(await f.ask('show library terms'),/No saved/);
});
test('transfer the last question to a different named market without forwarding arbitrary details',async()=>{
 const f=conversation();await f.ask('check my notes for the same question on gold');
 await f.ask('check my notes for the same question on gold balance 5000');
 assert.deepEqual(f.calls,['gold positioning']);
});
test('previous market skips multiple consecutive questions about one instrument',async()=>{
 const f=conversation();f.brain.remember({intent:'news',market:'eurusd'});
 await f.ask('check my notes for the previous market');assert.deepEqual(f.calls,['silver trend']);
});
test('replace the analysis while reusing a historical market without reviving forgotten context',async()=>{
 const f=conversation();await f.ask('check my notes for news on market topic 2');f.brain.respond('forget earlier market topics');
 await f.ask('check my notes for levels on market topic 2');assert.deepEqual(f.calls,['silver news']);
});
test('saved setup requests include the saved timeframe',async()=>{
 const f=conversation();await f.ask('search my notes for levels on my usual setup');assert.deepEqual(f.calls,['gold 15m levels']);
});
test('a chart switch makes an implicit Library reference ambiguous while explicit history still works',async()=>{
 const f=conversation();f.brain.remember({intent:'trend',market:'xag'},'silver');f.chart('gold');
 assert.match((await f.ask('check my notes for that')).status,/identify/);
 await f.ask('check my notes for market topic 1');assert.deepEqual(f.calls,['silver trend']);
});
test('market-only reference drops the last analysis instead of searching for the words that market',async()=>{
 const f=conversation();await f.ask('check my notes for that market');f.advance(1800000);
 await f.ask('check my notes for that market');assert.deepEqual(f.calls,['eur/usd']);
});
test('percentage differences get a review cue even beyond the first three references',async()=>{
 const rows=await search('gold risk','Gold risk 1%.','Gold risk example.','Gold risk overview.','Gold risk 2%.');
 assert.equal(rows.length,3);assert.equal(rows[1].file,'Example3');assert.match(rows[1].comparison,/Percentage/);
});
test('negated wording in the same excerpt gets its own location and comparison',async()=>{
 const text='Enter after confirmation. Do not enter after confirmation.';
 const rows=await search('enter confirmation',text);
 assert.equal(rows[1].quoteOffset,31+text.indexOf('Do not'));assert.match(rows[1].comparison,/Negation/);
});
test('threshold direction differences are marked but equivalent language is not',async()=>{
 const rows=await search('gold risk','Gold risk above 2%.','Gold risk over 2%.','Gold risk below 2%.');
 assert.match(rows[1].comparison,/Threshold/);assert.equal(rows[2].comparison,undefined);
});
test('different conditions and partial matches are not labelled as conflicting evidence',async()=>{
 const rows=await search('gold risk','Gold risk 1% today.','Gold risk 2% tomorrow.','Risk 3% today.');
 assert.ok(rows.every(r=>!r.comparison));
});
function delayed(){
 const calls=[];let view,auto=true;
 const r=T.sourceReader({clock:Date.now,allowed:()=>true,storage:()=>({getItem:()=>JSON.stringify({auto})}),paint:v=>view=v,
 lookup:({prompt},signal)=>new Promise(done=>calls.push({prompt,signal,finish:()=>done({references:[{file:'Test',offset:0,excerpt:prompt+'.'}]})}))});
 return {r,calls,view:()=>view,revoke:()=>auto=false,finish:async()=>{calls.forEach(c=>c.finish());await new Promise(resolve=>setImmediate(resolve));}};
}
test('a quick correction interrupts a pending lookup and remains eligible for confirmed learning',async()=>{
 const f=delayed();f.r.handle('search my notes for silver');assert.ok(f.r.handle('no, I meant gold'));await f.finish();
 assert.ok(f.calls[0].signal.aborted);assert.match(f.view().status,/remember that Library correction/);assert.equal(f.view().rows[0].quote,'gold.');
});
test('pending search can be narrowed without waiting for the first response',async()=>{
 const f=delayed();f.r.handle('search my notes for gold');f.r.handle('narrow my notes to London');await f.finish();
 assert.equal(f.calls[1].prompt,'gold london');assert.ok(f.calls[0].signal.aborted);
});
test('editing part of a pending search preserves the remaining subject',async()=>{
 const f=delayed();f.r.handle('search my notes for gold levels');f.r.handle('in that library search replace gold with silver');await f.finish();
 assert.equal(f.calls[1].prompt,'silver levels');
});
test('cancel while waiting prevents delayed results and leaves unrelated stop commands alone',async()=>{
 const f=delayed();f.r.handle('search my notes for silver');assert.ok(f.r.handle('cancel'));await f.finish();
 assert.ok(f.calls[0].signal.aborted);assert.match(f.view().status,/cancelled/);assert.equal(f.r.handle('stop'),false);
});
test('proactive lookup cannot preempt explicit reading',async()=>{
 const f=delayed();f.r.handle('search my notes for silver');f.r.related('xau','trend');await f.finish();
 assert.equal(f.calls.length,1);assert.equal(f.view().rows[0].quote,'silver.');
});
test('consent revoked elsewhere before an automatic reply prevents display',async()=>{
 const f=delayed();f.r.related('xau','trend');f.revoke();await f.finish();assert.equal(f.view(),null);
});
test('source-first natural questions extract the subject and use chart context',async()=>{
 const f=conversation();await f.ask('Based on my uploads, show me the levels on this chart');
 assert.deepEqual(f.calls,['silver levels']);assert.equal(f.reader.handle('Explain the levels'),false);
});
test('a trailing request for private evidence avoids sending the wrapper and preserves negative conditions',async()=>{
 const f=conversation();await f.ask('When should I not enter according to my playbook?');
 assert.deepEqual(f.calls,['when should i not enter']);assert.equal(f.reader.handle('Do not search my notes'),false);
});
test('definition questions expand a taught abbreviation without needing inline mode',async()=>{
 const f=vocabulary();await f.ask('in my notes, OR means opening range');await f.ask('What does OR stand for in my notes?');
 assert.deepEqual(f.calls,['opening range']);
});
test('learned meaning recall distinguishes personal instruction from evidence without a lookup',async()=>{
 const f=vocabulary();await f.ask('in my notes, OR means opening range');
 assert.match(await f.ask('what did I teach you OR means in my notes?'),/saved definition.*opening range/);
 assert.match(await f.ask('what did I teach you NY means in my notes?'),/No definition/);assert.equal(f.calls.length,0);
});
test('quoted phrases bypass inline expansion while unquoted vocabulary still applies',async()=>{
 const f=vocabulary();await f.ask('in my notes, OR means opening range');await f.ask('expand library term OR');
 await f.ask('search my notes for "OR levels" OR');assert.deepEqual(f.calls,['"or levels" opening range']);
});
test('source-only preface asks for a subject before sending a lookup',async()=>{
 const f=conversation();await f.ask('Based on my materials,');assert.equal(f.calls.length,0);await f.ask('this chart');assert.deepEqual(f.calls,['silver']);
});
function recovery(mode='none'){
 let view,now=1,allowed=true;const calls=[],data=new Map();
 const r=T.sourceReader({clock:()=>now,storage:()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}),allowed:()=>allowed,paint:v=>view=v,
 lookup:async({prompt})=>{calls.push(prompt);if(mode==='offline')throw Error('fixture');
 return {state:mode,references:mode==='partial'?[{file:'Practice',offset:0,excerpt:'London guidance.'}]:[]};}});
 r.handle('in my notes, OR means opening range');
 return {calls,ask:async q=>{assert.ok(r.handle(q));await new Promise(resolve=>setImmediate(resolve));return view;},
 reset:()=>r.reset(),expire:()=>now+=300000,deny:()=>allowed=false};
}
test('a failed expansion offers the exact original wording once without erasing learning',async()=>{
 const f=recovery();const v=await f.ask('search my notes for OR');assert.deepEqual(f.calls,['opening range']);
 await v.options[0].run();await f.ask('search my notes for OR');assert.deepEqual(f.calls,['opening range','or','opening range']);
});
test('partial evidence can suggest a taught meaning inside a longer question with one-use consent',async()=>{
 const f=recovery('partial');const v=await f.ask('search my notes for London OR');
 assert.match(v.options[0].label,/london opening range/);assert.equal(f.calls.length,1);
 await v.options[0].run();await f.ask('search my notes for London OR');
 assert.deepEqual(f.calls,['london or','london opening range','london or']);
});
test('network failure offers an exact retry without a background request loop',async()=>{
 const f=recovery('offline');const v=await f.ask('search my notes for OR');assert.equal(f.calls.length,1);
 await v.options[0].run();await v.options[0].run();assert.deepEqual(f.calls,['opening range','opening range']);
});
test('alternatives honor source state, quoted terms, literal mode and action lifetime',async()=>{
 for(const mode of ['empty','unindexed'])assert.equal((await recovery(mode).ask('search my notes for OR')).options,undefined);
 for(const q of ['search my notes for "OR" London','search my notes literally for OR London'])assert.equal((await recovery().ask(q)).options,undefined);
 for(const action of ['expire','deny','reset']){
  const f=recovery(),v=await f.ask('search my notes for OR');f[action]();await v.options[0].run();assert.equal(f.calls.length,1);
 }
});
test('currency pairs match compact and spaced notation without confusing shared currencies',async()=>{
 const rows=await search('EUR/USD trend','GBP/USD trend.','EURUSD trend.','EUR USD trend.','USD and EUR trend.');
 assert.deepEqual(rows.map(r=>r.file),['Example1','Example2']);assert.equal(rows[0].quote,'EURUSD trend.');
});
test('metal ticker evidence matches named metal but unrelated instruments do not',async()=>{
 const rows=await search('gold trend','XAG/USD trend.','XAUUSD trend.','Silver trend.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
 assert.equal((await search('"gold trend"','XAUUSD trend.')).length,0);
});
test('index numbers are part of names and cannot be supplied by unrelated metrics',async()=>{
 const rows=await search('S&P 500 levels','US500 levels.','Nasdaq levels 500.','SPX500 levels.');
 assert.deepEqual(rows.map(r=>r.file),['Example0','Example2']);
});
test('saved intraday timeframes recognize chart and written duration formats',async()=>{
 const rows=await search('gold 15m levels','Gold M15 levels.','Gold 15-minute levels.','Gold 15-hour levels.');
 assert.deepEqual(rows.map(r=>r.file),['Example0','Example1']);
});
test('two named instruments require evidence for both, even on a manual lookup',async()=>{
 const rows=await search('gold silver trend','Gold trend.','Gold and silver trend.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('weekly requests cannot match daily-only notes and accept W1 notation',async()=>{
 const rows=await search('gold 1w levels','Gold daily levels.','Gold W1 levels.','Gold weekly levels.');
 assert.deepEqual(rows.map(r=>r.file),['Example1','Example2']);
});
test('a timeframe attached only to a different market across clauses is insufficient',async()=>{
 const rows=await search('gold 15m levels','Gold levels 1h; Silver levels 15m.','Gold M15 levels; silver levels 1h.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('after a miss an alternate notation can retrieve a new excerpt with one explicit click',async()=>{
 const f=recovery();const v=await f.ask('search my notes for EUR/USD M15 trend');
 assert.deepEqual(f.calls,['eur/usd m15 trend']);await v.options[0].run();
 assert.deepEqual(f.calls,['eur/usd m15 trend','eurusd 15m trend']);
 assert.equal((await f.ask('search my notes for "gold" trend')).options,undefined);
});
test('explicit market and interval pairs cannot be swapped in a two-market comparison',async()=>{
 const rows=await search('gold 15m and silver 1h','Gold H1 and Silver M15.','Silver H1 and Gold M15.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
async function autoView(f,market,intent){
 const r=f.open();let click;
 r.related(market,intent,(_,run)=>click=run);
 await new Promise(resolve=>setImmediate(resolve));
 return {r,click,data:f.view()};
}
test('saved automatic exclusion survives reopening, but a manual check and different topic still work',async()=>{
 const f=vocabulary();await f.ask('enable related reading');
 const first=await autoView(f,'xau','trend');first.data.controls[0].run();
 const next=await autoView(f,'xau','trend');assert.equal(f.calls.length,1);await next.click();
 await autoView(f,'xau','levels');assert.deepEqual(f.calls,['gold trend','gold trend','gold levels']);
});
test('category feedback transfers across instruments and survives vocabulary reset',async()=>{
 const f=vocabulary();await f.ask('enable related reading');(await autoView(f,'xau','news')).data.controls[1].run();
 await f.ask('clear library terms');await autoView(f,'xag','news');await autoView(f,'xag','trend');
 assert.deepEqual(f.calls,['gold news','silver trend']);
});
test('restoring an individual exclusion never enables reading or drops another exclusion',async()=>{
 const f=vocabulary();await f.ask('enable related reading');
 (await autoView(f,'xau','trend')).data.controls[0].run();
 (await autoView(f,'xag','levels')).data.controls[0].run();
 await f.ask('disable related reading');await f.ask('show library exclusions');
 f.view().controls.find(c=>c.label.includes('gold')).run();
 assert.match(f.view().status,/reading off/);assert.equal(f.view().controls.length,1);
 await f.ask('enable related reading');await autoView(f,'xag','levels');await autoView(f,'xau','trend');
 assert.deepEqual(f.calls,['gold trend','silver levels','gold trend']);
});
test('dismissal invalidates feedback and forgetting removes stored exclusions',async()=>{
 const f=vocabulary();await f.ask('enable related reading');const result=await autoView(f,'xau','trend');
 result.r.reset();result.data.controls[0].run();assert.match(await f.ask('show library exclusions'),/No saved/);
 (await autoView(f,'xau','trend')).data.controls[0].run();f.open().handle('forget all learning');
 assert.match(await f.ask('show library exclusions'),/No saved/);
});
test('manual request takes over matching automatic work without a second round trip',async()=>{
 const f=delayed();f.r.related('xau','trend');f.r.handle('search my notes for gold trend');
 assert.equal(f.calls.length,1);assert.equal(f.calls[0].signal.aborted,false);await f.finish();
 assert.match(f.view().status,/Private Library/);assert.equal(f.view().mute,undefined);
});
test('automatic search sends only the approved subject while direct lookups can use personal definitions',async()=>{
 const f=vocabulary();await f.ask('enable related reading');await f.ask('in my notes, gold trend means personal phrase');
 await autoView(f,'xau','trend');await f.ask('search my notes for gold trend');
 assert.deepEqual(f.calls,['gold trend','personal phrase']);
});
function unavailable(){
 let view,count=0,time=0,mode='unindexed';
 const r=T.sourceReader({clock:()=>time,allowed:()=>true,storage:()=>({getItem:()=>'{"auto":true}'}),paint:v=>view=v,
 lookup:async({prompt})=>{count++;return {state:mode,references:[{file:'Stale',offset:0,excerpt:prompt+'.'}]};}});
 return {r,view:()=>view,count:()=>count,mode:m=>mode=m,advance:n=>time+=n,tick:()=>new Promise(resolve=>setImmediate(resolve))};
}
test('empty or unindexed response cannot expose contradictory stale passages',async()=>{
 for(const mode of ['empty','unindexed']){
  const f=unavailable();f.mode(mode);f.r.handle('search my notes for gold');await f.tick();
  assert.deepEqual(f.view().rows,[]);assert.match(f.view().status,/No private|indexed text/);
 }
});
test('unindexed state suppresses automatic requests across markets until a successful manual retry',async()=>{
 const f=unavailable();f.r.related('xau','trend');await f.tick();let retry;
 f.r.related('xag','levels',(_,run)=>retry=run);assert.equal(f.count(),1);
 f.mode('ready');await retry();f.r.related('xau','news');await f.tick();assert.equal(f.count(),3);
});
test('reading status explains suppression and remaining delay then clears on expiry',async()=>{
 const f=unavailable();f.r.related('xau','trend');await f.tick();f.advance(90000);
 f.r.handle('library learning status');assert.match(f.view().status,/210 seconds.*unindexed/);
 f.advance(210000);f.r.handle('library learning status');assert.doesNotMatch(f.view().status,/paused/);
});
test('change only the market within a private follow-up',async()=>{
 const f=conversation();await f.ask('search my notes for EUR/USD London levels');await f.ask('what about gold?');
 assert.equal(f.calls.at(-1),'gold london levels');
});
test('switch timeframe without dropping the market or question',async()=>{
 const f=conversation();await f.ask('check my notes for gold 15-minute levels');await f.ask('how about H1 instead?');
 assert.equal(f.calls.at(-1),'gold 1h levels');
});
test('switch a multiword session and add a missing timeframe',async()=>{
 const f=conversation();await f.ask('check my notes for gold New York levels');await f.ask('same for Tokyo');await f.ask('what about M15');
 assert.deepEqual(f.calls.slice(-2),['gold tokyo levels','gold tokyo levels 15m']);
});
test('switch analysis without switching the subject or leaking previous chart history',async()=>{
 const f=conversation();await f.ask('search my notes for gold levels');await f.ask('what about positioning');
 assert.equal(f.calls.at(-1),'gold positioning');assert.equal(f.reader.handle('what about my account balance'),false);
});
test('private follow-up never guesses between ambiguous markets or edits quotes or expired context',async()=>{
 const f=conversation();await f.ask('search my notes for gold silver');await f.ask('what about eurusd');
 await f.ask('search my notes for "gold levels"');await f.ask('what about silver');
 f.advance(300000);await f.ask('what about news');assert.equal(f.calls.length,2);
});
test('combined conversational changes transfer context in one request',async()=>{
 const f=conversation();await f.ask('search my notes for EUR/USD London 15m levels');await f.ask('what about silver H1 news?');
 assert.deepEqual(f.calls,['eur/usd london 15m levels','silver london 1h news']);
 assert.equal(f.reader.handle('what about gold and buy now'),false);
});
test('an ambiguous comparison offers explicit replacements before sending anything',async()=>{
 const f=conversation();await f.ask('search my notes for gold and silver trend');const v=await f.ask('what about eurusd?');
 assert.equal(f.calls.length,1);assert.equal(v.options.length,2);await v.options[1].run();
 assert.equal(f.calls.at(-1),'gold and eurusd trend');
});
test('return to previous subject after refining avoids another interpretation of saved terms',async()=>{
 const f=conversation();await f.ask('in my notes, OR means opening range');await f.ask('search my notes for OR');
 const v=await f.ask('narrow my notes to London');await v.options.find(o=>o.label.startsWith('Return')).run();
 assert.deepEqual(f.calls,['opening range','opening range london','opening range']);
});
test('ambiguous refinement cancels the pending response before offering choices',async()=>{
 const f=delayed();f.r.handle('search my notes for gold silver trend');f.r.handle('what about EUR/USD');await f.finish();
 assert.equal(f.calls[0].signal.aborted,true);assert.equal(f.view().options.length,2);
});
test('PDF line hyphenation matches a requested word while preserving the original passage location',async()=>{
 const quote='Gold posi-\r\n  tioning example.';
 const [row]=await search('gold positioning','Header.\n'+quote);
 assert.equal(row.quote,quote);assert.equal(row.quoteOffset,39);assert.equal(row.partial,false);
});
test('exact phrase can cross a single wrapped line but cannot bridge a paragraph',async()=>{
 const rows=await search('"opening range"','Opening\nrange notes.','Opening\n\nrange notes.');
 assert.deepEqual(rows.map(r=>r.file),['Example0']);assert.equal(rows[0].quote,'Opening\nrange notes.');
});
test('common abbreviations do not break supporting examples apart',async()=>{
 const [row]=await search('gold positioning','Gold data, e.g. positioning changes.');
 assert.equal(row.partial,false);assert.equal(row.quote,'Gold data, e.g. positioning changes.');
});
test('a client-clipped trailing passage cannot present truncated conditions as support',async()=>{
 const rows=await search('gold risk','Gold risk '+ 'x'.repeat(1400)+' unless invalidated.','Gold risk rule. '+ 'x'.repeat(1400));
 assert.deepEqual(rows.map(r=>r.file),['Example1']);assert.equal(rows[0].clipped,true);
});
test('hidden direction overrides cannot disguise figures in evidence or expanded context',async()=>{
 assert.equal((await search('gold trend','Gold trend. \u202e1.5%')).length,0);
});
test('distance units must be attached to the requested figure',async()=>{
 const rows=await search('stop 20 pips','Stop 20 points or 30 pips.','Stop 20 pips.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('explicit currency symbols cannot be replaced by the same amount in another currency',async()=>{
 const rows=await search('loss $250','Loss \u20ac250.','Loss $250.','Loss 250.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('a time zone and its numeric offset belong to the specified clock time',async()=>{
 const rows=await search('open 09:30 UTC','Open 09:30 EST and 14:30 UTC.','Open 09:30 UTC+2.','Open 09:30 UTC.');
 assert.deepEqual(rows.map(r=>r.file),['Example2']);
});
test('before and after cannot support each other even when the clock time matches',async()=>{
 const rows=await search('enter after 09:30','Enter before 09:30.','Enter after 09:30.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
test('multiple named figures stay bound to the right metrics even when reordered',async()=>{
 const rows=await search('risk 1% reward 2%','Risk 2% reward 1%.','Reward of 2% and risk of 1%.');
 assert.deepEqual(rows.map(r=>r.file),['Example1']);
});
