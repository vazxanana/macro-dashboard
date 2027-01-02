import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import tools from '../assets/pet-tasks.js';
import core from '../assets/cp-core.js';

const window={};
vm.runInNewContext(readFileSync(new URL('../assets/companion-library.js',import.meta.url),'utf8'),{window});
const {compileStrategyDocument,checkStrategyConditions}=window.AureumCompanionLibrary;
const compile=rule=>compileStrategyDocument(rule+'\nMark demand',tools);
function check(rule,examples){
 const doc=compile(rule);
 assert.ok(doc.command,doc.unresolved.join());
 assert.equal(doc.unresolved.length,0);
 assert.ok(doc.conditions.length);
 for(const [utc,expected] of examples){
  const end=Date.parse(utc+'Z')/1000;
  const bars=[end-1800,end-900,end].map(time=>({time,open:10,high:11,low:9,close:10}));
  assert.equal(checkStrategyConditions(doc.conditions,bars,core)?.pass,expected,rule+' at '+utc+' UTC');
 }
}

test('both London forms use the final timestamp with an inclusive opening and exclusive close',()=>{
 for(const rule of ['Session: 08:00-11:00 London','Only between 08:00 and 11:00 London time'])
  check(rule,[['2026-01-12T07:59:59',false],['2026-01-12T08:00:00',true],
   ['2026-01-12T10:59:59',true],['2026-01-12T11:00:00',false],
   ['2026-07-13T06:59:59',false],['2026-07-13T07:00:00',true],['2026-07-13T10:00:00',false]]);
});

test('UTC stays fixed while New York follows daylight saving independently of London',()=>{
 check('Session: 08:00-11:00 UTC',[['2026-01-12T08:00',true],['2026-07-13T07:59',false],
  ['2026-07-13T08:00',true],['2026-07-13T11:00',false]]);
 check('Session: 09:30-16:00 New York',[['2026-01-12T14:29',false],['2026-01-12T14:30',true],
  ['2026-01-12T21:00',false],['2026-03-16T13:30',true],['2026-07-13T13:29',false],
  ['2026-07-13T13:30',true],['2026-07-13T20:00',false]]);
});

test('overnight windows include midnight and exclude the end of the next morning',()=>{
 check('Session: 22:00-02:00 UTC',[['2026-01-12T21:59',false],['2026-01-12T22:00',true],
  ['2026-01-13T00:00',true],['2026-01-13T01:59',true],['2026-01-13T02:00',false],
  ['2026-01-13T12:00',false]]);
});

test('both occurrences of the repeated London hour use local wall time',()=>{
 check('Session: 01:15-01:45 London',[['2026-10-25T00:30',true],['2026-10-25T01:30',true],
  ['2026-10-25T00:45',false],['2026-10-25T01:45',false]]);
});

test('unknown or missing time zones and malformed clock values cannot silently run a routine',()=>{
 for(const rule of ['Session: 08:00-11:00','Session: 08:00-11:00 Atlantis',
  'Only between 08:00 and 11:00','Only between 08:00 and 11:00 Atlantis time',
  'Session: 25:00-11:00 UTC','Session: 08:60-11:00 London','Session: 08:00-11:00 UTC then buy gold']){
  const doc=compile(rule);
  assert.ok(doc.unresolved.length,rule);
  assert.ok(!doc.command&&!doc.branches?.length,rule);
 }
});

test('overnight weekday filters use the local date that opened the window',()=>{
 for(const day of ['on Fridays','weekdays','Friday']){
  check('Session: 22:00-02:00 UTC '+day,[['2026-01-16T22:00',true],['2026-01-17T01:59',true],
   ['2026-01-17T22:00',false],['2026-01-18T01:59',false]]);
 }
 check('Session: 22:00-02:00 New York weekends',[['2026-01-17T06:00',false],['2026-01-18T06:00',true]]);
});
test('action-first, time-first and tabular formats keep the same window',()=>{
 for(const text of ['Mark demand only between 08:00 and 11:00 London time',
  'Only between 08:00 and 11:00 London time, mark demand',
  'Setup,Session,Action\nTest,08:00-11:00 Europe/London,mark demand']){
  const doc=compileStrategyDocument(text,tools);
  const result=doc.branches?.[0]||doc;
  assert.match(result.command,/mark demand/i);
  assert.equal(result.conditions[0].session.timeZone,'Europe/London');
  assert.equal(result.conditions[0].session.start,480);
 }
});
test('exclusions reject bad timestamps instead of reversing unknown checks',()=>{
 const r=compile('Skip if 08:00-11:00 London');
 assert.ok(r.command);
 assert.equal(checkStrategyConditions(r.conditions,[1,2,1700000000000].map(time=>({time,close:1})),core),null);
 for(const v of ['00:00-00:00 UTC','07:00-08:00 UTC unknown','07:00-08:00 UTC weekdayss','07:00-08:00 Bogus/Unknown'])
  assert.equal(compile('Session: '+v).command,null);
});
