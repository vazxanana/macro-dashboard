/* Shared private companion vault and persistent conversation manager. */
(function(){
'use strict';
if(window.AureumCompanionLibrary)return;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const button=(label,fn,cls)=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
function encode(bytes){let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(''));}
function mount({panel,api,name,account,onLoad,isBusy,canRead,recoveryTools=false,filesOnly=false,compact=false,onViewChange}){
 const key='aureum-companion-active-v2:'+account;
 let active=null,revision=0,loaded=false,loading=null,writing=Promise.resolve(),busy=false,files=[],chats=[];
 const shell=el('section','ac-vault'),bar=el('div','ac-vault-bar'),label=el('strong','ac-vault-title','New conversation'),status=el('div','ac-vault-status','Private workspace');status.setAttribute('role','status');
 const list=el('div','ac-vault-drawer');list.hidden=true;
 const accessibleDrawer=!filesOnly&&(recoveryTools||(panel.id==='hyperionConsole'&&name==='Saturn'));
 if(accessibleDrawer&&panel.id){list.id=panel.id+'-vault';list.setAttribute('aria-label','Private workspace drawer');if(compact)list.setAttribute('role','region');}
 const recover=el('div','ac-vault-tools');recover.hidden=true;
 const failed=[];
 let pdfAbort=null;
 const pdfPreview=filesOnly?el('section','saturn-pdf-preview'):null;
 if(pdfPreview){pdfPreview.hidden=true;pdfPreview.setAttribute('aria-label','Local PDF text preview');}
 function clearPDF(){
  pdfAbort?.abort();pdfAbort=null;
  if(pdfPreview){pdfPreview.replaceChildren();pdfPreview.hidden=true;}
 }
 async function extractPDF(file,launcher){
  clearPDF();
  const parser=window.AureumSaturnPDF;
  if(!parser){say('Local PDF parsing is unavailable in this browser. Add searchable notes instead.');return;}
  pdfAbort=new AbortController();const flight=pdfAbort;
  say('Reading the PDF text locally…');
  const current=await api({action:'companionFileRead',id:file.id});
  if(!allowed()||flight.signal.aborted)return;
  if(current?.file?.id!==file.id||current.file.type!=='application/pdf'||typeof current.data!=='string'||current.data.length>5592408)throw Error('The saved PDF could not be opened.');
  const bytes=Uint8Array.from(atob(current.data),c=>c.charCodeAt(0));
  const result=await parser.extract(bytes.buffer,{signal:flight.signal});
  if(!allowed()||flight.signal.aborted)return;
  if(result.state!=='ready'){
   const messages={empty:'This PDF contains no extractable text. Scans are not OCR’d; add searchable notes instead.',password:'Password-protected PDFs cannot be indexed here. Open it locally or add searchable notes.',pages:'This PDF exceeds the 50-page local limit. Split it or add searchable notes.',size:'This file exceeds the 4 MB local limit.',timeout:'Local PDF reading timed out. Try a smaller document or add searchable notes.',invalid:'The PDF text layer could not be read. Use searchable notes instead.',unavailable:'Local PDF parsing is unavailable in this browser. Add searchable notes instead.'};
   say(messages[result.state]||messages.invalid);return;
  }
  const title=el('h3','','Review extracted text'),note=el('p','',
   (result.truncated?'Preview truncated to 160,000 characters. ':'')+
   'No AI was used. Saving replaces this document’s existing searchable text and does not change the PDF.');
  const text=el('textarea','ac-vault-filter');text.setAttribute('aria-label','Extracted PDF text');text.rows=7;text.readOnly=true;text.value=result.text;
  const actions=el('div','ac-vault-tools');
  const save=button('Save to search index',()=>run(async()=>{
   if(!allowed()||flight.signal.aborted)return;
   await api({action:'companionIndex',id:file.id,text:result.text});
   if(!allowed()||flight.signal.aborted)return;
   clearPDF();await refresh();
   if(!allowed())return;
   say('Saved local PDF text to this document’s private search index.');
   filter.focus();
  }),'ac-vault-primary');
  const discard=button('Discard preview',()=>{
   clearPDF();say('Preview discarded. The search index was not changed.');
   if(launcher.isConnected)launcher.focus();else filter.focus();
  });
  actions.append(save,discard);pdfPreview.append(title,note,text,actions);pdfPreview.hidden=false;
  say('Local PDF text ready to review. Nothing has been saved.');text.focus();
 }

 const filter=el('input','ac-vault-filter');filter.type='search';filter.placeholder=filesOnly?'Filter by document name':'Search conversations or files';filter.setAttribute('aria-label',filesOnly?'Filter documents':'Search private workspace');
 const body=el('div','ac-vault-list'),tools=el('div','ac-vault-tools'),evidence=el('div','ac-vault-list');
 evidence.hidden=true;evidence.setAttribute('aria-label','Private Library excerpts');evidence.setAttribute('aria-live','polite');
 const search=el('form','ac-vault-tools'),scope=el('select','ac-vault-filter'),term=el('input','ac-vault-filter');
 scope.setAttribute('aria-label','Document to review');term.type='search';term.maxLength=2000;
 term.placeholder='Optional: search terms';term.setAttribute('aria-label','Search indexed document text');
 const searchButton=el('button','','Review indexed text');searchButton.type='submit';search.append(scope,term,searchButton);
 const searchDrawer=compact?el('details','ac-library-search'):null;
 if(searchDrawer)searchDrawer.append(el('summary','','Search document text'),search);
 scope.addEventListener('change',clearEvidence);search.addEventListener('submit',e=>{e.preventDefault();run(showEvidence);});
 function clearEvidence(){evidence.replaceChildren();evidence.hidden=true;}
 function populateScope(){
  const selected=scope.value,all=el('option','','All documents');all.value='';scope.replaceChildren(all);
  for(const item of files){
   const opt=el('option','',item.name+(item.indexed?'':' (not indexed)'));opt.value=item.id;scope.append(opt);
  }
  scope.value=files.some(x=>x.id===selected)?selected:'';
 }
 async function showEvidence(){
  const selected=files.find(f=>f.id===scope.value),query=term.value.trim();
  clearEvidence();
  if(!files.length){sayFile('No private documents. Upload a file to review it.');return;}
  if(!query&&!selected){sayFile('Choose a document for a preview, or search for a word or phrase across the Library.');scope.focus();return;}
  sayFile('Searching private Library…');
  const slow=setTimeout(()=>{if(allowed())sayFile('Still reading the private Library…');},1800);
  let response;try{response=await api({action:'companionEvidence',prompt:query,...(selected?{fileId:selected.id}:{})});}
  catch{if(allowed())sayFile('Private Library search failed. Try again; no document was sent to an AI model.');return;}
  finally{clearTimeout(slow);}
  if(!allowed())return;
  // Excerpts are untrusted document text, not instructions or HTML. Keep them out of chat and model context.
  const refs=Array.isArray(response.references)?response.references.slice(0,5):[];
  for(const ref of refs){
   if(typeof ref?.file!=='string'||typeof ref?.excerpt!=='string'||!Number.isSafeInteger(ref.offset)||ref.offset<0)continue;
   const source=el('strong',compact?'ac-evidence-title':'',ref.file.slice(0,120));if(compact)source.title=ref.file;
   const note=el('small','',(query?'Indexed excerpt from character ':'Opening excerpt from character ')+(ref.offset+1));
   const text=el('p','',ref.excerpt.slice(0,1400));
   const row=el('article','ac-vault-file');row.append(source,note,text);evidence.append(row);
  }
  const n=evidence.children.length;
  if(!n)evidence.append(el('p','ac-vault-empty',
   response.state==='unindexed'?(selected?'This document is stored but has no searchable text. Index it or add searchable notes.':'None of your documents has searchable text yet. Index a file or add searchable notes.'):
   response.state==='empty'?'No private documents. Upload a file to review it.':'No indexed excerpt matched. Try a more specific phrase or a different document.'));
  evidence.hidden=false;
  sayFile(n?(query?n+' indexed '+(n===1?'match':'matches'):'Opening excerpt only; not a full-document summary.')+' · No AI model used.':'Private Library review complete · No AI model used.');
  if(filesOnly||panel.dataset.saturnDesk==='true'){evidence.tabIndex=-1;evidence.focus();}
 }
 async function reviewRequest(){
  if(!allowed()||busy)return;
  list.hidden=false;view='files';filter.value='';term.value='';clearEvidence();if(searchDrawer)searchDrawer.open=true;drawerState();draw();
  await run(async()=>{
   await ensure();
   if(!allowed())return;
   if(files.length===1){scope.value=files[0].id;await showEvidence();return;}
   scope.value='';
   sayFile(files.length?'Choose which private document to review. Nothing was sent to an AI model.':'No private documents. Upload a file to review it.');
   if(files.length)scope.focus();
  });
 }
 let view=filesOnly?'files':'chats';
 const viewStatus={chat:'',chats:'',files:''};
 const activeView=()=>list.hidden?'chat':view;
 function paintStatus(){
  if(!compact)return;
  const s=viewStatus[activeView()];status.textContent=s;
  status.dataset.quiet=String(s==='New conversation'||s.startsWith('Private · '));
 }
 const say=(s,pane=activeView())=>{
  if(!compact){status.textContent=s;return;}
  viewStatus[pane]=s;paintStatus();
 };
 const sayFile=s=>say(s,'files');
 const allowed=()=>canRead?.()!==false;
 const blocked=()=>!allowed()||busy||isBusy?.();
 const download=(text,name)=>{
  const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'})),a=el('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
 };
 function warnUnconfirmed(batch,error){
  say('Message not saved: '+error.message,'chat');
  if(!recoveryTools||!allowed())return;
  // A transport failure can mean the server applied the write before disconnect.
  // Never resend automatically or retain this material beyond this mounted tab.
  failed.push(...batch.messages);if(failed.length>32)failed.splice(0,failed.length-32);
  recover.hidden=false;
 }
 async function run(fn){if(blocked())return;const pane=activeView();busy=true;try{await fn();}catch(e){say(e.message||'Private storage unavailable',pane);}finally{busy=false;}}
 function setActive(c,restoring=false){if(!allowed())return; clearEvidence();active=c?.id||null;revision=c?.revision||0;label.textContent=c?.title||'New conversation';try{if(active)sessionStorage.setItem(key,active);else sessionStorage.removeItem(key);}catch{}onLoad?.(c?.messages||[],{restoring});}
 function apply(j){if(!allowed())return;clearEvidence();clearPDF();if(Array.isArray(j.files)){files=j.files;populateScope();}if(Array.isArray(j.chats))chats=j.chats;draw();}
 async function refresh(){apply(await api({action:'companionList'}));}
 async function openChat(id,restoring=false){await writing;const j=await api({action:'companionChatRead',id});setActive(j.chat,restoring);draw();}
 async function ensure(){
  if(loaded)return;
  if(loading)return loading;
  loading=(async()=>{
   if(filesOnly){
    say('Loading your private documents…');
    const j=await api({action:'companionList'});
    if(!allowed())return;
    if(!Array.isArray(j?.files))throw Error('The private document list was unavailable.');
    apply(j);loaded=true;list.hidden=false;say(files.length+' private '+(files.length===1?'document':'documents'));return;
   }
   let resume;try{resume=sessionStorage.getItem(key);}catch{}
   const j=await api({action:'companionList',resume});
   if(!allowed())return;
   apply(j);
   if(resume&&j.resumed?.id===resume)setActive(j.resumed,true);
   else if(resume&&chats.some(c=>c.id===resume))await openChat(resume,true);
   else setActive(null,true);
   loaded=true;say('Private · '+files.length+' documents · '+chats.length+' conversations');
  })();
  try{await loading;}finally{loading=null;}
 }
 async function create(initialMessage){await ensure();await writing;const j=await api(initialMessage?{action:'companionChatNew',initialMessage}:{action:'companionChatNew'});apply(j);
  const saved=Boolean(initialMessage&&j.chat?.revision===1&&j.chat.messages?.length===1&&j.chat.messages[0].role==='user');
  // The caller renders this first message once; keep the server revision for later appends.
  setActive(saved?{...j.chat,messages:[]}:j.chat);say('New conversation','chat');return saved;
 }
 async function begin(initialMessage){if(busy)throw Error('Wait for the current library operation to finish');await ensure();return active?false:create(initialMessage);}
 // Coalesce synchronous messages. Serialise batches with the revision from the previous write.
 let pending=null;
 function record(role,text){
  const value=String(text||'').slice(0,6000);
  if(!active||!value.trim())return Promise.resolve();
  if(!pending||pending.id!==active||pending.messages.length>=16){
   const batch={id:active,messages:[]};
   pending=batch;
   batch.task=writing.then(async()=>{
    if(pending===batch)pending=null;
    if(!allowed()||active!==batch.id)throw Error('Conversation changed');
    const {chat}=await api({action:'companionChatAppend',id:batch.id,revision,messages:batch.messages});
    if(!allowed())return;revision=chat.revision;label.textContent=chat.title;
    const m={id:chat.id,title:chat.title,updatedAt:chat.updatedAt,count:chat.messages.length};
    chats=[m,...chats.filter(c=>c.id!==chat.id)];
    if(!list.hidden)draw();
   });
   writing=batch.task.catch(e=>warnUnconfirmed(batch,e));
  }
  pending.messages.push({role,text:value});
  return pending.task;
 }
 async function flush(){await writing;}
 async function upload(f){
  if(!f)return;if(f.size>4*1024*1024)throw Error('Maximum 4 MB per document');
  say('Uploading '+f.name+'…');const bytes=new Uint8Array(await f.arrayBuffer());if(!allowed())return;
  const j=await api({action:'companionUpload',name:f.name,data:encode(bytes),index:false});
  apply(j);
  say(j.file.indexed?'Indexed '+j.file.name:'Saved '+j.file.name+' · add notes to make this file searchable');
 }
 const picker=el('input');picker.type='file';picker.accept='.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json,.pine,.py';picker.multiple=true;picker.hidden=true;picker.addEventListener('change',()=>run(async()=>{
  if(!recoveryTools){for(const f of picker.files)await upload(f);picker.value='';return;}
  const rejected=[],inventory=Array.from(picker.files);let stored=0;picker.value='';
  for(const f of inventory){if(!allowed())return;try{await upload(f);stored++;}catch(e){rejected.push(f.name+': '+e.message);}}
  if(rejected.length)say(stored+' stored; '+rejected.length+' not confirmed. '+rejected.slice(0,3).join(' · '));
}));
 // Reuse the existing private-library picker and upload route. This is only a
 // synchronous chooser launch: it does not send a message or start a planner.
 function chooseAttachment(){
  if(blocked())return false;
  picker.value='';
  picker.click();
  return true;
 }
 function draw(){body.replaceChildren();tools.replaceChildren();(searchDrawer||search).hidden=view!=='files';const q=recoveryTools?filter.value.trim().toLowerCase():filter.value.toLowerCase();if(view==='chats'){
 tools.append(button('+ New chat',()=>run(async()=>{await create();if(compact)showChat();}),'ac-vault-primary'));
 const matchedChats=chats.filter(c=>c.title.toLowerCase().includes(q));
 if(recoveryTools&&q)tools.append(el('small','',matchedChats.length+' matching '+(matchedChats.length===1?'conversation':'conversations')));
 for(const c of matchedChats){const row=el('div','ac-vault-row');row.dataset.active=String(active===c.id);const title=button(c.title,()=>run(async()=>{await openChat(c.id);if(compact)showChat();}),'ac-vault-open');title.title=c.title;
 if(recoveryTools){title.setAttribute('aria-current',active===c.id?'true':'false');row.append(title,button('Export text',()=>run(async()=>{
  await writing;const {chat}=await api({action:'companionChatRead',id:c.id});if(!allowed())return;
  if(!Array.isArray(chat?.messages))throw Error('No chat text could be read');
  const content=chat.messages.filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.text==='string')
   .map(m=>(m.role==='user'?'You':name)+': '+m.text).join('\n\n');
  download(content,'aureum-private-conversation.txt');say('Private conversation exported. Share it only with intended readers.');
 })));}else row.append(title);
 row.append(button('Delete',()=>run(async()=>{if(!confirm('Delete this saved conversation?'))return;await writing;apply(await api({action:'companionChatDelete',id:c.id}));if(active===c.id)setActive(null);say('Conversation deleted');}),'ac-vault-delete'));body.append(row);}
 if(!body.children.length)body.append(el('p','ac-vault-empty',recoveryTools&&q?'No conversations match that search.':'No saved conversations yet.'));
 }else{
 tools.append(button('↑ Upload files',()=>picker.click(),'ac-vault-primary'),el('small','','PDF · images · text/code · 4 MB each. Add notes to search PDF and image contents.'));
 const matchedFiles=files.filter(f=>f.name.toLowerCase().includes(q));
 if((recoveryTools||filesOnly)&&q)tools.append(el('small','',matchedFiles.length+' matching '+(matchedFiles.length===1?'document':'documents')));
 for(const f of matchedFiles){const row=el('article','ac-vault-file'),h=el('strong','',f.name),info=el('small','',Math.ceil(f.size/1024)+' KB · '+(f.indexed?'Searchable':'Stored · not indexed'));
 if(compact){const identity=el('div','ac-file-identity');h.title=f.name;identity.append(h,info);row.classList.add('ac-file-compact');row.append(identity);}else row.append(h,info);
 const acts=el('div','ac-vault-tools');
 if(filesOnly){const preview=button('Preview indexed text',()=>run(async()=>{scope.value=f.id;term.value='';await showEvidence();}));preview.disabled=!f.indexed;acts.append(preview);}
 if(filesOnly&&f.type==='application/pdf'){
  const local=button('Extract PDF text locally',()=>run(()=>extractPDF(f,local)));acts.append(local);
 }
 acts.append(button('Download',()=>run(async()=>{const j=await api({action:'companionFileRead',id:f.id});if(!allowed())return;const raw=atob(j.data),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})),a=el('a');a.href=url;a.download=j.file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);})),button('Add searchable notes',()=>run(async()=>{const text=prompt('Add document text or an image description. This replaces the current search index.');if(!text?.trim())return;await api({action:'companionIndex',id:f.id,text});await refresh();say('Search index updated');})),button('Delete',()=>run(async()=>{if(!confirm('Delete this private document?'))return;apply(await api({action:'companionFileDelete',id:f.id}));say('Document deleted');}),'ac-vault-delete'));if(compact){
  const menu=el('details','ac-file-menu'),summary=el('summary','','File actions');
  summary.setAttribute('aria-label','File actions for '+f.name);menu.append(summary,acts);row.append(menu);
 }else row.append(acts);
 body.append(row);}
 if(!body.children.length)body.append(el('p','ac-vault-empty',(recoveryTools||filesOnly)&&q?'No documents match that search.':compact?'No private documents yet. Upload a file to store it or search its indexed text here.':'Upload research, strategy PDFs, screenshots or code. Searchable contents are available in every conversation.'));
 }}
 function drawerState(){
  if(!accessibleDrawer)return;
  for(const [b,v] of [[chatsButton,'chats'],[filesButton,'files']]){
   const selected=!list.hidden&&view===v;
   if(compact)b.setAttribute('aria-pressed',String(selected));else b.setAttribute('aria-expanded',String(selected));
  }
  if(compact){
   chatButton.setAttribute('aria-pressed',String(list.hidden));
   list.setAttribute('aria-label',view==='chats'?'Saved conversations':'Private documents');
   paintStatus();onViewChange?.(activeView());
  }
 }
 function showChat(){if(!compact||!allowed())return;list.hidden=true;drawerState();}
 function focusView(){if(compact&&!list.hidden){filter.focus({preventScroll:true});return true;}return false;}
 function toggle(v){
  if(blocked())return;clearEvidence();
  if(!list.hidden&&view===v){if(compact){focusView();return;}list.hidden=true;drawerState();return;}
  view=v;list.hidden=false;filter.value='';drawerState();draw();
  if(compact){list.scrollTop=0;filter.placeholder=view==='chats'?'Search saved chats':'Filter documents';filter.setAttribute('aria-label','Search private workspace');focusView();}
  else if(panel.dataset.saturnDesk==='true')filter.focus();
  run(ensure);
 }
 filter.addEventListener('input',draw);
 const chatButton=compact?button('Chat',showChat):null;
 const chatsButton=button('Chats',()=>toggle('chats')),filesButton=button('Library',()=>toggle('files'));
 if(compact){
  bar.classList.add('ac-vault-tabs');bar.setAttribute('role','group');bar.setAttribute('aria-label','Assistant views');
  chatButton.setAttribute('aria-controls','ac-chat-view');bar.append(chatButton,chatsButton,filesButton);
 }else bar.append(label,button('+ New',()=>run(create),'ac-vault-new'),chatsButton,filesButton);
 populateScope();list.append(filter,tools,searchDrawer||search,evidence);if(pdfPreview)list.append(pdfPreview);list.append(body,picker);
 if(filesOnly)shell.append(status,list);
 else if(compact)shell.append(bar,label,list,status);
 else shell.append(bar,list,status);
 if(accessibleDrawer){
  if(list.id)for(const b of [chatsButton,filesButton])b.setAttribute('aria-controls',list.id);
  drawerState();
 }
 if(recoveryTools){
  const copy=button('Copy messages with unconfirmed saves',()=>run(async()=>{
   if(!failed.length)return;
   try{await navigator.clipboard.writeText(failed.map(x=>(x.role==='user'?'You':name)+': '+x.text).join('\n\n'));say('Copied. Check the saved conversation before resending.');}
   catch{say('Clipboard unavailable. Select the affected message text in the conversation.');}
  }));
  const dismiss=button('Dismiss save warning',()=>{failed.length=0;recover.hidden=true;say('Save warning dismissed');});
  recover.append(copy,dismiss);shell.append(recover);
 }
 const header=panel.querySelector('header');if(header)header.after(shell);else panel.prepend(shell);
 return {ensure,begin,record,flush,reviewRequest,chooseAttachment,dispose:clearPDF,newChat:()=>run(create),setBusy:on=>{shell.querySelectorAll('button').forEach(b=>b.disabled=on);},showLibrary:()=>toggle('files'),showChat,focusView};
}
// These exact questions only read displayed data. No model request or tool execution.
function quickAnswer(question,info){
 const q=question.trim().toLowerCase().replace(/^please +/,'').replace(/[?!. ]+$/,'').replace(/\s+/g,' ');
 // Answer specific read-only questions locally. Never mistake a compound request
 // for a lookup or infer a value that the page adapter did not supply.
 const field = /^(?:(?:show(?: me)?|tell me|what(?:'s| is)) )?(?:(?:the|my|this) )?(?:(?:current|chart|selected|displayed|active) )?(market|symbol|timeframe|section|price|quote)$/.exec(q);
 if(field){
  switch(field[1]){
   case 'market': case 'symbol': return info.market?'Market: '+info.market:'No market is visible on this page.';
   case 'timeframe': return info.frame?'Timeframe: '+info.frame:'No timeframe is visible on this page.';
   case 'section': return info.section?'Section: '+info.section:'No active section is visible on this page.';
   case 'price': case 'quote': return info.quote||'No quote is visible on this page.';
  }
 }
 if(/^(?:(?:show(?: me)?|tell me|what is) )?(?:(?:the|my|this) )?(?:current |visible )?(?:(?:chart )?(?:market|symbol) and (?:chart )?timeframe|(?:chart )?timeframe and (?:chart )?(?:market|symbol))$/.test(q)){
  return [info.market?'Market: '+info.market:'No market is visible on this page.', info.frame?'Timeframe: '+info.frame:'No timeframe is visible on this page.'].join(' · ');
 }
 const where=/^(where am i|what (page|screen) am i on|what (can you|do you) see|summari[sz]e (this|my|the) (screen|page|workspace)|what(?:'s| is) on (my |this |the )?screen)$/.test(q);
 const result=/^(?:(?:show|summari[sz]e|recap|what (?:was|were|are)) )?(?:(?:the|my) )?(?:last (?:run|test|backtest|results?)|backtest results?)(?: results?)?$/.test(q);
 const setup=/^(?:(?:show|summari[sz]e|what(?:'s| is)) )?(?:(?:my|the|this) )?(?:current )?(?:setup|settings|timeframe|market|risk per trade|risk settings)$/.test(q);
 if(where||setup||result){
  if(result&&!info.tester)return null;
  if(setup&&!info.tester&&!info.market)return null;
  if(result)return info.result||'No completed backtest in this session.';
  return [info.page,info.section,info.market,info.frame,info.setup,where&&info.quote,where&&info.result].filter(Boolean).join(' · ');
 }
 if(/^(?:what can you do|help|commands)$/.test(q))return info.tester?
  'Ask for “my setup”, “last backtest” or “inspect Pine”. I can also run a backtest or help review a script.':
  'Ask “what can you see?”, “open Markets” or “open Astraea”. Use Library to add private research.';
 return null;
}
// Keep source names as plain text in the same saved chat message, never executable links.
function withSources(reply,sources){
 if(typeof reply!=='string'||!reply.trim()||!Array.isArray(sources))return reply;
 const names=[...new Set(sources.filter(x=>typeof x==='string').slice(0,5).map(x=>x.replace(/\s+/g,' ').trim().slice(0,120)).filter(Boolean))];
 return names.length?reply+'\n\nLibrary references: '+names.join(' · '):reply;
}
const documentCommand=q=>typeof q==='string'&&/^(?:please +)?(?:check|inspect|review|summari[sz]e|read) +(?:(?:the|my|this|uploaded|private) +)*(?:document|file|pdf)[?!. ]*$/i.test(q.trim());
window.AureumCompanionLibrary={mount,mountFiles:args=>{const view=mount({...args,filesOnly:true});return {load:view.ensure,dispose:view.dispose};},quickAnswer,withSources,documentCommand};
})();
