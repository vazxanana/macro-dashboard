'use strict';
// The browser companion is a session-authenticated adapter for the existing ICT
// connector, not a second implementation or a route around its permissions.
const ALLOWED=new Set(['ict_guide','ict_rules','ict_trades','ict_trade','ict_status','ict_bars','ict_backtest','ict_compare','ict_file_list','ict_file_read','ict_my_proposals','ict_note','ict_desk_update','ict_propose_change','ict_apply_change','ict_revert_change','ict_proposal_comment']);
const WRITES=new Set(['ict_note','ict_desk_update','ict_propose_change','ict_apply_change','ict_revert_change','ict_proposal_comment']);
function level(acct){if(!acct||acct.u!=='fred'||acct.disabled)return 'none';const v=acct.perms&&Object.hasOwn(acct.perms,'ict')?acct.perms.ict:acct.ict;return v===true||v==='write'?'write':v==='read'?'read':'none';}
async function run(acct,body,host,env,lib){
 const deny=()=>({status:404,body:{error:'not found'}}),error=(status,message)=>({status,body:{error:message}});
 if(level(acct)==='none')return deny();
 if(!body||!['atassaTools','atassaTool'].includes(body.action))return error(400,'Unsupported ICT request');
 if(Object.keys(body).some(k=>!(body.action==='atassaTools'?['action']:['action','tool','args','confirmed']).includes(k)))return error(400,'Unexpected ICT request field');
 if(body.action==='atassaTool'){
  if(!ALLOWED.has(body.tool))return deny();
  if(!body.args||typeof body.args!=='object'||Array.isArray(body.args)||JSON.stringify(body.args).length>400000)return error(400,'Invalid or oversized ICT arguments');
  if(WRITES.has(body.tool)&&(level(acct)!=='write'||body.confirmed!==true))return error(403,'ICT write requires permission and explicit confirmation');
 }
 const m=lib||require('./mcp').lib;
 if(!(await m.granted(acct.u,host,env)))return deny();
 // Re-read the user list; apply calls recheck again inside RPC. No account
 // ID or secret is supplied by the client. Existing hard allowlist still
 // controls whether an applied change can merge.
 const apply=await m.canApply(acct.u,host,env,true);
 const actual=m.ictLevel(acct.u),access=level(acct)==='write'&&actual==='write'?'write':actual==='none'?'none':'read';
 if(access==='none')return deny();
 const ctx={level:access,apply:access==='write'&&apply,recheck:()=>m.canApply(acct.u,host,env,true)};
 if(body.action==='atassaTools'){
  const list=await m.rpc(acct.u,{jsonrpc:'2.0',id:1,method:'tools/list'},ctx);
  const tools=(list?.result?.tools||[]).filter(t=>ALLOWED.has(t.name)).map(t=>({...t,requiresConfirmation:WRITES.has(t.name)}));
  return {status:200,body:{tools,apply:ctx.apply}};
 }
 if(WRITES.has(body.tool)&&access!=='write')return deny();
 const result=await m.rpc(acct.u,{jsonrpc:'2.0',id:1,method:'tools/call',params:{name:body.tool,arguments:body.args}},ctx);
 if(result?.error)return error(403,result.error.message||'ICT action unavailable');
 if(!result?.result)return error(502,'ICT tool returned no result');
 if(result.result.isError)return error(400,result.result.content?.[0]?.text||'ICT tool failed');
 return {status:200,body:{tool:body.tool,result:result.result.structuredContent??result.result.content?.[0]?.text??null}};
}
module.exports={run,level,ALLOWED,WRITES};
