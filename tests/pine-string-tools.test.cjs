'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),P=require('../assets/ms-script.js');
const bars=Array.from({length:8},(_,i)=>({time:1700000040+i*60,open:100,high:102,low:98,close:101,volume:100}));
const run=src=>P.run('pine','//@version=6\nindicator("Literal text")\n'+src,bars);
const yes=expr=>assert.deepEqual(run('plot(('+expr+') ? 1 : 0)').plots[0].v,Array(8).fill(1));

test('str.replace is zero-based and counts only non-overlapping matches',()=>{
 yes('str.replace("ababa", "ab", "Q") == "Qaba"');
 yes('str.replace("ababa", "ab", "Q", 1) == "abQa"');
 yes('str.replace("aaa", "aa", "Q", 1) == "aaa"');
 yes('str.replace("ababa", "c", "Q") == "ababa"');
});

test('replacement uses literal dollar text and supports Pine keyword arguments',()=>{
 yes('str.replace(source="xyz", target="y", replacement="$&") == "x$&z"');
 yes('str.replace_all(source="a|a", target="a", replacement="$&") == "$&|$&"');
 yes('str.replace_all("abcabc", "abc", "") == ""');
});

test('empty target matches the boundaries, including empty input',()=>{
 yes('str.replace_all("abc", "", "-") == "-a-b-c-"');
 yes('str.replace_all("", "", "-") == "-"');
 yes('str.replace("abc", "", "-", 2) == "ab-c"');
 yes('str.replace("abc", "", "-", 3) == "abc-"');
 yes('str.replace("abc", "", "-", 4) == "abc"');
});

test('replacement rejects invalid arguments and oversized output before allocating',()=>{
 assert.throws(()=>run('plot(str.length(str.replace("abc","a","b",-1)))'),/Invalid replacement arguments.*line 3/);
 assert.throws(()=>run('plot(str.length(str.replace_all("abc","",str.repeat("z",400000))))'),/String size limit exceeded.*line 3/);
 assert.throws(()=>run('plot(str.length(str.replace_all(str.repeat("a",1000000),"a","aa")))'),/String size limit exceeded.*line 3/);
});
