// Static, credential-free execution origin; no API routes, storage bindings or secrets.
import runtime from './runtime-source.mjs';
import { PYTHON_WORKER_CSP } from '../src/python-worker-policy.mjs';
const CDN='https://cdn.jsdelivr.net/npm/pyodide@314.0.8/';
const relay=String.raw`
'use strict';
let active=false,w=null;
const parentOrigin=new URL(location.href).searchParams.get('parent');
const send=d=>parent.postMessage(d,parentOrigin);
function reject(id,message){send({id,ok:false,error:message})}
function clean(d){
 if(!d||!Number.isSafeInteger(d.id)||typeof d.code!=='string'||d.code.length>20000||!d.code.trim()||!Array.isArray(d.bars)||d.bars.length<2||d.bars.length>50000)throw Error('Invalid Python request');
 return {id:d.id,code:d.code,mode:d.mode==='indicator'?'indicator':'signals',bars:d.bars.map(b=>{
  const o={};for(const k of ['time','open','high','low','close']){if(!Number.isFinite(b?.[k]))throw Error('Invalid candle');o[k]=b[k]}
  if(Number.isFinite(b.volume))o.volume=b.volume;return o;
 })};
}
addEventListener('message',e=>{
 if(e.source!==parent||e.origin!==parentOrigin||active)return;
 let d;try{d=clean(e.data)}catch{reject(e.data?.id,'Invalid Python request');return}
 active=true;let timer;
 const dispose=()=>{clearTimeout(timer);w?.terminate();w=null};
 const fail=()=>{dispose();reject(d.id,'Python worker stopped or timed out')};
 try{
  w=new Worker('/runtime.js',{type:'module'});
  timer=setTimeout(fail,45000);
  w.onerror=w.onmessageerror=fail;
  w.onmessage=e=>{
   const r=e.data;
   if(!r||r.id!==d.id)return;
   if(r.ready===true){clearTimeout(timer);timer=setTimeout(fail,15000);send({id:d.id,ready:true});return}
   // Parent must independently validate output count, types and request ID.
   dispose();send(r);
  };
  w.postMessage(d);
 }catch{fail()}
});
send({sandboxReady:true});
`;
export default {
 async fetch(req,env){
  const u=new URL(req.url);
  const parents=String(env.PARENT_ORIGINS||'').split(',').map(s=>s.trim()).filter(s=>/^https:\/\/[a-z0-9.-]+$/i.test(s));
  const base={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=(), payment=()'};
  const respond=(body,type,csp,status=200)=>new Response(req.method==='HEAD'?null:body,{status,headers:{...base,'Content-Type':type,'Content-Security-Policy':csp}});
  if(!['GET','HEAD'].includes(req.method))return respond('Method not allowed','text/plain',"default-src 'none'",405);
  if(req.headers.has('Cookie')||req.headers.has('Authorization'))return respond('Credentials not accepted','text/plain',"default-src 'none'",403);
  if(u.pathname==='/frame'&&parents.includes(u.searchParams.get('parent'))){
   const policy="default-src 'none'; script-src 'self' 'wasm-unsafe-eval' "+CDN+"; connect-src "+CDN+"; worker-src 'self' "+CDN+"; frame-ancestors "+parents.join(' ')+"; base-uri 'none'; form-action 'none'";
   return respond('<!doctype html><meta charset="utf-8"><script src="/relay.js"></script>','text/html; charset=utf-8',policy);
  }
  if(u.pathname==='/relay.js')return respond(relay,'application/javascript; charset=utf-8',"default-src 'none'");
  if(u.pathname==='/runtime.js')return respond(runtime,'application/javascript; charset=utf-8',PYTHON_WORKER_CSP);
  return respond('Not found','text/plain',"default-src 'none'",404);
 }
};
