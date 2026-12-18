/* Shared private companion vault and persistent conversation manager. */
(function(){
'use strict';
if(window.AureumCompanionLibrary)return;
const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const button=(label,fn,cls)=>{const b=el('button',cls,label);b.type='button';b.addEventListener('click',fn);return b;};
function encode(bytes){let chunks=[];for(let i=0;i<bytes.length;i+=16384)chunks.push(String.fromCharCode(...bytes.subarray(i,i+16384)));return btoa(chunks.join(''));}
function mount({panel,api,name,account,onLoad,isBusy}){
 const key='aureum-companion-active-v2:'+account;
 let active=null,revision=0,loaded=false,loading=null,writing=Promise.resolve(),busy=false,files=[],chats=[];
 const shell=el('section','ac-vault'),bar=el('div','ac-vault-bar'),label=el('strong','ac-vault-title','New conversation'),status=el('div','ac-vault-status','Private workspace');status.setAttribute('role','status');
 const list=el('div','ac-vault-drawer');list.hidden=true;
 const filter=el('input','ac-vault-filter');filter.type='search';filter.placeholder='Search conversations or files';filter.setAttribute('aria-label','Search private workspace');
 const body=el('div','ac-vault-list'),tools=el('div','ac-vault-tools'),evidence=el('div','ac-vault-list');
 evidence.hidden=true;evidence.setAttribute('aria-label','Private Library excerpts');evidence.setAttribute('aria-live','polite');
 function clearEvidence(){evidence.replaceChildren();evidence.hidden=true;}
 async function showEvidence(){
  const query=prompt('Search indexed text in your private Library. No AI provider is used.');
  if(query===null||!query.trim())return;
  clearEvidence();say('Searching private Library…');
  const response=await api({action:'companionEvidence',prompt:query.trim().slice(0,2000)});
  // Excerpts are untrusted document text, not instructions or HTML. Keep them out of chat and model context.
  const refs=Array.isArray(response.references)?response.references.slice(0,5):[];
  for(const ref of refs){
   if(typeof ref?.file!=='string'||typeof ref?.excerpt!=='string'||!Number.isSafeInteger(ref.offset)||ref.offset<0)continue;
   const source=el('strong','',ref.file.slice(0,120));
   const note=el('small','','Indexed text near character '+(ref.offset+1));
   const text=el('p','',ref.excerpt.slice(0,1400));
   const row=el('article','ac-vault-file');row.append(source,note,text);evidence.append(row);
  }
  if(!evidence.children.length)evidence.append(el('p','ac-vault-empty','No matching indexed excerpts. Unindexed files are not searched.'));
  evidence.hidden=false;say('Private Library search complete.');
 }
 let view='chats';
 const say=s=>{status.textContent=s;};
 const blocked=()=>busy||isBusy?.();
 async function run(fn){if(blocked())return;busy=true;try{await fn();}catch(e){say(e.message||'Private storage unavailable');}finally{busy=false;}}
 function setActive(c,restoring=false){clearEvidence();active=c?.id||null;revision=c?.revision||0;label.textContent=c?.title||'New conversation';try{if(active)sessionStorage.setItem(key,active);else sessionStorage.removeItem(key);}catch{}onLoad?.(c?.messages||[],{restoring});}
 function apply(j){clearEvidence();if(Array.isArray(j.files))files=j.files;if(Array.isArray(j.chats))chats=j.chats;draw();}
 async function refresh(){apply(await api({action:'companionList'}));}
 async function openChat(id,restoring=false){await writing;const j=await api({action:'companionChatRead',id});setActive(j.chat,restoring);draw();}
 async function ensure(){
  if(loaded)return;
  if(loading)return loading;
  loading=(async()=>{
   let resume;try{resume=sessionStorage.getItem(key);}catch{}
   const j=await api({action:'companionList',resume});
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
  setActive(saved?{...j.chat,messages:[]}:j.chat);say('New conversation');return saved;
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
    if(active!==batch.id)throw Error('Conversation changed');
    const {chat}=await api({action:'companionChatAppend',id:batch.id,revision,messages:batch.messages});
    revision=chat.revision;label.textContent=chat.title;
    const m={id:chat.id,title:chat.title,updatedAt:chat.updatedAt,count:chat.messages.length};
    chats=[m,...chats.filter(c=>c.id!==chat.id)];
    if(!list.hidden)draw();
   });
   writing=batch.task.catch(e=>say('Message not saved: '+e.message));
  }
  pending.messages.push({role,text:value});
  return pending.task;
 }
 async function flush(){await writing;}
 async function upload(f){if(!f)return;if(f.size>4*1024*1024)throw Error('Maximum 4 MB per document');say('Uploading '+f.name+'…');const bytes=new Uint8Array(await f.arrayBuffer());const j=await api({action:'companionUpload',name:f.name,data:encode(bytes),index:!(/\.(png|jpe?g|webp)$/i.test(f.name))||confirm('Index this image with Cloudflare AI? Image conversion may use AI allowance. Cancel stores the original without indexing.')});apply(j);say(j.file.indexed?'Indexed '+f.name:'Saved '+f.name+' · extraction unavailable; add notes to make searchable');}
 const picker=el('input');picker.type='file';picker.accept='.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,.csv,.json,.pine,.py';picker.multiple=true;picker.hidden=true;picker.addEventListener('change',()=>run(async()=>{for(const f of picker.files)await upload(f);picker.value='';}));
 function draw(){body.replaceChildren();tools.replaceChildren();const q=filter.value.toLowerCase();if(view==='chats'){
 tools.append(button('+ New chat',()=>run(create),'ac-vault-primary'));
 for(const c of chats.filter(c=>c.title.toLowerCase().includes(q))){const row=el('div','ac-vault-row');row.dataset.active=String(active===c.id);const title=button(c.title,()=>run(()=>openChat(c.id)),'ac-vault-open');title.title=c.title;row.append(title,button('Delete',()=>run(async()=>{if(!confirm('Delete this saved conversation?'))return;await writing;apply(await api({action:'companionChatDelete',id:c.id}));if(active===c.id)setActive(null);say('Conversation deleted');}),'ac-vault-delete'));body.append(row);}
 if(!body.children.length)body.append(el('p','ac-vault-empty','No saved conversations yet.'));
 }else{
 tools.append(button('↑ Upload files',()=>picker.click(),'ac-vault-primary'),button('Search indexed text',()=>run(showEvidence)),el('small','','PDF · images · text/code · 4 MB each'));
 for(const f of files.filter(f=>f.name.toLowerCase().includes(q))){const row=el('article','ac-vault-file'),h=el('strong','',f.name),info=el('small','',Math.ceil(f.size/1024)+' KB · '+(f.indexed?'Searchable':'Stored · not indexed'));row.append(h,info);const acts=el('div','ac-vault-tools');
 acts.append(button('Download',()=>run(async()=>{const j=await api({action:'companionFileRead',id:f.id});const raw=atob(j.data),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'application/octet-stream'})),a=el('a');a.href=url;a.download=j.file.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);})),button('Re-index',()=>run(async()=>{if(!confirm('Extract searchable text or an AI image description? Image conversion may use AI allowance.'))return;await api({action:'companionReindex',id:f.id});await refresh();say('Document re-indexed');})),button('Add searchable notes',()=>run(async()=>{const text=prompt('Add document text or an image description. This replaces the current search index.');if(!text?.trim())return;await api({action:'companionIndex',id:f.id,text});await refresh();say('Search index updated');})),button('Delete',()=>run(async()=>{if(!confirm('Delete this private document?'))return;apply(await api({action:'companionFileDelete',id:f.id}));say('Document deleted');}),'ac-vault-delete'));row.append(acts);body.append(row);}
 if(!body.children.length)body.append(el('p','ac-vault-empty','Upload research, strategy PDFs, screenshots or code. Searchable contents are available in every conversation.'));
 }}
 function toggle(v){if(blocked())return;clearEvidence();if(!list.hidden&&view===v){list.hidden=true;return;}view=v;list.hidden=false;filter.value='';draw();run(ensure);}
 filter.addEventListener('input',draw);
 bar.append(label,button('+ New',()=>run(create),'ac-vault-new'),button('Chats',()=>toggle('chats')),button('Library',()=>toggle('files')));
 list.append(filter,tools,evidence,body,picker);shell.append(bar,list,status);
 const header=panel.querySelector('header');if(header)header.after(shell);else panel.prepend(shell);
 return {ensure,begin,record,flush,newChat:()=>run(create),setBusy:on=>{shell.querySelectorAll('button').forEach(b=>b.disabled=on);},showLibrary:()=>toggle('files')};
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
window.AureumCompanionLibrary={mount,quickAnswer,withSources};
})();
