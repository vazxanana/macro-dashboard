import test from 'node:test';
import assert from 'node:assert/strict';
import tasks from '../assets/pet-tasks.js';
const parse=tasks.chartScriptsIntent;

test('script library, checks, editor and settings use one-based rows',()=>{
 for(const [text,want] of [
  ['list my chart scripts',{action:'list'}],['show me my saved scripts',{action:'list'}],
  ['What are my custom indicators?',{action:'list'}],['open script library',{action:'list'}],
  ['new chart script',{action:'new'}],['new custom indicator',{action:'new'}],
  ['check script 2',{action:'check',index:2}],['inspect chart script number 6',{action:'inspect',index:6}],
  ['apply script 1',{action:'apply',index:1}],['edit script #20',{action:'edit',index:20}],
  ['open script 1 settings',{action:'settings',index:1}],['open settings for script 1',{action:'settings',index:1}],
  ['show settings for custom indicator London Open',{action:'settings',name:'London Open'}],
  ['remove script 1 from chart',{action:'remove',index:1}],['delete saved script 2',{action:'delete',index:2}]
 ])assert.deepEqual(parse(text),want,text);
});

test('literal titles retain case, accents, punctuation and numeric names',()=>{
 for(const [text,name] of [
  ['Saturn, please add custom indicator London Lines.','London Lines'],
  ['apply saved chart script named São Paulo on the chart','São Paulo'],
  ['apply script "1"','1'],['apply custom indicator called “High & Low”','High & Low'],
  ['add custom indicator “Support and Resistance”','Support and Resistance'],
  ['apply script '+ 'A'.repeat(40),'A'.repeat(40)]
 ])assert.deepEqual(parse(text),{action:'apply',name},text);
});

test('custom input edits keep value types and field names',()=>{
 for(const [suffix,value] of [['14',14],['-0.75',-0.75],['On',true],['false',false],['#E8B433','#E8B433'],['"14"','14'],['"Open"','Open'],['HL2','HL2']])
  assert.deepEqual(parse('set script 1 input Length to '+suffix),{action:'input',index:1,field:'Length',value});
 assert.deepEqual(parse('change custom indicator FX Guide input “MA Length” to 21'),
  {action:'input',name:'FX Guide',field:'MA Length',value:21});
});

test('ambiguous, private, malformed and chained requests terminate without action',()=>{
 for(const text of [
  'apply script 0','apply script 21','apply script #01','apply script -1','apply script 1 then sell',
  'apply script “Morning” and buy','apply script Morning and close','remove script 1','delete script 1',
  'delete saved script all','delete saved script A; delete saved script B','edit script 1 or 2',
  'set script 1 input Length to NaN','set script 1 input Length to 1e999','set script 2 input Flag to true then sell',
  'set script 2 input Length to 3 and edit script 2','add custom indicator '+ 'Z'.repeat(41),
  'add custom indicator '+ 'T'.repeat(180),'edit script Line\nBreak'
 ])assert.deepEqual(parse(text),{action:'invalid'},text);
});

test('existing chart actions, creation workflows and Pine editing remain separate',()=>{
 for(const q of ['show my chart indicators','open RSI settings','make EMA 20 blue','open Pine editor','open script editor',
  'list script alerts','apply my chart setup','create a custom indicator that plots RSI',
  'add custom indicator when RSI 14 crosses above 70','add a custom indicator using EMA 10 and EMA 20',
  'apply custom indicator recipe EMA 20','new Pine script','show paper account','list my condition alerts',
  'read custom indicator notes: RSI in red','explain this script',null,23])assert.equal(parse(q),null,q);
});
