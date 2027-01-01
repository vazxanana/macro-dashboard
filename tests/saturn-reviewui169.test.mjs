import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/cp-trade.js',import.meta.url),'utf8');
const start=src.indexOf('  function attachDemoReview(');
function node(){
  return {dataset:{},style:{},children:[],isConnected:true,matches:()=>true,getClientRects:()=>[{}],
    setAttribute(){},append(child){child.parentElement=this;this.children.push(child);this.lastElementChild=child},
    addEventListener(k,fn){this[k]=fn},remove(){this.isConnected=false;this.parentElement=null}};
}
function setup(){
  const state={calls:0,current:true,valid:true};
  const attach=runInNewContext(src.slice(start,src.indexOf('  async function saturn(',start))+';attachDemoReview',{
    document:{createElement:node,hidden:false},setInterval(fn){state.tick=fn;return 1},clearInterval(){},setTimeout(){},clearTimeout(){}
  });
  const row=node(),log=node();log.append(row);
  const out=attach({ok:true},{title:'Demo',lines:['Test account'],button:'Send',valid:()=>state.valid,
    execute:async live=>{assert.ok(live());state.calls++;if(state.error)throw Error();return 'Received'}});
  assert.equal(JSON.stringify(out),'{"ok":true}');
  assert.ok(out.mountDemoReview(row,()=>state.current));
  assert.equal(out.mountDemoReview(row,()=>true),false);
  const card=row.lastElementChild,[confirm,dismiss]=card.lastElementChild.children;
  return Object.assign(state,{row,log,card,dismiss,status:card.children.at(-2),
    click:(isTrusted=true)=>confirm.click({currentTarget:confirm,isTrusted})});
}
test('only a single trusted confirmation can submit',async()=>{
  const s=setup();await s.click(false);assert.equal(s.calls,0);
  await Promise.all([s.click(),s.click()]);assert.equal(s.calls,1);
  assert.equal(s.status.textContent,'Received');assert.equal(s.card.dataset.demoReceipt,'true');
});
for(const [name,change] of Object.entries({
  dismissed:s=>s.dismiss.click(),expired:s=>{s.valid=false;s.tick()},changed:s=>s.current=false,
  detached:s=>s.row.remove(),edited:s=>s.card.children[1].textContent='Other',superseded:s=>s.log.append(node())
}))test(name+' review cannot submit',async()=>{
  const s=setup();change(s);await s.click();assert.equal(s.calls,0);
});
test('missing response stays unverified without retries',async()=>{
  const s=setup();s.error=true;await s.click();await s.click();
  assert.equal(s.calls,1);assert.match(s.status.textContent,/unverified/);
});
