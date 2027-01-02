import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../../assets/cp-trade.js',import.meta.url),'utf8').replace(
 'function attachDemoReview(outcome,review) {',
 'function attachDemoReview(outcome,review) {return {...outcome,review};');

// Expose the local review callback in this VM only. Real clicks are covered in the laptop checks.
export function panel(){
  const noop=()=>{},calls=[],scrolled=[],nodes=[];
  function element(){
    const children=new Map();
    const node={dataset:{},style:{},classList:{toggle:noop},hidden:false,innerHTML:'',
      append:noop,prepend:noop,contains:()=>false,focus:noop,addEventListener(type,fn){if(type==='click')node.click=fn},setAttribute:noop,removeAttribute:noop,
      querySelector(q){
        if(q==='input:focus'||q==='.ct-plan')return null;
        if(!children.has(q)){
          const item=element();
          item.scrollIntoView=()=>scrolled.push(q);children.set(q,item);
        }
        return children.get(q);
      }};
    return node;
  }
  const cell={token:1,i:0},state={key:'nq',px:100,writes:[],accounts:[{key:'K'.repeat(43),tail:'1234',kind:'demo'}]};
  const document={hidden:false,createElement:()=>{const n=element();n.lastElementChild=element();nodes.push(n);return n;},
    body:element(),documentElement:element(),querySelector:()=>null,getElementById:()=>null,addEventListener:noop};
  document.getElementById=q=>q==='cp-grid'?document.body:null;
  const window={navigator:{onLine:true},addEventListener:noop};
  const ctx={window,document,AbortController,setInterval:noop,clearInterval:noop,setTimeout:(fn,ms)=>state.schedule?.(fn,ms),clearTimeout:noop,
    getComputedStyle:()=>({getPropertyValue:()=>''}),fetch:async(url,init)=>{
      const body=JSON.parse(init.body);calls.push(body.action==='account-prefs' && Object.keys(body).length>1?'account-prefs-write':body.action);
      if(body.action==='chart-accounts')return {ok:true,json:async()=>({accounts:structuredClone(state.accounts)})};
      if(body.action==='chart-manage'){
        state.writes.push(body);
        if(state.lost)throw Error('network offline');
        if(state.httpError)return {ok:false,status:state.httpError,json:async()=>({error:'409 untrusted test detail'})};
        const results=typeof state.results==='function'?await state.results(body):state.results??body.expectedKeys.map(key=>({key,state:body.act==='cancel'?'cancelled':'closed'}));
        return {ok:true,json:async()=>({results})};
      }
      if(body.action!=='chart-book')return {ok:true,json:async()=>({accounts:[]})};
      if(state.pending)await state.pending;
      return {ok:true,json:async()=>structuredClone(state.data)};
    }};
  runInNewContext(source,ctx);
  const api=window.CPTrade;
  api.mount({S:{act:0,cells:[{get k(){return state.key;}}]},C:{BY:{nq:{dec:2},eth:{dec:2}},fmtPx:v=>String(v),labelOf:k=>k},
    act:()=>cell,shown:()=>[{close:state.px}],cells:()=>[]});
  const ticket=(c,side='buy',status='resting',market='nq')=>({
    ticket:c.repeat(16),market,side,kind:status==='resting'?'limit':'now',at:1,
    copies:[{state:status,key:'K'.repeat(43),lots:0.15,price:status==='resting'?95:100,stop:side==='buy'?90:110,target:side==='buy'?110:90}]});
  const trades=[ticket('A'),ticket('B'),ticket('C','sell','open'),ticket('D','buy','resting','eth')];
  state.data={trades,checkedGroups:true,bad:[],done:[],incomplete:false};
  const guard={reviewCurrent:()=>!state.expired};
  const run=(q,extra={})=>api.saturn({market:'nq',...q},{...guard,...extra});
  const review=(action='cancel')=>run({action,ticket:trades[action==='cancel'?0:2].ticket});
  return {state,cell,run,review,trades,calls};
}
