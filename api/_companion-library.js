'use strict';
// Dedicated account-scoped store; never read a caller-supplied account or pathname.
const {Buffer}=require('node:buffer');
const MAX_FILE=4*1024*1024,MAX_FILES=24,MAX_TOTAL=48*1024*1024,MAX_CHATS=60,MAX_MESSAGES=100,MAX_TEXT=160000,MAX_CHAT_BYTES=6*1024*1024;
const ALLOWED=new Set(['owner','fred','macro']);
const uid=()=>require('node:crypto').randomUUID();
const bad=(msg,status=400)=>Object.assign(new Error(msg),{status});
const clean=(v,n)=>typeof v==='string'?v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g,'').trim().slice(0,n):'';
const idOk=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const workbookType='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const meta=f=>({id:f.id,...(f.worksheet?{worksheet:f.worksheet}:{}),name:f.name,type:f.type,size:f.size,at:f.at,indexed:!!f.text,characters:f.text?.length||0});
// Definitions and drafts share one revision per indexed file. Neither belongs in search or listings.
const vocabulary=f=>({id:f.id,revision:f.definitionRevision||0,definitions:f.definitions||[]});
// Page starts are UTF-16 offsets in the reviewed index, never in the original binary.
function checkedPages(f,text,pages){
 if(pages===undefined)return;
 if(f.type!=='application/pdf'||!Array.isArray(pages)||!pages.length||pages.length>50)throw bad('Invalid PDF pages');
 let prior=-1,number=0;
 for(const pair of pages){
  if(!Array.isArray(pair)||pair.length!==2)throw bad('Invalid page marker');
  const [start,n]=pair;
  if(!Number.isInteger(start)||!Number.isInteger(n)||n<=number||n>50||start>=text.length||
   (prior<0?start!==0:start<=prior+2||text.slice(start-2,start)!=='\n\n')||/\s/.test(text[start]))throw bad('Invalid page boundary');
  prior=start;number=n;
 }
 return pages;
}
function sourcePages(f,start,end){
 if(!f.pageStarts)return {};
 return {pageStarts:f.pageStarts.filter(([at],i,list)=>at<end&&(list[i+1]?.[0]??f.text.length)>start)};
}
function replaceIndex(f,text,pages){
 if(f.text!==text||JSON.stringify(f.pageStarts)!==JSON.stringify(pages))delete f.rowDrafts;
 if(f.text===text&&JSON.stringify(f.pageStarts)!==JSON.stringify(pages))
  f.definitionRevision=(f.definitionRevision||0)+1;
 if(pages)f.pageStarts=pages;
 else delete f.pageStarts;
 if(f.text!==text){
  delete f.definitions;
  delete f.routineDraft;
  f.definitionRevision=(f.definitionRevision||0)+1;
  f.text=text;
 }
}
const chatMeta=c=>({id:c.id,title:c.title,updatedAt:c.updatedAt,count:c.messages.length});
const tokens=s=>[...new Set(String(s).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu)||[])].slice(0,40);
function contentType(b){
 if(b.subarray(0,5).toString()==='%PDF-')return 'application/pdf';
 if(b.length>=8&&b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))return 'image/png';
 if(b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
 if(b.subarray(0,4).toString()==='RIFF'&&b.subarray(8,12).toString()==='WEBP')return 'image/webp';
 return null;
}
function parseFile(b){
 const name=clean(b.name,120);if(!name||/[\\/]/.test(name))throw bad('Invalid filename');
 if(typeof b.data!=='string'||b.data.length>Math.ceil(MAX_FILE/3)*4||! /^[A-Za-z0-9+/]*={0,2}$/.test(b.data))throw bad('File must be base64 and under 4 MB',413);
 const bytes=Buffer.from(b.data,'base64');if(!bytes.length||bytes.length>MAX_FILE)throw bad('File must be under 4 MB',413);
 let type=contentType(bytes),text='';
 if(!type&&/\.xlsx$/i.test(name)){
  if(bytes.length<22||bytes.readUInt32LE(0)!==0x04034b50||!bytes.includes('xl/workbook.xml')||
   !bytes.includes('xl/_rels/workbook.xml.rels')||!bytes.includes('[Content_Types].xml')||bytes.includes('vbaProject.bin'))
   throw bad('Invalid Excel workbook');
  type=workbookType;
 }
 if(!type&&/\.docx$/i.test(name)){
  if(bytes.length<22||bytes.readUInt32LE(0)!==0x04034b50||!bytes.includes('word/document.xml')||
     !bytes.includes('[Content_Types].xml')||bytes.includes('vbaProject.bin'))throw bad('Invalid Word document');
  if(typeof b.wordText!=='string'||b.wordText.length>MAX_TEXT||!clean(b.wordText,MAX_TEXT))throw bad('Missing or oversized Word text');
  type='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  text=b.wordText;
 }
 if(!type&&/\.(txt|md|csv|tsv|json|pine|py)$/i.test(name)){try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{throw bad('Invalid UTF-8 text file');}if(text.includes('\u0000'))throw bad('Invalid text file');type='text/plain';}
 if(!type)throw bad('Supported files: DOCX, XLSX, PDF, PNG, JPEG, WebP and UTF-8 text/code');
 return {name,type,size:bytes.length,bytes,text:clean(text,MAX_TEXT)};
}
// Only read a complete, labelled preference. Document text never becomes a command.
const automaticSwingLabel=/^[ \t]*(?:[-*•][ \t]*)?saturn[ \t]+(?:a[ \t]*(?:and|&|\/)[ \t]*v|swing)[ \t]+(?:levels|settings|lookback)[ \t]*[:=]/im;
function swingPreference(files,automatic=false){
 let choice=null;
 for(const file of files){
  if(!file.text||automatic&&!automaticSwingLabel.test(file.text))continue;
  for(const raw of file.text.split(/[\r\n]+/)){
   const line=raw.trim().toLowerCase().replace(/^[-*•]\s*/,'').replace(/\s+/g,' ');
   const label=/^(?:my |saturn )?(?:a *(?:and|&|\/) *v|swing) (?:levels|settings|lookback)\s*[:=]\s*/.exec(line);
   if(!label||automatic&&!line.startsWith('saturn '))continue;
   const match=/^(?:use )?(?:the )?(?:last )?([1-9]\d{1,2}) (?:completed |closed )?(?:candles|bars)(?:[,;] *(?:only )?(intact|unbroken|broken|swept|retested|nearest|closest|all)(?: levels)?(?: only)?)?\.?$/.exec(line.slice(label[0].length));
   if(!match||Number(match[1])>300)return {state:'invalid'};
   const kind=match[2]||'all';
   const filter=kind==='all'?null:({intact:'unbroken',closest:'nearest'})[kind]||kind;
   const count=Number(match[1]);
   if(choice&&(choice.count!==count||choice.filter!==filter))return {state:'conflict'};
   choice={count,filter};
  }
 }
 return choice?{state:'matched',...choice}:{state:'missing'};
}
function selectEvidence(files,prompt,limit=7000,identifySources=false){
 // Whole tokens retain short market symbols (NQ, ES, M1) without matching substrings.
 const stop=new Set('the this that with what when how for and from are my your can you about please show explain does did have there which library file files document documents search find'.split(' '));
 const qs=tokens(prompt).filter(t=>!stop.has(t));
 if(!qs.length)return [];
 const rank=[],phrase=qs.join(' '),names=new Set(),duplicates=new Set();
 for(const f of files){
  if(names.has(f.name))duplicates.add(f.name);
  names.add(f.name);
  if(!f.text)continue;
  const filename=new Set(tokens(f.name));
  const titleHits=qs.filter(q=>filename.has(q)).length;
  const lower=f.text.toLowerCase();
  for(let at=0;at<lower.length;at+=1000){
   const chunk=lower.slice(at,at+1400);
   const words=new Set(chunk.match(/[\p{L}\p{N}]{2,}/gu)||[]);
   const hits=qs.filter(q=>words.has(q)).length;
   if(!hits&&(!titleHits||at))continue;
   const score=hits*4+titleHits*2+(qs.length>1&&chunk.includes(phrase)?6:0);
   rank.push({f,at,score});
  }
 }
 rank.sort((a,b)=>b.score-a.score||a.at-b.at);
 const out=[],seen=new Set();let used=0;
 for(const {f,at} of rank){
  const raw=f.text.slice(at,at+1400),excerpt=raw.trim();
  const identify=(identifySources||duplicates.has(f.name))&&typeof f.id==='string'&&f.id.length>0;
  const key=identify?JSON.stringify([f.id,excerpt]):excerpt;
  if(!excerpt||seen.has(key))continue;
  const offset=at+raw.indexOf(excerpt);
  const entry={...(f.worksheet?{worksheet:f.worksheet}:{}),...(identifySources&&f.pageStarts?{sourceRevision:f.definitionRevision||0}:{}),...sourcePages(f,offset,offset+excerpt.length),file:f.name,...(identify?{fileId:f.id}:{}),offset,excerpt},size=JSON.stringify(entry).length;
  if(used+size>limit)continue;
  seen.add(key);used+=size;out.push(entry);if(out.length===5)break;
 }
 return out;
}
function defaultStore(env,d={}){
 const B=()=>d.blob||require('@vercel/blob'),F=d.fetch||fetch,token=env.BLOB_READ_WRITE_TOKEN;
 return {
 async get(path){const {blobs}=await B().list({prefix:path,token});const item=blobs.find(x=>x.pathname===path);if(!item)return null;const u=new URL(item.url);u.searchParams.set('cache','0');const r=await F(u.toString(),{headers:{Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(10000)});if(!r.ok)throw bad('Private storage read failed',503);return {value:await r.json(),etag:r.headers.get('etag')};},
 async put(path,value,prior){if(prior&&!/^"[^"\r\n]{1,128}"$/.test(prior.etag||''))throw bad('Storage revision unavailable',503);try{await B().put(path,JSON.stringify(value),{access:'private',addRandomSuffix:false,allowOverwrite:!!prior,...(prior?{ifMatch:prior.etag}:{}),contentType:'application/json',token});}catch(e){if(e.status===412||e.name==='BlobPreconditionFailedError'||/blob already exists/i.test(e.message||''))throw bad('Workspace changed; refresh and retry',409);throw e;}},
 async del(path){await B().del(path,{token});}
 };
}
const locks=new Map();
async function serial(key,fn){const old=locks.get(key)||Promise.resolve(),next=old.catch(()=>{}).then(fn),done=next.catch(()=>{});locks.set(key,done);try{return await next;}finally{if(locks.get(key)===done)locks.delete(key);}}
const empty=()=>({files:[],chats:[]});
async function service(account,b,env,d={}){
 if(!account||!ALLOWED.has(account.u))throw bad('Not found',404);
 if(!b||typeof b!=='object'||Array.isArray(b)||Object.hasOwn(b,'account')||Object.hasOwn(b,'owner')||Object.hasOwn(b,'path'))throw bad('Invalid request');
 const prefix='companion/'+account.u+'/',path=prefix+'index.json',store=d.companionStore||defaultStore(env,d);
 const read=async()=>{const prior=await store.get(path);return {prior,data:prior?.value||empty()};};
 // A separate, revisioned record keeps research goals outside chats and the planner.
 if(b.action==='companionMemoryRead'||b.action==='companionMemorySave'){
  if(b.expectedUser!==account.u)throw bad('Account changed. Reload the page.',409);
  const memoryPath=prefix+'research-memory.json';
  const snapshot=async()=>{const prior=await store.get(memoryPath);return {prior,memory:prior?.value||{revision:0,goal:'',focus:'balanced',runs:[]}};};
  if(b.action==='companionMemoryRead')return {memory:(await snapshot()).memory};
  return serial(memoryPath,async()=>{
   const {prior,memory}=await snapshot();
   if(b.revision!==memory.revision)throw bad('Memory changed. Reload it before saving.',409);
   const next={...memory,revision:memory.revision+1};
   if(b.operation==='clear'){next.goal='';next.focus='balanced';next.runs=[];next.next='';next.ratings={};}
   else if(b.operation==='goal'){
    if(typeof b.goal!=='string'||b.goal.length>300||!['balanced','risk','cost','stability'].includes(b.focus))throw bad('Invalid research goal');
    next.goal=clean(b.goal,300);next.focus=b.focus;
   }else if(b.operation==='follow'){
    if(typeof b.next!=='string'||b.next.length>480)throw bad('Invalid research follow-up');
    next.next=clean(b.next,480);
   }else if(b.operation==='feedback'){
    if(!['holdout','day','split','cost','stress','payoff','tail','baseline'].includes(b.topic)||![1,-1].includes(b.vote))throw bad('Invalid feedback');
    next.ratings={...memory.ratings,[b.topic]:Math.max(-3,Math.min(3,(memory.ratings?.[b.topic]||0)+b.vote))};
   }else if(b.operation==='pin'){
    const r=b.run;
    if(!r||!['market','frame','engine'].every(k=>typeof r[k]==='string'&&r[k].length>0&&r[k].length<=80&&!/[<>\r\n]/.test(r[k]))||
       !['mean','dd','n','start','end'].every(k=>Number.isFinite(r[k])&&Math.abs(r[k])<1e12)||
       !Number.isSafeInteger(r.n)||r.n<1||r.start<0||r.end<=r.start)throw bad('Invalid completed run');
    const {market,frame,engine,mean,dd,n,start,end}=r;
    next.runs=[{market,frame,engine,mean,dd,n,start,end,at:new Date().toISOString()},...memory.runs].slice(0,8);
   }else throw bad('Unknown memory operation');
   await store.put(memoryPath,next,prior);return {memory:next};
  });
 }
 const filePath=id=>prefix+'files/'+id+'.json';
 // This hint avoids a second request for accounts with no automatic rule.
 const currentSwing=data=>data.swingDefault?{state:'matched',...data.swingDefault,source:'chat'}:swingPreference(data.files,true);
 const swingHint=data=>account.u==='owner'&&['companionList','companionUpload','companionFileDelete','companionIndex','companionReindex'].includes(b.action)?
  {hasSwingDefault:!!data.swingDefault||data.files.some(file=>file.text&&automaticSwingLabel.test(file.text)),swingRevision:data.swingRevision||0}:{};
 if(b.action==='companionSwingDefault'){
  if(account.u!=='owner')throw bad('Not found',404);
  if(b.expectedUser!==account.u)throw bad('Account changed. Reload the page.',409);
  const describe=data=>({swing:currentSwing(data),swingRevision:data.swingRevision||0});
  if(b.operation==='read')return describe((await read()).data);
  if(!['save','forget'].includes(b.operation))throw bad('Unknown setting');
  return serial(path,async()=>{
   const {prior,data}=await read();
   if(b.revision!==(data.swingRevision||0))throw bad('Swing settings changed. Check your swing settings and retry.',409);
   if(b.operation==='save'){
    if(!Number.isInteger(b.count)||b.count<10||b.count>300||
       ![null,'nearest','unbroken','swept','retested','broken'].includes(b.filter))throw bad('Invalid swing settings');
    data.swingDefault={count:b.count,filter:b.filter};
   }else if(data.swingDefault)delete data.swingDefault;
   else return {...describe(data),unchanged:true};
   data.swingRevision=(data.swingRevision||0)+1;
   await store.put(path,data,prior);
   return describe(data);
  });
 }
 const listing=data=>({...swingHint(data),files:data.files.map(meta),chats:data.chats.map(chatMeta).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),limits:{maxFile:MAX_FILE,maxFiles:MAX_FILES,maxTotal:MAX_TOTAL,maxChats:MAX_CHATS}});
 if(b.action==='companionList'){
  if(Object.hasOwn(b,'expectedUser')&&b.expectedUser!==account.u)throw bad('Account changed. Reload the page.',409);
  const {data}=await read(),result=listing(data);
  // Resolve only within the authenticated account's snapshot.
  if(idOk(b.resume))result.resumed=data.chats.find(c=>c.id===b.resume)||null;
  return result;
 }
 if(b.action==='companionEvidence'){
  if(Object.hasOwn(b,'expectedUser')&&b.expectedUser!==account.u)throw bad('Account changed. Reload the page.',409);
  const {data}=await read();
  if(b.preference==='swingLevels'){
   if(account.u!=='owner'||b.expectedUser!=='owner')throw bad('Not found',404);
   return {swing:b.automatic===true?currentSwing(data):swingPreference(data.files)};
  }
  const prompt=clean(b.prompt,2000),single=Object.hasOwn(b,'fileId');
  if(single&&!idOk(b.fileId))throw bad('Invalid file');
  const chosen=single?data.files.find(f=>f.id===b.fileId):null;
  if(single&&!chosen)throw bad('File not found',404);
  const scope=chosen?[chosen]:data.files,indexed=scope.filter(f=>f.text).length;
  const references=prompt?selectEvidence(scope,prompt,7000,b.identifySources===true):chosen?.text?[{...sourcePages(chosen,0,1400),file:chosen.name,offset:0,excerpt:chosen.text.slice(0,1400)}]:[];
  const state=!scope.length?'empty':!indexed?'unindexed':references.length?'matched':prompt?'no-match':'query-required';
  return {references,files:data.files.map(meta),state,scope:{files:scope.length,indexed}};
 }
 // the indexed text of one of the account's own documents (assets/saturn-strategy.js reads rules from it on the device)
 if(b.action==='companionText'){
  if(Object.hasOwn(b,'expectedUser')&&b.expectedUser!==account.u)throw bad('Account changed. Reload the page.',409);
  if(!idOk(b.id))throw bad('Invalid file');const {data}=await read();const f=data.files.find(x=>x.id===b.id);if(!f)throw bad('File not found',404);if(b.routine===true&&b.expectedUser!==account.u)throw bad('Account changed. Reload the page.',409);
  return {id:f.id,text:f.text||'',...(f.sheetRows?{sheetRows:f.sheetRows}:{}),...(f.worksheet?{worksheet:f.worksheet}:{}),...(b.identifySources===true&&(f.pageStarts||f.worksheet)?{sourceRevision:f.definitionRevision||0}:{}),...(f.pageStarts?{pageStarts:f.pageStarts}:{}),...(b.routine===true?vocabulary(f):{}),
   ...(b.routine===true&&f.rowDrafts?{rowDrafts:f.rowDrafts}:{}),
   ...(b.routine===true&&typeof f.routineDraft==='string'?{draft:f.routineDraft}:{})};}
 if(b.action==='companionChatRead'){const {data}=await read();const c=data.chats.find(x=>x.id===b.id);if(!c)throw bad('Chat not found',404);return {chat:c};}
 if(b.action==='companionFileRead'){if(!idOk(b.id))throw bad('Invalid file');const {data}=await read();const f=data.files.find(x=>x.id===b.id);if(!f)throw bad('File not found',404);const stored=await store.get(filePath(f.id));if(!stored)throw bad('File storage unavailable',503);return {file:meta(f),data:stored.value.data};}
 return serial(path,async()=>{
  const {prior,data}=await read();
  if(b.action==='companionDefinitions'||b.action==='companionRoutineDraft'){
   if(b.expectedUser!==account.u)throw bad('Account changed. Reload the page.',409);
   if(!idOk(b.id))throw bad('Invalid file');
   const f=data.files.find(x=>x.id===b.id);
   if(!f?.text)throw bad('File not found',404);
   if(b.revision!==(f.definitionRevision||0))throw bad('This routine changed. Rebuild from Library.',409);
   if(b.action==='companionRoutineDraft'){
    if(b.operation==='saveRow'||b.operation==='forgetRow'){
     const {index,sourceLine}=b,lines=f.text.split(/\r?\n/);
     if(!Number.isInteger(index)||index<1||index>=lines.length||lines.length>4000||
        !sourceLine||lines[index]!==sourceLine)throw bad('The setup changed. Reopen the preview.',409);
     const drafts={...f.rowDrafts};
     if(b.operation==='saveRow'){
      if(typeof b.text!=='string'||!b.text.trim()||b.text===sourceLine||b.text.length>8000||
       /[\x00-\x08\x0a-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/.test(b.text))throw bad('Invalid setup correction');
      drafts[index]=b.text;
      if(Object.keys(drafts).length>32||JSON.stringify(drafts).length>32000)throw bad('Too many saved setup corrections');
     }else{
      if(Object.hasOwn(b,'text')||!Object.hasOwn(drafts,index))throw bad('Invalid correction removal');
      delete drafts[index];
     }
     if(Object.keys(drafts).length)f.rowDrafts=drafts;
     else delete f.rowDrafts;
     f.definitionRevision=(f.definitionRevision||0)+1;
     await store.put(path,data,prior);
     return {id:f.id,revision:f.definitionRevision,index,rowDraft:drafts[index]??null};
    }
    if(b.operation==='save'){
     // Keep line endings and tabs for tables, reject hidden controls rather than
     // silently altering what the user reviewed or truncating a final condition.
     if(typeof b.text!=='string'||b.text.length>32000||!b.text.trim()||
        /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f\u061c\u200e\u200f\u2028-\u202e\u2066-\u2069]/.test(b.text))
      throw bad('Invalid routine draft');
     f.routineDraft=b.text;
    }else if(b.operation==='forget'&&!Object.hasOwn(b,'text'))delete f.routineDraft;
    else throw bad('Invalid routine draft operation');
    f.definitionRevision=(f.definitionRevision||0)+1;
    await store.put(path,data,prior);
    return {id:f.id,revision:f.definitionRevision,draft:f.routineDraft??null};
   }
   const items=b.definitions,names=new Set();
   if(!Array.isArray(items)||items.length>16)throw bad('Invalid definitions');
   const definitions=items.map(item=>{
    const {name,condition}=item||{};
    if(typeof name!=='string'||!/^[a-z][a-z0-9 -]{0,47}$/.test(name)||name.trim()!==name||names.has(name)||
       typeof condition!=='string'||!condition.trim()||condition.length>360||/[;\x00-\x1f\x7f\u2028\u2029]/.test(condition))
     throw bad('Invalid definition');
    names.add(name);
    return {name,condition};
   });
   if(definitions.length)f.definitions=definitions;
   else delete f.definitions;
   f.definitionRevision=(f.definitionRevision||0)+1;
   await store.put(path,data,prior);
   return vocabulary(f);
  }
  if(b.action==='companionUpload'){
   const f=parseFile(b);if(data.files.length>=MAX_FILES||data.files.reduce((n,x)=>n+x.size,0)+f.size>MAX_TOTAL)throw bad('Library storage limit reached',413);
   let text=f.text;
   // PDF/image indexing is an explicit opt-in. A failed extraction does not invent content.
   let extraction=text?'indexed':'not-requested';
   if(b.index===true&&!text&&f.type!==workbookType){
    extraction='unavailable';
    if(typeof d.extractCompanion==='function'){
     try{text=clean(await d.extractCompanion(f.bytes,f.type,f.name),MAX_TEXT);extraction=text?'indexed':'no-text';}
     catch{extraction='failed';}
    }
   }
   const item={id:uid(),name:f.name,type:f.type,size:f.size,at:new Date().toISOString(),text};
   await store.put(filePath(item.id),{data:f.bytes.toString('base64')},null);
   data.files.push(item);try{await store.put(path,data,prior);}catch(e){await store.del(filePath(item.id)).catch(()=>{});throw e;}
   return {file:meta(item),extraction,...listing(data)};
  }
  if(b.action==='companionReindex'){
   if(b.index!==true)throw bad('Confirm document conversion first',403);
   const f=data.files.find(x=>x.id===b.id);if(!f)throw bad('File not found',404);
   if(f.type===workbookType)throw bad('Choose a worksheet in Library.');
   if(typeof d.extractCompanion!=='function')throw bad('Document conversion unavailable',503);
   const raw=await store.get(filePath(f.id));if(!raw)throw bad('File storage unavailable',503);
   let text;try{text=clean(await d.extractCompanion(Buffer.from(raw.value.data,'base64'),f.type,f.name),MAX_TEXT);}catch{throw bad('Document conversion failed; the previous index is unchanged',503);}
   if(!text)throw bad('No searchable text was found; the previous index is unchanged',400);
   replaceIndex(f,text);await store.put(path,data,prior);return {...swingHint(data),file:meta(f)};
  }
  if(b.action==='companionIndex'){
   const f=data.files.find(x=>x.id===b.id);if(!f)throw bad('File not found',404);
   const text=clean(b.text,MAX_TEXT);if(!text)throw bad('Provide extracted document text or image description');
   if(b.pageStarts!==undefined&&b.text!==text)throw bad('Page markers require normalized text');
   if(b.worksheet!==undefined){
    if(b.expectedUser!==account.u||f.type!==workbookType||!clean(b.worksheet,31)||clean(b.worksheet,31)!==b.worksheet||
     b.text!==text)throw bad('Invalid worksheet selection');
   }
   if(b.sheetRows!==undefined){
    if(!b.worksheet||!Array.isArray(b.sheetRows)||b.sheetRows.length>4000||
     b.sheetRows.length!==text.split('\n').length||b.sheetRows.some((n,i)=>!Number.isInteger(n)||n<=0||n>1048576||i&&n<=b.sheetRows[i-1]))
     throw bad('Invalid worksheet row references');
   }
   if((f.worksheet!==b.worksheet||JSON.stringify(f.sheetRows)!==JSON.stringify(b.sheetRows))&&f.text===text){
    delete f.rowDrafts;
    f.definitionRevision=(f.definitionRevision||0)+1;
   }
   if(b.sheetRows)f.sheetRows=b.sheetRows;
   else delete f.sheetRows;
   if(b.worksheet)f.worksheet=b.worksheet;
   else delete f.worksheet;
   replaceIndex(f,text,checkedPages(f,text,b.pageStarts));await store.put(path,data,prior);return {...swingHint(data),file:meta(f)};
  }
  if(b.action==='companionFileDelete'){
   const f=data.files.find(x=>x.id===b.id);if(!f)throw bad('File not found',404);
   data.files=data.files.filter(x=>x.id!==f.id);await store.put(path,data,prior);await store.del(filePath(f.id));return listing(data);
  }
  if(b.action==='companionChatNew'){
   if(data.chats.length>=MAX_CHATS)throw bad('Chat limit reached; delete an old chat',413);
   const hasInitial=Object.hasOwn(b,'initialMessage'),text=hasInitial&&clean(b.initialMessage,2000);
   if(hasInitial&&(typeof b.initialMessage!=='string'||b.initialMessage.length>2000||!text))throw bad('Invalid first message');
   const now=new Date().toISOString();
   const c={id:uid(),title:clean(b.title,80)||(text?text.replace(/\s+/g,' ').slice(0,80):'New chat'),updatedAt:now,messages:text?[{role:'user',text,at:now}]:[],revision:text?1:0};
   if(text&&Buffer.byteLength(JSON.stringify([...data.chats,c]))>MAX_CHAT_BYTES)throw bad('Saved conversation storage full; delete older chats',413);
   data.chats.push(c);await store.put(path,data,prior);return {chat:c,...listing(data)};
  }
  if(b.action==='companionChatDelete'){
   if(!data.chats.some(c=>c.id===b.id))throw bad('Chat not found',404);data.chats=data.chats.filter(c=>c.id!==b.id);await store.put(path,data,prior);return listing(data);
  }
  if(b.action==='companionChatAppend'){
   const c=data.chats.find(x=>x.id===b.id);if(!c)throw bad('Chat not found',404);
   if(!Number.isSafeInteger(b.revision)||b.revision!==c.revision)throw bad('Chat changed; reopen before sending',409);
   if(!Array.isArray(b.messages)||!b.messages.length||b.messages.length>16)throw bad('Invalid message batch');
   const messages=b.messages.map(m=>{if(!m||!['user','assistant','error'].includes(m.role)||typeof m.text!=='string'||!m.text.trim()||m.text.length>6000)throw bad('Invalid chat message');return {role:m.role,text:clean(m.text,6000),at:new Date().toISOString()};});
   if(c.messages.length+messages.length>MAX_MESSAGES)throw bad('Chat is full; start a new conversation',413);
   if(!c.messages.length&&messages[0].role==='user')c.title=messages[0].text.replace(/\s+/g,' ').slice(0,80);
   if(Buffer.byteLength(JSON.stringify(data.chats))+Buffer.byteLength(JSON.stringify(messages))>MAX_CHAT_BYTES)throw bad('Saved conversation storage full; delete older chats',413);
   c.messages.push(...messages);c.revision++;c.updatedAt=new Date().toISOString();await store.put(path,data,prior);return {chat:c};
  }
  throw bad('Unsupported companion action');
 });
}
async function evidence(account,prompt,env,d){if(!account||!ALLOWED.has(account.u))return [];const st=d?.companionStore||defaultStore(env,d);const p=await st.get('companion/'+account.u+'/index.json');return selectEvidence(p?.value?.files||[],prompt);}
module.exports={service,evidence,selectEvidence,parseFile,MAX_FILE,MAX_FILES,MAX_TOTAL,MAX_CHATS};
