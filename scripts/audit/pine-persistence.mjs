// Run node scripts/audit/pine-persistence.mjs; all fixtures and account records are synthetic.
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import api from '../../api/tester.js';
const head='//@version=6\nindicator("Persistence probe")\nplot(close)\n//';
const fixed=(units,mark)=>head+mark.repeat(Math.floor((units-head.length)/mark.length))+' '.repeat((units-head.length)%mark.length);
const fixtures=[
 ['ascii-small',fixed(1000,'x'),200],
 ['multiline-CRLF',head.replaceAll('\n','\r\n')+' Café\n// 金📈',200],
 ['ascii-over-old-character-cap',fixed(90000,'x'),200],
 ['ascii-over-byte-budget',fixed(96*1024,'x'),400],
 ['unicode-emoji-at-cap',fixed(20000,'📈'),200],
 ['unicode-CJK-at-cap',fixed(20000,'金'),200],
 ['escaped-controls-under-unit-cap',fixed(18000,'\u0000'),400],
];
const stats=(samples)=>{
 const s=samples.slice().sort((a,b)=>a-b);
 return {medianMs:+s[Math.floor(s.length/2)].toFixed(3),maxMs:+s.at(-1).toFixed(3)};
};
const bytes=v=>Buffer.byteLength(JSON.stringify(v));
function harness(){
 const db=new Map([['owner',{}],['fred',{}]]);
 let writes=0;
 const store={get:async u=>structuredClone(db.get(u)),put:async(u,v)=>{writes++;db.set(u,structuredClone(v));}};
 async function post(body,u='owner'){
  const req={method:'POST',headers:{origin:'https://aureumdesk.co.uk',host:'aureumdesk.co.uk'},body:JSON.stringify(body)};
  const res={setHeader(){},status(code){this.code=code;return this;},json(out){this.out=JSON.parse(JSON.stringify(out));}};
  const t=performance.now();
  await api.handle(req,res,{store,deps:{},account:{u},env:{}});
  return {code:res.code,out:res.out,ms:performance.now()-t};
 }
 return {post,getWrites:()=>writes};
}
const report=[];
for(const [name,source,expect] of fixtures){
 const saveMs=[],historyMs=[];
 for(let i=0;i<8;i++){
  const h=harness(), r=await h.post({action:'pineSave',name,source});
  assert.equal(r.code,expect,name);
  if(name==='escaped-controls-under-unit-cap') assert.match(r.out.error,/96 KiB.*JSON encoding/);
  if(i)saveMs.push(r.ms);
  if(expect===200){
   const history=await h.post({action:'pineHistory',id:r.out.id});
   assert.equal(history.code,200);
   assert.equal(history.out.revisions[0].spec.source,source);
   if(i)historyMs.push(history.ms);
  } else assert.equal(h.getWrites(),0);
 }
 report.push({name,sourceUTF16Units:source.length,sourceCodePoints:[...source].length,
  sourceUTF8Bytes:Buffer.byteLength(source),serializedSpecBytes:bytes({source}),status:expect,
  save:stats(saveMs),...(historyMs.length?{history:stats(historyMs)}:{})});
}
const h=harness(), maximum=fixtures.find(([name])=>name==='unicode-CJK-at-cap')[1];
const made=await h.post({action:'pineSave',name:'archive',source:maximum});
assert.equal(made.code,200);
const id=made.out.id;
const versions=[];
for(let i=2;i<=13;i++){
 const source=maximum.slice(0,-2)+String(i).padStart(2,'0');
 const r=await h.post({action:'pineSave',name:'archive',source,id,expectedRevision:i-1});
 assert.equal(r.code,200);
 versions.push(r.ms);
}
const rows=(await h.post({action:'pineHistory',id})).out.revisions;
assert.deepEqual(rows.map(x=>x.revision),[13,12,11]);
assert.ok(bytes(rows.slice(1))<=128*1024);
assert.ok(bytes(rows)>128*1024,'The archive cap excludes the current version');
assert.equal((await h.post({action:'pineHistory',id},'fred')).code,404);
assert.equal((await h.post({action:'pineSave',name:'stale',source:maximum,id,expectedRevision:12})).code,409);
console.log(JSON.stringify({environment:'In-process Node; synthetic accounts and cloned in-memory store; not network or Cloudflare latency',
 node:process.version,repetitions:7,afterOneWarmup:true,cases:report,
 archive:{totalWrites:h.getWrites(),latestRevision:13,retainedRevisions:rows.map(x=>x.revision),archivedJSONBytes:bytes(rows.slice(1)),
  includingCurrentJSONBytes:bytes(rows),save:stats(versions)},crossAccountReads:'rejected',staleWrites:'rejected'},null,2));
