import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const src=readFileSync(new URL('../assets/global-companion.js',import.meta.url),'utf8');
const section=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const route=section('const choosingChart=','const recordedDesk=')+
 section('const strategy=!choosingChart','if(ruled){')+
 section('const comparison=!choosingChart','if(ruledView){')+
 'if(ruledView) return ruledView;'+
 section('const planner=!kept','if(made){')+'if(made) return made;'+
 section('let earlySetup,earlyContext;','if(planned){')+'return planned;';
for(const [owner,q] of [['interval','M5'],['period','21'],['screen','the third one']]){
 test(owner+' answers reach the owner of the visible question',()=>{
  const petWorld={},latestReply='visible question';
  const fail=()=>assert.fail('competing command intercepted '+q);
  const claim=kind=>(text,scope,latest)=>kind===owner&&text===q&&scope===petWorld&&latest===latestReply;
  const pick=kind=>kind===owner?()=>kind:fail;
  const window={
   AureumSaturnPlanner:{turn:fail},AureumSaturnStrategy:{turn:fail},
   AureumPetTasks:{chartRequest:fail,ownsRequest:fail},
   AureumSaturnMtf:{ownsIntervalReply:claim('interval'),turn:pick('interval')},
   AureumSaturnIndicators:{ownsComparison:fail,ownsPeriodReply:claim('period'),turn:pick('period')},
   AureumSaturnControl:{ownsStepReply:claim('screen'),turn:pick('screen')}
  };
  const answer=runInNewContext('(()=>{'+route+'})()',{window,petWorld,latestReply,q,chartPage:true,voiceCheck:null,trendToken:null,document:{},vault:true,localOnly:{checked:false}});
  assert.equal(answer,owner);
 });
}
