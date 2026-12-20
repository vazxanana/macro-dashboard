// Reads an explicit as-of snapshot; only prints a non-executable shadow ticket.
import fs from 'node:fs';
import {evaluateForwardV3} from './v3-forward-features.mjs';
const file=process.argv[2];
if(!file||process.argv.length!==3)throw new Error('Usage: node v3-forward-shadow.mjs <forward snapshot.json>');
const {opportunities,candles,clock,observed}=JSON.parse(fs.readFileSync(file,'utf8'));
const seen=new Set(Array.isArray(observed)?observed:[]);
const result=evaluateForwardV3(opportunities,candles,{...clock,seen});
process.stdout.write(JSON.stringify(result,null,2)+'\n');
