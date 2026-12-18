'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../api/_companion-library'),T=require('../api/tester');
const store=()=>{const m=new Map();let n=0;return {async get(p){return m.has(p)?structuredClone(m.get(p)):null},async put(p,v,prior){assert.equal(m.get(p)?.etag,prior?.etag);m.set(p,{value:structuredClone(v),etag:'"'+(++n)+'"'})},async del(p){m.delete(p)},m};};
const env={BLOB_READ_WRITE_TOKEN:'fixture'},data=s=>Buffer.from(s).toString('base64');
const call=(st,u,b,extra={})=>C.service({u},b,env,{companionStore:st,...extra});
test('three accounts have isolated durable libraries, retrieval and download',async()=>{const st=store();const a=await call(st,'owner',{action:'companionUpload',name:'research.txt',data:data('Engulfing failure evidence: close beyond opposite wick.')});const id=a.file.id;assert.equal(a.file.indexed,true);assert.equal((await call(st,'owner',{action:'companionEvidence',prompt:'engulfing wick'})).references[0].file,'research.txt');for(const u of ['fred','macro']){assert.equal((await call(st,u,{action:'companionList'})).files.length,0);await assert.rejects(call(st,u,{action:'companionFileRead',id}),{status:404});await assert.rejects(call(st,u,{action:'companionFileDelete',id}),{status:404});}assert.equal((await call(st,'owner',{action:'companionFileRead',id})).data,data('Engulfing failure evidence: close beyond opposite wick.'));await call(st,'owner',{action:'companionFileDelete',id});assert.equal((await call(st,'owner',{action:'companionList'})).files.length,0);assert.equal(st.m.size,1);});
test('PDF and image extraction is explicit; failures retain the original without fake index',async()=>{const st=store(),pdf=data('%PDF-1.7 fixture');const a=await call(st,'fred',{action:'companionUpload',name:'ICT.pdf',data:pdf,index:true},{extractCompanion:async(_,type)=>{assert.equal(type,'application/pdf');return 'ICT fair value gap liquidity';}});assert.equal(a.file.indexed,true);const b=await call(st,'fred',{action:'companionUpload',name:'unindexed.pdf',data:pdf,index:true},{extractCompanion:async()=>{throw Error('offline')}});assert.equal(b.file.indexed,false);await call(st,'fred',{action:'companionReindex',id:b.file.id},{extractCompanion:async()=> 'London session sweep'});assert.ok((await call(st,'fred',{action:'companionEvidence',prompt:'London sweep'})).references.length);await assert.rejects(call(st,'fred',{action:'companionUpload',name:'evil.html',data:data('<script>bad</script>')}),{status:400});});
test('chat history, title, revision and delete survive new sessions without cross-account access',async()=>{const st=store();let a=await call(st,'macro',{action:'companionChatNew'}),id=a.chat.id;let b=await call(st,'macro',{action:'companionChatAppend',id,revision:0,messages:[{role:'user',text:'Review gold'},{role:'assistant',text:'Research ready'}]});assert.equal(b.chat.title,'Review gold');assert.equal(b.chat.revision,1);await assert.rejects(call(st,'macro',{action:'companionChatAppend',id,revision:0,messages:[{role:'user',text:'Stale'}]}),{status:409});await call(st,'macro',{action:'companionChatNew'});assert.equal((await call(st,'macro',{action:'companionList'})).chats.length,2);assert.equal((await call(st,'macro',{action:'companionChatRead',id})).chat.messages.length,2);await assert.rejects(call(st,'owner',{action:'companionChatRead',id}),{status:404});await call(st,'macro',{action:'companionChatDelete',id});await assert.rejects(call(st,'macro',{action:'companionChatRead',id}),{status:404});});
test('tester authorization and origin checks cover companion operations',async()=>{const st=store(),res=()=>({code:200,setHeader(){},status(n){this.code=n;return this},json(b){this.body=b;return this}});for(const [account,origin,code] of [[null,'https://aureumdesk.co.uk',401],[{u:'other'},'https://aureumdesk.co.uk',404],[{u:'owner'},'https://evil.example',403],[{u:'owner'},'https://aureumdesk.co.uk',200]]){const out=res();await T.handle({method:'POST',headers:{origin,host:'aureumdesk.co.uk'},body:{action:'companionList'}},out,{env,account,store:{},companionStore:st,deps:{}});assert.equal(out.code,code);}});

test('real PNG container bytes go to image extraction, and evidence stays account-scoped',async()=>{
 const st=store(),png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aF/cAAAAASUVORK5CYII=';
 const x=await call(st,'owner',{action:'companionUpload',name:'diagram.png',data:png,index:true},{extractCompanion:async(bytes,type,name)=>{assert.equal(type,'image/png');assert.equal(name,'diagram.png');assert.equal(bytes.toString('base64'),png);return 'Research diagram resistance breakout';}});
 assert.equal(x.file.indexed,true);
 assert.equal((await call(st,'owner',{action:'companionEvidence',prompt:'resistance breakout'})).references[0].file,'diagram.png');
 assert.equal((await call(st,'macro',{action:'companionEvidence',prompt:'resistance breakout'})).references.length,0);
 assert.equal((await call(st,'owner',{action:'companionFileRead',id:x.file.id})).data,png);
});

test('one snapshot restores only the authenticated companion chat',async()=>{
 const st=store(),a=await call(st,'owner',{action:'companionChatNew'});
 const b=await call(st,'owner',{action:'companionChatAppend',id:a.chat.id,revision:0,messages:[{role:'user',text:'My setup'},{role:'assistant',text:'Gold'}]});
 const request={action:'companionList',resume:b.chat.id};
 assert.deepEqual((await call(st,'owner',request)).resumed,b.chat);
 assert.equal((await call(st,'macro',request)).resumed,null);
 assert.equal((await call(st,'fred',request)).resumed,null);
});
test('short symbols and phrases retrieve relevant passages without substring matches',()=>{
 const files=[{name:'a.txt',text:'Unique questions about that session.'},{name:'b.txt',text:'NQ sweep then reclaim'},{name:'c.txt',text:'NQ sweep then reclaim'}];
 assert.deepEqual(C.selectEvidence(files,'show my NQ sweep').map(x=>x.file),['b.txt']);
 assert.deepEqual(C.selectEvidence(files,'ES'),[]);
 assert.deepEqual(C.selectEvidence(files,'what are my files'),[]);
});
test('local pet answers are read-only and scoped to exact requests',()=>{
 const window={};
 require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../assets/companion-library.js'),'utf8'),{window});
 const ask=window.AureumCompanionLibrary.quickAnswer;
 assert.match(ask('What can you see?',{page:'Markets',market:'Gold',quote:'Displayed 100'}),/Gold.*Displayed 100/);
 assert.equal(ask('last backtest',{tester:true,result:'Settings changed since this run.'}),'Settings changed since this run.');
 assert.equal(ask('my setup',{tester:true,setup:'Risk 0.25%'}),'Risk 0.25%');
 assert.equal(ask('last backtest',{page:'Markets'}),null);
 assert.equal(ask('show my setup and run it',{tester:true}),null);
});
