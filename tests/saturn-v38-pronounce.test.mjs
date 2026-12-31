import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const source=readFileSync(new URL('../assets/companion-neural.js',import.meta.url),'utf8');
const window={};
runInNewContext(source.replace('const styles=','window.phrases=phrases;const styles='),{window});
const speech=text=>Array.from(window.phrases(text)).join(' ');

test('English chart initials are spoken separately without changing the displayed reply',()=>{
 const reply={text:'EMA 20, RSI (14), sma, MACD, Adx, OBV, WMA and HMA.'};
 const original=reply.text;
 assert.equal(speech(reply.text),'E M A 20, R S I (14), S M A, M A C D, A D X, O B V, W M A and H M A.');
 assert.equal(reply.text,original);
});
test('Identifiers, URLs, inline code and unrelated words retain their spelling',()=>{
 const text='EMA10 myRSI chart.SMA MACD.signal ADX_14 OBV-fast $WMA #HMA /EMA/plot RSI.json ÉEMA EMA値 https://chart.test/?q=EMA \x60RSI + SMA\x60 unchanged.';
 assert.equal(speech(text),text);
});
test('Chart pronunciation retains decimals, punctuation and all expanded speech across worker chunks',()=>{
 const reply='EMA at 3.25? '+Array(55).fill('MACD').join(' ')+'.';
 const parts=Array.from(window.phrases(reply));
 assert.ok(parts.every(part=>part.length<=185));
 assert.equal(parts.join(' '),'E M A at 3.25? '+Array(55).fill('M A C D').join(' ')+'.');
});
