import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import library from '../api/_companion-library.js';
const source=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const fn=name=>vm.runInNewContext('('+source.match(new RegExp('^ function '+name+'\\([\\s\\S]*?^ \\}','m'))[0]+')');
const request=fn('citedRoutineRequest'),verify=fn('verifiedRoutineCitation');
test('reference requests stay separate from file names and execution commands',()=>{
 for(const q of ['Build a routine from that page','Turn the cited page into a chart routine.','Could you preview a routine using this page?'])assert.ok(request(q));
 for(const q of ['Run that page','build a routine from that page and buy gold','build a routine from pages 1-3 of Gold.pdf','build a routine from that page.pdf'])assert.equal(request(q),false);
});
test('a PDF citation binds to the file, revision, quote and page boundaries',async()=>{
 const db=new Map();
 const companionStore={get:async k=>structuredClone(db.get(k)),put:async(k,value)=>db.set(k,{value:structuredClone(value),etag:'1'})};
 const call=b=>library.service({u:'owner'},b,{BLOB_READ_WRITE_TOKEN:'fixture'},{companionStore});
 const {file:{id}}=await call({action:'companionUpload',name:'Rules.pdf',data:Buffer.from('%PDF-1.7\n%%EOF').toString('base64')});
 const text='Timeframe: H4\n\nIndicators: EMA 20, RSI 14';
 const index={action:'companionIndex',id,text,pageStarts:[[0,1],[15,2]]};
 await call(index);
 const read={action:'companionText',id,expectedUser:'owner'};
 const snapshot=await call({...read,routine:true});
 const [ref]=(await call({action:'companionEvidence',prompt:'EMA',identifySources:true})).references;
 const citation={id:ref.fileId,page:2,offset:15,excerpt:text.slice(15),revision:ref.sourceRevision};
 assert.equal((await call({...read,identifySources:true})).sourceRevision,snapshot.revision);
 assert.equal(verify(citation,snapshot),true);
 for(const patch of [{id:'wrong'},{revision:99},{page:1},{offset:1},{excerpt:'SMA 99'},{offset:0,excerpt:text}]){
  assert.equal(verify({...citation,...patch},snapshot),false);
 }
 await call({...index,pageStarts:[[0,2]]});
 assert.equal(verify(citation,await call({...read,routine:true})),false);
});
