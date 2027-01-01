import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
class Element{
 constructor(){this.children=[];this.events={};this.value='';this.dataset={};this.textContent='';}
 append(...xs){this.children.push(...xs);}
 prepend(x){this.children.unshift(x);}
 replaceChildren(...xs){this.children=xs;}
 setAttribute(n,v){this[n]=v;}
 addEventListener(n,fn){this.events[n]=fn;}
 querySelector(){return null;}
 focus(){}
 set innerHTML(_){assert.fail('Use plain text');}
}
async function setup(read){
 const panel=new Element(),calls=[],clock=new Map();
 const env={window:{},document:{createElement:()=>new Element()},setTimeout:(fn,n)=>{clock.set(n,fn);return n;},clearTimeout:n=>clock.delete(n)};
 vm.runInNewContext(source,env);
 const files=['first','second'].map(id=>({id,name:id+'.pdf',indexed:true,size:50}));
 const api=async x=>{
  if(x.action==='companionList')return {files};
  calls.push(x);
  return read(x.fileId);
 };
 const vault=env.window.AureumCompanionLibrary.mount({panel,name:'Saturn',filesOnly:true,api});
 await vault.ensure();
 const [status,list]=panel.children[0].children;
 const [, ,form,evidence]=list.children;
 const [scope,term,,compare]=form.children;
 scope.value='first';scope.events.change();
 term.value='risk';compare.value='second';compare.events.change();
 return {reader:list.children[4],vault,status,scope,term,compare,calls,evidence,clock,submit:()=>form.events.submit({preventDefault(){}})};
}
async function review(left='Risk cap 1% per day. Exception unless approved. Risky trades.',right='Risk cap 2% per week. Never raise the risk cap.'){
 const f=await setup(id=>({references:[{file:id+'.pdf',offset:10,excerpt:id==='first'?left:right}]}));
 f.submit();await settle();
 const [,,form,result,actions,comparison]=f.reader.children;
 const pins=f.reader.children.at(-1);
 const text=n=>[n.textContent,...n.children.map(text)].join(' ').trim();
 const ask=q=>{form.children[0].value=q;form.events.submit({preventDefault(){}});return text(pins);};
 return {...f,ask,pins,actions,comparison,shown:()=>text(result),read:()=>text(pins)};
}
async function grouped(left='Risk 25 bps, 1.00% per trade and 1% daily.',right='Risk 1 percent per trade and 2% per day.'){
 const f=await review(left,right);
 f.ask('compare risk');f.ask('pin document one');f.ask('pin document two');
 return f;
}
test('scope inspection quotes the original account, session and direction with precise offsets',async()=>{
 const f=await grouped('Risk review required for live accounts during London session on long entries.', 'Risk review optional for demo accounts during New York session on short entries.');
 const report=f.ask('compare pins one and two for scope');
 assert.match(report,/Possible tension between requirement and optional/);
 for(const field of ['account','session','direction'])assert.ok(report.includes('Different '+field+' wording'));
 assert.match(report,/account · “live accounts” · indexed characters 36–48/);
 assert.match(f.ask('do these rules apply to the same situation?'),/Different account wording/);
 assert.match(f.ask('which rule takes precedence?'),/cannot establish which rule/);
 assert.equal(f.calls.length,2);
});
test('scope search shows explicit wording and keeps missing criteria uncertain with local citations',async()=>{
 const f=await grouped('Risk rules for live accounts in the London session on H1.', 'Risk rules for live accounts.');
 const report=f.ask('Which of my pinned rules apply to a live account in the London session on 1 hour?');
 assert.match(report,/Explicit wording · Pin 1 · first.pdf · indexed characters/);
 assert.match(report,/Found account · “live accounts” · indexed characters 26–38/);
 assert.match(report,/Found interval · “H1”/);
 assert.match(report,/Needs review · Pin 2.*Unstated here · london session, 1 hour/s);
 const uncertain=f.ask('show only uncertain pins');
 assert.match(uncertain,/second.pdf/);
 assert.doesNotMatch(uncertain,/first.pdf/);
 assert.match(f.ask('why is pin two uncertain?'),/Unstated here/);
 assert.equal(f.calls.length,2);
});
test('scope substitutions retain the other dimensions and reject ambiguous filters',async()=>{
 const f=await grouped('Risk cap on live accounts in the London session.', 'Risk cap on demo accounts in the London session.');
 f.ask('Which pins apply to live accounts in the London session?');
 assert.match(f.ask('what about demo accounts instead?'),/demo accounts \+ london session.*Explicit wording · Pin 2.*Different wording · Pin 1/s);
 assert.match(f.ask('also require live accounts'),/already has a filter/);
 assert.match(f.ask('which pins match live accounts or demo accounts?'),/No scope changed/);
 assert.match(f.ask('which pins apply to demo accounts except on Fridays?'),/No scope changed/);
 assert.match(f.ask('back to scope results'),/demo accounts \+ london session/);
 assert.match(f.ask('drop the session filter'),/additional wording · London session/);
 assert.match(f.ask('change the scope to H1'),/Unstated here · h1/);
 assert.equal(f.calls.length,2);
});
test('negation, mixed accounts and neighbouring exceptions are not explicit matches',async()=>{
 const f=await grouped('Risk rules do not apply to live accounts.', 'Risk review for demo accounts and live accounts. Unless a waiver is active.');
 const report=f.ask('which pinned passages match live accounts?');
 assert.match(report,/Explicit wording · 0.*Needs review · 2/);
 assert.match(report,/negative wording/);
 assert.match(report,/Multiple values for · account.*After pin 2 · nearby wording only · second.pdf.*Unless a waiver is active/s);
 assert.match(f.ask('show explicit matches'),/No pins in that group/);
 assert.doesNotMatch(f.ask('why is pin 1 uncertain?'),/waiver|second.pdf/);
 assert.equal(f.calls.length,2);
});
test('pin changes retire scope results and old controls do not reveal disposed evidence',async()=>{
 const f=await grouped('Risk check weekly on short entries.', 'Risk check daily on long entries.');
 assert.match(f.ask('which pins apply to long entry per day?'),/Explicit wording · Pin 2/);
 const open=f.pins.children[1].children.find(x=>x.textContent==='Open pin 2');
 assert.ok(open);
 f.ask('remove pin 1');
 assert.match(f.ask('back to scope results'),/Start with/);
 f.ask('restore pins');
 assert.match(f.ask('back to scope results'),/Start with/);
 f.term.events.input();
 open.events.click();
 assert.equal(f.reader.hidden,true);
 assert.equal(f.reader.children.length,0);
 assert.equal(f.calls.length,2);
});
test('separate the in-rule exception from adjacent wording and preserve overlapping labels',async()=>{
 const f=await grouped('You must review risk unless the waiver applies. For example if requested, use the waiver.', 'You must not review risk. Except during London session.');
 const summary=f.ask('find conflicts across sources about risk');
 assert.match(summary,/Only one selected passage contains exception wording/);
 const first=f.ask('show exceptions for pin one');
 assert.match(first,/In pin 1 · exception wording/);
 assert.doesNotMatch(first,/London|second.pdf/);
 const second=f.ask('show exceptions for pin two');
 assert.match(second,/After pin 2 · exception wording.*Except during London/s);
 assert.doesNotMatch(second,/waiver|first.pdf/);
 assert.match(f.ask('check conditions for pin 1'),/if requested/);
 assert.match(f.ask('show examples for pin 1'),/if requested/);
 assert.equal(f.ask('show context for pin 1').split('For example if requested').length,2);
 assert.match(f.ask('show scope for pin 7'),/Choose pin 1 or 2/);
});
test('equivalent period labels do not imply different scopes, different periods do',async()=>{
 const f=await grouped('Risk limit 1% per day.', 'Risk limit 2% daily.');
 assert.match(f.ask('find scope differences across documents'),/No scope or exception differences/);
 assert.match(f.ask('show conflicts within the same document'),/within the same source/);
 assert.match(f.ask('show conflicts across documents'),/Across different sources only.*Different figures/s);
 const g=await grouped('Risk cap 1% per day.', 'Risk cap 1% weekly.');
 assert.match(g.ask('show scope differences across sources about risk'),/Different period wording.*per day.*per week/s);
 assert.match(g.ask('show conflicts across sources'),/does not establish agreement/);
});
test('permission, restriction and optional wording respect common negations',async()=>{
 const f=await grouped('You do not have to review risk.', 'Risk review is not optional.');
 assert.match(f.ask('find conflicts across documents'),/optional and requirement/);
 const g=await grouped('You may review risk.', 'You shall not review risk.');
 assert.match(g.ask('show conflicts'),/permission and restriction/);
});
test('discarding or changing evidence retires follow-up access without further requests',async()=>{
 const f=await grouped('Risk review required for live accounts.', 'Risk review optional for demo accounts.');
 f.ask('show scope differences across documents');
 f.ask('remove pin 1');
 assert.match(f.ask('current conflict'),/check pinned rules for conflicts/);
 f.term.events.input();
 f.ask('show scope for pin 2');
 assert.equal(f.reader.hidden,true);
 assert.equal(f.reader.children.length,0);
 assert.equal(f.calls.length,2);
});
