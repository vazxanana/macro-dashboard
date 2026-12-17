/* Read-only, allowlisted page perception and reversible display operations.
 * No page-wide text collection, form inputs, account data, broker calls or arbitrary DOM selectors. */
(function(root){
'use strict';
const GROUPS={
 markets:{fields:{market:'#m-name',price:'#m-px',change:'#m-chg',quoteTime:'#m-time',description:'#m-desc'},controls:{overview:'#tab-ov',fundamentals:'#tab-fu',technicals:'#tab-te',news:'#tab-nw'}},
 macro:{fields:{reportDate:'#dr-sub',reportLead:'#dr-lead',summary:'#dr-ai-t',reportNote:'#dr-note',week:'#wr-sub'},controls:{worldReport:'#dr-t-world',marketsReport:'#dr-t-markets'}},
 chronos:{fields:{replayTime:'#now',frame:'#tf-now'},controls:{nextBar:'#step',playReplay:'#play',pauseReplay:'#play'}},
 desk:{fields:{market:'#ms-mk-btn',price:'#ms-hdr-price',change:'#ms-hdr-chg',quoteStatus:'#ms-live-txt'},controls:{homeChart15m:'#hz-tf [data-tf="15m"]',homeChart1h:'#hz-tf [data-tf="1h"]',homeChart4h:'#hz-tf [data-tf="4h"]',homeChart1d:'#hz-tf [data-tf="1d"]'}},
};
function group(path){if(/^\/(markets)(?:\.html)?\/?$/.test(path))return 'markets';if(/^\/(macro|macro-desk)(?:\.html)?\/?$/.test(path))return 'macro';if(/^\/backtest(?:\.html)?\/?$/.test(path))return 'chronos';if(['/','/index.html','/equinox','/market-structure.html'].includes(path))return 'desk';return null;}
function visible(e){if(!e||e.closest('[hidden],[aria-hidden="true"],[inert]')||!e.getClientRects().length)return false;const r=e.getBoundingClientRect(),w=root.innerWidth,h=root.innerHeight;if(r.bottom<=0||r.right<=0||r.top>=h||r.left>=w)return false;for(let p=e;p&&p.nodeType===1;p=p.parentElement){const s=root.getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}return true;}
function clean(v){return String(v||'').replace(/\s+/g,' ').trim().slice(0,280);}
function selected(e){return e.getAttribute('aria-selected')==='true'||e.getAttribute('aria-pressed')==='true';}
function read(){
 const g=GROUPS[group(root.location.pathname)],doc=root.document,result={mode:'visible approved page data',fields:{},availableActions:[],selected:[]};
 if(!g)return result;
 for(const [name,selector] of Object.entries(g.fields)){const e=doc.querySelector(selector);if(visible(e)){const v=clean(e.innerText||e.textContent);if(v)result.fields[name]=v;}}
 for(const [name,selector] of Object.entries(g.controls)){const e=doc.querySelector(selector);if(visible(e)&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'){result.availableActions.push(name);if(selected(e))result.selected.push(name);}}
 if(group(root.location.pathname)==='chronos'){const p=doc.querySelector('#play');if(visible(p))result.fields.replayState=clean(p.getAttribute('aria-label'));}
 return result;
}
async function execute(a){
 if(a.type!=='pageControl')return null;
 const g=GROUPS[group(root.location.pathname)],sel=g?.controls[a.control];
 if(!sel)throw Error('That control is not available on this page.');
 const e=root.document.querySelector(sel);if(!visible(e)||e.disabled||e.getAttribute('aria-disabled')==='true')throw Error('That control is not visible or ready.');
 if(a.control==='playReplay'||a.control==='pauseReplay'){const label=String(e.getAttribute('aria-label')||'').toLowerCase();const want=a.control==='playReplay'?'pause':'play';if(label===want)return 'Replay is already '+(want==='pause'?'playing':'paused')+'.';if(!['play','pause'].includes(label))throw Error('Replay state cannot be verified.');e.click();await new Promise(r=>root.setTimeout(r,100));if(String(e.getAttribute('aria-label')||'').toLowerCase()!==want)throw Error('Replay state change was not verified.');return 'Replay '+(want==='pause'?'playing':'paused')+'.';}
 if(a.control==='nextBar'){const before=root.document.querySelector('#now')?.textContent;e.click();await new Promise(r=>root.setTimeout(r,100));const after=root.document.querySelector('#now')?.textContent;if(!after||after===before)throw Error('Next candle was not verified; replay may be at the end.');return 'Replay advanced to '+clean(after)+'.';}
 e.click();await new Promise(r=>root.setTimeout(r,100));if(!selected(e))throw Error('Selection was not verified.');return 'Selected '+clean(e.innerText||e.textContent)+'.';
}
root.AureumPageContext=Object.freeze({read,execute});
})(window);
