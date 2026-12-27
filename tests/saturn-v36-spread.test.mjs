import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {sourceSpread}=createRequire(import.meta.url)('../assets/pet-tasks.js');
const study=(t,n,...rows)=>({t,n,rows});
test('Source spread distinguishes independent files from repeated excerpts and filters private metadata',()=>{
  const files=[' Private   notes.pdf ','PRIVATE notes.PDF','Other.pdf','  ',null];
  const coverage={matched:[{...study('ema',20,1,2,2,3,4),excerpt:'private',filename:'private'},study('sma',50,1,2),
    study('hma',5,4,5,6),study('private',100,1)],other:[]};
  const before=JSON.stringify([coverage,files]);
  const result=sourceSpread(coverage,files);
  assert.deepEqual(result,{shared:[{...study('ema',20,1,2,3),count:2}],single:[{...study('sma',50,1,2),count:1}],divergent:[]});
  assert.doesNotMatch(JSON.stringify(result),/private|pdf|excerpt|filename/i);
  assert.equal(JSON.stringify([coverage,files]),before);
});
test('Source spread identifies only rows in cross-file differences within one family',()=>{
  const files=['a','b','A','b','c','d',' ','d'];
  const coverage={matched:[study('ema',20,1,2),study('sma',30,4),study('wma',5,6)],
    other:[study('ema',50,3,7),study('sma',40,5),study('hma',10,1),study('wma',10,8)]};
  assert.deepEqual(sourceSpread(coverage,files).divergent,[2,3,4,5]);
});
test('Source spread filters invalid rows, noncanonical periods and blank filenames',()=>{
  const coverage={matched:[study('ema',1,1),study('sma',501,2),study('hma',10,0,-1,1.5,'2',3,4)]};
  const empty={shared:[],single:[],divergent:[]};
  assert.deepEqual(sourceSpread(coverage,['a','b',' ']),empty);
  assert.deepEqual(sourceSpread(null,null),empty);
  assert.deepEqual(sourceSpread({matched:[study('ema',20,1,2)]},['Ｃafé','Cafe\u0301']).single,[{...study('ema',20,1,2),count:1}]);
});
