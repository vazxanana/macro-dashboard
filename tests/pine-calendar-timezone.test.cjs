'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const MS=require('../assets/ms-script.js');
const {parse}=Date;
const bars=(...times)=>times.map(t=>({time:parse(t)/1000,open:100,high:100,low:100,close:100}));
const evaluate=(expressions,data,timezone)=>MS.run('pine',['//@version=6','indicator("Calendar")',...expressions.map(e=>'plot('+e+')')].join('\n'),data.concat(Array.from({length:Math.max(0,5-data.length)},(_,i)=>({...data.at(-1),time:data.at(-1).time+i+1}))),{baseSec:60,timezone}).plots.map(p=>p.v.slice(0,data.length));
const delta=bars('2024-03-10T06:59:45Z','2024-03-10T07:00:04Z','2024-11-03T05:59:57Z','2024-11-03T06:00:15Z');
test('explicit Pine calendar calls follow IANA DST, fixed UTC offsets, and exact milliseconds',()=>{
 assert.deepEqual(evaluate(['hour(time, "America/New_York")','hour(time, "UTC-5")','minute(time, "UTC+05:45")','second(time=time, timezone="UTC")','dayofweek(time, "America/New_York")'],delta),[[1,3,1,1],[1,2,0,1],[44,45,44,45],[45,4,57,15],[1,1,1,1]]);
});
test('bare and historical calendar variables use configured exchange timezone',()=>{
 const points=bars('2020-12-31T00:00:00Z','2021-01-01T03:00:00Z','2021-01-03T23:59:00Z','2021-01-04T05:00:00Z','2021-01-05T01:00:00Z');
 assert.deepEqual(evaluate(['year','month','dayofmonth','dayofweek','hour','weekofyear','dayofmonth[1]','year(time[1])'],points,'America/New_York'),[[2020,2020,2021,2021,2021],[12,12,1,1,1],[30,31,3,4,4],[4,5,1,2,2],[19,22,18,0,20],[53,53,53,1,1],[null,30,31,3,4],[null,2020,2020,2021,2021]]);
});
test('numeric timestamp supports explicit IANA/fixed zones, named arguments, and exchange default',()=>{
 const points=bars('2024-01-01T00:00:00Z');
 const cases=[
  ['timestamp("America/New_York", 2024, 3, 10, 1, 59, 45)','2024-03-10T06:59:45Z'],
  ['timestamp("America/New_York", 2024, 3, 10, 3, 0)','2024-03-10T07:00:00Z'],
  ['timestamp("Australia/Lord_Howe", 2024, 10, 6, 3, 0)','2024-10-05T16:00:00Z'],
  ['timestamp("UTC+05:45", 2024, 3, 10, 12, 0)','2024-03-10T06:15:00Z'],
  ['timestamp(2024, 3, 10, 12, 0)','2024-03-10T16:00:00Z'],
  ['timestamp(timezone="UTC", year=2024, month=2, day=29, hour=3, minute=24)','2024-02-29T03:24:00Z'],
  ['timestamp(dateString="2024-03-10")','2024-03-10T00:00:00Z'],
 ];
 assert.deepEqual(evaluate(cases.map(x=>x[0]),points,'America/New_York'),cases.map(x=>[parse(x[1])]));
});
test('invalid components, ambiguous/fold and nonexistent/gap wall times fail explicitly',()=>{
 for(const [expr,error] of [
  ['timestamp("America/New_York", 2024, 11, 3, 1, 30)',/ambiguous/],
  ['timestamp("America/New_York", 2024, 3, 10, 2, 30)',/nonexistent/],
  ['timestamp("Pacific/Apia", 2011, 12, 30, 12, 0)',/nonexistent/],
  ['timestamp("UTC", 2023, 2, 29, 0, 0)',/Invalid timestamp date/],
  ['hour(time, "Mars/Olympus")',/Invalid Pine IANA timezone/],
  ['hour(time, "UTC+02:60")',/Invalid Pine UTC offset/]
 ]) assert.throws(()=>evaluate([expr],delta),error);
});
