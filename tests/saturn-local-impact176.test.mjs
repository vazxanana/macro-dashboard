import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
import {historyPage} from './helpers/setupHistory55.mjs';
const box='draw a box from 20 bars ago to 1 bar ago';
function fixture(){
 const p=historyPage();
 const bars=p.bars.slice(-21);
 for(const b of bars)Object.assign(b,{open:10,close:10,high:11,low:9});
 Object.assign(bars[2],{open:10,close:14,high:20,low:9});
 Object.assign(bars[12],{open:11,close:7,high:11,low:2});
 Object.assign(bars[19],{open:10,close:10,high:10.5,low:9.5});
 Object.assign(bars[20],{open:10,close:12,high:200,low:1});
 const say=async(q,re)=>{const r=await p.ask(q);assert.match(r.text,re,q);return r;};
 return {...p,say};
}
test('window impact compares in the requested direction without consuming history',async()=>{
 const {say,layers,setNow}=fixture();
 await say(box,/20 completed/);
 await say('what would undo change',/No earlier/);
 await say('move start 3 bars later',/17 completed/);
 await say('what changed in this box',/Completed bars 20 → 17.*Box high 20 → 11/);
 await say('what would undo change',/Completed bars 17 → 20.*Box high 11 → 20/);
 await say('move end 1 bar earlier',/16 completed/);
 await say('compare window with original',/Completed bars 20 → 16/);
 await say('undo window edit',/17 completed/);
 await say('what would redo restore',/Completed bars 17 → 16/);
 await say('redo window edit',/16 completed/);
 setNow(31000);
 assert.equal((await say('compare preview with original',/changed|expired/i)).ok,false);
 assert.deepEqual(layers,[]);
});
test('original comparison survives undo limit',async()=>{
 const {say}=fixture();
 await say(box,/20 completed/);
 for(let i=0;i<11;i++)await say('move start 1 bar later',/Preview/);
 await say('compare window with original',/Completed bars 20 → 9/);
 await say('what changed in the window',/Completed bars 10 → 9/);
});
test('line and retracement comparison show prices without changing the preview',async()=>{
 const {say,layers}=fixture();
 await say('connect lows from 20 bars ago to 1 bar ago',/Trend line/);
 await say('snap first anchor to highest high and second anchor to lowest low',/11 completed/);
 await say('what changed in this line',/Anchor 1 9 at .*Anchor 2 9\.5 at .*rising → falling/);
 await say('add a fib to this line',/Fibonacci/);
 await say('compare fib levels',/Added 0% at 2.*Added 100% at 20/);
 await say('reverse fib',/Fibonacci/);
 await say('what changed in the fib levels',/0% 2 → 20.*100% 20 → 2/);
 await say('what would undo do',/0% 20 → 2/);
 assert.deepEqual(layers,[]);
});
