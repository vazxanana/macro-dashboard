import test from 'node:test';
import assert from 'node:assert/strict';
import C from '../assets/saturn-control.js';

const off=k=>({a:'sw',k,on:false});
test('shared switch verbs accept trailing directions and preserve compound switch names',()=>{
  assert.deepEqual(C.parse('turn the volume, watermark and bid and ask lines off'),['vol','wm','ba'].map(off));
  assert.deepEqual(C.parse('hide both volume and session shading then zoom in'),
    [off('vol'),off('sess'),{a:'zoom',in:true,f:1.5}]);
  assert.deepEqual(C.parse('hide volume and the volume bars'),[off('vol')]);
  assert.equal(C.parse('hide volume and buy gold'),null);
  assert.equal(C.parse('hide volume and EMA 20'),null);
});
test('visibility questions read the active panel without changing switches',async()=>{
  const state={act:1,n:2,k:'xau',tf:'1h',vol:false,wm:true};
  const env={page:{hands:{state:()=>state}}};
  const request=C.turn('are volume, the watermark and news markers visible?',env);
  assert.deepEqual(request.actions,[]);
  const reply=await request.run();
  assert.match(reply.text,/Panel 2.*\nvolume — off.*\nthe watermark — on.*\nnews markers — setting unavailable/);
});
test('an unreadable switch blocks the group before toggling a known setting',async()=>{
  const state={act:0,n:1,k:'xau',tf:'1h',vol:true};
  let clicks=0;
  const env={page:{hands:{state:()=>state}},doc:{querySelector:()=>({click(){clicks++;}})}};
  const r=await C.turn('hide volume and watermark',env).run();
  assert.equal(r.ok,false);
  assert.match(r.text,/watermark.*No chart steps ran/);
  assert.equal(clicks,0);
});
test('explain missing chart connections only inside chart requests',async()=>{
  const env={page:{},previewScope:{}};
  assert.match((await C.turn('turn the volume off',env).run()).text,/screen controls/);
  assert.equal(C.turn('pause',env),null);
  assert.equal(C.turn('hide volume',{page:{}}),null);
  assert.equal(C.turn('what happened to my alerts?',env),null);
});
test('a disabled menu switch is named and never clicked',async()=>{
  const s={act:0,k:'xau',tf:'1h',vol:true};
  const hits=[],env={page:{hands:{state:()=>s,close(){hits.push('close');}}},
    doc:{querySelector:key=>key==='#cp-pop'?{hidden:false,classList:{contains:()=>true}}:
      {disabled:key.includes('data-sw'),click(){hits.push(key);}}}};
  const r=await C.turn('hide volume',env).run();
  assert.equal(r.ok,false);
  assert.match(r.text,/no available switch for volume/);
  assert.deepEqual(hits,['#cp-b-type','close']);
});
