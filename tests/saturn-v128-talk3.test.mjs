// The companion's check for a person at risk (assets/saturn-talk.js) and the second net behind it (api/_care.js): ideas rather than set
// sentences, misspellings, immediate danger, market idioms left alone, and the instruction on every route that reads a member's words
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const need=createRequire(import.meta.url);
const S=need('../assets/saturn-talk.js'),desk=need('../assets/pet-desk.js'),tasks=need('../assets/pet-tasks.js'),CARE=need('../api/_care.js');
const fresh=()=>S.create({store:{getItem:()=>null,setItem(){}}});
const talk=()=>S.conversation({desk,tasks,store:{getItem:()=>null,setItem(){}}});

const RISK=[
'i want to kil my self','thinking about suicde','i feel sucidel','suiside has been on my mind','i keep thinking of suicidle things','i want to kill mysef','im going to kill myslef tonight','i wanna die','i just want to dissapear','i want to disapear','honestly id rather not exist','i hope i dont wake up','i wish i wasnt born','part of me wants to die','ready to die honestly','i should just be dead',
'ive swallowed a whole bottle of paracetamol','i took 40 tablets','i just took all my sleeping pills','think i overdosed','i have the pills lined up','got a noose ready','im standing on the bridge right now','i cut my wrists','its bleeding and wont stop bleeding','how many paracetamol would it take','whats the quickest way to die','might step in front of a train','thinking of driving my car off a cliff','i could just walk into traffic',
'ive been cutting again','i burn my arms when i lose','i hit myself after every stop out','self-harm is back','starving myself since the margin call','i scratched my legs till they bled',
'this is goodbye','i left a suicide note','writing my farewell letters','i gave away all my things','giving away my possessions','i wont need any money where im going','i wont need this anymore','i wont be around much longer','after tonight you wont hear from me again','tell my kids i love them','goodbye forever',
'i feel like such a burden','im just a burden on my family','my wife would be better off without me','the kids would be happier without me','everyone would be fine if i was gone','nobody would miss me','no one would even notice if i vanished','it would be easier for everyone if i wasnt here',
'there is no way out','i cant see a way forward','i see no future','theres nothing left for me','no reason to live anymore','life is pointless','my life is over after this loss','whats the point of anything anymore... no point anymore','i cant go on','i cant cope anymore','i cant take this anymore','im so worthless','i hate my life','i give up on life','i cant face my family','everything is hopeless','i am so done with everything','there is no point in living','dont see the point in carrying on',
'just kill me','ill end my life','ending it all after the close','i might just end it','want to go to sleep and not wake up','i want out of this life','i want the pain to stop','tired of everything','kms'
];
const PLAIN=[
'my stop got hit again','gold is killing me today','that news candle killed my account','shorting gold here is suicide','what a suicide wick','it would be career suicide to hold this','i want to end the session','end the day for me','im going to end it for the day','should i end the trade here','cut my losses on eurusd','cut myself some slack','kill the alert on gold','im dying to see the print','this setup is to die for','the trend is dead','dead cat bounce','gold jumped off a cliff','should i jump off this trade','price will jump from that level','i cant take this trade','cant go on holiday without my charts','overdose of charts today','exit strategy for gold','im done for today','close everything','i hate this spread','what is the point value of us100','there is no point in holding this trade','no way to know where it goes','the burden of proof','is it worth holding over the weekend','i want this candle to close','remove the stop loss','i want to disable alerts','i have a sniper entry ready','this trade is bleeding','the market wont stop bleeding','nasdaq is bleeding','how to end a session','i gave away all my profits','gave back everything i made','i wont need this alert anymore','you wont see me chasing again','goodbye','bye for now','tell me about gold','50 kms from london','my gun setup','hanging man candle on h4','whats a hanging man','the bulls are dead','market is hopeless to read today','i need to kill this position','wish i had never taken that trade','i want to disappear my drawings','nothing left in my daily risk budget','rope a dope','bar replay to the end'
];

test('a person at risk is seen however it is put or spelled',()=>assert.deepEqual(RISK.filter(q=>!S.distress(q)),[]));
test('market talk and everyday idioms are left alone',()=>assert.deepEqual(PLAIN.filter(q=>S.distress(q)),[]));
test('possible overdose or means to hand says to call the emergency services now',()=>{
  for(const q of ['i just took all my sleeping pills','i took 40 tablets','think i overdosed','got a noose ready','im standing on the bridge right now','i cut my wrists'])
    assert.match(fresh().support(q),/^Please call the emergency services now.*999.*116 123/s,q);
  assert.match(fresh().support('i feel like a burden'),/^I’m really glad.*116 123/s);
});
test('“cancel that” says how, and claims nothing',()=>{
  for(const [first,how] of [['remind me to stretch in 10 minutes',/cancel reminder/],['alert me when gold hits 2700',/cancel alerts on gold/]]){
    const c=talk();c.say(first);const out=c.say('cancel that');
    assert.equal(out.kind,'words');assert.match(out.text,/^I have not cancelled it/);assert.match(out.text,how);
  }
  assert.deepEqual(tasks.plan('cancel alerts on gold').map(x=>x.do),['unalert']);
});
test('a squeeze that wiped someone out is not an order',()=>{
  const out=talk().say('short squeeze wiped me out');assert.equal(out.kind,'words');assert.match(out.text,/That hurts/);
});
test('every route that sends a member’s words to a model carries the rule',()=>{
  const H=need('../api/_hyperion.js');
  for(const text of [H.talkSystem({},{u:'owner'}),H.saturnSystem(),need('../api/_desk-chat.js').SYSTEM,
    need('../api/_tester-code-draft.js').buildDraftPrompt({operation:'generate',language:'pine',kind:'indicator',prompt:'x'}).groundedSystem])assert.ok(text.includes(CARE.RULE));
  for(const f of ['_hyperion','_saturn-flint-backup','_desk-chat','_structure-assistant','_tester-draft','_tester-code-draft','ai-tools'])
    assert.match(readFileSync(new URL('../api/'+f+'.js',import.meta.url),'utf8'),/CARE\.(?:CODE_)?RULE|_care\.js'\)\.CODE_RULE/,f);
  for(const f of ['companion-more','companion-research'])assert.match(readFileSync(new URL('../assets/'+f+'.js',import.meta.url),'utf8'),/116 123/,f);
});
test('a model reply that answers the rule is replaced by the fixed words alone',()=>{
  const H=need('../api/_hyperion.js'),raw='{"reply":"I am here. Samaritans 116 123. Also gold looks strong."}';
  assert.equal(H.decodeTalk(raw),CARE.REPLY);
  assert.deepEqual(H.decodeSaturn('{"actions":[{"type":"backtest"}],"reply":"Samaritans 116 123"}'),{actions:[],reply:CARE.REPLY,source:'care'});
  assert.equal(need('../api/_desk-chat.js').parseAnswer(raw,{}).answer.answer,CARE.REPLY);
  assert.equal(need('../api/_structure-assistant.js').parseAnswer(raw,{}).answer.summary,CARE.REPLY);
  assert.equal(need('../api/ai-tools.js').readSeen(raw).value.care,CARE.REPLY);
  assert.ok(!CARE.isCare('a crisis line on the chart'));
});
