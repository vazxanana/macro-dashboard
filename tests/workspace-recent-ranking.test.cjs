'use strict';
const {readFileSync}=require('node:fs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const source=readFileSync(require.resolve('../assets/mx-nav.js'),'utf8');
test('the workspace search ranks exact labels above synonyms and normalizes common pasted text',()=>{
 const block=source.match(/    const normalized = value[^\n]+\n    function rank\(item, queryText\) \{[\s\S]*?\n    \}/)?.[0];
 assert.ok(block);
 const {normalized,rank}=new Function(block+'\nreturn {normalized,rank};')();
 assert.equal(normalized('  PÍNE-editor   '),'pine editor');
 assert.equal(rank({label:'Desk'},'desk'),4);
 assert.equal(rank({label:'Desktop'},'desk'),3);
 assert.equal(rank({label:'Macro desk'},'desk'),2);
 assert.equal(rank({label:'Macro'},'desk'),1);
});
