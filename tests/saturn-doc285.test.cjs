'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),C=require('../api/_companion-library');

async function fixture(){
 const records=new Map();
 let version=0;
 const companionStore={
  async get(key){return structuredClone(records.get(key)??null)},
  async put(key,value,prior){
   assert.equal(records.get(key)?.etag,prior?.etag);
   records.set(key,{etag:'"'+(++version)+'"',value:structuredClone(value)});
  },
  async del(key){records.delete(key)}
 };
 const call=(body,u='owner',extra={})=>C.service({u},body,{BLOB_READ_WRITE_TOKEN:'fixture'},{companionStore,...extra});
 const source='If strong momentum, mark demand',data=Buffer.from(source).toString('base64');
 const upload=async()=> (await call({action:'companionUpload',name:'Method.txt',data})).file.id;
 const id=await upload(),base={expectedUser:'owner',id};
 const read={...base,action:'companionText',routine:true};
 const forget={...base,action:'companionRoutineDraft',operation:'forget',revision:0};
 const save={...forget,operation:'save',text:'PrivateRule285\r\n\tDraw Fibonacci\n'};
 const defs={...base,action:'companionDefinitions',definitions:[{name:'strong momentum',condition:'RSI 14 above 60'}],revision:0};
 return {call,id,upload,source,data,read,save,forget,defs};
}

test('draft edits and forgetting keep source bytes and definitions separate from the private draft',async()=>{
 const {call,id,upload,source,data,read,save,forget,defs}=await fixture();
 await call(defs);
 assert.deepEqual(await call({...save,revision:1}),{id,revision:2,draft:save.text});
 const original={id,text:source,definitions:defs.definitions};
 assert.deepEqual(await call(read),{...original,revision:2,draft:save.text});
 assert.deepEqual(await call({action:'companionText',id}),{id,text:source});
 assert.deepEqual(await call({...read,routine:'true'}),{id,text:source});
 const second=await upload(); assert.deepEqual(await call({...read,id:second}),{id:second,text:source,revision:0,definitions:[]});
 assert.equal((await call({action:'companionFileRead',id})).data,data);
 for(const request of [{action:'companionList'},{action:'companionFileRead',id},{action:'companionEvidence',prompt:'momentum PrivateRule285'}])
  assert.doesNotMatch(JSON.stringify(await call(request)),/PrivateRule285|routineDraft/);
 assert.deepEqual(await call({...forget,revision:2}),{id,revision:3,draft:null});
 assert.deepEqual(await call(read),{...original,revision:3});
 await assert.rejects(call({...save,revision:2}),{status:409});
});

test('read, overwrite and forget require the original account and matching identity',async()=>{
 const {call,read,save,forget}=await fixture();
 await call(save);
 for(const request of [read,{...save,text:'replacement',revision:1},{...forget,revision:1}]){
  await assert.rejects(call(request,'macro'),{status:409});
  await assert.rejects(call({...request,expectedUser:'macro'},'macro'),{status:404});
  await assert.rejects(call({...request,expectedUser:undefined}),{status:409});
 }
 assert.equal((await call(read)).draft,save.text);
});

test('concurrent definitions and draft writes share one revision and the loser can retry without erasing the winner',async()=>{
 for(const reverse of [false,true]){
  const {call,read,save,defs,id,source}=await fixture();
  const requests=reverse?[defs,save]:[save,defs];
  const writes=await Promise.allSettled(requests.map(request=>call(request)));
  const lost=writes.findIndex(r=>r.status==='rejected');
  assert.equal(writes.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(writes[lost].reason.status,409);
  assert.equal((await call(read)).revision,1);
  assert.doesNotMatch(JSON.stringify(await call({...requests[lost],revision:1})),requests[lost]===defs?/PrivateRule285/:/RSI 14/);
  assert.deepEqual(await call(read),{id,text:source,draft:save.text,definitions:defs.definitions,revision:2});
 }
});

test('failed extraction preserves drafts, replacement invalidates revisions, deletion rejects stale requests',async()=>{
 const {call,read,save,forget,id}=await fixture();
 const extract=text=>call({action:'companionReindex',id,index:true},'owner',{extractCompanion:async()=>text});
 await call(save);
 await assert.rejects(extract(''));
 assert.equal((await call(read)).draft,save.text);
 await extract('Fresh method');
 assert.deepEqual(await call(read),{id,text:'Fresh method',revision:2,definitions:[]});
 await assert.rejects(call({...forget,revision:1}),{status:409});
 await call({...save,revision:2});
 await call({action:'companionIndex',id,text:'Changed rules'});
 assert.deepEqual(await call(read),{id,text:'Changed rules',revision:4,definitions:[]});
 await call({...save,revision:4});
 await call({action:'companionFileDelete',id});
 for(const request of [read,{...save,revision:5},{...forget,revision:5}])
  await assert.rejects(call(request),{status:404});
});

test('invalid operations, controls and oversized drafts cannot advance revision or truncate valid text',async()=>{
 const {call,read,save,forget}=await fixture();
 for(const text of [null,[],undefined,42,'','  \t\n','x'.repeat(31999)+'\ud83d\ude00',
  ...Array.from('\x00\x0b\x1f\x7f\x85\x9f\u061c\u200f\u2028\u2029\u202e\u2067',c=>'abc'+c+'def')])
  await assert.rejects(call({...save,text}),{status:400});
 for(const request of [{...save,id:''},{...save,operation:'delete'},{...save,operation:undefined},{...forget,text:''}])
  await assert.rejects(call(request),{status:400});
 for(const revision of [undefined,null,'0',-1,1])
  await assert.rejects(call({...save,revision}),{status:409});
 assert.equal((await call(read)).revision,0);
 const text='a'.repeat(31998)+'\ud83d\ude00';
 await call({...save,text});
 assert.equal((await call(read)).draft,text);
});


test('open a saved routine by filename without executing it',()=>{
 const src=require('node:fs').readFileSync(require.resolve('../assets/global-companion.js'),'utf8');
 const parse=new Function(src.slice(src.indexOf('function documentRoutineRequest('),src.indexOf('async function buildDocumentRoutine('))+';return documentRoutineRequest')();
 assert.equal(parse('Reopen my saved routine for Method.txt'),'Method.txt');
 assert.equal(parse('Open chart routine from file "Opening Range.pdf"'),'Opening Range.pdf');
 assert.equal(parse('Run my saved routine for Method.txt'),null);
});
