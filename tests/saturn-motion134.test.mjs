import test from 'node:test';
import assert from 'node:assert/strict';
import map from '../assets/saturn-market.js';

test('an approved drawing stops on detach and cannot replay on reattach',t=>{
  const frames=new Map();
  let id=0,updates=0;
  for(const name of ['requestAnimationFrame','cancelAnimationFrame','matchMedia']){
    const old=Object.getOwnPropertyDescriptor(globalThis,name);
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name];});
  }
  globalThis.requestAnimationFrame=fn=>{frames.set(++id,fn);return id;};
  globalThis.cancelAnimationFrame=key=>frames.delete(key);
  const g={extra:{swings:[]}},update=()=>updates++;
  globalThis.matchMedia=()=>({matches:true});
  assert.equal(map.animate(g,update),undefined);
  assert.equal(frames.size,0);
  globalThis.matchMedia=()=>({matches:false});
  const stop=map.animate(g,update);
  assert.equal(frames.size,1);
  const first=frames.get(1);frames.delete(1);first();
  assert.equal(updates,1);
  stop();
  assert.equal(frames.size,0);
  assert.equal(map.animate(g,update),undefined);
  assert.equal(map.reveal({},g),false);
});
