'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),A=require('../api/_atassa-ict');
const fred={u:'fred',ict:true};
function fixture(opts={}){
 const calls=[];const lib={granted:async()=>opts.granted!==false,canApply:async()=>opts.apply!==false,ictLevel:()=>opts.level||'write',
 rpc:async(who,msg,ctx)=>{calls.push({who,msg,ctx});if(msg.method==='tools/list')return {result:{tools:[{name:'ict_status'},{name:'ict_apply_change'},{name:'ctrader_results'}]}};if(msg.params.name==='ict_apply_change'&&!ctx.apply)return {error:{message:'unknown tool'}};return {result:{structuredContent:{ok:true}}};}};
 return {calls,lib,run:(acct,b)=>A.run(acct,b,'fixture.invalid',{},lib)};
}
test('ICT control is Fred-only and honors revoked session permissions',async()=>{const f=fixture();for(const a of [{u:'owner',ict:true},{u:'macro',ict:true},{u:'fred',ict:true,perms:{ict:false}},{...fred,disabled:true},null])assert.equal((await f.run(a,{action:'atassaTools'})).status,404);assert.equal(f.calls.length,0);});
test('only scoped ICT tools are exposed and account impersonation is refused',async()=>{const f=fixture();const x=await f.run(fred,{action:'atassaTools'});assert.deepEqual(x.body.tools.map(t=>t.name),['ict_status','ict_apply_change']);assert.equal(x.body.tools[1].requiresConfirmation,true);assert.equal((await f.run(fred,{action:'atassaTool',tool:'ctrader_results',args:{}})).status,404);assert.equal((await f.run(fred,{action:'atassaTool',tool:'ict_status',args:{},user:'owner'})).status,400);});
test('write is explicit, read-only sessions cannot write, revoked apply fails closed',async()=>{const f=fixture();const b={action:'atassaTool',tool:'ict_apply_change',args:{}};assert.equal((await f.run(fred,b)).status,403);assert.equal(f.calls.length,0);assert.equal((await f.run({u:'fred',ict:'read'},{...b,confirmed:true})).status,403);const revoked=fixture({apply:false});assert.equal((await revoked.run(fred,{...b,confirmed:true})).status,403);const ok=await f.run(fred,{...b,confirmed:true});assert.equal(ok.status,200);assert.equal(f.calls[0].who,'fred');assert.equal(await f.calls[0].ctx.recheck(),true);});
test('revoked connector access prevents execution',async()=>{const f=fixture({granted:false});assert.equal((await f.run(fred,{action:'atassaTool',tool:'ict_status',args:{}})).status,404);assert.equal(f.calls.length,0);});
