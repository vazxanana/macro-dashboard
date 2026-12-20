import fs from 'node:fs';
import assert from 'node:assert/strict';
import {validate} from './gold.mjs';

const name=process.argv[2];
assert.ok(['gold','nasdaq'].includes(name));
const symbol=name==='gold'?'xau':'nas100';
const utc=(year,m=0,d=1)=>Date.UTC(year,m,d)/1000;
const hashes=[], closes=[];
for(let y=2020;y<=2026;y++){
  const bars=JSON.parse(fs.readFileSync('.paper-bars/'+symbol+'-'+y+'.json'));
  const end=y===2026?utc(2026,11,19):utc(y+1);
  hashes.push(validate(bars,utc(y-1,11),end).sha256);
  for(const b of bars)if(b.time>=utc(y)){
    assert.ok(Number.isFinite(b.volume) && b.volume>=0);
    closes.push([b.time,b.close,b.high,b.low,b.volume]);
  }
}
fs.writeFileSync('ema-'+name+'.json',JSON.stringify({name,hashes,closes}));
