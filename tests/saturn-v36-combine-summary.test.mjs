import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {describeCombination}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const targets=[{market:'xau',frame:'1h'},{market:'xag',frame:'30m'},{market:'xau',frame:'4h'}];
test('Combined summary names the selected routine slots and distinct charts in order',()=>{
 const reply=describeCombination({slots:[1,3,4],targets,plan:{cost:5},saved:2},7);
 assert.match(reply,/routines 1, 3 and 4 cover 3 distinct charts, gold 1h, silver 30m, gold 4h/i);
 assert.match(reply,/shared addition budget, 5 of 7 needed.*exact plans.*avoids 2 duplicate additions/i);
});
test('Combined summary handles a shared chart, single saving and zero-cost routes',()=>{
 const choice={slots:[2,4],targets:targets.slice(0,1),plan:{cost:1},saved:1};
 assert.match(describeCombination(choice,1),/routines 2 and 4 cover 1 distinct chart, gold 1h.*avoids 1 duplicate addition\./i);
 assert.match(describeCombination({...choice,plan:{cost:0},saved:0},0),/0 of 0 needed.*avoids 0 duplicate additions/i);
});
